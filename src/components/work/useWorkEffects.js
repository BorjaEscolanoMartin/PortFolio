// src/components/work/useWorkEffects.js
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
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
 * Returns what takes the page to a stop, which waits for them: they give the chapter its final height.
 */
export function useWorkEffects(rootRef, lang, texts) {
  const { paused } = usePauseAnimations();
  const effectsRef = useRef(null);
  const pausedRef = useRef(paused);
  const langRef = useRef(lang);
  const textsRef = useRef(texts);
  const roomRef = useRef(null);
  /** Who waits for the effects to start, or to be given up. */
  const waitingRef = useRef([]);
  const isSettledRef = useRef(false);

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
    const settle = () => {
      isSettledRef.current = true;
      waitingRef.current.splice(0).forEach((go) => go());
    };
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
            settle();
            throw error;
          }
          roomRef.current?.();
          settle();
        });
      },
      // Only a failed load is silenced: the chapter stays as written, with everything in view. An
      // error while starting the effects is not caught.
      () => {
        if (cancelled) return;
        roomRef.current?.({ giveBack: true });
        settle();
      },
    );
    return () => {
      cancelled = true;
      stopWaiting();
      effectsRef.current?.destroy();
      effectsRef.current = null;
    };
  }, [rootRef]);

  return useCallback(
    (stop, signal) =>
      new Promise((done) => {
        function go() {
          // Whoever has gone elsewhere meanwhile stays there.
          if (signal.aborted) return void done();
          if (effectsRef.current) return void effectsRef.current.showStop(stop, signal).then(done);
          // Without effects, every project is in the page, one after another.
          rootRef.current?.querySelectorAll('[data-tour-stop]')[stop]?.scrollIntoView({ behavior: 'instant' });
          done();
        }
        if (isSettledRef.current) go();
        else waitingRef.current.push(go);
      }),
    [rootRef],
  );
}
