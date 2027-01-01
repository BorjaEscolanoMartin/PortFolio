import { gsap } from 'gsap';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Effect, TourEffect } from '../../lib/effect';
import { scrollTour as createTour, type ScrollTourOptions } from './scroll-tour';

/** The scroll of the page, which jsdom does not have: the effect follows it, and each test moves it. */
const scroll = vi.hoisted(() => ({
  progress: 0,
  isInside: true,
  isVisible: true,
  /** Where the browser puts the page to show the destination of a link. */
  anchor: 0,
  onMove: (_isAtOnce = false) => {},
  /** Ends what is moving the page, as a change of size does, and says where it was going. */
  finishMovement: (): number | null => null,
  /** How many are being followed. */
  followed: 0,
  /** The movements asked for, each one with the share where it goes. */
  glides: [] as { to: number; delay: number; duration: number; ease: string; onDone: () => void; isCut: boolean }[],
}));
vi.mock(import('./tour-scroll'), () => ({
  followScroll(_root, onMove, finishMovement = () => null) {
    scroll.finishMovement = finishMovement;
    // With how far it has moved since the last time, as the real one does.
    const tell: (isAtOnce: boolean, step: number) => void = onMove;
    let told = scroll.progress;
    scroll.onMove = (isAtOnce = false) => {
      const step = scroll.progress - told;
      told = scroll.progress;
      tell(isAtOnce, step);
    };
    scroll.followed++;
    return {
      progress: () => scroll.progress,
      // It reads the scroll of the page, as the real one does.
      offset: () => scroll.progress + window.scrollY * 0,
      length: () => 4400,
      isInside: () => scroll.isInside,
      isVisible: () => scroll.isVisible,
      shareAfter(move) {
        move();
        return scroll.anchor;
      },
      glide(to, { delay = 0, duration, ease, onDone }) {
        const glide = { to, delay, duration, ease, onDone, isCut: false };
        scroll.glides.push(glide);
        return () => {
          glide.isCut = true;
        };
      },
      place(progress) {
        scroll.progress = progress;
        told = progress;
        tell(true, 0);
      },
      stop() {
        scroll.followed--;
      },
    };
  },
}));

/** What measures an element, and what reads the scroll: after a style is written, both make the browser work it out again. */
function watchMeasures() {
  return [
    ...(['scrollY', 'pageYOffset'] as const).map((name) => vi.spyOn(window, name, 'get')),
    vi.spyOn(Element.prototype, 'getBoundingClientRect'),
    vi.spyOn(Element.prototype, 'getClientRects'),
    vi.spyOn(window, 'getComputedStyle'),
    ...(['offsetTop', 'offsetLeft', 'offsetWidth', 'offsetHeight'] as const).map((name) => vi.spyOn(HTMLElement.prototype, name, 'get')),
    ...(['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTop'] as const).map((name) => vi.spyOn(Element.prototype, name, 'get')),
  ];
}

/** Puts the page at a position, in stops, of a journey of three with the measures of the spec. */
const shareOf = (position: number) => (0.5 + position * 1.5) / 5.5;
const placeAt = (position: number) => void (scroll.progress = shareOf(position));
/** The page scrolls to a position. */
function scrollTo(position: number) {
  placeAt(position);
  scroll.onMove();
}

/** The notices of an effect, in the order they come. */
function listen() {
  const heard: unknown[][] = [];
  const options: ScrollTourOptions = {
    onMode: (...args) => void heard.push(['mode', ...args]),
    onStop: (...args) => void heard.push(['stop', ...args]),
    onPhase: (...args) => void heard.push(['phase', ...args]),
  };
  return { heard, options };
}

/** The effects of a test, which would go on listening to the window in the next one. */
const live: { destroy(): void }[] = [];
/** Without the smoothing, what is seen is where the page is. The tests of the smoothing have their own. */
const scrollTour: typeof createTour = (root, options) => {
  const instance = createTour(root, { smoothing: 0, ...options });
  live.push(instance);
  return instance;
};

/** What runs on each frame, once a test gives them one by one. */
const loops = new Set<(time: number) => void>();
/** From here on, the frames are the ones that the test gives. */
function holdFrames() {
  loops.clear();
  vi.spyOn(gsap.ticker, 'add').mockImplementation((loop) => {
    loops.add(loop as (time: number) => void);
    return loop;
  });
  vi.spyOn(gsap.ticker, 'remove').mockImplementation((loop) => void loops.delete(loop as (time: number) => void));
}
/** A frame, some milliseconds after the last one. */
function frame(ms: number) {
  gsap.ticker.time += ms / 1000;
  for (const loop of [...loops]) loop(gsap.ticker.time);
}

/** The code of the effect, without its tests. */
const SOURCES = import.meta.glob<string>(['./*.ts', '!./*.test.ts'], { eager: true, query: '?raw', import: 'default' });

/** The page: a section with what stays in place, and in it the scene and three stops. */
function createPage() {
  document.body.innerHTML = `
    <p>Before</p>
    <section id="root">
      <div data-tour-stage>
        <div data-tour-scene><button>Star</button></div>
        <article data-tour-stop><div data-tour-panel><button>Case 1</button></div></article>
        <article data-tour-stop><div data-tour-panel><button>Case 2</button></div></article>
        <article data-tour-stop><div data-tour-panel><button>Case 3</button></div></article>
      </div>
    </section>
    <p>After</p>`;
  return { root: document.querySelector<HTMLElement>('#root')! };
}

/** The browser's window, as the media queries see it (jsdom has none). */
const screen = { width: 1280, height: 800, isReduced: false };

/** The effect's subscriptions to the changes of the window, by query. */
const onScreen = new Map<string, (event: { matches: boolean }) => void>();
/** The window changes its size. */
function resizeScreen(size: Partial<typeof screen>) {
  const before = new Map([...onScreen.keys()].map((query) => [query, matches(query)]));
  Object.assign(screen, size);
  // Only the queries whose answer is another one, as the browser does.
  for (const [query, listener] of onScreen) {
    if (matches(query) !== before.get(query)) listener({ matches: matches(query) });
  }
}

/** How many ResizeObservers there are. */
let watched = 0;

/** What is at the centre of the screen in the flow. */
const centre = new Set<Element>();

/** Whether a query of minimum sizes, or the one of reduced motion, matches the window. */
function matches(query: string): boolean {
  return query.split(' and ').every((part) => {
    if (part === '(prefers-reduced-motion: reduce)') return screen.isReduced;
    const size = /^\(min-(width|height): (\d+)px\)$/.exec(part);
    if (!size) throw new Error(`Unexpected query: ${query}`);
    return screen[size[1] as 'width' | 'height'] >= Number(size[2]);
  });
}

