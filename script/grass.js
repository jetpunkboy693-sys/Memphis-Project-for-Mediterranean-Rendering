// Ground cover: blades of grass, and rocks. scatter.js spreads them near the camera.
// Further away the ground itself draws waving grass (addGrass in renderer.js).
import * as THREE from 'three';
import { GRASS, ROCKS, WIND } from './config.js';
import { casterUniforms, lightUniforms, RAY_CODE, SKY_CODE } from './light.js';
import { DITHER_CODE, makeSolid, toGlsl, WIND_CODE, windTime } from './renderer.js';
import { aboveWater } from './proceduralGenerator.js';
import { buildBlade, CUBE, CUBE_CODE } from './shapes.js';
import { clamp, lerp, toLinear } from './shorthands.js';

/** @typedef {import('./scatter.js').Kind} Kind */

// ============================================================================
// GRASS
// ============================================================================

/** Every blade has its own distances to come and go, so grass thins out bit by bit. The same sum as in showCode. @param {'near' | 'mid'} name */
const createRange = (name) => (/** @type {number} */ value) => {
  const share = (value * 61) % 1;
  const { from, to } = GRASS[name];
  return [lerp(from[0], from[1], share), lerp(to[0], to[1], share)];
};

/** How much of a blade shows, 0-1. Its pixels are dithered by that. @param {'near' | 'mid'} name @param {number} [reach] nothing shows further off */
const showCode = (name, reach = Infinity) => {
  const { from, to } = GRASS[name];
  const ends = `mix(${toGlsl(Math.min(to[0], reach - GRASS.fade))}, ${toGlsl(Math.min(to[1], reach))}, fract(place.w * 61.0))`;
  const starts = from[1] ? ` * clamp((away - mix(${toGlsl(from[0])}, ${toGlsl(from[1])}, fract(place.w * 61.0))) / ${toGlsl(GRASS.fade)}, 0.0, 1.0)` : '';
  return `clamp((${ends} - away) / ${toGlsl(GRASS.fade)}, 0.0, 1.0)${starts}`;
};
const DITHER_AWAY = 'if (ditherAt() >= vShow) discard;';

/** Width of a blade as a share of its full one. Wide blades near the camera are thin, so they do not stand out between the fine ones. @param {'near' | 'mid'} name */
const widthCode = (name) => (name === 'near' ? '1.0' : `mix(${toGlsl((GRASS.near.width * 1.5) / GRASS.mid.width)}, 1.0, smoothstep(${GRASS.widen.map(toGlsl)}, away))`);

/** The shadow of one blade: a single dark triangle on the ground, pointing away from the sun. It sways along with its blade.
 * @param {'near' | 'mid'} name */
function createGrassShadow(name) {
  const { width, height } = GRASS[name];
  const { light, reach } = GRASS.shadow;
  const material = makeSolid(new THREE.MeshLambertMaterial(), `grass shadow ${name}`, {
    uniforms: { windTime, ...lightUniforms },
    vertex: {
      common: `${WIND_CODE}\nuniform vec3 SUN;\nuniform float shadowPower;\nattribute vec4 place;\nattribute vec4 tint;\nflat varying vec3 vTint;\nflat varying float vShow;`,
      begin_vertex: `float away = distance(cameraPosition.xz, (modelMatrix * vec4(place.xyz, 1.0)).xz);
vShow = ${showCode(name, reach)};
float size = vShow > 0.0 ? 0.65 + 0.7 * place.w : 0.0;
vec2 far = (-SUN.xz / SUN.y * ${toGlsl(height)} + windPush(place.xz, place.w) * ${toGlsl(WIND.sway)}) * size;
vec2 side = normalize(vec2(-far.y, far.x) + vec2(0.00001, 0.0)) * ${toGlsl(width / 2)} * ${widthCode(name)};
transformed = place.xyz + vec3(0.0, 0.06, 0.0);
transformed.xz += side * position.x + far * position.y;
vTint = tint.rgb * ${toGlsl(GRASS.groundShade)} * mix(1.0, ${toGlsl(light)}, shadowPower);`,
    },
    fragment: { common: `${DITHER_CODE}\nflat varying vec3 vTint;\nflat varying float vShow;`, color_fragment: `${DITHER_AWAY}\ndiffuseColor.rgb *= vTint;` },
  });
  return { shape: buildBlade(1, 2, 1), material };
}

