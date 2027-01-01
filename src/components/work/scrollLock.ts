// Adapted from lab-efectos' demos/flip-window/scroll-lock.ts (1c3fbdb): only the path changes.
import { createOwnStyles } from '../../effects/flip-window/own-styles'

/**
 * Stops the page from scrolling, without a change of its width: the room of the scrollbar
 * that goes away is added to the padding of `body`. Returns what gives the page its own back.
 */
export function lockScroll(): () => void {
  const { documentElement: html, body } = document
  // Zoomed in with the fingers, the window is narrower than the page.
  const room = Math.max(0, window.innerWidth - html.clientWidth)
  const own = [html, body].map((el) => ({ el, hadStyle: el.hasAttribute('style'), styles: createOwnStyles(el) }))
  const [ofHtml, ofBody] = own.map(({ styles }) => styles)
  // Each axis, as the page may have written only one of them.
  ofHtml.set('overflow-x', 'hidden')
  ofHtml.set('overflow-y', 'hidden')
  if (room > 0) ofBody.set('padding-right', `${parseFloat(getComputedStyle(body).paddingRight) + room}px`)
  return () => {
    for (const { el, hadStyle, styles } of own) {
      styles.giveBack()
      if (!hadStyle && el.getAttribute('style') === '') el.removeAttribute('style')
    }
  }
}
