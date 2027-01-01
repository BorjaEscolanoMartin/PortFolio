import { describe, expect, it } from 'vitest';
import { planChange } from './tour-change';

const STOPS = 3;

describe('tour change', () => {
  it('S-scroll-tour: the steps of a change, their parts and how long they take are the ones of the table, and the pace multiplies the times', () => {
    // When, in milliseconds, and what is seen then: the ends of each step, its middle and a quarter, where only a straight line is at a quarter of the way.
    const table = [
      [0, 0.86], [252.5, 0.8875], [505, 0.915], [1010, 0.97],
      [1080, 0.97], [1149, 0.97],
      [1150, 2.03], [1267.5, 2.0475], [1385, 2.065], [1620, 2.1],
      [1940, 2.16], [2260, 2.22], [2900, 2.34],
      // sine.inOut: at a quarter of the time, 14.6447 % of the way.
      [3202.5, 2.381005], [3505, 2.48], [4110, 2.62],
      [4160, 2.65], [4210, 2.68], [4310, 2.74], [9000, 2.74],
    ];
    for (const pace of [1, 0.5, 2]) {
      const change = planChange({ from: 0.74, to: 2, stops: STOPS, pace });
      expect([change.placeAt, change.duration], `pace ${pace}`).toEqual([1150 * pace, 4310 * pace]);
      for (const [ms, position] of table) expect(change.at(ms * pace), `pace ${pace}, at ${ms} ms`).toBeCloseTo(position, 5);
    }

    // The other way it is the same.
    const back = planChange({ from: 2.74, to: 0, stops: STOPS, pace: 1 });
    expect([back.placeAt, back.duration]).toEqual([1150, 4310]);
    expect([0, 1010, 1150, 2900, 4310].map(back.at).map((position) => Number(position.toFixed(6)))).toEqual([2.86, 2.97, 0.03, 0.34, 0.74]);

    // To the end there is nothing to open.
    const end = planChange({ from: 0.74, to: STOPS, stops: STOPS, pace: 1 });
    expect([end.placeAt, end.duration, end.at(1149), end.at(1150), end.at(9000)]).toEqual([1150, 1150, expect.closeTo(0.97, 6), STOPS, STOPS]);
  });

  it('S-scroll-tour: the window closes as its starting point asks for, in the five cases, and the first two steps take at least 740 ms together', () => {
    /** Where the closing starts and ends, how long it takes, and when the page changes its place. */
    const cases: [name: string, from: number, start: number, end: number, ms: number, placeAt: number][] = [
      ['compiled', 1.62, 1.86, 1.97, 1010, 1150],
      ['compiled, at its end', 1.859, 1.86, 1.97, 1010, 1150],
      ['back', 1.86, 1.86, 1.97, 1010, 1150],
      // 0.055 of the 0.11 that there is, and the wait is longer.
      ['back, halfway', 1.915, 1.915, 1.97, 505, 740],
      ['next, with the window nearly there', 1.959, 1.959, 1.97, 101, 740],
      // 2.3 - 2 is a little less than 0.3 for the computer.
      ['open, or nearly', 2.3, 2.3, 2.97, 1350, 1490],
      ['compiling', 1.619, 1.619, 1.97, 1350, 1490],
      ['it has just come out', 1.1, 1.1, 1.04, 810, 950],
      ['growing', 1.299, 1.299, 1.04, 810, 950],
    ];
    for (const [name, from, start, end, ms, placeAt] of cases) {
      const change = planChange({ from, to: 0, stops: STOPS, pace: 1 });
      expect(change.placeAt, name).toBeCloseTo(placeAt, 6);
      expect(change.duration, name).toBeCloseTo(placeAt + 3160, 6);
      expect(change.at(0), `${name}, at the start`).toBeCloseTo(start, 6);
      // In a straight line, as the window has its own curve.
      expect(change.at(ms / 4), `${name}, at a quarter`).toBeCloseTo(start + (end - start) / 4, 6);
      expect(change.at(ms / 2), `${name}, halfway`).toBeCloseTo((start + end) / 2, 6);
      expect(change.at(ms), `${name}, closed`).toBeCloseTo(end, 6);
      expect(change.at(placeAt - 1), `${name}, waiting`).toBeCloseTo(end, 6);
      expect(change.at(placeAt), `${name}, in the other`).toBeCloseTo(0.03, 6);
    }

    // With nothing to close, it stays where it is.
    for (const from of [-0.2, 0, 1.02, 1.099, 1.97, 1.999, STOPS, STOPS + 0.2]) {
      const change = planChange({ from, to: 0, stops: STOPS, pace: 1 });
      expect([change.placeAt, change.at(0), change.at(739), change.at(740)], `from ${from}`).toEqual([740, from, from, 0.03]);
    }

    // The pace is also the one of the closings, and of the least that they take.
    const paced = (from: number) => planChange({ from, to: 0, stops: STOPS, pace: 2 }).placeAt;
    expect([1.4, 1.2, 1.915, 1.02].map(paced).map(Math.round)).toEqual([2980, 1900, 1480, 1480]);
  });

  it('S-scroll-tour: with the scene in part out of its place, the page takes it there in 740 ms instead of waiting, and with none of it seen the page changes its place at once', () => {
    const plan = (from: number, scene: 'partial' | 'unseen', pace = 1) => planChange({ from, to: 2, stops: STOPS, pace, scene });
    const free = plan(-0.6, 'partial');
    expect([free.settle, free.placeAt, free.duration, free.at(739), free.at(740)]).toEqual([{ at: 0, ms: 740 }, 740, 3900, -0.6, 2.03]);
    // What is still seen of a stop closes first.
    const closing = plan(0.74, 'partial');
    expect([closing.settle, closing.placeAt, closing.at(1749)]).toEqual([{ at: 1010, ms: 740 }, 1750, expect.closeTo(0.97, 6)]);
    expect(plan(0.74, 'partial', 2).settle).toEqual({ at: 2020, ms: 1480 });
    for (const from of [-2, 0.74]) {
      const unseen = plan(from, 'unseen');
      expect([unseen.settle, unseen.closing, unseen.placeAt, unseen.duration, unseen.at(0)], `from ${from}`).toEqual([null, null, 0, 3160, 2.03]);
    }
    expect(planChange({ from: 0.74, to: 2, stops: STOPS, pace: 1 }).settle, 'pinned').toBe(null);
  });

  it('S-scroll-tour: to leave the journey there is no least time, and nothing waits if there is nothing to close', () => {
    const plan = (from: number, to: number, scene?: 'partial' | 'unseen') => {
      const { placeAt, duration, goal } = planChange({ from, to, stops: STOPS, pace: 1, scene, isLeaving: true });
      return [Math.round(placeAt), Math.round(duration), goal];
    };
    // From the rest, and with little left to close.
    expect(plan(1.74, STOPS)).toEqual([1150, 1150, STOPS]);
    expect(plan(1.74, -1)).toEqual([1150, 1150, 0]);
    expect(plan(1.959, -1)).toEqual([241, 241, 0]);
    for (const from of [1.05, 1.98, -0.2, STOPS + 0.1]) expect(plan(from, STOPS), `from ${from}`).toEqual([0, 0, STOPS]);
    expect(plan(-0.6, STOPS, 'partial')).toEqual([740, 740, STOPS]);
    expect(plan(-3, STOPS, 'unseen')).toEqual([0, 0, STOPS]);
  });
});
