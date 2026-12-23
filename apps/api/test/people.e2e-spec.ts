import { randomUUID } from 'node:crypto';
import { processOutbox } from '../src/worker/outbox.js';
import { place, startApp, type Harness } from './harness.js';
import { seedId } from '../src/cli/seed-lib.js';
import type { Person } from './admin-client.js';
import { NOTICE_VERSION, UserClient } from './user-client.js';

let api: Harness;
let client: UserClient;
let viewer: Person;
const skill = (slug: string) => seedId('skill', slug);
const index = async () => {
  while (await processOutbox(api.prisma));
};
const search = (who: Person, query: object) =>
  who.call('get', '/directory/search', { query });
const names = async (who: Person, query: object) =>
  (await search(who, query)).items.map((i: any) => i.displayName);
const open = (who: Person, id: string, status = 200) =>
  who.call('get', '/directory/entities/{id}', { ids: { id }, status });

beforeAll(async () => {
  api = await startApp({ TRUST_PROXY_HOPS: '1' });
  client = new UserClient(api);
  await client.notice();
  viewer = await client.signInUser();
});
afterAll(() => api.app.close());

const FULL = {
  headline: 'Patient teacher',
  profession: 'Teacher',
  about: 'Teaches at home.',
  skillIds: [skill('maths-tuition')],
  qualifications: ['B.Com', 'B.Ed'],
  experienceYears: 7,
  languages: ['hi', 'en'],
  locationId: place('town-jaunpur'),
  serviceAreaIds: [place('sample-ward-5')],
  serviceMode: 'ON_SITE',
  priceMinPaise: 30000,
  priceMaxPaise: 50000,
  priceUnit: 'month',
  services: [{ name: 'Class 10 maths', priceMinPaise: 40000 }],
  hours: [{ dayOfWeek: 1, opensMinute: 540, closesMinute: 1020 }],
};
/** Which part of an answer each field controls. */
const SHOWS: Record<string, (e: any) => unknown> = {
  PROFESSION: (e) =>
    e.profile.headline ?? e.profile.profession ?? e.summary ?? e.services?.[0],
  SKILLS: (e) => e.profile.skills ?? e.categories[0],
  QUALIFICATIONS: (e) => e.profile.qualifications,
  EXPERIENCE: (e) => e.profile.experienceYears,
  LOCATION: (e) => e.location ?? e.profile.serviceAreas,
  LANGUAGES: (e) => e.profile.languages,
  AVAILABILITY: (e) => e.hours?.[0] ?? e.profile.serviceMode ?? e.openNow,
  PRICING: (e) =>
    e.profile.priceMinPaise ??
    e.profile.priceMaxPaise ??
    e.profile.priceUnit ??
    e.services?.[0]?.priceMinPaise,
};

describe('own profile', () => {
  // E12-01, AC-01
  it('starts private and cannot be found', async () => {
    const owner = await client.member('Quiet Newcomer', 'PERSONAL', {
      about: 'Just looking',
    });
    const [profile] = (await owner.call('get', '/profiles/me')).items;
    expect(profile).toMatchObject({ status: 'DRAFT', isDiscoverable: false });
    expect(
      profile.fieldVisibility.every((f: any) => f.visibility === 'PRIVATE'),
    ).toBe(true);
    await index();
    expect(await names(viewer, { q: 'Quiet Newcomer' })).not.toContain(
      'Quiet Newcomer',
    );
    await open(viewer, owner.profileId, 404);
  });

  it('refuses contact details and links in every text, also in Hindi digits', async () => {
    const owner = await client.member('Careful Person', 'PROFESSIONAL');
    const save = (body: object) =>
      owner.call('patch', '/profiles/me', {
        query: { type: 'PROFESSIONAL' },
        body,
        status: 400,
      });
    for (const text of [
      'Call 98765 43210',
      'कॉल करें ९८७६५४३२१०',
      'Call ৯৮৭৬৫৪৩২১০',
      'me@example.com',
    ])
      expect(await save({ about: text })).toMatchObject({
        code: 'CONTACT_DETAIL_IN_TEXT',
        fields: [{ path: 'about' }],
      });
    await save({ displayName: 'Raj 9876543210' });
    await save({ qualifications: ['BA', '98765-43210'] });
    await save({ services: [{ name: 'Repair 9876543210' }] });
    expect((await save({ headline: 'see wa.me/raj' })).code).toBe(
      'LINK_IN_TEXT',
    );
  });

  it('checks places, skills and prices, and keeps work fields off a personal profile', async () => {
    const owner = await client.member('Strict Person', 'PROFESSIONAL');
    const save = (body: object, type = 'PROFESSIONAL', status = 400) =>
      owner.call('patch', '/profiles/me', { query: { type }, body, status });
    await save({ skillIds: [randomUUID()] });
    await save({ locationId: randomUUID() });
    const village = await api.prisma.location.create({
      data: {
        type: 'VILLAGE',
        name: 'Test village',
        parentId: place('jaunpur'),
        path: `/test/${randomUUID()}/`,
      },
    });
    await save({ locationId: village.id });
    await api.prisma.location.delete({ where: { id: village.id } });
    await save({ priceMinPaise: 500, priceMaxPaise: 100 });
    await save({ displayName: 'Me', serviceMode: 'REMOTE' }, 'PERSONAL');
    await save({ headline: 'No name yet' }, 'PERSONAL');
  });

  it('needs an adult, a name and the current notice to be found', async () => {
    const owner = await client.signInUser();
    await owner.call('patch', '/profiles/me', {
      body: { displayName: 'Young Person' },
    });
    const member = { ...owner, type: 'PERSONAL' };
    expect((await client.show(member, [], {}, { status: 403 })).code).toBe(
      'ADULT_DECLARATION_REQUIRED',
    );
    await owner.call('patch', '/account', { body: { adultDeclared: true } });
    await client.show(member, [], { policyVersion: 'old' }, { status: 409 });
    await client.show(member, [], { fields: [] }, { status: 400 });
    expect(await client.show(member, [])).toMatchObject({
      status: 'PUBLISHED',
      isDiscoverable: true,
    });
    // Taking the declaration back hides the profile. (SEC-008)
    await owner.call('patch', '/account', { body: { adultDeclared: false } });
    await open(
      viewer,
      (await owner.call('get', '/profiles/me')).items[0].id,
      404,
    );
  });
});

