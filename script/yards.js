// Yards: what makes a building look lived in from outside. The garden behind it, the court in an L or a U, and what stands on its terraces: washing that dries
// in the wind, cushions, a dovecote. Also the public gardens, and the alleys between houses. Like the house itself, all of it follows from the seed.
// detail: 0 = from nearby, 1 = from further away, where small things are left out.
import { createPile, onFace, overlaps, pick, PATTERN, shade } from './blocks.js';
import { CITY, HOUSE, INTERIOR, YARD } from './config.js';
import { CRAFTS } from './crafts.js';
import { addFlowers, CROPS } from './furniture.js';
import { createRandom, lerp } from './shorthands.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Rect} Rect */
/** @typedef {import('./housePlan.js').Plan} Plan */
/** @typedef {() => number} Random */

// ============================================================================
// GARDENS OF A HOUSE
// ============================================================================

const BASE = HOUSE.kerb + 0.015;

/** A raised bed with two kinds of plants in rows. @param {Pile} pile @param {Rect} area @param {number} detail @param {Random} random */
function addBed(pile, { x0, x1, z0, z1 }, detail, random) {
  const top = BASE + YARD.bed.high;
  const rim = random() < 0.5 ? HOUSE.wood : INTERIOR.stone;
  pile.add([x0, x1, 0, top, z0, z1], rim, rim === HOUSE.wood ? PATTERN.wood : PATTERN.bricks, { solid: true });
  pile.add([x0 + 0.1, x1 - 0.1, BASE, top + 0.02, z0 + 0.1, z1 - 0.1], YARD.soil, PATTERN.earth);
  if (detail) return pile.add([x0 + 0.2, x1 - 0.2, top, top + 0.24, z0 + 0.2, z1 - 0.2], YARD.greens[1], PATTERN.leaves, { flare: -0.06 });
  const crops = [pick(CROPS, random), pick(CROPS, random)];
  const [wide, deep] = [x1 - x0, z1 - z0];
  const [across, along] = [Math.max(1, Math.floor((wide - 0.3) / YARD.bed.spacing)), Math.max(1, Math.floor((deep - 0.3) / YARD.bed.spacing))];
  for (let row = 0; row < along; row++) for (let i = 0; i < across; i++) {
    crops[(wide > deep ? i < across / 2 : row < along / 2) ? 0 : 1](pile, lerp(x0 + 0.15, x1 - 0.15, (i + 0.5) / across) + (random() - 0.5) * 0.06, top + 0.02, lerp(z0 + 0.15, z1 - 0.15, (row + 0.5) / along), random);
  }
}

/** A small pool with lotus. @param {Pile} pile @param {number} x @param {number} z @param {number} half @param {number} detail @param {Random} random */
function addPool(pile, x, z, half, detail, random) {
  pile.add([x - half, x + half, 0, BASE + 0.3, z - half * 0.75, z + half * 0.75], INTERIOR.stone, PATTERN.plain, { solid: true });
  pile.add([x - half + 0.16, x + half - 0.16, BASE, BASE + 0.31, z - half * 0.75 + 0.16, z + half * 0.75 - 0.16], [74, 132, 142], PATTERN.water);
  if (detail) return;
  for (let i = 0; i < 5; i++) {
    const [atX, atZ] = [x + (random() - 0.5) * (half * 2 - 0.8), z + (random() - 0.5) * (half * 1.5 - 0.8)];
    pile.round(atX, BASE + 0.3, atZ, 0.14, 0.025, 'plate', YARD.greens[1]);
    if (i % 2) pile.blossom(atX, BASE + 0.35, atZ, 0.12, [232, 196, 214], 0.1);
  }
}

