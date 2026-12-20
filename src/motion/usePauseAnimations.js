import { useContext } from 'react';
import { PauseAnimationsContext } from './pauseAnimations';

export function usePauseAnimations() {
  return useContext(PauseAnimationsContext);
}
