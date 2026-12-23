import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseEmail, parsePhone } from '../src/contact.ts'
import * as p from '../src/parsers.ts'
import * as f from './fixtures.ts'

const place = { districtKey: 'test', districtName: 'Test', districtLgdCode: null, stateLgdCode: '9', state: 'Example' }

test('phone numbers are normalised, and incomplete ones are refused', () => {
  assert.deepEqual(parsePhone('112'), { value: '112', class: 'SHORT_CODE', stdAdded: false })
  assert.equal(parsePhone('1800 111 555')?.class, 'TOLL_FREE')
  assert.equal(parsePhone('+919000000010')?.value, '+919000000010')
  assert.equal(parsePhone('०५४५२-२०००0१')?.value, '+915452200001')
  assert.deepEqual(parsePhone('200001', '05452'), { value: '+915452200001', class: 'LANDLINE', stdAdded: true })
  for (const bad of ['05452-20001', '20000', '200001', '——-', '900000001', 'call me']) assert.equal(parsePhone(bad), null, bad)
})

test('emails are read, and non-government domains are recognised', () => {
  assert.deepEqual(parseEmail('dm[at]nic[dot]in'), { value: 'dm@nic.in', official: true })
  assert.equal(parseEmail('x[at]gmail[dot]com')?.official, false)
  assert.equal(parseEmail('x@evilgov.in')?.official, false)
})

test('helplines: list layout, COVID lines left out, menus ignored', () => {
  const { records, withheld } = p.parseHelplines(f.helplineList, 's', '05452', false)
  assert.deepEqual(records.map((r) => [r.name, r.contactPoints[0]?.value]), [
    ['Ambulance Service', '102'], ['Ambulance Service', '108'], ['Women Helpline', '1090'], ['Disaster helpline', '+919000000001'],
  ])
  assert.equal(withheld[0]?.count, 1)
  assert.ok(records.every((r) => r.flags.includes('EMERGENCY_NUMBER')))
})

test('helplines: another district gives only short and toll-free numbers', () => {
  const { records } = p.parseHelplines(f.helplineList, 's', undefined, true)
  assert.ok(!records.some((r) => r.contactPoints[0]?.value.startsWith('+91')))
})

test('helplines: table layout, and disagreement between sites is flagged', () => {
  const a = p.parseHelplines(f.helplineList, 'a', '05452', false).records
  const b = p.parseHelplines(f.helplineTable, 'b', undefined, true).records
  assert.deepEqual(b.map((r) => r.contactPoints[0]?.value), ['18001234567', '14499', '1090'])
  p.compareHelplines([a, b])
  const flagged = [...a, ...b].filter((r) => r.flags.includes('MEANING_DIFFERS_BETWEEN_SITES')).map((r) => r.key)
  assert.deepEqual(flagged, ['a:helpline:1090', 'b:helpline:1090'])
})

test('office directory: home numbers are never collected', () => {
  const { records, withheld } = p.parseOfficeDirectory(f.directory, 's', '05452')
  assert.ok(!JSON.stringify(records).includes('200099'))
  assert.equal(withheld[0]?.count, 1)
  assert.deepEqual(records[0]?.contactPoints.map((c) => c.value), ['+915452200001', '+915452200002', '+919000000010'])
  assert.deepEqual(records[1]?.suggested, { title: 'Sub-Divisional Magistrate', department: 'Revenue and District Administration', areaType: 'TEHSIL', areaName: 'Northtown' })
  assert.deepEqual(records[2]?.flags, ['TITLE_NOT_RECOGNISED'])
  assert.equal(records[2]?.errors.length, 1)
})

test("who's who: adds email and address, never the officer's name or an unmarked mobile", () => {
  const { records } = p.parseOfficeDirectory(f.directory, 's', '05452')
  const { withheld, enriched } = p.addWhosWho(f.whosWho, 's', records)
  assert.equal(enriched.size, 1)
  assert.equal(records[0]?.details['officeAddress'], 'Collectorate')
  assert.ok(records[0]?.contactPoints.some((c) => c.value === 'dmexample@nic.in'))
  assert.doesNotMatch(JSON.stringify(records), /Example Person|9000000099/)
  assert.deepEqual(withheld.map((w) => w.count), [1, 1])
})

test('utilities and services', () => {
  const [hospital] = p.parseUtilities(f.utilities, 's', '05452', 'hospital', 'HOSPITAL').records
  assert.deepEqual(hospital?.details, { address: 'Main Road', pincode: '222001' })
  assert.equal(hospital?.contactPoints[0]?.kind, 'WEBSITE')
  assert.match(hospital?.errors[0] ?? '', /not a complete phone number/)
  const [svc] = p.parseService(f.service, 's', 'public-grievance', '05452').records
  assert.deepEqual(svc?.contactPoints.map((c) => [c.kind, c.value]), [['COMPLAINT_PORTAL', 'http://complaints.example.gov.in/'], ['PHONE', '18001234567']])
  assert.equal(svc?.details['office'], 'Supply Office')
})

test('locations: parents come first, spellings are matched, doubtful places are flagged', () => {
  const { records } = p.parseLocations(f.villages, f.tehsils, place)
  const get = (key: string) => records.find((r) => r.key === key)!
  const parent = (key: string) => (get(key).details['parent'] as { key: string }).key
  const seen = new Set<string>()
  for (const r of records) {
    const up = r.details['parent'] as { key: string } | null
    if (up) assert.ok(seen.has(up.key), `${r.key} comes before its parent`)
    seen.add(r.key)
  }
  assert.equal(parent('lgd:GRAM_PANCHAYAT:50001'), 'test:tehsil:mariyahu')
  assert.equal(parent('lgd:VILLAGE:100001'), 'lgd:GRAM_PANCHAYAT:50001')
  assert.equal(parent('lgd:CITY:60001'), 'test:tehsil:northtown-sadar', 'the tehsil with the same name wins over the majority')
  assert.ok(get('lgd:VILLAGE:100004').flags.includes('PLACE_MAPPING_DOUBTFUL'))
  assert.equal(parent('lgd:VILLAGE:100005'), 'test:tehsil:northtown-sadar')
  assert.equal(get('lgd:VILLAGE:100007').errors.length, 1)
})

test('a name that could be two places is not guessed', () => {
  assert.equal(p.findByName([{ name: 'Rampur' }, { name: 'Rampura' }], 'Rampuri'), undefined)
})

test('a page with a different layout is an error, not an empty result', () => {
  const blank = f.page('<p>We have moved.</p>')
  assert.throws(() => p.parseHelplines(blank, 's', undefined, false), /layout not recognised/)
  assert.throws(() => p.parseOfficeDirectory(blank, 's', '05452'), /layout not recognised/)
  assert.throws(() => p.parseUtilities(blank, 's', '05452', 'c', 'OTHER'), /layout not recognised/)
  assert.throws(() => p.parseLocations(blank, f.tehsils, place), /layout not recognised/)
})

test('page date', () => {
  assert.equal(p.pageUpdatedOn(f.helplineList), '2021-05-07')
  assert.equal(p.pageUpdatedOn('<body></body>'), null)
})
