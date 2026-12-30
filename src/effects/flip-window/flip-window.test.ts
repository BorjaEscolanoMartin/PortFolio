import { gsap } from 'gsap';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Effect, FlipEffect, FlipEffectInstance } from '../../lib/effect';
import type { Rect } from '../../lib/layout-rect';
import { flipWindow, type FlipWindowDeps, type FlipWindowOptions } from './flip-window';

/** The page: a row with two small windows and, in another place, the large one. */
function createPage() {
  document.body.innerHTML = `
    <style>button { border-radius: 4px } article { border-radius: 12px }</style>
    <ul><li><button id="first">Project 1</button></li><li><button id="second">Project 2</button></li></ul>
    <main><p>Before</p><article id="root"><header>Bar</header><p>Content</p></article><p>After</p></main>`;
  const find = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!;
  return { root: find('root'), first: find('first'), second: find('second') };
}

/** Where the browser would have put each element, without the transforms of the page (jsdom has no layout). */
const LAYOUT: Record<string, Rect> = {
  first: { left: 40, top: 300, width: 120, height: 200 },
  second: { left: 200, top: 300, width: 300, height: 100 },
  root: { left: 600, top: 100, width: 600, height: 400 },
};
/** Where the page leaves the layer of the trail. */
const LAYER: Rect = { left: 580, top: 70, width: 1, height: 1 };

/** Starts the effect on a new page, with the first small window as its origin. */
function start(options: Partial<FlipWindowOptions> = {}, deps: Partial<FlipWindowDeps> = {}, page = createPage()) {
  const watched: [HTMLElement, () => void][] = [];
  const onSizeChange: FlipWindowDeps['onSizeChange'] = (el, cb) => {
    const entry: (typeof watched)[number] = [el, cb];
    watched.push(entry);
    return () => void watched.splice(watched.indexOf(entry), 1);
  };
  const layoutRect = vi.fn<FlipWindowDeps['layoutRect']>((el) => (el instanceof SVGElement ? LAYER : LAYOUT[el.id]));
  const instance = flipWindow(page.root, { from: () => page.first, ...options, deps: { layoutRect, onSizeChange, prefersReducedMotion: () => false, ...deps } });
  started.push(instance);
  /** The page gives an element another size, or only tells of it. */
  const resize = (el: HTMLElement) => watched.filter(([target]) => target === el).forEach(([, cb]) => cb());
  return { ...page, instance, layoutRect, watched: () => watched.map(([target]) => target), resize };
}

/** The same, with an origin that the page can change. */
function startFrom() {
  let current: 'first' | 'second' = 'first';
  const page: ReturnType<typeof start> = start({ from: () => page[current] });
  return { ...page, setFrom: (next: typeof current) => void (current = next) };
}

/** What is seen of the root, from the styles written on it: its opacity and the scale and radius of its corners. */
function seen({ style }: HTMLElement) {
  const scale = Number(/scale\((.+?)\)/.exec(style.transform)?.[1] ?? 1);
  const radius = Number(/round (.+?)px/.exec(style.clipPath)?.[1] ?? NaN);
  return { opacity: style.opacity === '' ? 1 : Number(style.opacity), radius: radius * scale };
}

/** The effects of a test, to leave none on its way: it would go on hearing the window. */
const started: FlipEffectInstance[] = [];

/** The animations under way. */
const runs = () => gsap.globalTimeline.getChildren(false, true, false) as gsap.core.Tween[];

/** The frames of the trail, from the nearest to the window: where they are on the screen, or null if one is not seen. */
function trailOf(root: HTMLElement) {
  const layer = root.previousElementSibling;
  return [...(layer?.querySelectorAll('rect') ?? [])].map((frame) => {
    const value = (name: string) => Number(frame.getAttribute(name));
    if (value('opacity') === 0) return null;
    return { left: value('x') + LAYER.left, top: value('y') + LAYER.top, width: value('width'), height: value('height') };
  });
}

/** Checks a rectangle, side by side, to a hundredth of a pixel. */
function expectRect(rect: Rect | null | undefined, expected: Rect, what: string) {
  expect(rect, what).toBeTruthy();
  for (const side of ['left', 'top', 'width', 'height'] as const) expect(rect![side], `${what}: ${side}`).toBeCloseTo(expected[side], 2);
}

