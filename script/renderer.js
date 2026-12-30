// Renderer: the 320 x 240 screen, the land materials and the textures.
import * as THREE from 'three';
import { BLOTS, SCREEN, SHAPE, TEXTURE_NAMES, TEXTURE_SIZE, VIEW } from './config.js';

// ============================================================================
// SCREEN
// Draws at 320 x 240, then stretches it wide. Width and height are each scaled by a whole number,
// so every game pixel has the same size on screen.
// ============================================================================

// Measure fog by true distance. The default only measures straight ahead,
// which lets the edge of the loaded area show in the corners of the screen.
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = length(mvPosition.xyz);
#endif`;

// The haze gets thicker in clear steps, not in a smooth fade.
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
  /(smoothstep\([^;]*\));/,
  `floor($1 * ${VIEW.fogSteps.toFixed(1)} + 0.5) / ${VIEW.fogSteps.toFixed(1)};`,
);

// Place vertices in the world first, then in the view. Chunk offsets are whole metres, so two
// chunks that share a border get exactly the same numbers and no pixel can slip between them.
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace(
  'modelViewMatrix * mvPosition',
  'viewMatrix * (modelMatrix * mvPosition)',
);

/** How many screen pixels wide and high to draw each game pixel, for the biggest picture that fits.
 * @param {number} width @param {number} height size of the window in screen pixels */
export function fitPixels(width, height) {
  const mostWide = Math.floor(width / SCREEN.width);
  const mostHigh = Math.floor(height / SCREEN.height);
  let best = { wide: 0, high: 0 };
  for (let high = 1; high <= mostHigh; high++) {
    const wide = Math.min(mostWide, Math.floor(high * SCREEN.widestPixel));
    if (wide >= high && wide * high > best.wide * best.high) best = { wide, high };
  }
  if (best.wide) return best;
  const shrunk = Math.min(width / SCREEN.width, height / SCREEN.height); // the window is smaller than the game
  return { wide: shrunk, high: shrunk };
}

/** @param {HTMLCanvasElement} canvas @param {THREE.PerspectiveCamera} camera */
export function createRenderer(canvas, camera) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(SCREEN.width, SCREEN.height, false);

  function fitWindow() {
    const pixelRatio = devicePixelRatio || 1;
    const { wide, high } = fitPixels(innerWidth * pixelRatio, innerHeight * pixelRatio);
    canvas.style.width = `${(SCREEN.width * wide) / pixelRatio}px`;
    canvas.style.height = `${(SCREEN.height * high) / pixelRatio}px`;
    // The camera follows the real shape of the picture, so the stretching never makes things look fat.
    camera.aspect = (SCREEN.width * wide) / (SCREEN.height * high);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', fitWindow);
  fitWindow();
  return renderer;
}

// ============================================================================
// SOLID TRIANGLES
// Gives every triangle one colour, one slope and one fog amount, for crisp edges.
// The values come from the triangle's last corner, never from screen pixels. (three.js's own
// flatShading does use screen pixels, and leaves black dots on hill edges.)
// ============================================================================

const BLENDED_VALUES = /varying (vec[34]|float) (vColor|vNormal|vFogDepth);/g;

/** Shader pieces that hand colour, slope and fog from corners to pixels. */
const SHARED_PIECES = ['color', 'normal', 'fog'];

/** Extra code placed after one of three.js's shader pieces, by piece name. @typedef {Record<string, string>} ExtraCode */

/**
 * @template {THREE.Material} T
 * @param {T} material
 * @param {string} name materials with the same name share one shader
 * @param {{ vertex?: ExtraCode, fragment?: ExtraCode, uniforms?: Record<string, THREE.IUniform>, solid?: string[] }} [extra]
 *   solid: which values to keep solid; all of them unless told otherwise
 * @returns {T}
 */
function makeSolid(material, name, { vertex = {}, fragment = {}, uniforms = {}, solid = SHARED_PIECES } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = stopBlending(addCode(shader.vertexShader, vertex), 'vertex', solid);
    shader.fragmentShader = stopBlending(addCode(shader.fragmentShader, fragment), 'fragment', solid);
  };
  material.customProgramCacheKey = () => name;
  return material;
}

/** @param {string} source @param {ExtraCode} extra */
function addCode(source, extra) {
  for (const [piece, code] of Object.entries(extra)) {
    const marker = `#include <${piece}>`;
    if (!source.includes(marker)) throw new Error(`three.js has no shader piece called ${piece}`);
    source = source.replace(marker, `${marker}\n${code}`);
  }
  return source;
}

/** @param {string} source @param {'vertex' | 'fragment'} stage @param {string[]} solid */
function stopBlending(source, stage, solid) {
  for (const piece of solid) {
    const name = /** @type {keyof typeof THREE.ShaderChunk} */ (`${piece}_pars_${stage}`);
    source = source.replace(`#include <${name}>`, THREE.ShaderChunk[name].replace(BLENDED_VALUES, 'flat varying $1 $2;'));
  }
  return source;
}

// ============================================================================
// LAND MATERIALS
// How the ground and the shapes are drawn.
// ============================================================================

/** A number as GLSL wants it: always with a dot. @param {number} value */
const toGlsl = (value) => value.toFixed(4);

/** Square blots on a flat colour. `spot` is a place on the surface, in metres. Blots are shades of the
 * colour under them. A blot fades once it gets smaller than a pixel of the screen, which stops shimmering. */
