import { encryptField } from '../src/admin/secrets.js';
import { syncRoles } from '../src/admin/roles.js';
import { enqueueEntityChanged } from '../src/search/indexer.js';
import { processOutbox } from '../src/worker/outbox.js';
import { AdminClient, type Person } from './admin-client.js';
import { category, listing, place, startApp, type Harness } from './harness.js';

let api: Harness;
let client: AdminClient;
let owner: Person;
let moderator: Person;
let second: Person;
let officer: Person;
let privacy: Person;
let finance: Person;

const PHONE = '+91 00000 12345';
const reason = 'Test reason';

beforeAll(async () => {
  api = await startApp();
  client = new AdminClient(api);
  [owner, moderator, second, officer, privacy, finance] = await Promise.all([
    client.person('crm-owner', 'super_admin'),
    client.person('crm-moderator', 'moderator'),
    client.person('crm-moderator-2', 'moderator'),
    client.person('crm-officer', 'verification_officer'),
    client.person('crm-privacy', 'privacy_officer'),
    client.person('crm-finance', 'finance_admin'),
  ]);
});
afterAll(async () => {
  await api.prisma.directoryEntity.deleteMany({
    where: { id: { in: businesses } },
  });
  await api.app.close();
});

let accounts = 0;
/** An account with an encrypted number and a public-looking profile. */
async function account(name: string) {
  const user = await api.prisma.user.create({
    data: {
      phoneCiphertext: encryptField(PHONE, process.env.FIELD_ENCRYPTION_KEY!),
      phoneHash: `hash-${++accounts}`,
    },
  });
  const entity = await api.prisma.directoryEntity.create({
    data: {
      type: 'PROFILE',
      status: 'PUBLISHED',
      isDiscoverable: true,
      displayName: name,
      profile: { create: { userId: user.id, type: 'PERSONAL' } },
    },
  });
  return { userId: user.id, entityId: entity.id };
}

const businesses: string[] = [];
/** A public business of our own. The shared sample listings belong to the other tests. */
async function business(name: string) {
  const { id } = await api.prisma.directoryEntity.create({
    data: {
      type: 'ORGANIZATION',
      status: 'PUBLISHED',
      displayName: name,
      organization: { create: { kind: 'BUSINESS' } },
    },
  });
  businesses.push(id);
  await enqueueEntityChanged(api.prisma, id);
  while (await processOutbox(api.prisma));
  return id;
}

const openCase = (by: Person, about: object, severity = 'HIGH') =>
  by.call('post', '/admin/moderation/cases', {
    status: 201,
    body: { ...about, severity, reason: 'FRAUD', details: 'Reported by phone' },
  });
const act = (by: Person, id: string, action: string, status = 200) =>
  by.call('post', '/admin/moderation/cases/{id}/actions', {
    ids: { id },
    body: { action, reason },
    status,
  });

