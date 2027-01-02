// Renderer: the 320 x 240 screen, and what the land looks like.
import * as THREE from 'three';
import { BLOOM, BLOT_SEED, BLOTS, CHUNK, FOG, GRASS, GREEN, GROOVES, HEAT, LOOK, SCREEN, SHAPE, SHORE, STRATA, SURFACES, VIEW, WATER, WIND } from './config.js';
import { casterUniforms, haze, LAMP_CODE, lightUniforms, RAY_CODE, REFLECTED_COLORS, SKY_CODE } from './light.js';
import { toLinear } from './shorthands.js';
import { WATERLINE_CODE } from './waterline.js';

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

// Haze in clear steps, as in old games. The last step is all haze, so land still ends without an edge.
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  float fogFactor = floor(smoothstep(fogNear, fogFar, vFogDepth) * ${FOG.steps.toFixed(1)} + 0.5) / ${FOG.steps.toFixed(1)};
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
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

/** @param {HTMLCanvasElement} canvas @param {THREE.PerspectiveCamera} camera
 * @param {(wide: number, high: number) => void} [onFit] called with the size of a game pixel whenever it changes */
export function createRenderer(canvas, camera, onFit) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true }); // reversed: as exact far away as nearby, or things that lie close together would flicker there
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
    onFit?.(wide, high);
  }
  addEventListener('resize', fitWindow);
  fitWindow();
  return renderer;
}

// ============================================================================
// HEAT AND BLOOM
// The picture is drawn into memory first, and then onto the screen. On the way, far land and the air above the horizon
// waver by a game pixel or so, as they do over hot ground. Bright things, such as lamps and the sun, also shine a little over their edges:
// a small copy with only what is bright is blurred sideways and then up and down, and laid over the picture in squares of BLOOM.block game pixels.
// ============================================================================

