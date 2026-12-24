/** Lets Node load the CrawlSpace shared rules, whose imports leave out ".ts" (they are written for a bundler). */
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier)) {
      try {
        return next(`${specifier}.ts`, context)
      } catch {
        /* not a TypeScript file: resolve it as written */
      }
    }
    return next(specifier, context)
  },
})
