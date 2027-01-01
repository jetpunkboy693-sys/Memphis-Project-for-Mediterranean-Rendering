// Yards: everything that makes a house look lived in from outside: garden beds, benches and jars behind it, cloth over its door, worn plaster
// on its walls, and cushions and washing on its terrace. Like the house itself, all of it follows from the seed.
// Places are in the house's own metres: the front looks to +z. isFlat: seen from further away, so small things are left out or made simpler.
import { createPile, onWall, PATTERN, shade } from './blocks.js';
import { CITY, HOUSE, INTERIOR, YARD } from './config.js';
import { addFlowers } from './rooms.js';
import { createRandom, lerp } from './shorthands.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Wall} Wall */
/** @typedef {() => number} Random */

const pick = (/** @type {number[][]} */ list, /** @type {Random} */ random) => list[Math.floor(random() * list.length)];

// ============================================================================
// WALLS
// ============================================================================

/** Cloth that hangs over a door or a shop window, falling in three steps. @param {Pile} pile @param {Wall} wall @param {number} from @param {number} to @param {number} high @param {number[]} color */
function addAwning(pile, wall, from, to, high, color) {
  const { deep, drop } = YARD.awning;
  for (let step = 0; step < 3; step++) {
    const top = high - drop * step;
    pile.add(onWall(wall, from, to, top - 0.05, top, (deep / 3) * step, (deep / 3) * (step + 1) + 0.02), color, PATTERN.cloth);
  }
  pile.add(onWall(wall, from, to, high - drop * 2 - 0.2, high - drop * 2 - 0.03, deep, deep + 0.02), color, PATTERN.cloth); // its hanging edge
  for (const at of [from + 0.06, to - 0.06]) pile.add(onWall(wall, at - 0.025, at + 0.025, high - drop * 2 - 0.09, high - drop * 2 - 0.05, 0, deep), HOUSE.wood);
}

/** Dresses the outside of a house. @param {Pile} pile @param {{ walls: Record<string, Wall>, ground: number, floorLines: number[], beamLine: number | null, lowest: number, color: number[], trim: number[] }} house floorLines: heights at which
 * another floor begins. beamLine: height of the beam ends under the roof, or null for none. lowest: where the bare wall begins @param {number} seed @param {boolean} isFlat */
