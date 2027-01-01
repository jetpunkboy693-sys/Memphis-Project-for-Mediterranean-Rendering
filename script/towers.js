// Towers: the offices of big companies. A tower is stored as a handful of numbers and a name; this file turns them into a landmark (landmarks.js): a few tall blocks whose windows are only painted on
// (PATTERN.facade), so that one is as cheap from far away as from nearby. Only the lobby on the ground is a real room.
import { PATTERN, PROFILE_NUMBERS, shade } from './blocks.js';
import { CITY, HOUSE, INTERIOR, STONE, TOWER } from './config.js';
import { ITEM } from './landmarkDecompresser.js';
import { INKS } from './signs.js';

/** @typedef {import('./landmarkDecompresser.js').Item} Item */
/** What buildings.bin stores. name: what is written on it. shape: number in TOWER_SHAPES. facade: how its windows look, see PATTERN.facade. half: half its width and depth in metres. wall, accent: colours.
 * @typedef {{ name: string, shape: number, floors: number, facade: number, half: number[], wall: number[], accent: number[] }} Tower */

/** What a shape adds on top of the lobby. x and z: half the width and depth, y0 and y1: from and to. Gives back the boxes that fill it: x0, x1, y1, z0, z1. @typedef {{ x: number, z: number, y0: number, y1: number }} Space */
/** @typedef {ReturnType<typeof createSketch>} Sketch */
/** The order is the number in buildings.bin: only ever add to the end. @type {{ name: string, draw: (sketch: Sketch, space: Space) => number[][] }[]} */
export const TOWER_SHAPES = [
  { name: 'slab', draw({ box, sign }, { x, z, y0, y1 }) {
    box([-x, x, y0, y1, -z, z], 0, PATTERN.facade);
    for (const side of [-1, 1]) box([side * (x - 0.6) - 0.9, side * (x - 0.6) + 0.9, y0, y1 + 3, -z - 0.3, z + 0.3], 1);
    box([-x - 0.3, x + 0.3, y1, y1 + 1.2, -z - 0.3, z + 0.3], 1);
    sign(x - 1.8, z, y1 - 5.6, y1 - 1);
    box([-x * 0.5, x * 0.5, y1 + 1.2, y1 + 5, -z * 0.5, z * 0.5], 0);
    return [[-x, x, y1, -z, z]];
  } },
  { name: 'stepped', draw({ box, taper, sign, round }, { x, z, y0, y1 }) {
    const heights = [0.5, 0.78, 1].map((share) => y0 + (y1 - y0) * share);
    const bodies = heights.map((top, i) => {
      const own = [x * (1 - i * 0.22), z * (1 - i * 0.22)];
      const from = i ? heights[i - 1] : y0;
      taper([-own[0], own[0], from, top, -own[1], own[1]], 0.5, 0.5, 0, PATTERN.facade);
      box([-own[0] - 0.1, own[0] + 0.1, top, top + 1, -own[1] - 0.1, own[1] + 0.1], 1);
      for (const sideX of [-1, 1]) for (const sideZ of [-1, 1]) box([sideX * own[0] - 0.8, sideX * own[0] + 0.8, from, top + 2, sideZ * own[1] - 0.8, sideZ * own[1] + 0.8], 2);
      return [-own[0] + 0.5, own[0] - 0.5, top, -own[1] + 0.5, own[1] - 0.5];
    });
    sign(x * 0.56 - 0.6, z * 0.56, y1 - 4.6, y1 - 0.8);
    round(0, y1 + 1, 0, 1, 2, 'papyrus', 2);
    round(0, y1 + 2.4, 0, 4, 7, 'ball', 1, PATTERN.metal, 1.2); // the sun
    return bodies;
  } },
  { name: 'obelisk', draw({ box, taper, sign }, { x, z, y0, y1 }) {
    const lean = x * 0.3;
    taper([-x, x, y0, y1, -z, z], lean, lean, 0, PATTERN.facade);
    taper([-x + lean, x - lean, y1, y1 + 13, -z + lean, z - lean], x - lean, z - lean, 1, PATTERN.metal);
    box([-x + lean - 0.3, x - lean + 0.3, y1 - 0.6, y1 + 0.6, -z + lean - 0.3, z - lean + 0.3], 1);
    sign(x - lean - 0.1, z - lean + 0.35, y1 - 5, y1 - 1.2);
    for (const share of [0.33, 0.66]) {
      const [y, off] = [y0 + (y1 - y0) * share, lean * share];
      box([-x + off - 0.15, x - off + 0.15, y, y + 1.2, -z + off - 0.15, z - off + 0.15], 1);
    }
    return [[-x + lean, x - lean, y1, -z + lean, z - lean], [-x + lean / 2, x - lean / 2, (y0 + y1) / 2, -z + lean / 2, z - lean / 2]];
  } },
  { name: 'twin', draw({ box, sign }, { x, z, y0, y1 }) {
    const low = y0 + (y1 - y0) * 0.86;
    const half = x * 0.36;
    const bodies = [[-1, y1], [1, low]].map(([side, top]) => {
      const middle = side * (x - half);
      box([middle - half, middle + half, y0, top, -z, z], 0, PATTERN.facade);
      box([middle - half - 0.2, middle + half + 0.2, top, top + 1.6, -z - 0.2, z + 0.2], 1);
      sign(half - 0.3, z, top - 3.6, top - 0.8, middle);
      return [middle - half, middle + half, top, -z, z];
    });
    const bridge = y0 + (y1 - y0) * 0.6; // a garden between the two
    box([-x * 0.3, x * 0.3, bridge, bridge + 6.8, -z * 0.5, z * 0.5], 0, PATTERN.facade);
    box([-x * 0.3, x * 0.3, bridge + 6.8, bridge + 7.4, -z * 0.55, z * 0.55], 1);
    return bodies;
  } },
  { name: 'papyrus', draw({ box, round, sign }, { x, y0, y1 }) {
    const neck = y1 - 15;
    round(0, y0, 0, x, neck - y0, 'column', 0, PATTERN.facade);
    for (const share of [0.3, 0.6, 1]) round(0, y0 + (neck - y0) * share - 1, 0, x * (1.01 - share * 0.15), 1.6, 'pole', 1);
    round(0, neck, 0, x * 0.98, 13, 'lotus', 0, PATTERN.facade);
    round(0, y1 - 2.2, 0, x * 1.28, 1.4, 'pole', 1);
    box([-x * 0.62, x * 0.62, y1 - 0.8, y1 + 3.6, -x * 0.62, x * 0.62], 2);
    sign(x * 0.62, x * 0.62, y1 - 0.4, y1 + 3.4);
    const fill = x * 0.62;
    return [[-fill, fill, y1, -fill, fill]];
  } },
];

