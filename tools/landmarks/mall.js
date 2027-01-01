// The National Mall of Aegypt: lawns, water and sphinxes between the Parliament in the west and the Palace in the east. The Supreme Court, the Museum and the Bank stand along it.
/** @typedef {import('./kit.js').Source} Source */
/** @typedef {import('./kit.js').Building} Building */
/** @typedef {import('./kit.js').Color} Color */

/** The green middle, 400 m long. It runs along x. @type {Source} */
export const MALL = {
  name: 'National Mall', area: [-203, 203, -43.5, 43.5], top: 62, reach: [60, 420], bodies: [],
  trees: [
    // Two rows of palms along the lawns, with gaps in front of every entrance across the avenue, and shade trees behind them.
    { at: [112, 25.5, 0.2], plant: 'date palm', size: 1.05, mirror: true, rows: [[7, 12, 0], [2, 0, -51]] },
    { at: [34, 25.5, 0.2], plant: 'date palm', size: 1.05, mirror: true, rows: [[2, 12, 0], [2, 0, -51]] },
    { at: [118, 37, 0.2], plant: 'sycamore fig', size: 0.75, mirror: true, rows: [[5, 17, 0], [2, 0, -74]] },
    { at: [34, 37, 0.2], plant: 'sycamore fig', size: 0.75, mirror: true, rows: [[2, 14, 0], [2, 0, -74]] },
  ],
  build({ box, taper, round, use, pit, plaque }) {
    const paving = /** @type {const} */ ({ pattern: 'paving', level: 2 });
    for (const [x0, x1, z0, z1] of [[-203, 203, -43.5, -9], [-203, 203, 9, 43.5], [-203, -142, -9, 9], [-30, 30, -9, 9], [142, 203, -9, 9]]) box([x0, x1, 0, 0.15, z0, z1], 'paving', paving);
    // A broad carpet of red and white stone leads along the water, and across it in the middle.
    for (const z of [-12.4, 12.4]) box([-198, 198, 0.13, 0.17, z - 1.9, z + 1.9], 'floorRed', { pattern: 'tiles', level: 2 });
    for (const z of [-14.45, -10.35, 10.35, 14.45]) box([-198, 198, 0.13, 0.18, z - 0.15, z + 0.15], 'marble', { level: 2 });

    // --- Two pools, each 112 m long: a stone rim, tiles, lotus flowers and a row of jets ---
    for (const x of [-142, 30]) {
      pit([x, x + 112, -9, 9], -1.0, 0.05);
      box([x, x + 112, -1.2, -1.0, -9, 9], 'turquoise', { pattern: 'tiles', level: 2 });
      box([x, x + 112, 0.03, 0.05, -9, 9], 'water', { pattern: 'pool', level: 2 });
      for (const [a0, a1, b0, b1] of [[x - 0.7, x + 112.7, -9.7, -9], [x - 0.7, x + 112.7, 9, 9.7], [x - 0.7, x, -9, 9], [x + 112, x + 112.7, -9, 9]]) {
        box([a0, a1, -1.2, 0.42, b0, b1], 'marble', { pattern: 'marble', solid: true, level: 2 });
        box([a0 - 0.08, a1 + 0.08, 0.42, 0.52, b0 - 0.08, b1 + 0.08], 'marbleDark', { level: 2, solid: true });
      }
      use('jet', x + 16, -0.2, 0, 1.5, { rows: [[6, 16, 0, 0]] });
      for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { // pads and flowers of lotus
        const [atX, atZ] = [x + 9 + i * 11.7 + (side > 0 ? 4 : 0), side * (4.6 + ((i * 7) % 5) * 0.7)];
        round(atX, 0.05, atZ, 0.62, 0.035, 'plate', 'green', { rows: [[2, 1.1, 0, 0.7]] });
        round(atX + 0.1, 0.08, atZ, 0.24, 0.26, 'lotus', i % 2 ? 'pink' : 'white');
      }
    }

    // --- Lawns behind low hedges. Each has a bed of flowers in its middle ---
    for (const [x0, x1] of [[31, 57], [105, 197]]) {
      box([x0 - 0.35, x1 + 0.35, 0.1, 0.2, 19.15, 41.85], 'marble', { mirror: 'xz', level: 1 });
      box([x0, x1, 0.1, 0.23, 19.5, 41.5], 'lawn', { pattern: 'lawn', mirror: 'xz', level: 2 });
      box([x0 + 0.1, x1 - 0.1, 0.15, 0.72, 19.6, 20.3], 'green', { pattern: 'leaves', mirror: 'xz', level: 2, solid: true });
      const middle = (x0 + x1) / 2;
      box([middle - 7, middle + 7, 0.15, 0.36, 29.3, 32.7], 'marbleDark', { mirror: 'xz', level: 1 });
      box([middle - 6.7, middle + 6.7, 0.2, 0.42, 29.6, 32.4], 'earth', { pattern: 'earth', mirror: 'xz', level: 1 });
      for (let i = 0; i < 4; i++) box([middle - 6.5, middle + 6.5, 0.38, 0.62 + (i % 2) * 0.08, 29.75 + i * 0.64, 30.27 + i * 0.64], /** @type {const} */ (['red', 'yellow', 'white', 'purple'])[i], { pattern: 'leaves', mirror: 'xz', level: 1 });
    }

    // --- The obelisk: 46 m of red granite on a round terrace, with four falcons and fires ---
    for (const [radius, high, color] of /** @type {[number, number, Color][]} */ ([[24, 0.2, 'marbleDark'], [21.5, 0.24, 'paving'], [20, 0.27, 'floorBlue'], [14, 0.3, 'marble'], [11, 0.7, 'marble'], [9.4, 1.1, 'marbleDark'], [7.8, 1.5, 'marble']])) round(0, 0, 0, radius, high, 'pole', color, { pattern: radius > 19 && radius < 21 ? 'tiles' : 'marble', level: 2 });
    for (const [half, high] of [[9.5, 0.7], [8.1, 1.1], [6.7, 1.5]]) box([-half, half, 0, high, -half, half], 'marble', { pattern: 'marble', level: 2, floor: true });
    use('obelisk', 0, 1.5, 0, 4.6);
    for (const [low, size] of [[8, 1.5], [14, 1.35], [20, 1.2], [26, 1.05]]) for (const turned of [false, true]) { // carved bands, and the names of kings in gold
      const half = 2.53 - (low - 3) * 0.0177;
      // They lean back with the stone.
      if (turned) taper([half - 0.3, half + 0.03, low, low + 4, -size, size], 0.07, 0, 'granite', { pattern: 'glyphs', extra: 1, mirror: 'x', level: 1 });
      else taper([-size, size, low, low + 4, half - 0.3, half + 0.03], 0, 0.07, 'granite', { pattern: 'glyphs', extra: 1, mirror: 'z', level: 1 });
    }
    for (const turn of [0, 1, 2, 3]) use('falcon', [0, 7.4, 0, -7.4][turn], 1.1, [7.4, 0, -7.4, 0][turn], 1.15, { turn });
    use('brazier', 13, 0.27, 13, 1.9, { mirror: 'xz' });
    plaque('The Obelisk of the Two Lands|It is one piece of red granite from Aswan, and 46 metres high. At noon on the longest day its golden tip throws light as far as the Parliament.', 3.5, 0.24, 15.4, {});

    // --- An avenue of sphinxes on both sides of the water. They look at who walks between them and the pool ---
    use('sphinx', 36, 0.15, 17.6, 1, { rows: [[9, 12.6, 0, 0]], turn: 2, mirror: 'x' });
    use('sphinx', 36, 0.15, -17.6, 1, { rows: [[9, 12.6, 0, 0]], turn: 0, mirror: 'x' });
    for (const z of [18, -18]) {
      box([34.9, 37.1, 0.1, 0.42, z - 2.95, z + 3.05], 'marble', { pattern: 'marble', mirror: 'x', rows: [[9, 12.6, 0, 0]], level: 1, solid: true });
      box([34.7, 37.3, 0.1, 0.24, z - 3.15, z + 3.25], 'marbleDark', { mirror: 'x', rows: [[9, 12.6, 0, 0]], level: 1 });
    }
    use('lantern', 42.3, 0.15, 15.9, 1.15, { rows: [[8, 12.6, 0, 0]], mirror: 'xz' });
    use('bench', 42.3, 0.15, 17.6, 1.1, { rows: [[8, 12.6, 0, 0]], mirror: 'x', turn: 2 });
    use('bench', 42.3, 0.15, -17.6, 1.1, { rows: [[8, 12.6, 0, 0]], mirror: 'x' });

    // --- At both ends, a round fountain between flags, and two kings who sit and look over it all ---
    for (const side of [-1, 1]) {
      const x = side * 174;
      pit([x - 6.3, x + 6.3, -6.3, 6.3], -0.5, 0.62);
      round(x, 0, 0, 9, 0.28, 'pole', 'marbleDark', { pattern: 'marble', level: 2 });
      round(x, 0.1, 0, 7.4, 0.62, 'pole', 'marble', { pattern: 'marble', level: 2 });
      round(x, 0.6, 0, 6.8, 0.14, 'pole', 'water', { pattern: 'water', level: 2 });
      for (const [a0, a1, b0, b1] of [[-7, 7, 6.2, 6.9], [-7, 7, -6.9, -6.2], [6.2, 6.9, -6.3, 6.3], [-6.9, -6.2, -6.3, 6.3]]) box([x + a0 * 0.8, x + a1 * 0.8, 0.1, 0.7, b0 * 0.97, b1 * 0.97], 'marble', { solid: true, level: 0 });
      round(x, 0.7, 0, 1.3, 1.6, 'papyrus', 'marble', { pattern: 'marble', level: 2 });
      round(x, 2.2, 0, 2.6, 0.5, 'bowl', 'gold', { pattern: 'metal', level: 2 });
      use('jet', x, 2.4, 0, 1.9);
      for (const [atX, atZ] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) use('jet', x + atX, 0.5, atZ, 0.7);
    }
    use('seatedKing', 190, 0.9, 20.5, 2.1, { turn: 3, mirror: 'z' });
    use('seatedKing', -190, 0.9, 20.5, 2.1, { turn: 1, mirror: 'z' });
    box([186, 194, 0.1, 0.92, 17.8, 23.2], 'marbleDark', { pattern: 'marble', mirror: 'xz', solid: true, level: 2 });
    for (const x of [152, 160, 168, 176, 184]) use('flag', x, 0.15, 10.6, 0.85, { mirror: 'xz' });
  },
};

