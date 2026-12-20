import { Geometry, Mesh, Program, RenderTarget, Renderer as OglRenderer, Texture, Triangle } from 'ogl';
import { LUMINANCE_WEIGHTS, MIN_INTENSITY } from './code-layer';
import { trailMaskSize } from './mask-size';
import type { CodeLayer, Renderer, RenderStamp } from './renderer';

/** A number as a GLSL float literal. */
function glslFloat(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

/** A CSS color as linear 0-1 RGB, through a 2D canvas (which normalizes it to #rrggbb). */
function cssColorToRgb(color: string): [number, number, number] {
  const context = document.createElement('canvas').getContext('2d')!;
  context.fillStyle = '#000000';
  context.fillStyle = color;
  const hex = String(context.fillStyle);
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) return [0, 0, 0];
  return [parseInt(match[1], 16) / 255, parseInt(match[2], 16) / 255, parseInt(match[3], 16) / 255];
}

/**
 * Stamps into the half-resolution mask, keeping the strongest value per pixel: each stamp
 * covers its radius plus the halo's width, so the red channel, linear in the distance to its
 * center, keeps the distance to the nearest stamp, that is, to the path (see NOTES.md).
 */
const MASK_VERTEX = /* glsl */ `
attribute vec2 position;
attribute vec2 corner;
attribute float intensity;
varying vec2 vCorner;
varying float vIntensity;
void main() {
  vCorner = corner;
  vIntensity = intensity;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const MASK_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vCorner;
varying float vIntensity;
void main() {
  float d = length(vCorner);
  if (d > 1.0) discard;
  // R: 1 at the center, 0 at the halo's outer edge, linear in the distance; G: the fade.
  // Kept apart, so the edges are computed on the distance and fading only lowers the opacity.
  gl_FragColor = vec4(1.0 - d, vIntensity, 0.0, 0.0);
}`;

const SCREEN_VERTEX = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/** Constants shared with code-layer.ts, generated from it so both sides agree. */
const SCREEN_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tPhoto;
uniform sampler2D tCode;
uniform sampler2D tMask;
uniform vec3 uAccent;
uniform vec3 uBackground;
uniform float uTime;
/** The mask's red value at the trail's edge (its radius) and where the code is fully opaque (2 mask texels inside). */
uniform float uEdge;
uniform float uInside;
uniform float uHaloOpacity;
varying vec2 vUv;

