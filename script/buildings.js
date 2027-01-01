// Buildings: works out houses from a few attributes. Everything is made of one block: the cube that the rocks and the sun are made of,
// stretched to any width, height and length, with a colour and a pattern. Nothing about a house is stored except the number of its plot.
// No three.js here. cities.js draws the blocks; the patterns are in cities.js too.
import { BUILDINGS, HOUSE, INTERIOR } from './config.js';
import { PLOT } from './cityDecompresser.js';
import { createRandom, lerp } from './shorthands.js';

/** What the graphics card draws on a block. */
export const PATTERN = { plain: 0, scallops: 1, stripe: 2, asphalt: 3, tiles: 4, wood: 5, window: 6, glow: 7 };

/** From x0 to x1, y0 to y1 and z0 to z1. solid: nobody can walk through it. @typedef {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number[], pattern: number, solid: boolean }} Block */
/** Something to stand on: a floor, the stairs, or the roof. y: its height, on stairs at their west end. slope: metres they climb per metre east. hole: where the stairs come up.
 * @typedef {{ x0: number, x1: number, z0: number, z1: number, y: number, slope?: number, hole?: { x0: number, x1: number, z0: number, z1: number } }} Surface */
/** levels: its blocks for each distance: with rooms, without them, and as a plain shape. body: the whole house as one box. All of it in the city's own metres, y from its streets up.
 * @typedef {{ levels: Block[][], surfaces: Surface[], body: { x0: number, x1: number, z0: number, z1: number, y1: number } }} House */
/** A hole in a wall, in metres along it and up from its foot. @typedef {{ from: number, to: number, low: number, high: number, kind: 'door' | 'window' | 'shop' | 'passage' }} Opening */

const shade = (/** @type {number[]} */ color, /** @type {number} */ by) => color.map((channel) => Math.min(255, channel * by));

/** Collects blocks. Rooms are planned with the front to the south (+z) and the middle at (0, 0); `place` puts them on their plot.
 * @param {number} x @param {number} z @param {number} faces 1 = as planned, -1 = turned half around */
function createPile(x, z, faces) {
  /** @type {Block[]} */
  const blocks = [];
  const span = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ middle) => (faces > 0 ? [middle + a, middle + b] : [middle - b, middle - a]);
  return {
    blocks,
    span: (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ z0, /** @type {number} */ z1) => {
      const [[a, b], [c, d]] = [span(x0, x1, x), span(z0, z1, z)];
      return { x0: a, x1: b, z0: c, z1: d };
    },
    /** @param {number[]} box x0, x1, y0, y1, z0, z1 @param {number[]} color 0-255 @param {number} [pattern] @param {boolean} [solid] */
    add([x0, x1, y0, y1, z0, z1], color, pattern = PATTERN.plain, solid = false) {
      if (x1 - x0 < 0.005 || y1 - y0 < 0.005 || z1 - z0 < 0.005) return;
      blocks.push({ ...this.span(x0, x1, z0, z1), y0, y1, color, pattern, solid });
    },
  };
}
/** @typedef {ReturnType<typeof createPile>} Pile */

// ============================================================================
// WALLS
// ============================================================================

/** The four sides of a house. along: the axis the wall runs along. sign: which way is out. @typedef {{ along: 'x' | 'z', at: number, sign: number, from: number, to: number, openings: Opening[] }} Wall */

/** Puts a block on a wall. out: metres from its outer face, below 0 is into the wall. @param {Wall} wall @param {number} from @param {number} to @param {number} low @param {number} high @param {number} inner @param {number} outer */
function onWall({ along, at, sign }, from, to, low, high, inner, outer) {
  const [a, b] = [at + sign * inner, at + sign * outer].sort((p, q) => p - q);
  return along === 'x' ? [from, to, low, high, a, b] : [a, b, low, high, from, to];
}

/** Builds a wall around its openings. @param {Pile} pile @param {Wall} wall @param {number} low @param {number} high @param {number[]} color */
function addWall(pile, wall, low, high, color) {
  let done = wall.from;
  for (const { from, to, low: sill, high: top } of [...wall.openings].sort((a, b) => a.from - b.from)) {
    pile.add(onWall(wall, done, from, low, high, -HOUSE.wall, 0), color, PATTERN.plain, true);
    pile.add(onWall(wall, from, to, low, low + sill, -HOUSE.wall, 0), color, PATTERN.plain, true);
    pile.add(onWall(wall, from, to, low + top, high, -HOUSE.wall, 0), color, PATTERN.plain, true);
    done = to;
  }
  pile.add(onWall(wall, done, wall.to, low, high, -HOUSE.wall, 0), color, PATTERN.plain, true);
}

