import { category, type Harness, listing, place, startApp } from './harness.js';

describe('directory', () => {
  let api: Harness;
  beforeAll(async () => void (api = await startApp()));
  afterAll(() => api.app.close());

  it('lists the live districts and walks down to a ward in three steps', async () => {
    const { items: districts } = await api.get('/locations');
    expect(districts.map((d: any) => d.name)).toEqual(['Jaunpur']);
    const { items: towns } = await api.get('/locations', {
      parentId: districts[0].id,
      type: 'CITY',
    });
    const city = towns.find((t: any) => t.id === place('town-jaunpur'));
    expect(city.hasChildren).toBe(true);
    const { items: wards } = await api.get('/locations', { parentId: city.id });
    expect(wards).toHaveLength(5);
    expect(wards[0].ancestors.map((a: any) => a.name)).toEqual([
      'India',
      'Uttar Pradesh',
      'Jaunpur',
      'Jaunpur city',
    ]);
  });

  it('treats % in a place search as a letter, not a wildcard', async () => {
    expect((await api.get('/locations', { q: '%' })).items).toEqual([]);
    expect(
      (await api.get('/locations', { q: 'जौनपुर', type: 'DISTRICT' })).items,
    ).toHaveLength(1);
  });

  it('gives every category a Hindi name', async () => {
    const flat = (list: any[]): any[] =>
      list.flatMap((c) => [c, ...flat(c.children ?? [])]);
    const all = flat((await api.get('/categories')).items);
    expect(all.length).toBeGreaterThan(35);
    expect(all.filter((c) => !c.nameHi)).toEqual([]);
  });

  it('shows a business with hours, services and branches', async () => {
    const body = await api.get(
      '/directory/entities/{id}',
      {},
      { id: listing('sample-cool-care'), lang: 'hi' },
    );
    expect(body).toMatchObject({
      type: 'ORGANIZATION',
      summary: expect.stringContaining('फ्रिज'),
      canRequestContact: false,
    });
    expect(body.hours).toHaveLength(6);
    expect(body.services).toHaveLength(2);
    expect(body.organization.branches[0].locationId).toBe(
      place('sample-ward-5'),
    );
    expect(body.publicChannels[0].value).toBe('00000 00201');
  });

  it('shows the post first and its holder second', async () => {
    const body = await api.get(
      '/directory/entities/{id}',
      {},
      { id: listing('sample-streetlight-inspector') },
    );
    expect(body.department.designations).toHaveLength(1);
    expect(body.department.designations[0]).toMatchObject({
      title: 'Sample Streetlight Inspector',
      currentOfficer: 'Sample Officer A',
    });
  });

  it('gives the same 404 for missing, draft and personal records', async () => {
    const profile = await api.prisma.directoryEntity.create({
      data: {
        type: 'PROFILE',
        status: 'PUBLISHED',
        displayName: 'Private Person',
        isDiscoverable: true,
      },
    });
    const draft = await api.prisma.directoryEntity.create({
      data: {
        type: 'ORGANIZATION',
        status: 'DRAFT',
        displayName: 'Draft Shop',
      },
    });
    const bodies = [];
    for (const id of [
      profile.id,
      draft.id,
      '018f0000-0000-7000-8000-000000000000',
    ]) {
      const { requestId: _, ...body } = await api.get(
        '/directory/entities/{id}',
        {},
        { id, status: 404 },
      );
      bodies.push(body);
    }
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
  });

  it('never returns a private contact channel', async () => {
    const id = listing('sample-kisan-beej');
    await api.prisma.contactChannel.create({
      data: {
        entityId: id,
        entityType: 'ORGANIZATION',
        kind: 'PHONE',
        visibility: 'PRIVATE',
        valueCiphertext: Buffer.from('secret'),
        label: 'Owner mobile',
      },
    });
    const body = await api.get('/directory/entities/{id}', {}, { id });
    expect(body.publicChannels).toHaveLength(1);
    expect(JSON.stringify(body)).not.toContain('Owner mobile');
  });

  it('answers a bad request with a stable code and the field', async () => {
    const body = await api.get(
      '/directory/search',
      { limit: 500 },
      { status: 400 },
    );
    expect(body).toMatchObject({
      code: 'VALIDATION_FAILED',
      fields: [{ path: 'limit' }],
    });
  });

  it('tells the app that sample data is loaded', async () => {
    const body = await api.get('/app-config');
    expect(body.features).toMatchObject({ sampleData: true });
    expect(body.enabledDistricts[0].id).toBe(place('jaunpur'));
  });

  it('offers public pages to the sitemap, and never a person', async () => {
    const pages = async () =>
      (await api.get('/directory/public-pages')).items as any[];
    const office = listing('sample-welfare-office');
    const before = await pages();
    expect(before.map((p) => p.id)).toEqual(
      expect.arrayContaining([office, listing('sample-cool-care')]),
    );
    const duties = (list: any[]) =>
      list.filter((p) => p.kind === 'RESPONSIBILITY').length;
    expect(duties(before)).toBeGreaterThan(0);

    const person = await api.prisma.directoryEntity.create({
      data: {
        type: 'PROFILE',
        status: 'PUBLISHED',
        isDiscoverable: true,
        displayName: 'A person',
      },
    });
    await api.prisma.directoryEntity.update({
      where: { id: office },
      data: { status: 'SUSPENDED' },
    });
    try {
      const after = await pages();
      expect(after.map((p) => p.id)).not.toContain(person.id);
      expect(after.map((p) => p.id)).not.toContain(office);
      expect(duties(after)).toBeLessThan(duties(before));
    } finally {
      await api.prisma.directoryEntity.delete({ where: { id: person.id } });
      await api.prisma.directoryEntity.update({
        where: { id: office },
        data: { status: 'PUBLISHED' },
      });
    }
  });

  describe('opening hours', () => {
    const openAt = async (slug: string, iso: string) => {
      const [row] = await api.prisma.$queryRaw<{ open: boolean | null }[]>`
        SELECT entity_is_open(${listing(slug)}::uuid, ${iso}::timestamptz) AS open`;
      return row!.open;
    };

    it.each([
      // Monday to Saturday, 9:00 to 20:00. 21 December 2026 is a Monday.
      ['sample-cool-care', '2026-12-21T08:59:00+05:30', false],
      ['sample-cool-care', '2026-12-21T09:00:00+05:30', true],
      ['sample-cool-care', '2026-12-21T20:00:00+05:30', false],
      ['sample-cool-care', '2026-12-20T12:00:00+05:30', false],
      // Every day, 8:00 to 1:00 the next morning.
      ['sample-care-medical', '2026-12-21T00:59:00+05:30', true],
      ['sample-care-medical', '2026-12-21T01:00:00+05:30', false],
      // All day, every day.
      ['sample-oxygen-rental', '2026-12-21T03:00:00+05:30', true],
      // No hours held.
      ['sample-gomti-guest-house', '2026-12-21T12:00:00+05:30', null],
    ])('%s at %s: %s', async (slug, at, expected) => {
      expect(await openAt(slug, at)).toBe(expected);
    });

    it('lets a special date replace the weekly hours, past midnight too', async () => {
      const entityId = listing('sample-care-medical');
      const holiday = await api.prisma.availability.create({
        data: { entityId, specialDate: new Date('2027-01-26'), isClosed: true },
      });
      try {
        expect(
          await openAt('sample-care-medical', '2027-01-26T12:00:00+05:30'),
        ).toBe(false);
        // Still open from the evening before, but not after the closed day.
        expect(
          await openAt('sample-care-medical', '2027-01-26T00:30:00+05:30'),
        ).toBe(true);
        expect(
          await openAt('sample-care-medical', '2027-01-27T00:30:00+05:30'),
        ).toBe(false);
      } finally {
        await api.prisma.availability.delete({ where: { id: holiday.id } });
      }
    });
  });

  describe('responsibilities', () => {
    // AC-04
    it.each([
      'Who handles streetlight complaints?',
      'streetlight kharab hai',
      'स्ट्रीट लाइट खराब है',
      'stret light',
    ])('finds the department for "%s" in ward 5', async (q) => {
      const { items, needsLocation } = await api.get(
        '/responsibilities/search',
        { q, locationId: place('sample-ward-5') },
      );
      expect(needsLocation).toEqual([]);
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        department: { displayName: 'Sample Municipal Office' },
        procedure: expect.any(String),
        freshness: {
          state: 'FRESH',
          sourceName: 'Sample data (not real)',
          lastVerifiedAt: expect.any(String),
        },
      });
      expect(items[0].publicChannels.length).toBeGreaterThan(0);
      expect(
        items[0].escalation.map((s: any) => [s.level, s.afterDays]),
      ).toEqual([
        [1, undefined],
        [2, 7],
      ]);
    });

    it('asks for the missing level instead of guessing', async () => {
      const none = await api.get('/responsibilities/search', {
        q: 'streetlight',
      });
      expect(none).toEqual({ items: [], needsLocation: ['CITY'] });
      const wide = await api.get('/responsibilities/search', {
        q: 'streetlight',
        locationId: place('jaunpur'),
      });
      expect(wide).toEqual({ items: [], needsLocation: ['CITY'] });
    });

    it("does not offer another town's office", async () => {
      const body = await api.get('/responsibilities/search', {
        q: 'streetlight',
        locationId: place('town-shahganj'),
      });
      expect(body).toEqual({ items: [], needsLocation: [] });
    });

    it('finds by category and opens by id', async () => {
      const { items } = await api.get('/responsibilities/search', {
        categoryId: category('RESPONSIBILITY', 'pension'),
        locationId: place('town-kerakat'),
      });
      expect(items).toHaveLength(1);
      const detail = await api.get(
        '/responsibilities/{id}',
        {},
        { id: items[0].id },
      );
      expect(detail).toEqual(items[0]);
    });

    it('hides a duty when its department is suspended', async () => {
      const where = { id: listing('sample-welfare-office') };
      await api.prisma.directoryEntity.update({
        where,
        data: { status: 'SUSPENDED' },
      });
      try {
        const body = await api.get('/responsibilities/search', {
          q: 'pension',
          locationId: place('jaunpur'),
        });
        expect(body.items).toEqual([]);
      } finally {
        await api.prisma.directoryEntity.update({
          where,
          data: { status: 'PUBLISHED' },
        });
      }
    });
  });

  describe('official contact check', () => {
    const check = (value: string) =>
      api.post('/official-channels/check', { value });

    it.each([
      '0000000101',
      '+91 00000 00101',
      '०००००-००१०१',
      'https://www.complaints.sample.invalid/new',
      'OFFICE@welfare.sample.invalid',
    ])('recognizes %s', async (value) =>
      expect((await check(value)).isOfficial).toBe(true),
    );

    it('gives a business number, a private number and an unknown number the same answer', async () => {
      const answers = await Promise.all(
        [
          '0000000201',
          '9999999999',
          'complaints.sample.invalid.evil.example',
        ].map(check),
      );
      expect(answers[0]).toMatchObject({ isOfficial: false });
      expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
    });

    it('does not confirm a number that is still waiting for review', async () => {
      expect((await check('1930')).isOfficial).toBe(false);
    });
  });
});
