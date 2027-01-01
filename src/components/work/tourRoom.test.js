import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scrollTour } from '../../effects/scroll-tour/scroll-tour';
import { workStops } from '../../data/work';
import { keepTourRoom } from './tourRoom';

// The room is written before the effect arrives, with its defaults repeated: if the lab changes one, the
// page below the chapter would jump.

/** A window of a size, for the media queries of both. */
function sizeWindow(width, height) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: !query.includes('reduced-motion') && [...query.matchAll(/min-(width|height): (\d+)px/g)].every(([, side, px]) => (side === 'width' ? width : height) >= Number(px)),
    addEventListener() {},
    removeEventListener() {},
  }));
}
const sectionOf = (stops) => {
  const root = document.createElement('section');
  root.innerHTML = `<div data-tour-stage>${'<article data-tour-stop></article>'.repeat(stops)}</div>`;
  document.body.append(root);
  return root;
};

describe('keepTourRoom', () => {
  beforeEach(() => vi.stubGlobal('scrollTo', vi.fn()));
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it.each([
    [1024, 600, true],
    [1023, 600, false],
    [1024, 599, false],
  ])('keeps the same room as the effect with its own defaults, at %i × %i', (width, height, isTour) => {
    sizeWindow(width, height);
    const [kept, started] = [sectionOf(workStops.length), sectionOf(workStops.length)];
    const stopKeeping = keepTourRoom(kept);
    const tour = scrollTour(started);
    const screens = started.style.getPropertyValue('--tour-screens');
    expect(started.dataset.mode).toBe(isTour ? 'tour' : 'flow');
    expect(screens).toBe(isTour ? '11' : '');
    expect(kept.style.getPropertyValue('--tour-screens')).toBe(screens);
    // Without the journey, the effect is the one that says so when it arrives.
    expect(kept.dataset.mode).toBe(isTour ? 'tour' : undefined);
    tour.destroy();
    stopKeeping({ giveBack: true });
  });
});
