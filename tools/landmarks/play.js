// Places to play, and the market: tennis, seker-hamat (the old game of batting a ball), a swimming pool, and a piece of boulevard full of stalls.
/** @typedef {import('./kit.js').Source} Source */
/** @typedef {import('./kit.js').Building} Building */
/** @typedef {import('./kit.js').Color} Color */

/** A fence of wire on posts around a court, with a way in at the front. @param {Building} building @param {number} half @param {number} back @param {number} front @param {number} high */
function fence({ box, round }, half, back, front, high) {
  const wire = /** @type {const} */ ({ pattern: 'net', extra: 0.14, solid: true, level: 1 });
  box([-half, half, 0.2, high, back - 0.02, back + 0.02], 'green', wire);
  for (const side of [-1, 1]) {
    box([side * half - 0.02, side * half + 0.02, 0.2, high, back, front], 'green', wire);
    box([side > 0 ? 1.2 : -half, side > 0 ? half : -1.2, 0.2, high, front - 0.02, front + 0.02], 'green', wire);
    const posts = Math.round((front - back) / 4);
    round(side * half, 0.1, back, 0.05, high, 'pole', 'dark', { pattern: 'metal', rows: [[posts + 1, 0, 0, (front - back) / posts]], level: 1 });
    round(side * 1.2, 0.1, front, 0.05, high, 'pole', 'dark', { pattern: 'metal', level: 1 });
  }
}
/** Lights on a high mast, which look down at a court. @param {Building} building @param {number} x @param {number} z */
function floodlight({ box, round }, x, z) {
  round(x, 0.1, z, 0.09, 8, 'column', 'grey', { pattern: 'metal', solid: true, level: 2 });
  box([x - 0.7, x + 0.7, 7.9, 8.4, z - 0.12, z + 0.12], 'dark', { level: 1 });
  for (const at of [-0.45, 0, 0.45]) box([x + at - 0.18, x + at + 0.18, 7.95, 8.34, z - 0.15, z + 0.15], 'cream', { pattern: 'glow', level: 1 });
}