export function dressWalls(pile, { walls, ground, floorLines, beamLine, lowest, color, trim }, seed, isFlat) {
  const random = createRandom(seed ^ 0x71717);
  const { front } = walls;
  const cloth = pick(INTERIOR.cloths, random);

  // --- The front door: a step, cloth above it, and a plant beside it ---
  const door = /** @type {import('./blocks.js').Opening} */ (front.openings.find(({ kind }) => kind === 'door'));
  pile.add(onWall(front, door.from - 0.2, door.to + 0.2, HOUSE.kerb, HOUSE.kerb + 0.08, 0, 0.42), shade(trim, 1.25));
  const hasAwning = random() < YARD.awning.chance;
  if (hasAwning) addAwning(pile, front, door.from - 0.35, door.to + 0.35, ground + 2.72, cloth);
  const shop = front.openings.find(({ kind }) => kind === 'shop');
  if (shop) addAwning(pile, front, shop.from - 0.2, shop.to + 0.2, ground + shop.high + 0.42, cloth);
  const side = random() < 0.5 ? door.from - 0.5 : door.to + 0.5;
  if (random() < 0.6) addFlowers(pile, side, HOUSE.kerb, front.at + 0.38, 1.35, random);

  // --- A ledge where the next floor begins, and the ends of the beams that carry it ---
  for (const line of floorLines) for (const wall of Object.values(walls)) pile.add(onWall(wall, wall.from, wall.to, line - 0.08, line + 0.03, 0, 0.05), trim);
  for (const wall of [front, walls.back]) {
    if (beamLine === null) break;
    const count = Math.floor((wall.to - wall.from - 0.8) / YARD.beams);
    for (let i = 0; i <= count; i++) {
      const at = lerp(wall.from + 0.4, wall.to - 0.4, i / count);
      pile.add(onWall(wall, at - 0.07, at + 0.07, beamLine - 0.14, beamLine, 0, 0.2), HOUSE.wood);
    }
  }

  // --- Places where the plaster has come off, and the mud bricks show ---
  for (const wall of Object.values(walls)) {
    if (random() > YARD.worn) continue;
    const wide = lerp(0.5, 1.1, random());
    const middle = lerp(wall.from + 0.9, wall.to - 0.9, random());
    const high = lerp(0.35, 0.75, random());
    const low = lowest + lerp(0, 0.2, random());
    if (wall.openings.some(({ kind, from, to }) => kind === 'door' && from - 0.3 < middle + wide && to + 0.3 > middle - wide)) continue;
    const brick = shade(color, 0.86);
    pile.add(onWall(wall, middle - wide / 2, middle + wide / 2, low + high * 0.2, low + high * 0.8, 0, 0.012), brick, PATTERN.bricks);
    if (isFlat) continue;
    pile.add(onWall(wall, middle - wide * 0.3, middle + wide * 0.18, low + high * 0.8, low + high, 0, 0.012), brick, PATTERN.bricks);
    pile.add(onWall(wall, middle - wide * 0.15, middle + wide * 0.36, low, low + high * 0.2, 0, 0.012), brick, PATTERN.bricks);
    pile.add(onWall(wall, middle + wide * 0.5, middle + wide * 0.64, low + high * 0.35, low + high * 0.6, 0, 0.012), brick, PATTERN.bricks);
  }
}

// ============================================================================
// GARDEN
// ============================================================================

/** What can grow in a garden bed. x, z: its place; y: the soil. @type {((pile: Pile, x: number, y: number, z: number, random: Random) => void)[]} */
const CROPS = [
  (pile, x, y, z, random) => { // lettuce
    const size = lerp(0.1, 0.15, random());
    pile.add([x - size, x + size, y, y + size, z - size, z + size], shade(YARD.greens[0], lerp(0.9, 1.15, random())));
    pile.add([x - size * 0.55, x + size * 0.55, y + size, y + size * 1.5, z - size * 0.55, z + size * 0.55], shade(YARD.greens[0], 1.3));
  },
  (pile, x, y, z, random) => { // tomatoes on a stake
    const tall = lerp(0.5, 0.7, random());
    pile.add([x - 0.015, x + 0.015, y, y + tall + 0.1, z - 0.015, z + 0.015], HOUSE.wood);
    pile.add([x - 0.1, x + 0.1, y + 0.1, y + tall, z - 0.09, z + 0.09], shade(YARD.greens[1], lerp(0.9, 1.1, random())));
    for (const [offX, up, offZ] of [[0.1, 0.25, 0.04], [-0.1, 0.4, -0.03], [0.02, 0.33, 0.1], [-0.03, 0.2, -0.1]]) pile.add([x + offX - 0.035, x + offX + 0.035, y + up, y + up + 0.07, z + offZ - 0.035, z + offZ + 0.035], YARD.tomato);
  },
  (pile, x, y, z, random) => { // flowers
    const [tall, blossom] = [lerp(0.25, 0.42, random()), pick(INTERIOR.blossoms, random)];
    pile.add([x - 0.08, x + 0.08, y, y + 0.1, z - 0.08, z + 0.08], YARD.greens[1]);
    pile.add([x - 0.015, x + 0.015, y + 0.1, y + tall, z - 0.015, z + 0.015], INTERIOR.leaf);
    pile.add([x - 0.065, x + 0.065, y + tall, y + tall + 0.08, z - 0.065, z + 0.065], blossom);
  },
  (pile, x, y, z, random) => { // onions: thin leaves
    for (let i = 0; i < 3; i++) {
      const [offX, offZ] = [(random() - 0.5) * 0.14, (random() - 0.5) * 0.14];
      pile.add([x + offX - 0.018, x + offX + 0.018, y, y + lerp(0.2, 0.36, random()), z + offZ - 0.018, z + offZ + 0.018], YARD.greens[2]);
    }
  },
];