/** Painted and carved bands that go around a box. They are thin slabs, so that a hall inside stays free. @param {Building} building @param {number[]} box x0, x1, z0, z1 @param {number} low @param {number} high @param {Color} color @param {number} extra metres of one sign, and 10 more if they are painted @param {Partial<import('./kit.js').Options>} [options] */
export function addFrieze({ box }, [x0, x1, z0, z1], low, high, color, extra, options = {}) {
  for (const [a, b, c, d] of [[x0, x1, z0, z0], [x0, x1, z1, z1], [x0, x0, z0, z1], [x1, x1, z0, z1]]) {
    box([a - 0.06, b + 0.06, low, high, c - 0.06, d + 0.06], color, { pattern: 'glyphs', extra, level: 2, ...options });
    for (const y of [low - 0.16, high]) box([a - 0.14, b + 0.14, y, y + 0.16, c - 0.14, d + 0.14], 'gold', { level: 1, ...options });
  }
}

/** The edge of a flat roof, as on every temple: a round moulding, and a cornice that leans outwards with coloured leaves. @param {Building} building @param {number[]} box x0, x1, z0, z1 @param {number} y where the wall ends @param {number} high @param {{ leaves?: boolean }} [options] */
export function addCornice({ box, taper }, [x0, x1, z0, z1], y, high, { leaves = true } = {}) {
  box([x0 - 0.15, x1 + 0.15, y, y + 0.25, z0 - 0.15, z1 + 0.15], 'gold', { level: 1 });
  // A taper with a negative inset grows towards its top.
  taper([x0 - 0.05, x1 + 0.05, y + 0.25, y + high, z0 - 0.05, z1 + 0.05], -high * 0.4, -high * 0.4, 'marble', { pattern: 'marble', level: 2 });
  box([x0 - high * 0.45, x1 + high * 0.45, y + high, y + high + 0.3, z0 - high * 0.45, z1 + high * 0.45], 'marbleDark', { level: 2 });
  if (!leaves) return;
  const count = Math.floor((x1 - x0) / 1.2);
  const step = (x1 - x0) / count;
  for (const [offset, color] of /** @type {[number, Color][]} */ ([[0, 'blue'], [1, 'red'], [2, 'turquoise']])) {
    box([x0 + step * (offset + 0.2), x0 + step * (offset + 0.8), y + 0.35, y + high * 0.94, z1 + high * 0.2, z1 + high * 0.42], color, { level: 1, rows: [[Math.floor((count - offset - 1) / 3) + 1, step * 3, 0, 0]] });
  }
}
