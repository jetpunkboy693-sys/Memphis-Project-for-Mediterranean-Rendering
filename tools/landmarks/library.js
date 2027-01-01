// The National Library of Aegypt: a round reading room under a roof of glass, and shelves with scrolls up to the ceiling.
import { addCornice, addFrieze, addWing } from './mall.js';

const BASE = 1.6;

/** @type {import('./kit.js').Source} */
export const LIBRARY = {
  name: 'National Library', area: [-36, 36, -34, 28], top: 28, reach: [60, 400],
  bodies: [[-19, 19, 12, -25, 3]],
  trees: [{ at: [17, 19, 0.7], plant: 'date palm', size: 0.95, mirror: true, rows: [[3, 7, 0]] }, { at: [27, -20, 0.2], plant: 'sycamore fig', size: 0.8, mirror: true, rows: [[3, 0, 12]] }],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, plaque } = building;
    box([-36, 36, 0, 0.17, -34, 28], 'paving', { pattern: 'paving', level: 2 });
    box([-24, 24, 0.1, BASE - 0.05, -29, 9], 'marbleDark', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-9, 9, 0.17, BASE - 0.05, 9, 12.4], 'marble');
    const stone = /** @type {const} */ ({ thick: 0.6, color: 'cream', pattern: 'marble' });
    const hall = room([-18, 18, -24, 2], BASE, 11.4, { floor: 'wood', pattern: 'wood', lamp: 6, ceiling: 'cream' });
    const low = BASE - 0.1;
    wall('x', 2.6, 1, [-18.6, 18.6, low, 13], hall, -1, [['doors', 0, 3.4, 0.1, 5.4], ['tall', -6.5, 2.4, 1.2, 7.4], ['tall', 6.5, 2.4, 1.2, 7.4], ['tall', -12.5, 2.4, 1.2, 7.4], ['tall', 12.5, 2.4, 1.2, 7.4]], stone);
    wall('x', -24.6, -1, [-18.6, 18.6, low, 13], hall, -1, [], stone);
    for (const side of [-1, 1]) wall('z', side * 18.6, side, [-24.6, 2.6, low, 13], hall, -1, [['tall', -17, 2.2, 5, 8.6], ['tall', -11, 2.2, 5, 8.6], ['tall', -5, 2.2, 5, 8.6]], stone);
    use('column', -15.6, BASE - 0.05, 6, 1.1, { rows: [[4, 3.9, 0, 0]], mirror: 'x' });
    box([-18.2, 18.2, 12.5, 15.6, 2, 7.8], 'cream', { pattern: 'marble', level: 2 });
    sign([-12, 12, 13, 15.1, 7.76, 7.96], 'National Library', 'blue', { ink: 'gold' });
    box([-18.8, 18.8, 12.9, 13.4, -24.8, 2.8], 'marbleDark', { level: 2 });
    addFrieze(building, [-18.6, 18.6, -24.6, 2.6], 10.4, 11.8, 'linen', 11.3);
    addCornice(building, [-18.2, 18.2, -24.6, 7.8], 15.6, 1.4);
    box([-18, 18, 13.4, 15.6, -24.4, 2], 'cream', { pattern: 'marble', level: 2 });
    round(0, 17, -11, 9, 2.6, 'pole', 'marble', { pattern: 'marble', level: 2 });
    round(0, 19.6, -11, 8.4, 5.6, 'dome', 'sky', { pattern: 'window', extra: 0.4, level: 2 });
    round(0, 25, -11, 1, 1.6, 'lotus', 'gold', { pattern: 'metal', level: 2 });
    for (const side of [-1, 1]) { // ibises would read here; so falcons keep watch, and banners hang between the windows
      use('falcon', side * 11.4, 0.15, 11.4, 1.35);
      use('sphinx', side * 21.4, BASE - 0.05, 4.4, 0.8);
      const wing = addWing(building, [side * 21.4 - 2.2, side * 21.4 + 2.2, -22, 1.4], [BASE, 7.6, 9], { front: [side * 21.6], [side > 0 ? 'right' : 'left']: [-18, -13, -8, -3], size: [1.6, 1, 4.6], floor: 'wood', color: 'cream' });
      const shelf = { room: wing };
      use('scrolls', side * 21.4, BASE, -21.4, 1, shelf);
      use('scrolls', side * 21.4 - side * 1.66, BASE, -17.5, 1, { ...shelf, turn: side > 0 ? 1 : 3, rows: [[6, 0, 0, 3.1]] });
      use('desk', side * 21.9, BASE, -1.6, 0.9, shelf);
      box([side * 21.4 - 2.2, side * 21.4 + 2.2, 8.6, 9, -22, 1.4], 'marbleDark', { level: 2 });
      addCornice(building, [side * 21.4 - 2.2, side * 21.4 + 2.2, -22, 1.4], 9, 0.9);
    }
    for (const x of [17, 24, 31]) use('tub', x, 0.15, 19, 1.1, { mirror: 'x' });
    for (const x of [6, 20.5, 27.5]) use('lantern', x, 0.15, 19, 1.15, { mirror: 'x' });

    const o = { room: hall };
    use('scrolls', -15.6, BASE, -23.96, 1.1, { ...o, rows: [[10, 3.45, 0, 0], [2, 0, 3.62, 0]] });
    box([-18, 18, BASE + 3.5, BASE + 3.62, -24, -22.6], 'wood', { pattern: 'wood', ...o }); // a gallery in front of the upper shelves
    for (let i = 0; i < 18; i++) box([-17.6 + i * 2.06, -17.54 + i * 2.06, BASE + 3.62, BASE + 4.6, -22.7, -22.64], 'gold', { pattern: 'metal', ...o });
    box([-18, 18, BASE + 4.56, BASE + 4.64, -22.72, -22.62], 'wood', { pattern: 'wood', ...o });
    for (const side of [-1, 1]) {
      use('scrolls', side * 17.96, BASE, -19, 1.1, { ...o, turn: side > 0 ? 3 : 1, rows: [[6, 0, 0, 3.45]] });
      box([side * 9 - 0.2, side * 9 + 0.2, 11, 11.38, -24, 2], 'wood', { pattern: 'wood', ...o });
      for (const z of [-17, -11.5, -6]) { // long tables with green lamps
        const x = side * 8.6;
        box([x - 3, x + 3, BASE + 0.74, BASE + 0.84, z - 0.7, z + 0.7], 'wood', { pattern: 'wood', solid: true, ...o });
        box([x - 2.7, x - 2.5, BASE, BASE + 0.74, z - 0.5, z + 0.5], 'bronze', { pattern: 'wood', rows: [[2, 5.2, 0, 0]], ...o });
        for (const at of [-1.5, 1.5]) {
          round(x + at, BASE + 0.84, z, 0.04, 0.3, 'pole', 'gold', { pattern: 'metal', ...o });
          round(x + at, BASE + 1.1, z, 0.22, 0.16, 'lampshade', 'green', o);
          round(x + at, BASE + 1.06, z, 0.1, 0.06, 'ball', 'cream', { pattern: 'glow', extra: 1, ...o });
          box([x + at - 0.5, x + at - 0.1, BASE + 0.84, BASE + 0.87, z + 0.15, z + 0.5], 'linen', { pattern: 'reed', ...o });
        }
        use('chair', x - 2, BASE, z + 1.2, 1, { ...o, turn: 2, rows: [[3, 2, 0, 0]] });
        use('chair', x - 2, BASE, z - 1.2, 1, { ...o, rows: [[3, 2, 0, 0]] });
      }
    }
    // In the middle, under the dome, a round desk and a statue of a seated king who wrote books himself.
    round(0, BASE, -11, 2.1, 0.02, 'pole', 'red', { pattern: 'cloth', extra: 9, ...o });
    use('seatedKing', 0, BASE + 0.5, -18.6, 1.05, o);
    box([-1.3, 1.3, BASE, BASE + 0.5, -20.2, -16.6], 'basalt', { pattern: 'marble', solid: true, ...o });
    for (const [x0, x1, z0, z1] of [[-2, 2, -9.6, -9], [-2, -1.4, -12.4, -9.6], [1.4, 2, -12.4, -9.6]]) box([x0, x1, BASE, BASE + 1.05, z0, z1], 'wood', { pattern: 'wood', solid: true, ...o });
    box([-2.1, 2.1, BASE + 1.05, BASE + 1.13, -9.7, -8.9], 'marble', o);
    sign([-1.2, 1.2, BASE + 0.35, BASE + 0.8, -9, -8.95], 'Scrolls back here', 'blue', { ink: 'cream', ...o });
    plaque('The house of books|Every ship that came up the Nile had to lend its scrolls. Scribes copied them in one night and gave them back in the morning. Some captains say they got the copies.', 2.6, BASE, -15, o);
  },
};
