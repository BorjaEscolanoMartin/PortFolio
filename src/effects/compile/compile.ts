import { gsap } from 'gsap';
import type { CompileEffect, CompileEffectInstance } from '../../lib/effect';
import { onImageShown } from '../../lib/image-shown';
import { isInViewport } from '../../lib/is-in-viewport';
import { loadFont } from '../../lib/load-font';
import { onEnterVisible } from '../../lib/on-enter-visible';
import { onSizeChange } from '../../lib/on-size-change';
import { onViewportChange } from '../../lib/on-viewport-change';
import { prefersReducedMotion as prefersRealReducedMotion } from '../../lib/prefers-reduced-motion';
import { blockColors } from './block-colors';
import { createCodeCanvas, type CodeCanvasDeps } from './code-canvas';
import { readPixels } from './read-pixels';
import { pageRenderer } from './shared-renderer';
import { analysisQueue } from './step-queue';

/** Collaborators the effect can receive, so unit tests control them. */
export interface CompileDeps extends CodeCanvasDeps {
  /** Calls back once, when enough of the element is seen; returns a stop function. */
  onEnterVisible(el: HTMLElement, cb: () => void): () => void;
  /** Whether the user asks for reduced motion. */
  prefersReducedMotion(): boolean;
}

export interface CompileOptions {
  /** The code text of the layer. The effect does not know its content. */
  code: string;
  /** Who moves the effect: the page (`manual`), or itself, once, when the capture comes into view (`enter`). Default `manual`. */
  trigger?: 'manual' | 'enter';
  /** Color of the characters, the flash and the blocks as they start (CSS). Default `#a3e635`. */
  accentColor?: string;
  /** Color behind the characters (CSS). Default `#0b0d09`. If the page rounds the capture, its container has to have this color too. */
  backgroundColor?: string;
  /** Character size, in CSS pixels. Default 11. */
  fontSize?: number;
  /** Font family of the characters (CSS). Default `'JetBrains Mono', monospace`. */
  fontFamily?: string;
  /** How long the compilation lasts in `enter` mode, in milliseconds. Default 1600. */
  durationMs?: number;
  /** Called each time the progress reaches 1 from a lower value. */
  onCompiled?: () => void;
  deps?: Partial<CompileDeps>;
}

/** Name of the variable with the progress, from 0 to 1, that the page draws its bar with. */
const PROGRESS_PROPERTY = '--compile-progress';
/** Slack for float noise: 0.29 × 100 is 28.999… */
const PERCENT_EPSILON = 1e-6;

/** What `data-state` says at a progress and a cover; null, without the attribute. */
function stateOf(progress: number, cover: number): 'code' | 'compiling' | 'compiled' | null {
  if (progress === 1) return 'compiled';
  if (cover === 0) return null;
  return progress === 0 ? 'code' : 'compiling';
}

/** The whole part of the progress as a percentage, which is 100 only at the end. */
function percentOf(progress: number): number {
  return progress === 1 ? 100 : Math.min(99, Math.floor(progress * 100 + PERCENT_EPSILON));
}

/** The value within 0 and 1, or null if it is not a number. */
function unit(value: unknown): number | null {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  return Math.min(1, Math.max(0, value));
}

/** The log's number: writes it in the text node that has it, or, with null, gives back the page's own. */
function percentWriter(el: HTMLElement): (percent: number | null) => void {
  const log = el.querySelector('[data-compile-percent]');
  const walker = log && document.createTreeWalker(log, NodeFilter.SHOW_TEXT);
  let node = walker?.nextNode();
  while (node && !/\d/.test(node.nodeValue!)) node = walker!.nextNode();
  if (!node) return () => {};
  const number = node;
  /** The page's own text, and the effect's while it has one there. */
  let own = '';
  let written: string | null = null;
  return (percent) => {
    // What the effect did not write is the page's, also if it has changed it meanwhile.
    if (number.nodeValue !== written) own = number.nodeValue!;
    written = percent === null ? null : own.replace(/\d+/, String(percent));
    // The same node, so a page that renders it (React) still finds it.
    number.nodeValue = written ?? own;
  };
}

function measureRealAdvance(font: string): number {
  const context = document.createElement('canvas').getContext('2d')!;
  context.font = font;
  return context.measureText('0').width;
}

/** What the effect uses unless a test says otherwise. */
const REAL_DEPS: CompileDeps = {
  prefersReducedMotion: prefersRealReducedMotion,
  onEnterVisible,
  onImageShown,
  loadFont,
  measureAdvance: measureRealAdvance,
  onViewportChange,
  onSizeChange,
  requestFrame: (cb) => requestAnimationFrame(cb),
  cancelFrame: (id) => cancelAnimationFrame(id),
  readPixels,
  blockColors,
  renderer: pageRenderer,
  queue: analysisQueue,
};

/** An instance with nothing to change. */
function inertInstance(): CompileEffectInstance {
  return { destroy() {}, pause() {}, resume() {}, setProgress() {}, setCover() {} };
}

