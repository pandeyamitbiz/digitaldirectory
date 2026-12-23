import request from 'supertest';
import { currentTotp, hashToken, newToken } from '../src/admin/secrets.js';
import { processOutbox } from '../src/worker/outbox.js';
import {
  category,
  expectContract,
  listing,
  place,
  startApp,
  type Harness,
} from './harness.js';

const PASSWORD = 'a long test password';
let api: Harness;

interface Person {
  id: string;
  token: string;
  call: (
    method: 'get' | 'post' | 'patch' | 'put',
    path: string,
    options?: Call,
  ) => Promise<any>;
}
interface Call {
  body?: object | string;
  query?: object;
  status?: number;
  version?: number;
  ids?: Record<string, string>;
  type?: string;
}

/** A call that also checks the answer against openapi.yaml. */
async function call(
  token: string | undefined,
  method: 'get' | 'post' | 'patch' | 'put',
  path: string,
  o: Call = {},
) {
  const url = path.replace(
    /\{(\w+)\}/g,
    (_, name: string) => o.ids?.[name] ?? '',
  );
  const r = request(api.app.getHttpServer())
    [method](`/api/v1${url}`)
    .query(o.query ?? {});
  if (token) r.set('Authorization', `Bearer ${token}`);
  if (o.version !== undefined) r.set('If-Match', `"${o.version}"`);
  if (o.type) r.type(o.type);
  const response = await (o.body === undefined ? r : r.send(o.body));
  expect(response.status, JSON.stringify(response.body)).toBe(o.status ?? 200);
  expectContract(method, path, response);
  return response.body;
}

async function invited(
  name: string,
  role: string,
  scope: { scopeLocationId?: string } = {},
) {
  const code = newToken();
  const { id } = await api.prisma.adminUser.create({
    data: {
      email: `${name}@example.test`,
      fullName: name,
      setupCodeHash: hashToken(code),
      setupExpiresAt: new Date(Date.now() + 60_000),
    },
  });
  const { id: roleId } = await api.prisma.adminRole.findUniqueOrThrow({
    where: { key: role },
  });
  await api.prisma.adminUserRole.create({
    data: { adminUserId: id, roleId, ...scope },
  });
  return { id, code };
}

async function person(name: string, role: string, scope = {}): Promise<Person> {
  const { id, code } = await invited(name, role, scope);
  const pending = await call(undefined, 'post', '/admin/auth/setup', {
    body: { setupCode: code, password: PASSWORD },
  });
  const { token } = await call(pending.token, 'post', '/admin/auth/mfa', {
    body: { code: currentTotp(pending.totpSecret) },
  });
  return {
    id,
    token,
    call: (method, path, options) => call(token, method, path, options),
  };
}

let owner: Person;
let second: Person;
let officer: Person;
let editor: Person;

beforeAll(async () => {
  api = await startApp();
  [owner, second, officer, editor] = await Promise.all([
    person('owner', 'super_admin'),
    person('second', 'super_admin'),
    person('officer', 'verification_officer'),
    person('editor', 'government_admin'),
  ]);
});
afterAll(() => api.app.close());

const get = (p: Person, id: string) =>
  p.call('get', '/admin/entities/{id}', { ids: { id } });
const check = async (p: Person, id: string) =>
  p.call('post', '/admin/entities/{id}/reconfirm', {
    ids: { id },
    body: { version: (await get(p, id)).version, reason: 'Called the number' },
  });
const decide = async (
  p: Person,
  path: 'entities' | 'emergency',
  id: string,
  decision: string,
  status = 200,
) =>
  p.call('post', `/admin/${path}/{id}/decision`, {
    ids: { id },
    status,
    body: {
      decision,
      version: (await get(p, id)).version,
      reason: 'Checked for the test',
    },
  });
const guestSees = async (id: string) => {
  const r = await api.http.get(`/api/v1/directory/entities/${id}`);
  return r.status === 200;
};

