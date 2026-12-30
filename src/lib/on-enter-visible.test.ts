import { afterEach, describe, expect, it, vi } from 'vitest';
import { onEnterVisible } from './on-enter-visible';

/**
 * Stand-in for IntersectionObserver: jsdom has no layout, so the test reports intersections
 * by hand. Like the real one, it delivers nothing while it is not observing.
 */
class FakeIntersectionObserver {
  static last: FakeIntersectionObserver | undefined;
  readonly callback: IntersectionObserverCallback;
  readonly options: IntersectionObserverInit | undefined;
  observing = false;
  readonly disconnect = vi.fn(() => {
    this.observing = false;
  });

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback;
    this.options = options;
    FakeIntersectionObserver.last = this;
  }

  observe() {
    this.observing = true;
  }
  unobserve() {}

  /** Delivers one entry, if still observing: the share of the element and its visible height. */
  report(ratio: number, visibleHeight: number, rootHeight: number | null = 800) {
    if (!this.observing) return;
    const entry = {
      isIntersecting: ratio > 0,
      intersectionRatio: ratio,
      intersectionRect: { height: visibleHeight } as DOMRectReadOnly,
      rootBounds: rootHeight === null ? null : ({ height: rootHeight } as DOMRectReadOnly),
    } as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

/** Stand-in for ResizeObserver: reports a border-box size by hand. */
class FakeResizeObserver {
  static last: FakeResizeObserver | undefined;
  readonly callback: ResizeObserverCallback;
  observing = false;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }
  observe() {
    this.observing = true;
  }
  unobserve() {}
  disconnect() {
    this.observing = false;
  }
  report(width: number, height: number) {
    if (!this.observing) return;
    const entry = { borderBoxSize: [{ inlineSize: width, blockSize: height }] } as unknown as ResizeObserverEntry;
    this.callback([entry], this as unknown as ResizeObserver);
  }
}

/** An element with a layout height, which jsdom does not compute. */
function elementOfHeight(height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => height });
  return el;
}

function observe(share?: number, el: HTMLElement = elementOfHeight(400)) {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  const cb = vi.fn();
  const stop = onEnterVisible(el, cb, share);
  return { cb, stop, observer: FakeIntersectionObserver.last! };
}

describe('onEnterVisible', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeIntersectionObserver.last = undefined;
    FakeResizeObserver.last = undefined;
  });

  it('S-constellation: onEnterVisible: below 30 % of the element and below 30 % of the viewport height, it does not call back', () => {
    const { cb, observer } = observe();

    observer.report(0, 0);
    observer.report(0.29, 200);

    expect(cb).not.toHaveBeenCalled();
  });

  it('S-constellation: onEnterVisible: 30 % of the element visible calls back once and disconnects', () => {
    const { cb, observer } = observe();

    observer.report(0.3, 100);
    observer.report(0.6, 200);

    expect(cb).toHaveBeenCalledTimes(1);
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('S-constellation: onEnterVisible: a visible part of 30 % of the viewport height calls back, whatever share of the element it is', () => {
    const { cb, observer } = observe();

    observer.report(0.05, 239);
    expect(cb).not.toHaveBeenCalled();
    observer.report(0.06, 240);

    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('S-constellation: onEnterVisible: without rootBounds, the viewport height is the window height', () => {
    vi.stubGlobal('innerHeight', 1000);
    const { cb, observer } = observe();

    observer.report(0.05, 299, null);
    expect(cb).not.toHaveBeenCalled();
    observer.report(0.06, 300, null);

    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('S-constellation: onEnterVisible: the share is an argument', () => {
    const { cb, observer } = observe(0.5);

    observer.report(0.4, 300);
    expect(cb).not.toHaveBeenCalled();
    observer.report(0.5, 300);

    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('S-constellation: onEnterVisible: the returned function stops observing before the entry', () => {
    const { cb, stop, observer } = observe();

    stop();
    observer.report(1, 800);

    expect(cb).not.toHaveBeenCalled();
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('NOTES: entry trigger: the thresholds are the share and the share of the viewport height in root heights', () => {
    vi.stubGlobal('innerHeight', 800);
    const { observer } = observe(undefined, elementOfHeight(3200));

    expect(observer.options?.threshold).toEqual([0.075, 0.3]);
  });

  it('NOTES: entry trigger: a root shorter than the share of the viewport has the share as its only threshold', () => {
    vi.stubGlobal('innerHeight', 800);
    const { observer } = observe(undefined, elementOfHeight(200));

    expect(observer.options?.threshold).toEqual([0.3, 1]);
  });

  it('NOTES: entry trigger: a change of the root size or of the window height observes again with new thresholds', () => {
    vi.stubGlobal('innerHeight', 800);
    let height = 3200;
    const el = document.createElement('div');
    Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => height });
    const { cb, observer: first } = observe(undefined, el);

    // The root grows.
    FakeResizeObserver.last!.report(1000, 3200);
    height = 6400;
    FakeResizeObserver.last!.report(1000, 6400);
    const second = FakeIntersectionObserver.last!;
    expect(second).not.toBe(first);
    expect(first.observing).toBe(false);
    expect(second.options?.threshold).toEqual([0.0375, 0.3]);

    // The window gets taller.
    vi.stubGlobal('innerHeight', 1600);
    window.dispatchEvent(new Event('resize'));
    const third = FakeIntersectionObserver.last!;
    expect(third).not.toBe(second);
    expect(third.options?.threshold).toEqual([0.075, 0.3]);

    // Only the live observer decides.
    third.report(0.08, 480);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('NOTES: entry trigger: after the entry or after stop(), size changes observe nothing again', () => {
    vi.stubGlobal('innerHeight', 800);
    const { stop, observer } = observe(undefined, elementOfHeight(3200));
    observer.report(0.3, 800);
    stop();

    FakeResizeObserver.last!.report(1000, 3200);
    FakeResizeObserver.last!.report(1000, 6400);
    vi.stubGlobal('innerHeight', 1600);
    window.dispatchEvent(new Event('resize'));

    expect(FakeIntersectionObserver.last).toBe(observer);
  });

  it('S-constellation: onEnterVisible: no root margin (see NOTES.md)', () => {
    const { observer } = observe();

    expect(observer.options?.rootMargin ?? '0px').toBe('0px');
  });
});
