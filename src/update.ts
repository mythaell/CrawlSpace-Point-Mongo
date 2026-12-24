/** Brings this world's Point Mongo compendiums in line with the published catalog. */
import { checkCatalog, planPack, type Catalog, type CatalogHead } from './catalog.ts'
import { MODULE } from './credit.ts'
import { PACKS, PACK_KEYS, packName, type PackKey } from './packs.ts'

export type UpdateResult = { added: number; changed: number; removed: number }
const t = (key: string, data: Record<string, unknown> = {}) => game.i18n.format(`CRAWLSPACE_POINT_MONGO.${key}`, data)
const BATCH = 100

async function read(file: string, version = '') {
  const folder = String(game.settings.get(MODULE, 'catalog')).replace(/\/+$/, '')
  // Asked for by version, so a copy cached from before is never used for the new one.
  const response = await fetch(`${folder}/${file}${version ? `?v=${version}` : ''}`, { cache: version ? 'default' : 'no-store', signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(t('Unreachable', { status: response.status }))
  return response.json()
}

const findPack = (key: PackKey) => game.packs.get(`world.${packName(key)}`)

async function openPack(key: PackKey) {
  const { type, gm } = PACKS[key]
  let pack = findPack(key)
  if (!pack) {
    pack = await foundry.documents.collections.CompendiumCollection.createCompendium({ name: packName(key), label: t(`Packs.${key}`), type })
    if (gm) await pack.configure({ ownership: { PLAYER: 'NONE', ASSISTANT: 'OWNER' } })
    const label = t('Folder')
    const folder = game.folders.find((entry: any) => entry.type === 'Compendium' && entry.name === label) ?? (await foundry.documents.Folder.create({ name: label, type: 'Compendium' }))
    await pack.setFolder(folder)
  }
  return pack
}

async function inBatches<T>(values: T[], act: (batch: T[]) => Promise<unknown>) {
  for (let at = 0; at < values.length; at += BATCH) await act(values.slice(at, at + BATCH))
}

async function apply(catalog: Catalog): Promise<UpdateResult> {
  const total: UpdateResult = { added: 0, changed: 0, removed: 0 }
  const added = new Set<number>()
  const removed = new Set<number>()
  for (const key of PACK_KEYS) {
    const wanted = catalog.entries.filter((entry) => entry.pack === key)
    if (!wanted.length && !findPack(key)) continue
    const pack = await openPack(key)
    const index = await pack.getIndex({ fields: [`flags.${MODULE}`] })
    const held = [...index].map((entry: any) => ({ _id: entry._id, hash: entry.flags?.[MODULE]?.hash, id: entry.flags?.[MODULE]?.entryId }))
    const plan = planPack(wanted, held)
    if (!plan.create.length && !plan.replace.length && !plan.remove.length) continue
    const Document = pack.documentClass
    await pack.configure({ locked: false })
    try {
      // A changed entry is put in afresh under the same id: links keep working, and nothing of the old text stays. Its
      // hash tells what's done, so an update that is cut short carries on from there the next time.
      await inBatches([...plan.remove, ...plan.replace.map((entry) => entry.doc._id)], (ids) => Document.deleteDocuments(ids, { pack: pack.collection }))
      await inBatches([...plan.create, ...plan.replace], async (entries) => {
        const made = await Document.createDocuments(entries.map((entry) => entry.doc), { pack: pack.collection, keepId: true, keepEmbeddedIds: true })
        if (made.length !== entries.length) throw new Error(t('Incomplete', { pack: pack.title }))
      })
    } finally {
      await pack.configure({ locked: true })
    }
    total.changed += plan.replace.length
    for (const entry of plan.create) added.add(entry.id)
    const gone = new Set(plan.remove)
    for (const entry of held) if (gone.has(entry._id) && entry.id) removed.add(entry.id)
  }
  // An entry that only moved to another compendium was changed, not removed and added.
  for (const id of [...added]) {
    if (!removed.has(id)) continue
    added.delete(id)
    removed.delete(id)
    total.changed++
  }
  return { added: added.size, changed: total.changed, removed: removed.size }
}

/** Whether every compendium is there with what the last update put in it (one may have been deleted by hand). */
const intact = (sizes: Record<string, number>) => Object.entries(sizes).every(([key, size]) => findPack(key as PackKey)?.index.size === size)

let running: Promise<UpdateResult | null> | null = null

/** Copies already in the game are never touched: only the module's own compendiums are. Null when nothing was new. */
export function update({ force = false } = {}) {
  return (running ??= run(force).finally(() => (running = null)))
}

async function run(force: boolean) {
  const head: CatalogHead = await read('head.json')
  const state = game.settings.get(MODULE, 'state')
  if (!force && state.version === head.version && intact(state.sizes ?? {})) return null
  const catalog = checkCatalog(await read('catalog.json', head.version))
  const result = await apply(catalog)
  const sizes = Object.fromEntries(PACK_KEYS.flatMap((key) => (findPack(key) ? [[key, findPack(key).index.size]] : [])))
  await game.settings.set(MODULE, 'state', { version: catalog.version, syncedAt: catalog.syncedAt, sizes })
  return result
}
