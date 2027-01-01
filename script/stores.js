// Stores: what is sold on the ground floor of a building, how it is shown, and the sign over the door. housePlan.js decides where a store has its rooms; rooms.js puts these things into them.
import { onFace, PATTERN, pick, shade, spotOnFace } from './blocks.js';
import { CITY, HOUSE, INTERIOR } from './config.js';
import { addAwning, addFlowers } from './furniture.js';
import { nameStore } from './names.js';
import { lerp } from './shorthands.js';
import { signOf } from './signs.js';

/** @typedef {import('./furniture.js').Maker} Maker */
/** @typedef {import('./furniture.js').Piece} Piece */
/** @typedef {import('./names.js').Store} Store */
/** @typedef {() => number} Random */

const { woods, jars, cloths, linen, stone, clay, ember, pot } = INTERIOR;
const solid = { solid: true };
const [WHITE, STEEL, CRUST, MEAT, FAT, BONE] = [[240, 238, 230], [168, 176, 180], [214, 158, 88], [204, 74, 68], [244, 214, 198], [246, 238, 220]];
const PACKS = [[214, 66, 52], [60, 112, 172], [234, 180, 66], [84, 150, 92], [150, 84, 150], [236, 226, 202], [222, 120, 54]];
/** An arcade machine's picture, and the one of a phone or till: a plain lit screen. */
const PLAIN_SCREEN = 9;
export const GAMES = 3; // different arcade machines; see arcadeGames.js

// ============================================================================
// GOODS
// Each puts one thing on a board: its middle at a and b, standing at `low`. size: about how wide it may be.
// ============================================================================

/** @typedef {(maker: Maker, a: number, b: number, low: number, size: number) => void} Good */
/** @type {Record<string, Good>} */
const GOODS = {
  loaf: ({ box }, a, b, low, size) => { // with three cuts in its crust
    const half = size * 0.44;
    box([a - half, a + half, low, low + size * 0.42, b - size * 0.24, b + size * 0.24], CRUST, PATTERN.bread, { flare: -size * 0.08 });
    for (const at of [-0.5, 0, 0.5]) box([a + half * at - 0.008, a + half * at + 0.008, low + size * 0.4, low + size * 0.44, b - size * 0.14, b + size * 0.14], shade(CRUST, 1.25));
  },
  bun: ({ round, random }, a, b, low, size) => round([a, b, low, size * 0.36, size * 0.42], 'dome', shade(CRUST, lerp(0.85, 1.1, random())), PATTERN.bread),
  flatbread: ({ round }, a, b, low, size) => {
    for (let i = 0; i < 3; i++) round([a + i * 0.01, b - i * 0.008, low + i * 0.03, size * 0.44, 0.03], 'plate', shade(CRUST, 1.06 - i * 0.05), PATTERN.bread);
  },
  cake: ({ round }, a, b, low, size) => {
    round([a, b, low, size * 0.34, size * 0.3], 'pole', [236, 206, 160]);
    round([a, b, low + size * 0.3, size * 0.36, size * 0.1], 'pole', [214, 90, 112]);
    round([a, b, low + size * 0.38, size * 0.09, size * 0.16], 'ball', [200, 40, 44]);
  },
  steak: ({ box }, a, b, low, size) => { // flat, with a rim of fat and a bone like a T
    const half = size * 0.42;
    box([a - half, a + half, low, low + 0.035, b - half * 0.7, b + half * 0.7], FAT);
    box([a - half * 0.86, a + half * 0.86, low + 0.004, low + 0.045, b - half * 0.56, b + half * 0.56], MEAT);
    box([a - half * 0.1, a + half * 0.06, low + 0.01, low + 0.052, b - half * 0.5, b + half * 0.4], BONE);
    box([a - half * 0.5, a + half * 0.46, low + 0.01, low + 0.052, b - half * 0.58, b - half * 0.4], BONE);
  },
  drumstick: ({ box, round }, a, b, low, size) => { // stands on its meat, with the bone up
    round([a, b, low, size * 0.3, size * 0.62], 'drumstick', [198, 116, 60]);
    box([a - size * 0.05, a + size * 0.05, low + size * 0.5, low + size * 0.88, b - size * 0.05, b + size * 0.05], BONE);
    for (const side of [-1, 1]) round([a + side * size * 0.07, b, low + size * 0.82, size * 0.09, size * 0.16], 'ball', BONE);
  },
  sausages: ({ round, box }, a, b, low, size) => {
    for (let i = 0; i < 4; i++) round([a + (i - 1.5) * size * 0.2, b, low, size * 0.1, size * 0.34], 'cushion', shade([190, 88, 64], 1 - (i % 2) * 0.1));
    box([a - size * 0.3, a + size * 0.3, low + size * 0.15, low + size * 0.18, b - 0.008, b + 0.008], BONE);
  },
  can: ({ round, random }, a, b, low, size) => {
    const color = pick(PACKS, random);
    round([a, b, low, size * 0.24, size * 0.7], 'pole', color);
    round([a, b, low + size * 0.24, size * 0.25, size * 0.16], 'pole', shade(color, 1.35));
  },
  pack: ({ box, random }, a, b, low, size) => {
    const [color, high] = [pick(PACKS, random), lerp(0.6, 1, random()) * size];
    box([a - size * 0.34, a + size * 0.34, low, low + high, b - size * 0.2, b + size * 0.2], color);
    box([a - size * 0.24, a + size * 0.24, low + high * 0.45, low + high * 0.75, b - size * 0.21, b + size * 0.21], shade(color, 1.4));
  },
  bottle: ({ round, random }, a, b, low, size) => {
    const color = pick([[74, 120, 76], [140, 76, 46], [196, 150, 70], [92, 130, 150]], random);
    round([a, b, low, size * 0.2, size * 0.62], 'pole', color);
    round([a, b, low + size * 0.6, size * 0.16, size * 0.4], 'vase', shade(color, 0.9));
    round([a, b, low + size * 0.18, size * 0.21, size * 0.24], 'pole', linen);
  },
  jar: ({ round, random }, a, b, low, size) => { // beer, in a clay jar with a seal
    const color = pick(jars, random);
    round([a, b, low, size * 0.3, size * 0.9], 'jar', color);
    round([a, b, low + size * 0.86, size * 0.17, size * 0.12], 'dome', HOUSE.gold);
  },
  phone: ({ box, random }, a, b, low, size) => { // a pear phone on its stand
    box([a - size * 0.12, a + size * 0.12, low, low + 0.02, b - 0.05, b + 0.05], STEEL, PATTERN.metal);
    box([a - size * 0.22, a + size * 0.22, low + 0.02, low + size * 0.86, b - 0.012, b + 0.008], [34, 36, 42]);
    box([a - size * 0.19, a + size * 0.19, low + size * 0.1, low + size * 0.8, b + 0.008, b + 0.013], pick([[120, 210, 160], [240, 170, 90], [120, 170, 240], [230, 120, 170]], random), PATTERN.screen, { extra: PLAIN_SCREEN });
  },
  gold: ({ box }, a, b, low, size) => {
    for (const [off, up] of [[-0.22, 0], [0.22, 0], [0, 1]]) box([a + off * size - size * 0.2, a + off * size + size * 0.2, low + up * size * 0.2, low + (up + 1) * size * 0.2, b - size * 0.34, b + size * 0.34], HOUSE.gold, PATTERN.metal, { flare: -size * 0.05 });
  },
};

