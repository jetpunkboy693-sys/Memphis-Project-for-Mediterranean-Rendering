// Buildings: works out houses from a few attributes. Nothing about a house is stored except the number of its plot.
// blocks.js has the cubes that everything is made of, and rooms.js what stands inside.
import { addWall, createPile, onWall, PART, PATTERN, shade } from './blocks.js';
import { BUILDINGS, HOUSE, INTERIOR, YARD } from './config.js';
import { PLOT } from './cityDecompresser.js';
import { OUTSIDE } from './culling.js';
import { divideFloor, furnishHouse, lampOf } from './rooms.js';
import { createRandom, lerp } from './shorthands.js';
import { addYard, dressWalls, furnishTerrace } from './yards.js';

/** @typedef {import('./blocks.js').Block} Block */
/** @typedef {import('./blocks.js').Opening} Opening */
/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Wall} Wall */
/** @typedef {import('./blocks.js').Rect} Rect */
/** Something to stand on: a floor, the stairs, or the roof. y: its height, on stairs at their west end. slope: metres they climb per metre east. hole: where the stairs come up.
 * @typedef {{ x0: number, x1: number, z0: number, z1: number, y: number, slope?: number, hole?: { x0: number, x1: number, z0: number, z1: number } }} Surface */
/** A lamp, and the room it lights. floor: height of that room's floor. casters: what throws a shadow in its light, 6 numbers each: lowest x, y, z and highest x, y, z.
 * @typedef {{ x: number, y: number, z: number, floor: number, room: Rect, casters: Float32Array }} Lamp */
/** levels: its blocks for each distance: with rooms, without them, and as a plain shape. body: the whole house as one box. things: what the rooms have, and entrance: the place behind the front door; see rooms.js.
 * All of it in the city's own metres, y from its streets up; only things and entrance are in the house's own.
 * @typedef {{ levels: Block[][], surfaces: Surface[], portals: import('./culling.js').Portal[], lamps: Lamp[], things: import('./rooms.js').Thing[], entrance: Rect, floors: number[][], wall: number[], body: Rect & { y1: number } }} House */

// ============================================================================
// WINDOWS AND DOORS
// ============================================================================

/** Fills every opening: frames, glass, shutters, the front door, and goods in a shop's window. isFlat: from far away, a dark pane stands for the room behind.
 * @param {Pile} pile @param {Wall} wall @param {number} base @param {{ trim: number[], shutter: number[], door: number[] }} colors @param {boolean} isFlat @param {() => number} random */
function fillOpenings(pile, wall, base, { trim, shutter, door }, isFlat, random) {
  const wide = HOUSE.frame;
  const lap = 0.02; // it reaches a bit into the opening, or its side and the wall's would fight for the same pixels
  for (const { from, to, low, high, kind } of wall.openings) {
    if (kind === 'passage') continue;
    const [bottom, top] = [base + low, base + high];
    const [inner, outer] = [isFlat ? 0 : -HOUSE.wall - 0.02, 0.05];
    pile.add(onWall(wall, from - wide, from + lap, bottom, top, inner, outer), trim);
    pile.add(onWall(wall, to - lap, to + wide, bottom, top, inner, outer), trim);
    pile.add(onWall(wall, from - wide, to + wide, top - lap, top + wide, inner, outer), trim);
    // A shop's sill reaches into the room, and holds what is for sale.
    if (kind !== 'door') pile.add(onWall(wall, from - wide, to + wide, bottom - wide, bottom + lap, inner - (kind === 'shop' && !isFlat ? 0.3 : 0), outer + (kind === 'shop' ? 0.22 : 0.07)), shade(trim, 1.12));

    if (kind === 'door') {
      // It swings open when the player asks for it; the graphics card turns it (see cities.js). The number says where its hinges are, and which way is in.
      const hinge = -pile.faces;
      pile.add(onWall(wall, from + lap, to - lap, bottom, top - lap, isFlat ? 0 : -0.14, isFlat ? 0.02 : -0.08), door, PATTERN.door, false, isFlat ? 0 : hinge * (pile.faces > 0 ? 1 : 2));
      continue;
    }
    if (kind === 'window') {
      const half = (to - from) / 2;
      for (const [a, b] of [[from - wide - half, from - wide], [to + wide, to + wide + half]]) pile.add(onWall(wall, a, b, bottom, top, 0, 0.045), shutter, PATTERN.wood);
    }
    if (isFlat) pile.add(onWall(wall, from, to, bottom, top, 0, 0.02), HOUSE.dark, PATTERN.window);
    else {
      const cross = bottom + (top - bottom) * 0.62;
      pile.add(onWall(wall, from, to, bottom, top, -0.15, -0.13), HOUSE.glass, PATTERN.glass, true);
      const panes = kind === 'shop' ? 3 : 2;
      for (let pane = 1; pane < panes; pane++) pile.add(onWall(wall, lerp(from, to, pane / panes) - 0.03, lerp(from, to, pane / panes) + 0.03, bottom, top, -0.17, -0.11), trim);
      if (kind === 'window') {
        pile.add(onWall(wall, from, to, cross - 0.03, cross + 0.03, -0.17, -0.11), trim);
        continue;
      }
      // A basket or two behind the glass, not more.
      const count = 1 + Math.floor(random() * 2);
      for (let i = 0; i < count; i++) {
        const at = lerp(from + 0.4, to - 0.4, (i + lerp(0.3, 0.7, random())) / count);
        const [size, tall] = [lerp(0.15, 0.2, random()), lerp(0.18, 0.28, random())];
        const goods = HOUSE.goods[Math.floor(random() * HOUSE.goods.length)];
        pile.add(onWall(wall, at - size, at + size, bottom + lap, bottom + tall, -0.2 - size * 2, -0.2), HOUSE.wood, PATTERN.wood);
        pile.add(onWall(wall, at - size * 0.8, at + size * 0.8, bottom + tall, bottom + tall + 0.07, -0.2 - size * 1.8, -0.2 - size * 0.2), goods);
      }
    }
  }
}

