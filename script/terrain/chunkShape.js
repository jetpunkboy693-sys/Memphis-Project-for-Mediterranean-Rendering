// Chunk shape: builds the raw vertex data for one chunk. No three.js here, so it runs in a worker.
// A chunk is split into tiles. Every tile keeps one full-detail grid of vertices, and lower
// detail levels simply skip grid lines, so changing detail never rebuilds the ground.
import { CHUNK } from '../config.js';
import { clamp } from '../shorthands.js';

/** @typedef {ReturnType<typeof import('./terrainSampler.js').createTerrainSampler>} TerrainSampler */
/** @typedef {{ positions: Float32Array, normals: Float32Array, colors: Float32Array, lowest: number, highest: number }} TileShape */

export const TILE_SIZE = CHUNK.size / CHUNK.tilesPerSide;
export const TILE_QUADS = TILE_SIZE / CHUNK.vertexSpacing;
const TILE_SIDE = TILE_QUADS + 1;

/**
 * Vertices of every tile, row by row. Positions are relative to the chunk centre, so numbers stay small.
 * @param {TerrainSampler} sampler @param {number} chunkX @param {number} chunkZ
 * @returns {TileShape[]}
 */
export function buildChunkShape(sampler, chunkX, chunkZ) {
  const spacing = CHUNK.vertexSpacing;
  const half = CHUNK.size / 2;

  // Sample the whole chunk once, plus one ring outside it so lighting matches across chunk borders.
  const side = CHUNK.size / spacing + 3;
  const ground = Array.from({ length: side * side }, (_, spot) =>
    sampler.sampleGround(
      chunkX * CHUNK.size - half + ((spot % side) - 1) * spacing,
      chunkZ * CHUNK.size - half + (Math.floor(spot / side) - 1) * spacing,
    ));

  return Array.from({ length: CHUNK.tilesPerSide ** 2 }, (_, tile) => {
    const firstColumn = (tile % CHUNK.tilesPerSide) * TILE_QUADS;
    const firstRow = Math.floor(tile / CHUNK.tilesPerSide) * TILE_QUADS;
    const positions = new Float32Array(TILE_SIDE ** 2 * 3);
    const normals = new Float32Array(positions.length);
    const colors = new Float32Array(positions.length);
    let lowest = Infinity;
    let highest = -Infinity;
    for (let vertex = 0; vertex < TILE_SIDE ** 2; vertex++) {
      const column = firstColumn + (vertex % TILE_SIDE);
      const row = firstRow + Math.floor(vertex / TILE_SIDE);
      const spot = (row + 1) * side + column + 1;
      const { height, r, g, b } = ground[spot];
      const slopeX = ground[spot - 1].height - ground[spot + 1].height;
      const slopeZ = ground[spot - side].height - ground[spot + side].height;
      const length = Math.hypot(slopeX, 2 * spacing, slopeZ);
      positions.set([column * spacing - half, height, row * spacing - half], vertex * 3);
      normals.set([slopeX / length, (2 * spacing) / length, slopeZ / length], vertex * 3);
      colors.set([r, g, b], vertex * 3);
      lowest = Math.min(lowest, height);
      highest = Math.max(highest, height);
    }
    return { positions, normals, colors, lowest, highest };
  });
}

/**
 * Triangle list for one tile. Where a neighbour is coarser, border vertices slide onto the
 * neighbour's vertices, so both sides share the same edge and no gap can open.
 * @param {number} stride this tile's stride
 * @param {number[]} edges stride to match along the north, south, west and east borders
 */
export function buildTileIndex(stride, edges) {
  const [north, south, west, east] = edges;
  const vertexAt = (/** @type {number} */ column, /** @type {number} */ row) => {
    if (row === 0) column = slideTo(column, north);
    else if (row === TILE_QUADS) column = slideTo(column, south);
    else if (column === 0) row = slideTo(row, west);
    else if (column === TILE_QUADS) row = slideTo(row, east);
    return row * TILE_SIDE + column;
  };
  /** @type {number[]} */
  const index = [];
  const addTriangle = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => {
    if (a !== b && b !== c && c !== a) index.push(a, b, c); // sliding can squash a triangle flat
  };
  for (let row = 0; row < TILE_QUADS; row += stride) {
    for (let column = 0; column < TILE_QUADS; column += stride) {
      const a = vertexAt(column, row);
      const b = vertexAt(column + stride, row);
      const c = vertexAt(column, row + stride);
      const d = vertexAt(column + stride, row + stride);
      // The last corner colours the whole triangle. Ending on a and d gives neighbours different corners.
      addTriangle(c, b, a);
      addTriangle(b, c, d);
    }
  }
  return Uint16Array.from(index);
}

/** Nearest multiple of `stride`; ties go to the closer corner. @param {number} step @param {number} stride */
const slideTo = (step, stride) =>
  (step < TILE_QUADS / 2 ? Math.ceil(step / stride - 0.5) : Math.floor(step / stride + 0.5)) * stride;

/**
 * Height of the full-detail triangle at a spot, so the camera never dips under the ground it sees.
 * @param {Float32Array} positions @param {number} x @param {number} z metres from the tile's north-west corner
 */
export function readTileHeight(positions, x, z) {
  const gridX = clamp(x / CHUNK.vertexSpacing, 0, TILE_QUADS);
  const gridZ = clamp(z / CHUNK.vertexSpacing, 0, TILE_QUADS);
  const column = Math.min(Math.floor(gridX), TILE_QUADS - 1);
  const row = Math.min(Math.floor(gridZ), TILE_QUADS - 1);
  const u = gridX - column;
  const v = gridZ - row;
  const corner = (/** @type {number} */ stepX, /** @type {number} */ stepZ) =>
    positions[((row + stepZ) * TILE_SIDE + column + stepX) * 3 + 1];
  const b = corner(1, 0);
  const c = corner(0, 1);
  // Each square is two triangles that meet along b-c; use the one underneath.
  const far = u + v <= 1 ? corner(0, 0) : corner(1, 1);
  const [alongB, alongC] = u + v <= 1 ? [u, v] : [1 - v, 1 - u];
  return far + alongB * (b - far) + alongC * (c - far);
}
