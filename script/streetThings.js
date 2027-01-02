// Street things: streetlights, traffic lights, planters, and what stands in alleys and boulevards. Each is a list of blocks around a spot, with its front to +z.
// detail: 0 = from nearby, 1 = from further away.
import { createPile, PART, pick, PATTERN, shade } from './blocks.js';
import { alleySide, alleyWay, listBeds, listLanterns, listStalls } from './cityLayout.js';
import { CITY, HOUSE, INTERIOR, YARD } from './config.js';
import { addFlowers, CROPS, PIECES } from './furniture.js';
import { createRandom, lerp } from './shorthands.js';
import { signOf } from './signs.js';

/** @typedef {import('./blocks.js').Block} Block */

const startPile = () => Object.assign(createPile(), { part: PART.outside });
const { kerb, iron } = CITY;

/** A streetlight on the kerb, with one arm over the street (+z) and one over the sidewalk. @param {number} detail @returns {Block[]} */
export function buildLight(detail) {
  const pile = startPile();
  const { high, arm } = CITY.lights;
  pile.round(0, kerb, 0, 0.17, 0.42, 'vase', iron, PATTERN.metal, { solid: true });
  pile.round(0, kerb, 0, 0.065, high, 'pole', iron, PATTERN.metal, { solid: true });
  if (!detail) for (const y of [0.9, high - 0.35]) pile.round(0, kerb + y, 0, 0.095, 0.1, 'ball', HOUSE.gold, PATTERN.metal);
  pile.round(0, kerb + high, 0, 0.1, 0.26, 'dome', HOUSE.gold, PATTERN.metal);
  pile.add([-0.03, 0.03, kerb + high - 0.06, kerb + high + 0.01, -arm, arm], iron, PATTERN.metal);
  for (const z of [-arm, arm]) {
    pile.round(0, kerb + high - 0.1, z, 0.25, 0.13, 'lampshade', iron, PATTERN.metal);
    pile.round(0, kerb + high - 0.3, z, 0.15, 0.22, 'ball', CITY.lights.color, PATTERN.glow);
    if (!detail) pile.add([-0.02, 0.02, kerb + high - 0.5, kerb + high - 0.05, z * 0.35 - 0.02, z * 0.35 + 0.02], iron, PATTERN.metal);
  }
  return pile.blocks;
}

/** A traffic light that looks to +z. @param {number} phase 0 or 1 @param {number} detail */
export function buildSignal(phase, detail) {
  const pile = startPile();
  pile.round(0, kerb, 0, 0.13, 0.3, 'pole', iron, PATTERN.metal, { solid: true });
  pile.round(0, kerb, 0, 0.05, 2.5, 'pole', iron, PATTERN.metal, { solid: true });
  const [low, high] = [kerb + 2.35, kerb + 3.3];
  pile.add([-0.17, 0.17, low, high, -0.13, 0.13], shade(iron, 0.8), PATTERN.metal);
  pile.add([-0.2, 0.2, high, high + 0.05, -0.15, 0.24], HOUSE.gold, PATTERN.metal);
  [[224, 62, 46], [238, 176, 52], [72, 190, 112]].forEach((color, i) => {
    const y = high - 0.18 - i * 0.3;
    pile.add([-0.1, 0.1, y - 0.1, y + 0.1, 0.13, 0.16], color, PATTERN.signal, { extra: i + phase * 3 });
    if (!detail) pile.add([-0.13, 0.13, y + 0.1, y + 0.13, 0.13, 0.25], shade(iron, 0.7));
  });
  return pile.blocks;
}

