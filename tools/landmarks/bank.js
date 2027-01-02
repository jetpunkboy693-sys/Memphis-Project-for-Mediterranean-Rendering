// The National Bank of Aegypt: a strongbox of granite and gold. Everybody can walk into the hall with the counters, but the vault behind them only shows through a grille.
import { addCornice, addFrieze } from './mall.js';

const BASE = 2;

/** @type {import('./kit.js').Source} */
export const BANK = {
  name: 'National Bank of Aegypt', area: [-36, 36, -34, 28], top: 28, reach: [60, 240],
  bodies: [[-21, 21, 15, -26, 4]],
  trees: [{ at: [17, 19, 0.7], plant: 'date palm', size: 0.95, mirror: true, rows: [[3, 7, 0]] }, { at: [27, -20, 0.2], plant: 'sycamore fig', size: 0.8, mirror: true, rows: [[3, 0, 12]] }],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, plaque, spot } = building;
    box([-36, 36, 0, 0.17, -34, 28], 'paving', { pattern: 'paving', level: 2 });
    box([-26, 26, 0.1, BASE - 0.05, -29, 9], 'basalt', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-10, 10, 0.17, BASE - 0.05, 9, 13.4], 'marble');
    const stone = /** @type {const} */ ({ thick: 0.6, color: 'marble', pattern: 'marble' });
    const hall = room([-20, 20, -12, 3], BASE, 13.4, { floor: 'marbleDark', pattern: 'marble', lamp: 6.4, ceiling: 'blue' });
    const vault = room([-20, 20, -25, -12.6], BASE, 9, { floor: 'basalt', pattern: 'marble', lamp: 4.2, ceiling: 'dark' });
    const low = BASE - 0.1;
    wall('x', 3.6, 1, [-20.6, 20.6, low, 15], hall, -1, [['doors', 0, 3.6, 0.1, 5.6], ['tall', -8, 2.6, 1.4, 8.6], ['tall', 8, 2.6, 1.4, 8.6], ['tall', -15, 2.6, 1.4, 8.6], ['tall', 15, 2.6, 1.4, 8.6]], stone);
    wall('x', -12, 1, [-20.6, 20.6, low, 15], vault, hall, [['tall', -9.6, 7, 1.2, 4.6], ['tall', 9.6, 7, 1.2, 4.6]], stone);
    wall('x', -25.6, -1, [-20.6, 20.6, low, 15], vault, -1, [], stone);
    for (const side of [-1, 1]) {
      wall('z', side * 20.6, side, [-12.6, 3.6, low, 15], hall, -1, [['tall', -4.5, 2.6, 1.4, 8.6]], stone);
      wall('z', side * 20.6, side, [-25.6, -12.6, low, 15], vault, -1, [], stone);
    }
    // --- Outside: walls that lean like those of a fortress, six columns of granite, and a pyramid of gold on the roof ---
    for (const side of [-1, 1]) {
      taper([side * 22.6 - 2.4, side * 22.6 + 2.4, 0.1, 17.4, 1.4, 6.6], 0.7, 0.7, 'marble', { pattern: 'marble', solid: true, level: 2 });
      box([side * 22.6 - 2, side * 22.6 + 2, 17.4, 18, 1.8, 6.2], 'gold', { level: 2 });
      use('falcon', side * 22.6, 18, 4, 1.2);
      box([side * 22.6 - 1.3, side * 22.6 + 1.3, 3, 13, 5.7, 6.4], 'rose', { pattern: 'glyphs', extra: 1.3, level: 1 });
      use('jackal', side * 13.2, 0.15, 12, 1.9);
      for (let i = 0; i < 4; i++) { // false doors along the sides
        box([side * 20.6 - 0.16, side * 20.6 + 0.16, 3, 10.4, -23.6 + i * 3.6, -21.4 + i * 3.6], 'rose', { pattern: 'marble', level: 1 });
        box([side * 20.6 - 0.24, side * 20.6 + 0.24, 3, 9.4, -23.1 + i * 3.6, -21.9 + i * 3.6], 'marbleDark', { pattern: 'glyphs', extra: 1.1, level: 1 });
      }
    }
    use('column', 4, BASE - 0.05, 6.8, 1.24, { rows: [[3, 5.1, 0, 0]], mirror: 'x' });
    box([-19.4, 19.4, 14.3, 17.4, 2.6, 8.4], 'marble', { pattern: 'marble', level: 2 });
    sign([-15, 15, 14.9, 16.9, 8.36, 8.56], 'National Bank of Aegypt', 'night', { ink: 'gold' });
    box([-20.8, 20.8, 14.9, 15.4, -25.8, 3.8], 'marbleDark', { level: 2 });
    addFrieze(building, [-20.6, 20.6, -25.6, 3.6], 12, 13.6, 'linen', 11.5);
    addCornice(building, [-19.4, 19.4, -25.6, 8.4], 17.4, 1.4);
    box([-19, 19, 15.4, 17.4, -25.4, 3], 'marble', { pattern: 'marble', level: 2 });
    taper([-9, 9, 18.8, 27, -18, 0], 9, 9, 'gold', { pattern: 'metal', level: 2 });
    for (const x of [17, 24, 31]) use('tub', x, 0.15, 19, 1.1, { mirror: 'x' });
    for (const x of [7, 20.5, 27.5]) use('lantern', x, 0.15, 19, 1.15, { mirror: 'x' });

    // --- The hall: marble counters with brass grilles, ropes, and a board with the price of grain and gold ---
    const h = { room: hall };
    box([-1.6, 1.6, BASE, BASE + 0.03, -8, 3], 'green', { pattern: 'rug', ...h });
    for (const side of [-1, 1]) {
      box([side * 9.6 - 6, side * 9.6 + 6, BASE, BASE + 1.15, -9.4, -8.4], 'rose', { pattern: 'marble', solid: true, ...h });
      box([side * 9.6 - 6.1, side * 9.6 + 6.1, BASE + 1.15, BASE + 1.25, -9.6, -8.2], 'marble', { ...h });
      for (let i = 0; i < 4; i++) {
        const x = side * 9.6 - 4.5 + i * 3;
        box([x - 1.25, x + 1.25, BASE + 1.75, BASE + 2.8, -8.95, -8.9], 'gold', { pattern: 'net', extra: 0.14, ...h });
        box([x - 1.35, x - 1.25, BASE + 1.25, BASE + 3, -9, -8.85], 'gold', { pattern: 'metal', rows: [[2, 2.6, 0, 0]], ...h });
        box([x - 1.35, x + 1.35, BASE + 2.8, BASE + 3, -9, -8.85], 'gold', { pattern: 'metal', ...h });
        sign([x - 0.5, x + 0.5, BASE + 3.05, BASE + 3.4, -8.94, -8.88], String(side < 0 ? i + 1 : i + 5), 'night', { ink: 'gold', ...h });
        box([x - 0.3, x + 0.3, BASE + 1.25, BASE + 1.4, -9.4, -9.1], 'linen', { pattern: 'reed', ...h });
      }
      for (let i = 0; i < 4; i++) use('rope', side * 9.6 - 3.9 + i * 1.95, BASE, -5.6, 1.3, h);
      use('standingKing', side * 18, BASE, -9.6, 1.1, { ...h });
      use('bench', side * 17.6, BASE, 1.4, 1.1, { ...h, turn: 2 });
      use('column', side * 4, BASE, -10.4, 1.14, { ...h });
      // A desk to write at.
      box([side * 9 - 1.4, side * 9 + 1.4, BASE + 0.95, BASE + 1.05, -2, -1], 'wood', { pattern: 'wood', solid: true, ...h });
      box([side * 9 - 1.1, side * 9 + 1.1, BASE, BASE + 0.95, -1.7, -1.3], 'rose', { pattern: 'marble', ...h });
      round(side * 9, BASE + 1.05, -1.5, 0.12, 0.34, 'lampshade', 'green', h);
    }
    box([-3, 3, BASE, BASE + 1.1, -11.9, -11.2], 'rose', { pattern: 'marble', solid: true, ...h });
    // The door of the vault: a wheel of steel, three metres wide.
    box([-2.6, 2.6, BASE + 1.1, BASE + 7, -12, -11.86], 'basalt', { pattern: 'metal', ...h });
    for (let i = 0; i < 12; i++) box([-0.16 + Math.sin((i / 6) * Math.PI) * 2.02, 0.16 + Math.sin((i / 6) * Math.PI) * 2.02, BASE + 3.84 + Math.cos((i / 6) * Math.PI) * 2.02, BASE + 4.16 + Math.cos((i / 6) * Math.PI) * 2.02, -11.9, -11.6], 'gold', { pattern: 'metal', ...h });
    for (const [half, z, color] of /** @type {[number, number, import('./kit.js').Color][]} */ ([[1.75, -11.7, 'steel'], [1.3, -11.6, 'grey'], [0.5, -11.45, 'gold']])) {
      box([-half, half, BASE + 4 - half * 0.6, BASE + 4 + half * 0.6, -11.9, z], color, { pattern: 'metal', ...h });
      box([-half * 0.6, half * 0.6, BASE + 4 - half, BASE + 4 + half, -11.9, z], color, { pattern: 'metal', ...h });
    }
    box([-1, 1, BASE + 3.93, BASE + 4.07, -11.5, -11.38], 'gold', { pattern: 'metal', ...h });
    box([-0.07, 0.07, BASE + 3, BASE + 5, -11.5, -11.38], 'gold', { pattern: 'metal', ...h });
    spot('locked', 0, BASE + 1.4, -11);
    for (const side of [-1, 1]) box([side * 11 - 7, side * 11 + 7, 9.4, 10.2, -12, -11.88], 'black', { pattern: 'ticker', text: side < 0 ? 'GRAIN +2.1  BARLY -0.4  GOLD +1.8' : 'PAPYRUS +0.6  NATRON -1.2  LINEN +3.0', ink: 'gold', ...h });
    for (const x of [-15, -5, 5, 15]) box([x - 0.3, x + 0.3, 12.9, 13.4, -12, 3], 'gold', h);
    box([-19.9, 19.9, 10.8, 12.4, -11.98, -11.88], 'linen', { pattern: 'glyphs', extra: 11.5, ...h });
    plaque('The first bank|Farmers brought their grain to the storehouse of the temple and got a receipt. Soon people paid with the receipts, and the grain stayed where it was. This house still keeps one sack of it.', 4.6, BASE, -1.6, h);

    // --- The vault: shelves of gold behind the grille ---
    const v = { room: vault };
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
        const [x, z] = [side * 9.6 - 4.6 + i * 3.1, -23.6 + row * 3];
        box([x - 1.1, x + 1.1, BASE, BASE + 0.16, z - 0.6, z + 0.6], 'wood', { pattern: 'wood', ...v });
        for (let step = 0; step < 4 - (i + row) % 2; step++) {
          const count = 4 - step;
          taper([x - count * 0.25, x - count * 0.25 + 0.44, BASE + 0.16 + step * 0.22, BASE + 0.36 + step * 0.22, z - 0.5, z + 0.5], 0.05, 0.05, 'gold', { pattern: 'metal', rows: [[count, 0.5, 0, 0]], ...v });
        }
      }
      for (let i = 0; i < 9; i++) box([side * 9.6 - 3.3 + i * 0.82, side * 9.6 - 3.24 + i * 0.82, BASE + 1.1, BASE + 4.5, -12.5, -12.44], 'steel', { pattern: 'metal', ...v });
    }
    box([-19.9, 19.9, BASE, 8.6, -24.98, -24.9], 'steel', { pattern: 'metal', ...v });
    for (let i = 0; i < 14; i++) box([-18.6 + i * 2.8, -16.4 + i * 2.8, BASE + 0.4, BASE + 1.5, -24.92, -24.84], 'grey', { pattern: 'metal', rows: [[5, 0, 1.25, 0]], ...v });
  },
};
