// Landmarks: builds everything from landmarks.bin: the buildings of the National Mall, and the stores. What comes out looks to the rest of the game like any other house: blocks at three levels of detail, rooms with lamps,
// openings to look through, and surfaces to walk on. See cities.js.
import { addWall, createPile, cutHole, onFace, PART, PATTERN, pick, PROFILES, shade } from './blocks.js';
import { OUTSIDE } from './culling.js';
import { CITY, HOUSE, INTERIOR, STONE, YARD } from './config.js';
import { EGYPTIAN } from './egyptian.js';
import { ITEM, LAYOUT, SPOTS } from './landmarkDecompresser.js';
import { settle } from './layers.js';
import { fillIn } from './names.js';
import { createRandom, lerp } from './shorthands.js';
import { INKS, signOf } from './signs.js';

/** @typedef {import('./landmarkDecompresser.js').Item} Item */
/** @typedef {import('./landmarkDecompresser.js').LandmarkFile} LandmarkFile */
/** @typedef {import('./landmarkDecompresser.js').LandmarkWall} LandmarkWall */
/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./buildings.js').Surface} Surface */
/** How a group stands: its foot, how much bigger it is, and its quarter turns and mirrorings as a small matrix: where its own x and z point. @typedef {{ x: number, y: number, z: number, size: number, way: number[] }} Pose */

const PROFILE_NAMES = /** @type {(keyof typeof PROFILES)[]} */ (Object.keys(PROFILES));
const INK_NAMES = /** @type {(keyof typeof INKS)[]} */ (Object.keys(INKS));
/** Frames and doors of stone buildings. @type {import('./egyptian.js').Colors} */
const COLORS = { wall: STONE.marble, band: STONE.marble, trim: shade(STONE.marble, 0.84), shutter: [62, 88, 140], door: [108, 70, 42], blue: [46, 78, 156], gold: HOUSE.gold };
/** Quarter turns, as [x of x, x of z, z of x, z of z]. */
const TURNS = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]];
const join = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
const HOME = { x: 0, y: 0, z: 0, size: 1, way: TURNS[0] };

/** Every single copy of an item, in the metres of the building. Groups are opened up. @param {Item} item @param {Item[][]} groups @param {Pose} pose @param {(item: Item, pose: Pose) => void} put it gets the item with its pose, whose x, y and z are the middle of its foot */
function spread(item, groups, pose, put) {
  const counts = [...item.rows, ...Array.from({ length: 2 - item.rows.length }, () => ({ count: 1, x: 0, y: 0, z: 0 }))];
  for (const flipX of item.mirror & 1 ? [1, -1] : [1]) for (const flipZ of item.mirror & 2 ? [1, -1] : [1]) {
    for (let a = 0; a < counts[0].count; a++) for (let b = 0; b < counts[1].count; b++) {
      const [x, y, z] = [item.x + a * counts[0].x + b * counts[1].x, item.y + a * counts[0].y + b * counts[1].y, item.z + a * counts[0].z + b * counts[1].z].map((value) => value * pose.size);
      const way = join(pose.way, [flipX, 0, 0, flipZ]);
      const next = { x: pose.x + way[0] * x + way[1] * z, y: pose.y + y, z: pose.z + way[2] * x + way[3] * z, size: pose.size, way };
      if (item.shape === ITEM.sculpture) put(item, { ...next, size: pose.size * item.wide, way: join(way, TURNS[item.turn]) });
      else if (item.shape === ITEM.group) for (const part of groups[item.inX]) spread({ ...part, level: Math.min(part.level, item.level), room: item.room }, groups, { ...next, size: pose.size * item.wide, way: join(way, TURNS[item.turn]) }, put);
      else put(item, next);
    }
  }
}

/** The box of an item where it stands. @param {Item} item @param {Pose} pose */
function boxOf({ wide, high, deep }, { x, y, z, size, way }) {
  const [halfX, halfZ] = (way[0] ? [wide, deep] : [deep, wide]).map((value) => (value * size) / 2);
  return [x - halfX, x + halfX, y, y + high * size, z - halfZ, z + halfZ];
}

