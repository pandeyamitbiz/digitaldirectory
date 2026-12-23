import { processOutbox } from '../src/worker/outbox.js';
import { tidyAccounts, tidyBusinesses } from '../src/worker/housekeeping.js';
import type { Person } from './admin-client.js';
import { category, type Harness, listing, place, startApp } from './harness.js';
import { newPhone, NOTICE_VERSION, UserClient } from './user-client.js';

const DAY = 24 * 60 * 60 * 1000;
const reason = 'Checked by phone';
const startedAt = new Date();
let api: Harness;
let client: UserClient;
let officer: Person;
let editor: Person;
let moderator: Person;
beforeAll(async () => {
  api = await startApp({ TRUST_PROXY_HOPS: '1' });
  client = new UserClient(api);
  await client.notice();
  officer = await client.person('biz-officer', 'verification_officer');
  editor = await client.person('biz-editor', 'super_admin');
  moderator = await client.person('biz-moderator', 'moderator');
});
afterAll(async () => {
  // Other test files count what search finds.
  await api.prisma.directoryEntity.deleteMany({
    where: { type: 'ORGANIZATION', createdAt: { gte: startedAt } },
  });
  await index();
  await api.app.close();
});

const index = async () => {
  while (await processOutbox(api.prisma));
};
const adult = async () => {
  const person = await client.signInUser();
  await person.call('patch', '/account', { body: { adultDeclared: true } });
  return person;
};
const input = (name: string, more: object = {}) => ({
  name,
  categoryIds: [category('BUSINESS', 'grocery')],
  locationId: place('jaunpur'),
  publicPhone: '+915450000901',
  ...more,
});
const statusOf = async (id: string) =>
  (await api.prisma.directoryEntity.findUniqueOrThrow({ where: { id } }))
    .status;

/** A business that its owner added and the team published. */
async function published(owner: Person, name: string) {
  const { id } = await owner.call('post', '/businesses', {
    status: 201,
    body: input(name),
  });
  const { version } = await editor.call('get', '/admin/entities/{id}', {
    ids: { id },
  });
  await editor.call('post', '/admin/entities/{id}/decision', {
    ids: { id },
    body: { version, decision: 'PUBLISH', reason },
  });
  return id as string;
}

/** A listing nobody has claimed. */
const unclaimed = async (displayName: string) =>
  (
    await api.prisma.directoryEntity.create({
      data: {
        type: 'ORGANIZATION',
        status: 'PUBLISHED',
        isDiscoverable: true,
        displayName,
        organization: { create: { kind: 'BUSINESS' } },
      },
    })
  ).id;

async function join(owner: Person, id: string, role: string) {
  const person = await adult();
  await owner.call('post', '/businesses/{id}/members', {
    status: 201,
    ids: { id },
    body: { phone: person.phone, role },
  });
  const [invite] = (await person.call('get', '/businesses/invites')).items;
  expect(invite).toMatchObject({ organizationId: id, role });
  await person.call('post', '/businesses/invites/{id}/accept', {
    ids: { id: invite.id },
    status: 204,
  });
  return person;
}

