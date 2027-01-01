// Furniture: every single thing that can stand in a room or on a street, made by hand from cubes and round shapes. rooms.js decides which of them a room gets, and where.
import { onFace, pick, PATTERN, shade, spotOnFace } from './blocks.js';
import { HOUSE, INTERIOR, YARD } from './config.js';
import { lerp } from './shorthands.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Face} Face */
/** @typedef {import('./blocks.js').Options} Options */
/** @typedef {keyof typeof import('./blocks.js').PROFILES} Profile */
/** @typedef {() => number} Random */
/** Adds parts to a thing. Against a wall: a runs along it from the thing's left end, and b away from it. On the floor: a and b go out from its middle. Heights go up from the floor.
 * box: a0, a1, low, high, b0, b1. round: a, b, low, radius, high. oval: something round in a box like that of `box`. flowers: in a pot, at a and b.
 * @typedef {{ box: (box: number[], color: number[], pattern?: number, options?: Options) => void, round: (spot: number[], profile: Profile, color: number[], pattern?: number, options?: Options) => void, oval: (box: number[], profile: Profile, color: number[], pattern?: number, options?: Options) => void, flowers: (a: number, b: number, low: number, size: number) => void, random: Random }} Maker */
/** size: how much room it takes, and how high it is. place: where it likes to stand. isFlat: people walk over it, so it may lie in their way. around: metres that stay free around it. fits: for walls only: narrower versions, if the first does not fit.
 * @typedef {{ size: { wide: number, deep: number, high: number }, place: 'corner' | 'wall' | 'middle', isFlat?: boolean, around?: number, build: (maker: Maker, wide: number) => void }} Piece */

const { woods, jars, cloths, linen, stone, clay, water, ember, pot, leaf, blossoms } = INTERIOR;
const solid = { solid: true };

// ============================================================================
// SMALL THINGS
// ============================================================================

/** A plant in a pot, with a few blossoms. @param {Pile} pile @param {number} x @param {number} y @param {number} z @param {number} size 1 = stands on the floor @param {Random} random */
export function addFlowers(pile, x, y, z, size, random) {
  const [own, blossom] = [pick(jars, random), pick(blossoms, random)];
  pile.round(x, y, z, 0.17 * size, 0.28 * size, 'pot', own);
  pile.round(x, y + 0.24 * size, z, 0.19 * size, 0.05 * size, 'pole', shade(own, 1.12));
  pile.round(x, y + 0.28 * size, z, 0.15 * size, 0.24 * size, 'ball', leaf, PATTERN.leaves);
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.7 + random();
    const [outX, outZ, tall] = [Math.cos(angle) * 0.1 * size, Math.sin(angle) * 0.1 * size, lerp(0.46, 0.72, random()) * size];
    const thin = 0.011 * size;
    pile.add([x + outX - thin, x + outX + thin, y + 0.4 * size, y + tall, z + outZ - thin, z + outZ + thin], leaf);
    pile.blossom(x + outX, y + tall, z + outZ, 0.105 * size, blossom);
  }
}

/** A fish that lies along x, or hangs by its tail. @param {Pile} pile @param {number} x its middle @param {number} y its lowest part @param {number} z @param {number} size its length @param {Random} random @param {boolean} [hangs] */
export function addFish(pile, x, y, z, size, random, hangs = false) {
  const color = shade(pick([[156, 176, 188], [206, 146, 116], [128, 152, 132], [188, 186, 160]], random), lerp(0.92, 1.08, random()));
  const [half, fat] = [size * 0.36, size * 0.17];
  if (hangs) {
    pile.oval([x - fat, x + fat, y, y + half * 2, z - fat * 0.5, z + fat * 0.5], 'ball', color, PATTERN.scales);
    pile.taper([x - fat * 0.3, x + fat * 0.3, y + half * 1.85, y + size, z - 0.01, z + 0.01], -fat * 0.7, 0, shade(color, 0.8));
    return;
  }
  pile.oval([x - half, x + half, y, y + fat * 1.1, z - fat, z + fat], 'cushion', color, PATTERN.scales);
  pile.add([x + half * 0.85, x + size * 0.58, y + fat * 0.3, y + fat * 0.55, z - fat * 0.8, z + fat * 0.8], shade(color, 0.78));
  pile.add([x - half * 0.72, x - half * 0.58, y + fat * 0.9, y + fat * 1.14, z - fat * 0.35, z - fat * 0.1], [250, 248, 240]);
  pile.add([x - half * 0.68, x - half * 0.62, y + fat * 1.1, y + fat * 1.17, z - fat * 0.28, z - fat * 0.17], HOUSE.dark);
}

