import { Mesh, Program, Renderer as OglRenderer, Texture, Triangle } from 'ogl';
import { COLORS_ACROSS, COLORS_DOWN, COLOR_LEVELS, type ColorLevel } from './block-colors';
import { CELL_GLSL, glslFloat } from './cell-glsl';
import { DELAY_SHARE, NOTICE_PX, travelled } from './cell-progress';
import type { CompileLayer, CompileRenderer } from './renderer';

/** Characters per row of the atlas. */
const ATLAS_COLUMNS = 16;

const [QUARTER_LEVEL, HALF_LEVEL, WHOLE_LEVEL, CELL_LEVEL] = COLOR_LEVELS;
/** A call to the shader's `squares` for one size. */
const squaresCall = ({ across, down, x, y }: ColorLevel) =>
  `squares(vec2(${x}.0, ${y}.0), vec2(${across}.0, ${down}.0), cell, inside, size, gap)`;

const VERTEX = /* glsl */ `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
/** One texel per cell: the character's place in the atlas (R + 256 G) and the cell's start (B + 256 A). */
uniform sampler2D tCells;
/** One texel per cell: the other character's place (R + 256 G), its lot (B) and the intensity (A). */
uniform sampler2D tNotice;
/** The characters, in white on transparent. */
uniform sampler2D tAtlas;
/** The capture's mean colors, in several sizes of square (see block-colors.ts). */
uniform sampler2D tColors;
uniform vec2 uGrid;
uniform vec2 uCell;
uniform vec2 uSlot;
uniform vec2 uAtlas;
uniform float uHeight;
/** The capture's height, how far the progress has travelled and the latest start, in CSS pixels. */
uniform float uCssHeight;
uniform float uTravelled;
uniform float uLatestStart;
uniform vec3 uAccent;
uniform vec3 uBackground;
${CELL_GLSL}

/** The cell a pixel belongs to: cell n starts at the whole pixel nearest to n × size. */
float cellAt(float pixel, float size) {
  float cell = floor((pixel + 0.5) / size);
  return floor(cell * size + 0.5) > pixel ? cell - 1.0 : cell;
}

/** A cell's four bytes in a grid. */
vec4 bytes(sampler2D grid, vec2 cell) {
  return floor(texture2D(grid, (cell + 0.5) / uGrid) * 255.0 + 0.5);
}

/** How much of a character is on a pixel, counted from its cell's corner. */
float glyph(float place, vec2 inside) {
  vec2 slot = vec2(mod(place, ${ATLAS_COLUMNS}.0), floor(place / ${ATLAS_COLUMNS}.0));
  return texture2D(tAtlas, (slot * uSlot + inside + 0.5) / uAtlas).a;
}

/** How far a value is between two others, from 0 to 1. */
float ramp(float from, float to, float value) {
  return clamp((value - from) / (to - from), 0.0, 1.0);
}

/** One of the mean colors: origin is where its size starts, in cells, and square its place in it. */
vec3 meanColor(vec2 origin, vec2 square) {
  return texture2D(tColors, (origin * uGrid + square + 0.5) / (uGrid * vec2(${COLORS_ACROSS}.0, ${COLORS_DOWN}.0))).rgb;
}

/** The square of one size a pixel is in, darker along its sides by the strength of the gap. */
vec3 squares(vec2 origin, vec2 count, vec2 cell, vec2 inside, vec2 size, float gap) {
  vec2 side = size / count;
  vec2 index = min(floor((inside + 0.5) / side), count - 1.0);
  vec2 from = inside + 0.5 - index * side;
  vec2 border = max(vec2(1.0), side * 0.09);
  bool isGap = any(lessThan(from, border)) || any(greaterThan(from, side - border));
  return meanColor(origin, cell * count + index) * (isGap ? 1.0 - 0.22 * gap : 1.0);
}

void main() {
  // The canvas's top left pixel is (0, 0); WebGL counts rows from the bottom.
  vec2 pixel = vec2(floor(gl_FragCoord.x), uHeight - 1.0 - floor(gl_FragCoord.y));
  vec2 cell = min(vec2(cellAt(pixel.x, uCell.x), cellAt(pixel.y, uCell.y)), uGrid - 1.0);
  vec2 corner = floor(cell * uCell + 0.5);
  vec2 size = floor((cell + 1.0) * uCell + 0.5) - corner;
  vec2 inside = pixel - corner;
  vec4 fixedData = bytes(tCells, cell);
  vec4 notice = bytes(tNotice, cell);

  float distance = uTravelled - (fixedData.b + fixedData.a * 256.0) / 65535.0 * uLatestStart;
  float advance = advanceAt(distance, uCssHeight);
  bool changed = notice.b / 256.0 < noticeChance(distance, uCssHeight);
  float place = changed ? notice.r + notice.g * 256.0 : fixedData.r + fixedData.g * 256.0;
  float intensity = mix(notice.a / 255.0, 1.0, clamp(distance / ${glslFloat(NOTICE_PX)} + 1.0, 0.0, 1.0));

  // The character goes from the accent to the capture's color, lightened to be read on the dark.
  vec3 mean = meanColor(vec2(${CELL_LEVEL.x}.0, ${CELL_LEVEL.y}.0), cell);
  vec3 letter = mix(uAccent, min(mean * 1.25 + 0.1, 1.0), ramp(0.02, 0.3, advance));
  vec3 color = mix(uBackground, letter, glyph(place, inside) * intensity);

  // The block turns into pixels, and these into smaller ones.
  float gap = 1.0 - ramp(0.6, 0.82, advance);
  vec3 pixels = mix(${squaresCall(WHOLE_LEVEL)}, ${squaresCall(HALF_LEVEL)}, ramp(0.66, 0.7, advance));
  pixels = mix(pixels, ${squaresCall(QUARTER_LEVEL)}, ramp(0.82, 0.86, advance));
  vec3 fill = mix(mean, pixels, ramp(0.5, 0.55, advance));

  // The block grows from the centre, tinted with the accent; this is how much of the pixel it covers.
  vec2 grown = size * ramp(0.16, 0.5, advance);
  vec2 covered = clamp(min(inside + 1.0, (size + grown) / 2.0) - max(inside, (size - grown) / 2.0), 0.0, 1.0);
  vec3 block = mix(fill, uAccent, 0.55 * (1.0 - ramp(0.2, 0.55, advance)));
  color = mix(color, block, covered.x * covered.y);

  // A brief flash of the accent over the whole cell.
  float flash = 0.35 * ramp(0.0, 0.13, advance) * (1.0 - ramp(0.13, 0.35, advance));
  color = min(color + uAccent * flash, 1.0);

  // Premultiplied, as the canvas expects.
  float opacity = 1.0 - ramp(0.88, 1.0, advance);
  gl_FragColor = vec4(color * opacity, opacity);
}`;