/** A row of goods on a board. @param {Maker} maker @param {string[]} names @param {number} from @param {number} to @param {number} low @param {number} b middle of the board @param {number} size @param {number} [full] share of the places that are filled */
function fillRow(maker, names, from, to, low, b, size, full = 0.92) {
  const count = Math.max(1, Math.floor((to - from) / size));
  const good = pick(names, maker.random);
  for (let i = 0; i < count; i++) if (maker.random() < full) GOODS[maker.random() < 0.75 ? good : pick(names, maker.random)](maker, lerp(from, to, (i + 0.5) / count), b, low, size * 0.94);
}

/** A pear with a bite, as on the phones. @param {Maker} maker @param {number} a @param {number} b @param {number} low @param {number} size @param {number[]} color */
function addPear({ oval, box }, a, b, low, size, color) {
  const deep = 0.05;
  oval([a - size * 0.5, a + size * 0.5, low, low + size * 0.8, b - deep, b + deep], 'ball', color);
  oval([a - size * 0.3, a + size * 0.3, low + size * 0.5, low + size * 1.12, b - deep, b + deep], 'ball', color);
  box([a - 0.02, a + 0.03, low + size * 1.08, low + size * 1.26, b - 0.02, b + 0.02], shade(HOUSE.wood, 0.7));
  box([a + 0.03, a + size * 0.3, low + size * 1.16, low + size * 1.27, b - 0.02, b + 0.02], [116, 170, 84]);
}

// ============================================================================
// PIECES
// ============================================================================

/** A till: the counter stands away from the wall, and whoever sells stands behind it. @param {number[]} color of its front @param {(maker: Maker) => void} [more] @returns {Piece} */
const makeTill = (color, more) => ({ size: { wide: 1.8, deep: 1.45, high: 1.25 }, place: 'wall', build(maker) {
  const { box } = maker;
  box([0, 1.8, 0, 0.92, 0.95, 1.42], color, PATTERN.plain, solid);
  box([-0.03, 1.83, 0.92, 0.97, 0.92, 1.45], shade(color, 1.25), PATTERN.wood);
  box([0.1, 1.7, 0.16, 0.24, 1.42, 1.435], HOUSE.gold, PATTERN.metal);
  box([1.1, 1.46, 0.97, 1.1, 1.02, 1.32], [62, 64, 72]); // the till itself
  box([1.13, 1.43, 1.1, 1.3, 1.2, 1.24], [52, 54, 62]);
  box([1.15, 1.41, 1.13, 1.27, 1.19, 1.2], [126, 220, 150], PATTERN.screen, { extra: PLAIN_SCREEN });
  more?.(maker);
} });

/** A till for narrow shops: a small desk against the wall. @param {number[]} color @returns {Piece} */
const makeSmallTill = (color) => ({ size: { wide: 1.05, deep: 0.55, high: 1.25 }, place: 'corner', build({ box }) {
  box([0, 1.05, 0, 0.92, 0, 0.52], color, PATTERN.plain, solid);
  box([-0.02, 1.07, 0.92, 0.97, 0, 0.55], shade(color, 1.25), PATTERN.wood);
  box([0.55, 0.91, 0.97, 1.1, 0.12, 0.42], [62, 64, 72]);
  box([0.58, 0.88, 1.1, 1.3, 0.2, 0.24], [52, 54, 62]);
  box([0.6, 0.86, 1.13, 1.27, 0.24, 0.25], [126, 220, 150], PATTERN.screen, { extra: PLAIN_SCREEN });
  box([0.1, 0.4, 0.97, 1.02, 0.14, 0.4], HOUSE.gold, PATTERN.metal);
} });