/** A high window of several panes, or a gate that stays shut. @param {Pile} pile @param {LandmarkWall} wall @param {import('./landmarkDecompresser.js').LandmarkOpening} opening @param {number} detail @param {() => number} random */
function frameOpening(pile, wall, opening, detail, random) {
  const { kind, from, to, low, high } = opening;
  const [bottom, top] = [wall.low + low, wall.low + high];
  if (kind === 'door' || kind === 'arch' || kind === 'sash') return EGYPTIAN.frame(pile, /** @type {any} */ (wall), { from, to, low, high, kind: kind === 'arch' ? 'passage' : kind === 'sash' ? 'window' : 'door' }, wall.low, COLORS, detail, random);
  const add = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ near, /** @type {number} */ far, /** @type {number[]} */ color, pattern = PATTERN.plain, options = {}) => pile.add(onFace(wall, a, b, y0, y1, near, far), color, pattern, options);
  const inner = detail ? 0 : -wall.thick - 0.03;
  for (const [a, b] of [[from - 0.2, from + 0.02], [to - 0.02, to + 0.2]]) add(a, b, bottom, top, inner, 0.08, COLORS.trim);
  add(from - 0.2, to + 0.2, top - 0.02, top + 0.25, inner, 0.1, COLORS.trim);
  if (kind === 'doors') {
    const [middle, beam] = [(from + to) / 2, bottom + leafOf(opening)];
    add(from, to, beam, beam + 0.16, inner, 0.09, COLORS.trim);
    if (top - beam > 0.5) {
      if (detail) add(from, to, beam + 0.16, top, 0, 0.03, HOUSE.pane, PATTERN.window, { extra: random() });
      else add(from, to, beam + 0.16, top, -0.3, -0.27, HOUSE.glass, PATTERN.glass, { solid: true, extra: random() });
      for (const share of [0.25, 0.5, 0.75]) add(lerp(from, to, share) - 0.03, lerp(from, to, share) + 0.03, beam + 0.16, top, detail ? 0 : -0.32, detail ? 0.05 : -0.25, COLORS.gold, PATTERN.metal);
    }
    // Hinges at the outer ends; see cityMaterial.js for what the number means. They swing into the building.
    for (const side of [-1, 1]) {
      const turns = (wall.along === 'x' ? side : -side) * wall.sign;
      add(side < 0 ? from + 0.02 : middle + 0.01, side < 0 ? middle - 0.01 : to - 0.02, bottom, beam, detail ? 0 : -0.2, detail ? 0.04 : -0.1, COLORS.door, PATTERN.door, { extra: side * (turns > 0 ? 1 : 2) });
    }
    return;
  }
  if (kind === 'gate') {
    // Two wings of dark wood with golden bands.
    add(from, to, bottom, top, -Math.min(0.3, wall.thick), -0.08, COLORS.door, PATTERN.wood, { solid: true });
    for (let y = 0.12; y < 1; y += 0.25) add(from, to, lerp(bottom, top, y) - 0.06, lerp(bottom, top, y) + 0.06, -0.08, -0.04, COLORS.gold, PATTERN.metal);
    add((from + to) / 2 - 0.03, (from + to) / 2 + 0.03, bottom, top, -0.08, -0.03, HOUSE.dark);
    for (const side of [-1, 1]) pile.round(...spotAt(wall, (from + to) / 2 + side * 0.22, -0.02, lerp(bottom, top, 0.42)), 0.09, 0.18, 'ball', COLORS.gold, PATTERN.metal);
    return;
  }
  add(from - 0.25, to + 0.25, bottom - 0.16, bottom + 0.02, inner, 0.16, COLORS.trim);
  if (detail) return add(from, to, bottom, top, 0, 0.03, HOUSE.pane, PATTERN.window, { extra: random() });
  if (kind === 'shop') { // one pane, and a thin post every two metres or so
    add(from, to, bottom, top, -0.16, -0.13, HOUSE.glass, PATTERN.glass, { solid: true, extra: 1 });
    const posts = Math.round((to - from) / 2);
    for (let i = 1; i < posts; i++) add(lerp(from, to, i / posts) - 0.03, lerp(from, to, i / posts) + 0.03, bottom, top, -0.18, -0.1, HOUSE.dark, PATTERN.metal);
    return;
  }
  add(from, to, bottom, top, -0.3, -0.27, HOUSE.glass, PATTERN.glass, { solid: true, extra: random() });
  const count = Math.max(2, Math.round((to - from) / 0.8));
  for (let i = 1; i < count; i++) add(lerp(from, to, i / count) - 0.03, lerp(from, to, i / count) + 0.03, bottom, top, -0.32, -0.25, COLORS.gold, PATTERN.metal);
  for (let y = bottom + 1.2; y < top - 0.4; y += 1.2) add(from, to, y - 0.03, y + 0.03, -0.32, -0.25, COLORS.gold, PATTERN.metal);
}
/** x, y and z of a spot on a wall. @param {LandmarkWall} wall @param {number} middle @param {number} away @param {number} y @returns {[number, number, number]} */
const spotAt = ({ along, at, sign }, middle, away, y) => (along === 'x' ? [middle, y, at + sign * away] : [at + sign * away, y, middle]);

