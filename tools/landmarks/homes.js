// Homes of special kinds: a house of flats where every floor is a home of its own, and the houses of people who work where they live: a fisher, a potter and a keeper of pigeons.
// No two of them are furnished alike: what stands in them follows from what their people do all day.
import { addMerlons } from './shop.js';

/** @typedef {import('./kit.js').Color} Color */
/** @typedef {import('./kit.js').Building} Building */
/** @typedef {import('./kit.js').Source} Source */

/** Furniture for one family. x, z: a corner. @param {Building} building @param {number} room @param {number} base */
const furnish = ({ box, round, oval, use }, room, base) => {
  const o = { room };
  return {
    bed: (/** @type {number} */ x, /** @type {number} */ z, /** @type {Color} */ color, wide = 1.5) => {
      box([x, x + wide, base, base + 0.35, z, z + 2], 'wood', { pattern: 'wood', solid: true, ...o });
      box([x + 0.05, x + wide - 0.05, base + 0.35, base + 0.52, z + 0.05, z + 1.95], 'linen', { pattern: 'cloth', extra: 9, ...o });
      box([x + 0.03, x + wide - 0.03, base + 0.42, base + 0.56, z + 0.7, z + 1.97], color, { pattern: 'rug', ...o });
      box([x + 0.15, x + wide - 0.15, base + 0.52, base + 0.64, z + 0.12, z + 0.5], 'white', { pattern: 'cloth', extra: 9, ...o });
      box([x - 0.03, x + wide + 0.03, base, base + 0.95, z - 0.06, z], 'wood', { pattern: 'wood', ...o });
    },
    /** Along a wall behind it, towards +x. */
    kitchen: (/** @type {number} */ x, /** @type {number} */ z) => {
      box([x, x + 2.8, base, base + 0.88, z, z + 0.6], 'crust', { pattern: 'wood', solid: true, ...o });
      box([x, x + 2.8, base + 0.88, base + 0.94, z, z + 0.64], 'marble', o);
      box([x + 0.3, x + 1, base + 0.94, base + 0.97, z + 0.1, z + 0.55], 'black', o);
      round(x + 0.65, base + 0.97, z + 0.32, 0.16, 0.2, 'pot', 'bronze', { pattern: 'metal', ...o });
      box([x + 1.5, x + 2.1, base + 0.93, base + 0.95, z + 0.12, z + 0.5], 'steel', { pattern: 'metal', ...o });
      box([x, x + 2.8, base + 1.55, base + 1.6, z, z + 0.28], 'wood', { pattern: 'wood', ...o });
      for (let i = 0; i < 6; i++) round(x + 0.3 + i * 0.44, base + 1.6, z + 0.14, 0.09, 0.2, i % 2 ? 'jar' : 'bowl', /** @type {const} */ (['blue', 'clay', 'turquoise'])[i % 3], o);
      box([x + 2.9, x + 3.6, base, base + 1.8, z, z + 0.65], 'white', { solid: true, ...o });
      box([x + 3.5, x + 3.54, base + 0.9, base + 1.5, z + 0.65, z + 0.69], 'steel', { pattern: 'metal', ...o });
    },
    table: (/** @type {number} */ x, /** @type {number} */ z) => {
      box([x - 0.75, x + 0.75, base + 0.7, base + 0.77, z - 0.45, z + 0.45], 'wood', { pattern: 'wood', solid: true, ...o });
      box([x - 0.66, x - 0.58, base, base + 0.7, z - 0.38, z + 0.38], 'wood', { pattern: 'wood', rows: [[2, 1.24, 0, 0]], ...o });
      for (const at of [-0.4, 0.4]) {
        use('chair', x + at, base, z + 0.75, 0.9, { ...o, turn: 2 });
        use('chair', x + at, base, z - 0.75, 0.9, o);
      }
      round(x, base + 0.77, z, 0.16, 0.12, 'bowl', 'blue', o);
      for (const at of [-0.05, 0.06]) round(x + at, base + 0.84, z, 0.05, 0.09, 'ball', 'orange', o);
    },
    sofa: (/** @type {number} */ x, /** @type {number} */ z, /** @type {Color} */ color) => {
      box([x, x + 2, base, base + 0.42, z, z + 0.8], color, { pattern: 'cloth', extra: 9, solid: true, ...o });
      box([x, x + 2, base + 0.42, base + 0.85, z, z + 0.22], color, { pattern: 'cloth', extra: 9, ...o });
      box([x + 0.15, x + 0.55, base + 0.42, base + 0.75, z + 0.22, z + 0.36], 'yellow', { pattern: 'rug', rows: [[2, 1.25, 0, 0]], ...o });
      box([x - 0.2, x + 2.2, base, base + 0.02, z + 1, z + 2.5], 'red', { pattern: 'rug', ...o });
    },
    /** A low table with cushions on a rug, to sit around on the floor. */
    lowTable: (/** @type {number} */ x, /** @type {number} */ z, /** @type {Color} */ rug, /** @type {Color} */ cushion) => {
      box([x - 1.5, x + 1.5, base, base + 0.02, z - 1.3, z + 1.3], rug, { pattern: 'rug', ...o });
      round(x, base, z, 0.14, 0.34, 'pole', 'wood', { pattern: 'wood', ...o });
      round(x, base + 0.34, z, 0.62, 0.07, 'pole', 'bronze', { pattern: 'wood', solid: true, ...o });
      for (const [dx, dz] of [[-1, 0], [1, 0], [0, -0.92], [0, 0.92]]) round(x + dx, base + 0.02, z + dz, 0.3, 0.18, 'cushion', cushion, { pattern: 'cloth', extra: 9, ...o });
      round(x, base + 0.41, z, 0.16, 0.12, 'bowl', 'turquoise', o);
      for (const at of [-0.06, 0.06]) round(x + at, base + 0.48, z, 0.05, 0.09, 'ball', 'purple', o);
    },
    /** Against a wall at its left. Its strings run from a neck like the bow of a ship down to the body. */
    harp: (/** @type {number} */ x, /** @type {number} */ z) => {
      box([x, x + 0.9, base + 0.05, base + 0.4, z - 0.2, z + 0.2], 'red', { pattern: 'rug', solid: true, ...o });
      for (const [from, to, low, high] of [[-0.12, 0.06, 0.2, 1.1], [-0.02, 0.16, 1, 1.5], [0.1, 0.4, 1.42, 1.66]]) box([x + from, x + to, base + low, base + high, z - 0.06, z + 0.06], 'gold', { pattern: 'wood', ...o });
      for (let i = 0; i < 5; i++) box([x + 0.16 + i * 0.13, x + 0.172 + i * 0.13, base + 0.38, base + 1.5 - i * 0.16, z - 0.006, z + 0.006], 'linen', o);
    },
    drum: (/** @type {number} */ x, /** @type {number} */ z, size = 1) => {
      round(x, base, z, 0.24 * size, 0.6 * size, 'vase', 'clay', { ...o });
      round(x, base + 0.6 * size, z, 0.15 * size, 0.03, 'pole', 'linen', o);
    },
    /** A picture on a stand that looks to +z. */
    easel: (/** @type {number} */ x, /** @type {number} */ z, /** @type {Color} */ sky, /** @type {Color} */ land) => {
      for (const at of [-0.34, 0.3]) box([x + at, x + at + 0.05, base, base + 1.75, z - 0.1, z - 0.04], 'wood', { pattern: 'wood', ...o });
      box([x - 0.42, x + 0.42, base + 0.72, base + 0.78, z - 0.06, z + 0.08], 'wood', { pattern: 'wood', solid: true, ...o });
      box([x - 0.5, x + 0.5, base + 0.78, base + 1.6, z - 0.03, z + 0.01], sky, o);
      box([x - 0.5, x + 0.5, base + 0.78, base + 1.06, z, z + 0.02], land, o);
      box([x - 0.06, x + 0.3, base + 1.06, base + 1.3, z, z + 0.018], 'sand', o);
      round(x - 0.24, base + 1.34, z + 0.012, 0.09, 0.16, 'ball', 'yellow', o);
    },
    plant: (/** @type {number} */ x, /** @type {number} */ z, size = 1, /** @type {Color} */ pot = 'clay', /** @type {Color} */ leaf = 'leaf') => {
      round(x, base, z, 0.2 * size, 0.34 * size, 'pot', pot, o);
      round(x, base + 0.3 * size, z, 0.34 * size, 0.95 * size, 'ball', leaf, { pattern: 'leaves', ...o });
    },
    /** To write at, against a wall behind it, with scrolls in a rack over it. */
    study: (/** @type {number} */ x, /** @type {number} */ z) => {
      box([x - 0.8, x + 0.8, base + 0.7, base + 0.77, z, z + 0.7], 'wood', { pattern: 'wood', solid: true, ...o });
      for (const at of [-0.74, 0.66]) box([x + at, x + at + 0.08, base, base + 0.7, z + 0.05, z + 0.62], 'bronze', { pattern: 'wood', ...o });
      box([x - 0.4, x + 0.2, base + 0.77, base + 0.785, z + 0.22, z + 0.58], 'linen', { pattern: 'reed', ...o });
      round(x + 0.5, base + 0.77, z + 0.3, 0.06, 0.1, 'pole', 'black', o);
      use('chair', x, base, z + 1.05, 0.9, { ...o, turn: 2 });
      for (let row = 0; row < 3; row++) {
        box([x - 0.8, x + 0.8, base + 1.3 + row * 0.34, base + 1.34 + row * 0.34, z, z + 0.3], 'wood', { pattern: 'wood', ...o });
        for (let i = 0; i < 6; i++) if ((i + row) % 4) oval([x - 0.74 + i * 0.25, x - 0.56 + i * 0.25, base + 1.34 + row * 0.34, base + 1.5 + row * 0.34, z + 0.04, z + 0.28], 'pole', i % 2 ? 'linen' : 'crumb', o);
      }
    },
    /** A bed of cloth between two posts, along x. */
    hammock: (/** @type {number} */ x, /** @type {number} */ z, /** @type {Color} */ color) => {
      for (const at of [0, 2.5]) box([x + at - 0.05, x + at + 0.05, base, base + 1.5, z - 0.05, z + 0.05], 'wood', { pattern: 'wood', solid: true, ...o });
      for (const [from, to, high] of [[0.05, 0.45, 1.1], [0.45, 0.9, 0.86], [0.9, 1.6, 0.76], [1.6, 2.05, 0.86], [2.05, 2.45, 1.1]]) box([x + from, x + to, base + high, base + high + 0.06, z - 0.42, z + 0.42], color, { pattern: 'cloth', ...o });
      box([x + 0.5, x + 0.95, base + 0.92, base + 1.06, z - 0.26, z + 0.26], 'white', { pattern: 'cloth', extra: 9, ...o });
    },
    chest: (/** @type {number} */ x, /** @type {number} */ z, /** @type {Color} */ color) => {
      box([x - 0.55, x + 0.55, base, base + 0.5, z - 0.3, z + 0.3], color, { pattern: 'wood', solid: true, ...o });
      box([x - 0.58, x + 0.58, base + 0.5, base + 0.58, z - 0.33, z + 0.33], 'wood', { pattern: 'wood', ...o });
      box([x - 0.07, x + 0.07, base + 0.3, base + 0.48, z + 0.3, z + 0.33], 'gold', { pattern: 'metal', ...o });
    },
  };
};