/** Cloth on two sticks that slopes down over a door or window. @param {Pile} pile @param {Face} face @param {number} from @param {number} to @param {number} high @param {number} deep @param {number[]} color */
export function addAwning(pile, face, from, to, high, deep, color) {
  // A sloping block falls towards +z, or +x beside a wall that runs along z; on the other sides of a house it has to fall the other way.
  pile.add(onFace(face, from, to, high - 0.32, high - 0.28, 0, deep), color, PATTERN.cloth, { lean: 0.36 * face.sign, extra: face.along === 'x' ? 1 : 2 });
  pile.add(onFace(face, from, to, high - 0.68, high - 0.46, deep - 0.02, deep), color, PATTERN.cloth, { extra: face.along === 'x' ? 1 : 2 });
  for (const at of [from + 0.05, to - 0.05]) {
    const { x, z } = spotOnFace(face, at, deep - 0.06);
    pile.round(x, high - 0.52, z, 0.028, 0.08, 'pole', HOUSE.wood);
    pile.add(onFace(face, at - 0.018, at + 0.018, high - 0.72, high - 0.68, 0, deep - 0.04), HOUSE.wood);
  }
}

/** What is on a table: flatbread on square plates, bowls of food, a jug with cups. @param {Maker} maker @param {number} top @param {number} halfA @param {number} halfB */
function layTable({ box, round, flowers, random }, top, halfA, halfB) {
  for (const [a, b] of [[-0.55, -0.45], [0.5, 0.5]]) {
    const [x, z] = [a * halfA, b * halfB];
    box([x - 0.13, x + 0.13, top, top + 0.015, z - 0.13, z + 0.13], shade(linen, 1.05));
    box([x - 0.1, x + 0.1, top + 0.015, top + 0.032, z - 0.1, z + 0.1], [222, 184, 124], PATTERN.bread);
    box([x - 0.07, x + 0.1, top + 0.032, top + 0.048, z - 0.09, z + 0.07], [214, 174, 112], PATTERN.bread);
  }
  for (const [a, b] of [[0.5, -0.5], [-0.5, 0.48]]) {
    round([a * halfA, b * halfB, top, 0.085, 0.06], 'bowl', pick(jars, random));
    round([a * halfA, b * halfB, top + 0.045, 0.068, 0.03], 'dome', pick(HOUSE.goods, random));
  }
  flowers(0, 0, top, 0.42);
  for (const a of [-0.9, 0.9]) round([a * halfA, 0.05, top, 0.032, 0.07], 'bowl', shade(stone, 1.05));
}

/** A row of jars, cups and bundles on a board. @param {Maker} maker @param {number} from @param {number} to @param {number} at height @param {number} deep middle of the board */
function fillBoard({ round, box, random }, from, to, at, deep) {
  for (let a = from + 0.1; a < to - 0.06; a += lerp(0.17, 0.32, random())) {
    const chance = random();
    if (chance < 0.2) continue;
    const size = lerp(0.045, 0.075, random());
    if (chance < 0.75) round([a, deep, at, size, size * lerp(1.8, 3.2, random())], chance < 0.5 ? 'jar' : 'vase', pick(jars, random));
    else box([a - size, a + size, at, at + size * 1.3, deep - size, deep + size], pick(cloths, random));
  }
}

// ============================================================================
// PIECES
// ============================================================================

/** A cabinet with legs, doors and knobs. @param {Maker} maker @param {number} wide @param {number} deep @param {number} high @param {number} doors @param {number} rows */
function makeCabinet({ box, round, random }, wide, deep, high, doors, rows) {
  const wood = shade(pick(woods, random), lerp(0.92, 1.1, random()));
  box([0.02, wide - 0.02, 0.08, high - 0.05, 0, deep - 0.03], shade(wood, 0.82), PATTERN.wood, solid);
  for (const a of [0.06, wide - 0.06]) for (const b of [0.05, deep - 0.08]) round([a, b, 0, 0.035, 0.09], 'pole', shade(wood, 0.6));
  box([-0.02, wide + 0.02, high - 0.05, high, 0, deep + 0.02], shade(wood, 1.14), PATTERN.wood, { flare: 0.012 });
  const [cell, tall] = [(wide - 0.06) / doors, (high - 0.19) / rows];
  for (let door = 0; door < doors; door++) for (let row = 0; row < rows; row++) {
    const [a, low] = [0.03 + door * cell, 0.11 + row * tall];
    box([a + 0.015, a + cell - 0.015, low + 0.015, low + tall - 0.015, deep - 0.03, deep - 0.008], wood, PATTERN.wood);
    box([a + 0.07, a + cell - 0.07, low + 0.07, low + tall - 0.07, deep - 0.008, deep], shade(wood, 1.1), PATTERN.wood);
    round([a + (doors > 1 && door % 2 ? 0.05 : cell - 0.05), deep + 0.008, low + tall * 0.5, 0.016, 0.03], 'ball', HOUSE.gold);
  }
}