/** One step of the bloom: a flat picture that reads another one. @param {THREE.Texture} source @param {string} body sets `sum` @param {number} [way] 0 = sideways, 1 = up and down */
function createGlowStep(source, body, way = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { source: { value: source }, way: { value: way } },
    vertexShader: 'void main() {\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}',
    fragmentShader: `uniform sampler2D source;\nuniform float way;\nvoid main() {\n  ivec2 spot = ivec2(gl_FragCoord.xy);\n  vec3 sum = vec3(0.0);\n${body}\n  gl_FragColor = vec4(sum, 1.0);\n}`,
    depthTest: false,
    depthWrite: false,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** @param {THREE.WebGLRenderer} renderer */
export function createHeat(renderer) {
  const picture = new THREE.WebGLRenderTarget(SCREEN.width, SCREEN.height, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(SCREEN.width, SCREEN.height, THREE.FloatType),
  });
  // --- Bloom ---
  const size = [SCREEN.width / BLOOM.block, SCREEN.height / BLOOM.block];
  const [glow, aside] = [0, 1].map(() => new THREE.WebGLRenderTarget(size[0], size[1], { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, depthBuffer: false }));
  const weights = Array.from({ length: BLOOM.reach + 1 }, (_, i) => Math.exp(-((i / BLOOM.reach) ** 2) * 2.5));
  const total = weights.reduce((sum, weight, i) => sum + weight * (i ? 2 : 1), 0);
  const blur = `  ivec2 last = ivec2(${size[0] - 1}, ${size[1] - 1});
  ivec2 next = way > 0.5 ? ivec2(0, 1) : ivec2(1, 0);
${weights.map((weight, i) => (i ? [1, -1] : [1]).map((side) => `  sum += texelFetch(source, clamp(spot + next * ${i * side}, ivec2(0), last), 0).rgb * ${toGlsl(weight / total)};`).join('\n')).join('\n')}`;
  const bright = `  for (int i = 0; i < ${BLOOM.block ** 2}; i++) {
    vec3 color = min(texelFetch(source, spot * ${BLOOM.block} + ivec2(i % ${BLOOM.block}, i / ${BLOOM.block}), 0).rgb, vec3(3.0));
    float most = max(color.r, max(color.g, color.b));
    sum += color * smoothstep(${toGlsl(BLOOM.from)}, ${toGlsl(BLOOM.full)}, most) / ${toGlsl(BLOOM.block ** 2)};
  }`;
  /** @type {[THREE.Mesh, THREE.WebGLRenderTarget][]} */
  const glowSteps = [[createGlowStep(picture.texture, bright), glow], [createGlowStep(glow.texture, blur), aside], [createGlowStep(aside.texture, blur, 1), glow]];
  const uniforms = { picture: { value: picture.texture }, depths: { value: picture.depthTexture }, windTime, heat: { value: 0 }, pitch: { value: 0 }, near: { value: VIEW.near }, glow: { value: glow.texture }, dayShare: lightUniforms.dayShare };
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'void main() {\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}',
    fragmentShader: `${DITHER_CODE}
uniform sampler2D picture;
uniform sampler2D depths;
uniform float windTime;
uniform float heat;
uniform float pitch;
uniform float near;
uniform sampler2D glow;
uniform float dayShare;
const ivec2 LAST = ivec2(${SCREEN.width - 1}, ${SCREEN.height - 1});
float distanceAt(ivec2 spot) {
  float depth = texelFetch(depths, spot, 0).r;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    depth = 1.0 - depth; // some browsers cannot reverse it
  #endif
  return near * ${toGlsl(VIEW.far)} / (${toGlsl(VIEW.far)} - depth * (${toGlsl(VIEW.far)} - near));
}
void main() {
  ivec2 spot = ivec2(gl_FragCoord.xy);
  vec2 place = vec2(spot);
  // Only low over the land: higher up the air is calm.
  float height = pitch + atan((place.y / ${toGlsl(SCREEN.height / 2)} - 1.0) * ${toGlsl(Math.tan((VIEW.fov * Math.PI) / 360))});
  float power = heat * smoothstep(${toGlsl(HEAT.from)}, ${toGlsl(HEAT.full)}, distanceAt(spot)) * (1.0 - smoothstep(0.01, 0.09, height));
  if (power > 0.02) {
    float wave = sin(place.y * 0.62 - windTime * 5.3) + 0.8 * sin(place.y * 0.23 + place.x * 0.07 + windTime * 3.4);
    // Only sideways: every row stays in its own row. If rows moved up and down, light and dark ones would trade places under the scan lines, and those would seem to waver too.
    ivec2 other = clamp(spot + ivec2(int(floor(wave * 0.6 * power + 0.5)), 0), ivec2(0), LAST);
    if (distanceAt(other) > ${toGlsl(HEAT.from)}) spot = other; // nothing near may smear
  }
  gl_FragColor = vec4(texelFetch(picture, spot, 0).rgb + texelFetch(glow, spot / ${BLOOM.block}, 0).rgb * ${toGlsl(BLOOM.strength)}, 1.0);
  gl_FragColor.rgb *= mix(1.0, ${toGlsl(LOOK.bright)}, dayShare);
  // What is too bright for the screen keeps its colour, and only turns a little paler. Cut off, warm light would turn yellow and then green.
  float most = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
  if (most > 1.0) gl_FragColor.rgb = mix(gl_FragColor.rgb / most, vec3(1.0), 0.5 - 0.5 / most);
  #include <colorspace_fragment>
  // A bit of contrast, warm light and cool shade, and then as few shades as the PS1 had, mixed in a fixed pattern.
  vec3 shown = clamp(gl_FragColor.rgb, 0.0, 1.0);
  shown = mix(shown, shown * shown * (3.0 - 2.0 * shown), ${toGlsl(LOOK.contrast)});
  // By day, pale colours get richer. Strong ones hardly change, so nothing turns garish.
  float strong = max(shown.r, max(shown.g, shown.b)) - min(shown.r, min(shown.g, shown.b));
  shown = mix(vec3(dot(shown, vec3(0.3, 0.6, 0.1))), shown, 1.0 + dayShare * ${toGlsl(LOOK.vivid)} * (1.0 - strong));
  shown += (dot(shown, vec3(0.3, 0.6, 0.1)) - 0.45) * vec3(1.0, 0.1, -1.0) * ${toGlsl(LOOK.warm)};
  gl_FragColor.rgb = floor(clamp(shown, 0.0, 1.0) * ${toGlsl(LOOK.shades - 1)} + ditherAt()) / ${toGlsl(LOOK.shades - 1)};
}`,
    depthTest: false,
    depthWrite: false,
  }));
  screen.frustumCulled = false;
  renderer.info.autoReset = false; // count both drawings of a frame together

  return {
    /** @param {THREE.Scene} scene @param {THREE.PerspectiveCamera} camera @param {number} heat 0-1 */
    render(scene, camera, heat) {
      uniforms.heat.value = heat * HEAT.strongest;
      uniforms.pitch.value = camera.rotation.x;
      uniforms.near.value = camera.near;
      renderer.info.reset();
      renderer.setRenderTarget(picture);
      renderer.render(scene, camera);
      for (const [step, target] of glowSteps) {
        renderer.setRenderTarget(target);
        renderer.render(step, camera);
      }
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    },
  };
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
export function makeSolid(material, name, { vertex = {}, fragment = {}, uniforms = {}, solid = SHARED_PIECES } = {}) {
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
export const toGlsl = (value) => value.toFixed(4);

/** The chunk the world is centred on, shared by all land materials. */
export const originChunk = { value: new THREE.Vector2() };

/** ditherAt: a fixed pattern of 4 x 4 screen pixels with 16 steps from 0 to 1. Showing the pixels below some share gives a dithered fade. */
export const DITHER_CODE = `const int DITHER[16] = int[](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
float ditherAt() {
  ivec2 spot = ivec2(gl_FragCoord.xy) & 3;
  return (float(DITHER[spot.y * 4 + spot.x]) + 0.5) / 16.0;
}`;

// ----------------------------------------------------------------------------
// Wind: gusts that roll over the land. Grass, plants and the grass pattern on the ground all ask the same gusts.
// ----------------------------------------------------------------------------

/** Seconds that the wind has blown. */
export const windTime = { value: 0 };

/** gustAt: from -1 to 1 at a place in a chunk. Its waves fit a chunk a whole number of times, so they run on into the next one. */
export const WIND_CODE = `uniform float windTime;
float gustAt(vec2 place, float time) {
  vec2 turns = place * ${(Math.PI * 2 / CHUNK.size).toFixed(8)};
  return 0.6 * sin(dot(turns, vec2(37.0, 19.0)) - time * 1.3) + 0.4 * sin(dot(turns, vec2(-23.0, 61.0)) - time * 2.1);
}
// Always a little downwind, more in a gust. The random number makes neighbours move apart.
vec2 windPush(vec2 place, float random) {
  return vec2(${WIND.direction.map((value) => value.toFixed(4))}) * (0.35 + 0.65 * gustAt(place, windTime) + 0.25 * sin(windTime * 3.1 + random * 40.0));
}`;

// ----------------------------------------------------------------------------
// Blots: square spots on a flat colour, drawn by the graphics card from a seed. They are only ever shades of the colour under
// them, so one pattern serves every surface. A blot fades once it gets smaller than a pixel of the screen, which stops shimmering.
// ----------------------------------------------------------------------------

/** Shader code that all land materials share. */
const BLOTS_VERTEX = {
  common: 'uniform vec2 originChunk;\nvarying vec3 vPlace;\nflat varying vec3 vFacing;\nflat varying ivec2 vChunk;\nvarying vec3 vAway;',
  begin_vertex: `vPlace = position;
vFacing = abs(normal);
vAway = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
vChunk = ivec2(floor(modelMatrix[3].xz / ${toGlsl(CHUNK.size)} + 0.5) + originChunk);`,
};
export const BLOTS_FRAGMENT = `varying vec3 vPlace;
varying vec3 vAway;
flat varying vec3 vFacing;
flat varying ivec2 vChunk;
// A repeatable random number for a grid square.
uint scramble(uvec2 number, uint kind) {
  uint hash = number.x * 0x27d4eb2du ^ number.y * 0x165667b1u ^ kind + ${BLOT_SEED}u * 0x9e3779b1u;
  hash = (hash ^ hash >> 15u) * 0x85ebca6bu;
  hash = (hash ^ hash >> 13u) * 0xc2b2ae35u;
  return hash ^ hash >> 16u;
}
// size: of one pixel of the pattern, in metres.
vec3 addBlots(vec3 color, vec2 spot, ivec2 chunk, vec2 size, float amount) {
  vec2 onScreen = fwidth(spot) / size;
  float smallest = max(onScreen.x, onScreen.y);
  if (smallest > 4.8) return color; // too far away for even the widest one
  vec2 pixel = floor(spot / size);
  vec2 cell = floor(pixel / 8.0);
  uvec2 number = uvec2(ivec2(cell) + chunk * ivec2(${toGlsl(CHUNK.size / 8)} / size));
  uint hash = scramble(number, uint(size.y * 64.0));
  if (float(hash & 255u) >= amount * 256.0) return color;
  float width = float(1u + min(hash >> 8u & 3u, 2u));
  vec2 place = vec2(hash >> 10u & 7u, hash >> 13u & 7u) * (9.0 - width) / 8.0;
  vec2 inside = pixel - cell * 8.0 - floor(place);
  if (min(inside.x, inside.y) < 0.0 || max(inside.x, inside.y) >= width) return color;
  float share = 1.0 - smoothstep(0.6, 1.6, smallest / width);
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

// ----------------------------------------------------------------------------
// Strata and grooves: rock layers that lie level, and streaks that run straight down. Like blots, they are shades of the
// colour under them and fade once they get smaller than a pixel of the screen. The land says how strong each one is.
// ----------------------------------------------------------------------------

const LAYER_TOPS = STRATA.layers.map((_, i) => STRATA.layers.slice(0, i + 1).reduce((sum, { thickness }) => sum + thickness, 0));
const LAYER_COUNT = STRATA.layers.length;
const ROCK_FRAGMENT = `flat varying vec4 vMarks;
const vec2 LAYERS[${LAYER_COUNT}] = vec2[](${STRATA.layers.map(({ shade }, i) => `vec2(${toGlsl(LAYER_TOPS[i])}, ${toGlsl(shade)})`)});
vec3 addStrata(vec3 color) {
  float height = floor(vPlace.y - (vMarks.z * 2.0 - 1.0) * ${toGlsl(STRATA.drift)}); // blocks of 1 m
  float inside = mod(height, ${toGlsl(LAYER_TOPS[LAYER_COUNT - 1])});
  float onScreen = fwidth(vPlace.y);
  float bottom = 0.0;
  int layer = 0;
  while (layer < ${LAYER_COUNT - 1} && inside >= LAYERS[layer].x) bottom = LAYERS[layer++].x;
  float shade = mix(LAYERS[layer].y, 1.0, smoothstep(6.0, 18.0, onScreen));
  float bed = float(scramble(uvec2(ivec2(floor(height / ${toGlsl(STRATA.beds.height)}), 0)), 7u) & 255u) / 127.5 - 1.0;
  float fine = 1.0 + bed * ${toGlsl(STRATA.beds.amount)};
  if (inside - bottom < ${toGlsl(STRATA.seam.height)}) fine *= ${toGlsl(STRATA.seam.shade)};
  shade *= mix(fine, 1.0, smoothstep(1.0, 3.0, onScreen));
  return color * mix(1.0, shade, vMarks.x);
}
// width and length of one streak, in metres. look: how many there are, and how dark and light they get.
vec3 addGrooves(vec3 color, float width, float len, vec3 look) {
  bool facesEast = vFacing.x > vFacing.z;
  float along = facesEast ? vPlace.z : vPlace.x;
  int column = int(floor(along / width)) + (facesEast ? vChunk.y : vChunk.x) * int(${toGlsl(CHUNK.size)} / width);
  // Every column starts at its own height, so the streaks do not end in a row.
  float start = float(scramble(uvec2(ivec2(column, 0)), uint(width)) & 255u) / 256.0;
  uint hash = scramble(uvec2(ivec2(column, floor(floor(vPlace.y) / len + start))), uint(width) + 64u);
  if (float(hash & 255u) >= look.x * 256.0) return color;
  float share = 1.0 - smoothstep(0.6, 1.6, fwidth(along) / width);
  return color * mix(1.0, (hash >> 8u & 3u) == 0u ? look.z : look.y, share * vMarks.y);
}
vec3 addRock(vec3 color) {
  if (vMarks.x > 0.01) color = addStrata(color);
  if (vMarks.y > 0.01) {
    ${GROOVES.map(({ width, length, amount, dark, light }) => `color = addGrooves(color, ${toGlsl(width)}, ${toGlsl(length)}, vec3(${[amount, dark, light].map(toGlsl)}));`).join('\n    ')}
  }
  return min(color, vec3(1.0));
}`;

// ----------------------------------------------------------------------------
// Grass far away: pointed blades drawn on the ground, taking over where the real ones end (see grass.js).
// They point away from the camera, because on flat land that is up on the screen. The further away, the bigger they are drawn,
// so they stay a few pixels wide up to the horizon. They sway in a few pictures per second, like an animated texture.
// ----------------------------------------------------------------------------

/** Width of a screen pixel, in metres per metre of distance. */
const PIXEL_ANGLE = (2 * Math.tan((VIEW.fov * Math.PI) / 360) * SCREEN.widestPixel) / SCREEN.height;

/** Where the green land ends. greenShare is the same sum as in proceduralGenerator.js, but for every pixel. */
const BORDER_FRAGMENT = `varying float vDry;
flat varying float vDryCorner;
float metresGreen(float dry) { return (0.5 - dry) * ${toGlsl(GREEN.reach * 2)}; }
float greenShare(float metres) { return smoothstep(${toGlsl(GREEN.soft[0])}, ${toGlsl(GREEN.soft[1])}, metres); }
// Sand bleeds into the green land in square patches: every patch lies nearer to the desert than it really is, each by its own amount.
float bleedAt() {
  float metres = metresGreen(vDry);
  if (metres <= 0.0) return -99.0; // or a thin green line would show along the border
  if (metres > ${toGlsl(GREEN.fade + GREEN.soft[1] + 20)}) return metres;
  float pull = 0.0;
  float onScreen = max(fwidth(vPlace.x), fwidth(vPlace.z));
  ${GREEN.bleed.map(({ size, share }, i) => `pull += ${toGlsl(share)} * mix(float(scramble(uvec2(ivec2(floor(vPlace.xz / ${toGlsl(size)})) + vChunk * ${CHUNK.size / size}), ${400 + i}u) & 255u) / 255.0, 0.5, smoothstep(0.7, 2.0, onScreen / ${toGlsl(size)}));`).join('\n  ')}
  return metres - clamp((pull - 0.5) * ${toGlsl(GREEN.contrast)} + 0.5, 0.0, 1.0) * ${toGlsl(GREEN.fade)};
}
// A triangle has the colour of its corner. This adds what each pixel differs from that.
float bled = 0.0; // metres to the desert at this pixel, patches included
vec3 addBorder(vec3 color) {
  bled = bleedAt();
  if (vDry < 0.004 && vDryCorner < 0.004) return color;
  return max(vec3(0.0), color + vec3(${toLinear(GREEN.colors.field).map((channel, c) => toGlsl(channel - toLinear(GREEN.colors.desert)[c]))}) * (greenShare(bled) - greenShare(metresGreen(vDryCorner))));
}`;

/** drawGrass: waving blades on the ground, for everything too far away for real ones. Needs DITHER_CODE and BLOTS_FRAGMENT. */
export const DRAWN_GRASS = `${WIND_CODE}
vec3 drawGrass(vec3 color, float thick) {
  float away = length(vAway);
  // Dithered as well: each pixel is either ground between real blades or drawn grass, never a mix.
  float share = ditherAt() < smoothstep(${toGlsl(GRASS.pattern[0])}, ${toGlsl(GRASS.pattern[1])}, away) ? 1.0 : 0.0;
  float slant = max(fwidth(vPlace.x), fwidth(vPlace.z)) * 3.0;
  color *= mix(1.0, ${toGlsl(GRASS.groundShade)}, thick * (1.0 - share)); // the ground between real blades
  if (share < 0.01) return color;

  // Blades double in size with distance. Squares of land switch one by one, so no line shows where that happens.
  float level = max(0.0, log2(away * ${((PIXEL_ANGLE * 2.4) / 0.5).toFixed(6)}));
  float block = 4.0 * exp2(floor(level));
  uint choice = scramble(uvec2(ivec2(floor(vPlace.xz / block)) + vChunk * ivec2(${toGlsl(CHUNK.size)} / block)), 90u);
  float size = 0.5 * exp2(floor(level) + (fract(level) * 256.0 > float(choice & 255u) ? 1.0 : 0.0));
  // Each square follows x or z, whichever points further away from the camera.
  vec2 far = abs(vAway.xz);
  bool alongX = smoothstep(0.35, 0.65, far.x / (far.x + far.y)) * 256.0 > float(choice >> 8u & 255u);
  float along = alongX ? vPlace.x * sign(vAway.x) : vPlace.z * sign(vAway.z);
  float beside = alongX ? vPlace.z : vPlace.x;
  // Long enough to be a few pixels high, although the ground is seen at a very low angle.
  float len = size * 4.0 * exp2(ceil(log2(max(1.0, slant / (size * 4.0)))));

  float time = floor(windTime * ${toGlsl(GRASS.frames)}) / ${toGlsl(GRASS.frames)};
  float push = gustAt(vPlace.xz, time);
  float y = along / len + float(scramble(uvec2(ivec2(int(floor(beside / size)), alongX ? 1 : 0)), 91u) & 255u) / 256.0;
  float up = fract(y);
  float x = beside / size + up * up * push * 0.5; // the tips bend, the feet stay
  // Every blade has its own place, width and brightness, or they would stand in rows.
  uint hash = scramble(uvec2(ivec2(floor(x), floor(y))), alongX ? 120u : 150u);
  float middle = abs(fract(x) - 0.3 - 0.4 * float(hash & 15u) / 15.0) * 2.0;
  float light = float(hash >> 4u & 15u) / 15.0;
  float shade = middle < (1.0 - up) * (0.55 + 0.45 * light) ? ${toGlsl(GRASS.brightness)} * (0.88 + 0.2 * light + 0.16 * up) : ${toGlsl(GRASS.groundShade + 0.08)};
  float strength = mix(1.0, 0.45, smoothstep(150.0, 2500.0, away)); // calmer near the horizon
  shade = mix(1.0, shade, strength) * (1.0 + 0.07 * push); // and gusts roll over the whole field
  return color * mix(1.0, shade, thick * share);
}`;
const GRASS_FRAGMENT = `${DRAWN_GRASS}
vec3 addGrass(vec3 color) {
  float thick = vMarks.w * greenShare(bled - 4.0);
  return thick < 0.02 ? color : drawGrass(color, thick);
}`;

// ----------------------------------------------------------------------------
// Fading: while detail changes, old and new land are both drawn. A dither pattern on the screen gives each pixel to one of
// them. All land shares one progress, so every pixel shows either the old world or the new one and no gap can open.
// ----------------------------------------------------------------------------

/** 0 = only the old land shows, 1 = only the new. */
export const fadeProgress = { value: 1 };
export const FADE = { steady: 0, entering: 1, leaving: 2 };

/** Metres that the river stands above its usual level. */
export const floodRise = { value: 0 };

/** Ground that the river wets: darker up to a ragged edge, and hidden by the water the deeper it lies. */
const WET_FRAGMENT = `uniform float floodRise;
${WATERLINE_CODE}
varying float vWet;
vec3 addWet(vec3 color) {
  if (vWet < 0.004) return color;
  float above = ${toGlsl(SHORE.dry)} - vWet * ${toGlsl(SHORE.range)} - floodRise;
  float exact = above;
  if (above > 0.0 && fwidth(vPlace.x) < 0.5) {
    ivec2 square = ivec2(floor(vPlace.xz * 2.0)) + vChunk * ${CHUNK.size * 2};
    above = max(0.0, above + (float(scramble(uvec2(square), 300u) & 255u) / 255.0 - 0.5) * 0.45);
  }
  float dry = floor(smoothstep(0.1, 1.3, above) * 5.0 + 0.5) / 5.0;
  color *= mix(vec3(${WATER.damp.map(toGlsl)}), vec3(1.0), dry);
  return addWaterline(mix(vec3(${toLinear(WATER.deep.color).map(toGlsl)}), color, exp(min(above, 0.0) * ${toGlsl(WATER.deep.fade)})), exact);
}`;

const FADE_COMMON = `uniform float fadeProgress;
uniform int fadeRole;
${DITHER_CODE}`;
const FADE_FRAGMENT = `if (fadeRole != 0) {
  bool showsNew = ditherAt() < fadeProgress;
  if (showsNew != (fadeRole == 1)) discard;
}`;

// ----------------------------------------------------------------------------
// Water: ripples that drift down the river. Two copies of the pattern take turns, each moving a little way and starting over
// while the other one shows. So it follows every bend and is never torn apart. The water mirrors the sky, the sun, plants and people.
// ----------------------------------------------------------------------------

const RIPPLE_TIME = 4; // seconds that one copy drifts

const WATER_FRAGMENT = `uniform vec3 haze;
uniform float windTime;
varying vec2 vFlow;
flat varying float vWater;
${REFLECTED_COLORS}
// How steep a field of soft random bumps is, as x and z.
vec2 rippleSlope(vec2 place, float size) {
  vec2 spot = place / size;
  ivec2 cell = ivec2(floor(spot)) + vChunk * int(${toGlsl(CHUNK.size)} / size);
  vec2 t = fract(spot);
  vec4 bumps;
  for (int i = 0; i < 4; i++) bumps[i] = float(scramble(uvec2(cell + ivec2(i & 1, i >> 1)), 200u) & 255u) / 255.0;
  vec2 ease = t * t * (3.0 - 2.0 * t);
  return 6.0 * t * (1.0 - t) * vec2(mix(bumps.y - bumps.x, bumps.w - bumps.z, ease.y), mix(bumps.z - bumps.x, bumps.w - bumps.y, ease.x));
}
float waterCover = 1.0; // how much it hides of what lies under it
vec3 addWater(vec3 color) {
  float away = length(vAway);
  // The water is drawn in squares that each have one colour. They grow with distance, and are longer away from the camera,
  // because the river is seen at a low angle: on the screen they always stay a few pixels wide and high.
  float wide = ${toGlsl(WATER.block)} * exp2(floor(max(0.0, log2(away * ${((PIXEL_ANGLE * WATER.blockPixels[0]) / WATER.block).toFixed(6)}))));
  float deep = max(wide, ${toGlsl(WATER.block)} * exp2(ceil(log2(max(fwidth(vPlace.x), fwidth(vPlace.z)) * ${(WATER.blockPixels[1] / WATER.block).toFixed(4)}))));
  vec2 block = abs(vAway.x) > abs(vAway.z) ? vec2(deep, wide) : vec2(wide, deep);
  vec2 middle = (floor(vPlace.xz / block) + 0.5) * block;
  vec3 seenAway = vAway;
  seenAway.xz += middle - vPlace.xz;
  float time = floor(windTime * ${toGlsl(WATER.frames)}) / ${toGlsl(WATER.frames * RIPPLE_TIME)};
  // Ripples grow with distance, like the grass, or they would only flicker there.
  float grow = exp2(floor(max(0.0, log2(away * ${(PIXEL_ANGLE * 5).toFixed(6)}))));
  vec2 slope = vec2(0.0);
  for (int copy = 0; copy < 2; copy++) {
    float phase = fract(time + 0.5 * float(copy));
    vec2 place = middle - vFlow * ${toGlsl(WATER.speed * RIPPLE_TIME)} * (phase - 0.5) * min(grow, 4.0);
    place += float(copy) * 16.0 * grow;
    float share = 1.0 - abs(2.0 * phase - 1.0);
    ${WATER.ripples.map(({ size, height }) => `slope += share * ${toGlsl(height)} * rippleSlope(place, ${toGlsl(size)} * grow);`).join('\n    ')}
  }
  slope = floor(slope * ${toGlsl(WATER.shades)} + 0.5) / ${toGlsl(WATER.shades)} / (1.0 + away / 500.0);
  vec3 normal = normalize(vec3(-slope.x, 3.0, -slope.y));
  vec3 view = normalize(seenAway);
  vec3 ray = reflect(view, normal);
  ray.y = max(ray.y, 0.01);
  vec3 seen = min(skyWithSun(normalize(ray), haze), vec3(1.0));
  float bright = dot(seen, vec3(0.3, 0.6, 0.1));
  seen = mix(seen, ${`vec3(${toLinear(WATER.tint.color).map(toGlsl)})`} * bright * 2.4, ${toGlsl(WATER.tint.share)} * (1.0 - smoothstep(0.75, 0.95, bright))); // but the sun stays bright
  if (away < 160.0) {
    int hit = hitCaster(vAway + cameraPosition, normalize(ray), 0, casterCount);
    if (hit >= 0) seen = CASTER_COLORS[hit] * min(1.0, 0.12 + 1.6 * dot(skyColor, vec3(0.33)));
  }
  float low = 1.0 - clamp(-dot(view, normal), 0.0, 1.0);
  waterCover = mix(${toGlsl(WATER.clear[0])}, ${toGlsl(WATER.clear[1])}, low * low);
  color *= 1.0 + 0.9 * dot(normal.xz, SUN.xz); // the sunny side of each ripple
  return mix(color, seen, 0.05 + ${toGlsl(WATER.reflection)} * low * low * low);
}`;

/** BACK: the depth of what lies behind everything else. */
const BACK_CODE = `#ifdef USE_REVERSED_DEPTH_BUFFER
const float BACK = 0.0000001;
#else
const float BACK = 0.999999;
#endif`;

/** Shader code of everything that shadows fall on. The spot is in the world's own metres. */
export const SHADOW_FRAGMENT = `${SKY_CODE}\n${RAY_CODE}`;
export const ADD_SHADOW = 'gl_FragColor.rgb *= shadowAt(vAway + cameraPosition);';

/**
 * Ground: one colour per triangle, with rock layers, grooves and blots. Under a shape, the ground is pushed to the very back of the scene:
 * the shape always shows, and if it misses a pixel, that pixel is ground instead of a gap.

 * @param {number} role one of FADE */
export const createGroundMaterial = (role) =>
  makeSolid(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground', {
    uniforms: { originChunk, fadeProgress, windTime, floodRise, ...casterUniforms, fadeRole: { value: role } },
    vertex: {
      common: `${BLOTS_VERTEX.common}\nattribute float inside;\nattribute float wet;\nvarying float vWet;\nattribute float dry;\nvarying float vDry;\nflat varying float vDryCorner;\nattribute vec4 marks;\nvarying float vInside;\nflat varying vec4 vMarks;`,
      begin_vertex: `${BLOTS_VERTEX.begin_vertex}\nvInside = inside;\nvWet = wet;\nvDry = dry;\nvDryCorner = dry;\nvMarks = marks;`,
    },
    fragment: {
      common: `${BACK_CODE}\n${FADE_COMMON}\n${BLOTS_FRAGMENT}\n${ROCK_FRAGMENT}\n${BORDER_FRAGMENT}\n${GRASS_FRAGMENT}\n${WET_FRAGMENT}\n${SHADOW_FRAGMENT}\n${LAMP_CODE}\nvarying float vInside;`,
      opaque_fragment: `${ADD_SHADOW}\ngl_FragColor.rgb += diffuseColor.rgb * streetLight(vAway + cameraPosition, vec3(0.0, 1.0, 0.0));`,
      color_fragment: 'diffuseColor.rgb = addWet(addGrass(addAllBlots(addRock(addBorder(diffuseColor.rgb)), 1.0)));',
      clipping_planes_fragment: `${FADE_FRAGMENT}\ngl_FragDepth = vInside > ${SHAPE.rimOverlap.toFixed(2)} ? BACK : gl_FragCoord.z;`,
    },
  });