/** Washing on a line between two posts, along x. Only homes have it. @param {Building} building @param {number} x @param {number} y @param {number} z @param {number} long */
function hangWashing({ box }, x, y, z, long) {
  for (const at of [x, x + long]) box([at - 0.04, at + 0.04, y, y + 1.9, z - 0.04, z + 0.04], 'wood', { pattern: 'wood', level: 1 });
  box([x, x + long, y + 1.8, y + 1.82, z - 0.01, z + 0.01], 'linen');
  const count = Math.floor((long - 0.3) / 0.75);
  for (let i = 0; i < count; i++) {
    const high = [0.9, 0.6, 1.1][i % 3];
    box([x + 0.25 + i * 0.75, x + 0.83 + i * 0.75, y + 1.8 - high, y + 1.8, z - 0.01, z + 0.01], /** @type {const} */ (['white', 'sky', 'red', 'linen', 'yellow'])[(i * 2) % 5], { pattern: 'laundry', extra: high / 2, level: 1 });
  }
}

const STOREY = 3.2;
/** Four floors around one staircase. On every landing is one door, and behind it a whole home: living room, kitchen, bedroom and a balcony. @type {Source} */
const FLATS = {
  name: 'apartment house', area: [-9.5, 9.5, -9, 9], top: 18, reach: [34, 160], bodies: [[-8, 8, 13.4, -7.5, 5.4]],
  trees: [{ at: [-8.4, 7.7, 0.2], plant: 'olive', size: 0.6, mirror: true }],
  build(building) {
    const { box, round, steps, sign, room, wall, use } = building;
    const [base, thick, front, back] = [0.3, 0.32, 5.4, -7.5];
    const outside = /** @type {const} */ ({ thick, color: 'ochre', pattern: 'wall' });
    box([-9.5, 9.5, 0, 0.17, -9, 9], 'paving', { pattern: 'paving', level: 2 });
    for (let floor = 0; floor < 4; floor++) {
      const low = base + floor * STOREY;
      const ceiling = low + STOREY - 0.2;
      // The flights take turns: one goes up towards the back on the right, the next comes forward on the left.
      const isEven = floor % 2 === 0;
      const hole = !floor ? [] : floor % 2 ? [6.4, 7.7, -2.8, 2] : [5, 6.3, -2.8, 2];
      const stairs = room([4.9, 7.7, back + thick, front - thick], low, ceiling, { floor: 'floorRed', lamp: 2.5, light: 'shade', ceiling: 'cream', hole });
      const color = /** @type {const} */ (['floorBlue', 'wood', 'floorRed', 'wood'])[floor];
      const inner = { thick: 0.16, color: /** @type {const} */ (['cream', 'mint', 'sand', 'sky'])[floor], pattern: /** @type {const} */ ('plain') };
      // Whoever arrives on an odd floor stands at the back, so the living room lies there.
      const split = isEven ? -2.4 : -0.4;
      const atBack = room([-7.7, 4.74, back + thick, split - 0.16], low, ceiling, { floor: color, pattern: floor % 2 ? 'wood' : 'tiles', lamp: 2.4, light: 'shade', ceiling: 'cream' });
      const atFront = room([-7.7, 4.74, split, front - thick], low, ceiling, { floor: color, pattern: floor % 2 ? 'wood' : 'tiles', lamp: 2.4, light: 'shade', ceiling: 'cream' });
      const [living, bedroom] = isEven ? [atFront, atBack] : [atBack, atFront];
      const top = low + STOREY;
      wall('x', front, 1, [-8, 4.82, low, top], atFront, -1, [['door', -3.2, 1, 0, 2.15], ['sash', -6, 1.3, 0.9, 2.2], ['sash', 0.4, 1.3, 0.9, 2.2], ['sash', 2.9, 1.3, 0.9, 2.2]], outside);
      wall('x', front, 1, [4.82, 8, low, top], stairs, -1, floor ? [['sash', 6.35, 1, 0.9, 2.2]] : [['door', 5.75, 1.2, 0, 2.3]], outside);
      wall('x', back, -1, [-8, 4.82, low, top], atBack, -1, [['sash', -5, 1.3, 0.9, 2.2], ['sash', 1, 1.3, 0.9, 2.2]], outside);
      wall('x', back, -1, [4.82, 8, low, top], stairs, -1, [], outside);
      wall('z', -8, -1, [back, split - 0.08, low, top], atBack, -1, [], outside);
      wall('z', -8, -1, [split - 0.08, front, low, top], atFront, -1, [['sash', 2, 1.3, 0.9, 2.2]], outside);
      wall('z', 8, 1, [back, front, low, top], stairs, -1, [], outside);
      wall('z', 4.9, 1, [back, split - 0.08, low, top - 0.1], atBack, stairs, isEven ? [] : [['door', -4.9, 1, 0, 2.15]], inner);
      wall('z', 4.9, 1, [split - 0.08, front, low, top - 0.1], atFront, stairs, isEven ? [['door', 3.4, 1, 0, 2.15]] : [], inner);
      wall('x', split, 1, [-8, 4.9, low, top - 0.1], atBack, atFront, [['arch', 2.9, 1, 0, 2.15]], inner);
      // --- One home ---
      const day = furnish(building, living, low);
      const night = furnish(building, bedroom, low);
      const cover = /** @type {const} */ (['blue', 'red', 'turquoise', 'yellow'])[floor];
      if (isEven) {
        day.kitchen(-7.6, split + 0.02);
        if (!floor) { // downstairs they play music until late
          day.table(-1.4, 1.2);
          day.sofa(-7.4, 2.1, 'green');
          day.harp(0.2, -1.8);
          for (const [x, z, size] of [[1.5, -0.6, 1], [1.95, -1.1, 0.75], [1.2, 0.1, 0.6]]) day.drum(x, z, size);
          night.bed(-7.4, back + 0.5, cover, 1.7);
          night.bed(-3.3, back + 0.5, 'red', 1);
          for (let i = 0; i < 3; i++) box([-0.6 + i * 0.5, -0.5 + i * 0.5, low + 1, low + 1.9 - i * 0.2, back + thick, back + thick + 0.08], i % 2 ? 'gold' : 'bronze', { pattern: 'wood', room: bedroom }); // flutes on the wall
        } else { // on the third floor everything grows
          day.lowTable(-4.6, 2.4, 'green', 'yellow');
          for (const [x, z, size, pot] of /** @type {[number, number, number, Color][]} */ ([[-7.2, 4.6, 1.3, 'blue'], [-6.2, 4.7, 0.8, 'clay'], [-1.2, 4.6, 1.1, 'turquoise'], [0.6, 4.7, 0.7, 'clay'], [2, 4.6, 1.2, 'blue'], [0.3, -1.9, 1, 'clay'], [1.2, -1.9, 1.35, 'turquoise']])) day.plant(x, z, size, pot, size > 1 ? 'green' : 'leaf');
          box([-0.8, 1.4, low + 0.78, low + 0.86, 0.9, 1.7], 'wood', { pattern: 'wood', solid: true, room: living }); // seedlings
          for (const x of [-0.7, 1.24]) box([x, x + 0.08, low, low + 0.78, 1, 1.6], 'wood', { pattern: 'wood', room: living });
          for (let i = 0; i < 6; i++) {
            round(-0.55 + i * 0.36, low + 0.86, 1.3, 0.11, 0.14, 'pot', 'clay', { room: living });
            round(-0.55 + i * 0.36, low + 0.98, 1.3, 0.1, 0.2, 'ball', i % 2 ? 'leaf' : 'green', { pattern: 'leaves', room: living });
          }
          night.hammock(-7.3, back + 2.2, 'turquoise');
          night.bed(-2.6, back + 0.5, 'green', 1.5);
          night.plant(-0.4, back + 0.9, 1.2, 'blue');
        }
      } else {
        day.kitchen(-7.6, back + thick + 0.02);
        if (floor === 1) { // a scribe, and far too many scrolls
          day.table(-5.4, -3.4);
          day.study(0.6, back + thick + 0.02);
          use('scrolls', -2.2, low, back + thick + 0.02, 0.82, { room: living });
          use('scrolls', -1.2, low, split - 0.2, 0.82, { room: living, turn: 2 });
          for (const [x, z] of [[1.9, -2.2], [2.3, -1.9], [-3.2, -1.3]]) for (let i = 0; i < 3; i++) box([x - 0.16, x + 0.16, low + i * 0.1, low + 0.09 + i * 0.1, z - 0.2 + i * 0.03, z + 0.2], i % 2 ? 'red' : 'linen', { pattern: 'reed', room: living });
          night.bed(-7.4, 0, cover, 1.7);
          night.chest(-4.6, 0.4, 'blue');
          night.bed(1.4, 0, 'green', 1);
        } else { // under the roof a painter, who sleeps between the pictures
          day.lowTable(-4.9, -3.6, 'blue', 'orange');
          day.easel(-0.6, -5.4, 'sky', 'green');
          day.easel(1.2, -5.8, 'orange', 'night');
          day.easel(2.4, -2.6, 'pink', 'blue');
          for (let i = 0; i < 5; i++) round(-1.9 + i * 0.16, low, -6.7 + (i % 2) * 0.2, 0.08, 0.2, 'pot', /** @type {const} */ (['red', 'yellow', 'blue', 'green', 'white'])[i], { room: living });
          for (const [x, color] of /** @type {[number, Color][]} */ ([[-7.1, 'yellow'], [-6.3, 'turquoise'], [-5.5, 'rose']])) box([x - 0.3, x + 0.3, low + 1.2, low + 1.8, split - 0.21, split - 0.17], color, { pattern: 'rug', room: living });
          night.bed(-7.4, 0, cover, 2);
          night.easel(1.8, 0.4, 'mint', 'sand');
          night.chest(-3.6, 0.4, 'red');
        }
      }
      for (const [number, x, z] of [[living, 3.9, isEven ? 0 : -1.2], [bedroom, 3.9, isEven ? back + 0.8 : 4.4]]) { // a wardrobe or a shelf, and a plant
        box([x - 0.5, x + 0.5, low, low + 1.9, z - 0.3, z + 0.3], 'bronze', { pattern: 'wood', solid: true, room: number });
      }
      if (!floor) day.plant(-0.9, 4.6);
      // --- The stairs up, with a rail ---
      if (floor < 3) {
        const x = isEven ? 6.4 : 5;
        steps([x, x + 1.3, low, top, -2.8, 2], 'marble', { pattern: 'wall', room: stairs, turn: isEven ? 0 : 2 });
        for (let i = 0; i < 7; i++) {
          const z = isEven ? 1.9 - i * 0.56 : -2.7 + i * 0.56;
          box([6.33, 6.38, low + 0.1 + i * 0.35, low + 1.2 + i * 0.35, z - 0.03, z + 0.03], 'dark', { pattern: 'metal', room: stairs });
        }
      } else box([5, 6.35, low, low + 1, -2.86, -2.8], 'dark', { pattern: 'net', extra: 0.12, solid: true, room: stairs });
      if (floor) box(floor % 2 ? [6.34, 6.4, low, low + 0.95, -2, 2] : [6.3, 6.36, low, low + 0.95, -2.8, 1.2], 'wood', { pattern: 'wood', solid: true, room: stairs });
      sign([4.92, 4.96, low + 2.24, low + 2.5, isEven ? 3.1 : -5.2, isEven ? 3.7 : -4.6], String(floor + 1), 'night', { ink: 'cream', room: stairs });
      // --- A balcony with flowers, or downstairs a small garden ---
      if (floor) {
        box([-4.9, -1.5, low - 0.16, low - 0.01, front, front + 1.25], 'marbleDark', { floor: true, solid: true, level: 2 });
        box([-4.9, -1.5, low, low + 0.95, front + 1.17, front + 1.25], 'dark', { pattern: 'net', extra: 0.16, solid: true, level: 1 });
        for (const x of [-4.9, -1.58]) box([x, x + 0.08, low, low + 0.95, front, front + 1.25], 'dark', { pattern: 'net', extra: 0.16, solid: true, level: 1 });
        box([-4.95, -1.45, low + 0.95, low + 1.02, front + 1.12, front + 1.3], 'wood', { pattern: 'wood', level: 1 });
        for (const x of [-4.4, -2]) {
          round(x, low, front + 0.9, 0.18, 0.3, 'pot', 'clay');
          round(x, low + 0.26, front + 0.9, 0.28, 0.5, 'ball', floor % 2 ? 'leaf' : 'green', { pattern: 'leaves' });
        }
        box([-4.9, -1.5, low + 2.5, low + 2.56, front, front + 1.1], cover, { pattern: 'cloth', level: 1 });
      }
      for (const [a, b, c, d] of [[-8.06, 8.06, front, front + 0.06], [-8.06, 8.06, back - 0.06, back], [-8.06, -8, back, front], [8, 8.06, back, front]]) box([a, b, top - 0.3, top - 0.12, c, d], floor === 3 ? 'blue' : 'cream', { level: 1 });
    }
    const roof = base + 4 * STOREY;
    sign([4.6, 7.6, 2.85, 3.25, front + 0.02, front + 0.1], 'Lotus House', 'blue', { ink: 'cream' });
    box([4.4, 7.9, 3.25, 3.35, front, front + 1.2], 'marbleDark', { level: 1 });
    for (const x of [-6, 0.4, 2.9]) use('flowerbox', x, 0.17, front + 0.4, 0.95);
    box([1.2, 3.4, 0.17, 1.3, front + 1.5, front + 1.9], 'grey', { pattern: 'metal', solid: true, level: 1 }); // letter boxes
    for (let i = 0; i < 4; i++) box([1.27 + i * 0.53, 1.73 + i * 0.53, 0.5, 1.15, front + 1.88, front + 1.93], 'blue');
    // The roof: a wall around it, a tank for water, and lines for washing, because people live here.
    box([-8, 8, roof, roof + 0.06, back, front], 'floorRed', { pattern: 'tiles', level: 2 });
    for (const [x0, x1, z0, z1] of [[-8, 8, back, back + 0.2], [-8, 8, front - 0.2, front], [-8, -7.8, back, front], [7.8, 8, back, front]]) box([x0, x1, roof, roof + 0.9, z0, z1], 'ochre', { pattern: 'wall', level: 2 });
    box([4.8, 7.8, roof, roof + 2.3, back + 0.2, back + 3.4], 'ochre', { pattern: 'wall', level: 2 });
    round(6.3, roof + 2.3, back + 1.8, 0.9, 1.3, 'pole', 'steel', { pattern: 'metal', level: 1 });
    hangWashing(building, -6.8, roof, -4.6, 5);
    hangWashing(building, -6.8, roof, -2.6, 5);
    use('parasol', 0, roof, 1.6, 1);
    use('table', 0, roof, 1.6);
  },
};

