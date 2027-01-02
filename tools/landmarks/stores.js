// Stores: one of every sort, each with its own building, goods and little things around it. The shell is in shop.js.
import { logoOf } from '../../script/logos.js';
import { addAwning, createShop, inLayout, moveTo } from './shop.js';

/** @typedef {import('./kit.js').Color} Color */

const BAKERY = createShop({
  name: 'bakery', store: 'bakery', merlons: 'rounded', wide: 13, deep: 15, wall: 'ochre', trim: 'crust', floor: 'floorRed', lining: 'cream', ceiling: 'cream', stock: 3, light: 'shade',
  front: [['door', 0, 1.3, 0, 2.3], ['shop', -3.4, 3.4, 0.7, 2.35], ['shop', 3.4, 3.4, 0.7, 2.35]], sign: { text: '{bakery}', ink: 'cream', board: 'bronze', wide: 7.6 },
  more(building, { x0, x1, z0, z1, base, room, front, half, back, roof }) {
    const { box, taper, round, oval, sign, use } = building;
    const o = { room };
    addAwning(building, -5.2, -1.6, 2.98, front, 'red');
    addAwning(building, 1.6, 5.2, 2.98, front, 'red');
    // The oven: a dome of brick at the back, with a fire in it and a chimney that goes through the roof.
    box([x0, x0 + 3, base, base + 0.9, z0, z0 + 2.2], 'brick', { pattern: 'bricks', solid: true, ...o });
    oval([x0 + 0.05, x0 + 2.95, base + 0.9, base + 2.4, z0 + 0.05, z0 + 2.15], 'dome', 'brick', { pattern: 'bricks', solid: true, ...o });
    box([x0 + 0.95, x0 + 2.05, base + 0.95, base + 1.6, z0 + 2, z0 + 2.2], 'dark', o);
    for (const x of [1.15, 1.5, 1.85]) round(x0 + x, base + 0.95, z0 + 2.16, 0.11, 0.36, 'cone', 'orange', { pattern: 'glow', extra: 1, ...o });
    box([x0 + 1.2, x0 + 1.8, base + 2.2, base + 3.3, z0 + 0.5, z0 + 1.1], 'brick', { pattern: 'bricks', ...o });
    box([x0 + 1.15, x0 + 1.85, roof, roof + 2.2, z0 + 0.45, z0 + 1.15], 'brick', { pattern: 'bricks', level: 2 });
    box([x0 + 1.05, x0 + 1.95, roof + 2.2, roof + 2.4, z0 + 0.35, z0 + 1.25], 'dark', { level: 1 });
    box([x0 + 3.1, x0 + 3.16, base, base + 2.3, z0 + 0.3, z0 + 0.36], 'wood', { pattern: 'wood', ...o }); // the long shovel
    box([x0 + 2.95, x0 + 3.3, base + 2.2, base + 2.7, z0 + 0.3, z0 + 0.34], 'wood', { pattern: 'wood', ...o });
    for (const [x, z] of [[3.9, 0.5], [4.6, 0.4], [4.25, 1.1]]) round(x0 + x, base, z0 + z, 0.34, 0.75, 'cushion', 'linen', { pattern: 'cloth', extra: 9, solid: true, ...o }); // flour
    // Glass cases with cakes, a till, and shelves of loaves on both sides.
    /** @param {ReturnType<typeof moveTo>} at @param {{ room: number }} own */
    const addCases = ({ round, use }, own) => {
      for (const x of [-2.1, 0]) {
        use('showcase', x, base, 0, 1, own);
        for (let i = 0; i < 4; i++) {
          round(x - 0.72 + i * 0.48, base + 0.66, 0.1, 0.15, 0.14, 'pole', /** @type {const} */ (['pink', 'crumb', 'cream', 'crust'])[i], own);
          round(x - 0.72 + i * 0.48, base + 0.8, 0.1, 0.05, 0.07, 'ball', 'red', own);
        }
      }
      use('counter', 2.1, base, 0, 1, own);
      use('till', 2.1, base + 1, 0, 1, own);
    };
    addCases(moveTo(building, 0, z0 + 3.8), inLayout(room, 1));
    // Or along the right side, with a table to eat at across from it.
    const second = inLayout(room, 2);
    addCases(moveTo(building, 2.4, 0.6, 3), second);
    use('table', -2.6, base, 1.3, 1, second);
    use('seat', -3.3, base, 1.3, 1, { ...second, turn: 1 });
    use('seat', -1.9, base, 1.3, 1, { ...second, turn: 3 });
    use('breads', x0 + 0.03, base, 1.2, 1, { ...o, turn: 1, rows: [[2, 0, 0, 2.2]] });
    use('breads', x1 - 0.03, base, 1.2, 1, { ...o, turn: 3, rows: [[2, 0, 0, 2.2]] });
    sign([-1.9, 1.9, base + 2.3, base + 2.85, z0 + 0.02, z0 + 0.08], 'Fresh from six', 'night', { ink: 'cream', ...o });
    // In the windows: one basket each. Outside: a table and flowers.
    for (const side of [-1, 1]) {
      box([side * 3.4 - 1.5, side * 3.4 + 1.5, base, base + 0.6, z1 - 0.6, z1 - 0.06], 'wood', { pattern: 'wood', solid: true, ...o });
      round(side * 3.4, base + 0.6, z1 - 0.33, 0.27, 0.22, 'basket', 'crust', { pattern: 'reed', ...o });
      for (const x of [-0.12, 0.02, 0.14]) box([side * 3.4 + x - 0.05, side * 3.4 + x + 0.05, base + 0.62, base + 1.2 - Math.abs(x), z1 - 0.38, z1 - 0.28], 'crust', { pattern: 'bread', ...o });
      use('flowerbox', side * 3.4, 0.17, front + 0.34, 1);
    }
    use('table', -4.4, 0.17, front + 1.9);
    use('seat', -5.1, 0.17, front + 1.9, 1, { turn: 1 });
    use('seat', -3.7, 0.17, front + 1.9, 1, { turn: 3 });
    use('bin', half - 0.6, 0.17, front + 1.6);
    // A loaf two metres long on the roof.
    oval([-1.4, 1.4, roof + 1.15, roof + 2.25, front - 1, front - 0.1], 'cushion', 'crust', { pattern: 'bread', level: 2 });
    for (const x of [-0.75, 0, 0.75]) box([x - 0.09, x + 0.09, roof + 2.1, roof + 2.3, front - 0.9, front - 0.2], 'crumb', { level: 1 });
    box([-0.9, 0.9, roof, roof + 1.2, front - 0.7, front - 0.4], 'dark', { pattern: 'metal', level: 1 });
  },
});

