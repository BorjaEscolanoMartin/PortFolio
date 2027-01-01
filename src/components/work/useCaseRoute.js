// src/components/work/useCaseRoute.js
import { useCallback, useEffect, useRef, useState } from 'react';
import { caseOf, PREFIX } from './stopLinks';

/** In each history entry of the page with no case, its own name: two of them can have the same address. */
const PAGE = 'portfolioPage';
/** In the one of a case, the name of the entry before it, which is the page: then, closing is going back. False without it. */
const FROM_PAGE = 'portfolioCaseFromPage';
/** An entry that comes back (back, forward or a reload) already has what was written in it. */
function markEntry(key, value) {
  const { state } = window.history;
  if (state?.[key] !== undefined) return state[key];
  window.history.replaceState({ ...state, [key]: value }, '');
  return value;
}
const markPage = () => markEntry(PAGE, `${Date.now()}-${Math.random()}`);

/** The case that the URL has open. The URL is the rule: closing changes it, and the case closes as a consequence. */
export function useCaseRoute() {
  const [slug, setSlug] = useState(() => caseOf(window.location.hash));
  /** Going back takes a moment: asked again meanwhile, it would leave the site. */
  const isLeaving = useRef(false);
  /** The case of the entry that the page comes from. */
  const lastRef = useRef(null);
  /** The link of the page that last opened each case: the forward button opens it again with no click. */
  const openersRef = useRef(new Map());
  /** The entry of the page that it was last in, and the one that the case comes from. */
  const pageRef = useRef(null);
  const originRef = useRef(null);
  /** Whether the case closes because the page has gone somewhere else, and not back to where it was opened. */
  const hasLeftRef = useRef(false);

  useEffect(() => {
    /** The page's own entry must not give it back a place that is no longer right on closing (plan 4.5). */
    function onClick(event) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest(`a[href^="${PREFIX}"]`) : null;
      if (!link || caseOf(link.hash) === null) return;
      openersRef.current.set(caseOf(link.hash), link);
      // A link to the address that is already there leaves the entry without its name.
      if (caseOf(window.location.hash) === null) pageRef.current = markPage();
      window.history.scrollRestoration = 'manual';
    }
    lastRef.current = caseOf(window.location.hash);
    if (lastRef.current === null) pageRef.current = markPage();
    else originRef.current = markEntry(FROM_PAGE, false);
    function follow() {
      isLeaving.current = false;
      const next = caseOf(window.location.hash);
      if (next === null) {
        pageRef.current = markPage();
        hasLeftRef.current = pageRef.current !== originRef.current;
      } else {
        originRef.current = markEntry(FROM_PAGE, lastRef.current === null && pageRef.current);
        hasLeftRef.current = false;
      }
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
    pageRef.current = markPage();
    hasLeftRef.current = false;
    lastRef.current = null;
    setSlug(null);
  }, []);

  return { slug, close, openersRef, hasLeftRef };
}
