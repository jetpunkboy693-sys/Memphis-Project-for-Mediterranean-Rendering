// The Stock Exchange of Aegypt: a temple of glass and red granite. Behind a front of high windows lies one big trading floor: three rings where brokers stand, a wall of prices, and a golden bell on a balcony.
// Two bulls of Apis, the holy bull of Memphis, stand before the stairs: prices should go where their horns point.
import { addCornice, addWing, furnishOffice } from './mall.js';

const BASE = 2.2;

/** @type {import('./kit.js').Source} */
export const EXCHANGE = {
  name: 'Stock Exchange of Aegypt', area: [-36, 36, -34, 28], top: 27, reach: [60, 240],
  bodies: [[-20, 20, 15, -27, 3], [-32, -20.6, 9.5, -24, 0], [20.6, 32, 9.5, -24, 0]],
  trees: [{ at: [21, 22.5, 0.7], plant: 'date palm', size: 0.95, mirror: true, rows: [[3, 6, 0]] }, { at: [34.3, -28, 0.2], plant: 'sycamore fig', size: 0.7, mirror: true, rows: [[3, 0, 11]] }],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, plaque } = building;
    box([-36, 36, 0, 0.17, -34, 28], 'paving', { pattern: 'paving', level: 2 });
    box([-3, 3, 0.12, 0.2, 14.4, 28], 'floorRed', { pattern: 'tiles', level: 2 });
    box([-33, 33, 0.1, 1.2, -29, 9.4], 'granite', { pattern: 'marble', solid: true, floor: true, level: 2 });
    box([-32.4, 32.4, 0.1, BASE - 0.05, -28.4, 8.4], 'marble', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-15, 15, 0.17, BASE - 0.05, 8.4, 14.2], 'marble');
    for (const x of [-5, 5]) for (let i = 0; i < 4; i++) round(x, 0.2 + (3 - i) * 0.5, 8.9 + i * 1.5, 0.05, 1, 'pole', 'gold', { pattern: 'metal' });

    // --- Outside: eight square pillars of granite, high windows between them, and prices that run along the whole front ---
    const stone = /** @type {const} */ ({ thick: 0.6, color: 'marble', pattern: 'marble' });
    const floor = room([-19.4, 19.4, -26.4, 3.4], BASE, 15, { floor: 'marbleDark', pattern: 'marble', lamp: 9.4, ceiling: 'night' });
    const low = BASE - 0.1;
    wall('x', 4, 1, [-20, 20, low, 17], floor, -1, [['doors', 0, 4, 0.1, 7.1], ['tall', -6.1, 3.6, 1.1, 10.6], ['tall', 6.1, 3.6, 1.1, 10.6], ['tall', -11.5, 3.6, 1.1, 10.6], ['tall', 11.5, 3.6, 1.1, 10.6], ['tall', -16.9, 3.6, 1.1, 10.6], ['tall', 16.9, 3.6, 1.1, 10.6]], stone);
    wall('x', -27, -1, [-20, 20, low, 17], floor, -1, [], stone);
    for (const side of [-1, 1]) {
      wall('z', side * 20, side, [-27, 4, low, 17], floor, -1, [['tall', -4, 3, 9, 12], ['tall', -10, 3, 9, 12], ['tall', -16, 3, 9, 12], ['tall', -22, 3, 9, 12]], stone);
      for (const x of [3.3, 8.8, 14.2, 19.4]) {
        box([side * x - 0.8, side * x + 0.8, BASE - 0.05, BASE + 0.5, 5.2, 6.8], 'basalt', { level: 1, solid: true });
        taper([side * x - 0.7, side * x + 0.7, BASE + 0.5, 13.2, 5.3, 6.7], 0.1, 0.1, 'granite', { pattern: 'marble', level: 2, solid: true });
        box([side * x - 0.85, side * x + 0.85, 13.2, 13.9, 5.15, 6.85], 'gold', { level: 1 });
        box([side * x - 0.36, side * x + 0.36, 4, 12.4, 6.6, 6.68], 'rose', { pattern: 'glyphs', extra: 0.72, level: 1 });
      }
      use('apisBull', side * 18.2, 1.5, 19, 1.35);
      box([side * 18.2 - 1.7, side * 18.2 + 1.7, 0.1, 1.2, 16, 22], 'granite', { pattern: 'marble', solid: true, level: 2 });
      box([side * 18.2 - 1.85, side * 18.2 + 1.85, 1.2, 1.5, 15.85, 22.15], 'gold', { level: 1, solid: true });
      box([side * 18.2 - 1.3, side * 18.2 + 1.3, 0.35, 1, 22, 22.06], 'granite', { pattern: 'glyphs', extra: 0.62, level: 1 });
      use('flag', side * 12, 0.15, 24, 1.1);
      for (const x of [7.5, 26.5, 32]) use('lantern', side * x, 0.15, 25, 1.15);
      for (const x of [21, 27, 33]) use('tub', side * x, 0.15, 22.5, 1.1);
      for (const x of [24, 30]) use('bench', side * x, 0.15, 22.5, 1.1);
      // Offices: lower and plain, with their blinds half down. In the left one people count, in the right one they meet.
      const [x0, x1] = side > 0 ? [20.6, 32] : [-32, -20.6];
      const wing = addWing(building, [x0, x1, -24, 0], [2.3, 7.6, 9.5], { front: [side * 24, side * 28.6], [side > 0 ? 'right' : 'left']: [-20, -14.5, -9, -3.5], size: [1.8, 1.1, 4], floor: side > 0 ? 'floorRed' : 'green', color: 'redstone' });
      furnishOffice(building, wing, 2.3, [x0 + 0.7, x1 - 0.7, -23.4, -0.6], 1, side > 0 ? 'council' : 'desks');
      box([x0, x1, 9.1, 9.5, -24, 0], 'marbleDark', { level: 2 });
      addCornice(building, [x0, x1, -24, 0], 9.5, 0.9);
    }
    box([-20.6, 20.6, 13.9, 15.1, 3.6, 7.2], 'marbleDark', { pattern: 'marble', level: 2 });
    box([-20.3, 20.3, 14.05, 14.95, 7.16, 7.3], 'black', { pattern: 'ticker', text: 'PTAH +3.1 NILE -0.8 GOLD +1.8 LINEN +0.4', ink: 'gold', level: 2 });
    box([-20.4, 20.4, 15.1, 18.1, -27.3, 6.8], 'marble', { pattern: 'marble', level: 2 });
    sign([-14, 14, 15.5, 17.6, 6.76, 6.94], 'Stock Exchange of Aegypt', 'night', { ink: 'gold' });
    addCornice(building, [-20.4, 20.4, -27.3, 6.8], 18.1, 1.4);
    // The roof: three steps of green copper around a skylight, and the sun on its front edge.
    for (const [i, half] of [15, 12, 9].entries()) taper([-half, half, 19.5 + i * 1.3, 20.8 + i * 1.3, -10 - half * 0.72, -10 + half * 0.72], 0.5, 0.5, 'turquoise', { pattern: 'plain', level: 2 });
    taper([-6, 6, 23.4, 26, -14.4, -5.6], 3, 2.2, 'glass', { pattern: 'window', extra: 0.3, level: 2 });
    use('wings', 0, 19.9, 6.9, 1.5);

    // --- The trading floor ---
    const f = { room: floor };
    box([-2.2, 2.2, BASE, BASE + 0.03, -3.4, 3.4], 'green', { pattern: 'rug', ...f });
    /** A ring of counters with screens above it, held by a pillar in its middle. Whoever trades there knows it by its name. @param {number} x @param {number} z @param {string} text @param {import('./kit.js').Color} color */
    const addRing = (x, z, text, color) => {
      round(x, BASE, z, 2.3, 1.02, 'pole', 'wood', { pattern: 'wood', solid: true, ...f });
      round(x, BASE + 1.02, z, 2.45, 0.1, 'pole', 'gold', { pattern: 'metal', ...f });
      round(x, BASE + 1.12, z, 1.9, 0.02, 'pole', 'green', f);
      box([x - 0.3, x + 0.3, BASE + 1.1, BASE + 5.4, z - 0.3, z + 0.3], 'basalt', { pattern: 'marble', ...f });
      for (const turn of [0, 1]) for (const side of [-1, 1]) {
        const [halfX, halfZ] = turn ? [0.06, 0.95] : [0.95, 0.06];
        const [atX, atZ] = turn ? [x + side * 1.15, z] : [x, z + side * 1.15];
        box([atX - halfX, atX + halfX, BASE + 2.7, BASE + 3.8, atZ - halfZ, atZ + halfZ], 'night', f);
        for (let row = 0; row < 4; row++) box([atX - halfX * (turn ? 1.5 : 0.85), atX + halfX * (turn ? 1.5 : 0.85), BASE + 2.84 + row * 0.24, BASE + 2.94 + row * 0.24, atZ - halfZ * (turn ? 0.85 : 1.5), atZ + halfZ * (turn ? 0.85 : 1.5)], row % 2 ? 'mint' : 'yellow', { pattern: 'glow', extra: 1, ...f });
      }
      box([x - 1.3, x + 1.3, BASE + 3.9, BASE + 4.05, z - 1.3, z + 1.3], color, f);
      sign([x - 1.5, x + 1.5, BASE + 4.15, BASE + 4.95, z + 0.5, z + 0.6], text, color, { ink: 'cream', ...f });
      for (let i = 0; i < 6; i++) box([x - 1.5 + ((i * 7) % 5) * 0.62, x - 1.22 + ((i * 7) % 5) * 0.62, BASE + 1.14, BASE + 1.155, z + (i % 2 ? 0.9 : -1.3) + (i % 3) * 0.16, z + (i % 2 ? 1.24 : -0.96) + (i % 3) * 0.16], 'linen', { pattern: 'reed', ...f });
    };
    addRing(-9.5, -6.5, 'Grain', 'bronze');
    addRing(9.5, -6.5, 'Gold', 'blue');
    addRing(0, -12.5, 'Papyrus', 'red');
    // Papers that nobody had time to pick up.
    for (let i = 0; i < 26; i++) box([-15.5 + ((i * 137) % 31), -15.24 + ((i * 137) % 31), BASE + 0.005, BASE + 0.012, -19 + ((i * 89) % 19), -18.66 + ((i * 89) % 19)], i % 3 ? 'white' : 'yellow', f);
    // The wall of prices: what it is, what it costs, and in green or red whether that is good news.
    box([-13.6, 13.6, BASE + 5.2, BASE + 11.9, -26.4, -26.3], 'night', f);
    for (const [side, names] of /** @type {[number, [string, string][]][]} */ ([[-1, [['GRAIN', '212 +3'], ['BARLEY', '148 -1'], ['LINEN', '305 +4'], ['BEER', '64 +2']]], [1, [['GOLD', '980 +18'], ['NATRON', '71 -2'], ['CEDAR', '440 +7'], ['INCENSE', '615 +9']]]])) {
      names.forEach(([name, price], row) => {
        const y = BASE + 10.2 - row * 1.15;
        sign([side * 7 - 6, side * 7 + 0.4, y, y + 0.9, -26.3, -26.24], name, 'night', { ink: 'gold', ...f });
        sign([side * 7 + 0.7, side * 7 + 6, y, y + 0.9, -26.3, -26.24], price, 'night', { ink: price.includes('-') ? 'red' : 'neon', ...f });
      });
    }
    box([-13.6, 13.6, BASE + 5.35, BASE + 6.3, -26.3, -26.2], 'black', { pattern: 'ticker', text: 'PTAH +3.1 NILE -0.8 GOLD +1.8 LINEN +0.4', ink: 'neon', ...f });
    // The balcony with the bell, which opens and closes every day of trade.
    box([-4.4, 4.4, BASE, BASE + 3.1, -26.3, -22.6], 'marble', { pattern: 'marble', solid: true, ...f });
    box([-4.6, 4.6, BASE + 3.1, BASE + 3.3, -26.3, -22.4], 'gold', { pattern: 'metal', ...f });
    for (let i = 0; i < 9; i++) round(-4.3 + i * 1.075, BASE + 3.3, -22.6, 0.05, 0.9, 'pole', 'gold', { pattern: 'metal', ...f });
    box([-4.4, 4.4, BASE + 4.15, BASE + 4.25, -22.66, -22.54], 'gold', { pattern: 'metal', ...f });
    for (const x of [-0.62, 0.62]) box([x - 0.06, x + 0.06, BASE + 3.3, BASE + 4.9, -24.3, -24.1], 'wood', { pattern: 'wood', ...f });
    box([-0.75, 0.75, BASE + 4.9, BASE + 5.05, -24.35, -24.05], 'wood', { pattern: 'wood', ...f });
    round(0, BASE + 4.1, -24.2, 0.42, 0.72, 'dome', 'gold', { pattern: 'metal', ...f });
    box([-3.4, 3.4, BASE + 0.8, BASE + 2.5, -22.6, -22.52], 'rose', { pattern: 'glyphs', extra: 0.85, ...f });
    for (const side of [-1, 1]) {
      // Booths for telephones and orders along both walls, columns between them, and benches for those who only watch.
      for (let i = 0; i < 5; i++) {
        const z = -24.4 + i * 4.3;
        use('desk', side * 17.2, BASE, z, 1.05, { ...f, turn: side > 0 ? 3 : 1 });
        box([side * 19.3 - 0.06, side * 19.3 + 0.06, BASE + 1.5, BASE + 2.6, z - 0.9, z + 0.9], 'night', f);
        for (let row = 0; row < 3; row++) box([side * 19.22 - 0.04, side * 19.22 + 0.04, BASE + 1.66 + row * 0.3, BASE + 1.78 + row * 0.3, z - 0.75, z + 0.75 - ((i + row) % 3) * 0.35], row === 1 ? 'yellow' : 'mint', { pattern: 'glow', extra: 1, ...f });
      }
      use('column', side * 14.6, BASE, -20.6, 1.27, f);
      use('column', side * 14.6, BASE, 0, 1.27, f);
      use('rope', side * 4.4 - (side < 0 ? 1.65 : 0), BASE, 0.4, 1.1, f);
      use('bench', side * 9.4, BASE, 2, 1.1, { ...f, turn: 2 });
      box([side * 19.34 - 0.06, side * 19.34 + 0.06, 9.4, 10.6, -26, 3], 'linen', { pattern: 'glyphs', extra: 11.1, ...f });
      use('banner', side * 16.6, BASE + 1.2, -25.96, 0.82, f);
    }
    for (const x of [-13, -6.5, 6.5, 13]) box([x - 0.3, x + 0.3, 14.5, 15, -26.4, 3.4], 'gold', f);
    plaque('The bell of the exchange|Whoever rings it opens the day of trade. It was cast from the bronze of old ploughs, so that nobody forgets what all prices here begin with: a field, a flood and a harvest.', 6, BASE, -19.4, f);
    plaque('Apis|The holy bull of Memphis lived like a prince, with a court and a mother of his own. Traders touch his nose before a big day. He has not been wrong more often than they have.', 13.8, 0.15, 21.5, {});
  },
};
