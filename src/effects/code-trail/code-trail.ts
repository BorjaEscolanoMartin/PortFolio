import type { PausableEffect, PausableEffectInstance } from '../../lib/effect';
import { onImageShown as onRealImageShown } from '../../lib/image-shown';
import { isInViewport as isRealInViewport } from '../../lib/is-in-viewport';
import { loadFont as loadRealFont } from '../../lib/load-font';
import { onResize as onRealResize } from '../../lib/on-resize';
import { onViewportChange as onRealViewportChange } from '../../lib/on-viewport-change';
import { isPageVisible as isRealPageVisible, onVisibilityChange as onRealVisibilityChange } from '../../lib/on-visibility-change';
import { pausableTimeout, type PausableTimeout } from '../../lib/pausable-timeout';
import { prefersNoHover as prefersRealNoHover } from '../../lib/prefers-no-hover';
import { prefersReducedMotion as prefersRealReducedMotion } from '../../lib/prefers-reduced-motion';
import { layoutCode } from './code-layer';
import { createOglRenderer } from './ogl-renderer';
import type { Renderer, RenderStamp } from './renderer';

/** Collaborators the effect can receive, so unit tests control time, frames and drawing. */
export interface CodeTrailDeps {
  /** Current time in milliseconds. */
  now(): number;
  /** Schedules a callback before the next repaint. */
  requestFrame(cb: FrameRequestCallback): number;
  /** Cancels a callback scheduled with `requestFrame`. */
  cancelFrame(id: number): void;
  /** Creates the renderer that draws on the effect's canvas, reading the photo. */
  createRenderer(canvas: HTMLCanvasElement, photo: HTMLImageElement): Renderer;
  /** Width of one character of a monospace font, in CSS pixels (`font` as in CSS). */
  measureAdvance(font: string): number;
  /** Loads the font and resolves with the family to draw with (`monospace` if it fails). */
  loadFont(family: string, size: number): Promise<string>;
  /** Calls back once the image has been shown (loaded and decoded); returns a cancel function. */
  onImageShown(img: HTMLImageElement, cb: () => void): () => void;
  /** Whether the user asks for reduced motion. */
  prefersReducedMotion(): boolean;
  /** Whether the device cannot hover, `(hover: none)`. */
  prefersNoHover(): boolean;
  /** Whether the element is on screen now. */
  isInViewport(el: HTMLElement): boolean;
  /** Calls back when the element enters or leaves the screen; returns a stop function. */
  onViewportChange(el: HTMLElement, cb: (inViewport: boolean) => void): () => void;
  /** Calls back when the element's width changes; returns a stop function. */
  onResize(el: HTMLElement, cb: () => void): () => void;
  /** Whether the tab is visible now. */
  isPageVisible(): boolean;
  /** Calls back when the tab is shown or hidden; returns a stop function. */
  onVisibilityChange(cb: (visible: boolean) => void): () => void;
}

export interface CodeTrailOptions {
  /** The code text of the layer. The effect does not know its content. */
  code: string;
  /** How long a painted point takes to fade out, in milliseconds. Default 1200. */
  fadeMs?: number;
  /** Trail thickness, as a percentage of the figure's width. Default 18. */
  trailThickness?: number;
  /** The halo's maximum opacity, at the trail's edge, as a percentage. Default 50. */
  haloOpacityPercent?: number;
  /** The halo's width on each side of the trail, as a percentage of its thickness. Default 30. */
  haloWidthPercent?: number;
  /** Color of the characters and of the halo. Default `#a3e635`. */
  accentColor?: string;
  /** Color of the code layer's background. Default `#0b0d09`. */
  backgroundColor?: string;
  /** Character size, in CSS pixels. Default 11. */
  fontSize?: number;
  /** Font family of the characters (CSS). Default `'JetBrains Mono', monospace`. */
  fontFamily?: string;
  /** Ghost passes in a row without the mouse moving. Default 2. */
  ghostMaxPasses?: number;
  /** How long a ghost pass lasts, in milliseconds. Default 2000. */
  ghostDurationMs?: number;
  /**
   * Ghost path: the four control points of a cubic Bézier curve, in figure-relative
   * coordinates (0 to 1). Default: an S across the torso.
   */
  ghostPath?: readonly { x: number; y: number }[];
  deps?: Partial<CodeTrailDeps>;
}