describe('who sees what', () => {
  // E11-02, E12-04, AC-14, SEC-014
  it('shows each field to exactly the people it was opened to', async () => {
    const owner = await client.member('Matrix Person', 'PROFESSIONAL', FULL);
    const friend = await client.member('Matrix Friend');
    await client.show(owner, []);
    const request = await client.ask(friend, owner.profileId);
    await owner.call('post', '/contact-requests/{id}/accept', {
      ids: { id: request.id },
      body: {
        shareChannelIds: [],
        allowMessaging: true,
        policyVersion: NOTICE_VERSION,
      },
    });
    const preview = (as: string) =>
      owner.call('get', '/profiles/me/preview', {
        query: { type: 'PROFESSIONAL', as },
      });

    for (const field of Object.keys(SHOWS)) {
      for (const visibility of ['PRIVATE', 'CONNECTIONS', 'DISCOVERABLE']) {
        await client.show(owner, [], {
          fields: [{ field, visibility }],
        });
        const seen = {
          stranger: await open(viewer, owner.profileId),
          friend: await open(friend, owner.profileId),
        };
        for (const [who, may] of [
          ['stranger', visibility === 'DISCOVERABLE'],
          ['friend', visibility !== 'PRIVATE'],
        ] as const)
          for (const key of Object.keys(SHOWS))
            expect(
              SHOWS[key]!(seen[who]) !== undefined,
              `${key} for ${who} while ${field} is ${visibility}`,
            ).toBe(key === field && may);
        const {
          canRequestContact: _a,
          acceptedPurposes: _b,
          ...a
        } = seen.friend;
        expect(await preview('CONNECTION')).toMatchObject(a);
        expect(await preview('REGISTERED')).toEqual(seen.stranger);
      }
      await client.show(owner, [], {
        fields: [{ field, visibility: 'PRIVATE' }],
      });
    }
    // A guest and a blocked person get nothing at all.
    await api.get(
      '/directory/entities/{id}',
      {},
      { id: owner.profileId, status: 404 },
    );
    await owner.call('post', '/users/{id}/block', {
      ids: { id: friend.profileId },
      status: 204,
    });
    await open(friend, owner.profileId, 404);
  });

  it('writes one consent for each field it opens and ends it when it closes', async () => {
    const owner = await client.listed('Consent Person', FULL, ['SKILLS']);
    const live = async () =>
      (await owner.call('get', '/consents')).items
        .filter((c: any) => c.status === 'GRANTED')
        .map((c: any) => c.scope.field ?? c.purpose)
        .sort();
    expect(await live()).toEqual(['DISCOVERABILITY', 'DISPLAY_NAME', 'SKILLS']);
    await client.show(owner, ['SKILLS']);
    expect(await live()).toHaveLength(3);
    await client.show(owner, [], {
      fields: [{ field: 'SKILLS', visibility: 'PRIVATE' }],
    });
    expect(await live()).toEqual(['DISCOVERABILITY', 'DISPLAY_NAME']);
  });

  // AC-07, E11-03
  it('leaves search and direct links when the consent is withdrawn', async () => {
    const owner = await client.listed('Withdrawing Person', FULL);
    await index();
    expect(await names(viewer, { q: 'Withdrawing Person' })).toContain(
      'Withdrawing Person',
    );
    const consent = (await owner.call('get', '/consents')).items.find(
      (c: any) => c.purpose === 'DISCOVERABILITY',
    );
    await owner.call('delete', '/consents/{id}', {
      ids: { id: consent.id },
      status: 204,
    });
    // Before the worker has run, too.
    expect(await names(viewer, { q: 'Withdrawing Person' })).not.toContain(
      'Withdrawing Person',
    );
    await open(viewer, owner.profileId, 404);
    await index();
    expect(
      await api.prisma.searchDocument.count({
        where: { entityId: owner.profileId },
      }),
    ).toBe(0);
  });
});

