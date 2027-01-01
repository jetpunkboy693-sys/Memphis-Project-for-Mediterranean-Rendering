// The Parliament of Aegypt: a horseshoe of stone, 120 m wide, that opens towards the National Mall. In its bend stands the great chamber under a golden dome.
// Its walls are three rooms thick and have no window to the chamber: nobody outside gets to see how the members argue.
import { addFrieze } from './mall.js';

/** @typedef {import('./kit.js').Source} Source */

const BEND = { z: -14, middle: 47, deep: 22, parts: 12 }; // the round part: its centre, and the ring of stone around it
/** Places along the bend, from the left end to the right. @param {number} count @param {number} radius @returns {{ x: number, z: number, yaw: number }[]} yaw: looks outwards */
const along = (count, radius) => Array.from({ length: count }, (_, i) => {
  const turn = ((i + 0.5) / count) * Math.PI;
  return { x: Math.cos(turn) * radius, z: BEND.z - Math.sin(turn) * radius, yaw: (Math.atan2(Math.cos(turn), -Math.sin(turn)) / Math.PI) * 180 };
});

/** @type {Source} */
export const PARLIAMENT = {
  name: 'Parliament of Aegypt', area: [-68, 68, -74, 66], top: 78, reach: [55, 520], ground: 'paved',
  bodies: [[-22, 22, 34, -36, 8], [36, 58, 21, -14, 46], [-58, -36, 21, -14, 46], [-40, 40, 21, -68, -44], [32, 62, 30, 46, 56], [-62, -32, 30, 46, 56]],
  trees: [{ at: [20, 27, 0.2], plant: 'date palm', size: 1, mirror: true, rows: [[5, 0, 0, 7]] }],
  build(building) {
    const { box, taper, round, steps, sign, use, spot } = building;
    box([-68, 68, 0, 0.17, -74, 66], 'paving', { pattern: 'paving', level: 2 });
    const { middle, deep, parts } = BEND;
    const high = 21;
    // --- The bend: blocks of stone side by side, each turned a little further ---
    const wide = 2 * (middle + deep / 2) * Math.tan(Math.PI / parts / 2) + 0.1;
    along(parts, middle).forEach(({ x, z, yaw }, i) => {
      const put = (/** @type {number} */ halfX, /** @type {number} */ halfZ, /** @type {number} */ low, /** @type {number} */ top, /** @type {import('./kit.js').Color} */ color, options = {}) => box([x - halfX, x + halfX, low, top, z - halfZ, z + halfZ], color, { yaw, level: 2, ...options });
      const lift = (i % 2) * 0.03;
      put(wide / 2 + 0.3, deep / 2 + 0.7, 0.1, 2.2 + lift, 'basalt', { pattern: 'marble' });
      put(wide / 2, deep / 2, 2, high + lift, 'marble', { pattern: 'marble', solid: true });
      put(wide / 2 + 0.06, deep / 2 + 0.08, 15.4, 17.4, 'marble', { pattern: 'glyphs', extra: 1.95 });
      put(wide / 2 + 0.1, deep / 2 + 0.16, 15.1, 15.4, 'gold', { level: 1 });
      put(wide / 2 + 0.1, deep / 2 + 0.16, 17.4, 17.7, 'gold', { level: 1 });
      put(wide / 2 + 0.3, deep / 2 + 0.9, high, high + 1.3 + lift, 'marbleDark');
      put(wide / 2 - 1.2, deep / 2 - 1.2, high + 1.2, high + 4.5 + lift, 'marble', { pattern: 'marble' });
      put(wide / 2 - 1.1, deep / 2 - 1.1, high + 3, high + 4, 'blue', { pattern: 'bands', level: 1 });
    });
    // Outside, a deep blind niche in every second block, and half columns between them.
    along(parts, middle + deep / 2 + 0.25).forEach(({ x, z, yaw }, i) => {
      box([x - 2.4, x + 2.4, 2.2, 12.5, z - 0.4, z + 0.4], i % 2 ? 'marbleDark' : 'red', { yaw, level: 1, pattern: i % 2 ? 'glyphs' : 'plain', extra: i % 2 ? 1.6 : 0 });
      box([x - 2.8, x + 2.8, 12.5, 13.4, z - 0.7, z + 0.7], 'gold', { yaw, level: 1 });
    });
    along(parts + 1, middle + deep / 2 + 1.1).forEach(({ x, z }) => round(x, 2, z, 1.1, 13.2, 'column', 'marble', { pattern: 'marble', level: 2 }));
    // Inside the horseshoe, a walk below columns.
    along(20, 32.6).forEach(({ x, z }) => use('column', x, 0.17, z, 1.35));
    along(parts, 33.4).forEach(({ x, z, yaw }) => box([x - 4.7, x + 4.7, 13.6, 15.2, z - 2.4, z + 2.4], 'marble', { yaw, pattern: 'marble', level: 2 }));
    // --- The two arms, and the towers at their ends ---
    box([36, 58, 0.1, high, -14, 48], 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([35.3, 58.7, 0.1, 2.2, -14, 48], 'basalt', { pattern: 'marble', mirror: 'x' });
    addFrieze(building, [36, 58, -14, 48], 15.4, 17.4, 'marble', 1.95, { mirror: 'x' });
    box([35.1, 58.9, high, high + 1.3, -14, 48], 'marbleDark', { mirror: 'x' });
    box([37.5, 56.5, high + 1.2, high + 4.5, -14, 46], 'marble', { pattern: 'marble', mirror: 'x' });
    use('column', 33.4, 0.17, -10, 1.35, { mirror: 'x', rows: [[10, 0, 0, 5.8]] });
    box([31.6, 36, 13.6, 15.2, -14, 45], 'marble', { pattern: 'marble', mirror: 'x' });
    for (const x of [35.9, 58.05]) box([x - 0.1, x + 0.1, 4.6, 11, -8.4, -6], 'sky', { pattern: 'window', extra: 0.4, mirror: 'x', rows: [[9, 0, 0, 5.8]], level: 2 });
    taper([32, 62, 0.1, 31, 45, 57], 2.4, 1.9, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([34.4, 59.6, 31, 32.8, 46.6, 55.4], 'marbleDark', { mirror: 'x' });
    taper([33.7, 60.3, 22, 24.4, 46.2, 55.8], 0.2, 0.16, 'marble', { pattern: 'glyphs', extra: 2.35, mirror: 'x', level: 2 });
    taper([33.95, 60.05, 25.4, 28.6, 46.4, 55.6], 0.3, 0.2, 'blue', { pattern: 'bands', mirror: 'x' });
    use('banner', 39.5, 8, 56.6, 1.3, { mirror: 'x', rows: [[3, 7.5, 0, 0]] });
    use('standingKing', 37.4, 1.8, 59.8, 5, { mirror: 'x', rows: [[2, 19.2, 0, 0]] });
    taper([34.6, 40.2, 0.1, 1.85, 57.3, 62.6], 0.1, 0.1, 'marbleDark', { pattern: 'marble', solid: true, mirror: 'x', rows: [[2, 19.2, 0, 0]] });
    use('flag', 43, 0.17, 59, 2.6, { mirror: 'x', rows: [[2, 8, 0, 0]] });
    // --- The great chamber: a round hall with columns around it, a second storey, and the dome ---
    for (const [radius, y] of [[29, 0.9], [27.6, 1.7], [26.4, 2.5]]) round(0, 0, BEND.z, radius, y, 'pole', 'marbleDark', { pattern: 'marble', level: 2 });
    round(0, 2.4, BEND.z, 21.5, 17.6, 'pole', 'marble', { pattern: 'marble', level: 2 });
    for (const [halfX, halfZ] of [[15, 15], [20, 8], [8, 20]]) box([-halfX, halfX, 2.4, 19, BEND.z - halfZ, BEND.z + halfZ], 'marble', { solid: true, level: 0 }); // nobody walks through it
    for (let i = 0; i < 24; i++) {
      const turn = ((i + 0.5) / 24) * Math.PI * 2;
      use('column', Math.cos(turn) * 24.2, 2.5, BEND.z + Math.sin(turn) * 24.2, 1.5);
    }
    round(0, 17.4, BEND.z, 26.4, 3.4, 'pole', 'marble', { pattern: 'glyphs', extra: 3.3, level: 2 });
    round(0, 20.8, BEND.z, 27.2, 1.1, 'pole', 'gold', { level: 2 });
    round(0, 21.9, BEND.z, 19.5, 12, 'pole', 'marble', { pattern: 'marble', level: 2 });
    round(0, 30.5, BEND.z, 20, 2, 'pole', 'blue', { pattern: 'bands', level: 2 });
    for (let i = 0; i < 16; i++) { // kings all around the second storey
      const turn = ((i + 0.5) / 16) * Math.PI * 2;
      const [x, z] = [Math.cos(turn) * 21.2, BEND.z + Math.sin(turn) * 21.2];
      box([x - 0.9, x + 0.9, 21.9, 29.5, z - 0.9, z + 0.9], 'marbleDark', { yaw: (-turn / Math.PI) * 180 + 90, pattern: 'glyphs', extra: 0.9, level: 2 });
    }
    round(0, 33.9, BEND.z, 21, 1.4, 'pole', 'gold', { level: 2 });
    round(0, 35.3, BEND.z, 19.4, 20, 'dome', 'gold', { pattern: 'metal', level: 2 });
    round(0, 54.2, BEND.z, 4.4, 7, 'papyrus', 'marble', { pattern: 'marble', level: 2 });
    round(0, 61, BEND.z, 4.9, 1, 'pole', 'gold', { level: 2 });
    use('ankh', 0, 62, BEND.z, 11);
    // --- The porch in front of it, with the name in letters 3 m high ---
    box([-24, 24, 0.1, 2.5, 6, 21], 'marbleDark', { pattern: 'marble', solid: true, floor: true });
    steps([-20, 20, 0.17, 2.5, 21, 27], 'marble');
    box([-19, 19, 2.4, 20, -4, 9.5], 'marble', { pattern: 'marble', solid: true });
    use('column', -21, 2.5, 18.4, 1.5, { rows: [[8, 6, 0, 0]] });
    box([-24, 24, 17.4, 23, 7, 21], 'marble', { pattern: 'marble' });
    sign([-22.6, 22.6, 18.1, 22.3, 20.95, 21.3], 'PARLIAMENT OF AEGYPT', 'blue', { ink: 'gold' });
    box([-25, 25, 23, 24.2, 5, 22], 'marbleDark');
    taper([-24.6, 24.6, 24.2, 33, 5.4, 21.4], 24.2, 0, 'marble', { pattern: 'marble' });
    use('wings', 0, 25.3, 21.5, 3.1);
    box([-4.4, 4.4, 2.5, 14.6, 9.4, 10], 'marbleDark', { pattern: 'glyphs', extra: 1, level: 2 });
    box([-3.2, 3.2, 2.5, 13, 9.9, 10.2], 'wood', { pattern: 'wood', level: 2 });
    box([-3.2, 3.2, 3.6, 4, 10.2, 10.3], 'gold', { pattern: 'metal', rows: [[6, 0, 1.7, 0]] });
    box([-0.08, 0.08, 2.5, 13, 10.15, 10.32], 'dark', { level: 1 });
    spot('locked', 0, 3.8, 10.2);
    use('guard', 5.6, 2.5, 12.4, 2.6, { mirror: 'x', rows: [[2, 5.4, 0, 0]] });
    use('lion', 22.4, 2.5, 24.2, 2.8, { mirror: 'x' });
    box([20, 24.8, 0.1, 2.52, 21, 27.2], 'marbleDark', { pattern: 'marble', solid: true, mirror: 'x' });
    use('brazier', 12, 2.5, 19.8, 2.2, { mirror: 'x' });
    // --- The court ---
    box([14, 27, 0.1, 0.24, 30, 62], 'lawn', { pattern: 'lawn', mirror: 'x', level: 2 });
    use('lantern', 11, 0.17, 32, 1.2, { mirror: 'x', rows: [[4, 0, 0, 9]] });
    use('sphinx', 7, 0.17, 33, 1.2, { mirror: 'x', rows: [[3, 0, 0, 10]] });
    use('bench', 12.8, 0.17, 36, 1.2, { mirror: 'x', rows: [[3, 0, 0, 9]], turn: 3 });
  },
};
