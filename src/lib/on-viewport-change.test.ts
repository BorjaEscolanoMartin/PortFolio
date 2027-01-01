import { afterEach, describe, expect, it, vi } from 'vitest';
import { onViewportChange } from './on-viewport-change';

/**
 * Stand-in for IntersectionObserver: jsdom has no layout, so the test reports intersections
 * by hand. Like the real one, it delivers nothing while it is not observing.
 */
class FakeIntersectionObserver {
  static last: FakeIntersectionObserver | undefined;
  readonly callback: IntersectionObserverCallback;
  readonly options: IntersectionObserverInit | undefined;
  observed: Element | undefined;
  readonly disconnect = vi.fn(() => {
    this.observed = undefined;
  });

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback;
    this.options = options;
    FakeIntersectionObserver.last = this;
  }

  observe(el: Element) {
    this.observed = el;
  }
  unobserve() {}

  /** Delivers one report with these entries, oldest first, if still observing. */
  report(...states: boolean[]) {
    if (!this.observed) return;
    const entries = states.map((isIntersecting) => ({ isIntersecting }) as IntersectionObserverEntry);
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}

function observe(...rest: [rootMargin?: string]) {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  const el = document.createElement('div');
  const cb = vi.fn();
  const stop = onViewportChange(el, cb, ...rest);
  return { el, cb, stop, observer: FakeIntersectionObserver.last };
}

describe('onViewportChange', () => {
  afterEach(() => {
    FakeIntersectionObserver.last = undefined;
    vi.unstubAllGlobals();
  });

  it('S-word-rotate: onViewportChange: observes the element with no margin and threshold 0, so any visible part counts', () => {
    const { el, observer } = observe();
    expect(observer?.observed).toBe(el);
    expect(observer?.options?.rootMargin ?? '0px').toMatch(/^0(px)?( 0(px)?)*$/);
    expect(observer?.options?.threshold ?? 0).toBe(0);
  });

  it('S-compile: onViewportChange: with a rootMargin, the observer counts that much around the screen too', () => {
    const { observer } = observe('100% 0px');
    expect(observer?.options?.rootMargin).toBe('100% 0px');
    expect(observer?.options?.threshold ?? 0).toBe(0);
  });

  it('S-word-rotate: onViewportChange: every report calls back with whether the element is in the viewport', () => {
    const { cb, observer } = observe();
    observer!.report(false);
    observer!.report(true);
    observer!.report(false);
    expect(cb.mock.calls).toEqual([[false], [true], [false]]);
  });

  it('S-word-rotate: onViewportChange: a report with several entries calls back once, with the latest state', () => {
    const { cb, observer } = observe();
    observer!.report(true, false);
    expect(cb.mock.calls).toEqual([[false]]);
  });

  it('S-word-rotate: onViewportChange: the returned function disconnects the observer', () => {
    const { cb, stop, observer } = observe();
    stop();
    expect(observer!.disconnect).toHaveBeenCalledOnce();
    observer!.report(true);
    expect(cb).not.toHaveBeenCalled();
  });
});