const WATER_SURFACE = SURFACES.findIndex(({ name }) => name === 'water');

/** Shapes: strips that each have one of the SURFACES. @param {number} role one of FADE */
export const createShapeMaterial = (role) => createStripMaterial(role, false);
/** Sheets of water, which the bed shows through. Where a sheet lies over itself in a bend, only one layer is drawn. @param {number} role one of FADE */
export const createWaterMaterial = (role) => createStripMaterial(role, true);

/** @param {number} role one of FADE @param {boolean} isClear */
const createStripMaterial = (role, isClear) =>
  makeSolid(new THREE.MeshLambertMaterial(isClear ? { transparent: true, depthFunc: THREE.LessDepth } : {}), isClear ? 'water' : 'shape', {
    solid: ['normal'], // fog stays smooth: shape triangles can be wide enough for steps to show
    uniforms: { originChunk, fadeProgress, windTime, floodRise, haze, ...casterUniforms, fadeRole: { value: role } },
    vertex: {
      common: `${BLOTS_VERTEX.common}
uniform float floodRise;
attribute float surface;
attribute vec2 flow;
varying vec2 vFlow;
flat varying float vWater;
flat varying vec4 vSurface;
const vec4 SURFACES[${SURFACES.length}] = vec4[](${SURFACES.map(({ color, stretch }) => `vec4(${[...toLinear(color), stretch].map(toGlsl)})`)});`,
      begin_vertex: `${BLOTS_VERTEX.begin_vertex}\nvSurface = SURFACES[int(surface)];\nvFlow = flow;\nvWater = float(int(surface) == ${WATER_SURFACE});${isClear ? '\ntransformed.y += floodRise;' : ''}`,
      // Same place on screen, slightly nearer, so rough distant ground never pokes through.
      ...(!isClear && { project_vertex: `gl_Position = projectionMatrix * vec4(mvPosition.xyz * ${(1 - SHAPE.depthPull).toFixed(4)}, 1.0);` }),
    },
    fragment: {
      common: `${FADE_COMMON}\n${BLOTS_FRAGMENT}\n${SHADOW_FRAGMENT}\n${WATER_FRAGMENT}\nflat varying vec4 vSurface;`,
      opaque_fragment: `if (vWater > 0.5) gl_FragColor.rgb = addWater(gl_FragColor.rgb);\n${ADD_SHADOW}${isClear ? '\ngl_FragColor.a = waterCover;' : ''}`,
      clipping_planes_fragment: FADE_FRAGMENT,
      color_fragment: 'diffuseColor.rgb *= addAllBlots(vSurface.rgb, vSurface.a);',
    },
  });
