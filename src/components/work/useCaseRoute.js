// src/components/work/useCaseRoute.js
import { useCallback, useEffect, useRef, useState } from 'react';
import { projects } from '../../data/projects';

const PREFIX = '#/proyectos/';
const slugs = new Set(projects.map(({ slug }) => slug));

/** The address of a project's case. */
export const caseHref = (slug) => PREFIX + slug;

/** The project whose case a hash opens, or null. */
function caseOf(hash) {
  const slug = hash.startsWith(PREFIX) ? hash.slice(PREFIX.length) : '';
  return slugs.has(slug) ? slug : null;
}

/** In the history entry of a case, whether the page is the entry before it: then, closing is going back. */
const FROM_PAGE = 'portfolioCaseFromPage';
function markEntry(isFromPage) {
  const { state } = window.history;
  // An entry that comes back (back, forward or a reload) already has it.
  if (state?.[FROM_PAGE] === undefined) window.history.replaceState({ ...state, [FROM_PAGE]: isFromPage }, '');
}

/** The case that the URL has open. The URL is the rule: closing changes it, and the case closes as a consequence. */
export function useCaseRoute() {
  const [slug, setSlug] = useState(() => caseOf(window.location.hash));
  /** Going back takes a moment: asked again meanwhile, it would leave the site. */
  const isLeaving = useRef(false);
  /** The case of the entry that the page comes from. */
  const lastRef = useRef(null);
  /** The link of the page that last opened each case: the forward button opens it again with no click. */
  const openersRef = useRef(new Map());

  useEffect(() => {
    /** The page's own entry must not give it back a place that is no longer right on closing (plan 4.5). */
    function onClick(event) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest(`a[href^="${PREFIX}"]`) : null;
      if (!link || caseOf(link.hash) === null) return;
      openersRef.current.set(caseOf(link.hash), link);
      window.history.scrollRestoration = 'manual';
    }
    lastRef.current = caseOf(window.location.hash);
    if (lastRef.current !== null) markEntry(false);
    function follow() {
      isLeaving.current = false;
      const next = caseOf(window.location.hash);
      if (next !== null) markEntry(lastRef.current === null);
      lastRef.current = next;
      setSlug(next);
    }
    function onHashChange() {
      // The entry of the case has inherited it, and a reload has to find the page where it was; in the
      // page's own, it has already done its work.
      window.history.scrollRestoration = 'auto';
      follow();
    }
    document.addEventListener('click', onClick);
    // Between entries whose `?lang=` is different too, Chromium only fires this one. Otherwise both come, and
    // the second one finds nothing to do.
    window.addEventListener('popstate', follow);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', follow);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const close = useCallback(() => {
    if (isLeaving.current || caseOf(window.location.hash) === null) return;
    const { [FROM_PAGE]: isFromPage, ...state } = window.history.state ?? {};
    if (isFromPage) {
      isLeaving.current = true;
      window.history.back();
      return;
    }
    // Opened by its address: there is no page to go back to. It does not fire `hashchange`.
    window.history.replaceState(state, '', '#proyectos');
    lastRef.current = null;
    setSlug(null);
  }, []);

  return { slug, close, openersRef };
}
