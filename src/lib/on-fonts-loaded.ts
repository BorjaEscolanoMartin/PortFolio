/**
 * Calls `cb` every time the document finishes loading fonts (`loadingdone` of
 * `document.fonts`), including fonts that start loading later, such as a weight first used
 * after a selection (see NOTES.md). Without `document.fonts`, it does nothing.
 * Returns a function that stops listening.
 */
export function onFontsLoaded(cb: () => void): () => void {
  const fonts = (document as { fonts?: FontFaceSet }).fonts;
  if (!fonts) return () => {};
  const listener = () => cb();
  fonts.addEventListener('loadingdone', listener);
  return () => fonts.removeEventListener('loadingdone', listener);
}
