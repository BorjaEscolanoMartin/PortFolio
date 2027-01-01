import { afterEach, describe, expect, it, vi } from 'vitest';
import { onSizeChange } from './on-size-change';

interface Sizes {
  /** Border box [width, height]. */
  border: [number, number];
  /** Content box [width, height]; defaults to the border box. */
  content?: [number, number];
}

/** Stand-in for ResizeObserver: jsdom has no layout, so the test reports sizes by hand. */
class FakeResizeObserver {
  static last: FakeResizeObserver | undefined;
  readonly callback: ResizeObserverCallback;
  options: ResizeObserverOptions | undefined;
  disconnected = false;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }

  observe(_el: Element, options?: ResizeObserverOptions) {
    this.options = options;
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }

  /** Delivers one entry with the given border and content box sizes. */
  report({ border, content = border }: Sizes) {
    const entry = {
      contentRect: { width: content[0], height: content[1] },
      borderBoxSize: [{ inlineSize: border[0], blockSize: border[1] }],
    } as unknown as ResizeObserverEntry;
    this.callback([entry], this as unknown as ResizeObserver);
  }
}

function observe() {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  const cb = vi.fn();
  const stop = onSizeChange(document.createElement('div'), cb);
  return { cb, stop, observer: FakeResizeObserver.last! };
}

describe('onSizeChange', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeResizeObserver.last = undefined;
  });

  it('NOTES: size change: a height-only change notifies once', () => {
    const { cb, observer } = observe();
    observer.report({ border: [600, 144] });

    observer.report({ border: [600, 168] });

    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("NOTES: size change: the observer's initial report does not notify", () => {
    const { cb, observer } = observe();

    observer.report({ border: [600, 144] });

    expect(cb).not.toHaveBeenCalled();
  });

  it('NOTES: size change: a width change notifies once', () => {
    const { cb, observer } = observe();
    observer.report({ border: [600, 144] });

    observer.report({ border: [320, 144] });

    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('NOTES: size change: it observes the border box, so a padding change with the same content box notifies', () => {
    const { cb, observer } = observe();
    expect(observer.options).toEqual({ box: 'border-box' });
    observer.report({ border: [600, 144], content: [560, 104] });

    observer.report({ border: [640, 184], content: [560, 104] });

    expect(cb).toHaveBeenCalledTimes(1);
  });
});