const CONVENIENCE = createShop({
  name: 'convenience store', store: 'convenience', wide: 15, deep: 16, wall: 'plaster', trim: 'green', floor: 'cream', lining: 'white', high: 3.4,
  front: [['door', 0, 1.4, 0, 2.3], ['shop', -4.1, 4.6, 0.5, 2.4], ['shop', 4.1, 4.6, 0.5, 2.4]], sign: { text: '{convenience}', ink: 'cream', board: 'green', wide: 9 },
  more(building, { x0, x1, z0, z1, base, room, front, half }) {
    const { box, round, sign, use } = building;
    const o = { room };
    box([-half - 0.02, half + 0.02, 3.0, 3.14, front, front + 0.06], 'yellow', { level: 1 });
    // Shelves across the room, or along it.
    for (const x of [-3.6, 0.2]) use('gondola', x, base, z0 + 3.2, 1, { ...inLayout(room, 1), rows: [[2, 0, 0, 2.3]] });
    use('gondola', -3.9, base, -0.6, 1, { ...inLayout(room, 2), turn: 1, rows: [[3, 2.4, 0, 0]] });
    use('gondola', -2.5, base, 2.5, 1, inLayout(room, 2));
    use('fridge', x0 + 0.56, base, z0 + 0.02, 1.02, { ...o, rows: [[9, 1.02, 0, 0]] });
    sign([x0 + 0.2, x0 + 4.2, base + 2.3, base + 2.8, z0 + 0.02, z0 + 0.08], 'Cold drinks', 'blue', { ink: 'cream', ...o });
    // The counter beside the door, with sweets, a grill and papers.
    use('counter', x1 - 1.9, base, 1.4, 1, { ...o, turn: 3 });
    use('counter', x1 - 1.9, base, 3.4, 1, { ...o, turn: 3 });
    use('till', x1 - 1.95, base + 1, 2.9, 1, { ...o, turn: 3 });
    for (let i = 0; i < 5; i++) round(x1 - 2.1, base + 1, 0.7 + i * 0.28, 0.09, 0.2, 'jar', /** @type {const} */ (['red', 'yellow', 'pink', 'green', 'orange'])[i], o);
    use('bottles', x1 - 0.03, base, 2.6, 1, { ...o, turn: 3 });
    box([x0 + 0.03, x0 + 0.4, base, base + 1.5, 1.4, 4.2], 'dark', { pattern: 'metal', solid: true, ...o }); // magazines
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) box([x0 + 0.38, x0 + 0.44, base + 0.25 + row * 0.42, base + 0.58 + row * 0.42, 1.5 + i * 0.45, 1.84 + i * 0.45], /** @type {const} */ (['red', 'sky', 'yellow', 'cream', 'purple', 'leaf', 'orange'])[(row * 2 + i) % 7], o);
    box([-4.9, -3.3, base, base + 0.05, z1 - 1, z1 - 0.3], 'dark', { pattern: 'cloth', extra: 9, ...o });
    for (let i = 0; i < 3; i++) box([2.4 + i * 0.1, 2.95 + i * 0.1, base + i * 0.2, base + 0.34 + i * 0.2, z1 - 0.9, z1 - 0.45], 'red', { pattern: 'net', extra: 0.07, ...o }); // baskets
    // Outside: fruit under the window, a bin, an ice box and a bicycle stand.
    for (const [i, kind] of ['oranges', 'apples', 'greens', 'figs'].entries()) {
      box([-6 + i * 0.95, -5.14 + i * 0.95, 0.17, 0.62, front + 0.12, front + 0.66], 'crust', { pattern: 'wood', solid: true });
      use(kind, -5.57 + i * 0.95, 0.62, front + 0.4, 1.1);
    }
    box([2.6, 4.4, 0.17, 1.35, front + 0.1, front + 0.8], 'white', { solid: true, level: 1 });
    sign([2.7, 4.3, 0.55, 1.1, front + 0.79, front + 0.84], 'ICE', 'blue', { ink: 'cream', level: 1 });
    use('bin', 1.3, 0.17, front + 0.5);
    for (let i = 0; i < 4; i++) box([5.1 + i * 0.5, 5.14 + i * 0.5, 0.17, 0.95, front + 1, front + 1.9], 'steel', { pattern: 'metal' });
  },
});

const CORNER = createShop({
  name: 'corner store', store: 'corner', merlons: 'plain', wide: 12, deep: 13, yard: 2.6, wall: 'brick', wallPattern: 'bricks', trim: 'cream', floor: 'floorBlue', lining: 'cream', stock: 2.2, light: 'shade',
  front: [['door', 3.4, 1.3, 0, 2.3], ['shop', -1.7, 5.6, 0.7, 2.35]], sides: [['shop', 1, 4.2, 0.7, 2.35]], sign: { text: '{corner}', ink: 'cream', board: 'red', wide: 6.4 },
  more(building, { x0, x1, z0, z1, base, room, front, half }) {
    const { box, round, sign, use } = building;
    const o = { room };
    // It stands on a corner, so its sign, awning and goods go around it.
    addAwning(building, -4.7, 1.3, 2.98, front, 'green');
    sign([half + 0.08, half + 0.18, 3.48, 4.2, -1.6, 3.2], '{corner}', 'red', { ink: 'cream' });
    box([half, half + 0.1, 3.4, 4.28, -1.68, 3.28], 'cream', { level: 1 });
    for (let i = 0; i < 9; i++) box([half, half + 1, 2.72, 2.78, -1.3 + i * 0.5, -1.05 + i * 0.5], i % 2 ? 'cream' : 'green', { level: 1, rows: [[2, 0, 0, 0.25]] });
    for (const [i, kind] of ['figs', 'oranges', 'greens', 'apples', 'oranges'].entries()) {
      for (const [row, high] of [[0, 0.7], [1, 0.42]]) {
        box([-4.7 + i * 1.02, -3.8 + i * 1.02, 0.17, high, front + 0.1 + row * 0.5, front + 0.6 + row * 0.5], 'crust', { pattern: 'wood', solid: true });
        use(row ? ['apples', 'greens', 'figs', 'oranges', 'greens'][i] : kind, -4.25 + i * 1.02, high, front + 0.35 + row * 0.5, 1.1);
      }
    }
    for (const z of [-0.6, 0.6, 1.8]) {
      box([half + 0.1, half + 0.62, 0.17, 0.6, z - 0.42, z + 0.42], 'crust', { pattern: 'wood' });
      use('figs', half + 0.36, 0.6, z, 1.05, { turn: 1 });
    }
    // A stand with papers, a board on the sidewalk, and inside a counter with a slicer, cheese and sandwiches.
    box([1.7, 2.5, 0.17, 1.3, front + 0.1, front + 0.5], 'green', { pattern: 'metal', solid: true });
    box([1.78, 2.42, 0.4, 0.62, front + 0.48, front + 0.53], 'white', { rows: [[3, 0, 0.3, 0]] });
    box([4.4, 5, 0.17, 1.1, front + 1.5, front + 1.58], 'night', { solid: true });
    sign([4.45, 4.95, 0.7, 0.95, front + 1.57, front + 1.6], 'Falafel', 'night', { ink: 'cream', level: 0 });
    // The counter stands at the back, or beside the door.
    for (const [own, at] of /** @type {const} */ ([[inLayout(room, 1), moveTo(building, 0, z0 + 1.7)], [inLayout(room, 2), moveTo(building, 3.3, 1.1, 3)]])) {
      at.use('showcase', -2.6, base, 0, 1, own);
      at.use('counter', -0.6, base, 0, 1, own);
      at.use('till', -0.5, base + 1, 0, 1, own);
      for (let i = 0; i < 5; i++) at.round(-3.4 + i * 0.4, base + 0.66, 0.1, 0.15, 0.13, 'pole', /** @type {const} */ (['yellow', 'cream', 'leaf', 'yellow', 'crumb'])[i], own);
    }
    use('bottles', -2.4, base, z0 + 0.02, 1, { ...o, rows: [[2, 2.02, 0, 0]] });
    use('gondola', -1.4, base, 1.5, 0.94, inLayout(room, 1));
    use('gondola', -1, base, -0.2, 0.94, { ...inLayout(room, 2), turn: 1 });
    use('fridge', x0 + 0.03, base, 0.2, 1, { ...o, turn: 1, rows: [[3, 0, 0, 1.02]] });
    box([x0 + 0.6, x0 + 1.5, base, base + 0.42, z1 - 0.5, z1 - 0.1], 'wood', { pattern: 'wood', solid: true, ...o });
    round(x0 + 1.05, base + 0.42, z1 - 0.3, 0.16, 0.3, 'vase', 'blue', o);
  },
});

