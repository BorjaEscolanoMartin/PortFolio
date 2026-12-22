import type { PausableEffect } from '../../lib/effect';
import { pausableTimeout, type PausableTimeout } from '../../lib/pausable-timeout';
import { fontsReady as documentFontsReady } from '../../lib/fonts-ready';
import { isInViewport as isRealInViewport } from '../../lib/is-in-viewport';
import { minHeightBoxHeight } from '../../lib/min-height-box';
import { onResize as onRealResize } from '../../lib/on-resize';
import { onViewportChange as onRealViewportChange } from '../../lib/on-viewport-change';
import {
  isPageVisible as isRealPageVisible,
  onVisibilityChange as onRealVisibilityChange,
} from '../../lib/on-visibility-change';
import { prefersReducedMotion as prefersRealReducedMotion } from '../../lib/prefers-reduced-motion';
import './word-rotate.css';

/** Environment-dependent seams, replaceable in unit tests. */
export interface WordRotateDeps {
  prefersReducedMotion(): boolean;
  isInViewport(el: HTMLElement): boolean;
  onViewportChange(el: HTMLElement, cb: (inViewport: boolean) => void): () => void;
  isPageVisible(): boolean;
  onVisibilityChange(cb: (visible: boolean) => void): () => void;
  /** The line's height in the box `min-height` applies to (see NOTES.md). */
  measureHeight(el: HTMLElement): number;
  /** Calls back when the line's content width changes. */
  onResize(el: HTMLElement, cb: () => void): () => void;
  /** Resolves when the document's fonts have finished loading. */
  fontsReady(): Promise<unknown>;
}

export interface WordRotateOptions {
  /** Words to rotate, received as data: the effect neither chooses nor translates them. */
  words?: string[];
  /** Milliseconds per erased letter. */
  eraseMs?: number;
  /** Milliseconds between the last erased letter and the first typed one. */
  gapMs?: number;
  /** Milliseconds per typed letter. */
  typeMs?: number;
  /** Milliseconds the complete word stays before it is erased. */
  holdMs?: number;
  deps?: Partial<WordRotateDeps>;
}

const WORD_SELECTOR = '[data-word-rotate-word]';
const CURSOR_SELECTOR = '[data-word-rotate-cursor]';
/** Set on the cursor only during the hold: word-rotate.css makes it blink. */
const BLINK_ATTR = 'data-word-rotate-blink';

/** An instance with nothing to stop, pause or resume. */
function inertInstance() {
  return { destroy() {}, pause() {}, resume() {} };
}

