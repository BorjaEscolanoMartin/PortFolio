import { TEXTS } from '../../data/projectCode'
import { codeTrail } from '../../effects/code-trail/code-trail'
import type { EffectInstance } from '../../lib/effect'

/** The code under the cursor over a compiled capture. Each one has a WebGL context: it is only made while it is shown. */
export interface StopTrail extends EffectInstance {
  show(isShown: boolean): void
}

/** The lab has none: its captures share the window. */
export function stopTrail(stop: HTMLElement): StopTrail {
  const figure = stop.querySelector<HTMLElement>('[data-trail]')
  const code = figure?.querySelector<HTMLElement>('[data-code]')?.dataset.code
  let trail: EffectInstance | null = null

  function show(isShown: boolean) {
    if (!figure || !code || isShown === (trail !== null)) return
    // Only under the cursor, but for the one pass that the effect always makes when nothing moves.
    if (isShown) trail = codeTrail(figure, { code: TEXTS[code], ghostMaxPasses: 0 })
    else {
      trail?.destroy()
      trail = null
    }
    // The stop lets the pointer through; the capture takes it only now.
    figure.setAttribute('data-trail', isShown ? 'on' : '')
  }

  return { show, destroy: () => show(false) }
}