describe('scrollTour', () => {
  beforeEach(() => {
    Object.assign(screen, { width: 1280, height: 800, isReduced: false });
    Object.assign(scroll, { progress: 0, isInside: true, isVisible: true, onMove: () => {}, finishMovement: () => null, followed: 0, glides: [] });
    centre.clear();
    vi.stubGlobal('ResizeObserver', class {
      observe() {
        watched++;
      }
      disconnect() {
        watched--;
      }
    });
    watched = 0;
    // jsdom has no layout: the rest of the page is far below the screen.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return (centre.has(this) ? { top: 0, bottom: innerHeight } : { top: 9000, bottom: 9100 }) as DOMRect;
    });
    // jsdom does not have it either.
    Element.prototype.scrollIntoView = () => {};
    onScreen.clear();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: matches(query),
      addEventListener: (_: string, listener: (event: { matches: boolean }) => void) => void onScreen.set(query, listener),
      removeEventListener: () => void onScreen.delete(query),
    }));
  });

  afterEach(() => {
    for (const instance of live.splice(0)) instance.destroy();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('S-scroll-tour: the module meets the TourEffect contract, goTo and goToEnd besides destroy, and imports no other effect', () => {
    expectTypeOf(scrollTour).toMatchTypeOf<TourEffect<ScrollTourOptions>>();
    expectTypeOf(scrollTour).toMatchTypeOf<Effect<ScrollTourOptions>>();

    const { root } = createPage();
    expect(scrollTour(root)).toEqual({
      destroy: expect.any(Function),
      goTo: expect.any(Function),
      goToEnd: expect.any(Function),
    });

    expect(Object.keys(SOURCES)).toContain('./scroll-tour.ts');
    for (const [file, code] of Object.entries(SOURCES)) {
      // Another effect is in a sibling folder: only the shared library is outside this one.
      const outside = [...code.matchAll(/(?:from|import)\s*\(?\s*['"](\.\.\/[^'"]+)['"]/g)].map(([, path]) => path);
      expect(outside.filter((path) => !path.startsWith('../../lib/')), file).toEqual([]);
    }
  });

  it.each([
    ['the smallest screen of the tour', { width: 1024, height: 600 }, 'tour'],
    ['a large screen', { width: 1920, height: 1000 }, 'tour'],
    ['a pixel too narrow', { width: 1023, height: 1000 }, 'flow'],
    ['a pixel too low', { width: 1920, height: 599 }, 'flow'],
    ['a phone', { width: 412, height: 839 }, 'flow'],
    ['a large screen, with reduced motion', { width: 1920, height: 1000, isReduced: true }, 'flow'],
  ])('S-scroll-tour: data-mode is tour from 1024 × 600, and flow below either size or with reduced motion: %s', (_, size, mode) => {
    Object.assign(screen, size);
    const { root } = createPage();

    scrollTour(root);

    expect(root.getAttribute('data-mode')).toBe(mode);
  });

  it.each([
    ['without data-tour-stage', '[data-tour-stage]', 'data-tour-stage'],
    ['without any data-tour-stop', '[data-tour-stop]', 'data-tour-stop'],
  ])('S-scroll-tour: the stage and at least one stop are needed, and without them the effect does nothing: %s', (_, selector, attribute) => {
    const { root } = createPage();
    for (const el of root.querySelectorAll(selector)) el.removeAttribute(attribute);
    const html = document.body.innerHTML;

    const instance = scrollTour(root);
    instance.goTo(0);
    instance.goToEnd();
    instance.destroy();
    // Again and not destroyed, as destroy() could take away what it had written.
    scrollTour(root);

    expect(document.body.innerHTML).toBe(html);
  });

  it('S-scroll-tour: --tour-screens, on the root, is 2 + N × D', () => {
    const { root } = createPage();

    scrollTour(root);

    expect(root.style.getPropertyValue('--tour-screens')).toBe('6.5');
  });

  it('S-scroll-tour: data-phase, on the root, is the one of the table where the page is, at the start and as it scrolls', () => {
    const { root } = createPage();
    placeAt(1.5);

    scrollTour(root);
    expect(root.dataset.phase, 'opened halfway').toBe('compile');

    for (const [position, phase] of [[-0.2, 'before'], [0, 'lit'], [0.2, 'zoom'], [0.74, 'compiled'], [0.9, 'back'], [1, 'next'], [2.95, 'back'], [3.1, 'after'], [2.7, 'compiled']] as const) {
      scrollTo(position);
      expect(root.dataset.phase, `position ${position}`).toBe(phase);
    }
  });

  it.each([
    ['above the section', -1 / 3, ['before', null], [0, 0, 0]],
    ['halfway through the second stop', 1.48, ['compile', 1], [1, 0.5, 0]],
    ['below the section', 3 + 1 / 3, ['after', null], [1, 1, 1]],
  ])('S-scroll-tour: at the start the notices are called in order, onMode, onStop of each stop and onPhase, wherever the page is: %s', (_, position, phase, compiled) => {
    const { root } = createPage();
    const { heard, options } = listen();
    placeAt(position);

    scrollTour(root, options);

    expect(heard).toEqual([
      ['mode', 'tour'],
      ...compiled.map((compile, stop) => ['stop', stop, expect.objectContaining({ compile, passed: compile === 1 })]),
      ['phase', ...phase],
    ]);
  });

  it('S-scroll-tour: without a stage or without stops no notice is called', () => {
    for (const selector of ['[data-tour-stage]', '[data-tour-stop]']) {
      const { root } = createPage();
      const { heard, options } = listen();
      for (const el of root.querySelectorAll(selector)) el.replaceWith(...el.childNodes);

      scrollTour(root, options);

      expect(heard, selector).toEqual([]);
    }
  });

  it('S-scroll-tour: data-panel of each stop is shown from 0.25 to 0.875, ready in that part with compile at 1, and hidden in the rest', () => {
    const { root } = createPage();
    const panels = () => [...root.querySelectorAll<HTMLElement>('[data-tour-stop]')].map((stop) => stop.dataset.panel);
    placeAt(-0.2);

    scrollTour(root);
    expect(panels(), 'at the start').toEqual(['hidden', 'hidden', 'hidden']);

    const parts = [[0, 'hidden'], [0.249, 'hidden'], [0.25, 'shown'], [0.5, 'shown'], [0.619, 'shown'], [0.62, 'ready'], [0.74, 'ready'], [0.874, 'ready'], [0.875, 'hidden'], [0.99, 'hidden']] as const;
    for (const current of [0, 1, 2]) {
      for (const [t, panel] of parts) {
        scrollTo(current + t);
        const expected = [0, 1, 2].map((stop) => (stop === current ? panel : 'hidden'));
        expect(panels(), `position ${current + t}`).toEqual(expected);
      }
    }
    scrollTo(3.2);
    expect(panels(), 'after the last one').toEqual(['hidden', 'hidden', 'hidden']);
    // The other way too.
    scrollTo(1.7);
    expect(panels(), 'back').toEqual(['hidden', 'ready', 'hidden']);
  });

  it('NOTES: order: the height and every attribute are written before the first notice, so the page can read them in it', () => {
    const { root } = createPage();
    const written = () => [root.style.getPropertyValue('--tour-screens'), root.dataset.mode, root.dataset.phase, ...[...root.querySelectorAll<HTMLElement>('[data-tour-stop]')].map((stop) => stop.dataset.panel)];
    const seen: unknown[] = [];
    const see = () => void seen.push(written());
    placeAt(0.7);

    scrollTour(root, { onMode: see, onStop: see, onPhase: see });
    expect(seen, 'at the start').toEqual(Array(5).fill(['6.5', 'tour', 'compiled', 'ready', 'hidden', 'hidden']));

    seen.length = 0;
    scrollTo(2.3);
    expect(seen.length, 'notices of the movement').toBeGreaterThan(0);
    for (const each of seen) expect(each).toEqual(['6.5', 'tour', 'zoom', 'hidden', 'hidden', 'shown']);
  });

  it('S-scroll-tour: the scene scales up to 1.08 and fades down to 0.06 with power2.inOut of the zoom, and with zoom 0 it has no style left', () => {
    const { root } = createPage();
    const scene = root.querySelector<HTMLElement>('[data-tour-scene]')!;
    placeAt(-0.2);
    scrollTour(root);
    expect(scene.style.cssText, 'at the start').toBe('');

    // Worked out by hand: a quarter of the zoom is 4 × 0.25³ of the way.
    const parts = [[0.16, 1.005, 0.94125], [0.22, 1.04, 0.53], [0.34, 1.08, 0.06], [0.74, 1.08, 0.06], [0.915, 1.04, 0.53]] as const;
    for (const stop of [0, 1, 2]) {
      for (const [t, scale, opacity] of parts) {
        scrollTo(stop + t);
        expect(Number(/^scale\((.+)\)$/.exec(scene.style.transform)?.[1]), `scale at ${stop + t}`).toBeCloseTo(scale, 5);
        expect(Number(scene.style.opacity), `opacity at ${stop + t}`).toBeCloseTo(opacity, 5);
      }
      // The window is back; the next stop has not begun to zoom.
      for (const t of [0.97, 1, 1.05]) {
        scrollTo(stop + t);
        expect(scene.style.cssText, `position ${stop + t}`).toBe('');
      }
    }
  });

  it('S-scroll-tour: without a scene, which is optional, the journey goes on', () => {
    const { root } = createPage();
    const scene = root.querySelector('[data-tour-scene]')!;
    scene.removeAttribute('data-tour-scene');
    placeAt(0.5);

    scrollTour(root);
    scrollTo(0.74);

    expect(root.dataset.phase).toBe('compiled');
    expect(scene.outerHTML).not.toContain('style');
  });

  it('NOTES: inert: the scene has it from position 0 to N, already in the first notice, and is free before and after', () => {
    const { root } = createPage();
    const scene = root.querySelector('[data-tour-scene]')!;
    const heard: boolean[] = [];
    placeAt(0.5);

    scrollTour(root, { onMode: () => void heard.push(scene.hasAttribute('inert')) });
    expect(heard, 'in the first notice').toEqual([true]);

    for (const [position, inert] of [[-0.001, false], [0, true], [1.02, true], [2.999, true], [3, false], [3.2, false], [2, true], [-0.3, false]] as const) {
      scrollTo(position);
      expect(scene.hasAttribute('inert'), `position ${position}`).toBe(inert);
    }
  });

  it('NOTES: inert: the one that the page had in its HTML stays, also outside the stops', () => {
    const { root } = createPage();
    const scene = root.querySelector('[data-tour-scene]')!;
    scene.setAttribute('inert', '');
    placeAt(-0.3);

    scrollTour(root);
    for (const position of [-0.3, 1.5, 3.2]) {
      scrollTo(position);
      expect(scene.hasAttribute('inert'), `position ${position}`).toBe(true);
    }
  });

  it('S-scroll-tour: the options change how long the journey is: screensPerStop', () => {
    const { root } = createPage();
    // Three stops of two screens, and half a screen free at each end: position 0.65.
    scroll.progress = (0.5 + 0.65 * 2) / 7;

    scrollTour(root, { screensPerStop: 2 });

    expect(root.style.getPropertyValue('--tour-screens')).toBe('8');
    // With 1.5 screens it would be the 0.61, still compiling.
    expect(root.dataset.phase).toBe('compiled');
    expect([...root.querySelectorAll<HTMLElement>('[data-tour-stop]')].map((stop) => stop.dataset.panel)).toEqual(['ready', 'hidden', 'hidden']);
  });

  it('S-scroll-tour: the options change how long the journey is: the screens of the entry and of the end', () => {
    const { root } = createPage();
    const tour = scrollTour(root, { screensBefore: 1, screensAfter: 0.25 });
    expect(root.style.getPropertyValue('--tour-screens')).toBe('6.75');
    // One screen of entry of the 5.75 that it scrolls, and a quarter of one at the end.
    const moveTo = (screens: number) => {
      scroll.progress = screens / 5.75;
      scroll.onMove();
      return root.dataset.phase;
    };
    expect(moveTo(0.99)).toBe('before');
    expect(moveTo(1)).toBe('lit');
    expect(moveTo(5.49)).toBe('back');
    expect(moveTo(5.5)).toBe('after');
    moveTo(0);
    holdFrames();
    tour.goToEnd();
    frame(5000);
    expect(scroll.progress).toBe(1);
  });

  it('S-scroll-tour: the options change the smallest screen with the journey, and by default it is 1024 × 600', () => {
    const modeOf = (width: number, height: number, options?: ScrollTourOptions) => {
      Object.assign(screen, { width, height });
      const { root } = createPage();
      const tour = scrollTour(root, options);
      const { mode } = root.dataset;
      tour.destroy();
      return mode;
    };
    const smaller = { minWidth: 800, minHeight: 500 };
    expect([modeOf(800, 500, smaller), modeOf(799, 500, smaller), modeOf(800, 499, smaller)]).toEqual(['tour', 'flow', 'flow']);
    expect([modeOf(1024, 600), modeOf(1023, 600), modeOf(1024, 599)]).toEqual(['tour', 'flow', 'flow']);
    // Each one on its own.
    expect([modeOf(800, 600, { minWidth: 800 }), modeOf(800, 599, { minWidth: 800 })]).toEqual(['tour', 'flow']);

    // Also when the size changes.
    Object.assign(screen, { width: 900, height: 700 });
    const { root } = createPage();
    scrollTour(root, smaller);
    resizeScreen({ width: 700 });
    expect(root.dataset.mode).toBe('flow');
    resizeScreen({ width: 800 });
    expect(root.dataset.mode).toBe('tour');
  });

  it('S-scroll-tour: the options change how the scene goes away, and by default it is 1.08 and 0.06', () => {
    for (const [options, transform, opacity] of [
      [{ sceneScale: 1.5, sceneOpacity: 0.3 }, 'scale(1.5)', '0.3'],
      [{ sceneScale: 1 }, 'scale(1)', '0.06'],
      [{ sceneOpacity: 0 }, 'scale(1.08)', '0'],
      [undefined, 'scale(1.08)', '0.06'],
    ] as const) {
      const { root } = createPage();
      placeAt(0.74);
      scrollTour(root, options);
      const { style } = root.querySelector<HTMLElement>('[data-tour-scene]')!;
      expect([style.transform, Number(style.opacity).toFixed(2)], JSON.stringify(options)).toEqual([transform, Number(opacity).toFixed(2)]);
    }
  });

  it('S-scroll-tour: it is reversible: a position gives the same values, attributes and styles going down, going up and in one jump', () => {
    const { root } = createPage();
    /** What the page has been told last. */
    const values: unknown[] = [];
    let moment: unknown;
    scrollTour(root, {
      onStop: (stop, now) => void (values[stop] = now),
      onPhase: (...now) => void (moment = now),
    });
    const stateAt = (position: number) => {
      scrollTo(position);
      // As objects: the order in which they were written does not matter.
      const attributes = [root, ...root.querySelectorAll('*')].map((el) => Object.fromEntries([...el.attributes].map(({ name, value }) => [name, value])));
      return { position, attributes, values: [...values], moment };
    };
    // From the entry to the end, by twentieths of a stop.
    const positions = Array.from({ length: 73 }, (_, i) => (i - 6) / 20);

    const down = positions.map(stateAt);
    const up = [...positions].reverse().map(stateAt).reverse();
    expect(up).toEqual(down);
    // Every other one from the far end.
    positions.forEach((position, i) => {
      scrollTo(i % 2 ? -0.3 : 3.3);
      expect(stateAt(position)).toEqual(down[i]);
    });
  });

  it('S-scroll-tour: without changes no notice is called and nothing is written', () => {
    const { root } = createPage();
    const { heard, options } = listen();
    placeAt(0.7);
    scrollTour(root, options);
    const writes = new MutationObserver(() => {});
    writes.observe(root, { attributes: true, childList: true, characterData: true, subtree: true });
    // Apart, as writing the same style again leaves no record.
    const styleUse = vi.spyOn(root.querySelector<HTMLElement>('[data-tour-scene]')!, 'style', 'get');
    /** What has been told and written since the last time. */
    const news = () => {
      const written = writes.takeRecords().map(({ attributeName }) => attributeName);
      const styles = styleUse.mock.calls.map(() => 'style of the scene');
      styleUse.mockClear();
      return { heard: heard.splice(0), written: [...written, ...styles] };
    };
    news();

    // The same position, and others where everything is still: the rest of a stop, the bridge once the window is back, and outside.
    for (const still of [[0.7, 0.7, 0.74, 0.8], [0.98, 1, 1.02], [3.1, 3.2, 3.3], [-0.1, -0.2]]) {
      const [first, ...others] = still;
      scrollTo(first);
      news();
      for (const position of others) {
        scrollTo(position);
        expect(news(), `position ${position}`).toEqual({ heard: [], written: [] });
      }
    }

    // Only of what changes: the values of the second stop, within the same phase.
    scrollTo(1.4);
    news();
    scrollTo(1.5);
    expect(heard).toEqual([['stop', 1, expect.objectContaining({ zoom: 1 })]]);
    expect(news().written, 'the panel and the scene are still').toEqual([]);

    // The same phase, but of another stop, is a change.
    scrollTo(0.5);
    news();
    scrollTo(1.5);
    expect(news().heard.at(-1)).toEqual(['phase', 'compile', 1]);
    writes.disconnect();
  });

  it('S-scroll-tour: a jump over several stops gives each one its final values only once, and onStop goes before onPhase', () => {
    const { root } = createPage();
    const { heard, options } = listen();
    placeAt(0.5);
    scrollTour(root, options);

    heard.length = 0;
    scrollTo(2.5);
    expect(heard).toEqual([
      ['stop', 0, { lit: 1, zoom: 0, compile: 1, passed: true }],
      ['stop', 1, { lit: 1, zoom: 0, compile: 1, passed: true }],
      ['stop', 2, { lit: 1, zoom: 1, compile: 0.571429, passed: false }],
      ['phase', 'compile', 2],
    ]);

    heard.length = 0;
    scrollTo(-0.2);
    const start = { lit: 0, zoom: 0, compile: 0, passed: false };
    expect(heard).toEqual([['stop', 0, start], ['stop', 1, start], ['stop', 2, start], ['phase', 'before', null]]);
  });

  it('S-scroll-tour: while the page scrolls no element is measured', () => {
    vi.useFakeTimers();
    const { root } = createPage();
    // Already still at a rest, which the magnet has to forget when the page leaves it.
    placeAt(0.74);
    scrollTour(root);
    vi.advanceTimersByTime(150);
    vi.useRealTimers();
    const measures = watchMeasures();

    scrollTo(0.8);
    for (let position = -0.3; position < 3.3; position += 0.05) scrollTo(position);
    scrollTo(0.5);

    expect(root.dataset.phase, 'it has moved').toBe('compile');
    for (const measure of measures) expect(measure).not.toHaveBeenCalled();
  });

  it('S-scroll-tour: while the page scrolls no element is measured: in flow', async () => {
    screen.width = 900;
    const { root } = createPage();
    scrollTour(root);
    const measure = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    measure.mockClear();

    for (let i = 0; i < 3; i++) {
      window.dispatchEvent(new Event('scroll'));
      await new Promise(requestAnimationFrame);
    }

    expect(measure).not.toHaveBeenCalled();
  });

  it.each([
    ['on a small screen', { width: 412, height: 839 }],
    ['with reduced motion', { isReduced: true }],
  ])('S-scroll-tour: in flow there is no data-phase, data-panel, inert nor height, and only onMode is called: %s', (_, size) => {
    Object.assign(screen, size);
    const { root } = createPage();
    const html = root.outerHTML;
    const { heard, options } = listen();
    placeAt(0.5);

    scrollTour(root, options);
    scrollTo(1.5);

    expect(heard).toEqual([['mode', 'flow']]);
    expect(root.dataset.mode).toBe('flow');
    root.removeAttribute('data-mode');
    expect(root.outerHTML, 'nothing else').toBe(html);
  });

  it('S-scroll-tour: in flow there is no data-phase, data-panel, inert nor height, also when it comes from the journey, and going back starts it anew', () => {
    const { root } = createPage();
    const html = root.outerHTML;
    const { heard, options } = listen();
    placeAt(0.5);
    scrollTour(root, options);
    heard.length = 0;

    centre.add(root).add(root.querySelectorAll('[data-tour-stop]')[1]);
    resizeScreen({ width: 900 });
    scrollTo(1.5);
    expect(heard.splice(0)).toEqual([['mode', 'flow']]);
    expect(root.dataset.mode).toBe('flow');
    const copy = root.cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-mode');
    expect(copy.outerHTML, 'nothing else').toBe(html);

    // At the rest of the card that is being read, and told as at the start.
    resizeScreen({ width: 1280 });
    expect(heard).toEqual([
      ['mode', 'tour'],
      ['stop', 0, { lit: 1, zoom: 0, compile: 1, passed: true }],
      ['stop', 1, { lit: 1, zoom: 1, compile: 1, passed: false }],
      ['stop', 2, { lit: 0, zoom: 0, compile: 0, passed: false }],
      ['phase', 'compiled', 1],
    ]);
    expect(root.dataset.phase).toBe('compiled');
    expect(root.style.getPropertyValue('--tour-screens')).toBe('6.5');
  });

  it('S-scroll-tour: with reduced motion the mode is flow whatever the size does', () => {
    const { root } = createPage();
    const { heard, options } = listen();
    Object.assign(screen, { width: 900, isReduced: true });
    scrollTour(root, options);

    resizeScreen({ width: 1280 });

    expect(root.dataset.mode).toBe('flow');
    expect(heard).toEqual([['mode', 'flow']]);
  });

  it('S-scroll-tour: only the button of the current stop has aria-current="step", and --tour-progress of each one is how much of its stop has been covered', () => {
    const { root } = createPage();
    root.insertAdjacentHTML('afterbegin', '<nav><button data-tour-go="2">3</button><button data-tour-go="0">1</button><button data-tour-go="1">2</button></nav>');
    /** Of the button of each stop, which are not in order in the page. */
    const buttons = () =>
      [0, 1, 2].map((stop) => {
        const button = root.querySelector<HTMLElement>(`[data-tour-go="${stop}"]`)!;
        return [button.getAttribute('aria-current'), button.style.getPropertyValue('--tour-progress')];
      });
    /** What was on them at each notice. */
    const atNotice: unknown[] = [];
    placeAt(-0.2);

    scrollTour(root, { onStop: () => void atNotice.push(buttons()) });
    expect(buttons(), 'before').toEqual([[null, '0'], [null, '0'], [null, '0']]);

    for (const [position, expected] of [
      [0.25, [['step', '0.25'], [null, '0'], [null, '0']]],
      [1.5, [[null, '1'], ['step', '0.5'], [null, '0']]],
      // While the next one is announced, the current one is still the one that is left.
      [2.01, [[null, '1'], ['step', '1'], [null, '0.01']]],
      [2.9, [[null, '1'], [null, '1'], ['step', '0.9']]],
      [3.1, [[null, '1'], [null, '1'], [null, '1']]],
      [0.5, [['step', '0.5'], [null, '0'], [null, '0']]],
    ] as const) {
      atNotice.length = 0;
      scrollTo(position);
      expect(buttons(), `position ${position}`).toEqual(expected);
      expect(atNotice.length, `notices at ${position}`).toBeGreaterThan(0);
      for (const seen of atNotice) expect(seen, `already written, ${position}`).toEqual(expected);
    }

    // With another value, since writing the same one leaves no record in jsdom.
    for (const button of root.querySelectorAll<HTMLElement>('[data-tour-go]')) button.style.setProperty('--tour-progress', '9');
    const changes = new MutationObserver(() => {});
    changes.observe(root, { attributes: true, subtree: true });
    scrollTo(0.5);
    expect(changes.takeRecords(), 'nothing changes').toEqual([]);
    changes.disconnect();

    resizeScreen({ width: 900 });
    for (const button of root.querySelectorAll('[data-tour-go]')) expect(button.getAttributeNames(), 'in flow').toEqual(['data-tour-go']);
  });

  it('NOTES: flow: the jumps do nothing', () => {
    const { root } = createPage();
    root.insertAdjacentHTML('afterbegin', '<button data-tour-go="1">2</button><button data-tour-end>End</button>');
    const tour = scrollTour(root);
    // Arriving there from the journey, which could leave something running.
    resizeScreen({ width: 900 });
    const show = vi.spyOn(Element.prototype, 'scrollIntoView');
    tour.goTo(1);
    tour.goToEnd();
    root.querySelector<HTMLElement>('[data-tour-go]')!.click();
    root.querySelector<HTMLElement>('[data-tour-end]')!.click();
    expect([scroll.glides, scroll.progress, show.mock.calls]).toEqual([[], 0, []]);
    show.mockRestore();
  });

  it('S-scroll-tour: a new change takes the place of the one before, and goTo ignores a number that is not of any stop', () => {
    const { root } = createPage();
    placeAt(1.2);
    const tour = scrollTour(root);
    holdFrames();

    for (const stop of [-1, 3, 0.5, NaN, Infinity]) tour.goTo(stop);
    expect(scroll.glides).toEqual([]);

    tour.goTo(1);
    tour.goTo(0);
    expect(scroll.glides.map(({ to, isCut }) => [to, isCut])).toEqual([[expect.closeTo(shareOf(1.74)), true]]);
    for (const stop of [-1, 3, 0.5, NaN, Infinity]) tour.goTo(stop);
    frame(2000);
    expect(scroll.progress, 'nor does it cut the one before').toBeCloseTo(shareOf(0.74));
    tour.goToEnd();
    frame(5000);
    expect(scroll.progress).toBeCloseTo(1);
  });

  it('NOTES: keys: a finger and the keys that scroll cut a movement, and not while writing nor the space that presses a button', () => {
    const { root } = createPage();
    root.insertAdjacentHTML('afterbegin', '<input><a href="#">Link</a>');
    placeAt(0.3);
    const tour = scrollTour(root);
    /** Whether a key pressed on an element cuts the way to the rest. */
    const cuts = (key: string, target: Element = document.body) => {
      tour.goTo(0);
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      return scroll.glides.at(-1)!.isCut;
    };
    for (const key of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']) expect(cuts(key), key).toBe(true);
    tour.goTo(0);
    window.dispatchEvent(new Event('touchstart'));
    expect(scroll.glides.at(-1)!.isCut, 'a finger').toBe(true);
    tour.goTo(0);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', ctrlKey: true }));
    expect(scroll.glides.at(-1)!.isCut, 'Ctrl + End').toBe(true);
    for (const key of ['Tab', 'Enter', 'ArrowLeft', 'a']) expect(cuts(key), key).toBe(false);
    expect(cuts('ArrowDown', root.querySelector('input')!), 'writing').toBe(false);
    expect(cuts(' ', root.querySelector('input')!), 'writing a space').toBe(false);
    expect(cuts(' ', root.querySelector('button')!), 'pressing a button').toBe(false);
    expect(cuts(' ', root.querySelector('a')!), 'on a link').toBe(false);
    expect(cuts('ArrowDown', root.querySelector('button')!), 'an arrow on a button').toBe(true);
  });

  it('NOTES: jump: a change from outside the section also ends in sight when the mode changes on the way', () => {
    const { root } = createPage();
    root.insertAdjacentHTML('beforeend', '<div data-tour-veil></div>');
    placeAt(-1);
    scroll.isInside = false;
    const tour = scrollTour(root);
    const show = vi.spyOn(Element.prototype, 'scrollIntoView');
    tour.goTo(2);
    resizeScreen({ width: 900 });
    expect(show.mock.contexts).toEqual([root.querySelectorAll('[data-tour-stop]')[2]]);
    show.mockClear();

    // Without a jump, the page stays where it is.
    resizeScreen({ width: 1280 });
    resizeScreen({ width: 900 });
    expect(show).not.toHaveBeenCalled();
    show.mockRestore();
  });

  it('NOTES: jump: a press on the scrollbar cuts it, and one on the page does not', () => {
    placeAt(0.3);
    scrollTour(createPage().root).goTo(0);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(scroll.glides[0].isCut).toBe(false);
    document.documentElement.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(scroll.glides[0].isCut).toBe(true);
  });

  it('NOTES: jump: going where the page already is does nothing', () => {
    // 2 px away, of the 4400 that this journey scrolls.
    scroll.progress = shareOf(0.74) + 1.9 / 4400;
    const tour = scrollTour(createPage().root);
    tour.goTo(0);
    expect(scroll.glides).toEqual([]);
    scroll.progress = shareOf(0.74) + 2.1 / 4400;
    tour.goTo(0);
    expect(scroll.glides).toHaveLength(1);
  });

  it('S-scroll-tour: when the focus goes into a panel that is ready the page does not move; in any other state it goes to its rest with the far jump', () => {
    const { root } = createPage();
    scrollTour(root);
    const cases = [...root.querySelectorAll<HTMLElement>('[data-tour-panel] button')];
    /** Puts the page at a position and the focus in a panel, and says where it goes. */
    const focusFrom = (position: number, panel: number) => {
      cases[panel].blur();
      scrollTo(position);
      cases[panel].focus();
      return scroll.progress;
    };

    for (const [position, state] of [[0.62, 'ready'], [0.74, 'ready'], [0.874, 'ready']] as const) {
      expect(focusFrom(position, 0), `${state} at ${position}`).toBe(shareOf(position));
    }
    // Shown and hidden, near and far, from the entry and from the end.
    for (const [position, panel] of [[0.3, 0], [0.61, 0], [0.9, 0], [0.74, 1], [0.74, 2], [2.74, 0], [-0.2, 0], [3.2, 2]]) {
      expect(focusFrom(position, panel), `the panel ${panel} from ${position}`).toBe(shareOf(panel + 0.74));
    }
    // With no veil the far jump is at once: it never goes all the way.
    expect(scroll.glides).toEqual([]);

    // What has the focus out of the panels does not move the page.
    scrollTo(3.2);
    root.querySelector<HTMLElement>('[data-tour-scene] button')!.focus();
    expect(scroll.progress).toBe(shareOf(3.2));
  });

  it('NOTES: focus: the one that the browser gives back with the window does not move the page', () => {
    const { root } = createPage();
    scrollTour(root);
    const [first, second] = root.querySelectorAll<HTMLElement>('[data-tour-panel] button');
    scrollTo(0.74);
    first.focus();
    scrollTo(2.74);

    // As Chrome does it: the window goes with the focus still in its place, and comes back with it.
    window.dispatchEvent(new Event('blur'));
    first.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(scroll.progress, 'back in the window').toBe(shareOf(2.74));

    // Only that time, and only that element.
    first.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(scroll.progress, 'the focus goes into it again').toBe(shareOf(0.74));
    window.dispatchEvent(new Event('blur'));
    second.focus();
    expect(scroll.progress, 'another one').toBe(shareOf(1.74));
  });

  it('S-scroll-tour: when the focus goes into a panel that is ready while a jump is taking the page elsewhere, the page goes back to its rest', () => {
    const { root } = createPage();
    const tour = scrollTour(root);
    const [first, second] = root.querySelectorAll<HTMLElement>('[data-tour-panel] button');
    scrollTo(0.74);
    holdFrames();
    tour.goTo(1);
    scrollTo(0.8);
    first.focus();
    expect(scroll.progress).toBe(shareOf(0.74));
    frame(5000);
    expect(scroll.progress, 'the change is cut').toBe(shareOf(0.74));

    // On its way to it, there is nothing to change.
    tour.goTo(1);
    frame(4200);
    second.focus();
    expect(loops.size, 'the change goes on').toBe(1);
    expect(scroll.progress).toBe(shareOf(1.74));
    frame(200);
    expect(loops.size, 'and ends').toBe(0);
  });

  it('S-scroll-tour: the effect never moves the focus', () => {
    const { root } = createPage();
    const [first, second] = root.querySelectorAll<HTMLElement>('[data-tour-panel] button');
    root.insertAdjacentHTML('beforeend', '<button data-tour-go="2">3</button><button data-tour-end>End</button>');
    const [go, end] = root.querySelectorAll<HTMLElement>('[data-tour-go], [data-tour-end]');
    const tour = scrollTour(root);
    const moves = (['focus', 'blur'] as const).map((name) => vi.spyOn(HTMLElement.prototype, name));
    /** Does something with the focus in an element, where it has to stay. */
    const keeps = (el: HTMLElement, name: string, act: () => void) => {
      el.focus();
      for (const move of moves) move.mockClear();
      act();
      expect(document.activeElement, name).toBe(el);
      for (const move of moves) expect(move, name).not.toHaveBeenCalled();
    };

    keeps(go, 'the button of a stop', () => go.click());
    keeps(end, 'the button of the end', () => end.click());
    keeps(first, 'the scroll', () => [0.2, 0.74, 1.5, 3.2, -0.2].forEach(scrollTo));
    holdFrames();
    keeps(first, 'the changes', () => {
      tour.goTo(1);
      frame(5000);
      tour.goToEnd();
      frame(5000);
    });
    keeps(first, 'the focus into another panel', () => second.dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
    keeps(first, 'the change of mode', () => {
      resizeScreen({ width: 900 });
      resizeScreen({ width: 1280 });
    });
    keeps(first, 'destroy()', () => tour.destroy());
  });

  /** A page with everything that the effect can write on, and styles and an `inert` of its own. */
  function createFullPage() {
    const { root } = createPage();
    root.insertAdjacentHTML('beforeend', '<button data-tour-go="0">1</button><button data-tour-go="1" style="color: red;">2</button><button data-tour-end>End</button><div data-tour-veil style="opacity: 0.2;"></div>');
    root.style.color = 'blue';
    root.querySelector('[data-tour-scene]')!.setAttribute('style', 'transform: rotate(1deg); opacity: 0.9;');
    return { root, html: document.documentElement.outerHTML };
  }

  it('S-scroll-tour: destroy() takes away everything that the effect has written, keeps what was in the HTML, and can be called twice', () => {
    for (const [name, act] of [
      ['during a stop', () => scrollTo(1.3)],
      ['at the end', () => scrollTo(3.2)],
      ['in the entry', () => scrollTo(-0.2)],
      ['in flow', () => resizeScreen({ width: 900 })],
      ['back from flow', () => {
        resizeScreen({ width: 900 });
        resizeScreen({ width: 1280 });
      }],
    ] as const) {
      screen.width = 1280;
      placeAt(0.5);
      const { root, html } = createFullPage();
      const tour = scrollTour(root);
      act();
      expect(document.documentElement.outerHTML, `${name}, before`).not.toBe(html);
      tour.destroy();
      expect(document.documentElement.outerHTML, name).toBe(html);

      // The second time it does not touch what another effect has written since.
      const other = scrollTour(root);
      const during = document.documentElement.outerHTML;
      tour.destroy();
      expect(document.documentElement.outerHTML, `${name}, twice`).toBe(during);
      other.destroy();
    }

    // The page's own `inert` stays, and in flow the page has its own styles.
    screen.width = 1280;
    const { root } = createFullPage();
    const scene = root.querySelector('[data-tour-scene]')!;
    scene.setAttribute('inert', '');
    const html = document.documentElement.outerHTML;
    const tour = scrollTour(root);
    scrollTo(1.5);
    scrollTo(3.2);
    expect(scene.getAttribute('style'), 'at the end').toBe('transform: rotate(1deg); opacity: 0.9;');
    tour.destroy();
    expect(document.documentElement.outerHTML).toBe(html);
  });

  it('S-scroll-tour: after destroy() neither the scroll, the buttons, the focus, the size nor the methods change anything, and no notice is called', () => {
    for (const mode of ['tour', 'flow', 'tour after flow'] as const) {
      screen.width = mode === 'tour' ? 1280 : 900;
      const { root, html } = createFullPage();
      const { heard, options } = listen();
      placeAt(0.74);
      const tour = scrollTour(root, options);
      if (mode === 'tour after flow') resizeScreen({ width: 1280 });

      tour.destroy();
      heard.length = 0;
      scroll.glides.length = 0;
      const { progress } = scroll;
      expect({ scrolls: scroll.followed, sizes: watched, queries: onScreen.size }, `${mode}: nothing is followed`).toEqual({ scrolls: 0, sizes: 0, queries: 0 });

      tour.goTo(1);
      tour.goTo(2);
      tour.goToEnd();
      for (const button of root.querySelectorAll<HTMLElement>('button')) {
        button.focus();
        button.click();
      }
      window.dispatchEvent(new Event('wheel'));
      // Apart from the clock of GSAP: only what the page asks for when it moves.
      const frames = vi.spyOn(window, 'requestAnimationFrame');
      window.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));
      expect(frames, `${mode}: the scroll is not followed`).not.toHaveBeenCalled();
      frames.mockRestore();
      expect(scroll.progress, mode).toBe(progress);
      expect(scroll.glides, mode).toEqual([]);

      // Even if a movement that was already on its way arrives.
      scrollTo(1.5);
      expect(heard, mode).toEqual([]);
      expect(document.documentElement.outerHTML, mode).toBe(html);
    }
  });

  it('S-scroll-tour: destroy() takes away every listener that the effect has added', () => {
    for (const mode of ['tour', 'flow'] as const) {
      screen.width = mode === 'tour' ? 1280 : 900;
      const { root } = createFullPage();
      const targets = [window, document, root];
      const added = targets.map((target) => vi.spyOn(target, 'addEventListener'));
      const removed = targets.map((target) => vi.spyOn(target, 'removeEventListener'));
      const tour = scrollTour(root);
      tour.destroy();
      const left = added.flatMap(({ mock }, i) => mock.calls.filter(([type, listener, options]) => {
        const isAborted = typeof options === 'object' && options.signal?.aborted;
        return !isAborted && !removed[i].mock.calls.some((call) => call[0] === type && call[1] === listener);
      }).map(([type]) => type));
      expect(added.flatMap(({ mock }) => mock.calls).length, `${mode}: there are some`).toBeGreaterThan(0);
      expect(left, mode).toEqual([]);
      for (const spy of [...added, ...removed]) spy.mockRestore();
    }
  });

  it('S-scroll-tour: destroy() while the veil is moving, also within a notice of its jump, leaves it still', async () => {
    for (const when of ['going up', 'in the notice', 'going down'] as const) {
      placeAt(0.74);
      const { root, html } = createFullPage();
      const veil = root.querySelector<HTMLElement>('[data-tour-veil]')!;
      const after: string[] = [];
      let isDestroyed = false;
      const tour = scrollTour(root, {
        onPhase: (_, stop) => {
          if (isDestroyed) after.push('phase');
          else if (stop === 2 && when === 'in the notice') destroy();
        },
      });
      const written: unknown[] = [];
      const writes = new MutationObserver((records) => void written.push(...records));
      function destroy() {
        isDestroyed = true;
        tour.destroy();
        writes.observe(veil, { attributes: true });
      }
      root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2].focus();
      // The clock of GSAP is the real one.
      if (when === 'going up') await vi.waitFor(() => expect(Number(veil.style.opacity)).toBeGreaterThan(0.2));
      else await vi.waitFor(() => expect(scroll.progress).toBe(shareOf(2.74)), 2000);
      if (!isDestroyed) destroy();
      // Longer than the whole jump.
      await new Promise((done) => setTimeout(done, 600));
      expect(written, when).toEqual([]);
      expect(after, when).toEqual([]);
      expect(document.documentElement.outerHTML, when).toBe(html);
      writes.disconnect();
    }
  });

  it('S-scroll-tour: destroy() within a notice is the last thing that happens', () => {
    for (const notice of ['mode', 'stop', 'phase'] as const) {
      Object.assign(screen, { width: 900 });
      placeAt(-0.2);
      const { root, html } = createFullPage();
      const heard: string[] = [];
      let isReady = false;
      const hear = (name: string) => () => {
        if (!isReady) return;
        heard.push(name);
        if (name === notice) tour.destroy();
      };
      const tour = scrollTour(root, { onMode: hear('mode'), onStop: hear('stop'), onPhase: hear('phase') });
      if (notice === 'mode') isReady = true;
      resizeScreen({ width: 1280 });
      isReady = true;
      if (notice !== 'mode') scrollTo(1.5);
      expect(heard.filter((name) => name === notice), notice).toHaveLength(1);
      expect(heard.at(-1)).toBe(notice);
      expect(document.documentElement.outerHTML, notice).toBe(html);
    }

    // To flow, where the page would still be placed at a card.
    screen.width = 1280;
    placeAt(1.5);
    const shown = vi.spyOn(Element.prototype, 'scrollIntoView');
    let isReady = false;
    const tour = scrollTour(createPage().root, { onMode: () => isReady && tour.destroy() });
    isReady = true;
    resizeScreen({ width: 900 });
    expect(shown).not.toHaveBeenCalled();
  });

  it('S-scroll-tour: starting, destroying and starting again leaves everything like starting once', () => {
    /** What there is on the page, and what the page is told, in a short journey. */
    const journey = (before: (root: HTMLElement) => void) => {
      screen.width = 1280;
      placeAt(0.5);
      const { root } = createFullPage();
      before(root);
      const { heard, options } = listen();
      scroll.glides.length = 0;
      const tour = scrollTour(root, options);
      const pages = [document.documentElement.outerHTML];
      const follow = { scrolls: scroll.followed, sizes: watched, queries: onScreen.size };
      scrollTo(1.74);
      pages.push(document.documentElement.outerHTML);
      scrollTo(1.3);
      root.querySelector<HTMLElement>('[data-tour-go="1"]')!.click();
      const glides = scroll.glides.length;
      resizeScreen({ width: 900 });
      pages.push(document.documentElement.outerHTML);
      tour.destroy();
      pages.push(document.documentElement.outerHTML);
      return { pages, follow, glides, heard };
    };
    const once = journey(() => {});
    expect(once.glides).toBe(1);
    expect(journey((root) => scrollTour(root).destroy()), 'twice').toEqual(once);
    expect(journey((root) => {
      const first = scrollTour(root);
      scrollTo(2.5);
      resizeScreen({ width: 900 });
      first.destroy();
      placeAt(0.5);
      screen.width = 1280;
    }), 'after having been used').toEqual(once);
  });

  it('S-scroll-tour: when the focus goes into a panel that is ready while a jump is taking the page elsewhere, the page goes back to its rest: to the end', () => {
    const { root } = createPage();
    const tour = scrollTour(root);
    scrollTo(2.74);
    holdFrames();
    tour.goToEnd();
    scrollTo(2.8);
    root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2].focus();
    frame(5000);
    expect(scroll.glides).toEqual([]);
    expect(scroll.progress, 'the change is cut').toBe(shareOf(2.74));
  });

  it('S-scroll-tour: when the focus goes into a panel that is ready while a jump is taking the page elsewhere, the page goes back to its rest: from a far jump', async () => {
    const { root } = createPage();
    root.insertAdjacentHTML('beforeend', '<div data-tour-veil></div>');
    const veil = root.querySelector<HTMLElement>('[data-tour-veil]')!;
    scrollTour(root);
    scrollTo(0.74);
    root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2].focus();
    // The clock of GSAP is the real one.
    await vi.waitFor(() => expect(Number(veil.style.opacity)).toBeGreaterThan(0));
    root.querySelector<HTMLElement>('[data-tour-panel] button')!.focus();
    await vi.waitFor(() => expect(veil.hasAttribute('style'), 'the veil has gone').toBe(false), 2000);
    expect(scroll.progress).toBe(shareOf(0.74));
  });

  it('S-scroll-tour: destroy() cuts a far jump, which does not get to change the place of the page', async () => {
    placeAt(0.74);
    const { root, html } = createFullPage();
    const veil = root.querySelector<HTMLElement>('[data-tour-veil]')!;
    const tour = scrollTour(root);
    root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2].focus();
    // The clock of GSAP is the real one.
    await vi.waitFor(() => expect(Number(veil.style.opacity)).toBeGreaterThan(0.2));
    tour.destroy();
    expect(document.documentElement.outerHTML).toBe(html);
    // Longer than the whole jump.
    await new Promise((done) => setTimeout(done, 600));
    expect(scroll.progress).toBe(shareOf(0.74));
    expect(document.documentElement.outerHTML).toBe(html);
  });

  it('NOTES: jump: a change asked for within its notice takes its place', async () => {
    const { root } = createPage();
    root.insertAdjacentHTML('beforeend', '<div data-tour-veil></div>');
    const veil = root.querySelector<HTMLElement>('[data-tour-veil]')!;
    let isAsked = false;
    const tour = scrollTour(root, {
      onPhase: (_, stop) => {
        if (stop !== 2 || isAsked) return;
        isAsked = true;
        tour.goTo(0);
      },
    });
    placeAt(-0.2);
    root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2].focus();
    // The clock of GSAP is the real one.
    await vi.waitFor(() => expect(isAsked).toBe(true), 2000);
    await vi.waitFor(() => expect(veil.hasAttribute('style'), 'the veil has gone').toBe(false), 2000);
    // Once the stop that it had got to has closed.
    await vi.waitFor(() => expect(scroll.progress).toBe(shareOf(0.74)), 2000);
  });

  it('NOTES: change: one asked for within a notice of another can still be cut', () => {
    const { root } = createPage();
    let isAsked = false;
    const tour = scrollTour(root, {
      onPhase: (_, stop) => {
        if (stop !== 2 || isAsked) return;
        isAsked = true;
        tour.goTo(1);
      },
    });
    placeAt(-0.2);
    holdFrames();
    tour.goTo(2);
    frame(800);
    expect([isAsked, scroll.progress]).toEqual([true, shareOf(2.74)]);
    window.dispatchEvent(new Event('wheel'));
    frame(5000);
    expect(scroll.progress).toBe(shareOf(2.74));
  });

  describe('with a change', () => {
    beforeEach(holdFrames);

    /** Gives frames of 20 ms for a while, and says what there is after each one, without repeating it. */
    function record<T>(ms: number, read: () => T): T[] {
      const seen: T[] = [];
      for (let i = 0; i < ms / 20; i++) {
        frame(20);
        const now = read();
        if (now !== seen.at(-1)) seen.push(now);
      }
      return seen;
    }

    it('S-scroll-tour: while the stop that is left closes, the phase is back with it, also from 0.93, and with the page in the new stop, that is the current one', () => {
      const { root } = createPage();
      const { heard, options } = listen();
      const phases = () => heard.splice(0).filter(([name]) => name === 'phase').map(([, ...moment]) => moment);
      const tour = scrollTour(root, options);
      for (const [position, stop] of [[0.74, 0], [0.5, 0], [0.2, 0], [1.96, 1]] as const) {
        scrollTo(position);
        phases();
        tour.goTo(2);
        for (let i = 0; i < 35; i++) frame(20);
        // Once each, and nothing more until the page changes its place. From `zoom`, the window goes back the way it came.
        expect(phases(), `from ${position}`).toEqual([['back', stop]]);
        frame(5000);
        expect(phases(), `from ${position}, there`).toEqual([['compiled', 2]]);
      }

      // Without anything to close, the phase does not change until then.
      for (const [position, before] of [[-0.2, 'before'], [0.05, 'lit'], [1.98, 'next']] as const) {
        scrollTo(position);
        phases();
        expect(root.dataset.phase).toBe(before);
        tour.goTo(2);
        for (let i = 0; i < 36; i++) frame(20);
        expect(phases(), `from ${position}`).toEqual([]);
        frame(40);
        expect(phases(), `from ${position}, in the new stop`).toEqual([['lit', 2]]);
        frame(5000);
        phases();
      }
    });

    it('S-scroll-tour: while a stop closes its panel does not go through ready', () => {
      const { root } = createPage();
      const tour = scrollTour(root);
      const panel = () => root.querySelector<HTMLElement>('[data-tour-stop]')!.dataset.panel;
      // It is seen until 0.875 of the stop.
      for (const position of [0.32, 0.5, 0.7, 0.865]) {
        scrollTo(position);
        tour.goTo(2);
        expect(record(1300, panel), `from ${position}`).toEqual(['shown', 'hidden']);
        frame(5000);
      }
      scrollTo(0.88);
      tour.goTo(2);
      expect(record(1000, panel), 'already gone').toEqual(['hidden']);
    });

    it('S-scroll-tour: going to the current stop only takes the page to its rest, in 700 ms, if it is not there', () => {
      const { root } = createPage();
      const { heard, options } = listen();
      const tour = scrollTour(root, options);
      scrollTo(0.3);
      tour.goTo(0);
      const glide = scroll.glides[0];
      expect(scroll.glides).toHaveLength(1);
      expect([glide.to, glide.duration, glide.ease]).toEqual([expect.closeTo(shareOf(0.74)), 0.7, 'power2.inOut']);
      // Again, on its way, changes nothing.
      tour.goTo(0);
      expect(scroll.glides).toHaveLength(1);
      expect(glide.isCut).toBe(false);
      scrollTo(0.74);
      glide.onDone();

      heard.length = 0;
      tour.goTo(0);
      frame(5000);
      expect(scroll.glides, 'already there').toHaveLength(1);
      expect([heard, scroll.progress, loops.size]).toEqual([[], shareOf(0.74), 0]);
    });

    it('S-scroll-tour: when the size changes in the middle of a change, it stays at its destination', () => {
      for (const [when, ms] of [['closing', 500], ['with the page already there', 2000]] as const) {
        const { root } = createPage();
        scroll.progress = shareOf(0.74);
        const tour = scrollTour(root);
        tour.goTo(2);
        frame(ms);
        const to = scroll.finishMovement();
        expect(to, when).toBeCloseTo(shareOf(2.74));
        // As the scroll does.
        placeAt(2.74);
        scroll.onMove(true);
        const there = () => [root.dataset.phase, ...[...root.querySelectorAll<HTMLElement>('[data-tour-stop]')].map(({ dataset }) => dataset.panel)];
        expect(there(), `${when}, at once`).toEqual(['compiled', 'hidden', 'hidden', 'ready']);
        frame(5000);
        expect([there(), scroll.progress, loops.size], `${when}, later`).toEqual([['compiled', 'hidden', 'hidden', 'ready'], shareOf(2.74), 0]);
        expect(scroll.finishMovement(), 'nothing is left to end').toBe(null);
        tour.destroy();
      }
    });

    it('S-scroll-tour: with the scene in part out of its place, the page takes it there once the window has closed, and what cuts the change cuts that too', () => {
      for (const [from, to, edge] of [[0.74, 2, 0], [2.74, 0, 1]] as const) {
        for (const end of ['the wheel', 'destroy()', 'none'] as const) {
          Object.assign(scroll, { progress: shareOf(from), isInside: false, glides: [] });
          const tour = scrollTour(createPage().root);
          tour.goTo(to);
          expect(scroll.glides, `from ${from}`).toEqual([expect.objectContaining({ to: edge, delay: 1.01, duration: 0.74, ease: 'power2.inOut', isCut: false })]);
          frame(1200);
          if (end === 'the wheel') window.dispatchEvent(new Event('wheel'));
          if (end === 'destroy()') tour.destroy();
          if (end !== 'none') expect(scroll.glides[0].isCut, end).toBe(true);
          frame(5000);
          expect(scroll.progress, `from ${from}, ${end}`).toBe(shareOf(end === 'none' ? to + 0.74 : from));
          tour.destroy();
        }
      }
      // With nothing of it in sight, there is nothing to take anywhere.
      Object.assign(scroll, { progress: shareOf(0.74), isInside: false, isVisible: false, glides: [] });
      scrollTour(createPage().root).goTo(2);
      frame(20);
      expect([scroll.glides, scroll.progress]).toEqual([[], shareOf(2.74)]);
    });

    it('S-scroll-tour: a change over several stops gives each one its final values only once, and onStop goes before onPhase', () => {
      const { root } = createPage();
      const { heard, options } = listen();
      placeAt(0.74);
      const tour = scrollTour(root, options);
      tour.goTo(2);
      for (let i = 0; i < 57; i++) frame(20);
      expect(heard.filter(([, stop]) => stop === 1), 'until the page changes its place').toEqual([['stop', 1, { lit: 0, zoom: 0, compile: 0, passed: false }]]);
      heard.length = 0;
      frame(20);
      expect(heard).toEqual([
        ['stop', 1, { lit: 1, zoom: 0, compile: 1, passed: true }],
        ['stop', 2, expect.objectContaining({ zoom: 0, compile: 0, passed: false })],
        ['phase', 'lit', 2],
      ]);
      for (let i = 0; i < 200; i++) frame(20);
      expect(heard.filter(([name, stop]) => name === 'stop' && stop !== 2)).toHaveLength(1);
    });

    it('S-scroll-tour: the options change the pace of a change, and by default it is 1', () => {
      for (const [changePace, placeAt, end] of [[undefined, 1150, 4310], [0.5, 575, 2155], [2, 2300, 8620]] as const) {
        Object.assign(scroll, { progress: shareOf(0.74), glides: [] });
        const tour = scrollTour(createPage().root, { changePace });
        tour.goTo(2);
        frame(placeAt - 1);
        expect(scroll.progress, `pace ${changePace}`).toBe(shareOf(0.74));
        frame(2);
        expect(scroll.progress, `pace ${changePace}, in its place`).toBe(shareOf(2.74));
        frame(end - placeAt - 2);
        expect(loops.size, `pace ${changePace}, nearly there`).toBe(1);
        frame(2);
        expect(loops.size, `pace ${changePace}, there`).toBe(0);
        // The one to the rest of the same stop is not a change.
        scrollTo(2.5);
        tour.goTo(2);
        expect(scroll.glides.map(({ duration }) => duration)).toEqual([0.7]);
        tour.destroy();
      }
    });

    it('S-scroll-tour: when the focus goes into a panel in the middle of a change, the jump of the focus takes its place, under the veil', async () => {
      // The one that is being left and the one between.
      for (const stop of [0, 1]) {
        const { root } = createPage();
        root.insertAdjacentHTML('beforeend', '<div data-tour-veil></div>');
        const veil = root.querySelector<HTMLElement>('[data-tour-veil]')!;
        placeAt(0.74);
        const tour = scrollTour(root);
        tour.goTo(2);
        frame(500);
        expect(root.dataset.phase).toBe('back');
        root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[stop].focus();
        // The clock of GSAP is the real one.
        await vi.waitFor(() => expect(Number(veil.style.opacity), `to ${stop}`).toBeGreaterThan(0.2));
        await vi.waitFor(() => expect(veil.hasAttribute('style'), 'the veil has gone').toBe(false), 2000);
        const there = () => [scroll.progress, root.dataset.phase, root.querySelectorAll<HTMLElement>('[data-tour-stop]')[stop].dataset.panel, loops.size];
        expect(there(), `to ${stop}`).toEqual([shareOf(stop + 0.74), 'compiled', 'ready', 0]);
        frame(5000);
        expect(there(), `to ${stop}, later`).toEqual([shareOf(stop + 0.74), 'compiled', 'ready', 0]);
        tour.destroy();
      }
    });

    it('NOTES: change: one asked for within the notice of what was seen going back to the page can still be cut, and a destroy() there is the last thing that happens', () => {
      for (const then of ['another stop', 'destroy()'] as const) {
        // The change is cut by asking for the stop that is left, or by the focus in its panel, with the veil.
        for (const by of ['goTo', 'the focus'] as const) {
          const { root } = createPage();
          if (by === 'the focus') root.insertAdjacentHTML('beforeend', '<div data-tour-veil></div>');
          Object.assign(scroll, { progress: shareOf(0.74), glides: [] });
          let isArmed = false;
          const tour = scrollTour(root, {
            onPhase: (phase) => {
              if (!isArmed || phase !== 'compiled') return;
              isArmed = false;
              if (then === 'destroy()') tour.destroy();
              else tour.goTo(2);
            },
          });
          tour.goTo(1);
          frame(900);
          isArmed = true;
          const name = `${by}, ${then}`;
          // It was a little away from the rest.
          scroll.progress = shareOf(0.7);
          scroll.onMove();
          if (by === 'goTo') tour.goTo(0);
          else root.querySelector<HTMLElement>('[data-tour-panel] button')!.focus();
          expect(isArmed, name).toBe(false);
          expect(scroll.glides, `${name}: nothing else moves the page`).toEqual([]);
          expect(gsap.getTweensOf(root.querySelector('[data-tour-veil]')), `${name}: nor the veil`).toEqual([]);
          expect(loops.size, name).toBe(then === 'destroy()' ? 0 : 1);
          if (then === 'another stop') window.dispatchEvent(new Event('wheel'));
          frame(5000);
          expect([scroll.progress, loops.size], name).toEqual([shareOf(0.7), 0]);
          tour.destroy();
        }
      }
    });

    it('NOTES: change: what is asked for within that notice also wins when it ends at once, as the jump of the focus without a veil', () => {
      const { root } = createPage();
      const [, second] = root.querySelectorAll<HTMLElement>('[data-tour-panel] button');
      placeAt(0.74);
      let isArmed = false;
      const tour = scrollTour(root, {
        onPhase: (phase) => {
          if (!isArmed || phase !== 'compiled') return;
          isArmed = false;
          second.focus();
        },
      });
      tour.goTo(2);
      frame(900);
      isArmed = true;
      scroll.progress = shareOf(0.7);
      scroll.onMove();
      tour.goTo(0);
      expect(isArmed).toBe(false);
      frame(5000);
      expect([scroll.progress, scroll.glides, loops.size]).toEqual([shareOf(1.74), [], 0]);
    });

    it('S-scroll-tour: the wheel cuts a change at once, also with the page already in its new place', () => {
      const { root } = createPage();
      placeAt(0.74);
      scrollTour(root).goTo(2);
      frame(2000);
      expect(root.dataset.phase).toBe('zoom');
      window.dispatchEvent(new Event('wheel'));
      // Without the smoothing, where the page is.
      expect([root.dataset.phase, scroll.progress, loops.size]).toEqual(['compiled', shareOf(2.74), 0]);
    });

    /** The point of the rail as the page is told, and where it goes in the steps 1 and 2 of a change, from 0 to 1. */
    const eased = (share: number) => (share < 0.5 ? 4 * share ** 3 : 1 - 4 * (1 - share) ** 3);

    it('S-scroll-tour: the point of the rail is the position that is seen, between 0 and the number of stops', () => {
      const points: number[] = [];
      placeAt(-0.3);
      scrollTour(createPage().root, { onTravel: (point) => void points.push(point) });
      for (const position of [-0.1, 0.5, 1.2, 2.9, 3.1, 3.3, 2.5, 1.2, -0.2]) scrollTo(position);
      // Only when it changes.
      expect(points).toEqual([0, 0.5, 1.2, 2.9, 3, 2.5, 1.2, 0]);
    });

    it('S-scroll-tour: in a change the point of the rail goes straight to the new stop while the other one closes, and waits there for what is seen', () => {
      for (const [from, go, to, end] of [
        [0.74, (tour) => tour.goTo(2), 2, 2.74],
        [2.74, (tour) => tour.goTo(0), 0, 0.74],
        [1.74, (tour) => tour.goToEnd(), 3, 3],
      ] as [number, (tour: ReturnType<typeof createTour>) => void, number, number][]) {
        const points: number[] = [];
        placeAt(from);
        const tour = scrollTour(createPage().root, { onTravel: (point) => void points.push(point) });
        go(tour);
        for (const ms of [287.5, 575, 862.5]) {
          frame(287.5);
          expect(points.at(-1), `from ${from}, ${ms} ms`).toBeCloseTo(from + (to - from) * eased(ms / 1150), 5);
        }
        frame(287);
        expect(points.at(-1), `from ${from}, nearly there`).toBeCloseTo(to, 5);
        // With the page in its place, it is where what is seen is: after the 470 ms of the first step, at 0.1.
        frame(470.5);
        expect(points.at(-1), `from ${from}, in the new stop`).toBeCloseTo(to === 3 ? 3 : to + 0.1, 5);
        frame(5000);
        expect(points.at(-1), `from ${from}, at its rest`).toBeCloseTo(end, 5);
        tour.destroy();
      }
    });

    it('S-scroll-tour: when a change is cut, the point of the rail meets what is seen with the same smoothing, and another change takes it from where it is', () => {
      const points: number[] = [];
      placeAt(0.74);
      const tour = scrollTour(createPage().root, { smoothing: 220, onTravel: (point) => void points.push(point) });
      tour.goTo(2);
      frame(575);
      const half = 0.74 + 1.26 / 2;
      expect(points.at(-1)).toBeCloseTo(half, 5);
      window.dispatchEvent(new Event('wheel'));
      frame(100);
      const share = 1 - Math.exp(-100 / 220);
      const closing = 0.86 + (0.11 * 575) / 1010;
      const seen = closing + (0.74 - closing) * share;
      expect(points.at(-1), 'after what is seen').toBeCloseTo(half + (seen - half) * share, 5);
      frame(4000);
      frame(4000);
      expect([points.at(-1), loops.size], 'there').toEqual([expect.closeTo(0.74, 5), 0]);

      tour.goTo(2);
      frame(575);
      // The window of the first stop is halfway: it closes in another time.
      tour.goTo(1);
      const before = points.at(-1)!;
      frame(1);
      expect(Math.abs(points.at(-1)! - before), 'no jump').toBeLessThan(0.001);
      frame(2000);
      expect(points.at(-1)).toBeGreaterThan(1);
      expect(points.at(-1)).toBeLessThan(1.74);
    });

    it('S-scroll-tour: in a change --tour-progress is how much of each stop the point of the rail has covered, and aria-current stays with the stop that is left until the page is in the new one', () => {
      const { root } = createPage();
      root.insertAdjacentHTML('afterbegin', [0, 1, 2].map((stop) => `<button data-tour-go="${stop}"></button>`).join(''));
      const buttons = [...root.querySelectorAll<HTMLElement>('[data-tour-go]')];
      const progress = () => buttons.map(({ style }) => Number(style.getPropertyValue('--tour-progress')));
      const current = () => buttons.map((button) => button.getAttribute('aria-current'));
      placeAt(0.74);
      scrollTour(root).goTo(2);
      // Half of the way from 0.74 to 2.
      frame(575);
      expect(progress()).toEqual([1, expect.closeTo(0.37, 5), 0]);
      expect(current()).toEqual(['step', null, null]);
      frame(5000);
      expect(progress()).toEqual([1, 1, expect.closeTo(0.74, 5)]);
      expect(current()).toEqual([null, null, 'step']);
    });

    it('S-scroll-tour: onTravel is the last one of the notices, at the start, wherever the page is, and in each update', () => {
      for (const [position, point] of [[-0.3, 0], [0, 0], [1.5, 1.5], [3.2, 3]] as const) {
        const names: string[] = [];
        const points: number[] = [];
        placeAt(position);
        const tour = scrollTour(createPage().root, {
          onMode: () => void names.push('mode'),
          onStop: () => void names.push('stop'),
          onPhase: () => void names.push('phase'),
          onTravel: (now) => {
            names.push('travel');
            points.push(now);
          },
        });
        expect([names, points], `at ${position}`).toEqual([['mode', 'stop', 'stop', 'stop', 'phase', 'travel'], [point]]);
        // Over some stops, and to another phase.
        names.length = 0;
        scrollTo(position < 2 ? 2.2 : 0.2);
        expect(names.slice(-2), `from ${position}`).toEqual(['phase', 'travel']);
        expect(names.slice(0, -2).every((name) => name === 'stop'), `from ${position}`).toBe(true);
        tour.destroy();
      }

      // Destroyed in the notice before, it is not called.
      const points: number[] = [];
      placeAt(0.5);
      const tour = scrollTour(createPage().root, {
        onPhase: (phase) => {
          if (phase === 'compiled') tour.destroy();
        },
        onTravel: (point) => void points.push(point),
      });
      scrollTo(0.74);
      expect(points).toEqual([0.5]);
    });

    it('NOTES: travel: the last point told is where the rail ends, also when the page moves within another notice', () => {
      const { root } = createPage();
      const third = root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2];
      placeAt(0.74);
      const points: number[] = [];
      let isArmed = true;
      scrollTour(root, {
        smoothing: 220,
        onTravel: (point) => void points.push(point),
        onPhase: (_phase, stop) => {
          if (!isArmed || stop !== 2) return;
          isArmed = false;
          third.focus();
        },
      }).goTo(2);
      for (let i = 0; i < 400; i++) frame(20);
      expect([isArmed, scroll.progress, loops.size]).toEqual([false, shareOf(2.74), 0]);
      expect(points.at(-1)).toBe(2.74);
      expect(points.filter((point, i) => point === points[i - 1]), 'and no point twice').toEqual([]);
    });

    it('NOTES: travel: the point is told again when the journey comes back from flow, also if it is the same one', () => {
      placeAt(0.74);
      const points: number[] = [];
      scrollTour(createPage().root, { onTravel: (point) => void points.push(point) });
      resizeScreen({ width: 900 });
      placeAt(0.74);
      resizeScreen({ width: 1280 });
      expect(points).toEqual([0.74, 0.74]);
    });

    it('S-scroll-tour: destroy() cuts a change, before and after the page changes its place, and nothing else is written nor told', () => {
      for (const [ms, place] of [[500, 0.74], [2000, 2.74]]) {
        const { root } = createPage();
        const { heard, options } = listen();
        const html = document.documentElement.outerHTML;
        scroll.progress = shareOf(0.74);
        const tour = scrollTour(root, options);
        tour.goTo(2);
        frame(ms);
        const { progress } = scroll;
        expect(progress).toBe(shareOf(place));
        tour.destroy();
        heard.length = 0;
        expect(loops.size).toBe(0);
        frame(5000);
        expect([document.documentElement.outerHTML, heard, scroll.progress]).toEqual([html, [], progress]);
      }
    });

    it('S-scroll-tour: asking for the stop that is left cuts the change, and asking for where it is going does nothing', () => {
      const { root } = createPage();
      scroll.progress = shareOf(0.74);
      const tour = scrollTour(root, { smoothing: 220 });
      tour.goTo(2);
      frame(500);
      expect(root.dataset.phase).toBe('back');
      tour.goTo(0);
      frame(20);
      expect(root.dataset.phase, 'on its way back').toBe('back');
      frame(3000);
      expect([root.dataset.phase, root.querySelector<HTMLElement>('[data-tour-stop]')!.dataset.panel, scroll.progress, loops.size]).toEqual(['compiled', 'ready', shareOf(0.74), 0]);
      expect(scroll.glides, 'the page was already there').toEqual([]);

      // Where it is going, before and after the page changes its place: it ends when it had to, in 4310 ms.
      for (const [go, to] of [[() => tour.goTo(2), 2.74], [() => tour.goTo(0), 0.74]] as const) {
        go();
        frame(500);
        go();
        frame(1500);
        expect(scroll.progress).toBe(shareOf(to));
        go();
        frame(2309);
        expect(loops.size, 'nearly there').toBe(1);
        frame(2);
        expect(loops.size, 'there').toBe(0);
      }

      // Once the page has gone, the stop that was left is another one.
      tour.goTo(2);
      frame(2000);
      tour.goTo(0);
      frame(5000);
      expect(scroll.progress).toBe(shareOf(0.74));
    });

    it('NOTES: change: cut over 0.93 of the stop that is left, the phase is again the one of the table', () => {
      const { root } = createPage();
      scroll.progress = shareOf(0.74);
      scrollTour(root, { smoothing: 220 }).goTo(2);
      frame(900);
      expect(root.dataset.phase).toBe('back');
      window.dispatchEvent(new Event('wheel'));
      frame(1);
      expect(root.dataset.phase).toBe('next');
      frame(3000);
      expect(root.dataset.phase).toBe('compiled');
    });

    it('NOTES: change: to the end, what is seen ends where the page is, and nothing goes on moving', () => {
      const { root } = createPage();
      scroll.progress = shareOf(0.74);
      const tour = scrollTour(root, { smoothing: 220 });
      tour.goToEnd();
      frame(1000);
      frame(200);
      expect([root.dataset.phase, scroll.progress, loops.size]).toEqual(['after', 1, 0]);
    });

    describe('and the user going somewhere else in the page', () => {
      afterEach(() => void vi.useRealTimers());

      /** A page with its veil, links in and out of the section, and the way out of the chapter. */
      function createLinks() {
        // The one of the page before would deal with the links of this one before the effect sees them.
        following?.abort();
        following = new AbortController();
        const { root } = createPage();
        root.insertAdjacentHTML('beforeend', '<div data-tour-veil></div><a data-tour-leave href="#after">Skip</a><a id="inside" href="#after">After</a>');
        document.body.insertAdjacentHTML('beforeend', '<p id="after"></p><nav><a id="outside" href="#after"><b>After</b></a></nav>');
        Object.assign(scroll, { progress: shareOf(0.74), isInside: true, glides: [], anchor: 1.3 });
        const tour = scrollTour(root);
        // Once the effect has seen it: jsdom would follow the link. What it does then is for the e2e.
        window.addEventListener('click', (event) => event.preventDefault(), { signal: following.signal });
        return { root, tour, veil: root.querySelector<HTMLElement>('[data-tour-veil]')!, link: document.querySelector<HTMLAnchorElement>('#outside')! };
      }
      type Links = ReturnType<typeof createLinks>;
      let following: AbortController | undefined;
      afterEach(() => following?.abort());

      const press = (el: Element, init: MouseEventInit = {}) => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));

      /** Every movement of the page, already going on. */
      const movements: Record<string, (links: Links) => void | Promise<void>> = {
        'a change, closing': ({ tour }) => {
          tour.goTo(2);
          frame(500);
        },
        'a change, opening': ({ tour }) => {
          tour.goTo(2);
          frame(2000);
        },
        'the way out, closing': ({ root }) => {
          press(root.querySelector('[data-tour-leave]')!);
          frame(500);
        },
        'the way out, on its way': ({ root }) => {
          press(root.querySelector('[data-tour-leave]')!);
          frame(1200);
        },
        'the way to the rest of the same stop': ({ tour }) => {
          scrollTo(0.5);
          tour.goTo(0);
        },
        'the magnet': () => {
          window.dispatchEvent(new Event('wheel'));
          scrollTo(0.5);
          vi.advanceTimersByTime(150);
        },
        'the jump of the focus': async ({ root, veil }) => {
          root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2].focus();
          // The clock of GSAP is the real one.
          await vi.waitFor(() => expect(Number(veil.style.opacity)).toBeGreaterThan(0), { interval: 5 });
        },
      };

      const navigations: Record<string, (links: Links) => void> = {
        'a link out of the section': ({ link }) => press(link.firstElementChild!),
        'a link in the section': ({ root }) => press(root.querySelector('#inside')!),
        'a link to where the page already is': ({ link }) => {
          history.replaceState(null, '', '#after');
          press(link);
        },
        'a link to the start of the page': ({ link }) => {
          link.setAttribute('href', '#');
          press(link);
        },
        'back or forward': () => void window.dispatchEvent(new PopStateEvent('popstate')),
      };

      for (const [name, start] of Object.entries(movements)) {
        it(`S-scroll-tour: a link to the same page, and the back and forward buttons, cut every movement: ${name}`, async () => {
          for (const [by, navigate] of Object.entries(navigations)) {
            history.replaceState(null, '', location.pathname);
            if (name === 'the magnet') vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const links = createLinks();
            await start(links);
            const isJump = name === 'the jump of the focus';
            const isGlide = !isJump && !name.startsWith('a change') && name !== 'the way out, closing';
            expect([scroll.glides.length, gsap.getTweensOf(links.veil).length, loops.size], `${by}: it is going on`).toEqual([isGlide ? 1 : 0, isJump ? 1 : 0, isGlide || isJump ? 0 : 1]);
            const { progress } = scroll;
            navigate(links);
            expect(scroll.glides.map(({ isCut }) => isCut), `${by}: cut`).toEqual(isGlide ? [true] : []);
            expect(loops.size, `${by}: nothing goes on`).toBe(0);
            expect(gsap.getTweensOf(links.veil).map(({ vars }) => vars.opacity), `${by}: the veil goes back`).toEqual(isJump ? [0] : []);
            await vi.waitFor(() => expect(links.veil.hasAttribute('style'), `${by}: the veil goes away`).toBe(false), 2000);
            frame(5000);
            expect([scroll.progress, scroll.glides.length], `${by}: the page stays where the user takes it`).toEqual([progress, isGlide ? 1 : 0]);
            links.tour.destroy();
          }
        });
      }

      it('S-scroll-tour: a link that the page has dealt with, for another tab, or to another page does not cut any movement', async () => {
        const stop = (event: Event) => event.preventDefault();
        const others: Record<string, (link: HTMLAnchorElement) => void> = {
          'dealt with by itself': (link) => {
            link.addEventListener('click', stop, { once: true });
            press(link);
          },
          'dealt with by the document': (link) => {
            document.addEventListener('click', stop, { once: true });
            press(link);
          },
          Ctrl: (link) => press(link, { ctrlKey: true }),
          Cmd: (link) => press(link, { metaKey: true }),
          Shift: (link) => press(link, { shiftKey: true }),
          Alt: (link) => press(link, { altKey: true }),
          'another button': (link) => press(link, { button: 1 }),
          'another tab': (link) => {
            link.target = '_blank';
            press(link);
            link.target = '';
          },
          'another page': (link) => {
            link.setAttribute('href', '/other#after');
            press(link);
            link.setAttribute('href', '#after');
          },
          'not a link': () => press(document.body),
        };
        for (const [name, start] of Object.entries(movements)) {
          if (name === 'the magnet') vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          const links = createLinks();
          await start(links);
          const going = () => [scroll.glides.map(({ isCut }) => isCut), gsap.getTweensOf(links.veil).map(({ vars }) => vars.opacity), loops.size];
          const before = going();
          for (const [by, go] of Object.entries(others)) {
            go(links.link);
            expect(going(), `${name}, ${by}`).toEqual(before);
          }
          if (name === 'the jump of the focus') await vi.waitFor(() => expect(scroll.progress).toBe(shareOf(2.74)), 2000);
          links.tour.destroy();
          vi.useRealTimers();
        }
      });

      it('S-scroll-tour: a link that the page has dealt with by asking for a stop does not cut that change', () => {
        const { tour, link } = createLinks();
        link.addEventListener('click', (event) => {
          event.preventDefault();
          tour.goTo(1);
        });
        press(link);
        frame(500);
        expect(loops.size).toBe(1);
        frame(5000);
        expect(scroll.progress).toBe(shareOf(1.74));

        // Also in the middle of another one.
        tour.goTo(2);
        frame(500);
        press(link);
        frame(5000);
        expect(scroll.progress).toBe(shareOf(1.74));
      });

      it('NOTES: navigate: a link that leaves the chapter, when it is not for the effect, is an ordinary one and cuts too', () => {
        for (const name of ['to a place in the section', 'out of the section'] as const) {
          const { root, tour, link } = createLinks();
          const leave = name === 'out of the section' ? link : root.querySelector<HTMLAnchorElement>('[data-tour-leave]')!;
          if (name === 'out of the section') link.setAttribute('data-tour-leave', '');
          else leave.setAttribute('href', '#inside');
          tour.goTo(2);
          frame(500);
          press(leave);
          expect(loops.size, name).toBe(0);
          frame(5000);
          expect([scroll.progress, scroll.glides], name).toEqual([shareOf(0.74), []]);
          tour.destroy();
        }
      });

      it('NOTES: navigate: the magnet does not take the page away from where a link pressed during a movement has left it', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { tour, link } = createLinks();
        tour.goTo(2);
        frame(500);
        for (const type of ['pointerdown', 'pointerup']) link.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true }), { pointerType: 'mouse' }));
        press(link);
        scrollTo(0.5);
        vi.advanceTimersByTime(1000);
        frame(5000);
        expect([scroll.glides, scroll.progress]).toEqual([[], shareOf(0.5)]);
      });
    });
  });

  describe('with a way out', () => {
    const shown: string[] = [];
    beforeEach(() => {
      holdFrames();
      shown.length = 0;
      history.replaceState(null, '', location.pathname);
      Element.prototype.scrollIntoView = function () {
        shown.push(this.id);
      };
      vi.stubGlobal('scrollTo', () => void shown.push('top'));
      // The ones of the browser, which a test lets go by hand.
      vi.stubGlobal('requestAnimationFrame', (run: () => void) => later.set(++asked, run) && asked);
      vi.stubGlobal('cancelAnimationFrame', (id: number) => void later.delete(id));
      later.clear();
    });
    const later = new Map<number, () => void>();
    let asked = 0;

    /** A page with something before and after the section, and the links that go there. */
    function createExits() {
      const { root } = createPage();
      document.querySelector('p')!.id = 'before';
      document.querySelector('p:last-of-type')!.id = 'after';
      root.insertAdjacentHTML('afterbegin', '<a data-tour-leave href="#before">Up</a><a data-tour-leave href="#after"><b>Down</b></a><a data-tour-leave href="#top">Top</a>');
      const links = [...root.querySelectorAll<HTMLElement>('a')];
      return { root, up: links[0], down: links[1], top: links[2] };
    }

    it('S-scroll-tour: a link that leaves the chapter closes the project, takes the page to its destination in 900 ms and then goes there as an ordinary link', () => {
      for (const [name, edge, phase, anchor] of [['down', 1, 'after', 1.3], ['up', 0, 'before', -0.4], ['top', 0, 'before', -0.6]] as const) {
        const exits = createExits();
        const points: number[] = [];
        Object.assign(scroll, { progress: shareOf(0.74), glides: [], anchor });
        const tour = scrollTour(exits.root, { onTravel: (point) => void points.push(point) });
        exits[name].click();
        for (let i = 0; i < 57; i++) frame(20);
        expect([exits.root.dataset.phase, scroll.progress, scroll.glides], `${name}, closing`).toEqual(['back', shareOf(0.74), []]);
        frame(20);
        expect([exits.root.dataset.phase, scroll.progress], `${name}, out of the stops`).toEqual([phase, edge]);
        expect(points.at(-1), `${name}, the point of the rail`).toBe(edge * 3);
        expect(scroll.glides, name).toEqual([expect.objectContaining({ to: anchor, delay: 0, duration: 0.9, ease: 'power2.inOut', isCut: false })]);
        expect(location.hash, `${name}, not yet`).toBe('');
        shown.length = 0;
        scroll.glides[0].onDone();
        expect([location.hash, shown.at(-1)], name).toEqual([{ down: '#after', up: '#before', top: '#top' }[name], { down: 'after', up: 'before', top: 'top' }[name]]);
        expect(loops.size).toBe(0);
        tour.destroy();
        history.replaceState(null, '', location.pathname);
      }
    });

    it('S-scroll-tour: to leave the chapter nothing waits if there is nothing to close, and with the page already out on that side it goes straight', () => {
      for (const [name, position, isInside] of [['down', 0.05, true], ['up', -0.2, true], ['down', 3.2, true], ['down', 3.5, false], ['up', -0.5, false]] as const) {
        const exits = createExits();
        Object.assign(scroll, { progress: shareOf(position), isInside, glides: [], anchor: 9 });
        const tour = scrollTour(exits.root);
        const isOut = !isInside;
        exits[name].click();
        expect(scroll.glides.length, `${name} from ${position}, at once`).toBe(isOut ? 1 : 0);
        if (!isOut) frame(1);
        expect(scroll.glides, `${name} from ${position}`).toEqual([expect.objectContaining({ to: 9, duration: 0.9 })]);
        expect(scroll.progress, `${name} from ${position}`).toBe(isOut ? shareOf(position) : name === 'down' ? 1 : 0);
        tour.destroy();
      }

      // On the other side, the scene goes first to its place.
      const exits = createExits();
      Object.assign(scroll, { progress: shareOf(-0.5), isInside: false, glides: [], anchor: 9 });
      scrollTour(exits.root);
      exits.down.click();
      expect(scroll.glides).toEqual([expect.objectContaining({ to: 0, delay: 0, duration: 0.74, ease: 'power2.inOut' })]);
      frame(741);
      expect(scroll.progress).toBe(1);
      expect(scroll.glides[1]).toEqual(expect.objectContaining({ to: 9, duration: 0.9 }));
    });

    it('S-scroll-tour: what cuts a change cuts a way out too, which then does not go anywhere', () => {
      for (const [when, ms] of [['closing', 500], ['on its way', 1200]] as const) {
        for (const by of ['the wheel', 'another stop', 'destroy()'] as const) {
          const { root, down } = createExits();
          Object.assign(scroll, { progress: shareOf(0.74), glides: [], anchor: 1.3 });
          const tour = scrollTour(root);
          down.click();
          frame(ms);
          const ways = scroll.glides.length;
          expect(ways, when).toBe(when === 'closing' ? 0 : 1);
          if (by === 'the wheel') window.dispatchEvent(new Event('wheel'));
          if (by === 'another stop') tour.goTo(1);
          if (by === 'destroy()') tour.destroy();
          frame(5000);
          const name = `${when}, ${by}`;
          expect(scroll.glides.slice(0, ways).every(({ isCut }) => isCut), name).toBe(true);
          expect(scroll.glides.length, `${name}: nothing else moves the page`).toBe(ways);
          expect(scroll.progress, name).toBe(by === 'another stop' ? shareOf(1.74) : when === 'closing' ? shareOf(0.74) : 1);
          expect(location.hash, name).toBe('');
          tour.destroy();
        }
      }
    });

    it('S-scroll-tour: when the size or the mode changes on the way out, the page is at the destination at once, as an ordinary link leaves it', () => {
      for (const ms of [500, 1200]) {
        for (const what of ['the size', 'the mode', 'the size and the mode', 'destroy()'] as const) {
          const { root, down } = createExits();
          Object.assign(scroll, { progress: shareOf(0.74), glides: [], anchor: 1.3 });
          const tour = scrollTour(root);
          down.click();
          frame(ms);
          const name = `${what}, after ${ms} ms`;
          if (what !== 'the mode') {
            expect(scroll.finishMovement(), name).toBe(1);
            placeAt(3 + 1 / 3);
            scroll.onMove(true);
            expect(root.dataset.phase, name).toBe('after');
          }
          if (what === 'the mode' || what === 'the size and the mode') resizeScreen({ width: 900 });
          if (what === 'destroy()') tour.destroy();
          shown.length = 0;
          // Once the page is as it is going to be, in the next frame.
          expect(location.hash, name).toBe('');
          for (const run of later.values()) run();
          later.clear();
          expect([location.hash, shown.at(-1)], name).toEqual(what === 'destroy()' ? ['', undefined] : ['#after', 'after']);
          frame(5000);
          expect(scroll.glides.every(({ isCut }) => isCut), name).toBe(true);
          expect(loops.size, name).toBe(0);
          tour.destroy();
          resizeScreen({ width: 1280 });
          history.replaceState(null, '', location.pathname);
        }
      }
    });

    it('S-scroll-tour: the effect does not touch a link that leaves the chapter in flow, with a modifier key or another button, nor if its destination is not there or is in the section', () => {
      /** Whether the effect has taken a click on a link for itself. The address is not followed: the test holds it. */
      const takes = (link: HTMLElement, init: MouseEventInit = {}) => {
        let isTaken = false;
        document.addEventListener('click', (event) => {
          isTaken = event.defaultPrevented;
          event.preventDefault();
        }, { once: true });
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
        return isTaken;
      };
      const { root, down, top } = createExits();
      const failed = vi.fn();
      window.addEventListener('error', failed);
      Object.assign(scroll, { progress: shareOf(0.74), glides: [], anchor: 1.3 });
      const href = (value: string) => {
        down.setAttribute('href', value);
        return down;
      };
      scrollTour(root);
      for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) expect(takes(down, init), JSON.stringify(init)).toBe(false);
      root.querySelector('article')!.id = 'inside';
      for (const value of ['#nowhere', '#inside', '#root', '#', '#%', '/other#after', 'https://example.com/#after', '']) expect(takes(href(value)), value).toBe(false);
      href('#after').setAttribute('target', '_blank');
      expect(takes(down), 'in another tab').toBe(false);
      down.removeAttribute('target');
      down.addEventListener('click', (event) => event.preventDefault(), { once: true });
      takes(down);
      expect([loops.size, scroll.glides, scroll.progress], 'the page has dealt with it').toEqual([0, [], shareOf(0.74)]);
      down.removeAttribute('data-tour-leave');
      expect(takes(down), 'an ordinary link').toBe(false);
      down.setAttribute('data-tour-leave', '');
      const outside = down.cloneNode(true) as HTMLElement;
      document.body.append(outside);
      expect(takes(outside), 'outside the section').toBe(false);
      resizeScreen({ width: 900 });
      expect(takes(down), 'in flow').toBe(false);
      expect([loops.size, scroll.glides]).toEqual([0, []]);
      window.removeEventListener('error', failed);
      expect(failed, 'nor with an address that cannot be read').not.toHaveBeenCalled();

      resizeScreen({ width: 1280 });
      expect(takes(down), 'the word inside it').toBe(true);
      expect(takes(top), 'the start of the page, without any element').toBe(true);
      document.querySelector('#after')!.id = 'después';
      expect(takes(href('#despu%C3%A9s')), 'with its code').toBe(true);
    });

    it('S-scroll-tour: destroy() on the way out does not go anywhere, nor in the next frame', () => {
      for (const ms of [500, 1200]) {
        const { root, down } = createExits();
        Object.assign(scroll, { progress: shareOf(0.74), glides: [], anchor: 1.3 });
        const tour = scrollTour(root);
        down.click();
        frame(ms);
        shown.length = 0;
        tour.destroy();
        for (const run of later.values()) run();
        expect([location.hash, shown], `after ${ms} ms`).toEqual(['', []]);
      }
    });

    it('NOTES: leave: asking again for the same destination changes nothing, and the pace is only for what closes', () => {
      const { root, down, up } = createExits();
      Object.assign(scroll, { progress: shareOf(0.74), glides: [], anchor: 1.3 });
      scrollTour(root, { changePace: 2 });
      down.click();
      frame(2000);
      down.click();
      frame(299);
      expect(scroll.glides).toEqual([]);
      frame(2);
      expect(scroll.glides.map(({ duration }) => duration)).toEqual([0.9]);
      down.click();
      expect(scroll.glides.map(({ isCut }) => isCut)).toEqual([false]);
      up.click();
      expect(scroll.glides[0].isCut, 'another one takes its place').toBe(true);
    });
  });

  describe('with the smoothing', () => {
    beforeEach(holdFrames);

    /** The effect with its own smoothing, which goes away at the end as the others. */
    const smoothTour: typeof createTour = (...args) => {
      const instance = createTour(...args);
      live.push(instance);
      return instance;
    };

    /** A page with the button of the first stop, which says how much of it is seen to be covered. */
    function createSeen() {
      const { root } = createPage();
      root.insertAdjacentHTML('afterbegin', '<button data-tour-go="0">1</button>');
      const button = root.querySelector<HTMLElement>('[data-tour-go]')!;
      return { root, seen: () => Number(button.style.getPropertyValue('--tour-progress')) };
    }

    it('S-scroll-tour: on each frame, the position that is seen covers 1 − exp(−dt / 220 ms) of what it has left, and two frames of 8 ms are like one of 16 ms', () => {
      const { root, seen } = createSeen();
      placeAt(0);
      smoothTour(root);

      scrollTo(0.5);
      expect(seen(), 'before the frame').toBe(0);
      // Worked out by hand: a frame of 16 ms covers 7.0146 % of what is left, and one of 220 ms, 63.2121 %.
      frame(16);
      expect(seen()).toBeCloseTo(0.035073, 5);
      expect(root.dataset.phase, 'the phase is the one of what is seen').toBe('lit');
      frame(220);
      expect(seen()).toBeCloseTo(0.035073 + (0.5 - 0.035073) * 0.632121, 5);
      // Towards where the page is now.
      const before = seen();
      scrollTo(0.1);
      frame(220);
      expect(seen()).toBeCloseTo(before + (0.1 - before) * 0.632121, 5);

      const halves = createSeen();
      placeAt(0);
      smoothTour(halves.root);
      scrollTo(0.5);
      frame(8);
      expect(halves.seen()).toBeLessThan(0.02);
      frame(8);
      expect(halves.seen()).toBeCloseTo(0.035073, 5);
    });

    it('S-scroll-tour: under 0.0006 stops away, what is seen gets to where the page is, and once still nothing is written nor told', () => {
      const { root, seen } = createSeen();
      const { heard, options } = listen();
      placeAt(0.2);
      smoothTour(root, options);
      expect(loops.size, 'nothing runs at the start').toBe(0);

      // Of the 0.0007 that there is, a frame of 16 ms leaves 0.000651, and one of 22 ms more, 0.000589.
      scrollTo(0.2007);
      frame(16);
      expect(seen()).toBe(0.200049);
      expect(loops.size, 'on its way').toBe(1);
      frame(22);
      expect(seen()).toBe(0.2007);
      expect(loops.size, 'there').toBe(0);

      heard.length = 0;
      const writes = new MutationObserver(() => {});
      writes.observe(root, { attributes: true, childList: true, characterData: true, subtree: true });
      const styleUse = vi.spyOn(root.querySelector<HTMLElement>('[data-tour-scene]')!, 'style', 'get');
      frame(16);
      scrollTo(0.2007);
      expect(loops.size, 'the page has not moved').toBe(0);
      expect([writes.takeRecords(), styleUse.mock.calls, heard]).toEqual([[], [], []]);
      writes.disconnect();
    });

    it('S-scroll-tour: destroy() while what is seen is on its way leaves it there, and so does the change to flow', () => {
      for (const leave of ['destroy', 'flow'] as const) {
        screen.width = 1280;
        const { root } = createSeen();
        const { heard, options } = listen();
        placeAt(0);
        const tour = smoothTour(root, options);
        scrollTo(0.5);
        frame(16);
        expect(loops.size, leave).toBe(1);
        if (leave === 'destroy') tour.destroy();
        else resizeScreen({ width: 900 });
        const html = root.outerHTML;
        heard.length = 0;
        expect(loops.size, leave).toBe(0);
        frame(16);
        expect([root.outerHTML, heard], leave).toEqual([html, []]);
      }
    });

    it('S-scroll-tour: without changes no notice is called and nothing is written: while what is seen goes after the page', () => {
      const { root } = createPage();
      const { heard, options } = listen();
      placeAt(0.66);
      smoothTour(root, options);
      const writes = new MutationObserver(() => {});
      writes.observe(root, { attributes: true, childList: true, characterData: true, subtree: true });
      const styleUse = vi.spyOn(root.querySelector<HTMLElement>('[data-tour-scene]')!, 'style', 'get');
      heard.length = 0;

      // From one side of the rest to the other, where everything is still.
      scrollTo(0.8);
      for (let frames = 0; frames < 10; frames++) frame(16);
      expect(loops.size, 'on its way').toBe(1);
      expect([writes.takeRecords(), styleUse.mock.calls, heard]).toEqual([[], [], []]);

      scrollTo(0.98);
      frame(5000);
      expect(heard, 'and with a change, it is told').not.toEqual([]);
      writes.disconnect();
    });

    it('S-scroll-tour: while the page scrolls no element is measured: while what is seen goes after the page', () => {
      const { root } = createPage();
      placeAt(-0.3);
      smoothTour(root);
      const measures = watchMeasures();
      for (let position = -0.3; position < 3.3; position += 0.05) {
        scrollTo(position);
        frame(100);
      }
      scrollTo(0.5);
      frame(5000);
      expect([root.dataset.phase, loops.size], 'it has moved, and it is there').toEqual(['compile', 0]);
      for (const measure of measures) expect(measure).not.toHaveBeenCalled();
    });

    it('S-scroll-tour: with the smoothing at 0, what is seen is where the page is in the same update', () => {
      const { root, seen } = createSeen();
      placeAt(0);
      smoothTour(root, { smoothing: 0 });
      for (const position of [0.5, 0.9, 0.1]) {
        scrollTo(position);
        expect(seen()).toBe(position);
      }
      expect(loops.size).toBe(0);
    });

    it('S-scroll-tour: what is seen does not go after the page, but is there at once: at the start', () => {
      const { root, seen } = createSeen();
      placeAt(0.5);
      smoothTour(root);
      expect([seen(), root.dataset.phase, loops.size]).toEqual([0.5, 'compile', 0]);
      // Told again where it is, as when the page is measured.
      scroll.onMove();
      expect(loops.size, 'nothing to go after').toBe(0);
    });

    it('S-scroll-tour: what is seen does not go after the page, but is there at once: when the size changes', () => {
      const { root, seen } = createSeen();
      placeAt(0.2);
      smoothTour(root);
      scrollTo(0.5);
      frame(16);
      expect(loops.size, 'on its way').toBe(1);
      // The page is put again in its place.
      scroll.onMove(true);
      expect([seen(), root.dataset.phase, loops.size]).toEqual([0.5, 'compile', 0]);
    });

    it('S-scroll-tour: what is seen does not go after the page, but is there at once: when the mode changes', () => {
      const { root, seen } = createSeen();
      const stops = root.querySelectorAll('[data-tour-stop]');
      placeAt(0.74);
      smoothTour(root);
      // The page is already at the second stop, and the first one is still seen.
      scrollTo(1.74);
      const show = vi.spyOn(Element.prototype, 'scrollIntoView');
      // The card that is read in flow, for the way back.
      centre.add(root).add(stops[0]);
      resizeScreen({ width: 900 });
      expect(show.mock.contexts, 'to flow').toEqual([stops[1]]);

      resizeScreen({ width: 1280 });
      expect([seen(), root.dataset.phase, loops.size], 'to the journey').toEqual([0.74, 'compiled', 0]);
    });

    it('S-scroll-tour: what is seen does not go after the page, but is there at once: in the jump of the focus', () => {
      const { root, seen } = createSeen();
      const [first, second] = root.querySelectorAll<HTMLElement>('[data-tour-panel] button');
      placeAt(0.2);
      smoothTour(root);
      second.focus();
      expect([seen(), root.dataset.phase, loops.size]).toEqual([1, 'compiled', 0]);

      // The page is already at the rest, but not what is seen.
      scrollTo(0.2);
      frame(5000);
      scrollTo(0.74);
      frame(16);
      first.focus();
      expect([seen(), root.dataset.phase, loops.size], 'with the page there').toEqual([0.74, 'compiled', 0]);
    });

    it('S-scroll-tour: when the page moves more than one stop between two frames, what is seen does not go after it, and the stops in between only get their final values', () => {
      const ends = { lit: 1, zoom: 0, compile: 1, passed: true };
      const starts = { lit: 0, zoom: 0, compile: 0, passed: false };
      const rest = { lit: 1, zoom: 1, compile: 1, passed: false };
      for (const [from, to, stops] of [[0.74, 2.74, [ends, ends, rest]], [2.74, 0.74, [rest, starts, starts]]] as const) {
        const { root } = createPage();
        const { heard, options } = listen();
        placeAt(from);
        smoothTour(root, { ...options, onTravel: (point) => void heard.push(['travel', point]) });
        heard.length = 0;
        scrollTo(to);
        const name = `from ${from} to ${to}`;
        expect(heard, name).toEqual([...stops.map((values, i) => ['stop', i, values]), ['phase', 'compiled', Math.floor(to)], ['travel', to]]);
        expect([root.dataset.phase, loops.size], name).toEqual(['compiled', 0]);
        frame(5000);
        expect(heard, `${name}, and nothing else`).toHaveLength(5);
      }

      // Just over one stop, of 1200 px.
      for (const step of [1.01, -1.01]) {
        placeAt(1.3);
        smoothTour(createPage().root);
        scrollTo(1.3 + step);
        expect(loops.size, `${step} stops`).toBe(0);
      }
    });

    it('S-scroll-tour: when the page moves more than one stop during a change, what is seen does not go after it once the change is cut or ends', () => {
      const moves = {
        'before the page changes its place, and cut': { ms: 500, to: 2.5, isCut: true },
        'with the page in its new place, and cut': { ms: 2000, to: 0.5, isCut: true },
        'with the page in its new place, up to the end': { ms: 2000, to: 0.5, isCut: false },
      };
      for (const [name, { ms, to, isCut }] of Object.entries(moves)) {
        const between: number[] = [];
        const points: number[] = [];
        placeAt(0.74);
        smoothTour(createPage().root, {
          onStop: (stop, { zoom }) => void (stop === 1 && between.push(zoom)),
          onTravel: (point) => void points.push(point),
        }).goTo(2);
        frame(ms);
        scrollTo(to);
        expect(loops.size, `${name}: the change goes on`).toBe(1);
        if (isCut) window.dispatchEvent(new Event('wheel'));
        else frame(3000);
        expect([points.at(-1), loops.size], name).toEqual([to, 0]);
        frame(5000);
        expect(Math.max(0, ...between), `${name}: the stop in between`).toBe(0);
      }
    });

    it('S-scroll-tour: when the page moves more than one stop during a change, what is seen does not go after it either if another change has come in between', () => {
      const between: number[] = [];
      placeAt(0.74);
      const tour = smoothTour(createPage().root, { onStop: (stop, { zoom }) => void (stop === 1 && between.push(zoom)) });
      tour.goTo(2);
      frame(200);
      scrollTo(2.5);
      tour.goTo(1);
      frame(200);
      expect(loops.size, 'the other change').toBe(1);
      window.dispatchEvent(new Event('wheel'));
      expect(loops.size, 'there').toBe(0);
      frame(5000);
      expect(Math.max(0, ...between), 'the stop in between').toBe(0);

      // And a jump that has already been dealt with does not count for the next change.
      placeAt(0.74);
      const next = smoothTour(createPage().root);
      next.goTo(2);
      frame(2000);
      scrollTo(0.5);
      frame(3000);
      expect(loops.size, 'the first one has ended').toBe(0);
      next.goTo(2);
      frame(500);
      window.dispatchEvent(new Event('wheel'));
      expect(loops.size, 'on its way').toBe(1);
      frame(5000);

      // Nor one that has been dealt with by cutting its change.
      placeAt(0.74);
      const other = smoothTour(createPage().root);
      other.goTo(2);
      frame(500);
      scrollTo(2.5);
      window.dispatchEvent(new Event('wheel'));
      expect(loops.size, 'cut').toBe(0);
      other.goTo(0);
      frame(500);
      window.dispatchEvent(new Event('wheel'));
      expect(loops.size, 'the next one, on its way').toBe(1);
    });

    it('S-scroll-tour: when a change is cut, what is seen goes after the page if it is the change that has moved it', () => {
      for (const hasJumped of [false, true]) {
        const { root } = createPage();
        placeAt(0.74);
        smoothTour(root).goTo(2);
        frame(500);
        // The change takes the page to its place anyway.
        if (hasJumped) scrollTo(2.5);
        frame(1500);
        expect([root.dataset.phase, scroll.progress]).toEqual(['zoom', shareOf(2.74)]);
        window.dispatchEvent(new Event('wheel'));
        expect([root.dataset.phase, loops.size], `${hasJumped}`).toEqual(['zoom', 1]);
      }
    });

    it('NOTES: smoothing: one more pixel than a stop is not a jump, as the page rounds where it goes', () => {
      for (const [extra, isJump] of [[0.5 / 1200, false], [2 / 1200, true]] as const) {
        placeAt(0.74);
        smoothTour(createPage().root);
        scrollTo(1.74 + extra);
        expect(loops.size).toBe(isJump ? 0 : 1);
        frame(5000);
      }
    });

    it('S-scroll-tour: when the page moves one stop or less between two frames, what is seen goes after it, as with a step of the wheel or PageDown', () => {
      for (const from of [0.2, 1.3]) {
        // The last one, three in a row: each frame counts on its own.
        for (const steps of [[1], [-1], [0.999], [0.13], [0.58], [0.6, 0.6, 0.4]]) {
          const { root, seen } = createSeen();
          placeAt(from);
          smoothTour(root);
          const before = [seen(), root.dataset.phase];
          let page = from;
          for (const step of steps) {
            if (page !== from) frame(1);
            scrollTo((page += step));
            expect(loops.size, `from ${from}, ${steps}`).toBe(1);
          }
          if (steps.length === 1) expect([seen(), root.dataset.phase], `from ${from}, ${steps}: not yet`).toEqual(before);
          frame(5000);
          expect(loops.size, `from ${from}, ${steps}: there`).toBe(0);
        }
      }
    });

    it('NOTES: smoothing: a jump of the page is measured with all that it moves, also out of the section', () => {
      const { root, seen } = createSeen();
      placeAt(-5);
      smoothTour(root);
      // From the ends of the journey there is less than one stop.
      scrollTo(0.5);
      expect([seen(), root.dataset.phase, loops.size]).toEqual([0.5, 'compile', 0]);
    });

    it('S-scroll-tour: a panel that is seen ready only keeps the page where it is if the page is in that part of its stop too', () => {
      const { root, seen } = createSeen();
      const [first, , third] = root.querySelectorAll<HTMLElement>('[data-tour-panel] button');
      placeAt(0.74);
      smoothTour(root);
      const panel = root.querySelector<HTMLElement>('[data-tour-stop]')!;
      // Both in it, although not at the same place.
      scrollTo(0.65);
      first.focus();
      expect([scroll.progress, loops.size], 'the page is in it').toEqual([shareOf(0.65), 1]);

      first.blur();
      scrollTo(1.5);
      expect(panel.dataset.panel, 'still seen').toBe('ready');
      first.focus();
      expect([scroll.progress, seen()], 'the page has gone').toEqual([shareOf(0.74), 0.74]);

      // It has just gone, and nobody has said it yet.
      scrollTo(2.74);
      frame(9000);
      placeAt(3.3);
      third.focus();
      expect(scroll.progress, 'before it is told').toBe(shareOf(2.74));
    });

    it('NOTES: smoothing: the time starts with the movement, also with a clock that was asleep', () => {
      const { root, seen } = createSeen();
      placeAt(0);
      smoothTour(root);
      // As GSAP does it: it wakes up and calls back at once, with what it has slept.
      vi.mocked(gsap.ticker.add).mockImplementationOnce((loop) => {
        gsap.ticker.time += 0.4;
        (loop as (time: number) => void)(gsap.ticker.time);
        loops.add(loop as (time: number) => void);
        return loop;
      });
      scrollTo(0.5);
      expect(seen()).toBe(0);
      frame(16);
      expect(seen()).toBeCloseTo(0.035073, 5);
    });
  });

  describe('with the clock stopped', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    /** The user turns the wheel up to a position. */
    function wheelTo(position: number) {
      window.dispatchEvent(new Event('wheel'));
      scrollTo(position);
    }

    it('S-scroll-tour: destroy() cuts the jump or the magnet that is moving the page, and takes the veil away', () => {
      for (const [name, start] of [
        ['the way to the rest of the stop', (tour) => {
          scrollTo(0.3);
          tour.goTo(0);
        }],
        ['the magnet', () => {
          wheelTo(0.5);
          vi.advanceTimersByTime(150);
        }],
        ['the wait of the magnet', () => wheelTo(0.5)],
      ] as [string, (tour: ReturnType<typeof scrollTour>) => void][]) {
        placeAt(0.74);
        const { root, html } = createFullPage();
        const tour = scrollTour(root);
        scroll.glides.length = 0;
        start(tour);
        vi.advanceTimersByTime(100);
        const { progress } = scroll;
        const asked = scroll.glides.length;
        tour.destroy();
        expect(scroll.glides.every(({ isCut }) => isCut), name).toBe(true);
        vi.advanceTimersByTime(5000);
        expect(scroll.progress, `${name}: the page stays`).toBe(progress);
        expect(scroll.glides, `${name}: nothing else moves it`).toHaveLength(asked);
        expect(document.documentElement.outerHTML, `${name}: the page is as it was`).toBe(html);
      }
    });

    it('S-scroll-tour: with the magnet off the page never moves', () => {
      const { root } = createPage();
      const tour = scrollTour(root, { magnet: false });
      for (const position of [0.5, 0.6, 0.8, 1.45, 2.86]) {
        wheelTo(position);
        vi.advanceTimersByTime(5000);
      }
      expect(scroll.glides).toEqual([]);
      // The jumps are not the magnet.
      tour.goTo(2);
      expect(scroll.glides).toHaveLength(1);
      scroll.glides.length = 0;

      // With it on, in the same places, it does.
      scrollTour(createPage().root);
      wheelTo(0.5);
      vi.advanceTimersByTime(5000);
      expect(scroll.glides).toHaveLength(1);
    });

    it('NOTES: magnet: it waits for 150 ms since the last movement, and takes from 250 to 800 ms by the distance', () => {
      scrollTour(createPage().root);
      wheelTo(0.44);
      vi.advanceTimersByTime(149);
      wheelTo(0.45);
      vi.advanceTimersByTime(149);
      expect(scroll.glides, 'not yet').toEqual([]);
      wheelTo(0.44);
      vi.advanceTimersByTime(150);
      expect(scroll.glides).toEqual([expect.objectContaining({ to: expect.closeTo(shareOf(0.74)), duration: expect.closeTo(0.8), ease: 'power2.out' })]);

      window.dispatchEvent(new Event('wheel'));
      expect(scroll.glides[0].isCut, 'by the wheel').toBe(true);
      wheelTo(0.75);
      vi.advanceTimersByTime(150);
      expect(scroll.glides[1].duration).toBeCloseTo(0.25 + (0.55 * 0.01) / 0.3);
    });

    it('S-scroll-tour: the magnet acts from 0.44 to 0.87 of a stop, and nowhere else', () => {
      for (const [position, acts] of [[0.43, false], [0.44, true], [0.87, true], [0.88, false], [1.43, false], [2.87, true]] as const) {
        const tour = scrollTour(createPage().root);
        scroll.glides.length = 0;
        wheelTo(position);
        vi.advanceTimersByTime(150);
        expect(scroll.glides.length > 0, `at ${position}`).toBe(acts);
        tour.destroy();
      }
    });

    it('S-scroll-tour: the options change the part of a stop where the magnet acts, and by default it is from 0.44 to 0.87', () => {
      /** Where the magnet acts of some places of a stop, and what the first and the last of them take. */
      const pulled = (options: ScrollTourOptions | undefined, places: number[]) =>
        places.map((place) => {
          const tour = scrollTour(createPage().root, options);
          scroll.glides.length = 0;
          scrollTo(-0.2);
          wheelTo(place);
          vi.advanceTimersByTime(150);
          const seconds = scroll.glides[0]?.duration;
          tour.destroy();
          return seconds === undefined ? null : Number(seconds.toFixed(2));
        });
      // The longest one is always from the farthest place where it acts: here, the 0.24 from the end.
      expect(pulled({ magnetStart: 0.6, magnetEnd: 0.98 }, [0.59, 0.6, 0.98, 0.99])).toEqual([null, 0.57, 0.8, null]);
      expect(pulled(undefined, [0.43, 0.44, 0.87, 0.88])).toEqual([null, 0.8, 0.49, null]);
    });

    it('NOTES: magnet: it only acts on a movement of the user, and not with a button down nor after a click', () => {
      const { root } = createPage();
      placeAt(0.5);
      scrollTour(root);
      vi.advanceTimersByTime(1000);
      scrollTo(0.6);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'opened there, and moved by something else').toEqual([]);

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
      scrollTo(0.5);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'a key that does not scroll').toEqual([]);

      wheelTo(0.6);
      root.querySelector('button')!.click();
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'after a click').toEqual([]);

      // The scrollbar: it waits until it is let go.
      window.dispatchEvent(new Event('pointerdown'));
      scrollTo(0.5);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'with the button down').toEqual([]);
      window.dispatchEvent(new Event('pointerup'));
      vi.advanceTimersByTime(150);
      expect(scroll.glides).toHaveLength(1);

      // A finger: until the last one is up.
      const touch = (type: string, fingers: number) => window.dispatchEvent(Object.assign(new Event(type), { touches: Array(fingers) }));
      const pointer = (type: string, pointerType: string) => window.dispatchEvent(Object.assign(new Event(type), { pointerType }));
      for (const end of ['touchend', 'touchcancel']) {
        scroll.glides.length = 0;
        // As the browser sends them: the pointer goes away as soon as the finger scrolls, and does not go up.
        pointer('pointerdown', 'touch');
        touch('touchstart', 2);
        pointer('pointercancel', 'touch');
        scrollTo(0.45);
        vi.advanceTimersByTime(1000);
        touch('touchend', 1);
        vi.advanceTimersByTime(1000);
        expect(scroll.glides, 'with a finger down').toEqual([]);
        touch(end, 0);
        vi.advanceTimersByTime(150);
        expect(scroll.glides, end).toHaveLength(1);
      }

      // A pen, which scrolls without touches.
      scroll.glides.length = 0;
      pointer('pointerdown', 'pen');
      scrollTo(0.5);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'with the pen down').toEqual([]);
      pointer('pointercancel', 'pen');
      vi.advanceTimersByTime(150);
      expect(scroll.glides, 'without the pen').toHaveLength(1);
      expect(scroll.glides[0].isCut).toBe(false);
      pointer('pointerdown', 'mouse');
      expect(scroll.glides[0].isCut, 'by a press').toBe(true);
    });

    it('NOTES: magnet: a click in the section also cuts it while it is moving the page, but not a jump', () => {
      const { root } = createPage();
      placeAt(-0.2);
      const tour = scrollTour(root);
      const button = root.querySelector('button')!;
      wheelTo(0.5);
      vi.advanceTimersByTime(150);
      expect(scroll.glides.map(({ isCut }) => isCut), 'moving').toEqual([false]);
      // Without a pointer: the one of Enter.
      button.click();
      expect(scroll.glides[0].isCut).toBe(true);
      scrollTo(0.55);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'and it does not start again').toHaveLength(1);

      tour.goTo(0);
      button.click();
      expect(scroll.glides.map(({ isCut }) => isCut), 'a jump').toEqual([true, false]);
    });

    it('NOTES: rest: a click in a panel cuts the way to the rest of its stop, and one on its button does not', () => {
      const { root } = createPage();
      root.insertAdjacentHTML('afterbegin', '<button data-tour-go="0"></button>');
      placeAt(0.63);
      const tour = scrollTour(root);
      const press = (selector: string) => root.querySelector<HTMLElement>(selector)!.click();
      const cuts = () => scroll.glides.map(({ isCut }) => isCut);
      press('[data-tour-go]');
      press('[data-tour-go]');
      expect(cuts(), 'its button, again').toEqual([false]);
      scrollTo(0.65);
      press('[data-tour-panel] button');
      expect(cuts(), 'the panel').toEqual([true]);
      vi.advanceTimersByTime(1000);
      expect(cuts(), 'and nothing else moves the page').toEqual([true]);
      expect(scroll.progress).toBe(shareOf(0.65));
      // It can be asked for again.
      tour.goTo(0);
      expect(cuts()).toEqual([true, false]);
    });

    it('NOTES: magnet: a gesture that does not move the page is forgotten in 500 ms, or once it is let go', () => {
      scrollTour(createPage().root);
      window.dispatchEvent(new Event('wheel'));
      vi.advanceTimersByTime(500);
      scrollTo(0.5);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'a wheel').toEqual([]);

      window.dispatchEvent(new Event('pointerdown'));
      vi.advanceTimersByTime(3000);
      window.dispatchEvent(new Event('pointerup'));
      vi.advanceTimersByTime(500);
      scrollTo(0.6);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'a press').toEqual([]);

      window.dispatchEvent(new Event('wheel'));
      vi.advanceTimersByTime(400);
      scrollTo(0.5);
      vi.advanceTimersByTime(150);
      expect(scroll.glides, 'in time').toHaveLength(1);
    });

    it('NOTES: magnet: a button that goes up outside the window is let go when the pointer comes back without it', () => {
      scrollTour(createPage().root);
      const move = (buttons: number) => window.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType: 'mouse', buttons }));
      window.dispatchEvent(new Event('pointerdown'));
      scrollTo(0.5);
      move(1);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides, 'still down').toEqual([]);
      move(0);
      vi.advanceTimersByTime(150);
      expect(scroll.glides).toHaveLength(1);
    });

    it('NOTES: magnet: only once for each visit, however the page has got to the rest', () => {
      const tour = scrollTour(createPage().root);
      /** Whether it acts when the user stops at a position. */
      const actsAt = (position: number) => {
        const before = scroll.glides.length;
        wheelTo(position);
        vi.advanceTimersByTime(1000);
        return scroll.glides.length > before;
      };
      const arrive = () => {
        const { to, onDone } = scroll.glides.at(-1)!;
        scroll.progress = to;
        scroll.onMove();
        onDone();
      };

      expect(actsAt(0.5)).toBe(true);
      arrive();
      for (const position of [0.76, 0.86, 0.45]) expect(actsAt(position), `by the magnet, ${position}`).toBe(false);
      expect(actsAt(0.9), 'out of its part').toBe(false);
      expect(actsAt(0.85), 'in again').toBe(true);
      arrive();
      wheelTo(0.9);
      expect(actsAt(0.8), 'in again, without stopping outside').toBe(true);

      holdFrames();
      tour.goTo(1);
      frame(5000);
      expect(actsAt(1.8), 'by a change').toBe(false);

      expect(actsAt(2.74), 'by hand').toBe(false);
      expect(actsAt(2.8), 'by hand').toBe(false);

      // Going past the rest without stopping does not count.
      expect(actsAt(1.2)).toBe(false);
      wheelTo(1.74);
      expect(actsAt(1.85), 'without stopping').toBe(true);
    });

    it('NOTES: magnet: a page that opens at the rest of a stop has already visited it', () => {
      placeAt(1.74);
      scrollTour(createPage().root);
      vi.advanceTimersByTime(150);
      wheelTo(1.8);
      vi.advanceTimersByTime(1000);
      expect(scroll.glides).toEqual([]);
    });
  });
});