describe('adding a business', () => {
  it('stays hidden until our team has checked it', async () => {
    const owner = await adult();
    const made = await owner.call('post', '/businesses', {
      status: 201,
      body: input('Sample new grocery', {
        addressLine: 'Near the clock tower',
      }),
    });
    expect(made).toMatchObject({
      status: 'PENDING_REVIEW',
      role: 'OWNER',
      publicPhone: '+915450000901',
      branches: [{ addressLine: 'Near the clock tower', isPrimary: true }],
    });
    await api.get('/directory/entities/{id}', {}, { id: made.id, status: 404 });
    const { version } = await editor.call('get', '/admin/entities/{id}', {
      ids: { id: made.id },
    });
    await editor.call('post', '/admin/entities/{id}/decision', {
      ids: { id: made.id },
      body: { version, decision: 'RETURN', reason: 'Write the full name' },
    });
    const back = await owner.call('get', '/businesses/{id}', {
      ids: { id: made.id },
    });
    expect(back).toMatchObject({
      status: 'DRAFT',
      returnedBecause: 'Write the full name',
    });
    const again = await owner.call('patch', '/businesses/{id}', {
      ids: { id: made.id },
      body: { name: 'Sample new grocery store' },
    });
    expect(again).toMatchObject({
      status: 'PENDING_REVIEW',
      name: 'Sample new grocery store',
    });
    expect((await owner.call('get', '/notifications')).items[0].kind).toBe(
      'business_reviewed',
    );
  });

  it('refuses wrong input and more than three at once', async () => {
    const owner = await adult();
    const send = (body: object, status: number) =>
      owner.call('post', '/businesses', { body, status });
    await send(input('Call 98765 43210 now'), 400);
    await send(input('Sample shop', { categoryIds: [] }), 400);
    await send(input('Sample shop', { publicPhone: '12' }), 400);
    await send(input('Sample shop', { locationId: listing('none') }), 400);
    for (const n of [1, 2, 3]) await send(input(`Sample shop ${n}`), 201);
    await send(input('Sample shop 4'), 409);
    const minor = await client.signInUser();
    await minor.call('post', '/businesses', {
      body: input('Sample shop'),
      status: 403,
    });
  });
});

describe('claiming a business', () => {
  it('gives nobody access before a decision, and only one person after it', async () => {
    const organizationId = await unclaimed('Sample wanted shop');
    const [a, b] = [await adult(), await adult()];
    const claim = (who: Person, body: object, status = 201) =>
      who.call('post', '/businesses/claim', {
        body: { organizationId, ...body },
        status,
      });
    await claim(a, { method: 'REGISTRATION' }, 400);
    await claim(a, { method: 'OTHER' }, 400);
    const first = await claim(a, {
      method: 'REGISTRATION',
      reference: 'UDYAM-UP-00-0000001',
    });
    await claim(a, { method: 'PUBLIC_PHONE' }, 409);
    const second = await claim(b, { method: 'PUBLIC_PHONE' });
    for (const who of [a, b]) {
      expect((await who.call('get', '/businesses/mine')).items).toEqual([]);
      for (const [method, path] of [
        ['get', '/businesses/{id}'],
        ['get', '/businesses/{id}/members'],
        ['get', '/businesses/{id}/enquiries'],
        ['get', '/businesses/{id}/stats'],
      ] as const)
        await who.call(method, path, {
          ids: { id: organizationId },
          status: 404,
        });
    }

    // The proof is encrypted, and each look at it is recorded.
    const stored = await api.prisma.businessClaim.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(Buffer.from(stored.proofCiphertext!).toString()).not.toContain(
      'UDYAM',
    );
    expect(
      await officer.call('get', '/admin/business-claims/{id}/evidence', {
        ids: { id: first.id },
      }),
    ).toEqual({ method: 'REGISTRATION', reference: 'UDYAM-UP-00-0000001' });
    await editor.call('get', '/admin/business-claims/{id}/evidence', {
      ids: { id: first.id },
      status: 403,
    });
    expect(
      await api.prisma.auditLog.count({
        where: { objectId: first.id, action: 'evidence.viewed' },
      }),
    ).toBe(1);

    const decide = (id: string, decision: string) =>
      officer.call('post', '/admin/business-claims/{id}/decision', {
        ids: { id },
        body: { decision, reason },
      });
    await decide(first.id, 'APPROVE');
    await decide(second.id, 'REJECT');
    expect((await a.call('get', '/businesses/mine')).items).toMatchObject([
      { id: organizationId, role: 'OWNER' },
    ]);
    expect((await b.call('get', '/businesses/mine')).items).toEqual([]);
    expect((await b.call('get', '/businesses/claims')).items).toMatchObject([
      { status: 'REJECTED', decisionNote: reason },
    ]);
    expect((await b.call('get', '/notifications')).items[0].kind).toBe(
      'claim_decided',
    );
    await claim(await adult(), { method: 'PUBLIC_PHONE' }, 409);
    await officer.call('get', '/admin/business-claims/{id}/evidence', {
      ids: { id: first.id },
      status: 409,
    });
  });

  it('refuses official listings, and lets a person withdraw', async () => {
    const person = await adult();
    const claim = (organizationId: string, status: number) =>
      person.call('post', '/businesses/claim', {
        body: { organizationId, method: 'PUBLIC_PHONE' },
        status,
      });
    await claim(listing('sample-municipal-office'), 404);
    const hospital = await unclaimed('Sample emergency hospital');
    const { id: categoryId } = await api.prisma.category.findFirstOrThrow({
      where: { kind: 'EMERGENCY' },
    });
    await api.prisma.emergencyListing.create({
      data: {
        entityId: hospital,
        categoryId,
        serviceClass: 'COMMERCIAL',
        approvedAt: new Date(),
      },
    });
    await claim(hospital, 409);
    const organizationId = await unclaimed('Sample left shop');
    const { id } = await claim(organizationId, 201);
    const withdraw = (status: number) =>
      person.call('post', '/businesses/claims/{id}/withdraw', {
        ids: { id },
        status,
      });
    await withdraw(200);
    await withdraw(409);
    const { claimState } = await api.prisma.organization.findUniqueOrThrow({
      where: { entityId: organizationId },
    });
    expect(claimState).toBe('UNCLAIMED');
  });
});

