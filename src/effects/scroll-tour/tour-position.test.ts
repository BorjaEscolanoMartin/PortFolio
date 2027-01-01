import { describe, expect, it } from 'vitest';
import { momentAt, positionAt, screensOf, valuesAt, type TourShape } from './tour-position';

/** The journey of the page, with the measures of the spec. */
const shapeOf = (stops: number, screensPerStop = 1.5): TourShape => ({ stops, screensPerStop, screensBefore: 0.5, screensAfter: 0.5 });

describe('tour position', () => {
  it.each([
    [1, 1.5, 3.5],
    [3, 1.5, 6.5],
    [6, 1.5, 11],
    [4, 2, 10],
  ])('S-scroll-tour: with N stops of D screens the section is 2 + N × D screens high, and the position is 0 at 0.5 screens from the start and N at 0.5 from the end: N = %d, D = %d', (stops, perStop, screens) => {
    const shape = shapeOf(stops, perStop);
    expect(screensOf(shape)).toBe(screens);

    // One screen is seen: the section scrolls the rest.
    const scrolled = screens - 1;
    const at = (screensFromStart: number) => positionAt(screensFromStart / scrolled, shape);
    expect(at(0.5), '0.5 from the start').toBe(0);
    expect(at(0.5 + perStop), 'a stop later').toBe(1);
    expect(at(scrolled - 0.5), '0.5 from the end').toBe(stops);
    // Outside the stops it goes on at the same pace.
    expect(at(0), 'at the start').toBeCloseTo(-0.5 / perStop, 6);
    expect(at(scrolled), 'at the end').toBeCloseTo(stops + 0.5 / perStop, 6);
  });

  it('NOTES: rounding: the start of every stop is a whole position, without the noise of the sums', () => {
    for (const perStop of [1, 1.2, 1.5, 1.7, 2]) {
      for (let stops = 1; stops <= 12; stops += 1) {
        const shape = shapeOf(stops, perStop);
        const scrolled = screensOf(shape) - 1;
        // Object.is: a -0 is not a 0 either.
        for (let n = 0; n <= stops; n += 1) {
          expect(positionAt((0.5 + n * perStop) / scrolled, shape), `stop ${n} of ${stops}, D = ${perStop}`).toBe(n);
        }
      }
    }
  });

  it('S-scroll-tour: the phase and the current stop are the ones of the table in every part of a stop, also at its limits, in the first stop and in the last', () => {
    const JUST = 0.000001;
    // Of three stops. Each phase starts at its limit, and the one before goes on until just before it.
    const starts: [number, string, number | null][] = [
      [-1 / 3, 'before', null],
      [0, 'lit', 0],
      [0.1, 'zoom', 0],
      [0.34, 'compile', 0],
      [0.62, 'compiled', 0],
      [0.86, 'back', 0],
      // The next one is announced until it begins, with the stop that is left still as the current one.
      [0.93, 'next', 0],
      [1.03, 'lit', 1],
      [1.1, 'zoom', 1],
      [1.34, 'compile', 1],
      [1.62, 'compiled', 1],
      [1.86, 'back', 1],
      [1.93, 'next', 1],
      [2.03, 'lit', 2],
      [2.1, 'zoom', 2],
      [2.34, 'compile', 2],
      [2.62, 'compiled', 2],
      // There is no next one after the last.
      [2.86, 'back', 2],
      [3, 'after', null],
    ];
    starts.forEach(([start, phase, stop], i) => {
      const end = starts[i + 1]?.[0] ?? 3 + 1 / 3;
      for (const position of [start, (start + end) / 2, end - JUST]) {
        expect(momentAt(position, 3), `position ${position}`).toEqual({ phase, stop });
      }
    });
    // Alone, a stop is the first and the last.
    expect(momentAt(0, 1)).toEqual({ phase: 'lit', stop: 0 });
    expect(momentAt(0.95, 1)).toEqual({ phase: 'back', stop: 0 });
    expect(momentAt(1, 1)).toEqual({ phase: 'after', stop: null });
  });

  it('S-scroll-tour: lit, zoom, compile and passed are the ones of the formulas, before the stop the ones of its start and after it the ones of its end', () => {
    const start = [0, 0, 0, false];
    const end = [1, 0, 1, true];
    // Where in the stop, and its lit, zoom, compile and passed, worked out by hand.
    const table: [number, (number | boolean)[]][] = [
      [-1.2, start],
      [-0.000001, start],
      [0, start],
      [0.03, start],
      [0.065, [0.5, 0, 0, false]],
      [0.1, [1, 0, 0, false]],
      [0.16, [1, 0.25, 0, false]],
      [0.22, [1, 0.5, 0, false]],
      [0.34, [1, 1, 0, false]],
      [0.48, [1, 1, 0.5, false]],
      [0.62, [1, 1, 1, false]],
      [0.86, [1, 1, 1, false]],
      [0.899999, [1, 0.636373, 1, false]],
      [0.9, [1, 0.636364, 1, true]],
      [0.915, [1, 0.5, 1, true]],
      [0.97, end],
      [1, end],
      [1.8, end],
    ];
    for (const stop of [0, 1, 5]) {
      for (const [t, [lit, zoom, compile, passed]] of table) {
        expect(valuesAt(stop + t, stop), `t = ${t} of stop ${stop}`).toEqual({ lit, zoom, compile, passed });
      }
    }
  });
});
