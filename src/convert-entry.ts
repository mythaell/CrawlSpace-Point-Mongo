/**
 * A Point Mongo entry → a CrawlSpace document with its credit. Runs in the sync tool. What the author wrote is kept as
 * written: nothing is made up for what's missing, it is marked instead.
 */
import { convertRow, referenceTableHtml, toHtml } from '../../CrawlSpace Foundry VTT/src/import/convert.ts'
import { abilityScoreModifier } from '../../CrawlSpace Foundry VTT/src/rules/core.ts'
import { MODULE, creditLine, escapeHtml, pointMongoUrl, type Credit } from './credit.ts'
import { adaptPointMongoEntry } from './mapper/entry.ts'
import { pointMongoText } from './mapper/text.ts'
import type { PackKey } from './packs.ts'
import { damageFormula, fieldList, line, written } from './written.ts'

export type TableRow = { position: number; name: string; description?: string | null }
export type ConvertedEntry = { id: number; pack: PackKey; documentName: string; doc: Record<string, any> }

const PACKS: Record<string, PackKey> = {
  skill: 'abilities', spell: 'abilities', race: 'builds', class: 'builds',
  achievement: 'gm', lootBox: 'gm', trap: 'gm',
  mob: 'mobs', npc: 'npcs', companion: 'companions',
}
const DOCUMENT_PACKS: Record<string, PackKey> = { Item: 'gear', ActiveEffect: 'effects', RollTable: 'tables', JournalEntry: 'codex' }

const text = (value: unknown) => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '')
const list = (value: unknown): any[] => (Array.isArray(value) ? value : [])

/** Fields each kind of sheet already shows, so its text doesn't repeat them. */
const SHOWN: Record<string, string[]> = {
  skill: ['stat', 'skillCategory', 'cooldown', 'upgrades', 'damageType'],
  spell: ['stat', 'type', 'manaCost', 'range', 'duration', 'cooldown', 'upgrades', 'damageType'],
  race: ['benefits', 'detriments', 'size', 'sizeValue', 'popularity', 'earthBased'],
  class: ['benefits', 'detriments', 'classTypes', 'prerequisites', 'earthBased'],
  companion: ['size', 'move', 'abilities', 'attacks'],
  equipment: ['effects', 'dr', 'slot'], weapon: ['effects', 'slot'], consumable: ['effects', 'slot'], loot: ['effects', 'slot'],
  trap: ['type', 'damage'], achievement: ['reward'], npc: ['job'], RollTable: ['unique', 'category', 'rollFormula', 'rows', 'columns', 'tables'],
  ActiveEffect: ['type', 'conditionType', 'effects', 'duration'],
}

/** Where gear is worn, from its slot, or from what it says it is when the slot is left out. '' = not worn. */
function slotOf(entry: any) {
  const slot = text(entry.stats?.slot)
  if (/^(?:Head|Torso|Arms|Hands|Hands\/Holding|Legs|Feet|Accessory)$/.test(slot)) return slot
  const type = text(entry.stats?.itemType)
  if (/\b(?:headwear|hat|helm|helmet|mask|eyewear)\b/i.test(type)) return 'Head'
  if (/\b(?:footwear|boots|shoes)\b/i.test(type)) return 'Feet'
  if (/^(?!.*crafting).*(?:\b(?:ring|earring|piercing|necklace|amulet|jewelry|bracelets?|cuff|cloak|cape|belt|accessory)\b)/i.test(type) || entry.category === 'magical-jewelry') return 'Accessory'
  return ''
}

/** Whether the entry says for itself what it is, so its tags ("buff" on a spell) needn't decide it. */
function forMapper(entry: any) {
  const known = { ...entry, tags: entry.kind ? [] : entry.tags }
  if (entry.kind !== 'gear') return known
  return { ...known, stats: { ...entry.stats, slot: slotOf(entry), ...(entry.category === 'magical-weapons' ? { itemType: 'Weapon' } : {}) } }
}

/** A grant that names one skill or spell. "One firearm skill of your choice" is the player's to pick, so it stays text. */
const grants = (list: any[]) =>
  list
    .map((grant) => ({ ...grant, name: grant.name.replace(/^and\s+/i, '').replace(/(?::\s| - ).*$/s, '').replace(/\s*\((?:\d+\s*(?:pts?|points?)|see \w+)\)\.?$/i, '').replace(/\s+(?:skill|spell)\.?$/i, '') }))
    .filter((grant) => grant.ranks > 0 && !/^(?:to|in|one|any|an?|all|each|every)\s|\b(?:choice|choose|choosing|either|or)\b|[,;]/i.test(grant.name))

/** A drawn list: one row each, equally likely, the way Point Mongo's own page draws from it. */
function fillRows(data: Record<string, any>, rows: TableRow[]) {
  const sorted = [...rows].sort((a, b) => a.position - b.position)
  const described = sorted.some((row) => row.description)
  Object.assign(data, {
    columns: described ? ['Roll', 'Entry', 'Description'] : ['Roll', 'Entry'],
    rows: sorted.map((row, index) => [String(index + 1), pointMongoText(row.name), ...(described ? [pointMongoText(row.description)] : [])]),
    tables: [],
    rollFormula: `1d${sorted.length}`,
    pointMongoChartMissing: false,
  })
}