/** How the owners of a building that chance put somewhere made it their own: the shade of its walls, other floors, and other colours for what is woven. So two bakeries of one town look related, but not the same.
 * @param {import('./cityLayout.js').Place} place @param {number[][]} palette @param {LandmarkWall[]} walls */
function findTaste({ seed, isScattered }, palette, walls) {
  const random = createRandom(seed ^ 0x7a57e);
  const [light, warm, turn] = [lerp(1 - YARD.tint, 1 + YARD.tint, random()), (random() - 0.5) * YARD.tint * 2, Math.floor(random() * INTERIOR.cloths.length)];
  const outside = palette[walls[0]?.color ?? 0];
  const floors = INTERIOR.floors.filter(({ color }) => Math.hypot(...color.map((channel, i) => channel - outside[i])) >= INTERIOR.floorGap);
  const floor = floors.length ? pick(floors, random) : null;
  return {
    /** @param {number[]} color @param {number} pattern */
    ofWall: ([red, green, blue], pattern) => (isScattered && (pattern === PATTERN.wall || pattern === PATTERN.bricks) ? shade([red * (1 + warm), green, blue * (1 - warm)], light) : [red, green, blue]),
    /** Dark floors and those of stone belong to what the building is, such as an arcade or a bank. @param {number[]} color @param {number} pattern */
    ofFloor: (color, pattern) => (isScattered && floor && Math.max(...color) > 70 && pattern !== PATTERN.marble ? { color: floor.color, pattern: PATTERN[floor.pattern] } : { color, pattern }),
    /** White and grey cloth stays as it is. @param {number[]} color @param {number} pattern @param {number} number of the colour */
    ofCloth: (color, pattern, number) => (isScattered && (pattern === PATTERN.rug || pattern === PATTERN.cloth) && Math.max(...color) - Math.min(...color) > 70 ? INTERIOR.cloths[(number + turn) % INTERIOR.cloths.length] : color),
  };
}

/** One copy of a building: with the furniture of its layout only, and mirrored from left to right if its place says so. What stands in it is mirrored by `home`, the pose that all items start from.
 * @param {import('./landmarkDecompresser.js').Landmark} landmark @param {import('./cityLayout.js').Place} place @returns {import('./landmarkDecompresser.js').Landmark & { home: Pose }} */
function pickCopy(landmark, { isFlipped, layout }) {
  const items = landmark.items.filter(({ room }) => room < LAYOUT || Math.floor(room / LAYOUT) === layout).map((item) => (item.room < LAYOUT ? item : { ...item, room: item.room % LAYOUT }));
  if (!isFlipped) return { ...landmark, items, home: HOME };
  const swap = (/** @type {number[]} */ [x0, x1, ...rest]) => [-x1, -x0, ...rest];
  const turnEnds = (/** @type {{ from: number, to: number }} */ { from, to }) => ({ from: -to, to: -from });
  return {
    ...landmark, items, home: { ...HOME, way: [-1, 0, 0, 1] },
    rooms: landmark.rooms.map((room) => ({ ...room, x0: -room.x1, x1: -room.x0, hole: room.hole.length ? swap(room.hole) : [] })),
    walls: landmark.walls.map((wall) => (wall.along === 'z' ? { ...wall, at: -wall.at, sign: -wall.sign } : { ...wall, ...turnEnds(wall), openings: wall.openings.map((opening) => ({ ...opening, ...turnEnds(opening) })) })),
    bodies: landmark.bodies.map(swap), pits: landmark.pits.map(swap), spots: landmark.spots.map(([x, ...rest]) => [-x, ...rest]),
  };
}

