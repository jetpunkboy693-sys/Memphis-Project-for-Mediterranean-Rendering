// Ground cover: blades of grass, and rocks. scatter.js spreads them near the camera.
// Further away the ground itself draws waving grass (addGrass in renderer.js).
import * as THREE from 'three';
import { GRASS, ROCKS, WIND } from './config.js';
import { casterUniforms, RAY_CODE, SKY_CODE, SUN_DIRECTION } from './light.js';
import { makeSolid, toGlsl, WIND_CODE, windTime } from './renderer.js';
import { buildBlade, CUBE, CUBE_CODE } from './shapes.js';
import { toLinear } from './shorthands.js';

/** @typedef {import('./scatter.js').Kind} Kind */

// ============================================================================
// GRASS
// ============================================================================

/** Where blades start to grow or shrink with distance, for a blade that is `away` metres from the camera. @param {'near' | 'mid'} name @param {number} radius */
const sizeCode = (name, radius) => {
  // Blades shrink into the ground at the edge of their area. The wide ones also do that near the camera, where the fine ones stand.
  const from = name === 'near' ? '1.0' : `smoothstep(${toGlsl(GRASS.near.radius - GRASS.overlap)}, ${toGlsl(GRASS.near.radius)}, away)`;
  return `(0.65 + 0.7 * place.w) * ${from} * (1.0 - smoothstep(${toGlsl(radius - GRASS.overlap)}, ${toGlsl(radius)}, away))`;
};

/** The shadow of one blade: a single dark triangle on the ground, pointing away from the sun. It sways along with its blade.
 * @param {'near' | 'mid'} name */
function createGrassShadow(name) {
  const { radius, width, height } = GRASS[name];
  const { light, reach } = GRASS.shadow;
  const slant = [-SUN_DIRECTION.x / SUN_DIRECTION.y, -SUN_DIRECTION.z / SUN_DIRECTION.y].map(toGlsl); // metres of shadow per metre of height
  const material = makeSolid(new THREE.MeshLambertMaterial(), `grass shadow ${name}`, {
    uniforms: { windTime },
    vertex: {
      common: `${WIND_CODE}\nattribute vec4 place;\nattribute vec4 tint;\nflat varying vec3 vTint;`,
      begin_vertex: `float away = distance(cameraPosition.xz, (modelMatrix * vec4(place.xyz, 1.0)).xz);
float size = ${sizeCode(name, Math.min(radius, reach))};
vec2 far = (vec2(${slant}) * ${toGlsl(height)} + windPush(place.xz, place.w) * ${toGlsl(WIND.sway)}) * size;
vec2 side = normalize(vec2(-far.y, far.x) + vec2(0.00001, 0.0)) * ${toGlsl(width / 2)} * min(1.0, size * 1.5);
transformed = place.xyz + vec3(0.0, 0.06, 0.0);
transformed.xz += side * position.x + far * position.y;
vTint = tint.rgb * ${toGlsl(GRASS.groundShade * light)};`,
    },
    fragment: { common: 'flat varying vec3 vTint;', color_fragment: 'diffuseColor.rgb *= vTint;' },
  });
  return { shape: buildBlade(1, 2, 1), material };
}

/** @param {'near' | 'mid'} name @param {number} most @returns {Kind} */
function createGrassKind(name, most) {
  const { radius, parts, width, height, density } = GRASS[name];
  const material = makeSolid(new THREE.MeshLambertMaterial(), `grass ${name}`, {
    uniforms: { windTime, ...casterUniforms },
    vertex: {
      common: `${WIND_CODE}
attribute vec4 place; // where it stands, and a random number from 0 to 1
attribute vec4 tint;
varying vec3 vTint;
flat varying vec3 vRoot;`,
      begin_vertex: `vec2 toEye = cameraPosition.xz - (modelMatrix * vec4(place.xyz, 1.0)).xz;
float away = length(toEye);
vRoot = (modelMatrix * vec4(place.xyz, 1.0)).xyz;
float size = ${sizeCode(name, radius)};
// Turned towards the camera, give or take 50 degrees, so no blade is ever seen from its thin side.
float turn = (fract(place.w * 37.0) - 0.5) * 1.75;
vec2 facing = normalize(toEye + vec2(0.001, 0.0));
vec2 side = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vec2(facing.y, -facing.x);
float up = position.y / ${toGlsl(height)};
vec2 lean = side * (fract(place.w * 91.0) - 0.5) * 0.35 + windPush(place.xz, place.w) * ${toGlsl(WIND.sway)};
transformed = place.xyz + vec3(side.x, 0.0, side.y) * position.x * min(1.0, size * 1.5) + vec3(0.0, position.y * size, 0.0);
transformed.xz += lean * up * up * size;
vTint = tint.rgb * ${toGlsl(GRASS.brightness)} * (0.76 + up * (0.42 + 0.2 * fract(place.w * 53.0)));`,
    },
    fragment: { common: `varying vec3 vTint;\nflat varying vec3 vRoot;\n${SKY_CODE}\n${RAY_CODE}`, opaque_fragment: 'gl_FragColor.rgb *= shadowAt(vRoot);', color_fragment: 'diffuseColor.rgb *= min(vTint, vec3(1.0));' },
  });
  return {
    shape: buildBlade(parts, width, height),
    material,
    shadow: createGrassShadow(name),
    most,
    radius,
    nearest: name === 'near' ? 0 : GRASS.near.radius - GRASS.overlap,
    highestEye: GRASS.highestEye,
    sink: 0.03,
    density: ({ tile, own }) => density * (tile.mesh.geometry.attributes.marks.array[own * 4 + 3] / 255),
  };
}

// ============================================================================
// ROCKS
// ============================================================================

/** @returns {Kind} */
function createRockKind() {
  const { radius, density, size, most, grey, brown } = ROCKS;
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
  return { shape: CUBE, material, most, radius, nearest: 0, highestEye: radius * 0.7, sink: 0, density: () => density };
}

/** Everything that lies or grows on the ground near the camera. */
export const createGroundCover = () => [createGrassKind('near', 26000), createGrassKind('mid', 34000), createRockKind()];
