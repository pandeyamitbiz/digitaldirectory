import { tidyAccounts } from '../src/worker/housekeeping.js';
import { processOutbox } from '../src/worker/outbox.js';
import { DEV_SIGN_IN_CODE, loadConfig } from '../src/config.js';
import { startApp, type Harness, place } from './harness.js';
import {
  NOTICE_VERSION,
  newAddress,
  newPhone,
  UserClient,
} from './user-client.js';

let api: Harness;
let client: UserClient;
const DAY = 24 * 60 * 60 * 1000;
const code = DEV_SIGN_IN_CODE;

beforeAll(async () => {
  api = await startApp({ TRUST_PROXY_HOPS: '1' });
  client = new UserClient(api);
});
afterAll(() => api.app.close());

const verify = (challengeId: string, body: object, status: number) =>
  client.call(undefined, 'post', '/auth/otp/verify', {
    body: { challengeId, platform: 'ios', ...body },
    headers: newAddress(),
    status,
  });

describe('before there is a notice', () => {
  it('keeps accounts closed in the app', async () => {
    await client.setNotice(new Date(Date.now() + DAY));
    expect((await api.get('/app-config')).features.accounts).toBe(false);
    await client.notice();
    expect((await api.get('/app-config')).features.accounts).toBe(true);
  });

  it('refuses the development code in production', () => {
    const secret = 'x'.repeat(40);
    expect(() =>
      loadConfig({
        ...process.env,
        NODE_ENV: 'production',
        CURSOR_SECRET: secret,
        CHANNEL_HASH_KEY: secret,
        ACCOUNT_SECRET: secret,
        WEB_CLIENT_KEY: secret,
      }),
    ).toThrow('SMS_PROVIDER=dev');
  });
});

describe('sign-in', () => {
  it('answers alike for a number with and without an account', async () => {
    const known = await client.signInUser();
    const [a, b] = [
      await client.code(known.phone),
      await client.code(newPhone()),
    ];
    expect(Object.keys(a)).toEqual(Object.keys(b));
    expect(a.resendAfterSeconds).toBe(b.resendAfterSeconds);
  });

  it('keeps the number and the code out of the database as plain text', async () => {
    const phone = newPhone();
    const { challengeId } = await client.code(phone);
    const row = await api.prisma.otpChallenge.findUniqueOrThrow({
      where: { id: challengeId },
    });
    const text = JSON.stringify({
      ...row,
      phoneCiphertext: Buffer.from(row.phoneCiphertext).toString('latin1'),
    });
    expect(text).not.toContain(phone.slice(3));
    expect(text).not.toContain(`"${code}"`);
  });

  it('ends a code after five wrong tries, after five minutes and after one use', async () => {
    const guessed = await client.code(newPhone());
    for (let i = 0; i < 5; i++)
      expect(
        (await verify(guessed.challengeId, { code: '000000' }, 400)).code,
      ).toBe('OTP_INVALID');
    expect((await verify(guessed.challengeId, { code }, 400)).code).toBe(
      'OTP_EXPIRED',
    );

    const late = await client.code(newPhone());
    await api.prisma.otpChallenge.update({
      where: { id: late.challengeId },
      data: { expiresAt: new Date() },
    });
    await verify(late.challengeId, { code }, 400);

    const used = await client.code(newPhone());
    expect(await verify(used.challengeId, { code }, 200)).toMatchObject({
      isNewAccount: true,
    });
    await verify(used.challengeId, { code }, 400);
  });

  it('counts parallel guesses', async () => {
    const { challengeId } = await client.code(newPhone());
    const answers = await Promise.all(
      Array.from({ length: 12 }, () =>
        api.http
          .post('/api/v1/auth/otp/verify')
          .set(newAddress())
          .send({ challengeId, code: '000000', platform: 'ios' }),
      ),
    );
    const wrong = answers.filter((a) => a.body.code === 'OTP_INVALID');
    expect(wrong).toHaveLength(5);
  });

  it('limits codes for a number and for an address, and says when to come back', async () => {
    const phone = newPhone();
    for (let i = 0; i < 3; i++) await client.code(phone);
    const refused = await api.http
      .post('/api/v1/auth/otp/request')
      .set(newAddress())
      .send({ phone, purpose: 'LOGIN' });
    expect(refused.status).toBe(429);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(3000);

    const headers = newAddress();
    for (let i = 0; i < 10; i++)
      await client.code(newPhone(), 'LOGIN', { headers });
    await client.code(newPhone(), 'LOGIN', { headers, status: 429 });
  });

  it('gives one account to two devices that join at the same moment', async () => {
    const phone = newPhone();
    const [a, b] = [await client.code(phone), await client.code(phone)];
    const pairs = await Promise.all([
      verify(a.challengeId, { code }, 200),
      verify(b.challengeId, { code }, 200),
    ]);
    const ids = await Promise.all(
      pairs.map((p) => client.call(p.accessToken, 'get', '/account')),
    );
    expect(ids[0].id).toBe(ids[1].id);
  });

  it('never opens an admin route', async () => {
    const user = await client.signInUser();
    await user.call('get', '/admin/me', { status: 401 });
    await user.call('get', '/admin/users', { status: 401 });
  });
});

