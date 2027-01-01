/**
 * Calls `cb` whenever the border box of `el` changes, in width or in height.
 *
 * Observes the border box, not the content box: a change of padding moves the content
 * without changing the content box (see NOTES.md). The first report, which the observer
 * sends as soon as observation starts, only records the starting size.
 * Returns a function that stops observing.
 */
export function onSizeChange(el: HTMLElement, cb: () => void): () => void {
  let last: { width: number; height: number } | undefined;
  const observer = new ResizeObserver((entries) => {
    const size = entries.at(-1)?.borderBoxSize[0];
    if (!size) return;
    const now = { width: size.inlineSize, height: size.blockSize };
    const changed = last !== undefined && (now.width !== last.width || now.height !== last.height);
    last = now;
    if (changed) cb();
  });
  observer.observe(el, { box: 'border-box' });
  return () => observer.disconnect();
}
