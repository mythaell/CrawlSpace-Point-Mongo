export type ConditionType = 'buff' | 'debuff'

/** Catalog rows and older imports used statusType instead of conditionType. */
export function conditionType(data: Record<string, any>, contentType?: string): ConditionType {
  if (contentType === 'debuff' || contentType === 'custom_debuff') return 'debuff'
  const normalize = (value: unknown): ConditionType | undefined => {
    if (typeof value !== 'string') return undefined
    const name = value.trim().toLowerCase()
    if (name === 'buff' || name === 'buffs') return 'buff'
    if (name === 'debuff' || name === 'debuffs') return 'debuff'
    return undefined
  }
  for (const value of [
    data.conditionType,
    data.statusType,
    data.type,
    data.pointMongoFields?.conditionType,
    data.pointMongoFields?.statusType,
    data.pointMongoFields?.type,
  ]) {
    const type = normalize(value)
    if (type) return type
  }
  const tags = Array.isArray(data.tags) ? data.tags : typeof data.tags === 'string' ? data.tags.split(',') : []
  return tags.some((tag: unknown) => normalize(tag) === 'debuff') ? 'debuff' : 'buff'
}

export function retainedConditionFields(data: Record<string, any>, contentType: string) {
  const fields = data.pointMongoFields && typeof data.pointMongoFields === 'object' ? data.pointMongoFields : {}
  return ['buff', 'debuff', 'custom_debuff'].includes(contentType)
    ? { ...fields, conditionType: conditionType(data, contentType), duration: data.duration || fields.duration }
    : fields
}
