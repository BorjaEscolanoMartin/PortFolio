/**
 * Loads a font family at a size and resolves with the family to draw with: the requested
 * one once it has loaded, or `monospace` if loading fails or no font face matches it.
 * It never rejects.
 */
export async function loadFont(
  family: string,
  size: number,
  fonts: Pick<FontFaceSet, 'load'> = document.fonts,
): Promise<string> {
  try {
    const faces = await fonts.load(`${size}px ${family}`);
    return faces.length > 0 ? family : 'monospace';
  } catch {
    return 'monospace';
  }
}
