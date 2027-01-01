import { layoutSize } from './layout-size';

/** A rectangle on the screen, in CSS pixels. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** What it can measure: an element of the page, or a drawing in it. */
type Box = HTMLElement | SVGSVGElement;

function sizeOf(node: Box): { width: number; height: number } {
  return node instanceof HTMLElement ? layoutSize(node) : { width: node.clientWidth, height: node.clientHeight };
}

/** A length of a computed `translate`, whose percentages are of the element's own size. */
function lengthOf(value: string, size: number): number {
  return value.endsWith('%') ? (parseFloat(value) / 100) * size : parseFloat(value);
}

/** Everything that transforms the element: `translate`, `rotate`, `scale` and `transform`, in that order. */
function matrixOf(style: CSSStyleDeclaration, size: { width: number; height: number }): DOMMatrix {
  const matrix = new DOMMatrix();
  if (style.translate !== 'none') {
    const [x, y = '0px'] = style.translate.split(' ');
    matrix.translateSelf(lengthOf(x, size.width), lengthOf(y, size.height));
  }
  if (style.rotate !== 'none') matrix.rotateSelf(parseFloat(style.rotate));
  if (style.scale !== 'none') {
    const [x, y = x] = style.scale.split(' ');
    matrix.scaleSelf(parseFloat(x), parseFloat(y));
  }
  if (style.transform !== 'none') matrix.multiplySelf(new DOMMatrix(style.transform));
  return matrix;
}

function isTransformed({ display, translate, rotate, scale, transform }: CSSStyleDeclaration): boolean {
  // The transform of a box that is not its own does nothing.
  if (display === 'inline' || display === 'contents') return false;
  return translate !== 'none' || rotate !== 'none' || scale !== 'none' || transform !== 'none';
}

/**
 * Where the border box of `el` is on the screen without the transforms of the page, neither
 * its own nor its ancestors', or null if it has no box or a transform leaves it without area.
 * It only reads.
 *
 * It takes the real place and undoes each transform, from the outermost one in. It follows
 * the centre: a transform takes the centre of a box to the centre of the rectangle around it,
 * also if it rotates. Transforms in 3D are not undone (see NOTES.md).
 */
export function layoutRect(el: Box): Rect | null {
  if (el.getClientRects().length === 0) return null;
  const path: Box[] = [];
  for (let node: Box | null = el; node; node = node.parentElement) {
    path.unshift(node);
    // In the top layer, the transforms of its ancestors in the HTML do not reach it.
    if (node.matches(':is(:modal, :popover-open)')) break;
  }

  /** From the screen to the layout, for what is inside the ancestors already seen. */
  const undo = new DOMMatrix();
  const centreOf = (node: Box) => {
    const { left, top, width, height } = node.getBoundingClientRect();
    return undo.transformPoint({ x: left + width / 2, y: top + height / 2 });
  };

  for (const node of path) {
    const style = getComputedStyle(node);
    if (!isTransformed(style)) continue;
    const size = sizeOf(node);
    const matrix = matrixOf(style, size);
    // One it cannot read (see NOTES.md) counts as none.
    if (![matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].every(Number.isFinite)) continue;
    const inverse = matrix.inverse();
    // Flattened: there is nothing to go back from.
    if (Number.isNaN(inverse.a)) return null;
    // From the centre of the box to the point that the transform leaves in its place.
    const [originX, originY] = style.transformOrigin.split(' ').map(parseFloat);
    const x = originX - size.width / 2;
    const y = originY - size.height / 2;
    const moved = matrix.transformPoint({ x: -x, y: -y });
    const centre = centreOf(node);
    const fixedX = centre.x - moved.x;
    const fixedY = centre.y - moved.y;
    undo.preMultiplySelf(new DOMMatrix().translateSelf(fixedX, fixedY).multiplySelf(inverse).translateSelf(-fixedX, -fixedY));
  }

  const { width, height } = sizeOf(el);
  const centre = centreOf(el);
  return { left: centre.x - width / 2, top: centre.y - height / 2, width, height };
}
