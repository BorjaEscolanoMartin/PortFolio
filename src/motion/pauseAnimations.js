import { createContext } from 'react';

export const PAUSE_ANIMATIONS_KEY = 'portfolio-pause-animations';

// Only "true" pauses; anything else, or storage that cannot be read, means not paused.
export function readPausedPreference() {
  try {
    return window.localStorage.getItem(PAUSE_ANIMATIONS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function storePausedPreference(paused) {
  try {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, String(paused));
  } catch {
    // Storage blocked (private mode, disabled site data): the choice lasts for this visit.
  }
}

// Default value lets components render without a provider (e.g. isolated tests): not paused.
export const PauseAnimationsContext = createContext({ paused: false, toggle: () => {} });