export const compile: CompileEffect<CompileOptions> = (el, options) => {
  const shot = el.querySelector<HTMLElement>('[data-compile-shot]');
  const images = shot?.querySelectorAll('img');
  // Exactly one image: with none or several there is no single capture to compile.
  if (!shot || images?.length !== 1) return inertInstance();

  const image = images[0];
  const deps: CompileDeps = { ...REAL_DEPS, ...options?.deps };
  const {
    code = '',
    trigger = 'manual',
    accentColor = '#a3e635',
    backgroundColor = '#0b0d09',
    fontSize = 11,
    fontFamily = "'JetBrains Mono', monospace",
    durationMs = 1600,
    onCompiled,
  } = options ?? {};
  const isEnter = trigger === 'enter';
  const writePercent = percentWriter(el);
  const hadStyle = el.hasAttribute('style');
  let progress = 0;
  // In `enter` mode it waits in code.
  let cover = isEnter ? 1 : 0;

  /** Leaves the page's own log, without a state. */
  function hide() {
    el.removeAttribute('data-state');
    el.style.removeProperty(PROGRESS_PROPERTY);
    writePercent(null);
  }

  /** Puts the current state on the page. */
  function show() {
    const state = stateOf(progress, cover);
    if (state === null) {
      hide();
      return;
    }
    el.setAttribute('data-state', state);
    el.style.setProperty(PROGRESS_PROPERTY, String(progress));
    writePercent(percentOf(progress));
  }

  let isDestroyed = false;
  /** A `destroy()` that stops the effect and takes away what it put on the page, once. */
  const destroyWith = (stop: () => void) => () => {
    if (isDestroyed) return;
    isDestroyed = true;
    stop();
    hide();
    if (!hadStyle && el.getAttribute('style') === '') el.removeAttribute('style');
  };

  // Compiled from the start, without a canvas: with reduced motion, read once at init, or if any
  // part of a capture that would compile by itself may already be seen.
  if (deps.prefersReducedMotion() || (isEnter && isInViewport(image))) {
    progress = 1;
    show();
    // Once the page has the instance.
    queueMicrotask(() => {
      if (!isDestroyed) onCompiled?.();
    });
    return { ...inertInstance(), destroy: destroyWith(() => {}) };
  }

  const style = { code, accentColor, backgroundColor, fontSize, fontFamily };
  if (isEnter) return compileOnEnter();

  const canvas = createCodeCanvas(shot, image, style, deps, () => {});
  return {
    destroy: destroyWith(canvas.destroy),
    pause() {},
    resume() {},
    setProgress(value) {
      const next = unit(value);
      if (next === null || isDestroyed) return;
      const reached = next === 1 && progress < 1;
      progress = next;
      show();
      canvas.show(progress, cover);
      if (reached) onCompiled?.();
    },
    setCover(value) {
      const next = unit(value);
      if (next === null || isDestroyed) return;
      cover = next;
      show();
      canvas.show(progress, cover);
    },
  };

  /** Waits in code, and compiles once when the capture comes into view. */
  function compileOnEnter(): CompileEffectInstance {
    /** The compilation, once it has started. */
    let run: gsap.core.Tween | null = null;
    /** Compiled or destroyed: nothing else happens. */
    let isOver = false;
    const canvas = createCodeCanvas(shot!, image, style, deps, () => {
      // Nothing to animate. Halfway, the log finishes its way.
      if (!run) finish();
    });

    function move(next: number) {
      // A tween that was killed still updates if its progress is set.
      if (isOver) return;
      progress = next;
      show();
      canvas.show(progress, cover);
    }

    const stops = [
      // Seen before its code covers it: too late to start from the code.
      deps.onViewportChange(image, (isSeen) => {
        if (isSeen && !run && !canvas.covers()) finish();
      }, '0px'),
      deps.onEnterVisible(image, () => {
        // This notice and the one above arrive in any order, and one may still come after its stop.
        if (isOver) return;
        if (!canvas.covers()) {
          finish();
          return;
        }
        const at = { progress: 0 };
        run = gsap.to(at, { progress: 1, duration: durationMs / 1000, ease: 'power2.inOut', onUpdate: () => move(at.progress), onComplete: finish });
      }),
    ];

    /** Nothing else moves; false if it was over already. */
    function end(): boolean {
      if (isOver) return false;
      isOver = true;
      for (const stop of stops) stop();
      run?.kill();
      return true;
    }

    /** Leaves the capture compiled, from wherever it is, and tells it once. */
    function finish() {
      if (!end()) return;
      // Its layer will not be needed again.
      canvas.remove();
      progress = 1;
      show();
      onCompiled?.();
    }

    move(0);
    return {
      ...inertInstance(),
      destroy: destroyWith(() => {
        end();
        canvas.destroy();
      }),
      pause: finish,
    };
  }
};
