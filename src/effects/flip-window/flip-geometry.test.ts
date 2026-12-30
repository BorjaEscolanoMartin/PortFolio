import { describe, expect, it } from 'vitest';
import { frameAt, placeBetween, type Frame, type Place } from './flip-geometry';

const ROOT: Place = { left: 600, top: 100, width: 600, height: 400, radius: 12 };
/** Where the browser scales from unless the page says otherwise. */
const CENTRE = { x: 300, y: 200 };

/** Small windows of different proportions, and the frames halfway to the root, worked out by hand from the spec's formula. */
const CASES: { name: string; from: Place; halfway: Place; frame: Frame }[] = [
  {
    name: 'wider than the root: cropped only at the bottom',
    from: { left: 40, top: 300, width: 300, height: 100, radius: 4 },
    halfway: { left: 320, top: 200, width: 450, height: 250, radius: 8 },
    frame: { scale: 0.75, x: -355, y: 50, side: 0, bottom: 400 - 250 / 0.75, radius: 8 / 0.75 },
  },
  {
    name: 'taller than the root: cropped only at the sides, evenly',
    from: { left: 40, top: 300, width: 120, height: 200, radius: 4 },
    halfway: { left: 320, top: 200, width: 360, height: 300, radius: 8 },
    frame: { scale: 0.75, x: -400, y: 50, side: 60, bottom: 0, radius: 8 / 0.75 },
  },
  {
    name: 'with the proportions of the root: not cropped',
    from: { left: 40, top: 300, width: 150, height: 100, radius: 4 },
    halfway: { left: 320, top: 200, width: 375, height: 250, radius: 8 },
    frame: { scale: 0.625, x: -392.5, y: 25, side: 0, bottom: 0, radius: 12.8 },
  },
];

function expectClose(actual: object, expected: object) {
  expect(Object.keys(actual).sort()).toEqual(Object.keys(expected).sort());
  for (const [name, value] of Object.entries(expected)) {
    expect((actual as Record<string, number>)[name], name).toBeCloseTo(value as number, 6);
  }
}

describe('flip geometry', () => {
  for (const { name, from, halfway, frame } of CASES) {
    it(`NOTES: flip geometry: a small window ${name}`, () => {
      expectClose(placeBetween(from, ROOT, 0), from);
      expectClose(placeBetween(from, ROOT, 0.5), halfway);
      expectClose(placeBetween(from, ROOT, 1), ROOT);
      expectClose(frameAt(halfway, ROOT, CENTRE), frame);
    });
  }

  it('NOTES: flip geometry: in its own place the root is neither moved, scaled nor cropped', () => {
    expectClose(frameAt(ROOT, ROOT, CENTRE), { scale: 1, x: 0, y: 0, side: 0, bottom: 0, radius: 12 });
  });

  it('NOTES: flip geometry: it counts the transform origin that the page has given to the root', () => {
    const { halfway, frame } = CASES[0];
    expectClose(frameAt(halfway, ROOT, { x: 0, y: 0 }), { ...frame, x: -280, y: 100 });
  });
});