/** A bench below a roof of sticks with leaves on it. @param {Pile} pile @param {Rect} area @param {Random} random */
function addPergola(pile, { x0, x1, z0, z1 }, random) {
  const wood = pick(INTERIOR.woods, random);
  const high = BASE + 2.35;
  for (const x of [x0 + 0.1, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) pile.round(x, BASE, z, 0.06, 2.35, 'pole', shade(wood, 0.85), PATTERN.wood, { solid: true });
  for (const z of [z0 + 0.1, z1 - 0.1]) pile.add([x0 - 0.1, x1 + 0.1, high, high + 0.09, z - 0.05, z + 0.05], wood, PATTERN.wood);
  for (let x = x0 + 0.05; x < x1; x += 0.34) pile.add([x - 0.025, x + 0.025, high + 0.09, high + 0.15, z0 - 0.15, z1 + 0.15], shade(wood, 1.12), PATTERN.wood);
  for (let i = 0; i < 9; i++) pile.round(lerp(x0, x1, random()), high + 0.04, lerp(z0, z1, random()), lerp(0.22, 0.4, random()), 0.26, 'cushion', shade(INTERIOR.leaf, lerp(0.9, 1.2, random())), PATTERN.leaves);
  pile.add([x0 + 0.3, x1 - 0.3, BASE + 0.38, BASE + 0.45, z0 + 0.15, z0 + 0.55], wood, PATTERN.wood, { solid: true });
  for (const x of [x0 + 0.4, x1 - 0.46]) pile.add([x, x + 0.06, BASE, BASE + 0.38, z0 + 0.18, z0 + 0.52], shade(wood, 0.8), PATTERN.wood);
}

/** The ground around a house: its yard at the back, and a court wherever a corner of the house is left out.
 * @param {Pile} pile @param {import('./cityLayout.js').Lot} lot @param {Plan} plan @param {number} detail @param {Random} random */
export function addYard(pile, { width, depth, reach = 0, dock = 0 }, { back, front, half, xs, zs, columns, rows, heights, kind }, detail, random) {
  pile.add([-width / 2, width / 2, 0, BASE, -depth / 2, front], YARD.earth, PATTERN.earth);
  pile.add([-width / 2, width / 2, 0, BASE, front, depth / 2], CITY.sandstone, PATTERN.paving);
  // Just below the sidewalk, which covers its end wherever the street comes nearer.
  if (reach) pile.add([-width / 2, width / 2, 0, HOUSE.kerb - 0.005, depth / 2, depth / 2 + reach + 0.2], CITY.sandstone, PATTERN.paving);

  // --- Behind the house: a bed along the far edge, and always a way past it ---
  const room = back + depth / 2;
  const deep = Math.min(YARD.bed.deep, room - 1);
  if (kind.craft) CRAFTS[kind.craft - 1].build({ pile, yard: { x0: -width / 2 + 0.3, x1: width / 2 - 0.3, z0: -depth / 2 + 0.1, z1: back }, base: BASE, dock, detail, random });
  else if (deep > 0.5) {
    const long = Math.min(lerp(YARD.bed.long[0], YARD.bed.long[1], random()), half * 2 - 1.4);
    const middle = (random() - 0.5) * (half * 2 - long - 1);
    addBed(pile, { x0: middle - long / 2, x1: middle + long / 2, z0: -depth / 2 + 0.1, z1: -depth / 2 + 0.1 + deep }, detail, random);
  }
  // --- Courts ---
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    if (heights[row * columns + column]) continue;
    const area = { x0: xs[column] + 0.5, x1: xs[column + 1] - 0.5, z0: zs[row] + 0.5, z1: zs[row + 1] - 0.5 };
    const [x, z] = [(area.x0 + area.x1) / 2, (area.z0 + area.z1) / 2];
    const choice = random();
    pile.add([area.x0 - 0.3, area.x1 + 0.3, 0, BASE + 0.012, area.z0 - 0.3, area.z1 + 0.3], choice < 0.35 ? YARD.lawn : CITY.sandstone, choice < 0.35 ? PATTERN.lawn : PATTERN.paving);
    if (choice < 0.35) {
      addBed(pile, { x0: area.x0, x1: area.x0 + 1, z0: area.z0, z1: area.z1 }, detail, random);
      if (!detail) addPergola(pile, { x0: area.x1 - 1.9, x1: area.x1, z0: area.z0, z1: area.z0 + 1.7 }, random);
    } else if (choice < 0.7) addPool(pile, x, z, 1.15, detail, random);
    else if (!detail) addPergola(pile, { x0: x - 1.3, x1: x + 1.3, z0: z - 0.9, z1: z + 0.9 }, random);
    if (detail) continue;
    for (const [sideX, sideZ] of [[1, 1], [-1, 1], [1, -1]]) if (random() < 0.7) addFlowers(pile, x + sideX * (x - area.x0 - 0.1), BASE, z + sideZ * (z - area.z0 - 0.1), 1.3, random);
  }
}

