import { afterEach, describe, expect, it, vi } from 'vitest';
import { isPageVisible, onVisibilityChange } from './on-visibility-change';

let state: DocumentVisibilityState = 'visible';

/** jsdom's tab is always visible: the test sets the state and fires the event by hand. */
function setVisibility(next: DocumentVisibilityState, { fire = true } = {}) {
  state = next;
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  if (fire) document.dispatchEvent(new Event('visibilitychange'));
}

describe('page visibility', () => {
  afterEach(() => {
    // Back to jsdom's own getter on Document.prototype.
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  it('S-word-rotate: isPageVisible: true only while the visibility state is "visible"', () => {
    setVisibility('visible', { fire: false });
    expect(isPageVisible()).toBe(true);
    setVisibility('hidden', { fire: false });
    expect(isPageVisible()).toBe(false);
  });

  it('S-word-rotate: onVisibilityChange: each visibilitychange event calls back with whether the page is visible', () => {
    const cb = vi.fn();
    const stop = onVisibilityChange(cb);
    setVisibility('hidden');
    setVisibility('visible');
    stop();
    expect(cb.mock.calls).toEqual([[false], [true]]);
  });

  it('S-word-rotate: onVisibilityChange: the returned function removes the listener', () => {
    const cb = vi.fn();
    onVisibilityChange(cb)();
    setVisibility('hidden');
    expect(cb).not.toHaveBeenCalled();
  });
});