describe('flipWindow', () => {
  // jsdom has neither.
  beforeEach(() => void vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }));
  beforeEach(() => void vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query })));
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const instance of started.splice(0)) instance.destroy();
    document.body.innerHTML = '';
  });

  it('S-flip-window: the module meets the FlipEffect contract: setProgress, open and close, besides destroy', () => {
    expectTypeOf(flipWindow).toMatchTypeOf<FlipEffect<FlipWindowOptions>>();
    expectTypeOf(flipWindow).toMatchTypeOf<Effect<FlipWindowOptions>>();

    const { root, first } = createPage();
    const instance = flipWindow(root, { from: () => first });

    expect(instance).toEqual({
      destroy: expect.any(Function),
      setProgress: expect.any(Function),
      open: expect.any(Function),
      close: expect.any(Function),
    });
  });

  it('S-flip-window: data-state is closed at progress 0, moving between 0 and 1, and open at 1', () => {
    const { root, first } = createPage();
    const { setProgress } = flipWindow(root, { from: () => first });
    const stateAt = (progress: number) => {
      setProgress(progress);
      return root.dataset.state;
    };

    expect(root.dataset.state).toBe('closed');
    expect([0.001, 0.5, 0.999, 1, 0.999, 0.001, 0, 1, 0].map(stateAt)).toEqual([
      'moving', 'moving', 'moving', 'open', 'moving', 'moving', 'closed', 'open', 'closed',
    ]);
  });

  it('S-flip-window: setProgress sets a value outside 0 to 1 to the limit, and ignores what is not a number', () => {
    const { root, first } = createPage();
    const { setProgress } = flipWindow(root, { from: () => first });
    const stateAt = (progress: unknown) => {
      setProgress(progress as number);
      return root.dataset.state;
    };

    expect([1.5, 0.5, -0.5, Infinity, 0.5, -Infinity].map(stateAt)).toEqual(['open', 'moving', 'closed', 'open', 'moving', 'closed']);
    const notNumbers = [NaN, undefined, null, '0.5', '1'];
    for (const [progress, state] of [[0, 'closed'], [0.5, 'moving'], [1, 'open']] as const) {
      setProgress(progress);
      expect(notNumbers.map(stateAt)).toEqual(notNumbers.map(() => state));
    }
  });

  it("S-flip-window: the root's opacity goes from 0 to 1 between progress 0 and 0.08, and the visible radius from the origin's to the root's", () => {
    const { root, instance } = start();
    const at = (progress: number) => {
      instance.setProgress(progress);
      return seen(root);
    };

    for (const [progress, opacity] of [[0.001, 0.0125], [0.02, 0.25], [0.04, 0.5], [0.079, 0.9875], [0.08, 1], [0.5, 1], [1, 1], [0.02, 0.25], [0, 0]]) {
      expect(at(progress).opacity, `opacity at ${progress}`).toBeCloseTo(opacity, 4);
    }
    // With the default curve, 0.25 is a sixteenth of the way, and 0.5, half.
    for (const [progress, radius] of [[0.001, 4], [0.25, 4.5], [0.5, 8], [0.75, 11.5], [0.999, 12]]) {
      expect(at(progress).radius, `radius at ${progress}`).toBeCloseTo(radius, 2);
    }
  });

  it('NOTES: visible radius: the one of the top left corner, also as a percentage of the width', () => {
    const { root, first, instance } = start();
    root.style.borderRadius = '30px 1px 2px 3px';
    first.style.borderRadius = '25% 1px 2px 3px';
    instance.setProgress(0.001);
    expect(seen(root).radius).toBeCloseTo(30, 2);
    instance.setProgress(0);
    first.style.borderRadius = '10% 1px 2px 3px';
    instance.setProgress(0.5);
    expect(seen(root).radius).toBeCloseTo((12 + 30) / 2, 2);
  });

  it('NOTES: when a movement starts: when the progress leaves 0 or 1, not when either is repeated nor on the way', () => {
    const from = vi.fn(() => document.querySelector<HTMLElement>('#first'));
    const { instance, layoutRect } = start({ from });
    const measured = (isLayer: boolean) => layoutRect.mock.calls.filter(([el]) => el instanceof SVGElement === isLayer).length;
    /** How many times it asks for the origin, and measures one of the two windows, along some values. */
    const askedAlong = (...values: number[]) => {
      from.mockClear();
      layoutRect.mockClear();
      for (const value of values) instance.setProgress(value);
      return [from.mock.calls.length, measured(false)];
    };

    expect(askedAlong(0, 0)).toEqual([0, 0]);
    expect(askedAlong(0.1, 0.5, 0.5, 1)).toEqual([1, 2]);
    expect(askedAlong(1, 2)).toEqual([0, 0]);
    expect(askedAlong(0.9, 0)).toEqual([1, 2]);

    // The layer of the trail, once per movement too.
    const layerMeasuredAlong = (...values: number[]) => {
      askedAlong(...values);
      return measured(true);
    };
    expect([layerMeasuredAlong(0, 0), layerMeasuredAlong(0.1, 0.5, 0.5, 1), layerMeasuredAlong(1, 2)]).toEqual([0, 1, 0]);
  });

  it('S-flip-window: at progress 1 there is no transform, clip-path nor opacity put by the effect', () => {
    const { root, instance } = start();
    const written = () => ['transform', 'clip-path', 'opacity'].map((property) => root.style.getPropertyValue(property));

    // Halfway, and straight from 0.
    for (const before of [0.5, 0.02, 0]) {
      instance.setProgress(before);
      expect(written()[2], `opacity at ${before}`).not.toBe('');
      instance.setProgress(1);
      expect(written(), `from ${before}`).toEqual(['', '', '']);
    }
  });

  it('S-flip-window: the origin has data-flip-out from progress 0.08 and not below; if `from` gives another one on the next movement, the first one does not keep it', () => {
    let current: 'first' | 'second' | null = 'first';
    const page = start({ from: () => current && page[current] });
    const { first, second, instance } = page;
    /** The value of the attribute in the two small windows, at a progress. */
    const outAt = (progress: number) => {
      instance.setProgress(progress);
      return [first, second].map((el) => el.getAttribute('data-flip-out'));
    };
    const [NONE, FIRST, SECOND] = [[null, null], ['', null], [null, '']];

    expect([0.079, 0.08, 0.5, 1, 0.08, 0.079, 0].map(outAt)).toEqual([NONE, FIRST, FIRST, FIRST, FIRST, NONE, NONE]);
    expect(outAt(1)).toEqual(FIRST);

    // The window goes back to another small one, and comes out of it afterwards.
    current = 'second';
    expect([0.5, 0.079, 0, 0.08].map(outAt)).toEqual([SECOND, NONE, NONE, SECOND]);

    // And nowhere to go back to.
    instance.setProgress(1);
    current = null;
    expect(outAt(0.5)).toEqual(NONE);
  });

  it('S-flip-window: each frame of the trail is where the window would be at the progress − 0.0625 × n, and is not seen if that is less than 0', () => {
    const { root, instance } = start();
    /** The window at some shares of the way, from the first small one to the root. */
    const at = (share: number): Rect => ({ left: 40 + 560 * share, top: 300 - 200 * share, width: 120 + 480 * share, height: 200 + 200 * share });

    // With the default curve the share is 4 × progress³ up to the middle.
    instance.setProgress(0.5);
    const trail = trailOf(root);
    expect(trail).toHaveLength(7);
    trail.forEach((frame, i) => expectRect(frame, at(4 * (0.5 - 0.0625 * (i + 1)) ** 3), `frame ${i + 1} at 0.5`));
    // From the middle on it is 1 − 4 × (1 − progress)³.
    instance.setProgress(0.875);
    trailOf(root).slice(0, 6).forEach((frame, i) => expectRect(frame, at(1 - 4 * (0.125 + 0.0625 * (i + 1)) ** 3), `frame ${i + 1} at 0.875`));

    // At 0.1875 the third one is just in the origin.
    instance.setProgress(0.1875);
    expect(trailOf(root).map((frame) => frame !== null)).toEqual([true, true, true, false, false, false, false]);
    expectRect(trailOf(root)[2], at(0), 'frame 3 at 0.1875');
    instance.setProgress(0.06);
    expect(trailOf(root).filter((frame) => frame !== null)).toEqual([]);
  });

  it("S-flip-window: the opacity of each frame of the trail is the one of the spec's formula; at progress 0 and 1 none is seen", () => {
    const { root, instance } = start();
    const at = (progress: number) => {
      instance.setProgress(progress);
      return [...root.previousElementSibling!.querySelectorAll('rect')].map((frame) => Number(frame.getAttribute('opacity')));
    };
    const expectOpacities = (progress: number, expected: number[]) => {
      at(progress).forEach((opacity, i) => expect(opacity, `frame ${i + 1} at ${progress}`).toBeCloseTo(expected[i], 4));
    };

    // From the middle of the way, all at their most: 2.6 × sin(π × e) is over 1.
    expectOpacities(0.5, [0.95, 0.84, 0.73, 0.62, 0.51, 0.4, 0.29]);
    // At 0.2, e is 0.032 and the sine takes them to 0.260940; at 0.9, e is 0.996 and it takes them to 0.032671.
    expectOpacities(0.2, [0.95 * 0.260940, 0.84 * 0.260940, 0.73 * 0.260940, 0, 0, 0, 0]);
    expectOpacities(0.9, [0.95, 0.84, 0.73, 0.62, 0.51, 0.4, 0.29].map((opacity) => opacity * 0.032671));

    for (const before of [0.5, 0.9]) {
      for (const end of [1, 0]) {
        at(before);
        expect(at(end), `from ${before} to ${end}`).toEqual([0, 0, 0, 0, 0, 0, 0]);
      }
    }
  });

  it('S-flip-window: with 0 frames the layer is not added', () => {
    expect(start().root.parentElement!.querySelectorAll('svg')).toHaveLength(1);
    const { root, instance } = start({ trailCount: 0 });
    for (const progress of [0, 0.5, 1]) {
      instance.setProgress(progress);
      expect(root.parentElement!.querySelectorAll('svg'), `at ${progress}`).toHaveLength(0);
    }
    // The window moves all the same.
    instance.setProgress(0.5);
    expect(root.style.transform).not.toBe('');
  });

  it('NOTES: order of the layer: with the z-index of the root, if it applies to it, and fixed if the root is', () => {
    const { root, instance } = start();
    const parent = root.parentElement!;
    /** How the layer is stacked in a movement that starts with some styles in the root and its container. */
    const stackedWith = (rootCss: string, parentCss = '') => {
      instance.setProgress(1);
      root.style.cssText = rootCss;
      parent.style.cssText = parentCss;
      instance.setProgress(0.5);
      const { position, zIndex } = (root.previousElementSibling as SVGElement).style;
      return [position, zIndex || 'auto'];
    };

    expect(stackedWith('position: fixed; z-index: 3')).toEqual(['fixed', '3']);
    expect(stackedWith('position: relative; z-index: 2')).toEqual(['absolute', '2']);
    // It keeps nothing of the movement before.
    expect(stackedWith('')).toEqual(['absolute', 'auto']);
    // A root that is not positioned has no z-index, unless its container is a grid or a flex one.
    expect(stackedWith('z-index: 3')).toEqual(['absolute', 'auto']);
    expect(stackedWith('z-index: 3', 'display: grid')).toEqual(['absolute', '3']);
    expect(stackedWith('z-index: 3', 'display: inline-flex')).toEqual(['absolute', '3']);
  });

  it('S-flip-window: with the same progress, going up or down, the styles and the trail are the same', () => {
    const { root, first, instance } = start();
    /** What is seen of the root, the origin and the trail. */
    const look = () => ({
      state: root.dataset.state,
      isOut: first.hasAttribute('data-flip-out'),
      styles: Object.fromEntries([...root.style].map((name) => [name, root.style.getPropertyValue(name)])),
      trail: trailOf(root),
      opacities: [...root.previousElementSibling!.querySelectorAll('rect')].map((frame) => frame.getAttribute('opacity')),
    });
    const steps = [0, 0.001, 0.05, 0.08, 0.25, 0.5, 0.75, 0.999, 1];
    const walk = (values: number[]) => values.map((progress) => {
      instance.setProgress(progress);
      return look();
    });

    // The first one, as it starts.
    const up = [look(), ...walk(steps.slice(1))];
    expect(new Set(up.map((seenThen) => JSON.stringify(seenThen))).size).toBe(steps.length);
    const down = walk(steps.toReversed()).reverse();
    steps.forEach((progress, i) => expect(down[i], `at ${progress}`).toEqual(up[i]));
  });

  it('S-flip-window: the effect adds, copies or moves no element of the page, except its layer of the trail', () => {
    const page = createPage();
    const before = [...document.body.querySelectorAll('*')];
    const parents = before.map((el) => el.parentElement);
    const texts = document.body.textContent;
    const instance = flipWindow(page.root, { from: () => page.first, deps: { layoutRect: (el) => LAYOUT[el.id] ?? LAYER } });

    for (const progress of [0, 0.05, 0.5, 1, 0.5, 0]) {
      instance.setProgress(progress);
      // The same elements, in the same order, each in its place, and one layer more.
      const layers = document.querySelectorAll('svg');
      expect(layers).toHaveLength(1);
      const own = new Set([layers[0], ...layers[0].querySelectorAll('*')]);
      const now = [...document.body.querySelectorAll('*')].filter((el) => !own.has(el as SVGElement));
      expect(now.length).toBe(before.length);
      now.forEach((el, i) => {
        expect(el).toBe(before[i]);
        expect(el.parentElement).toBe(parents[i]);
      });
      expect(document.body.textContent).toBe(texts);
    }
  });

  it('S-flip-window: onOpened and onClosed are called once each time 1 or 0 is reached, with the attributes up to date, and not for repeated values', () => {
    const atStart = vi.fn();
    start({ onOpened: atStart, onClosed: atStart });
    expect(atStart).not.toHaveBeenCalled();

    const calls: unknown[][] = [];
    const tell = (name: string) => () => calls.push([name, page.root.dataset.state, page.first.hasAttribute('data-flip-out')]);
    const page = start({ onOpened: tell('opened'), onClosed: tell('closed') });
    const calledAlong = (...values: number[]) => {
      calls.length = 0;
      for (const value of values) page.instance.setProgress(value);
      return [...calls];
    };
    const [OPENED, CLOSED] = [['opened', 'open', true], ['closed', 'closed', false]];

    expect(calledAlong(0, 0.5, 0)).toEqual([CLOSED]);
    expect(calledAlong(0, 0.5, 0.999)).toEqual([]);
    expect(calledAlong(1, 1, 2)).toEqual([OPENED]);
    expect(calledAlong(0.5, 1)).toEqual([OPENED]);
    expect(calledAlong(0, 0, -1)).toEqual([CLOSED]);
    expect(calledAlong(1, 0)).toEqual([OPENED, CLOSED]);
  });

  it('S-flip-window: called halfway, open() and close() go on from where the window is and take their share of the time', () => {
    /** The state, the opacity and the transform of a window: where it is. */
    const lookOf = ({ dataset, style }: HTMLElement) => [dataset.state, style.opacity, style.transform];
    const [at30, at60, at75, at5] = [0.3, 0.6, 0.75, 0.05].map((progress) => {
      const { root, instance } = start();
      instance.setProgress(progress);
      return lookOf(root);
    });
    const onOpened = vi.fn();
    const onClosed = vi.fn();
    const { root, instance } = start({ onOpened, onClosed });
    const look = () => lookOf(root);
    /** Takes the animation under way to a time, in seconds. */
    const goTo = (seconds: number) => runs()[0].time(seconds);

    // The whole way, at a constant pace.
    instance.open();
    expect(runs().map((run) => run.duration())).toEqual([0.5]);
    goTo(0.15);
    expect(look()).toEqual(at30);
    goTo(0.3);
    expect(look()).toEqual(at60);

    // Back from 0.6: no jump, and 0.6 of the time.
    instance.close();
    expect(look()).toEqual(at60);
    expect(runs()).toHaveLength(1);
    expect(runs()[0].duration()).toBeCloseTo(0.3, 6);
    goTo(0.15);
    expect(look()).toEqual(at30);

    // And forth again.
    instance.open();
    expect(look()).toEqual(at30);
    expect(runs()).toHaveLength(1);
    expect(runs()[0].duration()).toBeCloseTo(0.35, 6);
    goTo(0.225);
    expect(look()).toEqual(at75);
    expect([onOpened.mock.calls.length, onClosed.mock.calls.length]).toEqual([0, 0]);
    goTo(0.35);
    expect([root.dataset.state, onOpened.mock.calls.length]).toEqual(['open', 1]);

    // In its place, open() does nothing.
    instance.open();
    expect(runs()).toEqual([]);

    instance.close();
    expect(runs()[0].duration()).toBe(0.5);
    goTo(0.475);
    expect(look()).toEqual(at5);
    goTo(0.5);
    expect([root.dataset.state, onClosed.mock.calls.length]).toEqual(['closed', 1]);
    instance.close();
    expect(runs()).toEqual([]);
    expect([onOpened.mock.calls.length, onClosed.mock.calls.length]).toEqual([1, 1]);

    // From where setProgress left it, too: as the scroll does.
    for (const [order, duration] of [['close', 0.3], ['open', 0.2]] as const) {
      const other = start();
      other.instance.setProgress(0.6);
      other.instance[order]();
      expect(lookOf(other.root), order).toEqual(at60);
      const [run] = runs();
      expect(run.duration(), order).toBeCloseTo(duration, 6);
      run.time(duration);
      expect(other.root.dataset.state, order).toBe(order === 'open' ? 'open' : 'closed');
    }
  });

  it('NOTES: the same order again: it changes nothing on the way, and an open() that has not left yet is just called off', () => {
    const from = vi.fn(() => document.querySelector<HTMLElement>('#first'));
    const onClosed = vi.fn();
    const { root, instance } = start({ from, onClosed });
    for (const order of ['open', 'close'] as const) {
      instance[order]();
      const [run] = runs();
      run.time(0.2);
      const asked = from.mock.calls.length;
      instance[order]();
      expect(runs(), order).toEqual([run]);
      expect(from, order).toHaveBeenCalledTimes(asked);
      run.time(0.5);
    }
    expect(onClosed).toHaveBeenCalledTimes(1);

    instance.open();
    instance.close();
    expect(runs()).toEqual([]);
    expect(root.dataset.state).toBe('closed');
    // It has not reached 0 from a higher value: the page can see it in data-state.
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('NOTES: an order from a notice: the page can close the window as soon as it is open, and the other way round', () => {
    const states: unknown[] = [];
    let turns = 0;
    const { root, instance }: ReturnType<typeof start> = start({
      onOpened: () => { states.push(root.dataset.state); instance.close(); },
      onClosed: () => { states.push(root.dataset.state); if (++turns < 2) instance.open(); },
    });
    instance.open();
    for (let i = 0; i < 4; i++) {
      expect(runs(), `movement ${i + 1}`).toHaveLength(1);
      runs()[0].time(0.5);
    }
    expect(runs()).toEqual([]);
    expect(states).toEqual(['open', 'closed', 'open', 'closed']);
  });

  it('S-flip-window: setProgress during an animation stops it, and its value stands', () => {
    const onOpened = vi.fn();
    const onClosed = vi.fn();
    const { root, instance } = start({ onOpened, onClosed });
    const opacity = () => Number(root.style.opacity);

    // Another value, the one it had at that moment, and one that is not a number, which is ignored.
    for (const [value, expected] of [[0.02, 0.25], [0.04, 0.5]]) {
      instance.open();
      const [run] = runs();
      run.time(0.02);
      expect(opacity()).toBe(0.5);
      instance.setProgress(NaN);
      expect(runs()).toHaveLength(1);
      instance.setProgress(value);
      expect(runs(), `after ${value}`).toEqual([]);
      expect(opacity(), `after ${value}`).toBe(expected);
      instance.setProgress(0);
    }

    // The ends too: a close() that has not moved yet, stopped in its place.
    instance.setProgress(1);
    instance.close();
    instance.setProgress(1);
    expect(runs()).toEqual([]);
    expect([root.dataset.state, onOpened.mock.calls.length, onClosed.mock.calls.length]).toEqual(['open', 1, 2]);
  });

  it('NOTES: an order from a notice: also if setProgress brought it there, and also a setProgress', () => {
    const closing: ReturnType<typeof start> = start({ onOpened: () => closing.instance.close() });
    closing.instance.setProgress(1);
    expect(runs()).toHaveLength(1);
    runs()[0].time(0.5);
    expect(closing.root.dataset.state).toBe('closed');

    const placing: ReturnType<typeof start> = start({ onOpened: () => placing.instance.setProgress(0.5) });
    placing.instance.open();
    runs()[0].time(0.5);
    expect(runs()).toEqual([]);
    expect(placing.root.dataset.state).toBe('moving');
  });

  it("S-flip-window: the default values are the ones of the spec's table, and all of them can be changed", () => {
    /** What a few options change: the time, the place at a quarter of the progress, and the frames with their color. */
    const looksOf = (options: Partial<FlipWindowOptions>) => {
      const { root, instance } = start(options);
      instance.open();
      const [run] = runs();
      const duration = run.duration();
      instance.setProgress(0.25);
      const frames = [...root.previousElementSibling!.querySelectorAll('rect')];
      return { duration, scale: Number(/scale\((.+?)\)/.exec(root.style.transform)![1]), frames: frames.length, colors: [...new Set(frames.map((frame) => frame.getAttribute('stroke')))] };
    };
    // The small window is taller than the root: half its height at 0, all of it at 1.
    const scaleAt = (share: number) => 0.5 + 0.5 * share;

    const defaults = looksOf({});
    expect(defaults).toEqual({ duration: 0.5, scale: expect.closeTo(scaleAt(0.0625), 5), frames: 7, colors: ['#a3e635'] });
    expect(looksOf({ ease: 'none', durationMs: 1200, trailCount: 3, trailColor: 'red' })).toEqual({
      duration: 1.2, scale: expect.closeTo(scaleAt(0.25), 5), frames: 3, colors: ['red'],
    });
    // The two notices, by default none, are in their own test.
    expect(() => start().instance.setProgress(1)).not.toThrow();
  });

  it('NOTES: no time: with a duration of 0 or less open() and close() arrive at once', () => {
    for (const durationMs of [0, -100, NaN]) {
      const onOpened = vi.fn();
      const onClosed = vi.fn();
      const { root, instance } = start({ durationMs, onOpened, onClosed });
      instance.open();
      expect([root.dataset.state, onOpened.mock.calls.length], String(durationMs)).toEqual(['open', 1]);
      instance.close();
      expect([root.dataset.state, onClosed.mock.calls.length], String(durationMs)).toEqual(['closed', 1]);
      expect(runs(), String(durationMs)).toEqual([]);
    }
  });

  it('NOTES: number of frames: from the tenth on they are not seen, and a number that is not one or more adds no layer', () => {
    const { root, instance } = start({ trailCount: 12 });
    instance.setProgress(0.875);
    const opacities = [...root.previousElementSibling!.querySelectorAll('rect')].map((frame) => Number(frame.getAttribute('opacity')));
    expect(opacities).toHaveLength(12);
    expect(opacities.map((opacity) => opacity > 0)).toEqual([...Array(9).fill(true), false, false, false]);
    expect(Math.min(...opacities)).toBe(0);

    for (const trailCount of [-1, NaN, 0.5]) {
      expect(start({ trailCount }).root.parentElement!.querySelectorAll('svg'), String(trailCount)).toHaveLength(0);
    }
  });

  it('NOTES: unknown curve: a name that GSAP does not know is the default one', () => {
    const transformWith = (ease?: string) => {
      const { root, instance } = start({ ease });
      instance.setProgress(0.25);
      return root.style.transform;
    };
    expect(transformWith('bogus')).toBe(transformWith());
    expect(transformWith('none')).not.toBe(transformWith());
  });

  it('S-flip-window: during the movement nothing is measured, and only the transform, the clip-path and the opacity of the root and the layer of the trail change', async () => {
    const { root, instance, layoutRect } = start();
    /** Everything the page can be measured with. */
    const measures = [
      layoutRect,
      vi.spyOn(window, 'getComputedStyle'),
      vi.spyOn(Element.prototype, 'getBoundingClientRect'),
      vi.spyOn(Element.prototype, 'getClientRects'),
      ...(['offsetWidth', 'offsetHeight', 'offsetLeft', 'offsetTop', 'offsetParent'] as const).map((name) => vi.spyOn(HTMLElement.prototype, name, 'get')),
      ...(['clientWidth', 'clientHeight', 'scrollTop', 'scrollLeft'] as const).map((name) => vi.spyOn(Element.prototype, name, 'get')),
    ];
    const layer = root.previousElementSibling!;
    /** The styles of the root that are not the three that move it. */
    const otherStyles = () => [...root.style].filter((name) => !['transform', 'clip-path', 'opacity'].includes(name)).map((name) => [name, root.style.getPropertyValue(name)]);

    const movements: [string, () => void, () => void][] = [
      ['with setProgress', () => instance.setProgress(0.1), () => [0.2, 0.5, 0.9, 0.3].forEach((value) => instance.setProgress(value))],
      ['with open()', () => { instance.setProgress(0); instance.open(); runs()[0].time(0.05); }, () => [0.1, 0.3, 0.49].forEach((time) => runs()[0].time(time))],
      ['with close()', () => { instance.setProgress(1); instance.close(); runs()[0].time(0.05); }, () => [0.1, 0.3, 0.45].forEach((time) => runs()[0].time(time))],
      // It knows the way already.
      ['with open() halfway', () => { instance.setProgress(1); instance.close(); runs()[0].time(0.25); }, () => { instance.open(); [0.1, 0.2].forEach((time) => runs()[0].time(time)); }],
    ];
    for (const [name, begin, move] of movements) {
      begin();
      const styles = otherStyles();
      const changes: MutationRecord[] = [];
      const observer = new MutationObserver((records) => changes.push(...records));
      for (const measure of measures) measure.mockClear();
      observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      move();
      expect(measures.map((measure) => measure.mock.calls.length), name).toEqual(measures.map(() => 0));
      changes.push(...observer.takeRecords());
      observer.disconnect();
      expect(changes.length, name).toBeGreaterThan(0);
      const changed = changes.filter(({ target }) => !layer.contains(target)).map(({ target, attributeName }) => [target, attributeName]);
      expect(changed.filter(([target, attribute]) => target !== root || attribute !== 'style'), name).toEqual([]);
      expect(otherStyles(), name).toEqual(styles);
    }

    // An open() that is called off before it leaves.
    instance.setProgress(0);
    instance.open();
    for (const measure of measures) measure.mockClear();
    instance.close();
    expect(measures.map((measure) => measure.mock.calls.length), 'called off').toEqual(measures.map(() => 0));
  });

  it('NOTES: setProgress without an origin: the window fades in its place with the progress, without a trail', () => {
    const rects: Record<string, Rect | null> = {
      none: null,
      'not painted': null,
      'without width': { left: 40, top: 300, width: 0, height: 200 },
      'without height': { left: 40, top: 300, width: 120, height: 0 },
    };
    for (const [name, rect] of Object.entries(rects)) {
      const layoutRect = (target: Element) => (target.id === 'first' ? rect : target.id === 'root' ? LAYOUT.root : LAYER);
      const page: ReturnType<typeof start> = start({ from: () => (name === 'none' ? null : page.first) }, { layoutRect });
      const { root, instance } = page;
      const look = () => [root.style.opacity, root.style.transform, root.style.clipPath, trailOf(root).filter(Boolean).length];
      for (const value of [0.4, 0.05, 0.9]) {
        instance.setProgress(value);
        expect(look(), `${name}, at ${value}`).toEqual([String(value), '', '', 0]);
        expect(page.first.hasAttribute('data-flip-out'), `${name}, at ${value}`).toBe(name !== 'none' && value >= 0.08);
      }
      instance.setProgress(1);
      expect([root.dataset.state, root.getAttribute('style') || null], name).toEqual(['open', null]);
    }

    // And if it had one in the movement before.
    let origin: HTMLElement | null = null;
    const { root, first, instance } = start({ from: () => origin });
    origin = first;
    instance.setProgress(0.5);
    expect(root.style.transform).toContain('scale');
    instance.setProgress(1);
    origin = null;
    instance.setProgress(0.4);
    expect([root.style.opacity, root.style.transform, root.style.clipPath, trailOf(root).filter(Boolean).length]).toEqual(['0.4', '', '', 0]);
    expect(first.hasAttribute('data-flip-out')).toBe(false);
  });

  it('NOTES: fades of open() and close(): without an origin on the screen, in its place, without a trail and in 150 ms or their share', () => {
    const rects: Record<string, Rect | null> = {
      none: null,
      'not painted': null,
      // Just out of the screen of jsdom, 1024 × 768, at each side.
      above: { left: 40, top: -200, width: 120, height: 200 },
      below: { left: 40, top: 768, width: 120, height: 200 },
      'at the left': { left: -120, top: 300, width: 120, height: 200 },
      'at the right': { left: 1024, top: 300, width: 120, height: 200 },
    };
    for (const [name, rect] of Object.entries(rects)) {
      const layoutRect = (target: Element) => (target.id === 'first' ? rect : target.id === 'root' ? LAYOUT.root : LAYER);
      const page: ReturnType<typeof start> = start({ from: () => (name === 'none' ? null : page.first) }, { layoutRect });
      const { root, instance } = page;
      const look = () => [root.style.opacity, root.style.transform, root.style.clipPath, trailOf(root).filter(Boolean).length];

      instance.open();
      expect(runs()[0].duration(), name).toBeCloseTo(0.15, 6);
      runs()[0].time(0.06);
      expect(look(), name).toEqual(['0.4', '', '', 0]);
      instance.close();
      expect(runs()[0].duration(), name).toBeCloseTo(0.06, 6);
      runs()[0].time(0.03);
      expect(look(), name).toEqual(['0.2', '', '', 0]);
      instance.setProgress(1);
      instance.close();
      expect(runs()[0].duration(), name).toBeCloseTo(0.15, 6);
      runs()[0].time(0.03);
      expect(look(), name).toEqual(['0.8', '', '', 0]);

      // For setProgress, one out of the screen is still a place to come from; and it can take over from a fade.
      if (rect) {
        instance.setProgress(0.4);
        expect(root.style.transform, name).toContain('scale');
        // From there it is on its way, and goes on.
        instance.open();
        expect(runs()[0].duration(), name).toBeCloseTo(0.3, 6);
        runs()[0].time(0.1);
        expect(root.style.transform, name).toContain('scale');
      }
      for (const run of runs()) run.kill();
    }

    // The 150 ms are not a share of the option; but without time there is no fade either.
    const slow = start({ durationMs: 1200, from: () => null });
    slow.instance.open();
    expect(runs()[0].duration()).toBeCloseTo(0.15, 6);
    slow.instance.setProgress(0);
    const atOnce = start({ durationMs: 0, from: () => null });
    atOnce.instance.open();
    expect([runs(), atOnce.root.dataset.state]).toEqual([[], 'open']);

    // With a single pixel of it on the screen, it moves.
    const page = start({}, { layoutRect: (target) => (target.id === 'first' ? { left: 1023, top: 767, width: 120, height: 200 } : target.id === 'root' ? LAYOUT.root : LAYER) });
    page.instance.open();
    expect(runs()[0].duration()).toBe(0.5);
  });

  it('NOTES: hidden origin: a small window that the page hides counts as not painted, unless it is out for an effect', () => {
    const { root, first, instance } = start();
    const transformAt = (value: number) => {
      instance.setProgress(value);
      return root.style.transform;
    };
    document.querySelector('ul')!.style.visibility = 'hidden';
    expect(transformAt(0.5)).toBe('');
    instance.setProgress(0);

    // The page hides the one that is out: on the way back it is still its place.
    document.querySelector('ul')!.style.visibility = '';
    document.body.insertAdjacentHTML('afterbegin', '<style>[data-flip-out], #root[data-state=closed] { visibility: hidden }</style>');
    expect(transformAt(0.5)).toContain('scale');
    instance.setProgress(1);
    expect(getComputedStyle(first).visibility).toBe('hidden');
    expect(transformAt(0.5)).toContain('scale');

    // Out for another effect, which shares it: the same.
    instance.setProgress(0);
    first.setAttribute('data-flip-out', '');
    expect(getComputedStyle(first).visibility).toBe('hidden');
    expect(transformAt(0.5)).toContain('scale');
  });

  it('NOTES: reduced motion: with setProgress the window is closed below 0.5 and open from there, and the notices are called when it changes', () => {
    const onOpened = vi.fn();
    const onClosed = vi.fn();
    const { root, first, instance } = start({ onOpened, onClosed }, { prefersReducedMotion: () => true });
    const at = (progress: number) => {
      instance.setProgress(progress);
      return [root.dataset.state, first.hasAttribute('data-flip-out'), onOpened.mock.calls.length, onClosed.mock.calls.length];
    };
    expect([0.1, 0.499, 0.5, 0.9, 1, 0.5, 0.499, 0].map(at)).toEqual([
      ['closed', false, 0, 0], ['closed', false, 0, 0],
      ['open', true, 1, 0], ['open', true, 1, 0], ['open', true, 1, 0], ['open', true, 1, 0],
      ['closed', false, 1, 1], ['closed', false, 1, 1],
    ]);

    // open() fades, without moving, although there is an origin; and there is no layer.
    instance.open();
    expect(runs()[0].duration()).toBeCloseTo(0.15, 6);
    runs()[0].time(0.06);
    expect([root.style.opacity, root.style.transform, root.style.clipPath]).toEqual(['0.4', '', '']);
    expect(document.querySelector('svg')).toBeNull();
    instance.close();
    expect(runs()[0].duration()).toBeCloseTo(0.06, 6);
    // setProgress takes over, as ever: from a fade halfway to one of the two states.
    instance.setProgress(0.6);
    expect([runs(), root.dataset.state, root.getAttribute('style') || null]).toEqual([[], 'open', null]);

    // It is what the browser says when the effect starts.
    let matches = true;
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches && query === '(prefers-reduced-motion: reduce)', media: query }));
    const page = createPage();
    const reduced = flipWindow(page.root, { from: () => page.first });
    matches = false;
    reduced.setProgress(0.4);
    expect(page.root.dataset.state).toBe('closed');
    const other = createPage();
    const moving = flipWindow(other.root, { from: () => other.first });
    started.push(moving);
    moving.setProgress(0.4);
    expect(other.root.dataset.state).toBe('moving');
  });

  it('NOTES: new sizes: halfway, the window goes to its new place at once, also if only a container changes', () => {
    const { root, first, instance, layoutRect, watched, resize } = start();
    const list = first.closest('ul')!;
    const main = root.parentElement!;
    Object.defineProperty(first, 'offsetParent', { value: list });
    Object.defineProperty(root, 'offsetParent', { value: main });
    const transform = () => root.style.transform;

    const notices: [string, () => void][] = [
      ['window', () => window.dispatchEvent(new Event('resize'))],
      ...([['root', root], ['origin', first], ['container of the origin', list], ['container of the root', main]] as const).map(
        ([name, el]): [string, () => void] => [name, () => resize(el)],
      ),
    ];
    for (const [i, [name, notify]] of notices.entries()) {
      instance.setProgress(0.5);
      const before = transform();
      const state = root.style.opacity;
      // The origin 10 px more to the left each time: halfway, 5.
      layoutRect.mockImplementation((el) => (el === first ? { ...LAYOUT.first, left: 40 - 10 * (i + 1) } : el === root ? LAYOUT.root : LAYER));
      notify();
      expect(transform(), name).not.toBe(before);
      expect(Number(/translate\((.+?)px/.exec(transform())![1]) - Number(/translate\((.+?)px/.exec(before)![1]), name).toBeCloseTo(-5, 6);
      expect([root.dataset.state, root.style.opacity], name).toEqual(['moving', state]);
      expect(watched(), name).toHaveLength(4);
      expect(new Set(watched()), name).toEqual(new Set([root, first, list, main]));
      instance.setProgress(0);
    }

    // The origin is no longer painted, as in a menu that is gone: it fades, and the trail goes too.
    instance.setProgress(0.5);
    layoutRect.mockImplementation((el) => (el === first ? null : el === root ? LAYOUT.root : LAYER));
    resize(list);
    expect([root.style.opacity, root.style.transform, root.style.clipPath, trailOf(root).filter(Boolean)], 'no longer painted').toEqual(['0.5', '', '', []]);
    // And back.
    layoutRect.mockImplementation((el) => (el === first ? LAYOUT.first : el === root ? LAYOUT.root : LAYER));
    resize(list);
    expect([root.style.opacity, root.style.transform], 'painted again').toEqual(['1', expect.stringContaining('scale')]);

    // A fade in its place goes on being one, although there is an origin now.
    instance.setProgress(0);
    layoutRect.mockImplementation((el) => (el === first ? null : el === root ? LAYOUT.root : LAYER));
    instance.open();
    runs()[0].time(0.06);
    layoutRect.mockImplementation((el) => (el === first ? LAYOUT.first : el === root ? LAYOUT.root : LAYER));
    window.dispatchEvent(new Event('resize'));
    resize(root);
    expect([root.style.opacity, root.style.transform], 'fading').toEqual(['0.4', '']);
    instance.setProgress(0);

    // setProgress takes over from a fade, with an origin that was not there: it is watched from then on.
    let origin: HTMLElement | null = null;
    const late = start({ from: () => origin });
    late.instance.open();
    runs()[0].time(0.06);
    expect(late.watched()).not.toContain(late.first);
    origin = late.first;
    late.instance.setProgress(0.5);
    expect(late.watched()).toContain(late.first);
    expect(new Set(late.watched()).size, 'once each').toBe(late.watched().length);
    late.instance.setProgress(0);

    // The same small window, painted when it was not at the start: only now does it have a container.
    for (const paintedBy of ['setProgress after a fade', 'a new size'] as const) {
      const hidden = start();
      const container = hidden.first.closest('ul')!;
      const paint = (rect: Rect | null) => {
        Object.defineProperty(hidden.first, 'offsetParent', { value: rect && container, configurable: true });
        hidden.layoutRect.mockImplementation((el) => (el === hidden.first ? rect : el === hidden.root ? LAYOUT.root : LAYER));
      };
      paint(null);
      if (paintedBy === 'a new size') hidden.instance.setProgress(0.4);
      else {
        hidden.instance.open();
        runs()[0].time(0.06);
      }
      expect(hidden.watched(), paintedBy).not.toContain(container);
      paint(LAYOUT.first);
      if (paintedBy === 'a new size') hidden.resize(hidden.first);
      else hidden.instance.setProgress(0.5);
      expect(hidden.root.style.transform, paintedBy).toContain('scale');
      expect(hidden.watched(), paintedBy).toContain(container);
      hidden.instance.setProgress(0);
    }

    // What goes on being watched is not started again: the first report of an observer is not a change.
    const onSizeChange = vi.fn(() => () => {});
    const steady = start({}, { onSizeChange });
    steady.instance.setProgress(0.5);
    onSizeChange.mockClear();
    window.dispatchEvent(new Event('resize'));
    expect(onSizeChange).not.toHaveBeenCalled();
    steady.instance.setProgress(0);

    // During an animation too, which goes on; and it does not ask again for the origin.
    const from = vi.fn(() => document.querySelector<HTMLElement>('#first'));
    const other = start({ from });
    other.instance.open();
    runs()[0].time(0.25);
    const old = other.root.style.transform;
    other.layoutRect.mockImplementation((el) => (el.id === 'first' ? { ...LAYOUT.first, left: 0 } : el.id === 'root' ? LAYOUT.root : LAYER));
    window.dispatchEvent(new Event('resize'));
    expect(other.root.style.transform).not.toBe(old);
    expect(from).toHaveBeenCalledTimes(1);
    expect(runs()).toHaveLength(1);
    runs()[0].time(0.5);
    expect(other.root.dataset.state).toBe('open');
  });

  it('NOTES: new sizes in its place: at 0 and at 1 nothing is watched nor measured', () => {
    const { root, instance, layoutRect, watched } = start();
    const nothing = (what: string) => {
      layoutRect.mockClear();
      const styles = root.style.cssText;
      window.dispatchEvent(new Event('resize'));
      expect(watched(), what).toEqual([]);
      expect(layoutRect, what).not.toHaveBeenCalled();
      expect(root.style.cssText, what).toBe(styles);
    };
    nothing('at the start');
    for (const end of [1, 0]) {
      instance.setProgress(0.5);
      expect(watched().length, `towards ${end}`).toBeGreaterThan(0);
      instance.setProgress(end);
      nothing(`setProgress(${end})`);
    }
    for (const order of ['open', 'close'] as const) {
      instance[order]();
      runs()[0].time(0.5);
      nothing(`${order}()`);
    }
  });

  it('NOTES: closing towards another place: from halfway there is no jump, and it ends in the place the origin has now', () => {
    const { root, first, second, instance, layoutRect, watched, setFrom } = startFrom();
    /** What is seen of the root on the screen: its top left corner and its size, back from the styles written on it. */
    const seenRect = (page: { x: number; y: number } = { x: 0, y: 0 }): Rect => {
      const [x, y, scale] = /translate\((.+?)px, (.+?)px\) scale\((.+?)\)/.exec(root.style.transform)!.slice(1).map(Number);
      const [top, side = top, bottom = top] = /inset\((.+?) round/.exec(root.style.clipPath)![1].split(' ').map(parseFloat);
      // jsdom scales from the centre, as the browser: 300, 200.
      return {
        left: 600 - page.x + x + (1 - scale) * 300 + side * scale,
        top: 100 - page.y + y + (1 - scale) * 200,
        width: (600 - 2 * side) * scale,
        height: (400 - bottom) * scale,
      };
    };
    /** The page after scrolling 30 px down, with the first small window moved apart from that. */
    const scrolled = (moved: number) => (el: Element) => {
      const { left, top, width, height } = el === first ? { ...LAYOUT.first, top: LAYOUT.first.top + moved } : el === second ? LAYOUT.second : el === root ? LAYOUT.root : LAYER;
      return { left, top: top - 30, width, height };
    };
    const halfway: Rect = { left: 320, top: 200, width: 360, height: 300 };
    const shifted = (rect: Rect, dy: number): Rect => ({ ...rect, top: rect.top + dy });

    // The whole page has scrolled: the way back is the way there.
    instance.setProgress(0.5);
    layoutRect.mockImplementation(scrolled(0));
    instance.close();
    runs()[0].time(0);
    expectRect(seenRect({ x: 0, y: 30 }), shifted(halfway, -30), 'scrolled, at once');
    runs()[0].time(0.125);
    // At 0.25 it is at a sixteenth of the way.
    expectRect(seenRect({ x: 0, y: 30 }), { left: 75, top: 287.5 - 30, width: 150, height: 212.5 }, 'scrolled, at 0.25');

    // The small window has moved 80 px down in the page: from where it was to there, in a straight line.
    instance.setProgress(0);
    layoutRect.mockImplementation((el) => (el === root ? LAYOUT.root : el === first ? LAYOUT.first : LAYER));
    instance.setProgress(0.5);
    layoutRect.mockImplementation(scrolled(80));
    instance.close();
    runs()[0].time(0.0001);
    expect(seenRect({ x: 0, y: 30 }).top).toBeCloseTo(170, 0);
    runs()[0].time(0.125);
    // An eighth of what is left of it.
    expectRect(seenRect({ x: 0, y: 30 }), { left: 40 + 280 / 8, top: 350 + (170 - 350) / 8, width: 120 + 240 / 8, height: 200 + 100 / 8 }, 'moved, at 0.25');

    // Open again from there, without a jump, to the root's place; and close to another small window.
    instance.open();
    runs()[0].time(0.0001);
    expect(seenRect({ x: 0, y: 30 }).top).toBeCloseTo(327.5, 0);
    runs()[0].time(0.3749);
    expect(seenRect({ x: 0, y: 30 }).top).toBeCloseTo(70, 0);
    instance.setProgress(0.5);
    const before = seenRect({ x: 0, y: 30 });
    setFrom('second');
    instance.close();
    runs()[0].time(0.0001);
    expect(seenRect({ x: 0, y: 30 }).left).toBeCloseTo(before.left, 0);
    expect([first, second].map((el) => el.hasAttribute('data-flip-out'))).toEqual([false, true]);
    expect(watched().includes(second) && !watched().includes(first)).toBe(true);
    runs()[0].time(0.249);
    expect(seenRect({ x: 0, y: 30 }).left).toBeCloseTo(200, 0);
    expect(seenRect({ x: 0, y: 30 }).width).toBeCloseTo(300, 0);
    instance.setProgress(0);

    // setProgress gives its value the place of the formula: along the other way it would not get to the root's place.
    const turned = start();
    turned.instance.setProgress(0.5);
    turned.layoutRect.mockImplementation((el) => (el === turned.first ? { ...LAYOUT.first, top: 380 } : el === turned.root ? LAYOUT.root : LAYER));
    turned.instance.close();
    runs()[0].time(0.125);
    const looks = [0.3, 0.99].map((value) => {
      turned.instance.setProgress(value);
      return [turned.root.style.transform, turned.root.style.clipPath, trailOf(turned.root)];
    });
    turned.instance.setProgress(0);
    const formula = start({}, { layoutRect: (el) => (el.id === 'first' ? { ...LAYOUT.first, top: 380 } : el.id === 'root' ? LAYOUT.root : LAYER) });
    for (const [i, value] of [0.3, 0.99].entries()) {
      formula.instance.setProgress(value);
      expect(looks[i], `setProgress(${value})`).toEqual([formula.root.style.transform, formula.root.style.clipPath, trailOf(formula.root)]);
    }

    // A curve can be still at 0, or already at 1, halfway: then it is in one of the two places.
    gsap.registerEase('steps past the end', (progress: number) => (progress < 0.3 ? 0 : progress < 0.7 ? 0.5 : progress < 0.95 ? 1 : 1.1));
    const elsewhere = (el: Element) => (el.id === 'first' ? LAYOUT.second : el.id === 'root' ? LAYOUT.root : LAYER);
    const styles = ({ style }: HTMLElement) => [style.transform, style.clipPath];
    for (const [value, order, end] of [[0.2, 'close', 0.16], [0.9, 'close', 0.86], [0.9, 'open', 0.97]] as const) {
      const steps = start({ ease: 'steps past the end' });
      steps.instance.setProgress(value);
      steps.layoutRect.mockImplementation(elsewhere);
      steps.instance.close();
      runs()[0].time(0.01);
      steps.instance[order]();
      runs()[0].time(order === 'open' ? 0.045 : 0.02);
      const look = styles(steps.root);
      steps.instance.setProgress(0);
      const there = start({ ease: 'steps past the end' }, { layoutRect: elsewhere });
      there.instance.setProgress(end);
      expect(look, `from ${value}, ${order}`).toEqual(styles(there.root));
    }
  });

  it('NOTES: nowhere to go back to from halfway: the window fades where it is, in its share of the 150 ms', () => {
    const onClosed = vi.fn();
    const { root, first, instance, layoutRect } = start({ onClosed });
    const windows = (small: Rect | null) => (el: Element) => (el === root ? LAYOUT.root : el === first ? small : LAYER);
    const out: Rect = { ...LAYOUT.first, top: -200 };
    for (const [progress, gone] of [[0.5, null], [0.04, null], [0.5, out]] as const) {
      layoutRect.mockImplementation(windows(LAYOUT.first));
      instance.open();
      runs()[0].time(progress / 2);
      const { transform, clipPath, opacity } = root.style;
      expect(transform).not.toBe('');
      layoutRect.mockImplementation(windows(gone));
      instance.close();
      expect(runs()[0].duration(), `from ${progress}`).toBeCloseTo(0.15 * progress, 6);
      runs()[0].time(0.075 * progress);
      expect([root.style.transform, root.style.clipPath], `from ${progress}`).toEqual([transform, clipPath]);
      expect(Number(root.style.opacity), `from ${progress}`).toBeCloseTo(Number(opacity) / 2, 4);
      expect(trailOf(root).filter(Boolean), `from ${progress}`).toEqual([]);
      // A new size does not move it.
      window.dispatchEvent(new Event('resize'));
      expect(root.style.transform, `from ${progress}`).toBe(transform);
      runs()[0].time(0.15 * progress);
      expect([root.dataset.state, root.style.transform, root.style.clipPath], `from ${progress}`).toEqual(['closed', '', '']);
    }
    expect(onClosed).toHaveBeenCalledTimes(3);

    // Opened again while it fades, it goes on from there to the root's place.
    layoutRect.mockImplementation(windows(LAYOUT.first));
    instance.open();
    runs()[0].time(0.25);
    const { transform } = root.style;
    layoutRect.mockImplementation(windows(null));
    instance.close();
    runs()[0].time(0.0375);
    const faded = seen(root).opacity;
    expect(faded).toBeCloseTo(0.5, 5);
    instance.open();
    runs()[0].time(0.0001);
    expect(seen(root).opacity).toBeCloseTo(faded, 2);
    const left = (value: string) => Number(/translate\((.+?)px/.exec(value)![1]);
    expect(left(root.style.transform)).toBeCloseTo(left(transform), 0);
    // Up evenly: halfway from there to the end, halfway in opacity.
    const steps = [0.1, 0.1875, 0.3].map((time) => {
      runs()[0].time(time);
      return seen(root).opacity;
    });
    expect(steps[1]).toBeCloseTo(0.75, 5);
    expect(steps.toSorted()).toEqual(steps);
    // On its way to the root's place: at 0.85, 0.0135 of the way is left.
    expect(left(root.style.transform)).toBeCloseTo((-400 * 0.0135) / 0.9375, 2);

    // Closed again before it arrives, with an origin now: no jump either.
    layoutRect.mockImplementation(windows(LAYOUT.first));
    instance.close();
    runs()[0].time(0.0001);
    expect(seen(root).opacity).toBeCloseTo(steps[2], 2);
    instance.open();
    runs()[0].time(0.0001);
    expect(seen(root).opacity).toBeCloseTo(steps[2], 2);
    runs()[0].time(0.5);
    expect([root.dataset.state, root.getAttribute('style') || null]).toEqual(['open', null]);

    // And setProgress goes back to the way, with an origin that is there again.
    layoutRect.mockImplementation(windows(LAYOUT.first));
    instance.setProgress(0.5);
    const { transform: halfway } = root.style;
    layoutRect.mockImplementation(windows(null));
    instance.close();
    runs()[0].time(0.03);
    layoutRect.mockImplementation(windows(LAYOUT.first));
    instance.setProgress(0.5);
    expect([root.style.transform, root.style.opacity]).toEqual([halfway, '1']);
    // Also from an open() that was making it opaque.
    layoutRect.mockImplementation(windows(null));
    instance.close();
    runs()[0].time(0.03);
    instance.open();
    runs()[0].time(0.01);
    expect(seen(root).opacity).toBeLessThan(1);
    instance.setProgress(0.5);
    expect([root.style.transform, root.style.opacity]).toEqual([halfway, '1']);
  });

  it('NOTES: styles of other code: what the page had, or writes over the effect, is there again in its place', () => {
    const { root, instance } = start();
    /** The page's own, with the priority of one of them. */
    const own = 'color: red; opacity: 0.9 !important; transform: rotate(2deg);';
    root.style.cssText = own;
    for (const [middle, end] of [[0.5, 1], [0.04, 1]]) {
      instance.setProgress(middle);
      expect(root.style.transform, `at ${middle}`).toContain('scale');
      instance.setProgress(end);
      expect(root.style.cssText, `from ${middle} to ${end}`).toBe(own);
    }
    // Closed, only the opacity is the effect's.
    instance.setProgress(0);
    expect([root.style.transform, root.style.opacity]).toEqual(['rotate(2deg)', '0']);

    // Written halfway, by the page: it moves on over it, and gives back the last one.
    instance.setProgress(0.5);
    root.style.transform = 'rotate(5deg)';
    root.style.clipPath = 'circle(50%)';
    instance.setProgress(0.6);
    expect([root.style.transform, root.style.clipPath].join()).toMatch(/scale.+inset/);
    instance.setProgress(1);
    expect([root.style.transform, root.style.clipPath]).toEqual(['rotate(5deg)', 'circle(50%)']);
    // And just before it gets there.
    instance.setProgress(0.5);
    root.style.transform = 'rotate(7deg)';
    instance.setProgress(1);
    expect(root.style.transform).toBe('rotate(7deg)');
    // Taken away by the page halfway: it does not come back.
    for (const after of [[1], [0.6, 1]]) {
      root.style.transform = 'rotate(7deg)';
      instance.setProgress(0.5);
      root.style.transform = '';
      for (const value of after) instance.setProgress(value);
      expect(root.style.transform, `then ${after}`).toBe('');
    }
  });

  it('NOTES: a small window that is out: if it already was, for another effect, it stays out', () => {
    const { first, instance } = start();
    first.setAttribute('data-flip-out', '');
    for (const value of [0.5, 0.01, 0.5, 1, 0]) {
      instance.setProgress(value);
      expect(first.hasAttribute('data-flip-out'), `at ${value}`).toBe(true);
    }

    // And when the next movement comes out of another one, or of the same one when it is free.
    const page = startFrom();
    const out = () => [page.first, page.second].map((el) => el.hasAttribute('data-flip-out'));
    page.first.setAttribute('data-flip-out', '');
    page.instance.setProgress(0.5);
    page.instance.setProgress(0);
    page.setFrom('second');
    page.instance.setProgress(0.5);
    expect(out(), 'the second one, on the way').toEqual([true, true]);
    page.instance.setProgress(0);
    expect(out(), 'the second one, back').toEqual([true, false]);
    page.first.removeAttribute('data-flip-out');
    page.setFrom('first');
    page.instance.setProgress(0.5);
    expect(out(), 'the first one, free').toEqual([true, false]);
    page.instance.setProgress(0);
    expect(out(), 'the first one, back').toEqual([false, false]);
    // Let go by the other effect while this one is on its way: the next step takes it out.
    page.first.setAttribute('data-flip-out', '');
    page.instance.setProgress(0.5);
    page.first.removeAttribute('data-flip-out');
    page.instance.setProgress(0.6);
    expect(out(), 'let go by the other').toEqual([true, false]);
    page.instance.setProgress(0);
    expect(out(), 'let go by the other, back').toEqual([false, false]);
  });

  it('S-flip-window: closed, the root has visibility: hidden, and from the first step out it does not', () => {
    const { root, instance } = start();
    const visibility = () => root.style.visibility;
    expect(visibility()).toBe('hidden');
    for (const [value, expected] of [[0.001, ''], [0.5, ''], [1, ''], [0.5, ''], [0, 'hidden']] as const) {
      instance.setProgress(value);
      expect(visibility(), `at ${value}`).toBe(expected);
    }
    instance.open();
    runs()[0].time(0.01);
    expect(visibility()).toBe('');
    runs()[0].time(0.5);
    instance.close();
    runs()[0].time(0.49);
    expect(visibility()).toBe('');
    runs()[0].time(0.5);
    expect(visibility()).toBe('hidden');

    // The same with a fade, which has no way.
    const fading = start({ from: () => null });
    fading.instance.open();
    expect(fading.root.style.visibility).toBe('hidden');
    runs()[0].time(0.03);
    expect(fading.root.style.visibility).toBe('');
    fading.instance.setProgress(0);
    expect(fading.root.style.visibility).toBe('hidden');

    // The page's own comes back on the way.
    const page = createPage();
    page.root.style.visibility = 'visible';
    const other = start({}, {}, page);
    expect(page.root.style.visibility).toBe('hidden');
    other.instance.setProgress(0.5);
    expect(page.root.style.visibility).toBe('visible');
  });

  it('S-flip-window: destroy() stops everything, takes away the layer, the attributes and the styles of the effect, and keeps what other code put; it can be called twice', () => {
    /** What is under way when it is destroyed. */
    const moments: Record<string, (instance: FlipEffectInstance) => void> = {
      closed: () => {},
      'halfway with setProgress': (instance) => instance.setProgress(0.5),
      open: (instance) => instance.setProgress(1),
      'halfway to open': (instance) => { instance.open(); runs()[0].time(0.2); },
      'halfway to closed': (instance) => { instance.setProgress(1); instance.close(); runs()[0].time(0.2); },
      'closed again': (instance) => { instance.setProgress(1); instance.setProgress(0); },
    };
    for (const [name, move] of Object.entries(moments)) {
      for (const style of [null, '', 'opacity: 0.9;']) {
        const what = `${name}, style ${style}`;
        const page = createPage();
        if (style !== null) page.root.setAttribute('style', style);
        const before = document.body.innerHTML;
        const { root, first, instance, watched, layoutRect } = start({}, {}, page);
        move(instance);
        instance.destroy();
        expect(document.body.innerHTML, what).toBe(before);
        expect([runs(), watched()], what).toEqual([[], []]);
        layoutRect.mockClear();
        window.dispatchEvent(new Event('resize'));
        expect(layoutRect, what).not.toHaveBeenCalled();

        // Again, when the page has put its own there.
        root.dataset.state = 'mine';
        first.setAttribute('data-flip-out', '');
        root.style.transform = 'rotate(1deg)';
        const after = document.body.innerHTML;
        instance.destroy();
        expect(document.body.innerHTML, what).toBe(after);
      }
    }

    // What the page wrote while it was moving stays.
    const { root, first, instance } = start();
    instance.setProgress(0.5);
    root.classList.add('mine');
    root.style.opacity = '0.3';
    root.style.color = 'red';
    first.title = 'mine';
    instance.destroy();
    expect([root.className, root.style.cssText, first.title]).toEqual(['mine', 'opacity: 0.3; color: red;', 'mine']);

    // A small window that is out for another effect stays out.
    const other = start();
    other.first.setAttribute('data-flip-out', '');
    other.instance.setProgress(0.5);
    other.instance.destroy();
    expect(other.first.hasAttribute('data-flip-out')).toBe(true);
  });

  it('S-flip-window: after destroy(), no method nor new size changes anything or calls the notices', () => {
    const from = vi.fn(() => document.querySelector<HTMLElement>('#first'));
    const onOpened = vi.fn();
    const onClosed = vi.fn();
    const moments: Record<string, (instance: FlipEffectInstance) => void> = {
      closed: () => {},
      halfway: (instance) => instance.setProgress(0.5),
      open: (instance) => instance.setProgress(1),
      'on its way to open': (instance) => { instance.open(); runs()[0].time(0.2); },
      'on its way to closed': (instance) => { instance.setProgress(1); instance.close(); runs()[0].time(0.2); },
    };
    for (const [moment, move] of Object.entries(moments)) {
      const { root, instance, layoutRect, resize } = start({ from, onOpened, onClosed });
      move(instance);
      for (const spy of [from, onOpened, onClosed, layoutRect]) spy.mockClear();
      instance.destroy();
      const after = document.body.innerHTML;
      const calls: [string, () => void][] = [
        ...[0, 0.3, 1].map((value): [string, () => void] => [`setProgress(${value})`, () => instance.setProgress(value)]),
        ['open()', () => instance.open()],
        ['close()', () => instance.close()],
        ['resize', () => { resize(root); window.dispatchEvent(new Event('resize')); }],
        ['destroy()', () => instance.destroy()],
      ];
      for (const [name, call] of calls) {
        call();
        expect(runs(), `${name}, destroyed ${moment}`).toEqual([]);
        expect(document.body.innerHTML, `${name}, destroyed ${moment}`).toBe(after);
      }
      for (const spy of [from, onOpened, onClosed, layoutRect]) expect(spy, `destroyed ${moment}`).not.toHaveBeenCalled();
    }

    // Destroyed by the page in a notice, too.
    for (const durationMs of [500, 0]) {
      const page: ReturnType<typeof start> = start({ durationMs, onOpened: () => page.instance.destroy() });
      page.instance.open();
      runs()[0]?.time(0.5);
      expect([page.root.dataset.state, page.root.getAttribute('style'), document.querySelector('svg')], `in ${durationMs} ms`).toEqual([undefined, null, null]);
    }
  });

  it('S-flip-window: starting, destroying and starting again on the same root leaves everything as starting once', () => {
    for (const progress of [0, 0.5, 1]) {
      /** What is there after a while: the page, what is observed and the notices. */
      const afterStarting = (times: number) => {
        const onOpened = vi.fn();
        const page = createPage();
        let last = start({ onOpened }, {}, page);
        const stopped: string[] = [];
        for (let i = 1; i < times; i++) {
          last.instance.setProgress(progress);
          last.instance.destroy();
          stopped.push(...last.watched().map((el) => el.id));
          onOpened.mockClear();
          last = start({ onOpened }, {}, page);
        }
        const looks = [document.body.innerHTML];
        last.instance.setProgress(0.4);
        looks.push(document.body.innerHTML);
        last.instance.open();
        expect(runs()).toHaveLength(1);
        runs()[0].time(0.3);
        looks.push(document.body.innerHTML);
        last.instance.destroy();
        looks.push(document.body.innerHTML);
        return { looks, stopped, opened: onOpened.mock.calls.length };
      };
      expect(afterStarting(3), `destroyed at ${progress}`).toEqual(afterStarting(1));
      expect(afterStarting(1).opened).toBe(1);
    }
  });

  it("S-flip-window: at no time does an aria-* attribute or a role of the HTML change, nor does the focus move", () => {
    const page = createPage();
    page.root.setAttribute('role', 'group');
    page.root.setAttribute('aria-label', 'Project');
    page.first.setAttribute('aria-expanded', 'false');
    page.first.tabIndex = 0;
    page.first.focus();
    const focused = vi.fn();
    document.addEventListener('focusin', focused);
    document.addEventListener('focusout', focused);
    const observer = new MutationObserver(() => {});
    observer.observe(document, { subtree: true, attributes: true, childList: true });

    const { root, instance } = start({}, {}, page);
    const layer = root.previousElementSibling!;
    for (const value of [0.05, 0.5, 1, 0.5, 0]) instance.setProgress(value);
    instance.open();
    runs()[0].time(0.2);
    instance.close();
    runs()[0].time(0.1);
    window.dispatchEvent(new Event('resize'));
    instance.open();
    runs()[0].time(0.4);
    instance.destroy();

    const changes = observer.takeRecords();
    observer.disconnect();
    document.removeEventListener('focusin', focused);
    document.removeEventListener('focusout', focused);
    expect(changes.length).toBeGreaterThan(0);
    const names = changes.filter(({ type, target }) => type === 'attributes' && !layer.contains(target)).map(({ attributeName }) => attributeName!);
    expect([...new Set(names)].toSorted()).toEqual(['data-flip-out', 'data-state', 'style']);
    expect(focused).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(page.first);
  });

  it('NOTES: a small window that two effects share: it is out until the last one goes back or is destroyed', () => {
    /** The big window and the case view, which come out of the same small one, at once. */
    const share = () => {
      const page = createPage();
      const view = document.body.appendChild(document.createElement('dialog'));
      const layoutRect = (el: Element) => (el === view ? LAYOUT.root : el instanceof SVGElement ? LAYER : LAYOUT[el.id]);
      const startOn = (root: HTMLElement) => start({ durationMs: 0 }, { layoutRect }, { ...page, root }).instance;
      return { small: page.first, startOn, startBig: () => startOn(page.root), startCase: () => startOn(view) };
    };
    const steps: Record<string, (windows: Record<'big' | 'case', FlipEffectInstance>) => void> = {
      'big opens': ({ big }) => big.open(),
      'big closes': ({ big }) => big.close(),
      'big destroyed': ({ big }) => big.destroy(),
      'case opens': (windows) => windows.case.open(),
      'case closes': (windows) => windows.case.close(),
      'case destroyed': (windows) => windows.case.destroy(),
    };
    /** After each step, whether the small window is out. */
    const stories: [string, boolean][][] = [
      [['big opens', true], ['case opens', true], ['case closes', true], ['big closes', false]],
      [['big opens', true], ['case opens', true], ['case destroyed', true], ['big closes', false]],
      [['big opens', true], ['case opens', true], ['big closes', true], ['case closes', false]],
      [['big opens', true], ['case opens', true], ['big destroyed', true], ['case closes', false]],
      [['big opens', true], ['case opens', true], ['big closes', true], ['case destroyed', false]],
      // Twice: the second one does not count for the other window.
      [['big opens', true], ['case opens', true], ['big destroyed', true], ['big destroyed', true], ['case destroyed', false], ['case destroyed', false]],
    ];
    for (const markedByPage of [false, true]) {
      for (const story of stories) {
        const { small, startBig, startCase } = share();
        // The one that the page put is never taken away.
        small.toggleAttribute('data-flip-out', markedByPage);
        const windows = { big: startBig(), case: startCase() };
        const seenThen = story.map(([name]) => {
          steps[name](windows);
          return [name, small.hasAttribute('data-flip-out')];
        });
        expect(seenThen, markedByPage ? 'marked by the page' : '').toEqual(story.map(([name, isOut]) => [name, isOut || markedByPage]));
      }
    }

    // Started again, nothing is left of the times before: neither its mark, nor taking the page's for its own.
    for (const leaveAt of [0, 0.5, 1]) {
      const { small, startBig, startCase } = share();
      for (let i = 0; i < 2; i++) {
        const windows = [startBig(), startCase()];
        for (const instance of windows) instance.setProgress(leaveAt);
        for (const instance of windows) instance.destroy();
        expect(small.hasAttribute('data-flip-out'), `destroyed at ${leaveAt}`).toBe(false);
      }
      const big = startBig();
      big.open();
      expect(small.hasAttribute('data-flip-out'), `open after ${leaveAt}`).toBe(true);
      big.close();
      expect(small.hasAttribute('data-flip-out'), `closed after ${leaveAt}`).toBe(false);
      small.setAttribute('data-flip-out', '');
      big.open();
      big.close();
      expect(small.hasAttribute('data-flip-out'), `marked by the page after ${leaveAt}`).toBe(true);
    }
  });
});
