// The Supreme Court of Aegypt: a temple of justice. People climb wide steps between two seated kings, walk through a row of sixteen columns, cross the Great Hall and stand in the courtroom,
// where nine chairs wait behind a raised bench under the wings of Maat.
import { addCornice, addFrieze, addWing, furnishOffice } from './mall.js';

const BASE = 3.2; // metres; the floor of everything inside

/** @type {import('./kit.js').Source} */
export const COURT = {
  name: 'Supreme Court of Aegypt', area: [-40, 40, -40, 32], top: 34, reach: [60, 240],
  bodies: [[-14.5, 14.5, 17, -32.5, 4], [-31, -15.5, 12, -30, 2], [15.5, 31, 12, -30, 2]],
  trees: [
    { at: [22, 24, 0.7], plant: 'date palm', size: 0.95, mirror: true, rows: [[3, 6, 0]] },
    { at: [20, 12.6, 1.5], plant: 'henna', size: 0.75, mirror: true, rows: [[4, 3.4, 0]] },
    { at: [36.5, -32, 0.2], plant: 'date palm', size: 1, mirror: true, rows: [[5, 0, 9]] },
  ],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, plaque } = building;
    box([-40, 40, 0, 0.17, -40, 32], 'paving', { pattern: 'paving', level: 2 });
    box([-3.4, 3.4, 0.12, 0.2, 22, 32], 'floorRed', { pattern: 'tiles', level: 2 });
    for (const x of [-3.6, 3.6]) box([x - 0.2, x + 0.2, 0.12, 0.21, 22, 32], 'marble', { level: 1 });

    // --- The terrace, in three steps, and the great stairs ---
    box([-34, 34, 0.1, 1.2, -36, 11], 'marbleDark', { pattern: 'marble', solid: true, floor: true, level: 2 });
    box([-32.5, 32.5, 0.1, 2.2, -34.5, 9.6], 'marble', { pattern: 'marble', solid: true, floor: true, level: 2 });
    for (const [half, z0, z1] of [[15.2, -34, 3.8], [17.5, 3.8, 13.2]]) box([-half, half, 0.1, BASE - 0.05, z0, z1], 'marble', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-13, 13, 0.17, BASE - 0.05, 13.2, 21.8], 'marble');
    for (const x of [-4.4, 4.4]) { // rails in the middle of the stairs
      for (let i = 0; i < 5; i++) round(x, 0.5 + (4 - i) * 0.62, 14 + i * 1.8, 0.05, 1, 'pole', 'gold', { pattern: 'metal' });
      for (let i = 0; i < 8; i++) box([x - 0.04, x + 0.04, 1.4 + (7 - i) * 0.35, 1.52 + (7 - i) * 0.35, 13.6 + i * 1, 14.7 + i * 1], 'gold', { pattern: 'metal' });
    }
    // Two blocks beside the stairs, with a king on each: one holds the law, the other carries it out.
    box([13, 18, 0.1, 2.6, 13.2, 22.6], 'marble', { pattern: 'marble', mirror: 'x', solid: true, floor: true, level: 2 });
    box([12.9, 18.1, 2.6, 2.85, 13.1, 22.7], 'marbleDark', { mirror: 'x', solid: true, level: 2 });
    use('seatedKing', 15.5, 2.85, 18.8, 1.15, { mirror: 'x' });
    box([13.6, 17.4, 0.8, 2, 22.6, 22.68], 'marble', { pattern: 'glyphs', extra: 11.2, mirror: 'x', level: 1 });
    use('brazier', 15.5, 2.85, 14.6, 1.3, { mirror: 'x' });

    // --- The portico: two rows of eight columns under a gable ---
    for (const z of [11, 6.9]) use('column', -14.35, BASE - 0.05, z, 1.3, { rows: [[8, 4.1, 0, 0]] });
    box([-16.6, 16.6, 16.1, 17, 4, 12.6], 'marbleDark', { level: 2 });
    box([-16.4, 16.4, 17, 20.2, 4, 12.4], 'marble', { pattern: 'marble', level: 2 });
    sign([-13.5, 13.5, 17.2, 19.4, 12.36, 12.56], 'Equal before Maat', 'blue', { ink: 'gold' });
    box([-16.5, 16.5, 19.5, 20.1, 12.35, 12.52], 'blue', { level: 1 });
    box([-16.1, -15.5, 19.55, 20.05, 12.5, 12.58], 'gold', { rows: [[33, 1, 0, 0]], level: 1 });
    box([-17.4, 17.4, 20.2, 20.9, 3, 13.4], 'marbleDark', { level: 2 });
    taper([-17, 17, 20.9, 27.5, 3.2, 13], 16.8, 0, 'marble', { pattern: 'marble', level: 2 });
    taper([-13.6, 13.6, 21.3, 26.6, 12.6, 13.14], 13.4, 0, 'blue', { level: 2 }); // painted field of the gable
    use('wings', 0, 22.2, 13.2, 2.7);
    use('scales', 0, 21.35, 13.35, 0.5);
    for (const [x, size] of [[6.9, 1], [9.4, 0.7]]) use('ankh', x, 21.4, 13.18, size, { mirror: 'x' });
    for (const x of [-17, 17]) use('falcon', x, 20.9, 12.2, 1);
    use('falcon', 0, 27.3, 10.5, 1.3);
    // Painted ceiling behind the columns: blue with golden stars.
    box([-16, 16, 16.02, 16.1, 4.1, 12.2], 'blue', { level: 1 });
    box([-15.2, -14.95, 15.97, 16.03, 5, 5.25], 'gold', { rows: [[16, 2, 0, 0], [5, 0.9, 0, 1.6]] });

    // --- The great block behind it, with the Great Hall and the courtroom ---
    const hall = room([-14, 14, -7, 3.4], BASE, 14, { floor: 'floorRed', lamp: 7, ceiling: 'night' });
    const court = room([-14, 14, -32, -7.6], BASE, 15, { floor: 'floorBlue', lamp: 7.6, ceiling: 'sky' });
    wall('x', 4, 1, [-14.6, 14.6, BASE - 0.1, 17], hall, -1, [['doors', 0, 4, 0.1, 7.1], ['tall', -8.5, 2.4, 2, 9.5], ['tall', 8.5, 2.4, 2, 9.5]], { thick: 0.6 });
    wall('x', -7, 1, [-14.6, 14.6, BASE - 0.1, 17], court, hall, [['doors', 0, 3.4, 0.1, 5.6]], { thick: 0.6 });
    wall('x', -32.6, -1, [-14.6, 14.6, BASE - 0.1, 17], court, -1, [], { thick: 0.6 });
    for (const side of [-1, 1]) {
      wall('z', side * 14.6, side, [-7.6, 4, BASE - 0.1, 17], hall, -1, [], { thick: 0.6 });
      wall('z', side * 14.6, side, [-32.6, -7.6, BASE - 0.1, 17], court, -1, [['tall', -12, 2, 7.6, 11.4], ['tall', -17, 2, 7.6, 11.4], ['tall', -22, 2, 7.6, 11.4], ['tall', -27, 2, 7.6, 11.4]], { thick: 0.6 });
    }
    box([-14.9, 14.9, 16.9, 17.4, -32.9, 4], 'marbleDark', { level: 2 });
    addCornice(building, [-14.6, 14.6, -32.6, 3], 17.4, 1.5, { leaves: false });
    taper([-11, 11, 19.2, 21.6, -29, -10], 2, 2, 'turquoise', { pattern: 'tiles', level: 2 });
    use('obelisk', 12.6, 19.2, -30.4, 0.6, { mirror: 'x' });

    // --- Wings with offices: lower, with lit windows, statues in niches, and a garden in front ---
    for (const side of [-1, 1]) {
      const [x0, x1] = side > 0 ? [15.4, 31] : [-31, -15.4];
      const wing = addWing(building, [x0, x1, -30, 2], [2.3, 9.3, 12], { front: [side * 19.2, side * 27.2], [side > 0 ? 'right' : 'left']: [-23.8, -16.8, -9.8, -2.8], size: [1.8, 1.2, 6.2] });
      furnishOffice(building, wing, 2.3, [x0 + 0.7, x1 - 0.7, -29.4, 1.4], 1.1, side < 0 ? 'archive' : 'desks');
      box([x0, x1, 11.6, 12, -30, 2], 'marbleDark', { level: 2 });
      addFrieze(building, [x0, x1, -30, 2], 9.6, 11, 'marble', 1.3);
      addCornice(building, [x0, x1, -30, 2], 12, 1.1);
      use('standingKing', side * 23.2, 2.2, 3.6, 1.02);
      box([side * 23.2 - 1.5, side * 23.2 + 1.5, 2.2, 9.3, 2, 2.14], 'blue', { level: 1 });
      for (let i = 0; i < 4; i++) box([side * 31.1 - 0.2, side * 31.1 + 0.2, 8.75, 9.1, -25.2 + i * 7, -22.4 + i * 7], 'blue', { level: 1 });
      box([side * 25 - 6.6, side * 25 + 6.6, 0.1, 1.62, 11.3, 13.7], 'marbleDark', { pattern: 'marble', level: 1, solid: true });
      box([side * 25 - 6.3, side * 25 + 6.3, 1.3, 1.68, 11.8, 13.4], 'earth', { pattern: 'earth', level: 1 });
      for (const x of [20, 29.2]) use('banner', side * x, 3.2, -30.16, 0.1);
    }
    for (const x of [22, 28, 34]) use('tub', x, 0.15, 24, 1.1, { mirror: 'x' });
    use('lantern', 6.2, 0.15, 24.2, 1.15, { mirror: 'x', rows: [[2, 0, 0, 5]] });
    use('lantern', 25, 0.15, 24, 1.15, { mirror: 'x', rows: [[2, 6, 0, 0]] });
    use('bench', 25, 0.15, 26, 1.1, { mirror: 'x', rows: [[2, 6, 0, 0]] });
    use('flag', 10.5, 0.15, 25.6, 1.15, { mirror: 'x' });

    // --- The Great Hall: columns along both sides, golden names of the judges of old, and coffins of two kings who wrote laws ---
    const inHall = { room: hall };
    box([-2.2, 2.2, BASE, BASE + 0.03, -7, 3.4], 'red', { pattern: 'rug', ...inHall });
    use('column', -12.2, BASE, -5, 1.04, { ...inHall, mirror: 'x', rows: [[2, 0, 0, 6]] });
    use('column', -5.2, BASE, -5, 1.04, { ...inHall, mirror: 'x' });
    box([-14, 14, 12.2, 13.4, -7, -6.9], 'blue', { pattern: 'glyphs', extra: 11.2, ...inHall });
    sign([-5, 5, 9.4, 10.6, -7, -6.9], 'Supreme Court', 'blue', { ink: 'gold', ...inHall });
    use('wings', 0, 11, -6.4, 0.9, inHall);
    for (const side of [-1, 1]) {
      use('coffin', side * 8.7, BASE + 0.4, -5.4, 1.25, inHall);
      box([side * 8.7 - 0.9, side * 8.7 + 0.9, BASE, BASE + 0.4, -6.2, -4.6], 'basalt', { pattern: 'marble', solid: true, ...inHall });
      box([side * 13.9 - 0.1, side * 13.9 + 0.1, BASE + 1, BASE + 6, -5, 1.4], 'marble', { pattern: 'glyphs', extra: 0.9, ...inHall });
      use('bench', side * 9, BASE, 1.9, 1, { ...inHall, turn: 2 });
      use('torch', side * 3.1, BASE + 2.6, -6.98, 1.3, inHall);
    }
    for (let i = 0; i < 7; i++) for (let n = 0; n < 3; n++) box([-12 + i * 4 - 0.12, -12 + i * 4 + 0.12, 13.93, 13.99, -5 + n * 3.4, -4.76 + n * 3.4], 'gold', inHall); // stars
    plaque('Horemheb, who wrote the law in stone|He found judges who took gifts, and had their noses cut off. Then he put the law on a wall where everybody could read it. This is a copy of his coffin; his tomb is in the Valley of the Kings.', -6.9, BASE, -4.5, inHall);
    plaque('Hatshepsut, who judged in peace|She ruled for twenty years, built more than any king before her, and heard cases in person. Her coffin stood empty when it was found.', 6.9, BASE, -4.5, inHall);

    // --- The courtroom ---
    const inCourt = { room: court };
    box([-1.3, 1.3, BASE, BASE + 0.03, -24, -7.6], 'red', { pattern: 'rug', ...inCourt });
    for (const z of [-11.5, -13.3, -15.1, -16.9]) for (const x of [3.4, 7]) use('pew', x, BASE, z, 1.1, { ...inCourt, mirror: 'x', turn: 2 });
    // The bar: whoever has no business with the court stays on this side of it.
    for (const x of [2.6, 4.7, 6.8, 8.9, 11]) use('rail', x, BASE, -18.6, 1.05, { ...inCourt, mirror: 'x' });
    // Tables of both sides, with papyrus and a lamp, and the place to speak from.
    for (const side of [-1, 1]) {
      box([side * 5 - 1.7, side * 5 + 1.7, BASE + 0.72, BASE + 0.82, -21.6, -20.4], 'wood', { pattern: 'wood', solid: true, ...inCourt });
      for (const x of [-1.5, 1.4]) box([side * 5 + x, side * 5 + x + 0.12, BASE, BASE + 0.72, -21.5, -20.5], 'bronze', { pattern: 'wood', ...inCourt });
      box([side * 5 - 0.9, side * 5 - 0.3, BASE + 0.82, BASE + 0.85, -21.2, -20.8], 'linen', { pattern: 'reed', ...inCourt });
      round(side * 5 + 0.9, BASE + 0.82, -21, 0.12, 0.3, 'vase', 'blue', inCourt);
      for (const x of [-0.8, 0.8]) use('chair', side * 5 + x, BASE, -19.8, 1.05, { ...inCourt, turn: 2 });
    }
    box([-0.55, 0.55, BASE, BASE + 1.1, -21.8, -21.3], 'wood', { pattern: 'wood', solid: true, ...inCourt });
    box([-0.65, 0.65, BASE + 1.1, BASE + 1.18, -21.95, -21.2], 'gold', { pattern: 'metal', ...inCourt });
    // The bench: raised, curved in three parts, with nine chairs. The one in the middle is higher.
    box([-10.5, 10.5, BASE, BASE + 1.1, -31.9, -25.4], 'marbleDark', { pattern: 'marble', solid: true, floor: true, ...inCourt });
    box([-10.6, 10.6, BASE + 1.06, BASE + 1.12, -31.9, -25.3], 'red', { pattern: 'cloth', extra: 9, ...inCourt });
    for (const [x0, x1, z] of [[-3.4, 3.4, -25.9], [3.4, 9.9, -26.4], [-9.9, -3.4, -26.4]]) {
      box([x0, x1, BASE, BASE + 2.2, z, z + 0.5], 'wood', { pattern: 'wood', solid: true, ...inCourt });
      box([x0 - 0.05, x1 + 0.05, BASE + 2.2, BASE + 2.32, z - 0.6, z + 0.62], 'bronze', { pattern: 'wood', ...inCourt });
      box([x0 + 0.3, x1 - 0.3, BASE + 0.5, BASE + 1.7, z + 0.5, z + 0.56], 'gold', { pattern: 'glyphs', extra: 10.6, ...inCourt });
    }
    for (let i = -4; i <= 4; i++) {
      const [x, z, more] = [i * 2.15, Math.abs(i) < 2 ? -27.6 : -28, i ? 0 : 0.5];
      box([x - 0.42, x + 0.42, BASE + 1.6, BASE + 1.72, z - 0.4, z + 0.4], 'red', { pattern: 'cloth', extra: 9, ...inCourt });
      box([x - 0.42, x + 0.42, BASE + 1.72, BASE + 3.2 + more, z - 0.48, z - 0.36], 'red', { pattern: 'cloth', extra: 9, ...inCourt });
      box([x - 0.5, x + 0.5, BASE + 3.2 + more, BASE + 3.36 + more, z - 0.52, z - 0.32], 'gold', { pattern: 'metal', ...inCourt });
      box([x - 0.36, x + 0.36, BASE + 1.1, BASE + 1.6, z - 0.3, z + 0.3], 'wood', { pattern: 'wood', ...inCourt });
      box([x - 0.3, x + 0.3, BASE + 2.32, BASE + 2.34, z + 1.3, z + 1.62], 'linen', { pattern: 'reed', ...inCourt });
    }
    // Maat herself behind them, on a blue wall between golden columns, and her scales before the bench.
    use('maat', 0, BASE + 1.9, -30.6, 1.5, inCourt);
    box([-1.5, 1.5, BASE + 1.1, BASE + 1.9, -31.9, -29.4], 'basalt', { pattern: 'marble', ...inCourt });
    box([-6.4, 6.4, BASE + 1.1, BASE + 10.6, -32, -31.88], 'blue', { ...inCourt });
    box([-6.2, 6.2, BASE + 9.2, BASE + 10.4, -31.9, -31.84], 'gold', { pattern: 'glyphs', extra: 11.1, ...inCourt });
    use('column', -7.4, BASE + 1.1, -30.6, 1.02, { ...inCourt, mirror: 'x' });
    for (const side of [-1, 1]) {
      use('scales', side * 11.9, BASE, -24.6, 1.25, inCourt);
      use('falcon', side * 12.2, BASE, -29.4, 1.3, inCourt);
      use('banner', side * 10.9, BASE + 3.4, -31.7, 0.7, inCourt);
      box([side * 13.95 - 0.06, side * 13.95 + 0.06, BASE + 0.1, BASE + 1.3, -32, -7.6], 'wood', { pattern: 'wood', ...inCourt });
      box([side * 13.93 - 0.08, side * 13.93 + 0.08, BASE + 5.4, BASE + 6.9, -31.8, -7.8], 'marble', { pattern: 'glyphs', extra: 11.4, ...inCourt });
      for (const z of [-10, -14.5, -19.5, -24.5]) use('torch', side * 13.85, BASE + 2.6, z, 1.2, { ...inCourt, turn: side > 0 ? 3 : 1 });
    }
    for (const x of [-9, -4.5, 4.5, 9]) box([x - 0.25, x + 0.25, 14.6, 15, -32, -7.6], 'gold', { ...inCourt });
    plaque('The feather of Maat|Before the court, as before Osiris, a heart is weighed against a feather. If it is lighter, its owner goes free. No judge may sit here who has not read the forty-two promises aloud.', 9.5, BASE, -24.2, inCourt);
  },
};
