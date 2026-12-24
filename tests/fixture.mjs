/** A stand-in for Point Mongo on this computer. Every entry here is invented for the tests. */
import http from 'node:http'

export const KEY = 'test-key'
const entry = (id, category, name, extra = {}) => ({
  id, category, slug: name.toLowerCase().replace(/\W+/g, '-'), name, summary: `About ${name}.`, body: `<p>Text of ${name}.</p>`, source: `Community submission — Tester ${id}`, tags: ['floor-3'], image: null,
  url: `https://pointmongo.com/browse/${category}/${name.toLowerCase().replace(/\W+/g, '-')}`, kind: null, updatedAt: '2026-12-01T00:00:00Z', needsRestat: false, missingFields: [], complete: true, creature: null, attacks: null, stats: null, ...extra,
})
const creature = (extra = {}) => ({ floor: 3, level: 7, size: 4, creatureType: 'Ooze', bossTier: null, elite: false, str: 14, int: 6, con: 12, dex: 10, cha: 5, move: 25, dr: null, evade: null, surprise: null, healthBarSlots: null, ...extra })
const attacks = [{ name: 'Slap', toHit: '8+F', damage: '2d6+3', damageType: 'Bludgeoning', range: '5', notes: '' }]

export const entries = () => [
  entry(1, 'mobs', 'Test Blob', { kind: 'creature', creature: creature(), attacks, image: 'https://pointmongo.com/img/logo-header.png', missingFields: ['Move'], complete: false }),
  entry(2, 'bosses', 'Test Boss', { kind: 'creature', creature: creature({ bossTier: 'Borough' }), attacks, needsRestat: true, source: '"Quote" <Tag> & Co.  ' }),
  entry(3, 'feral-gods', 'Test God', { kind: 'creature', creature: creature({ level: 90 }), attacks }),
  entry(4, 'pets', 'Test Pup', { kind: 'creature', creature: creature({ level: 4 }), attacks }),
  entry(5, 'skills', 'Test Kick', { kind: 'skill', stats: { stat: 'str', skillCategory: 'Attack', baseDamage: '1d8', damageType: 'Bludgeoning', upgrades: { 5: 'More kick.' } } }),
  entry(6, 'spells', 'Test Zap', { kind: 'spell', stats: { stat: 'Int', type: 'Attack', manaCost: 3, range: '30 feet', baseDamage: '2d6', damageType: 'Electric' } }),
  entry(7, 'magic-items', 'Test Hat', { kind: 'gear', stats: { slot: 'Head', dr: 1, effects: ['Looks smart.'] } }),
  entry(8, 'potions', 'Test Tonic', { stats: { duration: '1 hour', effects: ['Smells odd.'] } }),
  entry(9, 'races', 'Test Folk', { kind: 'race', stats: { statBonuses: ['+2 Str'], size: 4, benefits: [{ text: 'Sturdy: Hard to push.', points: 1 }] } }),
  entry(10, 'classes', 'Test Clerk', { kind: 'class', stats: { classTypes: ['Support'] } }),
  entry(11, 'traps', 'Test Pit', { stats: { type: 'Pit', damage: '2d6', notes: 'Covered by a rug.' } }),
  entry(12, 'npcs', 'Test Bopca', { stats: { job: 'Clerk' } }),
  entry(13, 'neighborhoods', 'Test Street'),
  entry(14, 'sponsors', 'Test Sponsor', { stats: { motto: 'Buy more.' } }),
  entry(15, 'roll-tables', 'Test Junk', { stats: { unique: true } }),
  entry(16, 'roll-tables', 'Test Weather', { body: '<table><tr><th>Roll 1d6</th><th>Sky</th></tr><tr><td>1-3</td><td>Dark</td></tr><tr><td>4-6</td><td>Darker</td></tr></table><p>Roll 1d6.</p>' }),
  entry(17, 'buffs-debuffs', 'Test Itch', { stats: { type: 'Debuff', duration: '1 minute' } }),
  entry(18, 'achievements', 'Test Badge', { stats: { reward: 'A bronze box.' }, source: null }),
]

export async function startServer() {
  const state = { entries: entries(), deletions: [], rows: Array.from({ length: 205 }, (_, index) => ({ position: index + 1, name: `Junk ${index + 1}`, description: null })), calls: [], fail: null }
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const send = (status, body, headers = {}) => response.writeHead(status, { 'Content-Type': 'application/json', ...headers }).end(JSON.stringify(body))
    state.calls.push({ path: url.pathname, key: request.headers['x-api-key'] })
    const failure = state.fail?.(url)
    if (failure) return send(failure.status, failure.body ?? {}, failure.headers)
    const table = url.pathname.match(/^\/browse\/roll-tables\/([^/]+)\/items$/)
    if (table) {
      const offset = Number(url.searchParams.get('offset'))
      const rows = table[1] === 'test-junk' ? state.rows : []
      return send(200, { total: rows.length, offset, items: rows.slice(offset, offset + 200) })
    }
    if (request.headers['x-api-key'] !== KEY) return send(401, {})
    const items = { '/api/v1/entries': state.entries, '/api/v1/deletions': state.deletions }[url.pathname]
    if (!items) return send(404, {})
    // Small pages, so paging is really used.
    const page = Number(url.searchParams.get('page'))
    send(200, { page, pageSize: 5, total: items.length, totalPages: Math.ceil(items.length / 5), items: items.slice((page - 1) * 5, page * 5) })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { state, base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve) => server.close(resolve)) }
}
