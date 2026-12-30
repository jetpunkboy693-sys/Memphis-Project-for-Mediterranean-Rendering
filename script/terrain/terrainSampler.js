// Terrain sampler: answers "what is the ground like at this world position?"
// Nearby curve pieces vote, and closer pieces count for much more.
import { TERRAIN } from '../config.js';
import { gridKey } from '../shorthands.js';
import { roughenHeight } from './roughness.js';

/** @typedef {import('./curveNetwork.js').CurvePiece} CurvePiece */
/** @typedef {{ height: number, roughness: number, r: number, g: number, b: number }} GroundSample */

const CELL_SIZE = 64;

/** @param {CurvePiece[]} pieces */
export function createTerrainSampler(pieces) {
  // Look-up grid: each cell lists the pieces that can reach it. Filled only when visited.
  const bucketSize = TERRAIN.influenceRadius;
  /** @type {Map<string, CurvePiece[]>} */
  const buckets = new Map();
  for (const piece of pieces) {
    const key = gridKey(Math.floor(piece.ax / bucketSize), Math.floor(piece.az / bucketSize));
    const bucket = buckets.get(key);
    if (bucket) bucket.push(piece);
    else buckets.set(key, [piece]);
  }
  /** @type {Map<string, CurvePiece[]>} */
  const cells = new Map();

  /** @param {number} cellX @param {number} cellZ */
  function findNearbyPieces(cellX, cellZ) {
    const key = gridKey(cellX, cellZ);
    const known = cells.get(key);
    if (known) return known;

    const centreX = (cellX + 0.5) * CELL_SIZE;
    const centreZ = (cellZ + 0.5) * CELL_SIZE;
    const bucketX = Math.floor(centreX / bucketSize);
    const bucketZ = Math.floor(centreZ / bucketSize);
    /** @type {CurvePiece[]} */
    const nearby = [];
    for (let z = bucketZ - 2; z <= bucketZ + 2; z++) {
      for (let x = bucketX - 2; x <= bucketX + 2; x++) {
        for (const piece of buckets.get(gridKey(x, z)) ?? []) {
          const reach = TERRAIN.influenceRadius + piece.length + CELL_SIZE * Math.SQRT1_2;
          if (Math.hypot(piece.ax - centreX, piece.az - centreZ) <= reach) nearby.push(piece);
        }
      }
    }
    if (cells.size > 4096) cells.clear(); // keeps memory flat on long journeys
    cells.set(key, nearby);
    return nearby;
  }

  /** @param {number} x @param {number} z @param {GroundSample} [out] @returns {GroundSample} */
  function sampleGround(x, z, out = { height: 0, roughness: 0, r: 0, g: 0, b: 0 }) {
    const { base, influenceRadius, softness } = TERRAIN;
    let total = base.weight;
    let height = base.height * total;
    let roughness = base.roughness * total;
    let r = base.color[0] * total;
    let g = base.color[1] * total;
    let b = base.color[2] * total;

    for (const piece of findNearbyPieces(Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE))) {
      // Closest spot on this piece.
      const alongX = piece.bx - piece.ax;
      const alongZ = piece.bz - piece.az;
      let t = ((x - piece.ax) * alongX + (z - piece.az) * alongZ) / (piece.length * piece.length || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const gapX = piece.ax + alongX * t - x;
      const gapZ = piece.az + alongZ * t - z;
      const distSq = gapX * gapX + gapZ * gapZ;
      if (distSq >= influenceRadius * influenceRadius) continue;

      const fade = 1 - Math.sqrt(distSq) / influenceRadius;
      const weight = (piece.length * fade * fade) / (distSq + softness * softness) ** 1.5;
      total += weight;
      height += (piece.ay + (piece.by - piece.ay) * t) * weight;
      roughness += piece.roughness * weight;
      r += piece.color[0] * weight;
      g += piece.color[1] * weight;
      b += piece.color[2] * weight;
    }

    out.roughness = roughness / total;
    out.height = height / total + roughenHeight(x, z, out.roughness);
    out.r = r / total;
    out.g = g / total;
    out.b = b / total;
    return out;
  }

  return { sampleGround };
}
