/** Runs work split in steps, one step per frame in all, whoever adds it. */
export interface StepQueue {
  /** Adds a job after the ones already there. Returns a function that cancels what is left of it. */
  add(steps: readonly (() => void)[]): () => void;
}

export interface StepQueueDeps {
  /** Schedules a callback before the next repaint. */
  requestFrame(cb: () => void): number;
  /** Cancels a callback scheduled with `requestFrame`. */
  cancelFrame(id: number): void;
}

/** Jobs run in order, each to its end before the next one. A step that throws ends only its own job. */
export function createStepQueue({ requestFrame, cancelFrame }: StepQueueDeps): StepQueue {
  /** The steps left of each job; the first job is the one in progress. */
  let jobs: (() => void)[][] = [];
  let frame: number | null = null;

  function schedule() {
    if (frame === null && jobs.length > 0) frame = requestFrame(runNext);
  }

  function drop(job: (() => void)[]) {
    jobs = jobs.filter((other) => other !== job);
  }

  function runNext() {
    frame = null;
    const job = jobs[0];
    const step = job.shift()!;
    if (job.length === 0) drop(job);
    try {
      step();
    } catch (error) {
      drop(job);
      throw error;
    } finally {
      schedule();
    }
  }

  return {
    add(steps) {
      const job = [...steps];
      if (job.length > 0) jobs.push(job);
      schedule();
      return () => {
        drop(job);
        if (jobs.length > 0 || frame === null) return;
        cancelFrame(frame);
        frame = null;
      };
    },
  };
}

/** The page's only queue: every instance of the effect analyses its capture here. */
export const analysisQueue = createStepQueue({
  requestFrame: (cb) => requestAnimationFrame(cb),
  cancelFrame: (id) => cancelAnimationFrame(id),
});
