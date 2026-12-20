/**
 * Whether any part of `el` is inside the viewport right now.
 *
 * Deliberately not the entry threshold (see NOTES.md): this decides whether to cover a
 * block the user may already be seeing, not when to reveal a covered one.
 */
export function isInViewport(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  return rect.top < window.innerHeight && rect.bottom > 0;
}
