// Chunk manager: keeps the land around the player loaded, at the right detail, in the right place.
import * as THREE from 'three';
import { CHUNK, DETAIL_LEVELS, DETAIL_MARGIN } from './config.js';
import { buildPartIndex, buildTileIndex, readPartHeight, readTileHeight, TILE_SIZE } from './proceduralGenerator.js';
import { createGroundMaterial, createShapeMaterial } from './renderer.js';
import { distToSquare, gridKey } from './shorthands.js';

// ============================================================================
// DETAIL
// Chooses a detail level from the player's distance. Used by ground tiles and shape parts.
// ============================================================================

/**
 * Finer detail switches in at once; coarser detail waits for an extra margin, to stop flickering.
 * @param {number} distance @param {number} current -1 when nothing is chosen yet
 */
export function pickDetail(distance, current) {
  const ideal = DETAIL_LEVELS.findIndex((level) => distance <= level.maxDistance);
  if (current >= 0 && ideal > current && distance <= DETAIL_LEVELS[current].maxDistance + DETAIL_MARGIN) return current;
  return ideal;
}

// ============================================================================
// MESHES
// Graphics-memory helpers shared by ground tiles and shape parts.
// ============================================================================

/**
 * @param {Record<string, [Float32Array, number]>} attributes name -> [numbers, how many per vertex]
 * @param {number[]} centre @param {number} radius a ball around it all; three.js skips it when outside the view
 */
function createLandMesh(attributes, centre, radius) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, [numbers, size]] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(numbers, size));
  }
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...centre), radius);
  return new THREE.Mesh(geometry);
}

/** Frees graphics memory, but not the triangle list that other meshes share. @param {THREE.Mesh} mesh */
function freeLandMesh({ geometry }) {
  geometry.setIndex(null);
  geometry.dispose();
}

/** Gives a mesh its triangles and material. @param {THREE.Mesh} mesh @param {THREE.BufferAttribute} list @param {THREE.Material} material */
function setTriangles(mesh, list, material) {
  if (mesh.geometry.index === list) return;
  if (/** @type {any} */ (material).wireframe) freeLandMesh(mesh); // three.js would keep drawing the old wires
  mesh.geometry.setIndex(list);
  mesh.material = material;
}

/**
 * Builds each triangle list once, then shares it.
 * @template {any[]} Args @param {(...args: Args) => Uint16Array} build
 */
function shareTriangles(build) {
  /** @type {Map<string, THREE.BufferAttribute>} */
  const lists = new Map();
  return (/** @type {Args} */ ...args) => {
    const key = args.join(':');
    let list = lists.get(key);
    if (!list) lists.set(key, (list = new THREE.BufferAttribute(build(...args), 1)));
    return list;
  };
}

// ============================================================================
// GROUND TILES
// Draws the loaded ground, picks each tile's detail level and matches its borders to its neighbours.
// ============================================================================

/** Tile x and z count across the whole world, not within the chunk.
 * @typedef {{ x: number, z: number, level: number, keepDetail: boolean, mesh: ReturnType<typeof createLandMesh> }} Tile */

const NEIGHBOURS = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // north, south, west, east
const getTileTriangles = shareTriangles(buildTileIndex);

/** Middle of a tile, in metres from the middle of tile 0's chunk. @param {number} step */
const tileCentre = (step) => (step + 0.5) * TILE_SIZE - CHUNK.size / 2;

/** @param {import('three').Material[]} materials one per detail level */
function createGroundTiles(materials) {
  /** @type {Map<string, Tile>} */
  const tiles = new Map();
  let bordersChanged = false;

  /** @param {Tile} tile */
  function matchNeighbours(tile) {
    const { stride } = DETAIL_LEVELS[tile.level];
    const edges = NEIGHBOURS.map(([stepX, stepZ]) => {
      const neighbour = tiles.get(gridKey(tile.x + stepX, tile.z + stepZ));
      return neighbour ? Math.max(stride, DETAIL_LEVELS[neighbour.level].stride) : stride;
    });
    setTriangles(tile.mesh, getTileTriangles(stride, edges), materials[tile.level]);
  }

  return {
    tiles,

    /** @param {import('./proceduralGenerator.js').TileShape[]} shapes one chunk's tiles, row by row
     * @param {{ x: number, z: number }} chunk @param {import('three').Group} group */
    add(shapes, chunk, group) {
      bordersChanged = true;
      return shapes.map(({ positions, normals, colors, inside, keepDetail, lowest, highest }, i) => {
        const column = i % CHUNK.tilesPerSide;
        const row = Math.floor(i / CHUNK.tilesPerSide);
        const mesh = createLandMesh(
          { position: [positions, 3], normal: [normals, 3], color: [colors, 3], inside: [inside, 1] },
          [tileCentre(column), (lowest + highest) / 2, tileCentre(row)],
          Math.hypot(TILE_SIZE, TILE_SIZE, highest - lowest) / 2,
        );
        const tile = { x: chunk.x * CHUNK.tilesPerSide + column, z: chunk.z * CHUNK.tilesPerSide + row, level: -1, keepDetail, mesh };
        tiles.set(gridKey(tile.x, tile.z), tile);
        group.add(mesh);
        return tile;
      });
    },

    /** @param {Tile[]} old */
    remove(old) {
      bordersChanged = true;
      for (const tile of old) {
        freeLandMesh(tile.mesh);
        tiles.delete(gridKey(tile.x, tile.z));
      }
    },

    /** @param {{ x: number, z: number }} player world position */
    updateDetail(player) {
      for (const tile of tiles.values()) {
        const distance = distToSquare(player.x, player.z, tileCentre(tile.x), tileCentre(tile.z), TILE_SIZE / 2);
        const level = tile.keepDetail ? 0 : pickDetail(distance, tile.level);
        if (level === tile.level) continue;
        tile.level = level;
        bordersChanged = true;
      }
      if (bordersChanged) tiles.forEach(matchNeighbours);
      bordersChanged = false;
    },

    /** Height of the ground, or null while that tile loads. @param {{ x: number, z: number }} spot world position */
    getHeight({ x, z }) {
      const cornerX = x + CHUNK.size / 2;
      const cornerZ = z + CHUNK.size / 2;
      const tileX = Math.floor(cornerX / TILE_SIZE);
      const tileZ = Math.floor(cornerZ / TILE_SIZE);
      const tile = tiles.get(gridKey(tileX, tileZ));
      if (!tile) return null;
      const { array } = tile.mesh.geometry.attributes.position;
      return readTileHeight(array, cornerX - tileX * TILE_SIZE, cornerZ - tileZ * TILE_SIZE);
    },

    /** Makes three.js rebuild its wires. */
    refresh() {
      tiles.forEach(({ mesh }) => freeLandMesh(mesh));
      bordersChanged = true;
    },
  };
}