/** Windows at even distances. @param {number} from @param {number} to of the wall @param {number} spacing @param {number[]} size width, sill and top @returns {Opening[]} */
function placeWindows(from, to, spacing, [wide, low, high]) {
  const count = Math.max(1, Math.floor((to - from - 0.8) / spacing));
  return Array.from({ length: count }, (_, i) => {
    const middle = from + ((i + 0.5) / count) * (to - from);
    return { from: middle - wide / 2, to: middle + wide / 2, low, high, kind: 'window' };
  });
}

/** How different two colours look: 0 = the same. @param {number[]} a @param {number[]} b */
export const colorGap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** A floor that stands out from the walls. @param {number[]} wall @param {() => number} random */
function pickFloor(wall, random) {
  const fits = INTERIOR.floors.filter(({ color }) => colorGap(color, wall) >= INTERIOR.floorGap);
  return fits[Math.floor(random() * fits.length)];
}

// ============================================================================
// HOUSE
// ============================================================================

/** One floor of a house. passageAt: where the opening between its two rooms is. @typedef {{ base: number, top: number, walls: Record<string, Wall>, passageAt: number }} Storey */

/** @param {import('./cityLayout.js').Lot} lot @returns {House} */
export function buildHouse({ x, z, width, depth, plot, faces, seed }) {
  const random = createRandom(seed);
  const kind = plot >= PLOT.firstKind ? BUILDINGS[(plot - PLOT.firstKind) % BUILDINGS.length] : BUILDINGS[Math.floor(random() * BUILDINGS.length)];
  const between = (/** @type {number[]} */ [low, high]) => lerp(low, high, random());
  const [w, d] = [(width * between(kind.wide)) / 2, (depth * between(kind.deep)) / 2]; // half of each
  const shiftZ = depth / 2 - HOUSE.yard - d; // the front stands a little back from the sidewalk
  const middleZ = z + shiftZ * faces;
  // No two houses are painted quite alike.
  const tint = lerp(1 - YARD.tint, 1 + YARD.tint, random());
  const warm = (random() - 0.5) * YARD.tint * 2;
  const paint = (/** @type {number[]} */ [red, green, blue]) => shade([red * (1 + warm), green, blue * (1 - warm)], tint);
  const [wallColor, bandColor, trim] = [paint(kind.wall), paint(kind.band), kind.trim];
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
    inFront.push({ from: side > 0 ? doorAt + 1.3 : -w + 0.9, to: side > 0 ? w - 0.9 : doorAt - 1.3, low: 1, high: 1.8, kind: 'shop' });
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
  // One flight of stairs to every floor, and the last one to the terrace. They lie right above each other.
  const climbs = random() < 0.5 ? 1 : -1;
  const flights = Array.from({ length: isTall ? 2 : 1 }, (_, number) => planStairs(w, back + thick, ground + perFloor * number, ground + perFloor * (number + 1), climbs));
  const [{ zone, hole }] = flights;
  walls.back.openings = walls.back.openings.filter(({ from, to }) => to < zone.x0 || from > zone.x1); // nothing opens behind them
  if (isTall) {
    const upper = Object.fromEntries(Object.entries(walls).map(([name, wall]) => [name, {
      ...wall, openings: name === 'front' ? placeWindows(-w + 0.3, w - 0.3, kind.spacing, kind.window) : name === 'back' ? [] : wall.openings,
    }]));
    storeys.push({ base: ground + perFloor, top: roof - HOUSE.roof, walls: upper, passageAt: lerp(-w + 1.6, w - 1.6, random()) });
  }

  const floors = storeys.map(() => pickFloor(wallColor, random));
  const own = random() < YARD.repainted ? YARD.paints[Math.floor(random() * YARD.paints.length)] : null;
  const colors = { trim, shutter: own ?? kind.shutter, door: own ? shade(own, 0.9) : kind.door };
  const plotEdge = back - (depth - HOUSE.yard - d * 2); // the far side of its plot

  /** @type {import('./rooms.js').Room[]} */
  let rooms = [];
  /** @type {import('./rooms.js').Thing[]} */
  let things = [];
  const levels = [0, 1, 2].map((level) => {
    const pile = createPile(x, middleZ, faces);
    const chance = createRandom(seed ^ 0x55555);
    // The roof is an open terrace. Its floor has the colour of the cloth that hangs over its edge.
    const terrace = [-w, w, roof - 0.05, roof, back, d];
    const inner = [back + thick, d - thick];
    pile.part = PART.outside;
    pile.add([-width / 2, width / 2, 0, HOUSE.kerb + 0.015, plotEdge, back], YARD.earth);
    pile.part = PART.shell;
    if (level === 2) {
      pile.add([-w, w, 0, roof - 0.05, back, d], wallColor);
      pile.add(terrace, bandColor);
      return pile.blocks;
    }
    if (level === 1) pile.add([-w, w, 0, roof - 0.05, back, d], wallColor);
    else {
      pile.add([-w + thick, w - thick, 0, ground, back + thick, d - thick], floors[0].color, PATTERN[floors[0].pattern]);
      pile.add([door.from, door.to, 0, ground, d - thick, d], shade(trim, 1.1));
      for (const wall of Object.values(walls)) pile.add(onWall(wall, wall.from, wall.to, 0, ground, -thick, 0), wallColor);
      rooms = storeys.flatMap((floor, number) => {
        for (const wall of Object.values(floor.walls)) addWall(pile, wall, floor.base, floor.top + HOUSE.roof - (floor === storeys[storeys.length - 1] ? 0.05 : 0), wallColor);
        // The ceiling has the colour of the walls. What lies on top of it is the next floor, and that has its own.
        const above = floors[number + 1];
        const ceiling = [-w + thick, w - thick, floor.top, floor.top + HOUSE.roof - 0.05, ...inner];
        for (const part of cutHole(ceiling, hole)) pile.add(part, shade(wallColor, 0.93));
        if (above) for (const part of cutHole([-w + thick, w - thick, floor.top + HOUSE.roof - 0.05, floor.top + HOUSE.roof, ...inner], hole)) pile.add(part, above.color, PATTERN[above.pattern]);
        return divideFloor(pile, { w, d, number, floor, split, color: shade(wallColor, 0.97), door: number ? null : door, kept: clearStairs(zone, climbs, number), aisle: (fromX, fromZ) => planAisle(zone, climbs, number, fromX, fromZ) });
      });
      flights.forEach((flight, number) => addStairs(pile, flight, wallColor, floors[number].color, number > 0, number === flights.length - 1 ? kind.parapet + 0.1 : HOUSE.stairs.rail));
      things = furnishHouse(pile, rooms, chance);
    }
    if (level === 1) {
      pile.add(terrace, bandColor, PATTERN.tiles);
      pile.add([hole.x0, hole.x1, roof, roof + 0.01, hole.z0, hole.z1], shade(bandColor, 0.55)); // from far away, the stairwell is just a shade darker
    } else for (const part of cutHole(terrace, hole)) pile.add(part, bandColor, PATTERN.tiles);
    for (const wall of Object.values(walls)) {
      const [from, to] = wall.along === 'x' ? [-w - 0.06, w + 0.06] : [back, d];
      pile.add(onWall(wall, from, to, roof - kind.bandHeight, roof, 0, 0.06), bandColor, PATTERN.scallops);
      pile.add(onWall(wall, wall.along === 'x' ? -w : back + thick, wall.along === 'x' ? w : d - thick, roof, edge, -0.16, 0), wallColor, PATTERN.plain, true); // a low wall, so that nobody falls off
      if (kind.stripe) pile.add(onWall(wall, from, to, roof - kind.bandHeight - 0.28, roof - kind.bandHeight - 0.12, 0, 0.03), kind.stripe, PATTERN.stripe);
      if (kind.plinth) pile.add(onWall(wall, from, to, 0, HOUSE.kerb + 0.3, 0, 0.05), trim);
    }
    for (const { base, walls: sides } of storeys) for (const wall of Object.values(sides)) fillOpenings(pile, wall, base, colors, level === 1, chance);
    if (kind.plinth) for (const side of [-1, 1]) pile.add([side * w - 0.09, side * w + 0.09, 0, edge, d - 0.07, d + 0.09], trim);
    pile.part = PART.outside;
    dressWalls(pile, {
      walls, ground, floorLines: storeys.slice(1).map(({ base }) => base), beamLine: kind.stripe ? null : roof - kind.bandHeight - 0.1, lowest: HOUSE.kerb + (kind.plinth ? 0.32 : 0.05), color: wallColor, trim,
    }, seed, level === 1);
    addYard(pile, { w, back, half: width / 2, edge: plotEdge }, seed, level === 1);
    furnishTerrace(pile, { w, d, roof, edge, front: walls.front }, seed);
    return pile.blocks;
  });

  const pile = createPile(x, middleZ, faces);
  const outline = pile.span(-w, w, back, d);
  /** @type {Surface[]} */
  const surfaces = [{ ...outline, y: ground }];
  const [steps, open] = [pile.span(zone.x0, zone.x1, zone.z0, zone.z1), pile.span(hole.x0, hole.x1, hole.z0, hole.z1)];
  const rises = climbs * faces; // a house that is turned around has its stairs the other way
  for (const { low, high } of flights) surfaces.push({ ...steps, y: rises > 0 ? low : high, slope: (rises * (high - low)) / (zone.x1 - zone.x0) }, { ...outline, y: high, hole: open });
  const lamps = rooms.map((room) => {
    const lamp = lampOf(room);
    const { x0, z0 } = pile.span(lamp.x, lamp.x, lamp.z, lamp.z);
    const area = pile.span(room.area.x0, room.area.x1, room.area.z0, room.area.z1);
    return { x: x0, y: lamp.y, z: z0, floor: room.base, room: area, casters: findCasters(levels[0], area, room.base, lamp.y) };
  });

  // --- Openings that somebody can look through ---
  /** @type {import('./culling.js').Portal[]} */
  const portals = storeys.flatMap(({ base, top, walls: sides, passageAt }, number) => {
    const [inFrontRoom, inBackRoom] = [number * 2, number * 2 + 1];
    const holes = Object.entries(sides).flatMap(([name, wall]) => wall.openings.map(({ from, to, low, high, kind: sort }) => {
      const [x0, x1, y0, y1, z0, z1] = onWall(wall, from, to, base + low, base + high, -thick, 0);
      const room = name === 'front' ? inFrontRoom : name === 'back' ? inBackRoom : (z0 + z1) / 2 > split ? inFrontRoom : inBackRoom;
      return { ...pile.span(x0, x1, z0, z1), y0, y1, a: room, b: OUTSIDE, isDoor: sort === 'door' };
    }));
    return [
      ...holes,
      { ...pile.span(passageAt - 0.6, passageAt + 0.6, split - thick / 2, split + thick / 2), y0: base, y1: base + 2.2, a: inFrontRoom, b: inBackRoom, isDoor: false },
      { ...open, y0: top, y1: top + HOUSE.roof, a: inBackRoom, b: number < storeys.length - 1 ? inBackRoom + 2 : OUTSIDE, isDoor: false },
    ];
  });
  return { levels, surfaces, portals, lamps, things, entrance: /** @type {Rect} */ (rooms[0].entrance), floors: floors.map(({ color }) => color), wall: wallColor, body: { ...outline, y1: roof - 0.06 } };
}