/** @param {Maker} maker @param {number} half width of the bed @param {number} long */
function makeBed({ box, round, random }, half, long) {
  const [wood, cloth] = [pick(woods, random), pick(cloths, random)];
  const middle = half;
  // Along the wall is a; the head lies against it.
  box([0, half * 2, 0.1, 0.95, 0, 0.06], wood, PATTERN.wood);
  box([0.1, half * 2 - 0.1, 0.95, 1.06, 0, 0.055], shade(wood, 1.12), PATTERN.wood);
  for (const a of [0.03, half * 2 - 0.03]) round([a, 0.04, 0, 0.05, 1.1], 'pole', shade(wood, 0.8));
  for (const a of [0.07, half * 2 - 0.07]) round([a, long - 0.07, 0, 0.05, 0.5], 'vase', shade(wood, 0.8));
  box([0.02, half * 2 - 0.02, 0.18, 0.34, 0.06, long - 0.02], shade(wood, 0.9), PATTERN.wood, solid);
  box([0.05, half * 2 - 0.05, 0.34, 0.5, 0.07, long - 0.06], linen, PATTERN.plain, { flare: -0.02 });
  box([0.03, half * 2 - 0.03, 0.36, 0.53, 0.78, long - 0.04], cloth, PATTERN.rug, { flare: -0.02 });
  box([0.025, half * 2 - 0.025, 0.38, 0.545, 0.7, 0.9], shade(linen, 1.06), PATTERN.plain, { flare: -0.02 });
  for (const a of half > 0.6 ? [middle - half * 0.48, middle + half * 0.48] : [middle]) {
    box([a - 0.27, a + 0.27, 0.5, 0.63, 0.14, 0.5], shade(linen, 1.1), PATTERN.plain, { flare: -0.04 });
  }
}