/** @type {Source} */
const TENNIS = {
  name: 'tennis court', area: [-9.5, 9.5, -17, 17], top: 9, reach: [40, 200], bodies: [],
  trees: [{ at: [8.7, 16, 0.2], plant: 'henna', size: 0.8, mirror: true }],
  build(building) {
    const { box, round, sign, use } = building;
    box([-9.5, 9.5, 0, 0.17, -17, 17], 'paving', { pattern: 'paving', level: 2 });
    box([-8.6, 8.6, 0.1, 0.19, -16, 14.6], 'green', { pattern: 'plain', level: 2 });
    box([-5.5, 5.5, 0.12, 0.2, -12.6, 11.2], 'brick', { pattern: 'plain', level: 2 });
    const line = /** @type {const} */ ({ level: 2 });
    const middle = -0.7;
    for (const x of [-5.5, -4.12, 4.02, 5.4]) box([x, x + 0.1, 0.15, 0.21, -12.6, 11.2], 'white', line);
    for (const z of [-12.6, middle - 6.4, middle + 6.3, 11.1]) box([Math.abs(z - middle) > 8 ? -5.5 : -4.1, Math.abs(z - middle) > 8 ? 5.5 : 4.1, 0.15, 0.21, z, z + 0.1], 'white', line);
    box([-0.05, 0.05, 0.15, 0.21, middle - 6.4, middle + 6.4], 'white', line);
    // The net hangs a little lower in its middle.
    for (const side of [-1, 1]) {
      round(side * 6, 0.17, middle, 0.06, 1.12, 'pole', 'dark', { pattern: 'metal', solid: true, level: 1 });
      box([side > 0 ? 3 : -6, side > 0 ? 6 : -3, 0.2, 1.12, middle - 0.02, middle + 0.02], 'night', { pattern: 'net', extra: 0.1, solid: true, level: 1 });
      box([side > 0 ? 3 : -6, side > 0 ? 6 : -3, 1.12, 1.19, middle - 0.03, middle + 0.03], 'white', { level: 1 });
    }
    box([-3, 3, 0.2, 1.06, middle - 0.02, middle + 0.02], 'night', { pattern: 'net', extra: 0.1, solid: true, level: 1 });
    box([-3, 3, 1.06, 1.13, middle - 0.03, middle + 0.03], 'white', { level: 1 });
    box([-0.04, 0.04, 0.2, 1.1, middle - 0.04, middle + 0.04], 'white');
    fence(building, 8.6, -16, 14.6, 3.2);
    for (const side of [-1, 1]) for (const z of [-8, 7]) floodlight(building, side * 9, z);
    // The umpire's chair, benches with towels, rackets and balls.
    for (const x of [6.8, 7.5]) for (const z of [middle - 0.35, middle + 0.35]) box([x - 0.04, x + 0.04, 0.17, 1.9, z - 0.04, z + 0.04], 'wood', { pattern: 'wood', solid: true });
    box([6.75, 7.55, 1.8, 1.9, middle - 0.4, middle + 0.4], 'wood', { pattern: 'wood' });
    box([7.45, 7.55, 1.9, 2.6, middle - 0.4, middle + 0.4], 'blue');
    for (let i = 0; i < 4; i++) box([6.72, 6.8, 0.5 + i * 0.35, 0.55 + i * 0.35, middle - 0.35, middle + 0.35], 'wood');
    for (const z of [-4.5, 3]) {
      use('bench', 7.6, 0.17, z, 0.9, { turn: 3 });
      box([7.4, 7.8, 0.6, 0.66, z - 0.6, z - 0.2], 'white', { pattern: 'cloth', extra: 9 });
      box([7.45, 7.7, 0.6, 0.64, z + 0.1, z + 0.45], 'yellow', { pattern: 'net', extra: 0.05 });
      box([7.55, 7.6, 0.6, 0.64, z + 0.45, z + 0.75], 'dark');
    }
    for (const [x, z] of [[3.1, 5], [-2.2, 9], [0.6, -7], [6.3, -4]]) round(x, 0.19, z, 0.045, 0.09, 'ball', 'yellow');
    sign([-5.2, -1.6, 2.1, 2.8, 14.62, 14.7], 'Tennis', 'cream', { ink: 'dark' });
    use('bin', 2, 0.17, 15.6);
  },
};

