// Rooms: what stands in a house. First come the things that every family needs (INTERIOR.required): somewhere to eat, a kitchen, mattresses and flowers.
// Each looks for a free place, in the rooms that suit it best. Cabinets then fill some of the spots that are left along the walls.
import { addWall, onWall, PART, PATTERN, shade } from './blocks.js';
import { HOUSE, INTERIOR } from './config.js';
import { lerp } from './shorthands.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Wall} Wall */
/** @typedef {import('./blocks.js').Rect} Rect */
/** walls: by side, seen from inside, each only as long as the room. taken: places where nothing more fits. entrance: the place right behind the front door, if it is in this room. aisles: the way to the stairs. Mattresses may lie in it, but nothing that blocks it. floor: 0 = downstairs. @typedef {{ walls: Record<string, Wall>, area: Rect, base: number, top: number, taken: Rect[], isBack: boolean, floor: number, entrance: Rect | null, aisles: Rect[] }} Room */
/** Something from the list, and where it ended up. @typedef {{ name: string, floor: number, area: Rect }} Thing */
/** @typedef {() => number} Random */

const pick = (/** @type {number[][]} */ list, /** @type {Random} */ random) => list[Math.floor(random() * list.length)];

// ============================================================================
// PLACES
// ============================================================================

const GAP = 0.1; // metres between two things

/** @param {Room} room @param {Rect} area */
const isFree = ({ area: all, taken }, { x0, x1, z0, z1 }) => x0 >= all.x0 && x1 <= all.x1 && z0 >= all.z0 && z1 <= all.z1 &&
  taken.every((other) => x0 >= other.x1 + GAP || x1 <= other.x0 - GAP || z0 >= other.z1 + GAP || z1 <= other.z0 - GAP);

/** The ground that something against a wall covers, or null when it does not fit there. @param {Room} room @param {Wall} wall @param {number} middle @param {{ wide: number, deep: number, high: number }} size @returns {Rect | null} */
function fitOnWall(room, wall, middle, { wide, deep, high }) {
  const [from, to] = [middle - wide / 2, middle + wide / 2];
  if (from < wall.from + 0.05 || to > wall.to - 0.05) return null;
  // Nothing may stand in front of a door, or cover a window.
  if (!wall.openings.every((hole) => hole.to + 0.15 < from || hole.from - 0.15 > to || (hole.kind === 'window' && hole.low >= high))) return null;
  const [x0, x1, , , z0, z1] = onWall(wall, from, to, 0, 1, -HOUSE.wall - 0.02 - deep, -HOUSE.wall);
  return isFree(room, { x0, x1, z0, z1 }) ? { x0, x1, z0, z1 } : null;
}

/** Do two places overlap? @param {Rect} a @param {Rect} b */
export const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

/** The same rooms, with the places taken where one kind of thing may not stand. @param {Room[]} rooms @param {{ awayFromDoor?: boolean, isLow?: boolean }} thing */
const keepFree = (rooms, { awayFromDoor, isLow }) => rooms.map((room) =>
  ({ ...room, own: room, taken: [...room.taken, ...(awayFromDoor && room.entrance ? [room.entrance] : []), ...(isLow ? [] : room.aisles)] }));

/** Looks for a place against any wall of these rooms, the best room first, and takes it. @param {Room[]} rooms @param {{ wide: number, deep: number, high: number }} size @param {Random} random */
function findWall(rooms, size, random) {
  for (const room of rooms) {
    const walls = Object.values(room.walls);
    const first = Math.floor(random() * walls.length);
    for (let n = 0; n < walls.length; n++) {
      const wall = walls[(first + n) % walls.length];
      const steps = Math.ceil((wall.to - wall.from) / 0.2);
      const start = Math.floor(random() * steps);
      for (let i = 0; i < steps; i++) {
        const middle = wall.from + ((start + i) % steps) * 0.2;
        const area = fitOnWall(room, wall, middle, size);
        if (!area) continue;
        room.taken.push(area);
        return { room, wall, middle, area };
      }
    }
  }
  return null;
}

