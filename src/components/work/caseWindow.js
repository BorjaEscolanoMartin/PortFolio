// src/components/work/caseWindow.js
import { workStops } from '../../data/work';
import { hrefOf } from './stopLinks';

/** The stop that has a project. */
export const stopIndexOf = (slug) => workStops.findIndex((stop) => stop.projects.includes(slug));

const stopElementOf = (slug) => document.querySelectorAll('[data-tour-stop]')[stopIndexOf(slug)];

/** The link of its panel that opens a case: where the focus goes if nothing on the page opened it. */
export const panelLinkOf = (slug) => stopElementOf(slug)?.querySelector(`a[href="${hrefOf(slug)}"]`) ?? null;

/**
 * What a case comes out of and goes back to: its capture in the large window of the lab, or the small
 * window if the large one is not in its place.
 */
export function windowOf(slug) {
  const stop = stopElementOf(slug);
  if (!stop) return null;
  const { state } = stop.querySelector('[data-window]').dataset;
  // Out of the journey it has no state: it is always there.
  if (state !== undefined && state !== 'open') return document.querySelectorAll('[data-mini]')[stopIndexOf(slug)];
  return stop.querySelector(`[data-shot-of="${slug}"]`);
}
