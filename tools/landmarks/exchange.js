// The National Aegyptian Stock Exchange: a hall as high as a temple, where prices run around the walls on bands of light, and a golden bull at the door.
import { addFrieze } from './mall.js';

/** What runs along the bands of light. */
const TICKERS = ['', 'PEAR +5.2  AEGP +3.1  RAE -0.8  SOB +1.4', 'AMUN +0.6  2LND +1.9  GRN -1.1  GIZA +4', 'GOLD 1482 +0.3  COPPER 61 -0.2  GRAIN 12']; // at most 42 letters, which is as wide as a line of signs.js

/** @type {import('./kit.js').Source} */
export const EXCHANGE = {
  name: 'National Aegyptian Stock Exchange', area: [-42, 42, -32, 32], top: 42, reach: [55, 380], ground: 'paved',
  bodies: [[-32, 32, 22, -26, 10]],
  trees: [{ at: [17, 26.4, 0.7], plant: 'date palm', size: 0.9, mirror: true, rows: [[4, 7, 0, 0]] }],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, blurb } = building;
    box([-42, 42, 0, 0.17, -32, 32], 'paving', { pattern: 'paving', level: 2 });
    box([-36, 36, 0.1, 1.95, -28, 18], 'basalt', { pattern: 'marble', solid: true, floor: true });
    steps([-22, 22, 0.17, 1.95, 18, 22.4], 'marble');
    const base = 2;
    // --- The trading floor, in two halves so that both lamps reach everything ---
    const west = room([-24, -0.1, -20, 8], base, 17, { floor: 'floorBlue', lamp: 6.5, ceiling: 'blue' });
    const east = room([0.1, 24, -20, 8], base, 17, { floor: 'floorBlue', lamp: 6.5, ceiling: 'blue' });
    wall('z', 0.05, 1, [-20, 8, base - 0.1, 17.5], west, east, [['arch', -6, 27.6, 0.1, 14.9]], { thick: 0.1, pattern: 'plain' });
    wall('x', 8.5, 1, [-24.5, 0, base - 0.1, 19], west, -1, [['door', -3, 2, 0.1, 3.4], ['tall', -8.4, 3, 1, 9.5], ['tall', -14, 3, 1, 9.5], ['tall', -19.6, 3, 1, 9.5]]);
    wall('x', 8.5, 1, [0, 24.5, base - 0.1, 19], east, -1, [['door', 3, 2, 0.1, 3.4], ['tall', 8.4, 3, 1, 9.5], ['tall', 14, 3, 1, 9.5], ['tall', 19.6, 3, 1, 9.5]]);
    wall('x', -20.5, -1, [-24.5, 0, base - 0.1, 19], west, -1, [['tall', -18, 3, 7, 13], ['tall', -8, 3, 7, 13]]);
    wall('x', -20.5, -1, [0, 24.5, base - 0.1, 19], east, -1, [['tall', 18, 3, 7, 13], ['tall', 8, 3, 7, 13]]);
    wall('z', 24.5, 1, [-20.5, 8.5, base - 0.1, 19], east, -1);
    wall('z', -24.5, -1, [-20.5, 8.5, base - 0.1, 19], west, -1);
    for (const [hall, side] of [[west, -1], [east, 1]]) {
      const inside = { room: hall };
      const put = (/** @type {number} */ a, /** @type {number} */ b) => [Math.min(side * a, side * b), Math.max(side * a, side * b)];
      // Bands with running prices, on three walls.
      box([...put(0.3, 23.9), 11.2, 12.4, -19.95, -19.8], 'black', { pattern: 'ticker', text: TICKERS[1], ink: 'neon', ...inside });
      box([...put(23.8, 23.95), 11.2, 12.4, -19.8, 7.9], 'black', { pattern: 'ticker', text: TICKERS[2], ink: 'neon', ...inside });
      box([...put(0.3, 23.9), 12.9, 13.7, -19.95, -19.8], 'black', { pattern: 'ticker', text: TICKERS[3], ink: 'neon', ...inside });
      // The big board: companies, prices, up and down.
      box([...put(1, 22), 2.9, 10.4, -19.97, -19.9], 'dark', inside);
      for (const [i, text] of (side < 0 ? ['Aegyptopetrol +3.1', 'Pear +5.2', 'Ra Energy -0.8', 'Sobek Shipping +1.4', 'Papyrus Co -2.2'] : ['Amun Airways +0.6', 'Two Lands Ins. +1.9', 'Nile Grain -1.1', 'Giza Stone +4.0', '11-7 +7.1']).entries()) {
        box([...put(1.4, 21.6), 9 - i * 1.45, 10.2 - i * 1.45, -19.9, -19.84], 'dark', { pattern: 'sign', text, ink: text.includes('-') && !text.startsWith('11') ? 'red' : 'neon', ...inside });
      }
      // Two rings of desks with screens, where traders shout at each other.
      for (const z of [-12.5, -3]) {
        const x = side * 12;
        round(x, base, z, 3.1, 1.05, 'pole', 'wood', { pattern: 'wood', ...inside });
        round(x, base + 1.05, z, 3.3, 0.1, 'pole', 'gold', { pattern: 'metal', ...inside });
        box([x - 2.1, x + 2.1, base, base + 1, z - 2.1, z + 2.1], 'wood', { solid: true, ...inside });
        round(x, base + 1.1, z, 0.5, 3.2, 'column', 'basalt', { pattern: 'metal', ...inside });
        for (const [offX, offZ, flat] of [[1.9, 0, 0], [-1.9, 0, 0], [0, 1.9, 1], [0, -1.9, 1]]) for (const up of [1.5, 2.5]) {
          box(flat ? [x - 0.7, x + 0.7, base + up, base + up + 0.8, z + offZ - 0.05, z + offZ + 0.05] : [x + offX - 0.05, x + offX + 0.05, base + up, base + up + 0.8, z - 0.7, z + 0.7], up > 2 ? 'turquoise' : 'sky', { pattern: 'screen', extra: 9, ...inside });
        }
        round(x, base + 4.2, z, 1.5, 0.3, 'pole', 'black', { pattern: 'ticker', text: TICKERS[2], ink: 'neon', ...inside });
      }
      // Paper that nobody picks up, chairs, and a balcony with the bell that opens the day.
      for (let i = 0; i < 14; i++) box([side * (2 + ((i * 37) % 20)) - 0.12, side * (2 + ((i * 37) % 20)) + 0.12, base, base + 0.012, -17 + ((i * 53) % 23), -16.7 + ((i * 53) % 23)], 'white', inside);
      use('chair', side * 20.5, base, -14, 1.1, { rows: [[6, 0, 0, 3.4]], turn: side > 0 ? 3 : 1, ...inside });
      use('torch', side * 24, base + 4, 2, 1.5, { rows: [[3, 0, 0, -9]], turn: side > 0 ? 3 : 1, ...inside });
      box([...put(0.3, 6), base + 4.4, base + 4.7, 4.4, 8], 'marble', { pattern: 'marble', ...inside });
      box([...put(0.3, 6), base + 4.7, base + 5.7, 4.4, 4.55], 'gold', { pattern: 'net', extra: 0.4, ...inside });
    }
    round(0.9, base + 4.7, 5.8, 0.55, 0.8, 'dome', 'gold', { pattern: 'metal', room: east });
    use('bull', 0.9, base, -8, 1.25, { room: east });
    round(0.9, base - 0.01, -8, 1.9, 0.05, 'pole', 'red', { room: east });
    // --- Outside: eight columns, a gable with a bull in the sun, prices over the door ---
    box([-32, -24.4, 1.9, 19, -26, 8.5], 'marble', { pattern: 'marble', solid: true });
    box([24.4, 32, 1.9, 19, -26, 8.5], 'marble', { pattern: 'marble', solid: true });
    box([-24.5, 24.5, 1.9, 19, -26, -20.4], 'marble', { pattern: 'marble', solid: true });
    use('column', -29.4, 1.95, 15, 1.55, { rows: [[8, 8.4, 0, 0]] });
    box([-34, 34, 17.4, 23.5, -27, 17.6], 'marble', { pattern: 'marble' });
    box([-31, 31, 17.2, 17.45, 8.4, 17], 'blue', { level: 2 });
    sign([-25, 25, 21.1, 23.3, 17.55, 17.85], 'The National Aegyptian', 'basalt', { ink: 'gold' });
    sign([-25, 25, 19, 21.1, 17.55, 17.85], 'Stock Exchange', 'basalt', { ink: 'gold' });
    box([-34.1, 34.1, 17.6, 18.9, 17.56, 17.75], 'black', { pattern: 'ticker', text: TICKERS[1], ink: 'neon', level: 2 });
    for (const side of [-1, 1]) box([side * 34.05 - 0.08, side * 34.05 + 0.08, 17.6, 18.9, -26.8, 17.6], 'black', { pattern: 'ticker', text: TICKERS[2], ink: 'neon', level: 2 });
    box([-35, 35, 23.5, 24.7, -28, 18.6], 'marbleDark');
    taper([-34.6, 34.6, 24.7, 35, -27.4, 18], 34.2, 0, 'marble', { pattern: 'marble' });
    use('wings', 0, 26.2, 18.1, 3.6);
    for (const side of [-1, 1]) {
      box([side * 28.2 - 2.9, side * 28.2 + 2.9, 3, 15.5, 8.45, 8.65], 'marble', { pattern: 'glyphs', extra: 1.45, level: 2 });
      box([side * 28.2 - 3.1, side * 28.2 + 3.1, 2.8, 3, 8.4, 8.75], 'gold', { level: 1, rows: [[2, 0, 12.7, 0]] });
    }
    addFrieze(building, [-32, 32, -26, 8.5], 15.2, 16.8, 'linen', 11.55);
    use('standingKing', 25.2, 1.95, 11.6, 3.2, { mirror: 'x' });
    // --- The square, with the bull that everybody wants to touch ---
    box([-4.2, 4.2, 0.1, 1.1, 24, 30], 'basalt', { pattern: 'marble', solid: true, level: 2 });
    use('bull', 0, 1.1, 26.6, 2.3);
    blurb('The Apis bull', 5.6, 0.17, 29, {});
    use('tub', 17, 0.17, 26.4, 1.1, { mirror: 'x', rows: [[4, 7, 0, 0]] });
    use('lantern', 12.5, 0.17, 27, 1.15, { mirror: 'x', rows: [[3, 13, 0, 0]] });
    use('brazier', 20, 1.95, 16.6, 2, { mirror: 'x' });
    use('flag', 35.6, 0.17, 19, 2, { mirror: 'x' });
    use('lion', 23.6, 0.17, 20.6, 2.1, { mirror: 'x' });
  },
};