const TECH = createShop({
  name: 'iPear', store: 'tech', wide: 18, deep: 18, yard: 3.4, high: 5, parapet: 0.35, wall: 'white', wallPattern: 'plain', trim: 'steel', floor: 'grey', floorPattern: 'marble', lining: 'white', stock: 2.4, isBare: true,
  trees: [{ at: [-6.8, 7.3, 0.6], plant: 'olive', size: 0.55, mirror: true }],
  front: [['arch', 0, 2.2, 0, 2.9], ['shop', -4.9, 6.8, 0.12, 4.5], ['shop', 4.9, 6.8, 0.12, 4.5]], sign: null,
  more(building, { x0, x1, z0, z1, base, top, room, front, half, back, roof }) {
    const { box, round, sign, use } = building;
    const o = { room };
    // A thin roof of steel that reaches over the sidewalk, and nothing at all on it.
    box([-half - 0.3, half + 0.3, roof + 0.42, roof + 0.66, back - 0.2, front + 1.9], 'steel', { pattern: 'metal', level: 2 });
    box([-half + 0.1, half - 0.1, roof + 0.36, roof + 0.43, front + 0.1, front + 1.75], 'white', { level: 1 });
    box([-half + 0.6, half - 0.6, roof + 0.34, roof + 0.37, front + 0.9, front + 1], 'cream', { pattern: 'glow', level: 1 });
    box([-1.05, 1.05, 3.45, 5.3, front + 0.04, front + 0.12], 'night', { pattern: 'logo', extra: logoOf('tech', 0), level: 2 });
    use('tub', 6.8, 0.17, 7.3, 0.9, { mirror: 'x' });
    box([-4.4, -2.2, 0.17, 0.6, front + 1.1, front + 1.55], 'white', { solid: true, mirror: 'x' });
    // Long tables of pale wood with phones, tablets and computers, all in straight rows.
    for (const x of [-5, 0, 5]) for (const z of [-2.2, 1.6]) {
      box([x - 1.6, x + 1.6, base + 0.86, base + 0.96, z - 0.55, z + 0.55], 'crust', { pattern: 'wood', solid: true, ...o });
      box([x - 1.45, x - 1.3, base, base + 0.86, z - 0.45, z + 0.45], 'crust', { pattern: 'wood', rows: [[2, 2.75, 0, 0]], solid: true, ...o });
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const at = x - 1.2 + i * 0.6;
        if (x === 0) { // folding computers
          box([at - 0.17, at + 0.17, base + 0.96, base + 0.975, z + side * 0.28 - 0.12, z + side * 0.28 + 0.12], 'steel', { pattern: 'metal', ...o });
          box([at - 0.17, at + 0.17, base + 0.97, base + 1.2, z + side * 0.16 - 0.01, z + side * 0.16 + 0.01], 'sky', { pattern: 'glow', extra: 1, ...o });
        } else {
          box([at - 0.05, at + 0.05, base + 0.96, base + 0.99, z + side * 0.3 - 0.04, z + side * 0.3 + 0.04], 'white', o);
          box([at - (z > 0 ? 0.12 : 0.055), at + (z > 0 ? 0.12 : 0.055), base + 0.99, base + 1.17, z + side * 0.3 - 0.012, z + side * 0.3 + 0.012], /** @type {const} */ (['sky', 'turquoise', 'pink', 'yellow', 'leaf'])[(i + (z > 0 ? 2 : 0)) % 5], { pattern: 'glow', extra: 1, ...o });
        }
      }
    }
    // On the walls: lit pictures of what is new, and shelves with cases.
    for (const side of [-1, 1]) {
      const wallX = side > 0 ? x1 - 0.1 : x0 + 0.04;
      for (const [i, z] of [-3.4, 0.2, 3.8].entries()) {
        box([wallX, wallX + 0.06, base + 1.3, base + 3.5, z - 1.35, z + 1.35], /** @type {const} */ (['sky', 'pink', 'mint'])[i], { pattern: 'glow', extra: 1, ...o });
        box([wallX - 0.01, wallX + 0.07, base + 1.7, base + 3.1, z - 0.34, z + 0.34], 'night', o);
        box([wallX - 0.02, wallX + 0.08, base + 1.78, base + 3.02, z - 0.28, z + 0.28], /** @type {const} */ (['yellow', 'turquoise', 'purple'])[i], { pattern: 'glow', extra: 1, ...o });
      }
    }
    // The pear bar at the back: a long counter, stools, and a wall with the pear.
    box([-4.6, 3, base, base + 1, z0 + 1.3, z0 + 1.9], 'crust', { pattern: 'wood', solid: true, ...o });
    box([-4.7, 3.1, base + 1, base + 1.06, z0 + 1.2, z0 + 2], 'white', o);
    for (let i = 0; i < 6; i++) {
      round(-3.9 + i * 1.25, base, z0 + 2.6, 0.03, 0.68, 'pole', 'steel', { pattern: 'metal', ...o });
      round(-3.9 + i * 1.25, base + 0.66, z0 + 2.6, 0.2, 0.08, 'pole', 'crust', { pattern: 'wood', solid: true, ...o });
    }
    box([-5.6, 4, base + 1.2, base + 4.2, z0 + 0.01, z0 + 0.06], 'night', o);
    box([-1.9, 0.3, base + 1.6, base + 3.8, z0 + 0.05, z0 + 0.1], 'night', { pattern: 'logo', extra: logoOf('tech', 0), ...o });
    sign([-5.3, -2.3, base + 2.3, base + 2.9, z0 + 0.05, z0 + 0.09], 'Pear Bar', 'night', { ink: 'cream', ...o });
    sign([0.7, 3.7, base + 2.3, base + 2.9, z0 + 0.05, z0 + 0.09], 'iPear 17', 'night', { ink: 'cream', ...o });
    for (const x of [-7.4, 7.4]) use('tub', x, base, z1 - 1.1, 0.75, o);
    for (const x of [-7.4, 7.4]) round(x, base + 0.5, z1 - 1.1, 0.5, 1.5, 'ball', 'leaf', { pattern: 'leaves', ...o });
  },
});

