/** How long the journey is, in screens of scroll. */
export interface TourShape {
  stops: number;
  screensPerStop: number;
  /** With the scene free, before the first stop and after the last one. */
  screensBefore: number;
  screensAfter: number;
}

/** To six decimals, so a sum that should be a whole number is one; adding 0 turns a -0 into 0. */
export const rounded = (value: number) => Math.round(value * 1e6) / 1e6 + 0;

/** How many screens of scroll the whole journey takes. */
function scrolledScreens({ stops, screensPerStop, screensBefore, screensAfter }: TourShape): number {
  return screensBefore + stops * screensPerStop + screensAfter;
}

/** How many screens the section is high: the one that is seen, and what it scrolls. */
export function screensOf(shape: TourShape): number {
  return 1 + scrolledScreens(shape);
}

/** Where the page is, in stops, at a share of the way that the section scrolls. */
export function positionAt(progress: number, shape: TourShape): number {
  return rounded((progress * scrolledScreens(shape) - shape.screensBefore) / shape.screensPerStop);
}

/** The share of the way at which a position is. */
export function progressAt(position: number, shape: TourShape): number {
  return (shape.screensBefore + position * shape.screensPerStop) / scrolledScreens(shape);
}

/** What is happening at a point of the journey. */
export type TourPhase = 'before' | 'lit' | 'zoom' | 'compile' | 'compiled' | 'back' | 'next' | 'after';

/** The phase of a position, and its current stop: none before the first one nor after the last. */
export interface TourMoment {
  phase: TourPhase;
  stop: number | null;
}

/** Where each part of a stop starts, from 0 to 1. The only place where these numbers are. */
export const LIT_START = 0.03;
export const ZOOM_START = 0.1;
export const COMPILE_START = 0.34;
export const COMPILED_START = 0.62;
export const BACK_START = 0.86;
/** From here on the stop counts as seen. */
const PASSED_START = 0.9;
const NEXT_START = 0.93;
/** The window is back in its place, with the next stop already announced. */
export const BACK_END = 0.97;
/** Where a stop is read: compiled, and with its buttons. */
export const REST = 0.74;
/** While its panel can be seen. */
const PANEL_START = 0.25;
const PANEL_END = 0.875;

/** What is happening at a position of a journey of some stops. */
export function momentAt(position: number, stops: number): TourMoment {
  if (position < 0) return { phase: 'before', stop: null };
  if (position >= stops) return { phase: 'after', stop: null };
  const stop = Math.floor(position);
  const t = rounded(position - stop);
  // Still with the one that is left; the first one has none before.
  if (t < LIT_START && stop > 0) return { phase: 'next', stop: stop - 1 };
  if (t < ZOOM_START) return { phase: 'lit', stop };
  if (t < COMPILE_START) return { phase: 'zoom', stop };
  if (t < COMPILED_START) return { phase: 'compile', stop };
  if (t < BACK_START) return { phase: 'compiled', stop };
  // The last one has no next one to announce.
  return { phase: t < NEXT_START || stop === stops - 1 ? 'back' : 'next', stop };
}

/** How far along a stop is, from 0 to 1, for the page to move its effects with. */
export interface TourValues {
  /** The techs of its project lighting up. */
  readonly lit: number;
  /** Its window coming out, and going back. */
  readonly zoom: number;
  readonly compile: number;
  /** It has been seen. */
  readonly passed: boolean;
}

const unit = (value: number) => Math.min(1, Math.max(0, value));

/** How much of a stop has been covered at a position, from 0 to 1. */
export const coveredAt = (position: number, stop: number) => rounded(unit(position - stop));

/** The values of a stop at a position: before it they are the ones of its start, and after it, the ones of its end. */
export function valuesAt(position: number, stop: number): TourValues {
  const t = coveredAt(position, stop);
  /** How much of a part of the stop has been covered, from 0 to 1. */
  const part = (start: number, end: number) => unit((t - start) / (end - start));
  return {
    lit: rounded(part(LIT_START, ZOOM_START)),
    zoom: rounded(part(ZOOM_START, COMPILE_START) - part(BACK_START, BACK_END)),
    compile: rounded(part(COMPILE_START, COMPILED_START)),
    passed: t >= PASSED_START,
  };
}

/** How the panel of a stop is: unseen, seen while its window compiles, or seen with everything done. */
export type TourPanel = 'hidden' | 'shown' | 'ready';

/** The panel of a stop at a position. */
export function panelAt(position: number, stop: number): TourPanel {
  const t = rounded(position - stop);
  if (t < PANEL_START || t >= PANEL_END) return 'hidden';
  return valuesAt(position, stop).compile === 1 ? 'ready' : 'shown';
}
