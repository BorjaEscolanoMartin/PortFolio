import type { NoticeCells } from './cell-progress';

/** How to draw one capture's code layer. Unless they say otherwise, sizes are in pixels of the canvas it is drawn on. */
export interface CompileLayerStyle {
  /** Cells per row and number of rows; the canvas's edge cuts the last ones. */
  columns: number;
  rows: number;
  /** Size of a cell. It may be fractional: the renderer starts each cell on a whole pixel. */
  cellWidth: number;
  cellHeight: number;
  /** Every character a cell can show; a cell with any other one is left blank. */
  characters: string;
  fontFamily: string;
  fontSize: number;
  /** The capture's height in CSS pixels, which sets how the cells advance. */
  height: number;
  /** Color of the characters (CSS color). */
  accentColor: string;
  /** Color behind the characters, which covers the capture (CSS color). */
  backgroundColor: string;
}

/** What each cell shows, row by row from the top left. */
export interface CodeCells {
  characters: ArrayLike<string>;
  /** Brightness of each character, 0 to 1. */
  intensities: ArrayLike<number>;
  /** Where each cell starts, in CSS pixels (see `cellStarts`). */
  starts: ArrayLike<number>;
}

/** One capture's code layer. */
export interface CompileLayer {
  setCells(cells: CodeCells): void;
  /** The capture's mean colors, reduced by `blockColors` for this same grid. The canvas is emptied once drawn. */
  setColors(colors: HTMLCanvasElement): void;
  /** The characters of the notice, which change with its step (see `noticeCells`). */
  setNotice(notice: NoticeCells): void;
  /** Replaces the canvas's content with the layer at `progress` and `cover` (0 to 1, the opacity of everything). */
  draw(target: CanvasRenderingContext2D, progress: number, cover: number): void;
  destroy(): void;
}

/**
 * The drawing side of the effect, behind an injectable dependency: one WebGL context draws
 * every capture and copies the result to each one's own 2D canvas.
 */
export interface CompileRenderer {
  createLayer(style: CompileLayerStyle): CompileLayer;
  /** Calls back once if the browser loses the WebGL context. */
  onContextLost(cb: () => void): void;
  /** Frees the WebGL context and its resources. */
  destroy(): void;
}