describe('access', () => {
  it('keeps every admin route closed without a session', async () => {
    const routes = [
      'admins',
      'roles',
      'analytics',
      'locations',
      'categories',
      'skills',
      'users',
      'fraud/accounts',
      'abuse-limits',
      'consents',
      'moderation/cases',
      'verifications',
      'business-claims',
      'privacy-requests',
      'content',
      'policies',
      'notification-templates',
      'communities',
      'plans',
      'subscriptions',
    ];
    for (const route of routes) {
      await client.call(undefined, 'get', `/admin/${route}`, { status: 401 });
    }
    // The government administrator role has none of these permissions.
    const editor = await client.person('crm-editor', 'government_admin');
    for (const route of routes)
      await editor.call('get', `/admin/${route}`, { status: 403 });
  });

  it('does not let the super administrator read private cases', async () => {
    for (const route of [
      'moderation/cases',
      'verifications',
      'privacy-requests',
      'consents',
      'subscriptions',
    ])
      await owner.call('get', `/admin/${route}`, { status: 403 });
    const { userId } = await account('Sample private');
    await owner.call('post', '/admin/users/{id}/reveal', {
      ids: { id: userId },
      body: { field: 'PHONE', caseId: userId, reason: 'Just curious about it' },
      status: 403,
    });
  });

  it('invites, changes, resets and disables an administrator', async () => {
    const body = {
      email: 'New.Person@Example.test',
      fullName: 'New Person',
      roles: [{ roleKey: 'support_agent' }],
    };
    const made = await owner.call('post', '/admin/admins', {
      body,
      status: 201,
    });
    expect(made.admin).toMatchObject({
      email: 'new.person@example.test',
      status: 'INVITED',
    });
    await owner.call('post', '/admin/admins', { body, status: 409 });
    const ids = { id: made.admin.id as string };
    const person = await client.signIn(ids.id, made.setupCode);
    await person.call('get', '/admin/users');
    await person.call('get', '/admin/categories', { status: 403 });

    // A new role counts at once, without a new sign-in.
    await owner.call('patch', '/admin/admins/{id}', {
      ids,
      body: { roles: [{ roleKey: 'support_agent' }, { roleKey: 'moderator' }] },
    });
    await person.call('get', '/admin/moderation/cases');

    const reset = await owner.call('post', '/admin/admins/{id}/reset', { ids });
    await person.call('get', '/admin/me', { status: 401 });
    const again = await client.signIn(ids.id, reset.setupCode);
    await owner.call('patch', '/admin/admins/{id}', {
      ids,
      body: { status: 'DISABLED' },
    });
    await again.call('get', '/admin/me', { status: 401 });
  });

  it('refuses to change your own account or roles', async () => {
    const ids = { id: owner.id };
    await owner.call('patch', '/admin/admins/{id}', {
      ids,
      body: { roles: [{ roleKey: 'moderator' }] },
      status: 409,
    });
    await owner.call('post', '/admin/admins/{id}/reset', { ids, status: 409 });
    const { items } = await owner.call('get', '/admin/roles');
    const own = items.find((r: any) => r.key === 'super_admin');
    expect(own.isEditable).toBe(false);
    await owner.call('put', '/admin/roles/{id}', {
      ids: { id: own.id },
      body: { name: 'All', permissions: ['pii.reveal'] },
      status: 409,
    });
  });

  it('adds, edits and deletes a role, and a new version of the app keeps the edit', async () => {
    const role = await owner.call('post', '/admin/roles', {
      status: 201,
      body: {
        key: 'content_writer',
        name: 'Content writer',
        permissions: ['content.edit'],
      },
    });
    const ids = { id: role.id };
    const { items } = await owner.call('get', '/admin/roles');
    const agent = items.find((r: any) => r.key === 'support_agent');
    await owner.call('put', '/admin/roles/{id}', {
      ids: { id: agent.id },
      body: { name: agent.name, permissions: ['dashboard.view'] },
    });
    await syncRoles(api.prisma);
    const after = await owner.call('get', '/admin/roles');
    expect(
      after.items.find((r: any) => r.key === 'support_agent').permissions,
    ).toEqual(['dashboard.view']);
    await owner.call('put', '/admin/roles/{id}', {
      ids: { id: agent.id },
      body: { name: agent.name, permissions: agent.permissions },
    });

    await owner.call('delete', '/admin/roles/{id}', {
      ids: { id: agent.id },
      status: 409,
    });
    const writer = await client.person('crm-writer', 'content_writer');
    await writer.call('get', '/admin/content');
    await owner.call('delete', '/admin/roles/{id}', { ids, status: 409 });
    await owner.call('patch', '/admin/admins/{id}', {
      ids: { id: writer.id },
      body: { roles: [{ roleKey: 'support_agent' }] },
    });
    await owner.call('delete', '/admin/roles/{id}', { ids, status: 204 });
  });
});