/** @param {'near' | 'mid'} name @param {number} most @returns {Kind} */
function createGrassKind(name, most) {
  const { from, to, parts, width, height, density } = GRASS[name];
  const material = makeSolid(new THREE.MeshLambertMaterial(), `grass ${name}`, {
    uniforms: { windTime, ...casterUniforms },
    vertex: {
      common: `${WIND_CODE}
attribute vec4 place; // where it stands, and a random number from 0 to 1
attribute vec4 tint;
varying vec3 vTint;
flat varying float vShow;
flat varying vec3 vRoot;`,
      begin_vertex: `vec2 toEye = cameraPosition.xz - (modelMatrix * vec4(place.xyz, 1.0)).xz;
float away = length(toEye);
vRoot = (modelMatrix * vec4(place.xyz, 1.0)).xyz;
vShow = ${showCode(name)};
float size = vShow > 0.0 ? 0.65 + 0.7 * place.w : 0.0;
// Turned towards the camera, give or take 50 degrees, so no blade is ever seen from its thin side.
float turn = (fract(place.w * 37.0) - 0.5) * 1.75;
vec2 facing = normalize(toEye + vec2(0.001, 0.0));
vec2 side = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vec2(facing.y, -facing.x);
float up = position.y / ${toGlsl(height)};
vec2 lean = side * (fract(place.w * 91.0) - 0.5) * 0.35 + windPush(place.xz, place.w) * ${toGlsl(WIND.sway)};
transformed = place.xyz + vec3(side.x, 0.0, side.y) * position.x * ${widthCode(name)} + vec3(0.0, position.y * size, 0.0);
transformed.xz += lean * up * up * size;
vTint = tint.rgb * ${toGlsl(GRASS.brightness)} * (0.76 + up * (0.42 + 0.2 * fract(place.w * 53.0)));`,
    },
    fragment: { common: `${DITHER_CODE}\nvarying vec3 vTint;\nflat varying float vShow;\nflat varying vec3 vRoot;\n${SKY_CODE}\n${RAY_CODE}`, opaque_fragment: 'gl_FragColor.rgb *= shadowAt(vRoot);', color_fragment: `${DITHER_AWAY}\ndiffuseColor.rgb *= min(vTint, vec3(1.0));` },
  });
  return {
    shape: buildBlade(parts, width, height),
    material,
    shadow: createGrassShadow(name),
    most,
    radius: to[1],
    nearest: from[0],
    isGreen: true,
    range: createRange(name),
    shadowReach: GRASS.shadow.reach,
    highestEye: GRASS.highestEye,
    sink: 0.03,
    perMetre: density * 0.9,
    density: ({ tile, own }) => density * (tile.mesh.geometry.attributes.marks.array[own * 4 + 3] / 255),
  };
}

// ============================================================================
// ROCKS
// ============================================================================

/** @returns {Kind} */
function createRockKind() {
  const { radius, density, onBanks, size, most, grey, brown } = ROCKS;
  const color = (/** @type {number[]} */ value) => `vec3(${toLinear(value).map(toGlsl)})`;
  const material = makeSolid(new THREE.MeshLambertMaterial(), 'rock', {
    vertex: {
      common: `${CUBE_CODE}
attribute vec4 place;
attribute vec4 tint; // colour of the ground, and how much grass grows on it
flat varying vec3 vTint;`,
      beginnormal_vertex: `vec3 rockEye = cameraPosition - (modelMatrix * vec4(place.xyz, 1.0)).xyz;
// Every rock has its own turn and lies a bit tilted.
vec3 turns = vec3((fract(place.w * 17.0) - 0.5) * 0.9, place.w * 40.0, (fract(place.w * 23.0) - 0.5) * 0.9);
vec3 c = cos(turns);
vec3 s = sin(turns);
mat3 rockTurn = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y) * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x) * mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
vec3 corner = position;
faceCube(rockEye * rockTurn, corner, objectNormal);
objectNormal = rockTurn * objectNormal;`,
      begin_vertex: `// Most are small, and a few are proper stones.
float big = fract(place.w * 71.0);
float size = mix(${toGlsl(size[0])}, ${toGlsl(size[1])}, big * big * big) * (1.0 - smoothstep(${toGlsl(radius * 0.75)}, ${toGlsl(radius)}, length(rockEye)));
vec3 stretch = vec3(1.0, 0.55 + 0.3 * fract(place.w * 31.0), 0.65 + 0.35 * fract(place.w * 13.0));
transformed = place.xyz + rockTurn * (corner * stretch) * size + vec3(0.0, size * 0.25, 0.0);
// Grey to brown, one by one. On bare land they take on some of the ground's own colour: sandy in the desert, reddish at the cliffs.
vec3 stone = mix(${color(grey)}, ${color(brown)}, fract(place.w * 29.0));
vTint = mix(stone, tint.rgb * 0.72, 0.6 * (1.0 - tint.a)) * (0.8 + 0.4 * fract(place.w * 53.0));`,
    },
    fragment: { common: 'flat varying vec3 vTint;', color_fragment: 'diffuseColor.rgb *= min(vTint, vec3(1.0));' },
  });
  return {
    shape: CUBE, material, most, radius, nearest: 0, highestEye: radius * 0.7, sink: 0,
    // The river leaves many more of them on its wet banks and in the shallows.
    density({ tile, own }) {
      const above = aboveWater(tile.mesh.geometry.attributes.wet?.array[own] ?? 0);
      return density + (onBanks - density) * clamp(1 - Math.abs(above - 0.1) / 1.6, 0, 1);
    },
  };
}

/** Everything that lies or grows on the ground near the camera. */
export const createGroundCover = () => [createGrassKind('near', 26000), createGrassKind('mid', 34000), createRockKind()];
