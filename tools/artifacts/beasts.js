// Animals, and those who are half animal.
/** @typedef {import('./clay.js').ClayKit} ClayKit */
/** @type {Record<string, (kit: ClayKit) => void>} */
export const BEASTS = {
  /** 4 m long without its paws' stone, 2.1 m high: a lion with the head of a king. */
  sphinx({ clay, ball, rod, box, solid }) {
    solid(-0.62, 0.62, 0, 1.05, -2, 0.95);
    solid(-0.6, 0.6, 0, 0.36, 0.95, 2);
    solid(-0.45, 0.45, 1.05, 2.05, 0.3, 1);
    const fur = 'stone';
    clay(0.055);
    ball([0, 0.55, -0.4], [0.52, 0.5, 1.5], fur, { soft: 0.1 }); // the long back
    ball([0, 0.62, 0.55], [0.55, 0.62, 0.55], fur, { soft: 0.3 }); // the chest
    ball([0.42, 0.42, -1.35], [0.3, 0.46, 0.55], fur, { soft: 0.12, pair: true }); // haunches
    rod([0.52, 0.14, -1.6], [0.5, 0.13, -0.75], 0.13, 0.13, fur, { soft: 0.1, pair: true });
    rod([0.36, 0.17, 0.55], [0.36, 0.15, 1.8], 0.2, 0.15, fur, { soft: 0.12, pair: true }); // front legs
    ball([0.36, 0.15, 1.86], [0.18, 0.14, 0.17], fur, { soft: 0.05, pair: true });
    for (const x of [0.27, 0.36, 0.45]) rod([x, 0.13, 1.98], [x, 0.2, 1.9], 0.02, 0.02, fur, { soft: 0.03, pair: true, as: 'cut' });
    rod([0.1, 0.35, -1.92], [0.62, 0.12, -1.5], 0.06, 0.05, fur, { soft: 0.05 }); // the tail lies around a haunch
    rod([0.62, 0.12, -1.5], [0.68, 0.1, -0.9], 0.05, 0.07, fur, { soft: 0.04 });
    for (const z of [-0.9, -0.55, -0.2]) rod([0.5, 0.4, z], [0.46, 0.85, z + 0.06], 0.02, 0.02, fur, { soft: 0.06, pair: true, as: 'cut' }); // ribs
    box([0, 0.02, 0], [0.75, 0.05, 2.1], 'stoneDark', { soft: 0, round: 0.02 });
    // The head, four times as big as that of a person, in the same cloth as a king's.
    clay(0.024);
    const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => [x * 2.7, 1.52 + y * 2.7, 0.66 + z * 2.7];
    const big = 2.7;
    const r = (/** @type {number} */ value) => value * big;
    const look = /** @type {const} */ ({ pattern: 'stripes', extra: 0.075 });
    rod(at(0, -0.16, -0.05), at(0, -0.05, 0), r(0.1), r(0.08), fur, { soft: 0.1 });
    ball(at(0, 0.02, 0), [r(0.084), r(0.108), r(0.098)], fur);
    ball(at(0, -0.055, 0.03), [r(0.06), r(0.055), r(0.064)], fur, { soft: 0.12 });
    ball(at(0.045, -0.022, 0.06), [r(0.03), r(0.03), r(0.026)], fur, { soft: 0.08, pair: true });
    rod(at(0, 0.03, 0.092), at(0, -0.014, 0.103), r(0.013), r(0.019), fur, { soft: 0.05 }); // what is left of its nose
    rod(at(0.018, 0.05, 0.09), at(0.066, 0.044, 0.066), r(0.013), r(0.01), fur, { soft: 0.04, pair: true });
    ball(at(0.036, 0.022, 0.081), [r(0.021), r(0.013), r(0.015)], 'stoneDark', { soft: 0.006, pair: true });
    ball(at(0.036, 0.022, 0.0935), [r(0.01), r(0.01), r(0.005)], 'black', { soft: 0, pair: true });
    rod(at(-0.028, -0.06, 0.088), at(0.028, -0.06, 0.088), r(0.014), r(0.014), fur, { soft: 0.02 });
    rod(at(-0.034, -0.061, 0.103), at(0.034, -0.061, 0.103), r(0.0045), r(0.0045), 'black', { soft: 0.01 });
    ball(at(0, -0.1, 0.066), [r(0.024), r(0.018), r(0.022)], fur, { soft: 0.05 });
    ball(at(0.088, 0.004, 0), [r(0.014), r(0.034), r(0.022)], fur, { soft: 0.02, pair: true });
    ball(at(0, 0.075, -0.018), [r(0.112), r(0.08), r(0.11)], fur, { soft: 0.05, ...look });
    rod(at(0.09, 0.055, -0.03), at(0.178, -0.13, -0.045), r(0.032), r(0.04), fur, { soft: 0.13, pair: true, ...look });
    ball(at(0, -0.05, -0.085), [r(0.16), r(0.14), r(0.055)], fur, { soft: 0.1, ...look });
    box(at(0.112, -0.2, 0.045), [r(0.04), r(0.09), r(0.02)], fur, { soft: 0.05, turn: [-8, 12, 2], pair: true, ...look });
    rod(at(-0.088, 0.075, 0.045), at(0, 0.082, 0.092), r(0.012), r(0.012), 'stoneDark', { soft: 0.01, pair: true });
    rod(at(0, 0.085, 0.09), at(0, 0.13, 0.115), r(0.013), r(0.02), 'stoneDark', { soft: 0.03 });
  },

  /** A lion that lies and watches, 1.9 m long, for both sides of a gate. */
  lion({ clay, ball, rod, box, solid }) {
    solid(-0.34, 0.34, 0, 0.72, -1, 0.95);
    solid(-0.3, 0.3, 0.72, 1.25, 0.1, 0.8);
    const fur = 'stone';
    clay(0.03);
    box([0, 0.06, -0.02], [0.36, 0.06, 1], 'stoneDark', { soft: 0, round: 0.01 });
    ball([0, 0.42, -0.25], [0.25, 0.26, 0.68], fur, { soft: 0.1 });
    ball([0.2, 0.32, -0.66], [0.15, 0.24, 0.28], fur, { soft: 0.06, pair: true });
    rod([0.24, 0.17, -0.8], [0.23, 0.17, -0.35], 0.06, 0.06, fur, { soft: 0.05, pair: true });
    rod([0.17, 0.2, 0.25], [0.17, 0.18, 0.82], 0.095, 0.075, fur, { soft: 0.07, pair: true });
    ball([0.17, 0.18, 0.86], [0.085, 0.065, 0.09], fur, { soft: 0.03, pair: true });
    ball([0, 0.58, 0.28], [0.27, 0.34, 0.27], fur, { soft: 0.15 });
    rod([0, 0.3, -0.92], [0.3, 0.17, -0.85], 0.03, 0.03, fur, { soft: 0.03 });
    rod([0.3, 0.17, -0.85], [0.34, 0.16, -0.5], 0.03, 0.045, fur, { soft: 0.03 });
    clay(0.016);
    ball([0, 0.92, 0.38], [0.27, 0.3, 0.2], 'stoneDark', { soft: 0.02, pattern: 'stripes', extra: 0.045 }); // the mane
    ball([0, 0.96, 0.5], [0.155, 0.16, 0.16], fur, { soft: 0.06 });
    ball([0, 0.89, 0.63], [0.095, 0.075, 0.09], fur, { soft: 0.05 });
    ball([0, 0.93, 0.71], [0.036, 0.026, 0.022], 'black', { soft: 0.01 });
    rod([0.01, 0.875, 0.715], [0.06, 0.865, 0.69], 0.006, 0.006, 'black', { soft: 0, pair: true });
    ball([0.072, 1.01, 0.63], [0.026, 0.017, 0.016], 'gold', { soft: 0.003, pair: true });
    ball([0.072, 1.01, 0.645], [0.01, 0.012, 0.008], 'black', { soft: 0, pair: true });
    rod([0.045, 1.05, 0.635], [0.11, 1.045, 0.6], 0.016, 0.012, fur, { soft: 0.015, pair: true });
    ball([0.14, 1.13, 0.46], [0.05, 0.055, 0.03], fur, { soft: 0.02, pair: true });
  },

  /** The cat of Bastet, 0.75 m high, with golden rings in its ears. */
  cat({ clay, ball, rod, box }) {
    const fur = 'granite';
    clay(0.011);
    box([0, 0.02, 0.02], [0.13, 0.02, 0.2], 'gold', { soft: 0, round: 0.006 });
    ball([0, 0.17, -0.06], [0.115, 0.14, 0.135], fur, { soft: 0.04 });
    ball([0.075, 0.13, -0.03], [0.055, 0.095, 0.11], fur, { soft: 0.03, pair: true });
    rod([0, 0.24, -0.02], [0, 0.44, 0.045], 0.098, 0.066, fur, { soft: 0.06 });
    rod([0.042, 0.06, 0.13], [0.046, 0.36, 0.06], 0.026, 0.038, fur, { soft: 0.03, pair: true });
    ball([0.042, 0.055, 0.155], [0.03, 0.02, 0.036], fur, { soft: 0.015, pair: true });
    rod([0.05, 0.05, -0.18], [0.13, 0.05, -0.04], 0.018, 0.018, fur, { soft: 0.02 });
    rod([0.13, 0.05, -0.04], [0.1, 0.05, 0.13], 0.018, 0.012, fur, { soft: 0.02 });
    rod([0, 0.44, 0.05], [0, 0.52, 0.06], 0.05, 0.046, fur, { soft: 0.03 });
    rod([-0.045, 0.45, 0.065], [0.045, 0.45, 0.065], 0.035, 0.035, 'gold', { soft: 0.004, pattern: 'stripes', extra: 0.018 });
    clay(0.008);
    ball([0, 0.57, 0.075], [0.066, 0.06, 0.07], fur);
    ball([0, 0.548, 0.13], [0.034, 0.026, 0.032], fur, { soft: 0.02 });
    ball([0, 0.56, 0.16], [0.01, 0.007, 0.007], 'rose', { soft: 0.003 });
    ball([0.032, 0.583, 0.122], [0.015, 0.011, 0.012], 'gold', { soft: 0.002, pair: true });
    ball([0.032, 0.583, 0.133], [0.0045, 0.009, 0.004], 'black', { soft: 0, pair: true });
    rod([0.04, 0.61, 0.06], [0.054, 0.69, 0.045], 0.03, 0.008, fur, { soft: 0.02, pair: true });
    rod([0.062, 0.628, 0.066], [0.066, 0.612, 0.072], 0.011, 0.011, 'gold', { soft: 0, pair: true });
    ball([0, 0.632, 0.108], [0.012, 0.008, 0.016], 'gold', { soft: 0.002 });
  },

  /** The falcon of Edfu, 1.5 m high, with a crown. */
  falcon({ clay, ball, rod, box, drum, solid }) {
    solid(-0.28, 0.28, 0, 1.2, -0.4, 0.34);
    clay(0.02);
    box([0, 0.05, -0.03], [0.3, 0.05, 0.4], 'stoneDark', { soft: 0, round: 0.01 });
    ball([0, 0.6, 0.02], [0.235, 0.42, 0.215], 'granite', { soft: 0.1 });
    ball([0.175, 0.56, -0.06], [0.085, 0.44, 0.19], 'granite', { soft: 0.02, pair: true, turn: [10, 0, 0], pattern: 'stripes', extra: 0.05 }); // wings
    box([0, 0.3, -0.3], [0.1, 0.24, 0.035], 'granite', { soft: 0.05, turn: [24, 0, 0], pattern: 'stripes', extra: 0.06 });
    rod([0.095, 0.26, 0.08], [0.095, 0.13, 0.12], 0.085, 0.05, 'granite', { soft: 0.05, pair: true });
    for (const x of [0.06, 0.1, 0.14]) rod([x, 0.125, 0.14], [x, 0.115, 0.27], 0.022, 0.015, 'gold', { soft: 0.01, pair: true });
    clay(0.012);
    ball([0, 1.08, 0.08], [0.15, 0.155, 0.165], 'granite');
    rod([0, 0.85, 0.04], [0, 1.02, 0.07], 0.18, 0.145, 'granite', { soft: 0.06 });
    rod([0, 1.08, 0.22], [0, 1.05, 0.3], 0.045, 0.032, 'gold', { soft: 0.02 });
    rod([0, 1.05, 0.3], [0, 0.98, 0.31], 0.03, 0.009, 'gold', { soft: 0.02 });
    ball([0.09, 1.11, 0.195], [0.03, 0.034, 0.028], 'gold', { soft: 0.004, pair: true });
    ball([0.103, 1.11, 0.214], [0.017, 0.02, 0.014], 'black', { soft: 0, pair: true });
    rod([0.105, 1.07, 0.195], [0.112, 0.97, 0.165], 0.014, 0.008, 'gold', { soft: 0, pair: true });
    rod([0.05, 1.165, 0.2], [0.13, 1.15, 0.13], 0.018, 0.013, 'granite', { soft: 0.01, pair: true });
    drum([0, 1.2, 0.04], 0.1, 0.11, 0.135, 'gold', { soft: 0.01 });
    ball([0, 1.38, 0.04], [0.085, 0.15, 0.085], 'gold', { soft: 0.02 });
    rod([0, 1.5, 0.04], [0, 1.58, 0.03], 0.04, 0.026, 'gold', { soft: 0.03 });
  },

  /** Anubis as a jackal on his golden shrine, 1.3 m high and 1.5 m long. */
  jackal({ clay, ball, rod, box, solid }) {
    solid(-0.32, 0.32, 0, 0.72, -0.8, 0.8);
    clay(0.025);
    box([0, 0.34, 0], [0.3, 0.32, 0.76], 'gold', { soft: 0, round: 0.012, pattern: 'glyphs', extra: 0.2 });
    box([0, 0.7, 0], [0.34, 0.045, 0.82], 'gold', { soft: 0, round: 0.015 });
    box([0, 0.03, 0], [0.33, 0.03, 0.8], 'black', { soft: 0, round: 0.01 });
    clay(0.016);
    const fur = 'black';
    ball([0, 0.9, -0.15], [0.12, 0.12, 0.42], fur, { soft: 0.06 });
    ball([0.1, 0.86, -0.42], [0.07, 0.12, 0.17], fur, { soft: 0.04, pair: true });
    rod([0.13, 0.775, -0.5], [0.13, 0.775, -0.2], 0.032, 0.03, fur, { soft: 0.03, pair: true });
    rod([0.08, 0.79, 0.15], [0.08, 0.775, 0.66], 0.045, 0.032, fur, { soft: 0.05, pair: true });
    ball([0, 0.95, 0.15], [0.115, 0.15, 0.14], fur, { soft: 0.08 });
    rod([0, 1, 0.18], [0, 1.16, 0.27], 0.085, 0.062, fur, { soft: 0.05 });
    rod([0, 0.86, -0.56], [0.02, 0.5, -0.8], 0.032, 0.045, fur, { soft: 0.03 }); // the tail hangs down
    rod([-0.05, 1.05, 0.215], [0.05, 1.05, 0.215], 0.062, 0.062, 'gold', { soft: 0.004, pattern: 'stripes', extra: 0.022 });
    clay(0.01);
    ball([0, 1.2, 0.3], [0.066, 0.064, 0.08], fur);
    rod([0, 1.185, 0.35], [0, 1.16, 0.49], 0.042, 0.022, fur, { soft: 0.03 });
    ball([0, 1.172, 0.508], [0.014, 0.011, 0.011], 'grey', { soft: 0.003 });
    ball([0.036, 1.215, 0.36], [0.018, 0.01, 0.013], 'gold', { soft: 0.002, pair: true });
    ball([0.039, 1.215, 0.37], [0.007, 0.008, 0.006], 'black', { soft: 0, pair: true });
    rod([0.038, 1.24, 0.27], [0.058, 1.41, 0.25], 0.034, 0.008, fur, { soft: 0.02, pair: true });
    rod([0.042, 1.27, 0.288], [0.057, 1.37, 0.264], 0.014, 0.005, 'gold', { soft: 0, pair: true });
  },

  /** The little blue hippo with lotus on its back, 0.9 m long here. */
  hippo({ clay, ball, rod }) {
    const blue = 'turquoise';
    clay(0.014);
    ball([0, 0.3, -0.05], [0.19, 0.18, 0.33], blue, { soft: 0.05 });
    for (const z of [-0.24, 0.13]) rod([0.11, 0.24, z], [0.115, 0.05, z], 0.075, 0.062, blue, { soft: 0.04, pair: true });
    ball([0, 0.34, 0.28], [0.13, 0.125, 0.16], blue, { soft: 0.06 });
    ball([0, 0.28, 0.42], [0.125, 0.095, 0.085], blue, { soft: 0.05 });
    ball([0.05, 0.345, 0.475], [0.018, 0.014, 0.012], 'lapis', { soft: 0.006, pair: true });
    rod([0.02, 0.235, 0.505], [0.1, 0.25, 0.46], 0.005, 0.005, 'lapis', { soft: 0, pair: true });
    ball([0.085, 0.43, 0.3], [0.024, 0.022, 0.022], 'black', { soft: 0.006, pair: true });
    ball([0.09, 0.455, 0.2], [0.028, 0.03, 0.014], blue, { soft: 0.012, pair: true });
    for (const [x, y, z] of [[0, 0.475, -0.05], [0.15, 0.38, -0.12], [-0.15, 0.38, 0.02]]) { // flowers painted on
      ball([x, y, z], [0.05, 0.05, 0.05], 'lapis', { as: 'paint' });
      ball([x, y, z], [0.022, 0.06, 0.022], 'gold', { as: 'paint' });
    }
    rod([0, 0.36, -0.37], [0, 0.24, -0.4], 0.02, 0.012, blue, { soft: 0.02 });
  },

  /** A bull of gold with the sun between his horns, 2.2 m long, as if he were about to charge. For the stock exchange. */
  bull({ clay, ball, rod, solid }) {
    solid(-0.4, 0.4, 0, 1.6, -1.05, 1.2);
    const hide = 'gold';
    const look = /** @type {const} */ ({ pattern: 'metal' });
    clay(0.032);
    ball([0, 1.02, -0.35], [0.31, 0.34, 0.68], hide, { soft: 0.12, ...look });
    ball([0, 1.08, 0.3], [0.36, 0.44, 0.48], hide, { soft: 0.2, ...look });
    ball([0, 1.38, 0.3], [0.2, 0.2, 0.34], hide, { soft: 0.14, ...look }); // the hump
    ball([0.2, 0.9, -0.78], [0.17, 0.32, 0.27], hide, { soft: 0.08, pair: true, ...look });
    for (const [x, z, back] of [[0.19, -0.82, -0.1], [-0.19, -0.95, 0.12]]) { // hind legs, one ahead
      rod([x, 0.78, z], [x, 0.44, z + back], 0.13, 0.075, hide, { soft: 0.06, ...look });
      rod([x, 0.44, z + back], [x, 0.1, z + back * 0.2], 0.07, 0.055, hide, { soft: 0.03, ...look });
      rod([x, 0.02, z + back * 0.2 + 0.02], [x, 0.1, z + back * 0.2], 0.075, 0.055, 'bronze', { soft: 0.01 });
    }
    for (const [x, z, knee] of [[0.2, 0.42, 0.1], [-0.2, 0.5, 0.22]]) {
      rod([x, 0.82, z], [x, 0.46, z + knee], 0.125, 0.075, hide, { soft: 0.07, ...look });
      rod([x, 0.46, z + knee], [x, 0.1, z + knee * 0.3], 0.07, 0.055, hide, { soft: 0.03, ...look });
      rod([x, 0.02, z + knee * 0.3 + 0.02], [x, 0.1, z + knee * 0.3], 0.075, 0.055, 'bronze', { soft: 0.01 });
    }
    rod([0, 1.3, -0.98], [0.1, 0.95, -1.14], 0.04, 0.03, hide, { soft: 0.04, ...look });
    rod([0.1, 0.95, -1.14], [0.05, 0.6, -1.1], 0.03, 0.05, hide, { soft: 0.03, ...look });
    rod([0, 1.15, 0.6], [0, 1.02, 0.95], 0.26, 0.18, hide, { soft: 0.12, ...look }); // the neck, lowered
    clay(0.018);
    ball([0, 0.98, 1.02], [0.155, 0.17, 0.2], hide, look);
    rod([0, 0.94, 1.1], [0, 0.8, 1.3], 0.13, 0.095, hide, { soft: 0.06, ...look });
    ball([0.045, 0.83, 1.39], [0.02, 0.025, 0.016], 'black', { soft: 0.006, pair: true });
    ball([0.125, 1.0, 1.13], [0.025, 0.026, 0.028], 'black', { soft: 0.006, pair: true });
    rod([0.17, 1.06, 0.97], [0.31, 1.02, 0.95], 0.045, 0.02, hide, { soft: 0.03, pair: true, ...look });
    rod([0.1, 1.12, 1.02], [0.3, 1.2, 1.06], 0.046, 0.036, 'ivory', { soft: 0.02, pair: true });
    rod([0.3, 1.2, 1.06], [0.3, 1.42, 1.16], 0.035, 0.01, 'ivory', { soft: 0.02, pair: true });
    ball([0, 1.34, 1.06], [0.15, 0.15, 0.03], 'red', { soft: 0.005 }); // the sun
  },

  /** A horse in harness, 2.3 m long, that pulls a chariot. */
  horse({ clay, ball, rod, solid }) {
    solid(-0.26, 0.26, 0, 1.5, -0.95, 1.1);
    const hide = 'white';
    clay(0.03);
    ball([0, 1.05, -0.1], [0.24, 0.28, 0.7], hide, { soft: 0.1 });
    ball([0, 1.05, 0.38], [0.25, 0.31, 0.32], hide, { soft: 0.14 });
    ball([0.12, 1.05, -0.62], [0.16, 0.28, 0.26], hide, { soft: 0.1, pair: true });
    for (const [x, z, lift] of [[0.14, -0.72, 0], [-0.14, -0.78, 0]]) {
      rod([x, 0.9, z], [x, 0.52, z - 0.12], 0.11, 0.058, hide, { soft: 0.05 });
      rod([x, 0.52, z - 0.12], [x, 0.12, z - 0.02], 0.052, 0.038, hide, { soft: 0.02 });
      rod([x, 0.02 + lift, z + 0.02], [x, 0.1, z - 0.02], 0.056, 0.04, 'black', { soft: 0.01 });
    }
    rod([0.14, 0.88, 0.45], [0.14, 0.5, 0.47], 0.095, 0.052, hide, { soft: 0.05 });
    rod([0.14, 0.5, 0.47], [0.14, 0.1, 0.45], 0.048, 0.036, hide, { soft: 0.02 });
    rod([0.14, 0.02, 0.48], [0.14, 0.1, 0.45], 0.056, 0.04, 'black', { soft: 0.01 });
    rod([-0.14, 0.88, 0.5], [-0.14, 0.66, 0.78], 0.095, 0.052, hide, { soft: 0.05 }); // one hoof in the air
    rod([-0.14, 0.66, 0.78], [-0.14, 0.36, 0.62], 0.048, 0.036, hide, { soft: 0.02 });
    rod([-0.14, 0.3, 0.58], [-0.14, 0.38, 0.63], 0.056, 0.04, 'black', { soft: 0.01 });
    rod([0, 1.2, 0.5], [0, 1.68, 0.82], 0.19, 0.115, hide, { soft: 0.12 });
    rod([0, 1.28, 0.38], [0, 1.82, 0.72], 0.05, 0.045, 'black', { soft: 0.02 }); // the mane
    rod([0, 1.15, -0.88], [0, 0.6, -1.08], 0.055, 0.075, 'black', { soft: 0.03 });
    rod([-0.2, 1.1, 0.2], [0.2, 1.1, 0.2], 0.075, 0.075, 'red', { as: 'paint' });
    ball([0, 1.05, 0.14], [0.34, 0.36, 0.05], 'red', { as: 'paint' });
    ball([0, 1.05, 0.3], [0.5, 0.5, 0.03], 'gold', { as: 'paint' });
    clay(0.018);
    ball([0, 1.7, 0.86], [0.095, 0.12, 0.13], hide, { soft: 0.04 });
    rod([0, 1.68, 0.92], [0, 1.5, 1.14], 0.09, 0.06, hide, { soft: 0.05 });
    ball([0.03, 1.5, 1.2], [0.014, 0.016, 0.01], 'black', { soft: 0.004, pair: true });
    ball([0.082, 1.72, 0.94], [0.018, 0.02, 0.022], 'black', { soft: 0.004, pair: true });
    rod([0.05, 1.8, 0.8], [0.065, 1.93, 0.8], 0.032, 0.008, hide, { soft: 0.02, pair: true });
    rod([0, 1.84, 0.82], [0, 2.04, 0.78], 0.022, 0.06, 'blue', { soft: 0.02 }); // feathers on its head
    rod([-0.09, 1.6, 1.02], [0.09, 1.6, 1.02], 0.045, 0.045, 'gold', { as: 'paint' });
  },
};
