import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onFontsLoaded } from './on-fonts-loaded';

describe('onFontsLoaded', () => {
  let fonts: EventTarget;

  beforeEach(() => {
    // jsdom has no document.fonts: an event target stands in for the FontFaceSet.
    fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
  });

  afterEach(() => {
    delete (document as { fonts?: unknown }).fonts;
  });

  it('NOTES: fonts loaded: every loadingdone of document.fonts notifies, until the returned function is called', () => {
    const cb = vi.fn();
    const stop = onFontsLoaded(cb);

    fonts.dispatchEvent(new Event('loadingdone'));
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(cb).toHaveBeenCalledTimes(2);

    stop();
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it('NOTES: fonts loaded: without document.fonts it throws nothing and returns a function that does nothing', () => {
    delete (document as { fonts?: unknown }).fonts;

    let stop: (() => void) | undefined;
    expect(() => (stop = onFontsLoaded(vi.fn()))).not.toThrow();
    expect(stop).toBeTypeOf('function');
    expect(() => stop!()).not.toThrow();
  });
});

