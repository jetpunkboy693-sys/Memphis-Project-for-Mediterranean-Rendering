// Grounds: places to have fun. A tennis court, a court for seker-hamat (batting the ball, as it is carved on temple walls by the Nile), and a swimming pool.
// Each takes half a row of a block. Places are in its own metres, with its front to +z. detail: 0 = from nearby, 1 = from further away.
import { createPile, PART, pick, PATTERN, shade } from './blocks.js';
import { CITY, HOUSE, INTERIOR } from './config.js';
import { addFlowers } from './furniture.js';
import { createRandom, lerp } from './shorthands.js';
import { logoOf } from './logos.js';
import { signOf } from './signs.js';

/** @typedef {import('./cityLayout.js').Ground} Ground */
/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./buildings.js').Surface} Surface */

const { kerb, iron } = CITY;
const solid = { solid: true };
const BASE = kerb + 0.02;
const LINE = [244, 240, 226];

/** A high fence of wire, with a way in at the front. @param {Pile} pile @param {number} halfX @param {number} back @param {number} front @param {number} high @param {number} gate half its width */
function addFence(pile, halfX, back, front, high, gate) {
  const wire = [70, 92, 86];
  const post = (/** @type {number} */ x, /** @type {number} */ z) => pile.round(x, kerb, z, 0.05, high, 'pole', wire, PATTERN.metal, solid);
  for (const [x0, x1, z0, z1] of [[-halfX, halfX, back, back], [-halfX, -halfX, back, front], [halfX, halfX, back, front], [-halfX, -gate, front, front], [gate, halfX, front, front]]) {
    pile.add([x0 - 0.02, x1 + 0.02, kerb, kerb + high, z0 - 0.02, z1 + 0.02], wire, PATTERN.net, { solid: true, extra: 0.16 });
    pile.add([x0 - 0.03, x1 + 0.03, kerb + high - 0.05, kerb + high, z0 - 0.03, z1 + 0.03], wire, PATTERN.metal);
    const count = Math.max(1, Math.round(Math.max(x1 - x0, z1 - z0) / 3.2));
    for (let i = 0; i <= count; i++) post(lerp(x0, x1, i / count), lerp(z0, z1, i / count));
  }
}

/** @param {Pile} pile @param {number} x @param {number} z @param {number} long along x @param {number[]} color */
function addBench(pile, x, z, long, color) {
  pile.add([x - long / 2, x + long / 2, BASE + 0.4, BASE + 0.47, z - 0.2, z + 0.2], color, PATTERN.wood, solid);
  for (const side of [-1, 1]) pile.add([x + side * (long / 2 - 0.2) - 0.04, x + side * (long / 2 - 0.2) + 0.04, BASE, BASE + 0.4, z - 0.17, z + 0.17], shade(color, 0.75), PATTERN.wood);
}

/** A board with writing on two posts. @param {Pile} pile @param {number} x @param {number} z @param {number} low @param {number} wide @param {number} high @param {string} text @param {number[]} color @param {import('./signs.js').Ink} [ink] */
export function addBoard(pile, x, z, low, wide, high, text, color, ink) {
  for (const side of [-1, 1]) pile.round(x + side * (wide / 2 - 0.1), kerb, z, 0.055, low - kerb + high, 'pole', HOUSE.wood, PATTERN.wood, solid);
  pile.add([x - wide / 2, x + wide / 2, low, low + high, z - 0.05, z + 0.07], color, PATTERN.sign, { extra: signOf(text, ink) });
}

// ============================================================================
// TENNIS
// ============================================================================

