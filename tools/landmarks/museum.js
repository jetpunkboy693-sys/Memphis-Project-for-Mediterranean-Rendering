// The National Museum of Aegypt: halls around an entrance with a colossal king in it, a hall of giants, a long one for the ship of Khufu, and a theatre in the cellar.
// Almost everything on show is a sculpture from artifacts.bin. Beside each stands a board to read.
import { addFrieze } from './mall.js';

/** @type {import('./kit.js').Source} */
export const MUSEUM = {
  name: 'National Museum of Aegypt', area: [-56, 56, -52, 34], top: 30, reach: [55, 380], ground: 'paved',
  bodies: [[-40, 40, 9, -8.5, 10.5], [-8, 8, 13, -8, 10], [-39.5, -15.5, 14, -46, -9], [-14, 14, 9.8, -24, -9]],
  trees: [
    { at: [21, 22, 0.7], plant: 'date palm', size: 0.95, mirror: true, rows: [[4, 8, 0, 0]] }, { at: [25, 27, 0.2], plant: 'sycamore fig', size: 0.6, mirror: true, rows: [[3, 9, 0, 0]] },
    { at: [-38, 8.6, 1.7], plant: 'henna', size: 0.7, rows: [[2, 13, 0, 0]] }, { at: [25.4, 8.6, 1.7], plant: 'henna', size: 0.7, rows: [[2, 12.6, 0, 0]] },
  ],
  build(building) {
    const { box, taper, steps, sign, use, room, wall, blurb, spot, pit } = building;
    // The ground and the terrace, with a hole where the stairs go down to the theatre.
    const hole = [15, 21, -24, -10];
    for (const [x0, x1, z0, z1] of [[-56, 56, hole[3], 34], [-56, 56, -52, hole[2]], [-56, hole[0], hole[2], hole[3]], [hole[1], 56, hole[2], hole[3]]]) box([x0, x1, 0, 0.17, z0, z1], 'paving', { pattern: 'paving', level: 2 });
    for (const [x0, x1, z0, z1] of [[-43, 43, hole[3], 15.5], [-43, hole[0], -26.5, hole[3]], [hole[1], 23.5, -26.5, hole[3]], [-43, -14, -48.5, -26.5]]) box([x0, x1, 0.1, 1.05, z0, z1], 'marbleDark', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-9, 9, 0.17, 1.05, 15.5, 18.2], 'marble');
    const base = 1.1;
    const entrance = room([-8, 8, -8, 10], base, 11.5, { floor: 'floorBlue', lamp: 6.4, ceiling: 'sky' });
    const kings = room([-23.5, -8.5, -8, 10], base, 7.6, { floor: 'floorRed', lamp: 4 });
    const scribes = room([-39.5, -24, -8, 10], base, 7.6, { floor: 'floorBlue', lamp: 4 });
    const treasure = room([8.5, 23.5, -8, 10], base, 7.6, { floor: 'floorBlue', lamp: 4, ceiling: 'blue' });
    const daily = room([24, 39.5, -8, 10], base, 7.6, { floor: 'floorRed', lamp: 4 });
    const ships = room([-14, 14, -23.5, -8.5], base, 9, { floor: 'wood', pattern: 'wood', lamp: 5.4 });
    const giants = room([-39.5, -15.5, -46, -8.5], base, 14, { floor: 'limestone', lamp: 7.5, ceiling: 'blue' });
    const cellar = -6.5;
    const stairs = room([15, 21, -32, -9], cellar, 7.6, { floor: 'floorRed', lamp: 8 });
    const theatre = room([-13.5, 14.5, -46, -24.5], cellar, -0.7, { floor: 'red', pattern: 'rug', lamp: 4.6, ceiling: 'blue' });
    // --- Walls between the halls, each with a high arch ---
    for (const [x, a, b] of [[-8, kings, entrance], [-23.5, scribes, kings], [8.5, entrance, treasure], [24, treasure, daily]]) wall('z', x, 1, [-8.5, 10.5, 1, 9], a, b, [['arch', 2, 3.2, 0.1, 4.2]], { pattern: 'plain' });
    wall('x', -8, 1, [-8.5, 8.5, 1, 9], ships, entrance, [['arch', -5.4, 2.8, 0.1, 4.2], ['arch', 5.4, 2.8, 0.1, 4.2]], { pattern: 'plain' });
    wall('x', -8, 1, [8.5, 14.5, 1, 9], ships, treasure, [], { pattern: 'plain' });
    wall('x', -8, 1, [-24, -8.5, 1, 15], giants, kings, [['arch', -19, 3.6, 0.1, 5.4]], { pattern: 'plain' });
    wall('x', -8, 1, [-40, -24, 1, 15], giants, scribes, [], { pattern: 'plain' });
    wall('x', -8.5, 1, [14.5, 21.5, 1, 9], stairs, treasure, [['arch', 18, 3, 0.1, 4.2]], { pattern: 'plain' });
    wall('z', 15, 1, [-32.5, -24, cellar - 0.1, -0.1], theatre, stairs, [['arch', -28.5, 2.4, 0.1, 3]], { pattern: 'plain' });
    // --- Walls to the outside ---
    wall('x', 10.5, 1, [-8.5, 8.5, 1, 13], entrance, -1, [['door', 0, 2, 0.1, 3.2], ['tall', -2.1, 0.9, 1, 6.4], ['tall', 2.1, 0.9, 1, 6.4]]);
    for (const [side, near, far] of [[-1, kings, scribes], [1, treasure, daily]]) {
      const ends = (/** @type {number} */ a, /** @type {number} */ b) => [Math.min(side * a, side * b), Math.max(side * a, side * b), 1, 9];
      wall('x', 10.5, 1, ends(8.5, 24), near, -1, [['tall', side * 13, 2, 2.2, 5.6], ['tall', side * 19, 2, 2.2, 5.6]]);
      wall('x', 10.5, 1, ends(24, 40), far, -1, [['tall', side * 29, 2, 2.2, 5.6], ['tall', side * 35, 2, 2.2, 5.6]]);
      wall('z', side * 40, side, [-8.5, 10.5, 1, 9], far, -1);
    }
    wall('x', -8.5, -1, [21.5, 40, 1, 9], daily, -1);
    wall('z', -14.5, -1, [-24, -8.5, 1, 10], ships, -1, [['tall', -16, 3, 2, 6.4]]);
    wall('z', 14.5, 1, [-24, -8.5, 1, 10], ships, -1);
    wall('x', -24, -1, [-14.5, 14.5, 1, 10], ships, -1, [['tall', -9, 2.4, 2, 6.4], ['tall', 0, 2.4, 2, 6.4], ['tall', 9, 2.4, 2, 6.4]]);
    wall('z', -40, -1, [-46.5, -8.5, 1, 15], giants, -1, [['tall', -18, 2.4, 3.4, 9.7], ['tall', -28, 2.4, 3.4, 9.7], ['tall', -38, 2.4, 3.4, 9.7]]);
    wall('z', -15, 1, [-46.5, -8.5, 1, 15], giants, -1);
    wall('x', -46.5, -1, [-40, -15, 1, 15], giants, -1);
    // The house over the stairs, and the walls of the cellar.
    wall('z', 21.5, 1, [-24.5, -8.5, cellar - 0.1, 9], stairs, -1);
    wall('z', 15, -1, [-24.5, -8.5, cellar - 0.1, 9], stairs, -1);
    wall('x', -24.5, -1, [14.5, 21.5, -0.2, 9], stairs, -1, [], { thick: 0.5 });
    wall('z', 21.5, 1, [-32.5, -24.5, cellar - 0.1, -0.1], stairs, -1);
    wall('x', -32.5, -1, [14.5, 21.5, cellar - 0.1, -0.1], stairs, -1);
    box([15, 21, -0.7, -0.1, -32, -24.5], 'basalt', { room: stairs });
    box([14.5, 21.5, 8.9, 10, -24.9, -8.4], 'marbleDark');
    wall('z', 15, 1, [-46.5, -32.5, cellar - 0.1, -0.1], theatre, -1);
    wall('x', -46.5, -1, [-14, 15, cellar - 0.1, -0.1], theatre, -1);
    wall('x', -24, 1, [-14, 15, cellar - 0.1, -0.1], theatre, -1);
    wall('z', -14, -1, [-46.5, -24, cellar - 0.1, -0.1], theatre, -1);
    pit([hole[0], hole[1], hole[2], hole[3]], cellar);
    box([15, 21, cellar, base, -10, -8.9], 'marbleDark', { floor: true, solid: false, room: stairs });
    steps([15, 21, cellar, base, -22.6, -10], 'marbleDark', { turn: 2, room: stairs });
    const title = (/** @type {number} */ x, /** @type {number} */ z, /** @type {string} */ text, /** @type {number} */ own, isTurned = false, y = 5.6) => box(isTurned ? [x - 0.05, x + 0.05, y, y + 0.9, z - 2.2, z + 2.2] : [x - 2.2, x + 2.2, y, y + 0.9, z - 0.05, z + 0.05], 'blue', { pattern: 'sign', text, ink: 'gold', room: own });
    title(-7.9, 2, 'Kings', entrance, true);
    title(7.9, 2, 'Treasures', entrance, true);
    title(-5.4, -7.9, 'Ships', entrance);
    title(5.4, -7.9, 'Ships', entrance);
    title(-23.4, 2, 'Scribes', kings, true);
    title(-19, -7.9, 'Giants', kings, false, 6.7);
    title(23.4, 2, 'Daily life', treasure, true);
    title(18, -7.9, 'Theatre', treasure);
    /** A statue on a plinth with its board. @param {string} name @param {number} x @param {number} z @param {number} size @param {number} own room @param {number} [turn] @param {number} [high] */
    const show = (name, x, z, size, own, turn = 0, high = 0.9) => {
      box([x - 0.55, x + 0.55, base, base + high, z - 0.55, z + 0.55], 'basalt', { pattern: 'marble', solid: true, room: own });
      box([x - 0.6, x + 0.6, base + high, base + high + 0.05, z - 0.6, z + 0.6], 'gold', { pattern: 'metal', room: own });
      use(name, x, base + high + 0.05, z, size, { turn, room: own });
    };
    /** The same behind glass. @param {string} name @param {number} x @param {number} z @param {number} size @param {number} own @param {number} [turn] @param {number} [wide] */
    const keep = (name, x, z, size, own, turn = 0, wide = 1.1) => {
      use('glassCase', x, base, z, wide, { room: own });
      use(name, x, base + 1.05 * wide, z, size, { turn, room: own });
    };
    // --- Entrance: a king 10 m high, and the desk ---
    use('standingKing', 0, base, -4.8, 3.9, { room: entrance });
    use('lion', 5.8, base, 6.6, 1.25, { mirror: 'x', room: entrance });
    use('rope', -2.2, base, -1.4, 1, { rows: [[3, 1.5, 0, 0]], room: entrance });
    blurb('Kings of Aegypt', 2.9, base, -1.2, { room: entrance });
    box([-7.4, -5.2, base, 2.2, 1.6, 2.5], 'wood', { pattern: 'wood', solid: true, room: entrance });
    box([-7.5, -5.1, 2.2, 2.28, 1.5, 2.6], 'marble', { room: entrance });
    box([-7.2, -5.4, 1.4, 1.95, 2.5, 2.53], 'blue', { pattern: 'sign', text: 'Tickets', ink: 'gold', room: entrance });
    box([-1.5, 1.5, base, base + 0.03, 0, 9.6], 'red', { pattern: 'rug', room: entrance });
    for (const x of [-7.96, 7.96]) box([x - 0.03, x + 0.03, 6.8, 11, -7.9, 9.9], 'casing', { pattern: 'glyphs', extra: 1.4, room: entrance });
    use('torch', -8, 4.4, -4.5, 1.3, { turn: 1, room: entrance });
    use('torch', 8, 4.4, -4.5, 1.3, { turn: 3, room: entrance });
    // --- Kings: three coffins, and those who lay in them ---
    use('coffin', -20.6, base, 2.4, 1.25, { rows: [[2, 9, 0, 0]], room: kings });
    use('coffin', -16.2, base, 3.4, 1.4, { room: kings });
    for (const x of [-21.8, -10.2]) use('standingKing', x, base, 8.4, 1.45, { turn: 2, room: kings });
    use('seatedKing', -16, base, 8.2, 1.5, { turn: 2, room: kings });
    use('rope', -22.5, base, 0.4, 1, { rows: [[9, 1.5, 0, 0]], room: kings });
    blurb('Coffins of gold', -18.4, base, -0.2, { turn: 2, room: kings });
    use('papyrus', -14, 2, -7.9, 1.3, { rows: [[2, 3.6, 0, 0]], room: kings });
    keep('regalia', -10.4, -4.8, 1.1, kings);
    blurb('Crook and flail', -11.6, base, -4, { turn: 1, room: kings });
    // --- Scribes: papyri on all walls, and heads on plinths ---
    use('papyrus', -36, 1.6, -7.9, 1.3, { rows: [[3, 4.2, 0, 0]], room: scribes });
    use('papyrus', -39.5, 1.6, -3, 1.3, { rows: [[2, 0, 0, 4.4]], turn: 1, room: scribes });
    blurb('Scribes and papyri', -37.6, base, -5.8, { turn: 1, room: scribes });
    for (const [x, name, size, text] of /** @type {[number, string, number, typeof import('../../script/blurbs.js').TITLES[number]][]} */ ([[-35.6, 'queen', 1.9, 'Queen with the blue crown'], [-31.8, 'cat', 1.35, 'Cat of Bastet'], [-28, 'falconJar', 1.9, 'Jars for eternity']])) {
      show(name, x, 1, size, scribes);
      blurb(text, x + 1.2, base, 1.4, { room: scribes });
    }
    use('tub', -38, base, 8.6, 0.9, { room: scribes, rows: [[2, 13, 0, 0]] });
    use('bench', -32, base, 7.2, 1.2, { room: scribes });
    box([-39.46, -39.4, base + 0.2, 7.4, 4.6, 9.6], 'casing', { pattern: 'glyphs', extra: 1.2, room: scribes });
    blurb('Writing on walls', -37.4, base, 6.4, { turn: 1, room: scribes });
    // --- Treasures: the mask in the middle, gold and blue all around ---
    use('glassCase', 16, base, 1.4, 1.3, { room: treasure });
    use('mask', 16, base + 1.37, 1.4, 1.5, { room: treasure });
    blurb('Golden mask', 17.6, base, 3, { room: treasure });
    use('rope', 13.7, base, 3.8, 1, { rows: [[2, 1.5, 0, 0]], room: treasure });
    keep('wingedScarab', 10.8, -5.8, 0.95, treasure);
    blurb('Winged beetle', 12.1, base, -5, { room: treasure });
    keep('humanJar', 14, -5.8, 1.7, treasure);
    keep('ankh', 22, -5.8, 0.8, treasure);
    blurb('Key of life', 21, base, -4.6, { room: treasure });
    use('jackal', 20.6, base, 6.4, 1.25, { turn: 3, room: treasure });
    blurb('Anubis', 19.2, base, 4.9, { turn: 3, room: treasure });
    show('falcon', 10.6, 7.6, 1.2, treasure, 2, 0.4);
    blurb('Falcon of Edfu', 12, base, 7.2, { turn: 2, room: treasure });
    use('wings', 12, 5.2, -7.9, 0.9, { room: treasure });
    // --- Daily life: a chariot with its horses, the blue hippo, jars ---
    use('chariot', 31.6, base, -4.6, 1.3, { room: daily });
    use('horse', 30.95, base, -0.6, 1.05, { rows: [[2, 1.3, 0, 0]], room: daily });
    use('rope', 28.6, base, 2.2, 1, { rows: [[4, 1.5, 0, 0]], room: daily });
    blurb('The war chariot', 34, base, 3, { room: daily });
    show('hippo', 37.4, -4.8, 1.15, daily);
    blurb('The blue hippo', 36, base, -4, { room: daily });
    use('amphora', 26, base, -6.9, 1.9, { rows: [[3, 1.1, 0, 0]], room: daily });
    blurb('Vases of the harbour', 26, base, -5.2, { room: daily });
    use('papyrus', 39.5, 1.6, 4, 1.3, { turn: 3, room: daily });
    use('tub', 25.4, base, 8.6, 0.9, { rows: [[2, 12.6, 0, 0]], room: daily });
    use('bench', 32, base, 8.4, 1.2, { turn: 2, room: daily });
    // --- The ship ---
    use('ship', 0, base + 0.3, -16.5, 1.35, { room: ships });
    use('rope', -11, base, -11.6, 1, { rows: [[14, 1.5, 0, 0]], room: ships });
    use('rope', -11, base, -21.4, 1, { rows: [[14, 1.5, 0, 0]], room: ships });
    blurb('Ship of Khufu', -3, base, -10.8, { room: ships });
    // --- Giants: four kings 9 m high, a sphinx between them, and a story carved over both long walls ---
    use('seatedKing', -36.4, base, -14, 4, { rows: [[4, 0, 0, -9]], turn: 1, room: giants });
    use('sphinx', -24.4, base, -30, 1.9, { room: giants });
    blurb('The Great Sphinx', -24.4, base, -24.4, { room: giants });
    use('falcon', -18.4, base, -43, 2.6, { turn: 3, room: giants });
    use('falcon', -29.6, base, -44, 2.6, { room: giants });
    box([-15.56, -15.5, base + 0.6, 13.4, -45.6, -9.4], 'casing', { pattern: 'glyphs', extra: 2.5, room: giants });
    box([-15.6, -15.5, base + 0.3, base + 0.6, -45.8, -9.2], 'gold', { pattern: 'metal', room: giants, rows: [[2, 0, 12.3, 0]] });
    box([-39, -16, 9, 13.6, -45.96, -45.9], 'casing', { pattern: 'glyphs', extra: 2.25, room: giants });
    blurb('The hall of giants', -20.6, base, -11.4, { turn: 2, room: giants });
    blurb('Writing on walls', -17, base, -26, { turn: 3, room: giants });
    use('torch', -15.5, 5, -14, 2, { turn: 3, rows: [[4, 0, 0, -9]], room: giants });
    use('brazier', -31.6, base, -18.5, 1.6, { rows: [[3, 0, 0, -9]], room: giants });
    use('rope', -30.6, base, -26.4, 1, { rows: [[2, 1.5, 0, 0]], room: giants });
    use('bench', -20, base, -18, 1.3, { turn: 1, room: giants });
    // --- The way down, with the two who fight on its walls ---
    for (const x of [15.03, 20.97]) box([x - 0.03, x + 0.03, -3, 5.4, -23.9, -10.2], 'linen', { pattern: 'glyphs', extra: 11.4, room: stairs });
    use('torch', 21, 3.4, -12, 1.2, { turn: 3, room: stairs });
    use('torch', 21, -2.6, -27, 1.2, { turn: 3, room: stairs });
    box([15.7, 20.3, -3.1, -1.7, -31.96, -31.9], 'black', { pattern: 'sign', text: 'Horus and Seth', ink: 'gold', room: stairs });
    blurb('Horus and Seth', 19.6, cellar, -30.6, { room: stairs });
    // --- The theatre: a screen 16 m wide, red curtains, and five rows of chairs ---
    box([-8, 8.4, cellar + 0.9, -1.1, -45.9, -45.8], 'black', { pattern: 'movie', room: theatre });
    box([-8.4, 8.8, cellar + 0.5, cellar + 0.9, -45.95, -45.6], 'gold', { pattern: 'metal', room: theatre });
    box([-8.4, 8.8, -1.1, -0.8, -45.95, -45.6], 'gold', { pattern: 'metal', room: theatre });
    box([-11.8, -8.4, cellar, -0.8, -45.8, -45.3], 'red', { pattern: 'cloth', extra: 9, room: theatre, rows: [[2, 20.6, 0, 0]] });
    box([-9, 9.4, cellar, cellar + 0.5, -45.9, -43.4], 'wood', { pattern: 'wood', solid: true, room: theatre });
    use('chair', -7.2, cellar, -38.4, 1.15, { rows: [[9, 0.9, 0, 0], [5, 0, 0, 2.2]], turn: 2, room: theatre });
    use('chair', 1.4, cellar, -38.4, 1.15, { rows: [[9, 0.9, 0, 0], [5, 0, 0, 2.2]], turn: 2, room: theatre });
    use('torch', -13.5, cellar + 1.8, -30, 1, { turn: 1, rows: [[2, 0, 0, -8]], room: theatre });
    spot('film', 0.6, cellar + 1.6, -37);
    // --- Outside: two long rows of columns, a pyramid of glass and gold over the entrance, and giants at the door ---
    for (const [x0, x1, z0, z1] of [[-41, -8, -8, 14.6], [8, 41, -9.2, 14.6], [-8, 8, 10, 14.6]]) box([x0, x1, 8.9, 10.3, z0, z1], 'marble', { pattern: 'marble' });
    box([-15, 15, 10.15, 11.2, -24.6, -8], 'marble', { pattern: 'marble' });
    box([-41, -14, 15.15, 16.4, -47.5, -7.6], 'marble', { pattern: 'marble' });
    box([-41.6, -13.4, 16.4, 17.2, -48, -7], 'marbleDark');
    addFrieze(building, [-40, -15, -46.5, -7.9], 11.6, 13.8, 'marble', 2.1);
    for (const [x0, x1, z0, z1] of [[-41.5, -8, -8, 15.1], [8, 41.5, -9.7, 15.1], [-8, 8, 10, 15.1]]) box([x0, x1, 10.3, 10.8, z0, z1], 'marbleDark');
    // The entrance is higher than the halls around it.
    wall('x', -8, 1, [-8.5, 8.5, 9, 13], -1, entrance);
    wall('z', -8, 1, [-8.5, 10.5, 9, 13], -1, entrance);
    wall('z', 8.5, 1, [-8.5, 10.5, 9, 13], entrance, -1);
    box([-41.1, 41.1, 9.05, 10.15, 14.5, 14.72], 'linen', { pattern: 'glyphs', extra: 11.05, level: 2 });
    use('column', 12, 1.05, 13.4, 0.8, { mirror: 'x', rows: [[7, 4.5, 0, 0]] });
    taper([3, 11, 1, 15.4, 10.6, 15], 0.7, 0.5, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([4.4, 9.6, 2.4, 8.4, 14.86, 15.02], 'marble', { pattern: 'glyphs', extra: 1.2, mirror: 'x', level: 2 });
    box([-4, 4, 9.2, 15, 10.9, 14.6], 'marble', { pattern: 'marble' });
    box([-10.4, 10.4, 15.4, 16, 10.8, 14.8], 'marbleDark');
    sign([-9.6, 9.6, 10.9, 13.2, 14.62, 14.9], 'National Museum', 'blue', { ink: 'gold' });
    sign([-6, 6, 9, 10.8, 14.7, 14.92], 'of Aegypt', 'blue', { ink: 'gold' });
    use('wings', 0, 13.8, 14.75, 1.2);
    taper([-8, 8, 12.8, 22, -8, 8], 8, 8, 'glass', { pattern: 'facade', extra: 2 });
    taper([-1.6, 1.6, 20.3, 22.3, -1.6, 1.6], 1.6, 1.6, 'gold', { pattern: 'metal', level: 2 });
    use('seatedKing', 12.4, 0.17, 18.6, 4.2, { mirror: 'x' });
    use('obelisk', 18.4, 0.17, 20, 1.3, { mirror: 'x' });
    use('sphinx', 6, 0.17, 24, 1, { mirror: 'x', rows: [[2, 0, 0, 5]] });
    use('lantern', 9.6, 0.17, 25, 1.15, { mirror: 'x', rows: [[4, 10, 0, 0]] });
    use('tub', 21, 0.17, 22, 1.1, { mirror: 'x', rows: [[4, 8, 0, 0]] });
    use('bench', 27, 0.17, 30.5, 1.1, { mirror: 'x', rows: [[3, 9, 0, 0]], turn: 2 });
    use('flag', 11.6, 0.17, 30, 1.4, { mirror: 'x' });
    use('banner', 37.6, 1.4, 14.9, 0.72, { mirror: 'x' });
    use('brazier', 8.2, 1.05, 16, 1.8, { mirror: 'x' });
  },
};