/** The frame around every opening, and what lies in a shop's window. isFlat: from far away, a dark pane stands for the room behind. @param {Pile} pile @param {Wall} wall @param {number} base @param {number[]} trim
 * @param {boolean} isFlat @param {() => number} random */
function addFrames(pile, wall, base, trim, isFlat, random) {
  const wide = HOUSE.frame;
  const lap = 0.02; // it reaches a bit into the opening, or its side and the wall's would fight for the same pixels
  for (const { from, to, low, high, kind } of wall.openings) {
    if (kind === 'passage') continue;
    const [bottom, top] = [base + low, base + high];
    const [inner, outer] = [isFlat ? 0 : -HOUSE.wall - 0.02, 0.05];
    pile.add(onWall(wall, from - wide, from + lap, bottom, top, inner, outer), trim);
    pile.add(onWall(wall, to - lap, to + wide, bottom, top, inner, outer), trim);
    pile.add(onWall(wall, from - wide, to + wide, top - lap, top + wide, inner, outer), trim);
    if (kind !== 'door') pile.add(onWall(wall, from - wide, to + wide, bottom - wide, bottom + lap, inner, outer + (kind === 'shop' ? 0.22 : 0.07)), shade(trim, 1.12));
    if (isFlat) pile.add(onWall(wall, from, to, bottom, top, 0, 0.02), HOUSE.dark, PATTERN.window);
    else if (kind === 'shop') {
      // Baskets and crates on the counter.
      for (let at = from + 0.35; at < to - 0.3; at += lerp(0.55, 0.95, random())) {
        const [size, tall] = [lerp(0.14, 0.24, random()), lerp(0.16, 0.34, random())];
        const goods = HOUSE.goods[Math.floor(random() * HOUSE.goods.length)];
        pile.add(onWall(wall, at - size, at + size, bottom, bottom + tall, -size * 2, -0.02), HOUSE.wood, PATTERN.wood);
        pile.add(onWall(wall, at - size * 0.8, at + size * 0.8, bottom + tall, bottom + tall + 0.07, -size * 1.8, -0.08), goods);
      }
    }
  }
}

// ============================================================================
// ROOMS
// Furniture stands on fixed spots along the walls (INTERIOR.spots). Chance only decides which spots are used, and by what.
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

/** Fills one room. @param {Pile} pile @param {{ walls: Record<string, Wall> }} room walls: by side, each only as long as the room @param {number} base @param {() => number} random @param {{ x0: number, x1: number, z0: number, z1: number }[]} [kept] places that stay empty */
function furnish(pile, { walls }, base, random, kept = []) {
  const taken = [...kept]; // corners are taken by whatever comes first
  for (const { wall: side, share } of INTERIOR.spots) {
    const wall = walls[side];
    if (!wall || random() > INTERIOR.filled) continue;
    const middle = lerp(wall.from, wall.to, share);
    const fits = Object.keys(CABINETS).filter((name) => {
      const { wide, high } = CABINETS[name];
      const [from, to] = [middle - wide / 2, middle + wide / 2];
      return from > wall.from + 0.05 && to < wall.to - 0.05 && wall.openings.every((hole) => hole.to + 0.15 < from || hole.from - 0.15 > to || (hole.kind === 'window' && hole.low >= high));
    });
    if (!fits.length) continue;
    const name = fits[Math.floor(random() * fits.length)];
    const [x0, x1, , , z0, z1] = onWall(wall, middle - CABINETS[name].wide / 2, middle + CABINETS[name].wide / 2, 0, 1, -HOUSE.wall - 0.02 - CABINETS[name].deep, -HOUSE.wall);
    if (taken.some((other) => x0 < other.x1 + 0.1 && x1 > other.x0 - 0.1 && z0 < other.z1 + 0.1 && z1 > other.z0 - 0.1)) continue;
    taken.push({ x0, x1, z0, z1 });
    addCabinet(pile, wall, middle, base, name, random);
  }
}

// ============================================================================
// HOUSE
// ============================================================================

/** Windows at even distances. @param {number} from @param {number} to of the wall @param {number} spacing @param {number[]} size width, sill and top @returns {Opening[]} */
function placeWindows(from, to, spacing, [wide, low, high]) {
  const count = Math.max(1, Math.floor((to - from - 0.8) / spacing));
  return Array.from({ length: count }, (_, i) => {
    const middle = from + ((i + 0.5) / count) * (to - from);
    return { from: middle - wide / 2, to: middle + wide / 2, low, high, kind: 'window' };
  });
}

