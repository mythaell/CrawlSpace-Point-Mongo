export const MODULE = 'crawlspace-point-mongo'
export const SITE = 'https://mythaell.github.io/CrawlSpace-Point-Mongo'

export type Credit = {
  entryId: number
  author: string
  url: string
  originalName: string
  updatedAt: string
  missing: string[]
  needsRestat: boolean
  hash?: string
}

export const escapeHtml = (text: unknown) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const NO_AUTHOR = 'No author is listed on Point Mongo'

/** Only a page of Point Mongo's own may be linked as the original. */
export function pointMongoUrl(value: unknown) {
  try {
    const url = new URL(String(value))
    return url.protocol === 'https:' && url.hostname === 'pointmongo.com' ? url.href : ''
  } catch {
    return ''
  }
}

export const warnings = (credit: Pick<Credit, 'missing' | 'needsRestat'>) => [
  ...(credit.needsRestat ? ["Its numbers were written before the game's rules were published."] : []),
  ...(credit.missing.length ? [`Not written yet: ${credit.missing.join(', ')}. CrawlSpace's defaults stand in where it needs a value.`] : []),
]

export const creditLine = (credit: Credit) =>
  `<p class="point-mongo-credit"><strong>Credit:</strong> ${escapeHtml(credit.author || NO_AUTHOR)}<br><strong>Source:</strong> <a href="${escapeHtml(credit.url)}">Point Mongo</a></p>`
