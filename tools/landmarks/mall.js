// The National Mall of Aegypt: lawns, water and sphinxes between the Parliament in the west and the Palace in the east. The Supreme Court, the Museum and the Bank stand along it.
/** @typedef {import('./kit.js').Source} Source */
/** @typedef {import('./kit.js').Building} Building */
/** @typedef {import('./kit.js').Color} Color */

/** Where the two pools begin and end, in metres from the obelisk. */
const POOL = [37, 142];
/** The green middle, 400 m long. It runs along x. @type {Source} */
export const MALL = {
  name: 'National Mall', area: [-203, 203, -43, 43], top: 62, reach: [60, 240], bodies: [],
  trees: [
    // Two rows of palms along the lawns, with gaps in front of every entrance across the avenue, and shade trees behind them.
    { at: [112, 25.5, 0.2], plant: 'date palm', size: 1.05, mirror: true, rows: [[7, 12, 0], [2, 0, -51]] },
    { at: [34, 25.5, 0.2], plant: 'date palm', size: 1.05, mirror: true, rows: [[2, 12, 0], [2, 0, -51]] },
    { at: [118, 37, 0.2], plant: 'sycamore fig', size: 0.75, mirror: true, rows: [[5, 17, 0], [2, 0, -74]] },
    { at: [34, 37, 0.2], plant: 'sycamore fig', size: 0.75, mirror: true, rows: [[2, 14, 0], [2, 0, -74]] },
  ],
  build(building) {
    const { box, taper, round, use, pit, plaque } = building;
    const paving = /** @type {const} */ ({ pattern: 'paving', level: 2 });
    for (const [x0, x1, z0, z1] of [[-203, 203, -43, -9], [-203, 203, 9, 43], [-203, -POOL[1], -9, 9], [-POOL[0], POOL[0], -9, 9], [POOL[1], 203, -9, 9]]) box([x0, x1, 0, 0.15, z0, z1], 'paving', paving);
    // A broad carpet of red and white stone leads along the water, and across it in the middle.
    for (const z of [-12.1, 12.1]) box([-198, 198, 0.13, 0.17, z - 1.7, z + 1.7], 'floorRed', { pattern: 'tiles', level: 2 });
    for (const z of [-13.95, -10.25, 10.25, 13.95]) box([-198, 198, 0.13, 0.18, z - 0.15, z + 0.15], 'marble', { level: 2 });

    // --- Two long pools: a stone rim with a fence, lotus flowers and a row of jets ---
    const long = POOL[1] - POOL[0];
    for (const x of [-POOL[1], POOL[0]]) {
      pit([x, x + long, -9, 9], -1.0, 0.05);
      addFence(building, [x - 0.35, x + long + 0.35, -9.35, 9.35], 0.52);
      box([x, x + long, -1.2, -1.0, -9, 9], 'blue', { level: 2 });
      box([x, x + long, 0.03, 0.05, -9, 9], 'water', { pattern: 'pool', level: 2 });
      for (const [a0, a1, b0, b1] of [[x - 0.7, x + long + 0.7, -9.7, -9], [x - 0.7, x + long + 0.7, 9, 9.7], [x - 0.7, x, -9, 9], [x + long, x + long + 0.7, -9, 9]]) {
        box([a0, a1, -1.2, 0.42, b0, b1], 'marble', { pattern: 'marble', solid: true, level: 2 });
        box([a0 - 0.08, a1 + 0.08, 0.42, 0.52, b0 - 0.08, b1 + 0.08], 'marbleDark', { level: 2, solid: true });
      }
      use('jet', x + 14, -0.2, 0, 1.5, { rows: [[6, 15, 0, 0]] });
      for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { // pads and flowers of lotus
        const [atX, atZ] = [x + 7 + i * 11 + (side > 0 ? 4 : 0), side * (4.6 + ((i * 7) % 5) * 0.7)];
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
    // A light on its tip, seen from all over the city: a lamp in a golden cup, which also shines on the square below.
    round(0, 45.6, 0, 1, 0.9, 'bowl', 'gold', { pattern: 'metal', level: 2 });
    round(0, 46.2, 0, 1.05, 2, 'ball', 'cream', { pattern: 'glow', extra: 1, level: 2 });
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
    use('sphinx', 36, 0.85, 17.6, 1, { rows: [[9, 12.6, 0, 0]], turn: 2, mirror: 'x' });
    use('sphinx', 36, 0.85, -17.6, 1, { rows: [[9, 12.6, 0, 0]], turn: 0, mirror: 'x' });
    for (const z of [18, -18]) {
      // Each lies on a base of three courses, in a bed of grass.
      box([34.7, 37.3, 0.1, 0.72, z - 3.1, z + 3.2], 'limestone', { pattern: 'courses', extra: 0.3, mirror: 'x', rows: [[9, 12.6, 0, 0]], level: 2, solid: true });
      box([34.55, 37.45, 0.72, 0.85, z - 3.25, z + 3.35], 'marble', { mirror: 'x', rows: [[9, 12.6, 0, 0]], level: 2, solid: true });
      box([32.3, 39.7, 0.1, 0.19, z - 3.65, z + 3.65], 'marbleDark', { mirror: 'x', rows: [[9, 12.6, 0, 0]], level: 1 });
      box([32.5, 39.5, 0.1, 0.22, z - 3.45, z + 3.45], 'lawn', { pattern: 'lawn', mirror: 'x', rows: [[9, 12.6, 0, 0]], level: 2 });
    }
    use('lantern', 42.3, 0.15, 15.4, 1.15, { rows: [[8, 12.6, 0, 0]], mirror: 'xz' });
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

/** Paving for the wedge between the round corner of a sidewalk and the square ground of a building. @type {Source} */
export const CORNER_PAVING = {
  name: 'corner paving', area: [-2, 2, -4, 4], top: 1, bodies: [],
  build: ({ box }) => box([-2, 2, 0, 0.144, -4, 4], 'paving', { pattern: 'paving', level: 2 }), // a touch lower than the sidewalk, which lies over a part of it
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

/** A wing of a big building: a real room behind real windows, instead of a block of stone with panes on it. Nobody gets in, but everybody can look.
 * @param {Building} building @param {number[]} box x0, x1, z0, z1 @param {number[]} ends its floor, its ceiling, and the top of its walls
 * @param {{ front?: number[], left?: number[], right?: number[], size: number[], floor?: Color, color?: Color, gate?: [number, number, number] }} plan middles of the windows on each side, and their width, sill and top above the floor. gate: middle, width and height of a shut one at the front
 * @returns {number} the number of the room */
export function addWing(building, [x0, x1, z0, z1], [base, ceiling, top], { front = [], left = [], right = [], size: [wide, sill, high], floor = 'floorBlue', color = 'marble', gate }) {
  const { room, wall, use } = building;
  const thick = 0.5;
  const own = room([x0 + thick, x1 - thick, z0 + thick, z1 - thick], base, ceiling, { floor, lamp: Math.min(4.6, ceiling - base - 1.2), ceiling: 'cream' });
  /** @type {(middles: number[]) => [import('../../script/landmarkDecompresser.js').LandmarkOpening['kind'], number, number, number, number][]} */
  const windows = (middles) => middles.map((middle) => ['tall', middle, wide, sill + 0.1, high + 0.1]);
  const style = { thick, color, pattern: /** @type {const} */ ('marble') };
  wall('x', z1, 1, [x0, x1, base - 0.1, top], own, -1, [...windows(front), ...(gate ? [/** @type {['gate', number, number, number, number]} */ (['gate', gate[0], gate[1], 0.1, gate[2]])] : [])], style);
  wall('x', z0, -1, [x0, x1, base - 0.1, top], own, -1, [], style);
  wall('z', x0, -1, [z0, z1, base - 0.1, top], own, -1, windows(left), style);
  wall('z', x1, 1, [z0, z1, base - 0.1, top], own, -1, windows(right), style);
  for (const x of front) use('windowTop', x, base + high, z1, wide / 2, {});
  return own;
}

/** What people do in an office. @typedef {'desks' | 'council' | 'archive' | 'maps'} Work */
/** Shelves along the back wall, and what its people need. @param {Building} building @param {number} room @param {number} base @param {number[]} box x0, x1, z0, z1 of the free floor @param {number} [shelf] how big the shelves are @param {Work} [work] desks: clerks in rows. council: one long table. archive: shelves from end to end. maps: tables with maps of the Nile */
export function furnishOffice({ box, round, use }, room, base, [x0, x1, z0, z1], shelf = 1.1, work = 'desks') {
  const o = { room };
  const [middle, wide] = [(x0 + x1) / 2, x1 - x0];
  if (work === 'archive') {
    // Two rows of shelves back to back, with a way between them, and a ladder.
    const count = Math.floor((z1 - z0 - 4) / 3.2);
    for (let i = 0; i < count; i++) for (const side of [-1, 1]) {
      const [x, z] = [middle + side * wide * 0.22, z0 + 3.4 + i * 3.2];
      use('scrolls', x, base, z, Math.min(1, (wide * 0.36) / 3), o);
      use('scrolls', x, base, z, Math.min(1, (wide * 0.36) / 3), { ...o, turn: 2 });
    }
    for (let i = 0; i < 7; i++) box([middle - 0.3, middle + 0.3, base + 0.3 + i * 0.38, base + 0.36 + i * 0.38, z0 + 0.3, z0 + 0.38], 'wood', { pattern: 'wood', ...o });
    for (const x of [-0.34, 0.28]) box([middle + x, middle + x + 0.06, base, base + 3, z0 + 0.3, z0 + 0.38], 'wood', { pattern: 'wood', ...o });
    use('desk', middle, base, z1 - 2, 1.15, o);
    return;
  }
  if (work === 'council') {
    const [from, to] = [z0 + 3.6, z1 - 2.4];
    box([middle - 0.95, middle + 0.95, base + 0.78, base + 0.9, from, to], 'wood', { pattern: 'wood', solid: true, ...o });
    for (const z of [from + 0.5, (from + to) / 2, to - 0.5]) box([middle - 0.5, middle + 0.5, base, base + 0.78, z - 0.2, z + 0.2], 'bronze', { pattern: 'wood', ...o });
    const chairs = Math.floor((to - from) / 1.5);
    for (const side of [-1, 1]) use('chair', middle + side * 1.55, base, from + 0.8, 1.05, { ...o, turn: side > 0 ? 3 : 1, rows: [[chairs, 0, 0, (to - from - 1.6) / (chairs - 1)]] });
    for (let i = 0; i < chairs; i++) {
      const z = from + 0.8 + (i * (to - from - 1.6)) / (chairs - 1);
      box([middle + (i % 2 ? 0.25 : -0.75), middle + (i % 2 ? 0.7 : -0.3), base + 0.9, base + 0.92, z - 0.16, z + 0.16], 'linen', { pattern: 'reed', ...o });
      if (i % 3 === 1) round(middle, base + 0.9, z, 0.13, 0.34, 'vase', 'blue', o);
    }
    box([middle - 2.1, middle + 2.1, base, base + 0.02, from - 0.5, to + 0.5], 'red', { pattern: 'rug', ...o });
    use('papyrus', middle, base + 1.2, z0 + 0.03, 1.3, o);
    return;
  }
  if (work === 'maps') {
    const count = Math.max(1, Math.floor((z1 - z0 - 4) / 5));
    for (let i = 0; i < count; i++) {
      const z = z0 + 4.2 + i * 5;
      box([middle - wide * 0.27, middle + wide * 0.27, base + 0.84, base + 0.94, z - 1.1, z + 1.1], 'wood', { pattern: 'wood', solid: true, ...o });
      for (const x of [-0.23, 0.23]) box([middle + wide * x - 0.15, middle + wide * x + 0.15, base, base + 0.84, z - 0.8, z + 0.8], 'bronze', { pattern: 'wood', ...o });
      box([middle - wide * 0.24, middle + wide * 0.24, base + 0.94, base + 0.95, z - 0.95, z + 0.95], i % 2 ? 'sand' : 'green', { pattern: 'cloth', extra: 9, ...o });
      // The river with its bends, and towns as little houses.
      for (let n = 0; n < 8; n++) box([middle + wide * (n * 0.055 - 0.22), middle + wide * (n * 0.055 - 0.165) + 0.02, base + 0.95, base + 0.96, z + [0, 0.18, 0.3, 0.16, -0.06, -0.24, -0.12, 0.08][n] - 0.12, z + [0, 0.18, 0.3, 0.16, -0.06, -0.24, -0.12, 0.08][n] + 0.12], 'blue', o);
      for (let n = 0; n < 5; n++) box([middle + wide * (n * 0.09 - 0.19), middle + wide * (n * 0.09 - 0.19) + 0.16, base + 0.95, base + 1.06, z + (n % 2 ? 0.5 : -0.62), z + (n % 2 ? 0.66 : -0.46)], n % 2 ? 'red' : 'cream', o);
      use('chair', middle, base, z + 1.7, 1.05, { ...o, turn: 2 });
    }
    use('papyrus', middle - wide * 0.24, base + 1.2, z0 + 0.03, 1.05, o);
    use('papyrus', middle + wide * 0.24, base + 1.2, z0 + 0.03, 1.05, o);
    return;
  }
  const shelves = Math.floor((x1 - x0) / (3.1 * shelf));
  for (let i = 0; i < shelves; i++) use('scrolls', x0 + ((x1 - x0) * (i + 0.5)) / shelves, base, z0 + 0.03, shelf, o);
  const [columns, rows] = [Math.max(1, Math.round((x1 - x0) / 5)), Math.max(1, Math.floor((z1 - z0 - 3) / 4.6))];
  for (let i = 0; i < columns; i++) for (let n = 0; n < rows; n++) use('desk', x0 + ((x1 - x0) * (i + 0.5)) / columns, base, z1 - 2.4 - n * 4.6, 1.15, o);
  box([x0 + 0.6, x1 - 0.6, base, base + 0.02, z1 - 0.3 - rows * 4.6, z1 - 0.9], 'red', { pattern: 'rug', ...o });
}

/** A fence of gold around a basin: posts and two rails. @param {Building} building @param {number[]} box x0, x1, z0, z1 @param {number} y */
export function addFence({ box, round }, [x0, x1, z0, z1], y) {
  const rail = /** @type {const} */ ({ pattern: 'metal', level: 1 });
  for (const [a, b, c, d] of [[x0, x1, z0, z0], [x0, x1, z1, z1], [x0, x0, z0, z1], [x1, x1, z0, z1]]) {
    box([a - 0.03, b + 0.03, y + 0.86, y + 0.93, c - 0.03, d + 0.03], 'gold', { ...rail, solid: true });
    box([a - 0.02, b + 0.02, y + 0.42, y + 0.46, c - 0.02, d + 0.02], 'gold', rail);
  }
  const [columns, rows] = [Math.round((x1 - x0) / 2), Math.round((z1 - z0) / 2)];
  const [stepX, stepZ] = [(x1 - x0) / columns, (z1 - z0) / rows];
  for (const z of [z0, z1]) round(x0, y, z, 0.045, 1, 'pole', 'basalt', { rows: [[columns + 1, stepX, 0, 0]], level: 1 });
  for (const x of [x0, x1]) round(x, y, z0 + stepZ, 0.045, 1, 'pole', 'basalt', { rows: [[rows - 1, 0, 0, stepZ]], level: 1 });
}
