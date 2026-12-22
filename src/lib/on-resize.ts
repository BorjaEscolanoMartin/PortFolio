/**
 * Calls `cb` whenever the content width of `el` changes.
 *
 * The first report, which the observer sends as soon as observation starts, only
 * records the starting width. Changes that affect only the height are ignored.
 * Returns a function that stops observing.
 */
export function onResize(el: HTMLElement, cb: () => void): () => void {
  let lastWidth: number | undefined;
  const observer = new ResizeObserver((entries) => {
    const entry = entries.at(-1);
    if (!entry) return;
    const width = entry.contentRect.width;
    const isFirstReport = lastWidth === undefined;
    const widthChanged = width !== lastWidth;
    lastWidth = width;
    if (!isFirstReport && widthChanged) cb();
  });
  observer.observe(el);
  return () => observer.disconnect();
}
