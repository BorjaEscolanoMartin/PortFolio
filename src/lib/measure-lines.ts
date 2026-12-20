/** A rendered line box, relative to the element's padding box. */
export interface LineBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Measures the rendered lines of an element's text without touching its DOM.
 *
 * Each text node's client rects are grouped into lines: a rect that starts above the
 * bottom of the current line belongs to it. The result is in coordinates of the
 * element's padding box, the containing block of its absolutely positioned children.
 * Elements without text (such as decorative overlays) contribute nothing.
 */
export function measureLines(el: HTMLElement): LineBox[] {
  const boxes: { left: number; right: number; top: number; bottom: number }[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.width > 0) {
        boxes.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
      }
    }
  }
  boxes.sort((a, b) => a.top - b.top || a.left - b.left);

  const lines: typeof boxes = [];
  for (const box of boxes) {
    const line = lines.at(-1);
    if (line && box.top < line.bottom - 1) {
      line.left = Math.min(line.left, box.left);
      line.right = Math.max(line.right, box.right);
      line.top = Math.min(line.top, box.top);
      line.bottom = Math.max(line.bottom, box.bottom);
    } else {
      lines.push({ ...box });
    }
  }

  const origin = el.getBoundingClientRect();
  const originLeft = origin.left + el.clientLeft;
  const originTop = origin.top + el.clientTop;
  return lines.map((line) => ({
    top: line.top - originTop,
    left: line.left - originLeft,
    width: line.right - line.left,
    height: line.bottom - line.top,
  }));
}
