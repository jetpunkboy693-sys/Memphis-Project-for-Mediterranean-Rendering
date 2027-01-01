// The National Mall of Aegypt: half a kilometre of lawns, water and palms between the Parliament and the Palace, and the houses of the state that stand along it.
// Nobody gets into the ministries, so they are only built from outside.
/** @typedef {import('./kit.js').Source} Source */
/** @typedef {import('./kit.js').Building} Building */
/** @typedef {import('./kit.js').Color} Color */

/** The green middle. It runs along x. @type {Source} */
export const MALL = {
  name: 'National Mall', area: [-262, 262, -44, 44], top: 64, reach: [60, 420], ground: 'paved', bodies: [],
  trees: [
    // In rows with gaps, so that nothing hides the entrances across the avenue, 130 m from the middle.
    ...[[40, 7], [148, 9]].map(([x, count]) => ({ at: [x, 27, 0.2], plant: 'date palm', size: 1.05, mirror: true, rows: [[count, 12, 0, 0], [2, 0, 0, -54]] })),
    ...[[46, 4], [154, 6]].map(([x, count]) => ({ at: [x, 37, 0.2], plant: 'sycamore fig', size: 0.8, mirror: true, rows: [[count, 18, 0, 0], [2, 0, 0, -74]] })),
    ...[[37, 14], [145, 18]].map(([x, count]) => ({ at: [x, 32, 0.2], plant: 'henna', size: 0.9, mirror: true, rows: [[count, 6, 0, 0], [2, 0, 0, -64]] })),
  ],
  build({ box, taper, round, use, pit }) {
    // --- Ground: paving around the two long pools ---
    const paving = /** @type {const} */ ({ pattern: 'paving', level: 2 });
    for (const [x0, x1, z0, z1] of [[-262, 262, -44, -9], [-262, 262, 9, 44], [-262, -152, -9, 9], [-32, 32, -9, 9], [152, 262, -9, 9]]) box([x0, x1, 0, 0.15, z0, z1], 'paving', paving);
    for (const x of [-152, 32]) {
      pit([x, x + 120, -9, 9], -1.1, 0.02);
      box([x, x + 120, -1.3, -1.1, -9, 9], 'turquoise', { pattern: 'tiles', level: 2 });
      box([x, x + 120, 0, 0.02, -9, 9], 'water', { pattern: 'pool', level: 2 });
      for (const [a0, a1, b0, b1] of [[x - 0.6, x + 120.6, -9.6, -9], [x - 0.6, x + 120.6, 9, 9.6], [x - 0.6, x, -9, 9], [x + 120, x + 120.6, -9, 9]]) box([a0, a1, -1.2, 0.5, b0, b1], 'marble', { pattern: 'marble', solid: true, level: 2 });
      for (const z of [-4, 4]) round(x + 10, -1.1, z, 0.12, 1.9, 'lotus', 'gold', { pattern: 'metal', rows: [[6, 20, 0, 0]] }); // fountains
      for (const z of [-4, 4]) round(x + 10, 0.7, z, 0.35, 1.7, 'cone', 'white', { pattern: 'water', rows: [[6, 20, 0, 0]], level: 1 });
    }
    // --- Lawns, with paths between them ---
    box([34, 92, 0.1, 0.22, 24, 41], 'lawn', { pattern: 'lawn', mirror: 'xz', level: 2, rows: [[3, 62, 0, 0]] });
    box([33.7, 92.3, 0.1, 0.19, 23.7, 41.3], 'marble', { mirror: 'xz', level: 1, rows: [[3, 62, 0, 0]] });
    // --- The great obelisk, on a round square, with four lions ---
    for (const [radius, high, color] of /** @type {[number, number, Color][]} */ ([[25, 0.2, 'marbleDark'], [22, 0.24, 'paving'], [13, 0.75, 'marble'], [10.5, 1.3, 'marble'], [8, 1.9, 'marbleDark']])) round(0, 0, 0, radius, high, 'pole', color, { pattern: 'marble', level: 2, floor: radius < 20 });
    use('obelisk', 0, 1.9, 0, 5.6);
    box([-2.5, 2.5, 3, 12, 3.09, 3.15], 'gold', { pattern: 'glyphs', extra: 1.6, level: 1, mirror: 'z' });
    for (const turn of [0, 1, 2, 3]) use('lion', [0, 9.5, 0, -9.5][turn], 1.25, [9.5, 0, -9.5, 0][turn], 2.4, { turn });
    use('brazier', 15.5, 0.24, 15.5, 1.9, { mirror: 'xz' });
    // --- An avenue of sphinxes on both sides of the water, which look at who walks between them ---
    use('sphinx', 40, 0.15, 14.5, 1.05, { rows: [[9, 13, 0, 0]], turn: 2, mirror: 'x' });
    use('sphinx', 40, 0.15, -14.5, 1.05, { rows: [[9, 13, 0, 0]], turn: 0, mirror: 'x' });
    use('lantern', 46.5, 0.15, 20.5, 1.15, { rows: [[5, 26, 0, 0]], mirror: 'xz' });
    use('bench', 53, 0.15, 21, 1.2, { rows: [[5, 26, 0, 0]], mirror: 'xz', turn: 2 });
    // --- At both ends, kings sit and look over it ---
    use('seatedKing', 176, 0.9, 16, 5, { turn: 3, mirror: 'z' });
    use('seatedKing', -176, 0.9, 16, 5, { turn: 1, mirror: 'z' });
    taper([171.5, 181, 0.1, 0.95, 11.8, 20.2], 0.15, 0.15, 'marbleDark', { pattern: 'marble', mirror: 'xz', solid: true, level: 2 });
    for (const x of [200, 212, 224, 236, 248]) use('flag', x, 0.15, 10, 1, { mirror: 'xz' });
    round(214, 0.1, 0, 7.5, 0.5, 'pole', 'marble', { pattern: 'marble', mirror: 'x', level: 2, solid: true });
    round(214, 0.5, 0, 7, 0.14, 'pole', 'water', { pattern: 'water', mirror: 'x', level: 2 });
    use('wingedScarab', 214, 0.6, 0, 6, { turn: 3 });
    use('wingedScarab', -214, 0.6, 0, 6, { turn: 1 });
  },
};

