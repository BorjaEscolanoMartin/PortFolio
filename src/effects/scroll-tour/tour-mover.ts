import { gsap } from 'gsap';
import { coveredAt, positionAt, progressAt, REST, type TourShape } from './tour-position';
import type { TourScroll } from './tour-scroll';

/** The only one that moves the page along the journey: one movement at a time, and the last one asked for wins. */
export interface TourMover {
  /** The page has moved to a position, whoever has moved it. */
  moved(position: number): void;
  /** Takes the page to a position: with the far jump if it is asked for, or if it is far. */
  goTo(position: number, isFar?: boolean): void;
  /** Where it is taking the page, or null. */
  destination(): number | null;
  /** Ends what is moving the page, and says the position where it was going, or null. */
  finish(): number | null;
  stop(): void;
}

export interface TourMoverOptions {
  root: HTMLElement;
  scroll: TourScroll;
  shape: TourShape;
  /** What covers the journey in a far jump. */
  veil: HTMLElement | null;
  /** The part of a stop where the magnet takes the page to its rest; null without it. */
  magnet: { start: number; end: number } | null;
}

/** How long the page has to be still, in milliseconds. */
const STILL_MS = 150;
/** How long after a gesture the page can still start to move because of it, in milliseconds. */
const ASKED_MS = 500;
/** How long the magnet takes, in seconds: the longest one, from the farthest place where it acts. */
const MAGNET_SHORTEST = 0.25;
const MAGNET_LONGEST = 0.8;
/** Up to how many stops away a jump goes all the way, and how long it takes, in seconds. */
const NEAR_STOPS = 1.05;
const NEAR_SECONDS = 1.4;
const VEIL_UP_SECONDS = 0.16;
const VEIL_DOWN_SECONDS = 0.3;
/** Closer than this, in pixels, the page is already there. */
const THERE_PX = 2;

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/** Whether a key moves the page, also with Ctrl or Alt: not while something is being written, nor the space that presses a button. */
function isScrollKey({ key, target }: KeyboardEvent): boolean {
  if (!SCROLL_KEYS.has(key)) return false;
  if (!(target instanceof Element)) return true;
  if (target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return false;
  return key !== ' ' || !target.closest('button, a[href], summary');
}

export function createMover({ root, scroll, shape, veil, magnet }: TourMoverOptions): TourMover {
  /** What is moving the page: a far jump cannot be cut, as its page is covered. */
  let current: { to: number; kind: 'magnet' | 'near' | 'far'; cut(): void } | null = null;
  /** The stop where the magnet has nothing left to do until the page leaves its part. */
  let visited: number | null = null;
  /** Whether the user has asked for the movement of the page: the magnet does not act on any other. */
  let isAsked = false;
  /** Whether a finger or a button of the mouse is down, and whether the page has moved since it was last still. */
  let isHeld = false;
  let isPending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let askedTimer: ReturnType<typeof setTimeout> | undefined;
  const pageOpacity = veil?.style.opacity ?? '';

  const where = () => positionAt(scroll.offset(), shape);
  function isInMagnet(position: number, stop: number) {
    if (!magnet) return false;
    const t = coveredAt(position, stop);
    return t >= magnet.start && t <= magnet.end;
  }

  function wait() {
    clearTimeout(timer);
    isPending = true;
    timer = setTimeout(settle, STILL_MS);
  }

  function forget() {
    clearTimeout(timer);
    isPending = false;
    isAsked = false;
  }

  /** The page is still. */
  function settle() {
    // With a finger on it, it is still in its hands: it is looked at again when it lets go.
    if (isHeld) return;
    const wasAsked = isAsked;
    forget();
    const position = where();
    const stop = Math.floor(position);
    if (stop < 0 || stop >= shape.stops) return;
    if (isThere(stop + REST)) visited = stop;
    else if (magnet && wasAsked && stop !== visited && isInMagnet(position, stop)) pull(stop, magnet);
  }

  const isThere = (position: number) => Math.abs(progressAt(position, shape) - scroll.offset()) * scroll.length() <= THERE_PX;

  function pull(stop: number, { start, end }: { start: number; end: number }) {
    const to = stop + REST;
    const share = Math.min(1, Math.abs(where() - to) / Math.max(REST - start, end - REST));
    glide('magnet', to, MAGNET_SHORTEST + (MAGNET_LONGEST - MAGNET_SHORTEST) * share, 'power2.out');
  }

  function glide(kind: 'magnet' | 'near', to: number, duration: number, ease: string) {
    const cut = scroll.glide(progressAt(to, shape), { duration, ease, onDone: () => arrive(to) });
    current = { to, kind, cut };
  }

  function arrive(to: number) {
    current = null;
    const stop = Math.floor(to);
    if (stop < shape.stops) visited = stop;
  }

  function jump(to: number) {
    // From where it is, if another jump was already covering the page.
    const rise = gsap.to(veil, {
      opacity: 1,
      duration: VEIL_UP_SECONDS,
      ease: 'none',
      overwrite: true,
      onComplete: () => {
        // Before the page changes its place: in its notices, another jump may start or the effect may be destroyed.
        arrive(to);
        uncover();
        scroll.place(progressAt(to, shape));
      },
    });
    current = { to, kind: 'far', cut: () => void rise.kill() };
  }

  function uncover() {
    if (veil) gsap.to(veil, { opacity: 0, duration: VEIL_DOWN_SECONDS, ease: 'none', overwrite: true, onComplete: giveVeilBack });
  }

  function giveVeilBack() {
    if (!veil) return;
    veil.style.opacity = pageOpacity;
    if (veil.style.length === 0) veil.removeAttribute('style');
  }

  function goTo(to: number, isFar = false) {
    const wasCovering = current?.kind === 'far';
    current?.cut();
    current = null;
    forget();
    if (!wasCovering && isThere(to)) return arrive(to);
    if (!isFar && !wasCovering && Math.abs(to - where()) <= NEAR_STOPS) return glide('near', to, NEAR_SECONDS, 'power1.inOut');
    if (veil) return jump(to);
    arrive(to);
    scroll.place(progressAt(to, shape));
  }

  function cut() {
    if (!current || current.kind === 'far') return;
    current.cut();
    current = null;
  }

  /** The user moves the page. */
  function ask() {
    cut();
    arm();
  }

  /** The next movement of the page is of the user, unless it takes too long to come. */
  function arm() {
    isAsked = true;
    clearTimeout(askedTimer);
    askedTimer = setTimeout(() => {
      if (!isHeld && !isPending) isAsked = false;
    }, ASKED_MS);
  }

  function release() {
    if (!isHeld) return;
    isHeld = false;
    if (isPending) wait();
    else if (isAsked) arm();
  }

  const listening = new AbortController();
  const listen = <K extends keyof WindowEventMap>(type: K, listener: (event: WindowEventMap[K]) => void) =>
    window.addEventListener(type, listener, { passive: true, capture: true, signal: listening.signal });
  listen('wheel', ask);
  listen('keydown', (event) => {
    if (isScrollKey(event)) ask();
  });
  listen('touchstart', () => {
    isHeld = true;
    ask();
  });
  for (const type of ['touchend', 'touchcancel'] as const) {
    listen(type, ({ touches }) => {
      if (touches.length === 0) release();
    });
  }
  // A finger is followed as a touch: the browser takes its pointer away as soon as it scrolls, with the finger still down.
  listen('pointerdown', ({ pointerType, target }) => {
    if (pointerType === 'touch') return;
    isHeld = true;
    // What is pressed during the wait must not move from under the pointer; the scrollbar is the page itself.
    if (current?.kind === 'magnet' || target === document.documentElement) cut();
    arm();
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    listen(type, ({ pointerType }) => {
      if (pointerType !== 'touch') release();
    });
  }
  // The button may have gone up outside the window.
  listen('pointermove', ({ pointerType, buttons }) => {
    if (pointerType !== 'touch' && buttons === 0) release();
  });
  // Also the click of a key, which has no press before: what it opens must not have the page moving behind.
  root.addEventListener('click', () => {
    if (current?.kind === 'magnet') cut();
    forget();
  }, { capture: true, signal: listening.signal });

  // It may already be at a rest.
  wait();

  return {
    // With the position given: reading the scroll after writing styles would make the browser work them out in each frame.
    moved(position) {
      if (visited !== null && !isInMagnet(position, visited)) visited = null;
      if (!current) wait();
    },
    goTo,
    destination: () => current?.to ?? null,
    finish() {
      if (!current) return null;
      const { to, kind } = current;
      current.cut();
      arrive(to);
      if (kind === 'far') uncover();
      return to;
    },
    stop() {
      listening.abort();
      clearTimeout(timer);
      clearTimeout(askedTimer);
      current?.cut();
      current = null;
      if (veil) gsap.killTweensOf(veil);
      giveVeilBack();
    },
  };
}
