// Scatter: spreads many small things over the ground near the camera, such as blades of grass and rocks.
// They stand on the ground's own triangles, so they always touch it. Where they stand follows from the place in the world.
import * as THREE from 'three';
import { CHUNK } from './config.js';
import { LAWN_COLOR } from './lawns.js';
import { grassLeft } from './proceduralGenerator.js';
import { createRandom } from './shorthands.js';

const STEP = 3; // metres the camera moves before the things are chosen again

/** One kind of thing. density: how many per square metre on a triangle. nearest: things closer than this are left out.
 * highestEye: seen from higher up, there are none. shape: the triangles of one of them.
 * shadow: a second, flat shape that is drawn at the same places, for things closer than shadowReach.
 * isGreen: it does not grow in the desert. perMetre: how many grow per square metre of a lawn in a city.
 * range: the distances at which one thing comes and goes, from its own random number. Without it, all go at the radius.
 * @typedef {{ shape: { positions: number[], normals: number[] }, material: THREE.Material, most: number, radius: number, nearest: number, highestEye: number,
 *   shadow?: { shape: { positions: number[], normals: number[] }, material: THREE.Material },
 *   shadowReach?: number, isGreen?: boolean, range?: (value: number) => number[],
 *   perMetre?: number, sink: number, density: (facet: import('./chunkManager.js').Facet) => number }} Kind */

/** @param {ArrayLike<number>} values @param {number[]} corners @param {number} u @param {number} v */
const lerp3 = (values, [a, b, c], u, v) => values[a] * (1 - u - v) + values[b] * u + values[c] * v;

const NEAR_COVER = -14; // metres; this near to something that covers the ground, a triangle only knows roughly where its edge runs, so the city is asked

/** Spreads things over one triangle of the ground. @param {import('./chunkManager.js').Facet} facet @param {Kind} kind @param {number} salt @param {(x: number, z: number) => boolean} isCovered does a street or building of a city cover this place in the world?
 * @returns {Float32Array} x, y, z and a random number for each */
function spreadOver(facet, kind, salt, isCovered) {
  const { tile, corners, number } = facet;
  const { position, inside, dry } = tile.mesh.geometry.attributes;
  const [a, b, c] = corners.map((corner) => corner * 3);
  const at = position.array;
  const [bx, by, bz] = [0, 1, 2].map((axis) => at[b + axis] - at[a + axis]);
  const [cx, cy, cz] = [0, 1, 2].map((axis) => at[c + axis] - at[a + axis]);
  const [chunkX, chunkZ] = [tile.x, tile.z].map((value) => Math.floor(value / CHUNK.tilesPerSide) * CHUNK.size);
  const random = createRandom(Math.imul(tile.x, 73856093) ^ Math.imul(tile.z, 19349663) ^ Math.imul(number, 83492791) ^ salt);
  const count = Math.floor((Math.abs(bx * cz - cx * bz) / 2) * kind.density(facet) + random());
  const things = new Float32Array(count * 4);
  let kept = 0;
  for (let i = 0; i < count; i++) {
    let [u, v] = [random(), random()];
    const value = random();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    if (inside) { // not where a road or river covers the ground
      const within = lerp3(inside.array, corners, u, v);
      if (within > -0.5 || (within > NEAR_COVER && isCovered(chunkX + at[a] + u * bx + v * cx, chunkZ + at[a + 2] + u * bz + v * cz))) continue;
    }
    if (kind.isGreen && dry && random() >= grassLeft(lerp3(dry.array, corners, u, v))) continue; // thinner and thinner towards the desert
    things.set([at[a] + u * bx + v * cx, at[a + 1] + u * by + v * cy - kind.sink, at[a + 2] + u * bz + v * cz, value], kept * 4);
    kept++;
  }
  return things.subarray(0, kept * 4);
}

