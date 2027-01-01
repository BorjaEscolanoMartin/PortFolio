import { describe, expect, it } from 'vitest';
import { advanceAt, cellStarts, noticeCells, noticeChance, noticeStep, rowStart, seedOf, travelled, type CellGrid } from './cell-progress';

/** Captures of the demo's sizes, a low one, and one whose height holds whole rows. */
const GRIDS: CellGrid[] = [
  { columns: 182, rows: 46, cellHeight: 13.2, height: 600 },
  { columns: 91, rows: 28, cellHeight: 13.2, height: 365.6 },
  { columns: 28, rows: 8, cellHeight: 13.2, height: 101 },
  { columns: 20, rows: 10, cellHeight: 13.2, height: 132 },
];
const SEEDS = [0, 7, -123456];

/** Every cell's advance at a progress. */
function advances(grid: CellGrid, seed: number, progress: number): number[] {
  const at = travelled(progress, grid.height);
  return Array.from(cellStarts(grid, seed), (start) => advanceAt(at - start, grid.height));
}

/** Each cell's delay, as a share of the height: its start past its row's. */
function delays(grid: CellGrid, seed: number): number[] {
  return Array.from(cellStarts(grid, seed), (start, i) => {
    const row = (i - (i % grid.columns)) / grid.columns;
    return (start - rowStart(row, grid.cellHeight, grid.height)) / grid.height;
  });
}

/** The mean of the squared differences between the delays of two cells `columns` and `rows` apart. */
function meanSquare(grid: CellGrid, values: number[], columns: number, rows: number): number {
  let sum = 0;
  for (let row = 0; row + rows < grid.rows; row += 1) {
    for (let column = 0; column + columns < grid.columns; column += 1) {
      const i = row * grid.columns + column;
      sum += (values[i] - values[i + rows * grid.columns + columns]) ** 2;
    }
  }
  return sum / ((grid.rows - rows) * (grid.columns - columns));
}

