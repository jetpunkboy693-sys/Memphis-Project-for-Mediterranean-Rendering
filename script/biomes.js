// Biomes: which kind of land lies where. Their outlines are drawn as vector shapes made of Bezier curves (assets/terrain/source/biomes.svg),
// and filled in here like a painting: each area gets its biome's number, and later areas lie on top of earlier ones.
// Heights play no part in it, so a mountain can be green and a valley can be desert.
import { REGION_SIZE } from './terrainDecompresser.js';

const SPACING = 16; // metres between the spots of a filled region
const SIDE = REGION_SIZE / SPACING;
const CUTS = 4; // straight pieces that a Bezier curve is filled in as

/** @typedef {import('./terrainDecompresser.js').BiomeArea} BiomeArea */

/** Cuts a ring of handles into short straight pieces. Every curve runs from halfway to one handle to halfway to the next, bending towards the handle between.
 * @param {{ x: number, z: number }[]} handles @param {(ax: number, az: number, bx: number, bz: number) => void} visit @param {boolean} [closed] */
export function cutRing(handles, visit, closed = true) {
  const count = handles.length;
  for (let i = 0; i < count; i++) {
    const [before, own, after] = [handles[closed ? (i + count - 1) % count : Math.max(0, i - 1)], handles[i], handles[closed ? (i + 1) % count : Math.min(count - 1, i + 1)]];
    const [startX, startZ, endX, endZ] = [(before.x + own.x) / 2, (before.z + own.z) / 2, (own.x + after.x) / 2, (own.z + after.z) / 2];
    let [lastX, lastZ] = [startX, startZ];
    for (let cut = 1; cut <= CUTS; cut++) {
      const t = cut / CUTS;
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      const [x, z] = [a * startX + b * own.x + c * endX, a * startZ + b * own.z + c * endZ];
      visit(lastX, lastZ, x, z);
      [lastX, lastZ] = [x, z];
    }
  }
}

/** Fills in the areas of one region. @param {BiomeArea[]} areas @param {number} regionX @param {number} regionZ
 * @returns {Uint8Array} the number of the biome at every spot, row by row */
export function fillBiomes(areas, regionX, regionZ) {
  const map = new Uint8Array(SIDE * SIDE);
  const [cornerX, cornerZ] = [regionX * REGION_SIZE, regionZ * REGION_SIZE];
  for (const { biome, rings } of areas) {
    /** Where the outline crosses each row. @type {number[][]} */
    const crossings = Array.from({ length: SIDE }, () => []);
    for (const ring of rings) {
      cutRing(ring, (ax, az, bx, bz) => {
        if (az > bz) [ax, az, bx, bz] = [bx, bz, ax, az];
        const [top, bottom] = [(az - cornerZ) / SPACING, (bz - cornerZ) / SPACING];
        for (let row = Math.max(0, Math.ceil(top)); row < Math.min(SIDE, bottom); row++) {
          crossings[row].push((ax + ((row - top) / (bottom - top)) * (bx - ax) - cornerX) / SPACING);
        }
      });
    }
    crossings.forEach((list, row) => {
      list.sort((a, b) => a - b);
      for (let i = 0; i + 1 < list.length; i += 2) {
        const [from, to] = [Math.max(0, Math.ceil(list[i])), Math.min(SIDE, Math.ceil(list[i + 1]))];
        if (from < to) map.fill(biome, row * SIDE + from, row * SIDE + to);
      }
    });
  }
  return map;
}

/** Adds up a plane over a sliding window, once along the rows and once along the columns. The edges, which it cannot fill, are cut off.
 * @param {Float32Array} plane @param {number} width @param {number} depth @param {number} reach spots to each side */
