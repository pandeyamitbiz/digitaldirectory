import { randomUUID } from 'node:crypto';
import { AdminClient, type Person } from './admin-client.js';
import { startApp, type Harness } from './harness.js';
import { NOTICE_VERSION, UserClient } from './user-client.js';

let api: Harness;
let client: UserClient;
const DAY = 24 * 60 * 60 * 1000;
type Listed = Awaited<ReturnType<UserClient['listed']>>;

beforeAll(async () => {
  api = await startApp({ TRUST_PROXY_HOPS: '1' });
  client = new UserClient(api);
  await client.notice();
});
afterAll(() => api.app.close());

const act = (
  who: Person,
  id: string,
  action: string,
  body?: object,
  status = 200,
) =>
  who.call('post', `/contact-requests/{id}/${action}`, {
    ids: { id },
    body,
    status,
  });
const accept = (who: Person, id: string, body: object = {}, status = 200) =>
  act(
    who,
    id,
    'accept',
    {
      shareChannelIds: [],
      allowMessaging: true,
      policyVersion: NOTICE_VERSION,
      ...body,
    },
    status,
  );
const addPhone = (who: Person, value: string) =>
  who.call('post', '/profiles/me/contact-methods', {
    body: { kind: 'PHONE', value },
    status: 201,
  });
const reveal = (who: Person, permissionId: string, status = 200) =>
  who.call('post', '/contacts/{permissionId}/reveal', {
    ids: { permissionId },
    status,
  });
const pairUp = async (name: string): Promise<[Listed, Listed]> => [
  await client.listed(`${name} Giver`),
  await client.listed(`${name} Asker`),
];

