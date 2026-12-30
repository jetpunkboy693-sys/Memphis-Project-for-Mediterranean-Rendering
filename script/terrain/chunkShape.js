// Chunk shape: builds the raw vertex data for one chunk. No three.js here, so it runs in a worker.
// Vertices are relative to the chunk centre, so numbers stay small anywhere on the map.
import { CHUNK } from '../config.js';
import { clamp } from '../shorthands.js';

/** @typedef {ReturnType<typeof import('./terrainSampler.js').createTerrainSampler>} TerrainSampler */
/** @typedef {{ start: number, count: number, centre: number[], radius: number }} TileRange */
/** @typedef {{ positions: Float32Array, normals: Float32Array, colors: Float32Array, tiles: TileRange[] }} ChunkShape */

/**
 * Triangle list shared by every chunk of one detail level, sorted tile by tile for culling.
 * @param {number} spacing
 */
export function buildChunkIndex(spacing) {
  const quads = CHUNK.size / spacing;
  const side = quads + 1;
  const quadsPerTile = quads / CHUNK.tilesPerSide;
  if (!Number.isInteger(quadsPerTile)) throw new Error(`Spacing ${spacing} does not divide into tiles`);
  /** @type {number[]} */
  const index = [];
  /** @type {{ start: number, count: number }[]} */
  const ranges = [];

  // Skirt walls: two triangles hanging from an edge, facing out of the chunk.
  const addWall = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ aLow, /** @type {number} */ bLow) =>
    index.push(a, b, aLow, b, bLow, aLow);

  for (let tile = 0; tile < CHUNK.tilesPerSide ** 2; tile++) {
    const start = index.length;
    const firstColumn = (tile % CHUNK.tilesPerSide) * quadsPerTile;
    const firstRow = Math.floor(tile / CHUNK.tilesPerSide) * quadsPerTile;
    for (let row = firstRow; row < firstRow + quadsPerTile; row++) {
      for (let column = firstColumn; column < firstColumn + quadsPerTile; column++) {
        const a = row * side + column;
        const b = a + 1;
        const c = a + side;
        const d = c + 1;
        index.push(a, c, b, b, c, d);
        if (row === 0) addWall(a, b, skirtVertex(side, 0, column), skirtVertex(side, 0, column + 1));
        if (row === quads - 1) addWall(d, c, skirtVertex(side, 1, column + 1), skirtVertex(side, 1, column));
        if (column === 0) addWall(c, a, skirtVertex(side, 2, row + 1), skirtVertex(side, 2, row));
        if (column === quads - 1) addWall(b, d, skirtVertex(side, 3, row), skirtVertex(side, 3, row + 1));
      }
    }
    ranges.push({ start, count: index.length - start });
  }
  return { index: Uint16Array.from(index), ranges };
}

/** Skirt vertices sit after the grid. Edges: 0 north, 1 south, 2 west, 3 east.
 * @param {number} side @param {number} edge @param {number} step */
const skirtVertex = (side, edge, step) => side * side + edge * side + step;

/**
 * @param {TerrainSampler} sampler
 * @param {number} chunkX @param {number} chunkZ @param {number} spacing
 * @returns {ChunkShape}
 */
export function buildChunkShape(sampler, chunkX, chunkZ, spacing) {
  const side = CHUNK.size / spacing + 1;
  const vertexCount = side * side + side * 4;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const half = CHUNK.size / 2;

  // Sample one extra ring around the chunk, so lighting matches across chunk borders.
  const padded = side + 2;
  const heights = new Float32Array(padded * padded);
  const ground = { height: 0, roughness: 0, r: 0, g: 0, b: 0 };
  for (let row = -1; row <= side; row++) {
    for (let column = -1; column <= side; column++) {
      const localX = column * spacing - half;
      const localZ = row * spacing - half;
      sampler.sampleGround(chunkX * CHUNK.size + localX, chunkZ * CHUNK.size + localZ, ground);
      heights[(row + 1) * padded + column + 1] = ground.height;
      if (row < 0 || column < 0 || row === side || column === side) continue;
      const at = (row * side + column) * 3;
      positions.set([localX, ground.height, localZ], at);
      colors.set([ground.r, ground.g, ground.b], at);
    }
  }

  // Normals from the slope between neighbouring heights.
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const at = (row + 1) * padded + column + 1;
      const slopeX = heights[at - 1] - heights[at + 1];
      const slopeZ = heights[at - padded] - heights[at + padded];
      const length = Math.hypot(slopeX, 2 * spacing, slopeZ);
      normals.set([slopeX / length, (2 * spacing) / length, slopeZ / length], (row * side + column) * 3);
    }
  }

  // Skirt: copy each border vertex and drop it.
  for (let step = 0; step < side; step++) {
    const borders = [step, (side - 1) * side + step, step * side, step * side + side - 1];
    borders.forEach((source, edge) => {
      const target = skirtVertex(side, edge, step) * 3;
      for (const list of [positions, normals, colors]) list.copyWithin(target, source * 3, source * 3 + 3);
      positions[target + 1] -= CHUNK.skirtDepth;
    });
  }
  return { positions, normals, colors, tiles: measureTiles(positions, spacing) };
}

/** Bounding ball of each tile, used to skip tiles outside the view.
 * @param {Float32Array} positions @param {number} spacing @returns {TileRange[]} */
function measureTiles(positions, spacing) {
  const { index, ranges } = getChunkIndex(spacing);
  return ranges.map(({ start, count }) => {
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (let i = start; i < start + count; i++) {
      for (let axis = 0; axis < 3; axis++) {
        const value = positions[index[i] * 3 + axis];
        low[axis] = Math.min(low[axis], value);
        high[axis] = Math.max(high[axis], value);
      }
    }
    return {
      start,
      count,
      centre: low.map((value, axis) => (value + high[axis]) / 2),
      radius: Math.hypot(...low.map((value, axis) => high[axis] - value)) / 2,
    };
  });
}

/** @type {Map<number, ReturnType<typeof buildChunkIndex>>} */
const indexCache = new Map();

/** Same as buildChunkIndex, but built only once per spacing. @param {number} spacing */
export function getChunkIndex(spacing) {
  let entry = indexCache.get(spacing);
  if (!entry) indexCache.set(spacing, (entry = buildChunkIndex(spacing)));
  return entry;
}

/**
 * Height of the drawn triangle at a spot, so the camera never dips under the ground it sees.
 * @param {Float32Array} positions @param {number} spacing @param {number} x @param {number} z chunk position
 */
export function readShapeHeight(positions, spacing, x, z) {
  const quads = CHUNK.size / spacing;
  const gridX = clamp((x + CHUNK.size / 2) / spacing, 0, quads);
  const gridZ = clamp((z + CHUNK.size / 2) / spacing, 0, quads);
  const column = Math.min(Math.floor(gridX), quads - 1);
  const row = Math.min(Math.floor(gridZ), quads - 1);
  const u = gridX - column;
  const v = gridZ - row;
  const corner = (/** @type {number} */ stepX, /** @type {number} */ stepZ) =>
    positions[((row + stepZ) * (quads + 1) + column + stepX) * 3 + 1];
  const b = corner(1, 0);
  const c = corner(0, 1);
  // Each square is two triangles; use the one underneath.
  if (u + v <= 1) {
    const a = corner(0, 0);
    return a + u * (b - a) + v * (c - a);
  }
  const d = corner(1, 1);
  return d + (1 - u) * (c - d) + (1 - v) * (b - d);
}
