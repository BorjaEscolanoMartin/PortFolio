import type { Rect } from '../../lib/layout-rect';

const SVG = 'http://www.w3.org/2000/svg';
/** Radius of the corners of every frame, in CSS pixels. */
const FRAME_RADIUS = '8';

/** A frame of the trail: where it is on the screen, and its opacity. */
export interface TrailFrame {
  rect: Rect;
  opacity: number;
}

/** The decorative layer with the frames that follow the window, right behind it. */
export interface TrailLayer {
  readonly el: SVGSVGElement;
  /** Stacks it as the root is now, to be right behind it. */
  stackAs(root: HTMLElement): void;
  /** No frame is seen. */
  hide(): void;
  /** Draws the frames, from the nearest to the window to the furthest; null, one that is not seen. `layer` is where the layer is on the screen. */
  draw(frames: readonly (TrailFrame | null)[], layer: Rect): void;
}

/** The `z-index` of an element, if it applies to it. */
function zIndexOf({ parentElement }: HTMLElement, { position, zIndex }: CSSStyleDeclaration): string {
  const isPlaced = position !== 'static' && position !== '';
  return isPlaced || (parentElement && /flex|grid/.test(getComputedStyle(parentElement).display)) ? zIndex : 'auto';
}

/** Creates the layer right before the root, so that it is behind it. */
export function createTrailLayer(root: HTMLElement, count: number, color: string): TrailLayer {
  const el = document.createElementNS(SVG, 'svg');
  el.setAttribute('aria-hidden', 'true');
  // Its frames are drawn outside its box, which takes no room.
  el.style.cssText = 'position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none;';
  const frames = Array.from({ length: count }, () => {
    const frame = document.createElementNS(SVG, 'rect');
    frame.setAttribute('fill', 'none');
    frame.setAttribute('stroke', color);
    frame.setAttribute('stroke-width', '1');
    frame.setAttribute('rx', FRAME_RADIUS);
    frame.setAttribute('opacity', '0');
    return frame;
  });
  el.append(...frames);
  root.before(el);
  return {
    el,
    stackAs(target) {
      const style = getComputedStyle(target);
      el.style.position = style.position === 'fixed' ? 'fixed' : 'absolute';
      el.style.zIndex = zIndexOf(target, style);
    },
    hide() {
      for (const frame of frames) frame.setAttribute('opacity', '0');
    },
    draw(shown, layer) {
      frames.forEach((frame, i) => {
        const next = shown[i];
        frame.setAttribute('opacity', String(next?.opacity ?? 0));
        if (!next) return;
        frame.setAttribute('x', String(next.rect.left - layer.left));
        frame.setAttribute('y', String(next.rect.top - layer.top));
        frame.setAttribute('width', String(next.rect.width));
        frame.setAttribute('height', String(next.rect.height));
      });
    },
  };
}