/** A house of one floor: a living room with the kitchen, a bedroom behind it, and stairs beside it up to the terrace. What its owner lives from comes with `more`, and how they live with `indoors`.
 * @param {{ name: string, wide: number, deep: number, wall: Color, band: Color, door: Color, left: number, back?: number, basin?: number[], trees?: Source['trees'], indoors: (building: Building, home: { x0: number, x1: number, z0: number, z1: number, middle: number, base: number, living: number, bedroom: number, day: ReturnType<typeof furnish>, night: ReturnType<typeof furnish> }) => void, more: (building: Building, house: { x0: number, x1: number, z0: number, z1: number, roof: number }) => void }} plan left: x of its left wall. basin: x0, x1, z0, z1 of water in its yard @returns {Source} */
const createHome = ({ name, wide, deep, wall: color, band, door, left, back = -deep / 2 + 1, basin, trees, indoors, more }) => {
  const [x0, x1, z0, z1, roof] = [left, left + 8, back, back + 9.4, 3.5];
  return {
    name, area: [-wide / 2, wide / 2, -deep / 2, deep / 2], top: 10, reach: [32, 140], bodies: [[x0, x1, roof, z0, z1]], trees,
    build(building) {
      const { box, round, steps, room, wall, use } = building;
      const [base, thick] = [0.3, 0.32];
      const yard = [-wide / 2, wide / 2, -deep / 2, deep / 2];
      const [a0, a1, b0, b1] = basin ?? [0, 0, 0, 0];
      for (const [a, b, c, d] of basin ? [[yard[0], a0, yard[2], yard[3]], [a1, yard[1], yard[2], yard[3]], [a0, a1, yard[2], b0], [a0, a1, b1, yard[3]]] : [yard]) box([a, b, 0, 0.17, c, d], 'earth', { pattern: 'earth', level: 2 });
      box([x0 + 1.4, x0 + 3, 0.1, 0.2, z1, deep / 2], 'paving', { pattern: 'paving', level: 2 });
      const style = /** @type {const} */ ({ thick, color, pattern: 'wall' });
      const middle = z0 + 4;
      const bedroom = room([x0 + thick, x1 - thick, z0 + thick, middle - 0.08], base, 3.2, { floor: 'floorRed', lamp: 2.3, light: 'shade', ceiling: 'cream' });
      const living = room([x0 + thick, x1 - thick, middle + 0.08, z1 - thick], base, 3.2, { floor: 'floorBlue', lamp: 2.3, light: 'shade', ceiling: 'cream' });
      wall('x', z1, 1, [x0, x1, base - 0.1, roof], living, -1, [['door', x0 + 2.2, 1.1, 0.1, 2.25], ['sash', x0 + 5.4, 1.5, 0.9, 2.2]], style);
      wall('x', z0, -1, [x0, x1, base - 0.1, roof], bedroom, -1, [['sash', x0 + 4, 1.3, 0.9, 2.2]], style);
      for (const side of [-1, 1]) {
        wall('z', side > 0 ? x1 : x0, side, [z0, middle, base - 0.1, roof], bedroom, -1, side < 0 ? [['sash', z0 + 2, 1.2, 0.9, 2.2]] : [], style);
        wall('z', side > 0 ? x1 : x0, side, [middle, z1, base - 0.1, roof], living, -1, side < 0 ? [['sash', middle + 2.6, 1.2, 0.9, 2.2]] : [], style);
      }
      wall('x', middle + 0.08, 1, [x0 + 0.1, x1 - 0.1, base - 0.1, roof], bedroom, living, [['arch', x0 + 6.6, 1, 0.1, 2.15]], { thick: 0.16, color: 'cream', pattern: 'plain' });
      const day = furnish(building, living, base);
      const night = furnish(building, bedroom, base);
      day.kitchen(x0 + 0.5, middle + 0.1);
      indoors(building, { x0, x1, z0, z1, middle, base, living, bedroom, day, night });
      // The terrace, its low wall and the stairs up to it along the right side.
      box([x0, x1, roof, roof + 0.06, z0, z1], band, { pattern: 'tiles', floor: true, level: 2 });
      for (const [a, b, c, d] of [[x0 - 0.05, x1 + 0.05, z1, z1 + 0.05], [x0 - 0.05, x1 + 0.05, z0 - 0.05, z0], [x0 - 0.05, x0, z0, z1], [x1, x1 + 0.05, z0, z1]]) box([a, b, roof - 0.4, roof - 0.1, c, d], 'blue', { pattern: 'bands', level: 1 });
      for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.2], [x0, x1, z1 - 0.2, z1], [x0, x0 + 0.2, z0, z1], [x1 - 0.2, x1, z0 + 1.5, z1]]) box([a, b, roof, roof + 0.7, c, d], color, { pattern: 'wall', solid: true, level: 2 });
      steps([x1, x1 + 1.2, 0.17, roof + 0.05, z0 + 1.5, z0 + 6.4], color, { pattern: 'wall' });
      box([x1, x1 + 1.2, 0.1, roof + 0.05, z0, z0 + 1.5], color, { pattern: 'wall', solid: true, floor: true, level: 2 });
      box([x0 + 1.5, x0 + 2.9, 2.62, 2.7, z1, z1 + 1], door, { pattern: 'cloth', level: 1 });
      round(x0 + 1.1, 0.17, z1 + 0.4, 0.24, 0.4, 'pot', 'clay');
      round(x0 + 1.1, 0.5, z1 + 0.4, 0.34, 0.6, 'ball', 'leaf', { pattern: 'leaves' });
      hangWashing(building, x0 + 1.2, roof + 0.06, z0 + 2.6, 4);
      box([x0 + 1, x0 + 3, roof + 0.06, roof + 0.3, z1 - 2, z1 - 0.9], 'red', { pattern: 'rug', level: 1 });
      more(building, { x0, x1, z0, z1, roof });
    },
  };
};

