// Kings, gods and guards. A person is 2 m tall here; landmarks use them in any size.
/** @typedef {import('./clay.js').ClayKit} ClayKit */
/** @typedef {import('./clay.js').Paint} Paint */
/** @typedef {number[]} Spot */

const shift = (/** @type {Spot} */ [x, y, z], /** @type {Spot} */ [offX, offY, offZ]) => [x + offX, y + offY, z + offZ];

/** A human face. at: the middle of the head. @param {ClayKit} kit @param {Spot} at @param {Paint} skin @param {{ beard?: Paint }} [options] */
function addFace({ ball, rod, box }, at, skin, { beard } = {}) {
  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => shift(at, [x, y, z]);
  ball(put(0, 0.02, -0.005), [0.082, 0.108, 0.098], skin);
  ball(put(0, -0.055, 0.03), [0.058, 0.055, 0.062], skin, { soft: 0.05 }); // jaw
  ball(put(0.045, -0.022, 0.06), [0.03, 0.03, 0.026], skin, { soft: 0.03, pair: true }); // cheeks
  rod(put(0, 0.03, 0.092), put(0, -0.022, 0.112), 0.011, 0.018, skin, { soft: 0.018 }); // nose
  ball(put(0.013, -0.026, 0.1), 0.011, skin, { soft: 0.012, pair: true });
  rod(put(0.018, 0.05, 0.09), put(0.066, 0.044, 0.066), 0.012, 0.009, skin, { soft: 0.014, pair: true }); // brows
  ball(put(0.036, 0.022, 0.081), [0.021, 0.013, 0.014], 'white', { soft: 0.002, pair: true });
  ball(put(0.036, 0.022, 0.091), [0.0085, 0.0095, 0.006], 'black', { soft: 0, pair: true });
  rod(put(0.014, 0.014, 0.093), put(0.056, 0.014, 0.08), 0.005, 0.005, 'black', { soft: 0, pair: true }); // the line of paint below
  rod(put(0.056, 0.016, 0.08), put(0.09, 0.012, 0.045), 0.005, 0.005, 'black', { soft: 0, pair: true });
  rod(put(0.02, 0.062, 0.09), put(0.072, 0.056, 0.064), 0.005, 0.005, 'black', { soft: 0, pair: true });
  rod(put(-0.022, -0.056, 0.088), put(0.022, -0.056, 0.088), 0.0095, 0.0095, skin === 'skin' ? 'red' : skin, { soft: 0.006 }); // lips
  rod(put(-0.016, -0.068, 0.086), put(0.016, -0.068, 0.086), 0.009, 0.009, skin === 'skin' ? 'red' : skin, { soft: 0.006 });
  rod(put(-0.026, -0.0615, 0.097), put(0.026, -0.0615, 0.097), 0.0035, 0.0035, 'stoneDark', { soft: 0.004, as: 'cut' });
  ball(put(0, -0.094, 0.07), [0.022, 0.018, 0.02], skin, { soft: 0.02 }); // chin
  ball(put(0.086, 0.004, -0.005), [0.014, 0.034, 0.022], skin, { soft: 0.008, pair: true }); // ears
  if (beard) {
    rod(put(0, -0.105, 0.075), put(0, -0.235, 0.1), 0.017, 0.025, beard, { soft: 0.006, pattern: 'stripes', extra: 0.02 });
    ball(put(0, -0.245, 0.11), [0.024, 0.016, 0.022], beard, { soft: 0.01 });
  }
  void box;
}

