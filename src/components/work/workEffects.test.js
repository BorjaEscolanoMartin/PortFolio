import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startWorkEffects } from './workEffects';

// How the chapter wires its effects. Each effect is replaced by a recorder; the effects
// themselves are tested in src/effects, and together in WorkChapter.realEffects.test.jsx.
const made = [];
vi.mock('../../effects/constellation/constellation', () => ({
  constellation: vi.fn((root, options) => {
    const instance = { root, options, destroy: vi.fn(), pause: vi.fn(), resume: vi.fn(), select: vi.fn(), clear: vi.fn() };
    made.push(instance);
    return instance;
  }),
}));

const viewport = { inside: false, enter: null };
vi.mock('../../lib/is-in-viewport', () => ({ isInViewport: () => viewport.inside }));
vi.mock('../../lib/on-enter-visible', () => ({
  onEnterVisible: (_el, cb) => {
    viewport.enter = cb;
    return () => {};
  },
}));

function start(options = { paused: false }) {
  const root = document.createElement('div');
  root.innerHTML = '<p data-word></p><div data-constellation></div>';
  return { root, effects: startWorkEffects(root, options) };
}
/** Whether an instance would play its entry: only if its root is not seen when it is made. */
const hasEntry = ({ root, options }) => !options.deps.isInViewport(root);

describe('startWorkEffects', () => {
  beforeEach(() => {
    made.length = 0;
    viewport.inside = false;
    viewport.enter = null;
  });

  it('starts the constellation on its element, running', () => {
    const { root } = start();
    expect(made).toHaveLength(1);
    expect(made[0].root).toBe(root.querySelector('[data-constellation]'));
    expect(made[0].pause).not.toHaveBeenCalled();
  });

  it('brings the word in with the entry, also after a change of language', () => {
    const { root, effects } = start();
    effects.refreshTexts({});
    expect(made).toHaveLength(2);
    for (const { options } of made) expect(options.background).toBe(root.querySelector('[data-word]'));
  });

  it('starts paused when the animations are paused', () => {
    start({ paused: true });
    expect(made).toHaveLength(1);
    expect(made[0].pause).toHaveBeenCalledTimes(1);
  });

  it('pauses and resumes once per change', () => {
    const { effects } = start();
    expect(made).toHaveLength(1);
    effects.setPaused(false);
    effects.setPaused(true);
    effects.setPaused(true);
    expect(made[0].pause).toHaveBeenCalledTimes(1);
    expect(made[0].resume).not.toHaveBeenCalled();
    effects.setPaused(false);
    expect(made[0].resume).toHaveBeenCalledTimes(1);
  });

  it('makes the constellation again when the texts change, destroying the previous one first', () => {
    const { root, effects } = start();
    effects.refreshTexts({});
    expect(made).toHaveLength(2);
    expect(made[0].destroy).toHaveBeenCalledTimes(1);
    expect(made[1].root).toBe(root.querySelector('[data-constellation]'));
    expect(made[1].pause).not.toHaveBeenCalled();
  });

  it('keeps the pause when the texts change', () => {
    const { effects } = start();
    effects.setPaused(true);
    effects.refreshTexts({});
    expect(made).toHaveLength(2);
    expect(made[1].pause).toHaveBeenCalledTimes(1);
  });

  it('plays the entry again after a change of language only if nobody has seen it', () => {
    const { effects } = start();
    expect(made).toHaveLength(1);
    expect(hasEntry(made[0])).toBe(true);
    effects.refreshTexts({});
    expect(hasEntry(made[1])).toBe(true);

    // The entry of the live one starts.
    const played = vi.fn();
    made[1].options.deps.onEnterVisible(made[1].root, played);
    viewport.enter();
    expect(played).toHaveBeenCalledTimes(1);
    effects.refreshTexts({});
    expect(hasEntry(made[2])).toBe(false);
  });

  it('does not play the entry later if the constellation was in view when it started', () => {
    viewport.inside = true;
    const { effects } = start();
    expect(made).toHaveLength(1);
    expect(hasEntry(made[0])).toBe(false);
    viewport.inside = false;
    effects.refreshTexts({});
    expect(hasEntry(made[1])).toBe(false);
  });

  it('does not play the entry after a pause, which had already ended it', () => {
    const { effects } = start();
    effects.setPaused(true);
    effects.setPaused(false);
    effects.refreshTexts({});
    expect(made).toHaveLength(2);
    expect(hasEntry(made[1])).toBe(false);
  });

  it('does not play the entry after starting paused, which had already ended it', () => {
    const { effects } = start({ paused: true });
    effects.setPaused(false);
    effects.refreshTexts({});
    expect(made).toHaveLength(2);
    expect(hasEntry(made[1])).toBe(false);
  });

  it('destroys the live constellation, and does nothing afterwards', () => {
    const { effects } = start();
    effects.refreshTexts({});
    effects.destroy();
    effects.destroy();
    effects.refreshTexts({});
    effects.setPaused(true);
    expect(made).toHaveLength(2);
    for (const instance of made) expect(instance.destroy).toHaveBeenCalledTimes(1);
    expect(made[1].pause).not.toHaveBeenCalled();
  });
});
