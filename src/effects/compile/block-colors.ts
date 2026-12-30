/**
 * The mean colors a capture's blocks and pixels are painted with. The browser reduces the
 * capture, so the full image is never read back nor uploaded to WebGL.
 */

/** One size of square: how many fit in a cell, and where its colors start, in columns and rows of cells. */
export interface ColorLevel {
  across: number;
  down: number;
  x: number;
  y: number;
}

/** The sizes in the reduced image: a quarter of a cell's width, half, the whole width, and the cell. */
export const COLOR_LEVELS: readonly ColorLevel[] = [
  { across: 4, down: 8, x: 0, y: 0 },
  { across: 2, down: 4, x: 0, y: 8 },
  { across: 1, down: 2, x: 2, y: 8 },
  { across: 1, down: 1, x: 3, y: 8 },
];
/** Size of the reduced image, in points per column and per row of cells. */
export const COLORS_ACROSS = 4;
export const COLORS_DOWN = 12;

/** The capture's box and its cells, in CSS pixels. The last column and row may go past the box. */
export interface ColorGrid {
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  width: number;
  height: number;
}

/** The part of the image that is seen in the box, in pixels of the image. */
export interface VisiblePart {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The visible part of an image, at its own size. It is cropped before changing its size:
 * when it does, the browser also mixes in what is just outside.
 */
export function cropVisible(image: CanvasImageSource, visible: VisiblePart): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(visible.width));
  canvas.height = Math.max(1, Math.round(visible.height));
  canvas.getContext('2d')!.drawImage(
    image,
    visible.x, visible.y, visible.width, visible.height,
    0, 0, canvas.width, canvas.height,
  );
  return canvas;
}

/** Reduces the visible part of an image to the mean colors of its squares, with every size in one image. */
export function blockColors(image: CanvasImageSource, visible: VisiblePart, grid: ColorGrid): HTMLCanvasElement {
  const { columns, rows } = grid;
  const cropped = cropVisible(image, visible);
  const canvas = document.createElement('canvas');
  canvas.width = columns * COLORS_ACROSS;
  canvas.height = rows * COLORS_DOWN;
  const context = canvas.getContext('2d')!;
  const [smallest, ...larger] = COLOR_LEVELS;
  // Squares cut by the box's edge stay partly transparent, so they weigh less in the larger sizes.
  const width = (grid.width / grid.cellWidth) * smallest.across;
  const height = (grid.height / grid.cellHeight) * smallest.down;
  // Enlarging with high quality makes Chrome compile another shader the first time (see NOTES.md).
  context.imageSmoothingQuality = width > cropped.width ? 'low' : 'high';
  context.drawImage(cropped, 0, 0, width, height);
  // The browser may leave a thin last square empty: it takes the color of the one before it.
  const [lastColumn, lastRow] = [Math.ceil(width) - 1, Math.ceil(height) - 1];
  context.globalCompositeOperation = 'destination-over';
  context.drawImage(canvas, 0, lastRow - 1, canvas.width, 1, 0, lastRow, canvas.width, 1);
  context.drawImage(canvas, lastColumn - 1, 0, 1, canvas.height, lastColumn, 0, 1, canvas.height);
  context.globalCompositeOperation = 'source-over';
  context.imageSmoothingQuality = 'high';
  // Each size is the exact half of the previous one; the cell, of its two squares.
  let from = smallest;
  for (const level of larger) {
    context.drawImage(
      canvas,
      from.x * columns, from.y * rows, columns * from.across, rows * from.down,
      level.x * columns, level.y * rows, columns * level.across, rows * level.down,
    );
    from = level;
  }
  return canvas;
}
