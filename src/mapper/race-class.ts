import { benefitTiers, createRaceClassData } from '../../../CrawlSpace Foundry VTT/src/crawlspace-shared/shared/raceClassRules.ts'
import { pointMongoText } from './text.ts'
import { statAdjustment } from './stat-adjustment.ts'
import { raceClassGrant } from '../../../CrawlSpace Foundry VTT/src/crawlspace-shared/shared/raceClassGrants.ts'

/** Map explicit partner fields only. Unrecognized rules stay available for review. */
export function pointMongoRaceClass(
  kind: 'race' | 'class',
  stats: Record<string, any>,
  description: string,
): Record<string, any> {
  const data = createRaceClassData(kind === 'race' ? 'races' : 'classes')
  const unparsed: string[] = []
  const array = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
  const string = (value: unknown) => (typeof value === 'number' ? String(value) : pointMongoText(value))
  for (const value of array(stats.statBonuses)) {
    const line = string(value)
    const match = statAdjustment(line)
    if (match) {
      data.statBonuses[match.stat] = String(Number(data.statBonuses[match.stat]) + match.value)
    } else if (line) unparsed.push(line)
  }
  const ranks = (values: unknown, key: 'skillBonuses' | 'spellBonuses') => {
    for (const [index, value] of array(values).entries()) {
      const line = string(value)
      const grant = raceClassGrant(line, undefined, undefined, key === 'skillBonuses' ? 'skill' : 'spell')
      if (grant?.amount && grant.kind === 'dr') data.drBonus = String(grant.amount)
      else if (grant?.amount)
        for (const name of grant.names)
          data[grant.kind === 'spell' ? 'spellBonuses' : 'skillBonuses'].push({
            id: `point-mongo-${key}-${index}-${name}`,
            name,
            ranks: String(grant.amount),
            training: /\(passive\)/i.test(line) ? 'passive' : 'standard',
          })
      else if (line) unparsed.push(line)
    }
  }
  ranks(stats.skillBonuses, 'skillBonuses')
  ranks(stats.spellBonuses, 'spellBonuses')
  for (const key of ['benefits', 'detriments'] as const) {
    for (const [index, value] of array(stats[key]).entries()) {
      const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : { text: value }
      const description = string(record.text)
      if (!description) continue
      const adjustment = statAdjustment(description, key === 'detriments')
      if (adjustment) {
        // Some authors repeat the same adjustment in the stat bag and benefits.
        if (
          !array(stats.statBonuses).some((value) => {
            const explicit = statAdjustment(string(value))
            return explicit?.stat === adjustment.stat && explicit.value === adjustment.value
          })
        )
          data.statBonuses[adjustment.stat] = String(Number(data.statBonuses[adjustment.stat]) + adjustment.value)
        continue
      }
      const grant = key === 'benefits' ? raceClassGrant(description, undefined, record.points) : null
      if (grant?.amount) {
        if (grant.kind === 'dr') data.drBonus = String(grant.amount)
        else
          for (const name of grant.names) {
            const target = grant.kind === 'skill' ? 'skillBonuses' : 'spellBonuses'
            if (!data[target].some((entry: { name: string }) => entry.name.toLowerCase() === name.toLowerCase()))
              data[target].push({
                id: `point-mongo-${target}-${index}-${name}`,
                name,
                ranks: String(grant.amount),
                training: 'standard',
              })
          }
        continue
      }
      const tier =
        benefitTiers.find((tier) => tier.value === record.tier)?.value ||
        (key === 'detriments'
          ? benefitTiers.find((tier) => tier.cost === Number(record.points) && tier.cost > 0)?.value
          : undefined)
      const named = description.match(/^([^:]{1,60}):\s*(.+)$/s)
      data[key].push({
        id: `point-mongo-${key}-${index}`,
        name: named ? named[1].trim() : description,
        description: named ? named[2].trim() : '',
        tier: tier || '',
        unique: record.unique === true,
      })
      if (!tier)
        unparsed.push(
          `${key === 'benefits' ? 'Benefit' : 'Detriment'} requires tier review: ${description}${record.points != null ? ` (source points: ${record.points})` : ''}`,
        )
    }
  }
  return {
    ...data,
    description,
    size: string(stats.sizeValue ?? stats.size),
    classTypes: Array.isArray(stats.classTypes) ? stats.classTypes.map(string).join(', ') : string(stats.classTypes),
    prerequisites: string(stats.prerequisites),
    earthClass: stats.earthBased === true,
    origin: stats.earthBased === true ? 'Earth' : stats.earthBased === false ? 'Alien' : 'Unknown',
    popularity: string(stats.popularity),
    drBonus: string(stats.dr) || data.drBonus || '0',
    hobbySkill: string(stats.hobbySkill),
    notes: [
      ...unparsed,
      ...['craftingTable', 'rank20', 'bonusBox'].map((key) => (stats[key] ? `${key}: ${string(stats[key])}` : '')),
    ]
      .filter(Boolean)
      .join('\n'),
    sourceBuildPoints: stats.buildPoints,
  }
}
