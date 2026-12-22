/** Whether the page's tab is visible right now. */
export function isPageVisible(): boolean {
  return document.visibilityState === 'visible';
}

/**
 * Calls `cb` on every `visibilitychange` event with whether the page is visible,
 * until the returned function is called.
 */
export function onVisibilityChange(cb: (visible: boolean) => void): () => void {
  const listener = () => cb(isPageVisible());
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}
