import { gsap } from 'gsap';
import type { FlipEffect } from '../../lib/effect';
import { layoutRect, type Rect } from '../../lib/layout-rect';
import { onSizeChange } from '../../lib/on-size-change';
import { prefersReducedMotion } from '../../lib/prefers-reduced-motion';
import { carried, frameAt, oppositeEnd, placeBetween, trailOpacity, type Place } from './flip-geometry';
import { createOwnStyles } from './own-styles';
import { createTrailLayer } from './trail-layer';

/** Collaborators the effect can receive, so unit tests control them. */
export interface FlipWindowDeps {
  /** Where an element is on the screen without the transforms of the page, or null if it is not painted. */
  layoutRect(el: HTMLElement | SVGSVGElement): Rect | null;
  /** Calls back when the element's size changes; returns a stop function. */
  onSizeChange(el: HTMLElement, cb: () => void): () => void;
  /** Whether the user asks for reduced motion. */
  prefersReducedMotion(): boolean;
}

export interface FlipWindowOptions {
  /** The small window it comes out of and goes back to, or null if there is none. Asked for on every movement. */
  from: () => HTMLElement | null;
  /** Curve of the way, any of GSAP's. Default `power2.inOut`. */
  ease?: string;
  /** How long `open()` and `close()` take for the whole way, in milliseconds. Default 500. */
  durationMs?: number;
  /** How many frames follow the window; 0, no trail. Default 7. */
  trailCount?: number;
  /** Color of the trail (CSS). Default `#a3e635`. */
  trailColor?: string;
  /** Called each time the progress reaches 1 from a lower value. */
  onOpened?: () => void;
  /** Called each time the progress reaches 0 from a higher value. */
  onClosed?: () => void;
  deps?: Partial<FlipWindowDeps>;
}

/** From where to where the window goes. */
interface Path {
  from: Place;
  to: Place;
  /** The two windows in their places: its ends, unless the origin has moved halfway. */
  small: Place;
  root: Place;
  /** The root's transform origin. */
  origin: { x: number; y: number };
  /** Where the layer of the trail is, if there is one. */
  layer: Rect | null;
}

const DEFAULT_EASE = 'power2.inOut';
/** How long a fade in its place takes, in milliseconds. */
const FADE_MS = 150;
/** The progress at which the root is opaque, and the small window is out. */
const SWAP_END = 0.08;

/** How far behind each frame of the trail is from the one before, in progress. */
const TRAIL_STEP = 0.0625;

/** What places a window. */
const SIDES = ['left', 'top', 'width', 'height'] as const;

/** What `data-state` says at a progress. */
function stateOf(progress: number): 'closed' | 'moving' | 'open' {
  if (progress === 0) return 'closed';
  return progress === 1 ? 'open' : 'moving';
}

/** The opacity of the root on its way: opaque from the moment the small window is out. */
function usualOpacity(progress: number): number {
  return Math.min(1, progress / SWAP_END);
}

/** The value within 0 and 1, or null if it is not a number. */
function unit(value: unknown): number | null {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  return Math.min(1, Math.max(0, value));
}

/** A computed length, in pixels; a percentage is of `size`. */
function pixelsOf(value: string, size: number): number {
  return value.endsWith('%') ? (parseFloat(value) / 100) * size : parseFloat(value);
}

/** The transform origin of an element, in pixels. */
function originOf(el: HTMLElement, { width, height }: Rect): { x: number; y: number } {
  const [x, y] = getComputedStyle(el).transformOrigin.split(' ');
  return { x: pixelsOf(x, width), y: pixelsOf(y, height) };
}

/** Whether any part of a rectangle is on the screen. */
function isOnScreen({ left, top, width, height }: Rect): boolean {
  return left < window.innerWidth && left + width > 0 && top < window.innerHeight && top + height > 0;
}

/** Whether the page hides a small window, for another reason than being out. */
function isHidden(target: HTMLElement): boolean {
  return !target.hasAttribute('data-flip-out') && getComputedStyle(target).visibility !== 'visible';
}

/** What the effect uses unless a test says otherwise. */
const REAL_DEPS: FlipWindowDeps = { layoutRect, onSizeChange, prefersReducedMotion };

/** The instances that have each small window out, as several can share one. The only thing they share. */
const OUT = new WeakMap<HTMLElement, Set<symbol>>();