/** Goods behind glass, with a slanted top. @param {string[]} top @param {string[]} low @param {number[]} color @param {number} size of one thing @returns {Piece} */
const makeCase = (top, low, color, size) => ({ size: { wide: 2.2, deep: 1.5, high: 1.3 }, place: 'wall', build(maker) {
  const { box } = maker;
  box([0, 2.2, 0, 0.42, 0.9, 1.5], color, PATTERN.plain, solid);
  box([0.02, 2.18, 0.08, 0.16, 1.5, 1.51], HOUSE.gold, PATTERN.metal);
  box([0.03, 2.17, 0.42, 0.45, 0.92, 1.47], WHITE);
  box([0.03, 2.17, 0.84, 0.86, 0.94, 1.36], WHITE);
  for (const a of [0, 2.17]) box([a, a + 0.03, 0.42, 1.22, 0.9, 1.48], shade(color, 0.8), PATTERN.plain, solid);
  box([0, 2.2, 1.2, 1.25, 0.9, 1.38], shade(color, 1.15), PATTERN.wood);
  box([0.03, 2.17, 0.45, 1.2, 1.47, 1.485], HOUSE.glass, PATTERN.glass, { solid: true, extra: 1 });
  fillRow(maker, low, 0.1, 2.1, 0.45, 1.2, size);
  fillRow(maker, top, 0.1, 2.1, 0.86, 1.16, size * 0.9);
} });

/** Open shelves against a wall. @param {string[]} names @param {number} size @param {number[][]} [colors] @param {number} [slant] @returns {Piece} */
const makeShelves = (names, size, colors = woods, slant = 0) => ({ size: { wide: 1.9, deep: 0.46, high: 2 }, place: 'wall', build(maker) {
  const { box, random } = maker;
  const wood = pick(colors, random);
  for (const a of [0, 1.84]) box([a, a + 0.06, 0, 2, 0, 0.44], shade(wood, 0.82), PATTERN.wood, solid);
  box([0.06, 1.84, 0.05, 1.98, 0, 0.03], shade(wood, 0.68), PATTERN.wood);
  box([0.06, 1.84, 0, 0.16, 0.02, 0.42], shade(wood, 0.7), PATTERN.wood, solid);
  for (const at of [0.16, 0.72, 1.28]) {
    box([0.05, 1.85, at, at + 0.04, 0, 0.44], wood, PATTERN.wood, { lean: slant });
    fillRow(maker, names, 0.1, 1.8, at + 0.04, 0.23, size);
    box([0.06, 1.84, at - 0.02, at + 0.05, 0.44, 0.452], shade(wood, 1.25));
  }
  box([0.01, 1.89, 1.84, 1.9, 0.01, 0.45], wood, PATTERN.wood, solid);
} });

/** Shelves to walk around, with goods on both sides. @param {string[]} names @param {number[]} color @returns {Piece} */
const makeAisle = (names, color) => ({ size: { wide: 1.9, deep: 0.86, high: 1.45 }, place: 'middle', build(maker) {
  const { box } = maker;
  box([-0.95, 0.95, 0, 0.14, -0.42, 0.42], shade(color, 0.7), PATTERN.plain, solid);
  box([-0.93, 0.93, 0.14, 1.4, -0.03, 0.03], shade(color, 0.9), PATTERN.plain, solid);
  box([-0.95, 0.95, 1.36, 1.45, -0.1, 0.1], color);
  for (const at of [0.14, 0.56, 0.98]) for (const side of [-1, 1]) {
    box([-0.93, 0.93, at, at + 0.03, Math.min(side * 0.03, side * 0.38), Math.max(side * 0.03, side * 0.38)], color);
    fillRow(maker, names, -0.88, 0.88, at + 0.03, side * 0.22, 0.24);
  }
} });

/** What hangs on a rail. @param {string[]} names @returns {Piece} */
const makeRail = (names) => ({ size: { wide: 1.9, deep: 0.5, high: 0.3 }, place: 'wall', build(maker) {
  const { box, random } = maker;
  box([0, 1.9, 2.1, 2.14, 0.22, 0.26], STEEL, PATTERN.metal);
  for (const a of [0.03, 1.83]) box([a, a + 0.04, 2.1, 2.16, 0, 0.26], STEEL, PATTERN.metal);
  for (let i = 0; i < 5; i++) {
    const a = 0.2 + i * 0.37;
    box([a - 0.008, a + 0.008, 1.96, 2.1, 0.232, 0.248], STEEL, PATTERN.metal);
    GOODS[pick(names, random)](maker, a, 0.24, 1.52, 0.5);
  }
} });