/** The striped headcloth of a king, with the cobra at its front. @param {ClayKit} kit @param {Spot} at @param {Paint} color @param {Paint} stripe */
function addHeadcloth({ ball, rod, box }, at, color, stripe) {
  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => shift(at, [x, y, z]);
  const look = /** @type {const} */ ({ pattern: 'stripes', extra: 0.03 });
  ball(put(0, 0.075, -0.018), [0.108, 0.08, 0.108], color, { soft: 0.02, ...look });
  rod(put(0.088, 0.055, -0.03), put(0.172, -0.13, -0.045), 0.03, 0.035, color, { soft: 0.05, pair: true, ...look }); // it stands out beside the face
  ball(put(0, -0.05, -0.085), [0.15, 0.13, 0.05], color, { soft: 0.04, ...look });
  box(put(0.108, -0.225, 0.045), [0.04, 0.115, 0.018], color, { soft: 0.02, turn: [-8, 12, 2], pair: true, round: 0.014, ...look }); // two flaps on the chest
  rod(put(0, -0.16, -0.1), put(0, -0.36, -0.1), 0.03, 0.018, color, { soft: 0.03, ...look });
  rod(put(-0.086, 0.075, 0.045), put(0, 0.082, 0.09), 0.011, 0.011, stripe, { soft: 0.004, pair: true }); // the band on the forehead
  rod(put(0, 0.085, 0.09), put(0, 0.125, 0.118), 0.011, 0.016, stripe, { soft: 0.01 }); // the cobra
  ball(put(0, 0.145, 0.116), [0.02, 0.024, 0.01], stripe, { soft: 0.01 });
  ball(put(0, 0.168, 0.124), [0.009, 0.009, 0.013], stripe, { soft: 0.006 });
}

/** The crown of both lands: a red one with a white one in it. @param {ClayKit} kit @param {Spot} at */
function addCrown({ ball, rod, drum }, at) {
  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => shift(at, [x, y, z]);
  drum(put(0, 0.095, -0.012), 0.1, 0.1, 0.125, 'red', { soft: 0.01 });
  rod(put(0, 0.19, -0.105), put(0, 0.4, -0.125), 0.024, 0.014, 'red', { soft: 0.03 });
  ball(put(0, 0.24, 0), [0.085, 0.15, 0.088], 'white', { soft: 0.01 });
  rod(put(0, 0.34, 0), put(0, 0.45, -0.012), 0.05, 0.026, 'white', { soft: 0.04 });
  ball(put(0, 0.49, -0.015), [0.036, 0.04, 0.036], 'white', { soft: 0.02 });
  rod(put(0, 0.2, 0.1), put(0, 0.27, 0.17), 0.007, 0.007, 'gold', { soft: 0.01 });
}

/** A collar of many rows. @param {ClayKit} kit @param {number} y @param {number} z */
function addCollar({ ball }, y, z = 0) {
  ball([0, y, z], [0.19, 0.075, 0.135], 'gold', { soft: 0.01, pattern: 'stripes', extra: 0.022 });
}

/** Chest, belly and shoulders. @param {ClayKit} kit @param {number} hip height of the hips @param {number} z @param {Paint} skin */
function addTorso({ ball, rod }, hip, z, skin) {
  ball([0, hip + 0.04, z], [0.155, 0.11, 0.105], skin);
  ball([0, hip + 0.2, z + 0.005], [0.132, 0.16, 0.088], skin, { soft: 0.08 });
  ball([0, hip + 0.4, z], [0.19, 0.155, 0.118], skin, { soft: 0.09 });
  ball([0.078, hip + 0.43, z + 0.062], [0.082, 0.062, 0.05], skin, { soft: 0.03, pair: true });
  rod([-0.2, hip + 0.515, z - 0.01], [0.2, hip + 0.515, z - 0.01], 0.062, 0.062, skin, { soft: 0.06 });
  rod([0, hip + 0.5, z - 0.01], [0, hip + 0.66, z], 0.058, 0.05, skin, { soft: 0.05 });
}