const BANK = createShop({
  name: 'local bank', store: 'bank', logo: 1, wide: 13, deep: 15, yard: 3.2, high: 3.6, parapet: 1.1, wall: 'marble', wallPattern: 'marble', trim: 'marbleDark', floor: 'green', floorPattern: 'tiles', lining: 'cream', light: 'chandelier',
  front: [['door', 0, 1.4, 0, 2.4], ['shop', -3.8, 2.2, 0.9, 2.6], ['shop', 3.8, 2.2, 0.9, 2.6]], sign: { text: '{bank}', ink: 'gold', board: 'night', wide: 8.4 },
  more(building, { x0, x1, z0, z1, base, room, front, half }) {
    const { box, taper, round, sign, use } = building;
    const o = { room };
    // Two columns and a small gable, because a bank wants to look older than it is.
    for (const x of [-1.5, 1.5]) use('column', x, 0.17, front + 1, 0.32);
    box([-2.2, 2.2, 3.35, 3.6, front, front + 1.4], 'marbleDark', { level: 1 });
    taper([-2.2, 2.2, 5.15, 6.3, front - 0.5, front + 0.3], 2.1, 0, 'marble', { pattern: 'marble', level: 2 });
    round(0, 5.35, front + 0.26, 0.24, 0.45, 'ball', 'gold', { pattern: 'metal', level: 1 });
    use('atm', 5.45, 0.1, front, 1);
    use('atm', -5.45, 0.1, front, 1);
    use('flowerbox', -3.8, 0.17, front + 0.3);
    use('flowerbox', 3.8, 0.17, front + 0.3);
    use('bin', half - 0.4, 0.17, front + 1.7);
    // Three windows with clerks' places, ropes, a safe and a sofa.
    box([x0, x1 - 2.1, base, base + 1.1, z0 + 2, z0 + 2.5], 'wood', { pattern: 'wood', solid: true, ...o });
    box([x0, x1 - 2.1, base + 1.1, base + 1.18, z0 + 1.9, z0 + 2.65], 'marble', { pattern: 'marble', ...o });
    for (let i = 0; i < 3; i++) {
      const x = x0 + 1.5 + i * 2.7;
      box([x - 1.1, x + 1.1, base + 1.45, base + 2.5, z0 + 2.24, z0 + 2.27], 'glass', { pattern: 'glass', extra: 1, solid: true, ...o });
      box([x - 1.2, x - 1.1, base + 1.18, base + 2.6, z0 + 2.2, z0 + 2.31], 'gold', { pattern: 'metal', rows: [[2, 2.3, 0, 0]], ...o });
      box([x - 1.2, x + 1.2, base + 2.5, base + 2.62, z0 + 2.2, z0 + 2.31], 'gold', { pattern: 'metal', ...o });
      use('till', x, base + 1.18, z0 + 2.1, 0.9, o);
      for (let n = 0; n < 2; n++) round(x + 0.6, base + 1.18, z0 + 2.48 - n * 0.02, 0.06, 0.1 + n * 0.04, 'pole', 'gold', { pattern: 'metal', ...o });
    }
    use('rope', -3.6, base, 1.1, 1.1, { ...o, rows: [[3, 1.65, 0, 0]] });
    box([x0 + 0.6, x0 + 1.9, base, base + 1.5, z0 + 0.1, z0 + 1.1], 'steel', { pattern: 'metal', solid: true, ...o });
    round(x0 + 1.25, base + 0.7, z0 + 1.12, 0.2, 0.3, 'ball', 'gold', { pattern: 'metal', ...o });
    box([x1 - 0.95, x1 - 0.1, base, base + 0.45, 1, 3.4], 'green', { pattern: 'cloth', extra: 9, solid: true, ...o });
    box([x1 - 0.3, x1 - 0.08, base + 0.45, base + 1, 1, 3.4], 'green', { pattern: 'cloth', extra: 9, ...o });
    box([-2.6, -1.4, base + 1, base + 1.06, 2.6, 3.2], 'wood', { pattern: 'wood', ...o });
    box([-2.1, -1.9, base, base + 1, 2.8, 3], 'wood', { pattern: 'wood', solid: true, ...o });
    use('papyrus', x0 + 0.03, base + 0.1, 2.4, 0.95, { ...o, turn: 1 });
    box([-0.9, 0.9, base, base + 0.03, 0.2, z1], 'red', { pattern: 'rug', ...o });
  },
});

