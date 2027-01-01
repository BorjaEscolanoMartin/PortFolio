import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { followScroll } from './tour-scroll';

/** What ScrollTrigger was asked for, and what it gives; it may update while it is being created. */
const trigger = vi.hoisted(() => ({ vars: {} as ScrollTrigger.Vars, progress: 0.4, start: 1000, end: 5000, kill: vi.fn(), onRefresh: () => {} }));
/** What listens to ScrollTrigger while it measures. */
const onMeasure = vi.hoisted(() => new Map<string, () => void>());
vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    name: 'ScrollTrigger',
    register() {},
    refresh: () => trigger.onRefresh(),
    addEventListener: (name: string, listener: () => void) => void onMeasure.set(name, listener),
    // Where the page is may be another one.
    update: () => trigger.vars.onUpdate?.(trigger as unknown as ScrollTrigger),
    removeEventListener() {},
    create(vars: ScrollTrigger.Vars) {
      trigger.vars = vars;
      vars.onUpdate?.(trigger as unknown as ScrollTrigger);
      return trigger;
    },
  },
}));

/** The one of a test, which would go on listening to the window in the next one. */
let followed: ReturnType<typeof followScroll> | undefined;

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});

afterEach(() => {
  followed?.stop();
  followed = undefined;
  Object.assign(trigger, { start: 1000, end: 5000, onRefresh: () => {} });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('NOTES: position: following the scroll calls back on each change, but not while it is being created, and lets it go when it stops', () => {
  const root = document.createElement('section');
  const onMove = vi.fn();

  const scroll = followScroll(root, onMove);
  expect(trigger.vars.trigger).toBe(root);
  expect(onMove, 'while it is created').not.toHaveBeenCalled();
  expect(scroll.progress()).toBe(0.4);

  trigger.vars.onUpdate?.(trigger as unknown as ScrollTrigger);
  expect(onMove, 'on a change').toHaveBeenCalledTimes(1);

  scroll.stop();
  expect(trigger.kill).toHaveBeenCalledTimes(1);
});

it('S-scroll-tour: once it stops, the root has the overflow-anchor of the page', () => {
  for (const own of ['', 'auto']) {
    const root = document.createElement('section');
    root.style.overflowAnchor = own;
    const scroll = followScroll(root, () => {});
    expect(root.style.overflowAnchor).toBe('none');
    scroll.stop();
    expect(root.style.overflowAnchor).toBe(own);
  }
});

it('S-scroll-tour: what is seen does not go after the page, but is there at once: it is told when the page is placed or measured again, and not when it scrolls', () => {
  vi.stubGlobal('scrollTo', () => {});
  const onMove = vi.fn();
  const scroll = (followed = followScroll(document.createElement('section'), onMove));
  /** Whether the last call was at once, of the ones since the last time. */
  const told = () => onMove.mock.calls.splice(0).map(([isAtOnce]) => Boolean(isAtOnce)).at(-1);

  trigger.vars.onUpdate?.(trigger as unknown as ScrollTrigger);
  expect(told(), 'it scrolls').toBe(false);
  scroll.place(0.5);
  expect(told(), 'placed').toBe(true);
  dispatchEvent(new Event('resize'));
  expect(told(), 'another size of the window').toBe(true);

  // ScrollTrigger measures on its own: only what changes the section moves what is seen.
  onMeasure.get('refreshInit')!();
  onMeasure.get('refresh')!();
  expect(told(), 'the same measures').toBe(false);
  onMeasure.get('refreshInit')!();
  trigger.end = 6000;
  onMeasure.get('refresh')!();
  expect(told(), 'other measures').toBe(true);
});

it('NOTES: smoothing: what grows above the section moves what is seen at once, and what grows below lets it go on', () => {
  vi.stubGlobal('scrollTo', () => {});
  let resizeBody = (_height: number) => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(listener: (entries: unknown[]) => void) {
      resizeBody = (blockSize) => listener([{ borderBoxSize: [{ inlineSize: 1280, blockSize }] }]);
    }
    observe() {}
    disconnect() {}
  });
  const onMove = vi.fn();
  followed = followScroll(document.createElement('section'), onMove);
  resizeBody(8000);
  /** Whether the last call was at once, of the ones since the last time; none is neither. */
  const told = () => onMove.mock.calls.splice(0).map(([isAtOnce]) => Boolean(isAtOnce)).at(-1);

  resizeBody(8300);
  expect(told(), 'below').toBe(false);
  trigger.onRefresh = () => void Object.assign(trigger, { start: 1300, end: 5300 });
  resizeBody(8600);
  expect(told(), 'above').toBe(true);
});

