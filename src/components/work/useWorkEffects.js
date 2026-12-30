// src/components/work/useWorkEffects.js
import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePauseAnimations } from '../../motion/usePauseAnimations';

/** The effects' module, requested once and shared by every mount (StrictMode mounts twice). */
let workEffectsModule = null;
function loadWorkEffects() {
  workEffectsModule ??= import('./workEffects').catch((error) => {
    // A failed load is not kept: a later mount asks again.
    workEffectsModule = null;
    throw error;
  });
  return workEffectsModule;
}

/**
 * Starts the chapter's effects once, after the first render, and stops them on unmount, like
 * useHeroEffects in Hero.jsx: a mount undone before the module arrives never starts them.
 */
export function useWorkEffects(rootRef, lang) {
  const { paused } = usePauseAnimations();
  const effectsRef = useRef(null);
  const pausedRef = useRef(paused);
  const langRef = useRef(lang);

  // Before the browser paints the new texts, so that no line is seen out of its place.
  useLayoutEffect(() => {
    if (langRef.current === lang) return;
    langRef.current = lang;
    effectsRef.current?.refreshTexts();
  }, [lang]);

  useEffect(() => {
    pausedRef.current = paused;
    effectsRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    let cancelled = false;
    loadWorkEffects().then(
      ({ startWorkEffects }) => {
        if (cancelled || !rootRef.current) return;
        effectsRef.current = startWorkEffects(rootRef.current, { paused: pausedRef.current });
      },
      // Only a failed load is silenced: the chapter stays as written, with everything in view. An
      // error while starting the effects is not caught.
      () => {},
    );
    return () => {
      cancelled = true;
      effectsRef.current?.destroy();
      effectsRef.current = null;
    };
  }, [rootRef]);
}
