import { gsap } from 'gsap';
import { BACK_END, BACK_START, COMPILED_START, COMPILE_START, LIT_START, REST, rounded, ZOOM_START } from './tour-position';

/** A change of project: what is seen in each moment of it, and when the page changes its place. */
export interface TourChange {
  /** When the page changes its place, in milliseconds since the start: with everything closed. */
  readonly placeAt: number;
  /** How long it takes, in milliseconds. */
  readonly duration: number;
  /** The position that is seen some milliseconds after the start. */
  at(ms: number): number;
  /** Where the point of the rail goes meanwhile, straight, from 0 to the number of stops. */
  readonly goal: number;
  /** The stop that closes, or null if there is nothing to close. */
  readonly closing: number | null;
  /** When the page starts to put the scene in its place, and how long it takes, in milliseconds; null if it does not have to. */
  readonly settle: { readonly at: number; readonly ms: number } | null;
}

export interface TourChangeOptions {
  /** The position that is seen at the start. */
  from: number;
  /** The stop where it goes, or the number of stops for the end of the journey; to leave it, also a position before the first one. */
  to: number;
  stops: number;
  /** Multiplies the times: 1 is the one of the table. */
  pace: number;
  /** How much of the scene is seen: all of it, pinned, by default. */
  scene?: 'pinned' | 'partial' | 'unseen';
  /** Out of the journey, no stop opens, and nothing waits if there is nothing to close. */
  isLeaving?: boolean;
}

/** A part of a stop that is gone along, from 0 to 1, and how long it takes, in milliseconds. */
interface Step {
  from: number;
  to: number;
  ms: number;
  ease?: (share: number) => number;
}

/** The window goes back to its place. */
const CLOSE: Step = { from: BACK_START, to: BACK_END, ms: 1010 };
/** Until here the window is hardly out, and it goes back the way it came, to where it was not out yet. */
const HARDLY_OUT_END = 0.3;
const UNDONE = 0.04;
/** The parts of a stop where there is something to close: each one from where the one before ends. */
const CLOSINGS: readonly { until: number; close(t: number): Step | null }[] = [
  { until: ZOOM_START, close: () => null },
  { until: HARDLY_OUT_END, close: (t) => ({ from: t, to: UNDONE, ms: 810 }) },
  { until: COMPILED_START, close: (t) => ({ from: t, to: CLOSE.to, ms: 1350 }) },
  // Nothing moves until there, and so it answers at once.
  { until: CLOSE.from, close: () => CLOSE },
  { until: CLOSE.to, close: (t) => ({ from: t, to: CLOSE.to, ms: (CLOSE.ms * (CLOSE.to - t)) / (CLOSE.to - CLOSE.from) }) },
];
/** With everything closed, before the page changes its place: longer if there was little to close. */
const WAIT_MS = 140;
const LEAST_MS = 740;
/** Instead of that wait, with the scene not pinned: the page takes it to its place. */
const SETTLE_MS = 740;
/** What happens in the new stop: it lights up, its window grows, it compiles and it gets to its rest. */
const OPENING: readonly Step[] = [
  { from: LIT_START, to: ZOOM_START, ms: 470 },
  { from: ZOOM_START, to: COMPILE_START, ms: 1280 },
  { from: COMPILE_START, to: COMPILED_START, ms: 1210, ease: gsap.parseEase('sine.inOut') },
  { from: COMPILED_START, to: REST, ms: 200 },
];

/** Where some steps, one after another, are at a moment: before the first one, at its start; after the last one, at its end. */
function along(steps: readonly Step[], ms: number): number {
  let left = Math.max(0, ms);
  for (const { from, to, ms: length, ease = (share: number) => share } of steps) {
    if (left < length) return from + (to - from) * ease(left / length);
    left -= length;
  }
  return steps[steps.length - 1].to;
}

/** How the window of the stop where the journey is closes, or null if there is nothing to close. */
function closingAt(position: number, stops: number): Step | null {
  if (position < 0 || position >= stops) return null;
  const t = rounded(position - Math.floor(position));
  return CLOSINGS.find(({ until }) => t < until)?.close(t) ?? null;
}

export function planChange({ from, to, stops, pace, scene = 'pinned', isLeaving = false }: TourChangeOptions): TourChange {
  const left = Math.floor(from);
  // What nobody sees does not have to close.
  const closing = scene === 'unseen' ? null : closingAt(from, stops);
  const closingMs = closing?.ms ?? 0;
  const pinnedMs = isLeaving ? closing && closingMs + WAIT_MS : Math.max(closingMs + WAIT_MS, LEAST_MS);
  const placeMs = { pinned: pinnedMs ?? 0, partial: closingMs + SETTLE_MS, unseen: 0 }[scene];
  const opening = isLeaving || to >= stops ? [] : OPENING;
  return {
    goal: Math.min(stops, Math.max(0, to)),
    closing: closing && left,
    settle: scene === 'partial' ? { at: closingMs * pace, ms: SETTLE_MS * pace } : null,
    placeAt: placeMs * pace,
    duration: opening.reduce((sum, { ms }) => sum + ms, placeMs) * pace,
    at(time) {
      const ms = time / pace;
      if (ms < placeMs) return closing ? left + along([closing], ms) : from;
      return opening.length > 0 ? to + along(opening, ms - placeMs) : to;
    },
  };
}
