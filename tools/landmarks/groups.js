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
  /** 2 m long. */
  bench({ box }) {
    box([-1, 1, 0.38, 0.48, -0.25, 0.25], 'marble', { solid: true, level: 1 });
    box([0.6, 0.85, 0, 0.38, -0.2, 0.2], 'marbleDark', { mirror: 'x' });
  },
  /** A glass case, 1 m wide and 2 m high, for whatever stands in it at 1 m. */
  glassCase({ box }) {
    box([-0.5, 0.5, 0, 1, -0.5, 0.5], 'basalt', { pattern: 'marble', ...solid });
    box([-0.47, 0.47, 1, 1.05, -0.47, 0.47], 'red');
    box([-0.48, 0.48, 1.05, 1.95, 0.46, 0.48], 'glass', { mirror: 'z', pattern: 'glass', extra: 1, solid: true });
    box([0.46, 0.48, 1.05, 1.95, -0.46, 0.46], 'glass', { mirror: 'x', pattern: 'glass', extra: 1, solid: true });
    box([-0.5, 0.5, 1.95, 2, -0.5, 0.5], 'gold', { pattern: 'metal' });
  },
  /** A lantern post, 3.6 m high, whose light falls on everything around it. */
  lantern({ round, box }) {
    round(0, 0, 0, 0.24, 0.5, 'vase', 'basalt', { pattern: 'metal', level: 1, solid: true });
    round(0, 0.3, 0, 0.09, 2.9, 'column', 'basalt', { pattern: 'metal', level: 1 });
    round(0, 2.95, 0, 0.3, 0.25, 'lotus', 'gold', { pattern: 'metal', level: 1 });
    round(0, 3.15, 0, 0.24, 0.5, 'ball', 'gold', { pattern: 'glow', level: 1 });
    round(0, 3.6, 0, 0.3, 0.16, 'dome', 'gold', { pattern: 'metal' });
    box([-0.03, 0.03, 3.72, 3.95, -0.03, 0.03], 'gold');
  },
  /** A torch on a wall behind it, 1 m high, with a real flame. */
  torch({ round, box }) {
    box([-0.08, 0.08, 0, 0.3, 0, 0.1], 'bronze', { pattern: 'metal' });
    box([-0.04, 0.04, 0.1, 0.2, 0.05, 0.3], 'bronze', { pattern: 'metal' });
    round(0, 0.1, 0.32, 0.09, 0.4, 'lotus', 'bronze', { pattern: 'metal' });
    round(0, 0.46, 0.32, 0.15, 0.45, 'cone', 'gold', { pattern: 'glow', extra: 1 });
  },
  /** A board on a slanted stand, 1.1 m high, to read: about what stands behind it. */
  plaque({ box }) {
    box([-0.05, 0.05, 0, 0.95, -0.04, 0.04], 'basalt', { pattern: 'metal' });
    box([-0.18, 0.18, 0, 0.04, -0.14, 0.14], 'basalt', { pattern: 'metal' });
    box([-0.34, 0.34, 0.92, 1.3, -0.02, 0.03], 'white');
    box([-0.28, 0.28, 1.2, 1.25, 0.03, 0.035], 'dark');
    box([-0.28, 0.24, 1.13, 1.15, 0.03, 0.035], 'dark', { rows: [[4, 0, -0.045, 0]] });
  },
  /** A tub of stone for a real plant, 1.5 m wide. */
  tub({ round }) {
    round(0, 0, 0, 0.75, 0.62, 'pot', 'marbleDark', { pattern: 'marble', solid: true, level: 1 });
    round(0, 0.5, 0, 0.64, 0.14, 'pole', 'earth', { pattern: 'earth', level: 1 });
  },
  /** A long banner for a wall behind it, 3 m wide and 10 m high: an eye, stripes and a golden edge. */
  banner({ box, round }) {
    box([-1.5, 1.5, 0, 10, 0, 0.06], 'red', { pattern: 'cloth', extra: 9, level: 2 });
    box([-1.25, 1.25, 0.4, 9.6, 0.05, 0.09], 'blue', { level: 2 });
    box([-1.05, 1.05, 4.2, 6.3, 0.08, 0.11], 'gold', { pattern: 'glyphs', extra: 2.1, level: 2 });
    box([-1.25, 1.25, 7.2, 7.5, 0.08, 0.11], 'gold', { level: 1, rows: [[2, 0, -4.6, 0]] });
    round(0, 7.9, 0.02, 0.55, 1.1, 'ball', 'gold', { pattern: 'metal', level: 1 });
  },
  /** A wooden chair with a red seat, which looks to +z. */
  chair({ box }) {
    box([-0.26, 0.26, 0.42, 0.5, -0.26, 0.26], 'red', { pattern: 'cloth', extra: 9 });
    box([-0.26, 0.26, 0.5, 1.15, -0.28, -0.22], 'wood', { pattern: 'wood' });
    box([0.19, 0.26, 0, 0.42, 0.18, 0.25], 'gold', { mirror: 'x', rows: [[2, 0, 0, -0.43]] });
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
  /** The scales of Maat, 2.4 m high: a heart on one side, a feather on the other. */
  scales({ box, round }) {
    round(0, 0, 0, 0.42, 0.14, 'pole', 'bronze', { pattern: 'metal', level: 1 });
    round(0, 0.14, 0, 0.09, 2, 'column', 'gold', { pattern: 'metal', level: 1, solid: true });
    round(0, 2.1, 0, 0.14, 0.26, 'ball', 'gold', { pattern: 'metal', level: 1 });
    box([-1.1, 1.1, 2, 2.08, -0.04, 0.04], 'gold', { pattern: 'metal', level: 1 });
    box([0.84, 0.86, 1.05, 2, -0.01, 0.01], 'gold', { mirror: 'x' });
    box([1.16, 1.18, 1.05, 2, -0.01, 0.01], 'gold', { mirror: 'x' });
    round(1, 0.98, 0, 0.34, 0.12, 'bowl', 'gold', { mirror: 'x', pattern: 'metal', level: 1 });
    round(-1, 1.08, 0, 0.13, 0.26, 'jar', 'red');
    box([0.95, 1.05, 1.08, 1.6, -0.02, 0.02], 'white', { pattern: 'cloth', extra: 9 });
  },
  /** A tall window of stained glass light, 2 m wide and 6 m high, for the front of a wall: a frame, a sun and a lotus. */
  litWindow({ box, round }) {
    box([-1.25, 1.25, -0.3, 6.3, 0, 0.1], 'marbleDark', { level: 1 });
    box([-1, 1, 0, 6, 0.08, 0.16], 'sky', { pattern: 'window', extra: 0.4, level: 2 });
    box([-0.05, 0.05, 0, 6, 0.15, 0.22], 'gold', { pattern: 'metal', level: 1, rows: [[2, 0.66, 0, 0]] });
    box([-1, 1, 1.9, 2, 0.15, 0.22], 'gold', { pattern: 'metal', level: 1, rows: [[2, 0, 2, 0]] });
    box([-1.4, 1.4, 6.3, 6.6, 0, 0.4], 'blue', { level: 1 });
    round(0, 6.5, 0.3, 0.22, 0.4, 'ball', 'gold', { pattern: 'metal' });
    box([-1.4, 1.4, -0.5, -0.3, 0, 0.35], 'marble', { level: 1 });
  },
  /** A pair of great doors that stay shut, 4 m wide and 7 m high, in a frame that leans in like the gate of a temple. */
  greatGate({ box, taper, round, use }) {
    taper([-3.2, 3.2, 0, 8.2, -0.1, 0.5], 0.5, 0, 'marble', { pattern: 'marble', level: 2 });
    box([-2.2, 2.2, 0, 7, 0.45, 0.58], 'wood', { pattern: 'wood', level: 2, solid: true });
    for (const y of [0.6, 2.4, 4.2, 6]) box([-2.2, 2.2, y, y + 0.32, 0.56, 0.64], 'gold', { pattern: 'metal', level: 1 });
    round(0.5, 1.2, 0.58, 0.14, 0.2, 'ball', 'gold', { mirror: 'x', rows: [[3, 0.55, 0, 0], [3, 0, 1.8, 0]] });
    box([-0.05, 0.05, 0, 7, 0.56, 0.68], 'dark', { level: 1 });
    round(0.3, 2.9, 0.6, 0.2, 0.4, 'ball', 'gold', { pattern: 'metal', mirror: 'x', level: 1 });
    box([-3, 3, 8.1, 9, -0.1, 0.9], 'blue', { level: 2 });
    for (let i = 0; i < 9; i++) box([-2.85 + i * 0.66, -2.43 + i * 0.66, 8.15, 8.95, 0.88, 0.95], i % 2 ? 'gold' : 'red');
    use('wings', 0, 8.05, 0.95, 0.9);
  },
  /** A painted papyrus in a frame, 2.4 m wide, for a wall behind it. */
  papyrus({ box, round }) {
    box([-1.2, 1.2, 1.1, 2.7, 0, 0.06], 'wood', { pattern: 'wood' });
    box([-1.1, 1.1, 1.2, 2.6, 0.06, 0.08], 'linen', { pattern: 'reed' });
    box([-1, 1, 1.34, 2.44, 0.07, 0.095], 'linen', { pattern: 'glyphs', extra: 10.36 });
    round(0.75, 2.1, 0.06, 0.16, 0.3, 'ball', 'red');
    box([-1, 1, 2.46, 2.54, 0.08, 0.1], 'blue', { rows: [[2, 0, -1.22, 0]] });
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
  /** 2 m high: the sign of life, flat against a wall. */
  ankh({ box, oval }) {
    oval([-0.42, 0.42, 1, 2, -0.06, 0.06], 'ball', 'gold', { pattern: 'metal', level: 1 });
    oval([-0.2, 0.2, 1.25, 1.78, -0.08, 0.1], 'ball', 'blue', { level: 1 });
    box([-0.6, 0.6, 0.82, 1.08, -0.06, 0.06], 'gold', { pattern: 'metal', level: 1 });
    box([-0.13, 0.13, 0, 0.85, -0.06, 0.06], 'gold', { pattern: 'metal', level: 1 });
  },
  /** A fountain jet, 3 m high. */
  jet({ round }) {
    round(0, 0, 0, 0.16, 0.9, 'lotus', 'gold', { pattern: 'metal', level: 1 });
    round(0, 0.8, 0, 0.13, 2.2, 'cone', 'white', { pattern: 'water', level: 1 });
    round(0, 0.7, 0, 0.3, 1.1, 'cone', 'glass', { pattern: 'water' });
    round(0, 0.3, 0, 0.55, 0.06, 'plate', 'white', { pattern: 'water' });
  },
  /** A planted bed edge: a low clipped hedge, 4 m long along x. */
  hedge({ box }) {
    box([-2, 2, 0, 0.62, -0.4, 0.4], 'green', { pattern: 'leaves', level: 2, solid: true });
  },
  /** A rail for a queue of people, 2 m long along x. */
  rail({ box, round }) {
    round(-0.9, 0, 0, 0.04, 1, 'pole', 'gold', { pattern: 'metal', rows: [[2, 1.8, 0, 0]] });
    box([-1, 1, 0.94, 1, -0.03, 0.03], 'gold', { pattern: 'metal', solid: true });
    box([-1, 1, 0.5, 0.54, -0.02, 0.02], 'gold', { pattern: 'metal' });
  },
  /** A long wooden bench with a back, 3 m wide, for a hall full of people. */
  pew({ box }) {
    box([-1.5, 1.5, 0.42, 0.5, -0.28, 0.22], 'wood', { pattern: 'wood', solid: true });
    box([-1.5, 1.5, 0.5, 1.02, -0.34, -0.27], 'wood', { pattern: 'wood' });
    box([-1.5, -1.42, 0, 1.1, -0.36, 0.24], 'bronze', { pattern: 'wood', rows: [[2, 2.92, 0, 0]] });
    box([-1.42, 1.42, 0.5, 0.56, -0.26, 0.2], 'red', { pattern: 'cloth', extra: 9 });
  },
  /** Shelves with scrolls, 3 m wide and 3.2 m high, against a wall behind it. */
  scrolls({ box, round }) {
    box([-1.5, 1.5, 0, 3.2, 0, 0.06], 'dark');
    box([-1.5, -1.42, 0, 3.2, 0, 0.42], 'wood', { pattern: 'wood', rows: [[5, 0.73, 0, 0]], solid: true });
    box([-1.5, 1.5, 0, 0.08, 0, 0.42], 'wood', { pattern: 'wood', rows: [[6, 0, 0.624, 0]] });
    for (let row = 0; row < 5; row++) for (let i = 0; i < 4; i++) {
      const color = /** @type {const} */ (['linen', 'cream', 'red', 'linen', 'blue', 'cream', 'green'])[(row * 3 + i * 2) % 7];
      box([-1.36 + i * 0.73, -0.86 + i * 0.73, 0.1 + row * 0.624, 0.36 + (i % 2) * 0.12 + row * 0.624, 0.08, 0.36], color, { pattern: 'reed' });
    }
  },
};
