import { gsap } from 'gsap';
import type { TourChange } from './tour-change';
import { rounded } from './tour-position';

/** The position that is seen, which is not always the one of the scroll: the only one that writes it. */
export interface TourView {
  seen(): number;
  /** The point of the rail, from 0 to the number of stops. */
  travel(): number;
  /** The page is at a position now: what is seen goes after it, unless it has jumped there from far. */
  follow(position: number, isFar?: boolean): void;
  /** The same, but what is seen is there at once. */
  snap(position: number): void;
  /** What is seen goes along a change, wherever the page is, from the next frame. */
  lead(lead: TourLead): void;
  /** Cuts the change: what is seen goes after the page again, from where it is, or is there at once if the page has jumped. */
  release(): void;
  /** The same, but what is seen stays still: something else is about to put it in its place. */
  drop(): void;
  stop(): void;
}

export interface TourLead {
  change: TourChange;
  /** Where it ends, as the page. */
  to: number;
  /** With everything closed: the page changes its place. */
  onPlace: () => void;
  /** Once it is there; not if it is cut. */
  onDone: () => void;
}

export interface TourViewOptions {
  /** Where it starts, already on the page. */
  position: number;
  stops: number;
  /** In milliseconds; 0 without it. */
  smoothing: number;
  /** Puts on the page a position and the point of the rail, and says which stop is closing in a change, if any. */
  show: (position: number, travel: number, closing: number | null) => void;
}

/** Closer than this, in stops, what is seen is already there. */
const THERE_STOPS = 0.0006;
const travelEase = gsap.parseEase('power2.inOut');

export function createView({ position, stops, smoothing, show }: TourViewOptions): TourView {
  /** Not rounded: two short frames have to end like a long one. */
  let seen = position;
  let target = position;
  /** The seen position without leaving the rail, where its point is but in a change and until they meet after a cut. */
  const onRail = () => Math.min(stops, Math.max(0, seen));
  let travel = onRail();
  let isRunning = false;
  /** The change that leads what is seen, how long it has been going, and whether the page has already changed its place. */
  let led: (TourLead & { ms: number; isPlaced: boolean; travelFrom: number }) | null = null;
  /** Whether the page has jumped far during the change, or the one that it took over from, and not because of it: after it, there is nothing to go after. */
  let hasJumped = false;
  /** When the last frame was, in seconds. */
  let last = 0;

  function run() {
    if (isRunning) return;
    isRunning = true;
    // A clock that was asleep calls back while it is being added, with all the time that it has slept: that is not a frame.
    last = Infinity;
    gsap.ticker.add(step);
    last = gsap.ticker.time;
  }

  function rest() {
    isRunning = false;
    gsap.ticker.remove(step);
  }

  function step(time: number) {
    const ms = (time - last) * 1000;
    if (!(ms > 0)) return;
    last = time;
    if (led) return advance(led, ms);
    const isApart = travel !== onRail();
    const share = 1 - Math.exp(-ms / smoothing);
    seen += (target - seen) * share;
    if (Math.abs(target - seen) < THERE_STOPS) seen = target;
    travel = isApart ? travel + (onRail() - travel) * share : onRail();
    if (Math.abs(onRail() - travel) < THERE_STOPS) travel = onRail();
    // Before the notices of the page, which may move it again.
    if (seen === target && travel === onRail()) rest();
    tell(null);
  }

  const tell = (closing: number | null) => show(rounded(seen), rounded(travel), closing);

  function advance(now: NonNullable<typeof led>, ms: number) {
    const { change, to, onPlace, onDone } = now;
    now.ms += ms;
    if (!now.isPlaced && now.ms >= change.placeAt) {
      now.isPlaced = true;
      hasJumped = false;
      onPlace();
    }
    if (now.ms < change.duration) {
      seen = change.at(now.ms);
      travel = now.isPlaced ? onRail() : now.travelFrom + (change.goal - now.travelFrom) * travelEase(now.ms / change.placeAt);
      return tell(now.isPlaced ? null : change.closing);
    }
    led = null;
    seen = to;
    // The page is there, but for the rounding of its pixels, or has jumped somewhere else.
    if (hasJumped || Math.abs(target - seen) < THERE_STOPS || !(smoothing > 0)) {
      seen = target;
      rest();
    }
    hasJumped = false;
    travel = onRail();
    onDone();
    tell(null);
  }

  function snap(to: number) {
    target = to;
    // The change goes on: it has moved the page itself, or it is of no matter to it.
    if (led) return;
    seen = to;
    travel = onRail();
    rest();
    tell(null);
  }

  function follow(to: number, isFar = false) {
    if (led && isFar) hasJumped = true;
    if (isFar || !(smoothing > 0)) return snap(to);
    target = to;
    if (!led && (target !== seen || travel !== onRail())) run();
  }

  function drop() {
    led = null;
    hasJumped = false;
    rest();
  }

  return {
    seen: () => seen,
    travel: () => rounded(travel),
    follow,
    snap,
    lead(lead) {
      led = { ...lead, ms: 0, isPlaced: false, travelFrom: travel };
      run();
    },
    release() {
      if (!led) return;
      const isFar = hasJumped;
      drop();
      follow(target, isFar);
    },
    drop,
    stop: drop,
  };
}
