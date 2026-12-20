import { describe, expect, it, vi } from 'vitest';
import { onImageShown } from './image-shown';

/** An image whose loading state and decode() the test controls (jsdom loads no images). */
function fakeImage({ loaded = false, decode = () => Promise.resolve() }: { loaded?: boolean; decode?: () => Promise<void> } = {}) {
  const img = document.createElement('img');
  let complete = loaded;
  Object.defineProperty(img, 'complete', { get: () => complete });
  Object.defineProperty(img, 'naturalWidth', { get: () => (complete ? 1200 : 0) });
  const decodeSpy = vi.fn(decode);
  img.decode = decodeSpy;
  return {
    img,
    decode: decodeSpy,
    load() {
      complete = true;
      img.dispatchEvent(new Event('load'));
    },
    fail() {
      complete = true;
      img.dispatchEvent(new Event('error'));
    },
  };
}

/** Lets pending promise callbacks run. */
async function settle() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

describe('onImageShown', () => {
  it('S-code-trail: onImageShown: calls back once the image has loaded and decode() has resolved, not before', async () => {
    let decoded: () => void = () => {};
    const image = fakeImage({ decode: () => new Promise((resolve) => (decoded = resolve)) });
    const cb = vi.fn();
    onImageShown(image.img, cb);

    await settle();
    expect(cb, 'before loading').not.toHaveBeenCalled();
    image.load();
    await settle();
    expect(cb, 'loaded, not decoded').not.toHaveBeenCalled();
    decoded();
    await settle();
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it('S-code-trail: onImageShown: an image already loaded calls back after decode()', async () => {
    const image = fakeImage({ loaded: true });
    const cb = vi.fn();
    onImageShown(image.img, cb);
    await settle();
    expect(image.decode).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it('S-code-trail: onImageShown: never calls back if the image fails to load or to decode', async () => {
    const failing = fakeImage();
    const cb = vi.fn();
    onImageShown(failing.img, cb);
    failing.fail();
    await settle();

    const undecodable = fakeImage({ loaded: true, decode: () => Promise.reject(new Error('EncodingError')) });
    onImageShown(undecodable.img, cb);
    await settle();

    expect(cb).not.toHaveBeenCalled();
  });
  it('S-code-trail: onImageShown: the returned function cancels the callback', async () => {
    const image = fakeImage();
    const cb = vi.fn();
    const stop = onImageShown(image.img, cb);
    stop();
    image.load();
    await settle();
    expect(cb).not.toHaveBeenCalled();
  });
});
