/**
 * When each cell of a capture turns from code into the capture. Everything depends only on
 * the progress and the cell's place, never on time. Distances are in CSS pixels.
 */

/** Distance before a cell starts in which its character may change (the notice). */
export const NOTICE_PX = 50;
/** The longest delay of a cell, as a share of the capture's height. */
export const DELAY_SHARE = 0.3;
/** Distance a cell takes from code to capture, as a share of the capture's height. */
export const ADVANCE_SHARE = 0.34;

/** Advance from which a changed character starts to settle, and at which none changes any more. */
export const NOTICE_FALL = 0.2;
export const NOTICE_END = 0.3;
/** Times the notice's characters change over the whole progress: every 2 %. */
const NOTICE_STEPS = 50;

/** A capture's cells: how many there are, their height and the capture's. */
export interface CellGrid {
  columns: number;
  rows: number;
  cellHeight: number;
  height: number;
}

/** Size of the noise's smooth patches, in cells. */
const PATCH_COLUMNS = 9;
const PATCH_ROWS = 11;
/** Share of the noise that is smooth; the rest is each cell's own. */
const SMOOTH_SHARE = 0.7;

/** A fixed pseudo-random number, from 0 up to but not including 1, for three integers. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(y + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(seed, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The noise that delays each cell, from 0 to 1: mostly smooth patches, partly its own. */
function delayNoise(column: number, row: number, seed: number): number {
  const x = Math.floor(column / PATCH_COLUMNS);
  const y = Math.floor(row / PATCH_ROWS);
  const across = smooth(column / PATCH_COLUMNS - x);
  const down = smooth(row / PATCH_ROWS - y);
  const patch = mix(
    mix(hash(x, y, seed), hash(x + 1, y, seed), across),
    mix(hash(x, y + 1, seed), hash(x + 1, y + 1, seed), across),
    down,
  );
  return SMOOTH_SHARE * patch + (1 - SMOOTH_SHARE) * hash(column, row, seed + 1);
}

/** How far the progress has travelled: at 1, every cell has finished. */
export function travelled(progress: number, height: number): number {
  return progress * ((1 + DELAY_SHARE + ADVANCE_SHARE) * height + NOTICE_PX);
}

/** Where a row starts, without the delay of its cells: how far the progress has to travel to reach it. */
export function rowStart(row: number, cellHeight: number, height: number): number {
  // The centre of a last row cut by the edge counts as the height at most.
  return NOTICE_PX + Math.min(height, (row + 0.5) * cellHeight);
}

/** Where each cell starts, row by row: its row's start plus its own delay, always the same for a seed. */
export function cellStarts({ columns, rows, cellHeight, height }: CellGrid, seed: number): Float64Array {
  return Float64Array.from({ length: columns * rows }, (_, i) => {
    const row = Math.floor(i / columns);
    return rowStart(row, cellHeight, height) + DELAY_SHARE * height * delayNoise(i % columns, row, seed);
  });
}

/** A cell's advance, from 0 (code) to 1 (capture), at a distance past its start. */
export function advanceAt(distance: number, height: number): number {
  return Math.min(1, Math.max(0, distance / (ADVANCE_SHARE * height)));
}

/** The seed of a capture's edge, from its text: each project has its own, always the same. */
export function seedOf(text: string): number {
  let seed = 0;
  for (let i = 0; i < text.length; i += 1) seed = (Math.imul(seed, 31) + text.charCodeAt(i)) | 0;
  return seed;
}

/** The characters that replace the text's in the notice, row by row, for one step. */
export interface NoticeCells {
  characters: string[];
  /** Each cell's lot, from 0 up to but not including 1: it changes when the lot is below its chance. */
  lots: number[];
}

/** The step of the notice's characters, which change every 2 % of progress. */
export function noticeStep(progress: number): number {
  // The margin absorbs products that fall short, as 0.58 × 50 = 28.999…
  return Math.floor(progress * NOTICE_STEPS + 1e-6);
}

/** The chance of a cell showing another character, from 0 to 1, at a distance past its start. */
export function noticeChance(distance: number, height: number): number {
  const rise = distance / NOTICE_PX + 1;
  const fall = (NOTICE_END - advanceAt(distance, height)) / (NOTICE_END - NOTICE_FALL);
  return Math.min(1, Math.max(0, Math.min(rise, fall)));
}

/** The other character of each cell and its lot. They depend only on the text, the seed and the step. */
export function noticeCells(text: ArrayLike<string>, columns: number, seed: number, step: number): NoticeCells {
  const palette = [...new Set(Array.from(text))].filter((char) => char !== ' ');
  const characters: string[] = [];
  const lots: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    // Steps go in pairs of seeds, far from the ones of the delay (seed and seed + 1).
    const index = Math.floor(hash(column, row, seed + 1000 + 2 * step) * palette.length);
    const same = palette[index] === text[i];
    characters.push(palette[same ? (index + 1) % palette.length : index] ?? ' ');
    // In steps of 1/256, so the renderer can keep it in one byte without changing it.
    lots.push(Math.floor(hash(column, row, seed + 1001 + 2 * step) * 256) / 256);
  }
  return { characters, lots };
}