describe('sessions', () => {
  it('signs a device out when an old refresh token comes back', async () => {
    const user = await client.signInUser();
    const refresh = (refreshToken: string, status = 200) =>
      client.call(undefined, 'post', '/auth/refresh', {
        body: { refreshToken },
        status,
      });
    const next = await refresh(user.refreshToken);
    await client.call(next.accessToken, 'get', '/account');
    await refresh(user.refreshToken, 401);
    await refresh(next.refreshToken, 401);
    await client.call(next.accessToken, 'get', '/account', { status: 401 });
  });

  it('lists devices and signs one out at once', async () => {
    const first = await client.signInUser();
    const second = await client.signInUser(first.phone);
    const { items } = await second.call('get', '/auth/sessions');
    expect(items).toHaveLength(2);
    const other = items.find((s: any) => !s.isCurrent);
    await second.call('delete', '/auth/sessions/{id}', {
      ids: { id: other.id },
      status: 204,
    });
    await first.call('get', '/account', { status: 401 });

    const stranger = await client.signInUser();
    const mine = (await second.call('get', '/auth/sessions')).items[0];
    await stranger.call('delete', '/auth/sessions/{id}', {
      ids: { id: mine.id },
      status: 404,
    });
    await second.call('post', '/auth/logout', { status: 204 });
    await second.call('get', '/account', { status: 401 });
  });

  it('refuses a token that was changed or is too old', async () => {
    const user = await client.signInUser();
    const [body, signature] = user.token.split('.');
    const [id] = JSON.parse(Buffer.from(body!, 'base64url').toString());
    const longer = Buffer.from(JSON.stringify([id, Date.now() + DAY])).toString(
      'base64url',
    );
    for (const token of [`${longer}.${signature}`, 'nonsense', `${body}.`])
      await client.call(token, 'get', '/account', { status: 401 });
  });
});