/** A post with the names of two streets. Each board runs along its own street. @param {import('./cityLayout.js').Corner} corner */
export function buildStreetSign({ names, other }) {
  const pile = startPile();
  pile.round(0, kerb, 0, 0.15, 0.4, 'vase', iron, PATTERN.metal, { solid: true });
  pile.round(0, kerb, 0, 0.055, 3.75, 'pole', iron, PATTERN.metal, { solid: true });
  pile.round(0, kerb + 3.75, 0, 0.11, 0.2, 'ball', HOUSE.gold, PATTERN.metal);
  names.forEach((name, i) => {
    const [half, y] = [name.length * 0.11 + 0.12, kerb + 2.72 + i * 0.5];
    const before = pile.blocks.length;
    pile.add([-half - 0.04, half + 0.04, y - 0.04, y + 0.46, -0.03, 0.03], HOUSE.gold, PATTERN.metal);
    pile.add([-half, half, y, y + 0.42, -0.05, 0.05], [30, 62, 92], PATTERN.sign, { extra: signOf(name, 'cream') });
    for (const block of pile.blocks.slice(before)) block.turn = i ? other : 0;
  });
  return pile.blocks;
}

/** A planter, flush with the sidewalk. Its tree and bushes are real plants; see listCityPlants. */
export function buildPlanter() {
  const pile = startPile();
  const { long, wide, high, rim } = CITY.planter;
  pile.add([-long / 2, long / 2, 0, kerb + high * 0.7, -wide / 2, wide / 2], shade(CITY.planterColor, 1.06));
  pile.add([-long / 2 + 0.05, long / 2 - 0.05, 0, kerb + high * 0.9, -wide / 2 + 0.05, wide / 2 - 0.05], shade(CITY.sandstone, 0.96), PATTERN.plain);
  pile.add([-long / 2 + rim, long / 2 - rim, 0, kerb + high, -wide / 2 + rim, wide / 2 - rim], CITY.soil, PATTERN.earth);
  return pile.blocks;
}

/** The middle of a roundabout: a round kerb with flowers around a tree. @param {number} seed @param {number} detail */
export function buildIsland(seed, detail) {
  const random = createRandom(seed);
  const pile = startPile();
  const radius = CITY.roundabout.radius - 3.5;
  pile.round(0, 0, 0, radius, kerb + 0.1, 'pole', CITY.kerbColor);
  pile.round(0, 0, 0, radius - 0.25, kerb + 0.13, 'pole', YARD.lawn, PATTERN.lawn);
  pile.round(0, 0, 0, 1, kerb + 0.5, 'pole', INTERIOR.stone, PATTERN.bricks, { solid: true });
  pile.round(0, kerb + 0.48, 0, 0.82, 0.06, 'pole', YARD.soil, PATTERN.earth);
  if (!detail) for (let i = 0; i < 18; i++) CROPS[2](pile, Math.cos(i / 18 * Math.PI * 2) * 1.6, kerb + 0.13, Math.sin(i / 18 * Math.PI * 2) * 1.6, random);
  return pile.blocks;
}

// ============================================================================
// ALLEYS AND BOULEVARDS
// They run along z. There is always a way through.
// ============================================================================

/** @typedef {ReturnType<typeof startPile>} Pile */
/** @typedef {import('./cityLayout.js').Alley} Alley */

/** An arch with a climbing plant over the entrance of an alley. @param {Pile} pile @param {number} half @param {number} z @param {number} detail @param {() => number} random */
function addArch(pile, half, z, detail, random) {
  const [high, wood, blossom] = [kerb + 2.45, pick(INTERIOR.woods, random), pick(INTERIOR.blossoms, random)];
  for (const side of [-1, 1]) pile.round(side * (half - 0.16), kerb, z, 0.06, 2.45, 'pole', wood, PATTERN.wood, { solid: true });
  pile.add([-half, half, high, high + 0.1, z - 0.06, z + 0.06], wood, PATTERN.wood);
  const bunches = Math.ceil((half * 2) / 0.34);
  for (let i = 0; i <= bunches; i++) {
    const x = lerp(-half + 0.1, half - 0.1, i / bunches);
    pile.round(x, high - 0.16 - Math.abs(x) * 0.16 + random() * 0.12, z + (random() - 0.5) * 0.2, lerp(0.26, 0.38, random()), lerp(0.34, 0.5, random()), 'ball', shade(INTERIOR.leaf, lerp(0.9, 1.15, random())), PATTERN.leaves);
    if (!detail) for (const offZ of [-0.34, 0.34]) pile.blossom(x + (random() - 0.5) * 0.2, high - Math.abs(x) * 0.16 + random() * 0.2, z + offZ, 0.11, blossom, 1);
  }
}