const FISHER = createHome({
  name: 'fisher house', wide: 22, deep: 18, wall: 'sky', band: 'linen', door: 'blue', left: -10.4, basin: [1.4, 10.2, -5, 6.6],
  trees: [{ at: [9.4, -7.4, 0.2], plant: 'date palm', size: 0.8 }],
  indoors({ box, round, oval }, { x0, x1, z0, middle, base, living, bedroom, day, night }) {
    // Hammocks as on a boat, a net that is being mended, oars on the wall, and today's catch on the table.
    const [l, b] = [{ room: living }, { room: bedroom }];
    day.lowTable(x0 + 5.5, middle + 3, 'blue', 'linen');
    oval([x0 + 5.1, x0 + 5.9, base + 0.41, base + 0.55, middle + 3.2, middle + 3.42], 'cushion', 'steel', { pattern: 'scales', ...l });
    box([x1 - 0.38, x1 - 0.33, base + 0.9, base + 2.5, middle + 0.5, middle + 3.4], 'linen', { pattern: 'net', extra: 0.16, ...l });
    for (let i = 0; i < 5; i++) round(x1 - 0.42, base + 0.84, middle + 0.7 + i * 0.6, 0.07, 0.14, 'ball', 'crust', l); // floats
    for (const y of [1.9, 2.3]) {
      box([x0 + 3.6, x0 + 6.2, base + y, base + y + 0.06, z0 + 9.02, z0 + 9.07], 'wood', { pattern: 'wood', ...l });
      box([x0 + 5.9, x0 + 6.6, base + y - 0.07, base + y + 0.13, z0 + 9.02, z0 + 9.07], 'turquoise', { pattern: 'wood', ...l });
    }
    round(x0 + 0.75, base, middle + 4.4, 0.32, 0.6, 'basket', 'crumb', { pattern: 'reed', solid: true, ...l });
    for (const at of [-0.12, 0.1]) oval([x0 + 0.68 + at, x0 + 0.82 + at, base + 0.5, base + 0.7, middle + 4.2, middle + 4.6], 'ball', at > 0 ? 'pink' : 'steel', { pattern: 'scales', ...l });
    night.hammock(x0 + 0.7, z0 + 1.2, 'blue');
    night.hammock(x0 + 0.7, z0 + 2.7, 'yellow');
    night.chest(x0 + 5, z0 + 0.7, 'turquoise');
    for (let i = 0; i < 6; i++) round(x0 + 4.55 + i * 0.18, base + 0.58, z0 + 0.7 + (i % 2) * 0.12, 0.07, 0.08, 'dome', i % 2 ? 'pink' : 'cream', b); // shells
    round(x0 + 6.9, base, z0 + 0.8, 0.34, 0.85, 'cushion', 'wood', { pattern: 'wood', solid: true, ...b });
  },
  more({ box, round, oval, taper, pit, sign }, { roof, x0, z1 }) {
    // A basin with a jetty, a reed boat, nets to dry, barrels full of fish, and fish on a line.
    pit([1.4, 10.2, -5, 6.6], -1.1, -0.15);
    box([1.4, 10.2, -1.3, -1.1, -5, 6.6], 'stoneDark', { pattern: 'earth', level: 2 });
    box([1.4, 10.2, -0.17, -0.15, -5, 6.6], 'water', { pattern: 'pool', level: 2 });
    for (const [a, b, c, d] of [[1.1, 1.4, -5.3, 6.9], [10.2, 10.5, -5.3, 6.9], [1.4, 10.2, -5.3, -5], [1.4, 10.2, 6.6, 6.9]]) box([a, b, -1.3, 0.22, c, d], 'stone', { pattern: 'courses', extra: 0.4, level: 1 });
    box([1, 5.4, 0.12, 0.24, 0, 1.5], 'wood', { pattern: 'wood', floor: true, level: 2 });
    for (const x of [2.2, 5]) for (const z of [0.1, 1.4]) round(x, -1.2, z, 0.09, 1.9, 'pole', 'wood', { pattern: 'wood', level: 1 });
    // The boat: a bundle of reeds, bent up at both ends.
    for (const x of [-0.42, 0, 0.42]) box([7.6 + x - 0.24, 7.6 + x + 0.24, -0.3, 0.12, -2.6, 3.2], 'crumb', { pattern: 'reed', level: 1 });
    for (const [z, z2, up] of [[3.2, 4, 0.2], [4, 4.5, 0.6], [-3.4, -2.6, 0.2], [-3.9, -3.4, 0.6]]) box([7.3, 7.9, -0.25 + up, 0.15 + up, z, z2], 'crumb', { pattern: 'reed', level: 1 });
    for (const z of [-2, -0.4, 1.2, 2.6]) box([6.9, 8.3, -0.32, 0.15, z, z + 0.1], 'bronze');
    box([7.55, 7.65, 0.1, 0.2, -1.8, 2], 'wood', { pattern: 'wood' });
    for (const x of [-0.6, 2.2]) round(x, 0.17, 7.6, 0.07, 2.3, 'pole', 'wood', { pattern: 'wood', level: 1 }); // the line with fish
    box([-0.6, 2.2, 2.3, 2.34, 7.58, 7.62], 'linen');
    for (let i = 0; i < 6; i++) {
      oval([-0.33 + i * 0.44, -0.13 + i * 0.44, 1.6, 2.2, 7.55, 7.65], 'ball', /** @type {const} */ (['steel', 'pink', 'mint'])[i % 3], { pattern: 'scales' });
      taper([-0.28 + i * 0.44, -0.18 + i * 0.44, 2.15, 2.34, 7.58, 7.62], -0.06, 0, 'grey');
    }
    for (const [x, z] of [[3.6, 7.9], [4.6, 7.7], [5.5, 8]]) {
      round(x, 0.17, z, 0.4, 0.8, 'cushion', 'wood', { pattern: 'wood', solid: true });
      round(x, 0.9, z, 0.33, 0.08, 'pole', 'sky', { pattern: 'water' });
      for (const at of [-0.12, 0.1]) oval([x + at - 0.07, x + at + 0.07, 0.9, 1.06, z - 0.24, z + 0.24], 'ball', at > 0 ? 'pink' : 'steel', { pattern: 'scales' });
    }
    box([x0 - 0.02, x0 + 0.04, 0.9, 3, -5, -1.5], 'linen', { pattern: 'net', extra: 0.16 });
    box([x0 + 4.2, x0 + 7.4, roof + 0.7, roof + 2.2, z1 - 0.1, z1 - 0.06], 'linen', { pattern: 'net', extra: 0.2, level: 1 });
    sign([x0 + 4.5, x0 + 6.4, 2.45, 2.85, z1 + 0.01, z1 + 0.07], 'Fresh fish', 'cream', { ink: 'dark', level: 1 });
  },
});

