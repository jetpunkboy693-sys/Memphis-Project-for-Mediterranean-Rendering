// Crafts: houses whose owners live from something you can see. They are planned like every other house, only with a deeper yard, and this file fills that yard.
import { pick, PATTERN, shade } from './blocks.js';
import { HOUSE, INTERIOR, YARD } from './config.js';
import { addFish } from './furniture.js';
import { lerp } from './shorthands.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Rect} Rect */
/** yard: the ground behind the house, whose far edge is z0. base: its height. dock: metres that a jetty reaches out behind it, over the water. detail: 0 = from nearby.
 * @typedef {{ pile: Pile, yard: Rect, base: number, dock: number, detail: number, random: () => number }} Craft */

const solid = { solid: true };
const { clay, linen, jars, cloths, woods } = INTERIOR;

/** A barrel with two hoops, full of something. @param {Pile} pile @param {number} x @param {number} y @param {number} z @param {number[]} wood @param {number[] | null} inside */
function addBarrel(pile, x, y, z, wood, inside) {
  pile.round(x, y, z, 0.3, 0.78, 'cushion', wood, PATTERN.wood, solid);
  for (const up of [0.12, 0.58]) pile.round(x, y + up, z, 0.303, 0.06, 'pole', [92, 96, 100], PATTERN.metal);
  if (inside) pile.round(x, y + 0.76, z, 0.2, 0.03, 'pole', inside, PATTERN.water);
}

/** A boat of papyrus bundles, with both ends bent up. @param {Pile} pile @param {number} x @param {number} y @param {number} z its middle @param {number} long @param {boolean} [runsAlongZ] */
export function addReedBoat(pile, x, y, z, long, runsAlongZ = true) {
  const reed = [198, 172, 104];
  const half = long / 2;
  for (const [from, to, up, wide] of [[-0.62, 0.62, 0, 0.5], [-0.84, -0.6, 0.1, 0.38], [0.6, 0.84, 0.1, 0.38], [-0.96, -0.82, 0.3, 0.24], [0.82, 0.96, 0.3, 0.24], [-1, -0.94, 0.52, 0.14], [0.94, 1, 0.52, 0.14]]) {
    const box = [-wide, wide, y + up, y + up + 0.3, from * half, to * half];
    pile.add(runsAlongZ ? [x + box[0], x + box[1], box[2], box[3], z + box[4], z + box[5]] : [x + box[4], x + box[5], box[2], box[3], z + box[0], z + box[1]], shade(reed, 1 - up * 0.2), PATTERN.reed, { solid: up < 0.2, flare: 0.05 });
  }
  for (const at of [-0.5, -0.15, 0.2, 0.5]) { // ropes around the bundles
    const box = [-0.565, 0.565, y + 0.02, y + 0.325, at * half - 0.03, at * half + 0.03];
    pile.add(runsAlongZ ? [x + box[0], x + box[1], box[2], box[3], z + box[4], z + box[5]] : [x + box[4], x + box[5], box[2], box[3], z + box[0], z + box[1]], [126, 88, 54]);
  }
}

const DECK = 0.16; // metres that planks lie above the yard
/** Where people can stand in a yard besides the ground: the landing and the jetty of fishers. @param {number} craft as in buildings.bin @param {import('./cityLayout.js').Lot} lot @returns {import('./buildings.js').Surface[]} */
export function listDecks(craft, { width, depth, dock = 0 }) {
  if (CRAFTS[craft - 1].name !== 'fisher') return [];
  const [back, y] = [-depth / 2 + 0.1, HOUSE.kerb + 0.015 + DECK];
  const landing = { x0: -width / 2 + 0.5, x1: width / 2 - 0.5, z0: back, z1: back + 2, y, slopeZ: 0, hole: null };
  return dock ? [landing, { ...landing, x0: -1.2, x1: 1.2, z0: back - dock, z1: back }] : [landing];
}

