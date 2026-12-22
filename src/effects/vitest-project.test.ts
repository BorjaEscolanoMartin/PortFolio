// Portfolio-owned (not copied from lab-efectos): pins the Vitest "effects"
// project, which runs src/effects/ and src/lib/ with `restoreMocks: true`
// like the lab, so the copied tests behave as they do there.
import { describe, expect, it, vi } from 'vitest';

describe('effects Vitest project', () => {
  it('lets a test replace Math.random with a spy', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(Math.random()).toBe(0.5);
  });

  it('restores spies between tests (restoreMocks)', () => {
    expect(vi.isMockFunction(Math.random)).toBe(false);
  });
});
