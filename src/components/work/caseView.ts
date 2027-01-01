// Adapted from lab-efectos' demos/flip-window/case-view.ts (1c3fbdb). Here the URL says when the case opens
// and closes (useCaseRoute.js), and CaseDialog.jsx has the keys, the focus and the scroll of the page, as it
// also works without this module: what is left is the movement.
import { gsap } from 'gsap'
import { flipWindow } from '../../effects/flip-window/flip-window'
import type { EffectInstance } from '../../lib/effect'
import { prefersReducedMotion } from '../../lib/prefers-reduced-motion'

/** How the case comes out and goes back. */
const EASE = 'power3.inOut'
const DURATION_MS = 500

export interface CaseViewOptions {
  /** The window that the case comes out of and goes back to. Asked for on opening and on closing. */
  from: () => HTMLElement | null
  onOpened: () => void
  /** The way back has ended, or there was none. */
  onClosed: () => void
}

export interface CaseView extends EffectInstance {
  /** With the dialog already shown. Halfway back, it comes out again from where it is. */
  open(): void
  close(): void
  /** The dialog has gone on its own: nothing stays halfway. */
  drop(): void
}

/** The case of a dialog as large as the screen: what grows is the window in it. */
export function caseView(root: HTMLElement, { from, onOpened, onClosed }: CaseViewOptions): CaseView {
  const curve = gsap.parseEase(EASE)
  // Read once, as the effect does.
  const isReduced = prefersReducedMotion()
  /** The progress of the window, which the effect does not tell: it goes at the same constant pace. */
  const at = { progress: 0 }
  let pace: gsap.core.Tween | null = null
  /** On its way back: where the case was scrolled, and what the window had gone of its way. */
  let rise: { top: number; share: number } | null = null

  /** Follows the window to one end; on its way back, the case goes up with it. */
  function follow(end: 0 | 1) {
    pace?.kill()
    pace = gsap.to(at, {
      progress: end,
      duration: (Math.abs(end - at.progress) * DURATION_MS) / 1000,
      ease: 'none',
      onUpdate() {
        // Fading in its place, it does not arrive anywhere: it is left as it is.
        if (rise && root.style.transform) root.scrollTop = (rise.top * curve(at.progress)) / rise.share
      },
    })
  }

  function stop() {
    pace?.kill()
    at.progress = 0
    rise = null
  }

  const flip = flipWindow(root, {
    from,
    ease: EASE,
    durationMs: DURATION_MS,
    trailCount: 0,
    onOpened,
    onClosed: () => {
      stop()
      onClosed()
    },
  })

  return {
    open() {
      if (root.dataset.state === 'closed') root.scrollTop = 0
      rise = null
      flip.open()
      follow(1)
    },
    close() {
      flip.close()
      // Called off before it began to come out: there is no way back, nor a notice of its end.
      if (root.dataset.state === 'closed') {
        stop()
        onClosed()
      } else if (isReduced) root.scrollTop = 0
      else if (!rise) {
        rise = { top: root.scrollTop, share: curve(at.progress) }
        follow(0)
      }
    },
    drop() {
      stop()
      flip.setProgress(0)
    },
    destroy() {
      stop()
      flip.destroy()
    },
  }
}
