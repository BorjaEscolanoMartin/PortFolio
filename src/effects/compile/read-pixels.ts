import { cropVisible, type VisiblePart } from './block-colors';

/** The most points to read, more or less, so that analysing a large capture fits in a frame. */
const MAX_POINTS = 200_000;

/**
 * The visible part of an image as pixels, at the size of its box or, if it has more points
 * than `MAX_POINTS`, reduced to that many with the same proportions. It throws a
 * `SecurityError` if the image is from another origin and is not served with CORS.
 */
export function readPixels(image: CanvasImageSource, visible: VisiblePart, width: number, height: number): ImageData {
  const scale = Math.min(1, Math.sqrt(MAX_POINTS / (width * height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  // Only drawn to be read back.
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(cropVisible(image, visible), 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}
