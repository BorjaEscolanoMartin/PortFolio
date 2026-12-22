import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pausableTimeout } from './pausable-timeout';

describe('pausableTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('S-word-rotate: pausableTimeout: calls back once, after the given time', () => {
    const cb = vi.fn();
    pausableTimeout(cb, 1600);

    vi.advanceTimersByTime(1599);
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(cb).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(5000);
    expect(cb).toHaveBeenCalledOnce();
  });

  it('S-word-rotate: pausableTimeout: after pause, resume only waits for the time that was left', () => {
    const cb = vi.fn();
    const timeout = pausableTimeout(cb, 1600);

    vi.advanceTimersByTime(1000);
    timeout.pause();
    vi.advanceTimersByTime(10_000);
    expect(cb).not.toHaveBeenCalled();

    timeout.resume();
    vi.advanceTimersByTime(599);
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(cb).toHaveBeenCalledOnce();
  });

  it('S-word-rotate: pausableTimeout: repeated pause() and resume() calls act like one', () => {
    const cb = vi.fn();
    const timeout = pausableTimeout(cb, 1600);

    vi.advanceTimersByTime(1000);
    timeout.pause();
    vi.advanceTimersByTime(300);
    timeout.pause();
    vi.advanceTimersByTime(300);
    timeout.resume();
    vi.advanceTimersByTime(300);
    timeout.resume();

    vi.advanceTimersByTime(299);
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(cb).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(5000);
    expect(cb).toHaveBeenCalledOnce();
  });

  it('S-word-rotate: pausableTimeout: cancel() prevents the callback, also after a later resume()', () => {
    const cb = vi.fn();
    const timeout = pausableTimeout(cb, 1600);

    vi.advanceTimersByTime(1000);
    timeout.cancel();
    timeout.resume();
    vi.advanceTimersByTime(10_000);
    expect(cb).not.toHaveBeenCalled();
  });
});
