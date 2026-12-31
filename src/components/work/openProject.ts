import type { EffectInstance } from '../../lib/effect'
import { prefersNoHover } from '../../lib/prefers-no-hover'
import { buildLog, type BuildTexts } from './buildLog'
import { stopTrail } from './stopTrail'
import { typedLine } from './typedLine'

/** What moves around the window of a stop during the journey: its line, its log and its trail. */
export interface OpenProject extends EffectInstance {
  /** Reads its panel, which the journey writes in `data-panel`, and how much of it is compiled. */
  show(compile: number): void
  /** Gives back its trail, if its panel is no longer ready. */
  leave(): void
  setPaused(paused: boolean): void
  /** The page has written its texts in another language. */
  refreshTexts(texts: BuildTexts): void
}

export function openProject(stop: HTMLElement, start: { texts: BuildTexts; paused: boolean }): OpenProject {
  const lineEl = stop.querySelector<HTMLElement>('[data-line]')
  const logEl = stop.querySelector<HTMLElement>('[data-log]')
  const line = lineEl && typedLine(lineEl)
  const log = logEl && buildLog(logEl)
  const trail = stopTrail(stop)
  /** A finger has no cursor to pass over the capture. */
  const saysTrail = stop.querySelector('[data-trail]') !== null && !prefersNoHover()
  let { texts, paused } = start
  let compiled = 0
  let isSeen = false

  const isReady = () => stop.dataset.panel === 'ready'

  function write() {
    trail.show(isReady() && !paused)
    log?.show(compiled, texts, saysTrail && !paused)
  }
  write()

  return {
    show(compile) {
      compiled = compile
      const isNowSeen = isReady() || stop.dataset.panel === 'shown'
      if (isNowSeen !== isSeen) {
        isSeen = isNowSeen
        if (isSeen && !paused) line?.play()
        else line?.finish()
      }
      write()
    },
    leave() {
      if (!isReady()) trail.show(false)
    },
    setPaused(next) {
      paused = next
      // Once it is whole, it is not typed again until the next time.
      if (paused) line?.finish()
      write()
    },
    refreshTexts(next) {
      texts = next
      line?.finish()
      write()
    },
    destroy() {
      line?.destroy()
      log?.destroy()
      trail.destroy()
    },
  }
}