/** Looks for a place as near to the middle of a room as possible. @param {Room[]} rooms @param {number} wide @param {number} deep */
function findFloor(rooms, wide, deep) {
  for (const room of rooms) {
    const { x0, x1, z0, z1 } = room.area;
    const [middleX, middleZ] = [(x0 + x1) / 2, (z0 + z1) / 2];
    let best = null;
    let closest = Infinity;
    for (let x = x0 + wide / 2; x <= x1 - wide / 2; x += 0.2) for (let z = z0 + deep / 2; z <= z1 - deep / 2; z += 0.2) {
      const away = Math.hypot(x - middleX, z - middleZ);
      const area = { x0: x - wide / 2, x1: x + wide / 2, z0: z - deep / 2, z1: z + deep / 2 };
      if (away < closest && isFree(room, area)) [best, closest] = [{ room, x, z, area }, away];
    }
    if (!best) continue;
    room.taken.push(best.area);
    return best;
  }
  return null;
}

// ============================================================================
// REQUIRED THINGS
// ============================================================================

/** A plant in a pot, with a few blossoms. @param {Pile} pile @param {number} x @param {number} y @param {number} z @param {number} size 1 = stands on the floor @param {Random} random */
export function addFlowers(pile, x, y, z, size, random) {
  const clay = pick(INTERIOR.jars, random);
  const blossom = pick(INTERIOR.blossoms, random);
  const box = (/** @type {number} */ offX, /** @type {number} */ offZ, /** @type {number} */ half, /** @type {number} */ low, /** @type {number} */ high, /** @type {number[]} */ color) =>
    pile.add([x + (offX - half) * size, x + (offX + half) * size, y + low * size, y + high * size, z + (offZ - half) * size, z + (offZ + half) * size], color);
  box(0, 0, 0.13, 0, 0.24, clay);
  box(0, 0, 0.16, 0.24, 0.3, shade(clay, 1.12));
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.9 + random();
    const [outX, outZ] = [Math.cos(angle) * 0.1, Math.sin(angle) * 0.1];
    const tall = lerp(0.42, 0.72, random());
    box(outX * 0.6, outZ * 0.6, 0.018, 0.3, tall, INTERIOR.leaf);
    box(outX * 1.5, outZ * 1.5, 0.06, 0.34 + i * 0.03, 0.39 + i * 0.03, shade(INTERIOR.leaf, 1.15));
    box(outX * 0.6, outZ * 0.6, 0.055, tall, tall + 0.09, blossom);
    box(outX * 0.6, outZ * 0.6, 0.025, tall + 0.09, tall + 0.11, INTERIOR.pollen);
  }
}

/** Finds a place for something to lie on, with its head or its side to a wall. part: adds a block to it: metres from the head, metres across (0 is its middle), and up from the floor.
 * @param {Room[]} rooms @param {number} wide @param {number} long @param {number} high @param {Random} random */
function layDown(rooms, wide, long, high, random) {
  for (const room of rooms) {
    const upright = findWall([room], { wide, deep: long, high }, random);
    const place = upright ?? findWall([room], { wide: long, deep: wide, high }, random);
    if (!place) continue;
    const { wall, middle } = place;
    const back = -HOUSE.wall - 0.02;
    return {
      ...place,
      half: wide / 2,
      /** @param {Pile} pile @param {number} from @param {number} to @param {number} left @param {number} right @param {number} low @param {number} top @param {number[]} color @param {number} [pattern] @param {boolean} [solid] */
      part: (pile, from, to, left, right, low, top, color, pattern, solid) => pile.add(upright
        ? onWall(wall, middle + left, middle + right, room.base + low, room.base + top, back - to, back - from)
        : onWall(wall, middle - long / 2 + from, middle - long / 2 + to, room.base + low, room.base + top, back - wide / 2 - right, back - wide / 2 - left), color, pattern, solid),
    };
  }
  return null;
}

