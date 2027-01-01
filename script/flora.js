// Flora: grows single plants along the lines and inside the shapes of plants.bin. Every kind has its own loose grid over the whole world, with room
// for one plant in each square; the drawing decides which of them really stand there. So nothing about a single plant is stored, and
// neighbouring chunks always agree. It runs in the background worker, together with the rest of a chunk.
// What the plants look like is made in plants.js.
import { cutRing } from './biomes.js';
import { CHUNK, FLORA_SEED, PLANTS } from './config.js';
import { PER_HECTARE } from './plantDecompresser.js';
import { aboveWater, metresGreen, readTileGround, TILE_SIZE, valueNoise } from './proceduralGenerator.js';
import { clamp, createRandom, lerp, smooth } from './shorthands.js';

/** Numbers stored for each plant: x, y, z in its chunk, which of PLANTS it is, its turn, its size, and how slim it is. */
export const PLANT_NUMBERS = 7;
/** Plants are kept by square of land, so that far squares can be skipped as a whole. */
export const CELL_SIZE = 128;
export const CELLS = CHUNK.size / CELL_SIZE;

/** Nothing but desert plants grows on sand, except right by the water. The border is ragged, and patches of sand reach into the green; so trees keep this many metres away from it, and small plants a bit less. */
const FROM_SAND = { tree: 80, small: 50, wet: 6 };
const STEEPEST = 0.6; // metres up per metre; nothing roots on steeper ground
const EDGE = 18; // metres over which an area gets thinner towards its edge
const CLUMP_SIZE = 38; // metres

/** Which of PLANTS a 16-bit number stands for. */
export const KIND_BY_ID = new Map(PLANTS.map(({ id }, kind) => [id, kind]));

// ============================================================================
// REACH
// How thickly a line or area is planted at a spot. The chunk is cut into small squares, and each one knows only the pieces of outline near it,
// so asking is quick however long the line is.
// ============================================================================

const SQUARE = 16; // metres
const SQUARES = CHUNK.size / SQUARE;
const CORNER = SQUARE * Math.SQRT1_2; // from a square's middle to its corner

/** Squared distance from a spot to a piece of a line. @param {number[]} piece ax, az, bx, bz @param {number} x @param {number} z */
function distToPieceSq([ax, az, bx, bz], x, z) {
  const [alongX, alongZ] = [bx - ax, bz - az];
  const t = clamp(((x - ax) * alongX + (z - az) * alongZ) / (alongX * alongX + alongZ * alongZ || 1), 0, 1);
  return (ax + alongX * t - x) ** 2 + (az + alongZ * t - z) ** 2;
}

/** Do the lines from p to q and along a piece cross? @param {number[]} piece @param {number} px @param {number} pz @param {number} qx @param {number} qz */
function crosses([ax, az, bx, bz], px, pz, qx, qz) {
  const side = (/** @type {number} */ x, /** @type {number} */ z) => (qx - px) * (z - pz) - (qz - pz) * (x - px) > 0;
  const other = (/** @type {number} */ x, /** @type {number} */ z) => (bx - ax) * (z - az) - (bz - az) * (x - ax) > 0;
  return side(ax, az) !== side(bx, bz) && other(px, pz) !== other(qx, qz);
}