describe('sign-in', () => {
  it('needs the code, and refuses the password-only token elsewhere', async () => {
    const { code } = await invited('fresh', 'support_agent');
    const setup = await call(undefined, 'post', '/admin/auth/setup', {
      body: { setupCode: code, password: PASSWORD },
    });
    expect(setup.mfaRequired).toBe(true);
    await call(setup.token, 'get', '/admin/me', { status: 401 });
    await call(setup.token, 'post', '/admin/auth/mfa', {
      body: { code: '000000' },
      status: 401,
    });

    const used = currentTotp(setup.totpSecret);
    const session = await call(setup.token, 'post', '/admin/auth/mfa', {
      body: { code: used },
    });
    expect((await call(session.token, 'get', '/admin/me')).permissions).toEqual(
      ['dashboard.view', 'listing.view'],
    );
    // The setup code, the first token and the one-time code are all spent.
    await call(undefined, 'post', '/admin/auth/setup', {
      body: { setupCode: code, password: PASSWORD },
      status: 400,
    });
    await call(setup.token, 'post', '/admin/auth/mfa', {
      body: { code: used },
      status: 401,
    });
    const again = await call(undefined, 'post', '/admin/auth/login', {
      body: { email: 'FRESH@example.test', password: PASSWORD },
    });
    await call(again.token, 'post', '/admin/auth/mfa', {
      body: { code: used },
      status: 401,
    });

    await call(session.token, 'post', '/admin/auth/logout', { status: 204 });
    await call(session.token, 'get', '/admin/me', { status: 401 });
  });

  it('locks after five wrong passwords without saying so', async () => {
    await person('locked', 'support_agent');
    const wrong = {
      body: { email: 'locked@example.test', password: 'wrong' },
      status: 401,
    };
    const first = await call(undefined, 'post', '/admin/auth/login', wrong);
    for (let i = 0; i < 4; i++)
      await call(undefined, 'post', '/admin/auth/login', wrong);
    const locked = await call(undefined, 'post', '/admin/auth/login', {
      body: { email: 'locked@example.test', password: PASSWORD },
      status: 401,
    });
    const unknown = await call(undefined, 'post', '/admin/auth/login', {
      body: { email: 'nobody@example.test', password: 'x' },
      status: 401,
    });
    expect(locked.code).toBe(first.code);
    expect(unknown.code).toBe(first.code);
  });

  it('ends after 30 idle minutes and when the account is disabled', async () => {
    const idle = await person('idle', 'support_agent');
    await api.prisma.adminSession.updateMany({
      where: { adminUserId: idle.id },
      data: { lastSeenAt: new Date(Date.now() - 31 * 60_000) },
    });
    await idle.call('get', '/admin/me', { status: 401 });

    const gone = await person('gone', 'support_agent');
    await api.prisma.adminUser.update({
      where: { id: gone.id },
      data: { status: 'DISABLED' },
    });
    await gone.call('get', '/admin/me', { status: 401 });
  });

  it('stores no readable secret', async () => {
    const row = await api.prisma.adminUser.findUniqueOrThrow({
      where: { id: owner.id },
      include: { sessions: true },
    });
    expect(row.passwordHash).not.toContain(PASSWORD);
    expect(JSON.stringify(row.sessions)).not.toContain(owner.token);
  });
});

describe('roles', () => {
  it('answers 401 without a session and 403 without the permission, on every admin route', async () => {
    await call(undefined, 'get', '/admin/dashboard', { status: 401 });
    const agent = await person('agent', 'support_agent');
    const id = listing('sample-municipal-office');
    const body = { decision: 'SUSPEND', version: 1, reason: 'Not allowed' };
    await agent.call('get', '/admin/audit-logs', { status: 403 });
    await agent.call('get', '/admin/imports', { status: 403 });
    await agent.call('post', '/admin/entities/{id}/decision', {
      ids: { id },
      body,
      status: 403,
    });
    await agent.call('post', '/admin/entities/{id}/reconfirm', {
      ids: { id },
      body: { version: 1, reason: 'Not allowed' },
      status: 403,
    });
    await editor.call('post', '/admin/emergency/{id}/decision', {
      ids: { id },
      body,
      status: 403,
    });
    await officer.call('post', '/admin/data-sources', {
      body: { name: 'x', kind: 'X', permittedUse: 'x' },
      status: 403,
    });
  });

  it('keeps a scoped editor inside their own place', async () => {
    const scoped = await person('scoped', 'government_admin', {
      scopeLocationId: place('town-shahganj'),
    });
    const own = await scoped.call('get', '/admin/entities');
    expect(own.items.length).toBeGreaterThan(0);
    expect(new Set(own.items.map((i: any) => i.locationId))).toEqual(
      new Set([place('town-shahganj')]),
    );
    await scoped.call('get', '/admin/entities/{id}', {
      ids: { id: listing('sample-municipal-office') },
      status: 403,
    });
    const shop = {
      type: 'ORGANIZATION',
      displayName: 'Sample scoped shop',
      categoryIds: [],
      details: {},
    };
    await scoped.call('post', '/admin/entities', {
      body: { ...shop, locationId: place('town-kerakat') },
      status: 403,
    });
    await scoped.call('post', '/admin/entities', {
      body: { ...shop, locationId: place('town-shahganj') },
      status: 201,
    });
    expect(
      await api.prisma.directoryEntity.count({
        where: { displayName: shop.displayName },
      }),
    ).toBe(1);
  });
});

/** An official source with a recorded permission, for made-up test records. */
async function permittedSource(name: string) {
  const source = await owner.call('post', '/admin/data-sources', {
    body: { name, kind: 'OFFICIAL_TEST', permittedUse: 'Made-up test data' },
    status: 201,
  });
  expect(source.publishAllowed).toBe(false);
  await owner.call('post', '/admin/data-sources/{id}/permission', {
    ids: { id: source.id },
    body: { publishAllowed: true, reference: 'Test permission, 2026-12-22' },
  });
  return source.id as string;
}

