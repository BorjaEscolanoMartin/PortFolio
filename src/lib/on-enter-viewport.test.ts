import { afterEach, describe, expect, it, vi } from 'vitest';
import { onEnterViewport } from './on-enter-viewport';

/**
 * Stand-in for IntersectionObserver: jsdom has no layout, so the test reports intersections
 * by hand. Like the real one, it delivers nothing while it is not observing.
 */
class FakeIntersectionObserver {
  static last: FakeIntersectionObserver | undefined;
  readonly callback: IntersectionObserverCallback;
  observing = false;
  readonly disconnect = vi.fn(() => {
    this.observing = false;
  });

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeIntersectionObserver.last = this;
  }

  observe() {
    this.observing = true;
  }
  unobserve() {}

  /** Delivers one entry, if still observing. */
  report(isIntersecting: boolean) {
    if (!this.observing) return;
    const entry = { isIntersecting } as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

function observe() {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  const cb = vi.fn();
  const stop = onEnterViewport(document.createElement('div'), cb);
  return { cb, stop, observer: FakeIntersectionObserver.last! };
}

describe('onEnterViewport', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeIntersectionObserver.last = undefined;
  });

  it('S-block-reveal: onEnterViewport: a report with isIntersecting false does not call back', () => {
    const { cb, observer } = observe();

    observer.report(false);

    expect(cb).not.toHaveBeenCalled();
  });

  it('S-block-reveal: onEnterViewport: the first entry calls back once and disconnects the observer', () => {
    const { cb, observer } = observe();

    observer.report(true);

    expect(cb).toHaveBeenCalledTimes(1);
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('S-block-reveal: onEnterViewport: a later entry does not call back again', () => {
    const { cb, observer } = observe();
    observer.report(true);
    observer.report(false);

    observer.report(true);

    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('S-block-reveal: onEnterViewport: the returned function disconnects the observer', () => {
    const { cb, stop, observer } = observe();

    stop();

    expect(observer.disconnect).toHaveBeenCalled();
    observer.report(true);
    expect(cb).not.toHaveBeenCalled();
  });
});