describe('changing a public listing', () => {
  it('keeps the old name and phone until someone agrees', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample steady shop');
    const change = (body: object) =>
      owner.call('patch', '/businesses/{id}', { ids: { id }, body });
    const saved = await change({
      name: 'Sample renamed shop',
      publicPhone: '+915450000902',
      summary: 'Rice, flour and pulses',
      services: [{ name: 'Home delivery' }],
      hours: [{ dayOfWeek: 1, opensMinute: 540, closesMinute: 1080 }],
    });
    expect(saved).toMatchObject({
      status: 'PUBLISHED',
      name: 'Sample steady shop',
      pendingChange: {
        name: 'Sample renamed shop',
        publicPhone: '+915450000902',
      },
    });
    const seen = () => api.get('/directory/entities/{id}', {}, { id });
    expect(await seen()).toMatchObject({
      displayName: 'Sample steady shop',
      summary: 'Rice, flour and pulses',
      services: [{ name: 'Home delivery' }],
      publicChannels: [{ value: '+915450000901' }],
    });

    const waiting = async () =>
      (await editor.call('get', '/admin/business-changes')).items.find(
        (c: { id: string }) => c.id === id,
      );
    const old = await waiting();
    await change({ name: 'Sample better shop' });
    const decide = (changedAt: string, decision: string, status = 204) =>
      editor.call('post', '/admin/business-changes/{id}/decision', {
        ids: { id },
        body: { decision, reason, changedAt },
        status,
      });
    await decide(old.changedAt, 'APPROVE', 409);
    await moderator.call('get', '/admin/business-changes', { status: 403 });
    await decide((await waiting()).changedAt, 'APPROVE');
    expect(await seen()).toMatchObject({
      displayName: 'Sample better shop',
      publicChannels: [{ value: '+915450000902' }],
    });
    expect(await waiting()).toBeUndefined();

    await change({ name: 'Sample wrong shop' });
    await decide((await waiting()).changedAt, 'REJECT');
    expect((await seen()).displayName).toBe('Sample better shop');
    // Asking for what is public already leaves nothing to check.
    await change({ name: 'Sample other shop' });
    expect(await change({ name: 'Sample better shop' })).not.toHaveProperty(
      'pendingChange',
    );
    await owner.call('patch', '/businesses/{id}', {
      ids: { id },
      body: { summary: 'Write to shop@example.test' },
      status: 400,
    });
  });

  it('keeps one main branch', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample branch shop');
    const branches = async () =>
      (await owner.call('get', '/businesses/{id}', { ids: { id } })).branches;
    const [main] = await branches();
    const second = await owner.call('post', '/businesses/{id}/branches', {
      ids: { id },
      status: 201,
      body: {
        name: 'Second branch',
        locationId: place('jaunpur'),
        isPrimary: true,
      },
    });
    expect((await branches()).map((b: any) => b.isPrimary)).toEqual([
      true,
      false,
    ]);
    const path = '/businesses/{id}/branches/{branchId}';
    await owner.call('delete', path, {
      ids: { id, branchId: second.id },
      status: 204,
    });
    expect(await branches()).toMatchObject([{ id: main.id, isPrimary: true }]);
    const other = await published(await adult(), 'Sample far shop');
    await owner.call('delete', path, {
      ids: { id: other, branchId: main.id },
      status: 404,
    });
  });

  it('cannot be done while the listing is taken down', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample bad shop');
    await api.prisma.directoryEntity.update({
      where: { id },
      data: { status: 'SUSPENDED' },
    });
    await owner.call('patch', '/businesses/{id}', {
      ids: { id },
      body: { summary: 'New text' },
      status: 409,
    });
    expect(await statusOf(id)).toBe('SUSPENDED');
  });
});