/** Every kind of required thing: finds its place and builds it. Gives back where it stands, or null when there was no room.
 * @type {Record<string, (pile: Pile, rooms: Room[], random: Random) => { room: Room, area: Rect } | null>} */
const REQUIRED = {
  // A carpet with cushions, or a table with stools, where the family eats.
  dining(pile, rooms, random) {
    const isTable = random() < 0.5;
    // With plenty of room around it if there is some, and in another room only when its own is full.
    let place = null;
    for (const choice of [rooms.slice(0, 1), rooms]) for (const [wide, deep] of [[2.5, 2.1], [2.1, 2.5], [2.1, 1.9]]) place ??= findFloor(choice, wide, deep);
    if (!place) return null;
    const { x, z, room: { base } } = place;
    const [main, second] = [pick(INTERIOR.cloths, random), pick(INTERIOR.cloths, random)];
    const top = isTable ? base + 0.74 : base + 0.2;
    const layer = (/** @type {number} */ halfX, /** @type {number} */ halfZ, /** @type {number} */ high, /** @type {number[]} */ color) => pile.add([x - halfX, x + halfX, base, base + high, z - halfZ, z + halfZ], color);
    layer(1.05, 0.95, 0.012, main);
    layer(0.95, 0.85, 0.018, INTERIOR.linen);
    layer(0.88, 0.78, 0.024, shade(main, 0.85));
    const wood = pick(INTERIOR.woods, random);
    if (isTable) {
      pile.add([x - 0.62, x + 0.62, top - 0.06, top, z - 0.4, z + 0.4], wood, PATTERN.wood);
      pile.add([x - 0.55, x + 0.55, base, top - 0.06, z - 0.03, z + 0.03], shade(wood, 0.8), PATTERN.wood, true);
      for (const side of [-1, 1]) pile.add([x + side * 0.5 - 0.05, x + side * 0.5 + 0.05, base, top - 0.06, z - 0.32, z + 0.32], shade(wood, 0.85), PATTERN.wood, true);
    } else pile.add([x - 0.4, x + 0.4, base + 0.1, top, z - 0.3, z + 0.3], wood, PATTERN.wood);
    for (const [seatX, seatZ] of [[-0.36, -0.7], [0.36, -0.7], [-0.36, 0.7], [0.36, 0.7]]) {
      if (isTable) pile.add([x + seatX - 0.17, x + seatX + 0.17, base, base + 0.42, z + seatZ - 0.17, z + seatZ + 0.17], shade(wood, 0.92), PATTERN.wood);
      pile.add([x + seatX - 0.2, x + seatX + 0.2, base + (isTable ? 0.42 : 0), base + (isTable ? 0.48 : 0.13), z + seatZ - 0.2, z + seatZ + 0.2], second);
    }
    // Bowls with food, and a few flowers between them.
    for (const [bowlX, bowlZ] of [[-0.24, -0.14], [0.26, 0.12], [-0.2, 0.16]]) {
      pile.add([x + bowlX - 0.08, x + bowlX + 0.08, top, top + 0.06, z + bowlZ - 0.08, z + bowlZ + 0.08], pick(INTERIOR.jars, random));
      pile.add([x + bowlX - 0.06, x + bowlX + 0.06, top + 0.06, top + 0.08, z + bowlZ - 0.06, z + bowlZ + 0.06], pick(HOUSE.goods, random));
    }
    addFlowers(pile, x + 0.05, top, z - 0.05, 0.42, random);
    return place;
  },

  // A counter with a basin, and a clay oven with embers in it.
  kitchen(pile, rooms, random) {
    const size = { wide: 2.3, deep: 0.62, high: 1.2 };
    const place = findWall(rooms, size, random);
    if (!place) return null;
    const { wall, middle, room: { base } } = place;
    const [left, back] = [middle - size.wide / 2, -HOUSE.wall - 0.02];
    const part = (/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ low, /** @type {number} */ high, /** @type {number} */ near, /** @type {number} */ far, /** @type {number[]} */ color, pattern = PATTERN.plain, solid = false) =>
      pile.add(onWall(wall, left + from, left + to, base + low, base + high, back - far, back - near), color, pattern, solid);
    const wood = pick(INTERIOR.woods, random);
    part(0, 1.45, 0, 0.84, 0, 0.56, shade(wood, 0.85), PATTERN.wood, true);
    for (const door of [0.06, 0.53, 1]) part(door, door + 0.4, 0.1, 0.76, 0.56, 0.585, wood, PATTERN.wood);
    part(-0.02, 1.47, 0.84, 0.9, 0, 0.61, INTERIOR.stone);
    part(0.15, 0.65, 0.9, 0.915, 0.12, 0.48, INTERIOR.water);
    for (const [from, to, near, far] of [[0.11, 0.15, 0.08, 0.52], [0.65, 0.69, 0.08, 0.52], [0.15, 0.65, 0.08, 0.12], [0.15, 0.65, 0.48, 0.52]]) part(from, to, 0.9, 0.96, near, far, shade(INTERIOR.stone, 0.85));
    part(0.9, 1.06, 0.9, 1.12, 0.14, 0.3, pick(INTERIOR.jars, random));
    part(1.16, 1.36, 0.9, 0.98, 0.16, 0.36, pick(INTERIOR.jars, random));
    part(1.18, 1.34, 0.98, 1.02, 0.18, 0.34, pick(HOUSE.goods, random));
    part(1.5, 2.3, 0, 1, 0, 0.6, INTERIOR.clay, PATTERN.plain, true);
    part(1.6, 2.2, 1, 1.16, 0.08, 0.5, shade(INTERIOR.clay, 1.1));
    part(1.68, 2.12, 0.2, 0.62, 0.6, 0.61, HOUSE.dark);
    part(1.74, 2.06, 0.2, 0.28, 0.61, 0.625, INTERIOR.ember, PATTERN.glow);
    part(1.76, 2.04, 1.16, 1.34, 0.16, 0.42, INTERIOR.pot);
    return place;
  },

  // For the parents: a wide bed on a raised frame, with a board at its head. In a small house it is narrower.
  bed(pile, rooms, random) {
    const place = layDown(rooms, 1.5, 2.1, 0.95, random) ?? layDown(rooms, 1.05, 2.1, 0.95, random);
    if (!place) return null;
    const { part, half } = place;
    const [wood, cloth] = [pick(INTERIOR.woods, random), pick(INTERIOR.cloths, random)];
    part(pile, 0, 0.07, -half, half, 0, 0.92, wood, PATTERN.wood);
    part(pile, 0.07, 2.08, -half, half, 0.16, 0.34, shade(wood, 0.88), PATTERN.wood, true);
    for (const along of [0.1, 1.98]) for (const side of [-half, half - 0.09]) part(pile, along, along + 0.09, side, side + 0.09, 0, 0.16, shade(wood, 0.7));
    part(pile, 0.09, 2.04, -half + 0.04, half - 0.04, 0.34, 0.48, INTERIOR.linen);
    part(pile, 0.72, 2.06, -half + 0.02, half - 0.02, 0.36, 0.52, cloth);
    part(pile, 0.72, 0.9, -half + 0.015, half - 0.015, 0.36, 0.53, shade(cloth, 1.25));
    const pillows = half > 0.6 ? [-half / 2, half / 2] : [0];
    for (const middle of pillows) part(pile, 0.14, 0.5, middle - 0.28, middle + 0.28, 0.48, 0.58, shade(INTERIOR.linen, 1.08));
    return place;
  },

  // For the children: mattresses on the floor.
  mattress(pile, rooms, random) {
    const place = layDown(rooms, 0.95, 1.95, 0.3, random);
    if (!place) return null;
    const { part, half } = place;
    const cloth = pick(INTERIOR.cloths, random);
    part(pile, 0, 1.95, -half, half, 0, 0.14, INTERIOR.linen);
    part(pile, 0.62, 1.9, -half - 0.01, half + 0.01, 0.02, 0.17, cloth);
    part(pile, 0.62, 0.76, -half - 0.012, half + 0.012, 0.02, 0.18, shade(cloth, 1.2));
    part(pile, 0.08, 0.46, -0.33, 0.33, 0.14, 0.23, shade(INTERIOR.linen, 1.08));
    return place;
  },

  flowers(pile, rooms, random) {
    const place = findWall(rooms, { wide: 0.4, deep: 0.4, high: 0.85 }, random);
    if (!place) return null;
    const { x0, x1, z0, z1 } = place.area;
    addFlowers(pile, (x0 + x1) / 2, place.room.base, (z0 + z1) / 2, 1, random);
    return place;
  },
};

