import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Effect, TourEffect } from '../../lib/effect';
import { scrollTour as createTour, type ScrollTourOptions } from './scroll-tour';

/** The scroll of the page, which jsdom does not have: the effect follows it, and each test moves it. */
const scroll = vi.hoisted(() => ({
  progress: 0,
  isInside: true,
  onMove: () => {},
  /** How many are being followed. */
  followed: 0,
  /** The movements asked for, each one with the share where it goes. */
  glides: [] as { to: number; duration: number; ease: string; onDone: () => void; isCut: boolean }[],
}));
vi.mock(import('./tour-scroll'), () => ({
  followScroll(_root, onMove) {
    scroll.onMove = onMove;
    scroll.followed++;
    return {
      progress: () => scroll.progress,
      // It reads the scroll of the page, as the real one does.
      offset: () => scroll.progress + window.scrollY * 0,
      length: () => 4400,
      isInside: () => scroll.isInside,
      glide(to, { duration, ease, onDone }) {
        const glide = { to, duration, ease, onDone, isCut: false };
        scroll.glides.push(glide);
        return () => {
          glide.isCut = true;
        };
      },
      place(progress) {
        scroll.progress = progress;
        onMove();
      },
      stop() {
        scroll.followed--;
      },
    };
  },
}));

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
const scrollTour: typeof createTour = (...args) => {
  const instance = createTour(...args);
  live.push(instance);
  return instance;
};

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
    Object.assign(scroll, { progress: 0, isInside: true, onMove: () => {}, followed: 0, glides: [] });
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
    tour.goToEnd();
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
    // What measures an element, and what reads the scroll: after a style is written, both make the browser work it out again.
    const measures = [
      ...(['scrollY', 'pageYOffset'] as const).map((name) => vi.spyOn(window, name, 'get')),
      vi.spyOn(Element.prototype, 'getBoundingClientRect'),
      vi.spyOn(Element.prototype, 'getClientRects'),
      vi.spyOn(window, 'getComputedStyle'),
      ...(['offsetTop', 'offsetLeft', 'offsetWidth', 'offsetHeight'] as const).map((name) => vi.spyOn(HTMLElement.prototype, name, 'get')),
      ...(['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTop'] as const).map((name) => vi.spyOn(Element.prototype, name, 'get')),
    ];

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

  it('S-scroll-tour: a new jump takes the place of the one before, and goTo ignores a number that is not of any stop', () => {
    const { root } = createPage();
    placeAt(1.2);
    const tour = scrollTour(root);

    for (const stop of [-1, 3, 0.5, NaN, Infinity]) tour.goTo(stop);
    expect(scroll.glides).toEqual([]);

    tour.goTo(1);
    tour.goTo(0);
    expect(scroll.glides.map(({ to, isCut }) => [to, isCut])).toEqual([
      [expect.closeTo(shareOf(1.74)), true],
      [expect.closeTo(shareOf(0.74)), false],
    ]);
    for (const stop of [-1, 3, 0.5, NaN, Infinity]) tour.goTo(stop);
    expect(scroll.glides[1].isCut, 'nor does it cut the one before').toBe(false);
    tour.goToEnd();
    expect(scroll.glides[1].isCut).toBe(true);
    expect(scroll.progress, 'far away, without a veil, it is there at once').toBeCloseTo(1);
  });

  it('S-scroll-tour: without a veil, going to a far stop changes the place of the page at once', () => {
    placeAt(0.74);
    scrollTour(createPage().root).goTo(2);
    expect(scroll.glides).toEqual([]);
    expect(scroll.progress).toBeCloseTo(shareOf(2.74));
  });

  it('NOTES: keys: a finger and the keys that scroll cut a movement, and not while writing nor the space that presses a button', () => {
    const { root } = createPage();
    root.insertAdjacentHTML('afterbegin', '<input><a href="#">Link</a>');
    placeAt(0.74);
    const tour = scrollTour(root);
    /** Whether a key pressed on an element cuts the jump. */
    const cuts = (key: string, target: Element = document.body) => {
      tour.goTo(1);
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      return scroll.glides.at(-1)!.isCut;
    };
    for (const key of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']) expect(cuts(key), key).toBe(true);
    tour.goTo(1);
    window.dispatchEvent(new Event('touchstart'));
    expect(scroll.glides.at(-1)!.isCut, 'a finger').toBe(true);
    tour.goTo(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', ctrlKey: true }));
    expect(scroll.glides.at(-1)!.isCut, 'Ctrl + End').toBe(true);
    for (const key of ['Tab', 'Enter', 'ArrowLeft', 'a']) expect(cuts(key), key).toBe(false);
    expect(cuts('ArrowDown', root.querySelector('input')!), 'writing').toBe(false);
    expect(cuts(' ', root.querySelector('input')!), 'writing a space').toBe(false);
    expect(cuts(' ', root.querySelector('button')!), 'pressing a button').toBe(false);
    expect(cuts(' ', root.querySelector('a')!), 'on a link').toBe(false);
    expect(cuts('ArrowDown', root.querySelector('button')!), 'an arrow on a button').toBe(true);
  });

  it('NOTES: jump: a jump from outside the section also ends in sight when the mode changes under the veil', () => {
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
    placeAt(0.74);
    scrollTour(createPage().root).goTo(1);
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
    tour.goTo(1);
    scrollTo(0.8);
    first.focus();
    expect(scroll.glides[0].isCut).toBe(true);
    expect(scroll.progress).toBe(shareOf(0.74));

    // On its way to it, there is nothing to change.
    tour.goTo(1);
    scrollTo(1.7);
    second.focus();
    expect(scroll.glides[1].isCut).toBe(false);
    expect(scroll.progress).toBe(shareOf(1.7));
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
    keeps(first, 'the jumps', () => {
      tour.goTo(1);
      tour.goToEnd();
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
      tour.goTo(2);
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
      root.querySelector<HTMLElement>('[data-tour-go="0"]')!.click();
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
    tour.goToEnd();
    scrollTo(2.8);
    root.querySelectorAll<HTMLElement>('[data-tour-panel] button')[2].focus();
    expect(scroll.glides.map(({ isCut }) => isCut), 'the jump is cut, and there is not another near one').toEqual([true]);
    expect(scroll.progress).toBe(shareOf(2.74));
  });

  it('S-scroll-tour: when the focus goes into a panel that is ready while a jump is taking the page elsewhere, the page goes back to its rest: from a far jump', async () => {
    const { root } = createPage();
    root.insertAdjacentHTML('beforeend', '<div data-tour-veil></div>');
    const veil = root.querySelector<HTMLElement>('[data-tour-veil]')!;
    const tour = scrollTour(root);
    scrollTo(0.74);
    tour.goTo(2);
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
    tour.goTo(2);
    // The clock of GSAP is the real one.
    await vi.waitFor(() => expect(Number(veil.style.opacity)).toBeGreaterThan(0.2));
    tour.destroy();
    expect(document.documentElement.outerHTML).toBe(html);
    // Longer than the whole jump.
    await new Promise((done) => setTimeout(done, 600));
    expect(scroll.progress).toBe(shareOf(0.74));
    expect(document.documentElement.outerHTML).toBe(html);
  });

  it('NOTES: jump: one asked for within a notice of another takes its place', async () => {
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
    tour.goTo(2);
    // The clock of GSAP is the real one.
    await vi.waitFor(() => expect(isAsked).toBe(true), 2000);
    await vi.waitFor(() => expect(veil.hasAttribute('style'), 'the veil has gone').toBe(false), 2000);
    expect(scroll.progress).toBe(shareOf(0.74));
  });

  it('NOTES: jump: one asked for within a notice of another, without a veil, can still be cut', () => {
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
    tour.goTo(2);
    expect(scroll.glides.map(({ to }) => to)).toEqual([shareOf(1.74)]);
    window.dispatchEvent(new Event('wheel'));
    expect(scroll.glides[0].isCut).toBe(true);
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
        ['a near jump', (tour) => tour.goTo(1)],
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

      tour.goTo(1);
      arrive();
      expect(actsAt(1.8), 'by a jump').toBe(false);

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
