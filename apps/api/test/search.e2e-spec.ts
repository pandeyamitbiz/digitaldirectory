import { randomUUID } from 'node:crypto';
import { MAX_ATTEMPTS, processOutbox } from '../src/worker/outbox.js';
import { enqueueEntityChanged } from '../src/search/indexer.js';
import { type Harness, listing, place, startApp } from './harness.js';

describe('search', () => {
  let api: Harness;
  beforeAll(async () => void (api = await startApp()));
  afterAll(() => api.app.close());

  const names = (body: any) => body.items.map((i: any) => i.displayName);

  it.each([
    'fridge repair',
    'refrigerator repair',
    'fridge theek karna',
    'refrigrator repair',
    'I need someone to repair my refrigerator',
    'फ्रिज मरम्मत',
  ])('"%s" finds the appliance technician first', async (q) => {
    const body = await api.get('/directory/search', { q });
    expect(names(body)[0]).toBe('Sample Cool Care');
    expect(body.interpretedAs).toEqual(['Appliance repair']);
  });

  it.each([
    ['Find an oxygen concentrator rental service', 'Sample Oxygen Rental'],
    ['mathematics tutor', 'Sample Ganit Coaching'],
    ['Who handles streetlight complaints?', 'Sample Municipal Office'],
    [
      'Where can I get my pension issue resolved?',
      'Sample Social Welfare Office',
    ],
    ['दवा की दुकान', 'Sample Care Medical Store'],
    ['riverside', 'Sample Riverside Guest House'],
    ['ambulance', 'Sample District Ambulance'],
  ])('"%s" finds %s', async (q, expected) => {
    expect(names(await api.get('/directory/search', { q }))).toContain(
      expected,
    );
  });

  it('suggests the corrected word', async () => {
    expect(
      (await api.get('/directory/search', { q: 'elecrician' })).didYouMean,
    ).toBe('electrician');
  });

  it('keeps a ward filter inside the ward and the places around it', async () => {
    const body = await api.get('/businesses', {
      locationId: place('sample-ward-5'),
    });
    expect(names(body).sort()).toEqual([
      'Sample Care Medical Store',
      'Sample Cool Care',
      'Sample Oxygen Rental',
      'Sample Riverside Guest House',
    ]);
  });

  it('filters by verified, open now and type', async () => {
    expect(
      names(await api.get('/businesses', { verifiedOnly: true })).sort(),
    ).toEqual(['Sample Care Medical Store', 'Sample Cool Care']);
    const open = await api.get('/businesses', { openNow: true });
    expect(names(open)).toContain('Sample Oxygen Rental');
    expect(open.items.every((i: any) => i.openNow === true)).toBe(true);
    const authorities = await api.get('/authorities', {
      locationId: place('jaunpur'),
    });
    expect(new Set(authorities.items.map((i: any) => i.type))).toEqual(
      new Set(['DEPARTMENT', 'DESIGNATION']),
    );
  });

  it('pages without gaps or repeats, and ties a cursor to its query', async () => {
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const body = await api.get('/businesses', { limit: 3, cursor });
      seen.push(...names(body));
      cursor = body.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(8);
    expect(new Set(seen).size).toBe(8);

    const { nextCursor } = await api.get('/businesses', { limit: 3 });
    await api.get(
      '/businesses',
      { limit: 3, verifiedOnly: true, cursor: nextCursor },
      { status: 400 },
    );
    await api.get('/businesses', { limit: 3, cursor: 'x.y' }, { status: 400 });
  });

  it.each([
    '9876543210',
    '+91 98765 43210',
    '९८७६५ ४३२१०',
    'someone@example.com',
    '1234 5678 9012',
  ])('returns nobody for "%s" and does not store it', async (q) => {
    const body = await api.get('/directory/search', { q });
    expect(body).toMatchObject({
      items: [],
      restrictedReason: 'CONTACT_PATTERN',
    });
    const log = await api.prisma.searchQueryLog.findUniqueOrThrow({
      where: { id: body.searchId },
    });
    expect(log.sanitizedQuery).toMatch(/^(\[number\]|\[email\])$/);
  });

  it.each(["'; drop table users; --", "a' & 'b", '!!!', ':*', '\\', '%'])(
    'survives "%s"',
    async (q) => {
      await api.get('/directory/search', { q });
    },
  );

  it('never returns a person, even if one is wrongly indexed', async () => {
    const id = randomUUID();
    await api.prisma.directoryEntity.create({
      data: {
        id,
        type: 'PROFILE',
        status: 'PUBLISHED',
        displayName: 'Zubeida Quasar',
        isDiscoverable: true,
      },
    });
    await api.prisma.searchDocument.create({
      data: {
        entityId: id,
        entityType: 'PROFILE',
        title: 'Zubeida Quasar',
        body: '',
        isGuestVisible: false,
      },
    });
    expect(
      (await api.get('/directory/search', { q: 'Zubeida Quasar' })).items,
    ).toEqual([]);
    expect(
      (await api.get('/directory/search', { type: 'PROFILE' })).items,
    ).toEqual([]);
  });

  it('records feedback once per known search', async () => {
    const { searchId } = await api.get('/directory/search', { q: 'plumber' });
    await api.http
      .post(`/api/v1/directory/search/${searchId}/feedback`)
      .send({ clickedPosition: 0, helpful: true })
      .expect(204);
    expect(
      await api.prisma.searchQueryLog.findUniqueOrThrow({
        where: { id: searchId },
      }),
    ).toMatchObject({ clickedPosition: 0, markedHelpful: true });
    await api.http
      .post(`/api/v1/directory/search/${randomUUID()}/feedback`)
      .send({ helpful: true })
      .expect(404);
  });

  describe('index', () => {
    const id = listing('sample-bright-electricals');

    it('follows a published change and a removal', async () => {
      await api.prisma.$transaction(async (db) => {
        await db.directoryEntity.update({
          where: { id },
          data: { displayName: 'Sample Zebra Electricals' },
        });
        await enqueueEntityChanged(db, id);
      });
      await processOutbox(api.prisma);
      expect(names(await api.get('/directory/search', { q: 'zebra' }))).toEqual(
        ['Sample Zebra Electricals'],
      );

      await api.prisma.$transaction(async (db) => {
        await db.directoryEntity.update({
          where: { id },
          data: { status: 'SUSPENDED' },
        });
        await enqueueEntityChanged(db, id);
      });
      // Hidden at once by the visibility check, before the worker has run.
      expect(
        (await api.get('/directory/search', { q: 'zebra' })).items,
      ).toEqual([]);
      await processOutbox(api.prisma);
      expect(
        await api.prisma.searchDocument.findUnique({ where: { entityId: id } }),
      ).toBeNull();

      await api.prisma.$transaction(async (db) => {
        await db.directoryEntity.update({
          where: { id },
          data: {
            displayName: 'Sample Bright Electricals',
            status: 'PUBLISHED',
          },
        });
        await enqueueEntityChanged(db, id);
      });
      await processOutbox(api.prisma);
    });

    it('sets a failing event aside without blocking the others', async () => {
      const bad = await api.prisma.outboxEvent.create({
        data: { topic: 'unknown.topic', aggregateId: id, payload: {} },
      });
      await enqueueEntityChanged(api.prisma, id);
      while (await processOutbox(api.prisma));
      expect(
        (
          await api.prisma.outboxEvent.findUniqueOrThrow({
            where: { id: bad.id },
          })
        ).attempts,
      ).toBe(MAX_ATTEMPTS);
      expect(
        await api.prisma.outboxEvent.count({
          where: { processedAt: null, id: { not: bad.id } },
        }),
      ).toBe(0);
    });
  });
});