/** An arcade machine. Its screen knows which game it runs. @param {number} game @param {number[]} color @param {string} name @returns {Piece} */
const makeMachine = (game, color, name) => ({ size: { wide: 0.86, deep: 0.95, high: 1.95 }, place: 'wall', build({ box, round }) {
  box([0, 0.86, 0, 0.92, 0, 0.78], color, PATTERN.plain, solid);
  box([0, 0.86, 0.92, 1.95, 0, 0.5], shade(color, 0.85), PATTERN.plain, solid);
  for (const a of [0, 0.82]) box([a, a + 0.04, 0.86, 1.95, 0, 0.74], shade(color, 1.2), PATTERN.plain);
  box([0.04, 0.82, 0.86, 0.96, 0.46, 0.84], [46, 46, 54], PATTERN.plain);
  box([0.09, 0.77, 1.06, 1.6, 0.5, 0.52], [30, 30, 36]);
  box([0.12, 0.74, 1.09, 1.57, 0.52, 0.535], [120, 220, 180], PATTERN.screen, { extra: game });
  box([0.04, 0.82, 1.68, 1.92, 0.5, 0.7], [28, 26, 44], PATTERN.sign, { extra: signOf(name, 'neon') });
  round([0.26, 0.66, 0.96, 0.018, 0.1], 'pole', STEEL, PATTERN.metal);
  round([0.26, 0.66, 1.04, 0.038, 0.07], 'ball', [224, 62, 46]);
  for (const [a, tint] of /** @type {[number, number[]][]} */ ([[0.5, [240, 190, 60]], [0.6, [70, 170, 230]], [0.7, [90, 200, 110]]])) round([a, 0.66, 0.96, 0.03, 0.03], 'dome', tint, PATTERN.glow, { extra: 1 });
  box([0.33, 0.53, 0.42, 0.66, 0.78, 0.795], [40, 40, 46]);
  for (const a of [0.37, 0.46]) box([a, a + 0.03, 0.5, 0.58, 0.795, 0.8], [240, 180, 70], PATTERN.glow, { extra: 1 });
} });

