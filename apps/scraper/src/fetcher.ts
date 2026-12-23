import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import robotsParserModule from 'robots-parser'

// The package's types describe a default export that Node's ESM loader already unwraps.
type Robots = { isAllowed(url: string, ua?: string): boolean | undefined; getCrawlDelay(ua?: string): number | undefined }
const robotsParser = robotsParserModule as unknown as (url: string, body: string) => Robots

export const USER_AGENT = 'public-directory-collector/0.1'
const MIN_DELAY_MS = 3000
const TIMEOUT_MS = 30_000
const MAX_BYTES = 10 * 1024 * 1024

export interface Page { url: string; html: string; fetchedAt: string; sha256: string }

export class NotAllowedError extends Error {}

/** Only Indian government hosts, only over HTTPS. A config mistake cannot point the scraper anywhere else. */
export function assertOfficialUrl(url: string): URL {
  const u = new URL(url)
  if (u.protocol !== 'https:') throw new NotAllowedError(`${url}: only https is allowed`)
  if (!/\.(gov|nic)\.in$/.test(u.hostname)) throw new NotAllowedError(`${url}: not an official .gov.in or .nic.in site`)
  return u
}

/** Pages listing members of the public, such as scheme beneficiaries or voters. Never fetched, even if configured. */
const PEOPLE_PAGES = /beneficiar|voter|electoral|survey20|recruit|merit-?list|\bration\b|pension|labharthi/i

export function assertNotPeoplePage(url: URL): void {
  if (PEOPLE_PAGES.test(url.pathname)) throw new NotAllowedError(`${url.href}: looks like a list of private individuals`)
}

export interface FetcherOptions {
  cacheDir: string
  /** Reuse a stored copy younger than this, so repeated runs do not load the site again. */
  maxAgeMs: number
  offline?: boolean
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

export class Fetcher {
  private readonly robots = new Map<string, Promise<Robots>>()
  private readonly lastRequest = new Map<string, number>()
  private readonly fetchImpl: typeof fetch
  private readonly sleep: (ms: number) => Promise<void>
  private readonly now: () => number
  private readonly opts: FetcherOptions

  constructor(opts: FetcherOptions) {
    this.opts = opts
    this.fetchImpl = opts.fetchImpl ?? fetch
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))
    this.now = opts.now ?? Date.now
  }

  async get(rawUrl: string): Promise<Page> {
    const url = assertOfficialUrl(rawUrl)
    assertNotPeoplePage(url)

    const cached = await this.readCache(url.href)
    if (cached && (this.opts.offline || this.now() - Date.parse(cached.fetchedAt) < this.opts.maxAgeMs)) return cached
    if (this.opts.offline) throw new Error(`${url.href}: no stored copy, and offline mode is on`)

    const robots = await this.robotsFor(url)
    if (robots.isAllowed(url.href, USER_AGENT) === false) throw new NotAllowedError(`${url.href}: disallowed by robots.txt`)

    const res = await this.request(url, (robots.getCrawlDelay(USER_AGENT) ?? 0) * 1000)
    if (!res.ok) throw new Error(`${url.href}: HTTP ${res.status}`)
    const html = await readLimited(res, url.href)
    const page: Page = {
      url: url.href,
      html,
      fetchedAt: new Date(this.now()).toISOString(),
      sha256: createHash('sha256').update(html).digest('hex'),
    }
    await mkdir(this.opts.cacheDir, { recursive: true })
    await writeFile(this.cachePath(url.href), JSON.stringify(page))
    return page
  }

  private robotsFor(url: URL): Promise<Robots> {
    const known = this.robots.get(url.origin)
    if (known) return known
    const loading = this.loadRobots(url)
    this.robots.set(url.origin, loading)
    return loading
  }

  /** No robots.txt means crawling is allowed. A refusal or a server error means we stay out. */
  private async loadRobots(url: URL): Promise<Robots> {
    const robotsUrl = `${url.origin}/robots.txt`
    const res = await this.request(new URL(robotsUrl), 0)
    if (res.status === 401 || res.status === 403 || res.status >= 500) {
      throw new NotAllowedError(`${robotsUrl}: HTTP ${res.status}, treated as "do not crawl"`)
    }
    return robotsParser(robotsUrl, res.ok ? await readLimited(res, robotsUrl) : '')
  }

  /** One request at a time per site, with a pause between them. Retries only faults that may pass. */
  private async request(url: URL, crawlDelayMs: number): Promise<Response> {
    const delay = Math.max(MIN_DELAY_MS, crawlDelayMs)
    for (let attempt = 1; ; attempt++) {
      const last = this.lastRequest.get(url.host)
      const wait = last === undefined ? 0 : last + delay * attempt - this.now()
      if (wait > 0) await this.sleep(wait)
      this.lastRequest.set(url.host, this.now())
      try {
        const res = await this.fetchImpl(url, {
          headers: { 'user-agent': USER_AGENT, accept: 'text/html,text/plain' },
          redirect: 'manual',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        if (res.status >= 300 && res.status < 400) {
          throw new NotAllowedError(`${url.href}: redirects to ${res.headers.get('location')}. Put the final address in the config.`)
        }
        if ((res.status === 429 || res.status >= 500) && attempt < 3) continue
        return res
      } catch (err) {
        if (err instanceof NotAllowedError || attempt >= 3) throw err
      }
    }
  }

  private cachePath(url: string): string {
    return join(this.opts.cacheDir, `${createHash('sha256').update(url).digest('hex')}.json`)
  }

  private async readCache(url: string): Promise<Page | null> {
    try {
      return JSON.parse(await readFile(this.cachePath(url), 'utf8')) as Page
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw err
    }
  }
}

async function readLimited(res: Response, url: string): Promise<string> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of res.body ?? []) {
    size += chunk.byteLength
    if (size > MAX_BYTES) throw new Error(`${url}: larger than ${MAX_BYTES} bytes`)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}