/** All pieces, by name. @type {Record<string, Piece>} */
export const PIECES = {
  // --- To sleep ---
  bigBed: { size: { wide: 1.6, deep: 2.1, high: 1.1 }, place: 'wall', build: (maker) => makeBed(maker, 0.8, 2.1) },
  bed: { size: { wide: 1.05, deep: 2.05, high: 1.1 }, place: 'corner', build: (maker) => makeBed(maker, 0.525, 2.05) },
  mattress: { size: { wide: 0.95, deep: 1.95, high: 0.3 }, place: 'corner', isFlat: true, build({ box, random }) {
    const cloth = pick(cloths, random);
    box([0, 0.95, 0, 0.15, 0, 1.95], linen, PATTERN.plain, { flare: -0.02 });
    box([-0.01, 0.96, 0.02, 0.18, 0.62, 1.92], cloth, PATTERN.cloth, { flare: -0.02 });
    box([0.14, 0.81, 0.15, 0.25, 0.08, 0.46], shade(linen, 1.1), PATTERN.plain, { flare: -0.03 });
  } },
  nightTable: { size: { wide: 0.5, deep: 0.45, high: 0.9 }, place: 'corner', build(maker) {
    makeCabinet(maker, 0.5, 0.45, 0.52, 1, 2);
    maker.flowers(0.25, 0.22, 0.52, 0.45);
  } },
  wardrobe: { size: { wide: 1.25, deep: 0.58, high: 2 }, place: 'corner', build: (maker) => makeCabinet(maker, 1.25, 0.58, 2, 2, 1) },
  toys: { size: { wide: 0.9, deep: 0.5, high: 0.5 }, place: 'wall', build({ box, round, random }) { // a chest with a ball and a wooden cat on it
    const wood = pick(woods, random);
    box([0, 0.9, 0, 0.34, 0, 0.46], wood, PATTERN.wood, solid);
    box([-0.02, 0.92, 0.34, 0.4, 0, 0.48], shade(wood, 1.15), PATTERN.wood);
    round([0.2, 0.24, 0.4, 0.08, 0.16], 'ball', pick(cloths, random));
    box([0.5, 0.72, 0.44, 0.54, 0.2, 0.28], shade(wood, 0.7), PATTERN.wood);
    for (const a of [0.52, 0.7]) box([a - 0.015, a + 0.015, 0.4, 0.45, 0.21, 0.27], shade(wood, 0.6));
    box([0.68, 0.77, 0.52, 0.61, 0.2, 0.28], shade(wood, 0.75), PATTERN.wood);
  } },

  // --- To cook ---
  kitchen: { size: { wide: 2.5, deep: 0.64, high: 0.94 }, place: 'wall', build(maker) { // a counter with a basin, and a clay oven with embers in it
    const { box, round, random } = maker;
    const wood = pick(woods, random);
    box([0, 1.55, 0.06, 0.84, 0, 0.56], shade(wood, 0.85), PATTERN.wood, solid);
    box([0.03, 1.52, 0, 0.07, 0, 0.5], shade(wood, 0.5));
    for (const a of [0.05, 0.56, 1.07]) {
      box([a, a + 0.44, 0.12, 0.78, 0.56, 0.58], wood, PATTERN.wood);
      box([a + 0.06, a + 0.38, 0.18, 0.72, 0.58, 0.59], shade(wood, 1.1), PATTERN.wood);
      round([a + 0.39, 0.6, 0.48, 0.016, 0.03], 'ball', HOUSE.gold);
    }
    box([-0.02, 1.57, 0.84, 0.9, 0, 0.62], stone);
    round([0.4, 0.32, 0.9, 0.22, 0.1], 'bowl', shade(stone, 0.9));
    round([0.4, 0.32, 0.97, 0.18, 0.035], 'pole', water, PATTERN.water);
    round([0.85, 0.2, 0.9, 0.075, 0.24], 'jar', pick(jars, random));
    round([1.02, 0.22, 0.9, 0.055, 0.17], 'vase', pick(jars, random));
    box([1.15, 1.48, 0.9, 0.915, 0.18, 0.44], shade(wood, 1.2), PATTERN.wood); // a board with bread
    box([1.2, 1.42, 0.915, 0.945, 0.21, 0.4], [222, 184, 124], PATTERN.bread);
    // The oven: round, like those made of Nile clay.
    round([2.04, 0.32, 0, 0.45, 0.86], 'pole', clay, PATTERN.plain, solid);
    round([2.04, 0.32, 0.86, 0.45, 0.3], 'dome', shade(clay, 1.08));
    box([1.86, 2.22, 0.2, 0.56, 0.7, 0.755], shade(clay, 0.85));
    box([1.9, 2.18, 0.24, 0.5, 0.73, 0.765], HOUSE.dark);
    box([1.94, 2.14, 0.24, 0.31, 0.76, 0.772], ember, PATTERN.glow, { extra: 1 });
    round([2.04, 0.32, 1.1, 0.16, 0.18], 'bowl', pot);
  } },
  pantry: { size: { wide: 1.3, deep: 0.38, high: 1.85 }, place: 'wall', build(maker) { // open shelves with jars
    const wood = pick(woods, maker.random);
    for (const a of [0, 1.24]) maker.box([a, a + 0.06, 0, 1.85, 0, 0.38], shade(wood, 0.85), PATTERN.wood);
    maker.box([0.06, 1.24, 0.1, 1.82, 0, 0.03], shade(wood, 0.65), PATTERN.wood);
    for (const at of [0.12, 0.66, 1.2, 1.8]) maker.box([0.05, 1.25, at, at + 0.05, 0, 0.37], wood, PATTERN.wood);
    maker.box([0.08, 1.22, 0, 0.12, 0.02, 0.34], shade(wood, 0.6), PATTERN.wood, solid);
    maker.box([0.01, 1.29, 1.8, 1.84, 0.01, 0.36], wood, PATTERN.wood, solid);
    maker.box([0.3, 1, 0.5, 0.62, 0.02, 0.06], shade(wood, 0.6), PATTERN.wood, solid);
    for (const at of [0.17, 0.71, 1.25]) fillBoard(maker, 0.08, 1.24, at, 0.19);
  } },
  jars: { size: { wide: 1.1, deep: 0.5, high: 0.9 }, place: 'corner', build({ round, random }) {
    for (const [a, size] of [[0.2, 1], [0.58, 1.2], [0.92, 0.85]]) {
      const own = pick(jars, random);
      round([a, 0.24, 0, 0.18 * size, 0.6 * size], 'jar', own, PATTERN.plain, solid);
      round([a, 0.24, 0.57 * size, 0.1 * size, 0.07 * size], 'pole', shade(own, 1.15));
    }
  } },
  sacks: { size: { wide: 1.2, deep: 0.55, high: 0.8 }, place: 'corner', build({ round, random }) {
    for (const [a, b, size] of [[0.26, 0.26, 1], [0.78, 0.28, 1.1], [0.5, 0.3, 0.8]]) {
      const low = size < 0.9 ? 0.42 : 0;
      round([a, b, low, 0.26 * size, 0.5 * size], 'cushion', shade(linen, lerp(0.8, 0.95, random())), PATTERN.cloth, { solid: !low, extra: 9 });
      round([a, b, low + 0.46 * size, 0.1 * size, 0.1 * size], 'vase', shade(linen, 0.75));
    }
  } },

  // --- To eat ---
  table: { size: { wide: 2.3, deep: 2, high: 0.8 }, place: 'middle', build(maker) {
    const { box, round, random } = maker;
    const [wood, cloth, main] = [pick(woods, random), pick(cloths, random), pick(cloths, random)];
    box([-1.15, 1.15, 0, 0.014, -1, 1], main, PATTERN.rug);
    box([-0.68, 0.68, 0.7, 0.76, -0.42, 0.42], wood, PATTERN.wood);
    box([-0.2, 0.2, 0.762, 0.77, -0.43, 0.43], cloth, PATTERN.cloth, { extra: 1 });
    box([-0.56, 0.56, 0.3, 0.35, -0.03, 0.03], shade(wood, 0.8), PATTERN.wood);
    for (const a of [-0.58, 0.58]) for (const b of [-0.33, 0.33]) round([a, b, 0, 0.045, 0.7], 'vase', shade(wood, 0.85));
    box([-0.62, 0.62, 0.6, 0.7, -0.36, 0.36], shade(wood, 0.7), PATTERN.wood, solid);
    for (const [a, b] of [[-0.36, -0.72], [0.36, -0.72], [-0.36, 0.72], [0.36, 0.72]]) {
      round([a, b, 0, 0.15, 0.4], 'papyrus', shade(wood, 0.95), PATTERN.wood);
      round([a, b, 0.4, 0.18, 0.08], 'cushion', cloth);
    }
    layTable(maker, 0.77, 0.62, 0.38);
  } },
  carpet: { size: { wide: 2.4, deep: 2, high: 0.5 }, place: 'middle', isFlat: true, build(maker) { // a low round table on a carpet, with cushions around it
    const { box, round, random } = maker;
    const [main, second, wood] = [pick(cloths, random), pick(cloths, random), pick(woods, random)];
    box([-1.2, 1.2, 0, 0.018, -1, 1], main, PATTERN.rug);
    round([0, 0, 0, 0.16, 0.24], 'papyrus', shade(wood, 0.8), PATTERN.wood);
    round([0, 0, 0.24, 0.5, 0.05], 'pole', wood, PATTERN.wood);
    for (const [a, b] of [[-0.82, 0], [0.82, 0], [-0.3, -0.76], [0.35, -0.74], [0, 0.78]]) round([a, b, 0.01, 0.24, 0.15], 'cushion', a ? second : shade(main, 1.15));
    layTable(maker, 0.29, 0.4, 0.38);
  } },

  // --- To sit and live ---
  sofa: { size: { wide: 2.1, deep: 0.8, high: 0.8 }, place: 'wall', build({ box, random }) { // a divan with cushions
    const [wood, main, second] = [pick(woods, random), pick(cloths, random), pick(cloths, random)];
    box([0, 2.1, 0.06, 0.28, 0, 0.78], wood, PATTERN.wood, solid);
    for (const a of [0.05, 1.99]) for (const b of [0.06, 0.66]) box([a, a + 0.07, 0, 0.07, b, b + 0.07], shade(wood, 0.6));
    box([0.02, 2.08, 0.28, 0.42, 0.02, 0.77], main, PATTERN.cloth, { flare: -0.02 });
    for (let i = 0; i < 4; i++) box([0.08 + i * 0.49, 0.53 + i * 0.49, 0.42, 0.78, 0.02, 0.2], i % 2 ? second : shade(linen, 1.02), PATTERN.plain, { flare: -0.03 });
    for (const a of [0.02, 1.96]) box([a, a + 0.12, 0.42, 0.6, 0.2, 0.74], shade(main, 0.9), PATTERN.plain, { flare: -0.02 });
  } },
  tea: { size: { wide: 1.9, deep: 1.5, high: 0.5 }, place: 'middle', isFlat: true, build({ box, round, flowers, random }) { // a rug with a small table for tea
    const wood = pick(woods, random);
    box([-0.95, 0.95, 0, 0.018, -0.75, 0.75], pick(cloths, random), PATTERN.rug);
    round([0, 0, 0, 0.14, 0.3], 'papyrus', shade(wood, 0.8), PATTERN.wood);
    round([0, 0, 0.3, 0.36, 0.05], 'pole', wood, PATTERN.wood);
    round([0.1, 0.06, 0.35, 0.24, 0.02], 'plate', HOUSE.gold, PATTERN.metal);
    round([0.12, 0.1, 0.37, 0.06, 0.15], 'vase', HOUSE.gold, PATTERN.metal);
    for (const [a, b] of [[0.0, 0], [0.2, -0.04]]) round([a, b, 0.37, 0.028, 0.05], 'bowl', shade(linen, 1.1));
    flowers(-0.17, -0.12, 0.35, 0.36);
    for (const a of [-0.68, 0.68]) round([a, 0.25, 0.01, 0.23, 0.16], 'cushion', pick(cloths, random));
  } },
  cushions: { size: { wide: 1.9, deep: 1.3, high: 0.5 }, place: 'corner', build({ box, round, random }) { // big cushions on a rug, a lamp, and a scroll that somebody left open
    box([0, 1.9, 0, 0.014, 0, 1.25], pick(cloths, random), PATTERN.rug);
    for (const [a, b, size] of [[0.4, 0.36, 0.34], [1.05, 0.34, 0.36], [0.5, 0.92, 0.28]]) round([a, b, 0.01, size, 0.24], 'cushion', pick([...cloths, linen], random));
    round([1.6, 0.34, 0, 0.14, 0.4], 'papyrus', HOUSE.wood, PATTERN.wood, solid);
    round([1.6, 0.34, 0.4, 0.08, 0.2], 'vase', pick(jars, random));
    box([1.1, 1.5, 0.014, 0.026, 0.86, 1.1], [236, 220, 180]);
    for (const a of [1.08, 1.5]) box([a, a + 0.04, 0.014, 0.05, 0.84, 1.12], [214, 190, 140]);
  } },
  sideboard: { size: { wide: 1.5, deep: 0.48, high: 0.92 }, place: 'wall', build(maker) {
    makeCabinet(maker, 1.5, 0.48, 0.88, 3, 2);
    fillBoard(maker, 0.1, 0.9, 0.88, 0.22);
    maker.flowers(1.22, 0.24, 0.88, 0.5);
  } },
  shelf: { size: { wide: 1.1, deep: 0.34, high: 1.75 }, place: 'wall', build(maker) { // scrolls below, pretty things above
    const wood = pick(woods, maker.random);
    makeCabinet(maker, 1.1, 0.34, 0.7, 2, 1);
    for (const a of [0, 1.05]) maker.box([a, a + 0.05, 0.7, 1.75, 0, 0.3], shade(wood, 0.85), PATTERN.wood);
    for (const at of [1.15, 1.7]) maker.box([0.05, 1.05, at, at + 0.04, 0, 0.3], wood, PATTERN.wood);
    for (let i = 0; i < 5; i++) maker.box([0.12 + i * 0.13, 0.2 + i * 0.13, 0.72, 0.8, 0.03, 0.27], shade([232, 214, 170], lerp(0.88, 1.05, maker.random())));
    for (let i = 0; i < 4; i++) maker.box([0.19 + i * 0.13, 0.27 + i * 0.13, 0.8, 0.88, 0.03, 0.26], shade([232, 214, 170], lerp(0.88, 1.05, maker.random())));
    fillBoard(maker, 0.08, 1.04, 1.19, 0.15);
  } },
  flowers: { size: { wide: 0.44, deep: 0.44, high: 0.9 }, place: 'corner', build: ({ flowers }) => flowers(0.22, 0.22, 0, 1.1) },
  bench: { size: { wide: 1.3, deep: 0.42, high: 0.5 }, place: 'wall', build({ box, round, random }) { // to sit on and take off shoes, which stand below
    const wood = pick(woods, random);
    box([0, 1.3, 0.38, 0.44, 0.02, 0.42], wood, PATTERN.wood, solid);
    for (const a of [0.08, 1.16]) box([a, a + 0.06, 0, 0.38, 0.05, 0.38], shade(wood, 0.8), PATTERN.wood, { flare: -0.01 });
    box([0.1, 0.62, 0.44, 0.5, 0.04, 0.4], pick(cloths, random), PATTERN.plain, { flare: -0.02 });
    for (const a of [0.3, 0.42, 0.75, 0.87]) box([a, a + 0.09, 0, 0.06, 0.14, 0.38], a < 0.6 ? [126, 80, 50] : [60, 74, 110], PATTERN.plain, { flare: -0.015 });
    round([1.1, 0.2, 0.44, 0.09, 0.12], 'basket', pick(woods, random), PATTERN.reed);
  } },
  mat: { size: { wide: 1.1, deep: 0.7, high: 0.02 }, place: 'middle', isFlat: true, build: ({ box, random }) => box([-0.55, 0.55, 0, 0.014, -0.35, 0.35], pick(cloths, random), PATTERN.rug) },
  hanging: { size: { wide: 1.1, deep: 0.05, high: 9 }, place: 'wall', build({ box, round, random }) { // a woven cloth on the wall
    box([0, 1.1, 1.1, 2.1, 0, 0.018], pick(cloths, random), PATTERN.rug);
    box([-0.06, 1.16, 2.08, 2.13, 0, 0.045], HOUSE.wood, PATTERN.wood);
    for (const a of [-0.06, 1.16]) round([a, 0.03, 2.07, 0.035, 0.07], 'ball', HOUSE.gold);
  } },
  desk: { size: { wide: 1.3, deep: 1.05, high: 0.94 }, place: 'wall', build({ box, round, random }) { // with ink, a scroll, and a stool in front of it
    const wood = pick(woods, random);
    box([0, 1.3, 0.72, 0.78, 0, 0.56], wood, PATTERN.wood);
    for (const a of [0.02, 1.18]) box([a, a + 0.1, 0, 0.72, 0.04, 0.52], shade(wood, 0.82), PATTERN.wood, solid);
    box([0.12, 1.18, 0.55, 0.72, 0.03, 0.5], shade(wood, 0.9), PATTERN.wood, solid);
    box([0.36, 0.86, 0.78, 0.79, 0.14, 0.46], [236, 220, 180]);
    for (const a of [0.33, 0.86]) box([a, a + 0.045, 0.78, 0.825, 0.12, 0.48], [214, 190, 140]);
    for (let i = 0; i < 4; i++) box([0.43, 0.8 - (i % 2) * 0.12, 0.79, 0.793, 0.2 + i * 0.06, 0.222 + i * 0.06], [92, 74, 60]);
    round([1.04, 0.2, 0.78, 0.04, 0.07], 'pot', [44, 60, 96]);
    box([1.035, 1.045, 0.82, 0.98, 0.195, 0.205], linen);
    round([0.62, 0.84, 0, 0.16, 0.42], 'papyrus', shade(wood, 0.95), PATTERN.wood);
    round([0.62, 0.84, 0.42, 0.18, 0.07], 'cushion', pick(cloths, random));
  } },

  // --- To wash ---
  tub: { size: { wide: 1.6, deep: 0.85, high: 0.7 }, place: 'corner', build({ box, round, random }) {
    box([0, 1.6, 0, 0.56, 0, 0.82], stone, PATTERN.plain, { solid: true, flare: 0.02 });
    box([-0.02, 1.62, 0.56, 0.62, -0.02, 0.84], shade(stone, 1.1));
    box([0.1, 1.5, 0.6, 0.63, 0.1, 0.72], water, PATTERN.water);
    round([0.16, 0.08, 0.62, 0.05, 0.14], 'vase', pick(jars, random));
    box([1.1, 1.45, 0.3, 0.645, 0.835, 0.86], pick(cloths, random), PATTERN.cloth);
  } },
  basin: { size: { wide: 0.7, deep: 0.5, high: 0.94 }, place: 'wall', build({ box, round }) {
    round([0.35, 0.26, 0, 0.17, 0.74], 'papyrus', stone, PATTERN.plain, solid);
    round([0.35, 0.26, 0.72, 0.25, 0.16], 'bowl', shade(stone, 1.08));
    round([0.35, 0.26, 0.84, 0.2, 0.045], 'pole', water, PATTERN.water);
    round([0.35, 0.025, 1.2, 0.02, 0.02], 'pole', HOUSE.gold);
    box([0.1, 0.6, 1.2, 1.8, 0, 0.02], HOUSE.gold, PATTERN.metal);
    box([0.14, 0.56, 1.24, 1.76, 0.02, 0.026], [196, 214, 214], PATTERN.metal); // a mirror of polished metal
  } },

  // --- To sell ---
  counter: { size: { wide: 1.9, deep: 1.5, high: 1.1 }, place: 'wall', build(maker) { // the shopkeeper stands behind it
    const { box, round, random } = maker;
    const wood = pick(woods, random);
    box([0, 1.9, 0, 0.92, 0.95, 1.45], shade(wood, 0.88), PATTERN.wood, solid);
    box([-0.03, 1.93, 0.92, 0.98, 0.92, 1.5], shade(wood, 1.15), PATTERN.wood);
    box([0.1, 1.8, 0.2, 0.7, 1.45, 1.47], wood, PATTERN.reed);
    round([0.3, 1.2, 0.98, 0.15, 0.13], 'basket', pick(woods, random), PATTERN.reed);
    round([0.3, 1.2, 1.06, 0.13, 0.08], 'dome', pick(HOUSE.goods, random));
    round([1.5, 1.2, 0.98, 0.02, 0.3], 'pole', HOUSE.gold, PATTERN.metal); // scales
    box([1.28, 1.72, 1.24, 1.26, 1.19, 1.21], HOUSE.gold, PATTERN.metal);
    for (const a of [1.3, 1.7]) round([a, 1.2, 1.06, 0.08, 0.03], 'bowl', HOUSE.gold, PATTERN.metal);
  } },
  goods: { size: { wide: 1.9, deep: 0.5, high: 1.7 }, place: 'wall', build(maker) { // crates on steps, full of fruit
    const wood = pick(woods, maker.random);
    for (const [low, near, far] of [[0, 0, 0.5], [0.55, 0, 0.42], [1.1, 0, 0.34]]) {
      maker.box([0, 1.9, low, low + 0.28, near, far], shade(wood, 0.8), PATTERN.wood, solid);
      for (let i = 0; i < 4; i++) {
        const [a, color] = [0.04 + i * 0.47, pick(HOUSE.goods, maker.random)];
        maker.box([a, a + 0.42, low + 0.28, low + 0.34, near + 0.03, far - 0.03], wood, PATTERN.wood, { flare: 0.02 });
        for (let n = 0; n < 6; n++) maker.round([a + 0.08 + (n % 3) * 0.13, near + 0.1 + Math.floor(n / 3) * (far - near - 0.2), low + 0.31, 0.062, 0.1], 'ball', shade(color, lerp(0.9, 1.1, maker.random())));
      }
    }
  } },
  baskets: { size: { wide: 1.2, deep: 0.5, high: 0.5 }, place: 'corner', build({ round, random }) {
    for (const a of [0.24, 0.8]) {
      round([a, 0.25, 0, 0.23, 0.3], 'basket', pick(woods, random), PATTERN.reed, solid);
      round([a, 0.25, 0.24, 0.2, 0.14], 'dome', pick(HOUSE.goods, random), PATTERN.bread);
    }
  } },
};