/** Everything that only stores have, by name. @type {Record<string, Piece>} */
export const STORE_PIECES = {
  till: makeTill([150, 96, 56]),
  smallTill: makeSmallTill([150, 96, 56]),
  breadCase: makeCase(['cake', 'bun'], ['loaf', 'flatbread'], [176, 112, 62], 0.34),
  breadShelves: makeShelves(['loaf', 'bun', 'flatbread'], 0.36, woods, 0.06),
  bigOven: { size: { wide: 2, deep: 1.1, high: 2.3 }, place: 'wall', build({ box, round }) { // a clay dome with a fire in it, and a peel beside it
    box([0, 2, 0, 0.8, 0, 1.05], shade(clay, 0.86), PATTERN.bricks, solid);
    round([1, 0.55, 0.8, 0.94, 1.05], 'dome', clay, PATTERN.bricks, solid);
    box([0.84, 1.16, 1.6, 2.98, 0.1, 0.42], shade(clay, 0.9), PATTERN.bricks);
    box([0.6, 1.4, 0.8, 1.36, 0.95, 1.07], shade(clay, 0.78), PATTERN.bricks);
    box([0.68, 1.32, 0.84, 1.26, 1, 1.085], HOUSE.dark);
    box([0.76, 1.24, 0.84, 0.95, 1.04, 1.095], ember, PATTERN.glow, { extra: 1 });
    box([1.86, 1.9, 0.1, 1.9, 1.06, 1.1], HOUSE.wood, PATTERN.wood);
    box([1.76, 2, 1.7, 2.1, 1.065, 1.085], shade(HOUSE.wood, 1.2), PATTERN.wood);
  } },

  packShelves: makeShelves(['pack', 'can', 'bottle'], 0.24, [[206, 206, 200], [186, 196, 190]]),
  aisle: makeAisle(['pack', 'can'], [226, 224, 214]),
  fridge: { size: { wide: 1.7, deep: 0.72, high: 2.1 }, place: 'wall', build(maker) { // two glass doors, and light inside
    const { box } = maker;
    box([0, 1.7, 0, 0.24, 0, 0.7], [70, 82, 94], PATTERN.metal, solid);
    box([0, 1.7, 0.24, 2.1, 0, 0.1], [198, 222, 232], PATTERN.screen, { solid: true, extra: PLAIN_SCREEN });
    for (const a of [0, 0.83, 1.65]) box([a, a + 0.05, 0.24, 2.1, 0.1, 0.7], [70, 82, 94], PATTERN.metal, solid);
    box([0, 1.7, 1.95, 2.1, 0.1, 0.71], [52, 118, 176], PATTERN.sign, { extra: signOf('Ice Cold') });
    for (const at of [0.26, 0.82, 1.38]) {
      box([0.05, 1.65, at, at + 0.02, 0.1, 0.62], STEEL, PATTERN.metal);
      fillRow(maker, ['bottle', 'can'], 0.08, 1.62, at + 0.02, 0.38, 0.2);
    }
    for (const a of [0.05, 0.88]) {
      box([a, a + 0.77, 0.26, 1.95, 0.67, 0.685], HOUSE.glass, PATTERN.glass, { solid: true, extra: 1 });
      box([a + 0.04, a + 0.07, 0.9, 1.3, 0.69, 0.72], STEEL, PATTERN.metal);
    }
  } },
  newspapers: { size: { wide: 1, deep: 0.5, high: 1.3 }, place: 'corner', build({ box, random }) {
    for (let i = 0; i < 4; i++) {
      box([0, 1, 0.14 + i * 0.28, 0.2 + i * 0.28, 0, 0.46 - i * 0.1], HOUSE.wood, PATTERN.wood, { solid: i === 0 });
      for (let n = 0; n < 3; n++) box([0.06 + n * 0.32, 0.3 + n * 0.32, 0.2 + i * 0.28, 0.42 + i * 0.28, 0.32 - i * 0.1, 0.35 - i * 0.1], pick([linen, [226, 222, 210], ...cloths], random));
    }
  } },

  pearTill: makeTill([236, 236, 232], (maker) => addPear(maker, 0.55, 1.43, 0.3, 0.34, STEEL)),
  phoneTable: { size: { wide: 2.2, deep: 0.95, high: 0.95 }, place: 'middle', build(maker) {
    const { box } = maker;
    box([-1.1, 1.1, 0.82, 0.88, -0.46, 0.46], [222, 190, 142], PATTERN.wood);
    for (const a of [-1.02, 0.92]) box([a, a + 0.1, 0, 0.82, -0.4, 0.4], [222, 190, 142], PATTERN.wood, solid);
    box([-0.92, 0.92, 0.3, 0.8, -0.05, 0.05], [210, 178, 130], PATTERN.wood, solid);
    for (const b of [-0.22, 0.26]) for (let i = 0; i < 4; i++) GOODS.phone(maker, -0.81 + i * 0.54, b, 0.88, 0.34);
  } },
  pearWall: { size: { wide: 2, deep: 0.12, high: 9 }, place: 'wall', build(maker) {
    maker.box([0, 2, 0.5, 2.5, 0, 0.04], [226, 232, 234], PATTERN.screen, { extra: PLAIN_SCREEN });
    addPear(maker, 1, 0.06, 0.95, 0.92, [58, 62, 70]);
  } },
  phoneShelves: makeShelves(['phone'], 0.34, [[238, 238, 234]]),

  teller: { size: { wide: 2.8, deep: 1.5, high: 2.1 }, place: 'wall', build(maker) { // a counter with golden bars, and a gap to pass things through
    const { box, round } = maker;
    box([0, 2.8, 0, 1, 1, 1.45], [206, 192, 160], PATTERN.marble, solid);
    box([-0.03, 2.83, 1, 1.06, 0.95, 1.5], [96, 64, 42], PATTERN.wood);
    for (const a of [0, 1.37, 2.74]) box([a, a + 0.06, 1.06, 2.1, 1.19, 1.25], HOUSE.gold, PATTERN.metal, solid);
    box([0, 2.8, 2.04, 2.1, 1.18, 1.26], HOUSE.gold, PATTERN.metal);
    for (let a = 0.18; a < 2.7; a += 0.15) if (Math.abs(a - 1.4) > 0.1) box([a, a + 0.022, 1.06 + (Math.abs((a % 1.4) - 0.7) < 0.3 ? 0.3 : 0), 2.04, 1.21, 1.232], HOUSE.gold, PATTERN.metal);
    for (const a of [0.7, 2.1]) {
      box([a - 0.3, a + 0.3, 1.34, 1.36, 1.19, 1.25], HOUSE.gold, PATTERN.metal);
      GOODS.gold(maker, a + 0.34, 1.07, 1.06, 0.24);
      round([a - 0.3, 1.38, 1.06, 0.05, 0.06], 'bowl', HOUSE.gold, PATTERN.metal);
    }
  } },
  ropes: { size: { wide: 2, deep: 0.9, high: 1 }, place: 'middle', build({ box, round }) {
    for (const a of [-0.9, 0, 0.9]) {
      round([a, 0, 0, 0.14, 0.05], 'dome', HOUSE.gold, PATTERN.metal);
      round([a, 0, 0, 0.03, 0.95], 'pole', HOUSE.gold, PATTERN.metal, solid);
      round([a, 0, 0.93, 0.05, 0.08], 'ball', HOUSE.gold, PATTERN.metal);
    }
    for (const a of [-0.9, 0]) for (const [from, to, low] of [[0.05, 0.3, 0.8], [0.3, 0.6, 0.72], [0.6, 0.85, 0.8]]) box([a + from, a + to, low, low + 0.06, -0.025, 0.025], [150, 44, 52]);
  } },
  vault: { size: { wide: 2.1, deep: 0.6, high: 2.4 }, place: 'wall', build({ box, round, oval }) { // a round door with a wheel
    box([0, 2.1, 0, 2.3, 0, 0.3], [112, 118, 124], PATTERN.metal, solid);
    for (const [size, far, color] of /** @type {[number, number, number[]][]} */ ([[0.9, 0.36, [88, 94, 100]], [0.76, 0.44, STEEL], [0.3, 0.5, HOUSE.gold]])) {
      oval([1.05 - size, 1.05 + size, 1.15 - size, 1.15 + size, 0.1, far], 'ball', color, PATTERN.metal);
    }
    box([0.6, 1.5, 1.12, 1.18, 0.5, 0.55], HOUSE.gold, PATTERN.metal);
    box([1.02, 1.08, 0.7, 1.6, 0.5, 0.55], HOUSE.gold, PATTERN.metal);
    for (const up of [0.5, 1.8]) round([0.1, 0.34, up, 0.07, 0.3], 'pole', [70, 74, 80], PATTERN.metal);
  } },
  goldShelves: makeShelves(['gold'], 0.42, [[96, 100, 106]]),

  elevenTill: makeTill([236, 234, 226], ({ box }) => [[222, 92, 42], [40, 132, 84], [204, 48, 44]].forEach((color, i) => box([0, 1.8, 0.66 - i * 0.14, 0.78 - i * 0.14, 1.42, 1.432], color))),
  slush: { size: { wide: 1.5, deep: 0.62, high: 1.7 }, place: 'wall', build({ box, round, random }) { // ice in two colours, hot dogs on rollers, and cups
    box([0, 1.5, 0, 0.9, 0, 0.58], [216, 214, 206], PATTERN.plain, solid);
    box([-0.02, 1.52, 0.9, 0.94, 0, 0.62], [60, 64, 70]);
    [[206, 52, 62], [70, 130, 216]].forEach((color, i) => {
      box([0.08 + i * 0.36, 0.38 + i * 0.36, 0.94, 1.1, 0.1, 0.48], STEEL, PATTERN.metal);
      box([0.1 + i * 0.36, 0.36 + i * 0.36, 1.1, 1.52, 0.12, 0.46], color, PATTERN.water);
      box([0.08 + i * 0.36, 0.38 + i * 0.36, 1.52, 1.58, 0.1, 0.48], STEEL, PATTERN.metal);
    });
    box([0.9, 1.44, 0.94, 1.0, 0.1, 0.5], STEEL, PATTERN.metal);
    for (let i = 0; i < 4; i++) box([0.95, 1.38, 1, 1.05, 0.13 + i * 0.09, 0.18 + i * 0.09], [178, 82, 54]);
    box([0.9, 1.44, 1.3, 1.32, 0.1, 0.5], HOUSE.glass, PATTERN.glass, { extra: 1 });
    for (const a of [0.9, 1.42]) box([a, a + 0.02, 1, 1.3, 0.1, 0.12], STEEL);
    round([0.8, 0.3, 0.94, 0.05, 0.3], 'pole', pick(PACKS, random));
  } },

  meatCase: makeCase(['sausages', 'steak'], ['steak', 'drumstick'], [236, 236, 230], 0.36),
  meatRail: makeRail(['drumstick', 'sausages']),
  chopping: { size: { wide: 1, deep: 0.8, high: 0.95 }, place: 'middle', build(maker) {
    maker.box([-0.45, 0.45, 0.55, 0.9, -0.36, 0.36], [206, 162, 108], PATTERN.wood, solid);
    for (const a of [-0.38, 0.3]) for (const b of [-0.3, 0.22]) maker.box([a, a + 0.08, 0, 0.55, b, b + 0.08], [150, 108, 66], PATTERN.wood);
    GOODS.steak(maker, -0.14, 0, 0.9, 0.46);
    maker.box([0.2, 0.36, 0.9, 0.92, -0.2, 0.06], STEEL, PATTERN.metal); // a cleaver, lying flat
    maker.box([0.25, 0.3, 0.9, 0.925, 0.06, 0.24], HOUSE.wood);
  } },

  beerShelves: makeShelves(['jar', 'bottle'], 0.27),
  barrels: { size: { wide: 1.6, deep: 0.75, high: 1.6 }, place: 'corner', build({ round, box, random }) { // three in a row, one on top, with a tap
    const wood = pick(woods, random);
    for (const [a, low] of [[0.4, 0], [1.16, 0], [0.78, 0.84]]) {
      round([a, 0.38, low, 0.37, 0.82], 'cushion', wood, PATTERN.wood, { solid: true });
      for (const up of [0.14, 0.62]) round([a, 0.38, low + up, 0.372, 0.06], 'pole', [92, 96, 100], PATTERN.metal);
    }
    box([0.36, 0.44, 0.3, 0.36, 0.74, 0.84], HOUSE.gold, PATTERN.metal);
  } },
  tasting: { size: { wide: 1.3, deep: 1.3, high: 1.05 }, place: 'middle', build(maker) { // a barrel as a table, with cups of beer and straws, as people drank it
    const { round, box, random } = maker;
    round([0, 0, 0, 0.36, 0.86], 'cushion', pick(woods, random), PATTERN.wood, solid);
    round([0, 0, 0.86, 0.46, 0.05], 'pole', HOUSE.wood, PATTERN.wood);
    for (const [a, b] of [[-0.2, 0.1], [0.2, -0.12], [0.05, 0.24]]) {
      round([a, b, 0.91, 0.06, 0.13], 'bowl', pick(jars, random));
      round([a, b, 1.02, 0.05, 0.03], 'dome', WHITE);
      box([a + 0.02, a + 0.03, 1, 1.2, b, b + 0.01], CRUST);
    }
  } },

  pongMachine: makeMachine(0, [188, 52, 60], 'Ra Pong'),
  scarabMachine: makeMachine(1, [46, 104, 150], 'Scarabs'),
  crocMachine: makeMachine(2, [64, 130, 78], 'Croc'),
  prizes: { size: { wide: 1.9, deep: 1.4, high: 1.2 }, place: 'wall', build(maker) { // toys behind glass, for tickets
    const { box, round, random } = maker;
    box([0, 1.9, 0, 0.5, 0.9, 1.36], [112, 62, 138], PATTERN.plain, solid);
    box([0, 1.9, 0.94, 0.98, 0.88, 1.38], [150, 92, 176]);
    box([0, 1.9, 0.5, 0.94, 1.34, 1.355], HOUSE.glass, PATTERN.glass, { solid: true, extra: 1 });
    for (let i = 0; i < 6; i++) {
      const [a, color] = [0.18 + i * 0.31, pick(PACKS, random)];
      round([a, 1.12, 0.5, 0.1, 0.18], 'ball', color);
      round([a, 1.12, 0.66, 0.07, 0.13], 'ball', shade(color, 1.1));
      for (const side of [-1, 1]) round([a + side * 0.05, 1.12, 0.76, 0.025, 0.05], 'ball', shade(color, 0.85));
    }
    box([0.3, 1.6, 1.9, 2.3, 0, 0.05], [44, 32, 66], PATTERN.sign, { extra: signOf('Prizes', 'neon') });
  } },
  starCarpet: { size: { wide: 2.8, deep: 2.2, high: 0.02 }, place: 'middle', isFlat: true, build: ({ box }) => box([-1.4, 1.4, 0, 0.014, -1.1, 1.1], [70, 46, 110], PATTERN.rug) },
  bin: { size: { wide: 0.4, deep: 0.4, high: 0.7 }, place: 'corner', build: ({ round }) => round([0.2, 0.2, 0, 0.17, 0.6], 'pot', pot, PATTERN.metal, solid) },
};

