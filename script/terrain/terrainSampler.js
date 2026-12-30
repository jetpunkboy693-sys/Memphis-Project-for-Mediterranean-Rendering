// Terrain sampler: answers "what is the ground like at this world position?"
// Overlapping field blocks are cross-faded, so there is no visible border between them.
import { TERRAIN } from '../config.js';
import { gridKey, smooth } from '../shorthands.js';
import { FIELD_CHANNELS, solveField } from './groundField.js';
import { patchColor, roughenHeight } from './roughness.js';

/** @typedef {import('./curveNetwork.js').CurvePiece} CurvePiece */
/** @typedef {{ height: number, roughness: number, r: number, g: number, b: number }} GroundSample */

const BLOCK = TERRAIN.fieldBlock; // distance between block centres; each block reaches this far each way
const MAX_BLOCKS = 48; // finished blocks kept in memory, about 0.33 MB each

/** @param {CurvePiece[]} pieces */
export function createTerrainSampler(pieces) {
  // Sort curves into squares, so a block only looks at the ones nearby.
  /** @type {Map<string, CurvePiece[]>} */
  const squares = new Map();
  for (const piece of pieces) {
    const key = gridKey(Math.floor(piece.ax / BLOCK), Math.floor(piece.az / BLOCK));
    const square = squares.get(key);
    if (square) square.push(piece);
    else squares.set(key, [piece]);
  }

  /** @type {Map<string, ReturnType<typeof solveField>>} */
  const blocks = new Map();

  /** @param {number} blockX @param {number} blockZ */
  function getBlock(blockX, blockZ) {
    const key = gridKey(blockX, blockZ);
    let block = blocks.get(key);
    if (block) return block;
    /** @type {CurvePiece[]} */
    const nearby = [];
    for (let z = blockZ - 2; z <= blockZ + 1; z++) {
      for (let x = blockX - 2; x <= blockX + 1; x++) nearby.push(...(squares.get(gridKey(x, z)) ?? []));
    }
    block = solveField(nearby, blockX * BLOCK, blockZ * BLOCK, BLOCK);
    if (blocks.size >= MAX_BLOCKS) blocks.delete(/** @type {string} */ (blocks.keys().next().value)); // drop the oldest
    blocks.set(key, block);
    return block;
  }

  const mix = new Float64Array(FIELD_CHANNELS);

  /** @param {number} x @param {number} z @param {GroundSample} [out] @returns {GroundSample} */
  function sampleGround(x, z, out = { height: 0, roughness: 0, r: 0, g: 0, b: 0 }) {
    const blockX = Math.floor(x / BLOCK);
    const blockZ = Math.floor(z / BLOCK);
    const fadeX = smooth(x / BLOCK - blockX);
    const fadeZ = smooth(z / BLOCK - blockZ);
    mix.fill(0);
    for (let corner = 0; corner < 4; corner++) {
      const right = corner & 1;
      const down = corner >> 1;
      const share = (right ? fadeX : 1 - fadeX) * (down ? fadeZ : 1 - fadeZ);
      if (share <= 0) continue;
      const { values, side } = getBlock(blockX + right, blockZ + down);
      const column = (x - (blockX + right - 1) * BLOCK) / TERRAIN.fieldSpacing;
      const row = (z - (blockZ + down - 1) * BLOCK) / TERRAIN.fieldSpacing;
      const left = Math.min(Math.floor(column), side - 2);
      const top = Math.min(Math.floor(row), side - 2);
      const u = column - left;
      const v = row - top;
      const at = (top * side + left) * FIELD_CHANNELS;
      const below = at + side * FIELD_CHANNELS;
      for (let c = 0; c < FIELD_CHANNELS; c++) {
        mix[c] += share * (
          (values[at + c] * (1 - u) + values[at + FIELD_CHANNELS + c] * u) * (1 - v) +
          (values[below + c] * (1 - u) + values[below + FIELD_CHANNELS + c] * u) * v);
      }
    }
    const patch = patchColor(x, z);
    out.roughness = mix[1];
    out.r = mix[2] * patch;
    out.g = mix[3] * patch;
    out.b = mix[4] * patch;
    out.height = mix[0] + roughenHeight(x, z, out.roughness);
    return out;
  }

  return { sampleGround };
}
