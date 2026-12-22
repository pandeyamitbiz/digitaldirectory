import { createPublicKey, verify } from 'node:crypto';
import { DEV_SIGNING_KEY } from '../src/config.js';
import { canonicalJson } from '../src/emergency/bundle-signature.js';
import { type Harness, listing, place, startApp } from './harness.js';

describe('emergency', () => {
  let api: Harness;
  beforeAll(async () => void (api = await startApp()));
  afterAll(() => api.app.close());

  const names = (body: any) => body.items.map((i: any) => i.displayName);

  // AC-11
  it('shows national contacts first, then local ones, to a guest', async () => {
    expect(names(await api.get('/emergency'))).toEqual([
      'Sample Emergency Line',
      "Sample Women's Line",
    ]);
    const local = await api.get('/emergency', {
      locationId: place('sample-ward-5'),
    });
    expect(local.items.map((i: any) => i.serviceClass)).toEqual([
      'OFFICIAL',
      'OFFICIAL',
      'OFFICIAL',
      'COMMERCIAL',
    ]);
    expect(
      names(await api.get('/emergency', { locationId: place('town-kerakat') })),
    ).not.toContain('Sample Private Ambulance');
  });

  it('keeps every number waiting for review out of all public answers', async () => {
    const waiting = await api.prisma.emergencyListing.findMany({
      where: {
        approvedAt: null,
        entity: { NOT: { displayName: { startsWith: 'Sample' } } },
      },
    });
    expect(waiting).toHaveLength(8);
    expect(
      names(
        await api.get('/emergency', { locationId: place('jaunpur') }),
      ).filter((n: string) => !n.startsWith('Sample')),
    ).toEqual([]);
    expect(
      names(await api.get('/directory/search', { q: 'cyber crime' })),
    ).toEqual([]);
    for (const { entityId } of waiting)
      await api.get(
        '/directory/entities/{id}',
        {},
        { id: entityId, status: 404 },
      );
  });

  it('hides a published number that lost its approval', async () => {
    const where = { entityId: listing('sample-private-ambulance') };
    await api.prisma.emergencyListing.update({
      where,
      data: { approvedAt: null },
    });
    try {
      expect(
        names(
          await api.get('/emergency', { locationId: place('town-jaunpur') }),
        ),
      ).not.toContain('Sample Private Ambulance');
      await api.get(
        '/directory/entities/{id}',
        {},
        { id: where.entityId, status: 404 },
      );
    } finally {
      await api.prisma.emergencyListing.update({
        where,
        data: { approvedAt: new Date() },
      });
    }
  });

  it('signs an official-only offline copy', async () => {
    const { signature, ...bundle } = await api.get(
      '/emergency/offline-bundle',
      { locationId: place('town-jaunpur') },
    );
    expect(names(bundle)).toHaveLength(3);
    expect(bundle.items.every((i: any) => i.serviceClass === 'OFFICIAL')).toBe(
      true,
    );
    const key = createPublicKey({
      key: Buffer.from(DEV_SIGNING_KEY, 'base64'),
      format: 'der',
      type: 'pkcs8',
    } as never);
    const valid = (value: object) =>
      verify(
        null,
        Buffer.from(canonicalJson(value)),
        key,
        Buffer.from(signature, 'base64'),
      );
    expect(valid(bundle)).toBe(true);
    bundle.items[0].channels[0].value = '9999999999';
    expect(valid(bundle)).toBe(false);
  });

  it('answers 304 when the copy is current', async () => {
    const url = `/api/v1/emergency/offline-bundle?locationId=${place('jaunpur')}`;
    const first = await api.http.get(url).expect(200);
    const second = await api.http
      .get(url)
      .set('If-None-Match', first.headers.etag!)
      .expect(304);
    expect(second.text).toBe('');
  });
});