describe('places, categories and skills', () => {
  const newPlace = (
    name: string,
    type: string,
    parentId?: string,
    status = 201,
  ) =>
    owner.call('post', '/admin/locations', {
      body: { name, type, parentId },
      status,
    });

  it('moves a place with everything below it', async () => {
    const block = await newPlace(
      'Sample block',
      'SUBDISTRICT',
      place('jaunpur'),
    );
    const other = await newPlace(
      'Sample other block',
      'SUBDISTRICT',
      place('jaunpur'),
    );
    const village = await newPlace('Sample village', 'VILLAGE', block.id);
    const hamlet = await newPlace('Sample hamlet', 'LOCALITY', village.id);
    await newPlace('Sample wrong', 'DISTRICT', block.id, 400);

    await owner.call('patch', '/admin/locations/{id}', {
      ids: { id: village.id },
      body: { name: 'Sample village', type: 'VILLAGE', parentId: other.id },
    });
    const moved = await api.prisma.location.findUniqueOrThrow({
      where: { id: hamlet.id },
    });
    expect(moved.path).toContain(`/${other.id}/${village.id}/${hamlet.id}/`);
    expect(moved.path).not.toContain(block.id);

    await owner.call('delete', '/admin/locations/{id}', {
      ids: { id: village.id },
      status: 409,
    });
    for (const id of [hamlet.id, village.id, block.id, other.id])
      await owner.call('delete', '/admin/locations/{id}', {
        ids: { id },
        status: 204,
      });
    await owner.call('delete', '/admin/locations/{id}', {
      ids: { id: place('jaunpur') },
      status: 409,
    });
  });

  it('manages categories and refuses a loop', async () => {
    const make = (slug: string, parentId?: string, status = 201) =>
      owner.call('post', '/admin/categories', {
        status,
        body: {
          kind: 'BUSINESS',
          slug,
          name: slug,
          parentId,
          aliases: [{ term: 'kite wala', locale: 'en' }],
        },
      });
    const top = await make('sample-kites');
    const inner = await make('sample-kite-repair', top.id);
    await make('sample-kites', undefined, 409);
    const change = (body: object, status = 200) =>
      owner.call('patch', '/admin/categories/{id}', {
        ids: { id: top.id },
        body,
        status,
      });
    await change(
      {
        kind: 'BUSINESS',
        slug: 'sample-kites',
        name: 'Kites',
        parentId: inner.id,
      },
      400,
    );
    await change(
      { kind: 'EMERGENCY', slug: 'sample-kites', name: 'Kites' },
      400,
    );
    const off = await change({
      kind: 'BUSINESS',
      slug: 'sample-kites',
      name: 'Kites',
      isActive: false,
    });
    expect(off).toMatchObject({ isActive: false, aliases: [], children: 1 });
    await owner.call('delete', '/admin/categories/{id}', {
      ids: { id: top.id },
      status: 409,
    });
    await owner.call('delete', '/admin/categories/{id}', {
      ids: { id: inner.id },
      status: 204,
    });
    await owner.call('delete', '/admin/categories/{id}', {
      ids: { id: top.id },
      status: 204,
    });
    await owner.call('delete', '/admin/categories/{id}', {
      ids: { id: category('EMERGENCY', 'ambulance') },
      status: 409,
    });
  });

  it('indexes listings again when their category is renamed', async () => {
    const id = category('RESPONSIBILITY', 'streetlight');
    const { items } = await owner.call('get', '/admin/categories', {
      query: { kind: 'RESPONSIBILITY' },
    });
    const before = items.find((c: any) => c.id === id) ?? items[0];
    const { children: _c, uses: _u, id: _, ...body } = before;
    await owner.call('patch', '/admin/categories/{id}', {
      ids: { id: before.id },
      body: { ...body, name: 'Zebralights' },
    });
    while (await processOutbox(api.prisma));
    expect(
      await api.prisma.searchDocument.count({
        where: { body: { contains: 'Zebralights' } },
      }),
    ).toBeGreaterThan(0);
    await owner.call('patch', '/admin/categories/{id}', {
      ids: { id: before.id },
      body,
    });
    while (await processOutbox(api.prisma));
  });

  it('joins a duplicate skill into another and keeps its words', async () => {
    const make = (slug: string, aliases: object[]) =>
      owner.call('post', '/admin/skills', {
        status: 201,
        body: { slug, name: slug, aliases },
      });
    const keep = await make('fridge-repair', []);
    const extra = await make('refrigerator-repair', [
      { term: 'fridge wala', locale: 'en' },
    ]);
    const { entityId } = await account('Sample technician');
    await api.prisma.profileSkill.create({
      data: { profileId: entityId, skillId: extra.id },
    });
    await owner.call('delete', '/admin/skills/{id}', {
      ids: { id: extra.id },
      status: 409,
    });
    const merged = await owner.call('post', '/admin/skills/{id}/merge', {
      ids: { id: extra.id },
      body: { intoId: keep.id },
    });
    expect(merged.uses).toBe(1);
    expect(merged.aliases.map((a: any) => a.term)).toContain('fridge wala');
    await owner.call('get', '/admin/skills/{id}', {
      ids: { id: extra.id },
      status: 404,
    });
  });
});