/** 11-7, famous for its hot dogs, with two islands of pumps beside it. The store takes the left half of the plot. */
const ELEVEN = /** @type {import('./kit.js').Source} */ ({ name: '11-7', area: [-14, 14, -8.5, 8.5], top: 8, reach: [34, 150], bodies: [[-13.5, -1.5, 3.9, -8, 5.5]], build: buildEleven });
/** @param {import('./kit.js').Building} building */
function buildEleven(building) {
  const shell = createShop({
    name: '', store: 'eleven', merlons: null, wide: 13, deep: 17, yard: 3, wall: 'cream', wallPattern: 'plain', trim: 'grey', floor: 'white', lining: 'white',
    front: [['door', 0.9, 1.4, 0, 2.3], ['shop', -2.7, 4.6, 0.5, 2.4], ['shop', 3.8, 3, 0.5, 2.4]], sign: { text: '11-7', ink: 'red', board: 'white', wide: 3.4, high: 0.95 },
    more({ box, round, oval, sign, use }, { x0, x1, z0, z1, base, room, front, half, back }) {
      const o = { room };
      // Three stripes all around it.
      for (const [i, color] of /** @type {const} */ (['orange', 'green', 'red']).entries()) {
        const y = 3.42 + i * 0.3;
        box([-half - 0.03, -1.8, y, y + 0.28, front, front + 0.06], color, { level: 2 });
        box([1.8, half + 0.03, y, y + 0.28, front, front + 0.06], color, { level: 2 });
        box([half, half + 0.06, y, y + 0.28, back, front], color, { level: 2 });
        box([-half - 0.06, -half, y, y + 0.28, back, front], color, { level: 2 });
      }
      // The hot dog bar: rollers in a lit glass case, buns, red and yellow bottles.
      for (const z of [-0.8, 1.2]) use('counter', x0 + 0.45, base, z, 1, { ...o, turn: 1 });
      for (const z of [-1, 0.5]) {
        box([x0 + 0.15, x0 + 0.75, base + 1, base + 1.1, z - 0.6, z + 0.6], 'steel', { pattern: 'metal', ...o });
        for (let i = 0; i < 5; i++) {
          oval([x0 + 0.2, x0 + 0.66, base + 1.1, base + 1.19, z - 0.5 + i * 0.2, z - 0.41 + i * 0.2], 'cushion', 'meat', o);
          if (i % 2) box([x0 + 0.3, x0 + 0.58, base + 1.18, base + 1.2, z - 0.47 + i * 0.2, z - 0.44 + i * 0.2], 'yellow', o);
        }
        box([x0 + 0.1, x0 + 0.8, base + 1.55, base + 1.58, z - 0.65, z + 0.65], 'glass', { pattern: 'glass', extra: 1, ...o });
        box([x0 + 0.2, x0 + 0.3, base + 1.48, base + 1.54, z - 0.5, z + 0.5], 'orange', { pattern: 'glow', extra: 1, ...o });
      }
      for (const [i, color] of /** @type {const} */ (['red', 'yellow', 'leaf']).entries()) round(x0 + 0.4, base + 1, 1.5 + i * 0.2, 0.05, 0.26, 'vase', color, o);
      sign([x0 + 0.04, x0 + 0.1, base + 2, base + 2.6, -1.7, 1.7], 'HOT DOGS', 'red', { ink: 'cream', ...o });
      // Frozen drinks and coffee.
      for (const [i, color] of /** @type {const} */ (['red', 'blue', 'green']).entries()) {
        box([x0 + 0.1, x0 + 0.7, base + 1, base + 1.3, 2.35 + i * 0.5, 2.8 + i * 0.5], 'dark', o);
        round(x0 + 0.4, base + 1.3, 2.58 + i * 0.5, 0.18, 0.45, 'pole', color, { pattern: 'water', ...o });
      }
      use('counter', x0 + 0.45, base, 3.1, 0.95, { ...o, turn: 1 });
      use('fridge', x0 + 0.6, base, z0 + 0.02, 1.02, { ...o, rows: [[8, 1.02, 0, 0]] });
      use('gondola', 0.6, base, z0 + 3, 1, { ...o, rows: [[2, 0, 0, 2.2]] });
      use('counter', x1 - 1.9, base, 2.2, 1, { ...o, turn: 3 });
      use('till', x1 - 1.95, base + 1, 2.2, 1, { ...o, turn: 3 });
      use('bottles', x1 - 0.03, base, 2.2, 0.95, { ...o, turn: 3 });
      use('bin', -half + 0.5, 0.17, front + 0.5);
      box([2.6, 4.6, 0.17, 1.3, front + 0.1, front + 0.75], 'white', { solid: true, level: 1 });
      sign([2.7, 4.5, 0.5, 1.05, front + 0.74, front + 0.79], 'ICE', 'blue', { ink: 'cream', level: 1 });
    },
  });
  // Everything of the shell, moved to the left.
  const { items, rooms, walls, spots } = building;
  shell.build(building);
  for (const item of items) item.x -= 7.5;
  for (const room of rooms) [room.x0, room.x1] = [room.x0 - 7.5, room.x1 - 7.5];
  for (const own of walls) if (own.along === 'x') {
    [own.from, own.to] = [own.from - 7.5, own.to - 7.5];
    for (const opening of own.openings) [opening.from, opening.to] = [opening.from - 7.5, opening.to - 7.5];
  } else own.at -= 7.5;
  for (const own of spots) own[0] -= 7.5;
  const { box, round, sign, use } = building;
  // --- The forecourt: asphalt, a roof on four posts with lights, and pumps ---
  box([-0.4, 14, 0.05, 0.175, -8.5, 8.5], 'grey', { pattern: 'earth', level: 2 });
  box([0.6, 13.2, 4.7, 5.5, -4.6, 4.4], 'white', { level: 2 });
  for (const [i, color] of /** @type {const} */ (['orange', 'green', 'red']).entries()) box([0.54, 13.26, 4.78 + i * 0.22, 4.97 + i * 0.22, -4.66, 4.46], color, { level: 2 });
  sign([5.2, 8.6, 4.66, 5.54, 4.44, 4.54], '11-7', 'white', { ink: 'red' });
  for (const z of [-2.4, 2.2]) {
    box([2.2, 11.6, 0.15, 0.34, z - 0.55, z + 0.55], 'cream', { pattern: 'plain', solid: true, level: 1 });
    use('pump', 4.6, 0.34, z, 1, { rows: [[2, 4.6, 0, 0]] });
    for (const x of [2.7, 11.1]) box([x - 0.14, x + 0.14, 0.3, 4.7, z - 0.14, z + 0.14], 'white', { solid: true, level: 1 });
    box([2.3, 2.5, 0.34, 1, z - 0.4, z + 0.4], 'yellow', { rows: [[2, 8.9, 0, 0]] });
    box([3.4, 4.6, 4.64, 4.7, z - 0.3, z + 0.3], 'cream', { pattern: 'glow', rows: [[3, 2.9, 0, 0]] });
  }
  // The price board by the street.
  box([12.6, 12.8, 0.1, 5.8, 7.4, 7.6], 'grey', { pattern: 'metal', solid: true, level: 2 });
  box([11.7, 13.7, 3.6, 6.6, 7.35, 7.65], 'white', { level: 2 });
  sign([11.8, 13.6, 5.7, 6.5, 7.64, 7.7], '11-7', 'white', { ink: 'red' });
  sign([11.8, 13.6, 4.85, 5.5, 7.64, 7.7], 'GAS 1.47', 'night', { ink: 'gold' });
  sign([11.8, 13.6, 4, 4.65, 7.64, 7.7], 'DSL 1.62', 'night', { ink: 'gold' });
}