describe('cell progress', () => {
  it('S-compile: the advance is 0 in every cell with progress 0 and 1 in every cell with progress 1, and never goes down in any cell when the progress goes up', () => {
    for (const grid of GRIDS) {
      for (const seed of SEEDS) {
        const label = `${grid.columns} × ${grid.rows}, seed ${seed}`;
        expect(advances(grid, seed, 0).findIndex((value) => value !== 0), `${label}, cell not at 0 with progress 0`).toBe(-1);
        expect(advances(grid, seed, 1).findIndex((value) => value !== 1), `${label}, cell not at 1 with progress 1`).toBe(-1);
        let previous = advances(grid, seed, 0);
        for (let step = 1; step <= 100; step += 1) {
          const now = advances(grid, seed, step / 100);
          expect(now.findIndex((value, i) => value < previous[i]), `${label}, cell that goes down at ${step} %`).toBe(-1);
          previous = now;
        }
      }
    }
  });

  it("S-compile: the distance and the advance follow the spec's formula", () => {
    // Worked out by hand for a height of 600 px: 1.64 × 600 + 50 = 1034 and 0.34 × 600 = 204.
    for (const [progress, expected] of [[0, 0], [0.5, 517], [1, 1034]]) {
      expect(travelled(progress, 600), `travelled at ${progress}`).toBeCloseTo(expected, 6);
    }
    for (const [distance, expected] of [[-10, 0], [0, 0], [102, 0.5], [204, 1], [300, 1]]) {
      expect(advanceAt(distance, 600), `advance at ${distance} px`).toBeCloseTo(expected, 6);
    }
    // Without the delay: 50 + the centre, which in the last row (600.6) counts as the height.
    for (const [row, expected] of [[0, 56.6], [1, 69.8], [45, 650]]) {
      expect(rowStart(row, 13.2, 600), `start of row ${row}`).toBeCloseTo(expected, 6);
    }
  });

  it('S-compile: the edge is irregular: the cells of a row do not all start at once, and any delay is between 0 and 30 % of the height; with the same capture and size, the delays are always the same', () => {
    for (const grid of GRIDS) {
      for (const seed of SEEDS) {
        const label = `${grid.columns} × ${grid.rows}, seed ${seed}`;
        const values = delays(grid, seed);
        expect(values).toHaveLength(grid.columns * grid.rows);
        // The start is added and taken away again, so a delay of 0 may come out a hair below.
        expect(values.findIndex((delay) => delay < -1e-9 || delay >= 0.3), `${label}, cell with its delay out of range`).toBe(-1);
        for (let row = 0; row < grid.rows; row += 1) {
          const inRow = values.slice(row * grid.columns, (row + 1) * grid.columns);
          expect(Math.max(...inRow) - Math.min(...inRow), `${label}, spread of row ${row}`).toBeGreaterThan(0.03);
        }
        expect(delays(grid, seed), `${label}, again`).toEqual(values);
      }
    }
    // A large grid uses the whole range.
    const large = delays(GRIDS[0], 0);
    expect(Math.min(...large)).toBeLessThan(0.05);
    expect(Math.max(...large)).toBeGreaterThan(0.25);
  });

  it('S-compile: 70 % of the noise is smooth, with a patch about every 9 columns and 11 rows, and 30 % is each cell\'s own', () => {
    // Large enough for the means to hardly depend on the seed.
    const grid: CellGrid = { columns: 600, rows: 660, cellHeight: 13.2, height: 8712 };
    for (const seed of SEEDS) {
      const values = delays(grid, seed);
      // Cells this far apart have nothing in common.
      const apart = meanSquare(grid, values, 60, 0);
      const ratio = (columns: number, rows: number) => meanSquare(grid, values, columns, rows) / apart;
      // Side by side, almost all the difference is the cell's own share: with 30 %, about a quarter.
      // Nearly half a patch away, the smooth share adds as much again; smaller patches add more.
      for (const [columns, rows, low, high] of [[1, 0, 0.21, 0.32], [0, 1, 0.21, 0.32], [4, 0, 0.42, 0.5], [0, 5, 0.42, 0.5]]) {
        const label = `seed ${seed}, ${columns} columns and ${rows} rows apart`;
        expect(ratio(columns, rows), label).toBeGreaterThan(low);
        expect(ratio(columns, rows), label).toBeLessThan(high);
      }
    }
  });

  it("NOTES: seed of the edge: it comes from the capture's text, always the same, and another text gives another edge", () => {
    const text = "const tuytu = { web: 'React 19 + TypeScript' };";
    // As long as the first one, and with the same characters.
    const other = "const tuytu = { web: 'TypeScript + React 19' };";
    const grid = GRIDS[0];
    expect(delays(grid, seedOf(text))).toEqual(delays(grid, seedOf(text)));
    expect(delays(grid, seedOf(text))).not.toEqual(delays(grid, seedOf(other)));
  });

  it('S-compile: in the notice, the chance of a change goes up from 0 to 1 between the distances -50 and 0; no character changes before it, nor from the advance 0.3 on; the characters come from the text itself and change every 2 % of progress; with the same progress they are always the same', () => {
    // Height 600: the advance is 0.2 at 40.8 px and 0.3 at 61.2 px.
    for (const [distance, expected] of [[-600, 0], [-50, 0], [-37.5, 0.25], [-25, 0.5], [0, 1], [40.8, 1], [51, 0.5], [61.2, 0], [500, 0]]) {
      expect(noticeChance(distance, 600), `chance at ${distance} px`).toBeCloseTo(expected, 6);
    }
    expect(noticeChance(61.3, 600), 'chance just past the advance 0.3').toBe(0);
    // With half the height the rise is the same, in pixels, and the fall takes half the distance.
    for (const [distance, expected] of [[-37.5, 0.25], [-25, 0.5], [20.4, 1], [25.5, 0.5], [30.6, 0]]) {
      expect(noticeChance(distance, 300), `chance at ${distance} px, height 300`).toBeCloseTo(expected, 6);
    }

    // A new step every 2 %, also where the product falls a hair short (0.58 × 50 = 28.999…).
    for (let percent = 0; percent <= 100; percent += 1) {
      expect(noticeStep(percent / 100), `step at ${percent} %`).toBe(Math.floor(percent / 2));
    }

    const text = "const tuytu = { web: 'React' };";
    const columns = 40;
    const base = Array.from({ length: 1200 }, (_, i) => text[i % text.length]);
    const seed = seedOf(text);
    const cells = noticeCells(base, columns, seed, 7);
    expect(cells.characters).toHaveLength(base.length);
    // Blanks are filled too, and a cell never changes to its own character.
    expect(cells.characters.filter((char) => char === ' ' || !text.includes(char)), 'characters out of the text').toEqual([]);
    expect(cells.characters.findIndex((char, i) => char === base[i]), 'cell with its own character').toBe(-1);
    // Every character of the text appears.
    expect(new Set(cells.characters)).toEqual(new Set(text.replaceAll(' ', '')));

    /** Share of the cells that change at a chance. */
    const changed = (chance: number) => cells.lots.filter((lot) => lot < chance).length / base.length;
    expect(changed(0)).toBe(0);
    expect(changed(0.25)).toBeCloseTo(0.25, 1);
    expect(changed(0.5)).toBeCloseTo(0.5, 1);
    expect(changed(1)).toBe(1);

    // The lot has nothing to do with the character: the first cells to change show any of them.
    expect(new Set(cells.characters.filter((_, i) => cells.lots[i] < 0.25))).toEqual(new Set(cells.characters));

    // Along a row and down a column, both vary from cell to cell.
    const row = base.slice(0, columns).map((_, i) => i + 5 * columns);
    const column = Array.from({ length: base.length / columns }, (_, i) => 5 + i * columns);
    for (const [name, places] of Object.entries({ row, column })) {
      expect(new Set(places.map((i) => cells.characters[i])).size, `characters in a ${name}`).toBeGreaterThan(5);
      expect(new Set(places.map((i) => cells.lots[i])).size, `lots in a ${name}`).toBeGreaterThan(20);
    }

    expect(noticeCells(base, columns, seed, 7), 'the same step, again').toEqual(cells);
    const next = noticeCells(base, columns, seed, 8);
    const same = next.characters.filter((char, i) => char === cells.characters[i]).length / base.length;
    expect(same, 'share of characters that stay in the next step').toBeLessThan(0.2);
    expect(next.lots, 'lots of the next step').not.toEqual(cells.lots);
    const another = noticeCells(base, columns, seed + 1, 7);
    expect(another.characters, 'characters of another seed').not.toEqual(cells.characters);
    expect(another.lots, 'lots of another seed').not.toEqual(cells.lots);
  });
});
