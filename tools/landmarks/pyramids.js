// The pyramids of Giza and Dahshur, in their real sizes and places, and of the stone they have today. Heights and widths are from the surveys.
/** @typedef {import('./kit.js').Source} Source */
/** @typedef {import('./kit.js').Building} Building */
/** @typedef {import('./kit.js').Color} Color */

/** Boxes that fill a pyramid, for its shadow. @param {number} half @param {number} high @param {number} [parts] */
const fill = (half, high, parts = 7) => Array.from({ length: parts }, (_, i) => {
  const share = (i + 1) / (parts + 0.5);
  return [-half * (1 - share), half * (1 - share), high * share, -half * (1 - share), half * (1 - share)];
}).reverse().sort((a, b) => b[1] * b[2] - a[1] * a[2]);

/** A few big stones that lie around at the foot. @param {Building} building @param {number} half @param {Color} color */
function scatterStones({ box }, half, color) {
  for (let i = 0; i < 9; i++) {
    const [x, z] = [Math.sin(i * 2.4) * half * 0.9, half + 2 + ((i * 37) % 11) * 0.6];
    const size = 0.5 + ((i * 7) % 5) * 0.2;
    box([x - size, x + size, -0.3, size * 1.1, z - size * 0.7, z + size * 0.7], color, { pattern: 'courses', extra: 2, solid: true, level: 1, mirror: i % 2 ? 'x' : 'z' });
  }
}

/** The small temple at the foot of a pyramid, and its way down to the valley. @param {Building} building @param {number} half */
function addTemple({ box, use }, half) {
  const x = half + 16;
  box([x - 12, x + 12, -1, 0.3, -18, 18], 'limestone', { pattern: 'tiles', floor: true });
  for (const [x0, x1, z0, z1] of [[x - 12, x + 12, -18, -17], [x - 12, x + 12, 17, 18], [x - 12, x - 11, -17, 17], [x + 11, x + 12, -17, -3], [x + 11, x + 12, 3, 17]]) box([x0, x1, 0, 3.6, z0, z1], 'limestone', { pattern: 'courses', extra: 0.9, solid: true });
  use('column', x + 4, 0.3, 4, 0.45, { mirror: 'z', rows: [[3, 0, 0, 4.5]] });
  box([x + 12, x + 26, -1, 0.35, -3, 3], 'limestone', { pattern: 'paving', floor: true });
}

/** @param {{ name: string, half: number, high: number, color: Color, layer: number, area: number[], more?: (building: Building) => void, bodies?: number[][], slopes?: number[][] }} plan @returns {Source} */
const pyramid = ({ name, half, high, color, layer, area, more, bodies = [], slopes = [] }) => ({
  name, area, top: high, reach: [60, 700], ground: 'open', bodies: [...fill(half, high), ...bodies], slopes: [[0, 0, half, high, 0, 0], ...slopes],
  build(building) {
    building.taper([-half, half, 0, high, -half, half], half, half, color, { pattern: 'courses', extra: layer });
    building.box([-half - 1.5, half + 1.5, -6, 0.2, -half - 1.5, half + 1.5], 'limestone', { pattern: 'courses', extra: 1, floor: true });
    scatterStones(building, half, color);
    more?.(building);
  },
});

/** Way in on the north side: big stones that lean on each other. @param {Building} building @param {number} half @param {number} high @param {number} up */
function addEntrance({ box, taper }, half, high, up) {
  const z = -half * (1 - up / high);
  box([-3.2, 3.2, up - 2.6, up + 1, z - 2.2, z + 6], 'limestone', { pattern: 'courses', extra: 1.3, level: 1 });
  box([-0.9, 0.9, up - 2.2, up, z - 2.5, z - 2.1], 'dark', { level: 1 });
  taper([-3.2, 3.2, up + 1, up + 4, z - 2, z + 7], 3.1, 0, 'casing', { pattern: 'courses', extra: 1.6, level: 1 });
}