describe('sources and business details', () => {
  it('edits a source and deletes it only while unused', async () => {
    const made = await owner.call('post', '/admin/data-sources', {
      status: 201,
      body: { name: 'Sample source', kind: 'OWNER', permittedUse: 'Test only' },
    });
    const ids = { id: made.id };
    const changed = await owner.call('patch', '/admin/data-sources/{id}', {
      ids,
      body: {
        name: 'Sample source 2',
        permittedUse: 'Test only',
        isActive: false,
      },
    });
    expect(changed).toMatchObject({
      name: 'Sample source 2',
      kind: 'OWNER',
      isActive: false,
    });
    await owner.call('delete', '/admin/data-sources/{id}', {
      ids,
      status: 204,
    });
    const { items } = await owner.call('get', '/admin/data-sources');
    await owner.call('delete', '/admin/data-sources/{id}', {
      ids: { id: items.find((s: any) => s.publishAllowed).id },
      status: 409,
    });
  });

  it('replaces branches, services and hours, and keeps the ids of what stays', async () => {
    const shop = await owner.call('post', '/admin/entities', {
      status: 201,
      body: {
        type: 'ORGANIZATION',
        displayName: 'Sample detail shop',
        categoryIds: [],
        details: {},
      },
    });
    const save = (version: number, body: object, status = 200) =>
      owner.call('put', '/admin/entities/{id}/business', {
        ids: { id: shop.id },
        version,
        body,
        status,
      });
    const first = await save(shop.version, {
      branches: [
        {
          name: 'Main',
          locationId: place('jaunpur'),
          addressLine: 'Sample road',
        },
      ],
      services: [
        { name: 'Repair', priceMinPaise: 20000, priceMaxPaise: 50000 },
        { name: 'Visit' },
      ],
      hours: [{ dayOfWeek: 1, opensMinute: 600, closesMinute: 1500 }],
    });
    expect(first.business.services).toHaveLength(2);
    const [branch] = first.business.branches;
    const [repair] = first.business.services;
    const { locationName: _, ...sameBranch } = branch;
    await save(shop.version, { branches: [], services: [], hours: [] }, 409);
    const next = await save(first.version, {
      branches: [sameBranch],
      services: [{ ...repair, name: 'Repair at home' }],
      hours: [],
    });
    expect(next.business).toMatchObject({
      branches: [{ id: branch.id }],
      services: [{ id: repair.id, name: 'Repair at home' }],
      hours: [],
    });
    await save(
      next.version,
      {
        branches: [],
        services: [{ name: 'Bad', priceMinPaise: 500, priceMaxPaise: 100 }],
        hours: [],
      },
      400,
    );
  });
});

