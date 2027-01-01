// Buildings: turns a plan (housePlan.js) into blocks, dressed by a style such as EGYPTIAN. Nothing about a house is stored except its plot and its seed.
// rooms.js furnishes it, and yards.js adds its garden and what stands on its terraces.
// Each house has three levels: from nearby with all its rooms, from the street with flat windows, and from far away as plain shapes. Each is only built when it is needed.
import { addWall, createPile, cutHole, onFace, PART, pick, PATTERN, shade } from './blocks.js';
import { CITY, HOUSE, INTERIOR, YARD } from './config.js';
import { OUTSIDE } from './culling.js';
import { listDecks } from './crafts.js';
import { addFlowers } from './furniture.js';
import { EGYPTIAN } from './egyptian.js';
import { joinCells, levelOf, planHouse } from './housePlan.js';
import { STORES } from './names.js';
import { furnishRooms } from './rooms.js';
import { createRandom, lerp } from './shorthands.js';
import { dressStore, STORE_FLOORS } from './stores.js';
import { addYard, furnishTerraces } from './yards.js';

/** @typedef {import('./blocks.js').Block} Block */
/** @typedef {import('./blocks.js').Rect} Rect */
/** @typedef {import('./blocks.js').Face} Face */
/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./housePlan.js').Plan} Plan */
/** Something to stand on: a floor, a flight of stairs, or a roof. y: its height at (x0, z0). slopeZ, slopeX: metres it climbs per metre towards +z and +x. rise: for pyramids, whose height follows no single slope. holes: where stairs come up, and it is not there. @typedef {Rect & { y: number, slopeZ: number, slopeX?: number, hole: Rect | null, rise?: (x: number, z: number) => { y: number, slopeX: number, slopeZ: number } }} Surface */
/** A lamp, and the room it lights. casters: what throws a shadow in its light, 6 numbers each: lowest x, y, z and highest x, y, z. top: up to where it lights it. power: 1 = as in a home. @typedef {{ x: number, y: number, z: number, floor: number, top: number, power: number, room: Rect, casters: Float32Array }} Lamp */

/** The styles that buildings can have. The order is the number in buildings.bin: only ever add to the end. @type {import('./egyptian.js').Style[]} */
export const STYLES = [EGYPTIAN];

/** Which kind of building stands on each plot: mostly homes, here and there a store, an apartment house, or the house of a craftsman.
 * Every sort is dealt like cards from a shuffled deck, so a city has some of everything, and hardly ever two of the same next to each other.
 * @param {import('./buildingDecompresser.js').Catalog} catalog @param {import('./cityLayout.js').Lot[]} lots @param {number} only 0, or 1 + the number of the only kind @param {number} seed @returns {import('./buildingDecompresser.js').Kind[]} */
export function dealKinds({ kinds, specials }, lots, only, seed) {
  const random = createRandom(seed ^ 0x1234);
  const cornerStore = STORES.indexOf('corner') + 1;
  /** @param {(kind: import('./buildingDecompresser.js').Kind) => boolean} fits */
  const createDeck = (fits) => {
    const cards = kinds.filter(fits).flatMap((kind) => Array.from({ length: kind.weight }, () => kind));
    /** @type {typeof kinds} */
    let deck = [];
    return () => {
      if (!deck.length) deck = cards.map((kind) => ({ kind, at: random() })).sort((a, b) => a.at - b.at).map(({ kind }) => kind);
      return /** @type {import('./buildingDecompresser.js').Kind} */ (deck.pop());
    };
  };
  const [corner, store] = [createDeck((kind) => kind.store === cornerStore), createDeck((kind) => kind.store > 0 && kind.store !== cornerStore)];
  const [flats, craft, home] = [createDeck((kind) => kind.flats), createDeck((kind) => kind.craft > 0), createDeck((kind) => !kind.store && !kind.flats && !kind.craft)];
  const { mix } = CITY;
  return lots.map((lot) => {
    if (lot.special >= 0) return specials[lot.special].kind;
    if (only) return kinds[only - 1];
    const chance = createRandom(lot.seed ^ 0x1234)();
    // A corner store stands at a corner and nowhere else.
    if (lot.corner) return chance < mix.corner * 0.6 ? corner() : chance < mix.corner ? store() : home();
    if (chance < mix.store) return store();
    if (chance < mix.store + mix.flats && lot.cells[0] > 3) return flats();
    return chance > 1 - mix.craft && lot.cells[1] > 3 ? craft() : home();
  });
}