async function draftHelpline(
  by: Person,
  sourceId: string,
  name: string,
  value: string,
) {
  const { id, version } = await by.call('post', '/admin/entities', {
    status: 201,
    body: {
      type: 'HELPLINE',
      displayName: name,
      locationId: place('town-kerakat'),
      categoryIds: [],
      sourceId,
      sourceReference: 'https://example.test/helplines',
      publicChannels: [{ kind: 'PHONE', value }],
      details: {},
    },
  });
  await by.call('put', '/admin/emergency', {
    version,
    body: {
      entityId: id,
      categoryId: category('EMERGENCY', 'ambulance'),
      serviceClass: 'OFFICIAL',
      isNational: false,
      is24x7: true,
    },
  });
  return id as string;
}

describe('two-person approval', () => {
  it('publishes a helpline only after a check by someone other than its approver', async () => {
    const sourceId = await permittedSource('Test helpline source');
    const id = await draftHelpline(
      owner,
      sourceId,
      'Sample two-person helpline',
      '0000012001',
    );
    expect((await get(owner, id)).publishBlocks).toEqual([
      'SECOND_PERSON_REQUIRED',
      'CHECK_REQUIRED',
    ]);
    expect((await decide(owner, 'emergency', id, 'PUBLISH', 409)).code).toBe(
      'SECOND_PERSON_REQUIRED',
    );

    // Entering it is not checking it, and nobody can approve on their own check.
    expect((await decide(officer, 'emergency', id, 'PUBLISH', 409)).code).toBe(
      'CHECK_REQUIRED',
    );
    await check(officer, id);
    expect((await decide(officer, 'emergency', id, 'PUBLISH', 409)).code).toBe(
      'CHECK_REQUIRED',
    );
    // The general publish route is not a way around it.
    expect((await decide(second, 'entities', id, 'PUBLISH', 409)).code).toBe(
      'EMERGENCY_APPROVAL_REQUIRED',
    );
    expect(await guestSees(id)).toBe(false);

    const done = await decide(second, 'emergency', id, 'PUBLISH');
    expect(done).toMatchObject({
      status: 'PUBLISHED',
      emergency: { isApproved: true },
    });
    expect(done.history[0]).toMatchObject({
      action: 'entity.published',
      actorName: 'second',
    });
    expect(await guestSees(id)).toBe(true);
    const bundle = await api.get('/emergency/offline-bundle', {
      locationId: place('town-kerakat'),
    });
    expect(bundle.items.map((i: any) => i.id)).toContain(id);

    // Any edit takes it out again, everywhere, until two people agree again.
    const now = await get(editor, id);
    const { displayName, locationId, sourceReference } = now;
    await editor.call('patch', '/admin/entities/{id}', {
      ids: { id },
      version: now.version,
      body: {
        type: 'HELPLINE',
        displayName,
        locationId,
        sourceId,
        sourceReference,
        categoryIds: [],
        publicChannels: [{ kind: 'PHONE', value: '0000012002' }],
        details: {},
      },
    });
    expect(await guestSees(id)).toBe(false);
    expect(
      (
        await api.get('/emergency/offline-bundle', {
          locationId: place('town-kerakat'),
        })
      ).items.map((i: any) => i.id),
    ).not.toContain(id);
    expect((await decide(officer, 'emergency', id, 'PUBLISH', 409)).code).toBe(
      'CHECK_REQUIRED',
    );
  });

  it('applies the rule to government offices, and lets one person publish a plain business', async () => {
    const sourceId = await permittedSource('Test office source');
    const office = {
      type: 'DEPARTMENT',
      displayName: 'Sample review office',
      locationId: place('town-kerakat'),
      categoryIds: [],
      sourceId,
      details: {},
    };
    const { id } = await editor.call('post', '/admin/entities', {
      body: office,
      status: 201,
    });
    expect((await decide(editor, 'entities', id, 'PUBLISH', 409)).code).toBe(
      'SECOND_PERSON_REQUIRED',
    );
    expect((await decide(officer, 'entities', id, 'PUBLISH')).status).toBe(
      'PUBLISHED',
    );
    await decide(officer, 'entities', id, 'SUSPEND');
    expect(await guestSees(id)).toBe(false);

    const shop = {
      type: 'ORGANIZATION',
      displayName: 'Sample one-person shop',
      locationId: place('town-kerakat'),
      categoryIds: [category('BUSINESS', 'grocery')],
      details: {},
    };
    const made = await editor.call('post', '/admin/entities', {
      body: shop,
      status: 201,
    });
    await decide(editor, 'entities', made.id, 'PUBLISH');
    while (await processOutbox(api.prisma));
    expect(
      await api.prisma.searchDocument.count({ where: { entityId: made.id } }),
    ).toBe(1);
    await decide(editor, 'entities', made.id, 'REMOVE');
    while (await processOutbox(api.prisma));
    expect(
      await api.prisma.searchDocument.count({ where: { entityId: made.id } }),
    ).toBe(0);
  });

  it('needs a source for official records, and keeps it there', async () => {
    const office = {
      type: 'DEPARTMENT',
      displayName: 'Sample office without source',
      categoryIds: [],
      details: {},
    };
    const { id } = await editor.call('post', '/admin/entities', {
      body: office,
      status: 201,
    });
    expect((await decide(officer, 'entities', id, 'PUBLISH', 409)).code).toBe(
      'SOURCE_REQUIRED',
    );

    const sourceId = await permittedSource('Test police source');
    const station = {
      type: 'ORGANIZATION',
      displayName: 'Sample station',
      categoryIds: [],
      sourceId,
      details: { kind: 'INSTITUTION' },
    };
    const made = await editor.call('post', '/admin/entities', {
      body: station,
      status: 201,
    });
    const { sourceId: _, ...without } = station;
    await editor.call('patch', '/admin/entities/{id}', {
      ids: { id: made.id },
      version: made.version,
      body: without,
      status: 400,
    });
  });

  it('refuses a decision on a version that is no longer current', async () => {
    const shop = {
      type: 'ORGANIZATION',
      displayName: 'Sample changing shop',
      categoryIds: [],
      details: {},
    };
    const made = await editor.call('post', '/admin/entities', {
      body: shop,
      status: 201,
    });
    const edit = {
      ids: { id: made.id },
      version: made.version,
      body: { ...shop, displayName: 'Sample changed shop' },
    };
    await editor.call('patch', '/admin/entities/{id}', edit);
    expect(
      (
        await editor.call('patch', '/admin/entities/{id}', {
          ...edit,
          status: 409,
        })
      ).code,
    ).toBe('VERSION_CONFLICT');
    await second.call('post', '/admin/entities/{id}/decision', {
      ids: { id: made.id },
      body: {
        decision: 'PUBLISH',
        version: made.version,
        reason: 'Old screen',
      },
      status: 409,
    });
  });

  it('leaves the real helpline candidates unpublished', async () => {
    const waiting = await owner.call('get', '/admin/entities', {
      query: { type: 'HELPLINE', status: 'PENDING_REVIEW', q: '1930' },
    });
    expect(waiting.items).toHaveLength(1);
    const { id } = waiting.items[0];
    expect((await get(owner, id)).publishBlocks).toEqual([
      'SOURCE_NOT_PERMITTED',
      'CHECK_REQUIRED',
    ]);
  });

  it('takes everything down when a source withdraws its permission', async () => {
    const sourceId = await permittedSource('Test withdrawing source');
    const id = await draftHelpline(
      owner,
      sourceId,
      'Sample withdrawn helpline',
      '0000012009',
    );
    await check(officer, id);
    await decide(second, 'emergency', id, 'PUBLISH');
    expect(await guestSees(id)).toBe(true);
    await owner.call('post', '/admin/data-sources/{id}/permission', {
      ids: { id: sourceId },
      body: { publishAllowed: false, reference: 'Withdrawn by email' },
    });
    expect(await guestSees(id)).toBe(false);
    expect(await get(owner, id)).toMatchObject({
      status: 'SUSPENDED',
      emergency: { isApproved: false },
    });
  });
});