/** A narrow alley between two houses: worn paving with a drain, and small bins, cardboard boxes and bags along one wall. The other side stays free to walk.
 * @param {Pile} pile @param {Alley} alley @param {number} detail @param {() => number} random */
function fillGap(pile, { width, depth }, detail, random) {
  const half = width / 2;
  const front = depth / 2;
  pile.add([-half, half, 0, kerb + 0.03, -front, front], shade(CITY.sandstone, 0.72), PATTERN.paving);
  pile.add([-0.07, 0.07, 0, kerb + 0.034, -front, front], shade(CITY.sandstone, 0.5), PATTERN.bricks);
  const side = random() < 0.5 ? 1 : -1;
  const wall = half - 0.06; // the foot of the houses sticks out a little
  const [fewest, most] = CITY.gap.every;
  for (let z = front - lerp(0.7, 1.6, random()); z > -front + 2; z -= lerp(fewest, most, random())) {
    const chance = random();
    if (chance < 0.42) { // a bin, round or square, with a lid
      const color = pick(CITY.bins, random);
      const [size, high] = [lerp(0.17, 0.2, random()), lerp(0.58, 0.75, random())];
      const x = side * (wall - size);
      if (random() < 0.5) {
        pile.round(x, kerb, z, size, high, 'pole', color, PATTERN.metal, { solid: true });
        pile.round(x, kerb + high, z, size + 0.02, 0.1, 'dome', shade(color, 0.78), PATTERN.metal);
        if (!detail) for (const up of [0.3, 0.7]) pile.round(x, kerb + high * up, z, size + 0.012, 0.03, 'pole', shade(color, 0.8), PATTERN.metal);
      } else {
        pile.add([x - size, x + size, kerb + 0.06, kerb + high, z - size * 1.1, z + size * 1.1], color, PATTERN.metal, { solid: true, flare: 0.02 });
        pile.add([x - size - 0.03, x + size + 0.03, kerb + high, kerb + high + 0.05, z - size * 1.1 - 0.03, z + size * 1.1 + 0.03], shade(color, 0.76), PATTERN.metal);
        if (!detail) for (const end of [-1, 1]) pile.round(x, kerb, z + end * size * 0.8, 0.05, 0.1, 'pole', HOUSE.dark);
      }
      if (!detail && random() < 0.35) pile.round(side * (wall - 0.17), kerb, z - size - 0.24, 0.17, 0.3, 'cushion', shade([84, 80, 88], lerp(0.85, 1.3, random())));
    } else if (chance < 0.9) { // one to three cardboard boxes on top of each other
      let up = kerb;
      const count = 1 + Math.floor(random() * 3);
      for (let i = 0; i < count; i++) {
        const color = pick(CITY.cardboard, random);
        const [wide, high, long] = [lerp(0.13, 0.2, random()), lerp(0.2, 0.34, random()), lerp(0.15, 0.25, random())];
        const [x, atZ] = [side * (wall - wide - random() * 0.03), z + (random() - 0.5) * 0.08];
        pile.add([x - wide, x + wide, up, up + high, atZ - long, atZ + long], color, PATTERN.plain, { solid: i === 0 });
        if (detail) { up += high; continue; }
        pile.add([x - wide - 0.003, x + wide + 0.003, up + high * 0.35, up + high + 0.004, atZ - 0.025, atZ + 0.025], shade(color, 1.22)); // tape
        if (i === count - 1 && random() < 0.5) { // open, with its flaps up
          pile.add([x - wide + 0.02, x + wide - 0.02, up + high, up + high + 0.006, atZ - long + 0.02, atZ + long - 0.02], shade(color, 0.45));
          for (const end of [-1, 1]) pile.add([x - wide, x + wide, up + high, up + high + 0.11, atZ + end * long - 0.008, atZ + end * long + 0.008], shade(color, 1.08));
        }
        up += high;
      }
    } else if (!detail) { // flat boxes that lean on the wall, and a crate
      pile.add([side > 0 ? wall - 0.07 : -wall, side > 0 ? wall : -wall + 0.07, kerb, kerb + 0.7, z - 0.3, z + 0.3], pick(CITY.cardboard, random));
      pile.add([side > 0 ? wall - 0.12 : -wall + 0.07, side > 0 ? wall - 0.07 : -wall + 0.12, kerb, kerb + 0.5, z - 0.22, z + 0.26], pick(CITY.cardboard, random));
    }
  }
  if (!detail) pile.round(-side * (half + 0.01), kerb, lerp(-front + 3, front - 2, random()), 0.045, 3.1, 'pole', shade(iron, 1.5), PATTERN.metal); // a drainpipe
}

