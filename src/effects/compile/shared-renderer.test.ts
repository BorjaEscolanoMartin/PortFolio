import { describe, expect, it, vi } from 'vitest';
import { createFakeRenderer, type FakeRenderer } from './fake-renderer';
import { createSharedRenderer, type RendererUse } from './shared-renderer';

/** A shared renderer over doubles, with the ones created so far. */
function createShared() {
  const created: FakeRenderer[] = [];
  const create = vi.fn(() => {
    const renderer = createFakeRenderer();
    created.push(renderer);
    return renderer;
  });
  return { shared: createSharedRenderer(create), create, created };
}

describe('shared renderer', () => {
  it('NOTES: shared renderer: it is created the first time someone asks for it, and only once for all', () => {
    const { shared, created } = createShared();
    const [a, b] = [shared.use(vi.fn()), shared.use(vi.fn())];
    expect(created, 'only held').toHaveLength(0);
    expect([a.get(), b.get(), a.get()]).toEqual([created[0], created[0], created[0]]);
    expect(created).toHaveLength(1);
  });

  it('NOTES: shared renderer: the last one to release it frees it, once; the next one gets another', () => {
    const { shared, created } = createShared();
    const [a, b] = [shared.use(vi.fn()), shared.use(vi.fn())];
    a.get();
    expect(created).toHaveLength(1);
    const destroy = vi.spyOn(created[0], 'destroy');
    a.release();
    a.release();
    expect(a.get(), 'released').toBeNull();
    expect(destroy, 'b still holds it').not.toHaveBeenCalled();
    expect(b.get()).toBe(created[0]);
    b.release();
    b.release();
    expect(destroy).toHaveBeenCalledTimes(1);

    const c = shared.use(vi.fn());
    expect(created, 'only held again').toHaveLength(1);
    expect(c.get()).toBe(created[1]);
    // Released long ago: it changes nothing now.
    a.release();
    expect(created[1].destroyed).toBe(false);
    // Nor does the context of the freed one, lost when it was freed.
    created[0].loseContext();
    expect(c.get()).toBe(created[1]);
  });

  it('NOTES: shared renderer: if it cannot be created there is no other try until everyone has released it', () => {
    const { shared, create, created } = createShared();
    create.mockImplementationOnce(() => {
      throw new Error('no WebGL');
    });
    const [a, b] = [shared.use(vi.fn()), shared.use(vi.fn())];
    expect([a.get(), b.get(), a.get()]).toEqual([null, null, null]);
    expect(create).toHaveBeenCalledTimes(1);
    a.release();
    expect(b.get()).toBeNull();
    b.release();
    expect(shared.use(vi.fn()).get()).toBe(created[0]);
  });

  it('NOTES: shared renderer: a lost context is told once to everyone who still holds it, and there is no other until all release it', () => {
    const { shared, created } = createShared();
    const uses: RendererUse[] = [];
    // The first one to know releases itself and the second one, which is not told any more.
    const onLost = [vi.fn(() => uses.slice(0, 2).forEach((use) => use.release())), vi.fn(), vi.fn(), vi.fn()];
    for (const cb of onLost) uses.push(shared.use(cb));
    uses[0].get();
    expect(created).toHaveLength(1);
    uses[3].release();
    created[0].loseContext();
    expect(onLost.map((cb) => cb.mock.calls.length)).toEqual([1, 0, 1, 0]);
    expect(uses[2].get()).toBeNull();
    expect(created).toHaveLength(1);

    // One that comes later, with the lost one still held, does without it too.
    const later = shared.use(vi.fn());
    expect(later.get()).toBeNull();
    later.release();
    uses[2].release();
    expect(created[0].destroyed, 'freed with the last one').toBe(true);
    expect(shared.use(vi.fn()).get()).toBe(created[1]);
  });

  it('NOTES: shared renderer: the last ones can release it while they are told that its context is lost', () => {
    const { shared, created } = createShared();
    const uses: RendererUse[] = [];
    const toldLater = vi.fn();
    let next: RendererUse | undefined;
    uses.push(shared.use(() => {
      for (const use of uses) use.release();
      // The page starts over at once, with a new renderer.
      next = shared.use(toldLater);
      next.get();
    }));
    const other = vi.fn();
    uses.push(shared.use(other));
    uses[0].get();
    expect(created).toHaveLength(1);
    created[0].loseContext();
    expect(other, 'already released').not.toHaveBeenCalled();
    expect(toldLater, 'its context is another one').not.toHaveBeenCalled();
    expect(next!.get()).toBe(created[1]);
    expect([created[0].destroyed, created[1].destroyed]).toEqual([true, false]);
  });

  it('NOTES: shared renderer: once lost, nobody gets it, not even while it is being told, and who comes then is not told', () => {
    const { shared, created } = createShared();
    const newcomer = vi.fn();
    const got: unknown[] = [];
    const a = shared.use(() => got.push(a.get(), shared.use(newcomer).get()));
    a.get();
    expect(created).toHaveLength(1);
    created[0].loseContext();
    expect(got).toEqual([null, null]);
    expect(newcomer).not.toHaveBeenCalled();
    expect(created).toHaveLength(1);
  });

  it('NOTES: shared renderer: an error in one of the callbacks does not keep the others from being told, and it is not hidden', () => {
    const { shared, created } = createShared();
    const error = new Error('from the page');
    const other = vi.fn();
    const a = shared.use(() => {
      throw error;
    });
    shared.use(other);
    a.get();
    expect(created).toHaveLength(1);
    expect(() => created[0].loseContext()).toThrow(expect.objectContaining({ errors: [error] }));
    expect(other).toHaveBeenCalledTimes(1);
    // The browser gives the context back and it is lost again: nobody is told twice.
    expect(() => created[0].loseContext()).not.toThrow();
    expect(other).toHaveBeenCalledTimes(1);
  });
});