/** The yard behind a house: packed earth with a raised garden bed along its far edge, and something useful against the wall.
 * @param {Pile} pile @param {{ w: number, back: number, half: number, edge: number }} plot w, back: of the house; half, edge: of its plot @param {number} seed @param {boolean} isFlat */
export function addYard(pile, { w, back, half, edge }, seed, isFlat) {
  const random = createRandom(seed ^ 0x2468a);
  const base = HOUSE.kerb + 0.015;
  const room = back - edge;
  const deep = Math.min(YARD.bed.deep, room - 1.05); // there is always a way through
  if (deep > 0.5) {
    const long = lerp(YARD.bed.long[0], YARD.bed.long[1], random());
    const middle = (random() - 0.5) * (half * 2 - long - 1.6);
    const [x0, x1, z0, z1] = [middle - long / 2, middle + long / 2, edge + 0.08, edge + 0.08 + deep];
    const top = base + YARD.bed.high;
    const rim = random() < 0.5 ? HOUSE.wood : INTERIOR.stone;
    const pattern = rim === HOUSE.wood ? PATTERN.wood : PATTERN.plain;
    pile.add([x0, x1, base - 0.1, top, z0, z1], rim, pattern, true);
    pile.add([x0 + 0.1, x1 - 0.1, base, top + 0.02, z0 + 0.1, z1 - 0.1], YARD.soil);
    if (isFlat) pile.add([x0 + 0.2, x1 - 0.2, top, top + 0.22, z0 + 0.2, z1 - 0.2], YARD.greens[1]);
    else {
      const rows = deep > 0.85 ? 2 : 1;
      const crops = [CROPS[Math.floor(random() * CROPS.length)], CROPS[Math.floor(random() * CROPS.length)]];
      const count = Math.floor((long - 0.4) / YARD.bed.spacing);
      for (let row = 0; row < rows; row++) for (let i = 0; i <= count; i++) {
        crops[i < count / 2 ? 0 : 1](pile, lerp(x0 + 0.25, x1 - 0.25, i / count) + (random() - 0.5) * 0.06, top + 0.02, lerp(z0, z1, (row + 0.5) / rows), random);
      }
    }
  }
  if (isFlat) return;

  // --- Against the back wall: a bench on one side, jars on the other ---
  const turn = random() < 0.5 ? 1 : -1;
  if (random() < 0.7) {
    const [x, wood] = [turn * w * 0.55, pick(INTERIOR.woods, random)];
    pile.add([x - 0.75, x + 0.75, base + 0.38, base + 0.45, back - 0.5, back - 0.08], wood, PATTERN.wood, true);
    for (const leg of [-0.62, 0.62]) pile.add([x + leg - 0.05, x + leg + 0.05, base, base + 0.38, back - 0.46, back - 0.12], shade(wood, 0.8), PATTERN.wood);
  }
  const jars = Math.floor(random() * 4);
  for (let i = 0; i < jars; i++) {
    const [x, size, tall] = [-turn * w * 0.5 + i * 0.52, lerp(0.14, 0.21, random()), lerp(0.4, 0.7, random())];
    const clay = pick(INTERIOR.jars, random);
    pile.add([x - size, x + size, base, base + tall, back - 0.15 - size * 2, back - 0.15], clay, PATTERN.plain, true);
    pile.add([x - size * 0.6, x + size * 0.6, base + tall, base + tall + 0.09, back - 0.15 - size * 1.6, back - 0.15 - size * 0.4], shade(clay, 1.15));
  }
}