describe('responsibilities', () => {
  const guest = (locationId: string) =>
    api.get('/responsibilities/search', {
      categoryId: category('RESPONSIBILITY', 'stray-animals'),
      locationId,
    });
  const decideDuty = async (
    p: Person,
    id: string,
    decision: string,
    status = 200,
  ) => {
    const { version } = await p.call('get', '/admin/responsibilities/{id}', {
      ids: { id },
    });
    return p.call('post', '/admin/responsibilities/{id}/decision', {
      ids: { id },
      status,
      body: { decision, version, reason: 'Checked for the test' },
    });
  };

  async function office(sourceId: string, name: string) {
    const base = {
      locationId: place('town-kerakat'),
      categoryIds: [],
      sourceId,
    };
    const { id: departmentId } = await editor.call('post', '/admin/entities', {
      body: { ...base, type: 'DEPARTMENT', displayName: name, details: {} },
      status: 201,
    });
    const posts: string[] = [];
    for (const title of ['officer', 'chief']) {
      const { id } = await editor.call('post', '/admin/entities', {
        body: {
          ...base,
          type: 'DESIGNATION',
          displayName: `${name} ${title}`,
          details: { departmentId },
        },
        status: 201,
      });
      posts.push(id);
    }
    for (const id of [departmentId, ...posts])
      await decide(officer, 'entities', id, 'PUBLISH');
    return { departmentId, post: posts[0]!, chief: posts[1]! };
  }

  it('needs two people, and leaves the public answer on every edit', async () => {
    const sourceId = await permittedSource('Test duty source');
    const { departmentId, post, chief } = await office(
      sourceId,
      'Sample animal office',
    );
    const body = {
      departmentId,
      designationId: post,
      locationId: place('town-kerakat'),
      categoryId: category('RESPONSIBILITY', 'stray-animals'),
      title: 'Sample stray animal complaints',
      procedure: 'Call the office',
      sourceId,
      sourceReference: 'Test order 1',
      escalation: [{ designationId: chief, afterDays: 7 }],
    };
    const made = await editor.call('post', '/admin/responsibilities', {
      body,
      status: 201,
    });
    expect(made).toMatchObject({
      status: 'PENDING_REVIEW',
      publishBlocks: ['SECOND_PERSON_REQUIRED', 'CHECK_REQUIRED'],
    });
    expect((await guest(place('town-kerakat'))).items).toEqual([]);
    expect((await decideDuty(editor, made.id, 'PUBLISH', 409)).code).toBe(
      'SECOND_PERSON_REQUIRED',
    );
    await decideDuty(officer, made.id, 'PUBLISH');
    const [answer] = (await guest(place('town-kerakat'))).items;
    expect(answer).toMatchObject({
      title: body.title,
      escalation: [{ level: 1, afterDays: 7 }],
    });

    const { version } = await editor.call(
      'get',
      '/admin/responsibilities/{id}',
      { ids: { id: made.id } },
    );
    const edit = {
      ids: { id: made.id },
      version,
      body: { ...body, procedure: 'Visit the office', escalation: [] },
    };
    await editor.call('patch', '/admin/responsibilities/{id}', edit);
    await editor.call('patch', '/admin/responsibilities/{id}', {
      ...edit,
      status: 409,
    });
    expect((await guest(place('town-kerakat'))).items).toEqual([]);
    await decideDuty(officer, made.id, 'PUBLISH');

    const listed = await officer.call('get', '/admin/responsibilities', {
      query: { departmentId, status: 'PUBLISHED' },
    });
    expect(listed.items.map((i: any) => i.id)).toEqual([made.id]);

    await owner.call('post', '/admin/data-sources/{id}/permission', {
      ids: { id: sourceId },
      body: { publishAllowed: false, reference: 'Withdrawn by email' },
    });
    expect((await guest(place('town-kerakat'))).items).toEqual([]);
    expect((await decideDuty(officer, made.id, 'PUBLISH', 409)).code).toBe(
      'SOURCE_NOT_PERMITTED',
    );
    await expect(
      api.prisma.responsibility.update({
        where: { id: made.id },
        data: { status: 'PUBLISHED' },
      }),
    ).rejects.toThrow();
  });

  it('refuses a post of another office, a wrong category and a repeated step', async () => {
    const sourceId = await permittedSource('Test mixed source');
    const [a, b] = [
      await office(sourceId, 'Sample office A'),
      await office(sourceId, 'Sample office B'),
    ];
    const body = {
      departmentId: a.departmentId,
      designationId: a.post,
      locationId: place('town-kerakat'),
      categoryId: category('RESPONSIBILITY', 'stray-animals'),
      title: 'Sample duty',
      sourceId,
      sourceReference: 'Test order',
      escalation: [] as object[],
    };
    const twice = [{ designationId: a.chief }, { designationId: a.chief }];
    for (const wrong of [
      { designationId: b.post },
      { categoryId: category('BUSINESS', 'grocery') },
      { escalation: twice },
    ]) {
      await editor.call('post', '/admin/responsibilities', {
        body: { ...body, ...wrong },
        status: 400,
      });
    }
    const scoped = await person('dutyscoped', 'government_admin', {
      scopeLocationId: place('town-shahganj'),
    });
    await scoped.call('post', '/admin/responsibilities', { body, status: 403 });
    expect(
      await api.prisma.responsibility.count({
        where: { departmentId: a.departmentId },
      }),
    ).toBe(0);
  });

  it('shows a new officer only after a second person agrees', async () => {
    const sourceId = await permittedSource('Test officer source');
    const { departmentId, post } = await office(
      sourceId,
      'Sample officer office',
    );
    const assign = async (body: object, status = 200) =>
      editor.call('post', '/admin/designations/{id}/assignments', {
        ids: { id: post },
        version: (await get(editor, post)).version,
        body: { sourceId, ...body },
        status,
      });
    await assign({ officerName: 'Sample Officer One', startsOn: '2026-01-10' });
    expect(await guestSees(post)).toBe(false);
    await decide(officer, 'entities', post, 'PUBLISH');
    await assign(
      { officerName: 'Sample Officer Two', startsOn: '2025-12-01' },
      400,
    );
    const next = await assign({
      officerName: 'Sample Officer Two',
      startsOn: '2026-06-01',
    });
    expect(next.details).toMatchObject({
      departmentId,
      officerName: 'Sample Officer Two',
      officerSince: '2026-06-01',
    });
    expect((await decide(editor, 'entities', post, 'PUBLISH', 409)).code).toBe(
      'SECOND_PERSON_REQUIRED',
    );

    // A name from a source without permission blocks the post, although the post's own source is fine.
    const other = await owner.call('post', '/admin/data-sources', {
      body: {
        name: 'Test closed source',
        kind: 'OFFICIAL_TEST',
        permittedUse: 'None',
      },
      status: 201,
    });
    await assign({
      officerName: 'Sample Officer Three',
      startsOn: '2026-07-01',
      sourceId: other.id,
    });
    expect((await decide(officer, 'entities', post, 'PUBLISH', 409)).code).toBe(
      'SOURCE_NOT_PERMITTED',
    );
    const vacant = await assign({ startsOn: '2026-08-01' });
    expect(vacant.details.officerName).toBeUndefined();
    await decide(officer, 'entities', post, 'PUBLISH');
    await assign({ officerName: 'X Y', startsOn: '2026-08-01' });
    const shop = listing('sample-municipal-office');
    await editor.call('post', '/admin/designations/{id}/assignments', {
      ids: { id: shop },
      version: (await get(editor, shop)).version,
      body: { sourceId, startsOn: '2026-01-01' },
      status: 404,
    });
  });
});

