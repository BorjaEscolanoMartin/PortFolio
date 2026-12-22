import { afterEach, describe, expect, it, vi } from 'vitest';
import { onResize } from './on-resize';

/** Stand-in for ResizeObserver: jsdom has no layout, so the test reports sizes by hand. */
class FakeResizeObserver {
  static last: FakeResizeObserver | undefined;
  readonly callback: ResizeObserverCallback;
  disconnected = false;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }

  observe() {}
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }

  /** Delivers one entry with the given content box size. */
  report(width: number, height: number) {
    const entry = { contentRect: { width, height } } as ResizeObserverEntry;
    this.callback([entry], this as unknown as ResizeObserver);
  }
}

function observe() {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  const cb = vi.fn();
  const stop = onResize(document.createElement('div'), cb);
  return { cb, stop, observer: FakeResizeObserver.last! };
}

describe('onResize', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeResizeObserver.last = undefined;
  });

  it("NOTES: resize: the observer's initial report does not notify", () => {
    const { cb, observer } = observe();

    observer.report(600, 144);

    expect(cb).not.toHaveBeenCalled();
  });

  it('NOTES: resize: a height-only change does not notify', () => {
    const { cb, observer } = observe();
    observer.report(600, 144);

    observer.report(600, 168);

    expect(cb).not.toHaveBeenCalled();
  });

  it('NOTES: resize: a content width change notifies once', () => {
    const { cb, observer } = observe();
    observer.report(600, 144);

    observer.report(320, 288);

    expect(cb).toHaveBeenCalledTimes(1);
  });
});