/** What a stall sells, and the colour of its roof. fruit: colours of what lies in its crates. @type {{ name: string, color: number[], fruit: number[][], shape: keyof typeof import('./blocks.js').PROFILES, pattern?: number }[]} */
const STALLS = [
  { name: 'Oranges 3', color: [204, 92, 46], fruit: [[226, 122, 46], [240, 150, 62]], shape: 'ball' },
  { name: 'Greens 2', color: [78, 126, 70], fruit: [[96, 140, 66], [132, 164, 96]], shape: 'cushion', pattern: PATTERN.leaves },
  { name: 'Fish 5', color: [58, 98, 150], fruit: [[176, 188, 196], [214, 160, 150]], shape: 'cushion', pattern: PATTERN.scales },
  { name: 'Figs 4', color: [122, 74, 112], fruit: [[104, 68, 102], [136, 92, 120]], shape: 'ball' },
  { name: 'Bread 1', color: [188, 130, 62], fruit: [[196, 132, 70], [214, 156, 92]], shape: 'dome', pattern: PATTERN.bread },
  { name: 'Spices 6', color: [170, 56, 46], fruit: [[204, 148, 52], [170, 72, 44], [126, 112, 60]], shape: 'cone', pattern: PATTERN.earth },
  { name: 'Pots 8', color: [72, 140, 136], fruit: [[176, 116, 78], [74, 112, 156], [150, 72, 52]], shape: 'jar' },
  { name: 'Cloth 9', color: [222, 178, 84], fruit: INTERIOR.cloths, shape: 'pole', pattern: PATTERN.cloth },
];