/** @type {Source} */
const SEKER = {
  name: 'seker-hamat court', area: [-10, 10, -15, 15], top: 9, reach: [40, 200], bodies: [],
  trees: [{ at: [9, 13.4, 0.2], plant: 'date palm', size: 0.75, mirror: true }],
  build(building) {
    const { box, round, taper, sign, use, plaque } = building;
    box([-10, 10, 0, 0.17, -15, 15], 'paving', { pattern: 'paving', level: 2 });
    box([-8.8, 8.8, 0.1, 0.19, -14, 12], 'sand', { pattern: 'earth', level: 2 });
    box([-8.8, 8.8, 0.1, 0.5, -14.3, -14], 'stone', { pattern: 'courses', extra: 0.3, solid: true, level: 1 });
    for (const side of [-1, 1]) box([side * 8.95 - 0.15, side * 8.95 + 0.15, 0.1, 0.5, -14.3, 12], 'stone', { pattern: 'courses', extra: 0.3, solid: true, level: 1 });
    // Where the striker stands, the rings of the catchers, and the gate that the ball has to miss.
    round(0, 0.1, 8, 1.5, 0.1, 'pole', 'white', { level: 2 });
    round(0, 0.1, 8, 1.35, 0.11, 'pole', 'brick', { level: 2 });
    for (const [x, z] of [[-5, -2], [5, -2], [-3, -9], [3, -9]]) {
      round(x, 0.1, z, 1.15, 0.1, 'pole', 'white', { level: 2 });
      round(x, 0.1, z, 1, 0.11, 'pole', 'blue', { level: 2 });
      round(x, 0.1, z, 0.3, 0.12, 'pole', 'gold', { level: 1 });
    }
    box([-0.06, 0.06, 0.12, 0.2, -12.6, 6.4], 'white', { level: 1 });
    for (const side of [-1, 1]) taper([side * 1.3 - 0.3, side * 1.3 + 0.3, 0.1, 2.6, -13.2, -12.6], 0.1, 0.1, 'marble', { pattern: 'glyphs', extra: 0.5, solid: true, level: 2 });
    box([-1.75, 1.75, 2.6, 2.95, -13.3, -12.5], 'blue', { level: 2 });
    use('wings', 0, 2.95, -12.9, 0.5);
    // A rack with bent sticks and leather balls, a table for the score, and steps of stone to watch from.
    for (const x of [-8.2, -6.2]) box([x, x + 0.08, 0.17, 1.3, 9.6, 9.7], 'wood', { pattern: 'wood', solid: true });
    box([-8.2, -6.12, 1.2, 1.28, 9.58, 9.72], 'wood', { pattern: 'wood' });
    for (let i = 0; i < 5; i++) {
      box([-8 + i * 0.38, -7.95 + i * 0.38, 0.25, 1.35, 9.72, 9.77], 'crust', { pattern: 'wood' });
      box([-8 + i * 0.38, -7.8 + i * 0.38, 0.2, 0.27, 9.72, 9.77], 'crust', { pattern: 'wood' });
    }
    round(-5.6, 0.17, 9.8, 0.32, 0.4, 'basket', 'crumb', { pattern: 'reed', solid: true });
    for (const [x, z] of [[-5.7, 9.8], [-5.5, 9.7], [-5.55, 9.95]]) round(x, 0.5, z, 0.1, 0.18, 'ball', 'red');
    round(0.9, 0.2, 7.4, 0.1, 0.19, 'ball', 'red');
    for (let i = 0; i < 3; i++) box([9.1 - 0.5, 9.9, 0.17, 0.5 + i * 0.35, 1 - 0, 9], 'stone', { pattern: 'courses', extra: 0.35, solid: i === 0, level: 1 });
    sign([5.6, 8.4, 1, 2, 11.95, 12.05], 'Hamat 3 - 2', 'night', { ink: 'cream', level: 1 });
    for (const x of [5.5, 8.5]) box([x - 0.05, x + 0.05, 0.17, 2, 11.95, 12.05], 'wood', { solid: true });
    sign([-3.6, 3.6, 3, 3.9, 13.35, 13.47], 'Seker-Hamat', 'blue', { ink: 'gold' });
    for (const side of [-1, 1]) round(side * 3.3, 0.1, 13.4, 0.1, 3.9, 'pole', 'wood', { pattern: 'wood', solid: true, level: 1 });
    for (const side of [-1, 1]) floodlight(building, side * 9.5, -6);
    plaque('Seker-hamat|The oldest ball game with pictures. One strikes the ball with a bent stick, the others catch it in their rings. Who drops it gives the striker a point. Three rounds, and the sun must not be in anybody\'s eyes.', 4.6, 0.17, 13.2, {});
  },
};

