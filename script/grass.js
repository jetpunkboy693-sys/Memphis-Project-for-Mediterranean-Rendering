// Grass: the blades near the camera. Further away the ground itself draws them (addGrass in renderer.js).
// Blades stand on the ground's own triangles, so they always touch it. Where they stand follows from the place in the world.
import * as THREE from 'three';
import { CHUNK, GRASS, WIND } from './config.js';
import { makeSolid, toGlsl, WIND_CODE, windTime } from './renderer.js';

const STEP = 3; // metres the camera moves before the blades are chosen again
const MOST_BLADES = { near: 26000, mid: 34000 };

/** Outline of one blade as x (-1 to 1) and y (0 to 1), as separate triangles. Seen from the front, they run counter-clockwise. */
const SHAPES = {
  near: [[-1, 0], [1, 0], [0.72, 0.5], [-1, 0], [0.72, 0.5], [-0.72, 0.5], [-0.72, 0.5], [0.72, 0.5], [0, 1]], // tapered
  mid: [[-1, 0], [1, 0], [0, 1]],
};

/** One kind of blade: one mesh with a list of places. @param {'near' | 'mid'} kind */
function createBlades(kind) {
  const { radius, width, height } = GRASS[kind];
  const most = MOST_BLADES[kind];
  const geometry = new THREE.InstancedBufferGeometry();
  const outline = SHAPES[kind];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(outline.flatMap(([x, y]) => [x * width / 2, y * height, 0]), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(outline.flatMap(() => [0, 1, 0]), 3)); // lit like the ground it stands on
  const places = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  const tints = new THREE.InstancedBufferAttribute(new Uint16Array(most * 4), 4, true);
  geometry.setAttribute('place', places);
  geometry.setAttribute('tint', tints);
  geometry.instanceCount = 0;

  // Blades shrink into the ground at the edge of their area. The wide ones also do that near the camera, where the fine ones stand.
  const from = kind === 'near' ? '1.0' : `smoothstep(${toGlsl(GRASS.near.radius - GRASS.overlap)}, ${toGlsl(GRASS.near.radius)}, away)`;
  const material = makeSolid(new THREE.MeshLambertMaterial(), `grass ${kind}`, {
    uniforms: { windTime },
    vertex: {
      common: `${WIND_CODE}
attribute vec4 place; // where it stands, and a random number from 0 to 1
attribute vec4 tint;
varying vec3 vTint;`,
      begin_vertex: `vec2 toEye = cameraPosition.xz - (modelMatrix * vec4(place.xyz, 1.0)).xz;
float away = length(toEye);
float size = (0.65 + 0.7 * place.w) * ${from} * (1.0 - smoothstep(${toGlsl(radius - GRASS.overlap)}, ${toGlsl(radius)}, away));
// Turned towards the camera, give or take 50 degrees, so no blade is ever seen from its thin side.
float turn = (fract(place.w * 37.0) - 0.5) * 1.75;
vec2 facing = normalize(toEye + vec2(0.001, 0.0));
vec2 side = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vec2(facing.y, -facing.x);
float up = position.y / ${toGlsl(height)};
vec2 lean = side * (fract(place.w * 91.0) - 0.5) * 0.35 + windPush(place.xz, place.w) * ${toGlsl(WIND.sway)};
transformed = place.xyz + vec3(side.x, 0.0, side.y) * position.x * min(1.0, size * 1.5) + vec3(0.0, position.y * size, 0.0);
transformed.xz += lean * up * up * size;
vTint = tint.rgb * (0.72 + up * (0.42 + 0.2 * fract(place.w * 53.0)));`,
    },
    fragment: { common: 'varying vec3 vTint;', color_fragment: 'diffuseColor.rgb *= min(vTint, vec3(1.0));' },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // it surrounds the camera

  return {
    mesh,
    /** Only takes blades that can show before the next choice. @param {THREE.Vector3} eye @param {(add: (blades: Float32Array, colors: ArrayLike<number>, color: number, shiftX: number, shiftZ: number) => void) => void} collect */
    fill(eye, collect) {
      let count = 0;
      const furthest = (radius + STEP) ** 2;
      const nearest = kind === 'near' ? 0 : (GRASS.near.radius - GRASS.overlap - STEP) ** 2;
      collect((blades, colors, color, shiftX, shiftZ) => {
        for (let at = 0; at < blades.length && count < most; at += 4) {
          const [x, z] = [blades[at] + shiftX, blades[at + 2] + shiftZ];
          const awaySq = (x - eye.x) ** 2 + (z - eye.z) ** 2;
          if (awaySq > furthest || awaySq < nearest) continue;
          const to = count++ * 4;
          places.array[to] = x;
          places.array[to + 1] = blades[at + 1];
          places.array[to + 2] = z;
          places.array[to + 3] = blades[at + 3];
          tints.array[to] = colors[color];
          tints.array[to + 1] = colors[color + 1];
          tints.array[to + 2] = colors[color + 2];
        }
      });
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      for (const list of [places, tints]) {
        list.clearUpdateRanges();
        list.addUpdateRange(0, count * 4); // only send what is used
        list.needsUpdate = true;
      }
    },
  };
}

/** Random numbers from 0 to 1 that are the same every time. @param {number} seed */
function createRandom(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Spreads blades over one triangle of the ground. @param {import('./chunkManager.js').Facet} facet @param {number} density per square metre */
function growBlades({ tile, corners, own, number }, density) {
  const { position, marks, inside } = tile.mesh.geometry.attributes;
  const [a, b, c] = corners.map((corner) => corner * 3);
  const at = position.array;
  const [bx, by, bz] = [0, 1, 2].map((axis) => at[b + axis] - at[a + axis]);
  const [cx, cy, cz] = [0, 1, 2].map((axis) => at[c + axis] - at[a + axis]);
  const random = createRandom(Math.imul(tile.x, 73856093) ^ Math.imul(tile.z, 19349663) ^ Math.imul(number, 83492791));
  const count = Math.floor((Math.abs(bx * cz - cx * bz) / 2) * density * (marks.array[own * 4 + 3] / 255) + random());
  const blades = new Float32Array(count * 4);
  let kept = 0;
  for (let i = 0; i < count; i++) {
    let [u, v] = [random(), random()];
    const value = random();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    // Not where a road or river covers the ground.
    if (inside && lerp3(inside.array, corners, u, v) > -0.5) continue;
    blades.set([at[a] + u * bx + v * cx, at[a + 1] + u * by + v * cy - 0.03, at[a + 2] + u * bz + v * cz, value], kept * 4);
    kept++;
  }
  return blades.subarray(0, kept * 4);
}

/** @param {ArrayLike<number>} values @param {number[]} corners @param {number} u @param {number} v */
const lerp3 = (values, [a, b, c], u, v) => values[a] * (1 - u - v) + values[b] * u + values[c] * v;

/** @param {THREE.Scene} scene @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {ReturnType<typeof import('./chunkManager.js').createChunkManager>} chunkManager */
export function createGrass(scene, origin, chunkManager) {
  const kinds = /** @type {const} */ (['near', 'mid']).map((kind) => ({ ...GRASS[kind], ...createBlades(kind),
    /** Blades grown lately, by tile and triangle. They go when their tile does. @type {WeakMap<object, Map<number, Float32Array>>} */
    grown: new WeakMap() }));
  scene.add(...kinds.map(({ mesh }) => mesh)); // chosen again on every origin move, so no tracking is needed

  const last = new THREE.Vector3(Infinity, 0, 0);
  let lastVersion = -1;
  origin.register(() => last.setX(Infinity));

  return {
    kinds,
    /** @param {THREE.Vector3} eye the camera, local */
    update(eye) {
      if (lastVersion === chunkManager.getVersion() && last.distanceTo(eye) < STEP) return;
      lastVersion = chunkManager.getVersion();
      last.copy(eye);
      const under = chunkManager.getGround(eye.x, eye.z);
      const isLow = under !== null && eye.y - under.height < GRASS.highestEye;
      for (const { grown, density, radius, fill } of kinds) {
        fill(eye, (add) => {
          if (!isLow) return;
          chunkManager.visitFacets(eye, radius + STEP, (facet) => {
            const { tile, own, number } = facet;
            const { marks, color } = tile.mesh.geometry.attributes;
            if (!marks.array[own * 4 + 3]) return;
            let ofTile = grown.get(tile);
            if (!ofTile) grown.set(tile, (ofTile = new Map()));
            let blades = ofTile.get(number);
            if (!blades) ofTile.set(number, (blades = growBlades(facet, density)));
            const chunkX = Math.floor(tile.x / CHUNK.tilesPerSide) - origin.chunkX;
            const chunkZ = Math.floor(tile.z / CHUNK.tilesPerSide) - origin.chunkZ;
            add(blades, color.array, own * 3, chunkX * CHUNK.size, chunkZ * CHUNK.size);
          });
        });
      }
    },
  };
}
