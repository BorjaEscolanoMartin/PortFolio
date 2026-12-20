import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Effect, PausableEffect } from '../../lib/effect';
import { codeTrail, type CodeTrailOptions } from './code-trail';
import { createFakeRenderer, type FakeRenderer } from './fake-renderer';
import { loadFont } from '../../lib/load-font';
import type { CodeLayer, RenderStamp } from './renderer';

// jsdom stand-in (NOTES): jsdom has no WebGL, so the default OGL renderer is the fake one.
vi.mock('./ogl-renderer', async () => {
  const { createFakeRenderer } = await import('./fake-renderer');
  return { createOglRenderer: (canvas: HTMLCanvasElement) => createFakeRenderer(canvas) };
});

// jsdom stand-in (NOTES): jsdom loads no images, so the photo counts as shown at once.
vi.mock('../../lib/image-shown', () => ({
  onImageShown: (_img: HTMLImageElement, cb: () => void) => {
    cb();
    return () => {};
  },
}));

/** A container with exactly one photo, as the effect expects. */
function createFigure({ style, images = 1 }: { style?: string; images?: number } = {}): HTMLElement {
  const container = document.createElement('div');
  container.setAttribute('data-code-trail', '');
  if (style !== undefined) container.setAttribute('style', style);
  for (let i = 0; i < images; i += 1) {
    const img = document.createElement('img');
    img.src = `photo-${i}.webp`;
    img.alt = 'Portrait';
    container.append(img);
  }
  document.body.append(container);
  return container;
}

/** The photo's box on the page, in CSS pixels. */
interface FigureBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Instances created by the harness, destroyed after each test. */
const harnessInstances: { destroy(): void }[] = [];

/** The page around the effect in a harness. */
interface HarnessEnv {
  /** The photo's box, by default 400 × 600 at (100, 50), inside a larger container. */
  box?: Partial<FigureBox>;
  /** Whether the figure is on screen when the effect starts. Default true. */
  onScreen?: boolean;
  /** Whether the device cannot hover, `(hover: none)`. Default false. */
  noHover?: boolean;
  /** Changes the HTML before the effect starts. */
  prepare?(container: HTMLElement): void;
}

/**
 * A running effect with an injected clock, frame scheduler, fake renderer, screen and tab.
 * With Vitest's fake timers on, the clock is `performance.now()` and `advance` moves the
 * fake timers; otherwise the clock is manual.
 */
function createTrailHarness(options: Partial<CodeTrailOptions> = {}, env: HarnessEnv = {}) {
  const container = createFigure();
  const img = container.querySelector('img')!;
  let box: FigureBox = { left: 100, top: 50, width: 400, height: 600, ...env.box };
  env.prepare?.(container);
  img.getBoundingClientRect = () =>
    ({
      ...box,
      x: box.left,
      y: box.top,
      right: box.left + box.width,
      bottom: box.top + box.height,
      toJSON() {},
    }) as DOMRect;

  const fakeTimers = vi.isFakeTimers();
  const origin = fakeTimers ? performance.now() : 0;
  let time = 0;
  const elapsed = () => (fakeTimers ? performance.now() - origin : time);
  let pending = new Map<number, FrameRequestCallback>();
  let nextFrameId = 1;
  let renderer: FakeRenderer | undefined;
  let onScreen = env.onScreen ?? true;
  let pageVisible = true;
  const viewportListeners = new Set<(inViewport: boolean) => void>();
  const resizeListeners = new Set<() => void>();
  const visibilityListeners = new Set<(visible: boolean) => void>();
  const instance = codeTrail(container, {
    code: 'const a = 1;',
    ...options,
    deps: {
      now: elapsed,
      requestFrame: (cb) => {
        pending.set(nextFrameId, cb);
        return nextFrameId++;
      },
      cancelFrame: (id) => {
        pending.delete(id);
      },
      createRenderer: (canvas) => (renderer = createFakeRenderer(canvas)),
      // Every character 10 px wide.
      measureAdvance: () => 10,
      // The font is always there.
      loadFont: async (family) => family,
      prefersReducedMotion: () => false,
      prefersNoHover: () => env.noHover ?? false,
      isInViewport: () => onScreen,
      onViewportChange: (_el, cb) => {
        viewportListeners.add(cb);
        return () => viewportListeners.delete(cb);
      },
      onResize: (_el, cb) => {
        resizeListeners.add(cb);
        return () => resizeListeners.delete(cb);
      },
      isPageVisible: () => pageVisible,
      onVisibilityChange: (cb) => {
        visibilityListeners.add(cb);
        return () => visibilityListeners.delete(cb);
      },
      ...options.deps,
    },
  });
  harnessInstances.push(instance);

  /** Runs the frames requested so far; true if one of them drew. */
  function runFrames(): boolean {
    const drawnBefore = renderer?.frames.length ?? 0;
    const callbacks = [...pending.values()];
    pending = new Map();
    for (const cb of callbacks) cb(elapsed());
    return (renderer?.frames.length ?? 0) > drawnBefore;
  }

  return {
    container,
    instance,
    setBox(next: Partial<FigureBox>) {
      box = { ...box, ...next };
    },
    /** Changes the photo's width (and box), as the browser reports it. */
    resize(next: Partial<FigureBox>) {
      box = { ...box, ...next };
      for (const cb of [...resizeListeners]) cb();
    },
    advance(ms: number) {
      if (fakeTimers) vi.advanceTimersByTime(ms);
      else time += ms;
    },
    /** Milliseconds since the effect started. */
    elapsed,
    setOnScreen(value: boolean) {
      onScreen = value;
      for (const cb of [...viewportListeners]) cb(value);
    },
    setPageVisible(value: boolean) {
      pageVisible = value;
      for (const cb of [...visibilityListeners]) cb(value);
    },
    /**
     * Runs the page for `ms`, one frame every `step` ms, and returns the intervals
     * [start, end] (ms since the effect started) during which each frame painted something
     * new: a stamp at full intensity.
     */
    watch(ms: number, step = 10): [number, number][] {
      const intervals: [number, number][] = [];
      for (let t = 0; t < ms; t += step) {
        if (fakeTimers) vi.advanceTimersByTime(step);
        else time += step;
        const at = Math.round(elapsed());
        const painted = runFrames() && renderer!.frames.at(-1)!.some((stamp) => stamp.intensity === 1);
        if (!painted) continue;
        const current = intervals.at(-1);
        if (current && at - current[1] <= step) current[1] = at;
        else intervals.push([at, at]);
      }
      return intervals;
    },
    /** Sets the clock to an absolute time, in milliseconds since the effect started. */
    setTime(ms: number) {
      time = ms;
    },
    /** Moves the pointer somewhere else on the page, outside the container. */
    movePage(init: PointerEventInit = {}) {
      document.body.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 5, clientY: 5, pointerType: 'mouse', pointerId: 1, bubbles: true, ...init }),
      );
    },
    /** Dispatches a pointer event at a point relative to the photo's top-left corner. */
    pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
      const target = container.querySelector('canvas') ?? container;
      target.dispatchEvent(
        new PointerEvent(type, {
          clientX: box.left + x,
          clientY: box.top + y,
          pointerType: 'mouse',
          pointerId: 1,
          bubbles: true,
          ...init,
        }),
      );
    },
    /** The last code layer the renderer received, once pending promises have settled. */
    async codeLayer(): Promise<CodeLayer | undefined> {
      for (let i = 0; i < 10; i += 1) await Promise.resolve();
      return renderer?.codeLayers.at(-1);
    },
    /** How many frame callbacks are waiting: 0 means no drawing loop is running. */
    pendingFrames: () => pending.size,
    /** The fake renderer, once the effect has created it. */
    renderer: () => renderer,
    /** Listeners still registered with the injected screen, tab and resize helpers. */
    listenerCount: () => viewportListeners.size + visibilityListeners.size + resizeListeners.size,
    /** Runs the frames requested so far and returns the stamps of the last frame drawn. */
    frame(): readonly RenderStamp[] {
      runFrames();
      return renderer?.frames.at(-1) ?? [];
    },
  };
}

