import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Fetcher } from '../src/fetcher.ts'
import { assertValid, compare, write } from '../src/output.ts'
import { collect } from '../src/pipeline.ts'
import { checkPrivacy } from '../src/privacy.ts'
import type { DistrictConfig, Permission } from '../src/types.ts'
import * as f from './fixtures.ts'

const permission: Permission = { status: 'PERMISSION_REQUIRED', policyUrl: 'https://x.nic.in/policy/', terms: 'Ask first.', reference: null }
const config = (p: Permission = permission): DistrictConfig => ({
  district: { key: 'test', name: 'Test', lgdCode: null, state: 'Example', stateLgdCode: null },
  stdCode: '05452',
  site: { key: 'x', name: 'District X', baseUrl: 'https://x.nic.in', permission: p },
  pages: {
    helplines: '/help/', officeDirectory: '/directory/', whosWho: '/who/', villages: '/villages/', tehsils: '/tehsils/',
    utilities: [{ path: '/hospitals/', category: 'hospital', organizationKind: 'HOSPITAL' }],
    services: [{ path: '/grievance/', category: 'public-grievance' }],
  },
  helplineCrossChecks: [{ key: 'y', name: 'District Y', baseUrl: 'https://y.nic.in', path: '/help/', permission }],
})
const site: Record<string, string> = {
  'https://x.nic.in/help/': f.helplineList, 'https://y.nic.in/help/': f.helplineTable, 'https://x.nic.in/directory/': f.directory,
  'https://x.nic.in/who/': f.whosWho, 'https://x.nic.in/villages/': f.villages, 'https://x.nic.in/tehsils/': f.tehsils,
  'https://x.nic.in/hospitals/': f.utilities, 'https://x.nic.in/grievance/': f.service,
}
const fetcher = (pages = site): Fetcher => ({
  get: async (url: string) => {
    if (!pages[url]) throw new Error(`${url}: HTTP 404`)
    return { url, html: pages[url], fetchedAt: '2026-01-10T00:00:00.000Z', sha256: 'a'.repeat(64) }
  },
}) as unknown as Fetcher

test('every row carries its source and dates, and nothing is verified, approved or publishable', async () => {
  const { files, failures } = await collect(config(), fetcher())
  assert.deepEqual(failures, [])
  assert.deepEqual(files.map((x) => x.import.fileName), ['x.location.json', 'x.designation.json', 'x.organization.json', 'x.service.json', 'x.helpline.json', 'y.helpline.json'])
  for (const file of files) {
    assertValid(file)
    assert.equal(file.import.publishAllowed, false)
    for (const row of file.rows) {
      const s = row.payload.provenance
      assert.equal(row.status, 'SUBMITTED')
      assert.equal(s.lastVerifiedAt, null)
      assert.equal(s.sourceUpdatedOn, '2021-05-07')
      assert.match(s.permittedUse, /Internal review only/)
      assert.ok(row.payload.flags.includes('SOURCE_PAGE_OLD'))
    }
  }
  assert.equal(files.at(-1)!.rows[0]!.payload.provenance.nextReviewAt, '2026-02-09T00:00:00.000Z', 'emergency numbers are due in 30 days')
  assert.deepEqual(files[1]!.rows[0]!.payload.provenance.additionalSourceUrls, ['https://x.nic.in/who/'])
})

test('a broken page is reported and the rest still arrive', async () => {
  const { files, failures } = await collect(config(), fetcher({ ...site, 'https://x.nic.in/hospitals/': f.page('<p>New design</p>') }))
  assert.equal(failures.length, 1)
  assert.match(failures[0]!.error, /layout not recognised/)
  assert.ok(files.some((x) => x.import.recordType === 'DESIGNATION'))
})

test('permission needs a written reference', async () => {
  await assert.rejects(collect(config({ ...permission, status: 'GRANTED' }), fetcher()), /no reference/)
  const { files } = await collect(config({ ...permission, status: 'GRANTED', reference: 'Email of 5 Jan 2026' }), fetcher())
  assert.equal(files.find((x) => x.source.key === 'x')!.import.publishAllowed, true)
  assert.equal(files.find((x) => x.source.key === 'y')!.import.publishAllowed, false)
})

test('contact details and names in text fields are caught', () => {
  const base = { recordType: 'ORGANIZATION' as const, key: 'k', name: 'Clinic', contactPoints: [], flags: [], details: {}, suggested: {} }
  assert.deepEqual(checkPrivacy({ ...base, details: { address: 'Main Road 222001' } }), [])
  assert.equal(checkPrivacy({ ...base, details: { a: { b: 'call ९000000001' } } }).length, 1)
  assert.equal(checkPrivacy({ ...base, name: 'Smt. Example Person' }).length, 1)
  assert.equal(checkPrivacy({ ...base, details: { x: 'me[at]mail[dot]com' } }).length, 1)
  assert.deepEqual(checkPrivacy({ ...base, recordType: 'LOCATION', name: 'Shri Rampur', details: {} }), [])
})

test('a second run reports changes, and a sudden loss of rows is refused', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'out-'))
  try {
    const first = await collect(config(), fetcher())
    await write(dir, 'Test', first, false)
    const second = await collect(config(), fetcher({ ...site, 'https://x.nic.in/directory/': f.directory.replace('9000000010', '9000000020') }))
    const change = compare(first.files[1]!, second.files[1]!)
    assert.deepEqual(change, { added: [], removed: [], changed: ['x:post:dm'] })
    const report = await write(dir, 'Test', second, false)
    assert.match(report, /x\.designation\.json .*\+0 -0 ~1/)

    const few = await collect(config(), fetcher({ ...site, 'https://x.nic.in/directory/': f.page(f.table(['Designation', 'Office', 'Residence', 'CUG Mobile'], ['City Magistrate', '200005', '', ''])) }))
    const before = await readFile(join(dir, 'x.designation.json'), 'utf8')
    await assert.rejects(write(dir, 'Test', few, false), /page has probably changed/)
    assert.equal(await readFile(join(dir, 'x.designation.json'), 'utf8'), before)
    await write(dir, 'Test', few, true)
  } finally {
    await rm(dir, { recursive: true })
  }
})