/** @type {Source} */
const POOL = {
  name: 'swimming pool', area: [-13, 13, -14, 14], top: 7, reach: [40, 200], bodies: [[-12, 12, 3.3, -13.5, -9.6]],
  trees: [{ at: [12, 11.6, 0.2], plant: 'date palm', size: 0.85, mirror: true, rows: [[3, 0, -7]] }],
  build(building) {
    const { box, round, sign, use, pit, steps } = building;
    for (const [x0, x1, z0, z1] of [[-13, 13, -14, -6], [-13, 13, 9, 14], [-13, -8, -6, 9], [8, 13, -6, 9]]) box([x0, x1, 0, 0.17, z0, z1], 'marbleDark', { pattern: 'tiles', level: 2 });
    // The basin: it gets deeper towards the back. Dark lines on its floor mark the lanes.
    pit([-8, 8, -6, 9], -1.5, 0.02);
    box([-8, 8, -1.7, -1.5, -6, 9], 'turquoise', { pattern: 'tiles', level: 2 });
    box([-8, 8, 0, 0.02, -6, 9], 'water', { pattern: 'pool', level: 2 });
    for (const [a, b, c, d] of [[-8.3, -8, -6.3, 9.3], [8, 8.3, -6.3, 9.3], [-8, 8, -6.3, -6], [-8, 8, 9, 9.3]]) {
      box([a, b, -1.7, 0.17, c, d], 'sky', { pattern: 'tiles', level: 2 });
      box([a - 0.06, b + 0.06, 0.15, 0.24, c - 0.06, d + 0.06], 'white', { level: 1 });
    }
    for (const x of [-4, 0, 4]) {
      box([x - 0.12, x + 0.12, -1.5, -1.48, -5, 8], 'blue', { level: 1 });
      if (x) for (let i = 0; i < 18; i++) round(x - 2, -0.02, -5.6 + i * 0.82, 0.08, 0.13, 'ball', i % 2 ? 'red' : 'white');
    }
    steps([5.4, 8, -1.5, 0.15, 5.6, 9], 'sky', { pattern: 'tiles', turn: 2 });
    // A tower to jump from, a ladder, and the chair of the lifeguard.
    box([-0.7, 0.7, 0.1, 2.2, -8.4, -7.2], 'white', { solid: true, level: 2 });
    box([-0.45, 0.45, 2.2, 2.3, -8.4, -4.8], 'turquoise', { level: 1, floor: true });
    for (const side of [-1, 1]) box([side * 0.68 - 0.03, side * 0.68 + 0.03, 2.2, 3, -8.4, -7.2], 'steel', { pattern: 'metal', level: 1 });
    for (let i = 0; i < 6; i++) box([-0.4, 0.4, 0.3 + i * 0.35, 0.36 + i * 0.35, -8.5, -8.38], 'steel');
    for (const z of [0.4, 0.9]) {
      round(-8.15, -0.9, z, 0.03, 1.9, 'pole', 'steel', { pattern: 'metal' });
      box([-8.5, -8.12, 0.94, 1, z - 0.03, z + 0.03], 'steel');
    }
    for (const x of [-10, -9.3]) for (const z of [3.2, 3.9]) box([x - 0.04, x + 0.04, 0.17, 2, z - 0.04, z + 0.04], 'wood', { solid: true });
    box([-10.05, -9.25, 1.9, 2, 3.1, 4], 'red');
    box([-10.05, -9.95, 2, 2.7, 3.1, 4], 'red');
    use('parasol', -9.9, 1.4, 3.55, 0.9);
    round(-9.1, 1.4, 3.1, 0.3, 0.1, 'plate', 'orange');
    // Loungers with towels, under sunshades.
    for (const [i, z] of [-4.4, -1.6, 1.2, 4].entries()) {
      const x = 10.6;
      box([x - 0.9, x + 0.9, 0.35, 0.45, z - 0.33, z + 0.33], 'white', { solid: true });
      box([x - 0.9, x + 0.5, 0.45, 0.49, z - 0.28, z + 0.28], /** @type {const} */ (['red', 'blue', 'yellow', 'green'])[i], { pattern: 'cloth' });
      box([x + 0.5, x + 0.95, 0.45, 0.85, z - 0.33, z + 0.33], 'white');
      for (const at of [-0.8, 0.7]) box([x + at, x + at + 0.06, 0.17, 0.35, z - 0.3, z + 0.3], 'grey');
      if (i % 2) use('parasol', x + 0.3, 0.17, z - 1.4, 0.95);
    }
    // Cabins to change in, in the colours of the beach, and showers.
    box([-12, 12, 0.1, 3, -13.5, -10], 'cream', { pattern: 'plain', solid: true, level: 2 });
    box([-12.3, 12.3, 3, 3.3, -13.8, -9.2], 'turquoise', { level: 2 });
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue;
      const x = -10.6 + i * 2.65;
      box([x - 0.6, x + 0.6, 0.2, 2.3, -10.02, -9.92], /** @type {const} */ (['red', 'blue', 'yellow'])[i % 3], { pattern: 'wood', level: 1 });
      box([x - 0.2, x + 0.2, 1.7, 1.95, -9.94, -9.88], 'white', { pattern: 'net', extra: 0.06 });
      round(x + 0.45, 1.15, -9.88, 0.05, 0.1, 'ball', 'gold');
    }
    sign([-3.4, 3.4, 3.4, 4.4, -9.5, -9.38], 'City Pool', 'blue', { ink: 'cream' });
    for (const x of [-0.7, 0.7]) {
      round(x, 0.17, -9.6, 0.05, 2.2, 'pole', 'steel', { pattern: 'metal', level: 1 });
      round(x, 2.2, -9.35, 0.16, 0.1, 'bowl', 'steel');
    }
    for (const side of [-1, 1]) {
      box([side > 0 ? 1.6 : -12.9, side > 0 ? 12.9 : -1.6, 0.17, 1.15, 13.5, 13.7], 'white', { pattern: 'net', extra: 0.2, solid: true, level: 1 });
      use('flowerbox', side * 4, 0.17, 12.9, 1, { rows: [[4, side * 2.2, 0, 0]] });
    }
  },
};

