/** Default: the block must be 15% inside the viewport from the bottom (see NOTES.md). */
export const DEFAULT_ENTER_ROOT_MARGIN = '0px 0px -15% 0px';

/**
 * Calls `cb` once, the first time `el` enters the viewport, then stops observing.
 * Returns a function that stops observing before that happens.
 */
export function onEnterViewport(
  el: HTMLElement,
  cb: () => void,
  rootMargin: string = DEFAULT_ENTER_ROOT_MARGIN,
): () => void {
  const observer = new IntersectionObserver(
    (entries) => {
      // The observer also reports the initial state when observation starts, visible or not.
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      cb();
    },
    { rootMargin },
  );
  observer.observe(el);
  return () => observer.disconnect();
}
