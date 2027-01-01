// The Parliament of Aegypt. Nobody gets in, but its chamber can be seen through the high windows: two rows of benches that look at each other, and the throne of the speaker between them.
/** @type {import('./kit.js').Source} */
export const PARLIAMENT = {
  name: 'Parliament of Aegypt', area: [-40, 40, -24, 24], top: 33, reach: [45, 320], ground: 'paved',
  bodies: [[-19, 19, 12, -15, 4], [-30, -19, 15, -11, 3], [19, 30, 15, -11, 3], [-7, 7, 22, -13, 1]],
  build({ box, taper, round, steps, sign, use, room, wall }) {
    box([-40, 40, 0, 0.15, -24, 24], 'paving', { pattern: 'paving' });
    // --- The terrace it stands on, and the steps ---
    box([-34, 34, 0.1, 1.65, -17, 11], 'marbleDark', { pattern: 'marble', solid: true, floor: true });
    steps([-14, 14, 0.15, 1.65, 11, 15], 'marble');
    for (const x of [-15, 15]) box([x - 1, x + 1, 0.15, 2.6, 10.5, 15.2], 'marble', { pattern: 'marble', solid: true });
    use('sphinx', 15, 2.6, 12.8, 1.1, { mirror: 'x' });
    // --- The chamber ---
    const chamber = room([-18, 18, -14, 3.5], 1.7, 11, { floor: 'floorRed', lamp: 5.4, ceiling: 'sky' });
    wall('x', 4, 1, [-19, 19, 1.6, 12], chamber, -1, [['gate', 0, 3.4, 0.05, 5.6], ['tall', -14.6, 2.4, 1, 7.4], ['tall', -10.2, 2.4, 1, 7.4], ['tall', -5.6, 2.4, 1, 7.4], ['tall', 5.6, 2.4, 1, 7.4], ['tall', 10.2, 2.4, 1, 7.4], ['tall', 14.6, 2.4, 1, 7.4]]);
    wall('x', -14.5, -1, [-19, 19, 1.6, 12], chamber, -1, [['tall', -12, 2, 3, 7.6], ['tall', -7, 2, 3, 7.6], ['tall', 7, 2, 3, 7.6], ['tall', 12, 2, 3, 7.6]]);
    wall('z', 18.5, 1, [-14.5, 4, 1.6, 12], chamber, -1);
    wall('z', -18.5, -1, [-14.5, 4, 1.6, 12], chamber, -1);
    const inside = { room: chamber };
    for (const row of [0, 1, 2]) {
      const [x, y] = [4.4 + row * 2, 1.7 + row * 0.45];
      box([x - 0.7, 11.6, 1.7, y + 0.01, -10.6, 1.4], 'wood', { pattern: 'wood', mirror: 'x', ...inside });
      box([x, x + 0.9, y, y + 0.5, -10.4, 1.2], 'green', { pattern: 'cloth', extra: 9, mirror: 'x', ...inside });
      box([x + 0.8, x + 1, y, y + 1.1, -10.4, 1.2], 'green', { mirror: 'x', ...inside });
      box([x - 0.6, x - 0.25, y, y + 0.85, -10.4, 1.2], 'wood', { pattern: 'wood', mirror: 'x', ...inside });
      box([x - 0.55, x - 0.3, y + 0.85, y + 0.88, -9.9, -9.5], 'linen', { mirror: 'x', rows: [[6, 0, 0, 2]], ...inside }); // papers
    }
    box([-1.3, 1.3, 1.7, 1.73, -9, 3], 'red', { pattern: 'rug', ...inside });
    box([-3, 3, 1.7, 2.5, -13.4, -10], 'marble', { pattern: 'marble', ...inside });
    use('seated', 0, 2.5, -12.2, 1.1, inside);
    use('wings', 0, 8.2, -13.9, 1.4, inside);
    use('flag', 3.6, 1.7, -12.6, 0.55, { mirror: 'x', ...inside });
    box([-0.9, 0.9, 1.7, 2.6, -8.6, -7.8], 'wood', { pattern: 'wood', ...inside }); // the table with the golden mace
    box([-0.6, 0.6, 2.6, 2.7, -8.25, -8.15], 'gold', { pattern: 'metal', ...inside });
    // --- The portico: eight columns, a beam with the name, and a gable with the sun ---
    use('column', -15.75, 1.65, 9, 0.9, { rows: [[8, 4.5, 0, 0]] });
    box([-18.5, 18.5, 10.65, 12.9, 7.6, 10.4], 'marble', { pattern: 'marble' });
    box([-18, 18, 10.4, 10.7, 3.8, 10], 'sky');
    sign([-16, 16, 10.95, 12.65, 10.38, 10.5], 'PARLIAMENT OF AEGYPT', 'marbleDark', { ink: 'dark' });
    box([-19.2, 19.2, 12.9, 13.4, 3.6, 11], 'marble');
    taper([-19.2, 19.2, 13.4, 18.4, 3.9, 10.7], 19, 0, 'marble', { pattern: 'marble' });
    use('wings', 0, 14.2, 10.75, 1.9);
    box([-19.5, 19.5, 12, 12.9, -15, 4.4], 'marble', { pattern: 'marble' });
    box([-19.3, 19.3, 9.8, 10.6, -14.62, 4.1], 'blue', { pattern: 'bands', level: 1 });
    // --- The dome over the chamber ---
    box([-9.5, 9.5, 12.9, 14.6, -14.5, 3.4], 'marble', { pattern: 'marble' });
    round(0, 14.6, -5.5, 7.6, 4.6, 'pole', 'marble', { pattern: 'marble' });
    box([-0.7, 0.7, 15.2, 18.2, -13, 2], 'blue', { pattern: 'window', extra: 0.5, level: 1 });
    round(0, 18.8, -5.5, 8, 0.6, 'pole', 'gold');
    round(0, 19.4, -5.5, 7.4, 7.6, 'dome', 'gold', { pattern: 'metal' });
    round(0, 26.8, -5.5, 1.4, 2.4, 'papyrus', 'marble', { level: 2 });
    round(0, 29.2, -5.5, 1, 1.9, 'ball', 'gold', { pattern: 'metal', level: 2 });
    // --- A tower at each side, as in front of a temple ---
    taper([20, 31, 1.5, 17, -12, 4], 1.3, 1.3, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([21, 30, 17, 17.6, -11, 3], 'marbleDark', { mirror: 'x' });
    box([20.6, 30.4, 17.6, 18.4, -11.4, 3.4], 'marble', { mirror: 'x' });
    taper([20.9, 30.1, 13.6, 15.2, -11, 3.05], 0.1, 0.1, 'blue', { pattern: 'bands', mirror: 'x' });
    use('standing', 25.5, 1.65, 5.6, 1.9, { mirror: 'x' });
    use('flag', 21.4, 1.65, 5, 1.5, { mirror: 'x' });
    use('flag', 29.6, 1.65, 5, 1.5, { mirror: 'x' });
    // --- In front of it ---
    use('obelisk', 21, 0.15, 17.5, 1.1, { mirror: 'x' });
    use('palm', 8.5, 0.15, 19.5, 1.4, { mirror: 'x', rows: [[3, 5.2, 0, 0]] });
    use('brazier', 12.4, 1.65, 10, 1.2, { mirror: 'x' });
    use('bench', 11, 0.15, 21.5, 1, { mirror: 'x', rows: [[2, 5.2, 0, 0]] });
  },
};
