// The Palace of the Pharaoh: a court between two wings, with the throne hall at its end. The left wing is a museum that everybody may enter. The right wing and the throne hall stay shut.
/** @type {import('./kit.js').Source} */
export const PALACE = {
  name: 'Palace of the Pharaoh', area: [-64, 64, -44, 48], top: 32, reach: [50, 380], ground: 'paved',
  bodies: [[-18, 18, 17, -38, -9], [36.5, 56.5, 9, -34, 27], [-56.5, -36.5, 9, -34, 27], [7, 25, 15, 35, 40], [-25, -7, 15, 35, 40]],
  build({ box, taper, round, steps, sign, use, room, wall }) {
    box([-64, 64, 0, 0.15, -44, 48], 'paving', { pattern: 'paving' });
    // --- Throne hall ---
    box([-24, 24, 0.1, 1.95, -40, -1], 'marbleDark', { pattern: 'marble', solid: true, floor: true });
    steps([-17, 17, 0.15, 1.95, -1, 4], 'marble');
    taper([-19, 19, 1.9, 20, -39, -8], 0.9, 0.9, 'marble', { pattern: 'marble', solid: true });
    box([-18.6, 18.6, 20, 20.9, -38.6, -8.4], 'marbleDark');
    taper([-12, 12, 20.9, 27, -35, -12], 1, 1, 'marble', { pattern: 'marble' });
    taper([-11.2, 11.2, 27, 32, -34, -13], 11.2, 10.5, 'gold', { pattern: 'metal' });
    for (const y of [16.2, 24.6]) box([y > 20 ? -11.5 : -18.3, y > 20 ? 11.5 : 18.3, y, y + 1.4, -20, y > 20 ? -12.15 : -8.25], 'blue', { pattern: 'bands', level: 2 });
    box([-3.2, 3.2, 1.95, 10.4, -9, -7.7], 'marbleDark', { pattern: 'marble' });
    box([-2.4, 2.4, 1.95, 9.2, -8, -7.6], 'wood', { pattern: 'wood', level: 2 }); // the gate, always shut
    box([-2.4, 2.4, 3.2, 3.5, -7.6, -7.52], 'gold', { pattern: 'metal', rows: [[4, 0, 1.6, 0]] });
    box([-0.05, 0.05, 1.95, 9.2, -7.6, -7.5], 'dark', { level: 1 });
    use('wings', 0, 10.9, -7.5, 1.9);
    sign([-13, 13, 13.6, 15.6, -8.1, -7.75], 'Palace of the Pharaoh', 'blue', { ink: 'gold' });
    use('seated', 7.2, 1.95, -4.6, 2.5, { mirror: 'x', rows: [[2, 6.6, 0, 0]] });
    use('brazier', 3.4, 1.95, -2.2, 1.5, { mirror: 'x' });
    use('rope', -1.5, 1.95, -5.6, 1, { rows: [[2, 1.5, 0, 0]] });
    box([-1, 1, 2.95, 3.5, -5.5, -5.42], 'red', { pattern: 'sign', text: 'No entry', level: 1 });
    // Galleries that join it to the wings.
    box([18, 37, 0.1, 9, -36, -16], 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([18.5, 37, 9, 9.7, -36.4, -12.6], 'marbleDark', { mirror: 'x' });
    use('column', 21.5, 0.15, -13.8, 0.9, { mirror: 'x', rows: [[4, 4.4, 0, 0]] });
    box([20.4, 21.8, 3, 6.6, -16.1, -15.95], 'sky', { pattern: 'window', extra: 0.3, mirror: 'x', rows: [[4, 4.4, 0, 0]], level: 1 });
    // --- Left wing: the museum, three rooms in a row ---
    const floor = 0.6;
    const crowns = room([-56, -37, 8.5, 26.5], floor, 8, { floor: 'floorBlue', lamp: 4.2 });
    const war = room([-56, -37, -12, 8], floor, 8, { floor: 'floorRed', lamp: 4.2 });
    const beyond = room([-56, -37, -33.5, -12.5], floor, 8, { floor: 'basalt', lamp: 4.2, ceiling: 'blue' });
    wall('z', -36.5, 1, [8, 27, 0.5, 9.4], crowns, -1, [['door', 17.5, 2, 0.1, 3.2], ['tall', 11.6, 2.2, 1.4, 5.4], ['tall', 23.4, 2.2, 1.4, 5.4]]);
    wall('z', -36.5, 1, [-12.5, 8, 0.5, 9.4], war, -1, [['tall', -8, 2.2, 1.4, 5.4], ['tall', -2.2, 2.2, 1.4, 5.4], ['tall', 3.6, 2.2, 1.4, 5.4]]);
    wall('z', -36.5, 1, [-34, -12.5, 0.5, 9.4], beyond, -1);
    wall('z', -56.5, -1, [8, 27, 0.5, 9.4], crowns, -1, [['tall', 17.5, 2.2, 1.4, 5.4]]);
    wall('z', -56.5, -1, [-12.5, 8, 0.5, 9.4], war, -1, [['tall', -2.2, 2.2, 1.4, 5.4]]);
    wall('z', -56.5, -1, [-34, -12.5, 0.5, 9.4], beyond, -1);
    wall('x', 27, 1, [-56.5, -36.5, 0.5, 9.4], crowns, -1, [['tall', -50, 2.2, 1.4, 5.4], ['tall', -43, 2.2, 1.4, 5.4]]);
    wall('x', -34, -1, [-56.5, -36.5, 0.5, 9.4], beyond, -1);
    wall('x', 8.5, 1, [-56.5, -36.5, 0.5, 9], war, crowns, [['arch', -46.5, 3.4, 0.1, 4.4]], { pattern: 'plain' });
    wall('x', -12, 1, [-56.5, -36.5, 0.5, 9], beyond, war, [['arch', -46.5, 3.4, 0.1, 4.4]], { pattern: 'plain' });
    box([-47.7, -45.3, floor, floor + 0.03, -30, 25], 'red', { pattern: 'rug', room: crowns });
    // Crowns and jewels.
    for (const [x, z, name, size] of /** @type {[number, number, string, number][]} */ ([[-52, 22, 'mask', 0.95], [-41, 22, 'scarab', 0.9], [-52, 13.5, 'vases', 0.85], [-41, 12.6, 'canopic', 0.9]])) {
      use('glassCase', x, floor, z, 1.1, { room: crowns });
      use(name, x, floor + 1.15, z, size, { room: crowns });
    }
    use('bust', -55, floor, 24.6, 1, { rows: [[3, 0, 0, -6.4]], turn: 1, room: crowns });
    use('papyrus', -54, 1.6, 8.5, 1.2, { room: crowns });
    use('palm', -38.2, floor, 25.4, 1, { rows: [[2, -16.6, 0, 0]], room: crowns });
    // War and travel.
    use('chariot', -51.5, floor, -2, 1.4, { room: war });
    use('chariot', -41.4, floor, -2, 1.4, { room: war });
    use('rope', -53.4, floor, 2.6, 1, { rows: [[3, 1.5, 0, 0], [2, 9.8, 0, 0]], room: war });
    use('standing', -54.2, floor, -9.8, 1, { rows: [[2, 15.4, 0, 0]], room: war });
    use('flag', -49.6, floor, -10.8, 0.5, { rows: [[2, 5, 0, 0]], room: war });
    // The life after this one.
    use('coffin', -52.4, floor, -20, 1.1, { rows: [[2, 11.6, 0, 0], [2, 0, 0, -6]], room: beyond });
    use('seated', -46.5, floor, -31.6, 1.4, { room: beyond });
    use('brazier', -49.4, floor, -31, 1.2, { rows: [[2, 5.8, 0, 0]], room: beyond });
    use('papyrus', -56, 1.6, -17, 1.3, { rows: [[3, 0, 0, -5]], turn: 1, room: beyond });
    use('papyrus', -37, 1.6, -17, 1.3, { rows: [[3, 0, 0, -5]], turn: 3, room: beyond });
    use('canopic', -46.5, 1.7, -23, 1.4, { room: beyond });
    box([-47.4, -45.6, floor, 1.7, -23.4, -22.6], 'basalt', { pattern: 'marble', solid: true, room: beyond });
    // --- Right wing: looks the same, but it is where the family lives ---
    box([36.5, 56.5, 0.1, 9.4, -34, 27], 'marble', { pattern: 'marble', solid: true });
    box([36.3, 36.52, 2, 6, -9.1, -6.9], 'sky', { pattern: 'window', extra: 0.3, rows: [[6, 0, 0, 5.8]], level: 2 });
    box([36.2, 36.5, 0.15, 3.9, 16.3, 18.7], 'wood', { pattern: 'wood', level: 2 });
    box([36.12, 36.22, 1.2, 1.35, 16.3, 18.7], 'gold', { pattern: 'metal', rows: [[3, 0, 1, 0]] });
    use('rope', 34.6, 0.15, 19, 1, { rows: [[2, 0, 0, -1.5]], turn: 1 });
    sign([34.9, 35, 4.3, 5.3, 14.9, 20.1], 'Private', 'red');
    sign([-35, -34.9, 4.3, 5.3, 13.4, 21.6], 'Palace Museum', 'blue', { ink: 'gold' });
    // Both wings: a base, a roof, painted bands, and columns along the court.
    box([-56.5, -32.6, 0.1, 0.55, -34, 27], 'marbleDark', { pattern: 'marble', floor: true });
    steps([-32.6, -31.6, 0.15, 0.55, 12, 23], 'marble', { turn: 1 });
    box([32.6, 57.2, 9.4, 10.2, -34.6, 27.6], 'marbleDark', { mirror: 'x' });
    box([32.9, 57, 8.4, 9.4, -12, 27.3], 'marble', { mirror: 'x', pattern: 'marble' });
    box([32.75, 32.95, 8.55, 9.25, -12, 27.2], 'blue', { pattern: 'bands', mirror: 'x', level: 1 });
    use('column', 34, 0.5, -9.5, 0.79, { mirror: 'x', rows: [[7, 0, 0, 6]] });
    taper([40, 53, 10.2, 13.6, -28, 21], 1, 1, 'marble', { pattern: 'marble', mirror: 'x' });
    // --- The gate to the street: two towers, and a wall around the court ---
    taper([6, 27, 0.1, 18, 34, 41], 1.6, 1.2, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([7.4, 25.6, 18, 19, 35, 40], 'marbleDark', { mirror: 'x' });
    taper([7.5, 25.5, 14.2, 16.4, 34.6, 40.3], 0.15, 0.1, 'blue', { pattern: 'bands', mirror: 'x' });
    box([-7, 7, 9, 12.4, 35.2, 40], 'marble', { pattern: 'marble' });
    box([-7.4, 7.4, 12.4, 13.2, 34.9, 40.3], 'marbleDark');
    use('wings', 0, 9.9, 40.05, 1.7);
    use('standing', 16.5, 0.15, 43, 2.3, { mirror: 'x' });
    use('flag', 9, 0.15, 41.6, 1.7, { mirror: 'x', rows: [[2, 15, 0, 0]] });
    box([26, 60, 0.1, 5, 37, 38.2], 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([59, 60, 0.1, 5, -42, 37], 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([-60, 60, 0.1, 5, -43, -42], 'marble', { pattern: 'marble', solid: true });
    box([25.8, 60.2, 5, 5.4, 36.8, 38.4], 'marbleDark', { mirror: 'x' });
    // --- The court: a long pool, sphinxes, lawns and palms ---
    for (const [x0, x1, z0, z1] of [[-4.4, 4.4, 27, 27.5], [-4.4, 4.4, 9.5, 10], [-4.4, -3.9, 10, 27], [3.9, 4.4, 10, 27]]) box([x0, x1, 0.15, 0.7, z0, z1], 'marble', { pattern: 'marble', solid: true, level: 2 });
    box([-3.9, 3.9, 0.15, 0.18, 10, 27], 'turquoise', { pattern: 'tiles' });
    box([-3.9, 3.9, 0.54, 0.56, 10, 27], 'water', { pattern: 'pool' });
    use('sphinx', 7.6, 0.15, 11, 0.95, { mirror: 'x', rows: [[4, 0, 0, 5.4]] });
    use('obelisk', 11.5, 0.15, 6.4, 1.3, { mirror: 'x' });
    box([13, 28, 0.15, 0.3, 9, 29], 'lawn', { pattern: 'lawn', mirror: 'x' });
    use('palm', 15, 0.3, 11.4, 1.7, { mirror: 'x', rows: [[4, 0, 0, 5], [2, 11, 0, 0]] });
    use('bench', 20.5, 0.3, 14, 1.2, { mirror: 'x', rows: [[2, 0, 0, 9]] });
    round(20.5, 0.15, 18.5, 2, 0.8, 'pole', 'marble', { pattern: 'marble', solid: true, mirror: 'x', level: 2 });
    round(20.5, 0.9, 18.5, 1.7, 0.08, 'pole', 'water', { pattern: 'water', mirror: 'x', level: 1 });
    use('wings', 20.5, 2.1, 18.5, 0.6, { mirror: 'x' });
    round(20.5, 0.9, 18.5, 0.25, 1.3, 'papyrus', 'marble', { mirror: 'x', level: 1 });
  },
};