/** How different two colours look: 0 = the same. @param {number[]} a @param {number[]} b */
export const colorGap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Every owner paints a little differently. @param {import('./buildingDecompresser.js').Kind} kind @param {() => number} random @returns {import('./egyptian.js').Colors} */
function mixColors(kind, random) {
  const [light, warm] = [lerp(1 - YARD.tint, 1 + YARD.tint, random()), (random() - 0.5) * YARD.tint * 2];
  const paint = (/** @type {number[]} */ [red, green, blue]) => shade([red * (1 + warm), green, blue * (1 - warm)], light);
  const own = random() < YARD.repainted && !kind.store ? pick(YARD.paints, random) : null;
  return { wall: paint(kind.wall), band: paint(kind.band), trim: kind.trim, shutter: own ?? kind.shutter, door: own ? shade(own, 0.88) : kind.door, blue: kind.stripes, gold: HOUSE.gold };
}

/** The edges of all terraces: faces that look outwards, each as long as it can be. @param {Plan} plan @returns {{ face: Face, level: number }[]} */
function findEdges({ columns, rows, heights, xs, zs }) {
  const at = (/** @type {number} */ column, /** @type {number} */ row) => (column < 0 || row < 0 || column >= columns || row >= rows ? 0 : heights[row * columns + column]);
  /** @type {{ face: Face, level: number }[]} */
  const edges = [];
  /** @param {'x' | 'z'} along @param {number} line @param {number[]} ends @param {(i: number) => [number, number]} pair heights on the lower and the higher side */
  const follow = (along, line, ends, pair) => {
    for (let i = 0; i + 1 < ends.length; i++) {
      const [a, b] = pair(i);
      if (a === b) continue;
      const [level, sign] = a > b ? [a, 1] : [b, -1];
      const last = edges[edges.length - 1];
      if (last && last.level === level && last.face.along === along && last.face.at === line && last.face.sign === sign && last.face.to === ends[i]) last.face.to = ends[i + 1];
      else edges.push({ level, face: { along, at: line, sign, from: ends[i], to: ends[i + 1], openings: [] } });
    }
  };
  zs.forEach((z, row) => follow('x', z, xs, (i) => [at(i, row - 1), at(i, row)]));
  xs.forEach((x, column) => follow('z', x, zs, (i) => [at(column - 1, i), at(column, i)]));
  return edges;
}

