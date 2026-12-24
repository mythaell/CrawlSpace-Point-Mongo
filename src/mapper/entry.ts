import { pointMongoText } from './text.ts'
export { pointMongoText } from './text.ts'
import type { ContentType } from '../../../CrawlSpace Foundry VTT/src/crawlspace-shared/api/types.ts'
import type { ContentOrigin } from '../../../CrawlSpace Foundry VTT/src/crawlspace-shared/shared/contentProvenance.ts'
import { createInventoryItem, createSkill, createSpell } from '../../../CrawlSpace Foundry VTT/src/crawlspace-shared/shared/contentModels.ts'
import { isUnarmedSkill } from '../../../CrawlSpace Foundry VTT/src/crawlspace-shared/shared/characterSheetRules.ts'
import { createAdventureData } from '../../../CrawlSpace Foundry VTT/src/crawlspace-shared/shared/adventureModels.ts'
import { pointMongoRaceClass } from './race-class.ts'
import { parsePointMongoChart } from './charts.ts'
import { conditionType } from './condition-type.ts'

const object = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})
const text = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '')
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
export function adaptPointMongoEntry(value: unknown): {
  entryId: number
  name: string
  contentType: ContentType
  data: Record<string, any>
  origin: ContentOrigin
} {
  const entry = { ...object(value) }
  if (!Number.isSafeInteger(entry.id) || entry.id <= 0 || typeof entry.name !== 'string' || !entry.name.trim())
    throw new Error('Point Mongo returned an invalid entry identity.')
  const origin: ContentOrigin = {
    provider: 'point-mongo',
    entryId: entry.id,
    originalName: entry.name,
    author: text(entry.source).trim() || 'Point Mongo community',
    url: `https://pointmongo.com/browse/${encodeURIComponent(text(entry.category))}/${encodeURIComponent(text(entry.slug))}`,
  }
  const stats = object(entry.stats)
  const details = [text(entry.summary), pointMongoText(entry.body)].filter(Boolean).join('\n\n')
  const review = {
    needsRestat: entry.needsRestat === true,
    missingFields: list(entry.missingFields).map(text),
    complete: entry.complete === true,
  }
  let contentType: ContentType = 'other'
  let data: Record<string, any> = {
    ...createInventoryItem(),
    properties: { ...createInventoryItem().properties, details },
  }
  // Narrative categories have kind:null in the partner API.
  const category = text(entry.category)
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
  const itemType = text(stats.itemType).trim().toLowerCase()
  const kind = text(entry.kind)
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
  const classificationTags = list(entry.tags).map((value) =>
    text(value)
      .trim()
      .toLowerCase()
      .replace(/[_\s]+/g, '-'),
  )
  const classifications = [category, kind, itemType, ...classificationTags]
  const conditionClassifications = [...classifications, stats.conditionType, stats.statusType, stats.type].map(
    (value) => text(value).trim().toLowerCase(),
  )
  const deity = classifications.some((value) =>
    ['deity', 'deities', 'god', 'gods', 'feral-god', 'feral-gods'].includes(value),
  )
  const potion = classifications.some((value) => ['potion', 'potions'].includes(value))
  const special: ContentType | undefined = classifications.some((value) => ['mount', 'mounts'].includes(value))
    ? 'mount'
    : classifications.some((value) => ['vehicle', 'vehicles'].includes(value))
      ? 'vehicle'
      : classifications.some((value) => ['sponsor', 'sponsors'].includes(value))
        ? 'sponsor'
        : classifications.some((value) =>
              ['tunnel-show', 'tunnel-shows', 'tunnelshows', 'interview-show', 'interview-shows'].includes(value),
            )
          ? 'tunnel_show'
          : classifications.some((value) =>
                [
                  'location',
                  'locations',
                  'floor',
                  'floors',
                  'bubble',
                  'bubbles',
                  'saferoom',
                  'saferooms',
                  'safe-room',
                  'safe-rooms',
                ].includes(value),
              )
            ? 'location'
            : undefined
  const pet =
    classifications.some((value) => ['pet', 'pets', 'companions', 'companion'].includes(value)) ||
    /\[pet\]/i.test(entry.name)
  const status = conditionClassifications.some((value) =>
    [
      'buff',
      'buffs',
      'debuff',
      'debuffs',
      'buffs-debuffs',
      'buffs-and-debuffs',
      'status-effects',
      'buff/debuff',
      'buff / debuff',
    ].includes(value),
  )
  const chart =
    ['charts', 'chart', 'tables', 'table', 'roll-tables', 'random-tables', 'reference-tables'].includes(category) ||
    ['chart', 'table', 'reference_table', 'roll-table'].includes(text(entry.kind)) ||
    (category === 'neighborhoods' && /^Hallway Random Encounters$/i.test(entry.name.trim()))
  const abilityKind = ['skill', 'spell'].includes(kind)
    ? kind
    : ['skill', 'skills'].includes(category)
      ? 'skill'
      : ['spell', 'spells'].includes(category)
        ? 'spell'
        : undefined
  const narrativeType =
    (
      {
        neighborhoods: 'neighborhood',
        npcs: 'npc',
        traps: 'trap',
        achievements: 'achievement',
        quests: 'quest',
        deities: 'deity',
        deity: 'deity',
        gods: 'deity',
        'feral-gods': 'deity',
        'feral-god': 'deity',
        'loot-boxes': 'loot_box',
        lootboxes: 'loot_box',
        buffs: 'buff',
      } as Record<string, ContentType>
    )[category] || (entry.kind === 'deity' ? 'deity' : undefined)
  if (deity) {
    contentType = 'deity'
    data = { ...object(entry.creature), ...stats, description: details, attacks: list(entry.attacks) }
  } else if (potion) {
    contentType = 'consumable'
    data = {
      ...createInventoryItem(),
      notes: text(stats.limitations),
      properties: {
        ...createInventoryItem().properties,
        itemType: 'consumable',
        consumable: { type: 'potion' },
        details: [details, ...list(stats.effects).map(pointMongoText)].filter(Boolean).join('\n\n'),
        duration: text(stats.duration),
        cooldown: text(stats.cooldown),
        charges: text(stats.charges),
      },
    }
  } else if (special) {
    contentType = special
    data = {
      ...object(entry.creature),
      ...stats,
      description: details,
      ...(special === 'location'
        ? {
            locationType:
              classifications.find((value) =>
                ['bubble', 'bubbles', 'saferoom', 'saferooms', 'safe-room', 'safe-rooms'].includes(value),
              ) ||
              classifications.find((value) => ['floor', 'floors'].includes(value)) ||
              text(stats.locationType) ||
              'location',
          }
        : {}),
    }
  } else if (pet) {
    contentType = 'pet'
    data = { ...object(entry.creature), ...stats, description: details }
  } else if (status) {
    contentType = 'buff'
    data = {
      description: [details, ...list(stats.effects).map(pointMongoText)].filter(Boolean).join('\n\n'),
      duration: text(stats.duration),
      conditionType: conditionType({ ...stats, tags: conditionClassifications }),
      statusType: conditionType({ ...stats, tags: conditionClassifications }),
      properties: { effects: [] },
    }
  } else if (chart) {
    contentType = 'reference_table'
    data = parsePointMongoChart(entry.body, entry.summary, stats)
  } else if (narrativeType) {
    contentType = narrativeType
    if (narrativeType === 'neighborhood' || narrativeType === 'quest') {
      data = {
        ...createAdventureData(narrativeType === 'neighborhood' ? 'neighborhoods' : 'quests'),
        summary: text(entry.summary),
        overview: pointMongoText(entry.body),
      }
    } else if (narrativeType === 'npc') {
      data = { job: text(stats.job), relation: text(stats.relation), notes: details }
    } else if (narrativeType === 'trap') {
      data = {
        type: text(stats.type) || entry.name,
        description: details,
        damage: text(stats.damage),
        notes: text(stats.notes),
      }
    } else if (narrativeType === 'deity') {
      data = { description: details, ...stats }
    } else if (narrativeType === 'loot_box') {
      data = { tier: text(stats.tier), description: details }
    } else if (narrativeType === 'buff') {
      data = { description: details, duration: text(stats.duration), properties: { effects: [] } }
    } else {
      data = { description: details, reward: text(stats.reward), lootBoxId: '' }
    }
  } else if (entry.kind === 'creature') {
    contentType = 'mob'
    const creature = object(entry.creature)
    const publishedStats = Object.fromEntries(
      ['dr', 'evade', 'surprise', 'healthBarSlots']
        .filter((key) => typeof creature[key] === 'number' && Number.isFinite(creature[key]))
        .map((key) => [key, creature[key]]),
    )
    data = {
      kind: creature.bossTier ? 'boss' : 'mob',
      bossTier: text(creature.bossTier) || 'Neighborhood',
      size: text(creature.size),
      creatureType: text(creature.creatureType),
      currentFloor: text(creature.floor),
      homeFloor: text(creature.floor),
      elite: creature.elite === true,
      tags: list(entry.tags).map(text).join(', '),
      flavor: details,
      notes: '',
      stats: Object.fromEntries(
        ['level', 'str', 'int', 'con', 'dex', 'cha', 'move', 'dr'].map((key) => [key, text(creature[key])]),
      ),
      publishedStats,
      pointMongoDerivedRules: true,
      damageResponses: [],
      abilities: [],
      attacks: list(entry.attacks).map((value) => {
        const attack = object(value)
        return {
          name: text(attack.name),
          publishedToHit: text(attack.toHit),
          damage: text(attack.damage),
          damageType: text(attack.damageType),
          range: text(attack.range),
          notes: text(attack.notes),
        }
      }),
    }
  } else if (abilityKind) {
    entry.kind = abilityKind
    contentType = abilityKind as 'skill' | 'spell'
    data = {
      ...(entry.kind === 'spell' ? createSpell() : createSkill()),
      details,
      stat: text(stats.stat).toUpperCase(),
      checkType: text(stats.skillCategory || stats.type),
      damageFormula: review.needsRestat ? '' : text(stats.baseDamage),
      damageTypes: typeof stats.damageType === 'string' ? [stats.damageType] : [],
      isAttackSkill: entry.kind === 'skill' && /attack/i.test(text(stats.skillCategory)),
      ...(entry.kind === 'skill' ? { isUnarmed: isUnarmedSkill({ name: entry.name }) } : {}),
      isAttackSpell: entry.kind === 'spell' && stats.type === 'Attack',
      mana: text(stats.manaCost),
      range: text(stats.range),
      duration: text(stats.duration),
      cooldown: text(stats.cooldown),
      notes: text(stats.limitations),
      rank5: pointMongoText(object(stats.upgrades)['5']),
      rank10: pointMongoText(object(stats.upgrades)['10']),
      rank15: pointMongoText(object(stats.upgrades)['15']),
    }
  } else if (entry.kind === 'gear') {
    const slot = text(stats.slot)
    const weapon = !!text(stats.weaponSkill) || /weapon/i.test(text(stats.itemType))
    contentType = weapon
      ? 'weapon'
      : (
          {
            Head: 'equipment_head',
            Torso: 'equipment_torso',
            Arms: 'equipment_arms',
            Hands: 'equipment_hands',
            Legs: 'equipment_legs',
            Feet: 'equipment_feet',
          } as Record<string, ContentType>
        )[slot] || 'equipment_accessory'
    data = {
      ...createInventoryItem(),
      tier: text(stats.tier),
      notes: text(stats.limitations),
      properties: {
        ...createInventoryItem().properties,
        itemType: weapon ? 'weapon' : 'equipment',
        armorDr: text(stats.dr),
        equipment: { slot: slot === 'Hands/Holding' ? 'Hands' : slot || 'Accessory' },
        weapon: { type: text(stats.weaponSkill || stats.itemType) },
        details: [details, ...list(stats.effects).map(pointMongoText)].filter(Boolean).join('\n\n'),
        duration: text(stats.duration),
        cooldown: text(stats.cooldown),
        charges: text(stats.charges),
      },
    }
  } else if (entry.kind === 'race' || entry.kind === 'class' || category === 'races' || category === 'classes') {
    contentType = entry.kind === 'class' || category === 'classes' ? 'class' : 'race'
    data = pointMongoRaceClass(contentType, stats, details)
  }
  return {
    entryId: entry.id,
    name: entry.name,
    contentType,
    origin,
    data: {
      ...data,
      tags: data.tags ?? list(entry.tags).map(text).join(', '),
      pointMongoUpdatedAt: text(entry.updatedAt),
      provenance: [origin],
      pointMongoReview: review,
      pointMongoFields: stats,
    },
  }
}
