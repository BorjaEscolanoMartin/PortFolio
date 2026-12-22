/** Resolves when the document's fonts have finished loading (see NOTES.md). */
export function fontsReady(): Promise<unknown> {
  return document.fonts.ready;
}
