// Chunk manager: keeps a 3 x 3 area loaded around the player and picks each chunk's detail level.
import * as THREE from 'three';
import { CHUNK, DETAIL_LEVELS, DETAIL_MARGIN } from '../config.js';
import { distToSquare, gridKey } from '../shorthands.js';
import { getChunkIndex, readShapeHeight } from '../terrain/chunkShape.js';

/** @typedef {import('../terrain/chunkShape.js').ChunkShape} ChunkShape */
/** @typedef {{ x: number, z: number, level: number, wanted: number, group: THREE.Group, positions: Float32Array | null }} Chunk */

/**
 * Finer detail switches in at once; coarser detail waits for an extra margin, to stop flickering.
 * @param {number} distance @param {number} current -1 when nothing is chosen yet
 */
export function pickDetail(distance, current) {
  const ideal = DETAIL_LEVELS.findIndex((level) => distance <= level.maxDistance);
  if (current >= 0 && ideal > current && distance <= DETAIL_LEVELS[current].maxDistance + DETAIL_MARGIN) return current;
  return ideal;
}

/**
 * @param {THREE.Scene} scene
 * @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {Uint8Array} terrainFile
 */
export function createChunkManager(scene, origin, terrainFile) {
  /** @type {Map<string, Chunk>} */
  const chunks = new Map();
  const materials = DETAIL_LEVELS.map(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide }));
  // Chunks of one detail level share one triangle list.
  const sharedIndexes = DETAIL_LEVELS.map(({ spacing }) => new THREE.BufferAttribute(getChunkIndex(spacing).index, 1));

  const worker = new Worker(new URL('../terrain/chunkWorker.js', import.meta.url), { type: 'module' });
  worker.postMessage({ type: 'load', file: terrainFile });
  worker.onerror = (event) => console.error('Chunk worker failed:', event.message);
  worker.onmessage = ({ data }) => {
    const chunk = chunks.get(gridKey(data.chunkX, data.chunkZ));
    if (!chunk || chunk.wanted !== data.level) return; // the player has moved on
    clearChunk(chunk);
    fillChunk(chunk, data.level, data.shape);
  };

  // Positions come from chunk numbers, not from adding shifts, so errors never build up.
  const placeChunk = (/** @type {Chunk} */ chunk) =>
    chunk.group.position.set((chunk.x - origin.chunkX) * CHUNK.size, 0, (chunk.z - origin.chunkZ) * CHUNK.size);
  origin.register(() => chunks.forEach(placeChunk));

  /** @param {Chunk} chunk @param {number} level @param {ChunkShape} shape */
  function fillChunk(chunk, level, shape) {
    const position = new THREE.BufferAttribute(shape.positions, 3);
    const normal = new THREE.BufferAttribute(shape.normals, 3);
    const color = new THREE.BufferAttribute(shape.colors, 3);
    // One mesh per tile: three.js skips tiles outside the view. They all share the same vertices.
    for (const tile of shape.tiles) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', position);
      geometry.setAttribute('normal', normal);
      geometry.setAttribute('color', color);
      geometry.setIndex(sharedIndexes[level]);
      geometry.setDrawRange(tile.start, tile.count);
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...tile.centre), tile.radius);
      chunk.group.add(new THREE.Mesh(geometry, materials[level]));
    }
    chunk.level = level;
    chunk.positions = shape.positions;
  }

  /** @param {Chunk} chunk */
  function clearChunk(chunk) {
    for (const mesh of /** @type {THREE.Mesh[]} */ (chunk.group.children)) {
      mesh.geometry.setIndex(null); // other chunks still use the shared triangle list
      mesh.geometry.dispose();
    }
    chunk.group.clear();
  }

  /** @param {{ x: number, z: number }} player local position */
  function update(player) {
    // Unload chunks that left the 3 x 3 area.
    for (const [key, chunk] of chunks) {
      if (Math.max(Math.abs(chunk.x - origin.chunkX), Math.abs(chunk.z - origin.chunkZ)) <= CHUNK.loadRadius) continue;
      clearChunk(chunk);
      scene.remove(chunk.group);
      chunks.delete(key);
    }

    // Load missing chunks and refresh detail levels, nearest first.
    const requests = [];
    for (let stepZ = -CHUNK.loadRadius; stepZ <= CHUNK.loadRadius; stepZ++) {
      for (let stepX = -CHUNK.loadRadius; stepX <= CHUNK.loadRadius; stepX++) {
        const x = origin.chunkX + stepX;
        const z = origin.chunkZ + stepZ;
        let chunk = chunks.get(gridKey(x, z));
        if (!chunk) {
          chunk = { x, z, level: -1, wanted: -1, group: new THREE.Group(), positions: null };
          chunks.set(gridKey(x, z), chunk);
          placeChunk(chunk);
          scene.add(chunk.group);
        }
        const distance = distToSquare(player.x, player.z, stepX * CHUNK.size, stepZ * CHUNK.size, CHUNK.size / 2);
        const level = pickDetail(distance, chunk.wanted);
        if (level === chunk.wanted) continue;
        chunk.wanted = level;
        requests.push({ chunkX: x, chunkZ: z, level, spacing: DETAIL_LEVELS[level].spacing, distance });
      }
    }
    requests.sort((a, b) => a.distance - b.distance).forEach((request) => worker.postMessage(request));
  }

  /** Height of the drawn ground, or null while that chunk loads. @param {number} x @param {number} z local position */
  function getGroundHeight(x, z) {
    const stepX = Math.round(x / CHUNK.size);
    const stepZ = Math.round(z / CHUNK.size);
    const chunk = chunks.get(gridKey(origin.chunkX + stepX, origin.chunkZ + stepZ));
    if (!chunk?.positions) return null;
    return readShapeHeight(chunk.positions, DETAIL_LEVELS[chunk.level].spacing, x - stepX * CHUNK.size, z - stepZ * CHUNK.size);
  }

  return {
    update,
    getGroundHeight,
    chunks,
    materials,
    isReady: () => chunks.size > 0 && [...chunks.values()].every((chunk) => chunk.level === chunk.wanted),
  };
}
