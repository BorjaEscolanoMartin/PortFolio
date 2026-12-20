import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefersNoHover } from './prefers-no-hover';

/** A matchMedia where only the given query matches; it records the queries asked. */
function stubMatchMedia(matching: string | null) {
  const queries: string[] = [];
  vi.stubGlobal('matchMedia', (query: string) => {
    queries.push(query);
    return { matches: query === matching, media: query } as MediaQueryList;
  });
  return queries;
}

describe('prefersNoHover', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('S-code-trail: prefersNoHover: true when the device matches (hover: none)', () => {
    const queries = stubMatchMedia('(hover: none)');
    expect(prefersNoHover()).toBe(true);
    expect(queries).toEqual(['(hover: none)']);
  });
  it('S-code-trail: prefersNoHover: false when the device can hover', () => {
    stubMatchMedia(null);
    expect(prefersNoHover()).toBe(false);
  });
});
