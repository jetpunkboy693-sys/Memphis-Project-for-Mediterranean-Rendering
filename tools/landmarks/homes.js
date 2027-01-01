// Homes of special kinds: a house of flats where every floor is a home of its own, and the houses of people who work where they live: a fisher, a potter and a keeper of pigeons.
/** @typedef {import('./kit.js').Color} Color */
/** @typedef {import('./kit.js').Building} Building */
/** @typedef {import('./kit.js').Source} Source */

/** Furniture for one family. x, z: a corner. @param {Building} building @param {number} room @param {number} base */
const furnish = ({ box, round, use }, room, base) => {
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
    const inner = /** @type {const} */ ({ thick: 0.16, color: 'cream', pattern: 'plain' });
    const outside = /** @type {const} */ ({ thick, color: 'ochre', pattern: 'wall' });
    box([-9.5, 9.5, 0, 0.17, -9, 9], 'paving', { pattern: 'paving', level: 2 });
    for (let floor = 0; floor < 4; floor++) {
      const low = base + floor * STOREY;
      const ceiling = low + STOREY - 0.2;
      // The flights take turns: one goes up towards the back on the right, the next comes forward on the left.
      const isEven = floor % 2 === 0;
      const hole = !floor ? [] : floor % 2 ? [6.4, 7.7, -2.8, 2] : [5, 6.3, -2.8, 2];
      const stairs = room([4.9, 7.7, back + thick, front - thick], low, ceiling, { floor: 'floorRed', lamp: 2.5, light: 'shade', ceiling: 'cream', hole });
      const color = /** @type {const} */ (['floorBlue', 'wood', 'green', 'wood'])[floor];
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
      wall('z', 4.9, 1, [back, split - 0.08, low, top], atBack, stairs, isEven ? [] : [['door', -4.9, 1, 0, 2.15]], inner);
      wall('z', 4.9, 1, [split - 0.08, front, low, top], atFront, stairs, isEven ? [['door', 3.4, 1, 0, 2.15]] : [], inner);
      wall('x', split, 1, [-8, 4.9, low, top], atBack, atFront, [['arch', 2.9, 1, 0, 2.15]], inner);
      // --- One home ---
      const day = furnish(building, living, low);
      const night = furnish(building, bedroom, low);
      const cover = /** @type {const} */ (['blue', 'red', 'turquoise', 'yellow'])[floor];
      if (isEven) {
        day.kitchen(-7.6, split + 0.02);
        day.table(-1.4, 1.2);
        day.sofa(-7.4, 2.1, 'green');
        night.bed(-7.4, back + 0.5, cover, 1.7);
        night.bed(-3.3, back + 0.5, 'red', 1);
      } else {
        day.kitchen(-7.6, back + thick + 0.02);
        day.table(-5.4, -3.4);
        day.sofa(-1.9, back + 0.5, 'blue');
        night.bed(-7.4, 0, cover, 1.7);
        night.bed(1.4, 0, 'green', 1);
      }
      for (const [number, x, z] of [[living, 3.9, isEven ? 0 : -1.2], [bedroom, 3.9, isEven ? back + 0.8 : 4.4]]) { // a wardrobe or a shelf, and a plant
        box([x - 0.5, x + 0.5, low, low + 1.9, z - 0.3, z + 0.3], 'bronze', { pattern: 'wood', solid: true, room: number });
      }
      round(-0.9, low, isEven ? 4.6 : -1, 0.2, 0.34, 'pot', 'clay', { room: living });
      round(-0.9, low + 0.3, isEven ? 4.6 : -1, 0.34, 0.9, 'ball', 'leaf', { pattern: 'leaves', room: living });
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
      box([-8.06, 8.06, top - 0.3, top - 0.12, back - 0.06, front + 0.06], floor === 3 ? 'blue' : 'cream', { level: 1 });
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

/** A house of one floor: a living room with the kitchen, a bedroom behind it, and stairs beside it up to the terrace. What its owner lives from comes with `more`.
 * @param {{ name: string, wide: number, deep: number, wall: Color, band: Color, door: Color, left: number, back?: number, basin?: number[], trees?: Source['trees'], more: (building: Building, house: { x0: number, x1: number, z0: number, z1: number, roof: number }) => void }} plan left: x of its left wall. basin: x0, x1, z0, z1 of water in its yard @returns {Source} */
const createHome = ({ name, wide, deep, wall: color, band, door, left, back = -deep / 2 + 1, basin, trees, more }) => {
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
      day.table(x0 + 5.4, middle + 2.9);
      night.bed(x0 + 0.6, z0 + 0.5, 'blue', 1.7);
      night.bed(x0 + 5.9, z0 + 0.5, 'green', 1);
      box([x0 + 3, x0 + 4.4, base, base + 0.5, middle - 0.7, middle - 0.1], 'bronze', { pattern: 'wood', solid: true, room: bedroom });
      // The terrace, its low wall and the stairs up to it along the right side.
      box([x0, x1, roof, roof + 0.06, z0, z1], band, { pattern: 'tiles', floor: true, level: 2 });
      box([x0 - 0.05, x1 + 0.05, roof - 0.4, roof - 0.1, z0 - 0.05, z1 + 0.05], 'blue', { pattern: 'bands', level: 1 });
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

const PIGEONS = createHome({
  name: 'pigeon house', wide: 17, deep: 18, wall: 'plaster', band: 'rose', door: 'green', left: -7.9,
  trees: [{ at: [2.8, -7, 0.2], plant: 'sycamore fig', size: 0.7 }],
  more({ box, round, oval, sign, use }, { x0, z1 }) {
    // Two towers as in the villages of the Delta, white, pointed, and full of holes with perches.
    for (const [x, z, size] of [[5.6, -2.6, 1], [6, 2.4, 0.78]]) {
      round(x, 0.1, z, 1.9 * size, 2.2 * size, 'pole', 'plaster', { pattern: 'wall', solid: true, level: 2 });
      round(x, 2.2 * size, z, 1.95 * size, 5.6 * size, 'dovecote', 'cream', { pattern: 'wall', solid: true, level: 2 });
      round(x, 7.7 * size, z, 0.5 * size, 0.8 * size, 'cone', 'clay', { level: 1 });
      for (let row = 0; row < 5; row++) for (let i = 0; i < 8; i++) {
        const angle = ((i + (row % 2) / 2) / 8) * Math.PI * 2;
        const radius = (1.92 - row * row * 0.045) * size * 0.94;
        const [atX, atZ, y] = [x + Math.sin(angle) * radius, z + Math.cos(angle) * radius, (2.6 + row * 0.8) * size];
        box([atX - 0.11, atX + 0.11, y, y + 0.24, atZ - 0.11, atZ + 0.11], 'dark', { level: 1 });
        box([atX + Math.sin(angle) * 0.18 - 0.03, atX + Math.sin(angle) * 0.18 + 0.03, y - 0.1, y - 0.05, atZ + Math.cos(angle) * 0.18 - 0.03, atZ + Math.cos(angle) * 0.18 + 0.03], 'wood');
      }
    }
    // A trough, sacks of grain, baskets, and a bench to watch them from.
    box([2.2, 3.9, 0.17, 0.5, 5.4, 6], 'stone', { solid: true });
    box([2.3, 3.8, 0.42, 0.47, 5.5, 5.9], 'yellow', { pattern: 'bread' });
    for (const [x, z] of [[1.6, 3.4], [2.2, 3], [1.8, 2.5]]) round(x, 0.17, z, 0.32, 0.7, 'cushion', 'linen', { pattern: 'cloth', extra: 9, solid: true });
    use('bench', 3, 0.17, 7.6, 0.9, { turn: 2 });
    sign([x0 + 4.5, x0 + 6.4, 2.45, 2.85, z1 + 0.01, z1 + 0.07], 'Pigeons', 'cream', { ink: 'dark', level: 1 });
  },
});

/** @type {Source[]} */
export const HOMES = [FLATS, FISHER, POTTER, PIGEONS];
