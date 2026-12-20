/** The dimmest a code character gets, on the darkest point of the photo. */
export const MIN_INTENSITY = 0.2;

/** Intensity (0 to 1) of a code character, from the photo's luminance (0 to 1) at its point. */
export function characterIntensity(luminance: number): number {
  return MIN_INTENSITY + (1 - MIN_INTENSITY) * luminance;
}

/** Weights of R, G and B in a photo point's luminance. */
export const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722] as const;

/** Luminance (0 to 1) of a photo point, from its R, G and B values (0 to 1). */
export function luminance(r: number, g: number, b: number): number {
  const [wr, wg, wb] = LUMINANCE_WEIGHTS;
  return wr * r + wg * g + wb * b;
}

/**
 * The code text in rows: its lines in order, repeated until `rows` rows are filled.
 * Lines are never wrapped: what does not fit in `columns` characters is cut.
 */
export function layoutCode(text: string, columns: number, rows: number): string[] {
  const lines = text.split('\n');
  return Array.from({ length: rows }, (_, row) =>
    Array.from(lines[row % lines.length]).slice(0, columns).join(''),
  );
}
