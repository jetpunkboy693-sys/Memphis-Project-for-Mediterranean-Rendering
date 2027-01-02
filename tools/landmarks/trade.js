// The Aegyptian Commission of Trade: it makes sure that a cubit is a cubit in every harbour. A long hall of papyrus columns leads into the Hall of Punt, with one of Hatshepsut's ships in it.
// On its left every weight and measure of the Two Lands is kept, on its right is the customs house, and behind it seven commissioners hear who cheated whom.
import { addCornice, addFrieze } from './mall.js';

const BASE = 1.6;

/** @type {import('./kit.js').Source} */
export const TRADE = {
  name: 'Aegyptian Commission of Trade', area: [-36, 36, -34, 28], top: 27, reach: [60, 240],
  bodies: [[-12.4, 12.4, 15, -14, 3], [-31, -13.4, 8.6, -14, 3], [13.4, 31, 8.6, -14, 3], [-17, 17, 9.4, -29.6, -15]],
  trees: [{ at: [14, 20, 0.7], plant: 'date palm', size: 0.9, mirror: true, rows: [[4, 6, 0]] }, { at: [27, -24, 0.2], plant: 'sycamore fig', size: 0.8, mirror: true }],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, plaque } = building;
    box([-36, 36, 0, 0.17, -34, 28], 'paving', { pattern: 'paving', level: 2 });
    // A strip of blue tiles runs up to the door like a river, with a green bank on both sides.
    box([-2.2, 2.2, 0.12, 0.2, 13, 28], 'floorBlue', { pattern: 'tiles', level: 2 });
    for (const x of [-2.5, 2.5]) box([x - 0.3, x + 0.3, 0.12, 0.21, 13, 28], 'turquoise', { level: 1 });
    box([-33.4, 33.4, 0.1, BASE - 0.05, -31, 9.6], 'limestone', { pattern: 'courses', extra: 0.4, solid: true, floor: true, level: 2 });
    steps([-9, 9, 0.17, BASE - 0.05, 9.6, 13], 'limestone');

    const outer = /** @type {const} */ ({ thick: 0.6, color: 'casing', pattern: 'marble' });
    const inner = /** @type {const} */ ({ thick: 0.5, color: 'cream', pattern: 'plain' });
    const punt = room([-12, 12, -14, 3], BASE, 14.2, { floor: 'turquoise', lamp: 9, ceiling: 'sky' });
    const measures = room([-30.4, -12.9, -14, 2.4], BASE, 7.4, { floor: 'floorRed', lamp: 4, ceiling: 'cream' });
    const customs = room([12.9, 30.4, -14, 2.4], BASE, 7.4, { floor: 'wood', pattern: 'wood', lamp: 4, ceiling: 'cream' });
    const hearing = room([-16.4, 16.4, -29.4, -14.6], BASE, 7.4, { floor: 'green', pattern: 'marble', lamp: 4.4, ceiling: 'marbleDark' });
    const low = BASE - 0.1;
    wall('x', 3.6, 1, [-12.9, 12.9, low, 15.4], punt, -1, [['doors', 0, 3.8, 0.1, 5.8], ['tall', -7.4, 3, 1.3, 7.6], ['tall', 7.4, 3, 1.3, 7.6]], outer);
    wall('x', -14, 1, [-12.9, 12.9, low, 15.4], hearing, punt, [['arch', 0, 4.4, 0.1, 5]], inner);
    wall('x', -14, 1, [-31, -12.9, low, 9], -1, measures, [], outer);
    wall('x', -14, 1, [12.9, 31, low, 9], -1, customs, [], outer);
    wall('x', -30, -1, [-17, 17, low, 10], hearing, -1, [['tall', -12, 2.4, 1.6, 5.8], ['tall', 12, 2.4, 1.6, 5.8]], outer);
    for (const side of [-1, 1]) {
      const own = side < 0 ? measures : customs;
      wall('z', side * 12.9, side, [-14.6, 3.6, low, 15.4], punt, own, [['arch', -5, 3.4, 0.1, 4.6]], { ...inner, thick: 0.9 });
      wall('x', 3, 1, side < 0 ? [-31, -12.9, low, 9] : [12.9, 31, low, 9], own, -1, [17, 22, 27].map((x) => /** @type {['tall', number, number, number, number]} */ (['tall', side * x, 2.2, 1.2, 5])), outer);
      wall('z', side * 31, side, [-14.6, 3, low, 9], own, -1, [['tall', -3, 2.2, 1.2, 5], ['tall', -9, 2.2, 1.2, 5]], outer);
      wall('z', side * 17, side, [-30, -14.6, low, 10], hearing, -1, [['tall', -22, 2.6, 1.6, 5.8]], outer);

      // --- Outside ---
      const [x0, x1] = side < 0 ? [-31, -12.9] : [12.9, 31];
      addFrieze(building, [x0, x1, -14.6, 3], 7.6, 8.6, 'linen', 10.95);
      addCornice(building, [x0, x1, -14.6, 3], 9, 1);
      box([x0, x1, 8.8, 9.1, -14.6, 3], 'marbleDark', { level: 2 });
      use('sphinx', side * 11.4, BASE - 0.05, 8, 0.72, { turn: 0 });
      for (const x of [14, 20, 26, 32]) use('tub', side * x, 0.15, 20, 1.05);
      for (const x of [5.4, 17, 29]) use('lantern', side * x, 0.15, 21, 1.15);
      use('bench', side * 23, 0.15, 20, 1.1);
      use('flag', side * 8.6, 0.15, 23, 1.05);
      // Bales, jars and timber under the colonnade, as if a ship had just come in.
      for (const [i, x] of [16, 19.6, 27.6].entries()) {
        box([side * x - 0.9, side * x + 0.9, BASE - 0.05, BASE + 0.85, 5, 6.4], i % 2 ? 'crust' : 'linen', { pattern: i % 2 ? 'wood' : 'cloth', extra: 9, solid: true });
        for (const dx of [-0.5, 0.5]) box([side * x + dx - 0.04, side * x + dx + 0.04, BASE - 0.05, BASE + 0.88, 4.97, 6.43], 'bronze');
        round(side * (x + 1.5), BASE - 0.05, 5.6, 0.36, 1, 'jar', 'clay', { solid: true });
      }
    }
    // The colonnade: a row of papyrus columns along the whole front, and over it the name.
    for (const side of [-1, 1]) use('column', side * 5, BASE - 0.05, 7.6, 0.8, { rows: [[6, side * 4.9, 0, 0]] });
    box([-31.4, 31.4, 9.5, 10.5, 3, 8.8], 'marbleDark', { pattern: 'marble', level: 2 });
    box([-31.5, 31.5, 9.75, 10.25, 8.7, 8.9], 'turquoise', { level: 2 });
    box([-30.9, -30.4, 9.8, 10.2, 8.88, 8.95], 'gold', { rows: [[42, 1.5, 0, 0]], level: 1 });
    box([-13.1, 13.1, 15.2, 15.6, -14.8, 3.8], 'marbleDark', { level: 2 });
    box([-12.6, 12.6, 10.5, 12.7, 4.6, 8.6], 'casing', { pattern: 'marble', level: 2 });
    box([-12.9, 12.9, 12.7, 13, 4.4, 8.9], 'marbleDark', { level: 2 });
    sign([-11.6, 11.6, 10.75, 12.45, 8.56, 8.78], 'Commission of Trade', 'turquoise', { ink: 'cream' });
    addFrieze(building, [-12.9, 12.9, -14.6, 3.6], 13.5, 14.8, 'linen', 11.3);
    addCornice(building, [-12.9, 12.9, -14.6, 3.6], 15.6, 1.3);
    addCornice(building, [-17, 17, -30, -14.8], 10, 0.9, { leaves: false });
    box([-17, 17, 9.7, 10.1, -30, -14.7], 'marbleDark', { level: 2 });
    // On the roof a drum of blue stone, and on that the scales that all of this is about.
    round(0, 16.9, -5.5, 7, 2.4, 'pole', 'turquoise', { pattern: 'plain', level: 2 });
    round(0, 19.3, -5.5, 5.4, 1.2, 'pole', 'gold', { pattern: 'metal', level: 2 });
    use('scales', 0, 20.5, -5.5, 2.4);

    // --- The Hall of Punt: the ship, on a sea of blue tiles ---
    const h = { room: punt };
    box([-4, 4, BASE, BASE + 0.03, -12.2, -0.4], 'blue', { pattern: 'tiles', ...h });
    box([-1.5, 1.5, BASE, BASE + 0.5, -10.8, -1.8], 'basalt', { pattern: 'marble', solid: true, ...h });
    box([-1.6, 1.6, BASE + 0.5, BASE + 0.6, -10.9, -1.7], 'gold', { pattern: 'metal', ...h });
    use('tradeShip', 0, BASE + 0.6, -6.3, 1, h);
    for (const side of [-1, 1]) {
      use('column', side * 10.4, BASE, -11.6, 1.22, { ...h, rows: [[2, 0, 0, 12.6]] });
      // What came home with it: gold, ebony, incense trees and a very cross baboon, all with little signs in front.
      box([side * 7.9 - 1.5, side * 7.9 + 1.5, BASE, BASE + 0.8, -13.4, -12.2], 'marble', { pattern: 'marble', solid: true, ...h });
      box([side * 11.95 - 0.04, side * 11.95 + 0.04, BASE + 5.2, BASE + 8.4, -9.6, -0.4], 'turquoise', { pattern: 'glyphs', extra: 1.6, ...h });
      use('papyrus', side * 7.6, BASE + 1.6, -13.95, 1.4, h);
      use('rope', -4.9 + (side > 0 ? 8.2 : 0), BASE, -0.9, 1.1, h);
      use('torch', side * 11.95, BASE + 2.8, -0.6, 1.3, { ...h, turn: side > 0 ? 3 : 1 });
      use('bench', side * 7.4, BASE, 1.4, 1.1, { ...h, turn: 2 });
    }
    for (let i = 0; i < 3; i++) taper([-8.9 + i * 0.7, -8.4 + i * 0.7, BASE + 0.8, BASE + 1.05, -13.1, -12.5], 0.07, 0.07, 'gold', { pattern: 'metal', ...h });
    for (let i = 0; i < 4; i++) round(7 + i * 0.5, BASE + 0.8, -12.8, 0.19, 0.55, /** @type {const} */ (['jar', 'vase', 'basket', 'jar'])[i], /** @type {const} */ (['clay', 'turquoise', 'crumb', 'blue'])[i], h);
    sign([-3.6, 3.6, BASE + 6.2, BASE + 7.2, -13.98, -13.9], 'The road to Punt', 'turquoise', { ink: 'cream', ...h });
    box([-11.8, 11.8, 12.6, 13.6, -13.98, -13.9], 'linen', { pattern: 'glyphs', extra: 10.95, ...h });
    plaque('A ship for Punt|Hatshepsut had five of these built at the Nile, taken apart, carried through the desert and put together again at the Red Sea. They came back with myrrh, ebony, gold, and baboons that nobody had asked for.', 2.6, BASE, -2.4, h);

    // --- Weights and measures: the true cubit on the wall, sets of weights on long tables, and grain to try them with ---
    const m = { room: measures };
    for (const x of [-26.6, -21.6, -16.6]) {
      box([x - 1.7, x + 1.7, BASE + 0.82, BASE + 0.92, -6.1, -4.5], 'marble', { pattern: 'marble', solid: true, ...m });
      for (const dx of [-1.5, 1.38]) box([x + dx, x + dx + 0.14, BASE, BASE + 0.82, -5.9, -4.7], 'bronze', { pattern: 'metal', ...m });
      use('scales', x - 0.7, BASE + 0.92, -5.3, 0.42, m);
      for (let i = 0; i < 5; i++) round(x + 0.25 + i * 0.3, BASE + 0.92, -5, 0.06 + i * 0.022, 0.1 + i * 0.06, 'pot', i % 2 ? 'basalt' : 'gold', { pattern: 'metal', ...m });
      box([x + 0.2, x + 1.5, BASE + 0.92, BASE + 0.94, -5.75, -5.45], 'linen', { pattern: 'reed', ...m });
    }
    // The royal cubit: a rod of granite, seven palms long, so big that everybody can check theirs against it.
    box([-29, -14.6, BASE + 1.5, BASE + 2.1, -13.98, -13.8], 'granite', { pattern: 'marble', ...m });
    for (let i = 0; i <= 28; i++) box([-28.98 + i * 0.512, -28.93 + i * 0.512, BASE + (i % 4 ? 1.8 : 1.5), BASE + 2.1, -13.82, -13.76], 'gold', m);
    sign([-25.4, -18.2, BASE + 2.5, BASE + 3.3, -13.98, -13.9], 'The royal cubit', 'blue', { ink: 'gold', ...m });
    for (let i = 0; i < 5; i++) { // measures for grain, each twice as big as the one before
      const size = 0.24 + i * 0.1;
      round(-28.6 + i * 1.5, BASE, -12.4, size, size * 1.9, 'pole', 'wood', { pattern: 'wood', solid: i > 1, ...m });
      round(-28.6 + i * 1.5, BASE + size * 1.9 - 0.03, -12.4, size * 0.86, 0.06, 'dome', 'yellow', { pattern: 'bread', ...m });
    }
    for (const [x, z] of [[-18.4, -12.6], [-17.5, -12.9], [-16.4, -12.5]]) round(x, BASE, z, 0.42, 0.85, 'cushion', 'linen', { pattern: 'cloth', extra: 9, solid: true, ...m });
    use('bench', -24, BASE, 0.9, 1, { ...m, turn: 2 });
    for (let i = 0; i < 6; i++) box([-30.2, -30.1, BASE + 1 + (i % 3) * 0.1, BASE + 3 + (i % 3) * 0.1, -13.2 + i * 0.3, -13.1 + i * 0.3], i % 2 ? 'wood' : 'bronze', { pattern: 'wood', ...m }); // rods to measure fields
    plaque('One cubit for all|Every full moon, every builder had to bring his wooden cubit and lay it against the one of stone. Whoever forgot it lost his job, or worse. The pyramids are square to a finger thanks to this.', -15.4, BASE, -10.8, m);

    // --- Customs: counters, parcels from everywhere, and a shelf for what is not allowed in ---
    const c = { room: customs };
    use('counter', 17, BASE, -6, 1.15, { ...c, rows: [[4, 2.32, 0, 0]] });
    for (const x of [17.8, 22.4]) use('till', x, BASE + 1.15, -6, 1, c);
    for (let i = 0; i < 4; i++) round(16.4 + i * 2.32, BASE + 1.15, -6, 0.07, 0.24, 'vase', i % 2 ? 'red' : 'blue', c);
    for (const [x, z, wide, high, color] of /** @type {[number, number, number, number, import('./kit.js').Color][]} */ ([[15, -12.6, 0.8, 1.1, 'crust'], [16.8, -12.9, 0.6, 0.8, 'crumb'], [18.5, -12.6, 0.9, 1.3, 'wood'], [20.6, -12.8, 0.7, 0.7, 'crust'], [22.2, -12.6, 0.75, 1.2, 'crumb']])) {
      box([x - wide, x + wide, BASE, BASE + high, z - 0.6, z + 0.6], color, { pattern: 'wood', solid: true, ...c });
      box([x - wide * 0.7, x + wide * 0.2, BASE + high, BASE + high + 0.55, z - 0.45, z + 0.4], color === 'wood' ? 'crust' : 'wood', { pattern: 'wood', ...c });
      box([x - 0.3, x + 0.3, BASE + high * 0.35, BASE + high * 0.75, z + 0.6, z + 0.62], 'red', c);
    }
    use('scrolls', 25.4, BASE, -13.97, 1, c);
    use('scrolls', 28.6, BASE, -13.97, 1, c);
    sign([15.4, 22.6, BASE + 3, BASE + 3.8, -13.98, -13.9], 'Anything to declare?', 'red', { ink: 'cream', ...c });
    box([28.9, 30.3, BASE, BASE + 0.45, -3.4, 0.6], 'wood', { pattern: 'wood', solid: true, ...c });
    for (const [i, z] of [-2.8, -1.4, 0].entries()) use(/** @type {const} */ (['jar', 'barrel', 'jar'])[i], 29.6, BASE + 0.45, z, 0.85, c);
    use('rail', 18, BASE, -2.2, 1, { ...c, rows: [[4, 2.1, 0, 0]] });
    use('chariot', 16.2, BASE, -0.1, 0.8, { ...c, turn: 1 });

    // --- The hearing room: a table in the shape of a horseshoe, and seats for everybody who wants to see a merchant sweat ---
    const r = { room: hearing };
    box([-1.2, 1.2, BASE, BASE + 0.03, -24, -14.6], 'blue', { pattern: 'rug', ...r });
    box([-9.4, 9.4, BASE, BASE + 0.66, -29.3, -24.6], 'marble', { pattern: 'marble', solid: true, floor: true, ...r });
    for (const [x0, x1, z0, z1] of [[-6.4, 6.4, -26.6, -25.8], [-7.2, -6.4, -26.6, -24.8], [6.4, 7.2, -26.6, -24.8]]) {
      box([x0, x1, BASE + 0.66, BASE + 1.45, z0, z1], 'wood', { pattern: 'wood', solid: true, ...r });
      box([x0 - 0.08, x1 + 0.08, BASE + 1.45, BASE + 1.55, z0 - 0.08, z1 + 0.08], 'turquoise', { pattern: 'marble', ...r });
    }
    for (let i = -3; i <= 3; i++) {
      use('chair', i * 1.75, BASE + 0.66, -27.5, 1.1, r);
      sign([i * 1.75 - 0.5, i * 1.75 + 0.5, BASE + 1.56, BASE + 1.82, -26.06, -26], ['Hapi', 'Tiye', 'Menna', 'Chair', 'Merit', 'Bes', 'Anu'][i + 3], 'night', { ink: 'gold', ...r });
    }
    for (const side of [-1, 1]) {
      for (const z of [-17, -18.8, -20.6]) use('pew', side * 4.4, BASE, z, 1.05, { ...r, turn: 2 });
      use('pew', side * 9, BASE, -17, 1.05, { ...r, turn: 2 });
      box([side * 4.6 - 1.2, side * 4.6 + 1.2, BASE + 0.74, BASE + 0.82, -23.4, -22.4], 'wood', { pattern: 'wood', solid: true, ...r });
      box([side * 4.6 - 0.9, side * 4.6 + 0.9, BASE, BASE + 0.74, -23.1, -22.7], 'bronze', { pattern: 'wood', ...r });
      use('standingKing', side * 14.2, BASE, -27.4, 0.95, r);
      use('banner', side * 8, BASE + 0.6, -29.36, 0.5, r);
      use('scrolls', side * 14, BASE, -14.64, 1, { ...r, turn: 2 });
    }
    use('wings', 0, BASE + 4.6, -29.1, 0.85, r);
    box([-4.4, 4.4, BASE + 2.4, BASE + 4.3, -29.38, -29.3], 'turquoise', { pattern: 'glyphs', extra: 0.95, ...r });
  },
};