// ============================================================================
// CABINETS
// ============================================================================

/** Cabinets, by name: what they are made of, seen from the front. Each entry gives a block: from and to as shares of the width, low and high in metres,
 * back and front as shares of the depth, and how light it is. @type {Record<string, { wide: number, deep: number, high: number, parts: number[][], jars?: boolean }>} */
const CABINETS = {
  wardrobe: { wide: 1.15, deep: 0.55, high: 1.95, parts: [[0, 1, 0, 1.95, 0, 0.94, 0.8], [0.04, 0.485, 0.12, 1.86, 0.94, 1, 1], [0.515, 0.96, 0.12, 1.86, 0.94, 1, 1], [0.44, 0.47, 0.9, 1.06, 1, 1.05, 1.7], [0.53, 0.56, 0.9, 1.06, 1, 1.05, 1.7]] },
  chest: { wide: 1.4, deep: 0.5, high: 0.9, parts: [[0, 1, 0, 0.84, 0, 0.94, 0.8], [-0.03, 1.03, 0.84, 0.9, 0, 1.04, 1.15], [0.04, 0.48, 0.1, 0.42, 0.94, 1, 1], [0.52, 0.96, 0.1, 0.42, 0.94, 1, 1], [0.04, 0.48, 0.47, 0.8, 0.94, 1, 1], [0.52, 0.96, 0.47, 0.8, 0.94, 1, 1]], jars: true },
  shelf: { wide: 1.3, deep: 0.36, high: 1.8, parts: [[0, 0.05, 0, 1.8, 0, 1, 0.85], [0.95, 1, 0, 1.8, 0, 1, 0.85], [0.05, 0.95, 0, 1.8, 0, 0.08, 0.65], [0.05, 0.95, 0.12, 0.17, 0, 1, 1], [0.05, 0.95, 0.66, 0.71, 0, 1, 1], [0.05, 0.95, 1.2, 1.25, 0, 1, 1], [0.05, 0.95, 1.75, 1.8, 0, 1, 1]], jars: true },
};