// ============================================================================
// SHAPE PARTS
// Draws the loaded parts of every shape and picks each one's detail level.
// ============================================================================

/** centre and radius describe a ball around the part, from the chunk's middle.
 * @typedef {{ mesh: ReturnType<typeof createLandMesh>, strips: number, level: number, centre: number[], radius: number }} Part */

const getPartTriangles = shareTriangles(buildPartIndex);

/** @param {import('three').Material[]} materials one per detail level */
function createShapeParts(materials) {
  /** @type {Set<Part>} */
  const parts = new Set();

  /** The spot as seen from the part's chunk, and its distance to the part's middle.
   * @param {Part} part @param {{ x: number, z: number }} spot local position */
  function seeFrom({ mesh, centre }, spot) {
    const chunk = /** @type {import('three').Object3D} */ (mesh.parent).position;
    const x = spot.x - chunk.x;
    const z = spot.z - chunk.z;
    return { x, z, distance: Math.hypot(x - centre[0], z - centre[2]) };
  }

  return {
    parts,

    /** @param {import('./proceduralGenerator.js').PartShape[]} shapes @param {import('three').Group} group */
    add: (shapes, group) => shapes.map(({ positions, normals, surface, strips, centre, radius }) => {
      const mesh = createLandMesh({ position: [positions, 3], normal: [normals, 3], surface: [surface, 3] }, centre, radius);
      const part = { mesh, strips, level: -1, centre, radius };
      parts.add(part);
      group.add(mesh);
      return part;
    }),

    /** @param {Part[]} old */
    remove(old) {
      for (const part of old) {
        freeLandMesh(part.mesh);
        parts.delete(part);
      }
    },

    /** @param {{ x: number, z: number }} player local position */
    updateDetail(player) {
      for (const part of parts) {
        part.level = pickDetail(Math.max(0, seeFrom(part, player).distance - part.radius), part.level);
        setTriangles(part.mesh, getPartTriangles(part.strips, DETAIL_LEVELS[part.level].stride), materials[part.level]);
      }
    },

    /** Height of a shape's floor at a spot, or null when no shape is there.
     * @param {{ x: number, z: number }} spot local position @param {number} reach highest floor to consider */
    getHeight(spot, reach) {
      for (const part of parts) {
        const { x, z, distance } = seeFrom(part, spot);
        if (distance > part.radius) continue;
        const height = readPartHeight(part.mesh.geometry.attributes.position.array, getPartTriangles(part.strips, 1).array, x, z, reach);
        if (height !== null) return height;
      }
      return null;
    },

    /** Makes three.js rebuild its wires. */
    refresh: () => parts.forEach(({ mesh }) => freeLandMesh(mesh)),
  };
}

// ============================================================================
// CHUNKS
// Keeps a 3 x 3 area of chunks loaded around the player.
// ============================================================================

/** @typedef {{ x: number, z: number, group: THREE.Group, tiles: Tile[],
 *   parts: Part[] }} Chunk */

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
  const worker = new Worker(new URL('./chunkWorker.js', import.meta.url), { type: 'module' });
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

    /** Height of whatever is underfoot, or null while that chunk loads. @param {number} x @param {number} z local position
     * @param {number} [reach] highest floor to consider, so somebody below an overhang stays below it */
    getGroundHeight: (x, z, reach = Infinity) => shapeParts.getHeight({ x, z }, reach) ?? groundTiles.getHeight(origin.toWorld({ x, z })),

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
