import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

// Runs the built site against a stand-in API: run `pnpm build` first.
const PORT = 3299;
const SITE = `http://127.0.0.1:${PORT}`;
const LISTING = '11111111-1111-4111-8111-111111111111';
const DUTY = '22222222-2222-4222-8222-222222222222';
const KEY = 'a-test-key-for-the-website-0123456789';

const seen: { url: string; headers: IncomingHttpHeaders }[] = [];
let limited = false;

const answers: Record<string, unknown> = {
  '/app-config': {
    enabledDistricts: [],
    features: { sampleData: false },
    grievanceContact: 'help@example.test',
  },
  '/categories': { items: [] },
  '/directory/public-pages': {
    items: [
      { kind: 'LISTING', id: LISTING, type: 'ORGANIZATION' },
      { kind: 'RESPONSIBILITY', id: DUTY, type: 'DEPARTMENT' },
    ],
  },
  [`/directory/entities/${LISTING}`]: {
    id: LISTING,
    type: 'ORGANIZATION',
    displayName: 'Shop </script><script>alert(1)</script>',
    displayNameHi: 'दुकान',
    categories: [],
    badges: [],
    freshness: { state: 'EXPIRED', lastVerifiedAt: '2026-01-05' },
    publicChannels: [
      { id: '1', kind: 'WEBSITE', value: 'javascript:alert(1)' },
      { id: '2', kind: 'PHONE', value: '00000 00001' },
    ],
    canRequestContact: false,
  },
};

const api = createServer((request, response) => {
  seen.push({ url: request.url!, headers: request.headers });
  const body = answers[request.url!.split('?')[0]!];
  response.statusCode = limited ? 429 : body ? 200 : 404;
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(limited ? {} : (body ?? {})));
});
let site: ReturnType<typeof spawn>;

before(async () => {
  await once(api.listen(0, '127.0.0.1'), 'listening');
  site = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)],
    {
      env: {
        ...process.env,
        API_BASE_URL: `http://127.0.0.1:${(api.address() as AddressInfo).port}`,
        SITE_URL: 'https://directory.example.test',
        WEB_CLIENT_KEY: KEY,
        TRUST_PROXY_HOPS: '1',
      },
      stdio: 'ignore',
    },
  );
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${SITE}/robots.txt`).catch(() => null)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The site did not start');
});

after(() => {
  site.kill();
  api.close();
});

const get = async (path: string, headers: Record<string, string> = {}) => {
  const response = await fetch(`${SITE}${path}`, {
    headers,
    redirect: 'manual',
  });
  return { status: response.status, response, body: await response.text() };
};

test('the start page follows the browser language', async () => {
  const to = async (language: string) =>
    (await get('/', { 'Accept-Language': language })).response.headers.get(
      'location',
    );
  assert.equal(await to('hi-IN,hi;q=0.9,en;q=0.8'), '/hi');
  assert.equal(await to('fr'), '/en');
});

test('a listing shows in both languages, and its text cannot run', async () => {
  const { status, body } = await get(`/hi/listing/${LISTING}`);
  assert.equal(status, 200);
  assert.match(body, /<html lang="hi"/);
  assert.match(body, /<h1>दुकान<\/h1>/);
  assert.match(body, /जानकारी पुरानी हो सकती है/);
  assert.match(body, /href="tel:0000000001"/);
  const english = (await get(`/en/listing/${LISTING}`)).body;
  for (const page of [body, english]) {
    assert.ok(!page.includes('<script>alert(1)'));
    assert.ok(!page.includes('href="javascript:'));
  }
  assert.match(
    english,
    new RegExp(
      `rel="canonical" href="https://directory.example.test/en/listing/${LISTING}"`,
    ),
  );
});

test('an address that is not public answers 404', async () => {
  for (const path of [`/en/listing/${DUTY}`, '/en/nothing', '/fr', '/a/b'])
    assert.equal((await get(path)).status, 404, path);
});

test('the sitemap holds every public page in both languages', async () => {
  const { body } = await get('/sitemap.xml');
  for (const path of [`listing/${LISTING}`, `responsible/${DUTY}`, 'emergency'])
    for (const lang of ['en', 'hi'])
      assert.ok(
        body.includes(
          `<loc>https://directory.example.test/${lang}/${path}</loc>`,
        ),
        path,
      );
  assert.match((await get('/robots.txt')).body, /Allow: \//);
  assert.ok(!(await get('/en')).body.includes('content="noindex'));
});

test('the API learns the visitor, and shared answers do not', async () => {
  seen.length = 0;
  await get(`/en/listing/${LISTING}`, {
    'X-Forwarded-For': '6.6.6.6, 203.0.113.9',
  });
  const call = seen.find((s) => s.url.startsWith('/directory/entities'))!;
  assert.equal(call.headers['x-visitor-address'], '203.0.113.9');
  assert.equal(call.headers['x-web-key'], KEY);
  assert.ok(
    seen
      .filter((s) => s.url.startsWith('/app-config'))
      .every((s) => !s.headers['x-visitor-address']),
  );
});

test('a failing API gives an error page, not an empty listing', async () => {
  limited = true;
  try {
    assert.equal((await get(`/en/listing/${LISTING}`)).status, 500);
  } finally {
    limited = false;
  }
});