/** One mesh with a list of places, and the colour and grass of the ground at each. @param {Kind} kind */
function createField({ shape, material, shadow, shadowReach = 0, range, most, radius, nearest }) {
  const places = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  const tints = new THREE.InstancedBufferAttribute(new Uint16Array(most * 4), 4, true);
  // The things and their shadows share one list of places.
  const meshes = [{ shape, material }, ...(shadow ? [shadow] : [])].map((layer) => {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(layer.shape.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(layer.shape.normals, 3));
    geometry.setAttribute('place', places);
    geometry.setAttribute('tint', tints);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, layer.material);
    mesh.frustumCulled = false; // it surrounds the camera
    return mesh;
  });

  return {
    meshes,
    /** Only takes things that can show before the next choice. @param {THREE.Vector3} eye
     * @param {(add: (things: Float32Array, colors: ArrayLike<number>, color: number, grass: number, shiftX: number, shiftZ: number) => void) => void} collect @param {import('./culling.js').Wedge} wedge what the camera can see */
    fill(eye, collect, wedge) {
      let count = 0;
      let withShadow = 0; // these come first in the list, so their shadows are simply its first part
      const furthest = (radius + STEP) ** 2;
      const closest = Math.max(0, nearest - STEP) ** 2;
      const shadowSq = (shadowReach + STEP) ** 2;
      collect((things, colors, color, grass, shiftX, shiftZ) => {
        for (let at = 0; at < things.length && count < most; at += 4) {
          const [x, z] = [things[at] + shiftX, things[at + 2] + shiftZ];
          const awaySq = (x - eye.x) ** 2 + (z - eye.z) ** 2;
          if (awaySq > furthest || awaySq < closest || wedge.isOut(x - eye.x, z - eye.z, STEP + 1.5)) continue;
          if (range) {
            const [from, until] = range(things[at + 3]);
            if (awaySq > (until + STEP) ** 2 || awaySq < Math.max(0, from - STEP) ** 2) continue;
          }
          let to = count++ * 4;
          if (awaySq < shadowSq) {
            const front = withShadow++ * 4;
            for (const { array } of [places, tints]) for (let i = 0; i < 4; i++) array[to + i] = array[front + i];
            to = front;
          }
          places.array[to] = x;
          places.array[to + 1] = things[at + 1];
          places.array[to + 2] = z;
          places.array[to + 3] = things[at + 3];
          tints.array[to] = colors[color];
          tints.array[to + 1] = colors[color + 1];
          tints.array[to + 2] = colors[color + 2];
          tints.array[to + 3] = grass * 257;
        }
      });
      meshes.forEach((mesh, layer) => {
        const shown = layer ? withShadow : count;
        mesh.geometry.instanceCount = shown;
        mesh.visible = shown > 0;
      });
      for (const list of [places, tints]) {
        list.clearUpdateRanges();
        list.addUpdateRange(0, count * 4); // only send what is used
        list.needsUpdate = true;
      }
    },
  };
}

/** @param {THREE.Scene} scene @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {ReturnType<typeof import('./chunkManager.js').createChunkManager>} chunkManager @param {Kind[]} kinds
 * @param {ReturnType<typeof import('./cities.js').createCities>} cities */
export function createScatter(scene, origin, chunkManager, kinds, cities) {
  const fields = kinds.map((kind, number) => ({ ...createField(kind), kind, salt: number * 7907,
    /** Things spread lately, by tile and triangle. They go when their tile does. @type {WeakMap<object, Map<number, Float32Array>>} */
    known: new WeakMap() }));
  scene.add(...fields.flatMap(({ meshes }) => meshes)); // chosen again on every origin move, so no tracking is needed

  const last = new THREE.Vector3(Infinity, 0, 0);
  let lastVersion = '';
  /** @type {import('./culling.js').Wedge | null} */
  let lastWedge = null;
  origin.register(() => last.setX(Infinity));

  return {
    fields,
    /** @param {THREE.Vector3} eye the camera, local @param {import('./culling.js').Wedge} wedge what it can see */
    update(eye, wedge) {
      const version = `${chunkManager.getVersion()},${cities.shown.size}`;
      if (lastVersion === version && last.distanceTo(eye) < STEP && lastWedge && !wedge.differs(lastWedge)) return;
      lastWedge = wedge;
      lastVersion = version;
      last.copy(eye);
      const under = chunkManager.getGround(eye.x, eye.z);
      for (const { known, kind, salt, fill } of fields) {
        fill(eye, (add) => {
          if (!under || eye.y - under.height > kind.highestEye) return;
          chunkManager.visitFacets(eye, kind.radius + STEP, (facet) => {
            const { tile, own, number } = facet;
            let ofTile = known.get(tile);
            if (!ofTile) known.set(tile, (ofTile = new Map()));
            let things = ofTile.get(number);
            if (!things) ofTile.set(number, (things = spreadOver(facet, kind, salt, cities.isCovered)));
            if (!things.length) return;
            const chunkX = Math.floor(tile.x / CHUNK.tilesPerSide) - origin.chunkX;
            const chunkZ = Math.floor(tile.z / CHUNK.tilesPerSide) - origin.chunkZ;
            const { color, marks } = tile.mesh.geometry.attributes;
            add(things, color.array, own * 3, marks.array[own * 4 + 3], chunkX * CHUNK.size, chunkZ * CHUNK.size);
          });
          const { perMetre } = kind;
          if (perMetre) cities.visitLawns(eye, kind.radius + STEP, perMetre, String(salt), (things, shiftX, shiftZ) => add(things, LAWN_COLOR, 0, 255, shiftX, shiftZ));
        }, wedge);
      }
    },
  };
}