/** One floor of a house. passageAt: where the opening between its two rooms is. @typedef {{ base: number, top: number, walls: Record<string, Wall>, passageAt: number }} Storey */

/** @param {import('./cityLayout.js').Lot} lot @returns {House} */
export function buildHouse({ x, z, width, depth, plot, faces, seed }) {
  const random = createRandom(seed);
  const kind = plot >= PLOT.firstKind ? BUILDINGS[(plot - PLOT.firstKind) % BUILDINGS.length] : BUILDINGS[Math.floor(random() * BUILDINGS.length)];
  const between = (/** @type {number[]} */ [low, high]) => lerp(low, high, random());
  const [w, d] = [(width * between(kind.wide)) / 2, (depth * between(kind.deep)) / 2]; // half of each
  const shiftZ = depth / 2 - HOUSE.yard - d; // the front stands a little back from the sidewalk
  const middleZ = z + shiftZ * faces;
  const tint = lerp(0.96, 1.04, random());
  const [wallColor, bandColor, trim] = [shade(kind.wall, tint), shade(kind.band, tint), kind.trim];
  const { wall: thick, storey } = HOUSE;
  const ground = HOUSE.kerb + 0.15; // the floor is one step above the yard
  const isTall = random() < kind.tall;
  const perFloor = storey + HOUSE.roof;
  const roof = ground + perFloor * (isTall ? 2 : 1);
  const edge = roof + kind.parapet;

  // --- Openings ---
  const doorAt = kind.shop ? w * 0.62 * (random() < 0.5 ? -1 : 1) : (random() - 0.5) * w * 0.8;
  /** @type {Opening} */
  const door = { from: doorAt - HOUSE.door[0] / 2, to: doorAt + HOUSE.door[0] / 2, low: 0, high: HOUSE.door[1], kind: 'door' };
  /** @type {Opening[]} */
  const inFront = [door];
  if (kind.shop) {
    const side = -Math.sign(doorAt);
    inFront.push({ from: side > 0 ? doorAt + 1.3 : -w + 0.9, to: side > 0 ? w - 0.9 : doorAt - 1.3, low: 1, high: 2.25, kind: 'shop' });
  } else {
    if (door.from + w > 2.4) inFront.push(...placeWindows(-w + 0.3, door.from - 0.3, kind.spacing, kind.window));
    if (w - door.to > 2.4) inFront.push(...placeWindows(door.to + 0.3, w - 0.3, kind.spacing, kind.window));
  }
  const back = -d;
  const split = back + thick + (d * 2 - thick * 2) * between([0.4, 0.5]); // where the wall between the two rooms stands
  /** @type {Record<string, Wall>} */
  const walls = {
    front: { along: 'x', at: d, sign: 1, from: -w, to: w, openings: inFront },
    back: { along: 'x', at: back, sign: -1, from: -w, to: w, openings: placeWindows(-w, w, kind.spacing * 1.5, kind.window) },
    left: { along: 'z', at: -w, sign: -1, from: back + thick, to: d - thick, openings: random() < 0.6 ? placeWindows(split + thick, d - thick, 9, kind.window) : [] },
    right: { along: 'z', at: w, sign: 1, from: back + thick, to: d - thick, openings: random() < 0.6 ? placeWindows(split + thick, d - thick, 9, kind.window) : [] },
  };
  /** Every floor has its own walls. @type {Storey[]} */
  const storeys = [{ base: ground, top: ground + storey, walls, passageAt: lerp(-w + 1.6, w - 1.6, random()) }];
  const stairs = isTall ? planStairs(w, back + thick, ground, ground + perFloor, random() < 0.5 ? 1 : -1) : null;
  if (stairs) {
    // Nothing opens behind the stairs. Upstairs there are only windows.
    walls.back.openings = walls.back.openings.filter(({ from, to }) => to < stairs.zone.x0 || from > stairs.zone.x1);
    const upper = Object.fromEntries(Object.entries(walls).map(([name, wall]) => [name, {
      ...wall, openings: name === 'front' ? placeWindows(-w + 0.3, w - 0.3, kind.spacing, kind.window) : name === 'back' ? [] : wall.openings,
    }]));
    storeys.push({ base: ground + perFloor, top: roof - HOUSE.roof, walls: upper, passageAt: lerp(-w + 1.6, w - 1.6, random()) });
  }

  const levels = [0, 1, 2].map((level) => {
    const pile = createPile(x, middleZ, faces);
    const chance = createRandom(seed ^ 0x55555);
    if (level === 2) {
      pile.add([-w, w, 0, roof, back, d], wallColor);
      pile.add([-w - 0.06, w + 0.06, edge - kind.bandHeight, edge, back - 0.06, d + 0.06], bandColor);
      return pile.blocks;
    }
    if (level === 1) pile.add([-w, w, 0, roof, back, d], wallColor);
    else {
      pile.add([-w + thick, w - thick, 0, ground, back + thick, d - thick], HOUSE.floorColor, PATTERN.tiles);
      pile.add([door.from, door.to, 0, ground, d - thick, d], HOUSE.floorColor);
      for (const wall of Object.values(walls)) pile.add(onWall(wall, wall.from, wall.to, 0, ground, -thick, 0), wallColor);
      storeys.forEach((floor, number) => {
        for (const wall of Object.values(floor.walls)) addWall(pile, wall, floor.base, floor.top + HOUSE.roof, wallColor);
        // The ceiling, which is the next floor or the roof. The stairs come up through it.
        const ceiling = [-w + thick, w - thick, floor.top, floor.top + HOUSE.roof, back + thick, d - thick];
        for (const part of stairs && number === 0 ? cutHole(ceiling, stairs.hole) : [ceiling]) pile.add(part, shade(wallColor, 0.93));
        addRooms(pile, { w, d, floor, split, color: shade(wallColor, 0.97), kept: stairs ? [stairs.zone] : [] }, chance);
      });
      if (stairs) addStairs(pile, stairs, wallColor);
    }
    for (const wall of Object.values(walls)) {
      // The coloured band around the top hangs down in teeth, as in the user's picture, and reaches up past the roof.
      const [from, to] = wall.along === 'x' ? [-w - 0.06, w + 0.06] : [back, d];
      pile.add(onWall(wall, from, to, edge - kind.bandHeight, edge, 0, 0.06), bandColor, PATTERN.scallops);
      pile.add(onWall(wall, wall.along === 'x' ? -w : back + thick, wall.along === 'x' ? w : d - thick, roof, edge, -thick, 0), shade(bandColor, 0.95));
      if (kind.stripe) pile.add(onWall(wall, from, to, edge - kind.bandHeight - 0.32, edge - kind.bandHeight - 0.14, 0, 0.03), kind.stripe, PATTERN.stripe);
      if (kind.plinth) pile.add(onWall(wall, from, to, 0, HOUSE.kerb + 0.3, 0, 0.05), trim);
    }
    for (const { base, walls: own } of storeys) for (const wall of Object.values(own)) addFrames(pile, wall, base, trim, level === 1, chance);
    if (kind.plinth) for (const side of [-1, 1]) pile.add([side * w - 0.09, side * w + 0.09, 0, edge, d - 0.07, d + 0.09], trim);
    return pile.blocks;
  });

  const { span } = createPile(x, middleZ, faces);
  const outline = span(-w, w, back, d);
  /** @type {Surface[]} */
  const surfaces = [{ ...outline, y: ground }, { ...outline, y: roof }];
  if (stairs) {
    const { zone, hole, climbs, low, high } = stairs;
    const [steps, open] = [span(zone.x0, zone.x1, zone.z0, zone.z1), span(hole.x0, hole.x1, hole.z0, hole.z1)];
    const rises = climbs * faces; // a house that is turned around has its stairs the other way
    surfaces.push({ ...steps, y: rises > 0 ? low : high, slope: (rises * (high - low)) / (zone.x1 - zone.x0) }, { ...outline, y: high, hole: open });
  }
  return { levels, surfaces, body: { ...outline, y1: edge - 0.05 } };
}