describe('the team of a business', () => {
  it('answers alike for a number with an account and one without', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample inviting shop');
    const known = await adult();
    const invite = (phone: string, status = 201) =>
      owner.call('post', '/businesses/{id}/members', {
        ids: { id },
        body: { phone, role: 'STAFF' },
        status,
      });
    const [a, b] = [await invite(known.phone), await invite(newPhone())];
    expect(Object.keys(a)).toEqual(Object.keys(b));
    expect([a.status, b.status]).toEqual(['INVITED', 'INVITED']);
    await invite(known.phone);
    expect(
      (await known.call('get', '/notifications')).items.map((n: any) => n.kind),
    ).toEqual(['business_invite']);
    const stranger = await adult();
    const [mine] = (await known.call('get', '/businesses/invites')).items;
    await stranger.call('post', '/businesses/invites/{id}/accept', {
      ids: { id: mine.id },
      status: 404,
    });
    await known.call('post', '/businesses/invites/{id}/decline', {
      ids: { id: mine.id },
      status: 204,
    });
    expect((await known.call('get', '/businesses/mine')).items).toEqual([]);
    await invite(owner.phone, 400);
  });

  it('gives each role its own rights', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample team shop');
    const manager = await join(owner, id, 'MANAGER');
    const staff = await join(owner, id, 'STAFF');
    const edit = (who: Person, status: number) =>
      who.call('patch', '/businesses/{id}', {
        ids: { id },
        body: { summary: 'Open every day' },
        status,
      });
    await edit(manager, 200);
    await edit(staff, 403);
    await staff.call('get', '/businesses/{id}/stats', {
      ids: { id },
      status: 403,
    });
    for (const who of [manager, staff])
      await who.call('post', '/businesses/{id}/members', {
        ids: { id },
        body: { phone: newPhone(), role: 'OWNER' },
        status: 403,
      });
    const members = (
      await staff.call('get', '/businesses/{id}/members', { ids: { id } })
    ).items;
    expect(members.map((m: any) => m.role)).toEqual([
      'OWNER',
      'MANAGER',
      'STAFF',
    ]);
    const remove = (who: Person, memberId: string, status: number) =>
      who.call('delete', '/businesses/{id}/members/{memberId}', {
        ids: { id, memberId },
        status,
      });
    await remove(manager, members[2].id, 403);
    await remove(owner, members[0].id, 409);
    await remove(owner, members[1].id, 204);
    await edit(manager, 404);
    await remove(staff, members[2].id, 204);
    await staff.call('get', '/businesses/{id}', { ids: { id }, status: 404 });
  });
});

