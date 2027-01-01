// src/components/work/stopLinks.js
import { projects } from '../../data/projects';
import { workStops } from '../../data/work';

// The addresses of the chapter (plan U23): #/proyectos/<slug> opens the case of a project of the lab, the
// only ones with a case, and takes to the stop of any other; #/proyectos/laboratorio takes to the lab.

export const PREFIX = '#/proyectos/';
const caseSlugs = new Set(projects.filter(({ group }) => group === 'lab').map(({ slug }) => slug));

/** The address of a project's case, or of a stop by its id. */
export const hrefOf = (id) => PREFIX + id;

/** The project whose case a hash opens, or null. */
export function caseOf(hash) {
  const slug = hash.startsWith(PREFIX) ? hash.slice(PREFIX.length) : '';
  return caseSlugs.has(slug) ? slug : null;
}

/** The stop that a hash takes to, or -1. */
export const stopOfHash = (hash) => workStops.findIndex(({ id }) => hash === hrefOf(id));