/** @type {Source[]} */
export const PYRAMIDS = [
  pyramid({
    name: 'Great Pyramid', half: 115.2, high: 146.6, color: 'limestone', layer: 1.1, area: [-122, 240, -124, 124], more(building) {
      addEntrance(building, 115.2, 146.6, 17);
      addTemple(building, 115.2);
      // The pyramids of three queens, east of it.
      for (const [i, z] of [-52, 0, 52].entries()) building.taper([190, 236, -1, 30 - i, z + 20, z + 66], 23, 23, 'limestone', { pattern: 'courses', extra: 0.9 });
    },
    bodies: [-52, 0, 52].map((z) => [200, 226, 12, z + 30, z + 56]), slopes: [-52, 0, 52].map((z, i) => [213, z + 43, 23, 30 - i, 0, 0]),
  }),
  pyramid({
    name: 'Pyramid of Khafre', half: 107.7, high: 143.5, color: 'limestone', layer: 1.2, area: [-114, 148, -114, 114], more(building) {
      // At its top, the smooth casing is still there.
      building.taper([-27.5, 27.5, 107.5, 144.1, -27.5, 27.5], 27.5, 27.5, 'casing', { pattern: 'courses', extra: 0.6 });
      addEntrance(building, 107.7, 143.5, 12);
      addTemple(building, 107.7);
    },
  }),
  pyramid({
    name: 'Pyramid of Menkaure', half: 52, high: 65, color: 'limestone', layer: 1, area: [-58, 94, -60, 100], more(building) {
      // Red granite still covers its lowest layers.
      building.taper([-52.3, 52.3, 0, 11, -52.3, 52.3], 8.8, 8.8, 'granite', { pattern: 'courses', extra: 1 });
      addEntrance(building, 52, 65, 6);
      addTemple(building, 52);
      for (const x of [-38, 0, 38]) building.taper([x - 15, x + 15, -1, 21, 66, 96], 15, 15, 'limestone', { pattern: 'courses', extra: 0.9 });
    },
    bodies: [-38, 0, 38].map((x) => [x - 8, x + 8, 8, 73, 89]), slopes: [-38, 0, 38].map((x) => [x, 81, 15, 21, 0, 0]),
  }),
  pyramid({ name: 'Red Pyramid', half: 110, high: 105, color: 'redstone', layer: 1, area: [-116, 150, -116, 116], more: (building) => (addEntrance(building, 110, 105, 28), addTemple(building, 110)) }),
  {
    name: 'Bent Pyramid', area: [-102, 102, -102, 102], top: 104.7, reach: [60, 700], ground: 'open', slopes: [[0, 0, 94.8, 104.7, 61.9, 47]],
    bodies: [[-76, 76, 25, -76, 76], [-62, 62, 46, -62, 62], [-42, 42, 70, -42, 42], [-22, 22, 88, -22, 22]],
    build(building) {
      // It rises steeply, and then the builders changed their mind.
      building.taper([-94.8, 94.8, 0, 47, -94.8, 94.8], 32.9, 32.9, 'bentstone', { pattern: 'courses', extra: 0.7 });
      building.taper([-61.9, 61.9, 47, 104.7, -61.9, 61.9], 61.9, 61.9, 'bentstone', { pattern: 'courses', extra: 0.7 });
      building.box([-96, 96, -6, 0.2, -96, 96], 'limestone', { pattern: 'courses', extra: 1, floor: true });
      // Where its smooth casing has come off, the rough stones show.
      for (const side of [-1, 1]) building.taper([side * 91 - 5, side * 91 + 5, 0, 7, 86, 96], 2.4, 2.4, 'limestone', { pattern: 'courses', extra: 1.4, mirror: 'z' });
      scatterStones(building, 94.8, 'bentstone');
      addEntrance(building, 94.8, 104.7, 12);
    },
  },
  {
    name: 'Great Sphinx', area: [-28, 28, -52, 52], top: 40, reach: [60, 500], ground: 'open', bodies: [[-9, 9, 12, -33, 16], [-7, 7, 19, 8, 15]],
    build({ use, box }) {
      box([-26, 26, -4, 0.2, -50, 50], 'limestone', { pattern: 'courses', extra: 1.2, floor: true });
      use('sphinx', 0, 0.2, 0, 18);
      box([-2, 2, 0.2, 3.6, 17, 17.8], 'granite', { solid: true }); // the stone that tells of a dream
      for (const [x0, x1, z0, z1] of [[-26, -25, -50, 50], [25, 26, -50, 50], [-25, 25, -50, -49]]) box([x0, x1, 0, 2.4, z0, z1], 'limestone', { pattern: 'courses', extra: 0.8, solid: true });
    },
  },
];
