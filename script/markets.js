// Markets: some boulevards are full of stalls with vegetables, snacks and fish, under striped cloths, and a big sign at both ends says their name.
import { pick, PATTERN, shade } from './blocks.js';
import { listStalls } from './cityLayout.js';
import { CITY, HOUSE, INTERIOR } from './config.js';
import { addAwning, addFish } from './furniture.js';
import { nameMarket } from './names.js';
import { lerp } from './shorthands.js';
import { signOf } from './signs.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {() => number} Random */
/** Adds things to a stall. a runs along it, from its middle; b goes from the back towards the people; low goes up from the ground.
 * @typedef {{ box: (box: number[], color: number[], pattern?: number, options?: import('./blocks.js').Options) => void, round: (spot: number[], profile: keyof typeof import('./blocks.js').PROFILES, color: number[], pattern?: number, options?: import('./blocks.js').Options) => void,
 *   fish: (a: number, b: number, low: number, size: number) => void, random: Random }} Stall */

const { kerb } = CITY;
const solid = { solid: true };
const LONG = 3.2; // metres of one stall

/** Fruit and vegetables: colour, size, how high one is for its width, and what shape it has. @type {{ color: number[], size: number, high: number, profile: 'ball' | 'vase' | 'cushion' | 'bowl', top?: number[] }[]} */
const HARVEST = [
  { color: [210, 62, 48], size: 0.06, high: 1.7, profile: 'ball', top: [84, 130, 62] }, // tomatoes
  { color: [226, 200, 170], size: 0.055, high: 2, profile: 'ball' }, // onions
  { color: [112, 158, 72], size: 0.1, high: 1.2, profile: 'bowl' }, // lettuce
  { color: [94, 60, 104], size: 0.06, high: 3, profile: 'vase', top: [84, 130, 62] }, // aubergines
  { color: [82, 136, 70], size: 0.045, high: 3.4, profile: 'cushion' }, // cucumbers
  { color: [226, 142, 54], size: 0.065, high: 1.7, profile: 'ball' }, // oranges
  { color: [120, 60, 38], size: 0.035, high: 1.8, profile: 'cushion' }, // dates
  { color: [232, 196, 88], size: 0.085, high: 1.6, profile: 'ball' }, // melons
];

