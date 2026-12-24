import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { checkCatalog, planPack } from '../src/catalog.ts'
import { MODULE, creditLine } from '../src/credit.ts'
import { apiBase } from '../tools/api.mjs'
import { buildCatalog, changes } from '../tools/build-catalog.mjs'
import { KEY, entries, startServer } from './fixture.mjs'

let server
before(async () => (server = await startServer()))
after(() => server.close())
beforeEach(() => Object.assign(server.state, { entries: entries(), deletions: [], calls: [], fail: null }))
const build = () => buildCatalog({ base: server.base, key: KEY })
const byId = (catalog, id) => catalog.entries.find((entry) => entry.id === id)
const textOf = ({ doc }) => doc.pages?.[0].text.content ?? doc.system?.description ?? doc.description

test('every entry lands in its compendium with its credit, link and flags', async () => {
  const catalog = await build()
  assert.equal(catalog.count, 18)
  const packs = Object.fromEntries(catalog.entries.map((entry) => [entry.doc.name, entry.pack]))
  assert.deepEqual(packs, {
    'Test Blob': 'mobs', 'Test Boss': 'mobs', 'Test God': 'mobs', 'Test Pup': 'companions', 'Test Kick': 'abilities', 'Test Zap': 'abilities', 'Test Hat': 'gear', 'Test Tonic': 'gear', 'Test Folk': 'builds', 'Test Clerk': 'builds',
    'Test Pit': 'gm', 'Test Bopca': 'npcs', 'Test Street': 'codex', 'Test Sponsor': 'codex', 'Test Junk': 'tables', 'Test Weather': 'tables', 'Test Itch': 'effects', 'Test Badge': 'gm',
  })
  for (const source of entries()) {
    const entry = byId(catalog, source.id)
    const credit = entry.doc.flags[MODULE]
    assert.equal(credit.author, source.source ?? '', source.name)
    assert.equal(credit.url, source.url)
    assert.ok(textOf(entry).includes(creditLine(credit)), `${source.name} has its credit line`)
    assert.ok(textOf(entry).includes(`Text of ${source.name}.`) || source.id === 16, `${source.name} keeps its text`)
  }
})

test('the author is shown exactly as given, and safely', async () => {
  const boss = byId(await build(), 2)
  assert.equal(boss.doc.flags[MODULE].author, '"Quote" <Tag> & Co.  ')
  assert.ok(textOf(boss).includes('&quot;Quote&quot; &lt;Tag&gt; &amp; Co.'))
  assert.ok(textOf(byId(await build(), 18)).includes('No author is listed on Point Mongo'))
})

test('stat blocks, rows and trap text survive', async () => {
  const catalog = await build()
  for (const id of [1, 3, 4]) {
    const { system } = byId(catalog, id).doc
    assert.equal(system.attributes.str.value, 14)
    assert.equal(system.attacks[0].damage, '2d6+3')
  }
  assert.equal(byId(catalog, 2).doc.system.bossTier, 'Borough')
  assert.match(textOf(byId(catalog, 11)), /Covered by a rug/)
  assert.match(textOf(byId(catalog, 14)), /Motto:<\/strong> Buy more/)
  const junk = byId(catalog, 15).doc
  assert.equal(junk.formula, '1d205')
  assert.equal(junk.results.length, 205)
  assert.equal(junk.replacement, false)
  assert.deepEqual(byId(catalog, 16).doc.results.map((row) => row.range), [[1, 3], [4, 6]])
})

test("blank stats follow Point Mongo's formulas, and an author's numbers win", async () => {
  server.state.entries[0].creature = { ...server.state.entries[0].creature, dr: null, evade: null, surprise: null, healthBarSlots: null }
  server.state.entries[1].creature = { ...server.state.entries[1].creature, dr: 0, evade: 19, surprise: 8, healthBarSlots: 6 }
  const catalog = await build()
  const [blank, set] = [1, 2].map((id) => byId(catalog, id).doc.system)
  assert.deepEqual([blank.dr.armor, blank.evade.published, blank.surprise, blank.healthSlotsOverride], [3, '14', '13', null])
  assert.deepEqual([set.dr.armor, set.evade.published, set.surprise, set.healthSlotsOverride], [0, '19', '8', 6])
  assert.equal(byId(catalog, 4).doc.system.evade.published, '14')
})

