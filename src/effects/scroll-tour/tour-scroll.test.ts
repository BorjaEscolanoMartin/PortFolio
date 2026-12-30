import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { followScroll } from './tour-scroll';

/** What ScrollTrigger was asked for, and what it gives; it may update while it is being created. */
const trigger = vi.hoisted(() => ({ vars: {} as ScrollTrigger.Vars, progress: 0.4, kill: vi.fn() }));
vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    name: 'ScrollTrigger',
    register() {},
    refresh() {},
    addEventListener() {},
    removeEventListener() {},
    create(vars: ScrollTrigger.Vars) {
      trigger.vars = vars;
      vars.onUpdate?.(trigger as unknown as ScrollTrigger);
      return trigger;
    },
  },
}));

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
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