/** @type {Record<string, { board: number[], cloths: number[][], fill: (stall: Stall, detail: number) => void }>} */
const STALLS = {
  Veggies: { board: [62, 118, 66], cloths: [[92, 148, 78], [206, 84, 60]], fill({ box, round, random }, detail) {
    // Two rows of crates, tilted towards the people.
    for (const [low, b] of [[0.46, 0.56], [0.74, 0.18]]) for (let i = 0; i < 5; i++) {
      const a = -LONG / 2 + 0.34 + i * 0.63;
      const { color, size, high, profile, top } = pick(HARVEST, random);
      box([a - 0.29, a + 0.29, low, low + 0.18, b - 0.17, b + 0.18], shade(pick(INTERIOR.woods, random), 1.1), PATTERN.wood, { flare: 0.02 });
      if (detail) box([a - 0.26, a + 0.26, low + 0.16, low + 0.26, b - 0.14, b + 0.15], color);
      else for (let n = 0; n < 8; n++) {
        const [x, z] = [a - 0.2 + (n % 4) * 0.135, b - 0.07 + Math.floor(n / 4) * 0.16];
        round([x, z, low + 0.14, size, size * high], profile, shade(color, lerp(0.88, 1.12, random())));
        if (top) round([x, z, low + 0.14 + size * high * 0.9, size * 0.5, size * 0.4], 'dome', top);
      }
    }
    box([-LONG / 2, LONG / 2, 0, 0.44, 0.34, 0.74], shade(HOUSE.wood, 0.85), PATTERN.wood, solid);
    box([-LONG / 2, LONG / 2, 0, 0.74, 0, 0.34], shade(HOUSE.wood, 0.75), PATTERN.wood, solid);
  } },
  Snacks: { board: [186, 104, 44], cloths: [[226, 170, 70], [188, 74, 58]], fill({ box, round, random }, detail) {
    box([-LONG / 2, LONG / 2, 0, 0.84, 0.16, 0.72], shade(HOUSE.wood, 1.05), PATTERN.wood, solid);
    box([-LONG / 2 - 0.03, LONG / 2 + 0.03, 0.84, 0.9, 0.1, 0.78], shade(HOUSE.wood, 1.35), PATTERN.wood);
    // A round griddle with flatbread, skewers, honey cakes, nuts in bowls, and a jug of juice with cups.
    round([-1.15, 0.44, 0.9, 0.26, 0.1], 'pole', [58, 54, 54], PATTERN.metal);
    box([-1.3, -1, 0.91, 0.97, 0.69, 0.71], INTERIOR.ember, PATTERN.glow, { extra: 1 });
    if (detail) return;
    round([-1.15, 0.44, 1, 0.2, 0.025], 'plate', [222, 184, 124], PATTERN.bread);
    for (let i = 0; i < 5; i++) round([-0.68, 0.44, 0.9 + i * 0.028, 0.17, 0.03], 'plate', shade([222, 184, 124], 1.05 - i * 0.03), PATTERN.bread);
    for (let i = 0; i < 5; i++) {
      const a = -0.4 + i * 0.09;
      box([a - 0.006, a + 0.006, 0.91, 0.925, 0.25, 0.7], [204, 170, 110]);
      for (let n = 0; n < 3; n++) box([a - 0.03, a + 0.03, 0.905, 0.955, 0.3 + n * 0.12, 0.38 + n * 0.12], n % 2 ? [206, 88, 56] : [150, 84, 50]);
    }
    for (let i = 0; i < 6; i++) box([0.14 + (i % 3) * 0.13, 0.25 + (i % 3) * 0.13, 0.9, 0.97, 0.28 + Math.floor(i / 3) * 0.17, 0.41 + Math.floor(i / 3) * 0.17], shade([224, 158, 66], lerp(0.9, 1.1, random())), PATTERN.bread);
    for (const [a, color] of /** @type {[number, number[]][]} */ ([[0.76, [150, 98, 58]], [1.02, [206, 176, 116]], [1.28, [112, 142, 70]]])) {
      round([a, 0.58, 0.9, 0.11, 0.08], 'bowl', pick(INTERIOR.jars, random));
      round([a, 0.58, 0.96, 0.09, 0.05], 'dome', color, PATTERN.bread);
    }
    round([1.3, 0.3, 0.9, 0.09, 0.3], 'jar', [196, 74, 84]);
    for (const a of [0.9, 1.04]) round([a, 0.3, 0.9, 0.035, 0.08], 'bowl', INTERIOR.linen);
  } },
  Fish: { board: [48, 96, 140], cloths: [[72, 124, 168], [226, 222, 206]], fill({ box, round, fish, random }, detail) {
    // A tilted bed of ice.
    box([-LONG / 2, LONG / 2, 0, 0.6, 0.06, 0.74], [112, 142, 156], PATTERN.tiles, solid);
    for (const [low, b0, b1] of [[0.6, 0.4, 0.74], [0.72, 0.08, 0.42]]) {
      box([-LONG / 2 + 0.03, LONG / 2 - 0.03, low, low + 0.09, b0, b1], [222, 236, 242], PATTERN.metal);
      for (let i = 0; i < (detail ? 4 : 7); i++) fish(-1.3 + i * (detail ? 0.85 : 0.435), (b0 + b1) / 2 + (random() - 0.5) * 0.06, low + 0.08, lerp(0.36, 0.46, random()));
    }
    for (let i = 0; i < 14 && !detail; i++) box([-1.5 + i * 0.22, -1.44 + i * 0.22, 0.68, 0.72, 0.68 - (i % 3) * 0.06, 0.73 - (i % 3) * 0.06], [240, 248, 250]);
    round([1.35, 0.6, 0.69, 0.02, 0.5], 'pole', HOUSE.gold, PATTERN.metal); // scales
    box([1.1, 1.58, 1.16, 1.18, 0.59, 0.61], HOUSE.gold, PATTERN.metal);
    for (const a of [1.14, 1.54]) round([a, 0.6, 0.98, 0.08, 0.03], 'bowl', HOUSE.gold, PATTERN.metal);
  } },
};