/** @param {import('./cityLayout.js').Lot} lot @param {import('./buildingDecompresser.js').Kind} kind */
export function buildHouse(lot, kind) {
  const plan = planHouse(lot, kind);
  const style = STYLES[kind.style];
  const { rooms, walls, stairs, terraces, heights, columns, xs, zs, stories, hall } = plan;
  const random = createRandom(lot.seed ^ 0x3c6ef);
  const colors = mixColors(kind, random);
  const fits = INTERIOR.floors.filter(({ color }) => colorGap(color, colors.wall) >= INTERIOR.floorGap);
  // Each floor of the house has its own, and bathrooms and kitchens always have tiles.
  const floors = Array.from({ length: stories }, () => pick(fits, random));
  const wet = fits.find(({ pattern }) => pattern === 'tiles') ?? fits[0];
  const floorOf = (/** @type {import('./housePlan.js').Room} */ { type, floor, goods }) => (goods && STORE_FLOORS[goods]) || (type === 'kitchen' || type === 'bath' || goods ? wet : floors[floor]);
  const bodies = joinCells(plan).map(({ rect, height }) => ({ ...rect, y0: 0, y1: levelOf(height) }));
  const edges = findEdges(plan);
  const top = levelOf(stories);

  /** Walls, floors and roofs around the rooms, as somebody sees them who can walk in. @param {Pile} pile */
  function raiseWalls(pile) {
    for (const wall of walls) {
      if (!wall.floor) pile.add(onFace(wall, wall.from, wall.to, 0, wall.low - 0.015, -wall.thick, 0), colors.wall, PATTERN.wall); // a little lower than the floor, which shows in the doorways
      addWall(pile, wall, wall.thick, wall.low, wall.top - 0.015, wall.side === 'inside' ? shade(colors.wall, 0.98) : colors.wall, PATTERN.wall);
    }
    for (const room of rooms) {
      const cell = [xs[room.column], xs[room.column + 1], 0, 0, zs[room.row], zs[room.row + 1]];
      const slab = (/** @type {number} */ low, /** @type {number} */ high) => [cell[0], cell[1], low, high, cell[4], cell[5]];
      const isHall = room.column === hall.column && room.row === hall.row;
      const { color, pattern } = floorOf(room);
      // The floor lies on the ceiling of the room below, as a layer of its own.
      if (!room.floor) pile.add(slab(0, room.base), color, PATTERN[pattern]);
      else for (const part of cutHole(slab(room.base - 0.06, room.base), isHall ? stairs.zone : null)) pile.add(part, color, PATTERN[pattern]);
      for (const part of cutHole(slab(room.top, room.top + HOUSE.slab - 0.06), isHall ? stairs.zone : null)) pile.add(part, shade(colors.wall, 0.95), PATTERN.plain);
    }
    for (let floor = 0; floor < stories; floor++) addStairs(pile, plan, floor, colors.wall, floors[floor].color);
  }

  /** @param {number} level 0 = from nearby */
  function build(level) {
    const pile = createPile();
    const chance = createRandom(lot.seed ^ 0x55555);
    if (level) for (const { x0, x1, z0, z1, y1 } of bodies) pile.add([x0, x1, 0, y1 - 0.06, z0, z1], colors.wall, PATTERN.wall);
    else raiseWalls(pile);
    // The roofs are open terraces, with tiles in a colour of their own.
    for (const { y, cells, level: height } of terraces) for (const { column, row } of cells) {
      const isHall = height === stories && column === hall.column && row === hall.row;
      const floor = [xs[column], xs[column + 1], y - 0.06, y, zs[row], zs[row + 1]];
      for (const part of cutHole(floor, isHall && !level ? stairs.zone : null)) pile.add(part, colors.band, level > 1 ? PATTERN.plain : PATTERN.tiles);
      if (isHall && level === 1) pile.add([stairs.zone.x0, stairs.zone.x1, y, y + 0.01, stairs.zone.z0, stairs.zone.z1], shade(colors.band, 0.5));
    }
    if (level > 1) {
      for (const { face, level: height } of edges) pile.add(onFace(face, face.from, face.to, levelOf(height) - 0.5, levelOf(height) + kind.parapet, -0.1, 0.02), colors.wall, PATTERN.wall);
      return pile.blocks;
    }
    for (const { face, level: height } of edges) style.crown(pile, face, levelOf(height), colors, kind, level);
    for (const wall of walls) {
      if (level && wall.outer !== OUTSIDE) continue;
      for (const opening of wall.openings) style.frame(pile, wall, opening, wall.low, colors, level, chance);
    }
    pile.part = PART.outside;
    style.dress(pile, plan, colors, level, chance);
    dressStore(pile, plan, level, createRandom(lot.seed ^ 0x77777));
    for (const balcony of plan.balconies) addBalcony(pile, balcony, colors, level, chance);
    addYard(pile, lot, plan, level, createRandom(lot.seed ^ 0x2468a));
    furnishTerraces(pile, plan, level, createRandom(lot.seed ^ 0x33333));
    if (!level) furnishRooms(pile, plan, createRandom(lot.seed ^ 0x71717));
    return pile.blocks;
  }

  /** @type {Surface[]} */
  const surfaces = rooms.map((room) => ({ x0: xs[room.column], x1: xs[room.column + 1], z0: zs[room.row], z1: zs[room.row + 1], y: room.base, slopeZ: 0, hole: room.type === 'landing' ? stairs.zone : null }));
  for (const { y, cells, level } of terraces) for (const { column, row } of cells) {
    surfaces.push({ x0: xs[column], x1: xs[column + 1], z0: zs[row], z1: zs[row + 1], y, slopeZ: 0, hole: level === stories && column === hall.column && row === hall.row ? stairs.zone : null });
  }
  for (let floor = 0; floor < stories; floor++) surfaces.push(...climbStairs(plan, floor));
  for (const { wall, from, to, y } of plan.balconies) surfaces.push({ x0: from, x1: to, z0: wall.at, z1: wall.at + HOUSE.balcony.deep, y, slopeZ: 0, hole: null });

  if (kind.craft) surfaces.push(...listDecks(kind.craft, lot));

  return { plan, colors, kind, top, bodies, surfaces, portals: findPortals(plan), floors, build };
}
/** @typedef {ReturnType<typeof buildHouse>} House */