/** @param {Pile} pile @param {Ground} ground @param {number} detail @param {() => number} random */
function buildTennis(pile, { width, depth }, detail, random) {
  const [halfX, back, front] = [width / 2 - 0.5, -depth / 2 + 0.4, depth / 2 - 0.9];
  const middle = (back + front) / 2;
  const clay = pick([[190, 98, 62], [72, 116, 150], [92, 138, 92]], random);
  pile.add([-width / 2, width / 2, 0, kerb, -depth / 2, depth / 2], CITY.sandstone, PATTERN.paving);
  pile.add([-halfX, halfX, 0, BASE, back, front], shade(clay, 0.78), PATTERN.earth);
  const [long, wide] = [11.885, 5.485]; // half the real court
  pile.add([-long - 0.5, long + 0.5, 0, BASE + 0.006, middle - wide - 0.5, middle + wide + 0.5], clay, PATTERN.earth);
  const line = (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ z0, /** @type {number} */ z1) => pile.add([x0 - 0.04, x1 + 0.04, BASE, BASE + 0.013, middle + z0 - 0.04, middle + z1 + 0.04], LINE);
  for (const side of [-1, 1]) {
    line(-long, long, side * wide, side * wide);
    line(-long, long, side * 4.115, side * 4.115);
    line(side * long, side * long, -wide, wide);
    line(side * 6.4, side * 6.4, -4.115, 4.115);
  }
  line(-6.4, 6.4, 0, 0);
  // The net, a little lower in its middle.
  for (const side of [-1, 1]) {
    pile.round(0, BASE, middle + side * (wide + 0.9), 0.06, 1.1, 'pole', iron, PATTERN.metal, solid);
    pile.add([-0.012, 0.012, BASE + 0.05, BASE + 0.94, middle + Math.min(0, side * (wide + 0.9)), middle + Math.max(0, side * (wide + 0.9))], [40, 44, 46], PATTERN.net, { solid: true, extra: 0.1 });
  }
  pile.add([-0.03, 0.03, BASE + 0.9, BASE + 0.99, middle - wide - 0.9, middle + wide + 0.9], LINE);
  pile.add([-0.03, 0.03, BASE, BASE + 0.95, middle - 0.03, middle + 0.03], LINE);
  addFence(pile, halfX, back, front, 3, 1.1);
  addBoard(pile, 4, front + 0.35, kerb + 1.5, 4.6, 0.72, 'Tennis Court', [44, 92, 82]);
  if (detail) return;
  // The umpire's chair, benches, a basket of balls, and two rackets that somebody forgot.
  const [x, z] = [0, middle - wide - 1.5];
  for (const offX of [-0.3, 0.3]) for (const offZ of [-0.25, 0.25]) pile.add([x + offX - 0.03, x + offX + 0.03, BASE, BASE + 1.5, z + offZ - 0.03, z + offZ + 0.03], LINE, PATTERN.wood, solid);
  pile.add([x - 0.36, x + 0.36, BASE + 1.5, BASE + 1.57, z - 0.32, z + 0.32], LINE, PATTERN.wood);
  pile.add([x - 0.36, x + 0.36, BASE + 1.57, BASE + 2.1, z - 0.32, z - 0.26], LINE, PATTERN.wood);
  for (const up of [0.4, 0.8, 1.2]) pile.add([x - 0.3, x + 0.3, BASE + up, BASE + up + 0.05, z + 0.25, z + 0.3], LINE, PATTERN.wood);
  for (const at of [-5, 5]) addBench(pile, at, back + 0.5, 2.2, HOUSE.wood);
  pile.round(7, BASE, back + 0.6, 0.24, 0.4, 'basket', iron, PATTERN.reed, solid);
  for (let i = 0; i < 9; i++) pile.round(i < 6 ? 7 + Math.cos(i) * 0.13 : lerp(-9, 9, random()), i < 6 ? BASE + 0.36 : BASE + 0.01, i < 6 ? back + 0.6 + Math.sin(i) * 0.13 : middle + lerp(-5, 5, random()), 0.045, 0.08, 'ball', [214, 236, 82]);
  for (const at of [-5.6, 4.7]) {
    pile.oval([at - 0.14, at + 0.14, BASE + 0.47, BASE + 0.49, back + 0.34, back + 0.7], 'pole', [206, 74, 58]);
    pile.add([at - 0.018, at + 0.018, BASE + 0.47, BASE + 0.495, back + 0.1, back + 0.38], HOUSE.dark);
  }
}

// ============================================================================
// SEKER-HAMAT
// One player strikes a leather ball with a stick of olive wood, and the others catch it. Whoever hits the gate at the far end scores.
// ============================================================================