const DEFAULT_FADE_MS = 1200;
const DEFAULT_THICKNESS_PERCENT = 18;
const DEFAULT_HALO_OPACITY_PERCENT = 50;
const DEFAULT_HALO_WIDTH_PERCENT = 30;
const DEFAULT_ACCENT_COLOR = '#a3e635';
const DEFAULT_BACKGROUND_COLOR = '#0b0d09';
const DEFAULT_FONT_SIZE = 11;
const DEFAULT_FONT_FAMILY = "'JetBrains Mono', monospace";
/** Distance between rows, relative to the character size. */
const LINE_HEIGHT = 1.2;
/** Mouse rest before a ghost pass. */
const IDLE_MS = 3000;
const DEFAULT_GHOST_DURATION_MS = 2000;
const DEFAULT_GHOST_MAX_PASSES = 2;
/**
 * Default ghost path: an S across the torso, as the four control points of a cubic
 * Bézier curve in figure-relative coordinates.
 */
const DEFAULT_GHOST_PATH: readonly Point[] = [
  { x: 0.25, y: 0.35 },
  { x: 0.95, y: 0.4 },
  { x: 0.05, y: 0.65 },
  { x: 0.75, y: 0.7 },
];
/**
 * Slack for float noise when counting whole columns and rows: a size that holds exactly
 * n characters can divide to n - 1e-15 (or n + 1e-15) in floating point.
 */
const GRID_EPSILON = 1e-6;
/** Length of the tap stroke, as a fraction of the figure's width. */
const TAP_LENGTH = 0.15;

/** A position in figure-relative coordinates (0 to 1). */
interface Point {
  x: number;
  y: number;
}

/** One painted point of the trail. */
interface TrailPoint extends Point {
  paintedAt: number;
}