// ============================================================================
// TERRACE
// The stairs come up along the back, so all of this stands on the front half. It stays low and open: nothing covers a terrace.
// ============================================================================

/** @param {Pile} pile @param {{ w: number, d: number, roof: number, edge: number, front: Wall }} house edge: top of the low wall around it @param {number} seed */
export function furnishTerrace(pile, { w, d, roof, edge, front }, seed) {
  const random = createRandom(seed ^ 0x33333);
  const turn = random() < 0.5 ? 1 : -1;
  const [near, far] = [0.35, d - 0.4];
  const middle = (near + far) / 2;

  if (random() < YARD.terrace.lounge) {
    // A mat with cushions around a tray of tea.
    const [x, main] = [turn * w * 0.48, pick(INTERIOR.cloths, random)];
    pile.add([x - 1.15, x + 1.15, roof, roof + 0.015, middle - 0.85, middle + 0.85], main);
    pile.add([x - 1, x + 1, roof, roof + 0.022, middle - 0.7, middle + 0.7], INTERIOR.linen);
    pile.add([x - 0.92, x + 0.92, roof, roof + 0.029, middle - 0.62, middle + 0.62], shade(main, 0.85));
    for (const [offX, offZ] of [[-0.75, -0.4], [-0.75, 0.3], [0.75, -0.1], [0, 0.55]]) pile.add([x + offX - 0.22, x + offX + 0.22, roof, roof + 0.15, middle + offZ - 0.22, middle + offZ + 0.22], pick(INTERIOR.cloths, random));
    pile.add([x - 0.26, x + 0.26, roof, roof + 0.16, middle - 0.3, middle + 0.1], pick(INTERIOR.woods, random), PATTERN.wood);
    for (const offX of [-0.13, 0.1]) pile.add([x + offX - 0.05, x + offX + 0.05, roof + 0.16, roof + 0.25, middle - 0.15, middle - 0.05], pick(INTERIOR.jars, random));
  }
  if (random() < YARD.terrace.washing) {
    // Washing on a line.
    const [from, to, high] = [-turn * w * 0.48 - 1.4, -turn * w * 0.48 + 1.4, roof + 1.75];
    for (const pole of [from, to]) pile.add([pole - 0.035, pole + 0.035, roof, high + 0.05, middle - 0.035, middle + 0.035], HOUSE.wood);
    pile.add([from, to, high - 0.01, high + 0.01, middle - 0.008, middle + 0.008], HOUSE.dark);
    for (let at = from + 0.2; at < to - 0.5;) {
      const wide = lerp(0.35, 0.7, random());
      if (at + wide > to - 0.1) break;
      pile.add([at, at + wide, high - lerp(0.5, 0.95, random()), high + 0.015, middle - 0.014, middle + 0.014], random() < 0.45 ? INTERIOR.linen : pick(INTERIOR.cloths, random));
      at += wide + lerp(0.08, 0.3, random());
    }
  }
  if (random() < YARD.terrace.rug) {
    // A rug that airs over the low wall at the front.
    const [at, cloth] = [lerp(-w + 1, w - 2.2, random()), pick(INTERIOR.cloths, random)];
    pile.add(onWall(front, at, at + 1.2, edge, edge + 0.02, -0.19, 0.1), cloth, PATTERN.cloth);
    pile.add(onWall(front, at, at + 1.2, edge - 0.75, edge + 0.02, 0.07, 0.1), cloth, PATTERN.cloth);
  }
  for (const side of [-1, 1]) if (random() < 0.75) addFlowers(pile, side * (w - 0.5), roof, lerp(near, far, random()), 1.3, random);
}

// ============================================================================
// PUBLIC GARDEN
// What an empty plot between houses becomes: paths that cross under a big tree, beds, benches and a well. Its trees and shrubs are real
// plants, which the background worker sets; see listCityPlants.
// ============================================================================

