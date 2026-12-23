import request from 'supertest';
import { currentTotp, hashToken, newToken } from '../src/admin/secrets.js';
import { expectContract, type Harness } from './harness.js';

export const PASSWORD = 'a long test password';

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
export interface Call {
  body?: object | string;
  query?: object;
  status?: number;
  version?: number;
  ids?: Record<string, string>;
  type?: string;
  headers?: Record<string, string>;
}
export interface Person {
  id: string;
  token: string;
  call: (method: Method, path: string, options?: Call) => Promise<any>;
}

/** Calls the admin API and checks every answer against openapi.yaml. */
export class AdminClient {
  constructor(private readonly api: Harness) {}

  async call(
    token: string | undefined,
    method: Method,
    path: string,
    o: Call = {},
  ) {
    const url = path.replace(
      /\{(\w+)\}/g,
      (_, name: string) => o.ids?.[name] ?? '',
    );
    const r = request(this.api.app.getHttpServer())
      [method](`/api/v1${url}`)
      .query(o.query ?? {});
    if (token) r.set('Authorization', `Bearer ${token}`);
    if (o.version !== undefined) r.set('If-Match', `"${o.version}"`);
    if (o.type) r.type(o.type);
    if (o.headers) r.set(o.headers);
    const response = await (o.body === undefined ? r : r.send(o.body));
    expect(response.status, JSON.stringify(response.body)).toBe(
      o.status ?? 200,
    );
    expectContract(method, path, response);
    return response.body;
  }

  async invited(
    name: string,
    roles: string | string[],
    scope: { scopeLocationId?: string } = {},
  ) {
    const code = newToken();
    const { id } = await this.api.prisma.adminUser.create({
      data: {
        email: `${name}@example.test`,
        fullName: name,
        setupCodeHash: hashToken(code),
        setupExpiresAt: new Date(Date.now() + 60_000),
      },
    });
    for (const key of [roles].flat()) {
      const { id: roleId } = await this.api.prisma.adminRole.findUniqueOrThrow({
        where: { key },
      });
      await this.api.prisma.adminUserRole.create({
        data: { adminUserId: id, roleId, ...scope },
      });
    }
    return { id, code };
  }

  /** Finishes the first sign-in with a setup code. */
  async signIn(id: string, code: string): Promise<Person> {
    const pending = await this.call(undefined, 'post', '/admin/auth/setup', {
      body: { setupCode: code, password: PASSWORD },
    });
    const { token } = await this.call(
      pending.token,
      'post',
      '/admin/auth/mfa',
      { body: { code: currentTotp(pending.totpSecret) } },
    );
    return {
      id,
      token,
      call: (method, path, options) => this.call(token, method, path, options),
    };
  }

  async person(
    name: string,
    roles: string | string[],
    scope = {},
  ): Promise<Person> {
    const { id, code } = await this.invited(name, roles, scope);
    return this.signIn(id, code);
  }
}
