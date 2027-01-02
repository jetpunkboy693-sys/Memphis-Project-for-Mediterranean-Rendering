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
    round(0, 1.25, 0, 0.26, 0.35, 'cone', 'gold', { pattern: 'glow', extra: 1, level: 1 });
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

  // --- From here on: what stands in and around stores ---

  /** A shelf in the middle of a store, 3 m long along x, with goods on both sides. */
  gondola({ box, round }) {
    box([-1.5, 1.5, 0, 0.14, -0.42, 0.42], 'dark', { solid: true });
    box([-1.5, 1.5, 0.14, 1.5, -0.03, 0.03], 'cream', { solid: true });
    box([-1.53, -1.48, 0, 1.55, -0.42, 0.42], 'white', { mirror: 'x', solid: true });
    box([-1.5, 1.5, 0.52, 0.55, -0.38, 0.38], 'white', { rows: [[3, 0, 0.36, 0]] });
    const goods = /** @type {const} */ (['red', 'yellow', 'turquoise', 'orange', 'green', 'purple', 'blue', 'pink']);
    for (let row = 0; row < 4; row++) for (const side of [-1, 1]) for (let n = 0; n < 2; n++) {
      const low = [0.14, 0.55, 0.91, 1.27][row];
      const z = side * 0.24;
      const color = goods[(row * 3 + n * 2 + (side > 0 ? 1 : 0)) % goods.length];
      if ((row + n) % 3 === 2) round(-1.36 + n * 1.45, low, z, 0.065, 0.2, 'pole', color, { pattern: 'metal', rows: [[8, 0.17, 0, 0]] });
      else box([-1.43 + n * 1.45, -1.25 + n * 1.45, low, low + 0.24 - (n % 2) * 0.05, z - 0.1, z + 0.1], color, { rows: [[6, 0.23, 0, 0]] });
    }
  },
  /** A fridge with a glass door, 1 m wide and 2.1 m high, against a wall behind it. It shines. */
  fridge({ box, round }) {
    box([-0.5, 0.5, 0, 2.1, 0, 0.1], 'steel', { pattern: 'metal' });
    box([-0.5, -0.45, 0, 2.1, 0, 0.66], 'night', { mirror: 'x', solid: true });
    box([-0.5, 0.5, 0, 0.18, 0, 0.66], 'night', { solid: true });
    box([-0.5, 0.5, 1.9, 2.12, 0, 0.68], 'night', { solid: true });
    box([-0.44, 0.44, 1.84, 1.9, 0.5, 0.6], 'cream', { pattern: 'glow', extra: 1 });
    box([-0.45, 0.45, 0.56, 0.59, 0.1, 0.56], 'white', { rows: [[3, 0, 0.42, 0]] });
    for (let row = 0; row < 4; row++) round(-0.36, 0.18 + row * 0.42, 0.42, 0.075, 0.3, row % 2 ? 'vase' : 'pole', /** @type {const} */ (['red', 'green', 'orange', 'blue'])[row], { rows: [[5, 0.18, 0, 0]] });
    box([-0.44, 0.44, 0.18, 1.9, 0.62, 0.65], 'glass', { pattern: 'glass', extra: 1, solid: true });
    box([0.34, 0.38, 0.8, 1.3, 0.65, 0.7], 'steel', { pattern: 'metal' });
  },
  /** A counter, 2 m wide and 1 m high, whose front looks to +z. */
  counter({ box }) {
    box([-1, 1, 0.06, 0.94, -0.35, 0.3], 'wood', { pattern: 'wood', solid: true });
    box([-1, 1, 0, 0.08, -0.32, 0.26], 'dark');
    box([-1.03, 1.03, 0.94, 1, -0.38, 0.36], 'cream', { pattern: 'plain' });
  },
  /** A till for a counter below it, for somebody who stands at -z. */
  till({ box }) {
    box([-0.2, 0.2, 0, 0.1, -0.16, 0.16], 'dark');
    box([-0.17, 0.17, 0.14, 0.4, -0.02, 0.03], 'dark');
    box([-0.15, 0.15, 0.16, 0.38, -0.035, -0.02], 'turquoise', { pattern: 'glow', extra: 1 });
    box([0.28, 0.4, 0, 0.05, 0.02, 0.2], 'night');
    box([-0.11, 0.11, 0.22, 0.34, 0.03, 0.04], 'green', { pattern: 'glow', extra: 1 });
  },
  /** A round table, 0.9 m wide. */
  table({ round }) {
    round(0, 0, 0, 0.26, 0.05, 'pole', 'dark', { pattern: 'metal' });
    round(0, 0.04, 0, 0.045, 0.7, 'pole', 'dark', { pattern: 'metal', solid: true });
    round(0, 0.72, 0, 0.45, 0.05, 'pole', 'wood', { pattern: 'wood', solid: true });
  },
  /** A bistro chair that looks to +z. */
  seat({ box, round }) {
    round(0, 0.42, 0, 0.21, 0.05, 'pole', 'leaf');
    box([-0.17, -0.13, 0, 0.42, -0.17, -0.13], 'dark', { mirror: 'xz' });
    box([-0.18, 0.18, 0.66, 0.9, -0.2, -0.16], 'leaf');
    box([-0.17, -0.14, 0.42, 0.9, -0.2, -0.16], 'dark', { mirror: 'x' });
  },
  /** A sunshade, 2.6 m high and 2.4 m wide. */
  parasol({ round, box }) {
    round(0, 0, 0, 0.24, 0.1, 'pole', 'grey');
    round(0, 0, 0, 0.03, 2.5, 'pole', 'wood');
    round(0, 2.05, 0, 1.25, 0.55, 'cone', 'red', { level: 1 });
    round(0, 2.0, 0, 1.27, 0.08, 'pole', 'cream', { level: 1 });
    round(0, 2.55, 0, 0.06, 0.12, 'ball', 'gold');
  },
  /** A crate with fruit, 0.7 m wide, tilted towards +z. */
  oranges({ box, round }) {
    box([-0.36, 0.36, 0, 0.2, -0.24, 0.24], 'wood', { pattern: 'wood', solid: true });
    round(-0.25, 0.13, -0.14, 0.075, 0.14, 'ball', 'orange', { rows: [[4, 0.165, 0, 0], [3, 0, 0, 0.14]] });
    round(-0.16, 0.24, -0.07, 0.075, 0.13, 'ball', 'orange', { rows: [[3, 0.165, 0, 0], [2, 0, 0, 0.14]] });
  },
  apples({ box, round }) {
    box([-0.36, 0.36, 0, 0.2, -0.24, 0.24], 'wood', { pattern: 'wood', solid: true });
    round(-0.25, 0.13, -0.14, 0.075, 0.14, 'ball', 'red', { rows: [[4, 0.165, 0, 0], [3, 0, 0, 0.14]] });
    round(-0.16, 0.24, -0.07, 0.075, 0.13, 'ball', 'leaf', { rows: [[3, 0.165, 0, 0], [2, 0, 0, 0.14]] });
  },
  greens({ box, round }) {
    box([-0.36, 0.36, 0, 0.2, -0.24, 0.24], 'wood', { pattern: 'wood', solid: true });
    round(-0.22, 0.12, -0.1, 0.12, 0.2, 'ball', 'leaf', { pattern: 'leaves', rows: [[3, 0.22, 0, 0], [2, 0, 0, 0.2]] });
  },
  figs({ box, round }) {
    box([-0.36, 0.36, 0, 0.2, -0.24, 0.24], 'wood', { pattern: 'wood', solid: true });
    round(-0.26, 0.14, -0.15, 0.06, 0.13, 'vase', 'purple', { rows: [[5, 0.13, 0, 0], [3, 0, 0, 0.14]] });
  },
  /** A barrel, 1 m high. */
  barrel({ round }) {
    round(0, 0, 0, 0.36, 0.95, 'cushion', 'wood', { pattern: 'wood', solid: true });
    round(0, 0.2, 0, 0.37, 0.06, 'pole', 'dark', { pattern: 'metal', rows: [[2, 0, 0.5, 0]] });
    round(0, 0.9, 0, 0.27, 0.05, 'pole', 'crust', { pattern: 'wood' });
  },
  /** A jar of beer with a clay stopper, 1 m high. */
  jar({ round }) {
    round(0, 0, 0, 0.28, 0.85, 'jar', 'clay', { solid: true });
    round(0, 0.5, 0, 0.27, 0.07, 'pole', 'blue');
    round(0, 0.83, 0, 0.12, 0.14, 'dome', 'cream');
  },
  /** A shelf with bottles, 2 m wide and 2.3 m high, against a wall behind it. */
  bottles({ box, round }) {
    box([-1, 1, 0, 2.3, 0, 0.05], 'dark', { pattern: 'wood' });
    box([-1, -0.94, 0, 2.3, 0, 0.36], 'wood', { mirror: 'x', pattern: 'wood', solid: true });
    box([-1, 1, 0, 0.5, 0.04, 0.36], 'wood', { pattern: 'wood', solid: true });
    box([-1, 1, 0.5, 0.54, 0, 0.36], 'wood', { pattern: 'wood', rows: [[5, 0, 0.44, 0]] });
    for (let row = 0; row < 4; row++) round(-0.84, 0.54 + row * 0.44, 0.19, 0.062, 0.33, 'vase', /** @type {const} */ (['green', 'bronze', 'gold', 'clay'])[row], { rows: [[11, 0.168, 0, 0]] });
  },
  /** A shelf with loaves, 2 m wide and 2.2 m high, against a wall behind it. */
  breads({ box, round, oval }) {
    box([-1, 1, 0, 2.2, 0, 0.05], 'crust', { pattern: 'wood' });
    box([-1, -0.94, 0, 2.2, 0, 0.5], 'wood', { mirror: 'x', pattern: 'wood', solid: true });
    box([-1, 1, 0, 0.45, 0.04, 0.5], 'wood', { pattern: 'wood', solid: true });
    box([-1, 1, 0.45, 0.49, 0, 0.5], 'wood', { pattern: 'wood', rows: [[4, 0, 0.45, 0]] });
    oval([-0.9, -0.52, 0.49, 0.67, 0.12, 0.42], 'cushion', 'crust', { pattern: 'bread', rows: [[4, 0.46, 0, 0]] });
    round(-0.72, 0.94, 0.27, 0.17, 0.2, 'dome', 'crumb', { pattern: 'bread', rows: [[4, 0.47, 0, 0]] });
    box([-0.88, -0.78, 1.39, 1.48, 0.08, 0.46], 'crust', { pattern: 'bread', rows: [[8, 0.235, 0, 0]] });
  },
  /** A glass case to look into, 2 m wide and 1.25 m high. Its front looks to +z. */
  showcase({ box }) {
    box([-1, 1, 0, 0.62, -0.4, 0.4], 'white', { pattern: 'tiles', solid: true });
    box([-1, 1, 0.62, 0.66, -0.38, 0.38], 'steel', { pattern: 'metal' });
    box([-1, 1, 0.66, 1.22, 0.38, 0.4], 'glass', { pattern: 'glass', extra: 1, solid: true });
    box([-1, -0.98, 0.66, 1.22, -0.38, 0.38], 'glass', { mirror: 'x', pattern: 'glass', extra: 1 });
    box([-1.02, 1.02, 1.22, 1.27, -0.42, 0.42], 'steel', { pattern: 'metal', solid: true });
    box([-0.95, 0.95, 1.17, 1.21, 0.2, 0.28], 'cream', { pattern: 'glow', extra: 1 });
  },
  /** A cartoon steak on a tray, 0.5 m wide. */
  steak({ box, oval }) {
    box([-0.27, 0.27, 0, 0.03, -0.2, 0.2], 'leaf');
    oval([-0.24, 0.24, 0.02, 0.12, -0.17, 0.17], 'pole', 'bone');
    oval([-0.2, 0.2, 0.05, 0.14, -0.13, 0.13], 'pole', 'meat');
    oval([-0.06, 0.06, 0.1, 0.155, -0.05, 0.05], 'pole', 'bone');
  },
  /** A cartoon drumstick that lies on its side along x, 0.5 m long. */
  drumstick({ round, oval }) {
    oval([-0.24, 0.1, 0, 0.24, -0.13, 0.13], 'cushion', 'crust', { pattern: 'bread' });
    oval([0.05, 0.16, 0.06, 0.18, -0.07, 0.07], 'ball', 'crust', { pattern: 'bread' });
    oval([0.12, 0.3, 0.095, 0.145, -0.025, 0.025], 'pole', 'bone');
    round(0.31, 0.06, 0.035, 0.045, 0.08, 'ball', 'bone', { mirror: 'z' });
  },
  /** An air conditioner on a flat roof, 1.5 m wide. */
  aircon({ box, round }) {
    box([-0.75, 0.75, 0.1, 0.95, -0.5, 0.5], 'grey', { pattern: 'metal', level: 1 });
    box([-0.65, 0.65, 0, 0.1, -0.4, 0.4], 'dark');
    round(-0.35, 0.93, 0, 0.27, 0.06, 'pole', 'dark', { rows: [[2, 0.7, 0, 0]] });
    box([-0.6, 0.6, 0.3, 0.34, 0.49, 0.52], 'dark', { rows: [[5, 0, 0.11, 0]] });
  },
  /** A bent pipe of steel on a roof, 1.3 m high. */
  vent({ round, box }) {
    round(0, 0, 0, 0.14, 1.1, 'pole', 'steel', { pattern: 'metal', level: 1 });
    round(0, 1.05, 0, 0.24, 0.24, 'dome', 'grey', { pattern: 'metal', level: 1 });
  },
  /** A bin for the street, 1 m high. */
  bin({ round, box }) {
    round(0, 0, 0, 0.24, 0.8, 'pot', 'green', { pattern: 'metal', solid: true });
    round(0, 0.8, 0, 0.27, 0.16, 'dome', 'dark', { pattern: 'metal' });
    box([-0.12, 0.12, 0.66, 0.76, 0.18, 0.26], 'black');
  },
  /** A box of flowers, 1.6 m long along x. */
  flowerbox({ box, round }) {
    box([-0.8, 0.8, 0, 0.42, -0.2, 0.2], 'wood', { pattern: 'wood', solid: true });
    box([-0.74, 0.74, 0.34, 0.6, -0.16, 0.16], 'leaf', { pattern: 'leaves' });
    round(-0.62, 0.56, 0, 0.1, 0.14, 'ball', 'red', { rows: [[3, 0.56, 0, 0]] });
    round(-0.34, 0.56, 0.06, 0.1, 0.14, 'ball', 'yellow', { rows: [[3, 0.34, 0, 0]] });
  },
  /** A machine that gives money, for a wall behind it. */
  atm({ box }) {
    box([-0.45, 0.45, 0.5, 1.9, 0, 0.14], 'steel', { pattern: 'metal' });
    box([-0.28, 0.28, 1.2, 1.55, 0.13, 0.16], 'turquoise', { pattern: 'glow', extra: 1 });
    box([-0.2, 0.2, 0.98, 1.08, 0.13, 0.24], 'dark');
    box([-0.3, 0.3, 0.76, 0.84, 0.13, 0.2], 'black');
    box([-0.5, 0.5, 1.9, 2.1, 0, 0.3], 'blue');
  },
  /** An arcade machine, 1.8 m high, with each of the three games. */
  ...Object.fromEntries([0, 1, 2].map((game) => [`cabinet${game}`, (/** @type {Kit} */ { box, round }) => {
    const color = /** @type {const} */ (['red', 'blue', 'green'])[game];
    box([-0.36, 0.36, 0, 0.9, -0.4, 0.34], 'night', { solid: true });
    box([-0.36, 0.36, 0.9, 1.9, -0.4, -0.06], 'night', { solid: true });
    box([-0.4, -0.35, 0, 1.92, -0.42, 0.3], color, { mirror: 'x' });
    box([-0.35, 0.35, 0.9, 0.97, -0.08, 0.38], color);
    box([-0.3, 0.3, 1.04, 1.5, -0.07, -0.03], 'black', { pattern: 'screen', extra: game });
    box([-0.35, 0.35, 1.6, 1.86, -0.08, 0.06], 'yellow', { pattern: 'glow', extra: 1 });
    round(-0.16, 0.97, 0.2, 0.02, 0.1, 'pole', 'grey');
    round(-0.16, 1.05, 0.2, 0.045, 0.08, 'ball', 'red');
    round(0.06, 0.97, 0.2, 0.035, 0.03, 'pole', 'yellow', { rows: [[3, 0.1, 0, 0]] });
    box([-0.1, 0.1, 0.35, 0.5, 0.34, 0.36], 'grey', { pattern: 'metal' });
  }])),
  /** A petrol pump, 1.9 m high. */
  pump({ box, round }) {
    box([-0.4, 0.4, 0, 0.14, -0.35, 0.35], 'grey');
    box([-0.34, 0.34, 0.14, 1.6, -0.24, 0.24], 'white', { solid: true, level: 1 });
    box([-0.35, 0.35, 0.14, 0.5, -0.25, 0.25], 'red');
    box([-0.24, 0.24, 1.08, 1.4, 0.23, 0.26], 'turquoise', { pattern: 'glow', extra: 1, mirror: 'z' });
    box([-0.36, 0.36, 1.6, 1.9, -0.26, 0.26], 'orange', { level: 1 });
    box([0.34, 0.42, 0.85, 1.15, -0.1, 0.1], 'dark', { mirror: 'x' });
    round(0.44, 0.35, 0.02, 0.025, 0.6, 'pole', 'black', { mirror: 'x' });
  },

  // --- Offices of the state ---

  /** A desk 2 m wide with papers, a lamp and a chair behind it. */
  desk({ box, round, use }) {
    box([-1, 1, 0.72, 0.8, -0.45, 0.45], 'wood', { pattern: 'wood', solid: true });
    box([-0.95, -0.45, 0, 0.72, -0.4, 0.4], 'bronze', { pattern: 'wood', mirror: 'x' });
    box([-0.3, 0.2, 0.8, 0.83, -0.2, 0.15], 'linen', { pattern: 'reed' });
    round(0.7, 0.8, 0, 0.1, 0.05, 'pole', 'gold', { pattern: 'metal' });
    round(0.7, 0.84, 0, 0.025, 0.32, 'pole', 'gold');
    round(0.7, 1.12, 0, 0.19, 0.17, 'lampshade', 'green');
    use('chair', 0, 0, -0.85, 1);
  },
  /** A sofa with a low table before it, 2.2 m wide. */
  sofa({ box, round }) {
    box([-1.1, 1.1, 0.1, 0.42, -0.4, 0.4], 'blue', { pattern: 'cloth', extra: 9, solid: true });
    box([-1.1, 1.1, 0.42, 0.9, -0.42, -0.2], 'blue', { pattern: 'cloth', extra: 9 });
    box([-1.16, -0.96, 0.1, 0.62, -0.42, 0.4], 'gold', { pattern: 'wood', mirror: 'x' });
    box([-0.7, -0.3, 0.42, 0.76, -0.2, -0.06], 'yellow', { pattern: 'rug', mirror: 'x' });
    box([-0.6, 0.6, 0.34, 0.4, 0.8, 1.4], 'wood', { pattern: 'wood', solid: true });
    box([-0.55, -0.47, 0, 0.34, 0.86, 1.34], 'gold', { mirror: 'x' });
    round(0, 0.4, 1.1, 0.14, 0.12, 'bowl', 'turquoise');
  },
  /** A ship for the long way to Punt, 8.4 m long along z and 6.4 m high, on a stand: cedar planks, a striped sail, two oars to steer with, and its cargo on deck. */
  tradeShip({ box, taper, round }) {
    for (const z of [-2.4, 2.4]) box([-0.7, 0.7, 0, 0.5, z - 0.15, z + 0.15], 'bronze', { pattern: 'wood' });
    // The hull: three layers, each wider and longer, and a stem and stern that rise and end in a papyrus flower.
    taper([-0.62, 0.62, 0.3, 0.72, -2.7, 2.7], -0.22, -0.5, 'wood', { pattern: 'wood' });
    taper([-0.84, 0.84, 0.72, 1.12, -3.2, 3.2], -0.14, -0.35, 'crust', { pattern: 'wood' });
    box([-1, 1, 1.12, 1.24, -3.5, 3.5], 'blue', { pattern: 'bands' });
    for (const side of [-1, 1]) {
      for (const [at, low, high, half] of [[3.6, 0.95, 1.6, 0.42], [3.95, 1.35, 2.2, 0.28], [4.15, 1.95, 2.8, 0.17]]) box([-half, half, low, high, side * at - 0.28, side * at + 0.28], 'crust', { pattern: 'wood' });
      round(0, 2.75, side * 4.2, 0.26, 0.5, 'lotus', 'gold');
      box([side * 1.02 - 0.03, side * 1.02 + 0.03, 1.24, 1.6, -3, 3], 'wood', { pattern: 'net', extra: 0.3 });
      box([side * 1.1 - 0.04, side * 1.1 + 0.04, 0.5, 2.3, -3.3, -3.18], 'wood', { pattern: 'wood' });
      box([side * 1.1 - 0.05, side * 1.1 + 0.05, 0.2, 0.9, -3.48, -3], 'bronze', { pattern: 'wood' });
      for (let i = 0; i < 5; i++) box([side * 1.25 - 0.3, side * 1.25 + 0.3, 1.16, 1.22, -1.9 + i * 0.95, -1.82 + i * 0.95], 'crumb', { pattern: 'wood' });
    }
    round(0, 1.2, 0.2, 0.09, 5.1, 'pole', 'wood', { pattern: 'wood' });
    box([-2.2, 2.2, 2.3, 2.38, 0.24, 0.32], 'wood', { pattern: 'wood' });
    box([-2.2, 2.2, 5.5, 5.58, 0.24, 0.32], 'wood', { pattern: 'wood' });
    for (let i = 0; i < 7; i++) box([-2.1 + i * 0.6, -1.5 + i * 0.6, 2.38, 5.5, 0.26, 0.29], i % 2 ? 'red' : 'linen', { pattern: 'cloth', extra: 9 });
    box([-0.02, 0.02, 1.9, 6.1, -3.1, -3.06], 'dark');
    for (const [x, z, color] of /** @type {const} */ ([[-0.45, 1.5, 'clay'], [0.05, 1.7, 'turquoise'], [0.5, 1.45, 'clay']])) round(x, 1.24, z, 0.22, 0.62, 'jar', color);
    box([-0.6, 0.1, 1.24, 1.7, -1.5, -0.8], 'crust', { pattern: 'wood' });
    round(0.45, 1.24, -1.1, 0.26, 0.34, 'basket', 'crumb', { pattern: 'reed' });
    round(0.45, 1.5, -1.1, 0.34, 0.6, 'ball', 'leaf', { pattern: 'leaves' });
    box([-0.55, 0.55, 1.24, 2.2, -2.7, -1.9], 'gold', { pattern: 'net', extra: 0.16 });
    box([-0.65, 0.65, 2.2, 2.28, -2.8, -1.8], 'red', { pattern: 'cloth', extra: 9 });
  },
  /** What is over a window of a wall behind it, 2 m wide: a blue beam with a small sun. Its foot is the top of the window. */
  windowTop({ box, round }) {
    box([-1.4, 1.4, 0.25, 0.55, 0, 0.4], 'blue', { level: 1 });
    round(0, 0.45, 0.3, 0.22, 0.4, 'ball', 'gold', { pattern: 'metal' });
  },
  /** A curtain on the left side of a window 2 m wide, for a room whose wall is behind it. */
  curtain({ box }) {
    box([-1.3, -0.72, 0, 6, 0, 0.12], 'red', { pattern: 'cloth', extra: 9, mirror: 'x' });
    box([-1.4, 1.4, 6, 6.14, 0, 0.18], 'gold', { pattern: 'metal' });
  },
};
