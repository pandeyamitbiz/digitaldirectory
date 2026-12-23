import assert from 'node:assert/strict'
import { test } from 'node:test'
import config from '../config/cities.json' with { type: 'json' }
import { cleanName, officeEmail, ownWebsite, renderCoverage, ROWS_PER_FILE, selectBusinesses, toImportFiles } from '../src/businesses.ts'
import { assertValid } from '../src/output.ts'
import type { City, OverturePlace } from '../src/overture.ts'
import { looksLikePerson } from '../src/people.ts'

const city: City = { key: 'test', name: 'Testpur', district: 'Test', latitude: 25, longitude: 82, radiusKm: 5, aliases: ['Testpur'] }
let n = 0
const place = (extra: Partial<OverturePlace> = {}, source: Partial<OverturePlace['sources'][0]> = {}): OverturePlace => ({
  id: `id-${String(++n).padStart(4, '0')}`, name: `Example Store ${n}`, category: 'shopping', confidence: 0.9, operatingStatus: null, phones: [], emails: [], websites: [],
  address: 'Main Road', locality: 'Testpur', postcode: '222001', latitude: 25, longitude: 82,
  sources: [{ property: '', dataset: 'meta', license: 'CDLA-Permissive-2.0', record_id: '1', update_time: '2026-12-07T00:00:00.000Z', ...source }],
  ...extra,
})
const select = (...places: OverturePlace[]) => selectBusinesses(city, places, 0.5)
const reasons = (...places: OverturePlace[]) => [...select(...places).leftOut.keys()]

test('people are told apart from businesses', () => {
  for (const name of ['Avnish Yadav', 'Dr. Example Kumar Verma- General Physician', 'Dr. Example Upadhyay', 'Insurance Agent: Example Singh', 'Adv. Example', 'अमित कुमार'])
    assert.equal(looksLikePerson(name), true, name)
  for (const name of ['Dr Lal PathLabs', 'Dr. Example Singh Hospital', 'Shri Radhe Jewellers', 'Singh Electronics', 'Maurya Market', 'Croma', 'गीता जनरल स्टोर', 'Dr. Example Medicine clinic'])
    assert.equal(looksLikePerson(name), false, name)
})

test('personal emails, social pages and Google links are removed', () => {
  assert.equal(officeEmail('info@example.in'), 'info@example.in')
  for (const e of ['shop@gmail.com', 'info@yahoo.co.in', 'rahul.sharma@example.in', 'broken']) assert.equal(officeEmail(e), null, e)
  assert.equal(ownWebsite('http://Example.in/x?utm_source=a&id=2#top'), 'http://example.in/x?id=2')
  for (const u of ['https://maps.app.goo.gl/x', 'https://www.google.co.in/maps', 'https://www.facebook.com/x', 'https://business.google.com/x', 'javascript:alert(1)', 'nonsense']) assert.equal(ownWebsite(u), null, u)
})

test('names are made searchable', () => {
  assert.equal(cleanName('  𝐕𝐄𝐄𝐑  Store 🎉 - '), 'VEER Store')
  assert.equal(cleanName('मां अंबे स्टोर'), 'मां अंबे स्टोर')
})

test('a listing is left out for a stated reason', () => {
  const cases: [Partial<OverturePlace>, RegExp][] = [
    [{ confidence: 0.4 }, /confidence/], [{ confidence: null }, /confidence/], [{ operatingStatus: 'permanently_closed' }, /Closed/],
    [{ locality: 'Othertown' }, /another town/], [{ category: null }, /No business type/], [{ category: 'police_station' }, /official sources/],
    [{ category: 'private_lodging' }, /Homes/], [{ category: 'hindu_place_of_worship' }, /not businesses/], [{ category: 'brand_new_type' }, /not in our list/],
    [{ name: 'Avnish Yadav' }, /private person/], [{ name: 'Shop 9000000001' }, /in the name/], [{ name: '..' }, /No usable name/],
    [{ name: 'Lain Post Office' }, /public place/], [{ name: 'Kuttupur Tiraha' }, /Nothing shows/],
    [{ sources: [] }, /Licence/],
  ]
  for (const [extra, reason] of cases) assert.match(reasons(place(extra))[0] ?? 'kept', reason)
  assert.match(reasons(place({}, { license: 'ODbL-1.0' }))[0]!, /Licence/)
  assert.match(reasons(place({}, { license: null }))[0]!, /Licence/)
  assert.equal(select(place({ name: 'Saraswati Shishu Mandir', category: 'place_of_learning' })).businesses.length, 1)
})

test('contacts are normalised, and unusable ones are removed and counted', () => {
  const { businesses, removed } = select(place({ phones: ['+919000000001', '+9118605005555', '+12025550100'], emails: ['me@gmail.com'], websites: ['https://fb.com/x'], address: 'Call 9000000001' }))
  assert.deepEqual(businesses[0]!.record.contactPoints.map((c) => c.value), ['+919000000001', '18605005555'])
  assert.equal(businesses[0]!.record.details['address'], undefined)
  assert.equal(removed.size, 4)
})

test('repeats are merged, but branches are kept', () => {
  const far = { latitude: 25.02 }
  assert.equal(select(place({ name: 'A Store' }), place({ name: 'A Store, Testpur' })).businesses.length, 1)
  assert.equal(select(place({ name: 'A Store' }), place({ name: 'A Store', ...far })).businesses.length, 2)
  assert.equal(select(place({ name: 'A Store', phones: ['+919000000001'] }), place({ name: 'A Store', phones: ['+919000000001'], ...far })).businesses.length, 1)
  assert.equal(select(place({ name: 'A Store', phones: ['+919000000001'] }), place({ name: 'A Store', phones: ['+919000000002'] })).businesses.length, 2)
})

test('a number on three listings is flagged', () => {
  const { businesses } = select(...[1, 2, 3].map(() => place({ phones: ['+919000000001'] })))
  assert.ok(businesses.every((b) => b.record.flags.includes('SHARED_PHONE')))
})

test('files: one licence each, small, valid, unverified, and stable', () => {
  const result = select(...Array.from({ length: ROWS_PER_FILE + 1 }, () => place()), place({}, { dataset: 'Foursquare', license: 'Apache-2.0' }))
  const files = toImportFiles(result, '2026-12-16.0', '2026-12-22T00:00:00.000Z')
  assert.deepEqual(files.map((f) => [f.import.fileName, f.rows.length]), [
    ['test.overture-meta.01.json', ROWS_PER_FILE], ['test.overture-meta.02.json', 1], ['test.overture-foursquare.01.json', 1],
  ])
  for (const f of files) {
    assertValid(f)
    for (const { payload, status } of f.rows) {
      assert.equal(status, 'SUBMITTED')
      assert.equal(payload.provenance.lastVerifiedAt, null)
      assert.match(payload.key, /^overture:/)
      assert.ok(payload.provenance.dataset!.license)
    }
  }
  assert.match(files[2]!.source.permittedUse, /Apache.*Foursquare Labs/)
  assert.match(renderCoverage('r', [result]), /\| Testpur \| 302 \| 302 \|/)
})

test('the city list is usable', () => {
  assert.equal(config.cities[0]!.key, 'jaunpur')
  assert.equal(new Set(config.cities.map((c) => c.key)).size, config.cities.length)
})
