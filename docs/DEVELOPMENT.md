# Development

## How it fits together

1. `.github/workflows/daily.yml` runs once a day, and on every push. It reads the Point Mongo partner API, converts the
   entries and puts the module and its catalog on GitHub Pages. If Point Mongo's answer is broken or incomplete, or a
   test fails, the site stays as it was.
2. The module (`src/`) compares that catalog with the world's compendiums and updates them.

The job needs the partner key as the repository secret `POINT_MONGO_API_KEY`, and Pages set to "GitHub Actions". GitHub
pauses scheduled jobs in a public repository that has had no commits for 60 days; it can be turned back on in the
Actions tab.

## Work on it

Have [CrawlSpace-Foundry-VTT](https://github.com/mythaell/CrawlSpace-Foundry-VTT) in a folder named
`CrawlSpace Foundry VTT` beside this one: the converters are its own. Then `npm install`.

| Command | What it does |
| --- | --- |
| `npm test` | Tests, with invented entries and a stand-in server, never the real API |
| `npm run typecheck` | Type check |
| `npm run build` | Builds the module into `dist/` |
| `npm run sync` | Makes the catalog in `catalog/` (needs a partner key) |
| `npm run site` | Makes `site/`, what the job publishes |

The key is read from the environment, or from `CrawlSpace Keys/point-mongo.env` beside this folder
(`POINT_MONGO_API_KEY=...`). Never put it in this folder: Foundry serves module folders over the web.

To try a local catalog in Foundry, set the module's **Catalog address** to `modules/crawlspace-point-mongo/catalog`.

To release a new version of the module, raise the version in `module.json`, `package.json` and `package-lock.json`, and
push.

## Rules

- Free and public, as Point Mongo's contributors agreed to.
- No entry text in git: a withdrawn entry must not live on in the history.
- No AI-made text, numbers or pictures in entries. What an author left out is marked as not written yet.
- Each author's credit exactly as Point Mongo gives it, kept on every copy.
- Pictures are linked, never copied. Tokens use Foundry's icons, because Point Mongo's server doesn't let a map canvas
  load its pictures.

The field mapping in `src/mapper` came from the CrawlSpace app.