/** What can grow in a garden bed. x, z: its place; y: the soil. @type {((pile: Pile, x: number, y: number, z: number, random: Random) => void)[]} */
export const CROPS = [
  (pile, x, y, z, random) => { // lettuce
    const size = lerp(0.12, 0.17, random());
    pile.round(x, y, z, size, size * 1.2, 'bowl', shade(YARD.greens[0], lerp(0.9, 1.1, random())), PATTERN.leaves);
    pile.round(x, y + size * 0.7, z, size * 0.66, size, 'dome', shade(YARD.greens[0], 1.25), PATTERN.leaves);
  },
  (pile, x, y, z, random) => { // tomatoes on a stake
    const tall = lerp(0.5, 0.72, random());
    pile.round(x, y, z, 0.014, tall + 0.1, 'pole', HOUSE.wood);
    pile.round(x, y + 0.08, z, 0.13, tall, 'ball', shade(YARD.greens[1], lerp(0.9, 1.1, random())), PATTERN.leaves);
    for (const [offX, up, offZ] of [[0.11, 0.25, 0.04], [-0.1, 0.4, -0.05], [0.02, 0.33, 0.12], [-0.03, 0.2, -0.12]]) pile.round(x + offX, y + up, z + offZ, 0.04, 0.07, 'ball', YARD.tomato);
  },
  (pile, x, y, z, random) => { // flowers
    const [tall, blossom] = [lerp(0.25, 0.42, random()), pick(blossoms, random)];
    pile.round(x, y, z, 0.1, 0.14, 'ball', YARD.greens[1], PATTERN.leaves);
    pile.round(x, y + 0.1, z, 0.013, tall - 0.08, 'pole', leaf);
    pile.blossom(x, y + tall + 0.02, z, 0.13, blossom);
  },
  (pile, x, y, z, random) => { // onions: thin leaves
    for (let i = 0; i < 3; i++) pile.round(x + (random() - 0.5) * 0.14, y, z + (random() - 0.5) * 0.14, 0.02, lerp(0.2, 0.36, random()), 'vase', YARD.greens[2]);
  },
];
