// The National Museum of Aegypt: a long house of red and white stone with an arch in its middle. Behind that a hall with a king ten metres high, on the left the coffins of the pharaohs,
// on the right gods and treasures, and at the back a gallery for the Sphinx of Memphis.
import { addCornice, addFrieze } from './mall.js';

const BASE = 1.7;

/** @type {import('./kit.js').Source} */
export const MUSEUM = {
  name: 'National Museum of Aegypt', area: [-56, 56, -46, 32], top: 30, reach: [60, 420],
  bodies: [[-11, 11, 17, -12, 6], [-44, -12, 9, -22, 4], [12, 44, 9, -22, 4], [-18, 18, 10, -38, -13]],
  trees: [{ at: [18, 21, 0.7], plant: 'date palm', size: 0.95, mirror: true, rows: [[5, 7, 0]] }, { at: [16, 9.4, 1], plant: 'henna', size: 0.8, mirror: true, rows: [[7, 4.2, 0]] }],
  build(building) {
    const { box, taper, round, steps, sign, use, room, wall, plaque } = building;
    box([-56, 56, 0, 0.17, -46, 32], 'paving', { pattern: 'paving', level: 2 });
    box([-47, 47, 0.1, BASE - 0.05, -41, 7.6], 'marbleDark', { pattern: 'marble', solid: true, floor: true, level: 2 });
    box([-12, 12, 0.1, BASE - 0.05, 7.6, 11.4], 'marbleDark', { pattern: 'marble', solid: true, floor: true, level: 2 });
    steps([-9, 9, 0.17, BASE - 0.05, 11.4, 15], 'marble');
    const red = /** @type {const} */ ({ thick: 0.6, color: 'rose', pattern: 'marble' });
    const inner = /** @type {const} */ ({ thick: 0.6, color: 'cream', pattern: 'plain' });
    const entrance = room([-10, 10, -12, 5], BASE, 16, { floor: 'floorBlue', lamp: 9, ceiling: 'sky' });
    const kings = room([-43, -10.6, -21, 3], BASE, 8.5, { floor: 'night', lamp: 4.6, ceiling: 'dark' });
    const gods = room([10.6, 43, -21, 3], BASE, 8.5, { floor: 'floorRed', lamp: 4.6, ceiling: 'cream' });
    const gallery = room([-17, 17, -37, -21.6], BASE, 9.6, { floor: 'marbleDark', pattern: 'marble', lamp: 7.6, ceiling: 'sky' });
    const passage = room([-10, 10, -21, -12.6], BASE, 8, { floor: 'floorBlue', lamp: 4.4, ceiling: 'cream' });
    const low = BASE - 0.1;
    wall('x', 5.6, 1, [-10.6, 10.6, low, 18], entrance, -1, [['doors', 0, 4.2, 0.1, 6.4], ['tall', -7, 2.2, 1.4, 9], ['tall', 7, 2.2, 1.4, 9]], red);
    wall('x', -12, 1, [-10.6, 10.6, low, 18], passage, entrance, [['arch', 0, 5, 0.1, 5.6]], inner);
    wall('x', -21, 1, [-17.6, 17.6, low, 10.4], gallery, passage, [['arch', 0, 5, 0.1, 5.6]], inner);
    wall('x', -37.6, -1, [-17.6, 17.6, low, 10.6], gallery, -1, [['tall', -12, 2.4, 2, 6.6], ['tall', 12, 2.4, 2, 6.6]], red);
    for (const side of [-1, 1]) {
      const own = side < 0 ? kings : gods;
      const at = (/** @type {number} */ x, /** @type {number} */ y) => (side < 0 ? [-y, -x] : [x, y]);
      wall('z', side * 10.6, side, [-12.6, 5.6, low, 18], entrance, own, [['arch', -3, 4, 0.1, 5]], inner);
      wall('z', side * 10.6, side, [-21, -12.6, low, 10.4], passage, own, [], inner);
      wall('x', 3.6, 1, [...at(10.6, 43.6), low, 10.4], own, -1, side < 0 ? [] : [['tall', 17, 2.2, 1.4, 5.8], ['tall', 24, 2.2, 1.4, 5.8], ['tall', 31, 2.2, 1.4, 5.8], ['tall', 38, 2.2, 1.4, 5.8]], red);
      wall('x', -21.6, -1, [...at(17.6, 43.6), low, 10.4], own, -1, [], red);
      wall('x', -21, 1, [...at(10.6, 17.6), low, 10.4], gallery, own, [], inner);
      wall('z', side * 43.6, side, [-21.6, 3.6, low, 10.4], own, -1, [], red);
      wall('z', side * 17.6, side, [-37.6, -21.6, low, 10.6], gallery, -1, [['tall', -29.5, 3, 2, 6.6]], red);
      // White stripes of stone on the red walls, painted cornices, and niches with statues.
      const [x0, x1] = at(10.8, 43.6);
      for (const y of [2.6, 4.4, 6.2, 8]) if (side < 0) box([x0, x1, y, y + 0.4, 3.58, 3.66], 'marble', { level: 1 });
      addFrieze(building, [x0, x1, -21.4, 3.6], 9.1, 10, 'linen', 10.9);
      addCornice(building, [x0, x1, -21.6, 3.6], 10.4, 1.2);
      box([x0, x1, 10.2, 10.5, -21.6, 3.6], 'marbleDark', { level: 2 });
      if (side < 0) for (const x of [-17.5, -25, -32.5, -40]) {
        box([x - 1.6, x + 1.6, BASE, 8.2, 3.6, 3.74], 'blue', { level: 1 });
        use(x === -25 || x === -40 ? 'falcon' : 'standingKing', x, BASE - 0.05, x === -25 || x === -40 ? 5 : 4.8, x === -25 || x === -40 ? 1.5 : 0.95);
      }
      use('banner', side * 14.2, 2.4, 3.62, 0.6);
      box([side * 30 - 15.5, side * 30 + 15.5, 0.1, 0.95, 8.4, 10.4], 'marbleDark', { pattern: 'marble', level: 1, solid: true });
      box([side * 30 - 15.3, side * 30 + 15.3, 0.2, 1.02, 8.6, 10.2], 'earth', { pattern: 'earth', level: 1 });
      use('sphinx', side * 11.5, 0.15, 19, 1.1);
      for (const x of [18, 25, 32, 39, 46]) use('tub', side * x, 0.15, 21, 1.1);
      for (const x of [21.5, 28.5, 35.5]) use('lantern', side * x, 0.15, 21, 1.15);
    }
    // The middle part, higher than the rest, with a stepped gable.
    box([-10.8, 10.8, 17.9, 18.4, -12.8, 5.8], 'marbleDark', { level: 2 });
    addFrieze(building, [-10.6, 10.6, -12.6, 5.6], 15, 16.8, 'linen', 11.7);
    addCornice(building, [-10.6, 10.6, -12.6, 5.6], 18.4, 1.5);
    taper([-8, 8, 20, 25, -10, 3], 5, 5, 'glass', { pattern: 'window', extra: 0.4, level: 2 });
    sign([-9.6, 9.6, 10.9, 13, 5.6, 5.82], 'National Museum', 'blue', { ink: 'gold' });
    use('wings', 0, 13.5, 6.3, 1.2);
    use('column', 4.2, BASE - 0.05, 8.6, 0.88, { mirror: 'x', rows: [[2, 4.4, 0, 0]] });
    box([-10, 10, 10.4, 10.9, 5.6, 9.6], 'marbleDark', { pattern: 'marble', level: 2 });
    box([-17.8, 17.8, 10.5, 11, -37.8, -21.4], 'marbleDark', { level: 2 });
    use('flag', 11.4, BASE - 0.05, 10.2, 1.7, { mirror: 'x' });

    // --- The entrance: a king 10 m high looks at everybody who comes in ---
    const e = { room: entrance };
    use('seatedKing', -5.8, BASE + 0.5, -8.4, 1.6, e);
    use('seatedKing', 5.8, BASE + 0.5, -8.4, 1.6, e);
    box([4, 7.6, BASE, BASE + 0.5, -10.6, -5.4], 'basalt', { pattern: 'marble', solid: true, mirror: 'x', ...e });
    box([-2.4, 2.4, BASE, BASE + 0.03, -12, 5], 'red', { pattern: 'rug', ...e });
    sign([-2.5, 2.5, 8.6, 9.5, -12, -11.9], 'The Sphinx', 'night', { ink: 'gold', ...e });
    sign([-9.96, -9.88, 7.6, 8.5, -5.4, -0.6], 'Pharaohs', 'night', { ink: 'gold', ...e });
    sign([9.88, 9.96, 7.6, 8.5, -5.4, -0.6], 'Gods', 'night', { ink: 'gold', ...e });
    box([3.8, 7.2, BASE, BASE + 1, 1.6, 2.5], 'wood', { pattern: 'wood', solid: true, ...e }); // where tickets were sold; today it is free
    sign([4, 7, BASE + 1.05, BASE + 1.5, 2, 2.06], 'Free entry', 'cream', { ink: 'dark', ...e });
    use('bench', -6, BASE, 2.4, 1.1, e);
    box([-9.95, 9.95, 12.6, 14.2, -11.98, -11.9], 'linen', { pattern: 'glyphs', extra: 11.5, ...e });
    plaque('Two colossi of Ramses|They stood before the temple of Ptah. One fell in an earthquake and lay on its face in the sand for two thousand years, which is why its nose is still so good.', 2.6, BASE, -5, e);

    // --- The pharaohs: a dark hall. Coffins in a row, each in its own light ---
    const k = { room: kings };
    const names = ['Khufu|He built the Great Pyramid. All that is left of him is a figure as long as a finger, so this coffin is a guess.', 'Hatshepsut|She wore the beard of a king, sent ships to Punt, and came back with living trees of myrrh.', 'Thutmose|Seventeen campaigns in twenty years, and he brought the first chickens home from one of them.',
      'Tutankhamun|He became king at nine and died at nineteen. His tomb was hidden under the huts of the workers who dug another one.', 'Seti|The finest carver of all kings worked for him. Look at the walls of Abydos, if you ever get there.', 'Ramses|Sixty-six years on the throne. He had more than a hundred children, and outlived most of them.'];
    names.forEach((text, i) => {
      const x = -14.5 - i * 5.1;
      box([x - 1, x + 1, BASE, BASE + 0.5, -19.8, -17.6], 'basalt', { pattern: 'marble', solid: true, ...k });
      box([x - 1.3, x + 1.3, BASE + 0.1, 7.4, -20.98, -20.88], 'blue', { pattern: 'glyphs', extra: 10.9, ...k });
      use('coffin', x, BASE + 0.5, -18.8, 1.6, k);
      box([x - 0.5, x + 0.5, 8.4, 8.56, -17.6, -17], 'cream', { pattern: 'glow', extra: 1, ...k });
      plaque(`${text}`, x + 1.7, BASE, -16.6, k);
      if (i < 5) use('rope', x - 3.6, BASE, -16.4, 1.35, k);
    });
    for (const [i, x] of [-17, -25, -33].entries()) { // masks in the middle
      use('glassCase', x, BASE, -8, 1.5, k);
      use('mask', x, BASE + 1.55, -8, 1.1, { ...k, turn: i % 2 ? 2 : 0 });
    }
    use('chariot', -38.6, BASE + 0.25, -3, 1.35, { ...k, turn: 1 });
    box([-41.6, -35.6, BASE, BASE + 0.25, -5.4, -0.6], 'marbleDark', { solid: true, ...k });
    use('papyrus', -16, BASE + 0.7, 2.94, 1.5, { ...k, turn: 2, rows: [[5, -5.2, 0, 0]] });
    use('bench', -21, BASE, -3, 1.1, { ...k, rows: [[2, -8, 0, 0]] });
    use('torch', -11.3, BASE + 2.4, -14, 1.2, { ...k, turn: 3 });
    use('torch', -42.95, BASE + 2.4, -14, 1.2, { ...k, turn: 1, rows: [[2, 0, 0, 8]] });
    plaque('A chariot for two|One held the reins, and the other the bow. It weighs less than the man who drove it, and was taken apart to fit through the door of a tomb.', -34.8, BASE, 0.6, { ...k, turn: 2 });

    // --- The gods: daylight, and blue and gold ---
    const g = { room: gods };
    use('maat', 27, BASE + 0.6, -18, 1.05, g);
    box([25.8, 28.2, BASE, BASE + 0.6, -19.4, -16.6], 'basalt', { pattern: 'marble', solid: true, ...g });
    box([20, 34, BASE + 0.1, 8.2, -20.98, -20.88], 'turquoise', { ...g });
    box([20, 34, 7, 8.1, -20.9, -20.82], 'gold', { pattern: 'glyphs', extra: 11, ...g });
    use('falcon', 17, BASE, -18.2, 1.5, g);
    use('falcon', 37, BASE, -18.2, 1.5, g);
    use('jackal', 15.6, BASE, -12.4, 1.25, { ...g, turn: 1 });
    use('jackal', 39.6, BASE, -8, 1.25, { ...g, turn: 3 });
    use('scales', 27, BASE, -9, 1.35, g);
    for (const x of [20.5, 33.5]) {
      use('glassCase', x, BASE, -8, 1.5, g);
      for (let i = 0; i < 4; i++) round(x - 0.45 + i * 0.3, BASE + 1.56, -8, 0.13, 0.42, 'jar', /** @type {const} */ (['blue', 'turquoise', 'gold', 'red'])[i], g);
    }
    use('bench', 24, BASE, -1, 1.1, { ...g, rows: [[3, 7, 0, 0]] });
    use('papyrus', 42.94, BASE + 0.7, -14, 1.5, { ...g, turn: 3, rows: [[2, 0, 0, 11]] });
    plaque('Maat|She is truth, and the order of all things. The sun rises because she stands at the front of its boat. Kings held a small figure of her up to the gods, as the best gift they had.', 29.4, BASE, -15.4, g);
    plaque('Horus and Anubis|One watches over the living king, the other over the dead one. Between them no king was ever alone.', 18, BASE, -14.6, { ...g, turn: 1 });

    // --- The gallery: the Sphinx of Memphis, in a light room with plants ---
    const s = { room: gallery };
    use('sphinx', 0, BASE + 0.9, -30.6, 1.75, s);
    box([-2.6, 2.6, BASE, BASE + 0.9, -35.8, -24.6], 'limestone', { pattern: 'courses', extra: 0.45, solid: true, ...s });
    for (const x of [-4.2, -2.1, 0, 2.1]) use('rope', x, BASE, -23.6, 1.4, s);
    use('column', 8, BASE, -35, 0.79, { ...s, mirror: 'x', rows: [[2, 0, 0, 11.4]] });
    use('bench', 12.6, BASE, -29.5, 1.1, { ...s, mirror: 'x', turn: 1 });
    use('brazier', 5.4, BASE, -35, 1.5, { ...s, mirror: 'x' });
    box([-16.95, 16.95, 8, 9.2, -37, -36.9], 'blue', { pattern: 'glyphs', extra: 11.1, ...s });
    plaque('The Sphinx of Memphis|Eighty tonnes of one stone, with the face of a king whose name nobody cut into it. It lay in the water of the Nile, which is why it is smoother on one side.', 4.4, BASE, -24.4, s);
    const p = { room: passage };
    use('papyrus', -6.4, BASE + 0.5, -20.94, 1.3, { ...p, mirror: 'x' });
    use('bench', 6.6, BASE, -16.6, 1.1, { ...p, mirror: 'x', turn: 1 });
  },
};
