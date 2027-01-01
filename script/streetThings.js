// Street things: streetlights, traffic lights, planters, and what stands in the alleys. Each is a list of blocks around a spot, with its front to +z.
// detail: 0 = from nearby, 1 = from further away.
import { createPile, PART, pick, PATTERN, shade } from './blocks.js';
import { alleySide, alleyWay } from './cityLayout.js';
import { CITY, HOUSE, INTERIOR, YARD } from './config.js';
import { addFlowers, CROPS, PIECES } from './furniture.js';
import { createRandom, lerp } from './shorthands.js';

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
// ALLEYS
// They run along z. Nothing stands in their middle, so that there is always a way through.
// ============================================================================

/** @param {ReturnType<typeof startPile>} pile @param {number} x @param {number} z @param {number} side 1 or -1: the wall it stands at @param {() => number} random */
function addDumpster(pile, x, z, side, random) {
  const color = pick(CITY.dumpster, random);
  const box = (/** @type {number[]} */ [x0, x1, y0, y1, z0, z1], /** @type {number[]} */ own, flare = 0, solid = false, lean = 0) => pile.add([x + x0, x + x1, kerb + y0, kerb + y1, z + z0, z + z1], own, PATTERN.metal, { flare, solid, lean, extra: 2 });
  box([-0.5, 0.5, 0.14, 1.05, -0.85, 0.85], color, 0.07, true);
  for (const at of [-0.8, -0.3, 0.3, 0.8]) box([-0.56, 0.56, 0.2, 1, at - 0.035, at + 0.035], shade(color, 0.82), 0.05);
  const isOpen = random() < 0.35;
  if (isOpen) { // bags look out of it
    for (const at of [-0.45, 0.1, 0.5]) pile.round(x, kerb + 0.85, z + at, 0.3, 0.42, 'cushion', shade([78, 74, 82], lerp(0.85, 1.25, random())));
    box([side * 0.54 - 0.03, side * 0.54 + 0.03, 1.05, 1.85, -0.88, 0.88], shade(color, 0.72));
  } else for (const at of [-0.44, 0.44]) box([-0.6, 0.6, 1.07, 1.13, at - 0.42, at + 0.42], shade(color, 0.72), 0, false, side * -0.12);
  for (const at of [-0.65, 0.65]) for (const wide of [-0.4, 0.4]) pile.round(x + wide, kerb, z + at, 0.08, 0.15, 'pole', HOUSE.dark);
  if (random() < 0.6) for (const at of [1.15, 1.55]) pile.round(x + side * 0.1, kerb, z + at, lerp(0.2, 0.3, random()), lerp(0.35, 0.5, random()), 'cushion', shade([78, 74, 82], lerp(0.85, 1.3, random())));
}

/** @param {import('./cityLayout.js').Alley} alley @param {number} detail */
export function buildAlley(alley, detail) {
  const { width, depth, isPretty, reach, seed } = alley;
  const random = createRandom(seed);
  const pile = startPile();
  const half = width / 2;
  if (!isPretty) {
    // Behind the houses of a block: worn paving with a drain, dumpsters, crates and lamps on posts.
    pile.add([-half, half, 0, kerb + 0.03, -depth / 2, depth / 2], shade(CITY.sandstone, 0.74), PATTERN.paving);
    pile.add([-0.14, 0.14, 0, kerb + 0.034, -depth / 2, depth / 2], shade(CITY.sandstone, 0.52), PATTERN.bricks);
    const count = Math.floor((depth - 6) / CITY.dumpsters);
    for (let i = 0; i <= count; i++) {
      const [z, side] = [lerp(-depth / 2 + 4, depth / 2 - 4, count ? i / count : 0.5) + (random() - 0.5) * 2, random() < 0.5 ? 1 : -1];
      addDumpster(pile, side * (half - 0.68), z, side, random);
      if (detail) continue;
      const across = -side * (half - 0.4);
      for (let n = 0; n < 1 + Math.floor(random() * 3); n++) { // crates on the other side
        const [size, at] = [lerp(0.24, 0.34, random()), z + n * 0.75 - 1];
        pile.add([across - size, across + size, kerb, kerb + size * 1.7, at - size, at + size], pick(INTERIOR.woods, random), PATTERN.wood, { solid: true });
        if (random() < 0.4) pile.round(across, kerb + size * 1.7, at, size * 0.8, 0.14, 'dome', pick(HOUSE.goods, random), PATTERN.bread);
      }
    }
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
  const [front, high, wood] = [depth / 2 - 1.1, kerb + 2.45, pick(INTERIOR.woods, random)];
  for (const side of [-1, 1]) pile.round(side * (half - 0.16), kerb, front, 0.06, 2.45, 'pole', wood, PATTERN.wood, { solid: true });
  pile.add([-half, half, high, high + 0.1, front - 0.06, front + 0.06], wood, PATTERN.wood);
  const blossom = pick(INTERIOR.blossoms, random);
  const bunches = Math.ceil(width / 0.34);
  for (let i = 0; i <= bunches; i++) {
    const x = lerp(-half + 0.1, half - 0.1, i / bunches);
    pile.round(x, high - 0.16 - Math.abs(x) * 0.16 + random() * 0.12, front + (random() - 0.5) * 0.2, lerp(0.26, 0.38, random()), lerp(0.34, 0.5, random()), 'ball', shade(INTERIOR.leaf, lerp(0.9, 1.15, random())), PATTERN.leaves);
    if (!detail) for (const offZ of [-0.24, 0.24]) pile.blossom(x + (random() - 0.5) * 0.2, high - Math.abs(x) * 0.16 + random() * 0.2, front + offZ * 1.4, 0.11, blossom, 1);
  }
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
