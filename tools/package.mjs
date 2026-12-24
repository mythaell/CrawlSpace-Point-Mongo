/** Makes site/, what GitHub Pages serves: the module (without entries), the catalog it reads, and a page saying so. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'
import { checkCatalog } from '../src/catalog.ts'
import { MODULE, SITE, escapeHtml } from '../src/credit.ts'
import { writeCatalog } from './build-catalog.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const site = path.join(ROOT, 'site')
const catalog = checkCatalog(JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog', 'catalog.json'), 'utf8')))
if (Date.now() - Date.parse(catalog.syncedAt) > 24 * 3_600_000) throw new Error('The catalog is over a day old. Run npm run sync first.')

const manifest = { ...JSON.parse(fs.readFileSync(path.join(ROOT, 'module.json'), 'utf8')), manifest: `${SITE}/module.json`, download: `${SITE}/${MODULE}.zip` }
const text = `${JSON.stringify(manifest, null, 2)}\n`
const files = { 'module.json': Buffer.from(text), LICENSE: fs.readFileSync(path.join(ROOT, 'LICENSE')) }
for (const folder of ['dist', 'lang', 'styles'])
  for (const name of fs.readdirSync(path.join(ROOT, folder))) if (/\.(mjs|css|json)$/.test(name)) files[`${folder}/${name}`] = fs.readFileSync(path.join(ROOT, folder, name))

fs.rmSync(site, { recursive: true, force: true })
writeCatalog(path.join(site, 'catalog'), catalog)
fs.writeFileSync(path.join(site, 'module.json'), text)
fs.writeFileSync(path.join(site, `${MODULE}.zip`), zipSync(files, { level: 9 }))
fs.writeFileSync(
  path.join(site, 'index.html'),
  `<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escapeHtml(manifest.title)}</title>
<style>body{font:1rem/1.6 system-ui;max-width:40rem;margin:3rem auto;padding:0 1rem;color-scheme:light dark}code{overflow-wrap:anywhere}</style>
<h1>${escapeHtml(manifest.title)}</h1>
<p>${catalog.count} community entries from the <a href="https://pointmongo.com">Point Mongo</a> codex for the CrawlSpace system in Foundry VTT. Free. Every entry belongs to its author, and is credited to them and linked to its page on Point Mongo.</p>
<p>To install, paste this into <strong>Install Module</strong> in Foundry:<br><code>${escapeHtml(manifest.manifest)}</code></p>
<p>Last read from Point Mongo: ${catalog.syncedAt.slice(0, 10)}.</p>
</html>
`,
)
console.log(`site/ ${manifest.version}: ${catalog.count} entries; module of ${Object.keys(files).length} files`)
