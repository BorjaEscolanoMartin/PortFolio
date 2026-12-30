import { ADVANCE_SHARE, NOTICE_END, NOTICE_FALL, NOTICE_PX } from './cell-progress';

/** A number as a GLSL float, which needs its decimal point. */
export function glslFloat(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

/**
 * `advanceAt` and `noticeChance` of cell-progress.ts for the shader, with the same constants.
 * The `NOTES: GLSL and TypeScript` e2e runs this very code and compares both.
 */
export const CELL_GLSL = /* glsl */ `
float advanceAt(float distance, float height) {
  return clamp(distance / (${glslFloat(ADVANCE_SHARE)} * height), 0.0, 1.0);
}

float noticeChance(float distance, float height) {
  float rise = distance / ${glslFloat(NOTICE_PX)} + 1.0;
  float fall = (${glslFloat(NOTICE_END)} - advanceAt(distance, height)) / ${glslFloat(NOTICE_END - NOTICE_FALL)};
  return clamp(min(rise, fall), 0.0, 1.0);
}`;
