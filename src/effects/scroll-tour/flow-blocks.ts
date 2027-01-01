import { onSizeChange } from '../../lib/on-size-change';

/** Which block of a section is being read, when they go one after another. */
export interface FlowBlocks {
  /** The one at the centre of the screen or, in a gap, the nearest one; null if the section is not there. */
  current(): HTMLElement | null;
  stop(): void;
}

/** Where something is in the page, in pixels. */
interface Place {
  top: number;
  bottom: number;
}

/**
 * Follows which block of a section is at the centre of the screen. The blocks are measured at the start and when
 * the page changes its size, never while it scrolls.
 */
export function followBlocks(section: HTMLElement, blocks: HTMLElement[]): FlowBlocks {
  const placeOf = (el: HTMLElement): Place => {
    const { top, bottom } = el.getBoundingClientRect();
    return { top: top + scrollY, bottom: bottom + scrollY };
  };
  let sectionPlace: Place;
  let places: Place[];
  let centre: number;
  let frame = 0;

  function readCentre() {
    centre = scrollY + innerHeight / 2;
  }
  function measure() {
    sectionPlace = placeOf(section);
    places = blocks.map(placeOf);
    readCentre();
  }
  /** In the next frame: when a change of size ends the flow, what counts is what was being seen before it. */
  function readCentreLater() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(readCentre);
  }

  measure();
  const stopWatching = onSizeChange(document.body, measure);
  addEventListener('scroll', readCentreLater, { passive: true });
  addEventListener('resize', readCentreLater);

  /** How far something is from the centre; 0 if it crosses it. */
  const awayOf = ({ top, bottom }: Place) => Math.max(top - centre, centre - bottom, 0);

  return {
    current() {
      if (awayOf(sectionPlace) > 0) return null;
      const away = places.map(awayOf);
      return blocks[away.indexOf(Math.min(...away))];
    },
    stop() {
      stopWatching();
      cancelAnimationFrame(frame);
      removeEventListener('scroll', readCentreLater);
      removeEventListener('resize', readCentreLater);
    },
  };
}

/** Puts a block at the centre of the screen, at once, or its start at the top if it does not fit. */
export function showBlock(block: HTMLElement): void {
  block.scrollIntoView({ behavior: 'instant', block: block.offsetHeight > innerHeight ? 'start' : 'center' });
}

/** Puts the end of a section at the bottom of the screen, at once. */
export function showEnd(section: HTMLElement): void {
  section.scrollIntoView({ behavior: 'instant', block: 'end' });
}