function lerp(from: Point, to: Point, t: number): Point {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

/** Point at `t` (0 to 1) along a cubic Bézier curve. */
function bezier([p0, p1, p2, p3]: readonly Point[], t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/** Slow at the start and at the end, fastest in the middle (easeInOutSine). */
function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function isInFigure({ x, y }: Point): boolean {
  return x >= 0 && x <= 1 && y >= 0 && y <= 1;
}

/**
 * The part of the segment inside the figure, as the parameters (0 to 1) where it enters
 * and leaves, or null if the segment misses the figure (Liang-Barsky clipping).
 */
function clipToFigure(from: Point, to: Point): [number, number] | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let enter = 0;
  let leave = 1;
  const edges: [number, number][] = [
    [-dx, from.x],
    [dx, 1 - from.x],
    [-dy, from.y],
    [dy, 1 - from.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) enter = Math.max(enter, t);
    else leave = Math.min(leave, t);
    if (enter > leave) return null;
  }
  return [enter, leave];
}

function measureRealAdvance(font: string): number {
  const context = document.createElement('canvas').getContext('2d')!;
  context.font = font;
  return context.measureText('M').width;
}

/** An instance with nothing to stop, pause or resume. */
function inertInstance() {
  return { destroy() {}, pause() {}, resume() {} };
}

export const codeTrail: PausableEffect<CodeTrailOptions> = (el, options) => {
  const photos = el.querySelectorAll('img');
  // Exactly one photo: with none or several there is no single figure to uncover,
  // and the container stays as it was.
  if (photos.length !== 1) return inertInstance();
  const photo = photos[0];
  // Reduced motion, read once at init: only the photo, with no canvas and no change.
  if ((options?.deps?.prefersReducedMotion ?? prefersRealReducedMotion)()) return inertInstance();

  // Everything else waits until the photo has been shown.
  function start(): PausableEffectInstance {
    const now = options?.deps?.now ?? (() => performance.now());
    const requestFrame = options?.deps?.requestFrame ?? ((cb) => requestAnimationFrame(cb));
    const cancelFrame = options?.deps?.cancelFrame ?? ((id) => cancelAnimationFrame(id));
    const createRenderer = options?.deps?.createRenderer ?? createOglRenderer;
    const measureAdvance = options?.deps?.measureAdvance ?? measureRealAdvance;
    const loadFont = options?.deps?.loadFont ?? loadRealFont;
    const onResize = options?.deps?.onResize ?? onRealResize;
    const isInViewport = options?.deps?.isInViewport ?? isRealInViewport;
    // Read once, at init.
    const noHover = (options?.deps?.prefersNoHover ?? prefersRealNoHover)();
    const ghostMaxPasses = options?.ghostMaxPasses ?? DEFAULT_GHOST_MAX_PASSES;
    const ghostDurationMs = options?.ghostDurationMs ?? DEFAULT_GHOST_DURATION_MS;
    const ghostPath = options?.ghostPath ?? DEFAULT_GHOST_PATH;
    const onViewportChange = options?.deps?.onViewportChange ?? onRealViewportChange;
    const isPageVisible = options?.deps?.isPageVisible ?? isRealPageVisible;
    const onVisibilityChange = options?.deps?.onVisibilityChange ?? onRealVisibilityChange;
    const fadeMs = options?.fadeMs ?? DEFAULT_FADE_MS;
    // As a fraction of the figure's width.
    const thickness = (options?.trailThickness ?? DEFAULT_THICKNESS_PERCENT) / 100;
    // On each side of the trail, also as a fraction of the figure's width.
    const haloWidth = (thickness * (options?.haloWidthPercent ?? DEFAULT_HALO_WIDTH_PERCENT)) / 100;
    const haloOpacity = (options?.haloOpacityPercent ?? DEFAULT_HALO_OPACITY_PERCENT) / 100;

    // destroy() undoes only the effect's own position and keeps other code's style changes.
    const hadStyle = el.hasAttribute('style');
    const setsPosition = getComputedStyle(el).position === 'static';
    if (setsPosition) el.style.position = 'relative';

    // Above the photo: later in the container and positioned.
    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    // Decorative: the photo's alt text describes the figure.
    canvas.setAttribute('aria-hidden', 'true');
    el.append(canvas);

    /** Undoes the effect's own changes to the container (its position, nothing else). */
    function restoreContainer() {
      // A position other code set in the meantime is not ours to remove.
      if (setsPosition && el.style.position === 'relative') el.style.removeProperty('position');
      if (!hadStyle && el.getAttribute('style') === '') el.removeAttribute('style');
    }

    // Without WebGL, or if creating the context fails: only the photo.
    let renderer: Renderer;
    try {
      renderer = createRenderer(canvas, photo);
    } catch {
      canvas.remove();
      restoreContainer();
      return inertInstance();
    }

    /** Puts the canvas exactly over the photo, at its size, with a pixel ratio of at most 2. */
    function sizeCanvas() {
      const box = photo.getBoundingClientRect();
      canvas.style.left = `${photo.offsetLeft}px`;
      canvas.style.top = `${photo.offsetTop}px`;
      renderer.resize(box.width, box.height, Math.min(window.devicePixelRatio || 1, 2));
    }
    sizeCanvas();

    // The code layer, once the font has loaded and again whenever the figure's width
    // changes: columns that fit whole in the figure's width, rows that fill its height.
    const fontSize = options?.fontSize ?? DEFAULT_FONT_SIZE;
    const lineHeight = fontSize * LINE_HEIGHT;
    /** The family the characters are drawn with, once the font has loaded. */
    let loadedFamily: string | null = null;

    function buildCodeLayer() {
      if (loadedFamily === null) return;
      const figure = photo.getBoundingClientRect();
      const columns = Math.floor(figure.width / measureAdvance(`${fontSize}px ${loadedFamily}`) + GRID_EPSILON);
      const rows = Math.ceil(figure.height / lineHeight - GRID_EPSILON);
      renderer.setCodeLayer({
        rows: layoutCode(options?.code ?? '', columns, rows),
        fontFamily: loadedFamily,
        fontSize,
        lineHeight,
        accentColor: options?.accentColor ?? DEFAULT_ACCENT_COLOR,
        backgroundColor: options?.backgroundColor ?? DEFAULT_BACKGROUND_COLOR,
        haloOpacity,
      });
    }

    let destroyed = false;
    void loadFont(options?.fontFamily ?? DEFAULT_FONT_FAMILY, fontSize).then((family) => {
      if (destroyed) return;
      loadedFamily = family;
      buildCodeLayer();
    });
    const stopResize = onResize(photo, () => {
      sizeCanvas();
      buildCodeLayer();
      // Resizing clears the canvas: draw again if anything is visible.
      resumeDrawing();
    });

    let points: TrailPoint[] = [];
    /** The requested frame, if any. */
    let frameId: number | null = null;

    function render() {
      frameId = null;
      const time = now();
      if (ghost) moveGhost(time);
      const stamps: RenderStamp[] = [];
      for (const point of points) {
        // Linear in time: 1 when painted, 0 once the fade duration has passed.
        const intensity = 1 - (time - point.paintedAt) / fadeMs;
        if (intensity > 0) stamps.push({ x: point.x, y: point.y, radius: thickness / 2, haloWidth, intensity });
      }
      points = points.filter((point) => time - point.paintedAt < fadeMs);
      renderer.draw(stamps);
      if (stamps.length > 0 || ghost) scheduleFrame();
    }

    /** Frames are drawn only with the figure on screen and the tab visible. */
    function scheduleFrame() {
      if (frameId !== null || !onScreen || !pageVisible) return;
      frameId = requestFrame(render);
    }

    /** The last painted cursor position, in figure-relative coordinates. */
    let last: Point | null = null;

    /** Figure-relative position of a pointer event. */
    function toFigure(event: PointerEvent, box: DOMRect): Point {
      return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    }

    function paint({ x, y }: Point) {
      points.push({ x, y, paintedAt: now() });
      scheduleFrame();
    }

    /**
     * Paints the segment after `from` up to `to`: a stamp at least every quarter of the
     * thickness, however long the segment is.
     */
    function paintSegment(from: Point, to: Point, box: DOMRect) {
      const maxStep = (thickness * box.width) / 4;
      const distance = Math.hypot((to.x - from.x) * box.width, (to.y - from.y) * box.height);
      const steps = Math.max(1, Math.ceil(distance / maxStep));
      for (let i = 1; i <= steps; i += 1) paint(lerp(from, to, i / steps));
    }

    function onPointerMove(event: PointerEvent) {
      // A touch paints only when the finger is lifted.
      if (event.pointerType === 'touch') return;
      const box = photo.getBoundingClientRect();
      const point = toFigure(event, box);
      if (!last) {
        if (isInFigure(point)) paint(point);
      } else {
        // Only the part of the path inside the figure is painted.
        const clip = clipToFigure(last, point);
        if (clip) {
          const enter = lerp(last, point, clip[0]);
          if (clip[0] > 0) paint(enter);
          if (clip[1] > clip[0]) paintSegment(enter, lerp(last, point, clip[1]), box);
        }
      }
      last = point;
    }

    /** Touches that went down and have not been cancelled to scroll the page. */
    const activeTouches = new Set<number>();

    function onPointerDown(event: PointerEvent) {
      if (event.pointerType === 'touch') activeTouches.add(event.pointerId);
    }

    function onPointerCancel(event: PointerEvent) {
      activeTouches.delete(event.pointerId);
    }

    function onPointerUp(event: PointerEvent) {
      if (event.pointerType !== 'touch' || !activeTouches.delete(event.pointerId)) return;
      const box = photo.getBoundingClientRect();
      const center = toFigure(event, box);
      // A horizontal stroke centered on the tapped point.
      const start = { x: center.x - TAP_LENGTH / 2, y: center.y };
      paint(start);
      paintSegment(start, { x: center.x + TAP_LENGTH / 2, y: center.y }, box);
    }
    // Ghost cursor: a pass along the path after the mouse has rested.
    let ghost: { startedAt: number; last: Point } | null = null;
    /** Passes started since the mouse last moved. */
    let passes = 0;

    function startGhost() {
      const start = bezier(ghostPath, 0);
      ghost = { startedAt: now(), last: start };
      passes += 1;
      paint(start);
    }

    /** Paints the ghost's path up to where it is at `time`. */
    function moveGhost(time: number) {
      if (!ghost) return;
      const progress = Math.min(1, (time - ghost.startedAt) / ghostDurationMs);
      const position = bezier(ghostPath, easeInOutSine(progress));
      paintSegment(ghost.last, position, photo.getBoundingClientRect());
      ghost.last = position;
      if (progress === 1) {
        ghost = null;
        // With hover, the next pass after another rest, up to the maximum in a row.
        if (!noHover && passes < ghostMaxPasses) restartIdle();
      }
    }

    // The rest count advances only with the figure on screen and the tab visible.
    let onScreen = isInViewport(el);
    let pageVisible = isPageVisible();
    let idle: PausableTimeout | null = null;

    /** Paused from outside: no pass starts. */
    let paused = false;

    function updateIdle() {
      if (onScreen && pageVisible && !paused) idle?.resume();
      else idle?.pause();
    }

    /** Starts the rest count from zero. */
    function restartIdle() {
      idle?.cancel();
      idle = pausableTimeout(startGhost, IDLE_MS);
      updateIdle();
    }

    /**
     * A mouse (or pen) move anywhere on the page: the rest starts again, with all its
     * passes. A touch is not rest input: dragging a finger scrolls the page.
     */
    function onPagePointerMove(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      // The user takes over: the ghost stops, and what it painted fades as usual.
      ghost = null;
      passes = 0;
      if (!noHover) restartIdle();
    }

    /** Without hover: a single pass, the first time the figure is on screen. */
    function passOnFirstView() {
      if (noHover && onScreen && passes === 0) startGhost();
    }

    if (noHover) passOnFirstView();
    else restartIdle();
    document.addEventListener('pointermove', onPagePointerMove);
    /** Back on screen and visible: the loop runs again if there is anything to draw. */
    function resumeDrawing() {
      if (points.length > 0 || ghost) scheduleFrame();
    }

    const stopViewport = onViewportChange(el, (inViewport) => {
      onScreen = inViewport;
      updateIdle();
      passOnFirstView();
      resumeDrawing();
    });
    const stopVisibility = onVisibilityChange((visible) => {
      pageVisible = visible;
      updateIdle();
      resumeDrawing();
    });

    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerCancel);

    const instance: PausableEffectInstance = {
      destroy() {
        if (destroyed) return;
        destroyed = true;
        if (frameId !== null) cancelFrame(frameId);
        frameId = null;
        ghost = null;
        idle?.cancel();
        idle = null;
        document.removeEventListener('pointermove', onPagePointerMove);
        stopViewport();
        stopVisibility();
        stopResize();
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('pointerup', onPointerUp);
        el.removeEventListener('pointercancel', onPointerCancel);
        restoreContainer();
        renderer.destroy();
        canvas.remove();
      },
      pause() {
        if (destroyed) return;
        // The ghost is automatic animation: it stops, and what it painted fades as usual.
        ghost = null;
        paused = true;
        updateIdle();
      },
      resume() {
        if (destroyed || !paused) return;
        paused = false;
        // The rest starts again from zero, but the passes already made still count.
        if (!noHover && passes < ghostMaxPasses) restartIdle();
      },
    };
    // Context lost: only the photo from then on, even if the browser restores the context.
    renderer.onContextLost(() => instance.destroy());
    return instance;
  }

  let started: PausableEffectInstance | null = null;
  let pausedBeforeStart = false;
  let destroyedBeforeStart = false;
  const stopWaiting = (options?.deps?.onImageShown ?? onRealImageShown)(photo, () => {
    if (destroyedBeforeStart) return;
    started = start();
    if (pausedBeforeStart) started.pause();
  });

  return {
    destroy() {
      destroyedBeforeStart = true;
      stopWaiting();
      started?.destroy();
    },
    pause() {
      if (started) started.pause();
      else pausedBeforeStart = true;
    },
    resume() {
      if (started) started.resume();
      else pausedBeforeStart = false;
    },
  };
};