/** A market stall against the houses: a table with crates, a striped roof that slopes towards the customers, a lamp, and a board with the price. @param {Pile} pile @param {number} side @param {number} out metres from the middle to its back @param {number} z @param {number} detail @param {() => number} random */
function addStall(pile, side, out, z, detail, random) {
  const { name, color, fruit, shape, pattern = PATTERN.plain } = pick(STALLS, random);
  const wood = pick(INTERIOR.woods, random);
  /** From and to, counted from the back of the stall. @param {number} a @param {number} b @returns {[number, number]} */
  const across = (a, b) => (side > 0 ? [out - b, out - a] : [-out + a, -out + b]);
  for (const end of [-1.5, 1.5]) for (const [at, high] of [[0.08, 2.75], [1.9, 2.35]]) pile.round(side * (out - at), kerb, z + end, 0.045, high, 'pole', wood, PATTERN.wood, { solid: at > 1 });
  // Two boards of cloth, each a step lower, in stripes.
  const stripes = detail ? 4 : 8;
  for (let i = 0; i < stripes; i++) for (const [from, to, high] of [[0, 1.05, 2.78], [1, 2.15, 2.58]]) {
    const long = 3.4 / stripes;
    pile.add([...across(from, to), kerb + high, kerb + high + 0.05, z - 1.7 + i * long, z - 1.7 + (i + 1) * long], i % 2 ? INTERIOR.linen : color, PATTERN.cloth, { extra: 9 });
  }
  pile.add([...across(2.12, 2.16), kerb + 2.34, kerb + 2.6, z - 1.7, z + 1.7], color, PATTERN.cloth, { extra: 9 });
  pile.add([...across(0.75, 1.75), kerb + 0.74, kerb + 0.82, z - 1.45, z + 1.45], wood, PATTERN.wood, { solid: true });
  pile.add([...across(0.8, 1.7), kerb, kerb + 0.74, z - 1.4, z + 1.4], color, PATTERN.cloth, { extra: 9, solid: true });
  for (let i = 0; i < 4; i++) for (const row of [0, 1]) {
    const [low, at] = [kerb + 0.82 + (row ? 0 : 0.14), z - 1.08 + i * 0.72];
    const [x0, x1] = row ? across(1.28, 1.7) : across(0.8, 1.24);
    pile.add([x0, x1, low, low + 0.12, at - 0.32, at + 0.32], shade(wood, 1.15), PATTERN.wood);
    const own = fruit[(i + row) % fruit.length];
    if (detail) pile.add([x0 + 0.04, x1 - 0.04, low + 0.1, low + 0.2, at - 0.28, at + 0.28], own, pattern);
    else for (const end of [-0.16, 0.16]) pile.round((x0 + x1) / 2, low + 0.09, at + end, 0.15, lerp(0.16, 0.26, random()), shape, shade(own, lerp(0.92, 1.1, random())), pattern, { extra: 9 });
  }
  pile.round(side * (out - 1.2), kerb + 2.2, z, 0.11, 0.24, 'ball', INTERIOR.lamp, PATTERN.glow);
  if (detail) return;
  pile.add([...across(1.7, 1.74), kerb + 0.24, kerb + 0.6, z - 0.75, z + 0.75], INTERIOR.linen, PATTERN.sign, { extra: signOf(name, 'dark') });
  // Full crates and baskets wait behind the table and beside it.
  for (const end of [-1, 1]) if (random() < 0.7) pile.round(side * (out - 0.36), kerb, z + end * lerp(0.5, 1.2, random()), 0.24, lerp(0.34, 0.5, random()), 'basket', shade(CITY.cardboard[0], lerp(0.9, 1.1, random())), PATTERN.reed);
}

/** A boulevard behind the houses of a block, only for people: patterned paving, beds with trees, lanterns, and lines of small flags. Between the beds stand benches, or on market streets stalls.
 * @param {Pile} pile @param {Alley} alley @param {number} detail @param {() => number} random */
