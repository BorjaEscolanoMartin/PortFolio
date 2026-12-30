/**
 * Calls back once the image has been shown: loaded and decoded (`decode()` resolved). If it
 * fails to load or to decode, now or before this call, it calls `onFail` instead, never
 * before returning. Returns a function that cancels both.
 */
export function onImageShown(img: HTMLImageElement, cb: () => void, onFail: () => void = () => {}): () => void {
  let cancelled = false;
  const fail = () => {
    if (!cancelled) onFail();
  };
  const decode = () => {
    img.decode().then(
      () => {
        if (!cancelled) cb();
      },
      fail,
    );
  };
  if (img.complete && img.naturalWidth > 0) decode();
  else {
    img.addEventListener('load', decode, { once: true });
    // Complete without a size: it had already failed. An image with no address yet is also complete.
    // The address can come from `srcset` or from the `<source>` of a `<picture>` too.
    if (img.complete && (img.currentSrc || img.getAttribute('src'))) queueMicrotask(fail);
    else img.addEventListener('error', fail, { once: true });
  }
  return () => {
    cancelled = true;
    img.removeEventListener('load', decode);
    img.removeEventListener('error', fail);
  };
}