/** @type {Record<string, (kit: ClayKit) => void>} */
export const FIGURES = {
  /** A king on his throne, 1.9 m high with his crown. For the colossi. */
  seatedKing(kit) {
    const { clay, ball, rod, box, drum, solid } = kit;
    const skin = 'stone';
    solid(-0.32, 0.32, 0, 0.12, -0.45, 0.6);
    solid(-0.28, 0.28, 0.12, 0.72, -0.4, 0.42);
    solid(-0.24, 0.24, 0.7, 1.55, -0.32, 0.1);
    clay(0.02);
    box([0, 0.05, 0.06], [0.33, 0.05, 0.5], 'stoneDark', { soft: 0, round: 0.008 });
    box([0, 0.38, -0.16], [0.27, 0.28, 0.25], 'stoneDark', { soft: 0, round: 0.012, pattern: 'glyphs', extra: 0.16 }); // the throne
    box([0, 0.78, -0.37], [0.25, 0.2, 0.045], 'stoneDark', { soft: 0.01, round: 0.012 });
    box([0, 0.5, -0.4], [0.24, 0.42, 0.03], 'stoneDark', { soft: 0, round: 0.01 });
    for (const x of [0.115]) { // legs
      rod([x, 0.15, 0.25], [x, 0.58, 0.25], 0.06, 0.078, skin, { pair: true, soft: 0.02 });
      ball([x, 0.36, 0.215], [0.068, 0.13, 0.062], skin, { pair: true, soft: 0.05 });
      rod([x, 0.13, 0.25], [x, 0.125, 0.43], 0.048, 0.036, skin, { pair: true, soft: 0.05 });
      box([x, 0.112, 0.46], [0.048, 0.014, 0.05], skin, { pair: true, soft: 0.03 });
      rod([x, 0.62, 0.24], [x, 0.64, -0.16], 0.088, 0.115, 'linen', { pair: true, soft: 0.04, pattern: 'stripes', extra: 0.025 }); // the kilt over the thighs
    }
    box([0, 0.6, 0.2], [0.05, 0.13, 0.11], 'linen', { soft: 0.03, pattern: 'stripes', extra: 0.025 });
    drum([0, 0.66, -0.16], 0.1, 0.175, 0.15, 'gold', { soft: 0.02, deep: 0.72 });
    addTorso(kit, 0.68, -0.16, skin);
    addCollar(kit, 1.2, -0.14);
    rod([0.245, 1.19, -0.17], [0.275, 0.92, -0.14], 0.064, 0.052, skin, { pair: true, soft: 0.05 });
    rod([0.275, 0.91, -0.14], [0.15, 0.745, 0.13], 0.05, 0.036, skin, { pair: true, soft: 0.04 });
    rod([0.255, 1.06, -0.155], [0.262, 1.02, -0.15], 0.066, 0.064, 'gold', { pair: true, soft: 0.004 });
    box([0.13, 0.735, 0.19], [0.042, 0.018, 0.07], skin, { pair: true, soft: 0.02 }); // hands on the knees
    clay(0.0085);
    const head = [0, 1.47, -0.13];
    addFace(kit, head, skin, { beard: 'lapis' });
    addHeadcloth(kit, head, 'gold', 'gold');
    addCrown(kit, shift(head, [0, 0.03, 0]));
  },

  /** A king who takes a step, 2 m and his crown. */
  standingKing(kit) {
    const { clay, ball, rod, box, drum, solid } = kit;
    const skin = 'stone';
    solid(-0.3, 0.3, 0, 0.1, -0.35, 0.45);
    solid(-0.3, 0.3, 0.1, 1.95, -0.16, 0.2);
    clay(0.02);
    box([0, 0.04, 0.05], [0.3, 0.04, 0.42], 'stoneDark', { soft: 0, round: 0.008 });
    box([0, 0.85, -0.17], [0.13, 0.82, 0.045], 'stoneDark', { soft: 0, round: 0.01, pattern: 'glyphs', extra: 0.13 }); // the pillar at his back
    for (const [x, z] of [[-0.095, -0.08], [0.095, 0.2]]) {
      rod([x, 0.14, z], [x, 0.56, z * 0.7 + 0.02], 0.05, 0.072, skin, { soft: 0.03 });
      ball([x, 0.4, z * 0.8 - 0.02], [0.062, 0.12, 0.064], skin, { soft: 0.05 });
      rod([x, 0.56, z * 0.7 + 0.02], [x, 0.98, 0], 0.075, 0.105, skin, { soft: 0.05 });
      rod([x, 0.12, z], [x, 0.115, z + 0.16], 0.048, 0.034, skin, { soft: 0.05 });
    }
    drum([0, 0.62, 0.035], 0.42, 0.215, 0.158, 'linen', { soft: 0.02, deep: 0.82, pattern: 'stripes', extra: 0.028 });
    box([0, 0.78, 0.2], [0.055, 0.2, 0.03], 'gold', { soft: 0.02, turn: [8, 0, 0], pattern: 'stripes', extra: 0.04 });
    drum([0, 1, 0.005], 0.055, 0.165, 0.158, 'gold', { soft: 0.006, deep: 0.74 });
    addTorso(kit, 1, 0, skin);
    addCollar(kit, 1.52, 0.02);
    rod([0.25, 1.505, 0], [0.285, 1.22, -0.01], 0.064, 0.052, skin, { pair: true, soft: 0.05 });
    rod([0.285, 1.22, -0.01], [0.275, 0.96, 0.05], 0.05, 0.036, skin, { pair: true, soft: 0.04 });
    ball([0.275, 0.915, 0.06], [0.04, 0.05, 0.05], skin, { pair: true, soft: 0.02 });
    rod([0.275, 0.915, -0.04], [0.275, 0.915, 0.15], 0.018, 0.018, 'gold', { pair: true, soft: 0.004 });
    rod([0.266, 1.375, 0], [0.27, 1.335, 0], 0.066, 0.064, 'gold', { pair: true, soft: 0.004 });
    clay(0.0085);
    const head = [0, 1.79, 0.03];
    addFace(kit, head, skin, { beard: 'lapis' });
    addHeadcloth(kit, head, 'gold', 'gold');
    addCrown(kit, shift(head, [0, 0.03, 0]));
  },

  /** One of the palace guards, in black and gold, with a spear and a shield. */
  guard(kit) {
    const { clay, ball, rod, box, drum, solid } = kit;
    const skin = 'granite';
    solid(-0.34, 0.34, 0, 0.1, -0.3, 0.35);
    solid(-0.32, 0.36, 0.1, 1.95, -0.15, 0.2);
    clay(0.02);
    box([0, 0.04, 0.02], [0.34, 0.04, 0.33], 'stoneDark', { soft: 0, round: 0.008 });
    for (const x of [0.11]) {
      rod([x, 0.14, 0], [x, 0.56, 0.015], 0.05, 0.072, skin, { soft: 0.03, pair: true });
      ball([x, 0.4, -0.02], [0.062, 0.12, 0.064], skin, { soft: 0.05, pair: true });
      rod([x, 0.56, 0.015], [x * 0.9, 0.98, 0], 0.075, 0.105, skin, { soft: 0.05, pair: true });
      rod([x, 0.12, 0], [x + 0.02, 0.115, 0.16], 0.048, 0.034, 'gold', { soft: 0.05, pair: true });
    }
    drum([0, 0.66, 0.01], 0.38, 0.2, 0.158, 'gold', { soft: 0.02, deep: 0.84, pattern: 'stripes', extra: 0.03 });
    box([0, 0.72, 0.17], [0.07, 0.2, 0.025], 'gold', { soft: 0.02 });
    addTorso(kit, 1, 0, skin);
    addCollar(kit, 1.52, 0.02);
    rod([0.25, 1.505, 0], [0.33, 1.25, 0.02], 0.064, 0.052, skin, { soft: 0.05 });
    rod([0.33, 1.25, 0.02], [0.36, 1.28, 0.25], 0.05, 0.036, skin, { soft: 0.04 });
    ball([0.36, 1.285, 0.29], [0.044, 0.05, 0.046], skin, { soft: 0.02 });
    rod([-0.25, 1.505, 0], [-0.3, 1.22, 0], 0.064, 0.052, skin, { soft: 0.05 });
    rod([-0.3, 1.22, 0], [-0.24, 1.08, 0.2], 0.05, 0.036, skin, { soft: 0.04 });
    for (const [a, b] of [[[0.285, 1.41, 0.008], [0.295, 1.37, 0.01]], [[-0.27, 1.4, 0], [-0.278, 1.36, 0]]]) rod(a, b, 0.067, 0.065, 'gold', { soft: 0.004 });
    clay(0.014);
    rod([0.36, 0.09, 0.29], [0.36, 2.15, 0.29], 0.016, 0.016, 'wood', { soft: 0 }); // the spear
    ball([0.36, 2.25, 0.29], [0.045, 0.14, 0.014], 'gold', { soft: 0.02 });
    ball([-0.24, 1.12, 0.27], [0.19, 0.2, 0.03], 'gold', { soft: 0 }); // the shield, round at its top
    box([-0.24, 0.9, 0.27], [0.19, 0.24, 0.022], 'gold', { soft: 0.02 });
    box([-0.24, 0.94, 0.296], [0.15, 0.2, 0.01], 'blue', { soft: 0, pattern: 'glyphs', extra: 0.13 });
    clay(0.0085);
    const head = [0, 1.79, 0.03];
    addFace(kit, head, skin, { beard: 'gold' });
    addHeadcloth(kit, head, 'gold', 'gold');
  },

  // ==========================================================================
  // THE TWO WHO FIGHT. Parts of a puppet: each turns around its own origin, which lies in the joint. See theatre.js.
  // ==========================================================================

  /** From the hips (origin) up to the neck. */
  horusTorso(kit) {
    kit.clay(0.02);
    addTorso(kit, 0, 0, 'skin');
    addCollar(kit, 0.52, 0.02);
    kit.drum([0, -0.28, 0.01], 0.33, 0.215, 0.158, 'linen', { soft: 0.02, deep: 0.84, pattern: 'stripes', extra: 0.028 });
    kit.box([0, -0.14, 0.18], [0.055, 0.19, 0.025], 'gold', { soft: 0.02, turn: [6, 0, 0] });
    kit.drum([0, 0.02, 0], 0.06, 0.168, 0.16, 'gold', { soft: 0.006, deep: 0.76 });
    kit.box([0, 0.3, 0.1], [0.13, 0.1, 0.04], 'turquoise', { soft: 0.02, pattern: 'scales' });
  },
  /** A falcon's head with the crown of both lands. */
  horusHead(kit) {
    const { clay, ball, rod } = kit;
    clay(0.0105);
    rod([0, -0.12, 0], [0, 0.02, 0.005], 0.06, 0.068, 'feather', { soft: 0.02 });
    ball([0, 0.07, 0.01], [0.086, 0.092, 0.1], 'feather', { soft: 0.05 });
    ball([0, 0.035, 0.07], [0.055, 0.05, 0.045], 'white', { soft: 0.03 });
    rod([0, 0.065, 0.105], [0, 0.045, 0.165], 0.028, 0.018, 'grey', { soft: 0.02 }); // the beak bends down
    rod([0, 0.045, 0.165], [0, -0.002, 0.172], 0.017, 0.005, 'black', { soft: 0.014 });
    ball([0.058, 0.078, 0.066], [0.018, 0.02, 0.02], 'gold', { soft: 0.002, pair: true });
    ball([0.068, 0.078, 0.077], [0.01, 0.012, 0.011], 'black', { soft: 0, pair: true });
    rod([0.066, 0.058, 0.066], [0.066, 0.0, 0.056], 0.01, 0.005, 'black', { soft: 0, pair: true }); // the mark below the eye
    rod([0.03, 0.108, 0.085], [0.078, 0.102, 0.045], 0.012, 0.009, 'black', { soft: 0.006, pair: true });
    ball([0, -0.02, -0.06], [0.11, 0.14, 0.05], 'lapis', { soft: 0.03, pattern: 'stripes', extra: 0.028 }); // the wig behind it
    rod([0.09, 0.0, -0.02], [0.11, -0.19, 0.055], 0.03, 0.028, 'lapis', { soft: 0.03, pair: true, pattern: 'stripes', extra: 0.028 });
    addCrown(kit, [0, 0.07, 0]);
  },
  sethTorso(kit) {
    kit.clay(0.02);
    addTorso(kit, 0, 0, 'sethskin');
    addCollar(kit, 0.52, 0.02);
    kit.drum([0, -0.28, 0.01], 0.33, 0.215, 0.158, 'black', { soft: 0.02, deep: 0.84, pattern: 'stripes', extra: 0.035 });
    kit.box([0, -0.14, 0.18], [0.055, 0.19, 0.025], 'red', { soft: 0.02, turn: [6, 0, 0] });
    kit.drum([0, 0.02, 0], 0.06, 0.168, 0.16, 'bronze', { soft: 0.006, deep: 0.76 });
  },
  /** The head of an animal that nobody has ever seen: a long bent snout, and ears cut off straight. */
  sethHead(kit) {
    const { clay, ball, rod, box } = kit;
    clay(0.0105);
    rod([0, -0.12, 0], [0, 0.02, 0.005], 0.06, 0.066, 'black', { soft: 0.02 });
    ball([0, 0.06, 0.0], [0.078, 0.085, 0.1], 'black', { soft: 0.05 });
    rod([0, 0.055, 0.07], [0, 0.035, 0.2], 0.046, 0.032, 'black', { soft: 0.05 });
    rod([0, 0.035, 0.2], [0, -0.045, 0.285], 0.032, 0.022, 'black', { soft: 0.03 });
    rod([-0.02, -0.03, 0.235], [0.02, -0.03, 0.235], 0.004, 0.004, 'red', { soft: 0 });
    ball([0.05, 0.085, 0.066], [0.016, 0.012, 0.018], 'red', { soft: 0.002, pair: true });
    ball([0.056, 0.085, 0.076], [0.007, 0.009, 0.008], 'black', { soft: 0, pair: true });
    box([0.056, 0.235, -0.03], [0.026, 0.11, 0.016], 'black', { soft: 0.03, turn: [0, 0, -9], pair: true, round: 0.008 });
    box([0.063, 0.27, -0.016], [0.015, 0.06, 0.006], 'sethskin', { soft: 0, turn: [0, 0, -9], pair: true, round: 0.004 });
    ball([0, -0.03, -0.06], [0.1, 0.13, 0.05], 'sethskin', { soft: 0.03, pattern: 'stripes', extra: 0.028 });
    rod([0.085, 0.0, -0.02], [0.105, -0.19, 0.055], 0.03, 0.028, 'sethskin', { soft: 0.03, pair: true, pattern: 'stripes', extra: 0.028 });
  },
  /** From the shoulder down to the elbow. */
  upperArm(kit) {
    kit.clay(0.018);
    kit.ball([0, 0, 0], [0.07, 0.07, 0.066], 'skin');
    kit.rod([0, 0, 0], [0, -0.29, 0], 0.062, 0.05, 'skin', { soft: 0.03 });
    kit.ball([0, -0.13, 0.018], [0.056, 0.085, 0.052], 'skin', { soft: 0.03 });
    kit.rod([0, -0.135, 0], [0, -0.175, 0], 0.069, 0.067, 'gold', { soft: 0.003 });
  },
  sethUpperArm(kit) {
    kit.clay(0.018);
    kit.ball([0, 0, 0], [0.07, 0.07, 0.066], 'sethskin');
    kit.rod([0, 0, 0], [0, -0.29, 0], 0.062, 0.05, 'sethskin', { soft: 0.03 });
    kit.ball([0, -0.13, 0.018], [0.056, 0.085, 0.052], 'sethskin', { soft: 0.03 });
    kit.rod([0, -0.135, 0], [0, -0.175, 0], 0.069, 0.067, 'bronze', { soft: 0.003 });
  },
  /** From the elbow to the fist. */
  foreArm(kit) {
    kit.clay(0.018);
    kit.rod([0, 0, 0], [0, -0.26, 0], 0.05, 0.034, 'skin');
    kit.ball([0, -0.3, 0.005], [0.04, 0.05, 0.046], 'skin', { soft: 0.02 });
    kit.rod([0, -0.205, 0], [0, -0.25, 0], 0.043, 0.041, 'gold', { soft: 0.003 });
  },
  sethForeArm(kit) {
    kit.clay(0.018);
    kit.rod([0, 0, 0], [0, -0.26, 0], 0.05, 0.034, 'sethskin');
    kit.ball([0, -0.3, 0.005], [0.04, 0.05, 0.046], 'sethskin', { soft: 0.02 });
    kit.rod([0, -0.205, 0], [0, -0.25, 0], 0.043, 0.041, 'bronze', { soft: 0.003 });
  },
  thigh(kit) {
    kit.clay(0.02);
    kit.rod([0, 0, 0], [0, -0.42, 0.01], 0.1, 0.072, 'skin');
  },
  sethThigh(kit) {
    kit.clay(0.02);
    kit.rod([0, 0, 0], [0, -0.42, 0.01], 0.1, 0.072, 'sethskin');
  },
  /** From the knee to the sole. */
  shin(kit) {
    kit.clay(0.018);
    kit.rod([0, 0, 0], [0, -0.4, 0], 0.072, 0.045, 'skin');
    kit.ball([0, -0.14, -0.025], [0.058, 0.12, 0.06], 'skin', { soft: 0.04 });
    kit.rod([0, -0.42, 0], [0, -0.43, 0.16], 0.045, 0.032, 'skin', { soft: 0.04 });
    kit.box([0, -0.462, 0.07], [0.05, 0.01, 0.13], 'gold', { soft: 0.006 });
    kit.rod([0, -0.355, 0], [0, -0.385, 0], 0.056, 0.054, 'gold', { soft: 0.003 });
  },
  sethShin(kit) {
    kit.clay(0.018);
    kit.rod([0, 0, 0], [0, -0.4, 0], 0.072, 0.045, 'sethskin');
    kit.ball([0, -0.14, -0.025], [0.058, 0.12, 0.06], 'sethskin', { soft: 0.04 });
    kit.rod([0, -0.42, 0], [0, -0.43, 0.16], 0.045, 0.032, 'sethskin', { soft: 0.04 });
    kit.box([0, -0.462, 0.07], [0.05, 0.01, 0.13], 'bronze', { soft: 0.006 });
    kit.rod([0, -0.355, 0], [0, -0.385, 0], 0.056, 0.054, 'bronze', { soft: 0.003 });
  },
  /** A curved sword. It is held at the origin and points up. */
  khopesh(kit) {
    kit.clay(0.012);
    kit.rod([0, -0.1, 0], [0, 0.1, 0], 0.018, 0.016, 'wood');
    kit.rod([0, 0.1, 0], [0, 0.34, 0], 0.016, 0.014, 'gold');
    kit.rod([0, 0.34, 0], [0, 0.48, 0.1], 0.02, 0.026, 'gold', { soft: 0.02 });
    kit.rod([0, 0.48, 0.1], [0, 0.64, 0.1], 0.026, 0.02, 'gold', { soft: 0.02 });
    kit.rod([0, 0.64, 0.1], [0, 0.72, 0.03], 0.02, 0.008, 'gold', { soft: 0.02 });
  },
  /** A long spear with a forked end, held at the origin. */
  forkedSpear(kit) {
    kit.clay(0.014);
    kit.rod([0, -0.85, 0], [0, 0.85, 0], 0.016, 0.016, 'wood');
    kit.ball([0, 1.0, 0], [0.05, 0.16, 0.016], 'bronze', { soft: 0.02 });
    kit.rod([0, -0.85, 0], [0.045, -0.98, 0], 0.014, 0.01, 'bronze', { soft: 0.01, pair: true });
  },
};