const BUTCHER = createShop({
  name: 'butcher', store: 'butcher', logo: 1, wide: 12, deep: 14, wall: 'white', wallPattern: 'tiles', trim: 'red', floor: 'cream', lining: 'white', liningPattern: 'tiles', stock: 2.8,
  front: [['door', -3.4, 1.3, 0, 2.3], ['shop', 1.3, 6, 0.8, 2.35]], sign: { text: '{butcher}', ink: 'cream', board: 'red', wide: 7.2 },
  more(building, { x0, x1, z0, z1, base, room, front, half, roof }) {
    const { box, round, oval, sign, use } = building;
    const o = { room };
    addAwning(building, -1.9, 4.5, 2.98, front, 'red');
    // Cold cases with cartoon steaks and drumsticks on green leaves.
    /** @param {ReturnType<typeof moveTo>} at @param {{ room: number }} own @param {number} count */
    const addCases = ({ round, use }, own, count) => {
      for (let i = 0; i < count; i++) {
        const x = i * 2.1;
        use('showcase', x, base, 0, 1, own);
        for (let n = 0; n < 3; n++) use((i + n) % 2 ? 'drumstick' : 'steak', x - 0.62 + n * 0.6, base + 0.67, 0, 1, own);
        for (let n = 0; n < 3; n++) use((i + n) % 2 ? 'steak' : 'drumstick', x - 0.62 + n * 0.6, base + 0.67, 0.3, 0.8, own);
      }
      use('counter', count * 2.1, base, 0, 1, own);
      use('till', count * 2.1, base + 1, 0, 1, own);
      round(count * 2.1 - 3.1, base + 1.27, 0, 0.2, 0.05, 'plate', 'steel', { pattern: 'metal', ...own });
    };
    addCases(moveTo(building, -3.1, z0 + 2.3), inLayout(room, 1), 3);
    addCases(moveTo(building, 3, -1.55, 3), inLayout(room, 2), 2); // along the right side
    use('fridge', x0 + 0.03, base, 0.6, 1, { ...o, turn: 1, rows: [[3, 0, 0, 1.02]] });
    // Scales, a board with prices, and a picture of a very content cow.
    sign([-3.9, -0.5, base + 2.2, base + 2.65, z0 + 0.02, z0 + 0.06], 'Steak 12', 'night', { ink: 'cream', ...o });
    sign([-3.9, -0.5, base + 1.7, base + 2.15, z0 + 0.02, z0 + 0.06], 'Drumstick 3', 'night', { ink: 'cream', ...o });
    box([0, 1.4, base + 1.5, base + 2.9, z0 + 0.02, z0 + 0.06], 'green', { pattern: 'logo', extra: logoOf('butcher', 2), ...o });
    box([x1 - 0.5, x1 - 0.08, base, base + 0.46, 0.4, 2.6], 'wood', { pattern: 'wood', solid: true, ...inLayout(room, 1) });
    box([-3.4, -1.2, base, base + 0.46, z0 + 0.08, z0 + 0.5], 'wood', { pattern: 'wood', solid: true, ...inLayout(room, 2) });
    // One big steak in the window.
    box([0.3, 2.3, base, base + 0.7, z1 - 0.6, z1 - 0.08], 'wood', { pattern: 'wood', solid: true, ...o });
    use('steak', 0.85, base + 0.7, z1 - 0.34, 1.5, o);
    use('drumstick', 1.8, base + 0.7, z1 - 0.34, 1.5, o);
    use('flowerbox', 1.3, 0.17, front + 0.34);
    use('bin', -half + 0.5, 0.17, front + 1.2);
    // The drumstick on the roof, as long as a cow.
    box([1.2, 1.5, roof, roof + 1.7, front - 0.7, front - 0.4], 'dark', { pattern: 'metal', level: 1 });
    use('drumstick', 1, roof + 1.5, front - 0.55, 6);
  },
});

const LIQUOR = createShop({
  name: 'liquor store', store: 'liquor', logo: 1, wide: 13, deep: 15, wall: 'plaster', trim: 'red', floor: 'floorBlue', lining: 'cream', ceiling: 'cream', light: 'shade',
  front: [['door', 0, 1.3, 0, 2.3], ['shop', -3.5, 3.6, 0.8, 2.35], ['shop', 3.5, 3.6, 0.8, 2.35]], sign: { text: '{liquor}', ink: 'gold', board: 'night', wide: 8 },
  more(building, { x0, x1, z0, z1, base, room, front, half, roof }) {
    const { box, round, sign, use } = building;
    const o = { room };
    for (const side of [-1, 1]) box([side > 0 ? 0.9 : -half, side > 0 ? half : -0.9, 0.17, 0.72, front, front + 0.06], 'clay', { pattern: 'bricks', level: 1 });
    addAwning(building, -5.3, -1.7, 2.98, front, 'red');
    addAwning(building, 1.7, 5.3, 2.98, front, 'red');
    // Bottles up to the ceiling on both sides, jars and barrels, and a table to taste at.
    use('bottles', x0 + 0.03, base, z0 + 1.7, 1, { ...o, turn: 1, rows: [[3, 0, 0, 2.02]] });
    use('bottles', x1 - 0.03, base, z0 + 2.6, 1, { ...o, turn: 3, rows: [[3, 0, 0, 2.02]] });
    use('bottles', -2.6, base, z0 + 0.02, 1, { ...o, rows: [[2, 2.02, 0, 0]] });
    // The counter at the back or along the right side, the barrels where there is room, and the table to taste at.
    for (const [own, at, heap, tasting] of /** @type {const} */ ([
      [inLayout(room, 1), moveTo(building, 0, z0 + 2.2), moveTo(building, 1.7, 1.4), moveTo(building, -1.9, 1.5)],
      [inLayout(room, 2), moveTo(building, 2.9, 1.6, 3), moveTo(building, -2.7, 1.6), moveTo(building, -0.4, -1)],
    ])) {
      at.use('counter', -2.6, base, 0, 1, { ...own, rows: [[2, 2.02, 0, 0]] });
      at.use('till', -0.9, base + 1, 0, 1, own);
      for (let i = 0; i < 3; i++) { // beer from the tap
        at.round(-3.1 + i * 0.34, base + 1, 0, 0.05, 0.42, 'column', 'gold', { pattern: 'metal', ...own });
        at.box([-3.13 + i * 0.34, -3.07 + i * 0.34, base + 1.28, base + 1.33, 0, 0.16], 'gold', own);
      }
      for (const [x, z] of [[-0.5, -0.3], [0.5, -0.3], [0, 0.6]]) heap.use('barrel', x, base, z, 1, own);
      tasting.use('barrel', 0, base, 0, 1, own);
      tasting.round(0, base + 0.95, 0, 0.5, 0.05, 'pole', 'wood', { pattern: 'wood', ...own });
      for (const x of [-0.18, 0.16]) tasting.round(x, base + 1, 0, 0.06, 0.16, 'pole', 'gold', { pattern: 'water', ...own });
    }
    for (const x of [-0.6, 0.6]) use('jar', -3.5 + x, base, z1 - 0.6, 0.9, o);
    use('jar', 3.5, base, z1 - 0.6, 1, o);
    sign([0.2, 3, base + 2.45, base + 2.95, z0 + 0.02, z0 + 0.07], 'Beer since 3100', 'night', { ink: 'gold', ...o });
    // Outside: barrels as tables, and a beer jar with foam on the roof.
    for (const x of [-4.6, 4.6]) use('barrel', x, 0.17, front + 1.5);
    use('jar', -3.7, 0.17, front + 0.6, 1.1);
    use('jar', 3.8, 0.17, front + 0.6, 1.1);
    round(0, roof + 0.3, front - 0.9, 0.75, 2, 'jar', 'clay', { level: 2 });
    round(0, roof + 1.3, front - 0.9, 0.76, 0.2, 'pole', 'blue', { level: 1 });
    round(0, roof + 2.2, front - 0.9, 0.52, 0.5, 'cushion', 'white', { level: 2 });
    box([-0.4, 0.4, roof, roof + 0.34, front - 1.3, front - 0.5], 'dark');
  },
});

