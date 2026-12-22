import { gsap } from 'gsap';
import type { PlayableEffectInstance } from '../../lib/effect';
import { fontsReady as documentFontsReady } from '../../lib/fonts-ready';
import { measureLines as measureRenderedLines } from '../../lib/measure-lines';
import { onEnterViewport as onEnterRealViewport } from '../../lib/on-enter-viewport';
import { isInViewport as isInRealViewport } from '../../lib/is-in-viewport';
import { onResize as onRealResize } from '../../lib/on-resize';
import { prefersReducedMotion as prefersRealReducedMotion } from '../../lib/prefers-reduced-motion';

/** A rendered line box, relative to the block's padding box. */
export interface LineRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Layout- and environment-dependent seams, replaceable in unit tests. */
export interface BlockRevealDeps {
  measureLines(el: HTMLElement): LineRect[];
  onEnterViewport(el: HTMLElement, cb: () => void): () => void;
  onResize(el: HTMLElement, cb: () => void): () => void;
  prefersReducedMotion(): boolean;
  isInViewport(el: HTMLElement): boolean;
  fontsReady(): Promise<unknown>;
}

export interface BlockRevealOptions {
  /** When the reveal starts: on viewport entry (default), or only when `play()` is called. */
  trigger?: 'enter' | 'manual';
  /** Seconds per line. */
  duration?: number;
  /** Seconds between line starts. */
  stagger?: number;
  ease?: string;
  /**
   * Milliseconds from init after which the covers count as ready for an early `play()`,
   * even if fonts are still loading (see NOTES.md).
   */
  readyTimeoutMs?: number;
  /** CSS custom property that holds the cover color. */
  coverVar?: string;
  deps?: Partial<BlockRevealDeps>;
}

/** block-reveal's instance: a `PlayableEffectInstance` that also tells whether its reveal finished. */
export interface BlockRevealInstance extends PlayableEffectInstance {
  /** True once the reveal has finished (see NOTES.md). */
  isRevealed(): boolean;
}

/** Still an `Effect` and a `PlayableEffect`: its instance is a wider `PlayableEffectInstance`. */
export type BlockReveal = (el: HTMLElement, options?: BlockRevealOptions) => BlockRevealInstance;

const COVER_ATTR = 'data-block-reveal-cover';

function createCover(line: LineRect, coverVar: string): HTMLElement {
  const cover = document.createElement('span');
  cover.setAttribute(COVER_ATTR, '');
  // Decorative only: screen readers keep reading the block's own text.
  cover.setAttribute('aria-hidden', 'true');
  Object.assign(cover.style, {
    position: 'absolute',
    top: `${line.top}px`,
    left: `${line.left}px`,
    width: `${line.width}px`,
    height: `${line.height}px`,
    // The color belongs to the section that contains the block, through a CSS token.
    backgroundColor: `var(${coverVar})`,
    // Clicks pass through to the text, so links stay usable while covered.
    pointerEvents: 'none',
    // Shrinking toward the right edge uncovers the text in reading order.
    transformOrigin: 'right center',
  });
  return cover;
}

export const blockReveal: BlockReveal = (el, options = {}) => {
  const prefersReducedMotion = options.deps?.prefersReducedMotion ?? prefersRealReducedMotion;
  const isInViewport = options.deps?.isInViewport ?? isInRealViewport;
  const manual = options.trigger === 'manual';
  // Reduced motion, or already visible at init with the default trigger (see NOTES.md):
  // the text stays fully visible; nothing is covered or listened to.
  if (prefersReducedMotion() || (!manual && isInViewport(el))) {
    return { destroy() {}, play() {}, isRevealed: () => false };
  }

  const measureLines = options.deps?.measureLines ?? measureRenderedLines;
  const onEnterViewport = options.deps?.onEnterViewport ?? onEnterRealViewport;
  const onResize = options.deps?.onResize ?? onRealResize;
  const fontsReady = options.deps?.fontsReady ?? documentFontsReady;
  const coverVar = options.coverVar ?? '--block-reveal-cover';
  const hadStyleAttribute = el.hasAttribute('style');
  const originalPosition = el.style.position;
  const changesPosition = getComputedStyle(el).position === 'static';

  if (changesPosition) {
    el.style.position = 'relative';
  }
  let covers: HTMLElement[] = [];
  const renderCovers = () => {
    covers.forEach((c) => c.remove());
    covers = measureLines(el).map((line) => createCover(line, coverVar));
    el.append(...covers);
  };
  renderCovers();

  let revealed = false;
  // Set only when the reveal animation completes, not when destroy() cuts it short.
  let finished = false;
  let reveal: gsap.core.Tween | undefined;
  // The same reveal for both triggers; never after destroy().
  const startReveal = () => {
    if (revealed || cleaned) return;
    revealed = true;
    reveal = gsap.to(covers, {
      scaleX: 0,
      // `??` per value: an explicit `undefined` must not override a default.
      duration: options.duration ?? 0.6,
      stagger: options.stagger ?? 0.08,
      ease: options.ease ?? 'power2.out',
      onComplete: () => {
        finished = true;
        cleanup();
      },
    });
  };
  // With the manual trigger, viewport entry is not listened to at all (see NOTES.md).
  const stopEnter = manual ? () => {} : onEnterViewport(el, startReveal);

  // Once the reveal has started, width changes are ignored (see NOTES.md).
  const stopResize = onResize(el, () => {
    if (!revealed) renderCovers();
  });

  let cleaned = false;
  // A play() that arrives before the covers are ready waits for them: they are ready when
  // fonts settle or when the limit passes, whichever comes first (see NOTES.md).
  let ready = false;
  let playRequested = false;
  const markReady = () => {
    if (ready) return;
    ready = true;
    clearTimeout(readyTimer);
    if (playRequested) startReveal();
  };
  const readyTimer = manual ? setTimeout(markReady, options.readyTimeoutMs ?? 800) : undefined;
  // Web fonts can change line breaks: re-measure once they are ready (see NOTES.md).
  void fontsReady()
    .then(() => {
      // A late callback must not cover a block that is revealing or already cleaned up.
      if (!revealed && !cleaned) renderCovers();
      markReady();
    })
    // If waiting for fonts fails, the covers keep their first measurement and are ready (see NOTES.md).
    .catch(markReady);

  function cleanup() {
    // Runs from onComplete and from destroy(); only the first call does anything.
    if (cleaned) return;
    cleaned = true;
    clearTimeout(readyTimer);
    // kill() stops the animation where it is, without firing onComplete.
    reveal?.kill();
    stopEnter();
    stopResize();
    covers.forEach((cover) => cover.remove());
    // Restore only what the effect changed, so other code's style changes survive.
    if (changesPosition) {
      el.style.position = originalPosition;
      if (!hadStyleAttribute && el.getAttribute('style') === '') el.removeAttribute('style');
    }
  }

  return {
    destroy: cleanup,
    isRevealed: () => finished,
    // With the default trigger, play() does nothing (see NOTES.md).
    play() {
      if (!manual) return;
      if (ready) startReveal();
      else playRequested = true;
    },
  };
};
