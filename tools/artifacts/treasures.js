// Treasures: what lies in the museum, and the throne of the Pharaoh.
/** @typedef {import('./clay.js').ClayKit} ClayKit */
/** @type {Record<string, (kit: ClayKit) => void>} */
export const TREASURES = {
  /** The golden mask, 0.62 m high. */
  mask({ clay, ball, rod, box }) {
    clay(0.0065);
    const gold = 'gold';
    const shine = /** @type {const} */ ({ pattern: 'metal' });
    const look = /** @type {const} */ ({ pattern: 'stripes', extra: 0.028 });
    ball([0, 0.36, 0.01], [0.088, 0.112, 0.1], gold, shine);
    ball([0, 0.285, 0.045], [0.06, 0.055, 0.062], gold, { soft: 0.05, ...shine });
    rod([0, 0.37, 0.105], [0, 0.32, 0.126], 0.011, 0.018, gold, { soft: 0.018, ...shine });
    ball([0.037, 0.365, 0.094], [0.022, 0.0125, 0.015], 'white', { soft: 0.002, pair: true });
    ball([0.037, 0.365, 0.105], [0.0095, 0.011, 0.006], 'black', { soft: 0, pair: true });
    rod([0.014, 0.352, 0.106], [0.062, 0.353, 0.088], 0.0055, 0.0055, 'lapis', { soft: 0, pair: true });
    rod([0.062, 0.355, 0.088], [0.098, 0.35, 0.05], 0.0055, 0.0055, 'lapis', { soft: 0, pair: true });
    rod([0.018, 0.405, 0.104], [0.078, 0.398, 0.072], 0.007, 0.006, 'lapis', { soft: 0, pair: true });
    rod([-0.024, 0.287, 0.103], [0.024, 0.287, 0.103], 0.0105, 0.0105, gold, { soft: 0.008, ...shine });
    rod([-0.018, 0.272, 0.1], [0.018, 0.272, 0.1], 0.01, 0.01, gold, { soft: 0.008, ...shine });
    rod([-0.028, 0.28, 0.114], [0.028, 0.28, 0.114], 0.0035, 0.0035, 'bronze', { soft: 0.002 });
    ball([0.092, 0.345, 0.01], [0.014, 0.034, 0.022], gold, { soft: 0.008, pair: true, ...shine });
    ball([0, 0.42, -0.005], [0.122, 0.095, 0.115], 'lapis', { soft: 0.01, ...look });
    rod([0.1, 0.4, -0.02], [0.2, 0.2, -0.03], 0.034, 0.045, 'lapis', { soft: 0.05, pair: true, ...look });
    ball([0, 0.24, -0.06], [0.17, 0.2, 0.06], 'lapis', { soft: 0.04, ...look });
    box([0.13, 0.12, 0.05], [0.046, 0.11, 0.022], 'lapis', { soft: 0.02, turn: [-6, 12, 0], pair: true, ...look });
    ball([0, 0.1, 0.02], [0.16, 0.11, 0.1], gold, { soft: 0.02, pattern: 'stripes', extra: 0.02 });
    rod([0, 0.235, 0.088], [0, 0.085, 0.125], 0.017, 0.024, 'lapis', { soft: 0.004, pattern: 'stripes', extra: 0.016 });
    rod([-0.095, 0.425, 0.06], [0, 0.432, 0.108], 0.012, 0.012, gold, { soft: 0.003, pair: true, ...shine });
    rod([0.022, 0.435, 0.11], [0.022, 0.485, 0.138], 0.011, 0.017, gold, { soft: 0.008, ...shine }); // the cobra
    ball([0.022, 0.512, 0.136], [0.019, 0.024, 0.01], 'turquoise', { soft: 0.006 });
    ball([-0.022, 0.475, 0.125], [0.012, 0.03, 0.014], gold, { soft: 0.008, ...shine }); // and the vulture
    rod([-0.022, 0.5, 0.13], [-0.022, 0.492, 0.158], 0.01, 0.005, gold, { soft: 0.006, ...shine });
  },

  /** A golden coffin in the shape of a king, 2.1 m long, which lies with its feet to +z. */
  coffin({ clay, ball, rod, box, solid }) {
    solid(-0.42, 0.42, 0, 0.62, -1.08, 1.08);
    const shine = /** @type {const} */ ({ pattern: 'metal' });
    clay(0.024);
    ball([0, 0.3, -0.35], [0.38, 0.26, 0.62], 'gold', { soft: 0.1, ...shine });
    ball([0, 0.28, 0.3], [0.32, 0.23, 0.72], 'gold', { soft: 0.14, ...shine });
    box([0, 0.34, 0.95], [0.2, 0.24, 0.1], 'gold', { soft: 0.14, round: 0.06, ...shine });
    box([0, 0.06, 0], [0.34, 0.06, 1], 'bronze', { soft: 0.02, round: 0.03 });
    for (const z of [0.05, 0.3, 0.55]) ball([0, 0.4, z], [0.5, 0.4, 0.035], 'lapis', { as: 'paint' });
    ball([0, 0.55, 0.3], [0.04, 0.2, 0.6], 'lapis', { as: 'paint' });
    rod([0.3, 0.44, -0.3], [-0.03, 0.57, -0.1], 0.07, 0.055, 'gold', { soft: 0.03, pair: true, ...shine }); // arms across the chest
    ball([-0.05, 0.58, -0.08], [0.06, 0.045, 0.05], 'gold', { soft: 0.02, pair: true, ...shine });
    rod([-0.06, 0.6, -0.06], [-0.2, 0.58, -0.42], 0.02, 0.02, 'lapis', { soft: 0, pair: true, pattern: 'stripes', extra: 0.04 }); // crook and flail
    clay(0.012);
    ball([0, 0.46, -0.72], [0.115, 0.13, 0.15], 'gold', { soft: 0.02, ...shine });
    ball([0.05, 0.575, -0.76], [0.028, 0.014, 0.018], 'white', { soft: 0.002, pair: true });
    ball([0.05, 0.588, -0.76], [0.012, 0.008, 0.013], 'black', { soft: 0, pair: true });
    rod([0.022, 0.58, -0.8], [0.1, 0.55, -0.795], 0.009, 0.007, 'lapis', { soft: 0, pair: true });
    rod([0, 0.585, -0.76], [0, 0.605, -0.69], 0.014, 0.023, 'gold', { soft: 0.02, ...shine });
    rod([-0.03, 0.58, -0.645], [0.03, 0.58, -0.645], 0.014, 0.014, 'gold', { soft: 0.01, ...shine });
    rod([0, 0.575, -0.58], [0, 0.6, -0.4], 0.022, 0.03, 'lapis', { soft: 0.004, pattern: 'metal' });
    ball([0, 0.4, -0.86], [0.2, 0.19, 0.16], 'lapis', { soft: 0.02 });
    rod([0.16, 0.42, -0.8], [0.25, 0.4, -0.48], 0.07, 0.055, 'lapis', { soft: 0.05, pair: true });
    rod([0, 0.6, -0.86], [0, 0.67, -0.84], 0.02, 0.026, 'gold', { soft: 0.01, ...shine });
  },

  /** The queen with the tall blue crown, 0.5 m high. */
  queen({ clay, ball, rod, drum }) {
    clay(0.0075);
    const skin = 'skin';
    ball([0, 0.03, 0], [0.15, 0.05, 0.075], skin, { soft: 0.03 });
    ball([0, 0.055, 0.015], [0.12, 0.05, 0.08], 'gold', { soft: 0.01, pattern: 'stripes', extra: 0.018 });
    rod([0, 0.06, -0.01], [0, 0.2, 0.035], 0.045, 0.036, skin, { soft: 0.04 }); // the long neck
    ball([0, 0.265, 0.045], [0.056, 0.075, 0.07], skin, { soft: 0.02 });
    ball([0, 0.215, 0.07], [0.036, 0.034, 0.04], skin, { soft: 0.03 });
    rod([0, 0.275, 0.108], [0, 0.243, 0.122], 0.006, 0.0105, skin, { soft: 0.012 });
    ball([0.024, 0.268, 0.1], [0.0145, 0.009, 0.01], 'white', { soft: 0.001, pair: true });
    ball([0.024, 0.268, 0.1075], [0.0065, 0.008, 0.0045], 'black', { soft: 0, pair: true });
    rod([0.01, 0.276, 0.108], [0.044, 0.273, 0.092], 0.0038, 0.0038, 'black', { soft: 0, pair: true });
    rod([0.012, 0.292, 0.106], [0.05, 0.288, 0.086], 0.0042, 0.0034, 'black', { soft: 0, pair: true });
    ball([0, 0.2195, 0.1055], [0.0165, 0.0055, 0.008], 'red', { soft: 0.002 });
    ball([0, 0.2105, 0.1035], [0.0125, 0.0055, 0.008], 'red', { soft: 0.002 });
    ball([0.058, 0.25, 0.03], [0.009, 0.021, 0.013], skin, { soft: 0.005, pair: true });
    drum([0, 0.29, 0.015], 0.185, 0.072, 0.112, 'lapis', { soft: 0.012, deep: 1.15 });
    drum([0, 0.285, 0.018], 0.018, 0.075, 0.076, 'gold', { soft: 0.003, deep: 1.15 });
    drum([0, 0.375, 0.016], 0.03, 0.0935, 0.1, 'gold', { soft: 0.002, deep: 1.15, pattern: 'stripes', extra: 0.012 });
    rod([0, 0.3, 0.1], [0, 0.345, 0.12], 0.006, 0.009, 'gold', { soft: 0.004 });
  },

  /** A jar for what had to last forever, with the head of a falcon. 0.42 m high. */
  falconJar({ clay, ball, rod, drum }) {
    clay(0.0085);
    drum([0, 0, 0], 0.24, 0.058, 0.09, 'alabaster', { soft: 0.02 });
    ball([0, 0.22, 0], [0.095, 0.055, 0.095], 'alabaster', { soft: 0.03 });
    ball([0, 0.325, 0.005], [0.066, 0.062, 0.07], 'alabaster', { soft: 0.015 });
    rod([0, 0.325, 0.07], [0, 0.3, 0.1], 0.018, 0.006, 'black', { soft: 0.008 });
    ball([0.036, 0.338, 0.052], [0.012, 0.012, 0.011], 'black', { soft: 0.001, pair: true });
    drum([0, 0.262, 0], 0.018, 0.088, 0.086, 'lapis', { soft: 0.003 });
    ball([0, 0.12, 0.09], [0.035, 0.07, 0.04], 'lapis', { as: 'paint' });
  },
  /** Its neighbour, with the head of a person. */
  humanJar({ clay, ball, rod, drum }) {
    clay(0.0085);
    drum([0, 0, 0], 0.24, 0.058, 0.09, 'alabaster', { soft: 0.02 });
    ball([0, 0.22, 0], [0.095, 0.055, 0.095], 'alabaster', { soft: 0.03 });
    ball([0, 0.325, 0.012], [0.052, 0.062, 0.058], 'alabaster', { soft: 0.015 });
    ball([0, 0.34, -0.012], [0.072, 0.066, 0.06], 'lapis', { soft: 0.004, pattern: 'stripes', extra: 0.014 });
    rod([0, 0.325, 0.068], [0, 0.308, 0.076], 0.006, 0.009, 'alabaster', { soft: 0.006 });
    ball([0.022, 0.332, 0.061], [0.011, 0.007, 0.006], 'black', { soft: 0, pair: true });
    rod([-0.012, 0.292, 0.063], [0.012, 0.292, 0.063], 0.005, 0.005, 'red', { soft: 0 });
    drum([0, 0.262, 0], 0.018, 0.088, 0.086, 'lapis', { soft: 0.003 });
    ball([0, 0.12, 0.09], [0.035, 0.07, 0.04], 'lapis', { as: 'paint' });
  },

  /** A winged beetle of turquoise and gold, 0.9 m wide, that stands upright. */
  wingedScarab({ clay, ball, rod, box }) {
    clay(0.0115);
    ball([0, 0.3, 0.02], [0.105, 0.14, 0.06], 'turquoise', { soft: 0.01 });
    ball([0, 0.44, 0.02], [0.078, 0.045, 0.05], 'lapis', { soft: 0.012 });
    rod([0, 0.18, 0.08], [0, 0.42, 0.075], 0.0055, 0.0055, 'gold', { soft: 0 });
    for (const [y, out, up] of [[0.4, 0.17, 0.08], [0.3, 0.19, -0.02], [0.22, 0.16, -0.1]]) rod([0.08, y, 0.01], [out, y + up, 0.02], 0.014, 0.01, 'gold', { soft: 0.008, pair: true });
    // Two wings of three rows of feathers each.
    ball([0.24, 0.4, 0], [0.22, 0.105, 0.016], 'gold', { soft: 0.004, turn: [0, 0, 24], pair: true });
    ball([0.235, 0.385, 0.004], [0.195, 0.075, 0.018], 'lapis', { soft: 0, turn: [0, 0, 24], pair: true });
    ball([0.215, 0.38, 0.008], [0.155, 0.045, 0.02], 'turquoise', { soft: 0, turn: [0, 0, 24], pair: true });
    ball([0, 0.56, 0.02], [0.082, 0.082, 0.025], 'red', { soft: 0.002 });
    ball([0, 0.56, 0.015], [0.095, 0.095, 0.018], 'gold', { soft: 0.002 });
    box([0, 0.04, 0], [0.2, 0.04, 0.07], 'gold', { soft: 0.01 });
    rod([0, 0.06, 0], [0, 0.2, 0.01], 0.02, 0.02, 'gold', { soft: 0.01 });
  },

  /** A tall vase with two handles and a painted belt, 0.7 m high. */
  amphora({ clay, ball, rod, drum }) {
    clay(0.0125);
    ball([0, 0.34, 0], [0.155, 0.2, 0.155], 'rose', { soft: 0.03 });
    drum([0, 0.03, 0], 0.2, 0.045, 0.12, 'rose', { soft: 0.06 });
    drum([0, 0, 0], 0.03, 0.075, 0.06, 'rose', { soft: 0.02 });
    drum([0, 0.5, 0], 0.16, 0.06, 0.055, 'rose', { soft: 0.05 });
    drum([0, 0.655, 0], 0.035, 0.07, 0.09, 'rose', { soft: 0.01 });
    ball([0, 0.68, 0], [0.05, 0.06, 0.05], 'black', { soft: 0.01, as: 'cut' });
    rod([0.058, 0.62, 0], [0.15, 0.58, 0], 0.014, 0.014, 'rose', { soft: 0.012, pair: true });
    rod([0.15, 0.58, 0], [0.145, 0.43, 0], 0.014, 0.014, 'rose', { soft: 0.012, pair: true });
    ball([0, 0.37, 0], [0.3, 0.05, 0.3], 'lapis', { as: 'paint' });
    ball([0, 0.37, 0], [0.3, 0.024, 0.3], 'gold', { as: 'paint' });
    ball([0, 0.27, 0], [0.3, 0.012, 0.3], 'black', { as: 'paint' });
  },

  /** The throne of the Pharaoh, 2.1 m high: gold, with lions for its arms, wings for its back, and a sun over it. */
  throne({ clay, ball, rod, box, solid }) {
    solid(-0.55, 0.55, 0, 0.62, -0.5, 0.6);
    solid(-0.5, 0.5, 0.62, 1.95, -0.52, -0.3);
    const shine = /** @type {const} */ ({ pattern: 'metal' });
    clay(0.022);
    box([0, 0.4, 0], [0.42, 0.12, 0.4], 'gold', { soft: 0, round: 0.03, ...shine });
    box([0, 0.55, 0.02], [0.36, 0.045, 0.36], 'red', { soft: 0.01, round: 0.04 }); // the cushion
    box([0, 1.1, -0.4], [0.4, 0.62, 0.05], 'gold', { soft: 0, turn: [-4, 0, 0], round: 0.04, ...shine });
    box([0, 1.1, -0.345], [0.3, 0.46, 0.02], 'lapis', { soft: 0, turn: [-4, 0, 0], round: 0.015, pattern: 'glyphs', extra: 0.18 });
    for (const z of [-0.34, 0.34]) { // legs of a lion
      rod([0.38, 0.34, z], [0.4, 0.14, z + 0.03], 0.075, 0.045, 'gold', { soft: 0.04, pair: true, ...shine });
      ball([0.4, 0.07, z + 0.06], [0.07, 0.06, 0.1], 'gold', { soft: 0.03, pair: true, ...shine });
    }
    rod([0.43, 0.86, -0.36], [0.43, 0.82, 0.26], 0.05, 0.055, 'gold', { soft: 0.02, pair: true, ...shine }); // arms
    box([0.43, 0.66, -0.06], [0.03, 0.15, 0.3], 'turquoise', { soft: 0.01, pair: true, pattern: 'scales' });
    clay(0.014);
    ball([0.43, 0.9, 0.36], [0.085, 0.09, 0.095], 'gold', { soft: 0.02, pair: true, ...shine }); // with their heads
    ball([0.43, 0.89, 0.3], [0.115, 0.12, 0.06], 'bronze', { soft: 0.02, pair: true });
    ball([0.43, 0.87, 0.445], [0.045, 0.036, 0.04], 'gold', { soft: 0.02, pair: true, ...shine });
    ball([0.43, 0.885, 0.482], [0.016, 0.012, 0.01], 'black', { soft: 0.004, pair: true });
    ball([0.395, 0.925, 0.428], [0.013, 0.011, 0.01], 'black', { soft: 0, pair: true });
    ball([0.465, 0.925, 0.428], [0.013, 0.011, 0.01], 'black', { soft: 0, pair: true });
    ball([0, 1.86, -0.46], [0.17, 0.17, 0.05], 'red', { soft: 0.01 }); // the sun, with a cobra on each side
    ball([0, 1.86, -0.47], [0.2, 0.2, 0.035], 'gold', { soft: 0.006, ...shine });
    rod([0.25, 1.68, -0.44], [0.27, 1.9, -0.4], 0.025, 0.035, 'gold', { soft: 0.02, pair: true, ...shine });
    ball([0.27, 1.94, -0.385], [0.045, 0.055, 0.024], 'turquoise', { soft: 0.01, pair: true });
    ball([0.5, 1.28, -0.44], [0.26, 0.56, 0.035], 'gold', { soft: 0.02, turn: [0, 0, -24], pair: true, ...shine }); // wings
    ball([0.49, 1.29, -0.425], [0.2, 0.47, 0.035], 'lapis', { soft: 0, turn: [0, 0, -24], pair: true, pattern: 'scales' });
    ball([0.46, 1.3, -0.41], [0.12, 0.34, 0.035], 'turquoise', { soft: 0, turn: [0, 0, -24], pair: true, pattern: 'scales' });
  },

  /** Crook and flail, crossed, on a cushion. 0.6 m. */
  regalia({ clay, ball, rod }) {
    clay(0.01);
    ball([0, 0.05, 0], [0.34, 0.06, 0.26], 'red', { soft: 0 });
    rod([-0.2, 0.125, 0.16], [0.14, 0.125, -0.12], 0.014, 0.014, 'lapis', { soft: 0, pattern: 'stripes', extra: 0.05 });
    rod([0.14, 0.125, -0.12], [0.24, 0.125, -0.14], 0.014, 0.014, 'gold', { soft: 0.012 });
    rod([0.24, 0.125, -0.14], [0.25, 0.125, -0.05], 0.014, 0.011, 'gold', { soft: 0.012 });
    rod([0.2, 0.15, 0.16], [-0.14, 0.15, -0.12], 0.013, 0.013, 'gold', { soft: 0 });
    for (const z of [-0.02, 0.03, 0.08]) rod([-0.14, 0.145, -0.12], [-0.28, 0.13, z], 0.009, 0.013, 'turquoise', { soft: 0.004 });
  },

  /** An ankh of gold, 1 m high, on a foot. */
  ankh({ clay, ball, rod, box }) {
    clay(0.016);
    const shine = /** @type {const} */ ({ pattern: 'metal' });
    box([0, 0.04, 0], [0.2, 0.04, 0.14], 'granite', { soft: 0, round: 0.012 });
    rod([0, 0.08, 0], [0, 0.56, 0], 0.055, 0.04, 'gold', shine);
    rod([0.02, 0.58, 0], [0.24, 0.58, 0], 0.038, 0.052, 'gold', { soft: 0.02, pair: true, ...shine });
    ball([0, 0.79, 0], [0.15, 0.21, 0.05], 'gold', { soft: 0.03, ...shine });
    ball([0, 0.8, 0], [0.085, 0.14, 0.12], 'gold', { soft: 0.02, as: 'cut' });
  },
};
