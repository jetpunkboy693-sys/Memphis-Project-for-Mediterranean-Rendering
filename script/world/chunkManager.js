// Chunk manager: keeps a 3 x 3 area of chunks loaded around the player.
import * as THREE from 'three';
import { CHUNK, DETAIL_LEVELS } from '../config.js';
import { createGroundMaterial, createShapeMaterial } from '../render/landMaterials.js';
import { distToSquare, gridKey } from '../shorthands.js';
import { createGroundTiles } from './groundTiles.js';
import { createShapeParts } from './shapeParts.js';

/** @typedef {{ x: number, z: number, group: THREE.Group, tiles: import('./groundTiles.js').Tile[],
 *   parts: import('./shapeParts.js').Part[] }} Chunk */

/**
 * @param {THREE.Scene} scene
 * @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {Uint8Array} terrainFile @param {THREE.DataArrayTexture} textures
 */
export function createChunkManager(scene, origin, terrainFile, textures) {
  /** @type {Map<string, Chunk>} */
  const chunks = new Map();
  // One material per detail level, so the debug panel can colour them.
  const groundMaterials = DETAIL_LEVELS.map(createGroundMaterial);
  const shapeMaterials = DETAIL_LEVELS.map(() => createShapeMaterial(textures));
  const groundTiles = createGroundTiles(groundMaterials);
  const shapeParts = createShapeParts(shapeMaterials);

  // --- Background worker: builds the chunks ---
  const worker = new Worker(new URL('../terrain/chunkWorker.js', import.meta.url), { type: 'module' });
  worker.postMessage({ type: 'load', file: terrainFile });
  worker.onerror = (event) => console.error('Chunk worker failed:', event.message);
  worker.onmessage = ({ data }) => {
    const chunk = chunks.get(gridKey(data.chunkX, data.chunkZ));
    if (!chunk || chunk.tiles.length) return; // the player has moved on
    chunk.tiles = groundTiles.add(data.tiles, chunk, chunk.group);
    chunk.parts = shapeParts.add(data.parts, chunk.group);
  };

  // --- Loading and unloading ---
  // Positions come from chunk numbers, not from adding shifts, so errors never build up.
  const placeChunk = (/** @type {Chunk} */ chunk) =>
    chunk.group.position.set((chunk.x - origin.chunkX) * CHUNK.size, 0, (chunk.z - origin.chunkZ) * CHUNK.size);
  origin.register(() => chunks.forEach(placeChunk));

  /** @param {number} x @param {number} z */
  function loadChunk(x, z) {
    const chunk = { x, z, group: new THREE.Group(), tiles: [], parts: [] };
    chunks.set(gridKey(x, z), chunk);
    placeChunk(chunk);
    scene.add(chunk.group);
    worker.postMessage({ chunkX: x, chunkZ: z });
  }

  /** @param {Chunk} chunk */
  function unloadChunk(chunk) {
    groundTiles.remove(chunk.tiles);
    shapeParts.remove(chunk.parts);
    scene.remove(chunk.group);
    chunks.delete(gridKey(chunk.x, chunk.z));
  }

  /** @param {{ x: number, z: number }} player local position */
  function update(player) {
    const { chunkX, chunkZ } = origin;
    for (const chunk of chunks.values()) {
      if (Math.max(Math.abs(chunk.x - chunkX), Math.abs(chunk.z - chunkZ)) > CHUNK.loadRadius) unloadChunk(chunk);
    }
    const missing = [];
    for (let z = -CHUNK.loadRadius; z <= CHUNK.loadRadius; z++) {
      for (let x = -CHUNK.loadRadius; x <= CHUNK.loadRadius; x++) {
        if (chunks.has(gridKey(chunkX + x, chunkZ + z))) continue;
        missing.push({ x, z, distance: distToSquare(player.x, player.z, x * CHUNK.size, z * CHUNK.size, CHUNK.size / 2) });
      }
    }
    missing.sort((a, b) => a.distance - b.distance).forEach(({ x, z }) => loadChunk(chunkX + x, chunkZ + z)); // nearest first
    groundTiles.updateDetail(origin.toWorld(player));
    shapeParts.updateDetail(player);
  }

  return {
    update,
    chunks,
    tiles: groundTiles.tiles,
    parts: shapeParts.parts,

    /** Height of whatever is underfoot, or null while that chunk loads. @param {number} x @param {number} z local position */
    getGroundHeight: (x, z) => shapeParts.getHeight({ x, z }) ?? groundTiles.getHeight(origin.toWorld({ x, z })),

    /** Ground and shape materials of each detail level. */
    materials: DETAIL_LEVELS.map((_, level) => [groundMaterials[level], shapeMaterials[level]]),

    /** @param {boolean} on */
    setWireframe(on) {
      [...groundMaterials, ...shapeMaterials].forEach((material) => (material.wireframe = on));
      groundTiles.refresh();
      shapeParts.refresh();
    },
  };
}