/** @param {Pile} pile @param {Ground} ground @param {number} detail @param {() => number} random */
function buildSeker(pile, { width, depth }, detail, random) {
  const [halfX, back, front] = [width / 2 - 0.5, -depth / 2 + 0.4, depth / 2 - 0.9];
  const middle = (back + front) / 2;
  const [sand, lime, blue] = [[226, 192, 134], [238, 230, 208], [58, 92, 152]];
  pile.add([-width / 2, width / 2, 0, kerb, -depth / 2, depth / 2], CITY.sandstone, PATTERN.paving);
  pile.add([-halfX, halfX, 0, BASE, back, front], sand, PATTERN.earth);
  // Painted rings: where the striker stands, and where the catchers do.
  const ring = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ radius, /** @type {number[]} */ color) => {
    pile.round(x, 0, z, radius, BASE + 0.008, 'pole', color);
    pile.round(x, 0, z, radius - 0.18, BASE + 0.014, 'pole', shade(sand, 1.05), PATTERN.earth);
  };
  ring(-10.5, middle, 1.7, blue);
  pile.add([-10.9, -10.1, 0, BASE + 0.03, middle - 0.4, middle + 0.4], [188, 62, 52]);
  for (const [x, z] of [[-2, middle - 4], [-2, middle + 4], [3.5, middle], [8, middle - 4.2], [8, middle + 4.2]]) ring(x, z, 1, HOUSE.gold);
  for (const side of [-1, 1]) pile.add([-halfX + 1, halfX - 1, 0, BASE + 0.006, middle + side * 6.1 - 0.05, middle + side * 6.1 + 0.05], lime);
  // The gate: two small towers like those of a temple, with a net between them.
  for (const side of [-1, 1]) {
    pile.taper([12.6, 14, kerb, kerb + 3.3, middle + side * 2.4 - 0.8, middle + side * 2.4 + 0.8], 0.18, 0.18, lime, PATTERN.marble, solid);
    pile.add([12.66, 13.94, kerb + 3.3, kerb + 3.5, middle + side * 2.4 - 0.74, middle + side * 2.4 + 0.74], lime, PATTERN.plain, { flare: 0.1 });
    pile.add([12.62, 13.9, kerb + 2.7, kerb + 3.05, middle + side * 2.4 - 0.72, middle + side * 2.4 + 0.72], blue, PATTERN.bands);
    pile.round(13.3, kerb + 3.5, middle + side * 2.4, 0.03, 1.7, 'pole', HOUSE.wood);
    pile.add([13.3, 13.32, kerb + 4.5, kerb + 5.1, middle + side * 2.4, middle + side * 2.4 + 0.8], side > 0 ? [196, 62, 52] : blue, PATTERN.laundry, { extra: 0.3 });
  }
  pile.add([13.5, 13.53, kerb, kerb + 2.4, middle - 1.7, middle + 1.7], lime, PATTERN.net, { solid: true, extra: 0.14 });
  // A low wall of reeds all around, with a way in.
  for (const [x0, x1, z0, z1] of [[-halfX, halfX, back, back], [-halfX, -halfX, back, front], [halfX, halfX, back, front], [-halfX, -1.2, front, front], [1.2, halfX, front, front]]) {
    pile.add([x0 - 0.05, x1 + 0.05, kerb, kerb + 1, z0 - 0.05, z1 + 0.05], [184, 152, 96], PATTERN.reed, solid);
    pile.add([x0 - 0.08, x1 + 0.08, kerb + 1, kerb + 1.06, z0 - 0.08, z1 + 0.08], HOUSE.wood, PATTERN.wood);
  }
  addBoard(pile, -5.4, front + 0.35, kerb + 1.4, 4.8, 0.72, 'Seker-Hamat', [150, 54, 46], 'gold');
  // Steps to sit on, along the back.
  for (let i = 0; i < 3; i++) pile.add([-7, 4, kerb, kerb + 0.35 + i * 0.35, back + 0.1, back + 0.1 + (3 - i) * 0.5], shade(lime, 1 - i * 0.03), PATTERN.marble, solid);
  if (detail) return;
  const home = Math.floor(random() * 9);
  addBoard(pile, 7.2, back + 0.3, kerb + 1.7, 3.6, 0.6, `Ibis ${home} - ${Math.floor(random() * 9)} Cats`, [40, 46, 52]);
  // The sticks, bent at the end like a wave, in a rack; and a basket of leather balls.
  const rack = { x: -13.6, z: middle - 3 };
  for (const up of [0.35, 1]) pile.add([rack.x - 0.1, rack.x + 0.1, kerb + up, kerb + up + 0.06, rack.z - 1, rack.z + 1], HOUSE.wood, PATTERN.wood, solid);
  for (const side of [-1, 1]) pile.add([rack.x - 0.1, rack.x + 0.1, kerb, kerb + 1.06, rack.z + side - 0.05, rack.z + side + 0.05], shade(HOUSE.wood, 0.8), PATTERN.wood);
  for (let i = 0; i < 6; i++) {
    const z = rack.z - 0.75 + i * 0.3;
    pile.add([rack.x + 0.1, rack.x + 0.15, kerb + 0.2, kerb + 1.15, z - 0.025, z + 0.025], [196, 162, 98], PATTERN.wood);
    pile.add([rack.x + 0.1, rack.x + 0.15, kerb + 1.1, kerb + 1.26, z - 0.02, z + 0.1], [196, 162, 98], PATTERN.wood);
  }
  pile.round(-13.5, kerb, middle + 2.6, 0.32, 0.45, 'basket', HOUSE.wood, PATTERN.reed, solid);
  for (let i = 0; i < 7; i++) pile.round(-13.5 + Math.cos(i * 1.1) * 0.17, kerb + 0.42, middle + 2.6 + Math.sin(i * 1.1) * 0.17, 0.07, 0.13, 'ball', [170, 96, 58]);
  for (let i = 0; i < 2; i++) pile.round(lerp(-8, 8, random()), BASE + 0.01, middle + lerp(-5, 5, random()), 0.07, 0.13, 'ball', [170, 96, 58]);
}

