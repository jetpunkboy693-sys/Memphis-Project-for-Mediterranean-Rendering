// Ground cover: blades of grass, and pebbles. scatter.js spreads them near the camera.
// Further away the ground itself draws waving grass (addGrass in renderer.js).
import * as THREE from 'three';
import { GRASS, PEBBLES, WIND } from './config.js';
import { casterUniforms, RAY_CODE, SKY_CODE } from './light.js';
import { makeSolid, toGlsl, WIND_CODE, windTime } from './renderer.js';

/** @typedef {import('./scatter.js').Kind} Kind */

// ============================================================================
// GRASS
// ============================================================================

/** Outline of one blade as x (-1 to 1) and y (0 to 1), as separate triangles. Seen from the front, they run counter-clockwise. */
const BLADES = {
  near: [[-1, 0], [1, 0], [0.72, 0.5], [-1, 0], [0.72, 0.5], [-0.72, 0.5], [-0.72, 0.5], [0.72, 0.5], [0, 1]], // tapered
  mid: [[-1, 0], [1, 0], [0, 1]],
};

/** @param {'near' | 'mid'} name @param {number} most @returns {Kind} */
function createGrassKind(name, most) {
  const { radius, width, height, density } = GRASS[name];
  // Blades shrink into the ground at the edge of their area. The wide ones also do that near the camera, where the fine ones stand.
  const from = name === 'near' ? '1.0' : `smoothstep(${toGlsl(GRASS.near.radius - GRASS.overlap)}, ${toGlsl(GRASS.near.radius)}, away)`;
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
float size = (0.65 + 0.7 * place.w) * ${from} * (1.0 - smoothstep(${toGlsl(radius - GRASS.overlap)}, ${toGlsl(radius)}, away));
// Turned towards the camera, give or take 50 degrees, so no blade is ever seen from its thin side.
float turn = (fract(place.w * 37.0) - 0.5) * 1.75;
vec2 facing = normalize(toEye + vec2(0.001, 0.0));
vec2 side = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vec2(facing.y, -facing.x);
float up = position.y / ${toGlsl(height)};
vec2 lean = side * (fract(place.w * 91.0) - 0.5) * 0.35 + windPush(place.xz, place.w) * ${toGlsl(WIND.sway)};
transformed = place.xyz + vec3(side.x, 0.0, side.y) * position.x * min(1.0, size * 1.5) + vec3(0.0, position.y * size, 0.0);
transformed.xz += lean * up * up * size;
vTint = tint.rgb * (0.76 + up * (0.42 + 0.2 * fract(place.w * 53.0)));`,
    },
    fragment: { common: `varying vec3 vTint;\nflat varying vec3 vRoot;\n${SKY_CODE}\n${RAY_CODE}`, opaque_fragment: 'gl_FragColor.rgb *= shadowAt(vRoot);', color_fragment: 'diffuseColor.rgb *= min(vTint, vec3(1.0));' },
  });
  return {
    shape: {
      positions: BLADES[name].flatMap(([x, y]) => [(x * width) / 2, y * height, 0]),
      normals: BLADES[name].flatMap(() => [0, 1, 0]), // lit like the ground it stands on
    },
    material,
    most,
    radius,
    nearest: name === 'near' ? 0 : GRASS.near.radius - GRASS.overlap,
    highestEye: GRASS.highestEye,
    sink: 0.03,
    density: ({ tile, own }) => density * (tile.mesh.geometry.attributes.marks.array[own * 4 + 3] / 255),
  };
}

// ============================================================================
// PEBBLES
// ============================================================================

/** A squashed, uneven lump of 8 triangles. The graphics card turns and stretches it for each pebble. */
function buildPebble() {
  const [top, bottom] = [[0.1, 0.62, -0.06], [0, -0.3, 0]];
  const ring = [[1, 0.1, 0.1], [0.12, 0.16, -0.78], [-0.92, 0.04, -0.16], [-0.1, 0.12, 0.86]];
  /** @type {number[]} */
  const positions = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 4];
    positions.push(...a, ...b, ...top, ...b, ...a, ...bottom);
  });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return { positions, normals: [...geometry.attributes.normal.array] };
}

/** @returns {Kind} */
function createPebbleKind() {
  const { radius, density, onGrass, size, most } = PEBBLES;
  const turned = `float pebbleTurn = place.w * 40.0;
mat2 pebbleSpin = mat2(cos(pebbleTurn), sin(pebbleTurn), -sin(pebbleTurn), cos(pebbleTurn));`;
  const material = makeSolid(new THREE.MeshLambertMaterial(), 'pebble', {
    vertex: {
      common: 'attribute vec4 place;\nattribute vec4 tint;\nflat varying vec3 vTint;',
      beginnormal_vertex: `${turned}\nobjectNormal.xz = pebbleSpin * objectNormal.xz;`,
      begin_vertex: `float away = distance(cameraPosition.xz, (modelMatrix * vec4(place.xyz, 1.0)).xz);
// Most are small, and a few are proper stones.
float big = fract(place.w * 71.0);
float size = mix(${toGlsl(size[0])}, ${toGlsl(size[1])}, big * big * big * big) * (1.0 - smoothstep(${toGlsl(radius * 0.75)}, ${toGlsl(radius)}, away));
transformed.xz = pebbleSpin * (transformed.xz * vec2(1.0, 0.7 + 0.5 * fract(place.w * 13.0)));
transformed = place.xyz + transformed * size;
// Stone is a greyer shade of the ground it came from.
vec3 grey = vec3(dot(tint.rgb, vec3(0.3, 0.6, 0.1)));
vTint = mix(tint.rgb, grey * vec3(1.06, 1.0, 0.92), 0.55) * (0.55 + 0.5 * fract(place.w * 29.0));`,
    },
    fragment: { common: 'flat varying vec3 vTint;', color_fragment: 'diffuseColor.rgb *= min(vTint, vec3(1.0));' },
  });
  return {
    shape: buildPebble(),
    material,
    most,
    radius,
    nearest: 0,
    highestEye: radius * 0.7,
    sink: 0,
    // They lie in loose groups: some triangles have many, most have few.
    density: ({ tile, own }, random) => density * 3 * random() ** 2 * (1 - (1 - onGrass) * (tile.mesh.geometry.attributes.marks.array[own * 4 + 3] / 255)),
  };
}

/** Everything that lies or grows on the ground near the camera. */
export const createGroundCover = () => [createGrassKind('near', 26000), createGrassKind('mid', 34000), createPebbleKind()];
