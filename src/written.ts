import { escapeHtml } from './credit.ts'
import { pointMongoText } from './mapper/text.ts'

const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'hr'])

/** Point Mongo cleans its HTML; this is a second check, as it ends up in people's games: plain tags, no attributes. */
export const cleanHtml = (html: unknown) =>
  (typeof html === 'string' ? html : '')
    .replace(/<(script|style)\b[\s\S]*?(?:<\/\1>|$)/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>?/gi, (_tag, close, name) => (ALLOWED.has(name.toLowerCase()) ? `<${close}${name.toLowerCase()}>` : ''))
    .replace(/<(?!\/?[a-z])/gi, '&lt;')
    .trim()

const BLANK = /^(?:n\/?a|none|-|undefined)?$/i
const SKIP = new Set(['id', 'format', 'version', 'createdAt', 'updatedAt', 'template', 'direction', 'lootGenerator'])
const NAMES: Record<string, string> = { dr: 'DR', rank20: 'Rank 20', level15: 'Level 15', baseDamage: 'Damage', itemType: 'Type', aiFavor: 'AI Favor', earthBased: 'From Earth', skillCategory: 'Category' }
const label = (key: string) => NAMES[key] ?? key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (letter) => letter.toUpperCase())

export function line(value: any): string {
  if (typeof value === 'boolean') return value ? 'Yes' : ''
  if (Array.isArray(value)) return value.map(line).filter(Boolean).join('; ')
  if (value && typeof value === 'object')
    return Object.entries(value)
      .flatMap(([key, inner]) => {
        const text = SKIP.has(key) ? '' : line(inner)
        return text ? [['text', 'name'].includes(key) ? text : `${label(key)}: ${text}`] : []
      })
      .join(', ')
  const text = pointMongoText(value)
  return BLANK.test(text) ? '' : text
}

export function fieldList(fields: Record<string, any> | null | undefined, shown: string[] = []) {
  const rows = Object.entries(fields ?? {}).flatMap(([key, value]) => {
    if (shown.includes(key) || SKIP.has(key)) return []
    if (Array.isArray(value) && value.length > 1) {
      const items = value.map(line).filter(Boolean)
      return items.length ? [`<li><strong>${escapeHtml(label(key))}:</strong><ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></li>`] : []
    }
    const text = line(value)
    return text ? [`<li><strong>${escapeHtml(label(key))}:</strong> ${escapeHtml(text)}</li>`] : []
  })
  return rows.length ? `<ul>${rows.join('')}</ul>` : ''
}

export function written(entry: any) {
  const summary = pointMongoText(entry.summary)
  const body = cleanHtml(entry.body)
  const intro = summary && !pointMongoText(entry.body).includes(summary) ? `<p>${escapeHtml(summary)}</p>` : ''
  return intro + (body && !/^<(?:p|ul|ol|dl|table|h\d|blockquote)>/.test(body) ? `<p>${body}</p>` : body)
}

export function damageFormula(value: unknown) {
  const text = pointMongoText(value).replace(/([\dF])\s*x\s*(\d)/g, '$1*$2')
  const match = text.match(/^\s*\d*d\d+(?:\s*[+-]\s*(?:\d+d\d+|(?:STR|INT|CON|DEX|CHA)\b(?:\s*mod\b)?|F\b(?:\s*\*\s*\d+)?|\d+))*/i)
  return match ? match[0].replace(/\s*mod\b/gi, '').replace(/\s+/g, '').replace(/(\d)D(\d)/g, '$1d$2').replace(/\b(str|int|con|dex|cha)\b/gi, (stat) => stat.toUpperCase()) : ''
}
