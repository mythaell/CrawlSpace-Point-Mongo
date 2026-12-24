/** Entry point: the settings, the credit on sheets, and keeping the compendiums current. */
import { MODULE, SITE } from './credit.ts'
import { registerCreditView } from './credit-view.ts'
import { update } from './update.ts'

const SIX_HOURS = 6 * 3_600_000
const t = (key: string, data: Record<string, unknown> = {}) => game.i18n.format(`CRAWLSPACE_POINT_MONGO.${key}`, data)

/** Look for changes. Asked for by hand, it also says when there are none. */
async function refresh({ byHand = false } = {}) {
  if (game.user !== game.users.activeGM) return byHand ? void ui.notifications.warn(t('OnlyActiveGM')) : undefined
  const working = byHand || !game.settings.get(MODULE, 'state').version ? ui.notifications.info(t('Updating'), { permanent: true }) : null
  try {
    const result = await update({ force: byHand })
    if (result && (result.added || result.changed || result.removed)) ui.notifications.info(t('Updated', result))
    else if (byHand) ui.notifications.info(t('Current'))
  } catch (error) {
    console.error('Point Mongo |', error)
    ui.notifications.warn(t('Failed', { reason: error.message }))
  } finally {
    if (working) ui.notifications.remove(working)
  }
}

/** Foundry opens a settings menu by making one of these and rendering it. */
class RefreshMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    await refresh({ byHand: true })
    return this
  }
}

Hooks.once('init', () => {
  game.settings.register(MODULE, 'state', { scope: 'world', config: false, type: Object, default: {} })
  game.settings.register(MODULE, 'catalog', { name: 'CRAWLSPACE_POINT_MONGO.Catalog.Name', hint: 'CRAWLSPACE_POINT_MONGO.Catalog.Hint', scope: 'world', config: true, type: String, default: `${SITE}/catalog` })
  game.settings.registerMenu(MODULE, 'refresh', { name: 'CRAWLSPACE_POINT_MONGO.Menu.Name', label: 'CRAWLSPACE_POINT_MONGO.Menu.Label', hint: 'CRAWLSPACE_POINT_MONGO.Menu.Hint', icon: 'fa-solid fa-rotate', type: RefreshMenu, restricted: true })
  game.modules.get(MODULE).api = { refresh, update }
  registerCreditView()
})

Hooks.once('ready', () => {
  void refresh()
  // A world left open for days still keeps up.
  setInterval(() => void refresh(), SIX_HOURS)
})
