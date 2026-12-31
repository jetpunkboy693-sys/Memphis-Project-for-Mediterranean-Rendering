// City layout: turns the plan of a city into streets, sidewalks, plots and planters. No three.js here: the background worker uses it to level the
// land under a city and to plant its trees, and cities.js to draw it. All places are in the city's own metres: from its middle, before it is turned.
import { CITY } from './config.js';
import { PLOT } from './cityDecompresser.js';
import { clamp, createRandom, lerp, smooth } from './shorthands.js';

/** @typedef {import('./cityDecompresser.js').City} City */
/** From x0 to x1 and z0 to z1. @typedef {{ x0: number, x1: number, z0: number, z1: number }} Rect */
/** plot: its PLOT number. faces: 1 = its front looks south, -1 = north. seed: for everything about its house. @typedef {{ x: number, z: number, width: number, depth: number, plot: number, faces: number, seed: number }} Lot */
/** along: 0 = a crossing, 1 = the street runs along x, 2 = along z. @typedef {Rect & { along: number }} Road */
/** isLong: it lies along x. plants: 16-bit numbers of its tree and its two shrubs. @typedef {{ x: number, z: number, isLong: boolean, plants: number[], random: number }} Planter */
/** @typedef {{ blocks: Rect[], roads: Road[], lots: Lot[], planters: Planter[], radius: number, blockAt: (x: number, z: number) => Rect | null }} Layout */

/** @type {WeakMap<City, Layout>} */
const known = new WeakMap();

/** @param {City} city @returns {Layout} */
export function layOutCity(city) {
  let layout = known.get(city);
  if (!layout) known.set(city, (layout = createLayout(city)));
  return layout;
}

/** @param {City} city @returns {Layout} */
function createLayout({ lot, block, road, sidewalk, planters: interval, seed, trees, shrubs, columns, rows, plots }) {
  const [across, deep] = [Math.ceil(columns / block[0]), Math.ceil(rows / block[1])];
  // A block is its plots with a sidewalk around them.
  const size = [block[0] * lot[0] + sidewalk * 2, block[1] * lot[1] + sidewalk * 2];
  const step = [size[0] + road, size[1] + road];
  const start = [-(across * step[0] - road) / 2, -(deep * step[1] - road) / 2];
  const plotAt = (/** @type {number} */ column, /** @type {number} */ row) => (column < columns && row < rows ? plots[row * columns + column] : PLOT.empty);

  /** Blocks with anything on them, by place on the grid. @type {(Rect | null)[]} */
  const grid = Array.from({ length: across * deep }, (_, i) => {
    const [column, row] = [i % across, Math.floor(i / across)];
    const isUsed = Array.from({ length: block[0] * block[1] }, (_, n) => plotAt(column * block[0] + (n % block[0]), row * block[1] + Math.floor(n / block[0]))).some((plot) => plot !== PLOT.empty);
    const [x0, z0] = [start[0] + column * step[0], start[1] + row * step[1]];
    return isUsed ? { x0, x1: x0 + size[0], z0, z1: z0 + size[1] } : null;
  });
  const blockOf = (/** @type {number} */ column, /** @type {number} */ row) => (column >= 0 && row >= 0 && column < across && row < deep ? grid[row * across + column] : null);

  // Streets run around every used block. Each piece is made once, however many blocks lie beside it.
  /** @type {Road[]} */
  const roads = [];
  for (let row = 0; row <= deep; row++) for (let column = 0; column <= across; column++) {
    const [x, z] = [start[0] + column * step[0], start[1] + row * step[1]]; // the corner of a block; the streets lie west and north of it
    const [own, west, north, corner] = [blockOf(column, row), blockOf(column - 1, row), blockOf(column, row - 1), blockOf(column - 1, row - 1)];
    if (own || north) roads.push({ x0: x, x1: x + size[0], z0: z - road, z1: z, along: 1 });
    if (own || west) roads.push({ x0: x - road, x1: x, z0: z, z1: z + size[1], along: 2 });
    if (own || west || north || corner) roads.push({ x0: x - road, x1: x, z0: z - road, z1: z, along: 0 });
  }

  /** @type {Lot[]} */
  const lots = [];
  plots.forEach((plot, i) => {
    if (plot === PLOT.empty) return;
    const [column, row] = [i % columns, Math.floor(i / columns)];
    const place = /** @type {Rect} */ (blockOf(Math.floor(column / block[0]), Math.floor(row / block[1])));
    const inRow = row % block[1];
    lots.push({
      plot,
      x: place.x0 + sidewalk + ((column % block[0]) + 0.5) * lot[0],
      z: place.z0 + sidewalk + (inRow + 0.5) * lot[1],
      width: lot[0],
      depth: lot[1],
      faces: inRow < block[1] / 2 && block[1] > 1 ? -1 : 1, // towards the nearer street
      seed: Math.imul(seed + 1, 0x27d4eb2d) ^ Math.imul(i + 1, 0x165667b1),
    });
  });

  // Planters stand at even distances along the kerb, and stay clear of the corners.
  /** @type {Planter[]} */
  const planters = [];
  const random = createRandom(seed * 7919 + 5);
  const pick = (/** @type {number[]} */ list) => list[Math.floor(random() * list.length)];
  for (const place of grid) {
    if (!place || !interval || !trees.length || !shrubs.length) continue;
    const inset = CITY.planter.fromKerb + CITY.planter.wide / 2;
    for (const isLong of [true, false]) {
      const [low, high] = isLong ? [place.x0, place.x1] : [place.z0, place.z1];
      const room = high - low - CITY.planter.fromCorner * 2;
      const count = Math.floor(room / interval) + 1;
      for (let i = 0; room > 0 && i < count; i++) {
        const along = (low + high) / 2 + (i - (count - 1) / 2) * interval;
        for (const beside of isLong ? [place.z0 + inset, place.z1 - inset] : [place.x0 + inset, place.x1 - inset]) {
          const shrub = pick(shrubs);
          planters.push({ x: isLong ? along : beside, z: isLong ? beside : along, isLong, plants: [pick(trees), shrub, shrub], random: random() });
        }
      }
    }
  }

  const blocks = grid.flatMap((place) => (place ? [place] : []));
  const radius = Math.max(0, ...blocks.map(({ x0, x1, z0, z1 }) => Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)))) + road * 2;
  return {
    blocks, roads, lots, planters, radius,
    blockAt(x, z) {
      const [column, row] = [Math.floor((x - start[0]) / step[0]), Math.floor((z - start[1]) / step[1])];
      const place = blockOf(column, row);
      return place && x <= place.x1 && z <= place.z1 ? place : null;
    },
  };
}

