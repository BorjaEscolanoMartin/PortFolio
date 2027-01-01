import { gsap } from 'gsap';
import { planChange } from './tour-change';
import { coveredAt, positionAt, progressAt, REST, type TourShape } from './tour-position';
import type { TourScroll } from './tour-scroll';
import type { TourView } from './tour-view';
import { isNavigation, type TourExit } from './tour-leave';

/** The only one that moves the page along the journey: one movement at a time, and the last one asked for wins. */
export interface TourMover {
  /** The page has moved to a position, whoever has moved it. */
  moved(position: number): void;
  /** Changes to the rest of another stop, or to the end; to the one of the current stop, the page goes all the way. */
  goTo(position: number): void;
  /** The jump of the focus, under the veil: the keyboard does not have to wait for a change. */
  jumpTo(position: number): void;
  /** Takes the page out of the journey: what is seen closes, the page goes to the destination of a link, and then the browser follows it. */
  leave(exit: TourExit): void;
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
  /** What is seen, which a change leads. */
  view: TourView;
  /** The stop that is the current one, or null. */
  currentStop: () => number | null;
  /** Multiplies the times of a change. */
  pace: number;
  /** What covers the journey in the jump of the focus. */
  veil: HTMLElement | null;
  /** The part of a stop where the magnet takes the page to its rest; null without it. */
  magnet: { start: number; end: number } | null;
  /** Ends a way out in the next frame, with the page already in its new size or mode. */
  endLater: (end: () => void) => void;
}

/** How long the page has to be still, in milliseconds. */
const STILL_MS = 150;
/** How long after a gesture the page can still start to move because of it, in milliseconds. */
const ASKED_MS = 500;
/** How long the magnet takes, in seconds: the longest one, from the farthest place where it acts. */
const MAGNET_SHORTEST = 0.25;
const MAGNET_LONGEST = 0.8;
/** How long the page takes to the rest of the stop where it already is, in seconds. */
const SAME_SECONDS = 0.7;
/** And to the destination of a link, out of the journey. */
const LEAVE_SECONDS = 0.9;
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

