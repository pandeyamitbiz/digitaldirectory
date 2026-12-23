import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Ajv2020 } from 'ajv/dist/2020.js'
import * as addFormatsModule from 'ajv-formats'
import schema from '../schema/import-file.schema.json' with { type: 'json' }
import type { Collected } from './pipeline.ts'
import type { ImportFile, ImportRow } from './types.ts'

const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true })
const addFormats = addFormatsModule.default as unknown as (a: Ajv2020) => void
addFormats(ajv)
const validate = ajv.compile<ImportFile>(schema)

export function assertValid(file: ImportFile): void {
  const { fileName } = file.import
  if (!validate(file)) throw new Error(`${fileName} breaks the import format: ${ajv.errorsText(validate.errors)}`)
}

export interface Changes { added: string[]; removed: string[]; changed: string[] }

const byKey = (f: ImportFile): Map<string, ImportRow> => new Map(f.rows.filter((r) => !r.errors.some((e) => e.startsWith('duplicate'))).map((r) => [r.payload.key, r]))
const facts = ({ payload: p, errors }: ImportRow): string => JSON.stringify([p.name, p.contactPoints, p.details, errors])

export function compare(before: ImportFile, after: ImportFile): Changes {
  const [a, b] = [byKey(before), byKey(after)]
  return {
    added: [...b.keys()].filter((k) => !a.has(k)),
    removed: [...a.keys()].filter((k) => !b.has(k)),
    changed: [...b].filter(([k, row]) => a.has(k) && facts(a.get(k)!) !== facts(row)).map(([k]) => k),
  }
}

async function readPrevious(path: string): Promise<ImportFile | null> {
  try { return JSON.parse(await readFile(path, 'utf8')) as ImportFile } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
}

/** Writes the import files and the review report. Refuses to replace a file that would lose half its rows. */
export async function write(outDir: string, title: string, result: Collected, force: boolean): Promise<string> {
  await mkdir(outDir, { recursive: true })
  const changes = new Map<string, Changes | null>()
  for (const file of result.files) {
    assertValid(file)
    const before = await readPrevious(join(outDir, file.import.fileName))
    if (before && !force && file.rows.length < before.rows.length / 2) {
      throw new Error(`${file.import.fileName}: ${before.rows.length} rows before, ${file.rows.length} now. The page has probably changed. Check it, then use --force.`)
    }
    changes.set(file.import.fileName, before && compare(before, file))
  }
  for (const file of result.files) await replace(join(outDir, file.import.fileName), `${JSON.stringify(file, null, 1)}\n`)
  const report = renderReport(title, result, changes)
  await replace(join(outDir, 'REPORT.md'), report)
  return report
}

async function replace(path: string, text: string): Promise<void> {
  await writeFile(`${path}.tmp`, text)
  await rename(`${path}.tmp`, path)
}

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ')

export function renderReport(title: string, { files, withheld, failures }: Collected, changes: Map<string, Changes | null>): string {
  const out: string[] = [`# Collection report: ${title}`, '']
  if (failures.length) {
    out.push('## Pages that failed', '', ...failures.map((f) => `- \`${f.page}\`: ${f.error}`), '')
  }
  out.push('## Files', '', '| File | Rows | Rows with errors | Oldest page date | May be published | Since last run |', '|---|---|---|---|---|---|')
  for (const f of files) {
    const c = changes.get(f.import.fileName)
    const oldest = f.import.pages.map((p) => p.sourceUpdatedOn ?? 'undated').sort()[0]
    out.push(`| ${f.import.fileName} | ${f.rows.length} | ${f.rows.filter((r) => r.errors.length).length} | ${oldest} | ${f.import.publishAllowed ? 'yes' : 'no, permission needed'} | ${c ? `+${c.added.length} -${c.removed.length} ~${c.changed.length}` : 'first run'} |`)
  }
  out.push('', '## Left out on purpose', '', ...withheld.map((w) => `- ${w.reason}: ${w.count}`), '')

  const helplines = files.filter((f) => f.import.recordType === 'HELPLINE').flatMap((f) => f.rows.map((r) => ({ r, site: f.source.name })))
  if (helplines.length) {
    out.push('## Helplines to check by hand', '', 'Nobody has verified these numbers. Call or confirm each one before approval.', '', '| Number | Name on the page | Site | Page date | Note |', '|---|---|---|---|---|')
    const sorted = helplines.sort((a, b) => (a.r.payload.contactPoints[0]?.value ?? '').localeCompare(b.r.payload.contactPoints[0]?.value ?? ''))
    for (const { r, site } of sorted) {
      const p = r.payload
      out.push(`| ${p.contactPoints[0]?.value ?? 'unreadable'} | ${cell(p.name)} | ${site} | ${p.provenance.sourceUpdatedOn ?? 'undated'} | ${p.flags.includes('MEANING_DIFFERS_BETWEEN_SITES') ? 'Sites disagree on what this number is' : ''} |`)
    }
    out.push('')
  }

  const flagCounts = new Map<string, number>()
  for (const f of files) for (const r of f.rows) for (const flag of r.payload.flags) flagCounts.set(flag, (flagCounts.get(flag) ?? 0) + 1)
  out.push('## Flags', '', ...[...flagCounts].sort((a, b) => b[1] - a[1]).map(([f, n]) => `- ${f}: ${n}`), '')

  const problems = new Map<string, string[]>()
  for (const f of files) {
    for (const r of f.rows) for (const e of r.errors) {
      const id = `${f.import.fileName} | ${cell(e)}`
      problems.set(id, [...(problems.get(id) ?? []), `${cell(r.payload.name)} (row ${r.rowNumber})`])
    }
  }
  if (problems.size) {
    out.push('## Rows with errors', '', 'These rows must not be applied until corrected.', '', '| File | Problem | Rows | Examples |', '|---|---|---|---|')
    for (const [id, rows] of problems) out.push(`| ${id} | ${rows.length} | ${rows.slice(0, 5).join(', ')} |`)
  }
  return `${out.join('\n').trimEnd()}\n`
}