/** Collects the items of a tower. Colours are numbers: 0 = its walls, 1 = its accent, 2 = stone. */
function createSketch(/** @type {Tower} */ { name, facade }) {
  /** @type {Item[]} */
  const items = [];
  const add = (/** @type {number} */ shape, /** @type {number[]} */ [x0, x1, y0, y1, z0, z1], /** @type {number} */ color, pattern = PATTERN.marble, more = {}) => items.push({
    shape, x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, wide: x1 - x0, high: y1 - y0, deep: z1 - z0, inX: 0, inZ: 0, color, pattern, extra: pattern === PATTERN.facade ? facade : 0, room: -1, isSolid: false, isFloor: false, level: 2, turn: 0, yaw: 0, text: '', ink: 0, rows: [], mirror: 0, ...more,
  });
  return {
    items, add,
    box: (/** @type {number[]} */ box, /** @type {number} */ color, pattern = PATTERN.marble, more = {}) => add(ITEM.box, box, color, pattern, more),
    taper: (/** @type {number[]} */ box, /** @type {number} */ inX, /** @type {number} */ inZ, /** @type {number} */ color, pattern = PATTERN.marble) => add(ITEM.taper, box, color, pattern, { inX, inZ }),
    round: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ radius, /** @type {number} */ high, /** @type {keyof typeof PROFILE_NUMBERS} */ profile, /** @type {number} */ color, pattern = PATTERN.marble, flat = radius) =>
      add(ITEM.round + PROFILE_NUMBERS[profile], [x - radius, x + radius, y, y + high, z - flat, z + flat], color, pattern),
    /** The name, on all four sides. @param {number} halfX @param {number} halfZ @param {number} low @param {number} high @param {number} [x] its middle */
    sign(halfX, halfZ, low, high, x = 0) {
      const look = { text: name, ink: Object.keys(INKS).indexOf('cream') };
      for (const side of [-1, 1]) add(ITEM.box, [x - halfX, x + halfX, low, high, side * (halfZ + 0.35) - 0.2, side * (halfZ + 0.35) + 0.2], 3, PATTERN.sign, look);
      const deep = Math.max(3, halfZ - 1);
      if (!x) for (const side of [-1, 1]) add(ITEM.box, [side * (halfX + 1.9) - 0.2, side * (halfX + 1.9) + 0.2, low, high, -deep, deep], 3, PATTERN.sign, look);
    },
  };
}

