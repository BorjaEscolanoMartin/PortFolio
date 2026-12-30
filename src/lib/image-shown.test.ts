import { describe, expect, it, vi } from 'vitest';
import { onImageShown } from './image-shown';

/** An image whose loading state and decode() the test controls (jsdom loads no images). */
function fakeImage({ loaded = false, broken = false, decode = () => Promise.resolve() }: { loaded?: boolean; broken?: boolean; decode?: () => Promise<void> } = {}) {
  const img = document.createElement('img');
  let complete = loaded;
  // Like the browser's, a broken image is complete too, but without a size.
  let hasSize = !broken;
  Object.defineProperty(img, 'complete', { get: () => complete });
  Object.defineProperty(img, 'naturalWidth', { get: () => (complete && hasSize ? 1200 : 0) });
  const decodeSpy = vi.fn(decode);
  img.decode = decodeSpy;
  return {
    img,
    decode: decodeSpy,
    load() {
      complete = true;
      hasSize = true;
      img.dispatchEvent(new Event('load'));
    },
    fail() {
      complete = true;
      hasSize = false;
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
  it('S-compile: onImageShown: cancelling while the image is being decoded cancels the callback too', async () => {
    let decoded: () => void = () => {};
    const image = fakeImage({ loaded: true, decode: () => new Promise((resolve) => (decoded = resolve)) });
    const cb = vi.fn();
    const stop = onImageShown(image.img, cb);
    await settle();
    stop();
    decoded();
    await settle();
    expect(cb).not.toHaveBeenCalled();
  });
  it('S-compile: onImageShown: calls the failure callback, once, if the image does not load or cannot be decoded', async () => {
    const failing = fakeImage();
    const cb = vi.fn();
    const onFail = vi.fn();
    onImageShown(failing.img, cb, onFail);
    await settle();
    expect(onFail, 'still loading').not.toHaveBeenCalled();
    failing.fail();
    await settle();
    expect(onFail, 'not loaded').toHaveBeenCalledTimes(1);

    const undecodable = fakeImage({ loaded: true, decode: () => Promise.reject(new Error('EncodingError')) });
    onImageShown(undecodable.img, cb, onFail);
    await settle();
    expect(onFail, 'not decoded').toHaveBeenCalledTimes(2);

    // One that is shown does not fail.
    onImageShown(fakeImage({ loaded: true }).img, vi.fn(), onFail);
    await settle();
    expect(onFail, 'shown').toHaveBeenCalledTimes(2);
    expect(cb).not.toHaveBeenCalled();
  });
  it('S-compile: onImageShown: an image that had already failed calls the failure callback, after returning', async () => {
    const image = fakeImage({ loaded: true, broken: true });
    image.img.src = 'missing.webp';
    const cb = vi.fn();
    const onFail = vi.fn();
    onImageShown(image.img, cb, onFail);
    expect(onFail, 'before returning').not.toHaveBeenCalled();
    await settle();
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(cb).not.toHaveBeenCalled();

    // Its address comes from srcset, or from the <source> of a <picture>: it has no src.
    const chosen = fakeImage({ loaded: true, broken: true });
    Object.defineProperty(chosen.img, 'currentSrc', { value: 'https://example.com/missing.webp' });
    onImageShown(chosen.img, cb, onFail);
    await settle();
    expect(onFail, 'without src').toHaveBeenCalledTimes(2);
  });
  it('S-compile: onImageShown: an image that fails and then loads, as the page changes its address, calls back', async () => {
    const image = fakeImage();
    const cb = vi.fn();
    const onFail = vi.fn();
    onImageShown(image.img, cb, onFail);
    image.fail();
    image.load();
    await settle();
    expect([onFail.mock.calls.length, cb.mock.calls.length]).toEqual([1, 1]);
  });
  it('S-compile: onImageShown: an image with no address yet has not failed', async () => {
    const image = fakeImage({ loaded: true, broken: true });
    const cb = vi.fn();
    const onFail = vi.fn();
    onImageShown(image.img, cb, onFail);
    await settle();
    expect(onFail).not.toHaveBeenCalled();
    // The page gives it one later.
    image.load();
    await settle();
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it('S-compile: onImageShown: the returned function cancels the failure callback, in every case', async () => {
    const onFail = vi.fn();
    const failing = fakeImage();
    const failed = fakeImage({ loaded: true, broken: true });
    failed.img.src = 'missing.webp';
    const undecodable = fakeImage({ loaded: true, decode: () => Promise.reject(new Error('EncodingError')) });
    for (const { img } of [failing, failed, undecodable]) onImageShown(img, vi.fn(), onFail)();
    failing.fail();
    await settle();
    expect(onFail).not.toHaveBeenCalled();
  });
});
