import { gsap } from 'gsap';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Effect, PausableEffect } from '../../lib/effect';
import { loadFont } from '../../lib/load-font';
import { compile, type CompileDeps, type CompileOptions } from './compile';
import { createFakeRenderer, type FakeRenderer } from './fake-renderer';
import { createSharedRenderer } from './shared-renderer';
import { createStepQueue } from './step-queue';

const CODE = "const a = 1;\nconst b = 'two';";

/** What the page writes inside `data-compile-shot`. */
const ONE_IMAGE = '<img src="shot.webp" alt="Capture">';

/** A project as the page writes it, with what goes inside its capture. */
function createRoot(shot = ONE_IMAGE): HTMLElement {
  const root = document.createElement('article');
  root.innerHTML = `
    <h3>Project 7</h3>
    <div data-compile-shot>${shot}</div>
    <p><span>compiling</span> <span>compiled</span> <span data-compile-percent>100</span> %</p>`;
  document.body.append(root);
  return root;
}

/** The number of a project's log. */
const percentOf = (root: Element) => root.querySelector('[data-compile-percent]')!.textContent;

/** What the page sees of a project: its state, its number and its progress. */
const shownBy = (root: HTMLElement) => [root.dataset.state, percentOf(root), root.style.getPropertyValue('--compile-progress')];

const CODE_STATE = ['code', '0', '0'];
const COMPILED_STATE = ['compiled', '100', '1'];

/** The compilations under way. */
const runs = () => gsap.globalTimeline.getChildren(false, true, false);

/** The browser as the instances of a test share it: frames, fonts, screen and sizes, moved by hand. */
function createStage() {
  const frames = new Map<number, () => void>();
  let lastId = 0;
  const requestFrame = (cb: () => void) => {
    lastId += 1;
    frames.set(lastId, cb);
    return lastId;
  };
  const cancelFrame = (id: number) => void frames.delete(id);
  const renderers: FakeRenderer[] = [];
  const readPixels = vi.fn<CompileDeps['readPixels']>(() => ({ data: new Uint8ClampedArray(20 * 10 * 4), width: 20, height: 10 }));
  const shared: Partial<CompileDeps> = {
    onImageShown: (_img, cb) => {
      cb();
      return () => {};
    },
    loadFont: () => Promise.resolve('Test Mono'),
    measureAdvance: () => 10,
    requestFrame,
    cancelFrame,
    readPixels,
    blockColors: () => document.createElement('canvas'),
    renderer: createSharedRenderer(() => {
      const renderer = createFakeRenderer();
      renderers.push(renderer);
      return renderer;
    }),
    queue: createStepQueue({ requestFrame, cancelFrame }),
  };

  /** Runs the frames requested so far; returns how many there were. */
  function frame() {
    const callbacks = [...frames.values()];
    frames.clear();
    for (const cb of callbacks) cb();
    return callbacks.length;
  }

  return {
    renderers,
    readPixels,
    shared,
    requested: () => frames.size,
    frame,
    /** Lets the fonts arrive and runs frames until none is requested. */
    async settle() {
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
      while (frame() > 0);
    },
    /** Starts the effect on a new project, with a capture of 100 × 40 px, far from the screen; `prepare` changes the page before, and `isRestarted` starts and destroys it first. */
    start(deps: Partial<CompileDeps> = {}, options: Partial<CompileOptions> = {}, prepare: (root: HTMLElement) => void = () => {}, isRestarted = false) {
      const root = createRoot();
      const img = root.querySelector('img')!;
      const resizeTo = (width: number, height: number) => {
        img.style.width = `${width}px`;
        img.style.height = `${height}px`;
        Object.defineProperties(img, {
          offsetWidth: { value: Math.round(width), configurable: true },
          offsetHeight: { value: Math.round(height), configurable: true },
        });
      };
      resizeTo(100, 40);
      const onNear = new Set<(near: boolean) => void>();
      const onSeen = new Set<(seen: boolean) => void>();
      const onEnter = new Set<() => void>();
      const onSize = new Set<() => void>();
      /** Every notice asked for, also once its observer has stopped. */
      const notices: (() => void)[] = [];
      const observe = <T extends (seen: boolean) => void>(set: Set<T>, cb: T) => {
        set.add(cb);
        notices.push(() => cb(true));
        return () => void set.delete(cb);
      };
      prepare(root);
      const html = root.outerHTML;
      const allOptions: CompileOptions = {
        code: CODE,
        ...options,
        deps: {
          ...shared,
          // Without a margin, whether it is seen; with it, whether it is near.
          onViewportChange: (_el, cb, rootMargin) => observe(rootMargin === '0px' ? onSeen : onNear, cb),
          onEnterVisible: (_el, cb) => observe(onEnter, cb),
          onSizeChange: (_el, cb) => observe(onSize, cb),
          ...deps,
        },
      };
      if (isRestarted) compile(root, allOptions).destroy();
      const instance = compile(root, allOptions);
      return {
        root,
        /** The page as it was before the effect. */
        html,
        instance,
        canvas: () => root.querySelector('canvas'),
        /** How many observers it has. */
        observers: () => onNear.size + onSize.size + onSeen.size + onEnter.size,
        /** The page scrolls: the capture is less than one screen away, or not. */
        setNear: (near: boolean) => onNear.forEach((cb) => cb(near)),
        /** Any part of the capture is on the screen, or none. */
        setSeen: (seen: boolean) => onSeen.forEach((cb) => cb(seen)),
        /** Enough of the capture is on the screen to compile it. */
        enter: () => onEnter.forEach((cb) => cb()),
        /** Every notice arrives, even if its observer has stopped: the browser may have had it on the way. */
        notifyLate: () => notices.forEach((notify) => notify()),
        resize(width: number, height: number) {
          resizeTo(width, height);
          onSize.forEach((cb) => cb());
        },
      };
    },
  };
}

type Stage = ReturnType<typeof createStage>;
type Started = ReturnType<Stage['start']>;

/** Every way of starting: the two modes, with and without reduced motion. */
const WAYS = (['manual', 'enter'] as const).flatMap((trigger) => [false, true].map((isReduced) => ({ trigger, isReduced })));

/** Every moment of a capture, with how to get there and what the page sees of it, in each mode. */
const MOMENTS: { moment: string; deps?: Partial<CompileDeps>; manual: unknown[]; enter: unknown[]; reach(started: Started, stage: Stage): Promise<void> }[] = [
  {
    moment: 'waiting for the image',
    deps: { onImageShown: () => () => {} },
    manual: [undefined, '100', ''],
    enter: CODE_STATE,
    reach: async ({ setNear }) => setNear(true),
  },
  {
    moment: 'waiting for the font',
    deps: { loadFont: () => new Promise(() => {}) },
    manual: [undefined, '100', ''],
    enter: CODE_STATE,
    reach: async ({ setNear }) => setNear(true),
  },
  {
    moment: 'with its analysis in the queue',
    manual: CODE_STATE,
    enter: CODE_STATE,
    async reach({ instance, setNear }, stage) {
      instance.setCover(1);
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
      setNear(true);
      stage.frame();
    },
  },
  {
    moment: 'in code',
    manual: CODE_STATE,
    enter: CODE_STATE,
    async reach({ instance, setNear }, stage) {
      instance.setCover(1);
      setNear(true);
      await stage.settle();
    },
  },
  ...[0.42, 1].map((progress) => ({
    moment: progress < 1 ? 'compiling' : 'compiled',
    manual: progress < 1 ? ['compiling', '42', '0.42'] : COMPILED_STATE,
    enter: progress < 1 ? ['compiling', '42', '0.42'] : COMPILED_STATE,
    async reach({ instance, setNear, setSeen, enter }: Started, stage: Stage) {
      instance.setCover(1);
      setNear(true);
      await stage.settle();
      setSeen(true);
      enter();
      // In `enter` mode, the time that gives that progress with power2.inOut.
      runs()[0]?.progress(progress < 1 ? Math.cbrt(progress / 4) : 1);
      instance.setProgress(progress);
      if (progress === 1) await stage.settle();
    },
  })),
];

beforeEach(() => {
  // jsdom draws nothing: a context without methods is enough for the doubles.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return { canvas: this } as unknown as GPUCanvasContext;
  });
  // jsdom has no matchMedia: no reduced motion unless a test says so.
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

