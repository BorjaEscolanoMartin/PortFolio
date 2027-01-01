import { onSizeChange } from './on-size-change';

/**
 * Calls `cb` once, the first time `share` of `el` is visible or its visible part takes
 * `share` of the viewport height, whichever comes first; then stops observing. Returns a
 * function that stops observing before that happens.
 *
 * The observer only calls back when the element's visible ratio crosses a listed threshold,
 * and the second share depends on the element's height, so the thresholds are `share` and
 * `share` of the viewport in element heights; the observer is created again when the
 * element's size or the window height changes (see NOTES.md). No root margin.
 */
export function onEnterVisible(el: HTMLElement, cb: () => void, share = 0.3): () => void {
  let observer: IntersectionObserver | undefined;

  const thresholds = () => {
    const height = el.offsetHeight;
    const ofViewport = height > 0 ? Math.min(1, (share * window.innerHeight) / height) : 1;
    return [...new Set([share, ofViewport])].sort((a, b) => a - b);
  };

  const onEntries: IntersectionObserverCallback = (entries) => {
    const entry = entries.at(-1);
    if (!entry || !entry.isIntersecting) return;
    const viewportHeight = entry.rootBounds?.height ?? window.innerHeight;
    const visibleShare = viewportHeight > 0 ? entry.intersectionRect.height / viewportHeight : 0;
    if (entry.intersectionRatio < share && visibleShare < share) return;
    stop();
    cb();
  };

  const watch = () => {
    observer?.disconnect();
    observer = new IntersectionObserver(onEntries, { rootMargin: '0px', threshold: thresholds() });
    observer.observe(el);
  };

  let windowHeight = window.innerHeight;
  const onWindowResize = () => {
    if (window.innerHeight === windowHeight) return;
    windowHeight = window.innerHeight;
    watch();
  };

  const stopSizeChange = onSizeChange(el, watch);
  window.addEventListener('resize', onWindowResize);
  watch();

  function stop() {
    observer?.disconnect();
    stopSizeChange();
    window.removeEventListener('resize', onWindowResize);
  }
  return stop;
}