describe('search for people', () => {
  // AC-03, E12-02
  it('finds only the tutor who chose to be found for that skill', async () => {
    await client.listed('Open Tutor', FULL);
    await client.member('Private Tutor', 'PROFESSIONAL', FULL);
    await client.listed(
      'Shy Tutor',
      { ...FULL, headline: undefined, services: [] },
      [],
    );
    await index();
    const found = await names(viewer, { q: 'mathematics tutor' });
    expect(found).toContain('Open Tutor');
    expect(found).not.toContain('Private Tutor');
    expect(found).not.toContain('Shy Tutor');
    const { interpretedAs } = await search(viewer, { q: 'mathematics tutor' });
    expect(interpretedAs).toContain('Mathematics tuition');
  });

  // E07-04
  it('gives a guest no people', async () => {
    for (const query of [
      { q: 'mathematics tutor' },
      { q: 'Open Tutor' },
      { type: 'PROFILE' },
      { skillId: skill('maths-tuition') },
    ]) {
      const { items, interpretedAs } = await api.get(
        '/directory/search',
        query,
      );
      expect(items.filter((i: any) => i.type === 'PROFILE')).toEqual([]);
      expect(interpretedAs).not.toContain('Mathematics tuition');
    }
    await api.get('/professionals', {}, { status: 401 });
  });

  it('uses the areas a professional chose, and only while they show them', async () => {
    const owner = await client.listed('Area Tutor', FULL);
    await index();
    const list = (locationId: string) =>
      viewer
        .call('get', '/professionals', {
          query: { skillId: skill('maths-tuition'), locationId },
        })
        .then((r) => r.items.map((i: any) => i.displayName));
    expect(await list(place('sample-ward-5'))).toContain('Area Tutor');
    expect(await list(place('jaunpur'))).toContain('Area Tutor');
    expect(await list(place('sample-ward-1'))).not.toContain('Area Tutor');
    await client.show(owner, [], {
      fields: [{ field: 'LOCATION', visibility: 'PRIVATE' }],
    });
    await index();
    expect(await list(place('sample-ward-5'))).not.toContain('Area Tutor');
  });

  // AC-02
  it('answers alike for a number in use and an unused one', async () => {
    const owner = await client.signInUser();
    const own = owner.phone.slice(3);
    const hindi = own.replace(/\d/g, (d) =>
      String.fromCharCode(0x966 + Number(d)),
    );
    const strip = (body: any) => ({ ...body, searchId: undefined });
    const unused = strip(await search(viewer, { q: '6000000001' }));
    for (const q of [own, `${own.slice(0, 5)} ${own.slice(5)}`, hindi])
      expect(strip(await search(viewer, { q }))).toEqual(unused);
  });

  // AC-09, SEC-003
  it('stops someone who copies the directory', async () => {
    await api.prisma.abuseLimit.update({
      where: {
        tier_key: { tier: 'SUSPICIOUS', key: 'people_seen_per_day' },
      },
      data: { value: 2 },
    });
    const people = await Promise.all(
      ['One', 'Two', 'Three'].map((n) => client.listed(`Copied ${n}`, FULL)),
    );
    await index();
    const copier = await client.signInUser();
    await api.prisma.user.update({
      where: { id: copier.id },
      data: { trustTier: 'SUSPICIOUS' },
    });
    await open(copier, people[0]!.profileId);
    await open(copier, people[1]!.profileId);
    await open(copier, people[0]!.profileId);
    const refused = await open(copier, people[2]!.profileId, 429);
    expect(refused.code).toBe('PEOPLE_LIMIT_REACHED');
    await copier.call('get', '/professionals', { status: 429 });
    const mixed = await search(copier, { q: 'cooler repair' });
    expect(mixed.items.length).toBeGreaterThan(0);
    expect(
      await api.prisma.riskSignal.count({ where: { userId: copier.id } }),
    ).toBe(1);
    const limits = await api.prisma.abuseLimit.findMany({
      where: { key: 'people_seen_per_day' },
    });
    expect(limits.every((l) => l.value < 100)).toBe(true);
  });

  it('ends people results after five pages', async () => {
    let cursor: string | undefined;
    let pages = 0;
    do {
      const page = await viewer.call('get', '/professionals', {
        query: { limit: 1, cursor },
      });
      cursor = page.nextCursor;
      pages++;
    } while (cursor);
    expect(pages).toBe(5);
  });

  it('suggests skills in English and Hindi', async () => {
    const slugs = async (q: string) =>
      (await api.get('/skills', { q })).items.map((s: any) => s.slug);
    expect(await slugs('fridge')).toContain('ac-fridge-repair');
    expect(await slugs('गणित')).toContain('maths-tuition');
    expect(await slugs('tutor')).toContain('maths-tuition');
  });
});