// ============================================================================
// TERRACES
// ============================================================================

/** A line of washing. The cloths hang in two parts, and the graphics card lets the wind move them, the lower part most (PATTERN.laundry).
 * @param {Pile} pile @param {number} x @param {number} y @param {number} z @param {number} half length @param {boolean} isTurned runs along z @param {number} detail @param {Random} random */
function hangWashing(pile, x, y, z, half, isTurned, detail, random) {
  const high = y + 1.85;
  const put = (/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ low, /** @type {number} */ top, /** @type {number} */ thick, /** @type {number[]} */ color, /** @type {number} */ pattern = PATTERN.plain, extra = 0) =>
    pile.add(isTurned ? [x - thick, x + thick, low, top, z + from, z + to] : [x + from, x + to, low, top, z - thick, z + thick], color, pattern, { extra });
  for (const end of [-half, half]) {
    const [atX, atZ] = isTurned ? [x, z + end] : [x + end, z];
    pile.round(atX, y, atZ, 0.04, 1.95, 'pole', HOUSE.wood, PATTERN.wood);
    pile.round(atX, y, atZ, 0.16, 0.14, 'dome', INTERIOR.stone);
  }
  put(-half, half, high - 0.008, high + 0.008, 0.008, HOUSE.dark);
  const cloth = (/** @type {number} */ from, /** @type {number} */ wide, /** @type {number} */ long, /** @type {number[]} */ color) => {
    for (const [top, low] of detail ? [[0, 1]] : [[0, 0.5], [0.5, 1]]) put(from, from + wide, high - long * low, high - long * top + (top ? 0 : 0.02), 0.012, color, PATTERN.laundry, long * ((top + low) / 2));
  };
  for (let at = -half + 0.18; at < half - 0.5;) {
    const isShirt = random() < 0.4;
    const wide = isShirt ? 0.5 : lerp(0.45, 0.85, random());
    if (at + wide > half - 0.1) break;
    const color = random() < 0.4 ? INTERIOR.linen : pick(INTERIOR.cloths, random);
    if (isShirt) { // a tunic with short sleeves
      cloth(at + 0.1, 0.3, 0.8, color);
      cloth(at, 0.1, 0.26, shade(color, 0.94));
      cloth(at + 0.4, 0.1, 0.26, shade(color, 0.94));
    } else cloth(at, wide, lerp(0.6, 1.15, random()), color);
    at += wide + lerp(0.08, 0.24, random());
  }
}

/** A round tower for doves, as on roofs by the Nile. @param {Pile} pile @param {number} x @param {number} y @param {number} z */
function addDovecote(pile, x, y, z) {
  const clay = shade(INTERIOR.clay, 1.12);
  pile.round(x, y, z, 0.62, 1.1, 'pole', clay, PATTERN.bricks, { solid: true });
  pile.round(x, y + 1.1, z, 0.62, 0.9, 'dome', shade(clay, 1.06), PATTERN.bricks);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.3;
    for (const up of [0.45, 0.85]) pile.round(x + Math.cos(angle) * 0.57, y + up, z + Math.sin(angle) * 0.57, 0.075, 0.13, 'pole', HOUSE.dark);
  }
  pile.round(x + 0.1, y + 1.97, z, 0.06, 0.1, 'ball', [236, 232, 226]);
  pile.round(x + 0.17, y + 2.04, z, 0.035, 0.06, 'ball', [236, 232, 226]);
}

