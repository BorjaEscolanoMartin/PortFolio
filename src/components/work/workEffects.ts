// The work chapter's effects, wired as in lab-efectos' scroll-tour demo (demos/scroll-tour/main.ts
// at 1c3fbdb); for now, the constellation. useWorkEffects.js loads this module with a dynamic
// import(), so GSAP stays out of the initial bundle.
import { constellation } from '../../effects/constellation/constellation';
import { isInViewport } from '../../lib/is-in-viewport';
import { onEnterVisible } from '../../lib/on-enter-visible';

export interface WorkEffectsOptions {
  /** "Pausar animaciones" at start. */
  paused: boolean;
}

export interface WorkEffects {
  /** Pauses or resumes the constellation; the same state again does nothing. */
  setPaused(paused: boolean): void;
  /** The page has written its texts in another language: what was measured from them is made again. */
  refreshTexts(): void;
  destroy(): void;
}

export function startWorkEffects(root: HTMLElement, options: WorkEffectsOptions): WorkEffects {
  const constellationEl = root.querySelector<HTMLElement>('[data-constellation]')!;
  const word = root.querySelector<HTMLElement>('[data-word]') ?? undefined;
  let paused = options.paused;
  let destroyed = false;
  /** The entry has been seen, or has been given up: a new constellation must not play it. */
  let entered = false;

  function startStars() {
    entered ||= paused || isInViewport(constellationEl);
    const stars = constellation(constellationEl, {
      background: word,
      deps: {
        // For the effect, a root in view has no entry. If it is not, the ring of the main stack
        // stops at the observer's first report.
        isInViewport: () => entered,
        onEnterVisible: (el, cb) =>
          onEnterVisible(el, () => {
            entered = true;
            cb();
          }),
      },
    });
    if (paused) stars.pause();
    return stars;
  }
  let stars = startStars();

  return {
    setPaused(next) {
      if (destroyed || next === paused) return;
      paused = next;
      if (paused) {
        // Pausing ends the entry, even one that nobody has seen.
        entered = true;
        stars.pause();
      } else stars.resume();
    },
    refreshTexts() {
      if (destroyed) return;
      // The effect only draws its lines again when the size of its root changes, and a text can
      // move the stars without changing it.
      stars.destroy();
      stars = startStars();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stars.destroy();
    },
  };
}
