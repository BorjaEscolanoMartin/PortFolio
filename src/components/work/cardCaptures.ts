// Adapted from lab-efectos' demos/scroll-tour/card-captures.ts (1c3fbdb).
import { compile } from '../../effects/compile/compile'
import type { EffectInstance } from '../../lib/effect'
import { capturesOf } from './stopWindow'

/** The captures already compiled in flow: each one does it once, also if the journey comes in between. */
const compiled = new WeakSet<HTMLElement>()

/** The captures in flow: each one compiles on its own when it comes into view. */
export interface CardCaptures extends EffectInstance {
  /** Leaves them all compiled. */
  pause(): void
}

export function cardCaptures(stops: HTMLElement[]): CardCaptures {
  const shots = stops
    .flatMap(capturesOf)
    .filter(({ shot }) => !compiled.has(shot))
    .map(({ shot, options }) => compile(shot, { ...options, trigger: 'enter', onCompiled: () => compiled.add(shot) }))

  return {
    pause() {
      for (const shot of shots) shot.pause()
    },
    destroy() {
      for (const shot of shots) shot.destroy()
    },
  }
}
