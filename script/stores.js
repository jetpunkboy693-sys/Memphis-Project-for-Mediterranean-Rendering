// Stores: what is sold on the ground floor of a building, how it is shown, and the sign over the door. housePlan.js decides where a store has its rooms; rooms.js puts these things into them.
import { onFace, PATTERN, pick, shade, spotOnFace } from './blocks.js';
import { CITY, HOUSE, INTERIOR } from './config.js';
import { addAwning, addFlowers } from './furniture.js';
import { logoOf } from './logos.js';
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
  spice: ({ round, random }, a, b, low, size) => { // a heap in a bowl
    round([a, b, low, size * 0.42, size * 0.3], 'bowl', shade(HOUSE.wood, 1.2));
    round([a, b, low + size * 0.24, size * 0.38, size * 0.34], 'cone', pick([[206, 92, 38], [226, 170, 52], [150, 52, 40], [122, 134, 62], [110, 74, 48], [232, 208, 150]], random), PATTERN.bread);
  },
  tray: (maker, a, b, low, size) => { // meat, packed in foil
    maker.box([a - size * 0.46, a + size * 0.46, low, low + 0.03, b - size * 0.34, b + size * 0.34], [236, 236, 232]);
    GOODS.steak(maker, a, b, low + 0.02, size * 0.84);
  },
  teaTin: ({ box, round, random }, a, b, low, size) => {
    const color = pick([[44, 104, 84], [168, 54, 48], [52, 84, 136], [196, 150, 62]], random);
    box([a - size * 0.3, a + size * 0.3, low, low + size * 0.8, b - size * 0.24, b + size * 0.24], color);
    box([a - size * 0.2, a + size * 0.2, low + size * 0.24, low + size * 0.56, b + size * 0.24, b + size * 0.26], linen);
    round([a, b, low + size * 0.8, size * 0.2, size * 0.14], 'dome', HOUSE.gold, PATTERN.metal);
  },
  teaGlass: ({ round }, a, b, low, size) => {
    round([a, b, low, size * 0.4, 0.015], 'plate', HOUSE.gold, PATTERN.metal);
    round([a, b, low + 0.015, size * 0.22, size * 0.6], 'vase', [190, 92, 44]);
    round([a, b, low + size * 0.56, size * 0.16, 0.012], 'pole', [110, 160, 80]);
  },
  tablet: ({ box, random }, a, b, low, size) => {
    box([a - size * 0.42, a + size * 0.42, low + 0.02, low + size * 0.62, b - 0.012, b + 0.008], [226, 228, 230]);
    box([a - size * 0.37, a + size * 0.37, low + 0.05, low + size * 0.57, b + 0.008, b + 0.013], pick([[120, 190, 240], [240, 190, 110], [150, 220, 170]], random), PATTERN.screen, { extra: PLAIN_SCREEN });
    box([a - 0.04, a + 0.04, low, low + 0.1, b - 0.09, b - 0.01], STEEL, PATTERN.metal);
  },
  laptop: ({ box, random }, a, b, low, size) => {
    box([a - size * 0.46, a + size * 0.46, low, low + 0.018, b - size * 0.1, b + size * 0.46], [200, 204, 208], PATTERN.metal);
    box([a - size * 0.38, a + size * 0.38, low + 0.018, low + 0.022, b, b + size * 0.24], [44, 46, 52]);
    box([a - size * 0.46, a + size * 0.46, low + 0.01, low + size * 0.6, b - size * 0.14, b - size * 0.1], [200, 204, 208], PATTERN.metal);
    box([a - size * 0.42, a + size * 0.42, low + 0.05, low + size * 0.57, b - size * 0.1, b - size * 0.09], pick([[110, 170, 230], [230, 140, 150], [130, 200, 190]], random), PATTERN.screen, { extra: PLAIN_SCREEN });
  },
  watch: ({ box, round, random }, a, b, low, size) => {
    round([a, b, low, size * 0.2, size * 0.5], 'pole', WHITE);
    box([a - size * 0.06, a + size * 0.06, low + size * 0.5, low + size * 0.86, b + size * 0.2, b + size * 0.23], pick(PACKS, random));
    box([a - size * 0.13, a + size * 0.13, low + size * 0.56, low + size * 0.82, b + size * 0.22, b + size * 0.26], [140, 210, 190], PATTERN.screen, { extra: PLAIN_SCREEN });
  },
  headphones: ({ box, round, random }, a, b, low, size) => {
    const color = pick([WHITE, [46, 48, 54], [214, 120, 130], [110, 150, 190]], random);
    round([a, b, low, size * 0.05, size * 0.7], 'pole', STEEL, PATTERN.metal);
    box([a - size * 0.28, a + size * 0.28, low + size * 0.7, low + size * 0.77, b - 0.02, b + 0.02], color);
    for (const side of [-1, 1]) round([a + side * size * 0.28, b, low + size * 0.34, size * 0.1, size * 0.38], 'cushion', color);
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
const makeAisle = (names, color) => ({ size: { wide: 1.9, deep: 0.86, high: 1.45 }, place: 'middle', around: 1, build(maker) {
  const { box } = maker;
  box([-0.95, 0.95, 0, 0.14, -0.42, 0.42], shade(color, 0.7), PATTERN.plain, solid);
  box([-0.93, 0.93, 0.14, 1.4, -0.03, 0.03], shade(color, 0.9), PATTERN.plain, solid);
  box([-0.95, 0.95, 1.36, 1.45, -0.1, 0.1], color);
  for (const at of [0.14, 0.56, 0.98]) for (const side of [-1, 1]) {
    box([-0.93, 0.93, at, at + 0.03, Math.min(side * 0.03, side * 0.38), Math.max(side * 0.03, side * 0.38)], color);
    fillRow(maker, names, -0.88, 0.88, at + 0.03, side * 0.22, 0.24);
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

/** A cold cabinet with glass doors and light inside. @param {string[]} names @param {number} size @param {string} text on its top @param {number[]} color @returns {Piece} */
const makeFridge = (names, size, text, color) => ({ size: { wide: 1.7, deep: 0.72, high: 2.1 }, place: 'wall', build(maker) {
  const { box } = maker;
  box([0, 1.7, 0, 0.24, 0, 0.7], [70, 82, 94], PATTERN.metal, solid);
  box([0, 1.7, 0.24, 2.1, 0, 0.1], [198, 222, 232], PATTERN.screen, { solid: true, extra: PLAIN_SCREEN });
  for (const a of [0, 0.83, 1.65]) box([a, a + 0.05, 0.24, 2.1, 0.1, 0.7], [70, 82, 94], PATTERN.metal, solid);
  box([0, 1.7, 1.95, 2.1, 0.1, 0.71], color, PATTERN.sign, { extra: signOf(text) });
  for (const at of [0.26, 0.82, 1.38]) {
    box([0.05, 1.65, at, at + 0.02, 0.1, 0.62], STEEL, PATTERN.metal);
    fillRow(maker, names, 0.08, 1.62, at + 0.02, 0.38, size);
  }
  for (const a of [0.05, 0.88]) {
    box([a, a + 0.77, 0.26, 1.95, 0.67, 0.685], HOUSE.glass, PATTERN.glass, { solid: true, extra: 1 });
    box([a + 0.04, a + 0.07, 0.9, 1.3, 0.69, 0.72], STEEL, PATTERN.metal);
  }
} });

/** A long table to try things on. @param {string[]} names @param {number} size @returns {Piece} */
const makeTryTable = (names, size) => ({ size: { wide: 2.3, deep: 1, high: 0.95 }, place: 'middle', around: 0.9, build(maker) {
  const { box } = maker;
  box([-1.15, 1.15, 0.82, 0.88, -0.5, 0.5], [222, 190, 142], PATTERN.wood);
  for (const a of [-1.06, 0.96]) box([a, a + 0.1, 0, 0.82, -0.44, 0.44], [222, 190, 142], PATTERN.wood, solid);
  box([-0.96, 0.96, 0.3, 0.8, -0.05, 0.05], [210, 178, 130], PATTERN.wood, solid);
  const count = Math.floor(2.1 / size);
  for (let i = 0; i < count; i++) for (const b of [-0.28, 0.2]) GOODS[names[i % names.length]](maker, lerp(-1.05, 1.05, (i + 0.5) / count), b, 0.88, size * 0.86);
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
  fridge: makeFridge(['bottle', 'can'], 0.2, 'Ice Cold', [52, 118, 176]),
  newspapers: { size: { wide: 1, deep: 0.5, high: 1.3 }, place: 'corner', build({ box, random }) {
    for (let i = 0; i < 4; i++) {
      box([0, 1, 0.14 + i * 0.28, 0.2 + i * 0.28, 0, 0.46 - i * 0.1], HOUSE.wood, PATTERN.wood, { solid: i === 0 });
      for (let n = 0; n < 3; n++) box([0.06 + n * 0.32, 0.3 + n * 0.32, 0.2 + i * 0.28, 0.42 + i * 0.28, 0.32 - i * 0.1, 0.35 - i * 0.1], pick([linen, [226, 222, 210], ...cloths], random));
    }
  } },

  pearTill: makeTill([236, 236, 232], (maker) => addPear(maker, 0.55, 1.43, 0.3, 0.34, STEEL)),
  phoneTable: makeTryTable(['phone'], 0.42),
  laptopTable: makeTryTable(['laptop'], 0.56),
  tabletTable: makeTryTable(['tablet', 'watch'], 0.46),
  pearWall: { size: { wide: 2.4, deep: 0.12, high: 9 }, place: 'wall', build({ box }) { // the logo, with light behind it
    box([0, 2.4, 0.4, 2.7, 0, 0.04], [226, 232, 234], PATTERN.screen, { extra: PLAIN_SCREEN });
    box([0.35, 2.05, 0.7, 2.4, 0.04, 0.07], [62, 68, 78], PATTERN.logo, { extra: logoOf('tech', 0) });
  } },
  pearDesk: { size: { wide: 2, deep: 1.1, high: 1.5 }, place: 'wall', build({ box, random }) { // two big computers
    box([0, 2, 0.72, 0.78, 0, 0.8], WHITE);
    for (const a of [0.02, 1.9]) box([a, a + 0.08, 0, 0.72, 0.04, 0.74], [214, 214, 210], PATTERN.plain, solid);
    box([0.1, 1.9, 0.4, 0.7, 0.04, 0.08], [214, 214, 210], PATTERN.plain, solid);
    for (const a of [0.5, 1.5]) {
      box([a - 0.38, a + 0.38, 0.96, 1.46, 0.2, 0.24], [200, 204, 208], PATTERN.metal);
      box([a - 0.35, a + 0.35, 1.03, 1.43, 0.24, 0.25], pick([[120, 180, 236], [236, 150, 110], [150, 210, 160]], random), PATTERN.screen, { extra: PLAIN_SCREEN });
      box([a - 0.05, a + 0.05, 0.78, 0.97, 0.2, 0.24], [200, 204, 208], PATTERN.metal);
      box([a - 0.25, a + 0.2, 0.78, 0.795, 0.42, 0.56], [236, 236, 236]);
      box([a + 0.26, a + 0.32, 0.78, 0.8, 0.44, 0.54], [236, 236, 236]);
    }
  } },
  headphoneShelves: makeShelves(['headphones', 'watch'], 0.34, [[238, 238, 234]]),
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
  ropes: { size: { wide: 2, deep: 0.9, high: 1 }, place: 'middle', around: 0.8, build({ box, round }) {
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
  slush: { size: { wide: 1.3, deep: 0.62, high: 1.7 }, place: 'wall', build({ box, round, random }) { // ice in three colours, and cups
    box([0, 1.3, 0, 0.9, 0, 0.58], [216, 214, 206], PATTERN.plain, solid);
    box([-0.02, 1.32, 0.9, 0.94, 0, 0.62], [60, 64, 70]);
    [[206, 52, 62], [70, 130, 216], [96, 176, 84]].forEach((color, i) => {
      box([0.06 + i * 0.34, 0.36 + i * 0.34, 0.94, 1.1, 0.1, 0.48], STEEL, PATTERN.metal);
      box([0.08 + i * 0.34, 0.34 + i * 0.34, 1.1, 1.52, 0.12, 0.46], color, PATTERN.water);
      box([0.06 + i * 0.34, 0.36 + i * 0.34, 1.52, 1.58, 0.1, 0.48], STEEL, PATTERN.metal);
    });
    round([1.18, 0.3, 0.94, 0.06, 0.34], 'pole', pick(PACKS, random));
  } },
  hotDogs: { size: { wide: 2.2, deep: 0.66, high: 2.3 }, place: 'wall', build({ box, round }) { // the famous ones: on rollers, in buns, with two sauces, under a sign that nobody can miss
    box([0, 2.2, 0, 0.9, 0, 0.6], [208, 52, 46], PATTERN.plain, solid);
    box([0, 2.2, 0.56, 0.68, 0.6, 0.612], [232, 128, 44]);
    box([0, 2.2, 0.38, 0.5, 0.6, 0.612], [44, 138, 88]);
    box([-0.02, 2.22, 0.9, 0.95, 0, 0.64], WHITE);
    box([0.1, 1.3, 0.95, 1.02, 0.08, 0.56], STEEL, PATTERN.metal);
    for (let row = 0; row < 5; row++) {
      box([0.14, 1.26, 1.02, 1.05, 0.11 + row * 0.09, 0.14 + row * 0.09], [120, 126, 130], PATTERN.metal);
      for (let i = 0; i < 4; i++) box([0.17 + i * 0.28, 0.41 + i * 0.28, 1.04, 1.1, 0.1 + row * 0.09, 0.16 + row * 0.09], shade([186, 82, 50], 1 - ((i + row) % 3) * 0.08), PATTERN.plain, { flare: -0.008 });
    }
    box([0.08, 1.32, 1.36, 1.38, 0.06, 0.58], HOUSE.glass, PATTERN.glass, { extra: 1 });
    for (const a of [0.08, 1.3]) for (const b of [0.06, 0.55]) box([a, a + 0.02, 0.95, 1.36, b, b + 0.02], STEEL);
    for (let i = 0; i < 3; i++) { // ready to eat
      const a = 1.5 + i * 0.2;
      box([a - 0.07, a + 0.07, 0.95, 1.03, 0.1, 0.38], CRUST, PATTERN.bread, { flare: -0.01 });
      box([a - 0.025, a + 0.025, 1.01, 1.06, 0.07, 0.41], [186, 82, 50]);
      box([a - 0.008, a + 0.008, 1.06, 1.068, 0.1, 0.38], [244, 196, 60]);
    }
    for (const [a, color] of /** @type {[number, number[]][]} */ ([[1.52, [206, 46, 40]], [1.68, [240, 194, 56]]])) round([a, 0.5, 0.95, 0.045, 0.2], 'vase', color);
    box([0.1, 2.1, 1.72, 2.2, 0, 0.06], [244, 196, 60], PATTERN.sign, { extra: signOf('Hot Dogs', 'red') });
  } },
  coffee: { size: { wide: 1.1, deep: 0.6, high: 1.6 }, place: 'wall', build({ box, round }) {
    box([0, 1.1, 0, 0.9, 0, 0.56], [216, 214, 206], PATTERN.plain, solid);
    box([0.1, 0.62, 0.9, 1.5, 0.06, 0.44], [58, 60, 66], PATTERN.metal);
    box([0.16, 0.56, 1.2, 1.44, 0.44, 0.45], [236, 170, 90], PATTERN.screen, { extra: PLAIN_SCREEN });
    round([0.36, 0.36, 0.92, 0.06, 0.13], 'pot', WHITE);
    for (const a of [0.76, 0.94]) round([a, 0.24, 0.9, 0.06, 0.4], 'pole', a < 0.9 ? WHITE : [140, 84, 46]);
  } },

  meatCase: makeCase(['sausages', 'steak'], ['steak', 'drumstick'], [236, 236, 230], 0.36),
  meatFridge: makeFridge(['tray', 'sausages'], 0.38, 'Fresh Meat', [156, 44, 46]),
  chickenFridge: makeFridge(['drumstick', 'tray'], 0.38, 'Poultry', [196, 132, 46]),
  spiceShelves: makeShelves(['spice'], 0.3),
  sauceShelves: makeShelves(['bottle', 'jar', 'teaTin'], 0.24),
  spiceTable: { size: { wide: 1.9, deep: 1.1, high: 0.95 }, place: 'middle', around: 0.9, build(maker) { // heaps of spice, to buy along with the meat
    const { box } = maker;
    box([-0.95, 0.95, 0, 0.66, -0.55, 0.55], shade(HOUSE.wood, 0.9), PATTERN.wood, solid);
    box([-1, 1, 0.66, 0.72, -0.6, 0.6], shade(HOUSE.wood, 1.2), PATTERN.wood);
    for (const b of [-0.3, 0.28]) for (let i = 0; i < 4; i++) GOODS.spice(maker, -0.7 + i * 0.47, b, 0.72, 0.46);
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
  tasting: { size: { wide: 1.3, deep: 1.3, high: 1.05 }, place: 'middle', around: 0.7, build(maker) { // a barrel as a table, with cups of beer and straws, as people drank it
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
  vending: { size: { wide: 1, deep: 0.82, high: 2 }, place: 'wall', build(maker) { // drinks and snacks behind glass
    const { box, random } = maker;
    const color = pick([[196, 48, 52], [44, 96, 168], [52, 138, 92]], random);
    box([0, 1, 0, 2, 0, 0.74], color, PATTERN.plain, solid);
    box([0.07, 0.72, 0.62, 1.86, 0.74, 0.75], [206, 228, 236], PATTERN.screen, { extra: PLAIN_SCREEN });
    for (const at of [0.66, 0.96, 1.26, 1.56]) {
      box([0.08, 0.71, at - 0.02, at, 0.74, 0.8], STEEL, PATTERN.metal);
      fillRow(maker, ['can', 'pack', 'bottle'], 0.09, 0.7, at, 0.775, 0.15);
    }
    box([0.06, 0.73, 0.61, 1.87, 0.8, 0.81], HOUSE.glass, PATTERN.glass, { extra: 1 });
    box([0.79, 0.93, 1.1, 1.5, 0.74, 0.76], [40, 42, 48]);
    box([0.81, 0.91, 1.34, 1.46, 0.76, 0.765], [126, 220, 150], PATTERN.screen, { extra: PLAIN_SCREEN });
    box([0.1, 0.7, 0.2, 0.42, 0.74, 0.755], [34, 34, 40]);
  } },
  claw: { size: { wide: 1.1, deep: 1.1, high: 2.1 }, place: 'wall', build({ box, round, random }) { // toys that nobody ever wins
    box([0, 1.1, 0, 0.8, 0, 1], [226, 92, 138], PATTERN.plain, solid);
    box([0, 1.1, 1.85, 2.1, 0, 1], [226, 92, 138], PATTERN.plain, solid);
    box([0.05, 1.05, 1.88, 2.07, 1, 1.02], [60, 36, 84], PATTERN.sign, { extra: signOf('Claw', 'neon') });
    for (const a of [0, 1.05]) for (const b of [0, 0.95]) box([a, a + 0.05, 0.8, 1.85, b, b + 0.05], [246, 214, 90], PATTERN.metal);
    box([0.05, 1.05, 0.8, 1.84, 0.01, 0.03], [196, 222, 236], PATTERN.screen, { extra: PLAIN_SCREEN });
    for (let i = 0; i < 16; i++) round([0.16 + (i % 4) * 0.25 + (random() - 0.5) * 0.06, 0.16 + Math.floor(i / 4) * 0.22, 0.8 + random() * 0.07, 0.11, 0.2], 'ball', pick(PACKS, random));
    for (const [a, b] of [[0.3, 0.8], [0.72, 0.56]]) for (const side of [-1, 1]) round([a + side * 0.07, b, 1.02, 0.035, 0.08], 'ball', [120, 82, 56]);
    box([0.5, 0.52, 1.5, 1.85, 0.5, 0.52], STEEL, PATTERN.metal); // the claw
    round([0.51, 0.51, 1.42, 0.08, 0.1], 'dome', STEEL, PATTERN.metal);
    for (const side of [-1, 1]) box([0.51 + side * 0.09 - 0.012, 0.51 + side * 0.09 + 0.012, 1.26, 1.44, 0.5, 0.52], STEEL, PATTERN.metal);
    for (const box1 of [[0.02, 1.08, 0.82, 1.84, 0.97, 0.98], [0.01, 0.02, 0.82, 1.84, 0.05, 0.95], [1.08, 1.09, 0.82, 1.84, 0.05, 0.95]]) box(box1, HOUSE.glass, PATTERN.glass, { extra: 1 });
    round([0.3, 1.04, 0.72, 0.03, 0.14], 'pole', STEEL, PATTERN.metal);
    round([0.3, 1.04, 0.84, 0.05, 0.09], 'ball', [224, 62, 46]);
    box([0.66, 1, 0.16, 0.48, 1, 1.01], [34, 34, 40]);
  } },
  airHockey: { size: { wide: 2.2, deep: 1.2, high: 0.9 }, place: 'middle', around: 0.9, build({ box, round }) {
    box([-1, 1, 0, 0.66, -0.5, 0.5], [44, 52, 96], PATTERN.plain, solid);
    box([-1.1, 1.1, 0.66, 0.8, -0.6, 0.6], [214, 60, 84], PATTERN.plain, solid);
    box([-1.02, 1.02, 0.8, 0.81, -0.52, 0.52], [226, 240, 246], PATTERN.screen, { extra: PLAIN_SCREEN });
    for (const a of [-0.01, -0.6, 0.58]) box([a, a + 0.02, 0.81, 0.814, -0.52, 0.52], [206, 52, 62]);
    for (const [a, b, color] of /** @type {[number, number, number[]][]} */ ([[-0.7, 0.1, [206, 52, 62]], [0.72, -0.12, [56, 104, 176]]])) {
      round([a, b, 0.81, 0.08, 0.03], 'pole', color);
      round([a, b, 0.84, 0.03, 0.07], 'pole', color);
    }
    round([0.1, 0.2, 0.81, 0.045, 0.015], 'pole', [240, 200, 60]);
  } },
  changer: { size: { wide: 0.6, deep: 0.5, high: 1.7 }, place: 'corner', build({ box }) {
    box([0, 0.6, 0, 1.6, 0, 0.44], [214, 172, 84], PATTERN.metal, solid);
    box([0.06, 0.54, 1.2, 1.5, 0.44, 0.45], [40, 30, 60], PATTERN.sign, { extra: signOf('Coins', 'neon') });
    box([0.18, 0.42, 0.7, 0.84, 0.44, 0.46], [34, 34, 40]);
  } },
  brokenMachine: { size: { wide: 0.9, deep: 1, high: 1.95 }, place: 'wall', build({ box, random }) { // dark, dusty and with a note on it
    const color = shade(pick([[188, 52, 60], [46, 104, 150], [64, 130, 78], [150, 110, 60]], random), 0.62);
    box([0, 0.86, 0, 0.92, 0, 0.78], color, PATTERN.plain, solid);
    box([0, 0.86, 0.92, 1.95, 0, 0.5], shade(color, 0.85), PATTERN.plain, solid);
    for (const a of [0, 0.82]) box([a, a + 0.04, 0.86, 1.95, 0, 0.74], shade(color, 1.15));
    box([0.04, 0.82, 0.86, 0.96, 0.46, 0.84], [46, 46, 54]);
    box([0.12, 0.74, 1.09, 1.57, 0.5, 0.52], [26, 28, 34]);
    if (random() < 0.5) box([0.3, 0.33, 1.1, 1.56, 0.52, 0.524], [90, 96, 104]); // a crack
    box([0.1, 0.76, 1.2, 1.44, 0.53, 0.54], [244, 232, 190], PATTERN.sign, { extra: signOf('Out of order', 'red') });
  } },
  parts: { size: { wide: 1.3, deep: 0.5, high: 1 }, place: 'corner', build({ box, round, random }) { // boxes of spare parts, with cables and joysticks
    for (const [a, low, size] of [[0.3, 0, 0.3], [0.94, 0, 0.32], [0.5, 0.42, 0.26]]) box([a - size, a + size, low, low + 0.42, 0.02, 0.48], pick(CITY.cardboard, random), PATTERN.plain, { solid: !low });
    for (const a of [0.84, 1.02]) {
      round([a, 0.25, 0.42, 0.02, 0.14], 'pole', STEEL, PATTERN.metal);
      round([a, 0.25, 0.54, 0.04, 0.07], 'ball', [224, 62, 46]);
    }
  } },

  teaBar: { size: { wide: 2.8, deep: 1.5, high: 1.5 }, place: 'wall', build(maker) { // a counter with a brass urn, glasses, and cakes on a stand
    const { box, round } = maker;
    box([0, 2.8, 0, 0.98, 0.9, 1.4], [70, 104, 92], PATTERN.plain, solid);
    for (let i = 0; i < 7; i++) box([0.1 + i * 0.38, 0.38 + i * 0.38, 0.16, 0.84, 1.4, 1.415], i % 2 ? [214, 178, 96] : [232, 222, 196], PATTERN.tiles);
    box([-0.04, 2.84, 0.98, 1.04, 0.84, 1.46], [120, 74, 46], PATTERN.wood);
    round([0.5, 1.12, 1.04, 0.13, 0.08], 'pole', HOUSE.gold, PATTERN.metal);
    round([0.5, 1.12, 1.1, 0.19, 0.36], 'jar', HOUSE.gold, PATTERN.metal);
    round([0.5, 1.12, 1.44, 0.07, 0.14], 'vase', HOUSE.gold, PATTERN.metal);
    box([0.48, 0.52, 1.18, 1.22, 1.28, 1.36], HOUSE.gold, PATTERN.metal);
    for (let i = 0; i < 5; i++) GOODS.teaGlass(maker, 0.9 + i * 0.17, 1.24, 1.04, 0.16);
    round([2.1, 1.14, 1.04, 0.24, 0.05], 'papyrus', WHITE);
    for (const [a, b] of [[2, 1.1], [2.2, 1.1], [2.1, 1.24]]) GOODS.cake(maker, a, b, 1.09, 0.2);
    box([2.44, 2.72, 1.04, 1.24, 1, 1.24], [62, 64, 72]);
  } },
  teaMenu: { size: { wide: 2, deep: 0.08, high: 9 }, place: 'wall', build({ box }) {
    box([0, 2, 1.1, 2.6, 0, 0.05], [44, 50, 48]);
    ['Mint tea', 'Karkade', 'Black tea', 'Baklava'].forEach((text, i) => box([0.08, 1.92, 2.22 - i * 0.34, 2.52 - i * 0.34, 0.05, 0.06], [44, 50, 48], PATTERN.sign, { extra: signOf(text, i % 2 ? 'gold' : 'cream') }));
  } },
  cafeTable: { size: { wide: 1.7, deep: 1.7, high: 0.8 }, place: 'middle', around: 0.3, build(maker) { // a round brass table with glasses of tea and three stools
    const { round, random } = maker;
    const cloth = pick(cloths, random);
    round([0, 0, 0, 0.06, 0.66], 'pole', [70, 60, 54], PATTERN.metal, solid);
    round([0, 0, 0, 0.26, 0.05], 'dome', [70, 60, 54], PATTERN.metal);
    round([0, 0, 0.66, 0.42, 0.04], 'plate', HOUSE.gold, PATTERN.metal);
    for (let i = 0; i < 3; i++) {
      const turn = i * 2.1 + random() * 0.5;
      const [a, b] = [Math.cos(turn), Math.sin(turn)];
      round([a * 0.66, b * 0.66, 0, 0.16, 0.42], 'papyrus', shade(HOUSE.wood, 0.9), PATTERN.wood);
      round([a * 0.66, b * 0.66, 0.42, 0.19, 0.08], 'cushion', cloth);
      GOODS.teaGlass(maker, a * 0.25, b * 0.25, 0.7, 0.16);
    }
    round([0, 0, 0.7, 0.06, 0.14], 'vase', HOUSE.gold, PATTERN.metal);
  } },
  cushionCorner: { size: { wide: 2.6, deep: 1.5, high: 0.8 }, place: 'corner', build(maker) { // a low bench with cushions and a tray
    const { box, round, random } = maker;
    box([0, 2.6, 0, 0.28, 0, 0.72], [150, 98, 58], PATTERN.wood, solid);
    box([0.02, 2.58, 0.28, 0.4, 0.02, 0.7], pick(cloths, random), PATTERN.rug);
    for (let i = 0; i < 5; i++) box([0.06 + i * 0.5, 0.5 + i * 0.5, 0.4, 0.78, 0.02, 0.2], i % 2 ? pick(cloths, random) : linen, PATTERN.plain, { flare: -0.03 });
    round([1.3, 1.12, 0, 0.14, 0.32], 'papyrus', HOUSE.wood, PATTERN.wood);
    round([1.3, 1.12, 0.32, 0.34, 0.04], 'plate', HOUSE.gold, PATTERN.metal);
    for (const a of [1.18, 1.42]) GOODS.teaGlass(maker, a, 1.12, 0.36, 0.16);
  } },
  teaShelves: makeShelves(['teaTin', 'teaTin', 'jar'], 0.26, [[120, 74, 46]]),
  crates: { size: { wide: 1.4, deep: 0.6, high: 1.3 }, place: 'corner', build({ box, random }) { // what every stock room has
    for (const [a, low] of [[0.34, 0], [1.02, 0], [0.62, 0.5]]) {
      const color = pick(CITY.cardboard, random);
      box([a - 0.32, a + 0.32, low, low + 0.5, 0.02, 0.56], color, PATTERN.plain, { solid: !low });
      box([a - 0.03, a + 0.03, low + 0.2, low + 0.504, 0.015, 0.565], shade(color, 1.2));
    }
  } },
  metalShelves: makeShelves(['pack', 'can'], 0.3, [[128, 134, 138]]),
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
  logoWall: { size: { wide: 1.3, deep: 0.06, high: 9 }, place: 'wall', build: () => {} }, // drawn by hangLogo, because it depends on the store
  atm: { size: { wide: 0.8, deep: 0.5, high: 1.7 }, place: 'wall', build({ box }) {
    box([0, 0.8, 0, 1.6, 0, 0.44], [58, 76, 112], PATTERN.metal, solid);
    box([0.16, 0.64, 1.02, 1.36, 0.44, 0.45], [126, 200, 230], PATTERN.screen, { extra: PLAIN_SCREEN });
    box([0.12, 0.68, 0.86, 0.92, 0.44, 0.56], STEEL, PATTERN.metal);
    box([0.08, 0.72, 1.42, 1.58, 0.44, 0.46], HOUSE.gold, PATTERN.sign, { extra: signOf('ATM', 'dark') });
  } },
  bin: { size: { wide: 0.4, deep: 0.4, high: 0.7 }, place: 'corner', build: ({ round }) => round([0.2, 0.2, 0, 0.17, 0.6], 'pot', pot, PATTERN.metal, solid) },
};

/** What a store holds, the most important first; *n = up to so many of them. shop: its one big room. stock: the small one behind it. @type {Record<Store, { shop: string[], stock: string[] }>} */
export const STORE_SETS = {
  bakery: { shop: ['breadCase|till|smallTill', 'bigOven', 'breadShelves*4', 'baskets*2', 'logoWall', 'flowers*2'], stock: ['sacks*3', 'crates*2', 'metalShelves'] },
  convenience: { shop: ['till|smallTill', 'fridge*3', 'packShelves*4', 'aisle*6', 'newspapers', 'logoWall', 'bin'], stock: ['crates*3', 'metalShelves*3'] },
  corner: { shop: ['till|smallTill', 'goods*2', 'fridge*2', 'packShelves*3', 'aisle*4', 'newspapers', 'logoWall', 'baskets'], stock: ['crates*3', 'sacks', 'metalShelves*2'] },
  tech: { shop: ['pearTill|smallTill', 'pearWall', 'phoneTable', 'laptopTable', 'tabletTable', 'phoneTable', 'laptopTable', 'pearDesk*2', 'headphoneShelves*2', 'phoneShelves', 'flowers*2'], stock: ['crates*3', 'metalShelves*3'] },
  bank: { shop: ['teller|till|smallTill', 'atm*2', 'ropes', 'logoWall', 'bench*3', 'flowers*3'], stock: ['vault', 'goldShelves*3'] },
  eleven: { shop: ['elevenTill|smallTill', 'hotDogs', 'slush', 'coffee', 'fridge*4', 'aisle*6', 'packShelves*3', 'newspapers', 'logoWall', 'bin'], stock: ['crates*3', 'metalShelves*3'] },
  butcher: { shop: ['meatCase|till|smallTill', 'meatFridge*3', 'chickenFridge*2', 'spiceShelves*2', 'sauceShelves*2', 'spiceTable', 'aisle', 'logoWall', 'baskets'], stock: ['meatFridge*2', 'crates*2'] },
  liquor: { shop: ['till|smallTill', 'beerShelves*5', 'fridge*2', 'barrels*2', 'tasting*2', 'logoWall'], stock: ['barrels*2', 'crates*2', 'jars'] },
  arcade: { shop: ['prizes|smallTill', 'claw*2', 'vending*2', 'pongMachine', 'scarabMachine', 'crocMachine', 'pongMachine', 'scarabMachine', 'crocMachine', 'changer', 'pongMachine', 'scarabMachine', 'crocMachine', 'airHockey*2', 'logoWall', 'bin*2'], stock: ['brokenMachine*6', 'parts*2'] },
  cafe: { shop: ['teaBar|till|smallTill', 'teaMenu', 'cushionCorner*2', 'teaShelves*2', 'cafeTable*6', 'logoWall', 'flowers*3'], stock: ['sacks*2', 'crates*2', 'metalShelves'] },
};

/** The floor of each store, if it has one of its own. @type {Partial<Record<Store, { color: number[], pattern: 'tiles' | 'wood' }>>} */
export const STORE_FLOORS = {
  convenience: { color: [150, 166, 160], pattern: 'tiles' }, tech: { color: [150, 160, 168], pattern: 'tiles' }, bank: { color: [92, 104, 126], pattern: 'tiles' }, eleven: { color: [158, 168, 166], pattern: 'tiles' },
  butcher: { color: [150, 168, 172], pattern: 'tiles' }, liquor: { color: [112, 74, 50], pattern: 'wood' }, arcade: { color: [50, 42, 74], pattern: 'tiles' }, cafe: { color: [120, 82, 56], pattern: 'wood' },
};

// ============================================================================
// OUTSIDE
// ============================================================================

/** board: colour of the sign. cloth: of the awning; without one there is none. stripes: across the whole front. @type {Record<Store, { board: number[], ink: import('./signs.js').Ink, cloth?: number[], stripes?: number[][] }>} */
const LOOKS = {
  bakery: { board: [134, 74, 40], ink: 'cream', cloth: [206, 132, 62] },
  convenience: { board: [44, 110, 92], ink: 'cream', cloth: [60, 134, 110] },
  corner: { board: [172, 54, 46], ink: 'cream', cloth: [188, 62, 52] },
  tech: { board: [56, 60, 70], ink: 'cream' },
  bank: { board: [40, 58, 98], ink: 'gold' },
  eleven: { board: [244, 242, 232], ink: 'red', stripes: [[226, 104, 44], [44, 138, 88], [208, 52, 46]] },
  butcher: { board: [150, 38, 44], ink: 'cream', cloth: [178, 52, 52] },
  liquor: { board: [62, 46, 74], ink: 'gold', cloth: [104, 66, 110] },
  arcade: { board: [34, 24, 58], ink: 'neon' },
  cafe: { board: [38, 84, 72], ink: 'gold', cloth: [56, 116, 98] },
};

/** Which of its three logos a store has. @param {import('./housePlan.js').Plan} plan */
const logoFor = ({ store, seed }) => (store ? logoOf(store, Math.abs(seed) % 97) : 0);

/** The logo, big on a wall inside. @param {Maker} maker @param {Store} store @param {number} seed of its plot */
export function hangLogo({ box }, store, seed) {
  box([0, 1.3, 1.2, 2.5, 0, 0.03], shade(LOOKS[store].board, 1.1));
  box([0.1, 1.2, 1.3, 2.4, 0.03, 0.05], shade(LOOKS[store].board, 1.1), PATTERN.logo, { extra: logoOf(store, Math.abs(seed) % 97) });
}

/** What each store puts on the sidewalk, close to its wall: a runs along it, b away from it. @type {Partial<Record<Store, (maker: Maker, from: number, to: number) => void>>} */
const OUTSIDE_THINGS = {
  bakery: ({ round, random }, from) => { for (const a of [0.3, 0.8]) { round([from + a, 0.3, 0, 0.22, 0.4], 'basket', pick(woods, random), PATTERN.reed, solid); round([from + a, 0.3, 0.32, 0.19, 0.18], 'dome', CRUST, PATTERN.bread); } },
  corner: (maker, from) => layOutCrates(maker, from),
  convenience: (maker, from) => layOutCrates(maker, from),
  butcher: (maker, from) => { for (const a of [0.3, 0.75]) GOODS.spice(maker, from + a, 0.3, 0, 0.5); },
  liquor: ({ round, random }, from) => { for (const a of [0.3, 0.9]) round([from + a, 0.34, 0, 0.28, 0.72], 'cushion', pick(woods, random), PATTERN.wood, solid); },
  cafe: (maker, from, to) => { // small tables in the sun
    for (let a = from + 0.7; a < to - 0.5; a += 1.7) {
      maker.round([a, 0.72, 0, 0.04, 0.68], 'pole', [70, 60, 54], PATTERN.metal, solid);
      maker.round([a, 0.72, 0.68, 0.3, 0.035], 'plate', HOUSE.gold, PATTERN.metal);
      for (const side of [-1, 1]) {
        GOODS.teaGlass(maker, a + side * 0.12, 0.72, 0.715, 0.14);
        maker.round([a + side * 0.55, 0.72, 0, 0.14, 0.42], 'papyrus', shade(HOUSE.wood, 0.9), PATTERN.wood);
        maker.round([a + side * 0.55, 0.72, 0.42, 0.17, 0.07], 'cushion', [168, 54, 48]);
      }
    }
  },
};
/** Crates of fruit on a slope. @param {Maker} maker @param {number} from */
function layOutCrates({ box, round, random }, from) {
  for (let i = 0; i < 3; i++) {
    const [a, color] = [from + 0.1 + i * 0.52, pick(HOUSE.goods, random)];
    box([a, a + 0.48, 0, 0.5, 0.06, 0.52], shade(HOUSE.wood, 0.8), PATTERN.wood, solid);
    box([a, a + 0.48, 0.5, 0.62, 0.06, 0.54], HOUSE.wood, PATTERN.wood, { flare: 0.015 });
    for (let n = 0; n < 9; n++) round([a + 0.1 + (n % 3) * 0.14, 0.15 + Math.floor(n / 3) * 0.14, 0.56, 0.065, 0.11], 'ball', shade(color, lerp(0.88, 1.1, random())));
  }
}

/** Signs, logos, awnings and what stands on the sidewalk. @param {import('./blocks.js').Pile} pile @param {import('./housePlan.js').Plan} plan @param {number} detail 0 = from nearby @param {Random} random */
export function dressStore(pile, plan, detail, random) {
  const { walls, rooms, store, ground, stairs, kind, back, front, xs } = plan;
  if (!store) return;
  const { board, ink, cloth, stripes } = LOOKS[store];
  const name = nameStore(store, random);
  const logo = logoFor(plan);
  const fronts = walls.filter(({ inner, outer, floor, openings }) => !floor && outer < 0 && rooms[inner].type === 'store' && openings.some(({ kind: sort }) => sort === 'shop'));
  // One long sign over each side that looks at a street, with the logo at its start.
  for (const side of new Set(fronts.map((wall) => wall.side))) {
    const own = fronts.filter((wall) => wall.side === side);
    const [from, to] = [Math.min(...own.map((wall) => wall.from)), Math.max(...own.map((wall) => wall.to))];
    const [low, high] = [ground + 2.5, ground + 3.34];
    const tall = high - low;
    const wide = Math.min(to - from - 0.5 - tall, name.length * 0.46 + 0.5);
    const start = lerp(from + 0.2, to - wide - tall - 0.2, random());
    // The sign starts on the left for whoever looks at it.
    const isFlipped = (own[0].along === 'x') !== own[0].sign > 0;
    const [logoAt, textAt] = isFlipped ? [start + wide, start] : [start, start + tall];
    pile.add(onFace(own[0], logoAt, logoAt + tall, low, high, 0.03, 0.15), board, PATTERN.logo, { extra: logo });
    pile.add(onFace(own[0], textAt, textAt + wide, low, high, 0.03, 0.13), board, PATTERN.sign, { extra: signOf(name, ink) });
    if (stripes) stripes.forEach((color, i) => pile.add(onFace(own[0], from, to, ground + 2.46 - (i + 1) * 0.1, ground + 2.46 - i * 0.1, 0, 0.03), color));
    if (detail) continue;
    // Small lamps along its top, and a string of bulbs below it.
    for (let at = start + 0.4; at < start + wide + tall; at += 1.3) {
      const spot = spotOnFace(own[0], at, 0.34);
      pile.add(onFace(own[0], at - 0.015, at + 0.015, high + 0.08, high + 0.11, 0, 0.36), CITY.iron, PATTERN.metal);
      pile.round(spot.x, high + 0.02, spot.z, 0.06, 0.08, 'lampshade', HOUSE.gold, PATTERN.metal);
      pile.round(spot.x, high - 0.03, spot.z, 0.04, 0.07, 'ball', INTERIOR.lamp, PATTERN.glow);
    }
  }
  for (const wall of fronts) for (const { kind: sort, from, to, high } of wall.openings) {
    if (sort !== 'shop') continue;
    if (cloth) addAwning(pile, wall, from - 0.1, to + 0.1, wall.low + high + 0.48, 1, cloth);
    // The logo again, as a sticker on the glass.
    if (!detail) pile.add(onFace(wall, to - 0.62, to - 0.14, wall.low + high - 0.58, wall.low + high - 0.1, -0.13, -0.12), board, PATTERN.logo, { extra: logo });
  }
  if (!stairs) addRoofThings(pile, { x0: xs[0], x1: xs[xs.length - 1], z0: back, z1: front }, ground + HOUSE.storey + HOUSE.slab, kind.parapet, logo, board, detail, random);
  const main = fronts.find(({ openings }) => openings.some(({ kind: sort }) => sort === 'door'));
  const door = main?.openings.find(({ kind: sort }) => sort === 'door');
  if (!main || !door) return;
  // A round sign on an arm, for whoever walks along the sidewalk.
  const at = (main.openings.find(({ kind: sort }) => sort === 'shop')?.from ?? 0) < door.from ? door.to + 0.16 : door.from - 0.16;
  const y = ground + 2.12;
  pile.add(onFace(main, at - 0.025, at + 0.025, y, y + 0.72, 0.16, 0.88), board, PATTERN.logo, { extra: logo });
  pile.add(onFace(main, at - 0.02, at + 0.02, y + 0.76, y + 0.8, 0, 0.94), CITY.iron, PATTERN.metal);
  if (detail) return;
  pile.add(onFace(main, door.from - 0.2, door.to + 0.2, HOUSE.kerb, HOUSE.kerb + 0.09, 0, 0.42), stone);
  // What stands outside goes to the end of the shop that is further from the door.
  const [from, to] = [Math.min(...fronts.filter(({ side }) => side === main.side).map((wall) => wall.from)), Math.max(...fronts.filter(({ side }) => side === main.side).map((wall) => wall.to))];
  const isLeft = door.from - from > to - door.to;
  const [free0, free1] = isLeft ? [from + 0.3, door.from - 0.5] : [door.to + 0.5, to - 0.3];
  const toSpot = (/** @type {number} */ a, /** @type {number} */ b) => spotOnFace(main, a, b);
  OUTSIDE_THINGS[store]?.({
    random, flowers: () => {},
    box: ([a0, a1, bottom, top, b0, b1], ...rest) => pile.add(onFace(main, a0, a1, HOUSE.kerb + bottom, HOUSE.kerb + top, b0, b1), ...rest),
    round: ([a, b, bottom, radius, tall], ...rest) => pile.round(toSpot(a, b).x, HOUSE.kerb + bottom, toSpot(a, b).z, radius, tall, ...rest),
    oval: ([a0, a1, bottom, top, b0, b1], ...rest) => pile.oval(onFace(main, a0, a1, HOUSE.kerb + bottom, HOUSE.kerb + top, b0, b1), ...rest),
  }, free0, free1);
  const plants = toSpot(isLeft ? door.to + 0.34 : door.from - 0.34, 0.34);
  addFlowers(pile, plants.x, HOUSE.kerb, plants.z, 1.3, random);
}

/** What stands on a roof that nobody lives under: machines that cool, a tank, pipes, and a board with the logo. Nobody gets up there.
 * @param {import('./blocks.js').Pile} pile @param {import('./blocks.js').Rect} area @param {number} y @param {number} parapet @param {number} logo @param {number[]} board @param {number} detail @param {Random} random */
function addRoofThings(pile, { x0, x1, z0, z1 }, y, parapet, logo, board, detail, random) {
  const gray = [176, 180, 178];
  for (let i = 0; i < 2 + Math.floor(random() * 2); i++) {
    const [x, z] = [lerp(x0 + 1.4, x1 - 1.4, (i + 0.5) / 3), lerp(z0 + 1.2, z0 + 3, random())];
    pile.add([x - 0.6, x + 0.6, y, y + 0.85, z - 0.4, z + 0.4], gray, PATTERN.metal);
    if (!detail) {
      pile.round(x, y + 0.85, z, 0.32, 0.05, 'pole', [70, 74, 78], PATTERN.metal);
      for (let n = 0; n < 4; n++) pile.add([x - 0.5, x + 0.5, y + 0.16 + n * 0.16, y + 0.2 + n * 0.16, z + 0.4, z + 0.415], shade(gray, 0.6));
    }
  }
  const [tankX, tankZ] = [x1 - 1.2, z0 + 1.6];
  for (const [offX, offZ] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) pile.add([tankX + offX - 0.04, tankX + offX + 0.04, y, y + 0.6, tankZ + offZ - 0.04, tankZ + offZ + 0.04], CITY.iron, PATTERN.metal);
  pile.round(tankX, y + 0.6, tankZ, 0.6, 1.1, 'pole', [206, 160, 110], PATTERN.metal);
  pile.round(tankX, y + 1.7, tankZ, 0.62, 0.24, 'dome', [190, 146, 98], PATTERN.metal);
  // The board stands right behind the wall of the roof, and can be seen from down the street.
  const [middle, size, low] = [lerp(x0 + 1.6, x1 - 1.6, random()), 0.95, y + parapet + 0.5];
  for (const side of [-0.7, 0.7]) pile.add([middle + side - 0.05, middle + side + 0.05, y, low + 0.3, z1 - 0.62, z1 - 0.52], CITY.iron, PATTERN.metal);
  pile.add([middle - size, middle + size, low, low + size * 2, z1 - 0.66, z1 - 0.48], board, PATTERN.logo, { extra: logo });
}
