// src/components/work/useWorkEffects.js
import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePauseAnimations } from '../../motion/usePauseAnimations';
import { jumpOverChapter, whenStill } from './pageMoves';
import { keepTourRoom } from './tourRoom';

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
export function useWorkEffects(rootRef, lang, texts) {
  const { paused } = usePauseAnimations();
  const effectsRef = useRef(null);
  const pausedRef = useRef(paused);
  const langRef = useRef(lang);
  const textsRef = useRef(texts);
  const roomRef = useRef(null);

  // Before the browser paints, and before it looks for the anchor of the URL.
  useLayoutEffect(() => {
    const stopKeeping = keepTourRoom(rootRef.current);
    roomRef.current = stopKeeping;
    return () => stopKeeping({ giveBack: true });
  }, [rootRef]);

  useEffect(() => jumpOverChapter(rootRef.current), [rootRef]);

  // Before the browser paints the new texts, so that no line is seen out of its place.
  useLayoutEffect(() => {
    textsRef.current = texts;
    if (langRef.current === lang) return;
    langRef.current = lang;
    effectsRef.current?.refreshTexts(texts);
  }, [lang, texts]);

  useEffect(() => {
    pausedRef.current = paused;
    effectsRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    let cancelled = false;
    let stopWaiting = () => {};
    loadWorkEffects().then(
      ({ startWorkEffects }) => {
        if (cancelled) return;
        // The journey measures the page, which would cut a jump under way ("Trabajo", just pressed).
        stopWaiting = whenStill(() => {
          if (!rootRef.current) return;
          try {
            effectsRef.current = startWorkEffects(rootRef.current, { paused: pausedRef.current }, textsRef.current);
          } catch (error) {
            // Without its effect, the room would be many screens with no projects in them.
            roomRef.current?.({ giveBack: true });
            throw error;
          }
          roomRef.current?.();
        });
      },
      // Only a failed load is silenced: the chapter stays as written, with everything in view. An
      // error while starting the effects is not caught.
      () => {
        if (!cancelled) roomRef.current?.({ giveBack: true });
      },
    );
    return () => {
      cancelled = true;
      stopWaiting();
      effectsRef.current?.destroy();
      effectsRef.current = null;
    };
  }, [rootRef]);
}
