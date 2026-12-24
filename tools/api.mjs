/**
 * Read-only client for the Point Mongo partner API. The key goes in a header, only to pointmongo.com (or a test server
 * on this computer), and is never written out. Anything unexpected stops the sync, so a bad answer can't empty a catalog.
 */
export const POINT_MONGO = 'https://pointmongo.com'

/** The site to read from: Point Mongo, or a mock on this computer for the tests. */
export function apiBase(value) {
  if (!value) return POINT_MONGO
  const url = new URL(value)
  if (url.origin !== POINT_MONGO && !['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error('The Point Mongo key is only sent to pointmongo.com.')
  return url.origin
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
/** The longest a "try again later" is waited out; beyond it the sync stops, to run again another time. */
const LONGEST_WAIT = 60

async function getJson(url, headers, retries = 2) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { headers: { Accept: 'application/json', ...headers }, redirect: 'error', signal: AbortSignal.timeout(30_000) })
    if (response.ok) return response.json()
    const after = Number(response.headers.get('Retry-After')) || 5
    if (response.status === 429 && attempt < retries && after <= LONGEST_WAIT) {
      await wait(after * 1000)
      continue
    }
    if (response.status === 401 || response.status === 403) throw new Error(`Point Mongo refused the key (${response.status}).`)
    throw new Error(`Point Mongo answered ${response.status} for ${url.pathname}${response.status === 429 ? `; try again in ${after} seconds` : ''}.`)
  }
}

/** Every page of a listing. The totals must hold still and add up. */
export async function readPages(base, path, key) {
  const items = []
  let first
  for (let page = 1; ; page++) {
    const url = new URL(`/api/v1/${path}`, base)
    url.searchParams.set('page', String(page))
    url.searchParams.set('pageSize', '200')
    const body = await getJson(url, { 'X-Api-Key': key })
    const counts = [body?.total, body?.totalPages]
    if (body?.page !== page || !Array.isArray(body.items) || !counts.every((count) => Number.isSafeInteger(count) && count >= 0) || body.totalPages > 10_000) throw new Error(`Point Mongo's ${path} listing isn't in the expected form.`)
    first ??= body
    if (body.total !== first.total || body.totalPages !== first.totalPages) throw new Error(`Point Mongo's ${path} changed while it was being read. Run the sync again.`)
    items.push(...body.items)
    if (page >= body.totalPages) break
  }
  if (items.length !== first.total) throw new Error(`Point Mongo's ${path} listing is incomplete (${items.length} of ${first.total}).`)
  return items
}

/** A roll table's rows, which the partner API leaves out: its public page reads them from here, without a key. */
export async function readTableRows(base, slug) {
  const rows = []
  for (let total = Infinity; rows.length < total; ) {
    const url = new URL(`/browse/roll-tables/${encodeURIComponent(slug)}/items`, base)
    url.searchParams.set('offset', String(rows.length))
    url.searchParams.set('limit', '200')
    const body = await getJson(url, {})
    if (!Number.isSafeInteger(body?.total) || body.total < 0 || body.total > 20_000 || body.offset !== rows.length || !Array.isArray(body.items)) throw new Error("the rows aren't in the expected form")
    total = body.total
    if (!body.items.length && rows.length < total) throw new Error('some rows are missing')
    rows.push(...body.items)
  }
  return rows
}
