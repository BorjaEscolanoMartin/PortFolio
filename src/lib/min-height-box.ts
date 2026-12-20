/**
 * The element's height in the box that `min-height` applies to: the content box with
 * `box-sizing: content-box`, the border box with `border-box`. So a reservation measured
 * here and written to `min-height` reserves exactly that, whatever the padding and border.
 *
 * Subpixel, from `getBoundingClientRect()` (a transform on the element would scale it).
 */
export function minHeightBoxHeight(el: HTMLElement): number {
  const style = getComputedStyle(el);
  const borderBox = el.getBoundingClientRect().height;
  if (style.boxSizing === 'border-box') return borderBox;
  return (
    borderBox -
    parseFloat(style.paddingTop) -
    parseFloat(style.paddingBottom) -
    parseFloat(style.borderTopWidth) -
    parseFloat(style.borderBottomWidth)
  );
}