/** @param {import('./cityLayout.js').Lot} lot @returns {import('./blocks.js').Block[][]} its blocks from nearby, and from further away */
export function buildGarden({ x, z, seed }) {
  const { half, path, treeAt } = CITY.garden;
  return [false, true].map((isFlat) => {
    const random = createRandom(seed ^ 0x24680);
    const pile = createPile(x, z, 1);
    const base = HOUSE.kerb + 0.015;
    const rim = pick([INTERIOR.stone, CITY.planterColor, INTERIOR.clay], random);
    // Four quarters of earth, with a low rim. The tiles between them are the paths.
    for (const [sideX, sideZ] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [x0, x1] = [sideX * path * 0.5, sideX * half].sort((a, b) => a - b);
      const [z0, z1] = [sideZ * path * 0.5, sideZ * half].sort((a, b) => a - b);
      pile.add([x0, x1, 0, base + 0.14, z0, z1], rim);
      pile.add([x0 + 0.16, x1 - 0.16, 0, base + 0.15, z0 + 0.16, z1 - 0.16], YARD.lawn);
      if (isFlat) continue;
      // Flowers along the paths.
      const crop = CROPS[2];
      for (let at = 2.2; at < half - 0.5; at += 0.55) {
        if (random() < 0.8) crop(pile, sideX * at, base + 0.15, sideZ * (path * 0.5 + 0.45), random);
        if (random() < 0.8) crop(pile, sideX * (path * 0.5 + 0.45), base + 0.15, sideZ * at, random);
      }
    }
    // A seat around the big tree.
    pile.add([-1.35, 1.35, 0, base + 0.42, -1.35, 1.35], rim, PATTERN.plain, true);
    pile.add([-0.85, 0.85, 0, base + 0.43, -0.85, 0.85], YARD.soil);
    if (isFlat) return pile.blocks;
    // Benches at the ends of one path, and a well or jars in a corner that has no trees.
    for (const side of [-1, 1]) {
      pile.add([side * (half - 1.3) - 0.75, side * (half - 1.3) + 0.75, base + 0.4, base + 0.47, -path * 0.5 - 0.02, -path * 0.5 + 0.4], HOUSE.wood, PATTERN.wood, true);
      for (const leg of [-0.6, 0.6]) pile.add([side * (half - 1.3) + leg - 0.05, side * (half - 1.3) + leg + 0.05, base, base + 0.4, -path * 0.5 + 0.02, -path * 0.5 + 0.34], shade(HOUSE.wood, 0.8), PATTERN.wood);
    }
    const [wellX, wellZ] = [treeAt * 0.62, -treeAt * 0.62];
    pile.add([wellX - 0.6, wellX + 0.6, base, base + 0.75, wellZ - 0.6, wellZ + 0.6], INTERIOR.stone, PATTERN.bricks, true);
    pile.add([wellX - 0.42, wellX + 0.42, base + 0.7, base + 0.76, wellZ - 0.42, wellZ + 0.42], shade(INTERIOR.water, 0.6));
    for (const side of [-1, 1]) pile.add([wellX + side * 0.52 - 0.05, wellX + side * 0.52 + 0.05, base + 0.75, base + 1.9, wellZ - 0.05, wellZ + 0.05], HOUSE.wood, PATTERN.wood);
    pile.add([wellX - 0.6, wellX + 0.6, base + 1.84, base + 1.94, wellZ - 0.06, wellZ + 0.06], HOUSE.wood, PATTERN.wood);
    pile.add([wellX - 0.015, wellX + 0.015, base + 1.05, base + 1.84, wellZ - 0.015, wellZ + 0.015], HOUSE.dark);
    pile.add([wellX - 0.13, wellX + 0.13, base + 0.84, base + 1.08, wellZ - 0.13, wellZ + 0.13], shade(HOUSE.wood, 1.2), PATTERN.wood);
    return pile.blocks;
  });
}
