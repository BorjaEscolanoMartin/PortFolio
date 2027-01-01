import { describe, expect, it, vi } from 'vitest';
import { createStepQueue } from './step-queue';

/** A queue with frames run by hand, and jobs that write down the steps they run. */
function createQueue() {
  const frames = new Map<number, () => void>();
  let lastId = 0;
  const queue = createStepQueue({
    requestFrame: (cb) => {
      lastId += 1;
      frames.set(lastId, cb);
      return lastId;
    },
    cancelFrame: (id) => void frames.delete(id),
  });
  const ran: string[] = [];
  return {
    queue,
    ran,
    /** Steps with a name each: `a` and 2 are a1 and a2. */
    steps: (name: string, count: number) => Array.from({ length: count }, (_, i) => () => void ran.push(`${name}${i + 1}`)),
    requested: () => frames.size,
    /** Runs the frames requested so far; returns the steps that ran in them. */
    frame() {
      const before = ran.length;
      const callbacks = [...frames.values()];
      frames.clear();
      for (const cb of callbacks) cb();
      return ran.slice(before);
    },
  };
}

describe('step queue', () => {
  it('NOTES: analysis queue: one step per frame in all, each job to its end before the next one, and no frames when there is nothing left', () => {
    const { queue, steps, frame, requested, ran } = createQueue();
    queue.add(steps('a', 3));
    queue.add(steps('b', 2));
    expect(ran, 'nothing runs when it is added').toEqual([]);
    expect([frame(), frame(), frame(), frame(), frame()]).toEqual([['a1'], ['a2'], ['a3'], ['b1'], ['b2']]);
    expect(requested(), 'nothing left').toBe(0);

    // It starts again with the next job; one without steps asks for nothing.
    queue.add([]);
    expect(requested()).toBe(0);
    queue.add(steps('c', 1));
    expect(frame()).toEqual(['c1']);
  });

  it('NOTES: analysis queue: cancelling a job drops its pending steps and none of the others', () => {
    const { queue, steps, frame, requested } = createQueue();
    const cancelA = queue.add(steps('a', 3));
    const cancelB = queue.add(steps('b', 3));
    queue.add(steps('c', 2));
    expect(frame()).toEqual(['a1']);
    // Halfway, and before it starts.
    cancelA();
    cancelB();
    expect([frame(), frame()]).toEqual([['c1'], ['c2']]);

    // The last one: its frame is cancelled too. Cancelling again, or once finished, changes nothing.
    const cancelD = queue.add(steps('d', 2));
    cancelD();
    expect(requested()).toBe(0);
    queue.add(steps('e', 1));
    cancelA();
    cancelD();
    expect(frame()).toEqual(['e1']);
  });

  it('NOTES: analysis queue: a step can cancel its own job and add another', () => {
    const { queue, steps, frame, requested } = createQueue();
    const [a1, a2] = steps('a', 2);
    const cancel = queue.add([
      () => {
        a1();
        cancel();
        queue.add(steps('b', 1));
      },
      a2,
    ]);
    expect([frame(), frame()]).toEqual([['a1'], ['b1']]);
    expect(requested()).toBe(0);
  });

  it('NOTES: analysis queue: a step that throws ends its job, and the others go on', () => {
    const { queue, steps, frame } = createQueue();
    const later = vi.fn();
    queue.add([
      () => {
        throw new Error('unreadable');
      },
      later,
    ]);
    queue.add(steps('b', 1));
    expect(frame).toThrow('unreadable');
    expect(frame()).toEqual(['b1']);
    expect(later).not.toHaveBeenCalled();
  });
});