describe('accounts and cases', () => {
  it('masks contact details and has no search by number', async () => {
    const { userId } = await account('Sample masked person');
    const found = await moderator.call('get', '/admin/users', {
      query: { q: 'masked person' },
    });
    expect(found.items).toHaveLength(1);
    expect(found.items[0].phoneMasked).toBe('•••••345');
    for (const q of [PHONE, '0000012345', '12345'])
      expect(
        (await moderator.call('get', '/admin/users', { query: { q } })).items,
      ).toEqual([]);
    const detail = await moderator.call('get', '/admin/users/{id}', {
      ids: { id: userId },
    });
    expect(JSON.stringify(detail)).not.toContain('12345');
  });

  it('shows a private number only for a case this person took, and logs it', async () => {
    const { userId } = await account('Sample reveal');
    const found = await openCase(moderator, { userId });
    const reveal = (by: Person, caseId: string, status: number) =>
      by.call('post', '/admin/users/{id}/reveal', {
        ids: { id: userId },
        body: {
          field: 'PHONE',
          caseId,
          reason: 'Calling back about the report',
        },
        status,
      });
    await reveal(moderator, found.id, 409);
    await act(moderator, found.id, 'TAKE');
    await reveal(second, found.id, 409);
    const elsewhere = await openCase(moderator, {
      userId: (await account('Sample other')).userId,
    });
    await act(moderator, elsewhere.id, 'TAKE');
    await reveal(moderator, elsewhere.id, 409);
    expect((await reveal(moderator, found.id, 200)).value).toBe(PHONE);
    const log = await api.prisma.auditLog.findMany({
      where: { objectId: userId, action: 'user.detail_revealed' },
    });
    expect(log).toHaveLength(1);
    expect(JSON.stringify(log)).not.toContain('12345');
    await act(moderator, found.id, 'RESOLVE');
    await reveal(moderator, found.id, 409);
  });

  it('gives an appeal to someone else', async () => {
    const { userId } = await account('Sample appeal');
    const { id } = await openCase(moderator, { userId });
    await act(second, id, 'SUSPEND_USER', 409);
    await act(moderator, id, 'TAKE');
    await second.call('get', '/admin/moderation/cases/{id}', {
      ids: { id },
      status: 404,
    });
    await act(moderator, id, 'SUSPEND_USER');
    expect(
      (await api.prisma.user.findUniqueOrThrow({ where: { id: userId } }))
        .status,
    ).toBe('SUSPENDED');
    await act(moderator, id, 'RESOLVE');
    await act(moderator, id, 'APPEAL');
    await act(moderator, id, 'TAKE', 409);
    await act(second, id, 'TAKE');
    const done = await act(second, id, 'DISMISS');
    expect(done.status).toBe('DISMISSED');
    expect(done.history.length).toBeGreaterThanOrEqual(6);
  });

  it('hides a business but never an official record', async () => {
    const id = await business('Sample hidden shop');
    const about = await openCase(moderator, { entityId: id });
    await act(moderator, about.id, 'TAKE');
    await act(moderator, about.id, 'HIDE_LISTING');
    while (await processOutbox(api.prisma));
    await api.get('/directory/entities/{id}', {}, { id, status: 404 });
    expect(
      await api.prisma.searchDocument.count({ where: { entityId: id } }),
    ).toBe(0);

    const office = await openCase(moderator, {
      entityId: listing('sample-municipal-office'),
    });
    await act(moderator, office.id, 'TAKE');
    const refused = await act(moderator, office.id, 'HIDE_LISTING', 409);
    expect(refused.code).toBe('OFFICIAL_RECORD');
  });

  it('changes trust and limits, with a record', async () => {
    const { userId } = await account('Sample risk');
    await api.prisma.riskSignal.create({
      data: { userId, kind: 'many_requests', score: 90 },
    });
    const risky = await moderator.call('get', '/admin/fraud/accounts');
    expect(risky.items[0]).toMatchObject({ userId, score: 90 });
    const body = { trustTier: 'SUSPICIOUS', reason };
    await moderator.call('post', '/admin/users/{id}/trust', {
      ids: { id: userId },
      body,
      status: 403,
    });
    await owner.call('post', '/admin/users/{id}/trust', {
      ids: { id: userId },
      body,
    });
    await owner.call('put', '/admin/abuse-limits', {
      body: [{ tier: 'SUSPICIOUS', key: 'requests_per_day', value: 1 }],
    });
    expect(
      (await moderator.call('get', '/admin/abuse-limits')).items,
    ).toContainEqual({
      tier: 'SUSPICIOUS',
      key: 'requests_per_day',
      value: 1,
    });
  });
});

