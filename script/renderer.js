// Renderer: the 320 x 240 screen, and what the land looks like.
import * as THREE from 'three';
import { BLOT_SEED, BLOTS, CHUNK, SCREEN, SHAPE, SURFACES } from './config.js';
import { toLinear } from './shorthands.js';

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

/** The chunk the world is centred on, shared by all land materials. */
export const originChunk = { value: new THREE.Vector2() };

// ----------------------------------------------------------------------------
// Blots: square spots on a flat colour, drawn by the graphics card from a seed. They are only ever shades of the colour under
// them, so one pattern serves every surface. A blot fades once it gets smaller than a pixel of the screen, which stops shimmering.
// ----------------------------------------------------------------------------

/** Shader code that all land materials share. */
const BLOTS_VERTEX = {
  common: 'uniform vec2 originChunk;\nvarying vec3 vPlace;\nflat varying vec3 vFacing;\nflat varying ivec2 vChunk;',
  begin_vertex: `vPlace = position;
vFacing = abs(normal);
vChunk = ivec2(floor(modelMatrix[3].xz / ${toGlsl(CHUNK.size)} + 0.5) + originChunk);`,
};
const BLOTS_FRAGMENT = `varying vec3 vPlace;
flat varying vec3 vFacing;
flat varying ivec2 vChunk;
// size: of one pixel of the pattern, in metres.
vec3 addBlots(vec3 color, vec2 spot, ivec2 chunk, vec2 size, float amount) {
  vec2 pixel = floor(spot / size);
  vec2 cell = floor(pixel / 8.0);
  uvec2 number = uvec2(ivec2(cell) + chunk * ivec2(${toGlsl(CHUNK.size / 8)} / size));
  uint hash = number.x * 0x27d4eb2du ^ number.y * 0x165667b1u ^ uint(size.y * 64.0) + ${BLOT_SEED}u * 0x9e3779b1u;
  hash = (hash ^ hash >> 15u) * 0x85ebca6bu;
  hash = (hash ^ hash >> 13u) * 0xc2b2ae35u;
  hash ^= hash >> 16u;
  if (float(hash & 255u) >= amount * 256.0) return color;
  float width = float(1u + min(hash >> 8u & 3u, 2u));
  vec2 place = vec2(hash >> 10u & 7u, hash >> 13u & 7u) * (9.0 - width) / 8.0;
  vec2 inside = pixel - cell * 8.0 - floor(place);
  if (min(inside.x, inside.y) < 0.0 || max(inside.x, inside.y) >= width) return color;
  vec2 onScreen = fwidth(spot) / size;
  float share = 1.0 - smoothstep(0.6, 1.6, max(onScreen.x, onScreen.y) / width);
  uint kind = min(hash >> 16u & 15u, size.y > 4.0 ? 13u : 15u); // the widest ones stay subtle, or they look like shadows
  // One in eight stands out a bit more.
  float shade = kind < 8u ? 0.9 : kind < 14u ? 1.07 : kind < 15u ? 0.78 : 1.14;
  return mix(color, min(color * shade, vec3(1.0)), share);
}
vec3 addAllBlots(vec3 color, float stretch) {
  // Blots lie flat on the ground, or upright on a cliff, so they stay square.
  bool isFlat = vFacing.y > 0.6;
  bool facesEast = vFacing.x > vFacing.z;
  vec2 spot = isFlat ? vPlace.xz : facesEast ? vPlace.zy : vPlace.xy;
  ivec2 chunk = isFlat ? vChunk : ivec2(facesEast ? vChunk.y : vChunk.x, 0);
  ${BLOTS.map(({ pixel, amount }) => `color = addBlots(color, spot, chunk, vec2(stretch, 1.0) * ${toGlsl(pixel)}, ${toGlsl(amount)});`).reverse().join('\n  ')}
  return color;
}`;

/**
 * Ground: one colour per triangle, with blots. Under a shape, the ground is pushed to the very back of the scene:
 * the shape always shows, and if it misses a pixel, that pixel is ground instead of a gap.
 */
export const createGroundMaterial = () =>
  makeSolid(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground', {
    uniforms: { originChunk },
    vertex: {
      common: `${BLOTS_VERTEX.common}\nattribute float inside;\nvarying float vInside;`,
      begin_vertex: `${BLOTS_VERTEX.begin_vertex}\nvInside = inside;`,
    },
    fragment: {
      common: `${BLOTS_FRAGMENT}\nvarying float vInside;`,
      color_fragment: 'diffuseColor.rgb = addAllBlots(diffuseColor.rgb, 1.0);',
      clipping_planes_fragment: `gl_FragDepth = vInside > ${SHAPE.rimOverlap.toFixed(2)} ? 0.99999 : gl_FragCoord.z;`,
    },
  });

/** Shapes: strips that each have one of the SURFACES. */
export const createShapeMaterial = () =>
  makeSolid(new THREE.MeshLambertMaterial(), 'shape', {
    solid: ['normal'], // fog stays smooth: shape triangles can be wide enough for steps to show
    uniforms: { originChunk },
    vertex: {
      common: `${BLOTS_VERTEX.common}
attribute float surface;
flat varying vec4 vSurface;
const vec4 SURFACES[${SURFACES.length}] = vec4[](${SURFACES.map(({ color, stretch }) => `vec4(${[...toLinear(color), stretch].map(toGlsl)})`)});`,
      begin_vertex: `${BLOTS_VERTEX.begin_vertex}\nvSurface = SURFACES[int(surface)];`,
      // Same place on screen, slightly nearer, so rough distant ground never pokes through.
      project_vertex: `gl_Position = projectionMatrix * vec4(mvPosition.xyz * ${(1 - SHAPE.depthPull).toFixed(4)}, 1.0);`,
    },
    fragment: {
      common: `${BLOTS_FRAGMENT}\nflat varying vec4 vSurface;`,
      color_fragment: 'diffuseColor.rgb *= addAllBlots(vSurface.rgb, vSurface.a);',
    },
  });