/** A slab with a rail of reeds or a wall, and plants on it. @param {Pile} pile @param {import('./housePlan.js').Balcony} balcony @param {import('./egyptian.js').Colors} colors @param {number} detail @param {() => number} random */
function addBalcony(pile, { wall, from, to, y }, { wall: color, trim, shutter, blue }, detail, random) {
  const { deep } = HOUSE.balcony;
  const add = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ low, /** @type {number} */ high, /** @type {number} */ near, /** @type {number} */ far, /** @type {number[]} */ own, pattern = PATTERN.plain, solid = false) => pile.add(onFace(wall, a, b, y + low, y + high, near, far), own, pattern, { solid });
  add(from, to, -0.2, 0, 0, deep, shade(color, 0.96), PATTERN.wall);
  add(from, to, -0.14, -0.04, deep, deep + 0.03, blue, PATTERN.bands);
  for (const at of [from + 0.3, to - 0.5]) add(at, at + 0.2, -0.5, -0.2, 0, deep * 0.55, trim);
  const isWall = (wall.floor + Math.round(from * 3)) % 2 === 0;
  for (const [a, b, near, far] of [[from, to, deep - 0.08, deep], [from, from + 0.08, 0, deep - 0.08], [to - 0.08, to, 0, deep - 0.08]]) add(a, b, 0, 0.95, near, far, isWall ? color : shutter, isWall ? PATTERN.wall : PATTERN.reed, true);
  add(from - 0.03, to + 0.03, 0.95, 1.02, deep - 0.12, deep + 0.04, trim);
  if (detail) return;
  for (const at of [from + 0.28, to - 0.28]) if (random() < 0.7) addFlowers(pile, at, y, wall.at + deep - 0.3, 1.1, random);
}

// ============================================================================
// STAIRS
// Two flights side by side with a landing between them, in a corner of the hall. They start and end at the same side, so the flights of all floors lie right above each other.
// ============================================================================

const FLIGHT = { rise: (HOUSE.storey + HOUSE.slab) / 2 };

/** The two flights of a floor, seen from above: the first one goes up towards the back. @param {Plan} plan */
function findFlights({ stairs: { zone, middle, turn, way } }) {
  const [near, far] = [{ x0: middle + 0.05, x1: zone.x1 }, { x0: zone.x0, x1: middle - 0.05 }];
  const [first, second] = way > 0 ? [near, far] : [far, near];
  return [{ ...first, z0: turn, z1: zone.z1 }, { ...second, z0: turn, z1: zone.z1 }];
}

/** What people walk on. @param {Plan} plan @param {number} floor @returns {Surface[]} */
function climbStairs(plan, floor) {
  const [first, second] = findFlights(plan);
  const slope = FLIGHT.rise / (first.z1 - first.z0);
  const half = levelOf(floor) + FLIGHT.rise;
  return [
    { ...first, y: half, slopeZ: -slope, hole: null },
    { ...second, y: half, slopeZ: slope, hole: null },
    { ...plan.stairs.zone, z1: plan.stairs.turn, y: half, slopeZ: 0, hole: null },
  ];
}

