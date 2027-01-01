import { layoutSize } from '../../lib/layout-size';
import type { blockColors, ColorGrid } from './block-colors';
import { cellStarts, noticeCells, noticeStep, seedOf } from './cell-progress';
import { cellIntensities, layoutCode, visiblePart, type Pixels } from './code-grid';
import type { readPixels } from './read-pixels';
import type { CompileLayer } from './renderer';
import type { SharedRenderer } from './shared-renderer';
import type { StepQueue } from './step-queue';

/** What the canvas of a capture needs from outside, so unit tests control it. */
export interface CodeCanvasDeps {
  /** Calls back once the image has been shown (loaded and decoded), or `onFail` if it cannot be; returns a cancel function. */
  onImageShown(img: HTMLImageElement, cb: () => void, onFail: () => void): () => void;
  /** Loads the font and resolves with the family to draw with (`monospace` if it fails). */
  loadFont(family: string, size: number): Promise<string>;
  /** Width of one character of a monospace font, in pixels (`font` as in CSS). */
  measureAdvance(font: string): number;
  /** Calls back when the element enters or leaves the screen, widened by `rootMargin`; returns a stop function. */
  onViewportChange(el: HTMLElement, cb: (inViewport: boolean) => void, rootMargin: string): () => void;
  /** Calls back when the element's size changes; returns a stop function. */
  onSizeChange(el: HTMLElement, cb: () => void): () => void;
  /** Schedules a callback before the next repaint. */
  requestFrame(cb: () => void): number;
  /** Cancels a callback scheduled with `requestFrame`. */
  cancelFrame(id: number): void;
  readPixels: (...args: Parameters<typeof readPixels>) => Pixels;
  blockColors: typeof blockColors;
  /** The renderer all the instances share. */
  renderer: SharedRenderer;
  /** Where all the instances analyse their captures, one step per frame. */
  queue: StepQueue;
}

/** What the code of a capture says and looks like. */
export interface CodeStyle {
  code: string;
  /** CSS colors. */
  accentColor: string;
  backgroundColor: string;
  /** Character size, in CSS pixels. It sets the size of the cells, and so how many there are. */
  fontSize: number;
  fontFamily: string;
}

/** The canvas with a capture's code layer, over its image. */
export interface CodeCanvas {
  /** Sets the state to draw. It is drawn on the next frame, if the capture is on screen or near. */
  show(progress: number, cover: number): void;
  /** Whether it has something drawn that covers the capture. */
  covers(): boolean;
  /** Leaves only the capture, for good: without the canvas, and with nothing pending. */
  remove(): void;
  /** Also gives the shared renderer up, and the container its position back. */
  destroy(): void;
}

/** Distance between rows, relative to the character size. */
const LINE_HEIGHT = 1.2;
/** The most canvas pixels per CSS pixel. */
const MAX_DENSITY = 2;
/** Near: less than one screen above or below the visible area. */
const NEAR_MARGIN = '100% 0px';

/** Whether the canvas has nothing to show: the whole capture is seen. */
const isBlank = (progress: number, cover: number) => progress === 1 || cover === 0;

