// src/components/work/caseWindow.js
import { workStops } from '../../data/work';
import { caseHref } from './useCaseRoute';

/** The stop that has a project. */
export const stopIndexOf = (slug) => workStops.findIndex((stop) => stop.projects.includes(slug));

const stopElementOf = (slug) => document.querySelectorAll('[data-tour-stop]')[stopIndexOf(slug)];

/** The link of its panel that opens a case: where the focus goes if nothing on the page opened it. */
export const panelLinkOf = (slug) => stopElementOf(slug)?.querySelector(`a[href="${caseHref(slug)}"]`) ?? null;

/**
 * What a case comes out of and goes back to. From the constellation, the miniature, or the capture of the
 * lab; from a panel, the large window, or the capture in it, and the small one if the large one is not in its place.
 */
export function windowOf(slug, opener) {
  const piece = opener?.closest('[data-project]');
  if (piece) return piece.querySelector('[data-mini]') ?? piece;
  const stop = stopElementOf(slug);
  const large = stop?.querySelector('[data-window]');
  if (!large) return null;
  const { state } = large.dataset;
  // Out of the journey it has no state: it is always there.
  if (state !== undefined && state !== 'open') return document.querySelectorAll('[data-mini]')[stopIndexOf(slug)];
  return workStops[stopIndexOf(slug)].projects.length > 1 ? stop.querySelector(`[data-shot-of="${slug}"]`) : large;
}
