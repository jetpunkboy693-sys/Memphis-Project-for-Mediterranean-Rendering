// Decorations: what people put on the outside of their homes. Painted triangles along the foot of the wall, boxes with flowers under windows, rugs that air over the edge of the roof, climbing plants,
// wooden bays upstairs, blessings in hieroglyphs beside the door. Every house gets its own mix from its seed.
import { onFace, pick, PATTERN, shade, spotOnFace } from './blocks.js';
import { DECOR, HOUSE, INTERIOR, YARD } from './config.js';
import { addFlowers } from './furniture.js';
import { lerp } from './shorthands.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./housePlan.js').PlanWall} PlanWall */
/** @typedef {() => number} Random */

const { blossoms, cloths, leaf, woods } = INTERIOR;

/** A box of earth under a window, full of flowers. @param {Pile} pile @param {PlanWall} wall @param {import('./blocks.js').Opening} window @param {number} detail @param {Random} random */
function addWindowBox(pile, wall, { from, to, low }, detail, random) {
  const y = wall.low + low - 0.3;
  const color = pick(blossoms, random);
  pile.add(onFace(wall, from - 0.05, to + 0.05, y, y + 0.2, 0.02, 0.28), pick(woods, random), PATTERN.wood);
  pile.add(onFace(wall, from, to, y + 0.18, y + 0.34, 0.05, 0.27), shade(leaf, 1.1), PATTERN.leaves);
  if (!detail) for (let at = from + 0.08; at < to; at += 0.17) {
    const spot = spotOnFace(wall, at, lerp(0.12, 0.3, random()));
    pile.blossom(spot.x, y + lerp(0.3, 0.44, random()), spot.z, 0.085, color, 0.8);
  }
}

/** A plant that climbs up a wall, thinner towards its top, with flowers in one colour. @param {Pile} pile @param {PlanWall} wall @param {number} at @param {number} high @param {number} detail @param {Random} random */
function addClimber(pile, wall, at, high, detail, random) {
  const color = pick([[206, 62, 128], [236, 142, 60], [240, 226, 232], [176, 92, 196]], random);
  const base = spotOnFace(wall, at, 0.2);
  pile.round(base.x, HOUSE.kerb, base.z, 0.24, 0.3, 'pot', pick(INTERIOR.jars, random));
  pile.round(base.x, HOUSE.kerb + 0.2, base.z, 0.035, high * 0.6, 'pole', HOUSE.wood, PATTERN.wood);
  const count = Math.ceil(high / (detail ? 0.9 : 0.42));
  for (let i = 0; i < count; i++) {
    const share = i / count;
    const size = lerp(0.42, 0.24, share);
    const spot = spotOnFace(wall, at + (random() - 0.5) * lerp(0.4, 1.1, share), 0.12);
    const y = HOUSE.kerb + 0.5 + share * (high - 0.6);
    pile.round(spot.x, y, spot.z, size, size * 1.5, 'ball', shade(leaf, lerp(0.9, 1.15, random())), PATTERN.leaves);
    if (!detail) for (let n = 0; n < 3; n++) {
      const bloom = spotOnFace(wall, at + (random() - 0.5) * size * 3, size * 0.8 + 0.08);
      pile.blossom(bloom.x, y + random() * size * 1.5, bloom.z, 0.1, color, 1.1);
    }
  }
}

/** A closed wooden balcony with fine lattice, so that people can look out without being seen. @param {Pile} pile @param {PlanWall} wall @param {import('./blocks.js').Opening} window @param {number} detail @param {Random} random */
function addBay(pile, wall, { from, to, low, high }, detail, random) {
  const wood = shade(pick(woods, random), 0.9);
  const [a, b, y0, y1] = [from - 0.3, to + 0.3, wall.low + low - 0.35, wall.low + high + 0.2];
  pile.add(onFace(wall, a, b, y0, y0 + 0.14, 0, 0.62), wood, PATTERN.wood, { flare: 0.03 });
  pile.add(onFace(wall, a, b, y1, y1 + 0.14, 0, 0.66), wood, PATTERN.wood, { flare: 0.05 });
  for (const at of [a, (a + b) / 2 - 0.03, b - 0.06]) pile.add(onFace(wall, at, at + 0.06, y0 + 0.14, y1, 0.5, 0.57), wood, PATTERN.wood);
  pile.add(onFace(wall, a + 0.03, b - 0.03, y0 + 0.14, y0 + 0.65, 0, 0.55), shade(wood, 1.1), PATTERN.wood);
  pile.add(onFace(wall, a + 0.04, b - 0.04, y0 + 0.65, y1, 0.03, 0.54), shade(wood, 0.55), PATTERN.plain);
  pile.add(onFace(wall, a + 0.02, b - 0.02, y0 + 0.65, y1, 0.02, 0.56), shade(wood, 1.15), PATTERN.net, { extra: 0.09 });
  if (!detail) for (const at of [a + 0.25, b - 0.25]) pile.add(onFace(wall, at - 0.06, at + 0.06, y0 - 0.35, y0, 0, 0.4), wood, PATTERN.wood);
}

