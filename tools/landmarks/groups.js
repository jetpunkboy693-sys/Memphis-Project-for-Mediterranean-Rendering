// Groups: things that the special buildings share, each stored once. Their foot is at 0, their front looks to +z, and the sizes in the comments are those they are made in.
/** @typedef {import('./kit.js').Kit} Kit */

const solid = { solid: true };

/** In the order of their numbers. @type {Record<string, (kit: Kit) => void>} */
export const GROUPS = {
  /** 10 m high, like a bundle of papyrus. */
  column({ round, box }) {
    round(0, 0, 0, 0.95, 0.35, 'pole', 'marbleDark', { level: 1 });
    round(0, 0.3, 0, 0.75, 8, 'column', 'marble', { pattern: 'marble', solid: true, level: 2 });
    round(0, 1.1, 0, 0.78, 0.25, 'pole', 'blue', { level: 1 });
    round(0, 7.4, 0, 0.7, 0.3, 'pole', 'blue', { level: 1, rows: [[2, 0, 0.45, 0]] });
    round(0, 7.7, 0, 0.7, 0.15, 'pole', 'gold', { level: 1 });
    round(0, 8.2, 0, 0.95, 1.4, 'lotus', 'marble', { level: 2 });
    round(0, 9.35, 0, 1.25, 0.2, 'pole', 'gold', { level: 1 });
    box([-0.8, 0.8, 9.55, 10, -0.8, 0.8], 'marble', { level: 2 });
  },
  /** 4 m high: a king on his throne. */
  seated({ box, taper, round }) {
    box([-0.85, 0.85, 0, 0.3, -0.9, 1.1], 'marbleDark', { solid: true, level: 2 });
    box([-0.65, 0.65, 0.3, 1.5, -0.8, 0.3], 'limestone', { level: 2, solid: true });
    box([-0.65, 0.65, 1.5, 2.3, -0.8, -0.55], 'limestone', { level: 2 });
    box([-0.67, 0.67, 0.55, 1.2, -0.7, 0.2], 'blue', { pattern: 'bands', level: 1 });
    box([0.1, 0.48, 0.4, 1.75, 0.3, 0.75], 'limestone', { mirror: 'x', level: 2 }); // shins
    box([0.08, 0.5, 0.3, 0.45, 0.3, 1], 'limestone', { mirror: 'x', level: 1 });
    box([0.06, 0.52, 1.45, 1.85, -0.5, 0.75], 'limestone', { mirror: 'x', level: 2 }); // thighs
    taper([-0.42, 0.42, 1.6, 2.9, -0.55, -0.05], -0.12, 0, 'limestone', { level: 2 });
    box([0.42, 0.64, 1.9, 2.85, -0.45, -0.1], 'limestone', { mirror: 'x', level: 2 });
    box([0.34, 0.58, 1.85, 2.05, -0.4, 0.55], 'limestone', { mirror: 'x', level: 1 });
    box([-0.45, 0.45, 2.6, 2.8, -0.58, -0.02], 'gold', { level: 1 }); // collar
    taper([-0.48, 0.48, 2.65, 3.5, -0.55, -0.2], 0.16, 0.05, 'blue', { pattern: 'cloth', extra: 1, level: 2 }); // headcloth
    box([0.24, 0.42, 2.4, 2.95, -0.2, -0.05], 'gold', { mirror: 'x', level: 1 });
    round(0, 2.85, -0.22, 0.27, 0.6, 'ball', 'skin', { level: 2 });
    box([0.06, 0.17, 3.16, 3.21, 0.01, 0.05], 'dark', { mirror: 'x' }); // eyes, with their line of paint
    box([0.15, 0.24, 3.17, 3.19, -0.06, 0.02], 'dark', { mirror: 'x' });
    box([-0.07, 0.07, 3, 3.03, 0, 0.04], 'red');
    box([-0.06, 0.06, 2.6, 2.95, 0, 0.1], 'blue', { level: 0 }); // beard
    round(0, 3.35, -0.25, 0.3, 0.3, 'cushion', 'red', { level: 1 });
    round(0, 3.5, -0.28, 0.2, 0.55, 'drumstick', 'white', { level: 1 });
  },
  /** 4 m high: walks with one foot ahead. */
  standing({ box, taper, round }) {
    box([-0.6, 0.6, 0, 0.3, -0.7, 0.9], 'marbleDark', { solid: true, level: 2 });
    box([-0.35, 0.35, 0.3, 3.1, -0.55, -0.3], 'limestone', { level: 2, solid: true });
    box([-0.36, -0.04, 0.3, 1.6, -0.25, 0.15], 'limestone', { level: 2 });
    box([0.04, 0.36, 0.3, 1.6, 0.15, 0.55], 'limestone', { level: 2 });
    taper([-0.42, 0.42, 1.2, 1.95, -0.3, 0.45], 0.08, 0.1, 'linen', { pattern: 'reed', level: 1 });
    taper([-0.32, 0.32, 1.85, 2.9, -0.3, 0.15], -0.16, 0, 'limestone', { level: 2 });
    box([0.46, 0.66, 1.6, 2.85, -0.2, 0.1], 'limestone', { mirror: 'x', level: 2 });
    box([-0.46, 0.46, 2.6, 2.8, -0.33, 0.18], 'gold', { level: 1 });
    taper([-0.46, 0.46, 2.65, 3.5, -0.38, -0.02], 0.16, 0.05, 'blue', { pattern: 'cloth', extra: 1, level: 2 });
    round(0, 2.85, -0.02, 0.27, 0.6, 'ball', 'skin', { level: 2 });
    box([0.06, 0.17, 3.16, 3.21, 0.21, 0.25], 'dark', { mirror: 'x' });
    box([0.15, 0.24, 3.17, 3.19, 0.14, 0.22], 'dark', { mirror: 'x' });
    box([-0.07, 0.07, 3, 3.03, 0.2, 0.24], 'red');
    box([-0.44, 0.44, 1.86, 1.97, -0.34, 0.47], 'gold', { level: 1 }); // belt
    box([-0.09, 0.09, 1.25, 1.9, 0.4, 0.5], 'blue', { level: 1 });
    box([0.45, 0.67, 2.3, 2.42, -0.22, 0.12], 'gold', { mirror: 'x' });
    box([0.45, 0.67, 1.68, 1.8, -0.22, 0.12], 'gold', { mirror: 'x' });
    box([-0.06, 0.06, 2.6, 2.95, 0.18, 0.28], 'blue', { level: 0 });
    round(0, 3.35, -0.05, 0.3, 0.3, 'cushion', 'red', { level: 1 });
  },
  /** 4 m long, and 2.2 m high without its base. */
  sphinx({ box, taper, round, oval }) {
    box([-0.55, 0.55, 0, 0.95, -1.9, 0.9], 'limestone', { level: 2, solid: true });
    oval([0.25, 0.8, 0, 1.05, -2, -0.9], 'cushion', 'limestone', { mirror: 'x', level: 2 });
    box([0.18, 0.55, 0, 0.35, 0.8, 2], 'limestone', { mirror: 'x', level: 2, solid: true });
    taper([-0.5, 0.5, 0.3, 1.45, 0.35, 1.1], 0.1, 0.1, 'limestone', { level: 2 });
    taper([-0.52, 0.52, 1.1, 2.1, 0.35, 0.8], 0.17, 0.06, 'limestone', { level: 2, pattern: 'cloth', extra: 1 });
    box([0.3, 0.62, 1.2, 1.95, 0.3, 0.72], 'limestone', { level: 2, pattern: 'cloth', extra: 9, mirror: 'x' }); // the wings of the headcloth
    box([-0.26, 0.26, 1.34, 1.98, 0.62, 1.02], 'limestone', { level: 2 });
    box([-0.3, 0.3, 1.86, 2.06, 0.5, 1.07], 'limestone', { level: 2 });
    box([0.07, 0.19, 1.72, 1.78, 1.01, 1.04], 'dark', { mirror: 'x', level: 2 });
    box([0.05, 0.21, 1.81, 1.83, 1.01, 1.05], 'bronze', { mirror: 'x', level: 1 });
    box([-0.04, 0.04, 1.56, 1.72, 1, 1.07], 'limestone', { level: 1 });
    box([-0.11, 0.11, 1.46, 1.49, 1.01, 1.04], 'dark', { level: 1 });
    round(0, 2, 0.62, 0.3, 0.22, 'dome', 'limestone', { level: 2 });
  },
  /** 10 m high. */
  obelisk({ box, taper }) {
    box([-0.9, 0.9, 0, 0.5, -0.9, 0.9], 'marbleDark', { level: 2, solid: true });
    taper([-0.55, 0.55, 0.5, 9, -0.55, 0.55], 0.15, 0.15, 'granite', { level: 2, solid: true });
    taper([-0.4, 0.4, 9, 10, -0.4, 0.4], 0.4, 0.4, 'gold', { level: 2, pattern: 'metal' });
    box([-0.3, 0.3, 1.5, 1.55, -0.56, 0.56], 'gold', { level: 0, rows: [[9, 0, 0.7, 0]] });
  },
  /** 6 m wide: the sun with wings, for over a gate. */
  wings({ box, round }) {
    round(0, 0, 0.05, 0.55, 1, 'ball', 'gold', { level: 2, pattern: 'metal' });
    box([0.5, 1.5, 0.35, 0.95, -0.05, 0.1], 'blue', { mirror: 'x', level: 2 });
    box([1.5, 2.3, 0.45, 0.9, -0.05, 0.08], 'turquoise', { mirror: 'x', level: 1 });
    box([2.3, 3, 0.55, 0.85, -0.05, 0.06], 'gold', { mirror: 'x', level: 1 });
  },
  /** A mast 12 m high, with a flag. */
  flag({ box, round }) {
    round(0, 0, 0, 0.1, 12, 'pole', 'wood', { level: 2, pattern: 'wood' });
    round(0, 12, 0, 0.2, 0.35, 'ball', 'gold', { level: 1 });
    box([0.1, 1.5, 10.5, 11.8, -0.02, 0.02], 'red', { pattern: 'laundry', extra: 0.6, level: 2 });
    box([1.5, 2.9, 10.5, 11.8, -0.02, 0.02], 'white', { pattern: 'laundry', extra: 0.9, level: 2 });
  },
  /** A bowl on a foot, 1.4 m high, with fire in it. */
  brazier({ round }) {
    round(0, 0, 0, 0.3, 1, 'papyrus', 'basalt', solid);
    round(0, 1, 0, 0.42, 0.3, 'bowl', 'bronze', { pattern: 'metal', level: 1 });
    round(0, 1.25, 0, 0.26, 0.35, 'cone', 'gold', { pattern: 'glow', extra: 1 });
  },
  /** A small palm in a stone tub, 3 m high. */
  palm({ round, box }) {
    round(0, 0, 0, 0.5, 0.7, 'pot', 'marbleDark', { solid: true, level: 1 });
    round(0, 0.6, 0, 0.1, 1.9, 'column', 'wood', { pattern: 'wood', level: 1 });
    box([0, 1.1, 2.35, 2.45, -0.14, 0.14], 'green', { mirror: 'x', pattern: 'leaves', level: 1 });
    box([-0.14, 0.14, 2.35, 2.45, 0, 1.1], 'green', { mirror: 'z', pattern: 'leaves', level: 1 });
    box([0.1, 0.8, 2.5, 2.6, 0.1, 0.8], 'green', { mirror: 'xz', pattern: 'leaves', level: 1 });
    round(0, 2.4, 0, 0.3, 0.3, 'ball', 'green', { pattern: 'leaves', level: 1 });
  },
  /** 2 m long. */
  bench({ box }) {
    box([-1, 1, 0.38, 0.48, -0.25, 0.25], 'marble', { solid: true, level: 1 });
    box([0.6, 0.85, 0, 0.38, -0.2, 0.2], 'marbleDark', { mirror: 'x' });
  },
  /** 2.4 m long along z: a golden coffin in the shape of a person, on a plinth. */
  coffin({ box, oval, taper }) {
    box([-0.65, 0.65, 0, 0.55, -1.3, 1.3], 'basalt', { pattern: 'marble', ...solid });
    oval([-0.45, 0.45, 0.55, 1.15, -0.55, 0.65], 'cushion', 'gold', { pattern: 'metal' });
    taper([-0.35, 0.35, 0.55, 1, 0.3, 1.25], 0.1, 0.05, 'gold', { pattern: 'metal' });
    for (const z of [-0.2, 0.15, 0.5, 0.85]) box([-0.42, 0.42, 0.7, 1.1 - Math.abs(z) * 0.1, z, z + 0.1], 'blue');
    oval([-0.32, 0.32, 0.6, 1.1, -1.15, -0.5], 'ball', 'blue', { pattern: 'cloth', extra: 9 });
    oval([-0.18, 0.18, 0.8, 1.17, -1, -0.62], 'ball', 'gold');
  },
  /** A glass case, 1 m wide and 2 m high, for whatever stands in it at 1 m. */
  glassCase({ box }) {
    box([-0.5, 0.5, 0, 1, -0.5, 0.5], 'basalt', { pattern: 'marble', ...solid });
    box([-0.47, 0.47, 1, 1.05, -0.47, 0.47], 'red');
    box([-0.48, 0.48, 1.05, 1.95, 0.46, 0.48], 'glass', { mirror: 'z', pattern: 'glass', extra: 1, solid: true });
    box([0.46, 0.48, 1.05, 1.95, -0.46, 0.46], 'glass', { mirror: 'x', pattern: 'glass', extra: 1, solid: true });
    box([-0.5, 0.5, 1.95, 2, -0.5, 0.5], 'gold', { pattern: 'metal' });
  },
  /** The golden mask, 0.7 m high. */
  mask({ taper, oval, box, round }) {
    taper([-0.32, 0.32, 0, 0.62, -0.15, 0.08], 0.12, 0, 'blue', { pattern: 'cloth', extra: 1 });
    taper([-0.28, 0.28, 0, 0.2, 0, 0.18], 0.1, 0.05, 'gold', { pattern: 'metal' });
    oval([-0.16, 0.16, 0.18, 0.58, -0.05, 0.2], 'ball', 'gold', { pattern: 'metal' });
    box([-0.1, -0.04, 0.4, 0.43, 0.17, 0.2], 'dark', { mirror: 'x' });
    round(0, 0.02, 0.2, 0.03, 0.2, 'pole', 'blue');
    round(0, 0.58, 0.06, 0.04, 0.12, 'ball', 'gold');
  },
  /** Four jars with the heads of a person, a falcon, a jackal and a baboon, 1 m wide. */
  canopic({ round, box }) {
    round(-0.36, 0, 0, 0.1, 0.34, 'jar', 'casing', { rows: [[4, 0.24, 0, 0]] });
    round(-0.36, 0.32, 0, 0.08, 0.16, 'ball', 'casing', { rows: [[4, 0.24, 0, 0]] });
    box([-0.14, -0.1, 0.36, 0.42, 0.06, 0.12], 'gold');
    box([0.1, 0.14, 0.36, 0.42, 0.04, 0.18], 'dark');
  },
  /** A beetle of turquoise, 0.8 m long. */
  scarab({ oval, box }) {
    oval([-0.26, 0.26, 0, 0.3, -0.3, 0.26], 'dome', 'turquoise');
    oval([-0.16, 0.16, 0, 0.2, 0.18, 0.42], 'dome', 'blue');
    box([-0.01, 0.01, 0.2, 0.31, -0.28, 0.2], 'gold');
    box([0.2, 0.38, 0.02, 0.06, -0.18, -0.13], 'gold', { mirror: 'x', rows: [[3, 0, 0, 0.18]] });
  },
  /** Painted vases, 1 m high together. */
  vases({ round }) {
    round(-0.25, 0, 0, 0.16, 0.62, 'vase', 'clay');
    round(0.15, 0, 0.1, 0.2, 0.5, 'jar', 'turquoise');
    round(0.16, 0.16, 0.1, 0.21, 0.08, 'pole', 'gold');
    round(0.05, 0, -0.22, 0.12, 0.75, 'papyrus', 'casing');
  },
  /** A painted papyrus in a frame, 2.4 m wide, for a wall behind it. */
  papyrus({ box, round }) {
    box([-1.2, 1.2, 1.1, 2.7, 0, 0.06], 'wood', { pattern: 'wood' });
    box([-1.1, 1.1, 1.2, 2.6, 0.06, 0.08], 'linen', { pattern: 'reed' });
    box([-1, 1, 2.4, 2.5, 0.08, 0.09], 'blue', { rows: [[2, 0, -1.1, 0]] });
    round(0.75, 2.1, 0.06, 0.13, 0.25, 'ball', 'red');
    box([-0.85, -0.67, 1.5, 1.95, 0.08, 0.1], 'white', { rows: [[3, 0.5, 0, 0]] }); // three people who walk
    box([-0.82, -0.7, 1.95, 2.1, 0.08, 0.1], 'skin', { rows: [[3, 0.5, 0, 0]] });
    box([-0.67, -0.5, 1.75, 1.8, 0.08, 0.1], 'skin', { rows: [[3, 0.5, 0, 0]] });
    box([-0.84, -0.68, 2.06, 2.16, 0.08, 0.11], 'black', { rows: [[3, 0.5, 0, 0]] });
  },
  /** A light chariot, 2.6 m long along z. */
  chariot({ box, round, oval }) {
    oval([0.6, 0.7, 0.05, 1.15, -0.55, 0.55], 'ball', 'gold', { mirror: 'x', pattern: 'metal' });
    round(0, 0.55, 0, 0.06, 0.1, 'pole', 'dark');
    box([-0.7, 0.7, 0.56, 0.64, -0.04, 0.04], 'wood', { pattern: 'wood' });
    box([-0.5, 0.5, 0.65, 0.72, -0.5, 0.35], 'wood', { pattern: 'wood', ...solid });
    box([-0.5, 0.5, 0.72, 1.45, 0.3, 0.36], 'red', { pattern: 'rug', ...solid });
    box([0.46, 0.52, 0.72, 1.3, -0.3, 0.3], 'gold', { mirror: 'x', pattern: 'metal' });
    box([-0.04, 0.04, 0.6, 0.68, 0.35, 2.1], 'wood', { pattern: 'wood' });
    box([-0.6, 0.6, 0.66, 0.74, 2, 2.1], 'gold', { pattern: 'metal' });
  },
  /** The ship of Khufu, 14 m long along x. */
  ship({ box, taper, round }) {
    box([-4.5, 4.5, 0.6, 1.5, -1.1, 1.1], 'wood', { pattern: 'wood', ...solid });
    box([4.5, 5.9, 0.95, 1.65, -0.75, 0.75], 'wood', { mirror: 'x', pattern: 'wood' });
    box([5.9, 6.7, 1.3, 2.1, -0.45, 0.45], 'wood', { mirror: 'x', pattern: 'wood' });
    box([6.6, 7, 1.9, 3.4, -0.2, 0.2], 'wood', { mirror: 'x', pattern: 'wood' });
    round(6.8, 3.4, 0, 0.3, 0.5, 'lotus', 'gold', { mirror: 'x' });
    box([-3.4, 0.6, 1.5, 2.9, -0.8, 0.8], 'bronze', { pattern: 'reed' });
    box([-3.6, 0.8, 2.9, 3, -0.95, 0.95], 'wood', { pattern: 'wood' });
    box([1, 4.2, 2.6, 2.7, -0.9, 0.9], 'linen', { pattern: 'cloth' });
    round(1.2, 1.5, 0.75, 0.05, 1.1, 'pole', 'wood', { mirror: 'z', rows: [[3, 1.4, 0, 0]] });
    for (const x of [-3, -1.6, 2, 3.4]) box([x - 0.05, x + 0.05, 1.35, 1.45, 1, 3], 'wood', { mirror: 'z', pattern: 'wood' });
    taper([-4, -3.8, 0, 0.6, -0.9, 0.9], 0, 0.2, 'marbleDark', { rows: [[3, 3.9, 0, 0]] });
  },
  /** Somebody to look at: a head on a plinth, 1.8 m high. */
  bust({ box, round, taper }) {
    box([-0.3, 0.3, 0, 1.1, -0.3, 0.3], 'marbleDark', { pattern: 'marble', ...solid });
    taper([-0.24, 0.24, 1.1, 1.28, -0.14, 0.14], 0.1, 0.06, 'gold');
    round(0, 1.25, 0, 0.07, 0.2, 'pole', 'skin');
    round(0, 1.38, 0.02, 0.14, 0.32, 'ball', 'skin');
    box([0.03, 0.09, 1.54, 1.57, 0.13, 0.16], 'dark', { mirror: 'x' });
    box([-0.04, 0.04, 1.45, 1.47, 0.13, 0.16], 'red');
    round(0, 1.56, -0.05, 0.14, 0.34, 'lotus', 'blue');
    round(0, 1.66, -0.05, 0.16, 0.05, 'pole', 'gold');
  },
  /** A post with a rope to the next one, 1.5 m further along x. */
  rope({ round, box }) {
    round(0, 0, 0, 0.15, 0.06, 'dome', 'gold', { pattern: 'metal' });
    round(0, 0, 0, 0.035, 0.95, 'pole', 'gold', { pattern: 'metal', ...solid });
    round(0, 0.92, 0, 0.06, 0.1, 'ball', 'gold', { pattern: 'metal' });
    box([0.05, 0.5, 0.76, 0.82, -0.025, 0.025], 'red');
    box([0.5, 1, 0.68, 0.74, -0.025, 0.025], 'red');
    box([1, 1.45, 0.76, 0.82, -0.025, 0.025], 'red');
  },
};