/** @param {import('./cityLayout.js').Place} place @param {LandmarkFile} file */
export function buildLandmark(place, { palette, groups, landmarks, sculptures }) {
  const { rooms: areas, walls, items, top, reach, bodies, pits, spots, texts, width, depth, home } = pickCopy(landmarks[place.number], place);
  const taste = findTaste(place, palette, walls);

  /** @type {Surface[]} */
  const surfaces = areas.map(({ x0, x1, z0, z1, base, hole }) => ({ x0: x0 - 0.5, x1: x1 + 0.5, z0: z0 - 0.5, z1: z1 + 0.5, y: base, slopeZ: 0, hole: toRect(hole) }));
  for (const item of items) if (item.isFloor || item.shape === ITEM.steps) spread(item, groups, home, (own, pose) => {
    const [x0, x1, low, high, z0, z1] = boxOf(own, pose);
    if (own.shape !== ITEM.steps) return void surfaces.push({ x0, x1, z0, z1, y: high, slopeZ: 0, hole: null });
    const [, downX, , downZ] = join(pose.way, TURNS[own.turn]);
    const slope = (-(downX + downZ) * (high - low)) / (downX ? x1 - x0 : z1 - z0);
    surfaces.push({ x0, x1, z0, z1, y: slope > 0 ? low : high, slopeZ: downZ ? slope : 0, slopeX: downX ? slope : 0, hole: null });
  });

  // --- Sculptures: where they stand, and boxes that stand for them where people walk and shadows fall ---
  /** @type {(Omit<import('./sculptures.js').Model, 'level'> & { room: number })[]} */
  const models = [];
  /** @type {{ box: number[], room: number }[]} */
  const ghosts = [];
  for (const item of items) spread(item, groups, home, (own, { x, y, z, size, way }) => {
    if (own.shape !== ITEM.sculpture) return;
    models.push({ number: own.inX, x, y, z, size, yaw: Math.atan2(way[1], way[3]), room: own.room });
    for (const [x0, x1, y0, y1, z0, z1] of sculptures[own.inX].solids) {
      const [a, b] = [[x0, z0], [x1, z1]].map(([atX, atZ]) => [x + (way[0] * atX + way[1] * atZ) * size, z + (way[2] * atX + way[3] * atZ) * size]);
      ghosts.push({ room: own.room, box: [Math.min(a[0], b[0]), Math.max(a[0], b[0]), y + y0 * size, y + y1 * size, Math.min(a[1], b[1]), Math.max(a[1], b[1])] });
    }
  });
  for (const [x0, x1, z0, z1, floor] of pits) surfaces.push({ x0, x1, z0, z1, y: floor, slopeZ: 0, hole: null });

  /** @param {number} level 0 = from nearby */
  function build(level) {
    const pile = createPile();
    const random = createRandom(place.seed ^ 0x55555);
    // A strip of paving all around it reaches under the sidewalk, so that no gap can open between the two.
    const [left, right, back, front] = place.area;
    pile.part = PART.outside;
    for (const [a, b, c, d] of [[left, right, front - 0.3, front + 0.3], [left, right, back - 0.1, back + 0.1], [left - 0.1, left + 0.1, back, front], [right - 0.1, right + 0.1, back, front]]) pile.add([a, b, -0.2, CITY.kerb - 0.006, c, d], CITY.sandstone, PATTERN.paving);
    // A plot can be bigger than the building's own ground. What is left is paved, or a lawn around courts and pools.
    const [halfX, halfZ] = [width / 2, depth / 2];
    for (const [a, b, c, d] of [[left, -halfX, back, front], [halfX, right, back, front], [Math.max(left, -halfX), Math.min(right, halfX), back, -halfZ]]) {
      if (b - a > 0.05 && d - c > 0.05) pile.add([a, b, 0, CITY.kerb + (place.isOpen ? 0.03 : 0.015), c, d], place.isOpen ? YARD.lawn : shade(CITY.sandstone, 0.94), place.isOpen ? PATTERN.lawn : PATTERN.paving);
    }
    if (place.reach) pile.add([left, right, 0, CITY.kerb - 0.005, front, front + place.reach + 0.3], CITY.sandstone, PATTERN.paving);
    pile.part = PART.shell;
    for (const wall of walls) {
      const [color, pattern] = [taste.ofWall(palette[wall.color], wall.pattern), wall.pattern];
      // From far away a wall is one block, and so are its windows.
      if (level) pile.add(onFace(wall, wall.from, wall.to, wall.low, wall.top, -wall.thick, 0), color, pattern);
      else addWall(pile, /** @type {import('./blocks.js').Face} */ (wall), wall.thick, wall.low, wall.top, color, pattern);
      if (wall.outer === OUTSIDE || !level) for (const opening of wall.openings) {
        if (level > 1) pile.add(onFace(wall, opening.from, opening.to, wall.low + opening.low, wall.low + opening.high, 0, 0.04), isPane(opening.kind) ? HOUSE.pane : COLORS.door, isPane(opening.kind) ? PATTERN.window : PATTERN.plain, { extra: random() });
        else if (level && opening.kind === 'arch') pile.add(onFace(wall, opening.from, opening.to, wall.low + opening.low, wall.low + opening.high, 0, 0.03), HOUSE.dark);
        else frameOpening(pile, wall, opening, level, random);
      }
    }
    if (!level) for (const { x0, x1, z0, z1, base, top: high, hole, floor, floorPattern, ceiling } of areas) {
      const own = taste.ofFloor(palette[floor], floorPattern);
      // A little under the walls, or a line of daylight would show along them. Where two rooms lie above each other, the floor and the ceiling share the slab between them.
      const covers = (/** @type {typeof areas[0]} */ other) => other.x0 < x1 && other.x1 > x0 && other.z0 < z1 && other.z1 > z0;
      const [isUpstairs, isBelow] = [areas.some((other) => covers(other) && other.top < base && other.top > base - 0.5), areas.some((other) => covers(other) && other.base > high && other.base < high + 0.5)];
      for (const part of cutHole([x0 - 0.1, x1 + 0.1, base - (isUpstairs ? 0.1 : 0.3), base, z0 - 0.1, z1 + 0.1], toRect(hole))) pile.add(part, own.color, own.pattern);
      // Stairs also go through the ceiling, if the room above has a hole.
      const above = areas.find((other) => other.hole.length && Math.abs(other.base - high) < 0.6 && other.hole[0] > x0 - 0.3 && other.hole[1] < x1 + 0.3 && other.hole[2] > z0 - 0.3 && other.hole[3] < z1 + 0.3);
      for (const part of cutHole([x0 - 0.1, x1 + 0.1, high, high + (isBelow ? 0.09 : 0.2), z0 - 0.1, z1 + 0.1], toRect(above?.hole ?? []))) pile.add(part, palette[ceiling], PATTERN.plain);
    }
    for (const item of items) {
      if (item.level < level) continue;
      spread(item, groups, home, (own, pose) => {
        if (own.level < level || own.shape === ITEM.sculpture || (level && own.room >= 0)) return; // rooms are only furnished from nearby
        pile.part = own.room >= 0 ? own.room : PART.outside;
        const box = boxOf(own, pose);
        const color = own.room >= 0 ? taste.ofCloth(palette[own.color], own.pattern, own.color) : taste.ofWall(palette[own.color], own.pattern);
        const options = { solid: own.isSolid, extra: own.text ? signOf(fillIn(own.text, createRandom(place.seed)), INK_NAMES[own.ink]) : own.extra };
        const before = pile.blocks.length;
        if (own.shape === ITEM.box) pile.add(box, color, own.pattern, options);
        else if (own.shape === ITEM.taper) {
          const [inX, inZ] = (pose.way[0] ? [own.inX, own.inZ] : [own.inZ, own.inX]).map((value) => value * pose.size);
          pile.taper(box, inX, inZ, color, own.pattern, options);
        } else if (own.shape === ITEM.steps) addSteps(pile, own, pose, color, level);
        else pile.oval(box, PROFILE_NAMES[own.shape - ITEM.round], color, own.pattern, options);
        if (!own.yaw) return;
        const angle = (own.yaw / 180) * Math.PI;
        const [sin, cos] = [pose.way[0] * Math.sin(angle) + pose.way[1] * Math.cos(angle), pose.way[2] * Math.sin(angle) + pose.way[3] * Math.cos(angle)];
        for (const block of pile.blocks.slice(before)) block.turn = Math.atan2(sin, cos);
        if (own.isSolid && !level) addGhosts(pile, pile.blocks[before], Math.atan2(sin, cos));
      });
    }
    for (const { box, room } of level ? [] : ghosts) {
      pile.part = room >= 0 ? room : PART.outside;
      pile.add(box, [0, 0, 0], PATTERN.plain, { solid: true, isGhost: true });
    }
    pile.part = PART.shell;
    if (!level) areas.forEach((area, room) => {
      pile.part = room;
      hangLamp(pile, area);
      pile.part = PART.shell;
    });
    return settle(pile.blocks);
  }

  const rooms = areas.map(({ x0, x1, z0, z1, base, top: high, lampY, lamp }, number) => ({
    number, type: /** @type {const} */ ('landmark'), area: { x0, x1, z0, z1 }, base, top: high, lamp: { x: (x0 + x1) / 2, y: lampY, z: (z0 + z1) / 2, power: Math.min(3.2, Math.max(1, ((x1 - x0) * (z1 - z0)) / 60) * (lamp === 1 ? 1.15 : 1)) },
  }));
  /** @type {import('./culling.js').Portal[]} */
  const portals = walls.flatMap((wall) => wall.openings.flatMap(({ from, to, low, high, kind }) => {
    if (kind === 'gate') return [];
    const [x0, x1, y0, y1, z0, z1] = onFace(wall, from, to, wall.low + low, wall.low + high, -wall.thick, 0);
    const both = { x0, x1, z0, z1, a: wall.inner, b: wall.outer };
    const beam = y0 + leafOf({ low, high });
    if (kind === 'doors') return [{ ...both, y0, y1: beam, isDoor: true }, ...(y1 - beam > 0.5 ? [{ ...both, y0: beam, y1, isDoor: false, isPane: true }] : [])];
    return [{ x0, x1, y0, y1, z0, z1, a: wall.inner, b: wall.outer, isDoor: kind === 'door', isPane: isPane(kind) }];
  }));
  // Stairs lead through a hole in the floor, and people look through it too.
  areas.forEach(({ hole, base }, upper) => {
    const rect = toRect(hole);
    const lower = rect ? areas.findIndex((other) => Math.abs(other.top - base) < 0.6 && other.x0 < rect.x1 && other.x1 > rect.x0 && other.z0 < rect.z1 && other.z1 > rect.z0) : -1;
    if (rect && lower >= 0) portals.push({ ...rect, y0: areas[lower].top, y1: base, a: lower, b: upper, isDoor: false });
  });
  return {
    plan: { rooms }, kind: null, colors: COLORS, top, reach, width, depth, surfaces, portals, build, models, pits, texts,
    spots: [...spots, ...walls.flatMap((wall) => wall.openings.flatMap(({ kind, from, to, low }) => (kind === 'gate' ? [[...spotAt(wall, (from + to) / 2, 0, wall.low + low + 1.2), SPOTS.indexOf('locked'), 0]] : [])))],
    bodies: bodies.map(([x0, x1, y1, z0, z1]) => ({ x0, x1, y0: 0, y1, z0, z1 })),
  };
}

