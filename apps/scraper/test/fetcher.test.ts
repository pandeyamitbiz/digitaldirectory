import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { Fetcher, NotAllowedError } from '../src/fetcher.ts'

let dir: string
let clock: number
let requests: { url: string; at: number }[]
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'fetcher-')); clock = 1_000_000; requests = [] })
afterEach(() => rm(dir, { recursive: true }))

function make(routes: Record<string, () => Response>, offline = false): Fetcher {
  return new Fetcher({
    cacheDir: dir, maxAgeMs: 60_000, offline,
    now: () => clock,
    sleep: async (ms) => { clock += ms },
    fetchImpl: (async (input: URL) => {
      requests.push({ url: input.href, at: clock })
      return routes[input.pathname]?.() ?? new Response('', { status: 404 })
    }) as unknown as typeof fetch,
  })
}
const ok = (body: string) => () => new Response(body)

test('refuses sites that are not official, plain http, and lists of private people', async () => {
  const f = make({})
  for (const url of ['https://example.com/', 'https://gov.in.example.com/', 'https://notgov.in/', 'http://x.gov.in/', 'https://x.gov.in/beneficiary-list/', 'https://x.nic.in/voter-roll/']) {
    await assert.rejects(f.get(url), NotAllowedError, url)
  }
  assert.equal(requests.length, 0)
})

test('obeys robots.txt', async () => {
  const f = make({ '/robots.txt': ok('User-agent: *\nDisallow: /private/'), '/a/': ok('A'), '/private/': ok('no') })
  assert.equal((await f.get('https://x.gov.in/a/')).html, 'A')
  await assert.rejects(f.get('https://x.gov.in/private/'), /robots\.txt/)
  assert.ok(!requests.some((r) => r.url.includes('private')))
})

test('stays out when robots.txt is refused or failing', async () => {
  for (const status of [403, 503]) {
    const f = make({ '/robots.txt': () => new Response('', { status }), '/a/': ok('A') })
    await assert.rejects(f.get('https://x.gov.in/a/'), /do not crawl/)
  }
  assert.ok(!requests.some((r) => r.url.endsWith('/a/')))
})

test('waits at least three seconds between requests, and longer if the site asks', async () => {
  const f = make({ '/robots.txt': ok('User-agent: *\nCrawl-delay: 10'), '/a/': ok('A'), '/b/': ok('B') })
  await f.get('https://x.gov.in/a/')
  await f.get('https://x.gov.in/b/')
  assert.ok(requests[1]!.at - requests[0]!.at >= 3000)
  assert.ok(requests[2]!.at - requests[1]!.at >= 10_000)
})

test('retries a server error, then gives up', async () => {
  const f = make({ '/robots.txt': ok(''), '/a/': () => new Response('', { status: 500 }) })
  await assert.rejects(f.get('https://x.gov.in/a/'), /HTTP 500/)
  assert.equal(requests.filter((r) => r.url.endsWith('/a/')).length, 3)
})

test('does not follow redirects', async () => {
  const f = make({ '/robots.txt': ok(''), '/a/': () => new Response(null, { status: 302, headers: { location: 'https://example.com/' } }) })
  await assert.rejects(f.get('https://x.gov.in/a/'), /redirects to https:\/\/example\.com/)
})

test('reuses a fresh copy, reloads a stale one, and works offline', async () => {
  const routes = { '/robots.txt': ok(''), '/a/': ok('A') }
  const f = make(routes)
  const first = await f.get('https://x.gov.in/a/')
  await f.get('https://x.gov.in/a/')
  assert.equal(requests.length, 2)
  clock += 120_000
  assert.deepEqual(await make(routes, true).get('https://x.gov.in/a/'), first)
  assert.equal(requests.length, 2)
  await f.get('https://x.gov.in/a/')
  assert.equal(requests.length, 3)
  await assert.rejects(make(routes, true).get('https://x.gov.in/b/'), /offline/)
})
