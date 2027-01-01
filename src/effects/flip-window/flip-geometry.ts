import type { Rect } from '../../lib/layout-rect';

/** A window on the screen: its rectangle and the radius of its corners, in CSS pixels. */
export interface Place extends Rect {
  radius: number;
}

/** How to paint the root so that what is seen of it takes up a place. */
export interface Frame {
  /** The same on both axes. */
  scale: number;
  /** How far it moves, once scaled from its transform origin. */
  x: number;
  y: number;
  /** What is cropped at each side and at the bottom, and the radius left, before scaling. */
  side: number;
  bottom: number;
  radius: number;
}

const between = (a: number, b: number, share: number) => a + (b - a) * share;

/** The place at a share of the way from one to another: 0, the first; 1, the second. */
export function placeBetween(from: Place, to: Place, share: number): Place {
  return {
    left: between(from.left, to.left, share),
    top: between(from.top, to.top, share),
    width: between(from.width, to.width, share),
    height: between(from.height, to.height, share),
    radius: between(from.radius, to.radius, share),
  };
}

/**
 * The frame that takes a root, laid out at `root`, to `place`: scaled just enough to cover it,
 * and cropped at the bottom and evenly at both sides. `origin` is the root's transform origin.
 */
export function frameAt(place: Place, root: Rect, origin: { x: number; y: number }): Frame {
  const scale = Math.max(place.width / root.width, place.height / root.height);
  const side = (root.width - place.width / scale) / 2;
  return {
    scale,
    x: place.left - side * scale - root.left - (1 - scale) * origin.x,
    y: place.top - root.top - (1 - scale) * origin.y,
    side,
    bottom: root.height - place.height / scale,
    radius: place.radius / scale,
  };
}

/** The opacity of a frame of the trail, counting from 0, with the window at a share of the way: strongest in the middle, and gone at both ends. */
export function trailOpacity(index: number, share: number): number {
  return Math.max(0, 0.95 - 0.11 * index) * Math.min(1, Math.max(0, 2.6 * Math.sin(Math.PI * share)));
}

/** The other end of the straight way that starts at `end` and passes by `place` at a share of it. */
export function oppositeEnd(end: Place, place: Place, share: number): Place {
  return placeBetween(end, place, 1 / share);
}

/** A place, after what it was measured against has moved, as when the page scrolls. */
export function carried(place: Place, before: Rect, now: Rect): Place {
  return { ...place, left: place.left + now.left - before.left, top: place.top + now.top - before.top };
}
