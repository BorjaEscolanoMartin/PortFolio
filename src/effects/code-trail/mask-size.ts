/**
 * Size in pixels of the trail mask for a canvas of `width` × `height` pixels: half in each
 * direction (a quarter of the pixels), rounded up so the mask always covers the canvas.
 */
export function trailMaskSize(width: number, height: number): { width: number; height: number } {
  return { width: Math.ceil(width / 2), height: Math.ceil(height / 2) };
}
