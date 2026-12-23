import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { Fetcher } from './fetcher.ts'
import { write } from './output.ts'
import { collect } from './pipeline.ts'
import type { DistrictConfig } from './types.ts'

const { values } = parseArgs({
  options: {
    district: { type: 'string', default: 'jaunpur' },
    out: { type: 'string' },
    'max-age-hours': { type: 'string', default: '24' },
    offline: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
  },
})

if (!/^[a-z0-9-]+$/.test(values.district)) throw new Error('--district must be the name of a file in config/districts')
const maxAge = Number(values['max-age-hours'])
if (!Number.isFinite(maxAge) || maxAge < 0) throw new Error('--max-age-hours must be a number')

const root = new URL('../', import.meta.url)
const config = JSON.parse(await readFile(new URL(`config/districts/${values.district}.json`, root), 'utf8')) as DistrictConfig
const fetcher = new Fetcher({ cacheDir: new URL('.cache/', root).pathname, maxAgeMs: maxAge * 3_600_000, offline: values.offline })

const result = await collect(config, fetcher)
console.log(await write(values.out ?? `out/${values.district}`, config.district.name, result, values.force))
if (result.failures.length) process.exitCode = 1