test('unfinished entries are marked, not filled in', async () => {
  const catalog = await build()
  assert.deepEqual(byId(catalog, 1).doc.flags[MODULE].missing, ['Move'])
  assert.equal(byId(catalog, 2).doc.flags[MODULE].needsRestat, true)
})

test('pictures are links to Point Mongo or Foundry icons, and tokens only icons', async () => {
  for (const { doc } of (await build()).entries) {
    if (doc.pages) continue
    assert.match(doc.img, /^(icons\/|https:\/\/pointmongo\.com\/)/, doc.name)
    if (doc.prototypeToken) assert.match(doc.prototypeToken.texture.src, /^icons\//)
    for (const effect of doc.effects ?? []) assert.match(effect.img, /^icons\//)
  }
  server.state.entries[0].image = 'https://elsewhere.example/x.png'
  assert.match(byId(await build(), 1).doc.img, /^icons\//)
})

test('gear carries no loot record, so a loot box keeps its credit', async () => {
  const catalog = await build()
  assert.equal(byId(catalog, 7).doc.flags.crawlspace.data, undefined)
  assert.ok(byId(catalog, 5).doc.flags.crawlspace.data)
})

test('the same entries make the same catalog; a change, an addition and a removal are seen', async () => {
  const first = await build()
  assert.equal((await build()).version, first.version)
  server.state.entries[0].body = '<p>Corrected.</p>'
  server.state.entries.splice(4, 1)
  server.state.entries.push({ ...entries()[6], id: 99, name: 'Test Cap', slug: 'test-cap' })
  const second = await build()
  assert.notEqual(second.version, first.version)
  assert.deepEqual(changes(first, second), { added: 1, changed: 1, removed: 1 })
  const plan = planPack(second.entries.filter((entry) => entry.pack === 'abilities'), first.entries.filter((entry) => entry.pack === 'abilities').map((entry) => ({ _id: entry.doc._id, hash: entry.hash })))
  assert.deepEqual([plan.create.length, plan.replace.length, plan.remove], [0, 0, [byId(first, 5).doc._id]])
})

test('the deletions feed is honoured even while an entry is still listed', async () => {
  server.state.deletions = [{ entryId: 6 }]
  assert.equal(byId(await build(), 6), undefined)
})

test('a bad answer stops the sync instead of emptying the catalog', async () => {
  server.state.entries = []
  await assert.rejects(build(), /no entries/)
  server.state.entries = entries()
  server.state.fail = (url) => (url.searchParams.get('page') === '2' ? { status: 500 } : null)
  await assert.rejects(build(), /500/)
  server.state.fail = (url) => (url.searchParams.get('page') === '2' ? { status: 200, body: { page: 2, total: 3, totalPages: 1, items: [] } } : null)
  await assert.rejects(build(), /changed while/)
  server.state.fail = (url) => (url.pathname.endsWith('/items') ? { status: 503 } : null)
  await assert.rejects(build(), /Rows of "Test Junk"/)
  assert.throws(() => checkCatalog({ format: 1, count: 2, entries: [] }), /incomplete/)
})

test('a short "try later" is waited out, a long one stops', async () => {
  let asked = 0
  server.state.fail = () => (asked++ === 0 ? { status: 429, headers: { 'Retry-After': '1' } } : null)
  assert.equal((await build()).count, 18)
  server.state.fail = () => ({ status: 429, headers: { 'Retry-After': '3600' } })
  await assert.rejects(build(), /3600 seconds/)
})

test('the key goes only to the partner API and never into the catalog', async () => {
  const catalog = await build()
  assert.ok(!JSON.stringify(catalog).includes(KEY))
  for (const call of server.state.calls) assert.equal(call.key, call.path.startsWith('/api/') ? KEY : undefined)
  assert.throws(() => apiBase('https://example.com'), /only sent to/)
  await assert.rejects(buildCatalog({ base: server.base, key: 'wrong' }), /refused the key/)
})