describe('enquiries', () => {
  const list = async (who: Person, id: string) =>
    (await who.call('get', '/businesses/{id}/enquiries', { ids: { id } }))
      .items;
  const write = (who: Person, id: string, body: string, status = 201) =>
    who.call('post', '/conversations/{id}/messages', {
      ids: { id },
      body: { body },
      status,
    });
  const ask = (who: Person, id: string, o = {}) =>
    client.ask(who, id, { body: { message: 'Do you have rice?' }, ...o });
  const read = async (who: Person, id: string) =>
    (await who.call('get', '/conversations/{id}/messages', { ids: { id } }))
      .items;

  it('is offered only by a business with someone to answer', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample open shop');
    const free = await unclaimed('Sample silent shop');
    const offer = async (entity: string) =>
      (await api.get('/directory/entities/{id}', {}, { id: entity }))
        .canRequestContact;
    expect([await offer(id), await offer(free)]).toEqual([true, false]);
    const customer = await adult();
    await ask(customer, free, { status: 403 });
    await client.ask(customer, id, { status: 400 });
    await ask(customer, id, {
      body: { message: 'Hello', purpose: 'MENTORSHIP' },
      status: 400,
    });
    await ask(owner, id, { status: 400 });
    await api.prisma.user.update({
      where: { id: owner.id },
      data: { status: 'SUSPENDED' },
    });
    expect(await offer(id)).toBe(false);
    await ask(customer, id, { status: 403 });
  });

  it('is shared by the team, and closed to everyone else', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample answering shop');
    const staff = await join(owner, id, 'STAFF');
    const customer = await client.member('Sample customer');
    const sent = await ask(customer, id);
    expect(sent).toMatchObject({
      status: 'PENDING',
      target: { displayName: 'Sample answering shop' },
      phoneShared: false,
    });
    const chat = sent.conversationId;
    await ask(customer, id, { status: 409 });
    await write(customer, chat, 'Hello?', 409);
    expect(await list(staff, id)).toMatchObject([
      { requester: { displayName: 'Sample customer' }, unreadCount: 1 },
    ]);
    expect(JSON.stringify(await list(staff, id))).not.toContain(
      customer.phone.slice(-6),
    );
    expect((await owner.call('get', '/businesses/mine')).items).toMatchObject([
      { newEnquiries: 1 },
    ]);
    const outsider = await adult();
    await outsider.call('get', '/conversations/{id}/messages', {
      ids: { id: chat },
      status: 404,
    });
    await write(outsider, chat, 'Hi', 404);

    await read(staff, chat);
    await write(staff, chat, 'Yes, we do');
    // Colleagues see one voice. The customer sees the business, never a person.
    expect(await read(owner, chat)).toMatchObject([
      { body: 'Yes, we do', senderIsMe: true },
      { senderIsMe: false },
    ]);
    const [mine] = (await customer.call('get', '/conversations')).items;
    expect(mine).toMatchObject({
      with: { displayName: 'Sample answering shop' },
      unreadCount: 1,
      isClosed: false,
    });
    expect((await staff.call('get', '/conversations')).items).toEqual([]);
    await write(customer, chat, 'Thank you');
    expect(await list(staff, id)).toMatchObject([
      { status: 'ACCEPTED', unreadCount: 1 },
    ]);

    // Who leaves the team loses the messages at once.
    const members = (
      await owner.call('get', '/businesses/{id}/members', { ids: { id } })
    ).items;
    await owner.call('delete', '/businesses/{id}/members/{memberId}', {
      ids: { id, memberId: members[1].id },
      status: 204,
    });
    await write(staff, chat, 'One more thing', 404);

    await owner.call('post', '/businesses/{id}/enquiries/{enquiryId}/close', {
      ids: { id, enquiryId: sent.id },
    });
    await write(customer, chat, 'Hello?', 409);
    await ask(customer, id, { status: 429 });
  });

  it('shows the number of a customer only while they share it', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample calling shop');
    const customer = await adult();
    const { id: enquiryId } = await ask(customer, id);
    const reveal = (status: number) =>
      owner.call(
        'post',
        '/businesses/{id}/enquiries/{enquiryId}/reveal-phone',
        { ids: { id, enquiryId }, status },
      );
    const share = (policyVersion = NOTICE_VERSION, status = 200) =>
      customer.call('put', '/contact-requests/{id}/phone', {
        ids: { id: enquiryId },
        body: { policyVersion },
        status,
      });
    await reveal(404);
    await share('0.0', 409);
    expect((await share()).phoneShared).toBe(true);
    expect((await reveal(200)).value).toBe(customer.phone);
    expect(
      await api.prisma.auditLog.count({
        where: { objectId: enquiryId, action: 'contact.revealed' },
      }),
    ).toBe(1);
    await customer.call('delete', '/contact-requests/{id}/phone', {
      ids: { id: enquiryId },
      status: 204,
    });
    await reveal(404);
    // The privacy centre ends it as well.
    await share();
    const [consent] = (await customer.call('get', '/consents')).items;
    await customer.call('delete', '/consents/{id}', {
      ids: { id: consent.id },
      status: 204,
    });
    await reveal(404);
    await share();
    await customer.call('post', '/contact-requests/{id}/withdraw', {
      ids: { id: enquiryId },
    });
    await reveal(404);
  });

  it('counts apart from requests to people', async () => {
    const customer = await client.member('Sample busy customer');
    const before = (await customer.call('get', '/account')).requestsLeftToday;
    for (const n of [1, 2, 3, 4, 5])
      await ask(customer, await published(await adult(), `Sample stall ${n}`));
    await ask(customer, await published(await adult(), 'Sample stall 6'), {
      status: 429,
    });
    expect((await customer.call('get', '/account')).requestsLeftToday).toBe(
      before,
    );
  });

  it('can be reported by both sides, and a block hides it', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample careful shop');
    const customer = await client.member('Sample rude customer');
    const sent = await ask(customer, id);
    await customer.call('post', '/reports', {
      status: 201,
      body: { userRequestId: sent.id, reason: 'FRAUD' },
    });
    expect(
      await api.prisma.abuseReport.count({ where: { entityId: id } }),
    ).toBe(1);
    await owner.call('post', '/reports', {
      status: 201,
      body: { userRequestId: sent.id, reason: 'HARASSMENT', alsoBlock: true },
    });
    expect(await list(owner, id)).toEqual([]);
    await write(owner, sent.conversationId, 'Hello', 404);
  });
});

