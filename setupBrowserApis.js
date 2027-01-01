import { afterAll } from 'vitest';

// Browser APIs the page's effects use and jsdom does not have, for the `app` test project only
// (plan C1): the `effects` project runs the lab's copied tests in the environment they were
// written for, where each test stubs what it needs. Each stub does the least that lets the
// effects run, and all but getContext are installed only when jsdom lacks the API (jsdom
// has getContext, but it only logs "Not implemented"): no media query matches, the
// observers never report, the fonts are ready at once and report no later load, and images
// decode at once.

if (typeof window.matchMedia !== 'function') {
  window.matchMedia = (media) => ({
    media,
    matches: false,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  });
}

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
if (typeof window.IntersectionObserver !== 'function') window.IntersectionObserver = NoopObserver;
if (typeof window.ResizeObserver !== 'function') window.ResizeObserver = NoopObserver;

if (!document.fonts) {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      ready: Promise.resolve(),
      load: () => Promise.resolve([]),
      addEventListener() {},
      removeEventListener() {},
    },
  });
}

if (typeof HTMLImageElement.prototype.decode !== 'function') {
  HTMLImageElement.prototype.decode = () => Promise.resolve();
}

// jsdom has no canvas: getContext() logs "Not implemented" and returns null. A 2D context
// that only measures text (monospace, 0.6 em per character) is all the effects ask of it;
// WebGL stays unavailable.
HTMLCanvasElement.prototype.getContext = function getContext(type) {
  if (type !== '2d') return null;
  return {
    font: '10px monospace',
    measureText(text) {
      const size = Number.parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? '10');
      return { width: text.length * size * 0.6 };
    },
  };
};

// jsdom has no layout, and Range has no getClientRects(): block-reveal measures the name's
// lines with it. Every non-blank text node gets one box at the top of its element (8 px per
// character, 16 px tall), so the boxes of one element make one line and the name gets one
// cover to reveal.
if (typeof Range.prototype.getClientRects !== 'function') {
  Range.prototype.getClientRects = function getClientRects() {
    const text = this.toString();
    if (text.trim() === '') return [];
    const width = text.length * 8;
    return [{ left: 0, top: 0, right: width, bottom: 16, width, height: 16, x: 0, y: 0 }];
  };
}

// jsdom has <dialog> and its `open` attribute, but not the methods: these show it, close it and tell of it
// a moment later, as the browser does. There is no top layer, nor Escape.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.open) return;
    this.open = false;
    queueMicrotask(() => this.dispatchEvent(new Event('close')));
  };
}

// ScrollTrigger never stops its interval: one that fires with jsdom already gone fails the whole run, with
// every test passed. What a file leaves running ends with it.
const startInterval = globalThis.setInterval;
const running = [];
globalThis.setInterval = (...args) => {
  const interval = startInterval(...args);
  running.push(interval);
  return interval;
};
afterAll(() => running.forEach((interval) => clearInterval(interval)));
