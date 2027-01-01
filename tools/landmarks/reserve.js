// The Nile Botanical Reserve: a piece of the old river bank, kept as it was, with a pond, reeds and every tree of the valley. People walk around it on paths and over it on a bridge.
// The plants are real ones, grown by the game; see `groves`. Animals come later.
/** @type {import('./kit.js').Source} */
export const RESERVE = {
  name: 'Nile Botanical Reserve', area: [-86, 86, -62, 62], top: 14, reach: [45, 260], ground: 'open',
  bodies: [],
  ponds: [[-10, -6, 50, 27, 1.9], [30, -22, 24, 18, 1.4]],
  groves: [
    { at: [-10, -6, 52, 29], every: 2.1, size: 1, where: 'shore', plants: ['papyrus'] },
    { at: [30, -22, 25, 19], every: 2.2, size: 1, where: 'shore', plants: ['papyrus'] },
    { at: [-10, -6, 42, 21], every: 5.5, size: 1, where: 'water', plants: ['Egyptian lotus'] },
    { at: [-10, -6, 62, 38], every: 6.5, size: 1, where: 'land', plants: ['Egyptian willow', 'tamarisk', 'bush', 'henna'] },
    { at: [0, 0, 84, 60], every: 9, size: 1.1, where: 'land', plants: ['date palm', 'sycamore fig', 'Nile acacia', 'doum palm', 'date palm', 'olive'] },
    { at: [0, 0, 84, 60], every: 4.6, size: 1, where: 'land', plants: ['bush', 'henna', 'bush'] },
  ],
  trees: [{ at: [63, -13, 0.8], plant: 'date palm', size: 0.42, rows: [[4, 3.4, 0, 0], [3, 0, 0, 11]] }, { at: [64.7, -13, 0.8], plant: 'henna', size: 0.9, rows: [[3, 3.4, 0, 0], [3, 0, 0, 11]] }],
  clear: [[-4, 4, 40, 62], [-76, 52, 36, 44], [-76, -69, -53, 44], [-76, 52, -53, -46], [7, 13, -50, 40], [10, 18, -10, 0], [44, 52, -53, 44], [48, 58, -6, 2], [54, 82, -21, 17], [-70, -54, 43, 59]],
  build({ box, taper, round, sign, use, room, wall }) {
    /** @param {number[]} area */
    const path = ([x0, x1, z0, z1]) => box([x0, x1, -0.6, 0.02, z0, z1], 'paving', { pattern: 'paving', floor: true, level: 2 });
    path([-2.4, 2.4, 42, 62]);
    path([-74, 50, 38, 42]);
    path([-74, -71, -48, 38]);
    path([-74, 50, -51, -48]);
    path([46, 50, -48, 38]);
    path([50, 56, -4, 0]);
    // --- The gate ---
    for (const side of [-1, 1]) {
      taper([side * 5 - 1.6, side * 5 + 1.6, -0.5, 6.4, 57, 60], 0.4, 0.4, 'marble', { pattern: 'marble', solid: true });
      box([side * 5 - 1.3, side * 5 + 1.3, 6.4, 6.9, 57.3, 59.7], 'marbleDark', { level: 2 });
    }
    sign([-7.2, 7.2, 6.5, 8.3, 59.75, 60.1], 'Nile Botanical Reserve', 'green', { ink: 'cream' });
    box([-7.4, 7.4, 8.3, 8.5, 59.6, 60.2], 'gold', { pattern: 'metal', level: 2 });
    // A fence of reeds all around.
    for (const [x0, x1, z0, z1] of [[6.5, 85, 58.4, 58.6], [-85, -6.5, 58.4, 58.6], [-85, 85, -61, -60.8], [-85, -84.8, -61, 58.5], [84.8, 85, -61, 58.5]]) {
      box([x0, x1, -0.5, 1.5, z0, z1], 'bronze', { pattern: 'reed', solid: true, level: 2 });
      box([x0 - 0.05, x1 + 0.05, 1.5, 1.6, z0 - 0.05, z1 + 0.05], 'wood', { pattern: 'wood', level: 1 });
    }
    // --- The water, which lies under the land everywhere else ---
    box([-64, 58, -0.4, -0.38, -46, 24], 'water', { pattern: 'pool', level: 2 });
    // --- The bridge: planks on posts, high enough for a small boat ---
    const plank = /** @type {const} */ ({ pattern: 'wood', floor: true, level: 2 });
    box([8.5, 11.5, 0.5, 0.65, -40, 30], 'wood', plank);
    for (const [z0, z1, turn] of [[30, 38.2, 0], [-48.2, -40, 2]]) box([8.5, 11.5, turn ? 0.02 : 0.02, 0.35, z0, z1], 'wood', plank);
    round(8.7, -3, -38, 0.14, 4.5, 'pole', 'wood', { pattern: 'wood', solid: true, level: 2, rows: [[12, 0, 0, 6], [2, 2.6, 0, 0]] });
    for (const x of [8.6, 11.32]) {
      box([x, x + 0.08, 1.4, 1.5, -40, 30], 'wood', { pattern: 'wood', level: 2 });
      box([x, x + 0.08, 0.65, 1.4, -40, 30], 'wood', { pattern: 'net', extra: 0.5, solid: true, level: 1 });
    }
    // A place to stop in its middle, with a roof of reeds.
    box([11.5, 16, 0.5, 0.65, -8, -2], 'wood', plank);
    round(11.9, 0.65, -7.6, 0.1, 2.6, 'pole', 'wood', { pattern: 'wood', solid: true, level: 1, rows: [[2, 3.7, 0, 0], [2, 0, 0, 5.2]] });
    taper([11, 16.5, 3.2, 4.6, -8.5, -1.5], 2.4, 3, 'bronze', { pattern: 'reed', level: 2 });
    use('bench', 14.9, 0.65, -5, 1, { turn: 1 });
    // --- The glasshouse ---
    const glass = room([57, 79, -18, 14], 0.1, 7, { floor: 'paving', pattern: 'paving', lamp: 4.6, ceiling: 'glass' });
    box([56, 80, -0.6, 0.08, -19, 15], 'marbleDark', { pattern: 'marble', floor: true });
    const panes = (/** @type {number} */ from, /** @type {number} */ to) => /** @type {['tall', number, number, number, number][]} */ (Array.from({ length: Math.round((to - from) / 4) }, (_, i) => ['tall', from + 2 + i * 4, 3.4, 0.6, 5.8]));
    wall('z', 56.5, -1, [-18.5, 14.5, 0, 7], glass, -1, [['door', -2, 1.8, 0.1, 2.8], ...panes(-17, -5), ...panes(1, 13)], { thick: 0.3 });
    wall('z', 79.5, 1, [-18.5, 14.5, 0, 7], glass, -1, panes(-18, 14), { thick: 0.3 });
    wall('x', 14.5, 1, [56.5, 79.5, 0, 7], glass, -1, panes(58, 78), { thick: 0.3 });
    wall('x', -18.5, -1, [56.5, 79.5, 0, 7], glass, -1, panes(58, 78), { thick: 0.3 });
    taper([56, 80, 7.2, 12, -19, 15], 9, 9, 'glass', { pattern: 'facade', extra: 1 });
    taper([64.5, 71.5, 12, 14, -10.5, 6.5], 3.4, 3.4, 'glass', { pattern: 'facade', extra: 1 });
    sign([56.05, 56.2, 3.3, 4.2, -5.6, 1.6], 'Glass House', 'green');
    for (const z of [-13, -2, 9]) { // long beds
      box([61, 75, 0.1, 0.8, z - 2.2, z + 2.2], 'clay', { pattern: 'bricks', solid: true, room: glass });
      box([61.2, 74.8, 0.8, 0.85, z - 2, z + 2], 'earth', { pattern: 'earth', room: glass });
      round(61.9, 0.85, z - 1.3, 0.45, 0.7, 'ball', 'green', { pattern: 'leaves', rows: [[9, 1.5, 0, 0], [2, 0, 0, 2.6]], room: glass });
      round(62.6, 0.85, z - 1.4, 0.16, 0.9, 'lotus', z ? 'red' : 'turquoise', { rows: [[8, 1.5, 0, 0], [2, 0, 0, 2.8]], room: glass });
    }
    use('bench', 78, 0.1, 3.5, 1, { turn: 1, room: glass });
    // --- A pavilion in the west, boards to read, and benches along the paths ---
    box([-68, -56, -0.6, 0.5, 46, 57], 'marble', { pattern: 'marble', solid: true, floor: true });
    box([-68, -56, -0.6, 0.27, 45, 46], 'marble', { pattern: 'marble', floor: true });
    use('column', -67, 0.5, 47, 0.45, { rows: [[4, 3.33, 0, 0], [2, 0, 0, 9]] });
    taper([-68.6, -55.4, 5, 8, 45.4, 57.6], 5, 5, 'turquoise', { pattern: 'tiles' });
    use('hippo', -62, 0.5, 52, 2.6);
    for (const [x, z, text] of /** @type {[number, number, string][]} */ ([[6, 43.6, 'Bridge'], [-20, 43.4, 'Papyrus'], [-44, 43.4, 'Lotus'], [30, 43.4, 'Willows'], [-40, -45.6, 'Animals: soon!'], [40, -45.6, 'Figs']])) {
      box([x - 1.1, x + 1.1, 1, 1.7, z - 0.05, z + 0.05], 'green', { pattern: 'sign', text, level: 1 });
      box([x - 0.9, x - 0.8, -0.4, 1, z - 0.04, z + 0.04], 'wood', { rows: [[2, 1.7, 0, 0]], level: 1 });
    }
    use('bench', -60, 0.02, 41, 1, { rows: [[5, 22, 0, 0]] });
    use('bench', -72.6, 0.02, -36, 1, { rows: [[4, 0, 0, 20]], turn: 1 });
  },
};
