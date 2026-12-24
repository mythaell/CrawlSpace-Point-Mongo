/**
 * npm run sync         read Point Mongo and rewrite catalog/
 * npm run sync:daily   stay running, and do it again once the catalog is a day old
 *
 * The key is POINT_MONGO_API_KEY, from the environment or from "CrawlSpace Keys/point-mongo.env" beside this folder. It is
 * kept out of this folder on purpose: Foundry serves module folders over the web.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { apiBase } from './api.mjs'
import { buildCatalog, changes, readJson, writeCatalog } from './build-catalog.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const folder = process.env.POINT_MONGO_CATALOG ?? path.join(root, 'catalog')
const keyFile = path.resolve(root, '..', 'CrawlSpace Keys', 'point-mongo.env')
if (!process.env.POINT_MONGO_API_KEY && fs.existsSync(keyFile)) process.loadEnvFile(keyFile)
const key = process.env.POINT_MONGO_API_KEY?.trim()
if (!key) {
  console.error(`No key. Put this line in ${keyFile}, with your partner key:\nPOINT_MONGO_API_KEY=...`)
  process.exit(1)
}
const base = apiBase(process.env.POINT_MONGO_TEST_SERVER)

async function sync() {
  const before = readJson(path.join(folder, 'catalog.json'))
  const catalog = await buildCatalog({ base, key, log: console.log })
  writeCatalog(folder, catalog)
  const { added, changed, removed } = changes(before, catalog)
  const packs = {}
  for (const entry of catalog.entries) packs[entry.pack] = (packs[entry.pack] ?? 0) + 1
  console.log(`${catalog.count} entries: ${added} new, ${changed} changed, ${removed} removed. ${Object.entries(packs).map(([pack, count]) => `${pack} ${count}`).join(', ')}`)
}

const HOUR = 3_600_000
const age = () => Date.now() - Date.parse(readJson(path.join(folder, 'head.json'))?.syncedAt ?? 0)

if (!process.argv.includes('--daily')) {
  await sync().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
} else {
  // Looked at hourly, so a failed sync is tried again an hour later and a sleeping computer catches up.
  for (;;) {
    if (!(age() < 24 * HOUR)) await sync().catch((error) => console.error(`${new Date().toISOString()} ${error.message}`))
    await new Promise((resolve) => setTimeout(resolve, HOUR))
  }
}
