/** Who made an entry and where it lives, and the line that says so. No Foundry globals: the sync tool uses this too. */
export const MODULE = 'crawlspace-point-mongo'
/** GitHub Pages: the module's download and the catalog the daily job makes. */
export const SITE = 'https://mythaell.github.io/CrawlSpace-Point-Mongo'

export type Credit = {
  entryId: number
  /** The credit exactly as Point Mongo gives it, or '' when it gives none. */
  author: string
  url: string
  originalName: string
  updatedAt: string
  /** What the author hasn't written yet, as Point Mongo lists it. */
  missing: string[]
  /** The numbers were written before the game's rules came out. */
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

/** The credit in the entry's own text, so it stays with every copy, even without this module. */
export const creditLine = (credit: Credit) =>
  `<p class="point-mongo-credit"><strong>Credit:</strong> ${escapeHtml(credit.author || NO_AUTHOR)}<br><strong>Source:</strong> <a href="${escapeHtml(credit.url)}">Point Mongo</a></p>`
