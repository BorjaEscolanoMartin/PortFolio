// src/components/work/tourRoom.js
import { progressAt, REST, screensOf } from '../../effects/scroll-tour/tour-position';
import { workStops } from '../../data/work';
import { matchesMedia, onMediaChange } from '../../lib/on-media-change';
import { prefersReducedMotion } from '../../lib/prefers-reduced-motion';

/** Where the journey is pinned, and its length: the defaults of scroll-tour.ts, which loads later. */
const TOUR_QUERY = '(min-width: 1024px) and (min-height: 600px)';
const SHAPE = { stops: workStops.length, screensPerStop: 1.5, screensBefore: 0.5, screensAfter: 0.5 };
const SCREENS = screensOf(SHAPE);

/** The share of the journey at which a stop is read. */
export const restProgressOf = (stop) => progressAt(stop + REST, SHAPE);

/**
 * Keeps the room of the journey until its effect arrives, which then writes the same: otherwise the
 * page below would jump. Returns the function that stops keeping it, and gives it back if asked.
 */
export function keepTourRoom(root) {
  if (prefersReducedMotion()) return () => {};
  const write = (isLarge) => {
    if (isLarge) {
      root.setAttribute('data-mode', 'tour');
      root.style.setProperty('--tour-screens', String(SCREENS));
    } else {
      root.removeAttribute('data-mode');
      root.style.removeProperty('--tour-screens');
      if (root.style.length === 0) root.removeAttribute('style');
    }
  };
  if (matchesMedia(TOUR_QUERY)) write(true);
  const stop = onMediaChange(TOUR_QUERY, write);
  let isKept = true;
  return ({ giveBack = false } = {}) => {
    if (!isKept) return;
    isKept = false;
    stop();
    if (giveBack) write(false);
  };
}