// ============================================================================
// SWIMMING POOL
// The land is flat, so the pool stands in a terrace that steps lead up to.
// ============================================================================

const POOL = { deck: kerb + 1.25, water: kerb + 1.12, floor: kerb + 0.06, basin: { x0: -11, x1: 7, z0: -5.6, z1: 1.4 }, stairs: 1.9, front: 4.7, gate: 3, ladder: 1.8 };

/** The deck around the basin. @param {Ground} ground */
const listDeck = ({ width, depth }) => {
  const [halfX, back, { x0, x1, z0, z1 }] = [width / 2 - 0.5, -depth / 2 + 0.4, POOL.basin];
  return [{ x0: -halfX, x1: halfX, z0: back, z1: z0 }, { x0: -halfX, x1: halfX, z0: z1, z1: POOL.front }, { x0: -halfX, x1: x0, z0, z1 }, { x0: x1, x1: halfX, z0, z1 }];
};

/** @param {Pile} pile @param {Ground} ground @param {number} detail @param {() => number} random */
function buildPool(pile, ground, detail, random) {
  const { width, depth } = ground;
  const { deck, water, floor, basin: { x0, x1, z0, z1 }, front, gate, stairs, ladder } = POOL;
  const [halfX, back] = [width / 2 - 0.5, -depth / 2 + 0.4];
  const [stone, tile] = [[232, 220, 192], [84, 158, 184]];
  pile.add([-width / 2, width / 2, 0, kerb, -depth / 2, depth / 2], CITY.sandstone, PATTERN.paving);
  for (const part of listDeck(ground)) pile.add([part.x0, part.x1, kerb, deck, part.z0, part.z1], stone, PATTERN.tiles, solid);
  for (const [a0, a1, b0, b1] of [[x0 - 0.3, x1 + 0.3, z0 - 0.3, z0], [x0 - 0.3, x1 + 0.3, z1, z1 + 0.3], [x0 - 0.3, x0, z0, z1], [x1, x1 + 0.3, z0, z1]]) pile.add([a0, a1, floor, deck + 0.03, b0, b1], tile, PATTERN.tiles); // the rim
  pile.add([-halfX, halfX, deck - 0.45, deck - 0.1, front, front + 0.04], [52, 84, 150], PATTERN.bands);
  // The basin, with lines for swimmers, and the water.
  pile.add([x0, x1, 0, floor, z0, z1], tile, PATTERN.tiles);
  for (let i = 1; i < 4; i++) pile.add([x0 + 2.6, x1 - 0.8, 0, floor + 0.006, lerp(z0, z1, i / 4) - 0.1, lerp(z0, z1, i / 4) + 0.1], [38, 72, 120]);
  pile.add([x0, x1, water - 0.01, water, z0, z1], [96, 190, 208], PATTERN.pool);
  for (let i = 0; i < 6; i++) { // steps into the water along its left side
    const y = lerp(floor, deck, (i + 1) / 7);
    pile.add([x0, x0 + ladder, floor, y, lerp(z0 + 1, z1, i / 6), lerp(z0 + 1, z1, (i + 1) / 6)], shade(tile, i % 2 ? 1.06 : 1.14), PATTERN.tiles);
  }
  // Steps up from the street, and the gate over them.
  for (let i = 0; i < 6; i++) pile.add([-gate, gate, kerb, lerp(kerb, deck, (6 - i) / 7), front + (i * stairs) / 6, front + ((i + 1) * stairs) / 6], shade(stone, i % 2 ? 1 : 0.95), PATTERN.marble);
  for (const side of [-1, 1]) {
    pile.add([side * gate + Math.min(0, side * 0.4), side * gate + Math.max(0, side * 0.4), kerb, deck + 0.35, front, front + stairs], stone, PATTERN.marble, solid);
    pile.round(side * (gate + 0.2), deck + 0.35, front + 0.3, 0.2, 2.3, 'papyrus', stone, PATTERN.marble);
    pile.round(side * (gate + 0.2), deck + 2.3, front + 0.3, 0.19, 0.12, 'pole', [52, 84, 150]);
  }
  pile.add([-gate - 0.5, gate + 0.5, deck + 2.65, deck + 3.45, front + 0.1, front + 0.5], [34, 104, 138], PATTERN.sign, { extra: signOf('Swimming Pool') });
  for (const [a0, a1] of [[-halfX, -gate - 0.4], [gate + 0.4, halfX]]) pile.add([a0, a1, deck, deck + 0.6, front - 0.2, front], stone, PATTERN.marble, solid);
  for (const [a0, a1, b0, b1] of [[-halfX, halfX, back, back + 0.2], [-halfX, -halfX + 0.2, back, front], [halfX - 0.2, halfX, back, front]]) pile.add([a0, a1, deck, deck + 1, b0, b1], stone, PATTERN.marble, solid);
  // Cabins to change in, each with a cloth for a door.
  for (let i = 0; i < 4; i++) {
    const z = back + 1 + i * 1.9;
    pile.add([halfX - 2.1, halfX - 0.2, deck, deck + 2.3, z - 0.75, z + 0.95], shade(INTERIOR.woods[2], 1.1), PATTERN.reed, solid);
    pile.add([halfX - 2.13, halfX - 2.1, deck + 0.1, deck + 2, z - 0.4, z + 0.6], INTERIOR.cloths[i % 5], PATTERN.cloth);
  }
  pile.add([halfX - 2.4, halfX - 0.1, deck + 2.3, deck + 2.42, back + 0.1, back + 7.8], INTERIOR.clay, PATTERN.reed);
  if (detail) return;
  // Loungers below parasols, towels, and a rubber ring.
  for (const x of [-12.6, -8.4, -4.2]) {
    pile.round(x, deck, front - 1.2, 0.04, 2.2, 'pole', HOUSE.wood, PATTERN.wood, solid);
    pile.round(x, deck + 2, front - 1.2, 1.25, 0.5, 'cone', pick(INTERIOR.cloths, random), PATTERN.cloth, { extra: 2 });
    for (const side of [-1, 1]) {
      const at = x + side * 0.75;
      pile.add([at - 0.32, at + 0.32, deck + 0.24, deck + 0.3, front - 2.3, front - 0.8], HOUSE.wood, PATTERN.wood, solid);
      pile.add([at - 0.32, at + 0.32, deck + 0.3, deck + 0.62, front - 0.85, front - 0.7], HOUSE.wood, PATTERN.wood);
      pile.add([at - 0.28, at + 0.28, deck + 0.3, deck + 0.33, front - 2.25, front - 0.85], pick(INTERIOR.cloths, random), PATTERN.cloth);
      for (const z of [front - 2.2, front - 0.9]) pile.add([at - 0.3, at + 0.3, deck, deck + 0.24, z - 0.03, z + 0.03], shade(HOUSE.wood, 0.7));
    }
  }
  pile.round(2, water - 0.05, -2, 0.42, 0.16, 'cushion', [226, 84, 66]);
  pile.round(2, water + 0.08, -2, 0.2, 0.035, 'pole', [96, 190, 208], PATTERN.water);
  for (const x of [5, 10.5]) addFlowers(pile, x, deck, front - 0.7, 1.7, random);
}

