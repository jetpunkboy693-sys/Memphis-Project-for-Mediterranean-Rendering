// Shape mesh: builds the vertices of one part of a shape, for the chunk that owns it.
import { CHUNK, SHAPE, TEXTURE_SIZE } from '../config.js';

/** @typedef {import('./shapeNetwork.js').Shape} Shape */
/** @typedef {import('./shapeNetwork.js').ShapePart} ShapePart */
/** surface holds the texture position and the texture number of each vertex.
 * @typedef {{ positions: Float32Array, normals: Float32Array, surface: Float32Array, strips: number,
 *   centre: number[], radius: number }} PartShape */

// Vertices sit on a 1/64 m grid. Graphics cards hold those numbers exactly, so parts in
// different chunks meet without the tiniest gap.
const snap = (/** @type {number} */ value) => Math.round(value * 64) / 64;

/** The chunk that draws a part is the one its middle lies in. @param {ShapePart} part */
export const findOwner = (part) => ({ chunkX: Math.round(part.x / CHUNK.size), chunkZ: Math.round(part.z / CHUNK.size) });

/** @param {Shape} shape @param {ShapePart} part @param {number} chunkX @param {number} chunkZ @returns {PartShape} */
export function buildPartShape({ style }, { stations }, chunkX, chunkZ) {
  const { edges, textures } = style;
  const strips = textures.length;
  // Each strip has its own two vertices per station, so its texture and slope stop sharply at the edge.
  const count = stations.length * strips * 2;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const surface = new Float32Array(count * 3);
  // Textures repeat, so whole repeats can be dropped to keep the numbers small.
  const firstRepeat = Math.floor(stations[0].along / TEXTURE_SIZE.metres);
  let at = 0;
  for (const station of stations) {
    const section = edges.map(([across, height]) => [across * station.width, station.y + height * station.depth]);
    for (let strip = 0; strip < strips; strip++) {
      const [start, end] = [section[strip], section[strip + 1]];
      const rise = (end[1] - start[1]) / (end[0] - start[0]);
      // Sideways direction (right, rising) crossed with the direction of travel (forward, climbing).
      const normal = [
        -rise * station.rightX - station.slope * station.rightZ,
        1,
        -rise * station.rightZ + station.slope * station.rightX,
      ];
      const length = Math.hypot(...normal);
      for (const [across, height] of [start, end]) {
        positions[at] = snap(station.x + station.rightX * across) - chunkX * CHUNK.size;
        positions[at + 1] = height;
        positions[at + 2] = snap(station.z + station.rightZ * across) - chunkZ * CHUNK.size;
        normal.forEach((value, axis) => (normals[at + axis] = value / length));
        surface[at] = across / TEXTURE_SIZE.metres;
        surface[at + 1] = station.along / TEXTURE_SIZE.metres - firstRepeat;
        surface[at + 2] = textures[strip];
        at += 3;
      }
    }
  }
  return { positions, normals, surface, strips, ...measureBall(positions) };
}

/** @param {Float32Array} positions */
function measureBall(positions) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  positions.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return {
    centre: low.map((value, axis) => (value + high[axis]) / 2),
    radius: Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2,
  };
}

/** Triangle list for a part. Lower detail skips stations but always keeps the first and last,
 * so parts with different detail still join.
 * @param {number} strips @param {number} stride */
export function buildPartIndex(strips, stride) {
  /** @type {number[]} */
  const index = [];
  const vertexAt = (/** @type {number} */ station, /** @type {number} */ strip, /** @type {number} */ side) =>
    (station * strips + strip) * 2 + side;
  for (let station = 0; station < SHAPE.partSteps; station += stride) {
    for (let strip = 0; strip < strips; strip++) {
      const a = vertexAt(station, strip, 0);
      const b = vertexAt(station, strip, 1);
      const c = vertexAt(station + stride, strip, 0);
      const d = vertexAt(station + stride, strip, 1);
      index.push(a, b, d, d, c, a);
    }
  }
  return Uint16Array.from(index);
}

/** Height of a part at a spot, or null when the spot is not on it.
 * @param {ArrayLike<number>} positions @param {ArrayLike<number>} index full-detail triangles
 * @param {number} x @param {number} z chunk position */
export function readPartHeight(positions, index, x, z) {
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const bx = positions[b] - positions[a];
    const bz = positions[b + 2] - positions[a + 2];
    const cx = positions[c] - positions[a];
    const cz = positions[c + 2] - positions[a + 2];
    const area = bx * cz - cx * bz;
    if (!area) continue;
    const px = x - positions[a];
    const pz = z - positions[a + 2];
    const u = (px * cz - cx * pz) / area;
    const v = (bx * pz - px * bz) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    return positions[a + 1] + u * (positions[b + 1] - positions[a + 1]) + v * (positions[c + 1] - positions[a + 1]);
  }
  return null;
}