/** @param {Pile} pile @param {Wall} wall that it stands against, on its inside @param {number} middle along the wall @param {number} base @param {string} name @param {() => number} random */
function addCabinet(pile, wall, middle, base, name, random) {
  const { wide, deep, parts, jars } = CABINETS[name];
  const wood = shade(INTERIOR.woods[Math.floor(random() * INTERIOR.woods.length)], lerp(0.9, 1.1, random()));
  const left = middle - wide / 2;
  const back = -HOUSE.wall - 0.02;
  parts.forEach(([from, to, low, high, near, far, light], i) =>
    pile.add(onWall(wall, left + from * wide, left + to * wide, base + low, base + high, back - far * deep, back - near * deep), shade(wood, light), PATTERN.wood, i === 0 && name !== 'shelf'));
  if (name === 'shelf') pile.blocks[pile.blocks.length - 1].solid = true; // the top board stands for all of it
  if (!jars) return;
  for (const height of name === 'shelf' ? [0.17, 0.71, 1.25] : [0.9]) {
    for (let at = left + 0.2; at < left + wide - 0.15; at += lerp(0.22, 0.5, random())) {
      if (random() < 0.35) continue;
      const size = lerp(0.05, 0.09, random());
      const clay = INTERIOR.jars[Math.floor(random() * INTERIOR.jars.length)];
      const tall = size * lerp(2, 3.6, random());
      pile.add(onWall(wall, at - size, at + size, base + height, base + height + tall, back - deep * 0.5 - size, back - deep * 0.5 + size), clay);
      pile.add(onWall(wall, at - size * 0.6, at + size * 0.6, base + height + tall, base + height + tall + size * 0.8, back - deep * 0.5 - size * 0.6, back - deep * 0.5 + size * 0.6), shade(clay, 0.85));
    }
  }
}

