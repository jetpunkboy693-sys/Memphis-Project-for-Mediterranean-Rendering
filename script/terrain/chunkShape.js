// Chunk shape: builds the raw vertex data for one chunk. No three.js here, so it runs in a worker.
// A chunk is split into tiles. Every tile keeps one full-detail grid of vertices, and lower
// detail levels simply skip grid lines, so changing detail never rebuilds the ground.
import { CHUNK } from '../config.js';
import { clamp } from '../shorthands.js';
import { fitGround } from './shapeGround.js';
import { buildPartShape, findOwner } from './shapeMesh.js';

/** inside: metres within a shape's rim, where the shape covers the ground. Below 0 is outside. keepDetail: never simplify this tile.
 * @typedef {{ positions: Float32Array, normals: Float32Array, colors: Float32Array, inside: Float32Array, keepDetail: boolean,
 *   lowest: number, highest: number }} TileShape */
/** @typedef {{ tiles: TileShape[], parts: import('./shapeMesh.js').PartShape[] }} ChunkShape */

export const TILE_SIZE = CHUNK.size / CHUNK.tilesPerSide;
export const TILE_QUADS = TILE_SIZE / CHUNK.vertexSpacing;
const TILE_SIDE = TILE_QUADS + 1;

/**
 * Everything one chunk draws: its ground, and its own parts of any bigger shapes.
 * Positions are relative to the chunk centre, so numbers stay small.
 * @param {import('./terrainData.js').Terrain} terrain @param {number} chunkX @param {number} chunkZ
 * @returns {ChunkShape}
 */
export function buildChunkShape({ sampler, shapes }, chunkX, chunkZ) {
  const parts = shapes.flatMap((shape) =>
    shape.parts
      .filter((part) => {
        const owner = findOwner(part);
        return owner.chunkX === chunkX && owner.chunkZ === chunkZ;
      })
      .map((part) => buildPartShape(shape, part, chunkX, chunkZ)));
  return { tiles: buildTiles(sampler, shapes, chunkX, chunkZ), parts };
}

/** @param {ReturnType<typeof import('./terrainSampler.js').createTerrainSampler>} sampler
 * @param {import('./shapeNetwork.js').Shape[]} shapes @param {number} chunkX @param {number} chunkZ @returns {TileShape[]} */
function buildTiles(sampler, shapes, chunkX, chunkZ) {
  const spacing = CHUNK.vertexSpacing;
  const half = CHUNK.size / 2;

  // Sample the whole chunk once, plus one ring outside it so lighting matches across chunk borders.
  const side = CHUNK.size / spacing + 3;
  const startX = chunkX * CHUNK.size - half - spacing;
  const startZ = chunkZ * CHUNK.size - half - spacing;
  const ground = Array.from({ length: side * side }, (_, spot) =>
    sampler.sampleGround(startX + (spot % side) * spacing, startZ + Math.floor(spot / side) * spacing));
  const heights = Float32Array.from(ground, (sample) => sample.height);
  const fit = fitGround(shapes, heights, { side, spacing, startX, startZ });

  return Array.from({ length: CHUNK.tilesPerSide ** 2 }, (_, tile) => {
    const firstColumn = (tile % CHUNK.tilesPerSide) * TILE_QUADS;
    const firstRow = Math.floor(tile / CHUNK.tilesPerSide) * TILE_QUADS;
    const positions = new Float32Array(TILE_SIDE ** 2 * 3);
    const normals = new Float32Array(positions.length);
    const colors = new Float32Array(positions.length);
    const inside = new Float32Array(TILE_SIDE ** 2);
    let keepDetail = false;
    let lowest = Infinity;
    let highest = -Infinity;
    for (let vertex = 0; vertex < TILE_SIDE ** 2; vertex++) {
      const column = firstColumn + (vertex % TILE_SIDE);
      const row = firstRow + Math.floor(vertex / TILE_SIDE);
      const spot = (row + 1) * side + column + 1;
      const height = heights[spot];
      const { r, g, b } = ground[spot];
      const slopeX = heights[spot - 1] - heights[spot + 1];
      const slopeZ = heights[spot - side] - heights[spot + side];
      const length = Math.hypot(slopeX, 2 * spacing, slopeZ);
      positions.set([column * spacing - half, height, row * spacing - half], vertex * 3);
      normals.set([slopeX / length, (2 * spacing) / length, slopeZ / length], vertex * 3);
      colors.set([r, g, b], vertex * 3);
      inside[vertex] = fit.inside[spot];
      if (fit.steep[spot]) keepDetail = true;
      lowest = Math.min(lowest, height);
      highest = Math.max(highest, height);
    }
    return { positions, normals, colors, inside, keepDetail, lowest, highest };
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
 * @param {ArrayLike<number>} positions @param {number} x @param {number} z metres from the tile's north-west corner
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
