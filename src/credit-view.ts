/** Shows an entry's author, its page on Point Mongo and what's unfinished at the foot of every sheet, copies included. */
import { MODULE, NO_AUTHOR, pointMongoUrl, warnings, type Credit } from './credit.ts'

const t = (key: string) => game.i18n.localize(`CRAWLSPACE_POINT_MONGO.${key}`)

function footer(credit: Credit) {
  const element = document.createElement('footer')
  element.className = 'point-mongo-footer'
  const by = document.createElement('span')
  by.append(`${t('Credit')} `, Object.assign(document.createElement('strong'), { textContent: credit.author || NO_AUTHOR }))
  element.append(by)
  const url = pointMongoUrl(credit.url)
  if (url) element.append(Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', textContent: t('ViewOriginal') }))
  const notes = warnings({ missing: Array.isArray(credit.missing) ? credit.missing : [], needsRestat: credit.needsRestat === true })
  if (notes.length) element.append(Object.assign(document.createElement('em'), { textContent: notes.join(' ') }))
  return element
}

export function registerCreditView() {
  Hooks.on('renderApplicationV2', (app: any, element: HTMLElement) => {
    const credit = app.document?.flags?.[MODULE] as Credit | undefined
    if (!credit?.entryId) return
    element.querySelector('.point-mongo-footer')?.remove()
    // Below the content, not in it: sheets lay their content out in their own columns.
    const content = element.querySelector(':scope > .window-content')
    if (content) content.after(footer(credit))
    else element.append(footer(credit))
    element.classList.add('point-mongo-credited')
  })
  // A picture Point Mongo has taken down, or can't be reached for, becomes a plain icon.
  document.addEventListener(
    'error',
    (event) => {
      const image = event.target
      if (image instanceof HTMLImageElement && pointMongoUrl(image.src)) image.src = 'icons/svg/mystery-man.svg'
    },
    true,
  )
}
