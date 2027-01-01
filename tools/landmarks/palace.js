// The Palace of the Pharaoh, 210 m wide: a gate of two towers, a court with a pool to swim in, state rooms in the left wing that everybody may visit, the family's rooms on the right, and the throne hall at the end.
// The throne hall and the right wing are locked, but not hidden: through their high windows people can see inside, as far as the throne.
import { addFrieze } from './mall.js';

/** @typedef {import('./kit.js').Color} Color */
/** @type {import('./kit.js').Source} */
export const PALACE = {
  name: 'Palace of the Pharaoh', area: [-108, 108, -84, 88], top: 62, reach: [60, 560], ground: 'paved',
  bodies: [[-29, 29, 27, -74, -18], [66, 96, 12.6, -48, 46], [-96, -66, 12.6, -48, 46], [16, 50, 26, 69, 79], [-50, -16, 26, 69, 79]],
  trees: [
    { at: [18.5, 8, 0.3], plant: 'date palm', size: 1.1, mirror: true, rows: [[6, 0, 0, 9.5]] },
    { at: [34, 5, 0.3], plant: 'sycamore fig', size: 0.8, mirror: true, rows: [[5, 0, 0, 12.5]] },
    { at: [45, 10, 0.3], plant: 'olive', size: 0.9, mirror: true, rows: [[5, 0, 0, 11]] },
    { at: [25, 4, 0.3], plant: 'henna', size: 1, mirror: true, rows: [[11, 0, 0, 5.2], [2, 15, 0, 0]] },
    { at: [-91.6, -44, 1.9], plant: 'henna', size: 0.8, rows: [[2, 21, 0, 0]] },
    { at: [70, 40, 1.9], plant: 'henna', size: 0.8, rows: [[2, 21, 0, 0]] },
  ],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, pit } = building;
    const paving = /** @type {const} */ ({ pattern: 'paving', level: 2 });
    // --- The ground, around the pool ---
    const [poolX, pool0, pool1] = [9, 8, 58];
    for (const [x0, x1, z0, z1] of [[-108, 108, -84, pool0], [-108, 108, pool1, 88], [-108, -poolX, pool0, pool1], [poolX, 108, pool0, pool1]]) box([x0, x1, 0, 0.17, z0, z1], 'paving', paving);
    pit([-poolX, poolX, pool0, pool1], -1.7, -0.12);
    box([-poolX, poolX, -2, -1.7, pool0, pool1], 'turquoise', { pattern: 'tiles', level: 2 });
    box([-3, 3, -1.7, -1.69, pool0 + 3, pool1 - 3], 'blue', { pattern: 'rug', level: 1 });
    box([-poolX, poolX, -0.14, -0.12, pool0, pool1], 'water', { pattern: 'pool', level: 2 });
    for (const [x0, x1, z0, z1] of [[-poolX - 1, poolX + 1, pool0 - 1, pool0], [-poolX - 1, poolX + 1, pool1, pool1 + 1], [-poolX - 1, -poolX, pool0, pool1], [poolX, poolX + 1, pool0, pool1]]) box([x0, x1, -1.9, 0.3, z0, z1], 'marble', { pattern: 'marble', level: 2, floor: true });
    steps([-poolX, -poolX + 3, -1.7, 0.2, pool1 - 7, pool1], 'marble', { turn: 2 }); // a way out of the water
    for (const z of [18, 33, 48]) {
      round(0, -1.7, z, 1.5, 2, 'papyrus', 'marble', { pattern: 'marble', level: 2 });
      round(0, 0.3, z, 0.5, 2.6, 'cone', 'white', { pattern: 'water', level: 1 });
    }
    // --- The throne hall ---
    const hall = 2.5;
    box([-36, 36, 0.1, hall - 0.05, -80, -8], 'marbleDark', { pattern: 'marble', solid: true, floor: true });
    steps([-26, 26, 0.17, hall - 0.05, -8, -2], 'marble');
    const near = room([-26, 26, -44, -18], hall, 22, { floor: 'limestone', lamp: 8, ceiling: 'blue' });
    const far = room([-26, 26, -72, -44.2], hall, 22, { floor: 'limestone', lamp: 8, ceiling: 'blue' });
    /** @type {[import('./kit.js').Building['walls'][0]['openings'][0]['kind'], number, number, number, number][]} */
    const views = [-22, -16.4, -10.8, 10.8, 16.4, 22].map((x) => ['tall', x, 3.4, 0.7, 12]);
    wall('x', -17.5, 1, [-27, 27, hall - 0.1, 25], near, -1, [...views, ['gate', 0, 5.6, 0.05, 10.5]], { thick: 0.7 });
    wall('x', -44, 1, [-27, 27, hall - 0.1, 22], far, near, [['arch', 0, 51, 0.1, 19]], { thick: 0.2, pattern: 'plain' });
    wall('z', 27, 1, [-73, -17.5, hall - 0.1, 25], near, -1, [['tall', -24, 3, 9, 17], ['tall', -32, 3, 9, 17], ['tall', -40, 3, 9, 17]], { thick: 0.9 });
    wall('z', -27, -1, [-73, -17.5, hall - 0.1, 25], near, -1, [['tall', -24, 3, 9, 17], ['tall', -32, 3, 9, 17], ['tall', -40, 3, 9, 17]], { thick: 0.9 });
    wall('x', -73, -1, [-27, 27, hall - 0.1, 25], far, -1, [], { thick: 0.9 });
    const court = { room: near };
    const throne = { room: far };
    for (const own of [court, throne]) {
      const z = own === court ? -24 : -50;
      use('column', 9.6, hall, z, 1.9, { mirror: 'x', rows: [[2, 0, 0, -13], [2, 10, 0, 0]], ...own });
      use('torch', -26, hall + 5, z - 6, 2.2, { turn: 1, ...own });
      use('torch', 26, hall + 5, z - 6, 2.2, { turn: 3, ...own });
      use('brazier', 6.2, hall, z + 1, 2, { mirror: 'x', rows: [[2, 0, 0, -12]], ...own });
    }
    box([-3.4, 3.4, hall, hall + 0.03, -43.9, -18.4], 'red', { pattern: 'rug', ...court });
    box([-3.4, 3.4, hall, hall + 0.03, -60, -44.2], 'red', { pattern: 'rug', ...throne });
    use('guard', 5, hall, -28, 1.35, { mirror: 'x', rows: [[2, 0, 0, -9]], ...court });
    for (const [i, wide] of [11, 9, 7, 5.4].entries()) box([-wide, wide, hall + i * 0.4, hall + (i + 1) * 0.4, -71.9, -58 - i * 1.5], i % 2 ? 'gold' : 'marble', { pattern: 'marble', solid: true, ...throne });
    use('throne', 0, hall + 1.6, -66.6, 2.1, throne);
    use('guard', 7.2, hall + 0.8, -64, 1.7, { mirror: 'x', ...throne });
    use('lion', 9.4, hall, -56, 1.7, { mirror: 'x', ...throne });
    use('wings', 0, hall + 9.6, -71.8, 2.9, throne);
    box([-15, 15, hall + 6, hall + 17, -71.96, -71.9], 'casing', { pattern: 'glyphs', extra: 12.6, ...throne });
    use('banner', 20.4, hall + 6, -71.9, 1.25, { mirror: 'x', ...throne });
    use('ankh', 12.6, hall, -66, 2.6, { mirror: 'x', ...throne });
    // Its outside: walls that lean, a second storey with gardens, and a pyramid of gold.
    taper([27, 33, hall - 0.1, 25, -76, -14], 3, 2, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    taper([-33, 33, hall - 0.1, 25, -79, -72.6], 3, 2, 'marble', { pattern: 'marble', solid: true });
    box([-31, 31, 25, 27.4, -76, -14.4], 'marble', { pattern: 'marble' });
    box([-32, 32, 27.4, 28.5, -77, -13.4], 'marbleDark');
    addFrieze(building, [-31, 31, -76, -14.4], 25.2, 27, 'linen', 11.75);
    box([-27, 27, 15.6, 19.6, -17.5, -17.3], 'marble', { pattern: 'glyphs', extra: 1.95, level: 2 });
    use('column', -25, hall - 0.05, -11.4, 2.25, { rows: [[4, 5.6, 0, 0], [2, 33.2, 0, 0]] });
    use('standingKing', 5.6, hall, -12.8, 4.6, { mirror: 'x' });
    sign([-13, 13, 25.2, 28.6, -9.2, -8.7], 'PHARAOH', 'blue', { ink: 'gold', level: 2 }); // on the porch, in front of all columns
    box([-31.4, 31.4, 24.6, 25.2, -15, -8.6], 'marbleDark');
    use('wings', 0, 14.2, -17.2, 3.4);
    taper([-21, 21, 28.5, 42, -66, -24], 1.6, 1.6, 'marble', { pattern: 'marble' });
    addFrieze(building, [-20.2, 20.2, -65.2, -24.8], 37, 39, 'marble', 1.95);
    box([-20, 20, 42, 43.2, -65, -25], 'marbleDark');
    taper([-19, 19, 43.2, 61, -64, -26], 18.6, 18.6, 'gold', { pattern: 'metal' });
    for (const x of [-17.2, -8.6, 0, 8.6, 17.2]) box([x - 1.6, x + 1.6, 31, 36, -24.6, -24.35], 'sky', { pattern: 'window', extra: 0.3, level: 2 });
    box([22, 30.4, 28.4, 29.3, -74, -16], 'green', { pattern: 'leaves', mirror: 'x', level: 2 }); // gardens on the roof
    // --- Left wing: three state rooms in a row, open to visitors ---
    const floor = 1.3;
    const visitors = { floor: /** @type {Color} */ ('floorBlue'), lamp: 5.4 };
    const welcome = room([-94, -70, 18, 44], floor, 11.4, visitors);
    const feast = room([-94, -70, -14, 17.5], floor, 11.4, { floor: 'floorRed', lamp: 5.4, ceiling: 'sky' });
    const council = room([-94, -70, -46, -14.5], floor, 11.4, { floor: 'wood', pattern: 'wood', lamp: 5.4, ceiling: 'blue' });
    const family = room([70, 94, 0.3, 44], floor, 11.4, { floor: 'floorBlue', lamp: 5.4, ceiling: 'sky' });
    const bedroom = room([70, 94, -46, -0.2], floor, 11.4, { floor: 'floorRed', lamp: 5.4, ceiling: 'blue' });
    /** Windows along a wall. @param {number} from @param {number} to @param {number} count @returns {[import('./kit.js').Building['walls'][0]['openings'][0]['kind'], number, number, number, number][]} */
    const windows = (from, to, count) => Array.from({ length: count }, (_, i) => ['tall', from + ((i + 0.5) / count) * (to - from), 2.6, 0.9, 7.4]);
    wall('z', -69.4, 1, [17.6, 44.6, 1.2, 12.6], welcome, -1, [['door', 31, 2.2, 0.1, 3.4], ...windows(18, 28, 2), ...windows(34, 44, 2)]);
    wall('z', -69.4, 1, [-14.4, 17.6, 1.2, 12.6], feast, -1, windows(-14, 17.5, 5));
    wall('z', -69.4, 1, [-46.6, -14.4, 1.2, 12.6], council, -1, windows(-46, -14.5, 5));
    wall('z', 69.4, -1, [0, 44.6, 1.2, 12.6], family, -1, windows(0.3, 44, 7));
    wall('z', 69.4, -1, [-46.6, 0, 1.2, 12.6], bedroom, -1, windows(-46, -0.2, 7));
    for (const [side, parts] of /** @type {[number, [number, number, number][]][]} */ ([[-1, [[17.6, 44.6, welcome], [-14.4, 17.6, feast], [-46.6, -14.4, council]]], [1, [[0, 44.6, family], [-46.6, 0, bedroom]]]])) {
      for (const [z0, z1, own] of parts) wall('z', side * 94.6, side, [z0, z1, 1.2, 12.6], own, -1, [['tall', (z0 + z1) / 2, 2.6, 1, 7.4]]);
      wall('x', 44.6, 1, [Math.min(side * 69.4, side * 94.6), Math.max(side * 69.4, side * 94.6), 1.2, 12.6], parts[0][2], -1, [['tall', side * 77, 2.6, 1, 7.4], ['tall', side * 87, 2.6, 1, 7.4]]);
      wall('x', -46.6, -1, [Math.min(side * 69.4, side * 94.6), Math.max(side * 69.4, side * 94.6), 1.2, 12.6], parts[parts.length - 1][2], -1);
    }
    wall('x', 18, 1, [-94.6, -69.4, 1.2, 12], feast, welcome, [['arch', -82, 5, 0.1, 6]], { pattern: 'plain' });
    wall('x', -14, 1, [-94.6, -69.4, 1.2, 12], council, feast, [['arch', -82, 5, 0.1, 6]], { pattern: 'plain' });
    wall('x', 0.3, 1, [69.4, 94.6, 1.2, 12], bedroom, family, [['arch', 82, 5, 0.1, 6]], { pattern: 'plain' });
    // The hall where guests wait: statues, sofas, a carved wall.
    const inWelcome = { room: welcome };
    box([-84.5, -79.5, floor, floor + 0.03, 18.6, 43], 'red', { pattern: 'rug', ...inWelcome });
    use('standingKing', -92, floor, 21, 2, { turn: 1, ...inWelcome });
    use('standingKing', -92, floor, 41, 2, { turn: 1, ...inWelcome });
    box([-93.96, -93.9, 2.4, 9.6, 24, 38], 'casing', { pattern: 'glyphs', extra: 1.75, ...inWelcome });
    for (const z of [27, 35]) {
      box([-91.6, -90.4, floor, floor + 0.45, z - 1.8, z + 1.8], 'gold', { pattern: 'wood', solid: true, ...inWelcome });
      box([-91.5, -90.5, floor + 0.45, floor + 0.65, z - 1.7, z + 1.7], 'blue', { pattern: 'rug', ...inWelcome });
      box([-91.8, -91.5, floor + 0.3, floor + 1.3, z - 1.8, z + 1.8], 'gold', { pattern: 'wood', ...inWelcome });
      round(-88.6, floor, z, 0.5, 0.5, 'papyrus', 'gold', { pattern: 'metal', ...inWelcome });
      use('amphora', -88.6, floor + 0.5, z, 0.8, inWelcome);
    }
    use('column', -87, floor, 22, 1.01, { rows: [[2, 10, 0, 0], [2, 0, 0, 18]], ...inWelcome });
    use('torch', -70, floor + 3.2, 24, 1.4, { turn: 3, ...inWelcome });
    // The feast: a table 16 m long, laid with gold.
    const inFeast = { room: feast };
    box([-83.6, -80.4, floor + 0.78, floor + 0.9, -8, 12], 'wood', { pattern: 'wood', solid: true, ...inFeast });
    box([-82.5, -81.5, floor + 0.9, floor + 0.92, -7.8, 11.8], 'red', { pattern: 'rug', ...inFeast });
    for (const z of [-7, 2, 11]) box([-83.2, -80.8, floor, floor + 0.78, z - 0.25, z + 0.25], 'gold', { pattern: 'wood', solid: true, ...inFeast });
    use('chair', -84.4, floor, -6.6, 1.2, { rows: [[10, 0, 0, 1.9]], turn: 1, ...inFeast });
    use('chair', -79.6, floor, -6.6, 1.2, { rows: [[10, 0, 0, 1.9]], turn: 3, ...inFeast });
    for (const x of [-83.1, -80.9]) {
      round(x, floor + 0.9, -6.6, 0.22, 0.04, 'plate', 'gold', { pattern: 'metal', rows: [[10, 0, 0, 1.9]], ...inFeast });
      round(x + (x < -82 ? 0.35 : -0.35), floor + 0.9, -6.2, 0.06, 0.18, 'lotus', 'gold', { pattern: 'metal', rows: [[10, 0, 0, 1.9]], ...inFeast });
    }
    for (const z of [-4, 2, 8]) {
      round(-82, floor + 0.9, z, 0.5, 0.25, 'bowl', 'gold', { pattern: 'metal', ...inFeast });
      round(-82, floor + 1.05, z, 0.42, 0.3, 'dome', 'red', inFeast);
      round(-82, floor + 0.9, z + 2.4, 0.07, 0.7, 'pole', 'gold', { pattern: 'metal', ...inFeast });
      round(-82, floor + 1.6, z + 2.4, 0.09, 0.2, 'cone', 'gold', { pattern: 'glow', extra: 1, ...inFeast });
    }
    use('falcon', -92.4, floor, -10, 1.7, { turn: 1, rows: [[2, 0, 0, 23.5]], ...inFeast });
    use('amphora', -92.6, floor, -3.5, 2.2, { rows: [[6, 0, 0, 2]], ...inFeast });
    use('papyrus', -94, 3, -5, 2, { turn: 1, rows: [[3, 0, 0, 7]], ...inFeast });
    use('banner', -76, 4.2, 17.4, 0.65, { turn: 2, rows: [[2, -12, 0, 0]], ...inFeast });
    // The council: the map of the Two Lands on a table, scrolls in the walls, and a smaller throne.
    const inCouncil = { room: council };
    round(-82, floor, -30, 3.4, 0.85, 'pole', 'wood', { pattern: 'wood', ...inCouncil });
    box([-84.2, -79.8, floor, floor + 0.8, -32.2, -27.8], 'wood', { solid: true, ...inCouncil });
    round(-82, floor + 0.85, -30, 3.6, 0.08, 'pole', 'gold', { pattern: 'metal', ...inCouncil });
    box([-84, -80, floor + 0.93, floor + 0.95, -32, -28], 'lawn', { pattern: 'lawn', ...inCouncil });
    box([-82.2, -81.8, floor + 0.94, floor + 0.96, -32, -28], 'water', { pattern: 'water', ...inCouncil });
    for (const [x, z] of [[-83.2, -28.8], [-82.8, -29.3], [-83.4, -29.6]]) taper([x - 0.2, x + 0.2, floor + 0.95, floor + 1.2, z - 0.2, z + 0.2], 0.2, 0.2, 'limestone', inCouncil);
    for (let i = 0; i < 8; i++) {
      const turn = (i / 8) * Math.PI * 2;
      round(-82 + Math.cos(turn) * 4.6, floor, -30 + Math.sin(turn) * 4.6, 0.3, 0.5, 'papyrus', 'gold', { pattern: 'metal', ...inCouncil });
      round(-82 + Math.cos(turn) * 4.6, floor + 0.5, -30 + Math.sin(turn) * 4.6, 0.34, 0.14, 'cushion', i % 2 ? 'red' : 'blue', inCouncil);
    }
    use('throne', -82, floor, -43.4, 1.25, inCouncil);
    use('guard', -85.4, floor, -43, 1.15, { rows: [[2, 6.8, 0, 0]], ...inCouncil });
    box([-93.9, -93.2, floor, floor + 4, -40, -18], 'wood', { pattern: 'wood', solid: true, ...inCouncil });
    box([-93.3, -93.1, floor + 0.3, floor + 0.9, -39.6, -18.4], 'linen', { pattern: 'scales', rows: [[4, 0, 0.95, 0]], ...inCouncil });
    use('tub', -91.6, floor, -44, 1, { rows: [[2, 21, 0, 0]], ...inCouncil });
    use('torch', -70, floor + 3.2, -31, 1.4, { turn: 3, ...inCouncil });
    // --- Right wing: where the family lives. Nobody gets in, but there is a light in the window ---
    const inFamily = { room: family };
    box([76, 88, floor, floor + 0.03, 12, 34], 'blue', { pattern: 'rug', ...inFamily });
    for (const z of [16, 30]) {
      box([78, 86, floor, floor + 0.4, z - 0.6, z + 0.6], 'gold', { pattern: 'wood', ...inFamily });
      box([78.1, 85.9, floor + 0.4, floor + 0.65, z - 0.55, z + 0.55], 'red', { pattern: 'cloth', extra: 9, ...inFamily });
    }
    round(82, floor, 23, 1.2, 0.55, 'papyrus', 'gold', { pattern: 'metal', ...inFamily });
    use('cat', 82, floor + 0.55, 23, 1, { turn: 3, ...inFamily });
    use('cat', 73, floor, 20, 1.2, { turn: 3, ...inFamily });
    use('hippo', 74, floor, 27, 1, { turn: 3, ...inFamily });
    use('papyrus', 94, 3, 14, 2, { turn: 3, rows: [[3, 0, 0, 8]], ...inFamily });
    use('tub', 70.9, floor, 40, 1, { rows: [[2, 20.4, 0, 0]], ...inFamily });
    use('column', 76, floor, 8, 1.01, { rows: [[2, 12, 0, 0], [2, 0, 0, 30]], ...inFamily });
    const inBedroom = { room: bedroom };
    box([86, 93, floor, floor + 0.5, -28, -20], 'gold', { pattern: 'metal', ...inBedroom }); // a bed as big as a room
    box([86.2, 92.8, floor + 0.5, floor + 0.95, -27.7, -20.3], 'linen', inBedroom);
    box([86.2, 90.6, floor + 0.9, floor + 1, -27.7, -20.3], 'red', { pattern: 'rug', ...inBedroom });
    box([93, 93.5, floor, floor + 3.4, -28.4, -19.6], 'gold', { pattern: 'glyphs', extra: 0.8, ...inBedroom });
    for (const z of [-28.2, -19.8]) for (const x of [86.2, 92.8]) round(x, floor, z, 0.16, 5, 'papyrus', 'gold', { pattern: 'metal', ...inBedroom });
    box([86, 93, floor + 5, floor + 5.3, -28.4, -19.6], 'blue', { pattern: 'cloth', extra: 9, ...inBedroom });
    use('lion', 80, floor, -28, 1.1, { turn: 3, rows: [[2, 0, 0, 8]], ...inBedroom });
    use('jackal', 74, floor, -40, 1.2, { turn: 1, ...inBedroom });
    use('mask', 72.4, floor + 1, -10, 1.3, { turn: 3, ...inBedroom });
    round(72.4, floor, -10, 0.5, 1, 'papyrus', 'basalt', inBedroom);
    use('brazier', 76, floor, -24, 1.5, inBedroom);
    // --- Both wings from outside ---
    for (const side of [-1, 1]) {
      const put = (/** @type {number} */ a, /** @type {number} */ b) => [Math.min(side * a, side * b), Math.max(side * a, side * b)];
      box([...put(62, 97), 0.1, floor - 0.05, -49, 47], 'marbleDark', { pattern: 'marble', floor: true, solid: false, level: 2 });
      box([...put(61.3, 97.6), 12.6, 13.8, -49.6, 47.6], 'marbleDark');
      box([...put(62, 69.6), 10.8, 12.6, -48, 46.4], 'marble', { pattern: 'marble' });
      box([...put(61.8, 62), 10.95, 12.45, -48, 46.4], 'linen', { pattern: 'glyphs', extra: 11.45, level: 2 });
      use('column', side * 64, floor - 0.05, -45, 0.96, { rows: [[16, 0, 0, 6]] });
      taper([...put(73, 92), 13.8, 18, -40, 38], 1.4, 1.4, 'marble', { pattern: 'marble' });
      box([...put(66.4, 69.2), 13.7, 14.6, -47, 45], 'green', { pattern: 'leaves', level: 2 });
      box([...put(94.6, 94.8), 2.4, 9.8, -44, 42], 'marble', { pattern: 'glyphs', extra: 1.8, level: 2 });
      // Galleries that join the wings to the throne hall.
      box([...put(32, 70), 0.1, 11, -64, -44], 'marble', { pattern: 'marble', solid: true });
      box([...put(32, 70), 11, 12.2, -65, -40], 'marbleDark');
      use('column', side * 37, 0.17, -41.4, 1.08, { rows: [[6, side * 5, 0, 0]] });
      box([...put(34, 62), 7.6, 9.6, -43.98, -43.8], 'marble', { pattern: 'glyphs', extra: 1.95, level: 2 });
    }
    steps([-62, -60, 0.17, floor - 0.05, 26, 36], 'marble', { turn: 1 });
    sign([-61.9, -61.7, 8.2, 10.4, 24, 38], 'State Rooms', 'blue', { ink: 'gold' });
    use('guard', -59.4, 0.17, 23.6, 1.7, { turn: 1, rows: [[2, 0, 0, 14.8]] });
    use('guard', 59.4, 0.17, 23.6, 1.7, { turn: 3, rows: [[2, 0, 0, 14.8]] });
    // --- The gate to the Mall ---
    taper([11, 54, 0.1, 29, 67, 81], 3, 2.4, 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([13.8, 51.2, 29, 30.8, 69, 79], 'marbleDark', { mirror: 'x' });
    taper([13, 52, 22.6, 26.4, 68.6, 79.4], 0.4, 0.34, 'blue', { pattern: 'bands', mirror: 'x' });
    box([17, 48, 14, 21, 79.7, 79.9], 'marble', { pattern: 'glyphs', extra: 3.4, mirror: 'x', level: 2 });
    box([17, 48, 2.2, 9, 80.55, 80.75], 'marble', { pattern: 'glyphs', extra: 2.2, mirror: 'x', level: 2 });
    box([-13, 13, 15, 21, 69, 79], 'marble', { pattern: 'marble' });
    box([-13.6, 13.6, 21, 22.4, 68.4, 79.6], 'marbleDark');
    use('wings', 0, 16, 79.1, 3.4);
    use('seatedKing', 21, 1.2, 84.6, 6, { mirror: 'x', rows: [[2, 11, 0, 0]] });
    for (const x of [21, 32]) taper([x - 2.6, x + 2.6, 0.1, 1.25, 80.4, 88], 0.1, 0.1, 'marbleDark', { pattern: 'marble', solid: true, mirror: 'x' });
    use('obelisk', 13.4, 0.17, 85.4, 2, { mirror: 'x' });
    use('flag', 42, 0.17, 83, 2.8, { mirror: 'x', rows: [[2, 7, 0, 0]] });
    use('guard', 8.6, 0.17, 82, 2, { mirror: 'x' });
    use('brazier', 9, 0.17, 78, 2.4, { mirror: 'x' });
    // Walls around the court.
    for (const [x0, x1, z0, z1] of [[53, 104, 72, 74], [102, 104, -82, 72]]) box([x0, x1, 0.1, 8, z0, z1], 'marble', { pattern: 'marble', solid: true, mirror: 'x' });
    box([-104, 104, 0.1, 8, -84, -82], 'marble', { pattern: 'marble', solid: true });
    box([53, 104.4, 8, 8.7, 71.6, 74.4], 'marbleDark', { mirror: 'x' });
    box([56, 101, 2, 6.8, 74, 74.15], 'marble', { pattern: 'glyphs', extra: 2.3, mirror: 'x', level: 2 });
    // --- The court ---
    box([14, 54, 0.1, 0.3, 2, 60], 'lawn', { pattern: 'lawn', mirror: 'x', level: 2 });
    box([28.6, 31.4, 0.2, 0.34, 2, 60], 'paving', { pattern: 'paving', mirror: 'x', level: 2 });
    use('sphinx', 12.2, 0.17, 12, 1.05, { mirror: 'x', rows: [[5, 0, 0, 10]], turn: 3 });
    use('lantern', 29.9, 0.3, 6, 1.2, { mirror: 'x', rows: [[6, 0, 0, 10]] });
    use('lantern', 11.4, 0.17, 7, 1.2, { mirror: 'x', rows: [[6, 0, 0, 10]] });
    use('bench', 27.4, 0.3, 14, 1.3, { mirror: 'x', rows: [[4, 0, 0, 12]], turn: 1 });
    use('lion', 24, hall - 0.05, -4, 2.2, { mirror: 'x' });
    box([21.4, 26.6, 0.1, hall - 0.04, -8, -1.2], 'marbleDark', { pattern: 'marble', solid: true, mirror: 'x' });
    use('brazier', 16, hall, -9.4, 2.4, { mirror: 'x' });
  },
};
