import { gsap } from 'gsap';
import type { TourEffect } from '../../lib/effect';
import { matchesMedia, onMediaChange } from '../../lib/on-media-change';
import { prefersReducedMotion } from '../../lib/prefers-reduced-motion';
import { followBlocks, type FlowBlocks, showBlock, showEnd } from './flow-blocks';
import { createMover, type TourMover } from './tour-mover';
import { coveredAt, momentAt, panelAt, positionAt, progressAt, REST, screensOf, type TourMoment, type TourPanel, type TourPhase, type TourShape, type TourValues, valuesAt } from './tour-position';
import { followScroll, type TourScroll } from './tour-scroll';

export type TourMode = 'tour' | 'flow';

/** What the page can change of the effect. */
export interface ScrollTourOptions {
  /** Screens of scroll that each stop takes. Default 1.5. */
  screensPerStop?: number;
  /** Screens of scroll with the scene free, before the first stop and after the last one. Default 0.5 each. */
  screensBefore?: number;
  screensAfter?: number;
  /** The smallest screen with the pinned journey, in pixels. Default 1024 × 600. */
  minWidth?: number;
  minHeight?: number;
  /** Whether the page goes on its own to the rest of a stop when it stops near it. Default true. */
  magnet?: boolean;
  /** The part of a stop where it does, from 0 to 1. Default from 0.44 to 0.87. */
  magnetStart?: number;
  magnetEnd?: number;
  /** How the scene is with a window all the way out. Default 1.08 and 0.06. */
  sceneScale?: number;
  sceneOpacity?: number;
  /** Called at the start and each time the mode changes. */
  onMode?: (mode: TourMode) => void;
  /** Called with a stop, the first one being 0, and its values each time they change. */
  onStop?: (stop: number, values: TourValues) => void;
  /** Called each time the phase or the current stop changes; there is none in `before` nor in `after`. */
  onPhase?: (phase: TourPhase, stop: number | null) => void;
}

const sceneEase = gsap.parseEase('power2.inOut');

/** Moves the scene away as a window comes out, from 0 to 1; at 0 it only has the styles of the page. */
function recede(scene: HTMLElement, zoom: number, { scale, opacity }: { scale: number; opacity: number }, page: { transform: string; opacity: string }) {
  const { style } = scene;
  if (zoom === 0) {
    Object.assign(style, page);
    // Without the empty attribute, which was not there at the start.
    if (style.length === 0) scene.removeAttribute('style');
    return;
  }
  const eased = sceneEase(zoom);
  style.transform = `scale(${1 + (scale - 1) * eased})`;
  style.opacity = String(1 + (opacity - 1) * eased);
}

/** What the effect shows of a position, to change only what is different in the next one. */
interface Shown extends TourMoment {
  values: TourValues[];
  panels: TourPanel[];
  /** How much of each stop has been covered, from 0 to 1. */
  covered: number[];
  /** Of the current stop. */
  zoom: number;
}

/** The stop where a button takes to; none if it does not say a number. */
const stopOf = (button: Element) => Number(button.getAttribute('data-tour-go') || NaN);

const isSame = (a: TourValues, b: TourValues) => a.lit === b.lit && a.zoom === b.zoom && a.compile === b.compile && a.passed === b.passed;