const vec3 LUMINANCE_WEIGHTS = vec3(${LUMINANCE_WEIGHTS.map(glslFloat).join(', ')});
const float MIN_INTENSITY = ${glslFloat(MIN_INTENSITY)};

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  vec4 photo = texture2D(tPhoto, vUv);
  vec4 mask = texture2D(tMask, vUv);
  float level = mask.r;
  float fade = mask.g;
  // The code fills the trail's whole thickness; its edge ends at the radius and does not
  // move with the smoke.
  float inside = smoothstep(uEdge, uInside, level);
  // The halo, outside the trail: its maximum opacity at the trail's edge (t = 1), down to 0
  // at the end of its width (t = 0). The smoke only bends that fall (exponent 1 to 2.5),
  // so it changes the halo's opacity and reach but never goes above the maximum or past the width.
  float t = clamp(level / uEdge, 0.0, 1.0);
  float smoke = noise(vUv * 18.0 + vec2(uTime * 0.35, -uTime * 0.25));
  float halo = uHaloOpacity * pow(t, mix(1.0, 2.5, smoke)) * (1.0 - inside);

  float luminance = dot(photo.rgb, LUMINANCE_WEIGHTS);
  float intensity = MIN_INTENSITY + (1.0 - MIN_INTENSITY) * luminance;
  float glyph = texture2D(tCode, vUv).a;
  vec3 code = mix(uBackground, uAccent, glyph * intensity);

  float cover = inside + halo;
  vec3 color = mix(uAccent, code, inside / max(cover, 0.0001));
  // Everything is multiplied by the photo's opacity: nothing outside the silhouette.
  float alpha = clamp(cover, 0.0, 1.0) * photo.a * fade;
  gl_FragColor = vec4(color * alpha, alpha);
}`;

/**
 * The real renderer: WebGL through OGL. The photo is a texture (it never draws it, only
 * reads it), the code layer is drawn into another one, and the trail goes into a mask at
 * half resolution that the final pass turns into the code layer and its halo.
 */
export function createOglRenderer(canvas: HTMLCanvasElement, photo: HTMLImageElement): Renderer {
  const renderer = new OglRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);

  const photoTexture = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR });
  const loadPhoto = () => {
    photoTexture.image = photo;
    photoTexture.needsUpdate = true;
  };
  if (photo.complete && photo.naturalWidth > 0) loadPhoto();
  else photo.addEventListener('load', loadPhoto, { once: true });

  const codeCanvas = document.createElement('canvas');
  const codeTexture = new Texture(gl, { image: codeCanvas, generateMipmaps: false, minFilter: gl.LINEAR });
  let codeLayer: CodeLayer | null = null;

  const mask = new RenderTarget(gl, { width: 1, height: 1, depth: false });

  const maskProgram = new Program(gl, {
    vertex: MASK_VERTEX,
    fragment: MASK_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  // Overlapping stamps keep the strongest value, so a trail never adds up past 1.
  const max = renderer.isWebgl2 ? (gl as WebGL2RenderingContext).MAX : (gl.getExtension('EXT_blend_minmax')?.MAX_EXT ?? gl.FUNC_ADD);
  maskProgram.setBlendFunc(gl.ONE, gl.ONE);
  maskProgram.setBlendEquation(max, max);
  let maskMesh: Mesh | null = null;

  const screenProgram = new Program(gl, {
    vertex: SCREEN_VERTEX,
    fragment: SCREEN_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tPhoto: { value: photoTexture },
      tCode: { value: codeTexture },
      tMask: { value: mask.texture },
      uAccent: { value: [0, 0, 0] },
      uBackground: { value: [0, 0, 0] },
      uTime: { value: 0 },
      uEdge: { value: 0.5 },
      uInside: { value: 0.5 },
      uHaloOpacity: { value: 0 },
    },
  });
  const screen = new Mesh(gl, { geometry: new Triangle(gl), program: screenProgram });

  let cssWidth = 0;
  let cssHeight = 0;

  /** Draws the code layer's characters (white, the shader colors them) at the canvas's resolution. */
  function drawCodeLayer() {
    if (!codeLayer) return;
    const ratio = renderer.dpr;
    codeCanvas.width = Math.max(1, Math.round(cssWidth * ratio));
    codeCanvas.height = Math.max(1, Math.round(cssHeight * ratio));
    const context = codeCanvas.getContext('2d')!;
    context.clearRect(0, 0, codeCanvas.width, codeCanvas.height);
    context.scale(ratio, ratio);
    context.font = `${codeLayer.fontSize}px ${codeLayer.fontFamily}`;
    context.textBaseline = 'top';
    context.fillStyle = '#ffffff';
    const offset = (codeLayer.lineHeight - codeLayer.fontSize) / 2;
    codeLayer.rows.forEach((row, i) => context.fillText(row, 0, i * codeLayer!.lineHeight + offset));
    codeTexture.needsUpdate = true;
    screenProgram.uniforms.uAccent.value = cssColorToRgb(codeLayer.accentColor);
    screenProgram.uniforms.uBackground.value = cssColorToRgb(codeLayer.backgroundColor);
    screenProgram.uniforms.uHaloOpacity.value = codeLayer.haloOpacity;
  }

  /** One quad per stamp, in the mask's clip space (y up), with a corner from -1 to 1. */
  function stampGeometry(stamps: readonly RenderStamp[]): Geometry {
    const aspect = cssHeight > 0 ? cssWidth / cssHeight : 1;
    const position = new Float32Array(stamps.length * 12);
    const corner = new Float32Array(stamps.length * 12);
    const intensity = new Float32Array(stamps.length * 6);
    const corners = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
    stamps.forEach((stamp, i) => {
      const cx = stamp.x * 2 - 1;
      const cy = 1 - stamp.y * 2;
      // The stamp covers its radius and the halo around it.
      const outer = stamp.radius + stamp.haloWidth;
      const rx = outer * 2;
      const ry = outer * 2 * aspect;
      for (let v = 0; v < 6; v += 1) {
        position[i * 12 + v * 2] = cx + corners[v * 2] * rx;
        position[i * 12 + v * 2 + 1] = cy + corners[v * 2 + 1] * ry;
        corner[i * 12 + v * 2] = corners[v * 2];
        corner[i * 12 + v * 2 + 1] = corners[v * 2 + 1];
        intensity[i * 6 + v] = stamp.intensity;
      }
    });
    return new Geometry(gl, {
      position: { size: 2, data: position },
      corner: { size: 2, data: corner },
      intensity: { size: 1, data: intensity },
    });
  }

  const onLost = new Set<() => void>();
  const handleContextLost = (event: Event) => {
    event.preventDefault();
    for (const cb of onLost) cb();
    onLost.clear();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);

  return {
    resize(width, height, pixelRatio) {
      cssWidth = width;
      cssHeight = height;
      renderer.dpr = pixelRatio;
      renderer.setSize(width, height);
      const size = trailMaskSize(gl.canvas.width, gl.canvas.height);
      mask.setSize(Math.max(1, size.width), Math.max(1, size.height));
      screenProgram.uniforms.tMask.value = mask.texture;
      drawCodeLayer();
    },
    setCodeLayer(layer) {
      codeLayer = layer;
      drawCodeLayer();
    },
    draw(stamps) {
      if (gl.canvas.width === 0 || gl.canvas.height === 0) return;
      maskMesh?.geometry.remove();
      maskMesh = stamps.length > 0 ? new Mesh(gl, { geometry: stampGeometry(stamps), program: maskProgram }) : null;
      if (maskMesh) renderer.render({ scene: maskMesh, target: mask });
      else {
        renderer.bindFramebuffer(mask);
        gl.clear(gl.COLOR_BUFFER_BIT);
        renderer.bindFramebuffer();
      }
      if (stamps.length > 0) {
        // Every stamp has the same radius and halo. In the mask's red channel the trail's edge
        // is at 1 - radius / outer; the code's transition ends there and starts 2 mask texels
        // inside, so with the half-resolution mask and its interpolation nothing of the code
        // reaches past the radius plus 2 canvas pixels.
        const outer = stamps[0].radius + stamps[0].haloWidth;
        const outerCanvasPx = outer * gl.canvas.width;
        const texelCanvasPx = gl.canvas.width / mask.width;
        const edge = 1 - stamps[0].radius / outer;
        screenProgram.uniforms.uEdge.value = edge;
        screenProgram.uniforms.uInside.value = Math.min(1, edge + (2 * texelCanvasPx) / outerCanvasPx);
      }
      screenProgram.uniforms.uTime.value = performance.now() / 1000;
      renderer.render({ scene: screen });
    },
    onContextLost(cb) {
      onLost.add(cb);
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      photo.removeEventListener('load', loadPhoto);
      maskMesh?.geometry.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