afterEach(() => {
  gsap.globalTimeline.clear();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('compile', () => {
  it('S-compile: the module meets the PausableEffect contract and adds setProgress and setCover to the returned object', () => {
    expectTypeOf(compile).toMatchTypeOf<PausableEffect<CompileOptions>>();
    expectTypeOf(compile).toMatchTypeOf<Effect<CompileOptions>>();

    const instance = compile(createRoot(), { code: CODE });

    expect(instance).toEqual({
      destroy: expect.any(Function),
      pause: expect.any(Function),
      resume: expect.any(Function),
      setProgress: expect.any(Function),
      setCover: expect.any(Function),
    });
  });

  it('S-compile: the effect reads the capture and the log only inside its root', () => {
    // Another project before it and another after, so neither the first nor the last of the page is its own.
    const before = createRoot();
    const root = createRoot();
    const after = createRoot();
    const instance = compile(root, { code: CODE });
    instance.setCover(1);
    instance.setProgress(0.42);
    expect([before, root, after].map(percentOf)).toEqual(['100', '42', '100']);

    // Without a capture of its own, the ones around it do not count.
    const bare = createRoot();
    bare.querySelector('[data-compile-shot]')!.removeAttribute('data-compile-shot');
    const bareInstance = compile(bare, { code: CODE });
    bareInstance.setCover(1);
    bareInstance.setProgress(0.42);
    expect(percentOf(bare)).toBe('100');
  });

  it('S-compile: without data-compile-shot, without an <img> or with more than one, the effect does nothing and its methods do not fail', async () => {
    const noShot = createRoot();
    noShot.querySelector('[data-compile-shot]')!.removeAttribute('data-compile-shot');
    for (const root of [noShot, createRoot(''), createRoot(ONE_IMAGE + ONE_IMAGE)]) {
      const html = root.outerHTML;
      const instance = compile(root, { code: CODE });
      expect(root.outerHTML, 'after creating it').toBe(html);
      instance.setCover(1);
      instance.setProgress(0.42);
      expect(root.outerHTML, 'after setting the progress and the cover').toBe(html);
      instance.pause();
      instance.resume();
      instance.setProgress(1);
      instance.destroy();
      instance.destroy();
      expect(root.outerHTML, 'after every method').toBe(html);
      // Nor later, as when an image or a font arrives.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(root.outerHTML, 'later').toBe(html);
    }
  });

  it('NOTES: several captures in a root: only the first one and the first log count', () => {
    /** A root with two captures and two logs; gives back their numbers after moving the effect. */
    const percents = (...shots: [string, string]) => {
      const root = document.createElement('article');
      root.innerHTML = shots.map((shot) => `<div data-compile-shot>${shot}</div><p data-compile-percent>100</p>`).join('');
      const instance = compile(root, { code: CODE });
      instance.setCover(1);
      instance.setProgress(0.42);
      return Array.from(root.querySelectorAll('[data-compile-percent]'), (log) => log.textContent);
    };
    expect(percents(ONE_IMAGE, ONE_IMAGE + ONE_IMAGE), 'the first one is valid').toEqual(['42', '100']);
    expect(percents('', ONE_IMAGE), 'the first one has no image').toEqual(['100', '100']);
  });

  it('S-compile: values outside 0 to 1 are set to the limit, and one that is not a number is ignored', () => {
    const root = createRoot();
    const instance = compile(root, { code: CODE });
    /** Values that only a page without types can pass. */
    const notNumbers = [NaN, undefined, null, '0.9', true, {}] as unknown as number[];

    instance.setCover(5);
    instance.setProgress(0.42);
    for (const value of notNumbers) {
      instance.setProgress(value);
      expect(percentOf(root), `progress ${String(value)}`).toBe('42');
      instance.setCover(value);
      expect(percentOf(root), `cover ${String(value)}`).toBe('42');
    }
    for (const [value, percent] of [[7, '100'], [-3, '0'], [Infinity, '100'], [-Infinity, '0']] as const) {
      instance.setProgress(0.42);
      instance.setProgress(value);
      expect(percentOf(root), `progress ${value}`).toBe(percent);
    }
  });

  it('S-compile: data-state follows the table of states for every combination of progress and cover', () => {
    const table: [progress: number, cover: number, state: string | null][] = [
      [0, 0, null], [0.001, 0, null], [0.5, 0, null], [0.999, 0, null],
      [0, 0.01, 'code'], [0, 0.5, 'code'], [0, 1, 'code'],
      [0.001, 0.01, 'compiling'], [0.5, 0.5, 'compiling'], [0.999, 1, 'compiling'],
      // Past the limits, as at them.
      [0, -1, null], [0.5, -1, null], [0, 7, 'code'], [7, 1, 'compiled'],
      [1, 0, 'compiled'], [1, 0.01, 'compiled'], [1, 0.5, 'compiled'], [1, 1, 'compiled'],
    ];
    const root = createRoot();
    const instance = compile(root, { code: CODE });
    expect(root.getAttribute('data-state'), 'at init').toBeNull();
    // From every state to every other one, setting first the progress or the cover.
    for (const from of table) {
      for (const [progress, cover, state] of table) {
        for (const progressFirst of [true, false]) {
          instance.setProgress(from[0]);
          instance.setCover(from[1]);
          if (progressFirst) instance.setProgress(progress);
          instance.setCover(cover);
          if (!progressFirst) instance.setProgress(progress);
          expect(root.getAttribute('data-state'), `from ${from[0]}, ${from[1]} to ${progress}, ${cover}, ${progressFirst ? 'progress' : 'cover'} first`).toBe(state);
        }
      }
    }
  });

  it('S-compile: --compile-progress has the current progress while there is a data-state, and does not exist without it', () => {
    const root = createRoot();
    const instance = compile(root, { code: CODE });
    const property = () => root.style.getPropertyValue('--compile-progress');
    expect(property(), 'at init').toBe('');
    instance.setProgress(0.25);
    expect(property(), 'cover 0').toBe('');
    instance.setCover(1);
    expect(property(), 'cover 1, without setting the progress again').toBe('0.25');
    for (const progress of [0, 0.123456, 0.999, 1]) {
      instance.setProgress(progress);
      expect(property(), `progress ${progress}`).not.toBe('');
      expect(Number(property()), `progress ${progress}`).toBe(progress);
    }
    instance.setCover(0);
    expect(property(), 'compiled, cover 0').toBe('1');
    instance.setProgress(0.5);
    expect(property(), 'cover 0 again').toBe('');
    instance.setCover(1);
    instance.setCover(0);
    expect(property(), 'compiling, back to cover 0').toBe('');
  });

  it('S-compile: the log shows the whole part of progress × 100, and the number of the HTML without data-state', () => {
    const root = createRoot();
    // Not the 100 of the demo, to tell the page's number from the effect's.
    root.querySelector('[data-compile-percent]')!.textContent = '87';
    const instance = compile(root, { code: CODE });
    expect(percentOf(root), 'at init').toBe('87');
    instance.setProgress(0.5);
    expect(percentOf(root), 'cover 0').toBe('87');
    instance.setCover(1);
    expect(percentOf(root), 'cover 1').toBe('50');
    // Every hundredth: some products fall short, as 0.29 × 100 = 28.999…
    for (let percent = 0; percent <= 100; percent += 1) {
      instance.setProgress(percent / 100);
      expect(percentOf(root), `progress ${percent / 100}`).toBe(String(percent));
    }
    for (const [progress, percent] of [[0.009, '0'], [0.426, '42'], [0.42999, '42'], [0.999, '99'], [0.9999999999, '99'], [1, '100']] as const) {
      instance.setProgress(progress);
      expect(percentOf(root), `progress ${progress}`).toBe(percent);
    }
    instance.setProgress(0.5);
    instance.setCover(0);
    expect(percentOf(root), 'cover 0 again').toBe('87');
  });

  it('S-compile: the effect changes no text but the number of data-compile-percent, where it only writes digits', () => {
    const root = createRoot();
    const log = root.querySelector('[data-compile-percent]')!;
    // As a page may write it: with spaces around, and with the sign in a text of its own.
    log.textContent = '\n  100\n  ';
    log.append(' %');
    /** Every text of the page with its node, but for the number. */
    const texts = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const found: [Node, string][] = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        found.push([node, node === log.firstChild ? node.nodeValue!.replace(/\d+/, '#') : node.nodeValue!]);
      }
      return found;
    };
    const before = texts();
    const instance = compile(root, { code: CODE });
    /** Checks the texts after every change of the whole path, there and back. */
    const run = (check: (what: string) => void) => {
      for (const cover of [0, 0.5, 1, 0]) {
        instance.setCover(cover);
        for (const progress of [0, 0.07, 0.5, 0.999, 1, 0.3]) {
          instance.setProgress(progress);
          check(`cover ${cover}, progress ${progress}`);
        }
      }
    };
    run((what) => {
      const now = texts();
      expect(now.map(([, text]) => text), what).toEqual(before.map(([, text]) => text));
      expect(now.every(([node], i) => node === before[i][0]), `${what}: the same text nodes`).toBe(true);
    });
    // The number itself does change, and comes back.
    instance.setCover(1);
    instance.setProgress(0.5);
    expect(log.textContent).toBe('\n  50\n   %');
    instance.setCover(0);
    expect(log.textContent).toBe('\n  100\n   %');

    // Also inside another element, which stays.
    const nested = createRoot();
    const nestedLog = nested.querySelector('[data-compile-percent]')!;
    nestedLog.innerHTML = '<b>100</b>';
    const bold = nestedLog.firstChild!;
    const nestedInstance = compile(nested, { code: CODE });
    nestedInstance.setCover(1);
    nestedInstance.setProgress(0.5);
    expect(nestedLog.innerHTML).toBe('<b>50</b>');
    expect(nestedLog.firstChild).toBe(bold);
  });

  it('S-compile: without data-compile-percent, or without a number in it, the effect works the same and writes no text', () => {
    const noLog = createRoot();
    noLog.querySelector('[data-compile-percent]')!.removeAttribute('data-compile-percent');
    const empty = createRoot();
    empty.querySelector('[data-compile-percent]')!.textContent = '';
    for (const root of [noLog, empty]) {
      const text = root.textContent;
      const instance = compile(root, { code: CODE });
      instance.setCover(1);
      instance.setProgress(0.5);
      expect(root.getAttribute('data-state')).toBe('compiling');
      expect(root.style.getPropertyValue('--compile-progress')).toBe('0.5');
      instance.setProgress(1);
      expect(root.getAttribute('data-state')).toBe('compiled');
      expect(root.textContent).toBe(text);
    }
  });

  it('S-compile: onCompiled is called once each time the progress reaches 1 from a lower value, and not with repeated values', () => {
    const onCompiled = vi.fn();
    const root = createRoot();
    const instance = compile(root, { code: CODE, onCompiled });
    for (const progress of [0, 0.5, 0.999]) instance.setProgress(progress);
    instance.setCover(1);
    expect(onCompiled, 'before 1').toHaveBeenCalledTimes(0);
    instance.setProgress(1);
    expect(onCompiled, 'the first time').toHaveBeenCalledTimes(1);
    instance.setProgress(1);
    instance.setProgress(4);
    instance.setCover(0.5);
    expect(onCompiled, 'with repeated values').toHaveBeenCalledTimes(1);
    instance.setProgress(0.99);
    expect(onCompiled, 'going down').toHaveBeenCalledTimes(1);
    instance.setProgress(1);
    expect(onCompiled, 'the second time').toHaveBeenCalledTimes(2);
    instance.setCover(0);
    instance.setProgress(0.5);
    instance.setProgress(1);
    expect(onCompiled, 'with cover 0').toHaveBeenCalledTimes(3);
  });

  it('S-compile: if the capture is compiled at init, onCompiled is called once after returning the instance, unless it is destroyed before', async () => {
    // Reduced motion: compiled from the start.
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const onCompiled = vi.fn();
    const root = createRoot();
    compile(root, { code: CODE, onCompiled });
    expect(root.getAttribute('data-state')).toBe('compiled');
    expect(onCompiled, 'before the page has the instance').toHaveBeenCalledTimes(0);
    await vi.waitFor(() => expect(onCompiled).toHaveBeenCalled());

    const onDestroyed = vi.fn();
    compile(createRoot(), { code: CODE, onCompiled: onDestroyed }).destroy();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(onDestroyed, 'destroyed before').toHaveBeenCalledTimes(0);
    expect(onCompiled, 'only once').toHaveBeenCalledTimes(1);
  });

  it('S-compile: the layer is made after the font has loaded; if it does not load, with monospace', async () => {
    const stage = createStage();
    let fontLoaded: (faces: FontFace[]) => void = () => {};
    let fontFailed: () => void = () => {};
    const measureAdvance = vi.fn(() => 10);
    const load = vi.fn(() => new Promise<FontFace[]>((resolve, reject) => ([fontLoaded, fontFailed] = [resolve, () => reject(new Error('offline'))])));
    // jsdom has no document.fonts.
    const realFont = { loadFont: (family: string, size: number) => loadFont(family, size, { load }), measureAdvance };

    const first = stage.start(realFont);
    first.setNear(true);
    await stage.settle();
    expect(load.mock.calls, 'asked for').toEqual([["11px 'JetBrains Mono', monospace"]]);
    expect(stage.renderers.flatMap(({ layers }) => layers), 'before the font').toEqual([]);
    expect(measureAdvance).not.toHaveBeenCalled();
    fontLoaded([{} as FontFace]);
    await stage.settle();
    expect(stage.renderers[0]?.layers.map(({ style }) => style.fontFamily)).toEqual(["'JetBrains Mono', monospace"]);
    expect(measureAdvance).toHaveBeenLastCalledWith("11px 'JetBrains Mono', monospace");

    const second = stage.start(realFont);
    second.setNear(true);
    fontFailed();
    await stage.settle();
    expect(stage.renderers[0].layers.map(({ style }) => style.fontFamily)).toEqual(["'JetBrains Mono', monospace", 'monospace']);
    expect(measureAdvance).toHaveBeenLastCalledWith('11px monospace');
  });

  it('NOTES: place of the canvas: right after the image, under what the page puts over it', async () => {
    const stage = createStage();
    const { root, setNear, canvas } = stage.start();
    const shot = root.querySelector<HTMLElement>('[data-compile-shot]')!;
    const label = document.createElement('span');
    shot.append(label);
    setNear(true);
    await stage.settle();
    expect([...shot.children]).toEqual([shot.querySelector('img'), canvas(), label]);
    expect(shot.style.position).toBe('relative');
  });

  it('NOTES: analysis queue: the captures are analysed one after another, one step per frame, and each one when it is near', async () => {
    const stage = createStage();
    const steps: string[] = [];
    const start = (name: string) =>
      stage.start({
        readPixels: (...args) => {
          steps.push(`${name}: pixels`);
          return stage.readPixels(...args);
        },
        blockColors: () => {
          steps.push(`${name}: colors`);
          return document.createElement('canvas');
        },
      });
    const [a, b, far] = [start('a'), start('b'), start('far')];
    await Promise.resolve();
    await Promise.resolve();
    a.setNear(true);
    b.setNear(true);
    far.setNear(false);
    const layers = () => stage.renderers.flatMap((renderer) => renderer.layers).length;
    const seen = Array.from({ length: 8 }, () => {
      expect(stage.frame(), 'a single step').toBe(1);
      return [steps.splice(0).join(), layers()];
    });
    // Between the pixels and the colors, the intensities; after them, the layer.
    expect(seen).toEqual([['a: pixels', 0], ['', 0], ['a: colors', 0], ['', 1], ['b: pixels', 1], ['', 1], ['b: colors', 1], ['', 2]]);
    expect(stage.requested()).toBe(0);
    far.setNear(true);
    stage.frame();
    expect(steps).toEqual(['far: pixels']);
  });

  it('NOTES: analysis queue: destroy() or a new size halfway cancels what is pending of that instance, and only that', async () => {
    const stage = createStage();
    const [a, b, c] = [stage.start(), stage.start(), stage.start()];
    await Promise.resolve();
    await Promise.resolve();
    for (const { setNear } of [a, b, c]) setNear(true);
    const sizesRead = () => stage.readPixels.mock.calls.map(([, , width, height]) => `${width} × ${height}`);

    stage.frame();
    stage.frame();
    expect(sizesRead()).toEqual(['100 × 40']);
    // The first one, halfway; the second one, before it starts.
    a.instance.destroy();
    b.resize(200, 80);
    await stage.settle();
    // The third one goes on, and the second one starts again behind it, with its new size.
    expect(sizesRead()).toEqual(['100 × 40', '100 × 40', '200 × 80']);
    expect(stage.renderers[0].layers.map(({ style }) => [style.columns, style.rows])).toEqual([[10, 4], [20, 7]]);
    expect([a.canvas(), a.observers(), c.observers()]).toEqual([null, 0, 2]);

    // Once made, a new size makes it again and the old layer is freed.
    c.resize(50, 20);
    await stage.settle();
    expect(stage.renderers[0].layers.map(({ destroyed }) => destroyed)).toEqual([true, false, false]);
  });

  it('NOTES: analysis queue: a new size with its own analysis halfway starts it again, with the new size only', async () => {
    const stage = createStage();
    const { setNear, resize } = stage.start();
    await Promise.resolve();
    await Promise.resolve();
    setNear(true);
    stage.frame();
    stage.frame();
    resize(200, 80);
    await stage.settle();
    expect(stage.readPixels.mock.calls.map(([, , width]) => width)).toEqual([100, 200]);
    expect(stage.renderers[0].layers.map(({ style }) => style.columns)).toEqual([20]);
  });

  it('NOTES: analysis queue: a new size while far from the screen is analysed when it comes near', async () => {
    const stage = createStage();
    const { setNear, resize } = stage.start();
    setNear(true);
    await stage.settle();
    setNear(false);
    resize(200, 80);
    await stage.settle();
    expect(stage.renderers[0].layers).toHaveLength(1);
    setNear(true);
    await stage.settle();
    expect(stage.renderers[0].layers.map(({ style }) => style.columns)).toEqual([10, 20]);
  });

  it('NOTES: analysis queue: a hidden capture is not analysed, and it is when it is shown again', async () => {
    const stage = createStage();
    const { setNear, resize } = stage.start();
    setNear(true);
    await stage.settle();
    resize(0, 0);
    await stage.settle();
    expect(stage.readPixels).toHaveBeenCalledTimes(1);
    resize(100, 40);
    await stage.settle();
    expect(stage.readPixels).toHaveBeenCalledTimes(2);
  });

  it('S-compile: destroyed before its image is shown, it stops waiting for it', () => {
    const stage = createStage();
    const cancel = vi.fn();
    const { instance } = stage.start({ onImageShown: () => cancel });
    expect(cancel).not.toHaveBeenCalled();
    instance.destroy();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('S-compile: several changes in the same frame cause a single drawing; without changes, or far from the screen, there is none, and coming near draws the current state', async () => {
    const stage = createStage();
    const { instance, setNear } = stage.start();
    setNear(true);
    await stage.settle();
    const [{ draws }] = stage.renderers[0].layers;
    /** What has been drawn since the last time. */
    const drawn = () => draws.splice(0).map(({ progress, cover }) => [progress, cover]);
    drawn();

    instance.setCover(0.5);
    instance.setCover(1);
    instance.setProgress(0.2);
    instance.setProgress(0.3);
    expect(drawn(), 'not before the frame').toEqual([]);
    expect(stage.frame(), 'a single frame').toBe(1);
    expect(drawn()).toEqual([[0.3, 1]]);

    instance.setProgress(0.3);
    instance.setCover(5);
    instance.setProgress(NaN);
    expect(stage.requested(), 'without changes').toBe(0);

    setNear(false);
    instance.setProgress(0.4);
    instance.setProgress(0.6);
    expect(stage.requested(), 'far').toBe(0);
    setNear(true);
    await stage.settle();
    expect(drawn(), 'near again').toEqual([[0.6, 1]]);
    setNear(false);
    setNear(true);
    expect(stage.requested(), 'near again, without changes').toBe(0);

    // It goes far with a frame on its way.
    instance.setProgress(0.7);
    setNear(false);
    await stage.settle();
    expect(drawn()).toEqual([]);
    setNear(true);
    await stage.settle();
    expect(drawn()).toEqual([[0.7, 1]]);
  });

  it('S-compile: a change before the layer is ready is drawn when it is, once', async () => {
    const stage = createStage();
    const { instance, setNear } = stage.start();
    instance.setCover(1);
    setNear(true);
    instance.setProgress(0.5);
    await stage.settle();
    expect(stage.renderers[0].layers[0].draws.map(({ progress, cover }) => [progress, cover])).toEqual([[0.5, 1]]);
  });

  it('NOTES: blank canvas: with progress 1 or cover 0 it is emptied once, and not drawn again while it stays blank', async () => {
    const stage = createStage();
    const { instance, setNear } = stage.start();
    setNear(true);
    await stage.settle();
    const [{ draws, notices }] = stage.renderers[0].layers;
    // It starts blank.
    instance.setProgress(0.5);
    await stage.settle();
    expect(draws).toHaveLength(0);
    instance.setCover(1);
    await stage.settle();
    instance.setProgress(1);
    await stage.settle();
    expect(draws.map(({ progress }) => progress)).toEqual([0.5, 1]);
    instance.setCover(0);
    instance.setProgress(0.2);
    await stage.settle();
    expect(draws).toHaveLength(2);
    // The notice is written only for what is seen.
    expect(notices).toHaveLength(1);
  });

  it('NOTES: blank canvas: after being blank, the next change is drawn', async () => {
    const stage = createStage();
    const { instance, setNear } = stage.start();
    setNear(true);
    instance.setCover(1);
    instance.setProgress(0.5);
    await stage.settle();
    instance.setProgress(1);
    await stage.settle();
    instance.setProgress(0.2);
    await stage.settle();
    expect(stage.renderers[0].layers[0].draws.map(({ progress }) => progress)).toEqual([0.5, 1, 0.2]);
  });

  it('NOTES: notice of the layer: its characters are written again only when their step changes', async () => {
    const stage = createStage();
    const { instance, setNear } = stage.start();
    setNear(true);
    await stage.settle();
    instance.setCover(1);
    const [{ notices, draws }] = stage.renderers[0].layers;
    const written = [];
    for (const progress of [0.5, 0.505, 0.515, 0.52, 0.5]) {
      instance.setProgress(progress);
      await stage.settle();
      written.push(notices.length);
    }
    expect(draws).toHaveLength(5);
    expect(written).toEqual([1, 1, 1, 2, 3]);
  });

  it('NOTES: new size of a layer: the canvas keeps its drawing until the new layer is drawn on it', async () => {
    const stage = createStage();
    const { instance, setNear, resize, canvas } = stage.start();
    setNear(true);
    await stage.settle();
    const bitmap = () => [canvas()!.width, canvas()!.height];
    expect(bitmap(), 'blank').toEqual([100, 40]);
    instance.setCover(1);
    instance.setProgress(0.5);
    await stage.settle();

    resize(200, 80);
    expect([canvas()!.style.width, canvas()!.style.height], 'stretched at once').toEqual(['200px', '80px']);
    for (let step = 0; step < 4; step += 1) {
      expect(stage.frame()).toBe(1);
      expect(bitmap(), `after step ${step}`).toEqual([100, 40]);
    }
    // Setting the size empties it, so it goes with the drawing.
    stage.frame();
    expect(bitmap()).toEqual([200, 80]);
    expect(stage.renderers[0].layers[1].draws.map(({ progress, cover }) => [progress, cover])).toEqual([[0.5, 1]]);
  });

  it('NOTES: new size of a layer: meanwhile the progress is drawn with the old layer; the new one has its notice and draws on the same canvas', async () => {
    const stage = createStage();
    const { instance, setNear, resize, canvas } = stage.start();
    setNear(true);
    instance.setCover(1);
    instance.setProgress(0.5);
    await stage.settle();
    const [old] = stage.renderers[0].layers;
    resize(200, 80);
    instance.setProgress(0.505);
    stage.frame();
    expect(old.draws.map(({ progress }) => progress)).toEqual([0.5, 0.505]);
    await stage.settle();
    const [, next] = stage.renderers[0].layers;
    expect(next.notices).toHaveLength(1);
    expect(next.draws.map(({ target }) => target.canvas)).toEqual([canvas()]);
  });

  it('S-compile: destroying the last instance frees the context; destroying one of several, the rest go on drawing', async () => {
    const stage = createStage();
    const [a, b] = [stage.start(), stage.start()];
    for (const { setNear, instance } of [a, b]) {
      setNear(true);
      instance.setCover(1);
    }
    await stage.settle();
    const [renderer] = stage.renderers;
    const [layerA, layerB] = renderer.layers;

    a.instance.setProgress(0.3);
    a.instance.destroy();
    a.instance.destroy();
    expect([layerA.destroyed, a.canvas(), renderer.destroyed]).toEqual([true, null, false]);
    b.instance.setProgress(0.4);
    await stage.settle();
    expect(layerA.draws.map(({ progress }) => progress)).toEqual([0]);
    expect(layerB.draws.map(({ progress }) => progress)).toEqual([0, 0.4]);

    b.instance.destroy();
    expect([layerB.destroyed, renderer.destroyed]).toEqual([true, true]);
    expect(stage.renderers).toHaveLength(1);
    // The next one starts with another.
    const c = stage.start();
    c.setNear(true);
    await stage.settle();
    expect(stage.renderers.map(({ destroyed }) => destroyed)).toEqual([true, false]);

    // One destroyed before its font arrives does nothing when it does.
    const read = stage.readPixels.mock.calls.length;
    const d = stage.start();
    d.setNear(true);
    d.instance.destroy();
    await stage.settle();
    expect([stage.readPixels.mock.calls.length, d.canvas(), d.observers()]).toEqual([read, null, 0]);
  });

  it('NOTES: capture without its layer: without a renderer, with the context lost or with pixels that cannot be read, there is no canvas and nothing pending, and the state goes on', async () => {
    const check = async (what: string, stage: ReturnType<typeof createStage>, { root, instance, canvas, observers, setNear, resize }: ReturnType<ReturnType<typeof createStage>['start']>) => {
      expect(canvas(), what).toBeNull();
      expect(observers(), what).toBe(0);
      setNear(false);
      setNear(true);
      resize(300, 90);
      instance.setCover(1);
      instance.setProgress(0.42);
      expect(stage.requested(), what).toBe(0);
      expect([canvas(), root.dataset.state, percentOf(root)], what).toEqual([null, 'compiling', '42']);
      instance.destroy();
    };

    const none = createStage();
    const create = vi.fn(() => {
      throw new Error('no WebGL');
    });
    const withoutWebGL = none.start({ renderer: createSharedRenderer(create) });
    withoutWebGL.setNear(true);
    await none.settle();
    expect(create).toHaveBeenCalledTimes(1);
    expect(none.readPixels).not.toHaveBeenCalled();
    await check('without WebGL', none, withoutWebGL);

    const unreadable = createStage();
    unreadable.readPixels.mockImplementation(() => {
      throw new DOMException('tainted', 'SecurityError');
    });
    const fromElsewhere = unreadable.start();
    fromElsewhere.setNear(true);
    await unreadable.settle();
    expect(unreadable.readPixels).toHaveBeenCalledTimes(1);
    expect(unreadable.renderers[0].layers).toEqual([]);
    await check('unreadable pixels', unreadable, fromElsewhere);

    // Lost with one drawn, about to draw again, and another halfway in the queue.
    const lost = createStage();
    const [drawn, halfway] = [lost.start(), lost.start()];
    drawn.setNear(true);
    drawn.instance.setCover(1);
    await lost.settle();
    expect(drawn.canvas()).not.toBeNull();
    drawn.instance.setCover(0.5);
    halfway.setNear(true);
    lost.renderers[0].loseContext();
    await check('lost, drawn', lost, drawn);
    await check('lost, halfway', lost, halfway);
    expect(lost.renderers[0].layers.map(({ destroyed }) => destroyed)).toEqual([true]);
  });

  it('S-compile: in enter mode, setProgress and setCover do nothing', async () => {
    const stage = createStage();
    const { root, instance, setNear, setSeen, enter } = stage.start({}, { trigger: 'enter' });
    expect(shownBy(root), 'it waits in code').toEqual(CODE_STATE);
    const setAll = () => {
      for (const value of [0.5, 0, 1, -3, 7, NaN]) {
        instance.setProgress(value);
        instance.setCover(value);
      }
    };
    setAll();
    expect(shownBy(root), 'before the layer is ready').toEqual(CODE_STATE);
    setNear(true);
    await stage.settle();
    const [{ draws }] = stage.renderers[0].layers;
    expect(draws.map(({ progress, cover }) => [progress, cover])).toEqual([[0, 1]]);
    setAll();
    expect(stage.requested(), 'nothing to draw').toBe(0);
    expect(shownBy(root), 'waiting').toEqual(CODE_STATE);

    setSeen(true);
    enter();
    expect(runs(), 'compiling').toHaveLength(1);
    // power2.inOut
    runs()[0].time(0.4);
    expect(shownBy(root), 'a quarter of the time').toEqual(['compiling', '6', '0.0625']);
    runs()[0].progress(0.5);
    const halfway = shownBy(root);
    expect(halfway).toEqual(['compiling', '50', '0.5']);
    setAll();
    expect(shownBy(root), 'compiling').toEqual(halfway);
    runs()[0].progress(1);
    setAll();
    expect(shownBy(root), 'compiled').toEqual(COMPILED_STATE);
  });

  it('NOTES: canvas of a capture that compiles by itself: it is taken away at the end, with everything it observes', async () => {
    const stage = createStage();
    const { root, instance, canvas, observers, setNear, setSeen, enter } = stage.start({}, { trigger: 'enter' });
    setNear(true);
    await stage.settle();
    setSeen(true);
    enter();
    expect([canvas() !== null, runs().length]).toEqual([true, 1]);
    runs()[0].progress(1);
    expect([shownBy(root), canvas(), observers(), runs().length]).toEqual([COMPILED_STATE, null, 0, 0]);
    expect(stage.renderers[0].layers.map(({ destroyed }) => destroyed)).toEqual([true]);
    // The context stays for the captures still to come, until the page destroys the last one.
    expect(stage.renderers[0].destroyed).toBe(false);
    instance.destroy();
    expect(stage.renderers[0].destroyed).toBe(true);
  });

  it('S-compile: in enter mode, if the context is lost, what waits is compiled at once and the log of a compilation under way finishes its way', async () => {
    const stage = createStage();
    const onCompiled = vi.fn();
    const onWaitingCompiled = vi.fn();
    const { root, canvas, setNear, setSeen, enter } = stage.start({}, { trigger: 'enter', onCompiled });
    const waiting = stage.start({}, { trigger: 'enter', onCompiled: onWaitingCompiled });
    setNear(true);
    waiting.setNear(true);
    await stage.settle();
    setSeen(true);
    enter();
    const [run] = runs();
    run.progress(0.5);
    expect(shownBy(waiting.root), 'waiting').toEqual(CODE_STATE);
    stage.renderers[0].loseContext();
    expect([shownBy(waiting.root), waiting.canvas()], 'it waited').toEqual([COMPILED_STATE, null]);
    expect(onWaitingCompiled).toHaveBeenCalledTimes(1);
    expect(canvas()).toBeNull();
    expect(shownBy(root), 'as it was').toEqual(['compiling', '50', '0.5']);
    expect(runs(), 'still under way').toEqual([run]);
    run.progress(0.9);
    expect(root.dataset.state).toBe('compiling');
    run.progress(1);
    expect(shownBy(root)).toEqual(COMPILED_STATE);
    expect(onCompiled).toHaveBeenCalledTimes(1);
  });

  it('S-compile: in enter mode, a capture that is seen before its layer is ready is not animated, nor covered later, whatever comes after', async () => {
    // Enough of it seen at once: the notice that would start it may be the first to arrive, or arrive late.
    for (const isEnterFirst of [true, false]) {
      const stage = createStage();
      let arrive = (_family: string) => {};
      let notify = () => {};
      const onCompiled = vi.fn();
      const { root, canvas, setNear, setSeen } = stage.start(
        {
          loadFont: () => new Promise((resolve) => (arrive = resolve)),
          onEnterVisible: (_el, cb) => ((notify = cb), () => {}),
        },
        { trigger: 'enter', onCompiled },
      );
      setNear(true);
      await stage.settle();
      const what = isEnterFirst ? 'enter first' : 'enter late';
      if (isEnterFirst) notify();
      else setSeen(true);
      expect(shownBy(root), what).toEqual(COMPILED_STATE);
      setSeen(true);
      notify();
      expect(runs(), what).toEqual([]);
      expect(shownBy(root), what).toEqual(COMPILED_STATE);

      arrive('Test Mono');
      await stage.settle();
      expect([canvas(), stage.renderers.length, stage.requested()], `${what}: the font arrives`).toEqual([null, 0, 0]);
      expect(shownBy(root), what).toEqual(COMPILED_STATE);
      expect(onCompiled, what).toHaveBeenCalledTimes(1);
    }
  });

  it('S-compile: in enter mode, a late notice does not animate a capture that is over: compiled as its layer is lost, or destroyed', async () => {
    for (const isDestroyed of [false, true]) {
      const stage = createStage();
      let notify = () => {};
      const onCompiled = vi.fn();
      const { root, instance, setNear } = stage.start({ onEnterVisible: (_el, cb) => ((notify = cb), () => {}) }, { trigger: 'enter', onCompiled });
      setNear(true);
      await stage.settle();
      if (isDestroyed) instance.destroy();
      else stage.renderers[0].loseContext();
      const over = [root.outerHTML, onCompiled.mock.calls.length];
      expect(over[1]).toBe(isDestroyed ? 0 : 1);
      notify();
      expect(runs()).toEqual([]);
      expect([root.outerHTML, onCompiled.mock.calls.length]).toEqual(over);
    }
  });

  it('NOTES: code ready in time: seen with its layer made but not drawn yet, the capture is compiled', async () => {
    for (const isDrawn of [false, true]) {
      const stage = createStage();
      const { root, setNear, setSeen } = stage.start({}, { trigger: 'enter' });
      setNear(true);
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
      while (!stage.renderers[0]?.layers.length && stage.frame() > 0);
      const [{ draws }] = stage.renderers[0].layers;
      if (isDrawn) stage.frame();
      expect(draws, 'drawings').toHaveLength(isDrawn ? 1 : 0);
      setSeen(true);
      expect(shownBy(root), isDrawn ? 'drawn' : 'not drawn').toEqual(isDrawn ? CODE_STATE : COMPILED_STATE);
    }
  });

  it('S-compile: in enter mode, pause() leaves the capture compiled, with the compilation under way or still waiting, and resume() does not repeat it', async () => {
    const stage = createStage();
    /** Pauses it, and gives it every chance to compile again. */
    const pauseAndTry = async (what: string, { root, instance, canvas, observers, setNear, setSeen, enter }: ReturnType<typeof stage.start>) => {
      instance.pause();
      expect(shownBy(root), what).toEqual(COMPILED_STATE);
      expect([canvas(), observers(), runs().length], `${what}: nothing left`).toEqual([null, 0, 0]);
      instance.resume();
      setNear(true);
      setSeen(true);
      enter();
      await stage.settle();
      expect([shownBy(root), canvas(), runs().length], `${what}: after resume()`).toEqual([COMPILED_STATE, null, 0]);
    };

    const running = stage.start({}, { trigger: 'enter' });
    running.setNear(true);
    await stage.settle();
    running.setSeen(true);
    running.enter();
    runs()[0].progress(0.3);
    expect(running.root.dataset.state).toBe('compiling');
    await pauseAndTry('under way', running);

    const waiting = stage.start({}, { trigger: 'enter' });
    waiting.setNear(true);
    await stage.settle();
    expect(waiting.canvas()).not.toBeNull();
    await pauseAndTry('waiting', waiting);

    // The notice that starts it may still come after its observer is stopped.
    let notify = () => {};
    const late = stage.start({ onEnterVisible: (_el, cb) => ((notify = cb), () => {}) }, { trigger: 'enter' });
    late.setNear(true);
    await stage.settle();
    late.instance.pause();
    notify();
    expect([shownBy(late.root), runs().length], 'a late notice').toEqual([COMPILED_STATE, 0]);
  });

  it('S-compile: in enter mode, paused before the image has loaded or the layer is ready, it stays compiled and prepares nothing', async () => {
    const stage = createStage();
    let show = () => {};
    const cancel = vi.fn(() => (show = () => {}));
    const beforeImage = stage.start({ onImageShown: (_img, cb) => ((show = cb), cancel) }, { trigger: 'enter' });
    beforeImage.setNear(true);
    beforeImage.instance.pause();
    expect(cancel).toHaveBeenCalledTimes(1);
    show();

    let fontLoaded: (family: string) => void = () => {};
    const beforeFont = stage.start({ loadFont: () => new Promise((resolve) => (fontLoaded = resolve)) }, { trigger: 'enter' });
    beforeFont.setNear(true);
    beforeFont.instance.pause();
    fontLoaded('Test Mono');

    for (const { root, canvas, observers } of [beforeImage, beforeFont]) {
      await stage.settle();
      expect([shownBy(root), canvas(), observers()]).toEqual([COMPILED_STATE, null, 0]);
    }
    expect(stage.readPixels).not.toHaveBeenCalled();
    expect(stage.renderers, 'no WebGL context').toEqual([]);

    const halfway = stage.start({}, { trigger: 'enter' });
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    halfway.setNear(true);
    stage.frame();
    expect(stage.readPixels).toHaveBeenCalledTimes(1);
    halfway.instance.pause();
    expect(stage.requested(), 'the rest of the analysis').toBe(0);
    await stage.settle();
    expect([shownBy(halfway.root), halfway.canvas(), stage.renderers[0].layers]).toEqual([COMPILED_STATE, null, []]);
  });

  it('S-compile: calling pause() or resume() several times gives the same result as calling them once', async () => {
    for (const trigger of ['enter', 'manual'] as const) {
      /** What is left after pausing and resuming so many times each: waiting, halfway and compiled. */
      const after = async (times: number) => {
        const stage = createStage();
        const results = [];
        for (const reached of [0, 0.5, 1]) {
          const onCompiled = vi.fn();
          const { root, instance, canvas, observers, setNear, setSeen, enter } = stage.start({}, { trigger, onCompiled });
          setNear(true);
          await stage.settle();
          instance.setCover(1);
          instance.setProgress(reached);
          if (reached > 0) {
            setSeen(true);
            enter();
            runs()[0]?.progress(reached);
          }
          const before = [root.outerHTML, runs().length];
          for (let i = 0; i < times; i += 1) instance.resume();
          expect([root.outerHTML, runs().length], `${trigger}, ${reached}: resume() on its own`).toEqual(before);
          for (const method of ['pause', 'resume'] as const) {
            for (let i = 0; i < times; i += 1) instance[method]();
          }
          await stage.settle();
          results.push([root.outerHTML, canvas() !== null, observers(), runs().length, onCompiled.mock.calls.length]);
        }
        return results;
      };
      const once = await after(1);
      expect(once.map(([, , , , told]) => told), trigger).toEqual(trigger === 'enter' ? [1, 1, 1] : [0, 0, 1]);
      // Also an even number: one that toggles would end as it was.
      for (const times of [2, 3]) expect(await after(times), `${trigger}, ${times} times`).toEqual(once);
    }
  });

  it('S-compile: in manual mode, setProgress and setCover work the same after pause()', async () => {
    const drawn = [];
    for (const isPaused of [false, true]) {
      const stage = createStage();
      const onCompiled = vi.fn();
      const { root, instance, setNear } = stage.start({}, { onCompiled });
      setNear(true);
      await stage.settle();
      instance.setCover(1);
      instance.setProgress(0.2);
      await stage.settle();
      if (isPaused) instance.pause();
      expect(shownBy(root), 'as it was').toEqual(['compiling', '20', '0.2']);
      // Each on its own: the other one stays as it was.
      instance.setProgress(0.25);
      await stage.settle();
      instance.setCover(0.8);
      await stage.settle();
      const shown = [];
      for (const [progress, cover] of [[0, 1], [0.42, 1], [0.42, 0.5], [1, 0.5], [0.3, 1]]) {
        instance.setProgress(progress);
        instance.setCover(cover);
        await stage.settle();
        shown.push(shownBy(root));
      }
      expect(shown).toEqual([CODE_STATE, ['compiling', '42', '0.42'], ['compiling', '42', '0.42'], COMPILED_STATE, ['compiling', '30', '0.3']]);
      expect(onCompiled).toHaveBeenCalledTimes(1);
      drawn.push(stage.renderers[0].layers[0].draws.map(({ progress, cover }) => [progress, cover]));
    }
    expect(drawn[0].slice(0, 3)).toEqual([[0.2, 1], [0.25, 1], [0.25, 0.8]]);
    expect(drawn[0]).toHaveLength(8);
    expect(drawn[1]).toEqual(drawn[0]);
  });

  it('S-compile: in enter mode, onCompiled is called only once, whatever leaves the capture compiled', async () => {
    type Started = ReturnType<ReturnType<typeof createStage>['start']>;
    const compileIt = ({ setSeen, enter }: Started) => {
      setSeen(true);
      enter();
      runs()[0].progress(1);
    };
    const failing: Partial<CompileDeps> = {
      renderer: createSharedRenderer(() => {
        throw new Error('no WebGL');
      }),
    };
    let failImage = () => {};
    const paths: [what: string, deps: Partial<CompileDeps>, run: (started: Started, stage: ReturnType<typeof createStage>) => void][] = [
      ['at the end of the animation', {}, compileIt],
      ['paused while it waits', {}, ({ instance }) => instance.pause()],
      ['paused halfway', {}, ({ instance, setSeen, enter }) => {
        setSeen(true);
        enter();
        runs()[0].progress(0.5);
        instance.pause();
      }],
      ['seen before its layer is ready', { loadFont: () => new Promise(() => {}) }, ({ setSeen }) => setSeen(true)],
      ['without WebGL', failing, () => {}],
      ['with a context that is lost', {}, (_started, stage) => stage.renderers[0].loseContext()],
      ['with an image that does not load', { onImageShown: (_img, _cb, onFail) => ((failImage = onFail), () => {}) }, () => failImage()],
    ];
    for (const [what, deps, run] of paths) {
      const stage = createStage();
      const states: (string | undefined)[] = [];
      const onCompiled = vi.fn(() => void states.push(started.root.dataset.state));
      const started: Started = stage.start(deps, { trigger: 'enter', onCompiled });
      started.setNear(true);
      await stage.settle();
      run(started, stage);
      expect(states, `${what}: already compiled`).toEqual(['compiled']);
      // Everything else that could compile it too.
      started.setSeen(true);
      started.enter();
      started.instance.pause();
      started.instance.resume();
      started.instance.pause();
      stage.renderers[0]?.loseContext();
      failImage();
      await stage.settle();
      expect(onCompiled, what).toHaveBeenCalledTimes(1);
    }

    // Seen at init: compiled from the start.
    const onCompiled = vi.fn();
    vi.spyOn(HTMLImageElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 100, bottom: 140 } as DOMRect);
    const stage = createStage();
    const { root, instance } = stage.start({}, { trigger: 'enter', onCompiled });
    vi.mocked(HTMLImageElement.prototype.getBoundingClientRect).mockRestore();
    expect(shownBy(root)).toEqual(COMPILED_STATE);
    expect(onCompiled, 'before the page has the instance').not.toHaveBeenCalled();
    instance.pause();
    await stage.settle();
    instance.pause();
    expect(onCompiled, 'compiled from the start').toHaveBeenCalledTimes(1);
  });

  it('S-compile: in enter mode, destroyed halfway or before, there is no animation nor call left', async () => {
    for (const isHalfway of [true, false]) {
      const stage = createStage();
      const onCompiled = vi.fn();
      const { root, instance, canvas, observers, setNear, setSeen, enter } = stage.start({}, { trigger: 'enter', onCompiled });
      setNear(true);
      await stage.settle();
      if (isHalfway) {
        setSeen(true);
        enter();
        runs()[0].progress(0.5);
      }
      const [run] = runs();
      instance.destroy();
      expect([runs().length, observers(), stage.requested(), canvas(), stage.renderers[0].destroyed]).toEqual([0, 0, 0, null, true]);
      const html = root.outerHTML;
      run?.progress(1);
      instance.pause();
      instance.resume();
      instance.destroy();
      setSeen(true);
      enter();
      await stage.settle();
      expect(root.outerHTML).toBe(html);
      expect(onCompiled).not.toHaveBeenCalled();
    }

    // Compiled from the start, with its call on the way.
    const onCompiled = vi.fn();
    vi.spyOn(HTMLImageElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 100, bottom: 140 } as DOMRect);
    const stage = createStage();
    stage.start({}, { trigger: 'enter', onCompiled }).instance.destroy();
    vi.mocked(HTMLImageElement.prototype.getBoundingClientRect).mockRestore();
    await stage.settle();
    expect(onCompiled).not.toHaveBeenCalled();
  });

  it('S-compile: the default values are those of the table of options, and all of them can be changed', async () => {
    /** Everything the options set, as it reaches the font, the cells, the layer and the animation. */
    const used = async (options: Partial<CompileOptions>) => {
      const stage = createStage();
      const loadFont = vi.fn((family: string) => Promise.resolve(family));
      const blockColors = vi.fn<CompileDeps['blockColors']>(() => document.createElement('canvas'));
      // As a monospace font: the width goes with the size.
      const measureAdvance = (font: string) => parseFloat(font) * 0.6;
      const { root, instance, setNear, setSeen, enter } = stage.start({ loadFont, blockColors, measureAdvance }, options);
      const atInit = shownBy(root);
      setNear(true);
      await stage.settle();
      setSeen(true);
      enter();
      const [{ style, cells }] = stage.renderers[0].layers;
      const [, , { columns, rows, cellWidth, cellHeight }] = blockColors.mock.calls[0];
      const seconds = runs().map((run) => run.duration());
      instance.destroy();
      return {
        style, atInit, seconds, font: loadFont.mock.calls[0], text: Array.from(cells[0].characters).slice(0, 3).join(''),
        colorGrid: [columns, rows, cellWidth, cellHeight].map((value) => Number(value.toFixed(3))),
      };
    };

    const byDefault = await used({});
    // manual: no code until the page asks for it, and no animation.
    expect(byDefault.atInit).toEqual([undefined, '100', '']);
    expect(byDefault.seconds).toEqual([]);
    expect(byDefault.font).toEqual(["'JetBrains Mono', monospace", 11]);
    expect(byDefault.style).toMatchObject({ accentColor: '#a3e635', backgroundColor: '#0b0d09', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 });
    // A capture of 100 × 40 px, with cells of 6.6 × 13.2.
    expect(byDefault.style).toMatchObject({ columns: 16, rows: 4, height: 40 });
    expect(byDefault.colorGrid).toEqual([16, 4, 6.6, 13.2]);
    expect((await used({ trigger: 'enter' })).seconds).toEqual([1.6]);

    const changed = await used({ code: 'xyz', trigger: 'enter', accentColor: 'red', backgroundColor: 'navy', fontSize: 8, fontFamily: 'Other Mono', durationMs: 400 });
    expect(changed.atInit).toEqual(CODE_STATE);
    expect(changed.seconds).toEqual([0.4]);
    expect(changed.font).toEqual(['Other Mono', 8]);
    expect(changed.text).toBe('xyz');
    expect(changed.style).toMatchObject({ accentColor: 'red', backgroundColor: 'navy', fontFamily: 'Other Mono', fontSize: 8, characters: 'xyz' });
    // Smaller characters: smaller cells, and so more of them, also for the colors of the pixels.
    expect(changed.style).toMatchObject({ columns: 21, rows: 5, height: 40 });
    expect(changed.style.cellWidth).toBeCloseTo(4.8);
    expect(changed.style.cellHeight).toBeCloseTo(9.6);
    expect(changed.colorGrid).toEqual([21, 5, 4.8, 9.6]);
  });

  it('S-compile: destroy() stops everything and leaves the page as it was, in both modes, with and without reduced motion, at any moment; calling it again does nothing', async () => {
    const pages: ((root: HTMLElement) => void)[] = [
      () => {},
      // With inline styles of its own.
      (root) => {
        root.style.color = 'red';
        root.querySelector<HTMLElement>('[data-compile-shot]')!.style.overflow = 'hidden';
      },
      // Already positioned, and with an empty attribute.
      (root) => {
        root.setAttribute('style', '');
        root.querySelector<HTMLElement>('[data-compile-shot]')!.style.position = 'relative';
      },
      // With an empty attribute on the container that the canvas positions.
      (root) => root.querySelector('[data-compile-shot]')!.setAttribute('style', ''),
    ];
    for (const { trigger, isReduced } of WAYS) {
      for (const { moment, deps, reach, ...shown } of MOMENTS) {
        for (const [i, page] of pages.entries()) {
          const what = `${trigger}, ${isReduced ? 'reduced motion, ' : ''}${moment}, page ${i}`;
          const stage = createStage();
          const cancelImage = vi.fn();
          const started = stage.start(
            { ...deps, ...(deps?.onImageShown && { onImageShown: () => cancelImage }), prefersReducedMotion: () => isReduced },
            { trigger },
            page,
          );
          const { root, html, instance, canvas, observers } = started;
          await reach(started, stage);
          expect(shownBy(root), what).toEqual(isReduced ? COMPILED_STATE : shown[trigger]);

          instance.destroy();
          expect(root.outerHTML, what).toBe(html);
          expect([canvas(), observers(), stage.requested(), runs().length], `${what}: nothing left`).toEqual([null, 0, 0, 0]);
          expect(stage.renderers.map(({ destroyed }) => destroyed), what).toEqual(stage.renderers.map(() => true));
          if (deps?.onImageShown && !isReduced) expect(cancelImage, what).toHaveBeenCalledTimes(1);

          // What the page does from then on is its own.
          root.dataset.state = 'compiling';
          root.style.setProperty('--compile-progress', '0.7');
          root.querySelector('[data-compile-percent]')!.firstChild!.nodeValue = '70';
          root.querySelector<HTMLElement>('[data-compile-shot]')!.style.position = 'relative';
          const later = root.outerHTML;
          instance.destroy();
          expect(root.outerHTML, `${what}: again`).toBe(later);
        }
      }
    }
  });

  it('S-compile: destroy() keeps what other code has changed since the start: the number, the position of the container and the style', async () => {
    for (const { trigger, isReduced } of WAYS) {
      const what = `${trigger}${isReduced ? ', reduced motion' : ''}`;
      const stage = createStage();
      const started = stage.start({ prefersReducedMotion: () => isReduced }, { trigger });
      const { root, instance } = started;
      const shot = root.querySelector<HTMLElement>('[data-compile-shot]')!;
      const number = root.querySelector('[data-compile-percent]')!.firstChild!;
      await MOMENTS.find(({ moment }) => moment === 'compiling')!.reach(started, stage);
      number.nodeValue = '88 of 100';
      shot.style.position = 'absolute';
      shot.style.color = 'red';
      root.style.color = 'blue';
      instance.destroy();
      expect(number.nodeValue, what).toBe('88 of 100');
      expect(shot.getAttribute('style'), what).toBe('position: absolute; color: red;');
      expect(root.getAttribute('style'), what).toBe('color: blue;');
      expect(root.dataset.state, what).toBeUndefined();
    }

    // The number, also if the effect has written on it afterwards; and a style that replaces the effect's.
    const stage = createStage();
    const { root, instance } = stage.start();
    const number = root.querySelector('[data-compile-percent]')!.firstChild!;
    instance.setCover(1);
    number.nodeValue = '88 of 100';
    root.setAttribute('style', 'color: blue');
    instance.setProgress(0.5);
    expect(number.nodeValue).toBe('50 of 100');
    instance.destroy();
    expect([number.nodeValue, root.getAttribute('style')]).toEqual(['88 of 100', 'color: blue;']);

    // Before the effect writes for the first time.
    const early = createStage().start();
    const earlyNumber = early.root.querySelector('[data-compile-percent]')!.firstChild!;
    earlyNumber.nodeValue = '7';
    early.instance.destroy();
    expect(earlyNumber.nodeValue).toBe('7');
  });

  it('S-compile: after destroy(), no method, new size nor entry on the screen changes anything, in both modes, with and without reduced motion, at any moment', async () => {
    for (const { trigger, isReduced } of WAYS) {
      for (const { moment, deps, reach } of MOMENTS) {
        const what = `${trigger}, ${isReduced ? 'reduced motion, ' : ''}${moment}`;
        const stage = createStage();
        let arrive = (_family: string) => {};
        const onCompiled = vi.fn();
        const started = stage.start(
          {
            ...deps,
            // The font it waits for arrives after destroy().
            ...(deps?.loadFont && { loadFont: () => new Promise((resolve) => (arrive = resolve)) }),
            prefersReducedMotion: () => isReduced,
          },
          { trigger, onCompiled },
        );
        const { root, instance, canvas, observers, setNear, setSeen, enter, resize, notifyLate } = started;
        await reach(started, stage);
        const [run] = runs();
        const layers = () => stage.renderers.flatMap((renderer) => renderer.layers);
        instance.destroy();
        const after = () => [
          root.querySelector('img')!.getAttribute('style'), stage.renderers.length, layers().length, layers().flatMap(({ draws }) => draws).length,
          stage.readPixels.mock.calls.length, onCompiled.mock.calls.length,
        ];
        resize(300, 90);
        const [html, before] = [root.outerHTML, after()];

        for (const value of [0, 0.5, 1]) {
          instance.setCover(value);
          instance.setProgress(value);
          expect(root.outerHTML, `${what}: ${value}`).toBe(html);
        }
        instance.pause();
        instance.resume();
        setNear(true);
        setSeen(true);
        enter();
        notifyLate();
        arrive('Test Mono');
        run?.progress(1);
        await stage.settle();
        expect(root.outerHTML, what).toBe(html);
        expect(after(), what).toEqual(before);
        expect([canvas(), observers(), stage.requested(), runs().length], what).toEqual([null, 0, 0, 0]);
      }
    }
  });

  it('NOTES: started again: starting, destroying and starting again on the same root, without waiting, is the same as starting once', async () => {
    for (const { trigger, isReduced } of WAYS) {
      for (const { moment, deps, reach } of MOMENTS) {
        const what = `${trigger}, ${isReduced ? 'reduced motion, ' : ''}${moment}`;
        const startWith = async (isRestarted: boolean) => {
          const stage = createStage();
          const onCompiled = vi.fn();
          const started = stage.start({ ...deps, prefersReducedMotion: () => isReduced }, { trigger, onCompiled }, undefined, isRestarted);
          const { root, html, instance, observers } = started;
          const look = () => ({
            page: root.outerHTML,
            left: [observers(), stage.requested(), runs().length, onCompiled.mock.calls.length, stage.readPixels.mock.calls.length],
            renderers: stage.renderers.map(({ destroyed, layers }) => ({ destroyed, layers: layers.map((layer) => [layer.destroyed, layer.draws.map(({ progress, cover }) => [progress, cover])]) })),
          });
          const seen = [look()];
          await reach(started, stage);
          seen.push(look());
          instance.destroy();
          seen.push(look());
          expect(root.outerHTML, what).toBe(html);
          return seen;
        };
        const once = await startWith(false);
        expect(await startWith(true), what).toEqual(once);
      }
    }
  });

  it('S-compile: no aria-* or role attribute of the HTML ever changes', async () => {
    /** The page, with attributes of its own on everything the effect touches. */
    const label = (root: HTMLElement) => {
      root.setAttribute('role', 'group');
      root.setAttribute('aria-label', 'Project 7');
      root.setAttribute('aria-busy', 'false');
      root.querySelector('[data-compile-shot]')!.setAttribute('role', 'figure');
      root.querySelector('img')!.setAttribute('aria-describedby', 'log');
      root.querySelector('p')!.setAttribute('aria-hidden', 'false');
      root.querySelector('[data-compile-percent]')!.setAttribute('aria-hidden', 'true');
    };
    /** The ones of everything but the effect's canvas. */
    const attributes = (root: HTMLElement) =>
      [root, ...root.querySelectorAll('*:not(canvas)')].map((el) => [
        el.tagName, ...[...el.attributes].filter(({ name }) => name === 'role' || name.startsWith('aria-')).map(({ name, value }) => `${name}=${value}`),
      ]);
    for (const { trigger, isReduced } of WAYS) {
      for (const { moment, deps, reach } of MOMENTS) {
        const what = `${trigger}, ${isReduced ? 'reduced motion, ' : ''}${moment}`;
        const stage = createStage();
        let before: unknown[] = [];
        const changed: (string | null)[] = [];
        const write = (records: MutationRecord[]) => void changed.push(...records.map(({ attributeName }) => attributeName));
        const changes = new MutationObserver(write);
        const started = stage.start({ ...deps, prefersReducedMotion: () => isReduced }, { trigger }, (root) => {
          label(root);
          before = attributes(root);
          changes.observe(root, { attributes: true, subtree: true });
        });
        await reach(started, stage);
        expect(attributes(started.root), what).toEqual(before);
        started.instance.pause();
        started.instance.resume();
        started.instance.destroy();
        write(changes.takeRecords());
        changes.disconnect();
        expect(attributes(started.root), `${what}, destroyed`).toEqual(before);
        // Not even there and back.
        expect(changed.filter((name) => name === 'role' || name!.startsWith('aria-')), what).toEqual([]);
      }
    }
  });
});
