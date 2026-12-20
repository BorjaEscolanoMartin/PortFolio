import { useCallback, useMemo, useState } from 'react';
import { PauseAnimationsContext, readPausedPreference, storePausedPreference } from './pauseAnimations';

export function PauseAnimationsProvider({ children }) {
  const [paused, setPaused] = useState(readPausedPreference);

  // Stored only when the user toggles, so a first visit writes nothing.
  const toggle = useCallback(() => {
    const next = !paused;
    storePausedPreference(next);
    setPaused(next);
  }, [paused]);

  const value = useMemo(() => ({ paused, toggle }), [paused, toggle]);

  return <PauseAnimationsContext.Provider value={value}>{children}</PauseAnimationsContext.Provider>;
}