/** `onFail` is called once it is known that the layer cannot be made, or that it is lost; never once removed. */
export function createCodeCanvas(
  shot: HTMLElement,
  image: HTMLImageElement,
  { code, accentColor, backgroundColor, fontSize, fontFamily }: CodeStyle,
  deps: CodeCanvasDeps,
  onFail: () => void,
): CodeCanvas {
  const renderer = deps.renderer.use(fail);
  const canvas = document.createElement('canvas');
  // Decorative: the capture's alt text describes it.
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.position = 'absolute';
  canvas.style.pointerEvents = 'none';

  /** Undoes what is waiting or observing; empty once stopped. */
  const stops: (() => void)[] = [];
  let isRemoved = false;
  let near = false;
  /** The family the characters are drawn with, once the font has loaded. */
  let family: string | null = null;
  /** The layer has to be made, or made again, when the capture is near. */
  let isStale = true;
  let cancelAnalysis = () => {};

  let context: CanvasRenderingContext2D | null = null;
  let layer: CompileLayer | null = null;
  /** The canvas's pixels for the current layer; it takes them when it is next drawn. */
  let bitmap = { width: 0, height: 0 };
  /** Writes the characters of the notice when their step changes. */
  let updateNotice: (progress: number) => void = () => {};

  let state = { progress: 0, cover: 0 };
  /** What the canvas shows is blank, as it starts. */
  let isShownBlank = true;
  /** The state, or the layer, has changed since the last drawing. */
  let isDirty = false;
  let frame: number | null = null;
  /** Undoes the position the container needed for the canvas. */
  let restorePosition = () => {};

  /** Puts the canvas exactly over the image, at its size. */
  function placeCanvas({ width, height }: { width: number; height: number }) {
    canvas.style.left = `${image.offsetLeft}px`;
    canvas.style.top = `${image.offsetTop}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  function sizeBitmap() {
    // Setting them empties the canvas, even with the same value.
    if (canvas.width !== bitmap.width) canvas.width = bitmap.width;
    if (canvas.height !== bitmap.height) canvas.height = bitmap.height;
  }

  /** Analyses the capture and makes its layer, one step per frame, if it is time to. */
  function prepare() {
    // Removed: the font may arrive later.
    if (isRemoved || !isStale || !near || family === null) return;
    const box = layoutSize(image);
    // Hidden: its size will change when it is shown.
    if (box.width === 0 || box.height === 0) return;
    if (renderer.get() === null) {
      fail();
      return;
    }
    isStale = false;
    const loadedFamily = family;
    const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
    const cellWidth = deps.measureAdvance(`${fontSize * density}px ${loadedFamily}`) / density;
    const cellHeight = fontSize * LINE_HEIGHT;
    const grid: ColorGrid = { ...box, cellWidth, cellHeight, columns: Math.ceil(box.width / cellWidth), rows: Math.ceil(box.height / cellHeight) };
    const visible = visiblePart({ width: image.naturalWidth, height: image.naturalHeight }, box, getComputedStyle(image));

    let pixels: Pixels;
    let intensities: number[];
    let colors: HTMLCanvasElement;
    cancelAnalysis = deps.queue.add([
      () => {
        try {
          pixels = deps.readPixels(image, visible, box.width, box.height);
        } catch {
          // From another origin without CORS: only the capture.
          fail();
        }
      },
      () => {
        intensities = cellIntensities(pixels, grid);
      },
      () => {
        colors = deps.blockColors(image, visible, grid);
      },
      () => mount(grid, density, loadedFamily, intensities, colors),
    ]);
  }

  /** Replaces the layer with one for the capture's current size. */
  function mount(grid: ColorGrid, density: number, loadedFamily: string, intensities: number[], colors: HTMLCanvasElement) {
    const { columns, rows } = grid;
    const base = layoutCode(code, columns, rows);
    const seed = seedOf(code);
    const next = renderer.get()!.createLayer({
      columns,
      rows,
      cellWidth: grid.cellWidth * density,
      cellHeight: grid.cellHeight * density,
      characters: code,
      fontFamily: loadedFamily,
      fontSize: fontSize * density,
      height: grid.height,
      accentColor,
      backgroundColor,
    });
    next.setCells({ characters: base, intensities, starts: cellStarts(grid, seed) });
    next.setColors(colors);
    let written: number | undefined;
    updateNotice = (progress) => {
      const step = noticeStep(progress);
      if (step === written) return;
      written = step;
      next.setNotice(noticeCells(base, columns, seed, step));
    };
    layer?.destroy();
    layer = next;
    bitmap = { width: Math.round(grid.width * density), height: Math.round(grid.height * density) };

    if (context === null) {
      // First of all, as the image's place is measured from it.
      if (getComputedStyle(shot).position === 'static') restorePosition = positionShot();
      image.after(canvas);
      placeCanvas(grid);
      context = canvas.getContext('2d')!;
    }
    // With something on it, the canvas keeps the old drawing, stretched, until the new one replaces it.
    if (isShownBlank) sizeBitmap();
    if (!isShownBlank || !isBlank(state.progress, state.cover)) isDirty = true;
    requestDraw();
  }

  /** Makes the container the one the canvas is placed from; returns how to undo it. */
  function positionShot() {
    const hadStyle = shot.hasAttribute('style');
    shot.style.position = 'relative';
    return () => {
      // A position that other code has set meanwhile is not the effect's to take away.
      if (shot.style.position === 'relative') shot.style.removeProperty('position');
      if (!hadStyle && shot.getAttribute('style') === '') shot.removeAttribute('style');
    };
  }

  function requestDraw() {
    if (!isDirty || !near || layer === null || frame !== null) return;
    frame = deps.requestFrame(draw);
  }

  function draw() {
    frame = null;
    // It may have gone far since then: it is drawn when it comes back.
    if (!near || layer === null) return;
    isDirty = false;
    sizeBitmap();
    isShownBlank = isBlank(state.progress, state.cover);
    if (!isShownBlank) updateNotice(state.progress);
    layer.draw(context!, state.progress, state.cover);
  }

  stops.push(
    deps.onImageShown(image, () => {
      void deps.loadFont(fontFamily, fontSize).then((loaded) => {
        family = loaded;
        prepare();
      });
      stops.push(
        deps.onViewportChange(
          image,
          (isNear) => {
            near = isNear;
            prepare();
            requestDraw();
          },
          NEAR_MARGIN,
        ),
        deps.onSizeChange(image, () => {
          cancelAnalysis();
          isStale = true;
          placeCanvas(layoutSize(image));
          prepare();
        }),
      );
    }, onFail),
  );

  function remove() {
    isRemoved = true;
    for (const undo of stops.splice(0)) undo();
    cancelAnalysis();
    if (frame !== null) deps.cancelFrame(frame);
    frame = null;
    layer?.destroy();
    layer = null;
    canvas.remove();
  }

  function fail() {
    if (isRemoved) return;
    remove();
    onFail();
  }

  return {
    show(progress, cover) {
      if (progress === state.progress && cover === state.cover) return;
      state = { progress, cover };
      if (isShownBlank && !isDirty && isBlank(progress, cover)) return;
      isDirty = true;
      requestDraw();
    },
    covers: () => !isShownBlank,
    remove,
    destroy() {
      remove();
      restorePosition();
      renderer.release();
    },
  };
}
