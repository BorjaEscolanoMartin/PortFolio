import type { CodeLayer, Renderer, RenderStamp } from './renderer';

/** Test support: a renderer that draws nothing and records every call. */
export interface FakeRenderer extends Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly sizes: { width: number; height: number; pixelRatio: number }[];
  readonly frames: (readonly RenderStamp[])[];
  readonly codeLayers: CodeLayer[];
  destroyed: boolean;
  /** Simulates the browser losing the WebGL context. */
  loseContext(): void;
}

export function createFakeRenderer(canvas: HTMLCanvasElement): FakeRenderer {
  const lostCallbacks: (() => void)[] = [];
  const fake: FakeRenderer = {
    canvas,
    sizes: [],
    frames: [],
    codeLayers: [],
    destroyed: false,
    resize(width, height, pixelRatio) {
      fake.sizes.push({ width, height, pixelRatio });
    },
    setCodeLayer(layer) {
      fake.codeLayers.push({ ...layer, rows: [...layer.rows] });
    },
    draw(stamps) {
      fake.frames.push(stamps.map((stamp) => ({ ...stamp })));
    },
    onContextLost(cb) {
      lostCallbacks.push(cb);
    },
    destroy() {
      fake.destroyed = true;
    },
    loseContext() {
      for (const cb of lostCallbacks) cb();
    },
  };
  return fake;
}