/** @param {Pile} pile @param {import('./housePlan.js').Plan} plan @param {import('./egyptian.js').Colors} colors @param {number} detail 0 = from nearby @param {Random} random */
export function decorateHouse(pile, plan, colors, detail, random) {
  const { walls, door, kind, ground, stories, balconies, store } = plan;
  const chance = (/** @type {number} */ share) => random() < share;
  const paint = pick(YARD.paints, random);
  const second = pick([[206, 84, 52], [226, 178, 84], [238, 230, 210]], random);
  // What this family likes is the same on all its walls.
  const likes = { triangles: chance(DECOR.triangles), boxes: chance(DECOR.windowBoxes), frames: chance(DECOR.frames), bay: chance(DECOR.bay) && stories > 1, climber: chance(DECOR.climber), blessing: chance(DECOR.blessing) };
  for (const wall of walls) {
    if (wall.outer >= 0) continue;
    const { from, to, low, floor, openings, side } = wall;
    const windows = openings.filter(({ kind: sort }) => sort === 'window');
    const isFront = side === 'front';
    const isShop = store !== null && !floor && openings.some(({ kind: sort }) => sort === 'shop');

    // Painted triangles along the foot of the wall, as in the villages of the south.
    if (!floor && likes.triangles && !isShop && !detail) {
      pile.add(onFace(wall, from, to, ground + 0.24, ground + 0.32, 0, 0.03), paint);
      const count = Math.max(1, Math.round((to - from) / 0.5));
      for (let i = 0; i < count; i++) {
        const at = lerp(from, to, (i + 0.5) / count);
        if (openings.some((hole) => hole.low < 0.9 && hole.from < at + 0.35 && hole.to > at - 0.35)) continue;
        const isAlongX = wall.along === 'x';
        pile.taper(onFace(wall, at - 0.23, at + 0.23, ground + 0.32, ground + 0.72, 0, 0.022), isAlongX ? 0.22 : 0, isAlongX ? 0 : 0.22, i % 2 ? paint : second);
      }
    }
    windows.forEach((window, i) => {
      const isHigh = window.to - window.from < 0.7; // a small one, of a bathroom
      if (likes.frames && !isHigh) pile.add(onFace(wall, window.from - 0.17, window.to + 0.17, low + window.low - 0.17, low + window.high + 0.17, 0, 0.022), paint);
      if (isHigh || !isFront) return;
      const hasBay = likes.bay && floor > 0 && i === 0 && !balconies.some((own) => own.wall === wall);
      if (hasBay) addBay(pile, wall, window, detail, random);
      else if (likes.boxes) addWindowBox(pile, wall, window, detail, random);
    });
    if (!isFront) continue;
    const isTop = floor === stories - 1;
    // A rug hangs over the edge of the roof, between two windows.
    if (isTop && plan.stairs && chance(DECOR.rug)) {
      const at = lerp(from + 0.9, to - 0.9, random());
      const top = low + HOUSE.storey + HOUSE.slab + kind.parapet + 0.02;
      const long = lerp(1.2, 1.7, random());
      pile.add(onFace(wall, at - 0.5, at + 0.5, top - long, top, 0.06, 0.085), pick(cloths, random), PATTERN.rug);
      pile.add(onFace(wall, at - 0.5, at + 0.5, top, top + 0.02, -HOUSE.parapetWall - 0.02, 0.085), pick(cloths, random));
    }
    if (floor || isShop) continue;
    const isFree = (/** @type {number} */ a, /** @type {number} */ b) => a > from + 0.05 && b < to - 0.05 && !openings.some((hole) => hole.from - 0.25 < b && hole.to + 0.25 > a);
    if (likes.climber) {
      const at = [from + 0.4, to - 0.4].find((spot) => isFree(spot - 0.3, spot + 0.3));
      if (at !== undefined) {
        addClimber(pile, wall, at, lerp(2.6, 3.1 * stories, random()), detail, random);
        likes.climber = false;
      }
    }
    if (!door || !openings.includes(door)) continue;
    // A blessing beside the door, painted on plaster, and a bench below it.
    for (const [a, b] of [[door.to + 0.5, door.to + 1.5], [door.from - 1.5, door.from - 0.5]]) {
      if (!likes.blessing || !isFree(a, b)) continue;
      pile.add(onFace(wall, a - 0.06, b + 0.06, low + 0.94, low + 2.06, 0, 0.03), colors.blue);
      pile.add(onFace(wall, a, b, low + 1, low + 2, 0, 0.045), [244, 232, 204], PATTERN.glyphs, { extra: 10.5 });
      if (!detail) {
        pile.add(onFace(wall, a, b, HOUSE.kerb + 0.36, HOUSE.kerb + 0.43, 0.04, 0.4), pick(woods, random), PATTERN.wood, { solid: true });
        for (const at of [a + 0.06, b - 0.12]) pile.add(onFace(wall, at, at + 0.06, HOUSE.kerb, HOUSE.kerb + 0.36, 0.06, 0.38), HOUSE.wood, PATTERN.wood);
      }
      likes.blessing = false;
    }
    if (!detail) for (const at of [door.from - 0.62, door.to + 0.62]) if (chance(DECOR.pots) && isFree(at - 0.1, at + 0.1)) {
      const spot = spotOnFace(wall, at, 0.3);
      addFlowers(pile, spot.x, HOUSE.kerb, spot.z, lerp(1, 1.5, random()), random);
    }
  }
}