const ARCADE = createShop({
  name: 'arcade', store: 'arcade', logo: 1, wide: 17, deep: 18, high: 3.7, parapet: 1.5, wall: 'purple', wallPattern: 'plain', trim: 'turquoise', floor: 'night', floorPattern: 'tiles', lining: 'night', ceiling: 'night', stock: 2.4,
  front: [['door', 0, 1.6, 0, 2.4], ['shop', -4.6, 4.4, 0.6, 2.6], ['shop', 4.6, 4.4, 0.6, 2.6]], sign: { text: '{arcade}', ink: 'neon', board: 'night', wide: 9.6, high: 1.25 },
  more(building, { x0, x1, z0, z1, base, top, room, front, half, roof }) {
    const { box, round, sign, use } = building;
    const o = { room };
    const light = /** @type {const} */ ({ pattern: 'glow', extra: 1 });
    // Tubes of light around the front, and a beetle from a game on the roof.
    for (const [i, color] of /** @type {const} */ (['pink', 'turquoise', 'yellow']).entries()) {
      box([-half + 0.2, half - 0.2, 5.3 + i * 0.16, 5.38 + i * 0.16, front + 0.02, front + 0.1], color, { ...light, level: 1 });
      for (const side of [-1, 1]) box([side * (half - 0.25 - i * 0.16) - 0.04, side * (half - 0.25 - i * 0.16) + 0.04, 0.4, 5.3 + i * 0.16, front + 0.02, front + 0.1], color, { ...light, level: 1 });
    }
    box([-1.5, 1.5, roof + 1.7, roof + 4.3, front - 0.5, front - 0.3], 'night', { pattern: 'logo', extra: logoOf('arcade', 1), level: 2 });
    for (const x of [-1.1, 1.1]) box([x - 0.06, x + 0.06, roof, roof + 1.8, front - 0.5, front - 0.3], 'dark', { level: 1 });
    // A carpet full of stars and stripes of light along the walls.
    box([x0 + 0.3, x1 - 0.3, base, base + 0.02, z0 + 0.3, z1 - 0.3], 'purple', { pattern: 'glyphs', extra: 10.7, ...o });
    for (const [x, w] of [[x0 + 0.03, 0.05], [x1 - 0.08, 0.05]]) for (const [y, color] of /** @type {[number, Color][]} */ ([[2.5, 'pink'], [2.7, 'turquoise']])) box([x, x + w, base + y, base + y + 0.07, z0, z1], color, { ...light, ...o });
    box([x0, x1, base + 2.95, base + 3.02, z0 + 0.02, z0 + 0.07], 'pink', { ...light, ...o });
    // Machines: along both walls and back to back in the middle. Every one can be played.
    for (let i = 0; i < 6; i++) {
      use(`cabinet${i % 3}`, x0 + 0.5, base, z0 + 1.6 + i * 1.5, 1, { ...o, turn: 1 });
      if (i < 5) use(`cabinet${(i + 1) % 3}`, x1 - 0.5, base, z0 + 2.9 + i * 1.5, 1, { ...o, turn: 3 });
    }
    for (let i = 0; i < 3; i++) {
      use(`cabinet${(i + 2) % 3}`, -2.9 + i * 0.95, base, 1, 1, o);
      use(`cabinet${i % 3}`, -2.9 + i * 0.95, base, 0.1, 1, { ...o, turn: 2 });
    }
    // Air hockey: a white table with two bats, and a lamp over it.
    box([1.5, 3.1, base, base + 0.72, -2.2, 0.6], 'blue', { solid: true, ...o });
    box([1.42, 3.18, base + 0.72, base + 0.84, -2.28, 0.68], 'pink', { solid: true, ...o });
    box([1.55, 3.05, base + 0.8, base + 0.86, -2.15, 0.55], 'white', o);
    box([1.55, 3.05, base + 0.855, base + 0.865, -0.82, -0.78], 'red', o);
    for (const [x, z, color] of /** @type {[number, number, Color][]} */ ([[2.1, -1.8, 'red'], [2.6, 0.2, 'blue']])) round(x, base + 0.86, z, 0.09, 0.1, 'vase', color, o);
    round(2.4, base + 0.865, -0.6, 0.06, 0.02, 'pole', 'black', o);
    // A claw machine full of cats, and a counter with prizes.
    box([-1.3, 0, base, base + 0.8, z0 + 0.3, z0 + 1.5], 'red', { solid: true, ...o });
    box([-1.3, 0, base + 0.8, base + 2, z0 + 1.47, z0 + 1.5], 'glass', { pattern: 'glass', extra: 1, solid: true, ...o });
    for (const x of [-1.3, -0.03]) box([x, x + 0.03, base + 0.8, base + 2, z0 + 0.3, z0 + 1.5], 'glass', { pattern: 'glass', extra: 1, ...o });
    box([-1.34, 0.04, base + 2, base + 2.3, z0 + 0.26, z0 + 1.54], 'yellow', { ...light, ...o });
    for (let i = 0; i < 9; i++) round(-1.1 + (i % 3) * 0.45, base + 0.8, z0 + 0.6 + Math.floor(i / 3) * 0.35, 0.13, 0.24, 'ball', /** @type {const} */ (['yellow', 'pink', 'turquoise', 'orange'])[i % 4], o);
    round(-0.65, base + 1.55, z0 + 0.95, 0.1, 0.16, 'cone', 'steel', { pattern: 'metal', ...o });
    box([-0.66, -0.64, base + 1.7, base + 2, z0 + 0.94, z0 + 0.96], 'dark', o);
    use('counter', 2, base, z0 + 1.7, 1, { ...o, rows: [[2, 2.02, 0, 0]] });
    for (let row = 0; row < 3; row++) {
      box([1.2, 4.6, base + 1 + row * 0.5, base + 1.04 + row * 0.5, z0 + 0.04, z0 + 0.34], 'turquoise', o);
      for (let i = 0; i < 7; i++) round(1.45 + i * 0.48, base + 1.04 + row * 0.5, z0 + 0.2, 0.11, 0.26, /** @type {const} */ (['ball', 'vase', 'jar'])[(i + row) % 3], /** @type {const} */ (['red', 'yellow', 'pink', 'leaf', 'orange'])[(i * 2 + row) % 5], o);
    }
    sign([1.3, 4.5, base + 2.45, base + 2.9, z0 + 0.03, z0 + 0.08], 'Prizes', 'night', { ink: 'neon', ...o });
    use('bin', -half + 0.5, 0.17, front + 1.2);
    for (const x of [-4.6, 4.6]) use('bench', x, 0.17, front + 1.1, 0.95);
  },
});

