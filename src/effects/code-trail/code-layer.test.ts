import { describe, expect, it } from 'vitest';
import { characterIntensity, luminance } from './code-layer';

describe('code layer', () => {
  it("S-code-trail: a character's intensity is linear with the photo's luminance at that point, rescaled with a 20% minimum (intensity = 0.2 + 0.8 × luminance): luminance 0 gives 20%, 50% gives 60% and full luminance gives 100%", () => {
    expect(characterIntensity(0)).toBeCloseTo(0.2, 9);
    expect(characterIntensity(0.5)).toBeCloseTo(0.6, 9);
    expect(characterIntensity(1)).toBeCloseTo(1, 9);
    // Linear: equal luminance steps give equal intensity steps.
    expect(characterIntensity(0.25)).toBeCloseTo(0.4, 9);
    expect(characterIntensity(0.75)).toBeCloseTo(0.8, 9);
  });
  it('S-code-trail: the luminance of a point is 0.2126 × R + 0.7152 × G + 0.0722 × B, with R, G and B from 0 to 1: black gives 0, white gives 1 and pure green (0, 1, 0) gives 0.7152, that is, an intensity of 77.216%', () => {
    expect(luminance(0, 0, 0)).toBe(0);
    expect(luminance(1, 1, 1)).toBeCloseTo(1, 9);
    expect(luminance(0, 1, 0)).toBeCloseTo(0.7152, 9);
    expect(characterIntensity(luminance(0, 1, 0))).toBeCloseTo(0.77216, 9);
    // Each channel with its own weight.
    expect(luminance(1, 0, 0)).toBeCloseTo(0.2126, 9);
    expect(luminance(0, 0, 1)).toBeCloseTo(0.0722, 9);
  });
});