function fillBoulevard(pile, alley, detail, random) {
  const { width, depth, isMarket } = alley;
  const [half, front] = [width / 2, depth / 2];
  const ground = kerb + 0.03;
  const way = CITY.boulevard.way / 2; // from the middle to where beds and stalls may begin
  pile.add([-half, half, 0, ground, -front, front], shade(CITY.sandstone, 1.02), PATTERN.paving);
  for (const side of [-1, 1]) pile.add([side * (way - 0.2) - 0.07, side * (way - 0.2) + 0.07, 0, ground + 0.004, -front, front], CITY.kerbColor, PATTERN.bricks);
  for (const { side, z } of listBeds(alley)) {
    const [x0, x1] = [Math.min(side * (half - 1.5), side * (half - 0.04)), Math.max(side * (half - 1.5), side * (half - 0.04))];
    pile.add([x0, x1, 0, kerb + 0.26, z - 1.7, z + 1.7], CITY.planterColor, PATTERN.bricks, { solid: true });
    pile.add([x0 + 0.09, x1 - 0.09, 0, kerb + 0.28, z - 1.61, z + 1.61], YARD.soil, PATTERN.earth);
    if (!detail) for (let at = -1.4; at <= 1.4; at += 0.35) CROPS[2](pile, side * (half - (random() < 0.5 ? 0.3 : 1.25)), kerb + 0.27, z + at, random);
    // A bench in front of every second bed.
    if (detail || (Math.round(z / 4) + (side > 0 ? 1 : 0)) % 2) continue;
    const wood = pick(INTERIOR.woods, random);
    const [a, b] = [Math.min(side * (half - 1.56), side * (half - 1.9)), Math.max(side * (half - 1.56), side * (half - 1.9))];
    pile.add([a, b, kerb + 0.4, kerb + 0.47, z - 0.8, z + 0.8], wood, PATTERN.wood, { solid: true });
    for (const end of [-0.65, 0.6]) pile.add([a + 0.03, b - 0.03, kerb, kerb + 0.4, z + end, z + end + 0.07], shade(wood, 0.8), PATTERN.wood);
  }
  for (const { side, z } of listStalls(alley)) {
    if (isMarket) addStall(pile, side, half - 0.06, z, detail, random);
    else if (!detail) addFlowers(pile, side * (half - 0.5), kerb, z, lerp(1.2, 1.6, random()), random);
  }
  const { high } = CITY.boulevard;
  for (const z of listLanterns(alley)) {
    // A medallion in the paving, two posts with a lantern each, and flags between them.
    pile.round(0, 0, z, 1.3, ground + 0.006, 'pole', CITY.kerbColor, PATTERN.tiles);
    pile.round(0, 0, z, 1, ground + 0.01, 'pole', [74, 112, 156], PATTERN.tiles);
    pile.round(0, 0, z, 0.5, ground + 0.014, 'pole', HOUSE.gold);
    for (const side of [-1, 1]) {
      const x = side * (way - 0.2);
      pile.round(x, kerb, z, 0.1, 0.3, 'vase', iron, PATTERN.metal, { solid: true });
      pile.round(x, kerb, z, 0.04, high + 0.5, 'pole', iron, PATTERN.metal, { solid: true });
      pile.add([Math.min(x, x - side * 0.3), Math.max(x, x - side * 0.3), kerb + high + 0.24, kerb + high + 0.28, z - 0.02, z + 0.02], iron, PATTERN.metal);
      pile.round(x - side * 0.26, kerb + high + 0.08, z, 0.14, 0.12, 'lampshade', HOUSE.gold, PATTERN.metal);
      pile.round(x - side * 0.26, kerb + high - 0.06, z, 0.1, 0.18, 'ball', INTERIOR.lamp, PATTERN.glow);
    }
    if (detail) continue;
    // On market streets they hang closer together, and from wall to wall.
    const [reach, count] = isMarket ? [half - 0.3, 18] : [way - 0.2, 9];
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const [x, y] = [lerp(-reach, reach, t), kerb + high + 0.5 - Math.sin(t * Math.PI) * 0.3];
      pile.add([x - reach / count, x + reach / count, y - 0.006, y + 0.006, z - 0.006, z + 0.006], HOUSE.dark);
      pile.add([x - 0.1, x + 0.1, y - 0.26, y, z - 0.008, z + 0.008], pick(CITY.flags, random), PATTERN.laundry, { extra: 0.16 });
    }
  }
  for (const end of [-1, 1]) addArch(pile, half, end * (front - 0.5), detail, random);
}