/** The biggest things in a room that throw a shadow: furniture and stairs, but not walls or carpets. @param {Block[]} blocks @param {Rect} area @param {number} base @param {number} lamp height of the lamp */
function findCasters(blocks, area, base, lamp) {
  const size = (/** @type {Block} */ { x0, x1, y0, y1, z0, z1 }) => (x1 - x0) * (z1 - z0) + (y1 - y0) * Math.max(x1 - x0, z1 - z0);
  return Float32Array.from(blocks
    .filter(({ x0, x1, y0, y1, z0, z1, pattern, part }) => part !== PART.outside && pattern !== PATTERN.glow && y1 > base + 0.06 && y0 < lamp - 0.3 && y0 > base - 0.2 &&
      x0 > area.x0 - 0.05 && x1 < area.x1 + 0.05 && z0 > area.z0 - 0.05 && z1 < area.z1 + 0.05)
    .sort((a, b) => size(b) - size(a)).slice(0, INTERIOR.shadow.most)
    .flatMap(({ x0, x1, y0, y1, z0, z1 }) => [x0, y0, z0, x1, Math.min(y1, lamp - 0.2), z1]));
}

// ============================================================================
// STAIRS
// They run along the back wall, in front of which nothing else stands: up to the terrace, in one or two flights right above each other.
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