/** Every house hangs its washing on a terrace. Other cells get cushions, a dovecote or pots. Nothing covers a terrace, and doors and stairs stay free.
 * @param {Pile} pile @param {Plan} plan @param {number} detail @param {Random} random */
export function furnishTerraces(pile, { terraces, xs, zs, hall, stories, walls, stairs }, detail, random) {
  if (!stairs) return; // nobody lives here, and nobody gets up there; see addRoofThings in stores.js
  /** In front of doors. @type {(Rect & { level: number })[]} */
  const kept = walls.flatMap((wall) => wall.openings.flatMap(({ from, to, kind }) => {
    if (kind !== 'door' || !wall.floor) return [];
    const [x0, x1, , , z0, z1] = onFace(wall, from - 0.1, to + 0.1, 0, 1, 0, 1.1);
    return [{ x0, x1, z0, z1, level: wall.floor }];
  }));
  const places = terraces.flatMap(({ level, y, cells }) => cells.map(({ column, row }) => {
    const isHall = level === stories && column === hall.column && row === hall.row;
    return { level, y, isHall, area: { x0: xs[column] + 0.35, x1: xs[column + 1] - 0.35, z0: zs[row] + 0.35, z1: zs[row + 1] - 0.35 } };
  }));
  // The washing goes where the most sun is: on the highest roof without stairs.
  const order = places.filter(({ isHall }) => !isHall).sort((a, b) => b.level - a.level || b.area.z0 - a.area.z0);
  order.forEach(({ level, y, area }, number) => {
    const [x, z, wide, deep] = [(area.x0 + area.x1) / 2, (area.z0 + area.z1) / 2, area.x1 - area.x0, area.z1 - area.z0];
    const isFree = (/** @type {Rect} */ spot) => !kept.some((other) => other.level === level && overlaps(other, spot));
    const choice = number ? random() : 0;
    if (choice < YARD.terrace.washing) {
      const isTurned = deep > wide;
      const half = Math.min(Math.max(wide, deep) / 2 - 0.1, 1.9);
      hangWashing(pile, x, y, z, half, isTurned, detail, random);
      return;
    }
    if (choice < YARD.terrace.lounge) {
      if (detail || !isFree({ x0: x - 1.2, x1: x + 1.2, z0: z - 1, z1: z + 1 })) return;
      pile.add([x - 1.15, x + 1.15, y, y + 0.018, z - 0.95, z + 0.95], pick(INTERIOR.cloths, random), PATTERN.rug);
      pile.round(x, y, z, 0.12, 0.22, 'papyrus', HOUSE.wood, PATTERN.wood);
      pile.round(x, y + 0.22, z, 0.36, 0.05, 'pole', pick(INTERIOR.woods, random), PATTERN.wood);
      pile.round(x + 0.06, y + 0.27, z, 0.07, 0.17, 'vase', HOUSE.gold, PATTERN.metal);
      for (const [offX, offZ] of [[-0.75, 0.1], [0.75, -0.1], [0.1, 0.68], [-0.15, -0.68]]) pile.round(x + offX, y + 0.01, z + offZ, 0.25, 0.17, 'cushion', pick(INTERIOR.cloths, random));
    } else if (choice < YARD.terrace.doves && isFree({ x0: x - 0.7, x1: x + 0.7, z0: z - 0.7, z1: z + 0.7 })) addDovecote(pile, x, y, z);
  });
  if (detail) return;
  for (const { y, area, isHall, level } of places) for (const [x, z] of [[area.x0, area.z0], [area.x1, area.z1], [area.x0, area.z1], [area.x1, area.z0]]) {
    const spot = { x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 };
    if (random() > YARD.terrace.pots || kept.some((other) => other.level === level && overlaps(other, spot))) continue;
    if (isHall && stairs && overlaps({ ...stairs.zone, z1: stairs.zone.z1 + 1.2 }, spot)) continue;
    addFlowers(pile, x, y, z, 1.25, random);
  }
}