const DEFAULT_ERASE_MS = 35;
const DEFAULT_GAP_MS = 150;
const DEFAULT_TYPE_MS = 55;
const DEFAULT_HOLD_MS = 1600;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** How words are compared: outer spaces removed, repeated spaces joined; case counts. */
function normalizeSpaces(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** User-perceived letters: a decomposed accent stays with its base letter (see NOTES.md). */
function graphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

export const wordRotate: PausableEffect<WordRotateOptions> = (el, options = {}) => {
  const wordEl = el.querySelector<HTMLElement>(WORD_SELECTOR);
  const cursorEl = el.querySelector<HTMLElement>(CURSOR_SELECTOR);
  // Missing markup (see NOTES.md): the line stays as the HTML wrote it.
  if (!wordEl || !cursorEl) return inertInstance();

  const htmlWord = wordEl.textContent ?? '';
  const received = options.words ?? [];
  // The HTML word is always the first of the loop, and only once per lap.
  const words = [htmlWord, ...received.filter((word) => normalizeSpaces(word) !== normalizeSpaces(htmlWord))];
  // Fewer than two words: nothing to rotate, the line stays as the HTML wrote it.
  if (words.length < 2) return inertInstance();

  // Read once, at init (see NOTES.md): the first word stays fixed and the cursor steady.
  const prefersReducedMotion = options.deps?.prefersReducedMotion ?? prefersRealReducedMotion;
  if (prefersReducedMotion()) return inertInstance();

  const isInViewport = options.deps?.isInViewport ?? isRealInViewport;
  const onViewportChange = options.deps?.onViewportChange ?? onRealViewportChange;
  const isPageVisible = options.deps?.isPageVisible ?? isRealPageVisible;
  const onVisibilityChange = options.deps?.onVisibilityChange ?? onRealVisibilityChange;
  const measureHeight = options.deps?.measureHeight ?? minHeightBoxHeight;
  const onResize = options.deps?.onResize ?? onRealResize;
  const fontsReady = options.deps?.fontsReady ?? documentFontsReady;
  const {
    eraseMs = DEFAULT_ERASE_MS,
    gapMs = DEFAULT_GAP_MS,
    typeMs = DEFAULT_TYPE_MS,
    holdMs = DEFAULT_HOLD_MS,
  } = options;

  let index = 0;
  let letters = graphemes(words[index]);
  let shown = letters.length;
  /** The step waiting to run next: the only timer the effect has at any moment. */
  let timer: PausableTimeout;
  let holding = true;
  // Three separate conditions (see NOTES.md): it animates only when all three allow it.
  let paused = false;
  let destroyed = false;
  let inViewport = isInViewport(el);
  let pageVisible = isPageVisible();
  const running = () => !paused && inViewport && pageVisible;

  const render = () => {
    wordEl.textContent = letters.slice(0, shown).join('');
  };

  // The cursor blinks only during a hold that is running; stopped, it stays steady.
  const updateBlink = () => {
    cursorEl.toggleAttribute(BLINK_ATTR, holding && running());
  };

  /**
   * Reserves the tallest line any word of the loop makes, at the current width, so the
   * line never jumps. Measured without the reservation, so it can also shrink. Synchronous:
   * the words swapped in to measure are never painted.
   */
  const hadStyleAttribute = el.hasAttribute('style');
  const originalMinHeight = el.style.minHeight;
  const reserveHeight = () => {
    const shownText = wordEl.textContent;
    el.style.minHeight = originalMinHeight;
    let tallest = 0;
    for (const word of words) {
      wordEl.textContent = word;
      tallest = Math.max(tallest, measureHeight(el));
    }
    wordEl.textContent = shownText;
    // Up to the next 0.01 px (see NOTES.md): CSSOM keeps 6 significant digits, so the exact
    // value could be cut below the tallest line; this overshoot is under one layout unit.
    el.style.minHeight = `${Math.ceil(tallest * 100) / 100}px`;
  };

  /** Applies the conditions: the pending step keeps its remaining time while stopped. */
  const sync = () => {
    if (destroyed) return;
    if (running()) timer.resume();
    else timer.pause();
    updateBlink();
  };

  // Each step changes the text when it runs, then waits before the next one (see NOTES.md).
  const erase = () => {
    shown -= 1;
    render();
    holding = false;
    updateBlink();
    timer = pausableTimeout(shown === 0 ? typeNext : erase, shown === 0 ? gapMs : eraseMs);
  };

  const type = () => {
    shown += 1;
    render();
    holding = shown === letters.length;
    updateBlink();
    timer = pausableTimeout(holding ? erase : type, holding ? holdMs : typeMs);
  };

  const typeNext = () => {
    index = (index + 1) % words.length;
    letters = graphemes(words[index]);
    type();
  };

  // The HTML already shows the first word: the loop starts with its hold.
  reserveHeight();
  timer = pausableTimeout(erase, holdMs);
  sync();
  const stopViewport = onViewportChange(el, (value) => {
    inViewport = value;
    sync();
  });
  const stopVisibility = onVisibilityChange((value) => {
    pageVisible = value;
    sync();
  });
  // A new width can change how many lines each word takes.
  const stopResize = onResize(el, reserveHeight);
  // The final font can change how many lines each word takes. If waiting for the fonts
  // fails, the first reservation stays and the error is ignored (see NOTES.md).
  fontsReady()
    .then(() => {
      if (!destroyed) reserveHeight();
    })
    .catch(() => {});

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      timer.cancel();
      stopViewport();
      stopVisibility();
      stopResize();
      // Back to the HTML: its word, and a cursor without the blink.
      wordEl.textContent = htmlWord;
      cursorEl.removeAttribute(BLINK_ATTR);
      // Restore only what the effect changed, so other code's style changes survive.
      el.style.minHeight = originalMinHeight;
      if (!hadStyleAttribute && el.getAttribute('style') === '') el.removeAttribute('style');
    },
    pause() {
      paused = true;
      sync();
    },
    resume() {
      paused = false;
      sync();
    },
  };
};
