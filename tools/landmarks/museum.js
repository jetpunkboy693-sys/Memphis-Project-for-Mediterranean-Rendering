// The National Museum of Aegypt: five halls around an entrance with a colossal king in it, and a long hall for the ship of Khufu at the back.
/** @type {import('./kit.js').Source} */
export const MUSEUM = {
  name: 'National Museum of Aegypt', area: [-50, 50, -32, 32], top: 25, reach: [50, 340], ground: 'paved',
  bodies: [[-40, 40, 9, -24, 10.5], [-8, 8, 13, -8, 10]],
  build({ box, taper, steps, sign, use, room, wall }) {
    box([-50, 50, 0, 0.15, -32, 32], 'paving', { pattern: 'paving' });
    box([-43, 43, 0.1, 1.05, -26.5, 15.5], 'marbleDark', { pattern: 'marble', solid: true, floor: true });
    steps([-9, 9, 0.15, 1.05, 15.5, 18.2], 'marble');
    const base = 1.1;
    const entrance = room([-8, 8, -8, 10], base, 11.5, { floor: 'floorBlue', lamp: 6.4, ceiling: 'sky' });
    const kings = room([-23.5, -8.5, -8, 10], base, 7.6, { floor: 'floorRed', lamp: 4 });
    const scribes = room([-39.5, -24, -8, 10], base, 7.6, { floor: 'floorBlue', lamp: 4 });
    const treasure = room([8.5, 23.5, -8, 10], base, 7.6, { floor: 'basalt', lamp: 4, ceiling: 'blue' });
    const daily = room([24, 39.5, -8, 10], base, 7.6, { floor: 'floorRed', lamp: 4 });
    const ships = room([-14, 14, -23.5, -8.5], base, 9, { floor: 'wood', pattern: 'wood', lamp: 5.4 });
    // --- Walls between the halls, each with a high arch ---
    for (const [x, a, b] of [[-8, kings, entrance], [-23.5, scribes, kings], [8.5, entrance, treasure], [24, treasure, daily]]) wall('z', x, 1, [-8.5, 10.5, 1, 9], a, b, [['arch', 2, 3.2, 0.1, 4.2]], { pattern: 'plain' });
    wall('x', -8, 1, [-8.5, 8.5, 1, 9], ships, entrance, [['arch', -5.4, 2.8, 0.1, 4.2], ['arch', 5.4, 2.8, 0.1, 4.2]], { pattern: 'plain' });
    // --- Walls to the outside ---
    wall('x', 10.5, 1, [-8.5, 8.5, 1, 13], entrance, -1, [['door', 0, 2, 0.1, 3.2], ['tall', -2.1, 0.9, 1, 6.4], ['tall', 2.1, 0.9, 1, 6.4]]);
    for (const [side, near, far] of [[-1, kings, scribes], [1, treasure, daily]]) {
      const ends = (/** @type {number} */ a, /** @type {number} */ b) => [Math.min(side * a, side * b), Math.max(side * a, side * b), 1, 9];
      wall('x', 10.5, 1, ends(8.5, 24), near, -1, [['tall', side * 13, 2, 2.2, 5.6], ['tall', side * 19, 2, 2.2, 5.6]]);
      wall('x', 10.5, 1, ends(24, 40), far, -1, [['tall', side * 29, 2, 2.2, 5.6], ['tall', side * 35, 2, 2.2, 5.6]]);
      wall('x', -8.5, -1, ends(8.5, 24), near, -1);
      wall('x', -8.5, -1, ends(24, 40), far, -1);
      wall('z', side * 40, side, [-8.5, 10.5, 1, 9], far, -1);
      wall('z', side * 14.5, side, [-24, -8.5, 1, 10], ships, -1, [['tall', -16, 3, 2, 6.4]]);
    }
    wall('x', -24, -1, [-14.5, 14.5, 1, 10], ships, -1, [['tall', -9, 2.4, 2, 6.4], ['tall', 0, 2.4, 2, 6.4], ['tall', 9, 2.4, 2, 6.4]]);
    // --- Entrance: a king 8 m high, and the desk ---
    use('standing', 0, base, -4.6, 2.2, { room: entrance });
    use('sphinx', 5.6, base, 6.8, 0.7, { mirror: 'x', room: entrance, turn: 0 });
    use('rope', -2.2, base, -1.6, 1, { rows: [[3, 1.5, 0, 0]], room: entrance });
    box([-7.4, -5.2, base, 2.2, 1.6, 2.5], 'wood', { pattern: 'wood', solid: true, room: entrance });
    box([-7.5, -5.1, 2.2, 2.28, 1.5, 2.6], 'marble', { room: entrance });
    box([-7.2, -5.4, 1.4, 1.95, 2.5, 2.53], 'blue', { pattern: 'sign', text: 'Tickets', ink: 'gold', room: entrance });
    box([-1.5, 1.5, base, base + 0.03, 0, 9.6], 'red', { pattern: 'rug', room: entrance });
    const title = (/** @type {number} */ x, /** @type {number} */ z, /** @type {string} */ text, /** @type {number} */ own, isTurned = false) => box(isTurned ? [x - 0.05, x + 0.05, 5.6, 6.5, z - 2.2, z + 2.2] : [x - 2.2, x + 2.2, 5.6, 6.5, z - 0.05, z + 0.05], 'blue', { pattern: 'sign', text, ink: 'gold', room: own });
    title(-7.9, 2, 'Kings', entrance, true);
    title(7.9, 2, 'Treasures', entrance, true);
    title(-5.4, -7.9, 'Ships', entrance);
    title(5.4, -7.9, 'Ships', entrance);
    title(-23.4, 2, 'Scribes', kings, true);
    title(23.4, 2, 'Daily life', treasure, true);
    // --- Kings: three coffins, and those who lay in them as statues ---
    use('coffin', -20, base, -4.2, 1, { rows: [[3, 4, 0, 0]], room: kings });
    use('standing', -21.6, base, 8, 0.8, { rows: [[2, 11.2, 0, 0]], turn: 2, room: kings });
    use('seated', -16, base, 7.8, 0.9, { turn: 2, room: kings });
    use('rope', -21.5, base, -1.6, 1, { rows: [[7, 1.5, 0, 0]], room: kings });
    use('papyrus', -20, 2, -8, 1.3, { rows: [[3, 4, 0, 0]], room: kings });
    // --- Scribes: papyri on all walls, and heads on plinths ---
    use('papyrus', -36, 1.6, -8, 1.3, { rows: [[3, 4.2, 0, 0]], room: scribes });
    use('papyrus', -39.5, 1.6, -3, 1.3, { rows: [[3, 0, 0, 4.4]], turn: 1, room: scribes });
    use('bust', -35.5, base, 0, 1, { rows: [[3, 3.6, 0, 0]], room: scribes });
    use('glassCase', -35.5, base, 4, 1, { rows: [[3, 3.6, 0, 0]], room: scribes });
    use('canopic', -35.5, 2.15, 4, 0.9, { room: scribes });
    use('scarab', -31.9, 2.15, 4, 0.8, { room: scribes });
    use('vases', -28.3, 2.15, 4, 0.8, { room: scribes });
    use('bench', -32, base, 8.2, 1.2, { room: scribes });
    // --- Treasures: the mask in the middle, gold and blue all around ---
    use('glassCase', 16, base, 1, 1.3, { room: treasure });
    use('mask', 16, 2.45, 1, 1.35, { room: treasure });
    use('rope', 14.5, base, 3.4, 1, { rows: [[2, 1.5, 0, 0]], room: treasure });
    use('glassCase', 11, base, -5.6, 1, { rows: [[4, 3.3, 0, 0]], room: treasure });
    use('scarab', 11, 2.15, -5.6, 0.9, { room: treasure });
    use('vases', 14.3, 2.15, -5.6, 0.8, { room: treasure });
    use('canopic', 17.6, 2.15, -5.6, 0.9, { room: treasure });
    use('mask', 20.9, 2.15, -5.6, 0.9, { room: treasure });
    use('coffin', 20.6, base, 6, 1, { room: treasure });
    use('bust', 11, base, 7.6, 1, { room: treasure });
    use('wings', 16, 5, -7.9, 1, { room: treasure });
    // --- Daily life: a chariot, jars, and a boat of reeds ---
    use('chariot', 32, base, 0, 1.4, { room: daily });
    use('rope', 29.6, base, 4, 1, { rows: [[3, 1.5, 0, 0]], room: daily });
    use('vases', 26.5, base, -6.6, 1.6, { rows: [[5, 2.6, 0, 0]], room: daily });
    use('papyrus', 39.5, 1.6, 2, 1.3, { rows: [[2, 0, 0, 4.6]], turn: 3, room: daily });
    use('glassCase', 37.6, base, -2.6, 1, { room: daily });
    use('canopic', 37.6, 2.15, -2.6, 0.9, { room: daily });
    use('bench', 28, base, 8.2, 1.2, { room: daily });
    use('palm', 38.4, base, 8.8, 1, { room: daily });
    // --- The ship ---
    use('ship', 0, base + 0.3, -16.5, 1.35, { room: ships });
    use('rope', -11, base, -11.6, 1, { rows: [[14, 1.5, 0, 0]], room: ships });
    use('rope', -11, base, -21.4, 1, { rows: [[14, 1.5, 0, 0]], room: ships });
    // --- Outside: two long rows of columns, a pyramid of glass and gold over the entrance, and giants at the door ---
    box([-41, 41, 8.9, 10.3, -9.2, 14.6], 'marble', { pattern: 'marble' });
    box([-15, 15, 9.8, 11, -24.6, -8], 'marble', { pattern: 'marble' });
    box([-41.5, 41.5, 10.3, 10.8, -9.7, 15.1], 'marbleDark');
    box([-41.1, 41.1, 9.1, 9.9, 14.5, 14.7], 'blue', { pattern: 'bands', level: 1 });
    use('column', 12, 1.05, 13.4, 0.8, { mirror: 'x', rows: [[7, 4.5, 0, 0]] });
    taper([3, 11, 1, 15.4, 10.6, 15], 0.7, 0.5, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([-4, 4, 9.2, 15, 10.9, 14.6], 'marble', { pattern: 'marble' });
    box([-10.4, 10.4, 15.4, 16, 10.8, 14.8], 'marbleDark');
    sign([-9.6, 9.6, 10.9, 13.2, 14.62, 14.9], 'National Museum', 'blue', { ink: 'gold' });
    sign([-6, 6, 9, 10.8, 14.7, 14.92], 'of Aegypt', 'blue', { ink: 'gold' });
    use('wings', 0, 13.8, 14.75, 1.2);
    taper([-8, 8, 12.8, 22, -8, 8], 8, 8, 'glass', { pattern: 'facade', extra: 2 });
    taper([-1.6, 1.6, 20.3, 22.3, -1.6, 1.6], 1.6, 1.6, 'gold', { pattern: 'metal', level: 2 });
    use('seated', 12, 0.15, 18, 2.2, { mirror: 'x' });
    use('obelisk', 17, 0.15, 19, 1.2, { mirror: 'x' });
    use('palm', 20, 0.15, 20, 1.5, { mirror: 'x', rows: [[5, 5.4, 0, 0]] });
    use('bench', 22.7, 0.15, 21.5, 1, { mirror: 'x', rows: [[4, 5.4, 0, 0]] });
    use('flag', 11, 0.15, 24, 0.9, { mirror: 'x' });
  },
};