/** How high the wings of a double door are. What is left of the opening over them is glass. @param {{ low: number, high: number }} opening */
const leafOf = ({ low, high }) => Math.min(high - low, 3.5);
const isPane = (/** @type {string} */ kind) => kind === 'tall' || kind === 'shop' || kind === 'sash';

/** @param {number[]} hole x0, x1, z0, z1, or nothing */
const toRect = ([x0, x1, z0, z1]) => (x0 === undefined ? null : { x0, x1, z0, z1 });

/** What the light of a room comes from. @param {Pile} pile @param {import('./landmarkDecompresser.js').LandmarkRoom} room */
function hangLamp(pile, { x0, x1, z0, z1, top, lampY, lamp }) {
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const glow = { extra: 1 };
  if (lamp === 3) return;
  if (lamp === 1) { // panels in rows
    const [columns, rows] = [Math.max(1, Math.round((x1 - x0) / 3.2)), Math.max(1, Math.round((z1 - z0) / 3))];
    for (let i = 0; i < columns; i++) for (let n = 0; n < rows; n++) {
      const [atX, atZ] = [lerp(x0, x1, (i + 0.5) / columns), lerp(z0, z1, (n + 0.5) / rows)];
      pile.add([atX - 0.64, atX + 0.64, top - 0.05, top - 0.01, atZ - 0.2, atZ + 0.2], HOUSE.dark);
      pile.add([atX - 0.6, atX + 0.6, top - 0.08, top - 0.04, atZ - 0.16, atZ + 0.16], [255, 244, 214], PATTERN.glow, glow);
    }
    return;
  }
  if (lamp === 2) {
    pile.add([x - 0.012, x + 0.012, lampY + 0.2, top, z - 0.012, z + 0.012], HOUSE.dark);
    pile.round(x, lampY - 0.02, z, 0.26, 0.26, 'lampshade', [196, 150, 92], PATTERN.reed);
    pile.round(x, lampY - 0.08, z, 0.1, 0.16, 'ball', INTERIOR.lamp, PATTERN.glow, glow);
    return;
  }
  // A golden wheel on a chain, with a ring of small lamps.
  const size = Math.min(1.5, Math.max(0.5, Math.min(x1 - x0, z1 - z0) / 8));
  pile.add([x - 0.02, x + 0.02, lampY + 0.2, top, z - 0.02, z + 0.02], HOUSE.dark);
  pile.round(x, lampY + 0.1, z, size, 0.1, 'plate', HOUSE.gold, PATTERN.metal);
  pile.round(x, lampY - 0.1, z, size * 0.3, 0.3, 'ball', INTERIOR.lamp, PATTERN.glow, glow);
  for (let i = 0; i < 6; i++) pile.round(x + Math.cos((i / 3) * Math.PI) * size * 0.9, lampY + 0.16, z + Math.sin((i / 3) * Math.PI) * size * 0.9, 0.06, 0.16, 'ball', INTERIOR.lamp, PATTERN.glow, glow);
}