function sumOver(plane, width, depth, reach) {
  const window = reach * 2 + 1;
  const [innerWidth, innerDepth] = [width - reach * 2, depth - reach * 2];
  const rows = new Float32Array(innerWidth * depth);
  for (let row = 0; row < depth; row++) {
    let sum = 0;
    for (let column = 0; column < width; column++) {
      sum += plane[row * width + column];
      if (column >= window) sum -= plane[row * width + column - window];
      if (column >= window - 1) rows[row * innerWidth + column - window + 1] = sum;
    }
  }
  const out = new Float32Array(innerWidth * innerDepth);
  for (let column = 0; column < innerWidth; column++) {
    let sum = 0;
    for (let row = 0; row < depth; row++) {
      sum += rows[row * innerWidth + column];
      if (row >= window) sum -= rows[(row - window) * innerWidth + column];
      if (row >= window - 1) out[(row - window + 1) * innerWidth + column] = sum;
    }
  }
  return out;
}

/** @typedef {ReturnType<typeof createBiomeMap>} BiomeMap */

/** @param {(regionX: number, regionZ: number) => Uint8Array | null} getRegion a filled region, or null where nothing is drawn */
export function createBiomeMap(getRegion) {
  /** Numbers of the biomes in a rectangle of spots. @param {number} firstColumn @param {number} firstRow @param {number} width @param {number} depth */
  function readNumbers(firstColumn, firstRow, width, depth) {
    const numbers = new Uint8Array(width * depth);
    for (let regionZ = Math.floor(firstRow / SIDE); regionZ * SIDE < firstRow + depth; regionZ++) {
      for (let regionX = Math.floor(firstColumn / SIDE); regionX * SIDE < firstColumn + width; regionX++) {
        const region = getRegion(regionX, regionZ);
        if (!region) continue; // all of it is biome 0
        const [left, top] = [regionX * SIDE, regionZ * SIDE];
        const [from, to] = [Math.max(left, firstColumn), Math.min(left + SIDE, firstColumn + width)];
        for (let row = Math.max(top, firstRow); row < Math.min(top + SIDE, firstRow + depth); row++) {
          const start = (row - top) * SIDE - left;
          numbers.set(region.subarray(start + from, start + to), (row - firstRow) * width + from - firstColumn);
        }
      }
    }
    return numbers;
  }

  return {
    /** The number of the biome at a place. @param {number} x @param {number} z */
    readBiome: (x, z) => readNumbers(Math.round(x / SPACING), Math.round(z / SPACING), 1, 1)[0],

    /** How much of each biome there is around every spot of a grid, from 0 to 1. All of them together make 1.
     * @param {number} startX @param {number} startZ whole multiples of the spacing @param {number} width @param {number} depth spots
     * @param {number} spacing a multiple of 16 m @param {number} blend metres to each side of an outline over which two biomes mix @returns {Map<number, Float32Array>} */
    readShares(startX, startZ, width, depth, spacing, blend) {
      const reach = Math.round(blend / 2 / SPACING);
      const step = spacing / SPACING;
      const [fineWidth, fineDepth] = [(width - 1) * step + 1, (depth - 1) * step + 1];
      const [wide, deep] = [fineWidth + reach * 4, fineDepth + reach * 4];
      const numbers = readNumbers(startX / SPACING - reach * 2, startZ / SPACING - reach * 2, wide, deep);
      /** @type {Map<number, Float32Array>} */
      const shares = new Map();
      const present = [...new Set(numbers)];
      for (const biome of present) {
        const share = new Float32Array(width * depth);
        shares.set(biome, share);
        if (present.length === 1) {
          share.fill(1);
          continue;
        }
        // Twice over a window gives a soft slope without corners. The sums stay whole numbers, so every chunk gets exactly the same.
        const once = sumOver(Float32Array.from(numbers, (number) => Number(number === biome)), wide, deep, reach);
        const twice = sumOver(once, wide - reach * 2, deep - reach * 2, reach);
        for (let row = 0; row < depth; row++) for (let column = 0; column < width; column++) share[row * width + column] = twice[row * step * fineWidth + column * step] / (reach * 2 + 1) ** 4;
      }
      return shares;
    },
  };
}