/**
 * Point Mongo leaves these blank unless the author chose a number, and says which formula a blank stands for: DR is the
 * floor, Evade 10 + DEX and Surprise 10 + INT (CrawlSpace's own mobs add the floor to those two). They're worked out here, as the system reads no stat names in them. Without the stat they stay blank.
 */
function deriveStats(data: Record<string, any>, creature: Record<string, any>) {
  const set = (key: string, formula: string) => (Number.isFinite(creature[key]) ? String(creature[key]) : formula)
  const tenPlus = (stat: string) => (Number.isFinite(creature[stat]) ? String(10 + abilityScoreModifier(creature[stat])) : '')
  const own = { dr: set('dr', text(creature.floor)), evade: set('evade', tenPlus('dex')), surprise: set('surprise', tenPlus('int')) }
  data.stats = { ...data.stats, ...own }
  data.publishedStats = { ...data.publishedStats, ...own }
  if (Number.isFinite(creature.healthBarSlots)) data.healthSlots = String(creature.healthBarSlots)
}

export function convertEntry(entry: any, tableRows?: TableRow[]): ConvertedEntry {
  const stats = entry.stats ?? {}
  const adapted = adaptPointMongoEntry(forMapper(entry))
  const { data } = adapted
  data.tags = list(entry.tags).map(text).join(', ')
  let contentType: string = adapted.contentType

  if (entry.kind === 'creature' && ['deity', 'pet', 'mount', 'vehicle'].includes(contentType)) {
    // These keep their stat block apart from the text; read it the way a mob's is.
    const creature = adaptPointMongoEntry({ ...entry, name: 'creature', category: 'mobs', tags: [], stats: null }).data
    Object.assign(data, creature, { tags: data.tags })
    if (contentType === 'deity') contentType = 'mob'
  }
  if (entry.kind === 'creature' && entry.creature) deriveStats(data, entry.creature)
  if (['skill', 'spell'].includes(contentType)) Object.assign(data, { damageFormula: entry.needsRestat ? '' : damageFormula(stats.baseDamage), notes: line(stats.limitations) })
  if (data.attacks) data.attacks = list(data.attacks).map((attack) => ({ ...attack, damage: damageFormula(attack.damage), notes: [attack.notes, attack.as ? `As ${text(attack.as)}.` : '', attack.damage && !damageFormula(attack.damage) ? line(attack.damage) : ''].filter(Boolean).join(' ') }))
  if (['pet', 'mount', 'vehicle'].includes(contentType)) {
    // A pet starts out young. Its abilities come as plain lines.
    if (!data.size) data.size = text(stats.infantSize ?? stats.adultSize)
    data.abilities = list(data.abilities).map((ability) => (typeof ability === 'object' ? ability : { name: text(ability), description: '' }))
    if (stats.move !== undefined && !entry.creature) data.stats = { ...data.stats, move: text(stats.move) }
  }
  if (contentType === 'race' || contentType === 'class') Object.assign(data, { notes: '', size: text(stats.sizeValue) || (text(stats.size).match(/[1-8]/)?.[0] ?? '') })
  if (entry.kind === 'gear') {
    data.tags = list(entry.tags).map(text)
    if (contentType.startsWith('equipment_') && !slotOf(entry)) {
      // Not worn: a book, a token, a brick.
      contentType = /consumable/i.test(text(stats.itemType)) ? 'consumable' : 'other'
      data.properties.itemType = contentType
    } else if (/\bshield\b/i.test(text(stats.itemType)) && data.properties.equipment) data.properties.equipment.isShield = true
  } else if (contentType === 'other') contentType = 'location'
  if (contentType === 'reference_table' && tableRows?.length && !data.rows?.length && !data.tables?.length) fillRows(data, tableRows)
  const manyTables = contentType === 'reference_table' && data.tables?.length > 1

  // Named as the source like a book is, so CrawlSpace can filter by it and won't let it be shared as someone's own.
  data.source = { book: 'Point Mongo' }
  // The app's catalog numbers partner entries below zero too, so one is never taken for a private homebrew record.
  let converted = convertRow({ id: -adapted.entryId, content_type: contentType, name: adapted.name, data: { ...data, ...(manyTables ? { rollFormula: '' } : {}) } }, 'homebrew')
  // A table whose rows aren't dice ranges has nothing to roll: it reads as a page.
  if (converted?.documentName === 'RollTable' && !converted.data.results?.length) converted = convertRow({ id: -adapted.entryId, content_type: contentType, name: adapted.name, data: { ...data, rollFormula: '' } }, 'homebrew')
  if (!converted) throw new Error(`no CrawlSpace type for "${contentType}"`)
  const { documentName } = converted
  const doc = converted.data

  const credit: Credit = {
    entryId: adapted.entryId,
    author: text(entry.source),
    url: pointMongoUrl(entry.url) || adapted.origin.url,
    originalName: adapted.name,
    updatedAt: text(entry.updatedAt),
    missing: data.pointMongoReview.missingFields.filter(Boolean),
    needsRestat: data.pointMongoReview.needsRestat,
  }
  const mark = creditLine(credit)

  if (documentName !== 'JournalEntry' && documentName !== 'RollTable' && documentName !== 'ActiveEffect') {
    const { system } = doc
    if (doc.type === 'weapon' && text(stats.weaponSkill)) system.skill = text(stats.weaponSkill)
    if (['skill', 'spell'].includes(doc.type) && Number.isFinite(stats.aiFavor)) system.aiFavor = { ...system.aiFavor, value: stats.aiFavor }
    if (doc.type === 'race' || doc.type === 'class') Object.assign(system, { skillBonuses: grants(system.skillBonuses), spellBonuses: grants(system.spellBonuses) })
  }

  if (contentType === 'reference_table') {
    if (documentName === 'RollTable') doc.description = `${doc.description ?? ''}${mark}`
    else {
      const page = doc.pages[0]
      if (manyTables) page.text.content = toHtml(data.description) + data.tables.map((table: any) => `${table.title ? `<h3>${escapeHtml(table.title)}</h3>` : ''}${referenceTableHtml(table)}`).join('')
      page.text.content += mark
    }
  } else {
    const kind = doc.type && SHOWN[doc.type] ? doc.type : documentName
    const shown = [...(SHOWN[kind] ?? [])]
    // Their own words for the damage stay in the text unless the sheet's roll says all of it.
    if (['skill', 'spell'].includes(doc.type)) {
      shown.push('limitations', 'aiFavor')
      if (damageFormula(stats.baseDamage) && !entry.needsRestat && damageFormula(stats.baseDamage) === text(stats.baseDamage).replace(/\s*mod\b|\s+/gi, '').toUpperCase().replace(/D(?=\d)/g, 'd')) shown.push('baseDamage')
    }
    const effects = shown.includes('effects') ? list(stats.effects).map(line).filter(Boolean) : []
    const creature = documentName === 'Actor' && doc.type === 'npc' ? fieldList(entry.creature, ['elite']) : ''
    const html = [
      written(entry),
      effects.length ? `<ul>${effects.map((effect) => `<li>${escapeHtml(effect)}</li>`).join('')}</ul>` : '',
      entry.kind === 'adventure' ? adventure(stats) : fieldList(stats, shown),
      creature,
      mark,
    ].join('')
    if (documentName === 'JournalEntry') doc.pages[0].text.content = html
    else if (documentName === 'ActiveEffect') doc.description = html
    else doc.system.description = html
  }
  if (documentName === 'RollTable' && stats.unique === true) doc.replacement = false

  setImage(doc, documentName, entry.image)

  doc.flags.crawlspace.data = undefined
  // Skills and spells keep a stub record: without one the character builder would offer every one as a starting attack.
  // Gear must not have one: loot boxes rebuild gear from its record, and the credit would be lost.
  if (['skill', 'spell'].includes(doc.type)) doc.flags.crawlspace.data = { provenance: [adapted.origin] }
  else delete doc.flags.crawlspace.data
  doc.flags[MODULE] = credit
  return { id: adapted.entryId, pack: PACKS[doc.type] ?? DOCUMENT_PACKS[documentName] ?? 'gm', documentName, doc }
}