// ============================================================================
// PUBLIC GARDENS
// Paths that cross under a big tree, beds, benches and a well. The trees are real plants, which the background worker sets; see listCityPlants.
// ============================================================================

/** @param {import('./cityLayout.js').Garden} garden @param {number} detail */
export function buildGarden({ width, depth, seed }, detail) {
  const { path, edge } = CITY.garden;
  const random = createRandom(seed ^ 0x24680);
  const pile = createPile();
  pile.part = -2;
  const rim = pick([INTERIOR.stone, CITY.planterColor, INTERIOR.clay], random);
  const [halfX, halfZ] = [width / 2 - edge, depth / 2 - edge];
  pile.add([-width / 2, width / 2, 0, BASE, -depth / 2, depth / 2], CITY.sandstone, PATTERN.paving);
  for (const sideX of [1, -1]) for (const sideZ of [1, -1]) {
    const [x0, x1] = [sideX * path * 0.5, sideX * halfX].sort((a, b) => a - b);
    const [z0, z1] = [sideZ * path * 0.5, sideZ * halfZ].sort((a, b) => a - b);
    pile.add([x0, x1, 0, BASE + 0.12, z0, z1], rim);
    pile.add([x0 + 0.16, x1 - 0.16, 0, BASE + 0.13, z0 + 0.16, z1 - 0.16], YARD.lawn, PATTERN.lawn);
    if (detail) continue;
    for (let at = 2.6; at < halfX - 0.5; at += 0.6) if (random() < 0.8) CROPS[2](pile, sideX * at, BASE + 0.13, sideZ * (path * 0.5 + 0.45), random);
    for (let at = 2.6; at < halfZ - 0.5; at += 0.6) if (random() < 0.8) CROPS[2](pile, sideX * (path * 0.5 + 0.45), BASE + 0.13, sideZ * at, random);
  }
  // A seat around the big tree.
  pile.round(0, 0, 0, 1.55, BASE + 0.44, 'pole', rim, PATTERN.plain, { solid: true });
  pile.round(0, BASE + 0.4, 0, 1.05, 0.06, 'pole', YARD.soil, PATTERN.earth);
  if (detail) return pile.blocks;
  for (const side of [-1, 1]) {
    const x = side * halfX * 0.6;
    pile.add([x - 0.8, x + 0.8, BASE + 0.4, BASE + 0.47, -path * 0.5 - 0.02, -path * 0.5 + 0.42], HOUSE.wood, PATTERN.wood, { solid: true });
    for (const leg of [-0.64, 0.58]) pile.add([x + leg, x + leg + 0.08, BASE, BASE + 0.4, -path * 0.5 + 0.02, -path * 0.5 + 0.38], shade(HOUSE.wood, 0.8), PATTERN.wood);
  }
  const [wellX, wellZ] = [halfX * 0.45, -halfZ * 0.45];
  pile.round(wellX, BASE, wellZ, 0.72, 0.85, 'pole', INTERIOR.stone, PATTERN.bricks, { solid: true });
  pile.round(wellX, BASE + 0.8, wellZ, 0.56, 0.07, 'pole', shade(INTERIOR.water, 0.6), PATTERN.water);
  for (const side of [-1, 1]) pile.round(wellX + side * 0.62, BASE + 0.8, wellZ, 0.05, 1.2, 'pole', HOUSE.wood, PATTERN.wood);
  pile.add([wellX - 0.75, wellX + 0.75, BASE + 1.95, BASE + 2.05, wellZ - 0.05, wellZ + 0.05], HOUSE.wood, PATTERN.wood);
  pile.add([wellX - 0.012, wellX + 0.012, BASE + 1.15, BASE + 1.95, wellZ - 0.012, wellZ + 0.012], HOUSE.dark);
  pile.round(wellX, BASE + 0.95, wellZ, 0.15, 0.24, 'pot', shade(HOUSE.wood, 1.2), PATTERN.wood);
  return pile.blocks;
}
