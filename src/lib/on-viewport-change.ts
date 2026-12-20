/**
 * Calls `cb` on every IntersectionObserver report for `el`, with whether any part of it
 * is in the viewport (no margin, threshold 0), until the returned function is called.
 *
 * The observer also reports the initial state when observation starts. Unlike
 * `onEnterViewport`, it keeps observing and has no entry threshold.
 */
export function onViewportChange(el: HTMLElement, cb: (inViewport: boolean) => void): () => void {
  const observer = new IntersectionObserver(
    (entries) => {
      const latest = entries.at(-1);
      if (latest) cb(latest.isIntersecting);
    },
    { rootMargin: '0px', threshold: 0 },
  );
  observer.observe(el);
  return () => observer.disconnect();
}