const IMAGE = /\.(apng|avif|bmp|gif|jpe?g|png|svg|webp)$/i
const PLAIN = /^icons\//

/**
 * Point Mongo's picture for the entry, linked and never copied. Otherwise only Foundry's own icons, never other
 * CrawlSpace art. A token always gets the icon: Point Mongo's server doesn't let a map canvas load its pictures.
 */
function setImage(doc: Record<string, any>, documentName: string, image: unknown) {
  if (documentName === 'JournalEntry') return
  const icon = PLAIN.test(doc.img ?? '') ? doc.img : 'icons/svg/mystery-man.svg'
  const url = pointMongoUrl(image)
  doc.img = url && IMAGE.test(new URL(url).pathname) ? url : icon
  if (documentName === 'Actor') doc.prototypeToken = { ...doc.prototypeToken, name: doc.name, texture: { src: icon } }
  for (const effect of doc.effects ?? []) if (!PLAIN.test(effect.img ?? '')) effect.img = icon
}

/** A whole adventure: its areas as sections, with the way from one to the next. */
function adventure(stats: Record<string, any>) {
  const areas = list(stats.areas)
  const names = new Map(areas.map((area) => [area?.id, text(area?.name)]))
  const sections = areas.map((area) => {
    const { name, description, leadsTo, ...rest } = area ?? {}
    return `<h3>${escapeHtml(name)}</h3>${line(description) ? `<p>${escapeHtml(line(description))}</p>` : ''}${fieldList({ ...rest, leadsTo: list(leadsTo).map((id) => names.get(id)).filter(Boolean) })}`
  })
  return fieldList(stats, ['areas', 'title', 'author']) + sections.join('')
}