it('NOTES: smoothing: a jump of the page is measured from where it was in the frame before, whoever hears the scroll first', () => {
  let page = 0;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => page);
  const onMove = vi.fn();
  followed = followScroll(document.createElement('section'), onMove);
  const tell = () => trigger.vars.onUpdate?.(trigger as unknown as ScrollTrigger);
  // Of the 4000 px of the section; the first ones, before it.
  for (const [to, step] of [[500, 0.125], [3000, 0.625], [2800, -0.05]]) {
    onMove.mockClear();
    page = to;
    // ScrollTrigger hears it before the effect does, or after.
    tell();
    dispatchEvent(new Event('scroll'));
    tell();
    expect(onMove.mock.calls, `to ${to}`).toEqual([[false, step], [false, step]]);
  }
  // One more frame, without moving.
  onMove.mockClear();
  dispatchEvent(new Event('scroll'));
  tell();
  expect(onMove.mock.calls, 'still').toEqual([[false, 0]]);
});

it('NOTES: smoothing: a jump of the page is measured too when something makes the effect look at the page before the scroll is heard, and not when it is the effect that places it', () => {
  let page = 1000;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => page);
  vi.stubGlobal('scrollTo', ({ top }: ScrollToOptions) => void (page = top!));
  let resizeBody = (_height: number) => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(listener: (entries: unknown[]) => void) {
      resizeBody = (blockSize) => listener([{ borderBoxSize: [{ inlineSize: 1280, blockSize }] }]);
    }
    observe() {}
    disconnect() {}
  });
  const onMove = vi.fn();
  const scroll = (followed = followScroll(document.createElement('section'), onMove));
  resizeBody(8000);
  const told = () => onMove.mock.calls.splice(0).at(-1);

  page = 3000;
  onMeasure.get('refreshInit')!();
  onMeasure.get('refresh')!();
  expect(told(), 'ScrollTrigger measures').toEqual([false, 0.5]);
  dispatchEvent(new Event('scroll'));
  dispatchEvent(new Event('scroll'));

  page = 1000;
  resizeBody(8300);
  expect(told(), 'the page grows below').toEqual([false, -0.5]);
  dispatchEvent(new Event('scroll'));
  dispatchEvent(new Event('scroll'));

  scroll.place(0.75);
  expect(page).toBe(4000);
  onMove.mockClear();
  trigger.vars.onUpdate?.(trigger as unknown as ScrollTrigger);
  expect(told(), 'just placed').toEqual([false, 0]);
  dispatchEvent(new Event('scroll'));
  page = 4040;
  trigger.vars.onUpdate?.(trigger as unknown as ScrollTrigger);
  expect(told(), 'after being placed').toEqual([false, 0.01]);
});

it('NOTES: smoothing: a jump of the page is told in its frame, and not again when something makes the effect look at the page later', async () => {
  let page = 1000;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => page);
  const onMove = vi.fn();
  followed = followScroll(document.createElement('section'), onMove);
  page = 3000;
  dispatchEvent(new Event('scroll'));
  for (let frames = 0; frames < 4; frames++) await new Promise(requestAnimationFrame);
  onMeasure.get('refreshInit')!();
  onMeasure.get('refresh')!();
  expect(onMove.mock.calls.at(-1)).toEqual([false, 0]);
});

it('S-scroll-tour: when the size changes, also if the section stays where it was, the page goes to where it was being taken', () => {
  const places: number[] = [];
  vi.stubGlobal('scrollTo', ({ top }: ScrollToOptions) => void places.push(top!));
  let resizeBody = (_height: number) => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(listener: (entries: unknown[]) => void) {
      resizeBody = (blockSize) => listener([{ borderBoxSize: [{ inlineSize: 1280, blockSize }] }]);
    }
    observe() {}
    disconnect() {}
  });
  let to: number | null = 0.75;
  const finishMovement = vi.fn(() => to);
  followed = followScroll(document.createElement('section'), () => {}, finishMovement);
  resizeBody(8000);

  resizeBody(8300);
  expect(finishMovement, 'what grows below does not end it').not.toHaveBeenCalled();
  dispatchEvent(new Event('resize'));
  expect(finishMovement).toHaveBeenCalledTimes(1);
  // Of the 4000 px of the section, which starts at 1000.
  expect(places).toEqual([4000]);
  to = null;
  dispatchEvent(new Event('resize'));
  expect(places, 'with nothing moving it, it stays').toEqual([4000]);
});