describe('statistics', () => {
  it('leaves out small counts', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample counted shop');
    const stats = (query = {}) =>
      owner.call('get', '/businesses/{id}/stats', { ids: { id }, query });
    const open = () => api.get('/directory/entities/{id}', {}, { id });
    for (let i = 0; i < 4; i++) await open();
    expect(Object.keys(await stats())).toEqual(['from', 'to']);
    await open();
    expect(await stats()).toMatchObject({ views: 5 });
    expect(
      await stats({ from: '2020-01-01', to: '2020-02-01' }),
    ).not.toHaveProperty('views');
  });
});

describe('badges', () => {
  it('are given by an officer who took the case, and end by themselves', async () => {
    const owner = await adult();
    const entityId = await published(owner, 'Sample licensed shop');
    const body = {
      entityId,
      type: 'BUSINESS',
      scope: 'Food licence',
      issuer: 'Sample food authority',
      reference: 'FL-000-1',
    };
    const submit = (who: Person, status: number, more = {}) =>
      who.call('post', '/verification/submit', {
        body: { ...body, ...more },
        status,
      });
    await submit(await adult(), 404);
    const { id } = await submit(owner, 201);
    await submit(owner, 409);
    const evidence = (who: Person, status = 200) =>
      who.call('get', '/admin/verifications/{id}/evidence', {
        ids: { id },
        status,
      });
    await evidence(officer, 409);
    const decide = (more: object) =>
      officer.call('post', '/admin/verifications/{id}/decision', {
        ids: { id },
        body: { reason, ...more },
      });
    await decide({ decision: 'TAKE' });
    expect(await evidence(officer)).toMatchObject({ reference: 'FL-000-1' });
    const badges = async () =>
      (await api.get('/directory/entities/{id}', {}, { id: entityId })).badges;
    expect(await badges()).toEqual([]);
    const expiresAt = new Date(Date.now() + 40 * DAY);
    await decide({
      decision: 'VERIFY',
      method: 'Looked it up',
      expiresAt: expiresAt.toISOString(),
    });
    expect(await badges()).toMatchObject([{ scope: 'Food licence' }]);

    const kinds = async () =>
      (await owner.call('get', '/notifications')).items.filter((n: any) =>
        n.kind.startsWith('verification_expir'),
      ).length;
    await tidyBusinesses(api.prisma);
    expect(await kinds()).toBe(0);
    const soon = new Date(Date.now() + 11 * DAY);
    await tidyBusinesses(api.prisma, soon);
    await tidyBusinesses(api.prisma, soon);
    expect(await kinds()).toBe(1);
    await tidyBusinesses(api.prisma, new Date(expiresAt.getTime() + 1000));
    expect(await kinds()).toBe(2);
    expect(await badges()).toEqual([]);
    expect((await owner.call('get', '/verification')).items).toMatchObject([
      { status: 'EXPIRED' },
    ]);
    await index();
    const { isVerified } = await api.prisma.searchDocument.findUniqueOrThrow({
      where: { entityId },
    });
    expect(isVerified).toBe(false);
  });

  it('can be asked for a own profile, and the proof is removed later', async () => {
    const nurse = await client.member('Sample nurse', 'PROFESSIONAL');
    const { id } = await nurse.call('post', '/verification/submit', {
      status: 201,
      body: {
        entityId: nurse.profileId,
        type: 'CREDENTIAL',
        scope: 'Nursing registration',
        issuer: 'Sample nursing council',
        reference: 'N-0001',
      },
    });
    const decide = (decision: string) =>
      officer.call('post', '/admin/verifications/{id}/decision', {
        ids: { id },
        body: { decision, reason },
      });
    await decide('TAKE');
    await decide('REJECT');
    const proof = async () =>
      (
        await api.prisma.verificationRecord.findUniqueOrThrow({
          where: { id },
        })
      ).proofCiphertext;
    await tidyBusinesses(api.prisma, new Date(Date.now() + 80 * DAY));
    expect(await proof()).not.toBeNull();
    await tidyBusinesses(api.prisma, new Date(Date.now() + 91 * DAY));
    expect(await proof()).toBeNull();
  });
});

describe('deleting an account', () => {
  it('leaves a business free to claim again', async () => {
    const owner = await adult();
    const id = await published(owner, 'Sample orphan shop');
    const { id: draft } = await owner.call('post', '/businesses', {
      status: 201,
      body: input('Sample unseen shop'),
    });
    await api.prisma.user.update({
      where: { id: owner.id },
      data: {
        status: 'DELETION_PENDING',
        deletionRequestedAt: new Date(Date.now() - 8 * DAY),
      },
    });
    await tidyAccounts(api.prisma);
    expect(
      await api.prisma.directoryEntity.count({ where: { id: draft } }),
    ).toBe(0);
    const detail = await api.get('/directory/entities/{id}', {}, { id });
    expect(detail).toMatchObject({
      canRequestContact: false,
      organization: { isClaimed: false },
    });
  });
});
