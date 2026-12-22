import { readFileSync } from 'node:fs';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import request from 'supertest';
import { parse } from 'yaml';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { seedId } from '../src/cli/seed-lib.js';
import { DEV_SIGNING_KEY } from '../src/config.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const contract = parse(
  readFileSync(
    new URL('../../../openapi/openapi.yaml', import.meta.url),
    'utf8',
  ),
);
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
ajv.addSchema(contract, 'contract');

export const place = (slug: string) => seedId('location', slug);
export const listing = (slug: string) => seedId('entity', slug);
export const category = (kind: string, slug: string) =>
  seedId(`category:${kind}`, slug);

export async function startApp(env: Record<string, string> = {}) {
  Object.assign(process.env, { OFFLINE_SIGNING_KEY: DEV_SIGNING_KEY, ...env });
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  setupApp(app);
  await app.listen(0, '127.0.0.1');
  return {
    app,
    prisma: app.get(PrismaService),
    http: request(app.getHttpServer()),
    /** GET that also checks the answer against openapi.yaml. `path` is the contract path. */
    async get(
      path: string,
      query: Record<string, unknown> = {},
      options: { id?: string; lang?: string; status?: number } = {},
    ) {
      const url = `/api/v1${path.replace('{id}', options.id ?? '')}`;
      const response = await request(app.getHttpServer())
        .get(url)
        .query(query)
        .set('Accept-Language', options.lang ?? 'en');
      expect(response.status, JSON.stringify(response.body)).toBe(
        options.status ?? 200,
      );
      expectContract('get', path, response);
      return response.body;
    },
    async post(path: string, body: object, status = 200) {
      const response = await request(app.getHttpServer())
        .post(`/api/v1${path}`)
        .send(body);
      expect(response.status, JSON.stringify(response.body)).toBe(status);
      expectContract('post', path, response);
      return response.body;
    },
  };
}

export type Harness = Awaited<ReturnType<typeof startApp>>;

/** Fails when a response has a wrong shape, or a field the contract does not name. */
export function expectContract(
  method: string,
  path: string,
  response: request.Response,
) {
  const operation = contract.paths[path][method];
  let spec = operation.responses[String(response.status)];
  expect(
    spec,
    `${method} ${path} has no ${response.status} in the contract`,
  ).toBeDefined();
  if (spec.$ref)
    spec = contract.components.responses[spec.$ref.split('/').pop()];
  if (!spec.content) return;
  const [type, { schema }] = Object.entries<any>(spec.content)[0]!;
  expect(response.type).toBe(type);
  const validate = ajv.compile(
    JSON.parse(JSON.stringify(schema).replaceAll('"#/', '"contract#/')),
  );
  expect(validate(response.body), JSON.stringify(validate.errors)).toBe(true);
  expect(unknownFields(schema, response.body)).toEqual([]);
}

function unknownFields(schema: any, value: any, at = ''): string[] {
  if (schema?.$ref)
    return unknownFields(
      contract.components.schemas[schema.$ref.split('/').pop()],
      value,
      at,
    );
  if (Array.isArray(value))
    return value.flatMap((v, i) =>
      unknownFields(schema.items, v, `${at}[${i}]`),
    );
  if (!value || typeof value !== 'object' || !schema.properties) return [];
  return Object.entries(value).flatMap(([key, v]) =>
    schema.properties[key]
      ? unknownFields(schema.properties[key], v, `${at}.${key}`)
      : [`${at}.${key}`],
  );
}