describe('account', () => {
  it('shows the own number masked and saves language and home', async () => {
    const user = await client.signInUser();
    const account = await user.call('patch', '/account', {
      body: { preferredLocale: 'hi', homeLocationId: place('sample-ward-5') },
    });
    expect(account).toMatchObject({
      phoneMasked: `•••••${user.phone.slice(-3)}`,
      preferredLocale: 'hi',
      trustTier: 'NEWLY_VERIFIED',
      adultDeclared: false,
      requestsLeftToday: 3,
      homeLocation: { id: place('sample-ward-5') },
    });
  });

  it('records a consent with its notice and keeps it after withdrawal', async () => {
    const user = await client.signInUser();
    const body = {
      purpose: 'MARKETING',
      policyVersion: NOTICE_VERSION,
      locale: 'hi',
    };
    const given = await user.call('post', '/consents', { body, status: 201 });
    expect(await user.call('post', '/consents', { body, status: 201 })).toEqual(
      given,
    );
    await user.call('post', '/consents', {
      body: { ...body, policyVersion: '0.9' },
      status: 409,
    });
    const stranger = await client.signInUser();
    await stranger.call('delete', '/consents/{id}', {
      ids: { id: given.id },
      status: 404,
    });
    await user.call('delete', '/consents/{id}', {
      ids: { id: given.id },
      status: 204,
    });
    const { items } = await user.call('get', '/consents');
    expect(items).toMatchObject([
      { purpose: 'MARKETING', policyVersion: '1.0', status: 'WITHDRAWN' },
    ]);
    expect(items[0].withdrawnAt).toBeDefined();
  });

  it('takes one open privacy request of each kind', async () => {
    const user = await client.signInUser();
    const ask = (status: number) =>
      user.call('post', '/privacy/requests', {
        body: { type: 'ACCESS' },
        status,
      });
    const request = await ask(201);
    expect(new Date(request.dueAt).getTime()).toBeGreaterThan(Date.now());
    await ask(409);
    expect((await user.call('get', '/privacy/requests')).items).toHaveLength(1);
  });

  // AC-13
  it('hides a deleted account at once and erases it after seven days', async () => {
    const user = await client.listed('Deletable Person', {
      profession: 'Beekeeper',
    });
    const viewer = await client.signInUser();
    const open = (status: number) =>
      viewer.call('get', '/directory/entities/{id}', {
        ids: { id: user.profileId },
        status,
      });
    await open(200);
    const wrong = await client.code(newPhone(), 'ACCOUNT_DELETION');
    await user.call('delete', '/account', {
      body: { challengeId: wrong.challengeId, code },
      status: 400,
    });
    const { challengeId } = await client.code(user.phone, 'ACCOUNT_DELETION');
    const receipt = await user.call('delete', '/account', {
      body: { challengeId, code },
      status: 202,
    });
    expect(receipt.retained).toContain('SECURITY_LOG');
    await open(404);
    await user.call('get', '/account', { status: 401 });

    await tidyAccounts(api.prisma, new Date(Date.now() + 6 * DAY));
    const row = () =>
      api.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect((await row()).status).toBe('DELETION_PENDING');
    await tidyAccounts(api.prisma, new Date(Date.now() + 8 * DAY));
    expect(await row()).toMatchObject({
      status: 'DELETED',
      phoneHash: null,
      phoneCiphertext: null,
    });
    expect(
      await api.prisma.directoryEntity.count({ where: { id: user.profileId } }),
    ).toBe(0);
    expect(
      await api.prisma.privacyRequest.findUniqueOrThrow({
        where: { id: receipt.requestId },
      }),
    ).toMatchObject({ status: 'COMPLETED' });
  });

  it('keeps the account when the person signs in again in time', async () => {
    const user = await client.listed('Undecided Person');
    const { challengeId } = await client.code(user.phone, 'ACCOUNT_DELETION');
    await user.call('delete', '/account', {
      body: { challengeId, code },
      status: 202,
    });
    const back = await client.signInUser(user.phone);
    expect(back.id).toBe(user.id);
    const [profile] = (await back.call('get', '/profiles/me')).items;
    expect(profile.isDiscoverable).toBe(false);
    while (await processOutbox(api.prisma));
    await tidyAccounts(api.prisma, new Date(Date.now() + 8 * DAY));
    const row = await api.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(row.status).toBe('ACTIVE');
  });

  it('refuses sign-in to a suspended account', async () => {
    const user = await client.signInUser();
    await api.prisma.user.update({
      where: { id: user.id },
      data: { status: 'SUSPENDED' },
    });
    await user.call('get', '/account', { status: 401 });
    const { challengeId } = await client.code(user.phone);
    expect((await verify(challengeId, { code }, 403)).code).toBe(
      'ACCOUNT_SUSPENDED',
    );
  });

  it('raises the limits after a clean month', async () => {
    const [clean, noted] = [
      await client.signInUser(),
      await client.signInUser(),
    ];
    const past = new Date(Date.now() - 31 * DAY);
    await api.prisma.user.updateMany({
      where: { id: { in: [clean.id, noted.id] } },
      data: { createdAt: past, trustTierChangedAt: past },
    });
    await api.prisma.riskSignal.create({
      data: { userId: noted.id, kind: 'test', score: 1 },
    });
    await tidyAccounts(api.prisma);
    expect((await clean.call('get', '/account')).requestsLeftToday).toBe(10);
    expect((await noted.call('get', '/account')).requestsLeftToday).toBe(3);
  });
});
