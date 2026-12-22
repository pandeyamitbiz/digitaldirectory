import { Logger } from '@nestjs/common';
import { expectContract, type Harness, startApp } from './harness.js';

const WEB_KEY = 'a-test-key-for-the-website-0123456789';

describe('platform', () => {
  let api: Harness;
  beforeAll(
    async () =>
      void (api = await startApp({
        RATE_LIMIT_PER_MINUTE: '5',
        WEB_CLIENT_KEY: WEB_KEY,
      })),
  );
  afterAll(() => api.app.close());

  it('never writes a phone number to the log', async () => {
    const lines: string[] = [];
    const levels = (['log', 'error', 'warn'] as const).map((level) =>
      vi
        .spyOn(Logger.prototype, level)
        .mockImplementation(
          (...args: unknown[]) => void lines.push(JSON.stringify(args)),
        ),
    );
    await api.http.get('/api/v1/directory/search?q=9876543210');
    await api.http.get('/api/v1/directory/entities/9876543210');
    await api.http.get('/9876543210');
    await api.http
      .post('/api/v1/official-channels/check')
      .send({ value: '9876543210' });
    await api.http
      .post('/api/v1/official-channels/check')
      .set('Content-Type', 'application/json')
      .send('{"value": 9876543210');
    levels.forEach((l) => l.mockRestore());
    expect(lines).toHaveLength(5);
    expect(lines.join()).not.toContain('9876543210');
    expect(lines.every((l) => l.includes('requestId'))).toBe(true);
  });

  it('answers malformed JSON with 400 and unknown routes with 404', async () => {
    const bad = await api.http
      .post('/api/v1/official-channels/check')
      .set('Content-Type', 'application/json')
      .send('{');
    expect(bad.body).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    const lost = await api.http.get('/api/v1/nothing');
    expect(lost.body).toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      requestId: lost.headers['x-request-id'],
    });
  });

  it("counts the website's visitors one by one, and only for the website", async () => {
    const call = (visitor: string, key: string) =>
      api.http
        .get('/api/v1/locations')
        .set({ 'X-Visitor-Address': visitor, 'X-Web-Key': key });
    for (let i = 0; i < 5; i++) await call('203.0.113.1', WEB_KEY).expect(200);
    await call('203.0.113.1', WEB_KEY).expect(429);
    await call('203.0.113.2', WEB_KEY).expect(200);
    for (let i = 0; i < 5; i++) await call(`203.0.113.${i + 10}`, 'wrong');
    await call('203.0.113.20', 'wrong').expect(429);
  });

  it('limits repeated calls and says when to come back', async () => {
    let response;
    for (let i = 0; i < 6; i++)
      response = await api.http.get('/api/v1/categories');
    expect(response!.status).toBe(429);
    expect(Number(response!.headers['retry-after'])).toBeGreaterThan(0);
    expectContract('get', '/categories', response!);
    await api.http.get('/health').expect(200);
  });
});