/** @param {Pile} pile @param {import('./cityLayout.js').Alley} alley @param {number} detail @param {Random} random */
export function fillMarket(pile, alley, detail, random) {
  const half = alley.width / 2;
  const names = Object.keys(STALLS);
  listStalls(alley).forEach(({ side, z }, i) => {
    const name = names[(i + Math.floor(random() * 2)) % names.length];
    const { board, cloths, fill } = STALLS[name];
    /** From the stall's own metres. */
    const toX = (/** @type {number} */ b) => side * (half - 0.04 - b);
    /** @type {Stall} */
    const stall = {
      random,
      box: ([a0, a1, low, high, b0, b1], ...rest) => pile.add([Math.min(toX(b0), toX(b1)), Math.max(toX(b0), toX(b1)), kerb + low, kerb + high, z + a0, z + a1], ...rest),
      round: ([a, b, low, radius, high], ...rest) => pile.round(toX(b), kerb + low, z + a, radius, high, ...rest),
      fish: (a, b, low, size) => addFish(pile, toX(b), kerb + low, z + a, size, random),
    };
    fill(stall, detail);
    /** @type {import('./blocks.js').Face} */
    const face = { along: 'z', at: side * half, sign: -side, from: z - LONG / 2, to: z + LONG / 2, openings: [] };
    const color = pick(cloths, random);
    addAwning(pile, face, face.from - 0.1, face.to + 0.1, kerb + 2.72, 1.05, color);
    for (const end of [-1, 1]) {
      pile.round(toX(0.05), kerb, z + end * (LONG / 2), 0.04, 2.5, 'pole', HOUSE.wood, PATTERN.wood, solid);
      pile.round(toX(0.92), kerb, z + end * (LONG / 2), 0.035, 2.1, 'pole', HOUSE.wood, PATTERN.wood, solid);
    }
    stall.box([-0.75, 0.75, 1.5, 1.86, 0.02, 0.06], board, PATTERN.sign, { extra: signOf(name) });
    if (detail) return;
    // Price tags, a lamp, and things that hang from the frame.
    for (let n = 0; n < 3; n++) stall.box([-1.1 + n * 0.95, -0.9 + n * 0.95, 0.86, 1, 0.735, 0.75], [250, 244, 224]);
    pile.round(toX(0.5), kerb + 2.06, z, 0.09, 0.16, 'ball', INTERIOR.lamp, PATTERN.glow);
    if (name !== 'Fish') for (let n = 0; n < 5; n++) pile.round(toX(0.9), kerb + 1.86 - n * 0.07, z - LONG / 2 + 0.14, 0.035, 0.08, 'ball', name === 'Veggies' ? [240, 232, 214] : [176, 60, 44]);
  });

  // --- The sign at both ends: one board for the street, a bigger one below it ---
  const [street, market] = nameMarket(alley.market ?? 0).split(/ (?=\w+!$)/);
  for (const end of [-1, 1]) {
    const z = end * (alley.depth / 2 - 0.5);
    for (const side of [-1, 1]) pile.round(side * (half - 0.1), kerb, z, 0.09, 4.5, 'pole', shade(HOUSE.wood, 0.8), PATTERN.wood, solid);
    pile.add([-half, half, kerb + 3.66, kerb + 4.36, z - 0.06, z + 0.06], [44, 74, 122], PATTERN.sign, { extra: signOf(street, 'gold') });
    pile.add([-half + 0.25, half - 0.25, kerb + 2.86, kerb + 3.64, z - 0.07, z + 0.07], [176, 58, 48], PATTERN.sign, { extra: signOf(market) });
    pile.add([-half - 0.15, half + 0.15, kerb + 4.36, kerb + 4.46, z - 0.14, z + 0.14], HOUSE.gold, PATTERN.metal, { flare: 0.05 });
    if (detail) continue;
    for (let i = 0; i < 9; i++) pile.taper([-half + 0.1 + i * 0.425, -half + 0.42 + i * 0.425, kerb + 2.62, kerb + 2.86, z - 0.01, z + 0.01], -0.02, 0, pick(CITY.flags, random));
  }
}