export const scrollTour: TourEffect<ScrollTourOptions> = (root, options = {}) => {
  const stage = root.querySelector('[data-tour-stage]');
  const scene = root.querySelector<HTMLElement>('[data-tour-scene]');
  /** The page's own, which stays. */
  const isSceneInert = scene?.hasAttribute('inert') ?? false;
  const pageStyles = { transform: scene?.style.transform ?? '', opacity: scene?.style.opacity ?? '' };
  const stops = [...root.querySelectorAll<HTMLElement>('[data-tour-stop]')];
  if (!stage || stops.length === 0) return { destroy() {}, goTo() {}, goToEnd() {} };

  const { screensPerStop = 1.5, screensBefore = 0.5, screensAfter = 0.5, minWidth = 1024, minHeight = 600, magnet = true, magnetStart = 0.44, magnetEnd = 0.87, sceneScale = 1.08, sceneOpacity = 0.06 } = options;
  const shape: TourShape = { stops: stops.length, screensPerStop, screensBefore, screensAfter };
  const tourQuery = `(min-width: ${minWidth}px) and (min-height: ${minHeight}px)`;
  const away = { scale: sceneScale, opacity: sceneOpacity };
  const veil = root.querySelector<HTMLElement>('[data-tour-veil]');
  const buttons = [...root.querySelectorAll<HTMLElement>('[data-tour-go]')];
  const blocks = scene ? [scene, ...stops] : stops;

  const listening = new AbortController();
  /** Also within a notice, where the page can do it: nothing goes on after it. */
  const isDestroyed = () => listening.signal.aborted;

  /** What is running in each mode. */
  let scroll: TourScroll | null = null;
  let mover: TourMover | null = null;
  let flow: FlowBlocks | null = null;
  /** What is on the page during the journey. */
  let last: Shown | null = null;

  /** Everything that depends on a position. */
  function momentOf(position: number): Shown {
    const values = stops.map((_, i) => valuesAt(position, i));
    const { phase, stop } = momentAt(position, shape.stops);
    return { phase, stop, values, panels: stops.map((_, i) => panelAt(position, i)), covered: stops.map((_, i) => coveredAt(position, i)), zoom: stop === null ? 0 : values[stop].zoom };
  }

  /** Puts a moment on the page: only what is not like in the one before. */
  function write(now: Shown, before: Shown | null) {
    if (now.phase !== before?.phase) root.setAttribute('data-phase', now.phase);
    now.panels.forEach((panel, i) => {
      if (panel !== before?.panels[i]) stops[i].setAttribute('data-panel', panel);
    });
    for (const button of buttons) {
      const stop = stopOf(button);
      if (!(stop in stops)) continue;
      if (now.covered[stop] !== before?.covered[stop]) button.style.setProperty('--tour-progress', String(now.covered[stop]));
      if (stop === now.stop && stop !== before?.stop) button.setAttribute('aria-current', 'step');
      if (stop !== now.stop && stop === before?.stop) button.removeAttribute('aria-current');
    }
    if (!scene) return;
    if (now.zoom !== (before?.zoom ?? 0)) recede(scene, now.zoom, away, pageStyles);
    // Hardly seen, it must not take the focus nor the pointer.
    const isInert = now.stop !== null;
    if (!isSceneInert && isInert !== (before ? before.stop !== null : false)) scene.toggleAttribute('inert', isInert);
  }

  /** Tells the page what is not like in the moment before, once it is all written. */
  function notify(now: Shown, before: Shown | null) {
    now.values.forEach((values, i) => {
      if (!isDestroyed() && (!before || !isSame(values, before.values[i]))) options.onStop?.(i, values);
    });
    if (isDestroyed()) return;
    if (now.phase !== before?.phase || now.stop !== before.stop) options.onPhase?.(now.phase, now.stop);
  }

  /** The page has moved. */
  function move() {
    // Not yet while it is being placed at the start.
    if (!scroll || !last) return;
    const before = last;
    const position = positionAt(scroll.progress(), shape);
    last = momentOf(position);
    write(last, before);
    mover?.moved(position);
    notify(last, before);
  }

  /** Starts the pinned journey: where the page is, or at the rest of the block that was being read. */
  function startTour(block: HTMLElement | null) {
    root.setAttribute('data-mode', 'tour');
    // Before the scroll is followed, which measures the section.
    root.style.setProperty('--tour-screens', String(screensOf(shape)));
    scroll = followScroll(root, move, () => {
      const to = mover?.finish() ?? null;
      return to === null ? null : progressAt(to, shape);
    });
    if (block) scroll.place(block === scene ? 0 : progressAt(stops.indexOf(block) + REST, shape));
    mover = createMover({ root, scroll, shape, veil, magnet: magnet ? { start: magnetStart, end: magnetEnd } : null });
    last = momentOf(positionAt(scroll.progress(), shape));
    write(last, null);
    const now = last;
    options.onMode?.('tour');
    notify(now, null);
  }

  /** Takes away the pinned journey, and says how to put in sight what was being seen. */
  function stopTour(): () => void {
    if (!scroll || !last) return () => {};
    // Where it was going, if something is still moving it: a change of width alone does not move the section.
    const to = mover?.finish() ?? null;
    const { stop, phase } = to === null ? last : momentAt(to, shape.stops);
    mover?.stop();
    mover = null;
    const isInside = scroll.isInside();
    scroll.stop();
    scroll = null;
    last = null;
    root.removeAttribute('data-phase');
    root.style.removeProperty('--tour-screens');
    if (root.style.length === 0) root.removeAttribute('style');
    for (const el of stops) el.removeAttribute('data-panel');
    for (const button of buttons) {
      button.removeAttribute('aria-current');
      button.style.removeProperty('--tour-progress');
      if (button.style.length === 0) button.removeAttribute('style');
    }
    if (scene) {
      recede(scene, 0, away, pageStyles);
      if (!isSceneInert) scene.removeAttribute('inert');
    }
    return () => {
      if (!isInside && to === null) return;
      if (phase === 'after') showEnd(root);
      else showBlock(stop === null ? blocks[0] : stops[stop]);
    };
  }

  /** Starts the flow, where nothing is pinned nor followed. */
  function startFlow() {
    root.setAttribute('data-mode', 'flow');
    flow = followBlocks(root, blocks);
    options.onMode?.('flow');
  }

  const isReduced = prefersReducedMotion();
  if (matchesMedia(tourQuery) && !isReduced) startTour(null);
  else startFlow();
  const stopWatching = onMediaChange(tourQuery, (isLarge) => {
    if (isReduced) return;
    if (isLarge) {
      const block = flow?.current() ?? null;
      flow?.stop();
      flow = null;
      startTour(block);
    } else {
      const show = stopTour();
      startFlow();
      // With the page already as it is in the flow.
      if (!isDestroyed()) show();
    }
  });

  function goTo(stop: number) {
    if (Number.isInteger(stop) && stop >= 0 && stop < stops.length) mover?.goTo(stop + REST);
  }

  /** The last place with the scene pinned. */
  function goToEnd() {
    mover?.goTo(shape.stops + shape.screensAfter / shape.screensPerStop);
  }

  root.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return;
    const go = target.closest('[data-tour-go]');
    if (go) goTo(stopOf(go));
    else if (target.closest('[data-tour-end]')) goToEnd();
  }, { signal: listening.signal });
  /** What had the focus when the window went to the background: the browser gives it back, and nobody has moved it. */
  let left: Element | null = null;
  window.addEventListener('blur', () => {
    left = document.activeElement;
  }, { signal: listening.signal });
  // The focus is always in sight: it is how the keyboard goes along the stops.
  root.addEventListener('focusin', ({ target }) => {
    const panel = target instanceof Element ? target.closest('[data-tour-panel]') : null;
    const stop = stops.findIndex((el) => el.contains(panel));
    const isBack = target === left;
    left = null;
    if (isBack || stop === -1 || !last || !mover) return;
    const rest = stop + REST;
    const isStaying = (mover.destination() ?? rest) === rest;
    if (last.panels[stop] !== 'ready' || !isStaying) mover.goTo(rest, true);
  }, { signal: listening.signal });

  return {
    destroy() {
      // Only once: another effect may be on the page since.
      if (isDestroyed()) return;
      listening.abort();
      stopWatching();
      stopTour();
      flow?.stop();
      flow = null;
      root.removeAttribute('data-mode');
    },
    goTo,
    goToEnd,
  };
};
