/** The catalog file the sync writes and the module reads, and what a world must change to match it. Pure. */
import { MODULE } from './credit.ts'
import { PACKS, PACK_KEYS, type PackKey } from './packs.ts'

export const FORMAT = 1
export type CatalogEntry = { id: number; hash: string; pack: PackKey; doc: Record<string, any> }
/** The small file read first, to see whether anything changed. */
export type CatalogHead = { format: number; version: string; syncedAt: string; count: number }
export type Catalog = CatalogHead & { entries: CatalogEntry[] }

/** Refuse anything that isn't a whole catalog: a broken download must never read as "everything was removed". */
export function checkCatalog(value: any): Catalog {
  if (value?.format !== FORMAT) throw new Error(`Unknown catalog format ${value?.format}`)
  if (!Array.isArray(value.entries) || !value.entries.length || value.entries.length !== value.count) throw new Error('The catalog is incomplete')
  const ids = new Set<string>()
  for (const entry of value.entries) {
    if (!PACK_KEYS.includes(entry?.pack) || typeof entry.hash !== 'string' || !entry.doc?._id || entry.doc.flags?.[MODULE]?.entryId !== entry.id) throw new Error('The catalog has a broken entry')
    const key = `${PACKS[entry.pack as PackKey].type}.${entry.doc._id}`
    if (ids.has(key)) throw new Error('The catalog has the same entry twice')
    ids.add(key)
  }
  return value
}

export type PackPlan = { create: CatalogEntry[]; replace: CatalogEntry[]; remove: string[] }

/** What one compendium needs: new entries, changed ones, and those Point Mongo no longer has (or that moved pack). */
export function planPack(wanted: CatalogEntry[], held: { _id: string; hash?: string }[]): PackPlan {
  const have = new Map(held.map((entry) => [entry._id, entry.hash]))
  const want = new Set(wanted.map((entry) => entry.doc._id))
  return {
    create: wanted.filter((entry) => !have.has(entry.doc._id)),
    replace: wanted.filter((entry) => have.has(entry.doc._id) && have.get(entry.doc._id) !== entry.hash),
    remove: held.filter((entry) => !want.has(entry._id)).map((entry) => entry._id),
  }
}