/** The stairs, and the floor where people step on and off: nothing may stand there. @param {Rect} zone @param {number} climbs @param {number} floor 0 = downstairs. Upstairs, one flight ends and the next one begins @returns {Rect[]} */
const clearStairs = (zone, climbs, floor) => [{ ...zone, x0: zone.x0 - (floor || climbs > 0 ? 1 : 0), x1: zone.x1 + (floor || climbs < 0 ? 1 : 0) }];

/** The way from the opening between the rooms to the stairs: straight back, and then along them. @param {Rect} zone @param {number} climbs @param {number} floor @param {number} x @param {number} z where that opening is @returns {Rect[]} */
function planAisle(zone, climbs, floor, x, z) {
  const half = HOUSE.stairs.aisle / 2;
  const feet = [...(floor || climbs > 0 ? [zone.x0 - 0.5] : []), ...(floor || climbs < 0 ? [zone.x1 + 0.5] : [])]; // where people step on or off
  return [{ x0: x - half, x1: x + half, z0: zone.z1, z1: z }, { x0: Math.min(x, ...feet) - half, x1: Math.max(x, ...feet) + half, z0: zone.z1, z1: zone.z1 + half * 2 }];
}

/** What is left of a ceiling around a hole at its back edge. @param {number[]} ceiling x0, x1, y0, y1, z0, z1 @param {Stairs['hole']} hole */
const cutHole = ([x0, x1, y0, y1, z0, z1], hole) => [[x0, x1, y0, y1, hole.z1, z1], [x0, hole.x0, y0, y1, z0, hole.z1], [hole.x1, x1, y0, y1, z0, hole.z1]];

