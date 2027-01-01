// The National Bank of Aegypt. Everybody may enter the front hall; behind the counter there are bars, and behind the bars there is gold.
/** @type {import('./kit.js').Source} */
export const BANK = {
  name: 'National Bank of Aegypt', area: [-26, 26, -20, 20], top: 27, reach: [45, 300], ground: 'paved',
  bodies: [[-21, 21, 11, -16, 8.5], [-12, 12, 16, -14, 6]],
  build({ box, taper, round, oval, steps, sign, use, room, wall }) {
    box([-26, 26, 0, 0.15, -20, 20], 'paving', { pattern: 'paving' });
    box([-23, 23, 0.1, 1.05, -17.5, 13], 'basalt', { pattern: 'marble', solid: true, floor: true });
    steps([-8, 8, 0.15, 1.05, 13, 15.6], 'marble');
    // --- Two rooms: the hall, and the vault behind the bars ---
    const hall = room([-14, 14, -5, 8], 1.1, 9.6, { floor: 'floorBlue', lamp: 4.8 });
    const vault = room([-9, 9, -14.5, -5.5], 1.1, 7.6, { floor: 'basalt', lamp: 4.2, ceiling: 'basalt' });
    wall('x', 8.5, 1, [-14.5, 14.5, 1, 11], hall, -1, [['door', 0, 1.9, 0.1, 3.1], ['tall', -9.8, 2.6, 1.1, 6.6], ['tall', -5, 2.6, 1.1, 6.6], ['tall', 5, 2.6, 1.1, 6.6], ['tall', 9.8, 2.6, 1.1, 6.6]]);
    wall('z', 14.5, 1, [-5.5, 8.5, 1, 11], hall, -1);
    wall('z', -14.5, -1, [-5.5, 8.5, 1, 11], hall, -1);
    wall('x', -5, 1, [-14.5, 14.5, 1, 11], vault, hall, [['arch', 0, 9, 0.1, 5.4]], { thick: 0.5 });
    wall('x', -15, -1, [-9.5, 9.5, 1, 11], vault, -1);
    wall('z', 9.5, 1, [-15, -5.5, 1, 11], vault, -1);
    wall('z', -9.5, -1, [-15, -5.5, 1, 11], vault, -1);
    // --- The hall ---
    const inside = { room: hall };
    box([-13.9, 13.9, 1.1, 2.15, -1.2, -0.4], 'marble', { pattern: 'marble', solid: true, ...inside }); // the counter, from wall to wall
    box([-14, 14, 2.15, 2.25, -1.35, -0.25], 'wood', { pattern: 'wood', ...inside });
    box([-14, 14, 1.35, 1.75, -0.4, -0.36], 'blue', { pattern: 'bands', ...inside });
    box([-13.9, 13.9, 3.55, 3.7, -0.85, -0.75], 'gold', { pattern: 'metal', ...inside });
    box([-13.7, -13.66, 2.25, 3.55, -0.82, -0.78], 'gold', { pattern: 'metal', rows: [[92, 0.3, 0, 0]], ...inside });
    box([-13.9, 13.9, 2.25, 3.55, -0.81, -0.79], 'gold', { pattern: 'net', extra: 0.6, solid: true, ...inside });
    for (const x of [-10.5, -3.5, 3.5, 10.5]) {
      box([x - 0.9, x + 0.9, 3.7, 4.3, -0.9, -0.7], 'blue', { pattern: 'sign', text: ['Gold', 'Grain', 'Loans', 'Advice'][Math.round((x + 10.5) / 7)], ink: 'gold', ...inside });
      box([x - 0.35, x + 0.35, 2.25, 2.3, -0.7, -0.3], 'gold', { pattern: 'metal', ...inside });
      box([x + 0.5, x + 0.9, 2.25, 2.6, -1.1, -1.05], 'dark', { ...inside });
    }
    box([-1.2, 1.2, 1.1, 1.13, 0.6, 7.6], 'red', { pattern: 'rug', ...inside });
    use('rope', -6.5, 1.1, 2.2, 1, { rows: [[3, 1.5, 0, 0]], ...inside });
    use('rope', 2, 1.1, 2.2, 1, { rows: [[3, 1.5, 0, 0]], ...inside });
    use('bench', 9.5, 1.1, 7, 1, { mirror: 'x', ...inside });
    use('palm', 12.8, 1.1, 6.8, 1, { mirror: 'x', ...inside });
    use('palm', 12.8, 1.1, 1, 1, { mirror: 'x', ...inside });
    for (const x of [-10, 10]) { // desks to write at
      box([x - 1.1, x + 1.1, 1.9, 1.98, 3.4, 4.4], 'wood', { pattern: 'wood', solid: true, ...inside });
      box([x - 0.9, x - 0.7, 1.1, 1.9, 3.5, 4.3], 'wood', { pattern: 'wood', rows: [[2, 1.6, 0, 0]], solid: true, ...inside });
      box([x - 0.3, x + 0.25, 1.98, 1.99, 3.7, 4.1], 'linen', inside);
      round(x + 0.6, 1.98, 3.8, 0.08, 0.14, 'pot', 'blue', inside);
    }
    use('seated', 12.3, 1.1, -3.2, 1.2, { mirror: 'x', ...inside });
    use('papyrus', -14, 2.1, 4, 1.4, { turn: 1, ...inside });
    use('papyrus', 14, 2.1, 4, 1.4, { turn: 3, ...inside });
    // --- The vault: bars, gold in heaps, and the round door ---
    const safe = { room: vault };
    box([-4.5, 4.5, 1.2, 6.5, -5.3, -5.2], 'gold', { pattern: 'net', extra: 0.5, solid: true, ...inside });
    box([-4.5, 4.5, 2.6, 2.75, -5.32, -5.18], 'gold', { pattern: 'metal', rows: [[3, 0, 1.6, 0]], ...inside });
    for (const [size, far, color] of /** @type {[number, number, import('./kit.js').Color][]} */ ([[2.7, 0.7, 'basalt'], [2.3, 1, 'marbleDark'], [0.8, 1.3, 'gold']])) oval([-size, size, 4.1 - size, 4.1 + size, -14.6, -14.6 + far], 'ball', color, { pattern: 'metal', ...safe });
    box([-1.6, 1.6, 4, 4.2, -13.4, -13.2], 'gold', { pattern: 'metal', ...safe });
    box([-0.1, 0.1, 2.5, 5.7, -13.4, -13.2], 'gold', { pattern: 'metal', ...safe });
    for (const [x, rows] of [[4, 4], [6.2, 3]]) for (let i = 0; i < rows; i++) box([x - 0.9 + i * 0.2, x - 0.45 + i * 0.2, 1.1 + i * 0.24, 1.33 + i * 0.24, -9.5 + i * 0.15, -8.6 - i * 0.15], 'gold', { pattern: 'metal', mirror: 'x', rows: [[4 - i, 0.5, 0, 0]], ...safe });
    use('scarab', 6, 1.1, -12.5, 2, { mirror: 'x', ...safe });
    use('vases', 7.9, 1.1, -7, 1.3, { mirror: 'x', ...safe });
    // --- Outside: walls that lean back, four columns, and a golden coin on the roof ---
    taper([14.5, 22, 1, 12, -16, 9], 0.9, 0.9, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    taper([-16, 16, 1, 12, -17, -15], 0, 0.8, 'marble', { pattern: 'marble', solid: true });
    box([9.5, 14.6, 1, 11, -16, -5.4], 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([-15.4, 15.4, 10.9, 13.6, -16, 12.2], 'marble', { pattern: 'marble' });
    use('column', -6.6, 1.05, 11, 1, { rows: [[4, 4.4, 0, 0]] });
    box([-14.5, 14.5, 10.6, 10.95, 8.3, 12], 'sky');
    sign([-13.5, 13.5, 11.25, 13.1, 12.18, 12.3], 'National Bank of Aegypt', 'blue', { ink: 'gold' });
    box([-16, 16, 13.6, 14.2, -16.6, 12.8], 'marbleDark');
    box([15, 21.4, 12, 12.7, -15.4, 8.4], 'marbleDark', { mirror: 'x' });
    taper([16.2, 20.3, 9.6, 11, 8.1, 8.35], 0.05, 0, 'blue', { pattern: 'bands', mirror: 'x', level: 1 });
    taper([-11, 11, 14.2, 17.5, -13, 8], 1.2, 1.2, 'marble', { pattern: 'marble' });
    box([-9.9, 9.9, 17.5, 18, -11.9, 6.9], 'gold', { pattern: 'metal' });
    oval([-3.4, 3.4, 18, 24.8, 0.3, 1.5], 'ball', 'gold', { pattern: 'metal', level: 2 });
    oval([-2.6, 2.6, 18.8, 24, 1.1, 1.6], 'ball', 'bronze', { pattern: 'metal', level: 2 });
    use('scarab', 0, 20.6, 1.3, 2.6);
    use('seated', 18.2, 1.05, 11, 1.7, { mirror: 'x' });
    use('flag', 13.6, 14.2, 11, 0.75, { mirror: 'x' });
    use('brazier', 9, 1.05, 12.2, 1.1, { mirror: 'x' });
    use('palm', 12, 0.15, 16.5, 1.5, { mirror: 'x', rows: [[3, 5, 0, 0]] });
  },
};