describe('contact requests', () => {
  // E14-02, E14-03
  it('releases only the picked channel, until it is taken back', async () => {
    const [giver, asker] = await pairUp('Share');
    const shared = await addPhone(giver, giver.phone);
    await addPhone(giver, '+917000099999');
    expect(shared.verifiedAt).toBeDefined();
    const request = await client.ask(asker, giver.profileId, {
      body: { message: 'Can you fix my cooler?' },
    });
    const incoming = await giver.call('get', '/contact-requests/incoming', {
      query: { status: 'PENDING' },
    });
    expect(incoming.items).toMatchObject([
      {
        purpose: 'HIRE_SERVICE',
        requester: {
          displayName: 'Share Asker',
          isNewAccount: true,
          badges: [{ type: 'PHONE' }],
        },
      },
    ]);
    await accept(asker, request.id, {}, 404);
    await accept(giver, request.id, { allowMessaging: false }, 400);
    await accept(giver, request.id, { shareChannelIds: [randomUUID()] }, 400);
    await accept(giver, request.id, {
      shareChannelIds: [shared.id],
      allowMessaging: false,
    });
    await accept(giver, request.id, {}, 409);

    const [contact] = (await asker.call('get', '/contacts')).items;
    expect(contact.person.displayName).toBe('Share Giver');
    expect(contact.receivedPermissions).toHaveLength(1);
    const [{ permissionId, maskedValue }] = contact.receivedPermissions;
    expect(maskedValue).not.toContain(giver.phone.slice(3, 10));
    expect((await reveal(asker, permissionId)).value).toBe(giver.phone);
    expect(
      await api.prisma.auditLog.count({
        where: { action: 'contact.revealed', objectId: permissionId },
      }),
    ).toBe(1);
    await reveal(await client.signInUser(), permissionId, 404);
    await asker.call('delete', '/contact-permissions/{id}', {
      ids: { id: permissionId },
      status: 404,
    });
    await giver.call('delete', '/contact-permissions/{id}', {
      ids: { id: permissionId },
      status: 204,
    });
    await reveal(asker, permissionId, 404);
    const sharing = (await giver.call('get', '/consents')).items.filter(
      (c: any) => c.purpose === 'CONTACT_SHARING',
    );
    expect(sharing.map((c: any) => c.status)).toEqual(['WITHDRAWN']);
  });

  it('stops sharing on the chosen date and when the channel is removed', async () => {
    const [giver, asker] = await pairUp('Ending');
    const channel = await addPhone(giver, giver.phone);
    const request = await client.ask(asker, giver.profileId);
    const connection = await accept(giver, request.id, {
      shareChannelIds: [channel.id],
      expiresAt: new Date(Date.now() + DAY).toISOString(),
    });
    const { permissionId } = connection.grantedPermissions[0];
    await reveal(asker, permissionId);
    await api.prisma.contactPermission.update({
      where: { id: permissionId },
      data: { expiresAt: new Date() },
    });
    await reveal(asker, permissionId, 404);
    await giver.call('delete', '/profiles/me/contact-methods/{id}', {
      ids: { id: channel.id },
      status: 204,
    });
    expect(
      (await giver.call('get', '/profiles/me/contact-methods')).items,
    ).toEqual([]);
  });

  // AC-05, SEC-015
  it('gives nothing after a no, and waits 30 days before the next try', async () => {
    const [giver, asker] = await pairUp('Refusing');
    const request = await client.ask(asker, giver.profileId);
    await act(giver, request.id, 'reject', {});
    const [mine] = (await asker.call('get', '/contact-requests/outgoing'))
      .items;
    expect(mine.status).toBe('REJECTED');
    expect((await asker.call('get', '/contacts')).items).toEqual([]);
    const again = await client.ask(asker, giver.profileId, { status: 429 });
    expect(again.code).toBe('COOLDOWN_ACTIVE');
    await api.prisma.contactRequest.update({
      where: { id: request.id },
      data: { respondedAt: new Date(Date.now() - 31 * DAY) },
    });
    await client.ask(asker, giver.profileId);
  });

  it('does not let a withdrawal or a second profile get around the wait', async () => {
    const [giver, asker] = await pairUp('Persistent');
    const request = await client.ask(asker, giver.profileId);
    await act(asker, request.id, 'withdraw');
    await act(asker, request.id, 'withdraw', undefined, 409);
    const personal = await giver.call('patch', '/profiles/me', {
      body: { displayName: 'Persistent Giver at home' },
    });
    await client.show({ ...giver, type: 'PERSONAL' }, []);
    await client.ask(asker, personal.id, { status: 429 });
  });

  // SEC-004, E14-01
  it('keeps to the daily quota, which administrators can change', async () => {
    const asker = await client.member('Busy Asker');
    const targets = await Promise.all(
      ['A', 'B', 'C', 'D', 'E'].map((n) => client.listed(`Quota ${n}`)),
    );
    const key = randomUUID();
    const first = await client.ask(asker, targets[0]!.profileId, { key });
    const repeat = await client.ask(asker, targets[0]!.profileId, { key });
    expect(repeat.id).toBe(first.id);
    await client.ask(asker, targets[0]!.profileId, { status: 409 });
    // Sent at the same moment: still only two more.
    const answers = await Promise.all(
      targets.slice(1).map((t) =>
        api.http
          .post('/api/v1/contact-requests')
          .set({
            Authorization: `Bearer ${asker.token}`,
            'Idempotency-Key': randomUUID(),
          })
          .send({ targetEntityId: t.profileId, purpose: 'HIRE_SERVICE' }),
      ),
    );
    expect(answers.map((a) => a.status).sort((a, b) => a - b)).toEqual([
      201, 201, 429, 429,
    ]);
    const refused = answers.find((a) => a.status === 429)!;
    expect(refused.body.code).toBe('REQUEST_QUOTA_REACHED');
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(80_000);
    expect((await asker.call('get', '/account')).requestsLeftToday).toBe(0);

    const limit = {
      tier_key: {
        tier: 'NEWLY_VERIFIED',
        key: 'contact_requests_per_day',
      },
    } as const;
    await api.prisma.abuseLimit.update({ where: limit, data: { value: 4 } });
    expect((await asker.call('get', '/account')).requestsLeftToday).toBe(1);
    await api.prisma.abuseLimit.update({ where: limit, data: { value: 3 } });
    // E15-04
    await api.prisma.user.update({
      where: { id: asker.id },
      data: { trustTier: 'SUSPICIOUS' },
    });
    expect((await asker.call('get', '/account')).requestsLeftToday).toBe(0);
  });

  it('needs an adult with a name, a clean text and a real target', async () => {
    const giver = await client.listed('Guarded Giver');
    const nobody = await client.signInUser();
    await client.ask(nobody, giver.profileId, { status: 403 });
    await nobody.call('patch', '/account', { body: { adultDeclared: true } });
    expect(
      (await client.ask(nobody, giver.profileId, { status: 409 })).code,
    ).toBe('PROFILE_REQUIRED');
    const asker = await client.member('Guarded Asker');
    const bad = await client.ask(asker, giver.profileId, {
      body: { message: 'Call me on 98765 43210' },
      status: 400,
    });
    expect(bad.code).toBe('CONTACT_DETAIL_IN_TEXT');
    await client.ask(asker, asker.profileId, { status: 403 });
    await client.ask(asker, randomUUID(), { status: 403 });
    await client.ask(asker, giver.profileId, {
      body: { purpose: 'OFFICIAL' },
      status: 400,
    });
  });

  // SEC-007
  it('takes sales offers only from people who agreed to them', async () => {
    const [giver, asker] = await pairUp('Sales');
    const offer = { body: { purpose: 'COMMERCIAL_OFFER' } };
    await client.ask(asker, giver.profileId, { ...offer, status: 403 });
    await giver.call('post', '/consents', {
      body: {
        purpose: 'COMMERCIAL_CONTACT',
        policyVersion: NOTICE_VERSION,
        locale: 'en',
      },
      status: 201,
    });
    await client.ask(asker, giver.profileId, offer);
  });

  it('marks the same text sent to many people', async () => {
    const asker = await client.member('Copy Asker');
    for (const n of ['A', 'B', 'C']) {
      const target = await client.listed(`Copy ${n}`);
      await client.ask(asker, target.profileId, {
        body: { message: 'Best loans for you' },
      });
    }
    expect(
      await api.prisma.riskSignal.findMany({ where: { userId: asker.id } }),
    ).toMatchObject([{ kind: 'same_text_to_many_people' }]);
  });
});

