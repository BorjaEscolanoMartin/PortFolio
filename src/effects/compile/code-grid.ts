import type { ColorGrid, VisiblePart } from './block-colors';

/**
 * What the code layer shows: which character goes in each cell and how bright it is. Pure
 * functions, with no page nor canvas.
 */

/** Spaces between two copies of a line in its row. */
const LINE_GAP = '   ';

/** Brightness of a character where the capture is like its own background. */
const MIN_INTENSITY = 0.2;
/** Share of a cell's pixels whose difference is at or below the cell's. */
const CELL_SHARE = 0.8;
/** Share of the cells whose difference is at or below the reference, the one that gets the full brightness. */
const REFERENCE_SHARE = 0.97;
/** The lowest reference, 0 to 1, for a capture of almost a single color. */
const MIN_REFERENCE = 0.05;

/**
 * The character of each cell, row by row: a line of the text in each row, repeated to fill
 * the width; the lines, repeated to fill the height. What does not fit is cut.
 */
export function layoutCode(text: string, columns: number, rows: number): string[] {
  const lines = text.split('\n').map((line) => Array.from(line + LINE_GAP));
  return Array.from({ length: columns * rows }, (_, i) => {
    const line = lines[Math.floor(i / columns) % lines.length];
    return line[(i % columns) % line.length];
  });
}

/** Pixels as `ImageData` has them: RGBA, 0 to 255 per channel. */
export interface Pixels {
  data: ArrayLike<number>;
  width: number;
  height: number;
}

/** The value in a place of the sorted values (the first is 1), from how many there are of each. */
function valueAt(counts: ArrayLike<number>, place: number): number {
  let value = 0;
  for (let seen = counts[0]; seen < place; seen += counts[value]) value += 1;
  return value;
}

/** The place of a percentile among `total` values: the nearest rank. */
function placeOf(share: number, total: number): number {
  // The margin absorbs products that go over, as 0.55 × 100 = 55.00000000000001.
  return Math.max(1, Math.ceil(share * total - 1e-6));
}

/** The capture's own background: the median of each channel, 0 to 255. */
export function backgroundOf({ data }: Pixels): number[] {
  const counts = [0, 1, 2].map(() => new Uint32Array(256));
  const [red, green, blue] = counts;
  for (let i = 0; i < data.length; i += 4) {
    red[data[i]] += 1;
    green[data[i + 1]] += 1;
    blue[data[i + 2]] += 1;
  }
  const total = data.length / 4;
  // An even number of pixels has two in the middle: their mean, so a negative gets the negative.
  return counts.map((channel) => (valueAt(channel, Math.ceil(total / 2)) + valueAt(channel, Math.floor(total / 2) + 1)) / 2);
}

/** How far the pixel that starts at `at` is from the background: the largest of its three channels, 0 to 255. */
export function differenceAt(data: ArrayLike<number>, at: number, background: ArrayLike<number>): number {
  return Math.max(
    Math.abs(data[at] - background[0]),
    Math.abs(data[at + 1] - background[1]),
    Math.abs(data[at + 2] - background[2]),
  );
}

/** Differences go in halves of a level, as the background does: 0, 0.5, 1 … 255. */
const STEPS_PER_LEVEL = 2;
const DIFFERENCE_STEPS = 255 * STEPS_PER_LEVEL + 1;

/**
 * The brightness of each cell's character, row by row, from how much the capture differs
 * from its own background there. The pixels fill the grid's box.
 */
export function cellIntensities(pixels: Pixels, grid: ColorGrid): number[] {
  const { data, width, height } = pixels;
  const { columns, rows } = grid;
  const background = backgroundOf(pixels);
  /** The first pixel of each cell along one side, and the end of the last one; a pixel is where its centre is. */
  const starts = (cells: number, cellSize: number, boxSize: number, size: number) =>
    Array.from({ length: cells + 1 }, (_, cell) => Math.min(size, Math.ceil((cell * cellSize * size) / boxSize - 0.5)));
  const lefts = starts(columns, grid.cellWidth, grid.width, width);
  const tops = starts(rows, grid.cellHeight, grid.height, height);

  const differences = new Uint16Array(columns * rows);
  const cellCounts = new Uint32Array(DIFFERENCE_STEPS);
  const allCounts = new Uint32Array(DIFFERENCE_STEPS);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const total = (lefts[column + 1] - lefts[column]) * (tops[row + 1] - tops[row]);
      // A sliver at the edge may have no pixel: it stays at 0.
      if (total > 0) {
        cellCounts.fill(0);
        for (let y = tops[row]; y < tops[row + 1]; y += 1) {
          for (let x = lefts[column]; x < lefts[column + 1]; x += 1) {
            cellCounts[differenceAt(data, (y * width + x) * 4, background) * STEPS_PER_LEVEL] += 1;
          }
        }
        differences[row * columns + column] = valueAt(cellCounts, placeOf(CELL_SHARE, total));
      }
      allCounts[differences[row * columns + column]] += 1;
    }
  }
  const reference = Math.max(
    MIN_REFERENCE * 255 * STEPS_PER_LEVEL,
    valueAt(allCounts, placeOf(REFERENCE_SHARE, columns * rows)),
  );
  return Array.from(differences, (difference) => MIN_INTENSITY + (1 - MIN_INTENSITY) * Math.min(1, difference / reference));
}

/** Where one side of a covering image starts, for one value of a computed `object-position`. */
function offsetOf(position: string, free: number): number {
  // `50%`, `10px` or, from the right or the bottom, `calc(100% - 10px)`.
  let offset = 0;
  for (const [, sign, value, unit] of position.matchAll(/([+-]?)\s*([\d.]+)(px|%)/g)) {
    offset += (sign === '-' ? -1 : 1) * Number(value) * (unit === '%' ? free / 100 : 1);
  }
  return offset;
}

/** The part of an image that is seen in its box, from its computed `object-fit` and `object-position`. */
export function visiblePart(
  image: { width: number; height: number },
  box: { width: number; height: number },
  { objectFit, objectPosition }: { objectFit: string; objectPosition: string },
): VisiblePart {
  // Only `cover` crops; the rest count whole (see NOTES.md).
  if (objectFit !== 'cover') return { x: 0, y: 0, width: image.width, height: image.height };
  const scale = Math.max(box.width / image.width, box.height / image.height);
  const [width, height] = [box.width / scale, box.height / scale];
  const [left = '50%', top = '50%'] = objectPosition.match(/calc\([^)]*\)|\S+/g) ?? [];
  /** Where the visible part starts along one side, kept inside the image. */
  const start = (position: string, boxSide: number, imageSide: number, side: number) =>
    Math.max(0, Math.min(imageSide - side, -offsetOf(position, boxSide - imageSide * scale) / scale));
  return {
    x: start(left, box.width, image.width, width),
    y: start(top, box.height, image.height, height),
    width,
    height,
  };
}