describe('import', () => {
  const row = (
    rowNumber: number,
    recordType: string,
    key: string,
    name: string,
    more: object = {},
    errors: string[] = [],
  ) => ({
    rowNumber,
    status: 'SUBMITTED',
    errors,
    payload: {
      recordType,
      key,
      name,
      contactPoints: [],
      flags: [],
      details: {},
      suggested: {},
      provenance: {
        sourceUrl: 'https://example.test/page',
        collectedAt: '2026-12-22T00:00:00.000Z',
      },
      ...more,
    },
  });
  const phone = (value: string) => ({
    contactPoints: [{ kind: 'PHONE', value, label: 'Office' }],
  });
  const file = (
    source: string,
    recordType: string,
    rows: object[],
    publishAllowed = false,
  ) => ({
    formatVersion: 1,
    source: {
      key: source,
      name: `Test ${source}`,
      kind: 'OFFICIAL_WEBSITE',
      url: 'https://example.test',
      permittedUse: 'Test',
      reviewIntervalDays: 90,
    },
    import: { fileName: `${source}.json`, recordType, publishAllowed },
    rows,
  });
  const upload = (
    p: Person,
    content: object | string,
    locationId?: string,
    status = 201,
  ) =>
    p.call('post', '/admin/imports', {
      body: typeof content === 'string' ? content : JSON.stringify(content),
      type: 'application/vnd.digitaldirectory.import+json',
      query: locationId ? { locationId } : {},
      status,
    });
  const apply = (p: Person, id: string, status = 200) =>
    p.call('post', '/admin/imports/{id}/decision', {
      ids: { id },
      body: { decision: 'APPLY', reason: 'Looks right' },
      status,
    });
  const rowsOf = async (id: string) =>
    (await owner.call('get', '/admin/imports/{id}/rows', { ids: { id } }))
      .items as any[];
  const permit = async (key: string) => {
    const { id } = await api.prisma.dataSource.findUniqueOrThrow({
      where: { key },
    });
    await owner.call('post', '/admin/data-sources/{id}/permission', {
      ids: { id },
      body: { publishAllowed: true, reference: 'Test permission, 2026-12-22' },
    });
  };

  it('takes one of our own business categories from a file, and ignores an unknown one', async () => {
    const made = await upload(
      owner,
      file('test-categories', 'ORGANIZATION', [
        row(1, 'ORGANIZATION', 'test:cat:1', 'Sample known shop', {
          suggested: { category: 'shops' },
        }),
        row(2, 'ORGANIZATION', 'test:cat:2', 'Sample odd shop', {
          suggested: { category: 'no-such-category' },
        }),
      ]),
      place('jaunpur'),
    );
    await apply(owner, made.id);
    const listings = await api.prisma.directoryEntity.findMany({
      where: { sourceKey: { in: ['test:cat:1', 'test:cat:2'] } },
      include: { entityCategories: { include: { category: true } } },
      orderBy: { sourceKey: 'asc' },
    });
    expect(
      listings.map((l) => l.entityCategories.map((c) => c.category.slug)),
    ).toEqual([['shops'], []]);
  });

  it('puts records in the review queue and never in public', async () => {
    const content = file(
      'test-orgs',
      'ORGANIZATION',
      [
        row(1, 'ORGANIZATION', 'test:po:1', 'Sample post office', {
          ...phone('0000013001'),
          details: { address: 'Main road', pincode: '222001' },
          suggested: {
            category: 'post-office',
            organizationKind: 'INSTITUTION',
          },
        }),
        row(2, 'ORGANIZATION', 'test:po:2', 'Sample broken office', {}, [
          '"05452-26670" is not a complete phone number',
        ]),
        row(
          3,
          'ORGANIZATION',
          'test:po:3',
          'Sample twin office',
          phone('0000013001'),
        ),
      ],
      // The file's own claim must change nothing.
      true,
    );
    const made = await upload(owner, content, place('jaunpur'));
    expect(made).toMatchObject({
      publishAllowed: false,
      waiting: 2,
      invalid: 1,
      review: 0,
    });
    expect(await apply(second, made.id)).toMatchObject({
      status: 'APPROVED',
      applied: 2,
      invalid: 1,
    });

    const [first, broken] = await rowsOf(made.id);
    expect(broken).toMatchObject({ status: 'REJECTED' });
    expect(broken.entityId).toBeUndefined();
    const office = await get(owner, first.entityId);
    expect(office).toMatchObject({
      status: 'PENDING_REVIEW',
      categoryIds: [category('BUSINESS', 'post-office')],
    });
    // Whoever uploaded the file counts as its author, although someone else applied it.
    expect(office.publishBlocks).toEqual([
      'SOURCE_NOT_PERMITTED',
      'SECOND_PERSON_REQUIRED',
    ]);
    expect(await guestSees(first.entityId)).toBe(false);
    expect(
      (await decide(officer, 'entities', first.entityId, 'PUBLISH', 409)).code,
    ).toBe('SOURCE_NOT_PERMITTED');
    // The database refuses too, whatever the code does.
    await expect(
      api.prisma.directoryEntity.update({
        where: { id: first.entityId },
        data: { status: 'PUBLISHED' },
      }),
    ).rejects.toThrow();

    await permit('test-orgs');
    await decide(officer, 'entities', first.entityId, 'PUBLISH');
    expect(await guestSees(first.entityId)).toBe(true);

    // The same file again changes nothing. A changed number waits for a person.
    const same = await upload(
      owner,
      { ...content, rows: [content.rows[0]] },
      place('jaunpur'),
    );
    expect(same).toMatchObject({ waiting: 0, review: 0, applied: 1 });
    const changed = row(
      1,
      'ORGANIZATION',
      'test:po:1',
      'Sample post office',
      phone('0000013009'),
    );
    const next = await upload(
      owner,
      { ...content, rows: [changed] },
      place('jaunpur'),
    );
    expect(next).toMatchObject({ waiting: 0, review: 1 });
    await apply(second, next.id);
    expect((await get(owner, first.entityId)).publicChannels[0].value).toBe(
      '0000013001',
    );
    const [held] = await rowsOf(next.id);
    expect(held.reviewNote).toBe('CHANGED_BY_A_PERSON');
    await second.call('post', '/admin/imports/{id}/rows/{rowId}/decision', {
      ids: { id: next.id, rowId: held.id },
      body: { decision: 'APPLY', reason: 'New number' },
    });
    expect(await get(owner, first.entityId)).toMatchObject({
      status: 'PENDING_REVIEW',
      publicChannels: [{ value: '0000013009' }],
    });
    expect(await guestSees(first.entityId)).toBe(false);
  });

  it('holds back duplicates and helplines without a category', async () => {
    const made = await upload(
      owner,
      file('test-helplines', 'HELPLINE', [
        row(
          1,
          'HELPLINE',
          'test:h:1930',
          'Cyber helpline again',
          phone('1930'),
        ),
        row(
          2,
          'HELPLINE',
          'test:h:2',
          'Sample unknown helpline',
          phone('0000014002'),
        ),
      ]),
      place('jaunpur'),
    );
    expect(made).toMatchObject({ waiting: 0, review: 2 });
    const [twin, unknown] = await rowsOf(made.id);
    expect(twin).toMatchObject({ reviewNote: 'POSSIBLE_DUPLICATE' });
    expect(twin.duplicateOfId).toBeDefined();
    const answer = (rowId: string, body: object, status = 200) =>
      second.call('post', '/admin/imports/{id}/rows/{rowId}/decision', {
        ids: { id: made.id, rowId },
        body,
        status,
      });
    await answer(twin.id, { decision: 'REJECT', reason: 'Already listed' });
    await answer(twin.id, { decision: 'APPLY', reason: 'Too late' }, 409);
    await answer(
      unknown.id,
      { decision: 'APPLY', reason: 'No category yet' },
      400,
    );
    const applied = await answer(unknown.id, {
      decision: 'APPLY',
      reason: 'Is an ambulance',
      categoryId: category('EMERGENCY', 'ambulance'),
    });
    expect(await get(owner, applied.entityId)).toMatchObject({
      status: 'PENDING_REVIEW',
      emergency: { isApproved: false },
    });
    expect(
      await owner.call('get', '/admin/imports/{id}', { ids: { id: made.id } }),
    ).toMatchObject({ status: 'APPROVED', review: 0 });
  });

  it('creates the department of a post once, also for review', async () => {
    const post = (n: number) =>
      row(n, 'DESIGNATION', `test:post:${n}`, `Sample post ${n}`, {
        suggested: { department: 'Sample Revenue' },
      });
    const made = await upload(
      owner,
      file('test-posts', 'DESIGNATION', [post(1), post(2)]),
      place('jaunpur'),
    );
    await apply(owner, made.id);
    const departments = await api.prisma.directoryEntity.findMany({
      where: { displayName: 'Sample Revenue' },
      include: { department: { include: { designations: true } } },
    });
    expect(departments).toHaveLength(1);
    expect(departments[0]).toMatchObject({ status: 'PENDING_REVIEW' });
    expect(departments[0]!.department!.designations).toHaveLength(2);
  });

  it('adds places only with permission, by a second person, under their parents', async () => {
    const spot = (
      n: number,
      type: string,
      key: string,
      name: string,
      parent: string,
      flags: string[] = [],
    ) =>
      row(n, 'LOCATION', key, name, {
        flags,
        details: { type, lgdCode: null, parent: { key: parent } },
      });
    const made = await upload(
      owner,
      file('test-places', 'LOCATION', [
        spot(
          1,
          'SUBDISTRICT',
          'test:tehsil',
          'Test tehsil',
          'district:jaunpur',
        ),
        spot(2, 'GRAM_PANCHAYAT', 'test:gp', 'Test panchayat', 'test:tehsil'),
        spot(
          3,
          'GRAM_PANCHAYAT',
          'test:gp-doubt',
          'Test doubtful panchayat',
          'test:tehsil',
          ['PLACE_MAPPING_DOUBTFUL'],
        ),
        spot(4, 'VILLAGE', 'test:village', 'Test village', 'test:gp-doubt'),
      ]),
    );
    expect((await apply(second, made.id, 409)).code).toBe(
      'SOURCE_NOT_PERMITTED',
    );
    await permit('test-places');
    expect((await apply(owner, made.id, 409)).code).toBe(
      'SECOND_PERSON_REQUIRED',
    );
    expect(await apply(second, made.id)).toMatchObject({
      applied: 2,
      review: 2,
      status: 'IN_REVIEW',
    });

    const gp = await api.prisma.location.findUniqueOrThrow({
      where: { sourceKey: 'test:gp' },
      include: { parent: true },
    });
    expect(gp.path).toBe(`${gp.parent!.path}${gp.id}/`);
    expect(gp.parent!.parentId).toBe(place('jaunpur'));

    const rows = await rowsOf(made.id);
    expect(rows.map((r) => r.reviewNote)).toEqual([
      undefined,
      undefined,
      'PLACE_DOUBTFUL',
      'PARENT_MISSING',
    ]);
    const answer = (rowId: string, status = 200) =>
      second.call('post', '/admin/imports/{id}/rows/{rowId}/decision', {
        ids: { id: made.id, rowId },
        body: { decision: 'APPLY', reason: 'Checked on the map' },
        status,
      });
    await answer(rows[3].id, 409);
    await answer(rows[2].id);
    await answer(rows[3].id);
    await api.prisma.location.deleteMany({
      where: { sourceKey: { startsWith: 'test:' } },
    });
  });

  it('refuses a wrong file, a wrong type and a caller who is not signed in', async () => {
    await upload(owner, '{', undefined, 400);
    await upload(owner, { formatVersion: 2 }, undefined, 400);
    await upload(
      owner,
      file('test-none', 'HELPLINE', [
        row(1, 'HELPLINE', 'k', 'Sample', phone('0000015001')),
      ]),
      undefined,
      400,
    );
    await owner.call('post', '/admin/imports', { body: {}, status: 415 });
    await call(undefined, 'post', '/admin/imports', {
      body: 'x',
      type: 'application/vnd.digitaldirectory.import+json',
      status: 401,
    });
    expect(
      await api.prisma.dataSource.count({ where: { key: 'test-none' } }),
    ).toBe(0);
  });
});

describe('overview', () => {
  it('counts the queues', async () => {
    const d = await owner.call('get', '/admin/dashboard');
    expect(d.queues.emergency.count).toBeGreaterThanOrEqual(8);
    expect(d.queues.emergency.oldest).toBeDefined();
  });

  it('shows who did what, and logs each look', async () => {
    const page = await owner.call('get', '/admin/audit-logs', {
      query: { action: 'entity.published', limit: 1 },
    });
    expect(page.items[0].actorName).toBeDefined();
    const next = await owner.call('get', '/admin/audit-logs', {
      query: { action: 'entity.published', limit: 1, cursor: page.nextCursor },
    });
    expect(next.items[0].id).not.toBe(page.items[0].id);
    const looks = await owner.call('get', '/admin/audit-logs', {
      query: { action: 'audit.viewed', actorId: owner.id },
    });
    expect(looks.items).toHaveLength(1);
  });
});