export function createMover({ root, scroll, shape, view, currentStop, pace, veil, magnet, endLater }: TourMoverOptions): TourMover {
  /** What is moving the page: the user cannot cut the jump of the focus by moving it, as it is covered. */
  let current: { to: number; kind: 'magnet' | 'same' | 'change' | 'focus'; cut(): void } | { to: number; kind: 'leave'; exit: TourExit; cut(): void } | null = null;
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

  const isNear = (position: number, progress: number) => Math.abs(progressAt(position, shape) - progress) * scroll.length() <= THERE_PX;
  const isThere = (position: number) => isNear(position, scroll.offset());

  function pull(stop: number, { start, end }: { start: number; end: number }) {
    const to = stop + REST;
    const share = Math.min(1, Math.abs(where() - to) / Math.max(REST - start, end - REST));
    glide('magnet', to, MAGNET_SHORTEST + (MAGNET_LONGEST - MAGNET_SHORTEST) * share, 'power2.out');
  }

  function glide(kind: 'magnet' | 'same', to: number, duration: number, ease: string) {
    const cut = scroll.glide(progressAt(to, shape), { duration, ease, onDone: () => arrive(to) });
    current = { to, kind, cut };
  }

  function arrive(to: number) {
    current = null;
    visit(to);
  }

  function visit(to: number) {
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
    current = { to, kind: 'focus', cut: () => void rise.kill() };
  }

  function uncover() {
    if (veil) gsap.to(veil, { opacity: 0, duration: VEIL_DOWN_SECONDS, ease: 'none', overwrite: true, onComplete: giveVeilBack });
  }

  function giveVeilBack() {
    if (!veil) return;
    veil.style.opacity = pageOpacity;
    if (veil.style.length === 0) veil.removeAttribute('style');
  }

  /** The steps 1 and 2 of a change, or of a way out: what is seen closes, and the page changes its place. Gives what cuts it. */
  function lead(to: number, isLeaving: boolean, onPlace: () => void, onDone: () => void): () => void {
    const scene = scroll.isInside() ? 'pinned' : scroll.isVisible() ? 'partial' : 'unseen';
    const plan = planChange({ from: view.seen(), to: Math.min(Math.floor(to), shape.stops), stops: shape.stops, pace, scene, isLeaving });
    // The scene goes to the nearest end of the part where it is pinned.
    const cutSettling = plan.settle
      ? scroll.glide(scroll.offset() < 0.5 ? 0 : 1, { delay: plan.settle.at / 1000, duration: plan.settle.ms / 1000, ease: 'power2.inOut', onDone: () => {} })
      : () => {};
    view.lead({
      change: plan,
      to,
      onPlace: () => {
        cutSettling();
        onPlace();
        scroll.place(progressAt(to, shape));
      },
      onDone,
    });
    return cutSettling;
  }

  /** What is seen closes, the page changes its place and the other stop opens. */
  function change(to: number) {
    const cut = lead(to, false, () => visit(to), () => {
      current = null;
    });
    current = { to, kind: 'change', cut };
  }

  function leave(exit: TourExit) {
    // Already on its way there.
    if (current?.kind === 'leave' && current.exit.href === exit.href) return;
    asked++;
    if (current?.kind === 'focus') uncover();
    current?.cut();
    current = null;
    forget();
    // The ends of the part where the scene is pinned.
    const to = exit.isAfter ? shape.stops + shape.screensAfter / shape.screensPerStop : -shape.screensBefore / shape.screensPerStop;
    const go = () => {
      const cut = scroll.glide(scroll.shareAfter(exit.show), {
        duration: LEAVE_SECONDS,
        ease: 'power2.inOut',
        onDone: () => {
          current = null;
          follow(exit);
        },
      });
      current = { to, kind: 'leave', exit, cut };
    };
    // With the scene already out of its place on that side there is nothing to close.
    if (exit.isAfter ? scroll.offset() > 1 : scroll.offset() < 0) {
      if (letGo()) go();
      return;
    }
    current = { to, kind: 'leave', exit, cut: lead(to, true, () => {}, go) };
  }

  /** As an ordinary link: the address, and where the tab key goes on from. The page is put there before, in case it cannot do it at once. */
  function follow({ href, show }: TourExit) {
    show();
    location.assign(href);
  }

  /** How many movements have been asked for. */
  let asked = 0;

  /** What is seen goes back to the page. Says whether to go on: in the notices of the page, another movement may start or the effect may be destroyed. */
  function letGo(): boolean {
    const before = asked;
    view.release();
    return asked === before && !listening.signal.aborted;
  }

  function goTo(to: number) {
    // Already on its way there.
    if (current?.to === to && (current.kind === 'change' || current.kind === 'same')) return;
    asked++;
    const isSame = currentStop() === Math.floor(to);
    if (current?.kind === 'focus') uncover();
    current?.cut();
    current = null;
    forget();
    if (!isSame && !(to >= shape.stops && isThere(to))) return change(to);
    if (!letGo()) return;
    if (isThere(to)) return arrive(to);
    glide('same', to, SAME_SECONDS, 'power2.inOut');
  }

  function jumpTo(to: number) {
    asked++;
    const wasCovering = current?.kind === 'focus';
    current?.cut();
    current = null;
    forget();
    // It has to be seen there, and not only the page.
    if (!wasCovering && isThere(to) && isNear(to, progressAt(view.seen(), shape))) {
      if (letGo()) arrive(to);
      return;
    }
    if (veil) {
      if (letGo()) jump(to);
      return;
    }
    view.drop();
    arrive(to);
    scroll.place(progressAt(to, shape));
  }

  function cut() {
    if (!current || current.kind === 'focus') return;
    current.cut();
    current = null;
    view.release();
  }

  /** The user goes somewhere else in the page, and wins: also over the jump of the focus, without its veil. */
  function navigate() {
    // What the magnet waits for is a movement by hand, and not where a link leaves the page.
    forget();
    if (current?.kind !== 'focus') return cut();
    current.cut();
    current = null;
    uncover();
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
  root.addEventListener('click', ({ target }) => {
    // What takes the page to the rest of a stop is out of its panel, and asks for it itself.
    const isInPanel = target instanceof Element && target.closest('[data-tour-panel]') !== null;
    if (current?.kind === 'magnet' || (current?.kind === 'same' && isInPanel)) cut();
    forget();
  }, { capture: true, signal: listening.signal });

  // The last one to hear the click: the page may have dealt with it, and even have asked for a stop.
  window.addEventListener('click', (event) => {
    if (isNavigation(event)) navigate();
  }, { signal: listening.signal });
  // The back and forward buttons.
  listen('popstate', navigate);

  // It may already be at a rest.
  wait();

  return {
    // With the position given: reading the scroll after writing styles would make the browser work them out in each frame.
    moved(position) {
      if (visited !== null && !isInMagnet(position, visited)) visited = null;
      if (!current) wait();
    },
    goTo,
    jumpTo,
    leave,
    destination: () => current?.to ?? null,
    finish() {
      if (!current) return null;
      const ended = current;
      const { to, kind } = ended;
      ended.cut();
      if (ended.kind === 'leave') {
        current = null;
        view.drop();
        endLater(() => follow(ended.exit));
        return to;
      }
      arrive(to);
      if (kind === 'change') view.drop();
      if (kind === 'focus') uncover();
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
