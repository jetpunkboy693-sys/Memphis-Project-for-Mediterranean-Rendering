// Chunk manager: keeps a 3 x 3 area loaded around the player and picks each tile's detail level.
import * as THREE from 'three';
import { CHUNK, DETAIL_LEVELS } from '../config.js';
import { createGroundMaterial, createShapeMaterial } from '../render/landMaterials.js';
import { distToSquare, gridKey } from '../shorthands.js';
import { buildTileIndex, readTileHeight, TILE_SIZE } from '../terrain/chunkShape.js';
import { pickDetail } from './pickDetail.js';
import { createShapeParts } from './shapeParts.js';

/** @typedef {import('../terrain/chunkShape.js').TileShape} TileShape */
/** Tile x and z count across the whole world, not within the chunk.
 * @typedef {{ x: number, z: number, level: number, keepDetail: boolean, mesh: THREE.Mesh<THREE.BufferGeometry> }} Tile */
/** @typedef {{ x: number, z: number, group: THREE.Group, tiles: Tile[], parts: import('./shapeParts.js').Part[] }} Chunk */

const NEIGHBOURS = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // north, south, west, east

/**
 * @param {THREE.Scene} scene
 * @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {Uint8Array} terrainFile @param {THREE.DataArrayTexture} textures
 */