/** @param {Pile} pile @param {Stairs} stairs @param {number[]} color of the walls @param {number[]} stepColor
 * @param {boolean} isOpen another flight lies below it, so its steps are thin @param {number} rail height of the rail around the hole above */
function addStairs(pile, { zone, hole, climbs, low, high }, color, stepColor, isOpen, rail) {
  const { steps } = HOUSE.stairs;
  const long = zone.x1 - zone.x0;
  const at = (/** @type {number} */ share) => (climbs > 0 ? zone.x0 + long * share : zone.x1 - long * share);
  for (let step = 0; step < steps; step++) {
    const [x0, x1] = [at(step / steps), at((step + 1) / steps)].sort((a, b) => a - b);
    const top = lerp(low, high, (step + 1) / steps);
    pile.add([x0, x1, isOpen ? Math.max(low, top - 0.34) : low, top, zone.z0, zone.z1], shade(stepColor, step % 2 ? 0.88 : 1));
    // Their side is a wall for whoever stands beside them, but it stays below the feet of whoever climbs.
    const reach = lerp(low, high, step / steps) - 0.15;
    if (reach > low + 0.4) pile.add([x0, x1, low, reach, zone.z1, zone.z1 + 0.03], color, PATTERN.plain, true);
  }
  const end = at(1);
  if (!isOpen) pile.add([Math.min(end, end - climbs * 0.05), Math.max(end, end - climbs * 0.05), low, high - 0.5, zone.z0, zone.z1], color, PATTERN.plain, true);
  // A rail upstairs, along the hole and across its low end.
  pile.add([hole.x0, hole.x1, high, high + rail, hole.z1, hole.z1 + 0.09], color, PATTERN.plain, true);
  const start = climbs > 0 ? hole.x0 : hole.x1;
  pile.add([Math.min(start, start - climbs * 0.09), Math.max(start, start - climbs * 0.09), high, high + rail, hole.z0, hole.z1 + 0.09], color, PATTERN.plain, true);
}