describe('verification and claims', () => {
  it('gives a badge and takes it back', async () => {
    const entityId = await business('Sample badge shop');
    const made = await officer.call('post', '/admin/verifications', {
      status: 201,
      body: { entityId, type: 'BUSINESS', scope: 'Shop licence' },
    });
    const decide = (body: object, status = 200) =>
      officer.call('post', '/admin/verifications/{id}/decision', {
        ids: { id: made.id },
        body,
        status,
      });
    await decide({ decision: 'REVOKE', reason }, 409);
    await decide({ decision: 'VERIFY', reason }, 400);
    await decide({ decision: 'VERIFY', reason, method: 'Saw the licence' });
    while (await processOutbox(api.prisma));
    const badge = () =>
      api.prisma.searchDocument.findUniqueOrThrow({
        where: { entityId },
        select: { isVerified: true },
      });
    expect((await badge()).isVerified).toBe(true);
    await decide({ decision: 'REVOKE', reason });
    while (await processOutbox(api.prisma));
    expect((await badge()).isVerified).toBe(false);
    await officer.call('post', '/admin/verifications', {
      status: 400,
      body: {
        entityId: listing('sample-municipal-office'),
        type: 'BUSINESS',
        scope: 'Office',
      },
    });
  });

  it('gives a business one owner', async () => {
    const organizationId = await business('Sample claimed shop');
    const claim = async (name: string) =>
      (
        await api.prisma.businessClaim.create({
          data: { organizationId, claimantId: (await account(name)).userId },
        })
      ).id;
    const [a, b] = [await claim('Sample owner'), await claim('Sample rival')];
    const decide = (id: string, decision: string, status = 200) =>
      officer.call('post', '/admin/business-claims/{id}/decision', {
        ids: { id },
        body: { decision, reason },
        status,
      });
    expect(
      (await officer.call('get', '/admin/business-claims')).items,
    ).toHaveLength(2);
    await decide(a, 'APPROVE');
    await decide(b, 'APPROVE', 409);
    await decide(b, 'REJECT');
    await decide(b, 'REJECT', 409);
    const { claimState } = await api.prisma.organization.findUniqueOrThrow({
      where: { entityId: organizationId },
    });
    expect(claimState).toBe('CLAIMED');
  });
});

describe('privacy', () => {
  it('erases an account only after the identity check, and never with an open case', async () => {
    const { userId, entityId } = await account('Sample leaver');
    const request = await privacy.call('post', '/admin/privacy-requests', {
      status: 201,
      body: { type: 'ERASURE', userId, details: 'Asked by email' },
    });
    const decide = (decision: string, status = 200) =>
      privacy.call('post', '/admin/privacy-requests/{id}/decision', {
        ids: { id: request.id },
        body: { decision, reason },
        status,
      });
    await decide('COMPLETE', 409);
    await decide('TAKE');
    await decide('COMPLETE', 409);
    await decide('IDENTITY_CONFIRMED');
    const open = await openCase(moderator, { userId });
    await decide('COMPLETE', 409);
    expect(
      await api.prisma.directoryEntity.count({ where: { id: entityId } }),
    ).toBe(1);
    await act(moderator, open.id, 'TAKE');
    await act(moderator, open.id, 'DISMISS');
    expect((await decide('COMPLETE')).status).toBe('COMPLETED');
    expect(
      await api.prisma.directoryEntity.count({ where: { id: entityId } }),
    ).toBe(0);
    expect(
      await api.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    ).toMatchObject({
      status: 'DELETED',
      phoneCiphertext: null,
      phoneHash: null,
    });
  });

  it('lists consent without contact details', async () => {
    const { userId } = await account('Sample consent');
    const policy = await privacy.call('post', '/admin/policies', {
      status: 201,
      body: {
        key: 'privacy-notice',
        version: '9.1',
        locale: 'en',
        body: 'Sample',
        effectiveAt: '2020-01-01T00:00:00Z',
      },
    });
    await api.prisma.consentRecord.create({
      data: {
        userId,
        purpose: 'DISCOVERABILITY',
        scope: {},
        policyId: policy.id,
        source: 'app',
      },
    });
    const { items } = await privacy.call('get', '/admin/consents');
    expect(items[0]).toMatchObject({
      userId,
      policyVersion: '9.1',
      status: 'GRANTED',
    });
    await privacy.call('delete', '/admin/policies/{id}', {
      ids: { id: policy.id },
      status: 409,
    });
  });
});

