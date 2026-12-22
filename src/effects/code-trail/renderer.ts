/** One stamp of the trail, ready to draw: figure-relative position and size (0 to 1). */
export interface RenderStamp {
  /** Horizontal center, as a fraction of the figure's width. */
  x: number;
  /** Vertical center, as a fraction of the figure's height. */
  y: number;
  /** Radius, as a fraction of the figure's width. */
  radius: number;
  /** The halo's width outside the radius, on each side, as a fraction of the figure's width. */
  haloWidth: number;
  /** Fade: 1 when painted, 0 when gone. */
  intensity: number;
}

/** The code layer, ready to draw: the characters in rows and how to draw them. */
export interface CodeLayer {
  /** Text of each row, top to bottom, already cut at the figure's width. */
  rows: readonly string[];
  /** Font family the characters are drawn with. */
  fontFamily: string;
  /** Character size, in CSS pixels. */
  fontSize: number;
  /** Distance between rows, in CSS pixels. */
  lineHeight: number;
  /** Color of the characters and of the halo (CSS color). */
  accentColor: string;
  /** Color of the code layer's background, which covers the photo (CSS color). */
  backgroundColor: string;
  /** The halo's maximum opacity, at the trail's edge (0 to 1). */
  haloOpacity: number;
}

/**
 * The drawing side of the effect, behind an injectable dependency: the real one uses OGL
 * (WebGL); unit tests use a fake that records the calls.
 */
export interface Renderer {
  /** The canvas's CSS size and the pixel ratio to draw at. */
  resize(width: number, height: number, pixelRatio: number): void;
  /** Sets the code layer the trail uncovers. */
  setCodeLayer(layer: CodeLayer): void;
  /** Draws one frame: the visible stamps, nothing outside them. */
  draw(stamps: readonly RenderStamp[]): void;
  /** Calls back once if the browser loses the WebGL context. */
  onContextLost(cb: () => void): void;
  /** Frees the WebGL context and its resources. */
  destroy(): void;
}
