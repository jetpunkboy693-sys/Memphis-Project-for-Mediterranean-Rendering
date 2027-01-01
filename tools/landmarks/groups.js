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
  blurb({ box }) {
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
};
