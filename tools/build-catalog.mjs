/** Point Mongo's entries → the catalog files. Everything is read each time, so what they removed is gone from ours. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { FORMAT, checkCatalog } from '../src/catalog.ts'
import { convertEntry } from '../src/convert-entry.ts'
import { MODULE } from '../src/credit.ts'
import { readPages, readTableRows } from './api.mjs'

const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16)

export async function buildCatalog({ base, key, now = new Date(), log = () => {} }) {
  const listed = await readPages(base, 'entries', key)
  // Read after the entries, so one withdrawn in between is left out too.
  const removed = new Set((await readPages(base, 'deletions', key)).map((entry) => entry?.entryId))
  const raw = listed.filter((entry) => !removed.has(entry?.id))
  if (!raw.length) throw new Error('Point Mongo returned no entries, so the catalog was left alone.')
  if (new Set(raw.map((entry) => entry?.id)).size !== raw.length) throw new Error('Point Mongo listed an entry twice. Run the sync again.')
  const entries = []
  const skipped = []
  for (const entry of raw) {
    try {
      let converted = convertEntry(entry)
      // A roll table without rows: they're on its public page. A failure stops the sync rather than losing the rows.
      if (entry.category === 'roll-tables' && converted.pack === 'codex') {
        const rows = await readTableRows(base, entry.slug).catch((error) => {
          throw Object.assign(new Error(`Rows of "${entry.name}": ${error.message}`), { stop: true })
        })
        if (rows.length) converted = convertEntry(entry, rows)
      }
      const doc = JSON.parse(JSON.stringify(converted.doc))
      const hash = sha(JSON.stringify(doc))
      doc.flags[MODULE].hash = hash
      entries.push({ id: converted.id, hash, pack: converted.pack, doc })
    } catch (error) {
      if (error.stop) throw error
      skipped.push(`${entry?.name ?? entry?.id}: ${error.message}`)
    }
  }
  if (skipped.length) log(`Skipped ${skipped.length}:\n  ${skipped.join('\n  ')}`)
  entries.sort((a, b) => a.id - b.id)
  return checkCatalog({ format: FORMAT, version: sha(entries.map((entry) => `${entry.id}:${entry.hash}`).join()), syncedAt: now.toISOString(), count: entries.length, entries })
}

export function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/** Each file is swapped in whole, the small one last, so a reader never sees half a catalog. */
export function writeCatalog(folder, catalog) {
  fs.mkdirSync(folder, { recursive: true })
  const { entries, ...head } = catalog
  for (const [name, value] of [['catalog.json', catalog], ['head.json', head]]) {
    const file = path.join(folder, name)
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(value))
    fs.renameSync(`${file}.tmp`, file)
  }
}

export function changes(before, after) {
  const old = new Map((before?.entries ?? []).map((entry) => [entry.id, entry.hash]))
  const ids = new Set(after.entries.map((entry) => entry.id))
  return {
    added: after.entries.filter((entry) => !old.has(entry.id)).length,
    changed: after.entries.filter((entry) => old.has(entry.id) && old.get(entry.id) !== entry.hash).length,
    removed: [...old.keys()].filter((id) => !ids.has(id)).length,
  }
}
