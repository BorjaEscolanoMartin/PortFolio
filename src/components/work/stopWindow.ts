// Adapted from lab-efectos' demos/scroll-tour/stop-window.ts (1c3fbdb): here the window and its
// captures are made apart, as preparing a capture is heavy work for the first moments of the page.
import { TEXTS } from '../../data/projectCode'
import { compile } from '../../effects/compile/compile'
import { flipWindow } from '../../effects/flip-window/flip-window'
import type { TourValues } from '../../effects/scroll-tour/tour-position'
import type { CompileEffectInstance, EffectInstance } from '../../lib/effect'

/** The part of `zoom` in which the code covers the captures. */
const COVER_START = 0.55
const COVER_END = 0.95

/** The characters of the captures that share a window, in CSS pixels: with the effect's 11, the shape of ones that small is lost. */
const SHARED_FONT_SIZE = 9
/** How much later each of them starts, as a share of the progress. */
const DELAY = 0.15

const unit = (value: number) => Math.min(1, Math.max(0, value))

/** The captures of a stop with the code of each one, and the size of its characters. */
export function capturesOf(stop: HTMLElement) {
  return [...stop.querySelectorAll<HTMLElement>('[data-code]')].map((shot, _, { length }) => ({
    shot,
    options: { code: TEXTS[shot.dataset.code!], fontSize: length > 1 ? SHARED_FONT_SIZE : undefined },
  }))
}

/** The large window of a stop, which the journey moves. */
export interface StopWindow extends EffectInstance {
  show(values: TourValues): void
  /** Makes its captures ready to compile, where the stop is; until then they are seen as they are. */
  prepare(): void
}

/** Joins the window of a stop with the journey: it comes out of its small one, with its captures compiling inside. */
export function stopWindow(stop: HTMLElement, small: HTMLElement): StopWindow {
  const flip = flipWindow(stop.querySelector<HTMLElement>('[data-window]')!, { from: () => small })
  let shots: CompileEffectInstance[] | null = null
  let last: Pick<TourValues, 'zoom' | 'compile'> = { zoom: 0, compile: 0 }

  function showCaptures() {
    if (!shots) return
    /** The progress with which the last capture ends too. */
    const total = 1 + DELAY * (shots.length - 1)
    const cover = unit((last.zoom - COVER_START) / (COVER_END - COVER_START))
    for (const [i, shot] of shots.entries()) {
      shot.setCover(cover)
      // To the end itself: the sums can leave the last one a hair short of it.
      shot.setProgress(last.compile === 1 ? 1 : last.compile * total - DELAY * i)
    }
  }

  return {
    show(values) {
      last = values
      flip.setProgress(values.zoom)
      showCaptures()
    },
    prepare() {
      if (shots) return
      shots = capturesOf(stop).map(({ shot, options }) => compile(shot, options))
      showCaptures()
    },
    destroy() {
      for (const shot of shots ?? []) shot.destroy()
      flip.destroy()
    },
  }
}
