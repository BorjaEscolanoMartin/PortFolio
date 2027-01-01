// src/components/work/useStopRoute.js
import { useEffect } from 'react';
import { stopOfHash } from './stopLinks';

/** In the history entry of a stop's address, that it has already taken the page there. */
const SHOWN = 'portfolioStopShown';

/**
 * The address of a stop takes the page to it, once: going back to it, or a reload, leaves the page where
 * it was. `showStop` takes it there, unless its signal is aborted before, and tells when it is there.
 */
export function useStopRoute(showStop) {
  useEffect(() => {
    let leaving = null;
    async function follow() {
      leaving?.abort();
      const stop = stopOfHash(window.location.hash);
      if (stop === -1 || window.history.state?.[SHOWN]) return;
      const { signal } = (leaving = new AbortController());
      await showStop(stop, signal);
      if (!signal.aborted) window.history.replaceState({ ...window.history.state, [SHOWN]: true }, '');
    }
    /** A link to the address that is already there tells nobody. */
    function onClick(event) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      const stop = link?.hash === window.location.hash ? stopOfHash(link.hash) : -1;
      if (stop === -1) return;
      leaving?.abort();
      leaving = new AbortController();
      showStop(stop, leaving.signal);
    }
    follow();
    document.addEventListener('click', onClick);
    // Both, as in useCaseRoute.js. When they come together, the second one starts again, which changes nothing.
    window.addEventListener('popstate', follow);
    window.addEventListener('hashchange', follow);
    return () => {
      leaving?.abort();
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', follow);
      window.removeEventListener('hashchange', follow);
    };
  }, [showStop]);
}