/** @param {import('./plantDecompresser.js').FoundPlanting} line @param {number} west @param {number} north of the chunk */
function measureReach({ rings, isArea, width }, west, north) {
  const reach = isArea ? EDGE : width / 2;
  /** Pieces near each square. @type {Map<number, number[][]>} */
  const near = new Map();
  /** Where an area's outline crosses the middle of each row of squares. @type {number[][]} */
  const crossings = Array.from({ length: isArea ? SQUARES : 0 }, () => []);
  for (const ring of rings) {
    cutRing(ring, (worldAx, worldAz, worldBx, worldBz) => {
      const [ax, az, bx, bz] = [worldAx - west, worldAz - north, worldBx - west, worldBz - north];
      const piece = [ax, az, bx, bz];
      if (isArea) {
        const [top, bottom] = [Math.min(az, bz) / SQUARE - 0.5, Math.max(az, bz) / SQUARE - 0.5];
        for (let row = Math.max(0, Math.ceil(top)); row < Math.min(SQUARES, bottom); row++) crossings[row].push(ax + (((row + 0.5) * SQUARE - az) / (bz - az)) * (bx - ax));
      }
      const range = reach + CORNER;
      const toSquare = (/** @type {number} */ value) => clamp(Math.floor(value / SQUARE), -1, SQUARES);
      for (let row = Math.max(0, toSquare(Math.min(az, bz) - range)); row <= Math.min(SQUARES - 1, toSquare(Math.max(az, bz) + range)); row++) {
        for (let column = Math.max(0, toSquare(Math.min(ax, bx) - range)); column <= Math.min(SQUARES - 1, toSquare(Math.max(ax, bx) + range)); column++) {
          if (distToPieceSq(piece, (column + 0.5) * SQUARE, (row + 0.5) * SQUARE) > range * range) continue;
          const square = row * SQUARES + column;
          const list = near.get(square);
          if (list) list.push(piece);
          else near.set(square, [piece]);
        }
      }
    }, isArea);
  }
  const inside = new Uint8Array(isArea ? SQUARES * SQUARES : 0);
  crossings.forEach((list, row) => {
    list.sort((a, b) => a - b);
    for (let i = 0; i + 1 < list.length; i += 2) {
      for (let column = Math.max(0, Math.ceil(list[i] / SQUARE - 0.5)); column < Math.min(SQUARES, list[i + 1] / SQUARE - 0.5); column++) inside[row * SQUARES + column] = 1;
    }
  });

  return {
    /** Is anything planted in this square? @param {number} square */
    touches: (square) => near.has(square) || inside[square] === 1,
    /** From 0 to 1. @param {number} square the one the spot lies in @param {number} x @param {number} z from the chunk's corner */
    shareAt(square, x, z) {
      const pieces = near.get(square);
      if (!pieces) return inside[square] ? 1 : 0;
      const away = Math.sqrt(pieces.reduce((best, piece) => Math.min(best, distToPieceSq(piece, x, z)), Infinity));
      if (!isArea) return Math.max(0, 1 - (away / reach) ** 2); // thickest right on the line
      const [middleX, middleZ] = [((square % SQUARES) + 0.5) * SQUARE, (Math.floor(square / SQUARES) + 0.5) * SQUARE];
      const isInside = pieces.reduce((side, piece) => side !== crosses(piece, middleX, middleZ, x, z), inside[square] === 1);
      return isInside ? Math.min(1, 0.25 + away / reach) : 0;
    },
  };
}

// ============================================================================
// GROWING
// ============================================================================

/** Grows the plants of one chunk. @param {import('./proceduralGenerator.js').TileShape[]} tiles @param {import('./plantDecompresser.js').FoundPlanting[]} plantings those that touch the chunk
 * @param {ReturnType<typeof import('./cityLayout.js').listCityPlants>} cityPlants plants in planters; they stand exactly where the city says
 * @param {(x: number, z: number) => boolean} [isKept] does a city keep this spot of the world free of wild plants?
 * @param {number} chunkX @param {number} chunkZ @returns {{ list: Float32Array, starts: Uint16Array }} starts: where the plants of each cell begin */
