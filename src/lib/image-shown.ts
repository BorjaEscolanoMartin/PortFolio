/**
 * Calls back once the image has been shown: loaded and decoded (`decode()` resolved). If it
 * fails to load or to decode, it never calls back. Returns a function that cancels it.
 */
export function onImageShown(img: HTMLImageElement, cb: () => void): () => void {
  let cancelled = false;
  const decode = () => {
    img.decode().then(
      () => {
        if (!cancelled) cb();
      },
      () => {},
    );
  };
  if (img.complete && img.naturalWidth > 0) decode();
  else img.addEventListener('load', decode, { once: true });
  return () => {
    cancelled = true;
    img.removeEventListener('load', decode);
  };
}
