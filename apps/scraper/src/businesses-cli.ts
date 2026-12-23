import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import config from '../config/cities.json' with { type: 'json' }
import { renderCoverage, selectBusinesses, toImportFiles } from './businesses.ts'
import { assertValid } from './output.ts'
import { latestRelease, readPlaces } from './overture.ts'

const { values } = parseArgs({
  options: {
    city: { type: 'string', multiple: true, default: [config.cities[0]!.key] },
    all: { type: 'boolean', default: false },
    out: { type: 'string', default: 'out/businesses' },
    release: { type: 'string' },
  },
})
const cities = values.all ? config.cities : values.city.map((key) => {
  const city = config.cities.find((c) => c.key === key)
  if (!city) throw new Error(`"${key}" is not in config/cities.json`)
  return city
})

const release = values.release ?? (await latestRelease())
const collectedAt = new Date().toISOString()
const places = await readPlaces(release, cities)
const results = cities.map((city) => selectBusinesses(city, places.get(city.key)!, config.minConfidence))

for (const result of results) {
  const files = toImportFiles(result, release, collectedAt)
  files.forEach(assertValid)
  const dir = join(values.out, result.city.key)
  await mkdir(dir, { recursive: true })
  // Fewer listings can mean fewer files, so parts left from an earlier run must go.
  const own = new RegExp(`^${result.city.key}\\.overture-.+\\.json$`)
  for (const old of await readdir(dir)) if (own.test(old)) await rm(join(dir, old))
  for (const file of files) await writeFile(join(dir, file.import.fileName), `${JSON.stringify(file, null, 1)}\n`)
}
const report = renderCoverage(release, results)
await writeFile(join(values.out, 'COVERAGE.md'), report)
console.log(report)