/** Painted and carved bands that go around a box. @param {Building} building @param {number[]} box x0, x1, z0, z1 @param {number} low @param {number} high @param {Color} color @param {number} extra @param {Partial<import('./kit.js').Options>} [options] */
export function addFrieze({ box }, [x0, x1, z0, z1], low, high, color, extra, options = {}) {
  // Four thin slabs, not one block: there may be a hall inside.
  for (const [a, b, c, d] of [[x0, x1, z0, z0], [x0, x1, z1, z1], [x0, x0, z0, z1], [x1, x1, z0, z1]]) {
    box([a - 0.06, b + 0.06, low, high, c - 0.06, d + 0.06], color, { pattern: 'glyphs', extra, level: 2, ...options });
    for (const y of [low - 0.16, high]) box([a - 0.14, b + 0.14, y, y + 0.16, c - 0.14, d + 0.14], 'gold', { level: 1, ...options });
  }
}

/** A house of the state, 84 m wide and 28 m high. @param {{ name: string, sign: string, look: 'columns' | 'pylon' | 'steps' }} plan @returns {Source} */
const ministry = ({ name, sign, look }) => ({
  name, area: [-46, 46, -28, 28], top: 40, reach: [45, 380], ground: 'paved',
  bodies: look === 'steps' ? [[-40, 40, 9, -24, 13], [-31, 31, 18, -22, 8], [-20, 20, 27, -20, 3]] : [[-38, 38, 20, -24, 9], [-14, 14, 24, -24, 12]],
  trees: [{ at: [13, 24.4, 0.7], plant: 'date palm', size: 0.9, mirror: true, rows: [[5, 7.4, 0, 0]] }],
  build(building) {
    const { box, taper, round, steps: stairs, sign: board, use, spot } = building;
    box([-46, 46, 0, 0.17, -28, 28], 'paving', { pattern: 'paving', level: 2 });
    use('tub', 13, 0.15, 24.4, 1.1, { mirror: 'x', rows: [[5, 7.4, 0, 0]] });
    use('lantern', 9.2, 0.15, 25.4, 1.15, { mirror: 'x', rows: [[3, 14.8, 0, 0]] });
    /** High windows with light behind them, between painted frames. @param {number} x @param {number} count @param {number} step @param {number} low @param {number} high @param {number} z */
    const windows = (x, count, step, low, high, z) => {
      box([x - 1.35, x + 1.35, low - 0.3, high + 0.4, z, z + 0.1], 'marbleDark', { mirror: 'x', rows: [[count, step, 0, 0]], level: 1 });
      box([x - 1, x + 1, low, high, z + 0.08, z + 0.16], 'sky', { pattern: 'window', extra: 0.4, mirror: 'x', rows: [[count, step, 0, 0]], level: 2 });
      box([x - 1.35, x + 1.35, high + 0.4, high + 0.8, z, z + 0.4], 'blue', { mirror: 'x', rows: [[count, step, 0, 0]], level: 1 });
    };
    const gate = (/** @type {number} */ base, /** @type {number} */ z, /** @type {number} */ high) => {
      box([-3.4, 3.4, base, base + high + 1, z, z + 0.5], 'marbleDark', { pattern: 'marble', level: 2 });
      box([-2.5, 2.5, base, base + high, z + 0.4, z + 0.6], 'wood', { pattern: 'wood', level: 2 });
      box([-2.5, 2.5, base + 1, base + 1.3, z + 0.6, z + 0.68], 'gold', { pattern: 'metal', rows: [[Math.floor(high / 1.6), 0, 1.6, 0]] });
      box([-0.06, 0.06, base, base + high, z + 0.58, z + 0.7], 'dark', { level: 1 });
      use('wings', 0, base + high + 1.3, z + 0.5, 1.5);
      spot('locked', 0, base + 1.4, z + 0.6);
    };
    if (look === 'columns') { // the Hall of Maat: a row of giants in front of one long wall
      box([-42, 42, 0.1, 2.4, -25, 17], 'marbleDark', { pattern: 'marble', solid: true, floor: true });
      stairs([-20, 20, 0.15, 2.4, 17, 21.5], 'marble');
      box([-38, 38, 2.4, 22, -24, 9], 'marble', { pattern: 'marble', solid: true });
      use('column', -37.4, 2.4, 14.2, 1.7, { rows: [[12, 6.8, 0, 0]] });
      box([-41, 41, 19.4, 24.5, -25, 17], 'marble', { pattern: 'marble' });
      addFrieze(building, [-41, 41, -25, 17], 20, 21.6, 'marble', 1.55);
      box([-42, 42, 24.5, 25.6, -26, 18], 'marbleDark');
      taper([-41.5, 41.5, 25.6, 35.5, -25, 17.2], 41, 0, 'marble', { pattern: 'marble' });
      use('wings', 0, 27.4, 17.3, 3.2);
      board([-20, 20, 21.9, 24.2, 16.9, 17.15], sign, 'blue', { ink: 'gold' });
      windows(8, 5, 6.8, 5.5, 13.5, 9);
      gate(2.4, 9, 9);
      use('standingKing', 6.8, 2.4, 11.4, 3, { mirror: 'x', rows: [[5, 6.8, 0, 0]] });
      use('jackal', 23.6, 0.15, 19.6, 2.6, { mirror: 'x' });
      use('brazier', 20.8, 2.4, 15.6, 2, { mirror: 'x' });
    } else if (look === 'pylon') { // the library: two towers with banners, and a scroll of stone over the gate
      box([-40, 40, 0.1, 1.6, -25, 15], 'marbleDark', { pattern: 'marble', solid: true, floor: true });
      stairs([-12, 12, 0.15, 1.6, 15, 18.5], 'marble');
      box([-38, 38, 1.6, 20, -24, 8], 'marble', { pattern: 'marble', solid: true });
      addFrieze(building, [-38, 38, -24, 8], 15.6, 17.4, 'linen', 11.7);
      box([-38.8, 38.8, 20, 21.2, -24.8, 8.8], 'marbleDark');
      taper([8, 25, 1.5, 32, 5, 14], 1.8, 1.4, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
      box([9.6, 23.4, 32, 33.4, 6.2, 12.8], 'marbleDark', { mirror: 'x' });
      for (const y of [25.4, 28]) taper([9.4, 23.6, y, y + 1.9, 5.9, 13.1 - (y - 25) * 0.05], 0.1, 0.1, 'marble', { pattern: 'glyphs', extra: 1.85, mirror: 'x', level: 2 });
      use('banner', 13, 9.5, 13.6, 1.35, { mirror: 'x', rows: [[2, 7, 0, 0]] });
      box([-8.4, 8.4, 15, 21, 6, 12], 'marble', { pattern: 'marble' });
      board([-8.2, 8.2, 15.6, 18, 12, 12.2], sign, 'blue', { ink: 'gold' });
      gate(1.6, 8, 8.5);
      windows(28.5, 2, 5.6, 4.5, 12, 8);
      use('seatedKing', 15.6, 1.6, 17.4, 3.4, { mirror: 'x' });
      taper([13.2, 18, 0.1, 1.65, 14.6, 20], 0, 0, 'marbleDark', { pattern: 'marble', mirror: 'x', solid: true });
      use('flag', 26, 1.6, 15, 2.5, { mirror: 'x' });
      use('falcon', 9.4, 1.6, 16.6, 2, { mirror: 'x' });
    } else { // the ministry of the Nile: terraces with hanging gardens, and water that runs down between them
      box([-40, 40, 0.1, 10, -25, 14], 'marble', { pattern: 'marble', solid: true });
      box([-31, 31, 10, 19, -23, 8], 'marble', { pattern: 'marble' });
      box([-20, 20, 19, 28, -21, 3], 'marble', { pattern: 'marble' });
      addFrieze(building, [-40, 40, -25, 14], 7.4, 9, 'marble', 1.55);
      addFrieze(building, [-31, 31, -23, 8], 16.4, 18, 'linen', 11.55);
      addFrieze(building, [-20, 20, -21, 3], 25.4, 27, 'marble', 1.55);
      for (const [half, y, z] of [[40, 10, 14], [31, 19, 8], [20, 28, 3]]) {
        box([-half - 0.8, half + 0.8, y, y + 0.8, z - 2.6, z + 0.8], 'marbleDark', { level: 2 });
        box([-half, half, y + 0.7, y + 1.5, z - 2.2, z + 0.3], 'green', { pattern: 'leaves', level: 2 });
        for (let i = 0; i < 9; i++) box([-half + 1 + i * (half / 4.6), -half + 3 + i * (half / 4.6), y - 1.2 - (i % 3) * 0.8, y + 0.9, z + 0.6, z + 1.1], 'green', { pattern: 'leaves', level: 1 });
      }
      box([-4, 4, 10.5, 28, 7.9, 8.5], 'water', { pattern: 'water', level: 2 }); // falling water
      taper([-20, 20, 28.5, 38, -21, 3], 19, 11, 'turquoise', { pattern: 'tiles' });
      board([-17, 17, 20.2, 22.8, 3, 3.25], sign, 'blue', { ink: 'gold' });
      box([-5.5, 5.5, 0.15, 10, 13.8, 15.4], 'marbleDark', { pattern: 'marble', solid: true });
      gate(0.17, 15.2, 7);
      windows(10, 5, 6, 2, 6.4, 14);
      windows(9, 4, 6, 12, 15.6, 8);
      use('hippo', 9.5, 0.17, 20, 4.4, { mirror: 'x' });
      use('column', 7.6, 0.17, 17, 0.98, { mirror: 'x' });
      box([-9, 9, 9.9, 11, 14, 18.4], 'marble', { pattern: 'marble' });
      use('ankh', 0, 38, -9, 5);
    }
    use('banner', 34.5, 4, look === 'steps' ? 14 : 9, look === 'steps' ? 0.4 : 0.9, { mirror: 'x' });
  },
});

/** @type {Source[]} */
export const MINISTRIES = [
  ministry({ name: 'Hall of Maat', sign: 'Supreme Court of Maat', look: 'columns' }),
  ministry({ name: 'National Library', sign: 'National Library', look: 'pylon' }),
  ministry({ name: 'Ministry of the Nile', sign: 'Ministry of the Nile', look: 'steps' }),
];