/** What each part of a store gets, the most important first. till: the part with the front door. more: the others. stock: the small room behind. @type {Record<Store, { till: string[][], more: string[][], stock: string[][] }>} */
export const STORE_SETS = {
  bakery: { till: [['breadCase|till|smallTill', 'breadShelves', 'baskets', 'flowers']], more: [['bigOven', 'breadShelves', 'breadShelves', 'baskets'], ['breadShelves', 'bigOven', 'table', 'baskets']], stock: [['sacks', 'sacks', 'pantry', 'jars']] },
  convenience: { till: [['till|smallTill', 'packShelves', 'bin', 'newspapers']], more: [['aisle', 'fridge', 'packShelves', 'packShelves', 'packShelves'], ['aisle', 'packShelves', 'fridge', 'goods', 'packShelves']], stock: [['packShelves', 'sacks', 'baskets']] },
  corner: { till: [['till|smallTill', 'newspapers', 'packShelves', 'flowers']], more: [['goods', 'fridge', 'aisle', 'packShelves', 'baskets'], ['fridge', 'goods', 'aisle', 'baskets']], stock: [['pantry', 'sacks', 'baskets']] },
  tech: { till: [['pearTill|smallTill', 'phoneShelves', 'flowers']], more: [['phoneTable', 'pearWall', 'phoneShelves', 'flowers'], ['phoneTable', 'phoneShelves', 'pearWall']], stock: [['phoneShelves', 'packShelves']] },
  bank: { till: [['teller|till|smallTill', 'flowers', 'flowers']], more: [['ropes', 'bench', 'desk', 'flowers'], ['desk', 'ropes', 'bench', 'flowers']], stock: [['vault', 'goldShelves', 'goldShelves']] },
  eleven: { till: [['elevenTill|smallTill', 'slush', 'bin', 'packShelves']], more: [['aisle', 'fridge', 'fridge', 'packShelves'], ['aisle', 'fridge', 'slush', 'packShelves']], stock: [['packShelves', 'packShelves']] },
  butcher: { till: [['meatCase|till|smallTill', 'meatRail', 'bin']], more: [['chopping', 'meatRail', 'fridge', 'meatRail'], ['meatRail', 'chopping', 'meatRail', 'flowers']], stock: [['meatRail', 'fridge']] },
  liquor: { till: [['till|smallTill', 'beerShelves', 'barrels']], more: [['tasting', 'beerShelves', 'beerShelves', 'barrels'], ['barrels', 'beerShelves', 'tasting', 'beerShelves']], stock: [['barrels', 'jars', 'beerShelves']] },
  arcade: { till: [['prizes|smallTill', 'starCarpet', 'pongMachine', 'scarabMachine']], more: [['starCarpet', 'crocMachine', 'pongMachine', 'scarabMachine', 'crocMachine', 'pongMachine', 'scarabMachine'], ['starCarpet', 'scarabMachine', 'crocMachine', 'pongMachine', 'scarabMachine', 'crocMachine']], stock: [['packShelves', 'sacks']] },
};

