/**
 * Size of an element's border box as laid out, with its decimals and without the page's
 * transforms (`getBoundingClientRect` includes them, and `offsetWidth` rounds).
 */
export function layoutSize(el: HTMLElement): { width: number; height: number } {
  const style = getComputedStyle(el);
  const side = (size: 'width' | 'height', edges: readonly ('Left' | 'Right' | 'Top' | 'Bottom')[], rounded: number) => {
    // Without a box of its own (hidden, or inline text) there is no size in pixels.
    if (rounded === 0 || !style[size].endsWith('px')) return rounded;
    const content = parseFloat(style[size]);
    if (style.boxSizing === 'border-box') return content;
    return edges.reduce(
      (sum, edge) => sum + (parseFloat(style[`padding${edge}`]) || 0) + (parseFloat(style[`border${edge}Width`]) || 0),
      content,
    );
  };
  return {
    width: side('width', ['Left', 'Right'], el.offsetWidth),
    height: side('height', ['Top', 'Bottom'], el.offsetHeight),
  };
}
