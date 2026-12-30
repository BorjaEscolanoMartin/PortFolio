import type { NoticeCells } from './cell-progress';
import type { CodeCells, CompileLayer, CompileLayerStyle, CompileRenderer } from './renderer';

/** Test support: a layer that draws nothing and records every call. */
export interface FakeLayer extends CompileLayer {
  readonly style: CompileLayerStyle;
  readonly cells: CodeCells[];
  readonly colors: HTMLCanvasElement[];
  readonly notices: NoticeCells[];
  readonly draws: { target: CanvasRenderingContext2D; progress: number; cover: number }[];
  destroyed: boolean;
}

/** Test support: a renderer without WebGL that records its layers. */
export interface FakeRenderer extends CompileRenderer {
  readonly layers: FakeLayer[];
  destroyed: boolean;
  /** Simulates the browser losing the WebGL context. */
  loseContext(): void;
}

export function createFakeRenderer(): FakeRenderer {
  const lostCallbacks = new Set<() => void>();
  const fake: FakeRenderer = {
    layers: [],
    destroyed: false,
    createLayer(style) {
      const layer: FakeLayer = {
        style,
        cells: [],
        colors: [],
        notices: [],
        draws: [],
        destroyed: false,
        setCells: (cells) => void layer.cells.push(cells),
        setColors: (colors) => void layer.colors.push(colors),
        setNotice: (notice) => void layer.notices.push(notice),
        draw: (target, progress, cover) => void layer.draws.push({ target, progress, cover }),
        destroy() {
          layer.destroyed = true;
        },
      };
      fake.layers.push(layer);
      return layer;
    },
    onContextLost: (cb) => void lostCallbacks.add(cb),
    destroy() {
      fake.destroyed = true;
    },
    loseContext() {
      for (const cb of lostCallbacks) cb();
      lostCallbacks.clear();
    },
  };
  return fake;
}