/** A wall at an angle cannot be solid itself, so a row of small boxes stands for it. @param {Pile} pile @param {import('./blocks.js').Block} block changed: no longer solid @param {number} turn */
function addGhosts(pile, block, turn) {
  block.solid = false;
  const { x0, x1, y0, y1, z0, z1 } = block;
  const [x, z, halfX, halfZ] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
  const half = Math.min(halfX, halfZ);
  const count = Math.max(1, Math.round((Math.max(halfX, halfZ) / half) * 1.4));
  for (let i = 0; i < count; i++) {
    const along = count > 1 ? lerp(-1, 1, i / (count - 1)) * (Math.max(halfX, halfZ) - half) : 0;
    const [offX, offZ] = halfX > halfZ ? [Math.cos(turn) * along, -Math.sin(turn) * along] : [Math.sin(turn) * along, Math.cos(turn) * along];
    pile.add([x + offX - half * 0.85, x + offX + half * 0.85, y0, y1, z + offZ - half * 0.85, z + offZ + half * 0.85], [0, 0, 0], PATTERN.plain, { solid: true, isGhost: true });
  }
}

/** A flight of steps. @param {Pile} pile @param {Item} item @param {Pose} pose @param {number[]} color @param {number} level */
function addSteps(pile, item, pose, color, level) {
  const [x0, x1, low, high, z0, z1] = boxOf(item, pose);
  const [, downX, , downZ] = join(pose.way, TURNS[item.turn]);
  const [isX, isDown] = [downX !== 0, downX + downZ > 0]; // isDown: towards the higher numbers
  const count = level > 1 ? 2 : level ? Math.ceil((high - low) / 0.4) : Math.round((high - low) / 0.18);
  for (let i = 0; i < count; i++) {
    const [from, to] = [i / count, (i + 1) / count].map((share) => (isDown ? share : 1 - share)).sort((a, b) => a - b);
    const y = lerp(high, low, i / (count + 0.001)) - (high - low) / count / 2;
    pile.add(isX ? [lerp(x0, x1, from), lerp(x0, x1, to), low - 0.2, y, z0, z1] : [x0, x1, low - 0.2, y, lerp(z0, z1, from), lerp(z0, z1, to)], shade(color, i % 2 ? 1 : 0.94), item.pattern);
  }
}