const POTTER = createHome({
  name: 'potter house', wide: 17, deep: 18, wall: 'clay', band: 'crust', door: 'red', left: -7.9,
  trees: [{ at: [7.2, -6.6, 0.2], plant: 'olive', size: 0.8 }],
  indoors({ box, round }, { x0, x1, z0, middle, base, living, bedroom, day, night }) {
    // Pots up to the ceiling along one wall, and a table where they get their colours. Only the bed is free of them, mostly.
    const [l, b] = [{ room: living }, { room: bedroom }];
    day.table(x0 + 4.1, middle + 3.1);
    for (let row = 0; row < 5; row++) {
      box([x1 - 0.68, x1 - 0.33, base + 0.3 + row * 0.5, base + 0.34 + row * 0.5, middle + 0.9, middle + 4.6], 'wood', { pattern: 'wood', solid: row < 2, ...l });
      for (let i = 0; i < 8; i++) if ((i * 3 + row) % 7) round(x1 - 0.5, base + 0.34 + row * 0.5, middle + 1.15 + i * 0.46, 0.13, 0.24 + ((i + row) % 3) * 0.06, /** @type {const} */ (['vase', 'jar', 'bowl', 'pot'])[(i + row * 2) % 4], /** @type {const} */ (['clay', 'blue', 'turquoise', 'crust', 'red'])[(i * 2 + row) % 5], l);
    }
    for (const z of [0.9, 4.56]) box([x1 - 0.68, x1 - 0.33, base, base + 2.5, middle + z - 0.03, middle + z + 0.03], 'wood', { pattern: 'wood', ...l });
    for (let i = 0; i < 4; i++) round(x0 + 3.62 + i * 0.2, base + 0.77, middle + 2.85, 0.07, 0.1, 'pot', /** @type {const} */ (['red', 'blue', 'yellow', 'white'])[i], l); // paint
    night.bed(x0 + 2.2, z0 + 0.5, 'orange', 1.9);
    for (const x of [1.4, 4.7]) {
      round(x0 + x, base, z0 + 0.8, 0.3, 0.95, 'jar', x > 2 ? 'blue' : 'clay', { solid: true, ...b });
      round(x0 + x, base + 0.95, z0 + 0.8, 0.14, 0.24, 'lampshade', 'linen', b);
    }
    box([x0 + 0.6, x0 + 1.9, base, base + 0.02, z0 + 1.9, z0 + 3.5], 'red', { pattern: 'rug', ...b });
    for (let i = 0; i < 7; i++) round(x0 + 1.1 + i * 0.62, base + 2.36, z0 + 3.78, 0.12, 0.26, i % 2 ? 'vase' : 'jar', i % 2 ? 'turquoise' : 'crust', b);
    box([x0 + 0.8, x0 + 5.1, base + 2.3, base + 2.35, z0 + 3.64, z0 + 3.9], 'wood', { pattern: 'wood', ...b });
  },
  more({ box, round, oval, sign }, { roof, x0, z1 }) {
    // The kiln: a beehive of brick with a fire under it. Before it the wheel, and pots everywhere.
    round(5.6, 0.1, -1.6, 1.6, 1, 'pole', 'brick', { pattern: 'bricks', solid: true, level: 2 });
    round(5.6, 1.1, -1.6, 1.55, 1.9, 'dovecote', 'brick', { pattern: 'bricks', solid: true, level: 2 });
    round(5.6, 2.95, -1.6, 0.4, 0.5, 'pole', 'dark', { level: 1 });
    box([5.1, 6.1, 0.17, 0.85, -0.2, 0.06], 'dark');
    for (const x of [5.35, 5.6, 5.85]) round(x, 0.2, 0, 0.12, 0.42, 'cone', 'orange', { pattern: 'glow', extra: 1 });
    round(3.6, 0.17, 3.2, 0.5, 0.12, 'pole', 'wood', { pattern: 'wood', solid: true });
    round(3.6, 0.28, 3.2, 0.07, 0.4, 'pole', 'wood');
    round(3.6, 0.66, 3.2, 0.34, 0.06, 'pole', 'stone', { solid: true });
    round(3.6, 0.72, 3.2, 0.17, 0.34, 'vase', 'clay');
    box([2.7, 3.1, 0.17, 0.55, 2.9, 3.5], 'wood', { pattern: 'wood', solid: true });
    for (let row = 0; row < 3; row++) { // shelves of what is for sale
      box([4.9, 8, 0.5 + row * 0.55, 0.55 + row * 0.55, 6.6 - row * 0.3, 7.1 - row * 0.3], 'wood', { pattern: 'wood', solid: row === 0 });
      for (let i = 0; i < 6; i++) round(5.2 + i * 0.5, 0.55 + row * 0.55, 6.85 - row * 0.3, 0.16, 0.3 + (i % 2) * 0.1, /** @type {const} */ (['jar', 'vase', 'bowl', 'pot'])[(i + row) % 4], /** @type {const} */ (['clay', 'blue', 'crust', 'turquoise', 'red'])[(i * 2 + row) % 5]);
    }
    for (const x of [4.9, 7.95]) box([x, x + 0.06, 0.17, 1.9, 6.05, 7], 'wood', { pattern: 'wood' });
    for (const [x, z, size] of [[2.3, 5.6, 1], [2.9, 6.3, 0.75], [2, 6.6, 0.6]]) round(x, 0.17, z, 0.34 * size, 0.95 * size, 'jar', 'clay', { solid: true });
    box([6.6, 8, 0.17, 0.75, 1.4, 2.8], 'brick', { pattern: 'earth', solid: true }); // wet clay
    oval([6.7, 7.9, 0.6, 1.1, 1.5, 2.7], 'dome', 'clay', { pattern: 'earth' });
    for (let i = 0; i < 5; i++) round(x0 + 0.5 + i * 1.7, roof + 0.7, z1 - 0.1, 0.15, 0.4, i % 2 ? 'vase' : 'jar', i % 2 ? 'blue' : 'clay', { level: 1 });
    sign([x0 + 4.5, x0 + 6.4, 2.45, 2.85, z1 + 0.01, z1 + 0.07], 'Pots & jars', 'cream', { ink: 'dark', level: 1 });
  },
});

