// The Egyptian style: what makes a plain building look like it stands in Memphis. Painted bands in blue and gold, hollow cornices over doors,
// roofs with crenellations, reed screens, papyrus columns, beam ends and mud bricks that show where the plaster came off.
// The engine itself (housePlan.js, buildings.js) knows nothing about Egypt. Another region gets a file like this one, and a line in STYLES (buildings.js).
import { onFace, pick, PATTERN, shade, spotOnFace } from './blocks.js';
import { HOUSE, INTERIOR, YARD } from './config.js';
import { addAwning, addFlowers } from './furniture.js';
import { lerp } from './shorthands.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Face} Face */
/** @typedef {import('./blocks.js').Opening} Opening */
/** trim: frames and ledges. shutter, door: painted wood. band: floor of the terrace. blue, gold: of the painted bands. @typedef {{ wall: number[], band: number[], trim: number[], shutter: number[], door: number[], blue: number[], gold: number[] }} Colors */
/** What a style has to offer. detail: 0 = from nearby, 1 = from further away. @typedef {{ name: string, crown: typeof crownWall, frame: typeof frameOpening, dress: typeof dressWalls }} Style */

/** How the top of a wall can end. The order is the number in buildings.bin. */
export const MERLONS = ['stepped', 'rounded', 'plain'];

// ============================================================================
// TOP OF THE WALLS
// ============================================================================

/** Ends a wall below and above a terrace: a painted band, a cornice, a low wall, and crenellations on it.
 * @param {Pile} pile @param {Face} face of the wall @param {number} y height of the terrace @param {Colors} colors @param {import('./buildingDecompresser.js').Kind} kind @param {number} detail */
function crownWall(pile, face, y, { wall, trim, blue }, { parapet, merlon, bandHigh }, detail) {
  const { from, to } = face;
  const edge = y + parapet;
  // Gold and blue stripes around the upper part of the building.
  if (bandHigh) pile.add(onFace(face, from - 0.03, to + 0.03, y - 0.2 - bandHigh, y - 0.2, 0, 0.035), blue, PATTERN.bands);
  pile.add(onFace(face, from, to, y - 0.16, y + 0.04, 0, 0.05), trim, PATTERN.plain, { flare: detail ? 0 : 0.07 });
  pile.add(onFace(face, from, to, y - 0.02, edge, -HOUSE.parapetWall, 0), wall, PATTERN.wall, { solid: true });
  if (!detail) pile.add(onFace(face, from, to, edge, edge + 0.05, -HOUSE.parapetWall - 0.02, 0.03), shade(trim, 1.1));
  const count = Math.max(1, Math.round((to - from) / HOUSE.merlons));
  for (let i = 0; i < count; i++) {
    const at = lerp(from, to, (i + 0.5) / count);
    const light = shade(wall, i % 2 ? 1 : 0.97);
    if (detail) { // one block is enough from further away
      pile.add(onFace(face, at - 0.24, at + 0.24, edge, edge + 0.34, -HOUSE.parapetWall + 0.01, -0.01), light);
      continue;
    }
    const part = (/** @type {number} */ half, /** @type {number} */ low, /** @type {number} */ high, flare = 0) => pile.add(onFace(face, at - half, at + half, edge + low, edge + high, -HOUSE.parapetWall + 0.01, -0.01), light, PATTERN.plain, { flare });
    if (MERLONS[merlon] === 'stepped') {
      part(0.25, 0.05, 0.2);
      part(0.14, 0.2, 0.36);
    } else if (MERLONS[merlon] === 'rounded') {
      part(0.24, 0.05, 0.22);
      part(0.24, 0.22, 0.38, -0.09);
    } else part(0.22, 0.05, 0.3, -0.03);
  }
}

// ============================================================================
// DOORS AND WINDOWS
// ============================================================================

/** Fills an opening: a frame on both sides of the wall, glass, shutters or a reed screen, and the door. A passage inside only gets a frame.
 * @param {Pile} pile @param {Face & { thick: number }} face @param {Opening} opening @param {number} base the floor it stands on @param {Colors} colors @param {number} detail @param {() => number} random */