/** Fills some of the spots that are left. @param {Pile} pile @param {Room} room @param {Random} random */
function addCabinets(pile, room, random) {
  for (const { wall: side, share } of INTERIOR.spots) {
    const wall = room.walls[side];
    if (random() > INTERIOR.filled) continue;
    const middle = lerp(wall.from, wall.to, share);
    const names = Object.keys(CABINETS);
    const first = Math.floor(random() * names.length);
    const name = names.map((_, i) => names[(first + i) % names.length]).find((other) => fitOnWall(room, wall, middle, CABINETS[other]));
    if (!name) continue;
    room.taken.push(/** @type {Rect} */ (fitOnWall(room, wall, middle, CABINETS[name])));
    addCabinet(pile, wall, middle, room.base, name, random);
  }
}

/** A woven cloth on a wall that is still bare. @param {Pile} pile @param {Room} room @param {Random} random */
function hangCloth(pile, room, random) {
  const wide = lerp(0.9, 1.4, random());
  const place = findWall([room], { wide, deep: 0.05, high: 9 }, random);
  if (!place) return;
  const { wall, middle } = place;
  const [cloth, second, base] = [pick(INTERIOR.cloths, random), pick(INTERIOR.cloths, random), room.base + 1.15];
  const layer = (/** @type {number} */ inset, /** @type {number} */ thick, /** @type {number[]} */ color) =>
    pile.add(onWall(wall, middle - wide / 2 + inset, middle + wide / 2 - inset, base + inset, base + 1 - inset, -HOUSE.wall - thick, -HOUSE.wall), color);
  layer(0, 0.012, cloth);
  layer(0.1, 0.018, INTERIOR.linen);
  layer(0.17, 0.024, second);
  layer(0.34, 0.03, INTERIOR.linen);
  pile.add(onWall(wall, middle - wide / 2 - 0.06, middle + wide / 2 + 0.06, base + 0.99, base + 1.03, -HOUSE.wall - 0.04, -HOUSE.wall), HOUSE.wood);
}

// ============================================================================
// ROOMS
// ============================================================================

/** Divides one floor into a front and a back room, and builds the wall between them. @param {Pile} pile
 * @param {{ w: number, d: number, number: number, floor: import('./buildings.js').Storey, split: number, color: number[], door: { from: number, to: number } | null, kept: Rect[], aisle: (x: number, z: number) => Rect[] }} plan kept: where the stairs are. aisle: the way to them from a spot @returns {Room[]} */