// ============================================================================
// STAIRS
// They run along the back wall, in front of which nothing else stands.
// ============================================================================

/** climbs: 1 = up towards +x, -1 = towards -x. low, high: the floors they join. zone: where they stand. hole: the opening above them.
 * @typedef {{ zone: { x0: number, x1: number, z0: number, z1: number }, hole: { x0: number, x1: number, z0: number, z1: number }, climbs: number, low: number, high: number }} Stairs */

/** @param {number} w half the width of the house @param {number} z the inside of its back wall @param {number} low @param {number} high @param {number} climbs @returns {Stairs} */
function planStairs(w, z, low, high, climbs) {
  const { long, wide, headroom } = HOUSE.stairs;
  const zone = { x0: -long / 2, x1: long / 2, z0: z, z1: z + wide };
  // Over the first steps the ceiling is still high enough to walk under.
  const covered = ((high - low - HOUSE.roof - headroom) / (high - low)) * long;
  return { zone, hole: { ...zone, ...(climbs > 0 ? { x0: zone.x0 + covered } : { x1: zone.x1 - covered }) }, climbs, low, high };
}

/** What is left of a ceiling around a hole at its back edge. @param {number[]} ceiling x0, x1, y0, y1, z0, z1 @param {Stairs['hole']} hole */
const cutHole = ([x0, x1, y0, y1, z0, z1], hole) => [[x0, x1, y0, y1, hole.z1, z1], [x0, hole.x0, y0, y1, z0, hole.z1], [hole.x1, x1, y0, y1, z0, hole.z1]];