/** A CSS color as 0-1 RGB, through a 2D canvas (which normalizes it to #rrggbb). */
function cssColorToRgb(color: string): [number, number, number] {
  const context = document.createElement('canvas').getContext('2d')!;
  context.fillStyle = color;
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(context.fillStyle));
  if (!match) return [0, 0, 0];
  return [parseInt(match[1], 16) / 255, parseInt(match[2], 16) / 255, parseInt(match[3], 16) / 255];
}

/**
 * The real renderer: WebGL through OGL, on a canvas that is not in the page. It grows to the
 * largest capture and never shrinks; each capture is drawn in its bottom left corner and
 * copied to its own 2D canvas in the same task, before the browser clears the drawing.
 */
export function createOglRenderer(): CompileRenderer {
  const canvas = document.createElement('canvas');
  const renderer = new OglRenderer({ canvas, width: 1, height: 1, alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.SCISSOR_TEST);

  const program = new Program(gl, {
    vertex: VERTEX,
    fragment: FRAGMENT,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tCells: { value: null },
      tNotice: { value: null },
      tAtlas: { value: null },
      tColors: { value: null },
      uGrid: { value: [1, 1] },
      uCell: { value: [1, 1] },
      uSlot: { value: [1, 1] },
      uAtlas: { value: [1, 1] },
      uHeight: { value: 1 },
      uCssHeight: { value: 1 },
      uTravelled: { value: 0 },
      uLatestStart: { value: 1 },
      uAccent: { value: [0, 0, 0] },
      uBackground: { value: [0, 0, 0] },
    },
  });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });

  /** A texture read by exact texel, with its first row at the top. */
  const texture = (image: HTMLCanvasElement | Uint8Array, width?: number, height?: number) =>
    new Texture(gl, { image, width, height, generateMipmaps: false, minFilter: gl.NEAREST, magFilter: gl.NEAREST, flipY: false });

  const lostCallbacks = new Set<() => void>();
  const handleContextLost = (event: Event) => {
    event.preventDefault();
    for (const cb of lostCallbacks) cb();
    lostCallbacks.clear();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);

  return {
    createLayer(style): CompileLayer {
      // Place 0 of the atlas is blank: spaces and characters that are not in it.
      const places = new Map([...new Set(style.characters)].filter((char) => char !== ' ').map((char, i) => [char, i + 1]));
      const slot = [Math.ceil(style.cellWidth), Math.ceil(style.cellHeight)];
      const atlas = document.createElement('canvas');
      atlas.width = ATLAS_COLUMNS * slot[0];
      atlas.height = Math.ceil((places.size + 1) / ATLAS_COLUMNS) * slot[1];
      const context = atlas.getContext('2d')!;
      context.font = `${style.fontSize}px ${style.fontFamily}`;
      context.textBaseline = 'top';
      context.fillStyle = '#ffffff';
      for (const [char, place] of places) {
        const x = (place % ATLAS_COLUMNS) * slot[0];
        const y = Math.floor(place / ATLAS_COLUMNS) * slot[1];
        context.save();
        context.beginPath();
        context.rect(x, y, slot[0], slot[1]);
        context.clip();
        context.fillText(char, x, y + (style.cellHeight - style.fontSize) / 2);
        context.restore();
      }

      const cells = new Uint8Array(style.columns * style.rows * 4);
      const notice = new Uint8Array(cells.length);
      const cellsTexture = texture(cells, style.columns, style.rows);
      const noticeTexture = texture(notice, style.columns, style.rows);
      const atlasTexture = texture(atlas);
      const colorsTexture = texture(new Uint8Array(4), 1, 1);
      const latestStart = NOTICE_PX + (1 + DELAY_SHARE) * style.height;
      /** Writes a whole number from 0 to 65535 in two bytes, the low one first. */
      const writePair = (bytes: Uint8Array, at: number, value: number) => {
        bytes[at] = value % 256;
        bytes[at + 1] = Math.floor(value / 256);
      };
      const uniforms = {
        tCells: cellsTexture,
        tNotice: noticeTexture,
        tAtlas: atlasTexture,
        tColors: colorsTexture,
        uGrid: [style.columns, style.rows],
        uCell: [style.cellWidth, style.cellHeight],
        uSlot: slot,
        uAtlas: [atlas.width, atlas.height],
        uCssHeight: style.height,
        uLatestStart: latestStart,
        uAccent: cssColorToRgb(style.accentColor),
        uBackground: cssColorToRgb(style.backgroundColor),
      };

      return {
        setCells({ characters, intensities, starts }) {
          for (let i = 0; i < style.columns * style.rows; i += 1) {
            writePair(cells, i * 4, places.get(characters[i]) ?? 0);
            writePair(cells, i * 4 + 2, Math.round((starts[i] / latestStart) * 65535));
            notice[i * 4 + 3] = Math.round(intensities[i] * 255);
          }
          cellsTexture.needsUpdate = true;
          noticeTexture.needsUpdate = true;
        },
        setColors(colors) {
          colorsTexture.image = colors;
          colorsTexture.width = colors.width;
          colorsTexture.height = colors.height;
          // Once in WebGL, the canvas's own memory is freed.
          colorsTexture.onUpdate = () => {
            colors.width = 0;
          };
        },
        setNotice({ characters, lots }) {
          for (let i = 0; i < style.columns * style.rows; i += 1) {
            writePair(notice, i * 4, places.get(characters[i]) ?? 0);
            notice[i * 4 + 2] = lots[i] * 256;
          }
          noticeTexture.needsUpdate = true;
        },
        draw(target, progress, cover) {
          const { width, height } = target.canvas;
          if (width === 0 || height === 0) return;
          if (progress >= 1 || cover <= 0) {
            target.clearRect(0, 0, width, height);
            return;
          }
          if (canvas.width < width || canvas.height < height) {
            renderer.setSize(Math.max(canvas.width, width), Math.max(canvas.height, height));
          }
          for (const [name, value] of Object.entries(uniforms)) program.uniforms[name].value = value;
          program.uniforms.uHeight.value = height;
          program.uniforms.uTravelled.value = travelled(progress, style.height);
          renderer.setScissor(width, height);
          renderer.render({ scene: mesh });
          target.save();
          target.globalCompositeOperation = 'copy';
          target.globalAlpha = cover;
          target.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
          target.restore();
        },
        destroy() {
          gl.deleteTexture(cellsTexture.texture);
          gl.deleteTexture(noticeTexture.texture);
          gl.deleteTexture(atlasTexture.texture);
          gl.deleteTexture(colorsTexture.texture);
        },
      };
    },
    onContextLost(cb) {
      lostCallbacks.add(cb);
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