export function divideFloor(pile, { w, d, number, floor: { base, top, walls, passageAt }, split, color, door, kept, aisle }) {
  const { wall: thick } = HOUSE;
  /** @type {import('./blocks.js').Opening[]} */
  const passage = [{ from: passageAt - 0.6, to: passageAt + 0.6, low: 0, high: 2.2, kind: 'passage' }];
  const [x0, x1, middle] = [-w + thick, w - thick, thick / 2];
  addWall(pile, { along: 'x', at: split + middle, sign: 1, from: x0, to: x1, openings: passage }, base, top, color);
  const part = (/** @type {Wall} */ wall, /** @type {number} */ from, /** @type {number} */ to) => ({ ...wall, from, to });
  const [front, back] = [split + middle, split - middle]; // the two faces of that wall
  const way = { x0: passageAt - 0.7, x1: passageAt + 0.7 };
  return [
    {
      isBack: false, floor: number, base, top, aisles: [],
      entrance: door && { x0: door.from - INTERIOR.entrance.beside, x1: door.to + INTERIOR.entrance.beside, z0: d - thick - INTERIOR.entrance.deep, z1: d },
      area: { x0, x1, z0: front, z1: d - thick },
      taken: [{ ...way, z0: front, z1: front + 0.9 }, ...(door ? [{ x0: door.from - 0.1, x1: door.to + 0.1, z0: d - thick - HOUSE.door[0] - 0.15, z1: d }] : [])], // doors need room to swing
      walls: {
        front: part(walls.front, x0, x1), left: part(walls.left, front, d - thick), right: part(walls.right, front, d - thick),
        back: { along: 'x', at: front + thick, sign: -1, from: x0, to: x1, openings: passage },
      },
    },
    {
      isBack: true, floor: number, base, top, entrance: null, aisles: aisle(passageAt, back),
      area: { x0, x1, z0: -d + thick, z1: back },
      taken: [{ ...way, z0: back - 0.9, z1: back }, ...kept],
      walls: {
        front: { along: 'x', at: back + thick, sign: 1, from: x0, to: x1, openings: passage },
        left: part(walls.left, -d + thick, back), right: part(walls.right, -d + thick, back), back: part(walls.back, x0, x1),
      },
    },
  ];
}

/** Furnishes a whole house, and hangs a lamp in every room. @param {Pile} pile @param {Room[]} rooms @param {Random} random @returns {Thing[]} */
export function furnishHouse(pile, rooms, random) {
  /** @type {Thing[]} */
  const things = [];
  for (const { name, count: [low, high], likes, ...needs } of INTERIOR.required) {
    // Rooms it likes come first, the others only if those are full.
    const isLiked = (/** @type {Room} */ room) => Number(room.isBack === (likes !== 'front'));
    const order = keepFree(rooms, needs).sort((a, b) => isLiked(b) - isLiked(a));
    if (likes === 'private') order.sort((a, b) => b.floor - a.floor);
    else if (likes !== 'any') order.sort((a, b) => a.floor - b.floor);
    const count = low + Math.floor(random() * (high - low + 1));
    for (let i = 0; i < count; i++) {
      const own = likes === 'any' ? order.map((_, n) => order[(n + i) % order.length]) : order; // flowers spread over the house
      const first = pile.blocks.length;
      const place = REQUIRED[name](pile, own, random);
      if (!place) continue;
      for (const block of pile.blocks.slice(first)) block.part = roomNumber(place.room);
      things.push({ name, floor: place.room.floor, area: place.area });
      for (const room of order) if (room.floor === place.room.floor && room.isBack === place.room.isBack) {
        room.own.taken.push(place.area); // for everything that comes after it
      }
    }
  }
  for (const room of rooms) {
    pile.part = roomNumber(room);
    const [left] = keepFree([room], {});
    addCabinets(pile, left, random);
    if (random() < INTERIOR.hangings) hangCloth(pile, left, random);
    const { x, y, z } = lampOf(room);
    pile.add([x - 0.02, x + 0.02, y + 0.12, room.top, z - 0.02, z + 0.02], HOUSE.dark);
    pile.add([x - 0.13, x + 0.13, y - 0.12, y + 0.12, z - 0.13, z + 0.13], INTERIOR.lamp, PATTERN.glow);
  }
  pile.part = PART.shell;
  return things;
}

/** Rooms are counted from downstairs, the front one first. @param {Pick<Room, 'floor' | 'isBack'>} room */
export const roomNumber = ({ floor, isBack }) => floor * 2 + Number(isBack);

/** Where a room's lamp hangs. @param {Room} room */
export const lampOf = ({ area, top }) => ({ x: (area.x0 + area.x1) / 2, y: top - 0.62, z: (area.z0 + area.z1) / 2 });
