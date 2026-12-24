/** The compendiums the module keeps in a world. `gm`: hidden from players. */
export const PACKS = {
  mobs: { type: 'Actor', gm: true },
  npcs: { type: 'Actor', gm: true },
  companions: { type: 'Actor', gm: false },
  abilities: { type: 'Item', gm: false },
  builds: { type: 'Item', gm: false },
  gear: { type: 'Item', gm: false },
  gm: { type: 'Item', gm: true },
  effects: { type: 'ActiveEffect', gm: false },
  tables: { type: 'RollTable', gm: true },
  codex: { type: 'JournalEntry', gm: true },
} as const

export type PackKey = keyof typeof PACKS
export const PACK_KEYS = Object.keys(PACKS) as PackKey[]
export const packName = (key: PackKey) => `point-mongo-${key}`