/** The house of the keeper of pigeons: whitewashed, with a loft full of nests over the back half and three pointed towers on top of that, as in the villages of the Delta. In front of the loft lies a terrace.
 * Downstairs letters come and go, because these pigeons carry post. @type {Source} */
const PIGEONS = {
  name: 'pigeon house', area: [-8.5, 8.5, -9, 9], top: 13, reach: [34, 160], bodies: [[-7, 3, 3.5, -8.5, 1.5], [-7, 3, 6.9, -8.5, -2.3]],
  trees: [{ at: [6.9, 3.2, 0.2], plant: 'sycamore fig', size: 0.6 }],
  build(building) {
    const { box, round, steps, room, wall, sign, use } = building;
    const [base, thick, loftBase] = [0.3, 0.32, 3.5];
    box([-8.5, 8.5, 0, 0.17, -9, 9], 'earth', { pattern: 'earth', level: 2 });
    box([-4.9, -3.5, 0.1, 0.2, 1.5, 9], 'paving', { pattern: 'paving', level: 2 });
    const hole = [1.4, 2.6, -7, -2.95];
    const shade = /** @type {const} */ ({ light: 'shade', lamp: 2.3 });
    const office = room([-6.68, 2.68, -2.54, 1.18], base, 3.2, { floor: 'floorRed', ceiling: 'cream', ...shade });
    const alcove = room([-6.68, -1.48, -8.18, -2.7], base, 3.2, { floor: 'wood', pattern: 'wood', ceiling: 'sand', ...shade });
    const store = room([-1.32, 2.68, -8.18, -2.7], base, 3.2, { floor: 'floorRed', ceiling: 'cream', ...shade });
    const loft = room([-6.68, 2.68, -8.18, -2.62], loftBase, 6.6, { floor: 'crust', pattern: 'wood', ceiling: 'cream', hole, ...shade });
    const white = /** @type {const} */ ({ thick, color: 'cream', pattern: 'wall' });
    const inner = /** @type {const} */ ({ thick: 0.16, color: 'rose', pattern: 'plain' });
    const [low, mid, high] = [base - 0.1, loftBase, 6.9];
    wall('x', 1.5, 1, [-7, 3, low, mid], office, -1, [['door', -4.2, 1.1, 0.1, 2.25], ['sash', -1.2, 1.3, 0.9, 2.2], ['sash', 1.4, 1.3, 0.9, 2.2]], white);
    wall('x', -8.5, -1, [-7, -1.4, low, mid], alcove, -1, [['sash', -4.2, 1.2, 1.1, 2.2]], white);
    wall('x', -8.5, -1, [-1.4, 3, low, mid], store, -1, [['sash', 0, 1, 1.1, 2.2]], white);
    wall('z', -7, -1, [-2.62, 1.5, low, mid], office, -1, [['sash', -0.6, 1.2, 0.9, 2.2]], white);
    wall('z', -7, -1, [-8.5, -2.62, low, mid], alcove, -1, [], white);
    wall('z', 3, 1, [-2.62, 1.5, low, mid], office, -1, [], white);
    wall('z', 3, 1, [-8.5, -2.62, low, mid], store, -1, [], white);
    wall('x', -2.54, 1, [-6.9, -1.4, low, mid - 0.1], alcove, office, [['arch', -5.6, 1, 0.1, 2.15]], inner);
    wall('x', -2.54, 1, [-1.4, 2.9, low, mid - 0.1], store, office, [['arch', -0.5, 1, 0.1, 2.15]], inner);
    wall('z', -1.32, 1, [-8.4, -2.6, low, mid - 0.1], alcove, store, [], inner);
    wall('x', -2.3, 1, [-7, 3, mid - 0.1, high], loft, -1, [['door', -4.6, 1, 0.1, 2.15], ['sash', -0.6, 1.2, 1, 2.2]], white);
    wall('x', -8.5, -1, [-7, 3, mid - 0.1, high], loft, -1, [['sash', -2, 1.2, 1, 2.2]], white);
    wall('z', -7, -1, [-8.5, -2.3, mid - 0.1, high], loft, -1, [], white);
    wall('z', 3, 1, [-8.5, -2.3, mid - 0.1, high], loft, -1, [], white);

    // --- Outside: holes with perches all over the loft, painted bands, and the three towers ---
    for (const [a, b, c, d] of [[-7.05, 3.05, -8.55, -8.5], [-7.05, -7, -8.5, 1.5], [3, 3.05, -8.5, 1.5], [-7.05, -4.9, 1.5, 1.55], [-3.5, 3.05, 1.5, 1.55]]) box([a, b, 0.1, 0.75, c, d], 'rose', { pattern: 'wall', level: 1 });
    for (const [a, b, c, d] of [[-7.05, 3.05, 1.5, 1.55], [-7.05, 3.05, -8.55, -8.5], [-7.05, -7, -8.5, 1.5], [3, 3.05, -8.5, 1.5]]) box([a, b, 3.1, 3.4, c, d], 'blue', { pattern: 'bands', level: 1 });
    for (const x of [-7.04, 3.04]) for (let row = 0; row < 3; row++) { // on both sides of the loft
      box([x - 0.03, x + 0.03, 4.3 + row * 0.75, 4.62 + row * 0.75, -7.9 + (row % 2) * 0.35, -7.62 + (row % 2) * 0.35], 'dark', { rows: [[7, 0, 0, 0.75]], level: 1 });
      box([x - 0.14, x + 0.14, 4.2 + row * 0.75, 4.26 + row * 0.75, -7.9 + (row % 2) * 0.35, -7.62 + (row % 2) * 0.35], 'wood', { rows: [[7, 0, 0, 0.75]] });
    }
    for (let row = 0; row < 3; row++) {
      box([0.9 + (row % 2) * 0.35, 1.18 + (row % 2) * 0.35, 4.3 + row * 0.75, 4.62 + row * 0.75, -2.33, -2.26], 'dark', { rows: [[3, 0.68, 0, 0]], level: 1 });
      box([0.9 + (row % 2) * 0.35, 1.18 + (row % 2) * 0.35, 4.2 + row * 0.75, 4.26 + row * 0.75, -2.3, -2.12], 'wood', { rows: [[3, 0.68, 0, 0]] });
    }
    box([-7, 3, 6.78, high, -8.5, -2.3], 'cream', { pattern: 'wall', level: 2 });
    addMerlons(building, [-7, 3, -8.5, -2.3], high, 'cream', 'wall', 'rounded');
    for (const [x, size] of [[-5.1, 0.86], [-2, 1.1], [1.1, 0.86]]) {
      const radius = 1.42 * size;
      round(x, high, -5.4, radius, 3.9 * size, 'dovecote', 'white', { pattern: 'wall', level: 2 });
      round(x, high + 3.84 * size, -5.4, 0.42 * size, 0.7 * size, 'cone', 'clay', { level: 1 });
      round(x, high + 0.5 * size, -5.4, radius * 1.01, 0.16, 'pole', 'rose', { level: 1 });
      for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
        const angle = ((i + (row % 2) / 2) / 8) * Math.PI * 2;
        const reach = radius * [0.95, 0.9, 0.78][row];
        const [atX, atZ, y] = [x + Math.sin(angle) * reach, -5.4 + Math.cos(angle) * reach, high + (1 + row * 0.72) * size];
        box([atX - 0.1, atX + 0.1, y, y + 0.22, atZ - 0.1, atZ + 0.1], 'dark', { level: 1 });
        box([atX + Math.sin(angle) * 0.15 - 0.03, atX + Math.sin(angle) * 0.15 + 0.03, y - 0.09, y - 0.05, atZ + Math.cos(angle) * 0.15 - 0.03, atZ + Math.cos(angle) * 0.15 + 0.03], 'wood');
      }
    }
    // The terrace in front of the loft, with a low wall, a line for washing and a place to sit.
    box([-7, 3, 3.38, loftBase, -2.3, 1.5], 'rose', { pattern: 'tiles', floor: true, level: 2 });
    for (const [a, b, c, d] of [[-7, 3, 1.3, 1.5], [-7, -6.8, -2.3, 1.5], [2.8, 3, -2.3, 1.5]]) box([a, b, loftBase, loftBase + 0.75, c, d], 'cream', { pattern: 'wall', solid: true, level: 2 });
    hangWashing(building, -1.6, loftBase, 0.7, 3.8);
    use('parasol', -5.4, loftBase, -0.4, 0.95);
    for (const x of [-6.1, -4.7]) round(x, loftBase, -0.4, 0.3, 0.2, 'cushion', 'blue', { pattern: 'cloth', extra: 9 });
    box([-4.9, -3.5, 2.62, 2.7, 1.5, 2.6], 'green', { pattern: 'cloth', level: 1 });
    sign([-2.4, 0, 2.55, 2.98, 1.52, 1.6], 'Pigeon Post', 'cream', { ink: 'dark', level: 1 });

    // --- The office: who wants to send a letter hangs it on a pigeon. Racks with a hole for every town, and maps of the ways ---
    const o = { room: office };
    box([-1.9, 2.5, base, base + 0.95, -0.95, -0.35], 'wood', { pattern: 'wood', solid: true, ...o });
    box([-2, 2.55, base + 0.95, base + 1.02, -1.02, -0.28], 'marble', o);
    for (let row = 0; row < 5; row++) for (let i = 0; i < 6; i++) { // the rack beside the counter
      const [y, z] = [base + 0.5 + row * 0.42, -2.3 + i * 0.52];
      if (z > -0.2) continue;
      box([2.36, 2.66, y, y + 0.36, z, z + 0.46], 'dark', o);
      if ((row * 5 + i) % 3) addLetter(building, [2.34, 2.6, y + 0.03, y + 0.15, z + 0.1, z + 0.22], i % 2 ? 'linen' : 'crumb', o);
      box([2.32, 2.66, y - 0.05, y, z - 0.03, z + 0.5], 'wood', { pattern: 'wood', ...o });
    }
    use('papyrus', 1.6, base + 1.1, -2.5, 0.62, o);
    box([-0.6, 0.1, base + 1.02, base + 1.4, -0.86, -0.46], 'gold', { pattern: 'net', extra: 0.07, ...o }); // a cage that stands open
    for (const x of [-0.6, 0.06]) box([x, x + 0.04, base + 1.02, base + 1.46, -0.86, -0.46], 'gold', { pattern: 'metal', ...o });
    for (let i = 0; i < 4; i++) box([0.6 + i * 0.34, 0.84 + i * 0.34, base + 1.02, base + 1.035, -0.8 + (i % 2) * 0.12, -0.52 + (i % 2) * 0.12], i % 2 ? 'linen' : 'white', { pattern: 'reed', ...o });
    use('bench', -2.6, base, 0.75, 0.8, { ...o, turn: 2 });
    box([-5.2, -3.2, base, base + 0.02, -0.9, 1], 'green', { pattern: 'rug', ...o });
    for (let i = 0; i < 3; i++) round(-6.35, base, -1.9 + i * 0.1, 0.22, 0.02, 'pole', 'wood', o);
    for (let i = 0; i < 4; i++) box([-6.66, -6.6, base + 1.5, base + 2, -2.3 + i * 0.28, -2.1 + i * 0.28], i % 2 ? 'white' : 'grey', { pattern: 'stripes', extra: 0.05, ...o }); // feathers

    // --- Where the keeper lives: a bed in an alcove of clay, an oven like a beehive, and lamps in old nest holes ---
    const a = { room: alcove };
    box([-6.68, -4.2, base, base + 0.55, -8.18, -6.5], 'sand', { pattern: 'wall', solid: true, ...a });
    box([-6.6, -4.3, base + 0.55, base + 0.72, -8.1, -6.6], 'linen', { pattern: 'cloth', extra: 9, ...a });
    box([-5.8, -4.28, base + 0.6, base + 0.76, -8.12, -6.56], 'purple', { pattern: 'rug', ...a });
    box([-6.5, -6, base + 0.7, base + 0.84, -7.9, -6.9], 'white', { pattern: 'cloth', extra: 9, ...a });
    for (const [x, y] of [[-6.1, 1.5], [-5.3, 1.5], [-5.7, 1.95]]) {
      box([x - 0.16, x + 0.16, base + y, base + y + 0.32, -8.18, -8.1], 'dark', a);
      round(x, base + y + 0.02, -8.06, 0.06, 0.16, 'ball', 'yellow', { pattern: 'glow', extra: 1, ...a });
    }
    round(-2.3, base, -7.3, 0.72, 0.7, 'pole', 'clay', { pattern: 'bricks', solid: true, ...a });
    round(-2.3, base + 0.7, -7.3, 0.7, 1, 'dome', 'clay', { pattern: 'earth', solid: true, ...a });
    box([-2.55, -2.05, base + 0.72, base + 1.14, -6.68, -6.58], 'dark', a);
    round(-2.3, base + 0.74, -6.62, 0.1, 0.26, 'cone', 'orange', { pattern: 'glow', extra: 1, ...a });
    box([-1.9, -1.5, base, base + 0.85, -6, -4.2], 'sand', { pattern: 'wall', solid: true, ...a });
    for (let i = 0; i < 4; i++) round(-1.7, base + 0.85, -5.75 + i * 0.44, 0.13, 0.22 + (i % 2) * 0.1, i % 2 ? 'jar' : 'bowl', /** @type {const} */ (['turquoise', 'clay', 'blue', 'crust'])[i], a);
    round(-4.1, base, -4.6, 0.55, 0.42, 'pole', 'sand', { pattern: 'wall', solid: true, ...a });
    round(-4.1, base + 0.42, -4.6, 0.66, 0.06, 'pole', 'wood', { pattern: 'wood', ...a });
    for (const [dx, dz] of [[-1, 0.2], [0.9, -0.3], [0, 0.95]]) round(-4.1 + dx, base, -4.6 + dz, 0.3, 0.28, 'cushion', dx > 0 ? 'yellow' : 'red', { pattern: 'cloth', extra: 9, ...a });
    round(-4.1, base + 0.48, -4.6, 0.17, 0.1, 'bowl', 'crumb', { pattern: 'bread', ...a });

    // --- Grain, baskets to travel in, and the stairs up ---
    const s = { room: store };
    steps([hole[0], hole[1], base, loftBase, hole[2], hole[3]], 'sand', { pattern: 'wall', room: store });
    for (const [x, z] of [[-0.8, -7.7], [-0.1, -7.8], [0.6, -7.6], [-0.75, -6.9]]) round(x, base, z, 0.33, 0.72, 'cushion', 'linen', { pattern: 'cloth', extra: 9, solid: true, ...s });
    round(-0.1, base + 0.68, -7.8, 0.2, 0.08, 'dome', 'yellow', { pattern: 'bread', ...s });
    for (let i = 0; i < 3; i++) box([-1.28, -0.7, base + i * 0.42, base + 0.38 + i * 0.42, -5.9, -5.1], 'crumb', { pattern: 'reed', solid: true, ...s });
    for (let i = 0; i < 3; i++) box([-0.72, -0.68, base + 0.08 + i * 0.42, base + 0.3 + i * 0.42, -5.8, -5.2], 'dark', { pattern: 'net', extra: 0.06, ...s });

    // --- The loft: nests from the floor to the ceiling, each a jar that lies on its side, with straw and sometimes eggs ---
    const n = { room: loft };
    for (let row = 0; row < 5; row++) {
      box([-6.66, -6.02, loftBase + 0.28 + row * 0.5, loftBase + 0.34 + row * 0.5, -8.1, -2.9], 'sand', { pattern: 'wall', solid: row < 3, ...n });
      for (let i = 0; i < 9; i++) {
        const z = -7.82 + i * 0.57;
        box([-6.5, -6.06, loftBase + 0.36 + row * 0.5, loftBase + 0.7 + row * 0.5, z - 0.19, z + 0.19], 'dark', n);
        box([-6.1, -6.04, loftBase + 0.34 + row * 0.5, loftBase + 0.42 + row * 0.5, z - 0.2, z + 0.2], (i + row) % 2 ? 'crumb' : 'yellow', { pattern: 'reed', ...n });
        if ((i * 2 + row) % 5 === 0) for (const at of [-0.06, 0.06]) round(-6.08, loftBase + 0.42 + row * 0.5, z + at, 0.045, 0.1, 'ball', 'white', n);
        box([-5.98, -5.8, loftBase + 0.3 + row * 0.5, loftBase + 0.33 + row * 0.5, z - 0.04, z + 0.04], 'wood', { pattern: 'wood', ...n });
      }
      box([-6.66, -6, loftBase + 0.28 + row * 0.5, loftBase + 0.78 + row * 0.5, -8.16, -8.1], 'clay', { pattern: 'wall', ...n });
    }
    for (const y of [1.3, 1.9, 2.5]) box([-4.4, 0.8, loftBase + y, loftBase + y + 0.05, -7.6 + (y - 1.3) * 0.5, -7.55 + (y - 1.3) * 0.5], 'wood', { pattern: 'wood', ...n }); // perches, one above the other
    for (const x of [-4.4, 0.75]) box([x - 0.04, x + 0.04, loftBase, loftBase + 2.6, -7.5, -7.4], 'wood', { pattern: 'wood', ...n });
    box([-3.4, -1.4, loftBase, loftBase + 0.28, -5.6, -5.1], 'stone', { solid: true, ...n }); // water
    box([-3.3, -1.5, loftBase + 0.22, loftBase + 0.3, -5.5, -5.2], 'water', { pattern: 'water', ...n });
    for (const [x, z] of [[-0.3, -5.5], [0.3, -5.1]]) round(x, loftBase, z, 0.26, 0.2, 'bowl', 'clay', n);
    for (const [x, z] of [[-0.3, -5.5], [0.3, -5.1]]) round(x, loftBase + 0.16, z, 0.2, 0.08, 'dome', 'yellow', { pattern: 'bread', ...n });
    for (let i = 0; i < 12; i++) box([-5.4 + ((i * 47) % 60) / 10, -5.28 + ((i * 47) % 60) / 10, loftBase + 0.005, loftBase + 0.02, -7 + ((i * 31) % 38) / 10, -6.96 + ((i * 31) % 38) / 10], i % 3 ? 'white' : 'grey', n); // feathers
    box([1.28, 1.34, loftBase, loftBase + 0.9, hole[2], hole[3] - 1], 'wood', { pattern: 'wood', solid: true, ...n });

    // --- The yard: a tower of its own, a trough, sacks of grain, and a bench to watch them from ---
    const [tx, tz] = [5.9, -3.8];
    round(tx, 0.1, tz, 1.9, 2.2, 'pole', 'cream', { pattern: 'wall', solid: true, level: 2 });
    round(tx, 2.2, tz, 1.95, 5, 'dovecote', 'white', { pattern: 'wall', solid: true, level: 2 });
    round(tx, 7.1, tz, 0.5, 0.8, 'cone', 'clay', { level: 1 });
    for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) {
      const angle = ((i + (row % 2) / 2) / 8) * Math.PI * 2;
      const reach = (1.92 - row * row * 0.06) * 0.94;
      const [atX, atZ, y] = [tx + Math.sin(angle) * reach, tz + Math.cos(angle) * reach, 2.6 + row * 0.8];
      box([atX - 0.11, atX + 0.11, y, y + 0.24, atZ - 0.11, atZ + 0.11], 'dark', { level: 1 });
      box([atX + Math.sin(angle) * 0.18 - 0.03, atX + Math.sin(angle) * 0.18 + 0.03, y - 0.1, y - 0.05, atZ + Math.cos(angle) * 0.18 - 0.03, atZ + Math.cos(angle) * 0.18 + 0.03], 'wood');
    }
    box([-1.6, 0.4, 0.17, 0.5, 4.4, 5], 'stone', { solid: true });
    box([-1.5, 0.3, 0.42, 0.47, 4.5, 4.9], 'yellow', { pattern: 'bread' });
    for (const [x, z] of [[2, 2.3], [2.6, 2.7], [1.5, 2.8]]) round(x, 0.17, z, 0.32, 0.7, 'cushion', 'linen', { pattern: 'cloth', extra: 9, solid: true });
    use('bench', -0.6, 0.17, 7.4, 0.9, { turn: 2 });
    use('flowerbox', -6.1, 0.17, 1.95, 0.8);
    for (const x of [-5.2, -3.2]) {
      round(x, 0.17, 2, 0.24, 0.4, 'pot', 'blue');
      round(x, 0.5, 2, 0.32, 0.6, 'ball', 'leaf', { pattern: 'leaves' });
    }
  },
};
/** A rolled letter that lies along x. @param {Building} building @param {number[]} box @param {Color} color @param {import('./kit.js').Options} options */
function addLetter({ box }, [x0, x1, y0, y1, z0, z1], color, options) {
  box([x0, x1, y0, y1, z0, z1], color, { pattern: 'reed', ...options });
  box([(x0 + x1) / 2 - 0.02, (x0 + x1) / 2 + 0.02, y0 - 0.005, y1 + 0.005, z0 - 0.005, z1 + 0.005], 'red', options);
}

/** @type {Source[]} */
export const HOMES = [FLATS, FISHER, POTTER, PIGEONS];
