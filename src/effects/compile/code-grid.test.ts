import { describe, expect, it } from 'vitest';
import { backgroundOf, cellIntensities, differenceAt, layoutCode, visiblePart, type Pixels } from './code-grid';

/** Pixels with a color at each point. */
function image(width: number, height: number, colorAt: (x: number, y: number) => readonly number[]): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set([...colorAt(x, y), 255], (y * width + x) * 4);
  }
  return { data, width, height };
}

/** The grid of a box, with cells that may go past its right and bottom edges. */
function gridOf(width: number, height: number, cellWidth: number, cellHeight: number) {
  return { columns: Math.ceil(width / cellWidth), rows: Math.ceil(height / cellHeight), cellWidth, cellHeight, width, height };
}

/** A fixed list of numbers from 0 to 255 that look random. */
function noise(length: number): number[] {
  let value = 7;
  return Array.from({ length }, () => {
    value = (value * 1103515245 + 12345) % 2 ** 31;
    return Math.floor(value / 2 ** 16) % 256;
  });
}

describe('code grid', () => {
  it('S-compile: each row is a line of the text, in order, repeated with three spaces between copies to fill the width and cut at the edge, and the lines are repeated to fill the height', () => {
    /** The rows as texts. */
    const rows = (text: string, columns: number, count: number) => {
      const cells = layoutCode(text, columns, count);
      expect(cells).toHaveLength(columns * count);
      return Array.from({ length: count }, (_, row) => cells.slice(row * columns, (row + 1) * columns).join(''));
    };
    expect(rows('ab c\nlonger than a row\n  x', 13, 7)).toEqual([
      'ab c   ab c  ',
      'longer than a',
      '  x     x    ',
      'ab c   ab c  ',
      'longer than a',
      '  x     x    ',
      'ab c   ab c  ',
    ]);
    // Fewer rows than lines, and an empty line.
    expect(rows('a\n\nb\nc', 5, 3)).toEqual(['a   a', '     ', 'b   b']);
    // One cell per character, also for those that take two units in a JavaScript text.
    expect(layoutCode('a😀é', 7, 1)).toEqual(['a', '😀', 'é', ' ', ' ', ' ', 'a']);
  });

  it('S-compile: the background is the median of each channel, and the difference of a pixel is the largest of the three', () => {
    // Each channel has its median in a different pixel, and none is the mean.
    const odd = image(5, 1, (x) => [[10, 200, 90], [20, 0, 91], [30, 220, 255], [255, 210, 0], [250, 230, 92]][x]);
    expect(backgroundOf(odd)).toEqual([30, 210, 91]);
    // With an even number, the mean of the two in the middle (see NOTES.md).
    const even = image(2, 2, (x, y) => [[0, 5, 9], [10, 5, 9], [21, 6, 9], [255, 7, 9]][y * 2 + x]);
    expect(backgroundOf(even)).toEqual([15.5, 5.5, 9]);

    const background = [100, 50, 200];
    const { data } = image(5, 1, (x) => [[100, 50, 200], [130, 45, 201], [101, 10, 190], [98, 55, 140], [0, 255, 200]][x]);
    expect([0, 1, 2, 3, 4].map((i) => differenceAt(data, i * 4, background))).toEqual([0, 30, 40, 60, 205]);
  });

  it('S-compile: the intensity is 0.2 in a cell like the background and 1 in one at the reference or above, and linear in between', () => {
    // 100 cells of 5 × 4 pixels: the reference is the 97th from the lowest difference.
    const grid = gridOf(50, 40, 5, 4);
    const differences = Array(100).fill(0);
    for (const [cell, difference] of [[3, 20], [17, 40], [28, 60], [41, 80], [55, 90], [60, 95], [72, 100], [80, 101], [94, 180], [99, 230]]) {
      differences[cell] = difference;
    }
    const cellAt = (x: number, y: number) => Math.floor(y / 4) * 10 + Math.floor(x / 5);
    const got = cellIntensities(image(50, 40, (x, y) => [10, 10 + differences[cellAt(x, y)], 10]), grid);
    expect(got).toHaveLength(100);
    for (const [cell, difference] of differences.entries()) {
      expect(got[cell], `cell ${cell}, difference ${difference}`).toBeCloseTo(0.2 + 0.8 * Math.min(1, difference / 100), 10);
    }

    // A cell's difference is the 80th percentile of its 20 pixels: 4 of them do not count, 5 do.
    const inside = (x: number, y: number) => (y % 4) * 5 + (x % 5);
    const some = image(50, 40, (x, y) => {
      const different = cellAt(x, y) === 12 ? 4 : cellAt(x, y) === 13 ? 5 : cellAt(x, y) >= 90 ? 20 : 0;
      return [inside(x, y) < different ? 210 : 10, 10, 10];
    });
    expect(cellIntensities(some, grid)[12], '4 pixels of 20').toBeCloseTo(0.2, 10);
    expect(cellIntensities(some, grid)[13], '5 pixels of 20').toBeCloseTo(1, 10);

    // The reference is never below 0.05, 12.75 levels: a hardly visible difference does not get the full brightness.
    for (const [difference, intensity] of [[5, 0.2 + (0.8 * 5) / 12.75], [12, 0.2 + (0.8 * 12) / 12.75], [13, 1]]) {
      const faint = cellIntensities(image(50, 40, (x, y) => [10, 10, 10 + (cellAt(x, y) >= 90 ? difference : 0)]), grid);
      expect(faint[95], `all the differences, ${difference}`).toBeCloseTo(intensity, 10);
    }
  });

  it('NOTES: cells of the intensity: a pixel belongs to the cell its centre is in, also with cells of a fractional size cut by the edge', () => {
    // 23 × 27 px in cells of 2.4 × 5.2: 10 columns and 6 rows, the last ones cut. One lit cell at a
    // time, so small that a single row or column of pixels in the wrong cell shows.
    const grid = gridOf(23, 27, 2.4, 5.2);
    for (let lit = 0; lit < 60; lit += 1) {
      const pixels = image(23, 27, (x, y) =>
        Math.floor((y + 0.5) / 5.2) * 10 + Math.floor((x + 0.5) / 2.4) === lit ? [200, 200, 200] : [10, 10, 10]);
      expect(cellIntensities(pixels, grid).map((value) => Number(value.toFixed(6))), `cell ${lit}`)
        .toEqual(Array.from({ length: 60 }, (_, i) => (i === lit ? 1 : 0.2)));
    }
    // A last row thinner than a pixel has none of its own: it stays as the background, below a lit cell too.
    const sliver = cellIntensities(image(20, 13, (x) => (x < 7 ? [200, 200, 200] : [10, 10, 10])), gridOf(20.1, 13.3, 6.7, 13.2));
    expect(sliver).toEqual([1, 0.2, 0.2, 0.2, 0.2, 0.2]);
  });

  it('NOTES: read pixels: fewer pixels than the box, in the same proportions, give each cell its intensity', () => {
    // A 1200 × 600 box, read at 632 × 316, in cells of 6.6 × 13.2: each cell of a brightness of its own.
    const grid = gridOf(1200, 600, 6.6, 13.2);
    const brightness = noise(grid.columns * grid.rows).map((value, i) => (i % 3 === 0 ? value : 10));
    const read = (width: number, height: number) =>
      cellIntensities(
        image(width, height, (x, y) => {
          const column = Math.floor(((x + 0.5) * 1200) / width / 6.6);
          const row = Math.floor(((y + 0.5) * 600) / height / 13.2);
          return Array(3).fill(brightness[row * grid.columns + column]);
        }),
        grid,
      );
    const whole = read(1200, 600);
    expect(new Set(whole).size, 'different intensities').toBeGreaterThan(100);
    expect(read(632, 316)).toEqual(whole);
  });

  it('S-compile: a capture and its negative give the same intensities', () => {
    // An odd and an even number of pixels.
    for (const [width, height] of [[41, 27], [40, 27]]) {
      const values = noise(width * height * 3);
      const colorAt = (x: number, y: number) => {
        const at = (y * width + x) * 3;
        // Dark on one half and light on the other: with an even width, the middle is between both.
        return values.slice(at, at + 3).map((value) => Math.floor(x < width / 2 ? value / 8 : 100 + value / 2));
      };
      const grid = gridOf(width, height, 6.6, 5);
      const intensities = cellIntensities(image(width, height, colorAt), grid);
      const negative = cellIntensities(image(width, height, (x, y) => colorAt(x, y).map((value) => 255 - value)), grid);
      expect(new Set(intensities).size, 'different intensities').toBeGreaterThan(5);
      expect(negative, `${width} × ${height}`).toEqual(intensities);
    }
  });

  it('S-compile: a capture of a single color gives 0.2 in every cell', () => {
    for (const color of [[0, 0, 0], [255, 255, 255], [12, 200, 77]]) {
      const got = cellIntensities(image(40, 27, () => color), gridOf(40, 27, 6.6, 13.2));
      expect(got, String(color)).toEqual(Array(7 * 3).fill(0.2));
    }
  });

  it('S-compile: with the capture cropped by object-fit: cover, only its visible part counts', () => {
    const cover = (objectPosition: string) => ({ objectFit: 'cover', objectPosition });
    // Wider and taller than its box, at half its size and at twice.
    expect(visiblePart({ width: 400, height: 100 }, { width: 100, height: 50 }, cover('50% 50%'))).toEqual({ x: 100, y: 0, width: 200, height: 100 });
    expect(visiblePart({ width: 100, height: 400 }, { width: 200, height: 100 }, cover('50% 50%'))).toEqual({ x: 0, y: 175, width: 100, height: 50 });
    // The position moves it: in percentages, in pixels of the page, and from the far edge.
    const wide = (position: string) => visiblePart({ width: 400, height: 100 }, { width: 100, height: 50 }, cover(position)).x;
    expect(['0% 50%', '100% 50%', '25% 0%', '-30px 0px', 'calc(100% + 10px) 0%', 'calc(50% - 10px) 0%'].map(wide)).toEqual([0, 200, 50, 60, 180, 120]);
    const tall = (position: string) => visiblePart({ width: 100, height: 400 }, { width: 200, height: 100 }, cover(position)).y;
    expect(['50% 0%', '50% 100%', '0px -30px', '0% calc(100% + 10px)'].map(tall)).toEqual([0, 350, 15, 345]);
    // Without cropping, all of it.
    expect(visiblePart({ width: 400, height: 100 }, { width: 100, height: 50 }, { objectFit: 'fill', objectPosition: '50% 50%' }))
      .toEqual({ x: 0, y: 0, width: 400, height: 100 });

    // A capture between two loud bands that its box leaves out: the same as the capture on its own.
    const values = noise(40 * 26);
    const own = (x: number, y: number) => [values[y * 40 + x] / 4, 20, 30];
    const whole = image(100, 26, (x, y) => (x < 30 || x >= 70 ? [255, 0, 255] : own(x - 30, y)));
    const seen = visiblePart(whole, { width: 40, height: 26 }, cover('50% 50%'));
    const cropped = image(seen.width, seen.height, (x, y) => {
      const at = ((y + seen.y) * whole.width + x + seen.x) * 4;
      return [0, 1, 2].map((channel) => whole.data[at + channel]);
    });
    const grid = gridOf(40, 26, 6.6, 13.2);
    expect(cellIntensities(cropped, grid)).toEqual(cellIntensities(image(40, 26, own), grid));
    expect(cellIntensities(cropped, grid)).not.toEqual(cellIntensities(whole, gridOf(100, 26, 16.5, 13.2)));
  });

  it('NOTES: position of a cropped capture: a position that leaves part of the box empty is kept inside the capture', () => {
    const part = (objectPosition: string) =>
      visiblePart({ width: 400, height: 100 }, { width: 100, height: 50 }, { objectFit: 'cover', objectPosition });
    expect([part('20px 0px'), part('-500px 0px'), part('50% 20px')]).toEqual([
      { x: 0, y: 0, width: 200, height: 100 },
      { x: 200, y: 0, width: 200, height: 100 },
      { x: 100, y: 0, width: 200, height: 100 },
    ]);
  });
});
