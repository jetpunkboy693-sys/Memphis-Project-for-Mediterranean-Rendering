// The Palace of the Pharaoh: two pylons with flags, a court with a pool, and behind it three parts: on the left a wing that is open to everybody as a museum, in the middle the throne hall,
// which can only be seen through its windows, and on the right the private rooms, which are shut.
import { addCornice, addFence, addFrieze, addWing } from './mall.js';

const BASE = 2.4;

/** @type {import('./kit.js').Source} */
export const PALACE = {
  name: 'Palace of the Pharaoh', area: [-64, 64, -62, 40], top: 46, reach: [70, 450],
  bodies: [[8.5, 27.5, 30, 16, 27], [-27.5, -8.5, 30, 16, 27], [-17, 17, 20, -50, -21], [-50, -18, 11, -48, -21], [18, 50, 11, -48, -21]],
  trees: [
    { at: [33, 3, 0.2], plant: 'date palm', size: 1.05, mirror: true, rows: [[2, 9, 0], [3, 0, -8]] }, { at: [16.4, 7, 0.7], plant: 'date palm', size: 0.8, mirror: true, rows: [[1], [3, 0, -8]] },
    { at: [34, 33, 0.2], plant: 'sycamore fig', size: 0.8, mirror: true, rows: [[3, 10, 0]] }, { at: [50, -6, 0.2], plant: 'Nile acacia', size: 0.8, mirror: true, rows: [[2, 0, 12]] },
  ],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, pit, plaque } = building;
    for (const [x0, x1, z0, z1] of [[-64, 64, -62, -14], [-9, 9, -14, 8], [-64, 64, 8, 40]]) box([x0, x1, 0, 0.17, z0, z1], 'paving', { pattern: 'paving', level: 2 });

    // --- The gate: two towers 32 m high with carved kings, masts, and an opening between them that people walk through ---
    for (const side of [-1, 1]) {
      taper([side * 18 - 10, side * 18 + 10, 0.1, 31, 15, 28], 2.4, 2.6, 'marble', { pattern: 'marble', solid: true, level: 2 });
      addCornice(building, [side * 18 - 7.6, side * 18 + 7.6, 17.6, 25.4], 31, 1.8);
      // Bands of writing that lean back with the wall, and a painted king between them.
      for (const [y, high, extra] of [[4, 2.6, 2.5], [17.4, 3.2, 3.1], [22.6, 2.6, 12.5]]) taper([side * 18 - 9.1 + y * 0.065, side * 18 + 9.1 - y * 0.065, y, y + high, 26, 28.06 - y * 0.084], 0.1, high * 0.084, extra > 9 ? 'linen' : 'marble', { pattern: 'glyphs', extra, level: 2 });
      box([side * 18 - 2.9, side * 18 + 2.9, 7.3, 16.6, 26, 27.55], 'blue', { level: 1 });
      box([side * 18 - 3.2, side * 18 + 3.2, 7, 7.3, 26, 27.8], 'gold', { level: 1, rows: [[2, 0, 9.3, 0]] });
      use('standingKing', side * 18, 7.3, 28.4, 1.42);
      box([side * 18 - 1.5, side * 18 + 1.5, 6.3, 7.3, 26.5, 30.2], 'marbleDark', { pattern: 'marble', level: 2 });
      use('seatedKing', side * 12.6, 0.9, 32.5, 1.9);
      box([side * 12.6 - 2.5, side * 12.6 + 2.5, 0.1, 0.92, 29.6, 36.2], 'marbleDark', { pattern: 'marble', solid: true, level: 2 });
      use('obelisk', side * 22.5, 0.15, 33.4, 2.3);
      for (const x of [10.6, 25.4]) use('flag', side * x, 0.15, 28.8, 2.9);
      // The wall around the court.
      box([side * 27.4 - (side < 0 ? 24.6 : 0), side * 27.4 + (side > 0 ? 24.6 : 0), 0.1, 6, 20.4, 22], 'marble', { pattern: 'marble', solid: true, level: 2 });
      box([side * 52 - 0.8, side * 52 + 0.8, 0.1, 6, -22, 22], 'marble', { pattern: 'marble', solid: true, level: 2 });
      box([Math.min(side * 27.4, side * 52.8), Math.max(side * 27.4, side * 52.8), 6, 6.6, 20, 22.4], 'marbleDark', { level: 2 });
      box([side * 52 - 1.2, side * 52 + 1.2, 6, 6.6, -22, 22.4], 'marbleDark', { level: 2 });
      box([Math.min(side * 28, side * 51), Math.max(side * 28, side * 51), 3.4, 5.2, 21.9, 22.08], 'linen', { pattern: 'glyphs', extra: 11.7, level: 2 });
    }
    box([-8.4, 8.4, 11, 15.6, 17, 26], 'marble', { pattern: 'marble', level: 2 }); // the lintel
    addCornice(building, [-8.4, 8.4, 17, 26], 15.6, 1.3);
    sign([-7.4, 7.4, 11.5, 13.2, 25.9, 26.2], 'Palace of the Pharaoh', 'blue', { ink: 'gold' });
    use('wings', 0, 13.6, 26.1, 1.9);
    box([-3, 3, 0.12, 0.21, -14.4, 40], 'floorRed', { pattern: 'tiles', level: 2 });

    // --- The court: a pool on each side of the red way ---
    for (const side of [-1, 1]) {
      const [x0, x1] = side > 0 ? [9, 14] : [-14, -9];
      pit([x0, x1, -14, 8], -0.9, 0.05);
      box([x0, x1, -1, -0.9, -14, 8], 'blue', { level: 2 });
      box([x0, x1, 0.03, 0.05, -14, 8], 'water', { pattern: 'pool', level: 2 });
      for (const [a0, a1, b0, b1] of [[x0 - 0.4, x0, -14.4, 8.4], [x1, x1 + 0.4, -14.4, 8.4], [x0, x1, -14.4, -14], [x0, x1, 8, 8.4]]) box([a0, a1, -1, 0.5, b0, b1], 'marble', { pattern: 'marble', solid: true, level: 2 });
      addFence(building, [x0 - 0.2, x1 + 0.2, -14.2, 8.2], 0.5);
      box([side > 0 ? 14 : -64, side > 0 ? 64 : -14, 0, 0.17, -14, 8], 'paving', { pattern: 'paving', level: 2 });
      use('jet', side * 11.5, -0.2, -11, 1, { rows: [[4, 0, 0, 5.4]] });
      // Sphinxes on bases of stone, in a strip of grass beside the red way.
      use('sphinx', side * 5.7, 0.75, -9.6, 0.72, { rows: [[3, 0, 0, 7.6]], turn: side > 0 ? 3 : 1 });
      box([side * 5.9 - 2.3, side * 5.9 + 2.3, 0.1, 0.64, -10.6, -8.6], 'limestone', { pattern: 'courses', extra: 0.27, solid: true, level: 2, rows: [[3, 0, 0, 7.6]] });
      box([side * 5.9 - 2.4, side * 5.9 + 2.4, 0.64, 0.75, -10.7, -8.5], 'marble', { solid: true, level: 2, rows: [[3, 0, 0, 7.6]] });
      box([side * 5.9 - 2.55, side * 5.9 + 2.55, 0.1, 0.2, -13.2, 7.8], 'marbleDark', { level: 1 });
      box([side * 5.9 - 2.4, side * 5.9 + 2.4, 0.1, 0.23, -13, 7.6], 'lawn', { pattern: 'lawn', level: 2 });
      use('tub', side * 16.4, 0.15, 7, 1.1, { rows: [[3, 0, 0, -8]] });
      use('lantern', side * 16.4, 0.15, 3, 1.15, { rows: [[3, 0, 0, -8]] });
      box([side * 38 - 11.3, side * 38 + 11.3, 0.1, 0.2, -11.6, 6.3], 'marbleDark', { level: 1 });
      box([side * 38 - 11, side * 38 + 11, 0.1, 0.24, -11.3, 6], 'lawn', { pattern: 'lawn', level: 2 });
      use('hedge', side * 29, 0.2, 5.4, 1, { rows: [[5, side * 4.4, 0, 0]] });
    }

    // --- The terrace with the three parts of the palace ---
    box([-54, 54, 0.1, 1.2, -54, -14.6], 'marbleDark', { pattern: 'marble', solid: true, floor: true, level: 2 });
    box([-52, 52, 1.2, BASE - 0.05, -52, -16], 'marble', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-8, 8, 0.17, 1.2, -14.6, -12], 'marble');
    steps([-8, 8, 1.2, BASE - 0.05, -16, -14.6], 'marble');
    for (const x of [-34]) { // the way into the open wing
      steps([x - 4, x + 4, 0.17, 1.2, -14.6, -12], 'marble');
      steps([x - 4, x + 4, 1.2, BASE - 0.05, -16, -14.6], 'marble');
    }

    // The throne hall: its gate stays shut.
    const throne = room([-15, 15, -48, -22], BASE, 18, { floor: 'floorBlue', lamp: 9, ceiling: 'night' });
    wall('x', -21.4, 1, [-15.6, 15.6, BASE - 0.1, 20], throne, -1, [['gate', 0, 4, 0.1, 7.6], ['tall', -6.4, 3, 1, 11.4], ['tall', 6.4, 3, 1, 11.4], ['tall', -11.8, 2.6, 1, 11.4], ['tall', 11.8, 2.6, 1, 11.4]], { thick: 0.6 });
    wall('x', -48.6, -1, [-15.6, 15.6, BASE - 0.1, 20], throne, -1, [], { thick: 0.6 });
    for (const side of [-1, 1]) wall('z', side * 15.6, side, [-48.6, -21.4, BASE - 0.1, 20], throne, -1, [], { thick: 0.6 });
    const inHall = { room: throne };
    box([-2, 2, BASE, BASE + 0.03, -40, -22], 'red', { pattern: 'rug', ...inHall });
    for (const [half, high, z] of [[6.5, 0.4, -38.6], [5.4, 0.8, -39.8], [4.3, 1.2, -41]]) box([-half, half, BASE, BASE + high, -47.8, z], 'marble', { pattern: 'marble', ...inHall });
    const seat = BASE + 1.2;
    box([-1.1, 1.1, seat, seat + 1.1, -45.6, -43.8], 'gold', { pattern: 'glyphs', extra: 10.55, ...inHall });
    box([-1.1, 1.1, seat + 1.1, seat + 1.3, -45.6, -43.7], 'red', { pattern: 'cloth', extra: 9, ...inHall });
    box([-1.1, 1.1, seat + 1.1, seat + 4, -46, -45.5], 'gold', { pattern: 'glyphs', extra: 10.7, ...inHall });
    box([1, 1.3, seat + 1.1, seat + 1.9, -45.6, -43.8], 'gold', { pattern: 'metal', mirror: 'x', ...inHall });
    round(0, seat + 3.8, -45.8, 0.8, 1.5, 'ball', 'gold', { pattern: 'metal', ...inHall });
    use('wings', 0, seat + 6, -47.2, 1.8, inHall);
    box([-7, 7, seat + 0.1, 17, -48, -47.86], 'blue', { pattern: 'glyphs', extra: 11.5, ...inHall });
    use('falcon', 3.6, seat, -44.6, 1.35, { ...inHall, mirror: 'x' });
    use('jackal', 8.6, BASE, -41.5, 1.3, { ...inHall, mirror: 'x' });
    use('column', 11.6, BASE, -46, 1.52, { ...inHall, mirror: 'x', rows: [[4, 0, 0, 6.4]] });
    use('brazier', 4.6, BASE, -36.4, 1.6, { ...inHall, mirror: 'x', rows: [[3, 0, 0, 5]] });
    box([-15.9, 15.9, 19.9, 20.4, -48.9, -21.2], 'marbleDark', { level: 2 });
    addFrieze(building, [-15.6, 15.6, -48.6, -21.4], 16.4, 18.6, 'linen', 12.1);
    addCornice(building, [-15.6, 15.6, -48.6, -21.4], 20.4, 1.8);
    taper([-12, 12, 22.2, 28, -46, -24], 11.5, 6, 'turquoise', { pattern: 'tiles', level: 2 });
    use('ankh', 0, 28, -35, 2.4);
    use('column', -13.4, BASE - 0.05, -17.8, 1.5, { rows: [[3, 4.1, 0, 0]], mirror: 'x' });
    box([-15.6, 15.6, 12.5, 13.8, -21.4, -16.4], 'marbleDark', { pattern: 'marble', level: 2 });

    // The left wing, open to visitors: three rooms in a row.
    const y1 = 9.4;
    const rooms = [room([-33, -17.4, -47, -22], BASE, y1, { floor: 'floorRed', lamp: 5 }), room([-49, -33.6, -47, -22], BASE, y1, { floor: 'floorBlue', lamp: 5 })];
    wall('x', -21.4, 1, [-33.3, -16.8, BASE - 0.1, 11], rooms[0], -1, [['doors', -30.5, 2.4, 0.1, 4.4], ['tall', -25.4, 2.2, 1.3, 5.6], ['tall', -20.6, 2.2, 1.3, 5.6]], { thick: 0.6 });
    wall('x', -21.4, 1, [-49.6, -33.3, BASE - 0.1, 11], rooms[1], -1, [['tall', -46, 2.2, 1.3, 5.6], ['tall', -41.4, 2.2, 1.3, 5.6], ['tall', -36.8, 2.2, 1.3, 5.6]], { thick: 0.6 });
    wall('z', -33, 1, [-47.6, -22, BASE - 0.1, 11], rooms[1], rooms[0], [['arch', -34.5, 4, 0.1, 5]], { thick: 0.6 });
    wall('x', -47.6, -1, [-33.3, -16.8, BASE - 0.1, 11], rooms[0], -1, [], { thick: 0.6 });
    wall('x', -47.6, -1, [-49.6, -33.3, BASE - 0.1, 11], rooms[1], -1, [], { thick: 0.6 });
    wall('z', -49.6, -1, [-47.6, -21.4, BASE - 0.1, 11], rooms[1], -1, [['tall', -40, 2.2, 1.3, 5.6], ['tall', -29, 2.2, 1.3, 5.6]], { thick: 0.6 });
    wall('z', -16.8, 1, [-47.6, -21.4, BASE - 0.1, 11], rooms[0], -1, [], { thick: 0.6 });
    sign([-34.2, -26.8, 7.4, 8.5, -21.4, -21.2], 'Open to visitors', 'blue', { ink: 'cream' });
    const [a, b] = rooms.map((number) => ({ room: number }));
    // First room: the crown jewels of five hundred years, in glass.
    box([-31.6, -29.4, BASE, BASE + 0.03, -45, -22], 'blue', { pattern: 'rug', ...a });
    for (const [i, z] of [-27, -33, -39].entries()) {
      use('glassCase', -21.5, BASE, z, 1.5, a);
      use('mask', -21.5, BASE + 1.55, z, [1.15, 1.05, 1.1][i], { ...a, turn: 3 });
    }
    use('standingKing', -25, BASE, -45, 1.02, a);
    use('papyrus', -17.5, BASE + 0.6, -30, 1.4, { ...a, turn: 3, rows: [[3, 0, 0, -6]] });
    for (let i = 0; i < 4; i++) use('rope', -23.8, BASE, -40.5 + i * 4.3, 1.3, { ...a, turn: 1 });
    box([-32.95, -17.45, 7, 8.4, -47, -46.9], 'linen', { pattern: 'glyphs', extra: 11.3, ...a });
    use('torch', -17.45, BASE + 2.2, -26, 1.2, { ...a, turn: 3, rows: [[3, 0, 0, -9]] });
    plaque('Three masks of gold|Each was beaten from two sheets of gold over a mould of wood. The stripes of the headcloth are blue glass, because the real stone was too heavy for a face.', -24.6, BASE, -30, { ...a, turn: 3 });
    // Second room: how a king lived. A bed, a boat for the other world, and two coffins.
    use('coffin', -47.4, BASE + 0.4, -44.6, 1.45, { ...b, turn: 1 });
    use('coffin', -41.4, BASE + 0.4, -45.8, 1.45, b);
    use('coffin', -37.4, BASE + 0.4, -45.8, 1.45, b);
    for (const [x, z] of [[-47.4, -44.6], [-41.4, -45.8], [-37.4, -45.8]]) box([x - 0.95, x + 0.95, BASE, BASE + 0.4, z - 0.95, z + 0.95], 'basalt', { pattern: 'marble', solid: true, ...b });
    use('glassCase', -41.4, BASE, -33, 1.6, b);
    use('scales', -41.4, BASE + 1.68, -33, 0.46, b);
    use('jackal', -47.4, BASE, -34, 1.05, { ...b, turn: 1 });
    use('bench', -41, BASE, -25.5, 1.1, b);
    use('papyrus', -33.7, BASE + 0.6, -27, 1.4, { ...b, turn: 3 });
    for (const x of [-43.4, -39.4, -35.4]) use('rope', x - 1, BASE, -43.4, 1.3, b);
    plaque('Coffins of three kings|Seti, Ramses and Merenptah. Priests hid them in a cave when robbers came, and wrote on the lids who lies in them and how often they had to be moved.', -43.4, BASE, -42.6, b);
    plaque('The jackal on his shrine|Anubis lay at the door of the treasury, under a linen shirt, and looked at everybody who came in. The shrine has poles, so that priests could carry him.', -45.2, BASE, -31.4, { ...b, turn: 1 });

    // The right wing: curtains behind the windows, a shut gate, and no visitors.
    const rest = addWing(building, [16.8, 49.6, -47.6, -21.4], [BASE, 9.4, 11], { front: [21.6, 26.4, 39, 44], right: [-41, -34, -27], size: [1.8, 1, 5.4], floor: 'green', gate: [32.8, 3, 5] });
    const r = { room: rest };
    for (const x of [21.6, 26.4, 39, 44]) use('curtain', x, BASE + 0.4, -21.95, 0.9, { ...r, turn: 2 });
    box([18, 31, BASE, BASE + 0.03, -34, -24], 'red', { pattern: 'rug', ...r });
    for (const [x, z, turn] of [[24, -32.6, 0], [20, -28.4, 1], [28, -28.4, 3]]) use('sofa', x, BASE, z, 1.2, { ...r, turn });
    use('desk', 41.5, BASE, -27.4, 1.3, r);
    use('scrolls', 36, BASE, -46.97, 1.5, { ...r, rows: [[3, 4.6, 0, 0]] });
    use('papyrus', 21, BASE + 0.8, -46.95, 1.6, { ...r, rows: [[2, 5.6, 0, 0]] });
    use('column', 31, BASE, -41, 0.7, { ...r, rows: [[2, 0, 0, 12]] });
    use('falcon', 45, BASE, -40, 1.1, { ...r, turn: 3 });
    for (const x of [19.4, 34, 47]) use('tub', x, BASE, -37, 0.8, r);
    for (const x of [19.4, 34, 47]) round(x, BASE + 0.5, -37, 0.7, 1.9, 'ball', 'leaf', { pattern: 'leaves', ...r });
    for (const x of [29.2, 36.4]) use('jackal', x, BASE - 0.05, -18.6, 1.15);
    for (const x of [29.4, 31.4, 33.4, 35.4]) use('rope', x - 0.1, BASE - 0.05, -17, 1.3);
    for (const side of [-1, 1]) {
      const [x0, x1] = side > 0 ? [16.8, 49.6] : [-49.6, -16.8];
      box([x0, x1, 10.9, 11.3, -47.7, -21.3], 'marbleDark', { level: 2 });
      addCornice(building, [x0, x1, -47.6, -21.4], 11.3, 1.3);
      for (let i = 0; i < 4; i++) box([x0 + 2 + i * 8, x0 + 7 + i * 8, 12.6, 13.5, -26, -23.5], 'green', { pattern: 'leaves', level: 1 }); // a garden on the roof
      use('banner', side * 48, 3.6, -21.3, 0.62);
    }
  },
};