describe('content, communities and billing', () => {
  it('edits pages and templates in two languages', async () => {
    const page = (locale: string, title: string) =>
      owner.call('put', '/admin/content/{slug}', {
        ids: { slug: 'sample-help' },
        body: { locale, title, body: 'Text', isPublished: false },
      });
    await page('en', 'Help');
    await page('hi', 'मदद');
    await page('en', 'More help');
    const { items } = await owner.call('get', '/admin/content');
    expect(items.map((p: any) => p.title)).toEqual(['More help', 'मदद']);
    await owner.call('delete', '/admin/content/{slug}', {
      ids: { slug: 'sample-help' },
      query: { locale: 'hi' },
      status: 204,
    });
    const template = await owner.call('put', '/admin/notification-templates', {
      body: {
        key: 'sample_code',
        channel: 'SMS',
        locale: 'en',
        body: 'Your code is {code}',
        isActive: true,
      },
    });
    await owner.call('delete', '/admin/notification-templates/{id}', {
      ids: { id: template.id },
      status: 204,
    });
  });

  it('keeps a community with an owner', async () => {
    const { userId } = await account('Sample chair');
    const body = {
      name: 'Sample society',
      kind: 'HOUSING_SOCIETY',
      ownerId: userId,
      status: 'DRAFT',
    };
    const made = await owner.call('post', '/admin/communities', {
      body,
      status: 201,
    });
    const ids = { id: made.id, memberId: made.members[0].id };
    const remove = { role: 'member', status: 'REMOVED' };
    await owner.call('patch', '/admin/communities/{id}/members/{memberId}', {
      ids,
      body: remove,
      status: 409,
    });
    const { userId: next } = await account('Sample next chair');
    const changed = await owner.call('patch', '/admin/communities/{id}', {
      ids,
      body: { ...body, ownerId: next, status: 'PUBLISHED' },
    });
    expect(changed.members).toHaveLength(2);
    const left = await owner.call(
      'patch',
      '/admin/communities/{id}/members/{memberId}',
      { ids, body: remove },
    );
    expect(left.members).toHaveLength(1);
  });

  it('fixes the price of a plan once someone pays it', async () => {
    const { userId } = await account('Sample payer');
    const details = {
      name: 'Sample plan',
      pricePaise: 9900,
      interval: 'MONTH',
      features: ['Badge'],
      isActive: true,
    };
    const plan = await finance.call('post', '/admin/plans', {
      body: { key: 'sample_plan', ...details },
      status: 201,
    });
    const ids = { id: plan.id };
    await finance.call('patch', '/admin/plans/{id}', {
      ids,
      body: { ...details, pricePaise: 8900 },
    });
    await api.prisma.subscription.create({
      data: {
        planId: plan.id,
        userId,
        status: 'ACTIVE',
        currentPeriodEnd: new Date('2027-01-31'),
        payments: {
          create: {
            amountPaise: 8900,
            status: 'CAPTURED',
            gatewayRef: 'sample-1',
          },
        },
      },
    });
    await finance.call('patch', '/admin/plans/{id}', {
      ids,
      body: { ...details, pricePaise: 100 },
      status: 409,
    });
    await finance.call('delete', '/admin/plans/{id}', { ids, status: 409 });
    const { items } = await finance.call('get', '/admin/subscriptions');
    expect(items[0]).toMatchObject({
      holder: 'Sample payer',
      payments: [{ amountPaise: 8900 }],
    });
  });

  it('counts searches by Indian days and leaves out rates of nothing', async () => {
    const at = new Date('2024-05-01T19:00:00Z'); // 2 May in India
    await api.prisma.searchQueryLog.createMany({
      data: [
        {
          sanitizedQuery: 'plumber',
          locale: 'en',
          resultCount: 3,
          clickedPosition: 0,
          createdAt: at,
        },
        { sanitizedQuery: 'kite', locale: 'en', resultCount: 0, createdAt: at },
      ],
    });
    const on = (from: string, to = from) =>
      finance.call('get', '/admin/analytics', { query: { from, to } });
    expect(await on('2024-05-02')).toMatchObject({
      searches: 2,
      searchSuccessRate: 0.5,
      northStar: 1,
      zeroResultQueries: [{ query: 'kite', count: 1 }],
    });
    const empty = await on('2024-05-01');
    expect(empty.searches).toBe(0);
    expect(empty).not.toHaveProperty('searchSuccessRate');
    await finance.call('get', '/admin/analytics', {
      query: { from: '2024-05-02', to: '2024-05-01' },
      status: 400,
    });
  });

  it('counts only the queues a person works on', async () => {
    const mine = await moderator.call('get', '/admin/dashboard');
    expect(mine.queues.cases).toBeDefined();
    expect(mine.queues.privacyRequests).toBeUndefined();
    const theirs = await owner.call('get', '/admin/dashboard');
    expect(theirs.queues.cases).toBeUndefined();
    expect(theirs.metrics.users).toBeGreaterThan(0);
  });
});
