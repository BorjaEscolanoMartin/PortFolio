import { describe, expect, it } from 'vitest';
import { trailMaskSize } from './mask-size';

describe('trailMaskSize', () => {
  it("S-code-trail: the trail mask is half the canvas's width and half its height: with an 800 × 600 pixel canvas, the mask is 400 × 300", () => {
    expect(trailMaskSize(800, 600)).toEqual({ width: 400, height: 300 });
    // Odd sizes round up, so the mask always covers the canvas (NOTES: mask size).
    expect(trailMaskSize(801, 601)).toEqual({ width: 401, height: 301 });
    expect(trailMaskSize(1, 1)).toEqual({ width: 1, height: 1 });
  });
});