export function growPlants(tiles, plantings, cityPlants, chunkX, chunkZ, isKept = () => false) {
  const [west, north] = [(chunkX - 0.5) * CHUNK.size, (chunkZ - 0.5) * CHUNK.size];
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

  /** @param {number} x @param {number} z @param {number} kind @param {() => number} random */
  function plantAt(x, z, kind, random) {
    const { id, room, floats, size, slim, above, onSand } = PLANTS[kind];
    const [turn, big, thin] = [random() * Math.PI * 2, random(), random()];
    const [column, row] = [Math.floor(x / TILE_SIZE), Math.floor(z / TILE_SIZE)];
    const tile = tiles[row * CHUNK.tilesPerSide + column];
    const { height, slopeX, slopeZ, spot } = readTileGround(tile.positions, tile.finest, x - column * TILE_SIZE, z - row * TILE_SIZE);
    if (Math.hypot(slopeX, slopeZ) > STEEPEST || (tile.inside && tile.inside[spot] > -4)) return;
    const water = tile.wet?.[spot] ? tile.positions[spot * 3 + 1] - aboveWater(tile.wet[spot]) : -Infinity;
    const rise = Math.min(height - water, 50); // or no water near
    if (rise < above[0] || rise > above[1]) return;
    if (!onSand && rise > FROM_SAND.wet) {
      // Without numbers of its own, a tile lies wholly on one side: with grass or without.
      const green = tile.dry ? metresGreen(tile.dry[spot]) : tile.marks[spot * 4 + 3] ? Infinity : -Infinity;
      if (green < (id >> 12 <= 2 ? FROM_SAND.tree : FROM_SAND.small)) return;
    }
    if (!isFree(x, z, room)) return;
    put([x, floats ? water : height, z, kind, turn, lerp(size[0], size[1], big), lerp(slim[0], slim[1], thin)]);
  }

  /** @param {number[]} plant its PLANT_NUMBERS */
  function put(plant) {
    const [x, , z] = plant;
    const key = square(x, z);
    const others = taken.get(key);
    if (others) others.push(plant);
    else taken.set(key, [plant]);
    cells[Math.floor(z / CELL_SIZE) * CELLS + Math.floor(x / CELL_SIZE)].push(plant);
  }

  for (const { x: worldX, y, z: worldZ, id, size, random } of cityPlants) {
    const [x, z, kind] = [worldX - west, worldZ - north, KIND_BY_ID.get(id)];
    if (kind === undefined || x < 0 || z < 0 || x >= CHUNK.size || z >= CHUNK.size) continue; // a neighbour's
    put([x, y, z, kind, random * Math.PI * 2, size * lerp(0.9, 1.1, (random * 7) % 1), 1]);
  }

  // Big trees choose their place first, and small things fill what is left.
  const jobs = plantings.flatMap((line) => {
    const reach = measureReach(line, west, north);
    return line.mix.plants.map(([id, count]) => ({ line, reach, kind: KIND_BY_ID.get(id) ?? -1, id, spacing: 1 / Math.sqrt(count * PER_HECTARE) }));
  }).filter(({ kind }) => kind >= 0).sort((a, b) => PLANTS[b.kind].room - PLANTS[a.kind].room);

  for (const { line: { mix, region }, reach, kind, id, spacing } of jobs) {
    // Go through the small squares that are planted, and in each through the grid of this kind.
    for (let from = 0; from < SQUARES * SQUARES; from++) {
      if (!reach.touches(from)) continue;
      const [left, top] = [west + (from % SQUARES) * SQUARE, north + Math.floor(from / SQUARES) * SQUARE];
      for (let cellZ = Math.floor(top / spacing); cellZ * spacing < top + SQUARE; cellZ++) {
        for (let cellX = Math.floor(left / spacing); cellX * spacing < left + SQUARE; cellX++) {
          const random = createRandom(Math.imul(cellX, 73856093) ^ Math.imul(cellZ, 19349663) ^ Math.imul(id + FLORA_SEED * 31, 83492791));
          const worldX = (cellX + 0.5 + (random() - 0.5) * (1 - mix.order)) * spacing;
          const worldZ = (cellZ + 0.5 + (random() - 0.5) * (1 - mix.order)) * spacing;
          if (worldX < left || worldZ < top || worldX >= left + SQUARE || worldZ >= top + SQUARE) continue; // another square's
          if (worldX < region[0] || worldZ < region[1] || worldX >= region[2] || worldZ >= region[3]) continue; // another region's
          const [x, z] = [worldX - west, worldZ - north];
          const clump = mix.clumps ? lerp(1, smooth(clamp(valueNoise(worldX / CLUMP_SIZE + id, worldZ / CLUMP_SIZE - id) * 1.5 + 0.5, 0, 1)), mix.clumps) : 1;
          if (random() < reach.shareAt(from, x, z) * clump && !isKept(worldX, worldZ)) plantAt(x, z, kind, random);
        }
      }
    }
  }

  const starts = new Uint16Array(cells.length + 1);
  cells.forEach((cell, i) => (starts[i + 1] = starts[i] + cell.length));
  const list = Float32Array.from(cells.flat(2));
  for (let at = 0; at < list.length; at += PLANT_NUMBERS) { // from the corner to the middle of the chunk
    list[at] -= CHUNK.size / 2;
    list[at + 2] -= CHUNK.size / 2;
  }
  return { list, starts };
}