// ============================================================================
// GAS STATION
// It belongs to the 11-7 beside it. The pumps sell gas from Aegyptopetrol.
// ============================================================================

/** @param {Pile} pile @param {Ground} ground @param {number} detail @param {() => number} random */
function buildStation(pile, { width, depth }, detail, random) {
  const [half, red, green, orange, white] = [width / 2, [208, 52, 46], [44, 138, 88], [232, 128, 44], [244, 242, 234]];
  pile.add([-half, half, 0, kerb + 0.01, -depth / 2, depth / 2], [118, 114, 112], PATTERN.tiles);
  pile.add([-half, half, 0, kerb + 0.14, -depth / 2, -depth / 2 + 0.3], CITY.kerbColor);
  for (const side of [-1, 1]) pile.add([side * 5.6 - 1.2, side * 5.6 + 1.2, 0, kerb + 0.016, 2, depth / 2], [226, 220, 202], PATTERN.net, { extra: 0.9 });
  // The roof over the pumps, with lights under it and stripes around it.
  const [x0, x1, z0, z1, high] = [-7.4, 7.4, -4.6, 4.4, kerb + 4.7];
  pile.add([x0, x1, high, high + 0.75, z0, z1], white);
  [orange, green, red].forEach((color, i) => pile.add([x0 - 0.02, x1 + 0.02, high + 0.1 + i * 0.19, high + 0.24 + i * 0.19, z0 - 0.02, z1 + 0.02], color));
  pile.add([x0 - 0.08, x0 + 1.9, high - 0.35, high + 1.1, z1 + 0.02, z1 + 0.12], white, PATTERN.logo, { extra: logoOf('eleven', 0) });
  pile.add([-3.6, 7, high + 0.05, high + 0.72, z1 + 0.02, z1 + 0.08], white, PATTERN.sign, { extra: signOf('Aegyptopetrol', 'dark') });
  for (const x of [-5, -1.7, 1.7, 5]) for (const z of [-2.4, 0, 2.2]) {
    pile.add([x - 0.5, x + 0.5, high - 0.04, high, z - 0.3, z + 0.3], [255, 248, 226], PATTERN.glow);
  }
  // Two islands with two pumps each.
  for (const x of [-3.6, 3.6]) {
    pile.add([x - 0.55, x + 0.55, 0, kerb + 0.16, -3.4, 3.2], white, PATTERN.plain);
    for (const z of [-2.9, 2.7]) pile.add([x - 0.14, x + 0.14, kerb, high, z - 0.14, z + 0.14], [206, 206, 202], PATTERN.metal, solid);
    for (const z of [-1.5, 1.3]) {
      pile.add([x - 0.3, x + 0.3, kerb + 0.16, kerb + 1.9, z - 0.45, z + 0.45], white, PATTERN.plain, solid);
      pile.add([x - 0.32, x + 0.32, kerb + 0.16, kerb + 0.75, z - 0.47, z + 0.47], [62, 64, 74]);
      pile.add([x - 0.33, x + 0.33, kerb + 1.9, kerb + 2.25, z - 0.55, z + 0.55], [62, 64, 74], PATTERN.sign, { extra: signOf('Petrol', 'gold') });
      if (detail) continue;
      for (const side of [-1, 1]) {
        const at = (/** @type {number} */ near, /** @type {number} */ far) => [x + Math.min(side * near, side * far), x + Math.max(side * near, side * far)];
        pile.add([...at(0.3, 0.32), kerb + 1.3, kerb + 1.66, z - 0.28, z + 0.28], [128, 222, 160], PATTERN.screen, { extra: 9 });
        [green, orange, red].forEach((color, i) => {
          pile.add([...at(0.3, 0.38), kerb + 0.95, kerb + 1.16, z - 0.3 + i * 0.22, z - 0.18 + i * 0.22], color);
          pile.add([...at(0.36, 0.42), kerb + 0.3, kerb + 1, z - 0.26 + i * 0.22, z - 0.23 + i * 0.22], HOUSE.dark); // the hose
        });
      }
    }
    pile.round(x, kerb + 0.16, 0, 0.17, 0.6, 'pole', green, PATTERN.metal, solid);
  }
  // The tall sign by the street, with the prices.
  const [signX, signZ] = [half - 1.3, depth / 2 - 0.9];
  for (const side of [-0.8, 0.8]) pile.add([signX + side - 0.08, signX + side + 0.08, kerb, kerb + 6.6, signZ - 0.08, signZ + 0.08], [206, 206, 202], PATTERN.metal, solid);
  pile.add([signX - 0.95, signX + 0.95, kerb + 4.7, kerb + 6.6, signZ - 0.12, signZ + 0.12], white, PATTERN.logo, { extra: logoOf('eleven', 0) });
  ['Petrol 3.19', 'Diesel 3.45', 'Oil 9.99'].forEach((text, i) => pile.add([signX - 0.95, signX + 0.95, kerb + 4.1 - i * 0.55, kerb + 4.6 - i * 0.55, signZ - 0.1, signZ + 0.1], [44, 46, 54], PATTERN.sign, { extra: signOf(text, 'gold') }));
  if (detail) return;
  // Air and water, buckets to clean windows, and cones.
  pile.add([-half + 0.5, -half + 1.1, kerb, kerb + 1.3, -depth / 2 + 0.6, -depth / 2 + 1.1], red, PATTERN.plain, solid);
  pile.add([-half + 0.52, -half + 1.08, kerb + 0.9, kerb + 1.2, -depth / 2 + 1.1, -depth / 2 + 1.12], white, PATTERN.sign, { extra: signOf('Air', 'dark') });
  for (const [x, z] of [[-6.4, 3.4], [6.3, -3.9], [half - 2.8, -depth / 2 + 1.6]]) {
    pile.round(x, kerb, z, 0.17, 0.5, 'cone', orange);
    pile.round(x, kerb + 0.2, z, 0.125, 0.07, 'pole', white);
  }
  addFlowers(pile, half - 0.6, kerb, -depth / 2 + 0.9, 1.4, random);
}

