/** The media query list for `query`, or undefined where the browser has no `matchMedia`. */
function mediaList(query: string): MediaQueryList | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined;
}

/** Whether `query` matches right now (false where there is no `matchMedia`). */
export function matchesMedia(query: string): boolean {
  return mediaList(query)?.matches ?? false;
}

/**
 * Calls `cb` on every change of `query` with whether it matches, until the returned function
 * is called. No call at start: read `matchesMedia` for that. Where there is no `matchMedia`,
 * it never calls back.
 */
export function onMediaChange(query: string, cb: (matches: boolean) => void): () => void {
  const list = mediaList(query);
  if (!list) return () => {};
  const listener = (event: MediaQueryListEvent) => cb(event.matches);
  list.addEventListener('change', listener);
  return () => list.removeEventListener('change', listener);
}