/** The floor of each store, if it has one of its own. @type {Partial<Record<Store, { color: number[], pattern: 'tiles' | 'wood' }>>} */
export const STORE_FLOORS = {
  convenience: { color: [150, 166, 160], pattern: 'tiles' }, tech: { color: [150, 160, 168], pattern: 'tiles' }, bank: { color: [92, 104, 126], pattern: 'tiles' }, eleven: { color: [158, 168, 166], pattern: 'tiles' },
  butcher: { color: [150, 168, 172], pattern: 'tiles' }, liquor: { color: [112, 74, 50], pattern: 'wood' }, arcade: { color: [50, 42, 74], pattern: 'tiles' },
};

// ============================================================================
// OUTSIDE
// ============================================================================

/** board: colour of the sign. cloth: of the awning; without one there is none. stripes: across the whole front. @type {Record<Store, { board: number[], ink: import('./signs.js').Ink, cloth?: number[], stripes?: number[][] }>} */
const LOOKS = {
  bakery: { board: [134, 74, 40], ink: 'cream', cloth: [206, 132, 62] },
  convenience: { board: [44, 110, 92], ink: 'cream', cloth: [60, 134, 110] },
  corner: { board: [172, 54, 46], ink: 'cream', cloth: [188, 62, 52] },
  tech: { board: [238, 240, 238], ink: 'dark' },
  bank: { board: [40, 58, 98], ink: 'gold' },
  eleven: { board: [244, 242, 232], ink: 'red', stripes: [[226, 104, 44], [44, 138, 88], [208, 52, 46]] },
  butcher: { board: [150, 38, 44], ink: 'cream', cloth: [178, 52, 52] },
  liquor: { board: [62, 46, 74], ink: 'gold', cloth: [104, 66, 110] },
  arcade: { board: [34, 24, 58], ink: 'neon' },
};