/** A tower on its square, as a landmark. @param {Tower} tower @param {number} width of the block @param {number} depth @returns {{ palette: number[][], groups: Item[][], landmarks: import('./landmarkDecompresser.js').Landmark[] }} */
export function designTower(tower, width, depth) {
  const { floors, half: [x, z], wall, accent, shape } = tower;
  const sketch = createSketch(tower);
  const { box, round, add, items } = sketch;
  const palette = [wall, accent, STONE.marble, shade(accent, 0.45), CITY.sandstone, [78, 86, 96], INTERIOR.stone, HOUSE.wood, INTERIOR.leaf];
  const [STONE_COLOR, BOARD, PAVING, FLOOR, WOOD, LEAF] = [2, 3, 4, 5, 7, 8];
  const base = CITY.kerb + 0.1;
  const top = base + TOWER.lobby;
  const high = top + 0.9 + floors * TOWER.window[1];
  const bodies = TOWER_SHAPES[shape].draw(sketch, { x, z, y0: top + 0.9, y1: high });

  // --- The square, the lobby's roof, and a board with the name ---
  box([-width / 2, width / 2, 0, CITY.kerb, -depth / 2, depth / 2], PAVING, PATTERN.paving);
  box([-x - 0.8, x + 0.8, 0.1, base - 0.04, -z - 0.8, z + 1.6], STONE_COLOR, PATTERN.marble, { isFloor: true });
  box([-x - 0.3, x + 0.3, top, top + 0.9, -z - 0.3, z + 0.3], STONE_COLOR);
  box([-4, 4, base + 3.6, base + 3.9, z, z + 2.6], 1, PATTERN.metal, { level: 1 });
  for (const side of [-1, 1]) round(side * 3.6, base, z + 2.2, 0.16, 3.6, 'pole', 1, PATTERN.metal);
  const boardX = width / 2 - 6;
  add(ITEM.box, [boardX - 3.4, boardX + 3.4, CITY.kerb + 0.5, CITY.kerb + 2.1, depth / 2 - 3.3, depth / 2 - 2.9], BOARD, PATTERN.sign, { text: tower.name, isSolid: true });
  box([boardX - 3.6, boardX + 3.6, CITY.kerb, CITY.kerb + 0.5, depth / 2 - 3.6, depth / 2 - 2.6], STONE_COLOR, PATTERN.marble, { isSolid: true });
  // Trees in tubs along the front, each on both sides.
  const count = Math.max(1, Math.floor((width / 2 - 8) / 4));
  const rows = [{ count, x: 4, y: 0, z: 0 }];
  const tubs = { rows, mirror: 1, level: 1 };
  round(5, CITY.kerb, depth / 2 - 6, 0.75, 0.6, 'pot', STONE_COLOR);
  Object.assign(items[items.length - 1], { ...tubs, isSolid: true });
  for (const [up, size, tall] of [[1.5, 1, 1.5], [2.5, 0.7, 1.2]]) {
    round(5, CITY.kerb + up, depth / 2 - 6, size, tall, 'ball', LEAF, PATTERN.leaves);
    Object.assign(items[items.length - 1], tubs);
  }
  round(5, CITY.kerb + 0.5, depth / 2 - 6, 0.1, 1.3, 'pole', WOOD, PATTERN.wood);
  Object.assign(items[items.length - 1], tubs);

  // --- The lobby: glass all around, a desk below the name, lifts behind it ---
  const room = 0;
  const inside = { room, level: 0 };
  box([-2.6, 2.6, base, base + 1.05, -2.2, -1.5], STONE_COLOR, PATTERN.marble, { ...inside, isSolid: true });
  box([-2.7, 2.7, base + 1.05, base + 1.13, -2.3, -1.4], 1, PATTERN.metal, inside);
  box([-5, 5, base, top, -4.4, -4], 0, PATTERN.marble, { ...inside, isSolid: true });
  add(ITEM.box, [-3.6, 3.6, base + 2.6, base + 3.7, -4, -3.9], BOARD, PATTERN.sign, { text: tower.name, ...inside });
  box([-0.9, 0.9, base, base + 2.4, -4, -3.95], 1, PATTERN.metal, { ...inside, rows: [{ count: 3, x: 3, y: 0, z: 0 }] });
  items[items.length - 1].x = -3;
  box([-2.2, 2.2, base, base + 0.02, 1.5, z - 1], 1, PATTERN.rug, inside);
  for (const side of [-1, 1]) {
    const at = side * (x - 2.6);
    box([at - 1.1, at + 1.1, base + 0.1, base + 0.45, 0, 0.9], BOARD, PATTERN.cloth, { ...inside, isSolid: true, extra: 9 });
    box([at - 1.1, at + 1.1, base + 0.45, base + 0.9, 0, 0.2], BOARD, PATTERN.cloth, { ...inside, extra: 9 });
    round(at, base, z - 2, 0.35, 0.6, 'pot', STONE_COLOR);
    Object.assign(items[items.length - 1], { ...inside, isSolid: true });
    round(at, base + 0.5, z - 2, 0.55, 1.5, 'ball', LEAF, PATTERN.leaves);
    Object.assign(items[items.length - 1], inside);
  }
  /** Glass along one side, with pillars between. @param {number} half @param {boolean} hasDoor @returns {import('./landmarkDecompresser.js').LandmarkOpening[]} */
  const panes = (half, hasDoor) => {
    const number = Math.max(3, Math.floor((half * 2 - 1) / 3.6)) | 1; // always one in the middle
    return Array.from({ length: number }, (_, i) => {
      const [middle, wide] = [((i + 0.5) / number - 0.5) * (half * 2 - 0.8), (half * 2 - 0.8) / number - 0.8];
      return hasDoor && i === (number - 1) / 2 ? { kind: 'door', from: middle - 0.9, to: middle + 0.9, low: 0, high: 2.6 } : { kind: 'tall', from: middle - wide / 2, to: middle + wide / 2, low: 0.3, high: 4.4 };
    });
  };
  const wallOf = (/** @type {'x' | 'z'} */ along, /** @type {number} */ at, /** @type {number} */ half, /** @type {boolean} */ hasDoor) => ({ along, at, sign: Math.sign(at), from: -half, to: half, low: base, top, thick: 0.4, inner: 0, outer: -1, color: STONE_COLOR, pattern: PATTERN.marble, openings: panes(half, hasDoor) });
  return {
    palette, groups: [],
    landmarks: [{
      width, depth, top: high + 14, reach: [45, 420], bodies, slopes: [], pits: [], spots: [], items,
      rooms: [{ x0: -x + 0.4, x1: x - 0.4, z0: -z + 0.4, z1: z - 0.4, base, top: top - 0.1, lampY: base + 4, floor: FLOOR, floorPattern: PATTERN.tiles, ceiling: STONE_COLOR }],
      walls: [wallOf('x', z, x, true), wallOf('x', -z, x, false), wallOf('z', x, z, false), wallOf('z', -x, z, false)],
    }],
  };
}
