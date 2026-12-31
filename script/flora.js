// Flora: decides where plants grow. They stand in blobs: loose groups of one kind, whose place, size and number follow from the
// place in the world, so nothing is stored. It runs in the background worker, together with the rest of a chunk.
// What the plants look like is made in plants.js.
import { CHUNK, FLORA_SEED, GREEN, PLANTS } from './config.js';
import { aboveWater, readTileGround, TILE_SIZE } from './proceduralGenerator.js';
import { clamp, createRandom, lerp } from './shorthands.js';

/** Numbers stored for each plant: x, y, z in its chunk, which of PLANTS it is, its turn, its size, and how slim it is. */
export const PLANT_NUMBERS = 7;
/** Plants are kept by square of land, so that far squares can be skipped as a whole. */
export const CELL_SIZE = 128;
export const CELLS = CHUNK.size / CELL_SIZE;

const FURTHEST = 2000; // metres; past this it makes no difference how far the river is
const SMALLEST = 5; // metres; the smallest blob still has room for one or two trees
const LONELY = 0.3; // share of the single trees that also stand out in the desert
const FACET = CHUNK.vertexSpacing * 2;
const FACETS_ACROSS = CHUNK.size / FACET + 1;
const STEEPEST = 0.6; // metres up per metre; nothing roots on steeper ground

/** @param {import('./proceduralGenerator.js').Shape[]} sheets rivers */
const createRiverRuler = (sheets) => {
  const spots = sheets.flatMap(({ style, parts }) => parts.map(({ x, z, stations }) => ({ x, z, half: style.edges[style.edges.length - 1][0] * stations[0].width })));
  return (/** @type {number} */ x, /** @type {number} */ z) => {
    let best = FURTHEST;
    for (const spot of spots) best = Math.min(best, Math.hypot(x - spot.x, z - spot.z) - spot.half);
    return Math.max(0, best);
  };
};

/** Grows the plants of one chunk. @param {{ tiles: import('./proceduralGenerator.js').TileShape[], greens: Float32Array, rooms: Float32Array }} land greens, rooms: metres from the desert at every facet corner @param {import('./proceduralGenerator.js').Shape[]} sheets rivers nearby
 * @param {number} chunkX @param {number} chunkZ @returns {{ list: Float32Array, starts: Uint16Array }} starts: where the plants of each cell begin */
export function growPlants({ tiles, greens, rooms }, sheets, chunkX, chunkZ) {
  const [west, north] = [(chunkX - 0.5) * CHUNK.size, (chunkZ - 0.5) * CHUNK.size];
  const distToRiver = createRiverRuler(sheets);
  /** @type {number[][][]} */
  const cells = Array.from({ length: CELLS ** 2 }, () => []);
  /** Plants by square of 8 m, to keep them out of each other's way. @type {Map<number, number[][]>} */
  const taken = new Map();
  const square = (/** @type {number} */ x, /** @type {number} */ z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8);

  /** @param {number} x @param {number} z metres from the chunk's north-west corner @param {number} room */
  const isFree = (x, z, room) => {
    for (let i = 0; i < 9; i++) {
      for (const [otherX, , otherZ, kind] of taken.get(square(x, z) + ((i % 3) - 1) * 1000 + Math.floor(i / 3) - 1) ?? []) {
        if (Math.hypot(otherX - x, otherZ - z) < room + PLANTS[kind].room) return false;
      }
    }
    return true;
  };

  PLANTS.forEach(({ room, floats, size, slim, grows }, kind) => {
    const { spacing, chance, radius, density, above, grass, near, far } = grows;
    const likesDesert = grass[1] < 0.1;
    // Blobs lie on a loose grid. Those of the squares around the chunk can reach into it.
    for (let cellZ = Math.floor(north / spacing) - 1; cellZ <= Math.floor((north + CHUNK.size) / spacing) + 1; cellZ++) {
      for (let cellX = Math.floor(west / spacing) - 1; cellX <= Math.floor((west + CHUNK.size) / spacing) + 1; cellX++) {
        const random = createRandom(Math.imul(cellX, 73856093) ^ Math.imul(cellZ, 19349663) ^ Math.imul(kind + FLORA_SEED * 31, 83492791));
        const middleX = (cellX + random()) * spacing;
        const middleZ = (cellZ + random()) * spacing;
        const share = far + (1 - far) * Math.exp(-distToRiver(middleX, middleZ) / near); // sparser away from the river
        if (random() > chance * share) continue;
        const reach = lerp(radius[0], radius[1], random());
        const count = Math.max(1, Math.round(Math.PI * reach * reach * density * lerp(0.6, 1, share)));
        for (let i = 0; i < count; i++) {
          const angle = random() * Math.PI * 2;
          const away = i ? reach * random() ** 0.65 : 0; // one in the middle, and thinner towards the edge
          const [turn, big, thin] = [random() * Math.PI * 2, random(), random()];
          const x = middleX + Math.cos(angle) * away - west;
          const z = middleZ + Math.sin(angle) * away - north;
          if (x < 0 || z < 0 || x >= CHUNK.size || z >= CHUNK.size) continue; // a neighbour's
          if (!likesDesert) {
            // Blobs shrink towards the desert, until only the tree in their middle is left. Right at the border those get rare too.
            const corner = Math.round(z / FACET) * FACETS_ACROSS + Math.round(x / FACET);
            const [green, roomHere] = [greens[corner], rooms[corner]];
            const left = green <= 0 ? 0 : clamp((roomHere - GREEN.fade) / (GREEN.blobs - GREEN.fade), 0, 1);
            if (green <= 0 && grass[0] > 0) continue;
            if (i && away > Math.max(SMALLEST, reach * left)) continue;
            if (green > 0 ? green < GREEN.fade * thin : big > LONELY) continue;
          }
          const [column, row] = [Math.floor(x / TILE_SIZE), Math.floor(z / TILE_SIZE)];
          const tile = tiles[row * CHUNK.tilesPerSide + column];
          const { height, slopeX, slopeZ, spot } = readTileGround(tile.positions, tile.finest, x - column * TILE_SIZE, z - row * TILE_SIZE);
          if (Math.hypot(slopeX, slopeZ) > STEEPEST || (tile.inside && tile.inside[spot] > -4)) continue;
          const water = tile.wet?.[spot] ? tile.positions[spot * 3 + 1] - aboveWater(tile.wet[spot]) : -Infinity;
          const rise = Math.min(height - water, 50); // or no water near
          const green = tile.marks[spot * 4 + 3] / 255;
          if (rise < above[0] || rise > above[1] || green < grass[0] || green > grass[1] || !isFree(x, z, room)) continue;
          const plant = [x, floats ? water : height, z, kind, turn, lerp(size[0], size[1], big), lerp(slim[0], slim[1], thin)];
          const key = square(x, z);
          taken.set(key, [...(taken.get(key) ?? []), plant]);
          cells[Math.floor(z / CELL_SIZE) * CELLS + Math.floor(x / CELL_SIZE)].push(plant);
        }
      }
    }
  });

  const starts = new Uint16Array(cells.length + 1);
  cells.forEach((cell, i) => (starts[i + 1] = starts[i] + cell.length));
  const list = Float32Array.from(cells.flat(2));
  for (let at = 0; at < list.length; at += PLANT_NUMBERS) { // from the corner to the middle of the chunk
    list[at] -= CHUNK.size / 2;
    list[at + 2] -= CHUNK.size / 2;
  }
  return { list, starts };
}