export const flipWindow: FlipEffect<FlipWindowOptions> = (el, options) => {
  const {
    from = () => null,
    ease = DEFAULT_EASE,
    durationMs = 500,
    trailCount = 7,
    trailColor = '#a3e635',
    onOpened,
    onClosed,
  } = options ?? {};
  const deps: FlipWindowDeps = { ...REAL_DEPS, ...options?.deps };
  const curve = gsap.parseEase(ease) ?? gsap.parseEase(DEFAULT_EASE);
  // Read once.
  const isReduced = deps.prefersReducedMotion();
  const trail = trailCount >= 1 && !isReduced ? createTrailLayer(el, trailCount, trailColor) : null;
  /** This instance, in the list of `OUT`. */
  const id = Symbol('flip-window');
  const hadStyle = el.hasAttribute('style');
  const styles = createOwnStyles(el);
  let isDestroyed = false;
  let progress = 0;
  /** The state that is on the page. */
  let shown: ReturnType<typeof stateOf> | null = null;
  /** The small window of the current movement, or of the last one. */
  let small: HTMLElement | null = null;
  /** The effect has it out: it is in the list of `OUT`. */
  let isOut = false;
  /** The way it follows; without one, it fades in its place. */
  let path: Path | null = null;
  /** `open()` or `close()` is fading it, as there was nowhere to go: in its place, or where it was on its way. */
  let isFading = false;
  /** Its opacity at each progress, if it is not the usual one since it faded on its way. */
  let opacityAt: ((at: number) => number) | null = null;
  /** Whose size is watched, and how to stop it. */
  const watched = new Map<HTMLElement, () => void>();
  /** It has been measured since what is watched was last chosen. */
  let isMeasured = false;
  /** The animation under way, and the end it goes to. */
  let run: gsap.core.Tween | null = null;
  let heading: 0 | 1 | null = null;

  /** Where an element is, with the radius of its corners. */
  function placeOf(target: HTMLElement): Place | null {
    const rect = deps.layoutRect(target);
    if (rect === null || rect.width === 0 || rect.height === 0) return null;
    return { ...rect, radius: pixelsOf(getComputedStyle(target).borderTopLeftRadius, rect.width) || 0 };
  }

  /** Tells the page that the small window is out, or no longer. */
  function takeOut(next: boolean) {
    if (!small || next === isOut) return;
    const holders = OUT.get(small) ?? new Set();
    // Marked by the page: it is not the effect's to take away.
    if (next && holders.size === 0 && small.hasAttribute('data-flip-out')) return;
    if (next) holders.add(id);
    else holders.delete(id);
    if (holders.size > 0) OUT.set(small, holders);
    else OUT.delete(small);
    small.toggleAttribute('data-flip-out', holders.size > 0);
    isOut = next;
  }

  /** Asks for the origin of a movement that starts, and measures. */
  function begin() {
    const next = from();
    if (next !== small) takeOut(false);
    small = next;
    measure();
    isFading = false;
    opacityAt = null;
  }

  /** Looks for the ends of the movement. */
  function measure() {
    isMeasured = true;
    const start = small && !isHidden(small) ? placeOf(small) : null;
    const end = placeOf(el);
    trail?.stackAs(el);
    const layer = trail && deps.layoutRect(trail.el);
    // With reduced motion it does not travel.
    path = isReduced ? null : start && end && { from: start, to: end, small: start, root: end, origin: originOf(el, end), layer };
  }

  /** Asks and measures again to go back from halfway, from what is seen. */
  function turnBack(before: Path) {
    const opacity = opacityNow();
    const isUsual = opacityAt === null;
    const start = progress;
    begin();
    const share = curve(progress);
    if (path === null || !isOnScreen(path.from)) {
      // Nowhere to go: it fades where it is.
      const place = placeBetween(before.from, before.to, share);
      path = { ...before, from: place, to: place };
      isFading = true;
      opacityAt = (at) => (opacity * at) / start;
      return;
    }
    // As opaque as it was, until it swaps with the small window.
    if (!isUsual) opacityAt = (at) => (opacity * usualOpacity(at)) / usualOpacity(start);
    if (share === 0) return;
    const { from, root } = path;
    const was = carried(before.from, before.root, root);
    // The usual: nothing has moved, and it goes back the way it came.
    if (before.to === before.root && SIDES.every((side) => Math.abs(from[side] - was[side]) < 0.01)) return;
    path.to = oppositeEnd(from, carried(placeBetween(before.from, before.to, share), before.root, root), share);
  }

  /** Goes on to the root's place, if it was on its way back to somewhere else. */
  function turnForth(before: Path) {
    if (isFading) {
      const opacity = opacityNow();
      const start = progress;
      opacityAt = (at) => opacity + ((1 - opacity) * (at - start)) / (1 - start);
      isFading = false;
    }
    if (before.to === before.root) return;
    const share = curve(progress);
    // A curve that goes past the end can be at it halfway.
    const from = share === 1 ? before.small : oppositeEnd(before.root, placeBetween(before.from, before.to, share), 1 - share);
    path = { ...before, from, to: before.root };
  }

  /** On its way it is soon opaque; without one, it fades. */
  function opacityNow(): number {
    if (path === null) return progress;
    return opacityAt ? opacityAt(progress) : usualOpacity(progress);
  }

  /** Draws the frames that follow the window: each one is where it was a little earlier. */
  function drawTrail({ from: start, to: end, layer }: Path) {
    if (!trail || !layer) return;
    trail.draw(
      Array.from({ length: trailCount }, (_, i) => {
        const behind = progress - TRAIL_STEP * (i + 1);
        return behind < 0 ? null : { rect: placeBetween(start, end, curve(behind)), opacity: trailOpacity(i, curve(progress)) };
      }),
      layer,
    );
  }

  /** Puts the current progress on the page. */
  function show() {
    const state = stateOf(progress);
    if (el.getAttribute('data-state') !== state) el.setAttribute('data-state', state);
    takeOut(progress >= SWAP_END);
    if (path && !isFading && state === 'moving') drawTrail(path);
    else trail?.hide();
    // Open, nothing of the effect changes how it is painted; closed, or without a way, it is in its place.
    if (state !== shown || path === null) styles.giveBack();
    shown = state;
    if (state === 'open') return;
    styles.set('opacity', String(opacityNow()));
    if (state === 'closed') {
      // The keyboard does not get to it either.
      styles.set('visibility', 'hidden');
      return;
    }
    if (path === null) return;
    const { scale, x, y, side, bottom, radius } = frameAt(placeBetween(path.from, path.to, curve(progress)), path.root, path.origin);
    styles.set('transform', `translate(${x}px, ${y}px) scale(${scale})`);
    styles.set('clip-path', `inset(0px ${side}px ${bottom}px round ${radius}px)`);
  }

  function stopWatching() {
    for (const stopIt of watched.values()) stopIt();
    watched.clear();
    window.removeEventListener('resize', settle);
  }

  /** On the way, a new size moves it at once: it is measured again. */
  function settle() {
    // It fades in its place: there is nothing to move.
    if (isFading) return;
    measure();
    watch();
    show();
  }

  /** On the way, watches the size of the browser's window and of what places the two windows. */
  function watch() {
    if (stateOf(progress) !== 'moving') {
      stopWatching();
      return;
    }
    if (!isMeasured) return;
    isMeasured = false;
    window.addEventListener('resize', settle);
    // The containers too: ScrollTrigger places a pinned section some time after the window changes.
    const placing = new Set([el, small, el.offsetParent, small?.offsetParent].filter((node) => node instanceof HTMLElement));
    for (const [node, stopIt] of watched) {
      if (placing.has(node)) continue;
      stopIt();
      watched.delete(node);
    }
    // The ones that go on are left as they are: the first report of an observer is not a change.
    for (const node of placing) if (!watched.has(node)) watched.set(node, deps.onSizeChange(node, settle));
  }

  /** Takes the window to another progress, and tells of it once the page is up to date. */
  function moveTo(next: number) {
    progress = next;
    watch();
    show();
    if (next === 1) onOpened?.();
    else if (next === 0) onClosed?.();
  }

  function stop() {
    run?.kill();
    run = null;
    heading = null;
  }

  /** Takes the window to one end, at a constant pace and from where it is. */
  function goTo(end: 0 | 1) {
    // It is there, or on its way.
    if (isDestroyed || (heading ?? progress) === end) return;
    stop();
    // It had not left the other end yet.
    if (progress === end) return;
    if (stateOf(progress) !== 'moving') {
      begin();
      isFading = path === null || !isOnScreen(path.from);
      if (isFading) path = null;
    } else if (path) {
      if (end === 0) turnBack(path);
      else turnForth(path);
    }
    const duration = (Math.abs(end - progress) * (path && !isFading ? durationMs : FADE_MS)) / 1000;
    if (!(durationMs > 0)) {
      moveTo(end);
      return;
    }
    heading = end;
    const at = { progress };
    run = gsap.to(at, {
      progress: end,
      duration,
      ease: 'none',
      onUpdate() {
        // Before anyone is told, as they may ask for another movement.
        if (at.progress === end) stop();
        if (at.progress !== progress) moveTo(at.progress);
      },
    });
  }

  show();
  return {
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      stop();
      stopWatching();
      trail?.el.remove();
      takeOut(false);
      el.removeAttribute('data-state');
      styles.giveBack();
      if (!hadStyle && el.getAttribute('style') === '') el.removeAttribute('style');
    },
    setProgress(value) {
      const wanted = unit(value);
      if (isDestroyed || wanted === null) return;
      stop();
      // With reduced motion, one state or the other.
      const next = isReduced ? Math.round(wanted) : wanted;
      if (next === progress) return;
      if (isFading || stateOf(progress) !== 'moving') begin();
      // It takes over from an animation: its value has the place of the formula.
      else if (path) {
        path = { ...path, from: path.small, to: path.root };
        opacityAt = null;
      }
      moveTo(next);
    },
    open: () => goTo(1),
    close: () => goTo(0),
  };
};