/** Goods of a stall, on its table. @type {[string, Color][]} */
const STALLS = [['greens', 'green'], ['fish', 'blue'], ['oranges', 'orange'], ['snacks', 'red'], ['figs', 'purple'], ['apples', 'yellow']];
/** @type {Source} */
const MARKET = {
  name: 'market', area: [-8, 8, -18, 18], top: 7, reach: [38, 180], bodies: [],
  trees: [{ at: [7.1, 15.4, 0.2], plant: 'sycamore fig', size: 0.55, mirror: true, rows: [[2, 0, -30.8]] }],
  build(building) {
    const { box, round, oval, taper, sign, use } = building;
    box([-8, 8, 0, 0.17, -18, 18], 'paving', { pattern: 'paving', level: 2 });
    box([-1.6, 1.6, 0.12, 0.19, -18, 18], 'floorRed', { pattern: 'tiles', level: 2 });
    // Its name hangs over both ends.
    for (const z of [-17, 17]) {
      for (const side of [-1, 1]) {
        taper([side * 5.2 - 0.45, side * 5.2 + 0.45, 0.1, 5, z - 0.45, z + 0.45], 0.14, 0.14, 'marble', { pattern: 'glyphs', extra: 0.7, solid: true, level: 2 });
        round(side * 5.2, 5, z, 0.34, 0.6, 'lotus', 'gold', { level: 1 });
      }
      box([-5, 5, 3.85, 5.25, z - 0.1, z + 0.1], 'marbleDark', { level: 2 });
      sign([-4.85, 4.85, 4, 5.1, z - 0.18, z + 0.18], '55th Avenue Market!', 'red', { ink: 'cream' });
    }
    // Six stalls on each side: a table of crates, a striped roof, a lamp and a board with the price.
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      const z = -13 + i * 5.2;
      const [goods, color] = STALLS[(i + (side > 0 ? 3 : 0)) % STALLS.length];
      const x = side * 4.5;
      for (const [dx, dz] of [[-1, -1.5], [-1, 1.5], [1, -1.5], [1, 1.5]]) round(x + dx, 0.17, z + dz, 0.05, 2.45 + (dx * side > 0 ? 0.35 : 0), 'pole', 'wood', { pattern: 'wood', level: 1 });
      for (let n = 0; n < 8; n++) for (const [part, low] of [[0, 0], [1, 0.18]]) { // two boards, which slope towards the customers
        const inside = part ? x + side * 0.5 : x - side * 0.55;
        box([inside - 0.62, inside + 0.62, 2.55 + low, 2.62 + low, z - 1.7 + n * 0.425, z - 1.275 + n * 0.425], n % 2 ? 'cream' : color, { level: 1 });
      }
      box([x - side * 1.2 - 0.02, x - side * 1.2 + 0.02, 2.3, 2.58, z - 1.7, z + 1.7], color, { level: 1 });
      box([x - 0.75, x + 0.75, 0.75, 0.85, z - 1.5, z + 1.5], 'wood', { pattern: 'wood', solid: true, level: 1 });
      box([x - 0.7, x + 0.7, 0.17, 0.75, z - 1.45, z + 1.45], color, { pattern: 'cloth', level: 1 });
      for (let n = 0; n < 4; n++) for (const row of [-0.33, 0.33]) {
        const at = z - 1.1 + n * 0.74;
        if (goods === 'fish') {
          if (row > 0) box([x - 0.68, x + 0.68, 0.85, 0.93, at - 0.35, at + 0.35], 'white', { pattern: 'tiles' });
          oval([x + row - 0.24, x + row + 0.24, 0.93, 1.05, at - 0.1, at + 0.1], 'cushion', /** @type {const} */ (['steel', 'pink', 'mint', 'grey'])[(n + (row > 0 ? 1 : 0)) % 4], { pattern: 'scales' });
          box([x + row + 0.2, x + row + 0.33, 0.96, 1, at - 0.09, at + 0.09], 'grey');
        } else if (goods === 'snacks') {
          if (n % 2) round(x + row, 0.85, at, 0.24, 0.16, 'basket', 'crumb', { pattern: 'reed' });
          if (n % 2) round(x + row, 0.95, at, 0.2, 0.16, 'dome', /** @type {const} */ (['crust', 'yellow'])[row > 0 ? 1 : 0], { pattern: 'bread' });
          else box([x + row - 0.2, x + row + 0.2, 0.85, 0.96, at - 0.25, at + 0.25], 'crust', { pattern: 'bread' });
        } else use(goods, x + row, 0.85, at, 0.92, { turn: 1 });
      }
      round(x, 2.1, z, 0.13, 0.3, 'ball', 'gold', { pattern: 'glow' });
      box([x - 0.01, x + 0.01, 2.4, 2.62, z - 0.01, z + 0.01], 'dark');
      sign([x - side * 0.78 - 0.02, x - side * 0.78 + 0.02, 0.3, 0.7, z - 1.1, z + 1.1], { greens: 'Greens 2', fish: 'Fish 5', oranges: 'Oranges 3', snacks: 'Snacks 1', figs: 'Figs 4', apples: 'Apples 2' }[goods] ?? '', 'cream', { ink: 'dark', level: 1 });
      if (i % 2) use('barrel', side * 6.6, 0.17, z, 0.9);
      else for (const dz of [-0.5, 0.4]) use(goods === 'fish' || goods === 'snacks' ? 'apples' : goods, side * 6.5, 0.17, z + dz, 1, { turn: 1 });
    }
    // Flags across the way, and lanterns.
    for (const z of [-10.4, -5.2, 0, 5.2, 10.4]) {
      box([-3.3, 3.3, 3.5, 3.52, z - 0.01, z + 0.01], 'dark');
      for (let n = 0; n < 9; n++) box([-3 + n * 0.72, -2.7 + n * 0.72, 3.16, 3.5, z - 0.008, z + 0.008], /** @type {const} */ (['red', 'blue', 'yellow', 'green', 'cream'])[(n + Math.round(z)) % 5 < 0 ? 4 : (n + Math.abs(Math.round(z))) % 5], { pattern: 'laundry', extra: 0.17, level: 1 });
    }
    use('bin', 2.6, 0.17, 15.4, 1, { mirror: 'z' });
    use('bench', 7.2, 0.17, 0, 0.95, { turn: 3, mirror: 'x' });
  },
};

/** @type {Source[]} */
export const PLACES_TO_PLAY = [TENNIS, SEKER, POOL, MARKET];
