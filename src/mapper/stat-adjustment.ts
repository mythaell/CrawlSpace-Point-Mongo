const statNames: Record<string, string> = {
  str: 'str',
  strength: 'str',
  int: 'int',
  intelligence: 'int',
  con: 'con',
  constitution: 'con',
  dex: 'dex',
  dexterity: 'dex',
  cha: 'cha',
  charisma: 'cha',
}

/** Only explicit numeric stat rules; build point annotations are not part of the amount. */
export function statAdjustment(text: string, penalty = false) {
  const clean = text
    .replace(/−/g, '-')
    .replace(/^\\/, '')
    .replace(/\s*\(\s*\d+\s*(?:points?|pts)\s*\)\s*$/i, '')
    .replace(/\s*\[[^\]]*build\s*points?[^\]]*\]\s*$/i, '')
    .replace(/[.!]$/, '')
    .trim()
  const names = Object.keys(statNames).join('|')
  const leading = clean.match(new RegExp(`^([+-]?\\d+)\\s+(?:to\\s+)?(${names})$`, 'i'))
  const trailing = clean.match(new RegExp(`^(${names})\\s*:?\\s*([+-]?\\d+)$`, 'i'))
  if (!leading && !trailing) return undefined
  const stat = statNames[(leading ? leading[2] : trailing![1]).toLowerCase()]
  const amount = Number(leading ? leading[1] : trailing![2])
  return { stat, value: penalty ? -Math.abs(amount) : amount }
}
