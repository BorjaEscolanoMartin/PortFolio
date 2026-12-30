import { createOglRenderer } from './ogl-renderer';
import type { CompileRenderer } from './renderer';

/** One instance's hold on the renderer that all of them share. */
export interface RendererUse {
  /**
   * The shared renderer, created the first time anyone asks for it. Null if it cannot be
   * created, once its context is lost, and after `release()`.
   */
  get(): CompileRenderer | null;
  /** Gives the renderer up. With the last one, the WebGL context is freed. */
  release(): void;
}

export interface SharedRenderer {
  /** Holds the renderer, without creating it. `onLost` is called once if its context is lost meanwhile. */
  use(onLost: () => void): RendererUse;
}

/**
 * A single renderer, and so a single WebGL context, for everyone who uses it. After a
 * failure or a lost context there is no other try until everyone has released it.
 */
export function createSharedRenderer(createRenderer: () => CompileRenderer): SharedRenderer {
  /** The callback of each current use. */
  const uses = new Map<RendererUse, () => void>();
  let renderer: CompileRenderer | null = null;
  let failed = false;

  function create() {
    let created: CompileRenderer;
    try {
      created = createRenderer();
    } catch {
      failed = true;
      return;
    }
    renderer = created;
    created.onContextLost(() => {
      // One that was already freed says nothing about the current one.
      if (renderer !== created || failed) return;
      failed = true;
      const errors: unknown[] = [];
      // A callback may release its use or others, and one that fails does not stop the rest.
      for (const [use, onLost] of [...uses]) {
        if (!uses.has(use)) continue;
        try {
          onLost();
        } catch (error) {
          errors.push(error);
        }
      }
      if (errors.length > 0) throw new AggregateError(errors, 'Told that the WebGL context is lost');
    });
  }

  return {
    use(onLost) {
      const use: RendererUse = {
        get() {
          if (!uses.has(use)) return null;
          if (!renderer && !failed) create();
          return failed ? null : renderer;
        },
        release() {
          if (!uses.delete(use) || uses.size > 0) return;
          const last = renderer;
          renderer = null;
          failed = false;
          last?.destroy();
        },
      };
      uses.set(use, onLost);
      return use;
    },
  };
}

/** The page's only one: every instance of the effect draws with it. */
export const pageRenderer = createSharedRenderer(createOglRenderer);