/** @param {Pile} pile @param {Stairs} stairs @param {number[]} color */
function addStairs(pile, { zone, hole, climbs, low, high }, color) {
  const { steps } = HOUSE.stairs;
  const long = zone.x1 - zone.x0;
  const at = (/** @type {number} */ share) => (climbs > 0 ? zone.x0 + long * share : zone.x1 - long * share);
  for (let step = 0; step < steps; step++) {
    const [x0, x1] = [at(step / steps), at((step + 1) / steps)].sort((a, b) => a - b);
    const top = lerp(low, high, (step + 1) / steps);
    pile.add([x0, x1, low, top, zone.z0, zone.z1], shade(HOUSE.floorColor, step % 2 ? 0.92 : 1));
    // Their side is a wall for whoever stands beside them, but it stays below the feet of whoever climbs.
    const reach = lerp(low, high, step / steps) - 0.15;
    if (reach > low + 0.4) pile.add([x0, x1, low, reach, zone.z1, zone.z1 + 0.03], color, PATTERN.plain, true);
  }
  const end = at(1);
  pile.add([Math.min(end, end - climbs * 0.05), Math.max(end, end - climbs * 0.05), low, high - 0.5, zone.z0, zone.z1], color, PATTERN.plain, true);
  // A rail upstairs, along the hole and across its low end.
  const { rail } = HOUSE.stairs;
  pile.add([hole.x0, hole.x1, high, high + rail, hole.z1, hole.z1 + 0.09], color, PATTERN.plain, true);
  const start = climbs > 0 ? hole.x0 : hole.x1;
  pile.add([Math.min(start, start - climbs * 0.09), Math.max(start, start - climbs * 0.09), high, high + rail, hole.z0, hole.z1 + 0.09], color, PATTERN.plain, true);
}

/** The wall between the rooms, the lamps and the furniture. @param {Pile} pile
 * @param {{ w: number, d: number, floor: Storey, split: number, color: number[], kept: { x0: number, x1: number, z0: number, z1: number }[] }} plan @param {() => number} random */
function addRooms(pile, { w, d, floor: { base: ground, top, walls, passageAt }, split, color, kept }, random) {
  const { wall: thick } = HOUSE;
  /** @type {Opening[]} */
  const passage = [{ from: passageAt - 0.6, to: passageAt + 0.6, low: 0, high: 2.2, kind: 'passage' }];
  /** @type {Wall} */
  const between = { along: 'x', at: split + thick / 2, sign: 1, from: -w + thick, to: w - thick, openings: passage };
  addWall(pile, between, ground, top, color);
  const cut = (/** @type {Wall} */ wall, /** @type {number} */ from, /** @type {number} */ to) => ({ ...wall, from, to });
  const inner = [-w + thick, w - thick];
  furnish(pile, { walls: {
    front: cut(walls.front, inner[0], inner[1]),
    left: cut(walls.left, split + thick / 2, d - thick),
    right: cut(walls.right, split + thick / 2, d - thick),
    back: { along: 'x', at: split + thick / 2 + thick, sign: -1, from: inner[0], to: inner[1], openings: passage }, // the middle wall, seen from the front room
  } }, ground, random);
  furnish(pile, { walls: {
    front: { along: 'x', at: split - thick / 2 + thick, sign: 1, from: inner[0], to: inner[1], openings: passage },
    left: cut(walls.left, -d + thick, split - thick / 2),
    right: cut(walls.right, -d + thick, split - thick / 2),
    back: cut(walls.back, inner[0], inner[1]),
  } }, ground, random, kept);
  for (const middle of [(split + d) / 2, (split - d) / 2]) {
    pile.add([-0.02, 0.02, top - 0.5, top, middle - 0.02, middle + 0.02], HOUSE.dark);
    pile.add([-0.13, 0.13, top - 0.74, top - 0.5, middle - 0.13, middle + 0.13], INTERIOR.lamp, PATTERN.glow);
  }
}