const CAFE = createShop({
  name: 'cafe', store: 'cafe', merlons: 'rounded', wide: 14, deep: 17, yard: 5.6, wall: 'mint', wallPattern: 'plain', trim: 'cream', floor: 'wood', floorPattern: 'wood', lining: 'cream', stock: 2.4, light: 'shade',
  trees: [{ at: [5.9, 7.4, 0.55], plant: 'olive', size: 0.55, mirror: true }],
  front: [['door', 0, 1.4, 0, 2.3], ['shop', -3.9, 3.8, 0.5, 2.4], ['shop', 3.9, 3.8, 0.5, 2.4]], sign: { text: '{cafe}', ink: 'dark', board: 'cream', wide: 8 },
  more(building, { x0, x1, z0, z1, base, room, front, half }) {
    const { box, round, sign, use } = building;
    const o = { room };
    addAwning(building, -6, -1.6, 3.02, front, 'green', 1.3);
    addAwning(building, 1.6, 6, 3.02, front, 'green', 1.3);
    // The terrace: tables under sunshades, between flowers.
    for (const x of [-4.3, 4.3]) {
      use('parasol', x, 0.17, front + 3, 1.05);
      use('table', x + 0.75, 0.17, front + 3, 1, { rows: [[2, -1.5, 0, 0]] });
      for (const at of [-0.75, 0.75]) for (const [dz, turn] of [[-0.62, 0], [0.62, 2]]) use('seat', x + at, 0.17, front + 3 + dz, 1, { turn });
      for (const at of [-0.75, 0.75]) round(x + at, 0.94, front + 3, 0.05, 0.09, 'pole', 'gold', { pattern: 'water' });
      use('tub', x * 1.37, 0.17, 7.4, 0.8);
      use('flowerbox', x, 0.17, front + 5.2, 1, { rows: [[2, x > 0 ? -1.75 : 1.75, 0, 0]] });
    }
    box([1.15, 1.75, 0.17, 1.15, front + 3.9, front + 3.98], 'night', { solid: true });
    sign([1.18, 1.72, 0.75, 0.98, front + 3.97, front + 4], 'Mint tea', 'night', { ink: 'cream', level: 0 });
    // Inside: a bar with a brass machine, cakes, and sofas along the wall.
    /** @param {ReturnType<typeof moveTo>} at @param {{ room: number }} o */
    const addBar = ({ box, round, use }, o) => {
      use('counter', -3.6, base, z0 + 1.9, 1, { ...o, rows: [[2, 2.02, 0, 0]] });
      use('showcase', 0.5, base, z0 + 1.9, 1, o);
      for (let i = 0; i < 4; i++) round(-0.22 + i * 0.48, base + 0.66, z0 + 2, 0.15, 0.15, 'pole', /** @type {const} */ (['pink', 'cream', 'crust', 'leaf'])[i], o);
      box([-4.1, -3.1, base + 1, base + 1.45, z0 + 1.65, z0 + 2], 'gold', { pattern: 'metal', ...o });
      round(-3.6, base + 1.45, z0 + 1.82, 0.16, 0.26, 'dome', 'gold', { pattern: 'metal', ...o });
      use('till', -1.4, base + 1, z0 + 1.9, 1, o);
      box([-4.6, 1.4, base + 1.5, base + 1.55, z0 + 0.03, z0 + 0.35], 'wood', { pattern: 'wood', rows: [[2, 0, 0.5, 0]], ...o });
      for (let row = 0; row < 2; row++) round(-4.4, base + 1.55 + row * 0.5, z0 + 0.2, 0.07, 0.16 + row * 0.1, row ? 'jar' : 'pole', row ? 'turquoise' : 'white', { rows: [[14, 0.42, 0, 0]], ...o });
    };
    addBar(moveTo(building, 0, 0), inLayout(room, 1));
    addBar(moveTo(building, x0 - z0, -2.8, 1), inLayout(room, 2)); // along the left wall
    /** Sofas and tables along a wall at the left or right. @param {ReturnType<typeof moveTo>} at @param {number} side @param {{ room: number }} o */
    const addSofas = ({ box, round, use }, side, o) => {
      const wallX = side > 0 ? x1 : x0;
      box([Math.min(wallX, wallX - side * 0.7), Math.max(wallX, wallX - side * 0.7), base, base + 0.44, -1.7, 2.4], 'green', { pattern: 'cloth', extra: 9, solid: true, ...o });
      box([Math.min(wallX, wallX - side * 0.2), Math.max(wallX, wallX - side * 0.2), base + 0.44, base + 1, -1.7, 2.4], 'green', { pattern: 'cloth', extra: 9, ...o });
      for (const z of [-0.8, 1.4]) {
        use('table', wallX - side * 1.25, base, z, 1, o);
        use('seat', wallX - side * 1.95, base, z, 1, { ...o, turn: side > 0 ? 1 : 3 });
        round(wallX - side * 1.25, base + 0.77, z, 0.06, 0.18, 'vase', 'blue', o);
        round(wallX - side * 1.25, base + 0.93, z, 0.08, 0.1, 'ball', 'red', o);
      }
      box([side > 0 ? x1 - 0.06 : x0 + 0.03, side > 0 ? x1 - 0.03 : x0 + 0.06, base + 1.5, base + 2.5, -0.3, 0.9], 'green', { pattern: 'logo', extra: logoOf('cafe', side > 0 ? 2 : 1), ...o });
    };
    addSofas(moveTo(building, 0, 0), 1, o);
    addSofas(moveTo(building, 0, 0), -1, inLayout(room, 1));
    addSofas(moveTo(building, 1.6, z0 - x0, 3), -1, inLayout(room, 2)); // at the back instead
  },
});

/** In the order in which they stand in Building Row. @type {import('./kit.js').Source[]} */
export const STORES = [CORNER, BAKERY, CAFE, BUTCHER, CONVENIENCE, TECH, BANK, LIQUOR, ARCADE, ELEVEN];