/** What each craft puts into the yard. The order is the number in buildings.bin: only ever add to the end. @type {{ name: string, build: (craft: Craft) => void }[]} */
export const CRAFTS = [
  { name: 'fisher', build({ pile, yard: { x0, x1, z0, z1 }, base, dock, detail, random }) {
    const wood = [150, 112, 74];
    const middle = (x0 + x1) / 2;
    // A landing of planks along the far edge, and a jetty from it over the water.
    pile.add([x0 + 0.2, x1 - 0.2, 0, base + DECK, z0, z0 + 2], wood, PATTERN.wood);
    for (let z = z0 - 1; dock && z > z0 - dock; z -= 3) for (const side of [-1, 1]) pile.round(middle + side * 1.1, base - 5, z, 0.13, 5.9, 'pole', shade(wood, 0.7), PATTERN.wood, solid);
    if (dock) pile.add([middle - 1.2, middle + 1.2, base, base + DECK, z0 - dock, z0], wood, PATTERN.wood);
    for (const side of [-1, 1]) pile.round(middle + side * 2, base, z0 + 0.25, 0.12, 0.85, 'pole', shade(wood, 0.72), PATTERN.wood, solid); // to tie boats to
    // Barrels of fish, with tails that look out.
    for (const [x, z] of [[x0 + 0.7, z0 + 2.5], [x0 + 1.4, z0 + 2.42], [x0 + 0.75, z0 + 3.2]]) {
      addBarrel(pile, x, base, z, pick(woods, random), [92, 128, 140]);
      if (!detail) for (const [offX, offZ] of [[-0.08, 0.05], [0.09, -0.02], [0, -0.1]]) pile.taper([x + offX - 0.07, x + offX + 0.07, base + 0.74, base + 0.96, z + offZ - 0.015, z + offZ + 0.015], -0.03, 0, pick([[150, 168, 178], [196, 140, 112], [124, 146, 130]], random), PATTERN.scales);
    }
    // Fish that dry on a rack, and a net beside it.
    const [rackX, rackZ] = [x1 - 1.9, z0 + 3];
    for (const side of [-1, 1]) pile.round(rackX + side * 1.3, base, rackZ, 0.05, 1.7, 'pole', wood, PATTERN.wood, solid);
    for (const up of [1.1, 1.62]) {
      pile.add([rackX - 1.35, rackX + 1.35, base + up, base + up + 0.05, rackZ - 0.025, rackZ + 0.025], wood, PATTERN.wood);
      if (!detail) for (let i = 0; i < 7; i++) addFish(pile, rackX - 1.1 + i * 0.36, base + up - 0.36, rackZ, 0.34, random, true);
    }
    pile.add([rackX - 1.3, rackX + 1.3, base + 0.1, base + 1.5, rackZ + 0.5, rackZ + 0.52], [200, 184, 148], PATTERN.net, { extra: 0.14 });
    for (const side of [-1, 1]) pile.round(rackX + side * 1.3, base, rackZ + 0.51, 0.04, 1.55, 'pole', wood, PATTERN.wood);
    if (dock) addReedBoat(pile, middle + 2.1, base - 1.95, z0 - dock + 3, 4.2);
    else addReedBoat(pile, middle - 0.6, base + 0.16, z0 + 1, 4.2, false);
  } },

  { name: 'potter', build({ pile, yard: { x0, x1, z0 }, base, detail, random }) {
    const [x, z] = [x1 - 1.7, z0 + 1.7]; // the kiln, with a fire below and smoke holes on top
    pile.round(x, base, z, 1.25, 1.2, 'pole', shade(clay, 0.94), PATTERN.bricks, solid);
    pile.round(x, base + 1.2, z, 1.25, 1.3, 'dovecote', clay, PATTERN.bricks);
    pile.add([x - 0.36, x + 0.36, base, base + 0.7, z + 1.05, z + 1.28], HOUSE.dark);
    pile.add([x - 0.26, x + 0.26, base + 0.02, base + 0.28, z + 1.1, z + 1.3], INTERIOR.ember, PATTERN.glow, { extra: 1 });
    for (let row = 0; row < 3; row++) for (let i = 0; i < (detail ? 3 : 6); i++) { // pots in the sun
      const size = lerp(0.14, 0.24, random());
      pile.round(x0 + 0.5 + i * 0.62, base, z0 + 0.5 + row * 0.66, size, size * lerp(1.8, 2.8, random()), pick(['jar', 'vase', 'bowl', 'pot'], random), shade(pick(jars, random), lerp(0.9, 1.1, random())), PATTERN.plain, { solid: row === 0 });
    }
    if (detail) return;
    const [wheelX, wheelZ] = [x0 + 1.3, z0 + 3]; // a wheel with a pot on it
    pile.round(wheelX, base, wheelZ, 0.1, 0.45, 'pole', HOUSE.wood, PATTERN.wood);
    pile.round(wheelX, base + 0.45, wheelZ, 0.38, 0.08, 'pole', [166, 150, 128], PATTERN.plain, solid);
    pile.round(wheelX, base + 0.53, wheelZ, 0.16, 0.34, 'vase', shade(clay, 0.9));
    pile.round(wheelX + 0.75, base, wheelZ, 0.2, 0.36, 'cushion', linen);
  } },

  { name: 'pigeons', build({ pile, yard: { x0, x1, z0 }, base, detail, random }) { // tall cones full of holes, as farmers by the Nile still build them
    [[x0 + 1.7, z0 + 1.6, 6.4], [x1 - 1.8, z0 + 1.7, 5.4], [(x0 + x1) / 2, z0 + 1.7, 4.6]].slice(0, x1 - x0 > 13 ? 3 : 2).forEach(([x, z, high]) => {
      const color = shade([222, 190, 146], lerp(0.95, 1.06, random()));
      pile.round(x, base, z, 1.3, high, 'dovecote', color, PATTERN.wall, solid);
      pile.round(x, base + high - 0.05, z, 0.5, 0.4, 'dome', shade(color, 1.1));
      pile.round(x, base + 0.7, z, 1.32, 0.18, 'pole', [170, 80, 52]);
      for (let ring = 0; ring < 4; ring++) for (let i = 0; i < 8; i++) {
        const [angle, up] = [((i + (ring % 2) / 2) / 8) * Math.PI * 2, base + high * (0.3 + ring * 0.15)];
        const far = 1.3 * [0.985, 0.94, 0.84, 0.71][ring] - 0.06;
        const [atX, atZ] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
        pile.round(atX, up, atZ, 0.11, 0.18, 'pole', HOUSE.dark);
        if (!detail && ring % 2 === 0) pile.add([atX + Math.cos(angle) * 0.2 - 0.04, atX + Math.cos(angle) * 0.2 + 0.04, up - 0.06, up, atZ + Math.sin(angle) * 0.2 - 0.04, atZ + Math.sin(angle) * 0.2 + 0.04], HOUSE.wood); // perches
        if (!detail && random() < 0.2) {
          const [birdX, birdZ] = [x + Math.cos(angle) * (far + 0.22), z + Math.sin(angle) * (far + 0.22)];
          const bird = pick([[236, 234, 230], [150, 156, 170], [196, 176, 158]], random);
          pile.oval([birdX - 0.08, birdX + 0.08, up, up + 0.14, birdZ - 0.13, birdZ + 0.13], 'ball', bird);
          pile.round(birdX, up + 0.1, birdZ + 0.1, 0.05, 0.1, 'ball', shade(bird, 0.9));
        }
      }
    });
  } },

  { name: 'weaver', build({ pile, yard: { x0, x1, z0 }, base, detail, random }) {
    // Vats of dye, and long cloths in the same colours.
    cloths.slice(0, 4).forEach((color, i) => {
      const [x, z] = [x0 + 0.8 + i * 1.15, z0 + 0.8];
      pile.round(x, base, z, 0.46, 0.62, 'pot', INTERIOR.stone, PATTERN.plain, solid);
      pile.round(x, base + 0.56, z, 0.42, 0.04, 'pole', color, PATTERN.water);
    });
    const [from, to] = [x0 + 0.5, x1 - 0.5];
    for (const z of [z0 + 2, z0 + 3.1]) {
      for (let x = from; x <= to + 0.1; x += (to - from) / 3) pile.round(x, base, z, 0.05, 2.5, 'pole', HOUSE.wood, PATTERN.wood, solid);
      pile.add([from, to, base + 2.42, base + 2.45, z - 0.015, z + 0.015], HOUSE.dark);
      for (let x = from + 0.3; x < to - 1; x += 1.25) {
        const color = pick(cloths, random);
        for (const [top, low] of detail ? [[0, 1]] : [[0, 0.5], [0.5, 1]]) pile.add([x, x + 1, base + 2.43 - 1.9 * low, base + 2.43 - 1.9 * top, z - 0.012, z + 0.012], shade(color, 1.1), PATTERN.laundry, { extra: 1.9 * ((top + low) / 2) });
      }
    }
    const x = x1 - 1.2; // a loom
    for (const side of [-0.8, 0.8]) pile.add([x + side - 0.05, x + side + 0.05, base, base + 1.7, z0 + 0.5, z0 + 0.6], HOUSE.wood, PATTERN.wood, solid);
    for (const up of [0.35, 1.6]) pile.add([x - 0.85, x + 0.85, base + up, base + up + 0.09, z0 + 0.5, z0 + 0.6], HOUSE.wood, PATTERN.wood);
    pile.add([x - 0.7, x + 0.7, base + 0.9, base + 1.6, z0 + 0.54, z0 + 0.56], linen, PATTERN.reed);
    pile.add([x - 0.7, x + 0.7, base + 0.44, base + 0.95, z0 + 0.535, z0 + 0.565], pick(cloths, random), PATTERN.rug);
  } },

  { name: 'brewer', build({ pile, yard: { x0, x1, z0 }, base, detail, random }) { // big vats over fires, and rows of jars to let the beer rest
    for (let i = 0; i < 3; i++) {
      const [x, z] = [x0 + 1.1 + i * 1.75, z0 + 1.1];
      pile.round(x, base, z, 0.8, 0.45, 'pole', shade(clay, 0.85), PATTERN.bricks, solid);
      pile.round(x, base + 0.45, z, 0.74, 1, 'jar', shade(clay, 1.1), PATTERN.plain, solid);
      pile.round(x, base + 1.34, z, 0.37, 0.04, 'pole', [206, 156, 76], PATTERN.water);
      pile.add([x - 0.2, x + 0.2, base + 0.04, base + 0.3, z + 0.72, z + 0.82], INTERIOR.ember, PATTERN.glow, { extra: 1 });
    }
    for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) {
      const x = x0 + 0.5 + i * 0.5;
      if (x > x1 - 2.4) break;
      pile.round(x, base, z0 + 2.9 + row * 0.55, 0.19, 0.72, 'jar', pick(jars, random), PATTERN.plain, { solid: !(i % 2) });
      if (!detail) pile.round(x, base + 0.7, z0 + 2.9 + row * 0.55, 0.11, 0.09, 'dome', HOUSE.gold);
    }
    for (const [x, z, up] of [[x1 - 0.7, z0 + 0.8, 0], [x1 - 1.3, z0 + 0.9, 0], [x1 - 1, z0 + 0.85, 0.42]]) pile.round(x, base + up, z, 0.3, 0.52, 'cushion', shade([214, 182, 112], lerp(0.9, 1.05, random())), PATTERN.cloth, { solid: !up, extra: 9 }); // barley
  } },

  { name: 'bees', build({ pile, yard: { x0, x1, z0 }, base, detail, random }) { // hives are long clay pipes that lie on top of each other, and the whole yard blooms
    const wall = { from: x0 + 0.6, to: x1 - 0.6 };
    pile.add([wall.from, wall.to, base, base + 0.35, z0 + 0.2, z0 + 1.3], INTERIOR.stone, PATTERN.bricks, solid);
    for (let row = 0; row < 3; row++) for (let x = wall.from + 0.3 + (row % 2) * 0.25; x < wall.to - 0.25; x += 0.5) {
      const y = base + 0.36 + row * 0.4;
      pile.add([x - 0.22, x + 0.22, y, y + 0.38, z0 + 0.25, z0 + 1.25], shade([206, 166, 118], lerp(0.92, 1.06, random())), PATTERN.plain, { solid: row === 0, flare: -0.02 });
      pile.round(x, y + 0.14, z0 + 1.24, 0.045, 0.08, 'pole', HOUSE.dark);
    }
    pile.add([wall.from - 0.1, wall.to + 0.1, base + 1.58, base + 1.68, z0 + 0.1, z0 + 1.45], [176, 148, 92], PATTERN.reed);
    for (let i = 0; i < (detail ? 0 : 34); i++) {
      const [x, z] = [lerp(x0 + 0.4, x1 - 0.4, random()), z0 + lerp(1.9, 3.6, random())];
      pile.round(x, base, z, 0.1, lerp(0.2, 0.36, random()), 'ball', YARD.greens[1], PATTERN.leaves);
      pile.blossom(x, base + 0.42, z, 0.12, pick(INTERIOR.blossoms, random));
    }
    for (let i = 0; i < (detail ? 0 : 12); i++) { // bees
      const [x, y, z] = [lerp(x0 + 0.6, x1 - 0.6, random()), base + lerp(0.6, 1.7, random()), z0 + lerp(1.4, 2.6, random())];
      pile.add([x - 0.025, x + 0.025, y, y + 0.035, z - 0.018, z + 0.018], i % 2 ? [236, 182, 50] : [60, 44, 30]);
    }
  } },
];