const BLOT_CODE = `
vec3 addBlots(vec3 color, vec2 spot, float size, float amount) {
  vec2 pixel = floor(spot / size);
  vec2 cell = floor(pixel / 8.0);
  uvec2 number = uvec2(ivec2(cell) + 65536);
  uint hash = number.x * 0x27d4eb2du ^ number.y * 0x165667b1u ^ uint(size * 64.0);
  hash = (hash ^ hash >> 15u) * 0x85ebca6bu;
  hash = (hash ^ hash >> 13u) * 0xc2b2ae35u;
  hash ^= hash >> 16u;
  if (float(hash & 255u) >= amount * 256.0) return color;
  float width = float(1u + min(hash >> 8u & 3u, 2u));
  vec2 place = vec2(hash >> 10u & 7u, hash >> 13u & 7u) * (9.0 - width) / 8.0;
  vec2 inside = pixel - cell * 8.0 - floor(place);
  if (min(inside.x, inside.y) < 0.0 || max(inside.x, inside.y) >= width) return color;
  vec2 onScreen = fwidth(spot);
  float share = 1.0 - smoothstep(0.6, 1.6, max(onScreen.x, onScreen.y) / (size * width));
  uint kind = min(hash >> 16u & 15u, size > 4.0 ? 13u : 15u); // the widest ones stay subtle, or they look like shadows
  // Always the ground's own colour, a touch darker or lighter. One in eight stands out a bit more.
  float shade = kind < 8u ? 0.9 : kind < 14u ? 1.07 : kind < 15u ? 0.78 : 1.14;
  vec3 blot = min(color * shade, vec3(1.0));
  return mix(color, blot, share);
}`;

/**
 * Ground: one colour per triangle, with blots. Under a shape, the ground is pushed to the very back of the scene:
 * the shape always shows, and if it misses a pixel, that pixel is ground instead of a gap.
 */
export const createGroundMaterial = () =>
  makeSolid(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground', {
    vertex: {
      common: 'attribute float inside;\nvarying float vInside;\nvarying vec3 vPlace;\nflat varying vec3 vFacing;',
      begin_vertex: 'vInside = inside;\nvPlace = position;\nvFacing = abs(normal);',
    },
    fragment: {
      common: `varying float vInside;\nvarying vec3 vPlace;\nflat varying vec3 vFacing;${BLOT_CODE}`,
      // Blots lie flat on the ground, or upright on a cliff, so they stay square.
      color_fragment: `vec2 spot = vFacing.y > 0.6 ? vPlace.xz : vFacing.x > vFacing.z ? vPlace.zy : vPlace.xy;
${BLOTS.map(({ pixel, amount }) => `diffuseColor.rgb = addBlots(diffuseColor.rgb, spot, ${toGlsl(pixel)}, ${toGlsl(amount)});`).reverse().join('\n')}`,
      clipping_planes_fragment: `gl_FragDepth = vInside > ${SHAPE.rimOverlap.toFixed(2)} ? 0.99999 : gl_FragCoord.z;`,
    },
  });

/** Shapes: textured strips that follow the shape's own direction. @param {THREE.DataArrayTexture} textures */
export const createShapeMaterial = (textures) =>
  makeSolid(new THREE.MeshLambertMaterial(), 'shape', {
    solid: ['normal'], // fog stays smooth: shape triangles can be wide enough for steps to show
    uniforms: { surfaceTextures: { value: textures } },
    vertex: {
      common: 'attribute vec3 surface;\nvarying vec2 vSurface;\nflat varying float vTexture;',
      begin_vertex: 'vSurface = surface.xy;\nvTexture = surface.z;',
      // Same place on screen, slightly nearer, so rough distant ground never pokes through.
      project_vertex: `gl_Position = projectionMatrix * vec4(mvPosition.xyz * ${(1 - SHAPE.depthPull).toFixed(4)}, 1.0);`,
    },
    fragment: {
      common: 'uniform sampler2DArray surfaceTextures;\nvarying vec2 vSurface;\nflat varying float vTexture;',
      map_fragment: `diffuseColor.rgb *= texture(surfaceTextures, vec3(vSurface, vTexture), -${SHAPE.textureSharpness.toFixed(2)}).rgb;`,
    },
  });

// ============================================================================
// TEXTURES
// Loads assets/textures/*.png into one stack that every shape shares.
// ============================================================================

export async function loadSurfaceTextures() {
  /** @type {Record<string, string>} */
  const textureUrls = import.meta.glob('../assets/textures/*.png', { eager: true, query: '?url', import: 'default' });
  const { pixels } = TEXTURE_SIZE;
  const canvas = new OffscreenCanvas(pixels, pixels);
  const context = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d', { willReadFrequently: true }));
  const stack = new Uint8Array(pixels * pixels * 4 * TEXTURE_NAMES.length);

  const images = await Promise.all(TEXTURE_NAMES.map(async (name) => {
    const response = await fetch(textureUrls[`../assets/textures/${name}.png`]);
    if (!response.ok) throw new Error(`Texture ${name}.png did not load`);
    // Take the colours exactly as painted: no colour profiles, and nothing darkened by see-through pixels.
    return createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  }));
  images.forEach((image, i) => {
    if (image.width !== pixels || image.height !== pixels) {
      throw new Error(`${TEXTURE_NAMES[i]}.png must be ${pixels} x ${pixels} pixels`);
    }
    context.clearRect(0, 0, pixels, pixels); // or see-through pixels would show the previous texture
    context.drawImage(image, 0, 0);
    stack.set(context.getImageData(0, 0, pixels, pixels).data, i * pixels * pixels * 4);
  });

  const texture = new THREE.DataArrayTexture(stack, pixels, pixels, TEXTURE_NAMES.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // Crisp pixels up close. Further away it switches to smaller copies, also unblended, which stops shimmering.
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapNearestFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
