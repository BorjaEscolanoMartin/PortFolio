export interface PausableTimeout {
  /** Stops the countdown and keeps the time that is left. Repeated calls do nothing. */
  pause(): void;
  /** Continues the countdown with the time that was left. Repeated calls do nothing. */
  resume(): void;
  /** Stops for good: the callback never runs, not even after a later `resume()`. */
  cancel(): void;
}

/** Like `setTimeout`, but it can be paused and resumed without losing elapsed time. */
export function pausableTimeout(cb: () => void, ms: number): PausableTimeout {
  let remaining = ms;
  let startedAt = 0;
  let handle: ReturnType<typeof setTimeout> | undefined;
  let done = false;

  const run = () => {
    if (done || handle !== undefined) return;
    startedAt = performance.now();
    handle = setTimeout(() => {
      handle = undefined;
      done = true;
      cb();
    }, remaining);
  };

  const stop = () => {
    if (handle === undefined) return;
    clearTimeout(handle);
    handle = undefined;
    remaining = Math.max(0, remaining - (performance.now() - startedAt));
  };

  run();
  return {
    pause: stop,
    resume: run,
    cancel() {
      stop();
      done = true;
    },
  };
}