// ============================================================================

/** @param {Ground} ground @param {number} detail */
export function buildGround(ground, detail) {
  const pile = Object.assign(createPile(), { part: PART.outside });
  ({ tennis: buildTennis, seker: buildSeker, pool: buildPool, station: buildStation })[ground.sort](pile, ground, detail, createRandom(ground.seed));
  return pile.blocks;
}

/** What people can stand on, besides the ground itself. @param {Ground} ground @returns {Surface[]} */
export function listSurfaces(ground) {
  if (ground.sort !== 'pool') return [];
  const { deck, floor, basin: { x0, x1, z0, z1 }, front, gate, stairs, ladder } = POOL;
  const flat = { slopeZ: 0, hole: null };
  return [
    ...listDeck(ground).map((part) => ({ ...part, y: deck, ...flat })),
    { x0, x1, z0, z1, y: floor, ...flat },
    { x0, x1: x0 + ladder, z0: z0 + 1, z1, y: floor, slopeZ: (deck - floor) / (z1 - z0 - 1), hole: null },
    { x0: -gate, x1: gate, z0: front, z1: front + stairs, y: deck, slopeZ: (kerb - deck) / stairs, hole: null },
  ];
}

/** Water that somebody can wade in: where, and how high it stands. @param {Ground} ground */
export const waterOf = ({ sort }) => (sort === 'pool' ? { ...POOL.basin, y: POOL.water } : null);