function frameOpening(pile, face, { from, to, low, high, kind }, base, { trim, shutter, door, blue, gold }, detail, random) {
  const wide = HOUSE.frame;
  const lap = 0.02; // it reaches a bit into the opening, or its side and the wall's would fight for the same pixels
  const [bottom, top] = [base + low, base + high];
  const [inner, outer] = [detail ? 0 : -face.thick - 0.025, kind === 'passage' || kind === 'arch' ? 0.025 : 0.06];
  const add = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ lowest, /** @type {number} */ highest, /** @type {number} */ near, /** @type {number} */ far, /** @type {number[]} */ color, /** @type {number} */ pattern = PATTERN.plain, /** @type {import('./blocks.js').Options} */ options = {}) =>
    pile.add(onFace(face, a, b, lowest, highest, near, far), color, pattern, options);
  add(from - wide, from + lap, bottom, top, inner, outer, trim);
  add(to - lap, to + wide, bottom, top, inner, outer, trim);
  add(from - wide, to + wide, top - lap, top + wide, inner, outer, trim);
  if (kind === 'passage' || kind === 'arch') return;

  if (kind === 'door') {
    // Hinges on one side; the graphics card swings it inwards (see cityMaterial.js). The number says which side, and which way around it turns.
    const hinge = random() < 0.5 ? 1 : -1;
    const turns = face.along === 'x' ? hinge * face.sign : -hinge * face.sign;
    add(from + lap, to - lap, bottom, top - lap, detail ? 0 : -0.16, detail ? 0.02 : -0.09, door, PATTERN.door, { solid: false, extra: hinge * (turns > 0 ? 1 : 2) });
    if (detail) return;
    // A hollow cornice over it, with a golden sun on blue.
    add(from - wide - 0.06, to + wide + 0.06, top + wide, top + wide + 0.24, 0, 0.1, blue, PATTERN.plain, { flare: 0.09 });
    add(from - wide - 0.16, to + wide + 0.16, top + wide + 0.24, top + wide + 0.3, 0, 0.22, trim);
    const middle = (from + to) / 2;
    add(middle - 0.1, middle + 0.1, top + wide + 0.02, top + wide + 0.2, 0.08, 0.17, gold);
    for (const side of [-1, 1]) add(Math.min(middle + side * 0.12, middle + side * 0.46), Math.max(middle + side * 0.12, middle + side * 0.46), top + wide + 0.08, top + wide + 0.15, 0.08, 0.16, gold);
    return;
  }
  // The sill. In a shop it is deeper, and holds what is for sale.
  const isShop = kind === 'shop';
  add(from - wide, to + wide, bottom - wide, bottom + lap, inner - (isShop && !detail ? 0.28 : 0), outer + (isShop ? 0.2 : 0.08), shade(trim, 1.12));
  const hasScreen = !isShop && random() < HOUSE.screens;
  if (!isShop && !hasScreen && to - from > 0.7) {
    const half = (to - from) / 2;
    for (const [a, b] of [[from - wide - half, from - wide], [to + wide, to + wide + half]]) add(a, b, bottom, top, 0, 0.045, shutter, PATTERN.reed);
  }
  if (detail) return void add(from, to, bottom, top, 0, 0.02, HOUSE.pane, PATTERN.window, { extra: random() });
  add(from, to, bottom, top, -0.16, -0.135, HOUSE.glass, PATTERN.glass, { solid: true, extra: random() });
  if (hasScreen) { // upright sticks in front of the glass
    const count = Math.round((to - from) / 0.17);
    for (let i = 1; i < count; i++) add(lerp(from, to, i / count) - 0.018, lerp(from, to, i / count) + 0.018, bottom, top, -0.1, -0.06, shade(shutter, 1.1));
    add(from, to, lerp(bottom, top, 0.66), lerp(bottom, top, 0.66) + 0.05, -0.11, -0.05, shutter);
    return;
  }
  const panes = isShop ? 3 : 2;
  for (let pane = 1; pane < panes; pane++) add(lerp(from, to, pane / panes) - 0.025, lerp(from, to, pane / panes) + 0.025, bottom, top, -0.18, -0.11, trim);
  if (!isShop) add(from, to, lerp(bottom, top, 0.64) - 0.025, lerp(bottom, top, 0.64) + 0.025, -0.18, -0.11, trim);
}

// ============================================================================
// WALLS
// ============================================================================