/** @param {Alley} alley @param {number} detail */
export function buildAlley(alley, detail) {
  const { width, depth, sort, reach, seed } = alley;
  const random = createRandom(seed);
  const pile = startPile();
  const half = width / 2;
  if (sort === 'gap') {
    fillGap(pile, alley, detail, random);
    return pile.blocks;
  }
  if (sort === 'boulevard') {
    fillBoulevard(pile, alley, detail, random);
    return pile.blocks;
  }

  // Between two houses: a path from the sidewalk, green on both sides, an arch with a climbing plant over the entrance, and a line of small lamps.
  // Bushes and trees stand here too; those are real plants, see cityLayout.js.
  const way = alleyWay(alley);
  // Just below the sidewalk, which covers the end of the path.
  pile.add([-way / 2, way / 2, 0, kerb - 0.005, -depth / 2, depth / 2 + reach + 0.3], CITY.sandstone, PATTERN.paving);
  for (const side of [-1, 1]) for (let z = -depth / 2 + 0.5; z < depth / 2 - 0.5; z += detail ? 1.3 : 0.62) {
    const edge = side * alleySide(alley, side, z); // metres from the middle to the plot
    const x = side * (edge + 0.2);
    if (edge + 0.2 < way / 2 + 0.25) continue;
    if (detail) {
      pile.round(x, kerb, z, 0.3, 0.55, 'ball', YARD.greens[1], PATTERN.leaves);
      continue;
    }
    const chance = random();
    if (chance < 0.22) addFlowers(pile, x, kerb, z, lerp(1, 1.45, random()), random);
    else if (chance < 0.52) {
      const size = lerp(0.2, 0.32, random());
      pile.round(x, kerb - 0.04, z, size, size * 1.7, 'ball', shade(INTERIOR.leaf, lerp(0.95, 1.2, random())), PATTERN.leaves);
      for (let i = 0; i < 5; i++) pile.blossom(x + Math.cos(i * 1.4) * size * 0.85, kerb + size * (0.8 + i * 0.17), z + Math.sin(i * 1.4) * size * 0.85, 0.085, pick(INTERIOR.blossoms, random), 0.9);
    } else pick(CROPS.slice(2), random)(pile, x, kerb - 0.02, z, random);
    // A second row in front of it, where the alley is wide.
    if (edge > way / 2 + 0.75 && random() < 0.75) CROPS[2](pile, side * (edge - 0.3), kerb - 0.02, z + 0.3, random);
  }
  const [front, high] = [depth / 2 - 1.1, kerb + 2.45];
  addArch(pile, half, front, detail, random);
  if (detail) return pile.blocks;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    pile.round(0, high - 0.1 - Math.sin(t * Math.PI) * 0.25, lerp(front, -depth / 2 + 1, t), 0.06, 0.1, 'ball', INTERIOR.lamp, PATTERN.glow);
  }
  return pile.blocks;
}

/** The corner of a block that a roundabout cuts off, or a small gap in a row: grass, bushes and a bench. @param {import('./cityLayout.js').Garden} garden @param {number} detail */
export function buildPocketGarden({ width, depth, seed }, detail) {
  const random = createRandom(seed);
  const pile = startPile();
  const [halfX, halfZ] = [width / 2 - 0.3, depth / 2 - 0.3];
  pile.add([-halfX, halfX, 0, kerb + 0.06, -halfZ, halfZ], CITY.kerbColor);
  pile.add([-halfX + 0.14, halfX - 0.14, 0, kerb + 0.08, -halfZ + 0.14, halfZ - 0.14], YARD.lawn, PATTERN.lawn);
  if (detail) return pile.blocks;
  for (let z = -halfZ + 0.6; z < halfZ - 0.4; z += 0.7) for (const side of [-1, 1]) if (random() < 0.75) pick(CROPS.slice(2), random)(pile, side * (halfX - 0.45), kerb + 0.08, z, random);
  PIECES.bench.build({ random, flowers: () => {},
    box: ([a0, a1, low, top, b0, b1], ...rest) => pile.add([a0 - 0.65, a1 - 0.65, kerb + 0.08 + low, kerb + 0.08 + top, halfZ - 1.6 + b0, halfZ - 1.6 + b1], ...rest),
    round: ([a, b, low, radius, tall], profile, ...rest) => pile.round(a - 0.65, kerb + 0.08 + low, halfZ - 1.6 + b, radius, tall, profile, ...rest),
  }, 1.3);
  return pile.blocks;
}
