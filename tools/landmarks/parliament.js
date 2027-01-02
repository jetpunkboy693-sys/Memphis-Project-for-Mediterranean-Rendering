// The Parliament of Aegypt: a dome over a round hall, between two wings with pylons. Nobody gets in, but the seats, the speaker's chair and the flags can be seen through the high windows.
import { addCornice, addWing, furnishOffice } from './mall.js';

const BASE = 2.6;

/** @type {import('./kit.js').Source} */
export const PARLIAMENT = {
  name: 'Parliament of Aegypt', area: [-60, 60, -36, 30], top: 48, reach: [60, 240],
  bodies: [[-17, 17, 18, -24, 5.6], [-50, -18, 14, -22, 3], [18, 50, 14, -22, 3]],
  trees: [{ at: [26, 21, 0.7], plant: 'date palm', size: 0.95, mirror: true, rows: [[4, 7, 0]] }, { at: [30, 9.4, 1], plant: 'henna', size: 0.8, mirror: true, rows: [[5, 4, 0]] }],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, plaque } = building;
    box([-60, 60, 0, 0.17, -36, 30], 'paving', { pattern: 'paving', level: 2 });
    box([-3.5, 3.5, 0.12, 0.2, 19, 30], 'floorRed', { pattern: 'tiles', level: 2 });
    box([-53, 53, 0.1, 1.3, -30, 7.4], 'marbleDark', { pattern: 'marble', solid: true, floor: true, level: 2 });
    for (const [half, z0, z1] of [[16.8, -27, 4], [19, 4, 13]]) box([-half, half, 0.1, BASE - 0.05, z0, z1], 'marble', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-15, 15, 0.17, BASE - 0.05, 13, 19], 'marble');

    // --- The chamber. Its front is mostly glass ---
    const hall = room([-16, 16, -23, 5], BASE, 16, { floor: 'floorBlue', lamp: 9, ceiling: 'sky' });
    wall('x', 5.6, 1, [-16.6, 16.6, BASE - 0.1, 18], hall, -1, [['gate', 0, 3.6, 0.1, 6.4], ['tall', -5.2, 3, 1.1, 10.6], ['tall', 5.2, 3, 1.1, 10.6], ['tall', -11, 3, 1.1, 10.6], ['tall', 11, 3, 1.1, 10.6]], { thick: 0.6 });
    wall('x', -23.6, -1, [-16.6, 16.6, BASE - 0.1, 18], hall, -1, [], { thick: 0.6 });
    for (const side of [-1, 1]) wall('z', side * 16.6, side, [-23.6, 5.6, BASE - 0.1, 18], hall, -1, [], { thick: 0.6 });
    const inside = { room: hall };
    // Three rising half circles, open towards the speaker. Every step, desk and bench is a piece of the same ring, just as long as its share of it, so they meet without gaps.
    for (const [ring, count] of [9, 10, 18].entries()) {
      const radius = 5.4 + ring * 2.9;
      const low = BASE + ring * 0.45;
      const step = Math.PI / count;
      /** Half the length of a piece that lies at a distance from the middle. @param {number} away */
      const halfAt = (away) => away * Math.tan(step / 2);
      for (let i = 0; i < count; i++) {
        const angle = (i + 0.5) * step - Math.PI / 2;
        const yaw = (angle * 180) / Math.PI + 180;
        /** A piece of the ring. from, to: its distance from the middle. @param {number} from @param {number} to @param {number} y0 @param {number} y1 @param {import('./kit.js').Color} color @param {import('./kit.js').Options} options @param {number} [share] of its length */
        const piece = (from, to, y0, y1, color, options, share = 1) => {
          const away = (from + to) / 2;
          const [x, z, half] = [Math.sin(angle) * away, -12 + Math.cos(angle) * away, halfAt(share < 1 ? away : to) * share];
          box([x - half, x + half, y0, y1, z - (to - from) / 2, z + (to - from) / 2], color, { ...options, ...inside, yaw });
        };
        if (ring) piece(radius - 1.35, radius + 1.55, BASE, low, 'marbleDark', {});
        piece(radius - 1.1, radius - 0.84, low, low + 0.86, 'wood', { pattern: 'wood' });
        piece(radius - 1.16, radius - 0.66, low + 0.86, low + 0.92, 'bronze', { pattern: 'wood' });
        piece(radius - 1, radius - 0.76, low + 0.92, low + 0.94, 'linen', { pattern: 'reed' }, 0.28);
        piece(radius - 0.1, radius + 0.5, low + 0.4, low + 0.54, 'red', { pattern: 'cloth', extra: 9 }, 0.9);
        piece(radius + 0.5, radius + 0.6, low + 0.3, low + 1.15, 'red', { pattern: 'cloth', extra: 9 }, 0.9);
        piece(radius, radius + 0.4, low, low + 0.4, 'wood', { pattern: 'wood' }, 0.8);
      }
    }
    box([-5, 5, BASE, BASE + 0.9, -22.8, -17.4], 'marble', { pattern: 'marble', ...inside });
    box([-2, 2, BASE + 0.9, BASE + 2.1, -18.4, -17.8], 'wood', { pattern: 'wood', ...inside });
    box([-1.8, 1.8, BASE + 1.1, BASE + 1.9, -17.8, -17.72], 'gold', { pattern: 'glyphs', extra: 10.8, ...inside });
    box([-0.9, 0.9, BASE + 1.4, BASE + 4.6, -20.6, -20.2], 'red', { pattern: 'cloth', extra: 9, ...inside });
    box([-1, 1, BASE + 4.6, BASE + 4.9, -20.7, -20.1], 'gold', { pattern: 'metal', ...inside });
    use('wings', 0, 11.4, -22.3, 1.6, inside);
    box([-15.9, 15.9, 8, 10, -23, -22.9], 'marble', { pattern: 'glyphs', extra: 11.6, ...inside });
    for (const x of [7.5, 10.5]) use('banner', x, BASE + 1, -22.95, 0.45, { ...inside, mirror: 'x' });
    use('column', 14.6, BASE, -21.4, 1.3, { ...inside, mirror: 'x', rows: [[4, 0, 0, 7.4]] });

    // --- The front: eight columns, a painted cornice, and the dome on a ring of small columns ---
    use('column', -15.4, BASE - 0.05, 10.6, 1.36, { rows: [[4, 3.7, 0, 0]], mirror: 'x' });
    box([-17.6, 17.6, 16.1, 20.2, 4, 12.4], 'marble', { pattern: 'marble', level: 2 });
    sign([-13, 13, 17, 19.4, 12.36, 12.58], 'Parliament of Aegypt', 'blue', { ink: 'gold' });
    addCornice(building, [-17.6, 17.6, -23.6, 12.4], 20.2, 1.6);
    box([-17, 17, 18, 20.2, -23.6, 4], 'marble', { pattern: 'marble', level: 2 });
    round(0, 21.8, -8, 15, 2.2, 'pole', 'marbleDark', { pattern: 'marble', level: 2 });
    round(0, 24, -8, 11.6, 6.4, 'pole', 'sky', { pattern: 'window', extra: 0.4, level: 2 });
    for (let i = 0; i < 16; i++) use('column', Math.sin((i / 8) * Math.PI) * 12.7, 24, -8 + Math.cos((i / 8) * Math.PI) * 12.7, 0.62);
    round(0, 30.2, -8, 14, 1, 'pole', 'marble', { pattern: 'marble', level: 2 });
    round(0, 31.2, -8, 13.2, 0.9, 'pole', 'blue', { level: 2 });
    round(0, 32, -8, 12.6, 10, 'dome', 'gold', { pattern: 'metal', level: 2 });
    round(0, 41.5, -8, 2, 2.6, 'pole', 'marble', { level: 2 });
    use('falcon', 0, 44, -8, 1.5);

    // --- Wings: lit windows between flat pillars, and a pylon at each end ---
    for (const side of [-1, 1]) {
      const [x0, x1] = side > 0 ? [17, 40] : [-40, -17];
      const wing = addWing(building, [x0, x1, -21, 2.4], [1.5, 10.5, 14], { front: [0, 1, 2, 3].map((i) => side * (21.6 + i * 5.1)), size: [2, 1.9, 7.6], floor: 'floorRed' });
      furnishOffice(building, wing, 1.5, [x0 + 0.7, x1 - 0.7, -20.4, 1.8], 1.1, side < 0 ? 'maps' : 'council');
      box([x0, x1, 13.6, 14, -21, 2.4], 'marbleDark', { level: 2 });
      addCornice(building, [x0, x1, -21, 2.4], 14, 1.2);
      for (let i = 0; i < 5; i++) box([side * (19.1 + i * 5.1) - 0.45, side * (19.1 + i * 5.1) + 0.45, 1.3, 13.6, 2.4, 2.75], 'marbleDark', { pattern: 'marble', level: 1 });
      taper([side * 46 - 6, side * 46 + 6, 1.2, 24, -14, 5], 1.5, 1.4, 'marble', { pattern: 'marble', solid: true, level: 2 });
      addCornice(building, [side * 45 - 5.1, side * 45 + 5.1, -12.7, 3.7], 24, 1.4);
      for (const y of [9, 12.4, 15.8]) taper([side * 45 - 5.4 + y * 0.03, side * 45 + 5.4 - y * 0.03, y, y + 2.9, 3, 4.95 - y * 0.055], 0.1, 0.16, 'marble', { pattern: 'glyphs', extra: 2.8, level: 1 });
      use('seatedKing', side * 45, 1.3, 7.4, 1.25);
      use('flag', side * 39.8, 1.3, 5.4, 1.9);
      use('flag', side * 50.4, 1.3, 5.4, 1.9);
      box([side * 38 - 9.8, side * 38 + 9.8, 0.1, 0.95, 8.4, 10.6], 'marbleDark', { pattern: 'marble', level: 1, solid: true });
      box([side * 38 - 9.6, side * 38 + 9.6, 0.2, 1.02, 8.6, 10.4], 'earth', { pattern: 'earth', level: 1 });
    }
    for (const x of [26, 33, 40, 47]) use('tub', x, 0.15, 21, 1.1, { mirror: 'x' });
    for (const x of [8, 22.5, 29.5, 36.5]) use('lantern', x, 0.15, 22, 1.15, { mirror: 'x' });
    use('sphinx', 10.5, 0.15, 24.4, 0.8, { mirror: 'x' });
    plaque('Parliament of Aegypt|Three hundred seats for the two lands: those of the Delta on the left, those of the Valley on the right. The doors are shut while the house sits, but its windows are high, so that everybody can look in.', 5.2, BASE - 0.05, 8, {});
  },
};