describe('codeTrail', () => {
  beforeEach(() => {
    // jsdom stand-ins (NOTES): no matchMedia, no IntersectionObserver, no ResizeObserver
    // and no 2D canvas context to measure text with.
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));
    for (const name of ['IntersectionObserver', 'ResizeObserver']) {
      vi.stubGlobal(
        name,
        class {
          observe() {}
          disconnect() {}
        },
      );
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      (() => ({ font: '', measureText: () => ({ width: 6.6 }) })) as unknown as HTMLCanvasElement['getContext'],
    );
  });
  afterEach(() => {
    for (const instance of harnessInstances.splice(0)) instance.destroy();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('S-code-trail: the module meets the PausableEffect contract of src/lib/effect.ts', () => {
    expectTypeOf(codeTrail).toMatchTypeOf<PausableEffect<{ code: string }>>();
    expectTypeOf(codeTrail).toMatchTypeOf<Effect<{ code: string }>>();

    const instance = codeTrail(createFigure(), { code: 'const a = 1;' });

    expect(instance).toEqual({
      destroy: expect.any(Function),
      pause: expect.any(Function),
      resume: expect.any(Function),
    });
  });
  it('S-code-trail: the canvas is added inside the container, above the photo, with absolute position', () => {
    const container = createFigure();
    const img = container.querySelector('img')!;
    codeTrail(container, { code: 'const a = 1;' });

    const canvases = container.querySelectorAll('canvas');
    expect(canvases).toHaveLength(1);
    const canvas = canvases[0];
    expect(canvas.parentElement).toBe(container);
    // Later in the DOM and positioned: it paints above the photo.
    expect(img.compareDocumentPosition(canvas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(canvas.style.position).toBe('absolute');
  });
  it('S-code-trail: a container with no position gets position: relative, and destroy() undoes only that change: with no other changes, its style attribute is exactly as it was', () => {
    const cases: { name: string; style?: string }[] = [
      { name: 'no style attribute' },
      { name: 'empty style attribute', style: '' },
      { name: 'style without position', style: 'color: red; margin: 0px;' },
    ];
    for (const { name, style } of cases) {
      const container = createFigure({ style });
      const instance = codeTrail(container, { code: 'const a = 1;' });
      expect(container.style.position, name).toBe('relative');

      instance.destroy();
      expect(container.getAttribute('style'), name).toBe(style ?? null);
    }
  });
  it('S-code-trail: destroy() keeps the style changes other code made to the container while the effect was active', () => {
    const cases: { name: string; style?: string }[] = [
      { name: 'no style attribute' },
      { name: 'style without position', style: 'margin: 0px;' },
    ];
    for (const { name, style } of cases) {
      const container = createFigure({ style });
      const instance = codeTrail(container, { code: 'const a = 1;' });
      expect(container.style.position, name).toBe('relative');

      // Other code changes the container's style while the effect is active.
      container.style.color = 'red';

      instance.destroy();
      expect(container.style.color, name).toBe('red');
      expect(container.style.position, name).toBe('');
      if (style === undefined) expect(container.getAttribute('style'), name).toBe('color: red;');
      else expect(container.style.margin, name).toBe('0px');
    }

    // Other code sets its own position while the effect is active: it stays.
    const container = createFigure();
    const instance = codeTrail(container, { code: 'const a = 1;' });
    container.style.position = 'absolute';

    instance.destroy();
    expect(container.style.position).toBe('absolute');
  });
  it('S-code-trail: a container that already has a position (for example, position: absolute) keeps it, and destroy() does not remove it', () => {
    const sheet = document.createElement('style');
    sheet.textContent = '.sticky { position: sticky; }';
    document.head.append(sheet);
    try {
      const cases = [
        { name: 'inline absolute', style: 'position: absolute;', expected: 'absolute' },
        { name: 'inline fixed', style: 'position: fixed;', expected: 'fixed' },
        { name: 'sticky from a stylesheet', className: 'sticky', expected: 'sticky' },
      ];
      for (const { name, style, className, expected } of cases) {
        const container = createFigure({ style });
        if (className) container.className = className;
        const before = container.getAttribute('style');
        const instance = codeTrail(container, { code: 'const a = 1;' });

        expect(getComputedStyle(container).position, name).toBe(expected);
        expect(container.getAttribute('style'), name).toBe(before);

        instance.destroy();
        expect(getComputedStyle(container).position, name).toBe(expected);
        expect(container.getAttribute('style'), name).toBe(before);
      }
    } finally {
      sheet.remove();
    }
  });
  it('S-code-trail: if the container has no <img>, the effect does nothing: no canvas, no style or attribute changes, and destroy() does not fail', () => {
    for (const style of [undefined, 'color: red;']) {
      const container = createFigure({ images: 0, style });
      const before = container.outerHTML;

      const instance = codeTrail(container, { code: 'const a = 1;' });
      expect(container.outerHTML, String(style)).toBe(before);
      expect(() => {
        instance.pause();
        instance.resume();
        instance.destroy();
      }).not.toThrow();
      expect(container.outerHTML, String(style)).toBe(before);
    }
  });
  it('S-code-trail: if the container has more than one <img>, the effect does nothing, as with none: no canvas, no style or attribute changes, and destroy() does not fail', () => {
    for (const images of [2, 3]) {
      const container = createFigure({ images });
      const before = container.outerHTML;

      const instance = codeTrail(container, { code: 'const a = 1;' });
      expect(container.outerHTML, `${images} images`).toBe(before);
      expect(() => {
        instance.pause();
        instance.resume();
        instance.destroy();
      }).not.toThrow();
      expect(container.outerHTML, `${images} images`).toBe(before);
    }
  });

  describe('trail', () => {
    it('S-code-trail: the fade is linear in time: a painted point has 100% intensity when painted, 50% at 600 ms and 0 at 1200 ms', () => {
      const trail = createTrailHarness();
      trail.pointer('pointermove', 200, 300);

      expect(trail.frame()).toEqual([expect.objectContaining({ x: 0.5, y: 0.5, intensity: 1 })]);
      const expected = [
        { at: 300, intensity: 0.75 },
        { at: 600, intensity: 0.5 },
        { at: 900, intensity: 0.25 },
      ];
      let elapsed = 0;
      for (const { at, intensity } of expected) {
        trail.advance(at - elapsed);
        elapsed = at;
        const stamps = trail.frame();
        expect(stamps, `${at} ms`).toHaveLength(1);
        expect(stamps[0].intensity, `${at} ms`).toBeCloseTo(intensity, 9);
      }
      trail.advance(1200 - elapsed);
      // At 0 the point is no longer drawn: the frame clears the canvas.
      expect(trail.frame(), '1200 ms').toEqual([]);
    });
    it('S-code-trail: the fade duration is an option: with 2000 ms, a point has 50% at 1000 ms and 0 at 2000 ms', () => {
      const trail = createTrailHarness({ fadeMs: 2000 });
      trail.pointer('pointermove', 200, 300);
      expect(trail.frame()).toEqual([expect.objectContaining({ intensity: 1 })]);

      trail.advance(1000);
      const stamps = trail.frame();
      expect(stamps, '1000 ms').toHaveLength(1);
      expect(stamps[0].intensity, '1000 ms').toBeCloseTo(0.5, 9);

      trail.advance(1000);
      expect(trail.frame(), '2000 ms').toEqual([]);
    });
    it('S-code-trail: the fade depends on time, not frames: at 60 Hz and 120 Hz a point has the same intensity at each instant and reaches 0 at the same time', () => {
      /** Intensity of the point at each frame time, until it is no longer drawn. */
      function intensities(hz: number) {
        const trail = createTrailHarness();
        trail.pointer('pointermove', 200, 300);
        const byTime = new Map<number, number>();
        for (let frame = 0; ; frame += 1) {
          // Absolute frame times, so 60 Hz and 120 Hz share exact instants.
          const at = (frame * 1000) / hz;
          trail.setTime(at);
          const stamps = trail.frame();
          if (stamps.length === 0) return { byTime, goneAt: at };
          byTime.set(at, stamps[0].intensity);
        }
      }
      const at60 = intensities(60);
      const at120 = intensities(120);

      expect(at60.goneAt).toBe(1200);
      expect(at120.goneAt).toBe(1200);
      for (const [at, intensity] of at60.byTime) {
        expect(at120.byTime.get(at), `${at} ms`).toBeCloseTo(intensity, 9);
      }
    });
    it('S-code-trail: with the tab hidden or the figure off screen, the trail ages in real time: a point painted just before hiding the tab is gone when coming back 1200 ms later or more', () => {
      /** Simulates the tab's visibility; the browser runs no frames while it is hidden. */
      function setVisibility(state: DocumentVisibilityState) {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => state === 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
      }
      try {
        for (const away of [1200, 5000]) {
          const trail = createTrailHarness();
          trail.pointer('pointermove', 200, 300);
          expect(trail.frame(), `${away} ms`).toHaveLength(1);

          setVisibility('hidden');
          trail.advance(away);
          setVisibility('visible');
          expect(trail.frame(), `${away} ms`).toEqual([]);
        }
      } finally {
        // Back to jsdom's own getters on Document.prototype.
        delete (document as { visibilityState?: unknown }).visibilityState;
        delete (document as { hidden?: unknown }).hidden;
      }
    });
    it('S-code-trail: between two cursor positions the whole path is marked without gaps, also with a big jump between two events (for example, from one edge of the figure to the other in a single event)', () => {
      const jumps = [
        { name: 'left to right edge', from: [0, 300], to: [400, 300] },
        { name: 'corner to corner', from: [0, 0], to: [400, 600] },
      ];
      for (const { name, from, to } of jumps) {
        const trail = createTrailHarness();
        trail.pointer('pointermove', from[0], from[1]);
        trail.pointer('pointermove', to[0], to[1]);
        const stamps = trail.frame();

        // The path starts and ends at the two cursor positions...
        expect(stamps.length, name).toBeGreaterThan(2);
        expect(stamps[0], name).toMatchObject({ x: from[0] / 400, y: from[1] / 600 });
        expect(stamps.at(-1)!.x, name).toBeCloseTo(to[0] / 400, 9);
        expect(stamps.at(-1)!.y, name).toBeCloseTo(to[1] / 600, 9);
        // ...with a stamp at least every quarter of the trail's thickness
        // (NOTES: continuous path), 18% of 400 px by default.
        const maxStep = (0.18 * 400) / 4;
        for (let i = 1; i < stamps.length; i += 1) {
          const dx = (stamps[i].x - stamps[i - 1].x) * 400;
          const dy = (stamps[i].y - stamps[i - 1].y) * 600;
          expect(Math.hypot(dx, dy), `${name}, step ${i}`).toBeLessThanOrEqual(maxStep + 1e-9);
        }
      }
    });
    it('S-code-trail: by default the trail is 18% of the figure width thick; with another value in the options, that percentage is used', () => {
      const cases = [
        { name: 'default', options: {}, thickness: 0.18 },
        { name: '25%', options: { trailThickness: 25 }, thickness: 0.25 },
      ];
      for (const { name, options, thickness } of cases) {
        const trail = createTrailHarness(options);
        trail.pointer('pointermove', 200, 300);
        const stamps = trail.frame();

        // The radius is half the thickness, as a fraction of the figure's width.
        expect(stamps, name).toHaveLength(1);
        expect(stamps[0].radius, name).toBeCloseTo(thickness / 2, 9);
      }
    });
    it("S-code-trail: by default the halo's maximum opacity is 50% and its width 30% of the trail's thickness; with other values in the options, those are used", async () => {
      const cases = [
        { name: 'default', options: {}, opacity: 0.5, width: 0.3 * 0.18 },
        { name: '30% opacity, 50% width', options: { haloOpacityPercent: 30, haloWidthPercent: 50 }, opacity: 0.3, width: 0.5 * 0.18 },
        // The width follows the thickness: 30% of a 25% trail.
        { name: '25% trail', options: { trailThickness: 25 }, opacity: 0.5, width: 0.3 * 0.25 },
      ];
      for (const { name, options, opacity, width } of cases) {
        const trail = createTrailHarness(options);
        const layer = await trail.codeLayer();
        trail.pointer('pointermove', 200, 300);
        const stamps = trail.frame();

        expect(layer?.haloOpacity, name).toBeCloseTo(opacity, 9);
        // On each side of the trail, as a fraction of the figure's width, like the radius.
        expect(stamps, name).toHaveLength(1);
        expect(stamps[0].haloWidth, name).toBeCloseTo(width, 9);
      }
    });
    it('S-code-trail: a tap paints, when the finger is lifted, a horizontal stroke centered on the tapped point, 15% of the figure width long and as thick as the mouse trail; nothing is painted before the finger is lifted', () => {
      const trail = createTrailHarness();
      const touch = { pointerType: 'touch', pointerId: 7 };
      trail.pointer('pointerdown', 200, 300, touch);
      trail.pointer('pointermove', 200, 300, touch);
      expect(trail.frame(), 'before lifting the finger').toEqual([]);

      trail.pointer('pointerup', 200, 300, touch);
      const stamps = trail.frame();

      // From (170, 300) to (230, 300) on a 400 × 600 figure.
      expect(stamps.length).toBeGreaterThan(2);
      expect(stamps[0].x).toBeCloseTo(170 / 400, 9);
      expect(stamps.at(-1)!.x).toBeCloseTo(230 / 400, 9);
      for (const [i, stamp] of stamps.entries()) {
        expect(stamp.y, `stamp ${i}`).toBe(300 / 600);
        // As thick as the mouse trail: 72 px by default, so a radius of 36 px.
        expect(stamp.radius * 400, `stamp ${i}`).toBeCloseTo(36, 9);
      }
      // A continuous stroke, like the mouse trail.
      for (let i = 1; i < stamps.length; i += 1) {
        expect((stamps[i].x - stamps[i - 1].x) * 400, `step ${i}`).toBeLessThanOrEqual(72 / 4 + 1e-9);
      }
    });
    it('S-code-trail: the kind of trail is decided by the pointerType of each event: a mouse or pen ("pen") event paints the mouse trail, and a touch event, the tap trail', () => {
      for (const pointerType of ['mouse', 'pen']) {
        const trail = createTrailHarness();
        const pointer = { pointerType, pointerId: 1 };
        trail.pointer('pointerdown', 200, 300, pointer);
        trail.pointer('pointermove', 200, 300, pointer);
        // Mouse trail: a stamp right at the cursor, as soon as it moves.
        expect(trail.frame(), pointerType).toEqual([expect.objectContaining({ x: 0.5, y: 0.5 })]);

        trail.pointer('pointerup', 200, 300, pointer);
        // No tap stroke when the button is released.
        expect(trail.frame(), pointerType).toEqual([expect.objectContaining({ x: 0.5, y: 0.5 })]);
      }

      // Each event decides on its own: after the mouse, a touch paints the tap trail.
      const trail = createTrailHarness();
      trail.pointer('pointermove', 100, 100);
      trail.frame();
      trail.advance(1200);
      expect(trail.frame()).toEqual([]);
      const touch = { pointerType: 'touch', pointerId: 2 };
      trail.pointer('pointerdown', 200, 300, touch);
      trail.pointer('pointermove', 200, 300, touch);
      expect(trail.frame(), 'touch move').toEqual([]);
      trail.pointer('pointerup', 200, 300, touch);
      const stamps = trail.frame();
      expect(stamps.length, 'touch up').toBeGreaterThan(2);
      expect(new Set(stamps.map((stamp) => stamp.y)), 'touch up').toEqual(new Set([0.5]));
    });
    it('S-code-trail: a gesture the browser cancels to scroll the page paints nothing, neither when cancelled nor afterwards', () => {
      const trail = createTrailHarness();
      const touch = { pointerType: 'touch', pointerId: 3 };
      trail.pointer('pointerdown', 200, 300, touch);
      trail.pointer('pointermove', 200, 320, touch);
      trail.pointer('pointercancel', 200, 320, touch);
      expect(trail.frame(), 'when cancelled').toEqual([]);

      // A late pointerup for the cancelled pointer paints nothing either.
      trail.pointer('pointerup', 200, 320, touch);
      expect(trail.frame(), 'afterwards').toEqual([]);
    });
    it('S-code-trail: a mouse move outside the figure adds no point to the trail', () => {
      // The container is larger than the photo: both points are left of it, and the
      // straight path between them does not cross it.
      const outside = createTrailHarness();
      outside.pointer('pointermove', -50, 300);
      outside.pointer('pointermove', -50, 650);
      expect(outside.frame(), 'moves outside').toEqual([]);

      // Leaving the figure: the path stops at its edge (NOTES: clipped to the figure).
      const leaving = createTrailHarness();
      leaving.pointer('pointermove', 200, 300);
      leaving.pointer('pointermove', -50, 300);
      leaving.pointer('pointermove', -50, 500);
      const stamps = leaving.frame();
      for (const [i, stamp] of stamps.entries()) {
        expect(stamp.x, `stamp ${i}`).toBeGreaterThanOrEqual(0);
        expect(stamp.y, `stamp ${i}`).toBe(0.5);
      }
      expect(stamps.at(-1)!.x, 'edge').toBeCloseTo(0, 9);

      // A jump across a corner, both ends outside: only the part inside is painted,
      // from (0, 550) to (50, 600) on the 400 × 600 figure.
      const corner = createTrailHarness();
      corner.pointer('pointermove', -50, 500);
      corner.pointer('pointermove', 150, 700);
      const crossing = corner.frame();
      expect(crossing.length, 'corner').toBeGreaterThan(2);
      for (const [i, stamp] of crossing.entries()) {
        expect(stamp.x, `corner stamp ${i}`).toBeGreaterThanOrEqual(0);
        expect(stamp.x, `corner stamp ${i}`).toBeLessThanOrEqual(1);
        expect(stamp.y, `corner stamp ${i}`).toBeGreaterThanOrEqual(0);
        expect(stamp.y, `corner stamp ${i}`).toBeLessThanOrEqual(1);
      }
      expect(crossing[0].x * 400, 'corner entry').toBeCloseTo(0, 9);
      expect(crossing[0].y * 600, 'corner entry').toBeCloseTo(550, 9);
      expect(crossing.at(-1)!.x * 400, 'corner exit').toBeCloseTo(50, 9);
      expect(crossing.at(-1)!.y * 600, 'corner exit').toBeCloseTo(600, 9);
    });
    it('NOTES: trail points in figure-relative coordinates, so a resize does not misplace a visible trail', () => {
      const trail = createTrailHarness();
      trail.pointer('pointermove', 200, 300);
      trail.pointer('pointermove', 300, 300);
      const before = trail.frame();

      // The figure doubles its size while the trail is still visible.
      trail.setBox({ width: 800, height: 1200 });
      trail.advance(100);
      const after = trail.frame();

      expect(after).toHaveLength(before.length);
      for (const [i, stamp] of after.entries()) {
        expect(stamp, `stamp ${i}`).toMatchObject({ x: before[i].x, y: before[i].y, radius: before[i].radius });
      }
      expect(after[0]).toMatchObject({ x: 0.5, y: 0.5 });
    });
  });
  describe('code layer', () => {
    it("S-code-trail: the text is laid out in rows and repeated until it fills the figure; a line that does not fit is cut at the edge, without wrapping, and the text's next line goes on the next row", async () => {
      // 100 × 60 px figure, 10 px characters, 11 px font: 10 columns and rows of 13.2 px,
      // so 5 rows fill the 60 px (the last one partly).
      const trail = createTrailHarness({ code: 'abc\n0123456789AB\n\nxy' }, { box: { width: 100, height: 60 } });
      const layer = await trail.codeLayer();

      expect(layer?.rows).toEqual(['abc', '0123456789', '', 'xy', 'abc']);
      expect(layer?.lineHeight).toBeCloseTo(13.2, 9);
    });
    it("S-code-trail: the text is laid out in rows and repeated until it fills the figure; a line that does not fit is cut at the edge, without wrapping, and the text's next line goes on the next row (sizes that hold a whole number of characters and rows, despite float noise)", async () => {
      // 93.6 / 7.2 = 12.999999999999998 and 39.6 / 13.2 = 3.0000000000000004 in floating point:
      // exactly 13 columns and 3 rows, no gap at the right and no extra row.
      const trail = createTrailHarness(
        { code: 'abcdefghijklmnop', deps: { measureAdvance: () => 7.2 } },
        { box: { width: 93.6, height: 39.6 } },
      );
      expect((await trail.codeLayer())?.rows).toEqual(['abcdefghijklm', 'abcdefghijklm', 'abcdefghijklm']);
    });
    it("S-code-trail: by default the accent color is #a3e635, the code layer's background is #0b0d09, characters are 11 px and the font family is 'JetBrains Mono', monospace; with other values in the options, those are used", async () => {
      const cases = [
        {
          name: 'defaults',
          options: {},
          expected: { accentColor: '#a3e635', backgroundColor: '#0b0d09', fontSize: 11, fontFamily: "'JetBrains Mono', monospace" },
        },
        {
          name: 'options',
          options: { accentColor: '#38bdf8', backgroundColor: '#020617', fontSize: 14, fontFamily: "'Fira Code', monospace" },
          expected: { accentColor: '#38bdf8', backgroundColor: '#020617', fontSize: 14, fontFamily: "'Fira Code', monospace" },
        },
      ];
      for (const { name, options, expected } of cases) {
        const measured: string[] = [];
        const trail = createTrailHarness({
          ...options,
          deps: { measureAdvance: (font) => (measured.push(font), 10) },
        });
        const layer = await trail.codeLayer();

        expect(layer, name).toMatchObject(expected);
        expect(layer?.lineHeight, name).toBeCloseTo(expected.fontSize * 1.2, 9);
        // The columns are measured with that same font.
        expect(measured, name).toEqual([`${expected.fontSize}px ${expected.fontFamily}`]);
      }
    });
    it('S-code-trail: the text comes from the options: with another text, the code layer uses that text without changing the module', async () => {
      for (const code of ['SELECT 1;', 'fn main() {}\n  42']) {
        // 200 × 26.4 px: 20 columns and 2 rows of 13.2 px.
        const trail = createTrailHarness({ code }, { box: { width: 200, height: 26.4 } });
        const layer = await trail.codeLayer();

        const lines = code.split('\n');
        expect(layer?.rows, code).toEqual([lines[0], lines[1 % lines.length]]);
      }
    });
    it('S-code-trail: the code layer is generated after the font loads; if the font does not load, it is generated with monospace', async () => {
      let fontLoaded: (family: string) => void = () => {};
      const measured: string[] = [];
      const trail = createTrailHarness({
        deps: {
          loadFont: () => new Promise((resolve) => (fontLoaded = resolve)),
          measureAdvance: (font) => (measured.push(font), 10),
        },
      });
      expect(await trail.codeLayer(), 'before the font loads').toBeUndefined();
      expect(measured, 'before the font loads').toEqual([]);

      fontLoaded("'JetBrains Mono', monospace");
      expect((await trail.codeLayer())?.fontFamily).toBe("'JetBrains Mono', monospace");
      expect(measured).toEqual(["11px 'JetBrains Mono', monospace"]);

      // A font that fails to load, through the real helper: monospace.
      const failing = { load: () => Promise.reject(new Error('network')) };
      const fallback: string[] = [];
      const withoutFont = createTrailHarness({
        deps: {
          loadFont: (family, size) => loadFont(family, size, failing),
          measureAdvance: (font) => (fallback.push(font), 10),
        },
      });
      expect((await withoutFont.codeLayer())?.fontFamily, 'font fails').toBe('monospace');
      expect(fallback, 'font fails').toEqual(['11px monospace']);
    });
  });
  describe('ghost', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('S-code-trail: with hover, the first pass starts 3 s after the effect starts if the mouse has not moved and the figure is on screen', () => {
      const trail = createTrailHarness();
      // The first pass paints from 3000 ms for 2000 ms.
      expect(trail.watch(5500)[0]).toEqual([3000, 5000]);
    });
    it('S-code-trail: any mouse move on the page, also outside the figure, restarts the 3 s count', () => {
      const trail = createTrailHarness();
      expect(trail.watch(2000)).toEqual([]);

      trail.movePage();
      // 3 s from the move at 2000 ms, not from the start.
      expect(trail.watch(5500)).toEqual([[5000, 7000]]);
    });
    it('S-code-trail: the rest count only advances with the figure on screen and the tab visible, and stops without restarting while not: for example, 2 s visible, 5 s with the tab hidden (or the figure off screen) and 1 s visible again give the first pass at the end of that second, and not before', () => {
      const away = [
        { name: 'tab hidden', set: (trail: ReturnType<typeof createTrailHarness>, value: boolean) => trail.setPageVisible(value) },
        { name: 'figure off screen', set: (trail: ReturnType<typeof createTrailHarness>, value: boolean) => trail.setOnScreen(value) },
      ];
      for (const { name, set } of away) {
        const trail = createTrailHarness();
        expect(trail.watch(2000), name).toEqual([]);
        set(trail, false);
        expect(trail.watch(5000), name).toEqual([]);
        set(trail, true);
        // 2 s + 1 s of count: the pass starts at 8000 ms.
        expect(trail.watch(3500), name).toEqual([[8000, 10000]]);
      }

      // Off screen from the start: the count waits for the figure.
      const late = createTrailHarness({}, { onScreen: false });
      expect(late.watch(4000), 'off screen at start').toEqual([]);
      late.setOnScreen(true);
      expect(late.watch(5500), 'off screen at start').toEqual([[7000, 9000]]);
    });
    it('S-code-trail: without moving the mouse, the second pass starts 3 s after the first one ends', () => {
      const trail = createTrailHarness();
      expect(trail.watch(10500).slice(0, 2)).toEqual([
        [3000, 5000],
        [8000, 10000],
      ]);
    });
    it('S-code-trail: with the default maximum (2), the third pass never comes: without moving the mouse, no pass starts after the second one, however much time goes by', () => {
      const trail = createTrailHarness();
      expect(trail.watch(60_000)).toEqual([
        [3000, 5000],
        [8000, 10000],
      ]);
    });
    it('S-code-trail: the maximum of passes in a row is an option: with 1, no pass starts after the first one without moving the mouse', () => {
      const trail = createTrailHarness({ ghostMaxPasses: 1 });
      expect(trail.watch(60_000)).toEqual([[3000, 5000]]);
    });
    it('S-code-trail: a mouse move re-enables the passes: after reaching the maximum, if the mouse moves and rests again, the rest count starts from zero and there is again a first pass at 3 s and a second one 3 s after that one ends', () => {
      const trail = createTrailHarness();
      expect(trail.watch(20_000)).toHaveLength(2);

      trail.movePage();
      expect(trail.watch(40_000)).toEqual([
        [23_000, 25_000],
        [28_000, 30_000],
      ]);
    });
    it('S-code-trail: by default a pass lasts 2000 ms; with another value in the options, it lasts that value. The pass follows the path of the options, in figure-relative coordinates: with the figure twice the size, the path points fall on the same relative positions', () => {
      expect(createTrailHarness().watch(5500), 'default').toEqual([[3000, 5000]]);
      expect(createTrailHarness({ ghostDurationMs: 1000 }).watch(5500), '1000 ms').toEqual([[3000, 4000]]);

      // A horizontal path at a third of the height, from 20% to 80% of the width.
      const ghostPath = [
        { x: 0.2, y: 0.3 },
        { x: 0.4, y: 0.3 },
        { x: 0.6, y: 0.3 },
        { x: 0.8, y: 0.3 },
      ];
      const sizes = [
        { width: 400, height: 600 },
        { width: 800, height: 1200 },
      ];
      const paths = sizes.map((size) => {
        // A long fade keeps the whole pass visible when it ends.
        const trail = createTrailHarness({ ghostPath, fadeMs: 5000 }, { box: size });
        trail.watch(5000);
        // Every stamp of the pass, right after it ends.
        return trail.frame().map(({ x, y }) => ({ x, y }));
      });
      for (const [i, path] of paths.entries()) {
        const name = `${sizes[i].width} × ${sizes[i].height}`;
        expect(path[0], name).toEqual({ x: 0.2, y: 0.3 });
        expect(path.at(-1)!.x, name).toBeCloseTo(0.8, 9);
        for (const point of path) {
          expect(point.y, name).toBeCloseTo(0.3, 9);
          expect(point.x, name).toBeGreaterThanOrEqual(0.2 - 1e-9);
          expect(point.x, name).toBeLessThanOrEqual(0.8 + 1e-9);
        }
      }
      expect(paths[1], 'same relative positions').toEqual(paths[0]);
    });
    it('S-code-trail: a pass eases in and out: its speed at the start and at the end is lower than in the middle of the path', () => {
      // Evenly spaced control points: a straight path covered at a constant rate in t.
      const ghostPath = [0, 1, 2, 3].map((i) => ({ x: 0.1 + (0.8 * i) / 3, y: 0.5 }));
      const trail = createTrailHarness({ ghostPath });
      trail.watch(2990);
      // The ghost's position at each frame of the pass: the newest stamp.
      const positions: number[] = [];
      for (let t = 3000; t <= 5000; t += 10) {
        trail.advance(10);
        positions.push(trail.frame().at(-1)!.x);
      }
      const speeds = positions.slice(1).map((x, i) => x - positions[i]);
      const middle = speeds[Math.floor(speeds.length / 2)];

      expect(middle).toBeGreaterThan(0);
      expect(speeds[0], 'start').toBeLessThan(middle / 2);
      expect(speeds.at(-1)!, 'end').toBeLessThan(middle / 2);
    });
    it('S-code-trail: if the mouse moves during a pass, the ghost is cut: it paints no more, and what it had painted fades as usual', () => {
      const trail = createTrailHarness();
      expect(trail.watch(4000)).toEqual([[3000, 4000]]);

      trail.movePage();
      // Nothing new painted after the move...
      expect(trail.watch(600)).toEqual([]);
      // ...and the newest stamp, painted at 4000 ms, fades as usual: 50% at 4600 ms...
      expect(Math.max(...trail.frame().map((stamp) => stamp.intensity))).toBeCloseTo(0.5, 9);
      // ...and gone at 5200 ms.
      trail.watch(600);
      expect(trail.frame()).toEqual([]);
    });
    it('S-code-trail: without hover ((hover: none)), the ghost makes a single pass, the first time the figure is on screen, and none for rest: if the figure is off screen at start, there is no pass until it comes in', () => {
      // On screen at start: the pass starts right away (first frame at 10 ms) and is the only one.
      const onScreen = createTrailHarness({}, { noHover: true });
      expect(onScreen.watch(60_000), 'on screen at start').toEqual([[10, 2000]]);

      // Off screen at start: nothing until the figure comes in at 4000 ms.
      const offScreen = createTrailHarness({}, { noHover: true, onScreen: false });
      expect(offScreen.watch(4000), 'off screen at start').toEqual([]);
      offScreen.setOnScreen(true);
      expect(offScreen.watch(10_000), 'comes in').toEqual([[4010, 6000]]);
      // Leaving and coming back brings no other pass.
      offScreen.setOnScreen(false);
      offScreen.watch(1000);
      offScreen.setOnScreen(true);
      expect(offScreen.watch(60_000), 'comes back').toEqual([]);
    });
    it('NOTES: rest input: a pen move restarts the rest like a mouse move; a touch move does not', () => {
      const pen = createTrailHarness();
      pen.watch(2000);
      pen.movePage({ pointerType: 'pen' });
      expect(pen.watch(5500), 'pen').toEqual([[5000, 7000]]);

      const touch = createTrailHarness();
      touch.watch(2000);
      touch.movePage({ pointerType: 'touch' });
      // The count from the start goes on: the pass at 3000 ms, as if nothing happened.
      expect(touch.watch(5500), 'touch').toEqual([[3000, 5000]]);
    });
  });
  describe('external pause', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('S-code-trail: pause() during a pass cuts the ghost: it paints no more, and what it had painted fades as usual', () => {
      const trail = createTrailHarness();
      expect(trail.watch(4000)).toEqual([[3000, 4000]]);

      trail.instance.pause();
      expect(trail.watch(600)).toEqual([]);
      // The newest stamp, painted at 4000 ms, fades as usual: 50% at 4600 ms, gone at 5200 ms.
      expect(Math.max(...trail.frame().map((stamp) => stamp.intensity))).toBeCloseTo(0.5, 9);
      trail.watch(600);
      expect(trail.frame()).toEqual([]);
    });
    it('S-code-trail: while paused no pass starts, even after more than 3 s without moving the mouse', () => {
      const before = createTrailHarness();
      before.watch(1000);
      before.instance.pause();
      expect(before.watch(60_000), 'paused before the first pass').toEqual([]);

      const between = createTrailHarness();
      expect(between.watch(6000), 'between passes').toEqual([[3000, 5000]]);
      between.instance.pause();
      expect(between.watch(60_000), 'between passes').toEqual([]);
    });
    it('S-code-trail: after resume(), the rest count starts from zero: the next pass starts 3 s after resume(), not before', () => {
      const trail = createTrailHarness();
      trail.watch(2000);
      trail.instance.pause();
      trail.watch(500);
      trail.instance.resume();
      // Not at 3000 ms (the old count) nor at 3500 ms (the old count plus the pause).
      expect(trail.watch(5500)).toEqual([[5500, 7500]]);
    });
    it("S-code-trail: resume() does not reset the number of passes made; only a mouse move re-enables them. With the default maximum (2) and without moving the mouse: with both passes made, pause() and resume() bring no third one; and if the first pass is cut by pause(), it counts for the maximum, so after resume() only one more pass is left", () => {
      const done = createTrailHarness();
      expect(done.watch(12_000), 'both passes made').toHaveLength(2);
      done.instance.pause();
      done.watch(500);
      done.instance.resume();
      expect(done.watch(60_000), 'both passes made').toEqual([]);

      const cut = createTrailHarness();
      expect(cut.watch(4000), 'first pass cut').toEqual([[3000, 4000]]);
      cut.instance.pause();
      cut.watch(500);
      cut.instance.resume();
      // One more pass, 3 s after resume(), and no other.
      expect(cut.watch(60_000), 'first pass cut').toEqual([[7500, 9500]]);
    });
    it("S-code-trail: with the effect paused, the user's moves still paint the trail and it fades the same", () => {
      const trail = createTrailHarness();
      trail.instance.pause();
      trail.pointer('pointermove', 200, 300);
      expect(trail.frame()).toEqual([expect.objectContaining({ x: 0.5, y: 0.5, intensity: 1 })]);

      trail.advance(600);
      expect(trail.frame()[0].intensity).toBeCloseTo(0.5, 9);
      trail.advance(600);
      expect(trail.frame()).toEqual([]);
    });
    it('S-code-trail: calling pause() or resume() several times in a row gives the same result as calling them once', () => {
      const trail = createTrailHarness();
      trail.watch(2000);
      trail.instance.pause();
      trail.instance.pause();
      expect(trail.watch(500), 'paused twice').toEqual([]);
      trail.instance.resume();
      trail.watch(1000);
      // A second resume() 1 s later does not restart the count again.
      trail.instance.resume();
      expect(trail.watch(4500)).toEqual([[5500, 7500]]);
    });
    it('S-code-trail: calling pause() or resume() several times in a row gives the same result as calling them once (both passes still come)', () => {
      /** Passes after pausing and resuming `times` times in a row (one scenario at a time: the fake timers are shared). */
      function passesAfter(times: number) {
        const trail = createTrailHarness();
        trail.watch(2000);
        for (let i = 0; i < times; i += 1) trail.instance.pause();
        trail.watch(500);
        for (let i = 0; i < times; i += 1) trail.instance.resume();
        return trail.watch(60_000);
      }
      const passes = passesAfter(1);
      expect(passes).toEqual([
        [5500, 7500],
        [10_500, 12_500],
      ]);
      expect(passesAfter(3)).toEqual(passes);
    });
  });
  describe('loop and teardown', () => {
    it('S-code-trail: the drawing loop runs only with a visible trail or an active ghost, with the figure on screen and the tab visible; otherwise no loop is running (for example, when the last trail finishes fading and no pass is running, the loop stops)', () => {
      const trail = createTrailHarness();
      expect(trail.pendingFrames(), 'nothing to draw').toBe(0);

      trail.pointer('pointermove', 200, 300);
      expect(trail.pendingFrames(), 'visible trail').toBe(1);
      trail.frame();
      expect(trail.pendingFrames(), 'visible trail').toBe(1);
      trail.advance(1200);
      expect(trail.frame(), 'faded').toEqual([]);
      expect(trail.pendingFrames(), 'last trail faded').toBe(0);

      const away = [
        { name: 'tab hidden', set: (value: boolean) => trail.setPageVisible(value) },
        { name: 'figure off screen', set: (value: boolean) => trail.setOnScreen(value) },
      ];
      for (const { name, set } of away) {
        trail.pointer('pointermove', 210, 300);
        trail.frame();
        set(false);
        trail.frame();
        expect(trail.pendingFrames(), name).toBe(0);
        // Back with the trail still visible: the loop runs again.
        trail.advance(100);
        set(true);
        expect(trail.pendingFrames(), `${name}, back`).toBe(1);
        trail.advance(1200);
        trail.frame();
        expect(trail.pendingFrames(), `${name}, faded`).toBe(0);
      }
    });
    it('S-code-trail: with the tab hidden or the figure off screen, the trail ages in real time: a point painted just before the figure leaves the screen is gone when it comes back 1200 ms later or more (figure off screen)', () => {
      for (const away of [1200, 5000]) {
        const trail = createTrailHarness();
        trail.pointer('pointermove', 200, 300);
        expect(trail.frame(), `${away} ms`).toHaveLength(1);

        trail.setOnScreen(false);
        trail.advance(away);
        trail.setOnScreen(true);
        expect(trail.frame(), `${away} ms`).toEqual([]);
      }
    });
    it("NOTES: code layer on resize: when the figure's width changes, the code layer is generated again, with columns = floor(width / advance)", async () => {
      // 10 px characters, 11 px font (rows of 13.2 px).
      const trail = createTrailHarness({ code: '0123456789AB' }, { box: { width: 100, height: 26.4 } });
      expect((await trail.codeLayer())?.rows, '100 px').toEqual(['0123456789', '0123456789']);

      trail.resize({ width: 55, height: 30 });
      expect((await trail.codeLayer())?.rows, '55 px').toEqual(['01234', '01234', '01234']);
    });
    it('S-code-trail: with reduced motion at start, pause() and resume() do nothing and do not fail', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      try {
        const container = createFigure();
        const before = container.outerHTML;
        let renderers = 0;
        const instance = codeTrail(container, {
          code: 'const a = 1;',
          deps: { prefersReducedMotion: () => true, createRenderer: (canvas) => (renderers++, createFakeRenderer(canvas)) },
        });
        // Inert from the start (NOTES: reduced motion): no canvas, no style change, no timers.
        expect(container.outerHTML, 'at start').toBe(before);
        expect(renderers, 'at start').toBe(0);
        expect(vi.getTimerCount(), 'at start').toBe(0);

        expect(() => {
          instance.pause();
          instance.resume();
          instance.pause();
          instance.resume();
        }).not.toThrow();
        vi.advanceTimersByTime(10_000);
        expect(container.outerHTML, 'after pause and resume').toBe(before);
        expect(renderers, 'after pause and resume').toBe(0);
        expect(vi.getTimerCount(), 'after pause and resume').toBe(0);
        expect(() => instance.destroy()).not.toThrow();
      } finally {
        vi.useRealTimers();
      }
    });
    it('S-code-trail: after the effect starts, during the trail, on pause and resume and after destroy(), the existing aria-* and role attributes stay exactly as they were in the HTML', () => {
      /** The aria-* and role attributes of the container and of every element that was in the HTML. */
      function accessibility(elements: Element[]) {
        return elements.map((element) =>
          element
            .getAttributeNames()
            .filter((name) => name === 'role' || name.startsWith('aria-'))
            .map((name) => `${name}=${element.getAttribute(name)}`),
        );
      }
      let original: Element[] = [];
      let before: string[][] = [];
      const trail = createTrailHarness(
        {},
        {
          prepare(container) {
            container.setAttribute('role', 'figure');
            container.setAttribute('aria-label', 'Portrait made of code');
            const img = container.querySelector('img')!;
            img.setAttribute('aria-describedby', 'caption');
            const caption = document.createElement('p');
            caption.id = 'caption';
            caption.setAttribute('aria-live', 'off');
            container.append(caption);
            original = [container, ...container.querySelectorAll('*')];
            before = accessibility(original);
          },
        },
      );
      expect(accessibility(original), 'started').toEqual(before);

      trail.pointer('pointermove', 200, 300);
      trail.pointer('pointermove', 260, 320);
      trail.frame();
      expect(accessibility(original), 'during the trail').toEqual(before);

      trail.instance.pause();
      expect(accessibility(original), 'paused').toEqual(before);
      trail.instance.resume();
      expect(accessibility(original), 'resumed').toEqual(before);

      trail.instance.destroy();
      expect(accessibility(original), 'destroyed').toEqual(before);
    });
    it('S-code-trail: destroy() stops the loop, removes listeners and observers, frees the WebGL context, removes the canvas and undoes its own changes to the container', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      try {
        let before = '';
        let fontLoaded: (family: string) => void = () => {};
        const trail = createTrailHarness(
          { deps: { loadFont: () => new Promise((resolve) => (fontLoaded = resolve)) } },
          { prepare: (container) => (before = container.outerHTML) },
        );
        trail.pointer('pointermove', 200, 300);
        expect(trail.pendingFrames(), 'drawing before destroy()').toBe(1);
        expect(trail.listenerCount(), 'listening before destroy()').toBeGreaterThan(0);
        const renderer = trail.renderer()!;

        trail.instance.destroy();

        // The loop stops: the requested frame is cancelled.
        expect(trail.pendingFrames(), 'loop').toBe(0);
        // Listeners and observers are gone: no rest count, nothing drawn on moves.
        expect(trail.listenerCount(), 'observers').toBe(0);
        expect(vi.getTimerCount(), 'rest count').toBe(0);
        trail.movePage();
        trail.pointer('pointermove', 210, 300);
        trail.pointer('pointerdown', 200, 300, { pointerType: 'touch', pointerId: 4 });
        trail.pointer('pointerup', 200, 300, { pointerType: 'touch', pointerId: 4 });
        vi.advanceTimersByTime(60_000);
        expect(trail.pendingFrames(), 'after moves').toBe(0);
        expect(vi.getTimerCount(), 'after moves').toBe(0);
        // A font that loads late builds no code layer.
        fontLoaded("'JetBrains Mono', monospace");
        expect(await trail.codeLayer(), 'late font').toBeUndefined();
        // The WebGL context is freed and the container is back as it was.
        expect(renderer.destroyed, 'WebGL context').toBe(true);
        expect(trail.container.outerHTML, 'container').toBe(before);
      } finally {
        vi.useRealTimers();
      }
    });
    it('NOTES: photo shown: pause() before the photo is shown is kept when it is, and destroy() before it cancels the start', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      try {
        let shown: () => void = () => {};
        const waitForPhoto = { onImageShown: (_img: HTMLImageElement, cb: () => void) => ((shown = cb), () => (shown = () => {})) };

        const paused = createTrailHarness({ deps: waitForPhoto });
        expect(paused.container.querySelector('canvas'), 'before the photo').toBeNull();
        paused.instance.pause();
        shown();
        expect(paused.container.querySelector('canvas'), 'photo shown').not.toBeNull();
        // Still paused: no ghost pass, however long the rest.
        expect(paused.watch(10_000)).toEqual([]);

        let before = '';
        const destroyed = createTrailHarness({ deps: waitForPhoto }, { prepare: (container) => (before = container.outerHTML) });
        destroyed.instance.destroy();
        shown();
        expect(destroyed.container.outerHTML, 'destroyed before the photo').toBe(before);
        expect(vi.getTimerCount(), 'destroyed before the photo').toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