describe('blocking', () => {
  // AC-06, E15-02, E14-04
  it('ends everything between two people and does not say why', async () => {
    const [giver, asker] = await pairUp('Block');
    const channel = await addPhone(giver, giver.phone);
    const request = await client.ask(asker, giver.profileId);
    const { conversationId, grantedPermissions } = await accept(
      giver,
      request.id,
      { shareChannelIds: [channel.id] },
    );
    const send = (who: Person, status: number) =>
      who.call('post', '/conversations/{id}/messages', {
        ids: { id: conversationId },
        body: { body: 'Hello' },
        status,
      });
    await send(asker, 201);
    await giver.call('post', '/users/{id}/block', {
      ids: { id: asker.profileId },
      status: 204,
    });
    await send(asker, 409);
    await send(giver, 409);
    await reveal(asker, grantedPermissions[0].permissionId, 404);
    expect((await asker.call('get', '/contacts')).items).toEqual([]);
    for (const [who, target] of [
      [asker, giver],
      [giver, asker],
    ] as const) {
      await who.call('get', '/directory/entities/{id}', {
        ids: { id: target.profileId },
        status: 404,
      });
      const blocked = await client.ask(who, target.profileId, { status: 403 });
      const missing = await client.ask(who, randomUUID(), { status: 403 });
      const { requestId: _a, ...a } = blocked;
      const { requestId: _b, ...b } = missing;
      expect(a).toEqual(b);
    }
    expect((await giver.call('get', '/users/blocked')).items).toMatchObject([
      { id: asker.profileId, displayName: 'Block Asker' },
    ]);
    expect((await asker.call('get', '/users/blocked')).items).toEqual([]);
    await giver.call('delete', '/users/{id}/block', {
      ids: { id: asker.profileId },
      status: 204,
    });
    await asker.call('get', '/directory/entities/{id}', {
      ids: { id: giver.profileId },
    });
  });

  it('answers 404 for a hidden profile and for no profile', async () => {
    const hidden = await client.member('Hidden Person');
    const user = await client.signInUser();
    for (const id of [hidden.profileId, randomUUID()])
      await user.call('post', '/users/{id}/block', {
        ids: { id },
        status: 404,
      });
  });
});

