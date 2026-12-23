import { DuckDBInstance } from '@duckdb/node-api'

const BUCKET = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com'

/** One place as published by Overture Maps, cut down to the fields we use. Emails and social links are read only where needed. */
export interface OverturePlace {
  id: string
  name: string | null
  category: string | null
  confidence: number | null
  operatingStatus: string | null
  phones: string[]
  emails: string[]
  websites: string[]
  address: string | null
  locality: string | null
  postcode: string | null
  latitude: number
  longitude: number
  sources: { property: string; dataset: string; license: string | null; record_id: string | null; update_time: string | null }[]
}

export interface City {
  key: string
  name: string
  district: string
  latitude: number
  longitude: number
  radiusKm: number
  aliases: string[]
}

export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2
  return 12_742 * Math.asin(Math.sqrt(h))
}

async function listing(query: string): Promise<string> {
  const res = await fetch(`${BUCKET}/?list-type=2&${query}`, { signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`Overture release list: HTTP ${res.status}`)
  return res.text()
}

/** Overture publishes monthly and keeps only the last releases, so the newest is looked up on each run. */
export async function latestRelease(): Promise<string> {
  const found = [...(await listing('prefix=release/&delimiter=/')).matchAll(/<Prefix>release\/(\d{4}-\d{2}-\d{2}\.\d+)\/<\/Prefix>/g)].map((m) => m[1]!)
  const newest = found.sort().at(-1)
  if (!newest) throw new Error('No Overture release found')
  return newest
}

/** Reads the places in each city's circle. Only the matching parts of the files are downloaded. */
export async function readPlaces(release: string, cities: City[]): Promise<Map<string, OverturePlace[]>> {
  const files = [...(await listing(`prefix=release/${release}/theme=places/type=place/`)).matchAll(/<Key>([^<]+\.parquet)<\/Key>/g)].map((m) => `${BUCKET}/${m[1]!}`)
  if (!files.length) throw new Error(`Overture release ${release} has no places`)
  const db = await (await DuckDBInstance.create(':memory:')).connect()
  await db.run('INSTALL httpfs; LOAD httpfs;')
  const out = new Map<string, OverturePlace[]>()
  for (const city of cities) {
    const dLat = city.radiusKm / 110.5
    const dLon = city.radiusKm / (110.5 * Math.cos((city.latitude * Math.PI) / 180))
    const reader = await db.runAndReadAll(`
      SELECT to_json({
        id: id, name: names."primary", category: basic_category, confidence: confidence, operatingStatus: operating_status,
        phones: coalesce(phones, []), emails: coalesce(emails, []), websites: coalesce(websites, []),
        address: addresses[1].freeform, locality: addresses[1].locality, postcode: addresses[1].postcode,
        latitude: bbox.ymin, longitude: bbox.xmin, sources: sources
      })::VARCHAR AS place
      FROM read_parquet([${files.map((f) => `'${f}'`).join(', ')}])
      WHERE bbox.ymin BETWEEN ${city.latitude - dLat} AND ${city.latitude + dLat}
        AND bbox.xmin BETWEEN ${city.longitude - dLon} AND ${city.longitude + dLon}
      ORDER BY id`)
    const places = reader.getRows().map((r) => JSON.parse(r[0] as string) as OverturePlace)
    out.set(city.key, places.filter((p) => distanceKm(city.latitude, city.longitude, p.latitude, p.longitude) <= city.radiusKm))
  }
  return out
}