/** @param {Pile} pile @param {Plan} plan @param {number} floor @param {number[]} color of the walls @param {number[]} stepColor */
function addStairs(pile, plan, floor, color, stepColor) {
  const { stairs: { zone, middle, turn, way }, stories } = plan;
  const { steps, rail } = HOUSE.stairs;
  const [low, high] = [levelOf(floor), levelOf(floor + 1)];
  const half = low + FLIGHT.rise;
  const under = (/** @type {number} */ y) => (floor ? y - 0.3 : low); // upstairs they are thin, because people walk below them
  const solid = { solid: true };
  findFlights(plan).forEach(({ x0, x1, z0, z1 }, flight) => {
    for (let step = 0; step < steps; step++) {
      const from = flight ? lerp(z0, z1, step / steps) : lerp(z1, z0, (step + 1) / steps);
      const y = (flight ? half : low) + (FLIGHT.rise * (step + 1)) / steps;
      const box = [x0, x1, Math.max(low - (floor ? 0.2 : 0), under(y)), y - 0.06, from, from + (z1 - z0) / steps];
      pile.add(box, shade(color, step % 2 ? 0.97 : 1), PATTERN.wall);
      // A wooden tread that sticks out a little at the front.
      pile.add([x0 - 0.015, x1 + 0.015, y - 0.06, y, box[4] - (flight ? 0.03 : 0), box[5] + (flight ? 0 : 0.03)], shade(stepColor, step % 2 ? 0.92 : 1), PATTERN.wood);
      // What nobody can walk through, a little below the feet of whoever climbs.
      const reach = y - FLIGHT.rise / steps - 0.15;
      if (reach > low + 0.3) pile.add([x0 + 0.01, x1 - 0.01, Math.max(low, under(y) + 0.02), reach, box[4] + 0.01, box[5] - 0.01], color, PATTERN.wall, solid);
      // The wall between the flights, high enough to be a rail for the upper one.
      if (flight) pile.add([middle - 0.05, middle + 0.05, floor ? half - 0.3 : low, y + rail - 0.1, box[4], box[5]], color, PATTERN.wall, solid);
    }
  });
  pile.add([zone.x0, zone.x1, under(half), half - 0.06, zone.z0, turn], color, PATTERN.wall);
  pile.add([zone.x0, zone.x1, half - 0.06, half, zone.z0, turn + 0.02], shade(stepColor, 0.96), PATTERN.wood);
  if (!floor) pile.add([zone.x0 + 0.01, zone.x1 - 0.01, low, half - 0.15, zone.z0, turn - 0.01], color, PATTERN.wall, solid);

  // --- Rails around the hole above, except where people step off, and on again if there is another flight ---
  const isLast = floor === stories - 1;
  const fence = (/** @type {number[]} */ [x0, x1, z0, z1]) => {
    pile.add([x0, x1, high - 0.02, high + rail, z0, z1], color, PATTERN.wall, solid);
    pile.add([x0 - 0.02, x1 + 0.02, high + rail, high + rail + 0.05, z0 - 0.02, z1 + 0.02], HOUSE.wood, PATTERN.wood);
  };
  const [inner, outer] = way > 0 ? [zone.x0, zone.x1] : [zone.x1, zone.x0];
  const line = (/** @type {number} */ x, /** @type {number} */ side) => [Math.min(x, x + side * 0.09), Math.max(x, x + side * 0.09)];
  fence([...line(inner, -way), zone.z0, zone.z1]);
  if (!isLast) return;
  fence([...line(outer, way), zone.z0, zone.z1]);
  fence([zone.x0, zone.x1, zone.z0 - 0.09, zone.z0]);
  fence([Math.min(middle, outer), Math.max(middle, outer), zone.z1, zone.z1 + 0.09]);
}

// ============================================================================
// OPENINGS THAT SOMEBODY CAN LOOK THROUGH
// ============================================================================

/** @param {Plan} plan @returns {import('./culling.js').Portal[]} */
function findPortals({ walls, stairs, rooms, stories }) {
  /** @type {import('./culling.js').Portal[]} */
  const portals = walls.flatMap((wall) => wall.openings.map(({ from, to, low, high, kind }) => {
    const [x0, x1, y0, y1, z0, z1] = onFace(wall, from, to, wall.low + low, wall.low + high, -wall.thick, 0);
    return { x0, x1, y0, y1, z0, z1, a: wall.inner, b: wall.outer, isDoor: kind === 'door', isPane: kind === 'window' || kind === 'shop' };
  }));
  const halls = rooms.filter(({ type }) => type === 'hall' || type === 'landing');
  halls.forEach(({ number, top }, floor) => portals.push({ ...stairs.zone, y0: top, y1: top + HOUSE.slab, a: number, b: floor < stories - 1 ? halls[floor + 1].number : OUTSIDE, isDoor: false }));
  return portals;
}

/** The biggest things in a room that throw a shadow: furniture and stairs, but not walls or carpets. @param {Block[]} blocks @param {{ area: Rect, base: number, number: number }} room @param {number} lamp its height */
export function findCasters(blocks, { area, base, number }, lamp) {
  const size = (/** @type {Block} */ { x0, x1, y0, y1, z0, z1 }) => (x1 - x0) * (z1 - z0) + (y1 - y0) * Math.max(x1 - x0, z1 - z0);
  return Float32Array.from(blocks
    .filter(({ x0, x1, y0, y1, z0, z1, pattern, part }) => (part === number || part === PART.shell) && pattern !== PATTERN.glow && pattern !== PATTERN.glass && y1 > base + 0.06 && y0 < lamp - 0.3 && y0 > base - 0.02 &&
      x0 > area.x0 - 0.02 && x1 < area.x1 + 0.02 && z0 > area.z0 - 0.02 && z1 < area.z1 + 0.02)
    .sort((a, b) => size(b) - size(a)).slice(0, INTERIOR.shadow.most)
    .flatMap(({ x0, x1, y0, y1, z0, z1 }) => [x0, y0, z0, x1, Math.min(y1, lamp - 0.2), z1]));
}