/** World metres to the city's own. @param {City} city @param {number} x @param {number} z */
export function toCity({ x: middleX, z: middleZ, turn }, x, z) {
  const [c, s, offX, offZ] = [Math.cos(turn), Math.sin(turn), x - middleX, z - middleZ];
  return { x: c * offX - s * offZ, z: s * offX + c * offZ };
}
/** And back, as three.js turns things. @param {City} city @param {number} x @param {number} z */
export function fromCity({ x: middleX, z: middleZ, turn }, x, z) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { x: middleX + c * x + s * z, z: middleZ - s * x + c * z };
}

/** How far a spot lies inside the paved part of a city, in metres; below 0 is outside. @param {City} city @param {number} x @param {number} z the city's own metres */
export function depthInCity(city, x, z) {
  let best = -Infinity;
  for (const { x0, x1, z0, z1 } of layOutCity(city).blocks) {
    best = Math.max(best, Math.min(x - x0, x1 - x, z - z0, z1 - z) + city.road);
  }
  return best;
}

/** Levels the ground under cities, and marks it as covered.
 * @param {City[]} cities @param {Float32Array} heights changed in place @param {import('./proceduralGenerator.js').Grid} grid @param {Float32Array | null} inside changed too: metres under something that hides the ground */
export function levelGround(cities, heights, { side, spacing, startX, startZ, shifts }, inside) {
  for (const city of cities) {
    const reach = layOutCity(city).radius + CITY.shoulder + CITY.blend;
    const [x0, x1] = [city.x - reach, city.x + reach].map((x) => clamp(Math.round((x - startX) / spacing), 0, side - 1));
    const [z0, z1] = [city.z - reach, city.z + reach].map((z) => clamp(Math.round((z - startZ) / spacing), 0, side - 1));
    for (let row = z0; row <= z1; row++) for (let column = x0; column <= x1; column++) {
      const spot = row * side + column;
      const { x, z } = toCity(city, startX + column * spacing + (shifts ? shifts[spot * 2] : 0), startZ + row * spacing + (shifts ? shifts[spot * 2 + 1] : 0));
      const within = depthInCity(city, x, z);
      const away = smooth(clamp((-within - CITY.shoulder) / CITY.blend, 0, 1));
      if (away === 1) continue;
      heights[spot] = lerp(city.y - CITY.sink, heights[spot], away);
      if (inside) inside[spot] = Math.max(inside[spot], within);
    }
  }
}

/** Where the plants of all planters stand, in the world. @param {City} city @returns {{ x: number, y: number, z: number, id: number, size: number, random: number }[]} */
export const listCityPlants = (city) => layOutCity(city).planters.flatMap(({ x, z, isLong, plants, random }) => plants.map((id, i) => {
  const off = [0, -1, 1][i] * CITY.planter.shrubAt;
  return { ...fromCity(city, x + (isLong ? off : 0), z + (isLong ? 0 : off)), y: city.y + CITY.kerb + CITY.planter.high - 0.05, id, size: i ? CITY.planter.shrubSize : CITY.planter.treeSize, random: (random + i * 0.31) % 1 };
}));