/** Dresses the walls that look outside. @param {Pile} pile @param {import('./housePlan.js').Plan} plan @param {Colors} colors @param {number} detail @param {() => number} random */
function dressWalls(pile, { walls, door, kind, rooms, ground }, { wall: color, trim, gold, blue }, detail, random) {
  const cloth = pick(INTERIOR.cloths, random);
  for (const wall of walls) {
    if (wall.outer >= 0) continue;
    const { from, to, low, openings, side, floor } = wall;
    const add = (/** @type {number[]} */ box, /** @type {number[]} */ own, /** @type {number} */ pattern = PATTERN.plain, /** @type {import('./blocks.js').Options} */ options = {}) => pile.add(box, own, pattern, options);
    if (!floor) {
      // The foot of the wall is darker, and a bit wider: mud and water splash up there.
      for (const [a, b] of splitAround(from, to, openings.filter(({ kind: sort }) => sort === 'door'))) add(onFace(wall, a, b, 0, ground + 0.24, 0, 0.05), shade(trim, 1.05), PATTERN.wall);
      if (!detail && random() < YARD.worn) addWornPatch(pile, wall, ground + 0.3, color, random);
    } else add(onFace(wall, from, to, low - 0.1, low + 0.02, 0, 0.045), trim); // a ledge where the next floor begins
    if (detail) continue;
    // Ends of the beams that carry the ceiling.
    if (kind.beams && (side === 'front' || side === 'back')) {
      const count = Math.max(1, Math.round((to - from) / YARD.beams));
      for (let i = 0; i < count; i++) {
        const { x, z } = spotOnFace(wall, lerp(from, to, (i + 0.5) / count), 0.08);
        pile.round(x, low + HOUSE.storey - 0.42 - (kind.bandHigh ? 0.36 : 0), z, 0.065, 0.13, 'ball', HOUSE.wood);
      }
    }
    if (!openings.includes(door)) {
      const shop = openings.find(({ kind: sort }) => sort === 'shop');
      if (shop && !kind.store) addAwning(pile, wall, shop.from - 0.25, shop.to + 0.25, low + shop.high + 0.5, 1.25, cloth);
      continue;
    }

    // --- The front door: a step, a lamp, a plant, and cloth or a pair of columns ---
    add(onFace(wall, door.from - 0.25, door.to + 0.25, HOUSE.kerb, HOUSE.kerb + 0.09, 0, 0.42), shade(trim, 1.25));
    if (kind.columns) {
      for (const at of [door.from - 0.42, door.to + 0.42]) {
        const { x, z } = spotOnFace(wall, at, 0.34);
        pile.round(x, HOUSE.kerb, z, 0.19, 0.14, 'pole', shade(trim, 1.2), PATTERN.plain, { solid: true });
        pile.round(x, HOUSE.kerb + 0.14, z, 0.15, 2.3, 'papyrus', shade(color, 1.06), PATTERN.plain, { solid: true });
        pile.round(x, HOUSE.kerb + 1.9, z, 0.145, 0.1, 'pole', blue);
        pile.round(x, HOUSE.kerb + 2.02, z, 0.145, 0.06, 'pole', gold);
      }
      add(onFace(wall, door.from - 0.66, door.to + 0.66, HOUSE.kerb + 2.44, HOUSE.kerb + 2.66, 0, 0.56), blue, PATTERN.bands);
    } else if (random() < YARD.awnings) addAwning(pile, wall, door.from - 0.35, door.to + 0.35, low + door.high + 0.62, 0.95, cloth);
    const lampAt = random() < 0.5 ? door.from - 0.34 : door.to + 0.34;
    add(onFace(wall, lampAt - 0.07, lampAt + 0.07, low + 1.82, low + 2.04, 0.04, 0.18), INTERIOR.lamp, PATTERN.glow);
    add(onFace(wall, lampAt - 0.09, lampAt + 0.09, low + 2.04, low + 2.08, 0, 0.21), HOUSE.dark);
    const room = rooms[0].area;
    const beside = random() < 0.5 ? door.from - 0.95 : door.to + 0.95;
    if (beside > room.x0 && beside < room.x1 && random() < 0.7) {
      const { x, z } = spotOnFace(wall, beside, 0.36);
      addFlowers(pile, x, HOUSE.kerb, z, 1.3, random);
    }
  }
}

/** What is left of a stretch of wall beside doors. @param {number} from @param {number} to @param {Opening[]} openings */
function splitAround(from, to, openings) {
  const parts = [];
  let done = from;
  for (const { from: a, to: b } of [...openings].sort((p, q) => p.from - q.from)) {
    parts.push([done, a - HOUSE.frame]);
    done = b + HOUSE.frame;
  }
  return [...parts, [done, to]];
}

/** A place where the plaster has come off, and the mud bricks show. @param {Pile} pile @param {Face} face @param {number} lowest @param {number[]} color @param {() => number} random */
function addWornPatch(pile, face, lowest, color, random) {
  const [wide, high] = [lerp(0.5, 1.1, random()), lerp(0.35, 0.7, random())];
  const middle = lerp(face.from + 0.8, face.to - 0.8, random());
  if (face.openings.some(({ kind, from, to }) => kind !== 'window' && from - 0.3 < middle + wide && to + 0.3 > middle - wide)) return;
  const brick = shade(color, 0.84);
  for (const [from, to, low, top] of [[-0.5, 0.5, 0.2, 0.8], [-0.3, 0.18, 0.8, 1], [-0.15, 0.36, 0, 0.2], [0.5, 0.64, 0.35, 0.6]]) {
    pile.add(onFace(face, middle + wide * from, middle + wide * to, lowest + high * low, lowest + high * top, 0, 0.012), brick, PATTERN.bricks);
  }
}

/** @type {Style} */
export const EGYPTIAN = { name: 'egyptian', crown: crownWall, frame: frameOpening, dress: dressWalls };
