import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { matchesMedia, onMediaChange } from './on-media-change';

/** jsdom has no matchMedia: one list per query, which the test switches and fires by hand. */
const lists = new Map<string, EventTarget & { matches: boolean; media: string }>();
function list(query: string) {
  if (!lists.has(query)) lists.set(query, Object.assign(new EventTarget(), { matches: false, media: query }));
  return lists.get(query)!;
}
function setMatches(query: string, matches: boolean) {
  list(query).matches = matches;
  list(query).dispatchEvent(Object.assign(new Event('change'), { matches, media: query }));
}

describe('media queries', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => list(query));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    lists.clear();
  });

  it('S-constellation: matchesMedia: whether the query matches right now', () => {
    expect(matchesMedia('(max-width: 859px)')).toBe(false);
    list('(max-width: 859px)').matches = true;
    expect(matchesMedia('(max-width: 859px)')).toBe(true);
  });

  it('S-constellation: onMediaChange: each change of the query calls back with whether it matches, and only that query', () => {
    const cb = vi.fn();
    const stop = onMediaChange('(max-width: 859px)', cb);
    setMatches('(max-width: 859px)', true);
    setMatches('(prefers-reduced-motion: reduce)', true);
    setMatches('(max-width: 859px)', false);
    stop();
    expect(cb.mock.calls).toEqual([[true], [false]]);
  });

  it('S-constellation: onMediaChange: the returned function removes the listener', () => {
    const cb = vi.fn();
    onMediaChange('(max-width: 859px)', cb)();
    setMatches('(max-width: 859px)', true);
    expect(cb).not.toHaveBeenCalled();
  });

  it('S-constellation: without matchMedia, matchesMedia is false and onMediaChange returns a function that does nothing, neither throwing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(matchesMedia('(max-width: 859px)')).toBe(false);
    const stop = onMediaChange('(max-width: 859px)', vi.fn());
    expect(() => stop()).not.toThrow();
  });
});