export function createChunkManager(scene, origin, terrainFile, textures) {
  /** @type {Map<string, Chunk>} */
  const chunks = new Map();
  /** @type {Map<string, Tile>} */
  const tiles = new Map();
  // One material per detail level, so the debug panel can colour them. Triangles facing away are skipped.
  const materials = DETAIL_LEVELS.map(createGroundMaterial);
  const shapeMaterials = DETAIL_LEVELS.map(() => createShapeMaterial(textures));
  const shapeParts = createShapeParts(shapeMaterials);
  let bordersChanged = false;

  // --- Loading ---
  const worker = new Worker(new URL('../terrain/chunkWorker.js', import.meta.url), { type: 'module' });
  worker.postMessage({ type: 'load', file: terrainFile });
  worker.onerror = (event) => console.error('Chunk worker failed:', event.message);
  worker.onmessage = ({ data }) => {
    const chunk = chunks.get(gridKey(data.chunkX, data.chunkZ));
    if (!chunk || chunk.tiles.length) return; // the player has moved on
    fillChunk(chunk, data.tiles);
    chunk.parts = shapeParts.add(data.parts, chunk.group);
  };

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

  /** @param {Chunk} chunk @param {TileShape[]} shapes */
  function fillChunk(chunk, shapes) {
    shapes.forEach((shape, i) => {
      const column = i % CHUNK.tilesPerSide;
      const row = Math.floor(i / CHUNK.tilesPerSide);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(shape.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(shape.normals, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(shape.colors, 3));
      geometry.setAttribute('inside', new THREE.BufferAttribute(shape.inside, 1));
      // three.js skips tiles whose bounding ball is outside the view.
      const middle = (/** @type {number} */ step) => (step + 0.5) * TILE_SIZE - CHUNK.size / 2;
      const centre = new THREE.Vector3(middle(column), (shape.lowest + shape.highest) / 2, middle(row));
      const radius = Math.hypot(TILE_SIZE, TILE_SIZE, shape.highest - shape.lowest) / 2;
      geometry.boundingSphere = new THREE.Sphere(centre, radius);

      const tile = {
        x: chunk.x * CHUNK.tilesPerSide + column,
        z: chunk.z * CHUNK.tilesPerSide + row,
        level: -1,
        keepDetail: shape.keepDetail,
        mesh: new THREE.Mesh(geometry),
      };
      chunk.tiles.push(tile);
      tiles.set(gridKey(tile.x, tile.z), tile);
      chunk.group.add(tile.mesh);
    });
    bordersChanged = true;
  }

  /** @param {Chunk} chunk */
  function unloadChunk(chunk) {
    for (const tile of chunk.tiles) {
      freeGeometry(tile);
      tiles.delete(gridKey(tile.x, tile.z));
    }
    shapeParts.remove(chunk.parts);
    scene.remove(chunk.group);
    chunks.delete(gridKey(chunk.x, chunk.z));
    bordersChanged = true;
  }

  /** Frees a tile's graphics memory, but not the triangle list that other tiles share. @param {Tile} tile */
  function freeGeometry({ mesh }) {
    mesh.geometry.setIndex(null);
    mesh.geometry.dispose();
  }

  // --- Detail levels ---
  /** Triangle lists, shared by every tile with the same level and borders. @type {Map<string, THREE.BufferAttribute>} */
  const triangleLists = new Map();

  /** @param {Tile} tile */
  function chooseTriangles(tile) {
    const { stride } = DETAIL_LEVELS[tile.level];
    const edges = NEIGHBOURS.map(([stepX, stepZ]) => {
      const neighbour = tiles.get(gridKey(tile.x + stepX, tile.z + stepZ));
      return neighbour ? Math.max(stride, DETAIL_LEVELS[neighbour.level].stride) : stride;
    });
    const key = `${stride}:${edges}`;
    let list = triangleLists.get(key);
    if (!list) triangleLists.set(key, (list = new THREE.BufferAttribute(buildTileIndex(stride, edges), 1)));
    if (tile.mesh.geometry.index === list) return;
    if (materials[0].wireframe) freeGeometry(tile); // three.js would keep drawing the old wires
    tile.mesh.geometry.setIndex(list);
    tile.mesh.material = materials[tile.level];
  }

  /** @param {{ x: number, z: number }} player local position */
  function updateDetail(player) {
    const world = origin.toWorld(player);
    const tileCentre = (/** @type {number} */ step) => (step + 0.5) * TILE_SIZE - CHUNK.size / 2;
    for (const tile of tiles.values()) {
      const distance = distToSquare(world.x, world.z, tileCentre(tile.x), tileCentre(tile.z), TILE_SIZE / 2);
      const level = tile.keepDetail ? 0 : pickDetail(distance, tile.level);
      if (level === tile.level) continue;
      tile.level = level;
      bordersChanged = true;
    }
    if (bordersChanged) tiles.forEach(chooseTriangles);
    bordersChanged = false;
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
    updateDetail(player);
    shapeParts.updateDetail(player);
  }

  /** Height of the ground, or null while that chunk loads. @param {number} x @param {number} z local position */
  function getGroundHeight(x, z) {
    const shapeHeight = shapeParts.getHeight(x, z);
    if (shapeHeight !== null) return shapeHeight;
    const world = origin.toWorld({ x, z });
    const cornerX = world.x + CHUNK.size / 2;
    const cornerZ = world.z + CHUNK.size / 2;
    const tileX = Math.floor(cornerX / TILE_SIZE);
    const tileZ = Math.floor(cornerZ / TILE_SIZE);
    const tile = tiles.get(gridKey(tileX, tileZ));
    if (!tile) return null;
    const positions = /** @type {Float32Array} */ (tile.mesh.geometry.attributes.position.array);
    return readTileHeight(positions, cornerX - tileX * TILE_SIZE, cornerZ - tileZ * TILE_SIZE);
  }

  return {
    update,
    getGroundHeight,
    chunks,
    tiles,
    parts: shapeParts.parts,
    /** Ground and shape materials of each detail level. */
    materials: DETAIL_LEVELS.map((_, level) => [materials[level], shapeMaterials[level]]),
    /** @param {boolean} on */
    setWireframe(on) {
      [...materials, ...shapeMaterials].forEach((material) => (material.wireframe = on));
      tiles.forEach(freeGeometry);
      shapeParts.refresh();
      bordersChanged = true;
    },
    isReady: () => chunks.size > 0 && [...chunks.values()].every((chunk) => chunk.tiles.length > 0),
  };
}