/** What hangs over the sidewalk as a picture of the trade. Its middle is at a = 0, and b goes along the sidewalk. @type {Record<Store, (maker: Maker) => void>} */
const EMBLEMS = {
  bakery: (maker) => GOODS.loaf(maker, 0, 0, 0.1, 0.62),
  convenience: (maker) => GOODS.bottle(maker, 0, 0, 0, 0.56),
  corner: ({ round }) => round([0, 0, 0.04, 0.2, 0.4], 'ball', [226, 150, 50]),
  tech: (maker) => addPear(maker, 0, 0, 0.02, 0.42, STEEL),
  bank: (maker) => maker.round([0, 0, 0.04, 0.24, 0.48], 'ball', HOUSE.gold, PATTERN.metal),
  eleven: (maker) => GOODS.can(maker, 0, 0, 0, 0.62),
  butcher: (maker) => GOODS.drumstick(maker, 0, 0, 0, 0.66),
  liquor: (maker) => GOODS.jar(maker, 0, 0, 0, 0.56),
  arcade: ({ round, box }) => {
    box([-0.2, 0.2, 0.04, 0.14, -0.12, 0.12], [40, 36, 60]);
    round([0, 0, 0.14, 0.03, 0.2], 'pole', STEEL, PATTERN.metal);
    round([0, 0, 0.32, 0.1, 0.18], 'ball', [224, 62, 46]);
  },
};

/** Signs, awnings and what stands on the sidewalk. @param {import('./blocks.js').Pile} pile @param {import('./housePlan.js').Plan} plan @param {number} detail 0 = from nearby @param {Random} random */
export function dressStore(pile, { walls, rooms, store, ground }, detail, random) {
  if (!store) return;
  const { board, ink, cloth, stripes } = LOOKS[store];
  const name = nameStore(store, random);
  const fronts = walls.filter(({ inner, outer, floor, openings }) => !floor && outer < 0 && rooms[inner].type === 'store' && openings.some(({ kind }) => kind === 'shop'));
  // One long sign over each side that looks at a street.
  for (const side of new Set(fronts.map((wall) => wall.side))) {
    const own = fronts.filter((wall) => wall.side === side);
    const [from, to] = [Math.min(...own.map((wall) => wall.from)), Math.max(...own.map((wall) => wall.to))];
    const [low, high] = [ground + 2.5, ground + 3.34];
    const wide = Math.min(to - from - 0.5, name.length * 0.46 + 0.5);
    const middle = lerp(from + wide / 2 + 0.2, to - wide / 2 - 0.2, store === 'eleven' ? 0.5 : random());
    pile.add(onFace(own[0], middle - wide / 2, middle + wide / 2, low, high, 0.03, 0.13), board, PATTERN.sign, { extra: signOf(name, ink) });
    if (stripes) stripes.forEach((color, i) => pile.add(onFace(own[0], from, to, ground + 2.46 - (i + 1) * 0.1, ground + 2.46 - i * 0.1, 0, 0.03), color));
    if (detail) continue;
    for (const at of [0.2, 0.8]) { // small lamps that light it
      const spot = spotOnFace(own[0], lerp(middle - wide / 2, middle + wide / 2, at), 0.34);
      pile.add(onFace(own[0], lerp(middle - wide / 2, middle + wide / 2, at) - 0.015, lerp(middle - wide / 2, middle + wide / 2, at) + 0.015, high + 0.08, high + 0.11, 0, 0.36), CITY.iron, PATTERN.metal);
      pile.round(spot.x, high + 0.02, spot.z, 0.06, 0.08, 'lampshade', HOUSE.gold, PATTERN.metal);
    }
  }
  for (const wall of fronts) for (const { kind, from, to, high } of wall.openings) {
    if (kind === 'shop' && cloth) addAwning(pile, wall, from - 0.1, to + 0.1, wall.low + high + 0.48, 1, cloth);
  }
  const main = fronts.find(({ openings }) => openings.some(({ kind }) => kind === 'door'));
  const door = main?.openings.find(({ kind }) => kind === 'door');
  if (!main || !door || detail) return;
  pile.add(onFace(main, door.from - 0.2, door.to + 0.2, HOUSE.kerb, HOUSE.kerb + 0.09, 0, 0.42), stone);
  // The emblem hangs on an arm beside the door, high enough to walk below it.
  const at = (main.openings.find(({ kind }) => kind === 'shop')?.from ?? 0) < door.from ? door.to + 0.12 : door.from - 0.12;
  const hook = spotOnFace(main, at, 0.52);
  pile.add(onFace(main, at - 0.02, at + 0.02, ground + 2.95, ground + 2.99, 0, 0.6), CITY.iron, PATTERN.metal);
  pile.add(onFace(main, at - 0.008, at + 0.008, ground + 2.78, ground + 2.95, 0.512, 0.528), CITY.iron, PATTERN.metal);
  // Seen along the sidewalk: its wide side looks at whoever walks by.
  const y = ground + 2.16;
  const isAlongX = main.along === 'x';
  EMBLEMS[store]({
    random, flowers: () => {},
    box: ([a0, a1, low, high, b0, b1], ...rest) => pile.add(isAlongX ? [hook.x + b0, hook.x + b1, y + low, y + high, hook.z + a0, hook.z + a1] : [hook.x + a0, hook.x + a1, y + low, y + high, hook.z + b0, hook.z + b1], ...rest),
    round: ([a, b, low, radius, tall], ...rest) => pile.round(hook.x + (isAlongX ? b : a), y + low, hook.z + (isAlongX ? a : b), radius, tall, ...rest),
    oval: ([a0, a1, low, high, b0, b1], ...rest) => pile.oval(isAlongX ? [hook.x + b0, hook.x + b1, y + low, y + high, hook.z + a0, hook.z + a1] : [hook.x + a0, hook.x + a1, y + low, y + high, hook.z + b0, hook.z + b1], ...rest),
  });
  if (random() < 0.6) { // a plant at the other end of the shop
    const spot = spotOnFace(main, random() < 0.5 ? main.from + 0.3 : main.to - 0.3, 0.34);
    addFlowers(pile, spot.x, HOUSE.kerb, spot.z, 1.3, random);
  }
}