describe('messages', () => {
  // SEC-002
  it('stay between the two people of an accepted request', async () => {
    const [giver, asker] = await pairUp('Message');
    const request = await client.ask(asker, giver.profileId);
    const { conversationId: id, id: connection } = await accept(
      giver,
      request.id,
    );
    const path = '/conversations/{id}/messages';
    const say = (who: Person, body: string, status = 201) =>
      who.call('post', path, { ids: { id }, body: { body }, status });
    await say(asker, 'Is Monday fine?');
    await say(asker, 'Or Tuesday? I did B.Com there.');
    expect((await say(asker, 'see http://bad.example', 400)).code).toBe(
      'LINK_IN_TEXT',
    );
    const inbox = () =>
      giver.call('get', '/conversations').then((r) => r.items[0]);
    expect(await inbox()).toMatchObject({
      unreadCount: 2,
      isClosed: false,
      with: { displayName: 'Message Asker' },
    });
    const { items } = await giver.call('get', path, { ids: { id } });
    expect(items.map((m: any) => [m.body, m.senderIsMe])).toEqual([
      ['Or Tuesday? I did B.Com there.', false],
      ['Is Monday fine?', false],
    ]);
    expect((await inbox()).unreadCount).toBe(0);
    const stranger = await client.signInUser();
    await stranger.call('get', path, { ids: { id }, status: 404 });
    await say(stranger, 'Hi', 404);

    // E14-06
    const notices = (await giver.call('get', '/notifications')).items;
    expect(notices.map((n: any) => n.kind)).toEqual([
      'message_received',
      'request_received',
    ]);
    expect(JSON.stringify(notices)).not.toMatch(/Asker|Monday|HIRE/);
    await giver.call('post', '/notifications/read', { status: 204 });

    await asker.call('delete', '/connections/{id}', {
      ids: { id: connection },
      status: 204,
    });
    await say(giver, 'Still there?', 409);
    expect((await inbox()).isClosed).toBe(true);
  });
});

describe('reports', () => {
  it('open one case for each subject, with the reported words only', async () => {
    const [giver, asker] = await pairUp('Report');
    const request = await client.ask(asker, giver.profileId, {
      body: { message: 'Pay a fee first' },
    });
    const file = (who: Person, body: object, status = 201) =>
      who.call('post', '/reports', { body, status });
    await file(giver, { userRequestId: request.id, reason: 'SPAM' });
    await file(giver, {
      userRequestId: request.id,
      reason: 'FRAUD',
      alsoBlock: true,
    });
    const cases = await api.prisma.moderationCase.findMany({
      where: { subjectUserId: asker.id },
      include: { abuseReports: true },
    });
    expect(cases).toHaveLength(1);
    expect(cases[0]!.severity).toBe('HIGH');
    expect(cases[0]!.dueAt.getTime()).toBeLessThan(Date.now() + DAY + 1000);
    expect(cases[0]!.abuseReports[0]!.details).toContain('Pay a fee first');
    await client.ask(asker, giver.profileId, { status: 403 });
    expect((await giver.call('get', '/reports')).items).toHaveLength(2);
    await file(giver, { reason: 'SPAM' }, 400);
    await file(giver, { entityId: giver.profileId, reason: 'SPAM' }, 400);
    await file(asker, { messageId: randomUUID(), reason: 'SPAM' }, 404);
  });

  // SEC-008
  it('hide a profile reported as a child until a moderator decides', async () => {
    const person = await client.listed('Maybe Minor');
    const reporter = await client.signInUser();
    const open = (status: number) =>
      reporter.call('get', '/directory/entities/{id}', {
        ids: { id: person.profileId },
        status,
      });
    await reporter.call('post', '/reports', {
      body: { entityId: person.profileId, reason: 'CHILD_SAFETY' },
      status: 201,
    });
    await open(404);
    expect((await client.show(person, [], {}, { status: 409 })).code).toBe(
      'PROFILE_SUSPENDED',
    );
    const moderator = await new AdminClient(api).person(
      'contact-moderator',
      'moderator',
    );
    const { id } = await api.prisma.moderationCase.findFirstOrThrow({
      where: { subjectEntityId: person.profileId },
    });
    for (const action of ['TAKE', 'DISMISS'])
      await moderator.call('post', '/admin/moderation/cases/{id}/actions', {
        ids: { id },
        body: { action, reason: 'Checked, an adult' },
      });
    await open(200);
  });

  it('answers a request with a report and a block in one step', async () => {
    const [giver, asker] = await pairUp('Three');
    const request = await client.ask(asker, giver.profileId);
    await act(giver, request.id, 'reject', {
      blockRequester: true,
      reportReason: 'HARASSMENT',
    });
    expect((await giver.call('get', '/users/blocked')).items).toHaveLength(1);
    expect((await giver.call('get', '/reports')).items).toHaveLength(1);
  });

  it('keep a restricted account from reaching or being found', async () => {
    const [giver, asker] = await pairUp('Restricted');
    await api.prisma.user.update({
      where: { id: asker.id },
      data: { status: 'RESTRICTED' },
    });
    expect(
      (await client.ask(asker, giver.profileId, { status: 403 })).code,
    ).toBe('ACCOUNT_RESTRICTED');
    await giver.call('get', '/directory/entities/{id}', {
      ids: { id: asker.profileId },
      status: 404,
    });
  });
});
