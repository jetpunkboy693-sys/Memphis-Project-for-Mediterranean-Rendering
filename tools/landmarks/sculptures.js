// Sculptures: the statues, sphinxes and coffins of the National Mall. Each is a list of rows of parallel faces, one inset or moved a little from the next, like the steps of somebody who cuts a block of stone.
// Their foot is at y = 0 and they look to +z. Metres, before they are made bigger.
/** @typedef {import('./kit.js').Stone} Stone */
/** @typedef {import('./kit.js').Color} Color */
/** skin: face and body. cloth: headcloth and kilt. trim: collars and bands. line: brows, eyelids and lips. eye: the white of the eyes. @typedef {{ skin: Color, cloth: Color, trim: Color, line: Color, eye: Color, lips: Color }} Look */

/** @type {Look} */
const GRANITE = { skin: 'rose', cloth: 'rose', trim: 'roseDark', line: 'roseDark', eye: 'redstone', lips: 'roseDark' };
/** Painted, as they once were. @type {Look} */
const GOLDEN = { skin: 'gold', cloth: 'gold', trim: 'blue', line: 'black', eye: 'white', lips: 'bronze' };

/** The head of a king. One unit is the height of the face. @param {Stone} stone @param {Look} look @param {number} y of the chin @param {number} z of the middle of the head @param {number} s how big @param {{ beard?: boolean, crown?: boolean, lappets?: number }} [options] crown: the double one of the Two Lands */
function addHead({ cut }, { skin, cloth, trim, line, eye, lips }, y, z, s, { beard = true, crown = false, lappets = 0.9 } = {}) {
  /** Faces in the units of the head. @param {number[][]} faces */
  const front = (faces) => faces.map(([at, u, v, halfU, halfV, inset = 0]) => [z + at * s, u * s, y + v * s, halfU * s, halfV * s, inset * s]);
  const up = (/** @type {number[][]} */ faces) => faces.map(([at, u, v, halfU, halfV, inset = 0]) => [y + at * s, u * s, z + v * s, halfU * s, halfV * s, inset * s]);
  const side = (/** @type {number[][]} */ faces) => faces.map(([at, u, v, halfU, halfV, inset = 0]) => [at * s, z + u * s, y + v * s, halfU * s, halfV * s, inset * s]);
  const stripes = /** @type {const} */ ({ pattern: 'stripes', extra: 0.055 * s });
  // The headcloth: the same outline six times, from the back of the head to the brow.
  cut('z', 'nemes', cloth, front([[-0.5, 0, 0.5, 0.5, 0.62, 0.2], [-0.4, 0, 0.46, 0.66, 0.76, 0.06], [-0.14, 0, 0.42, 0.74, 0.84], [0.06, 0, 0.42, 0.74, 0.84], [0.15, 0, 0.42, 0.72, 0.82, 0.03], [0.2, 0, 0.44, 0.7, 0.8, 0.1]]), stripes);
  if (lappets) cut('z', 'bevel', cloth, front([[0.02, 0.4, -0.36 - lappets / 2, 0.17, lappets / 2 + 0.1], [0.22, 0.38, -0.34 - lappets / 2, 0.17, lappets / 2 + 0.08], [0.27, 0.38, -0.34 - lappets / 2, 0.17, lappets / 2 + 0.08, 0.05]]), { pair: true, ...stripes });
  cut('z', 'bevel', trim, front([[0.14, 0, 0.93, 0.46, 0.07], [0.36, 0, 0.91, 0.38, 0.055], [0.39, 0, 0.91, 0.36, 0.05, 0.015]]));
  // The face: inset again and again towards the front.
  cut('z', 'face', skin, front([[0.02, 0, 0.47, 0.5, 0.48], [0.2, 0, 0.46, 0.475, 0.465], [0.31, 0, 0.46, 0.41, 0.44], [0.385, 0, 0.45, 0.31, 0.39], [0.415, 0, 0.44, 0.2, 0.33]]));
  cut('y', 'bevel', skin, up([[-0.5, 0, -0.06, 0.3, 0.26], [-0.1, 0, -0.04, 0.27, 0.27], [0.2, 0, -0.02, 0.3, 0.26]])); // the neck
  cut('x', 'bevel', skin, side([[0.42, 0.14, 0.52, 0.06, 0.13], [0.56, 0.1, 0.54, 0.08, 0.15], [0.59, 0.1, 0.54, 0.08, 0.15, 0.04]]), { pair: true }); // ears
  // Brows, eyes with their painted rims, nose and mouth.
  cut('z', 'box', line, front([[0.3, 0.2, 0.735, 0.145, 0.022], [0.425, 0.19, 0.735, 0.13, 0.018]]), { pair: true });
  cut('z', 'bevel', line, front([[0.3, 0.2, 0.6, 0.145, 0.066], [0.405, 0.19, 0.6, 0.13, 0.058]]), { pair: true });
  cut('z', 'bevel', eye, front([[0.36, 0.185, 0.596, 0.1, 0.038], [0.415, 0.185, 0.596, 0.095, 0.034]]), { pair: true });
  cut('z', 'bevel', line, front([[0.38, 0.18, 0.598, 0.038, 0.038], [0.424, 0.18, 0.598, 0.034, 0.034]]), { pair: true });
  cut('z', 'box', line, front([[0.24, 0.37, 0.585, 0.07, 0.016], [0.34, 0.35, 0.585, 0.07, 0.014]]), { pair: true, fine: true });
  cut('y', 'wedge', skin, up([[0.33, 0, 0.4, 0.075, 0.05], [0.365, 0, 0.45, 0.095, 0.1], [0.42, 0, 0.45, 0.08, 0.095], [0.66, 0, 0.4, 0.045, 0.05], [0.74, 0, 0.38, 0.05, 0.03]]));
  cut('z', 'bevel', lips, front([[0.34, 0, 0.255, 0.135, 0.028], [0.44, 0, 0.255, 0.1, 0.02]]));
  cut('z', 'bevel', lips, front([[0.34, 0, 0.205, 0.11, 0.026], [0.432, 0, 0.207, 0.08, 0.018]]));
  // The cobra on the brow, upright with a spread hood.
  cut('z', 'face', trim === 'blue' ? 'gold' : trim, front([[0.3, 0, 1.06, 0.07, 0.16], [0.42, 0, 1.08, 0.075, 0.15], [0.46, 0, 1.1, 0.06, 0.12, 0.02]]));
  if (beard) cut('y', 'bevel', trim, up([[-0.62, 0, 0.5, 0.055, 0.045, 0.01], [-0.55, 0, 0.45, 0.08, 0.06], [-0.05, 0, 0.3, 0.105, 0.09], [0.04, 0, 0.3, 0.1, 0.08]]));
  if (crown) {
    cut('y', 'round', trim === 'blue' ? 'red' : trim, up([[1.0, 0, -0.1, 0.52, 0.5], [1.5, 0, -0.14, 0.58, 0.54], [1.52, 0, -0.14, 0.58, 0.54, 0.08]]));
    cut('z', 'box', trim === 'blue' ? 'red' : trim, front([[-0.7, 0, 1.85, 0.16, 0.42], [-0.56, 0, 1.8, 0.18, 0.42]]));
    cut('y', 'round', trim === 'blue' ? 'white' : cloth, up([[1.5, 0, -0.08, 0.44, 0.42], [1.9, 0, -0.1, 0.36, 0.34], [2.2, 0, -0.14, 0.2, 0.2], [2.28, 0, -0.14, 0.22, 0.22], [2.42, 0, -0.14, 0.16, 0.16, 0.05]]));
  }
}

/** A king from the shoulders up to the neck: broad collar and chest. Everything follows from the heights of hips and shoulders. @param {Stone} stone @param {Look} look @param {number} hip @param {number} shoulder */
function addChest({ cut }, { skin, trim, line }, hip, shoulder) {
  const high = shoulder - hip;
  cut('y', 'bevel', skin, [[hip, 0, 0, 0.44, 0.28], [hip + high * 0.3, 0, 0.02, 0.39, 0.26], [hip + high * 0.66, 0, 0.05, 0.6, 0.35], [hip + high * 0.9, 0, 0, 0.7, 0.31], [shoulder, 0, -0.02, 0.58, 0.26], [shoulder + 0.1, 0, -0.02, 0.3, 0.22]]);
  cut('z', 'bevel', skin, [[0.2, 0.28, hip + high * 0.66, 0.24, 0.2], [0.4, 0.26, hip + high * 0.67, 0.16, 0.13], [0.42, 0.26, hip + high * 0.67, 0.16, 0.13, 0.05]], { pair: true, fine: true });
  cut('y', 'round', trim, [[shoulder - 0.34, 0, 0.1, 0.5, 0.36], [shoulder - 0.06, 0, 0.02, 0.5, 0.33], [shoulder + 0.12, 0, 0, 0.3, 0.25]], { pattern: 'stripes', extra: 0.05 });
  cut('y', 'bevel', line === 'black' ? 'blue' : trim, [[hip - 0.06, 0, 0, 0.47, 0.31], [hip + 0.1, 0, 0, 0.45, 0.3]]);
}

/** In the order of their numbers. @type {Record<string, (stone: Stone) => void>} */
export const SCULPTURES = {
  /** 5.9 m long and 3.2 m high, after the one that lies in Memphis. Few big faces, as on the PS1 (the user's wish): of its head, 8 show from the front, and eyes and mouth are painted on them. */
  sphinx({ cut, solid }) {
    cut('x', 'plainLion', 'stone', [[-0.72, -0.35, 0.86, 2.25, 0.86, 0.2], [-0.5, -0.35, 0.86, 2.25, 0.86], [0.5, -0.35, 0.86, 2.25, 0.86], [0.72, -0.35, 0.86, 2.25, 0.86, 0.2]]);
    cut('y', 'box', 'stone', [[0.1, 0, 1.45, 0.62, 0.5], [1.0, 0, 1.3, 0.72, 0.62], [2.0, 0, 1.05, 0.36, 0.36]]); // chest
    cut('x', 'plainHaunch', 'stone', [[0.5, -1.72, 0.68, 0.95, 0.68], [0.98, -1.72, 0.66, 0.95, 0.66, 0.16]], { pair: true });
    cut('z', 'box', 'stone', [[-1.7, 0.84, 0.14, 0.2, 0.14], [-0.45, 0.84, 0.11, 0.18, 0.11]], { pair: true });
    cut('z', 'box', 'stone', [[0.7, 0.54, 0.5, 0.27, 0.5], [2.1, 0.54, 0.25, 0.23, 0.25], [3.1, 0.54, 0.19, 0.25, 0.19]], { pair: true });
    for (const x of [0.46, 0.62]) cut('z', 'box', 'stoneShade', [[2.95, x, 0.18, 0.014, 0.16], [3.115, x, 0.17, 0.014, 0.15]], { pair: true, fine: true }); // between the toes
    // The head: three faces of cloth, and out of them comes the face, inset once.
    const chin = 2.02;
    cut('z', 'plainNemes', 'stone', [[0.7, 0, chin + 0.42, 0.7, 0.78, 0.16], [1.1, 0, chin + 0.42, 0.76, 0.84], [1.36, 0, chin + 0.44, 0.72, 0.8, 0.04]], { pattern: 'stripes', extra: 0.07 });
    cut('z', 'plainFace', 'stone', [[1.2, 0, chin + 0.45, 0.46, 0.47], [1.58, 0, chin + 0.45, 0.46, 0.47, 0.06]], { pattern: 'face', extra: chin });
    cut('y', 'ridge', 'stone', [[chin + 0.36, 0, 1.63, 0.08, 0.1], [chin + 0.7, 0, 1.56, 0.04, 0.05]]); // the nose: two sides and its foot
    cut('z', 'box', 'stoneDark', [[1.3, 0, chin + 0.91, 0.44, 0.07], [1.58, 0, chin + 0.9, 0.38, 0.05]]);
    cut('z', 'box', 'stoneDark', [[1.5, 0, chin + 1.08, 0.07, 0.15], [1.64, 0, chin + 1.1, 0.05, 0.12]]);
    cut('y', 'box', 'stoneDark', [[chin - 0.56, 0, 1.66, 0.06, 0.06], [chin + 0.04, 0, 1.5, 0.1, 0.08]]);
    solid([-0.95, 0.95, 0, 1.3, -2.6, 1.5]);
    solid([-0.85, 0.85, 0, 0.55, 1.5, 3.15]);
    solid([-0.7, 0.7, 1.3, 3.2, 0.65, 1.7]);
  },

  /** A king on his throne, 5.1 m high, hands on his knees, like the colossi of Memnon before time got to them. */
  seatedKing(stone) {
    const { cut, solid } = stone;
    const look = GRANITE;
    cut('y', 'box', 'roseDark', [[0, 0, 0.25, 1.05, 1.45], [0.22, 0, 0.25, 1.05, 1.45], [0.24, 0, 0.25, 1.05, 1.45, 0.08]]);
    // The throne: side panels inset twice, and a low back.
    cut('x', 'box', 'rose', [[-0.88, -0.25, 0.98, 0.82, 0.76, 0.16], [-0.8, -0.25, 0.98, 0.82, 0.76], [0.8, -0.25, 0.98, 0.82, 0.76], [0.88, -0.25, 0.98, 0.82, 0.76, 0.16]]);
    cut('z', 'box', 'rose', [[-1.1, 0, 1.5, 0.82, 1.28], [-0.86, 0, 1.5, 0.82, 1.28], [-0.82, 0, 1.5, 0.82, 1.28, 0.08]]);
    cut('z', 'bevel', 'rose', [[-0.7, 0.33, 1.98, 0.29, 0.27], [0.75, 0.33, 1.96, 0.27, 0.25], [1.05, 0.33, 1.9, 0.25, 0.24], [1.13, 0.33, 1.86, 0.25, 0.24, 0.1]], { pair: true });
    cut('y', 'bevel', 'rose', [[0.22, 0.33, 0.86, 0.19, 0.2], [0.55, 0.33, 0.84, 0.2, 0.22], [1.2, 0.33, 0.8, 0.25, 0.28], [1.75, 0.33, 0.84, 0.25, 0.27]], { pair: true });
    cut('z', 'bevel', 'rose', [[0.62, 0.33, 0.36, 0.19, 0.16], [1.05, 0.33, 0.33, 0.2, 0.12], [1.42, 0.33, 0.29, 0.21, 0.08], [1.5, 0.33, 0.28, 0.2, 0.06, 0.02]], { pair: true });
    // The kilt, pleated, with an apron between the knees.
    cut('z', 'bevel', 'rose', [[-0.6, 0, 2.02, 0.66, 0.3], [0.72, 0, 2.0, 0.64, 0.28], [0.78, 0, 2.0, 0.64, 0.28, 0.06]], { pattern: 'stripes', extra: 0.06 });
    cut('z', 'wedge', 'roseDark', [[0.7, 0, 1.55, 0.2, 0.55], [0.92, 0, 1.5, 0.2, 0.55], [0.96, 0, 1.5, 0.2, 0.55, 0.05]], { pattern: 'stripes', extra: 0.08 });
    addChest(stone, look, 2.2, 3.55);
    cut('y', 'bevel', 'rose', [[2.3, 0.84, -0.06, 0.15, 0.18], [2.9, 0.86, -0.08, 0.18, 0.2], [3.35, 0.78, -0.05, 0.2, 0.22], [3.52, 0.68, -0.04, 0.18, 0.18, 0.04]], { pair: true });
    cut('z', 'bevel', 'rose', [[-0.26, 0.82, 2.36, 0.15, 0.16], [0.4, 0.62, 2.34, 0.13, 0.12], [0.62, 0.52, 2.3, 0.14, 0.07], [1.0, 0.42, 2.25, 0.15, 0.05], [1.06, 0.42, 2.23, 0.14, 0.04, 0.02]], { pair: true });
    cut('z', 'box', 'roseDark', [[0.26, 0.66, 2.35, 0.15, 0.14], [0.4, 0.63, 2.34, 0.15, 0.14]], { pair: true, fine: true });
    addHead(stone, look, 3.9, 0, 1.0, { lappets: 0.55 });
    solid([-1.05, 1.05, 0, 2.4, -1.2, 1.7]);
    solid([-0.9, 0.9, 2.4, 5.1, -1.1, 0.6]);
  },

  /** A king who strides out, 5.9 m high with his double crown. Gold and paint. */
  standingKing(stone) {
    const { cut, solid } = stone;
    const look = GOLDEN;
    cut('y', 'box', 'basalt', [[0, 0, 0.1, 0.85, 1.05], [0.3, 0, 0.1, 0.85, 1.05], [0.34, 0, 0.1, 0.85, 1.05, 0.06]]);
    cut('z', 'box', 'basalt', [[-0.75, 0, 2.1, 0.36, 1.85], [-0.42, 0, 2.1, 0.36, 1.85]]);
    // One leg forward, the other back: not a pair.
    for (const [x, z] of [[0.27, 0.42], [-0.27, -0.22]]) {
      cut('y', 'bevel', 'gold', [[0.34, x, z, 0.14, 0.17], [0.7, x, z - 0.02, 0.17, 0.2], [1.05, x, z - 0.05, 0.19, 0.22], [1.4, x, z * 0.7, 0.18, 0.2], [1.95, x * 0.95, z * 0.35, 0.25, 0.27]]);
      cut('z', 'bevel', 'gold', [[z - 0.2, x, 0.44, 0.14, 0.11], [z + 0.2, x, 0.42, 0.16, 0.08], [z + 0.5, x, 0.4, 0.17, 0.06], [z + 0.56, x, 0.39, 0.16, 0.045, 0.02]]);
    }
    cut('y', 'bevel', 'white', [[1.55, 0, 0.1, 0.56, 0.5], [1.6, 0, 0.1, 0.57, 0.5], [2.35, 0, 0, 0.47, 0.32]], { pattern: 'stripes', extra: 0.05 });
    cut('z', 'wedge', 'blue', [[0.3, 0, 1.9, 0.18, 0.42], [0.56, 0, 1.82, 0.18, 0.42], [0.6, 0, 1.82, 0.18, 0.42, 0.04]], { pattern: 'stripes', extra: 0.07 });
    addChest(stone, look, 2.35, 3.6);
    cut('y', 'bevel', 'gold', [[1.95, 0.86, 0.04, 0.12, 0.14], [2.5, 0.86, 0.02, 0.13, 0.16], [2.95, 0.85, -0.02, 0.17, 0.19], [3.4, 0.79, -0.02, 0.19, 0.21], [3.56, 0.7, -0.02, 0.17, 0.18, 0.04]], { pair: true });
    cut('z', 'bevel', 'gold', [[-0.1, 0.86, 1.86, 0.12, 0.13], [0.2, 0.86, 1.86, 0.12, 0.13], [0.26, 0.86, 1.86, 0.12, 0.13, 0.04]], { pair: true });
    cut('y', 'bevel', 'blue', [[2.16, 0.86, 0.03, 0.145, 0.165], [2.34, 0.86, 0.03, 0.15, 0.17]], { pair: true, fine: true });
    addHead(stone, look, 3.94, 0, 0.98, { crown: true, lappets: 0.5 });
    solid([-0.95, 0.95, 0, 4, -0.95, 1.15]);
    solid([-0.6, 0.6, 4, 6.2, -0.6, 0.5]);
  },

  /** Maat, 5 m high and 5.6 m wide: the goddess of truth, with open wings and the feather that every heart is weighed against. */
  maat(stone) {
    const { cut, solid } = stone;
    cut('y', 'box', 'basalt', [[0, 0, 0, 0.75, 0.75], [0.35, 0, 0, 0.75, 0.75], [0.4, 0, 0, 0.75, 0.75, 0.07]]);
    cut('z', 'bevel', 'gold', [[0, 0.17, 0.5, 0.13, 0.1], [0.5, 0.17, 0.46, 0.13, 0.06]], { pair: true });
    cut('y', 'bevel', 'white', [[0.5, 0, 0.02, 0.36, 0.3], [1.2, 0, 0, 0.33, 0.27], [1.95, 0, 0, 0.42, 0.3], [2.35, 0, 0, 0.3, 0.22], [2.75, 0, 0.03, 0.4, 0.27]], { pattern: 'stripes', extra: 0.05 });
    cut('y', 'bevel', 'gold', [[2.72, 0, 0.02, 0.4, 0.27], [3.05, 0, 0, 0.46, 0.22], [3.18, 0, 0, 0.22, 0.17], [3.45, 0, 0.02, 0.15, 0.15]]);
    cut('y', 'bevel', 'red', [[2.3, 0, 0, 0.33, 0.25], [2.42, 0, 0, 0.32, 0.25]]);
    cut('z', 'wedge', 'red', [[0.2, 0, 1.75, 0.09, 0.62], [0.33, 0, 1.75, 0.09, 0.62]], { fine: true });
    cut('y', 'round', 'turquoise', [[2.86, 0, 0.05, 0.38, 0.28], [3.1, 0, 0.02, 0.36, 0.26], [3.22, 0, 0, 0.2, 0.18]], { pattern: 'stripes', extra: 0.045 });
    // The wings: three rows of feathers, each inset from the one behind it.
    for (const [z, color, halfU, halfV, y] of /** @type {[number, Color, number, number, number][]} */ ([[-0.16, 'blue', 1.24, 0.95, 2.5], [-0.07, 'turquoise', 1.04, 0.7, 2.66], [0.02, 'gold', 0.84, 0.42, 2.84]])) {
      // The outline runs outwards to the right, so that its tip hangs at the far end.
      cut('z', 'wing', color, [[z, 0.38 + halfU, y, -halfU, -halfV], [z + 0.07, 0.38 + halfU, y, -halfU, -halfV], [z + 0.09, 0.38 + halfU, y, -halfU, -halfV, 0.05]], { pair: true, pattern: 'stripes', extra: 0.075 });
    }
    cut('x', 'bevel', 'gold', [[0.38, 0, 3.0, 0.12, 0.12], [1.0, 0.08, 2.98, 0.09, 0.09], [1.7, 0.14, 3.06, 0.07, 0.07], [1.9, 0.15, 3.1, 0.09, 0.05]], { pair: true });
    // Face, long black hair, a red band, and the feather.
    cut('z', 'nemes', 'black', [[-0.36, 0, 3.72, 0.34, 0.56, 0.1], [-0.2, 0, 3.7, 0.42, 0.62], [0.1, 0, 3.7, 0.42, 0.62], [0.16, 0, 3.7, 0.42, 0.62, 0.05]]);
    const [y, s] = [3.4, 0.78];
    cut('z', 'face', 'gold', [[0.02, 0, y + 0.46 * s, 0.33, 0.37], [0.22, 0, y + 0.45 * s, 0.3, 0.35], [0.31, 0, y + 0.45 * s, 0.22, 0.3], [0.34, 0, y + 0.44 * s, 0.13, 0.24]]);
    cut('z', 'bevel', 'black', [[0.2, 0.15, y + 0.6 * s, 0.11, 0.045], [0.32, 0.14, y + 0.6 * s, 0.1, 0.04]], { pair: true });
    cut('z', 'bevel', 'white', [[0.28, 0.14, y + 0.6 * s, 0.07, 0.026], [0.33, 0.14, y + 0.6 * s, 0.066, 0.024]], { pair: true });
    cut('z', 'bevel', 'black', [[0.3, 0.135, y + 0.6 * s, 0.026, 0.026], [0.337, 0.135, y + 0.6 * s, 0.024, 0.024]], { pair: true });
    cut('z', 'box', 'black', [[0.2, 0.15, y + 0.72 * s, 0.11, 0.014], [0.33, 0.14, y + 0.72 * s, 0.1, 0.012]], { pair: true });
    cut('y', 'wedge', 'gold', [[y + 0.33 * s, 0, 0.32, 0.055, 0.04], [y + 0.37 * s, 0, 0.35, 0.065, 0.075], [y + 0.68 * s, 0, 0.32, 0.03, 0.03]]);
    cut('z', 'bevel', 'lips', [[0.26, 0, y + 0.22 * s, 0.085, 0.034], [0.352, 0, y + 0.22 * s, 0.066, 0.026]]);
    cut('y', 'round', 'red', [[4.08, 0, -0.08, 0.4, 0.37], [4.16, 0, -0.08, 0.39, 0.36]]);
    cut('z', 'bevel', 'white', [[-0.14, 0, 4.62, 0.2, 0.55, 0.03], [-0.1, 0, 4.62, 0.2, 0.55], [-0.04, 0, 4.62, 0.2, 0.55], [0, 0, 4.62, 0.2, 0.55, 0.03]], { pattern: 'stripes', extra: 0.06 });
    cut('z', 'box', 'turquoise', [[-0.15, 0, 4.62, 0.02, 0.5], [0.02, 0, 4.62, 0.02, 0.5]], { fine: true });
    solid([-0.75, 0.75, 0, 4.2, -0.75, 0.75]);
  },

  /** The coffin of a pharaoh, 2.3 m high and upright: gold and blue, arms crossed over crook and flail. */
  coffin(stone) {
    const { cut, solid } = stone;
    cut('y', 'box', 'basalt', [[0, 0, 0, 0.5, 0.42], [0.12, 0, 0, 0.5, 0.42]]);
    cut('z', 'coffin', 'blue', [[-0.34, 0, 1.25, 0.5, 1.13, 0.06], [-0.28, 0, 1.25, 0.52, 1.15], [0, 0, 1.25, 0.52, 1.15], [0.02, 0, 1.25, 0.52, 1.15, 0.02]], { pattern: 'glyphs', extra: 10.2 });
    cut('z', 'coffin', 'gold', [[0, 0, 1.25, 0.53, 1.16], [0.06, 0, 1.25, 0.53, 1.16], [0.16, 0, 1.25, 0.53, 1.16, 0.06], [0.24, 0, 1.25, 0.53, 1.16, 0.14]], { pattern: 'stripes', extra: 0.05 });
    cut('z', 'box', 'gold', [[0.2, 0, 0.72, 0.1, 0.5], [0.265, 0, 0.72, 0.1, 0.5]], { pattern: 'glyphs', extra: 10.16 });
    cut('z', 'bevel', 'turquoise', [[0.2, 0, 1.22, 0.36, 0.04], [0.27, 0, 1.22, 0.33, 0.035]], { fine: true });
    cut('z', 'bevel', 'gold', [[0.16, 0, 0.2, 0.17, 0.1], [0.34, 0, 0.2, 0.16, 0.08]]); // feet
    // Crossed arms, and what they hold.
    cut('z', 'bevel', 'gold', [[0.2, 0.17, 1.4, 0.24, 0.065], [0.38, 0.15, 1.4, 0.22, 0.05]], { pair: true });
    cut('z', 'bevel', 'gold', [[0.24, 0.13, 1.46, 0.06, 0.06], [0.43, 0.13, 1.46, 0.06, 0.06]], { pair: true });
    for (const [x, color] of /** @type {[number, Color][]} */ ([[0.24, 'blue'], [-0.24, 'red']])) cut('z', 'box', color, [[0.36, x * 1.1, 1.56, 0.026, 0.24], [0.44, x * 1.1, 1.56, 0.026, 0.24]], { pattern: 'stripes', extra: 0.03 });
    cut('z', 'bevel', 'red', [[0.2, 0, 1.68, 0.3, 0.05], [0.28, 0, 1.68, 0.28, 0.045]], { pattern: 'stripes', extra: 0.02, fine: true });
    addHead(stone, GOLDEN, 1.84, 0.2, 0.44, { lappets: 0.4 });
    solid([-0.52, 0.52, 0, 2.4, -0.42, 0.42]);
  },

  /** Horus as a falcon, 2.9 m high. */
  falcon(stone) {
    const { cut, solid } = stone;
    cut('y', 'box', 'basalt', [[0, 0, 0, 0.55, 0.85], [0.25, 0, 0, 0.55, 0.85], [0.28, 0, 0, 0.55, 0.85, 0.05]]);
    cut('x', 'bird', 'basalt', [[-0.42, -0.1, 1.24, 0.82, 0.82, 0.3], [-0.36, -0.1, 1.24, 0.82, 0.82, 0.12], [-0.2, -0.1, 1.24, 0.82, 0.82], [0.2, -0.1, 1.24, 0.82, 0.82], [0.36, -0.1, 1.24, 0.82, 0.82, 0.12], [0.42, -0.1, 1.24, 0.82, 0.82, 0.3]]);
    cut('x', 'bird', 'night', [[0.3, -0.24, 1.18, 0.72, 0.68], [0.44, -0.24, 1.18, 0.72, 0.68, 0.03], [0.49, -0.24, 1.18, 0.72, 0.68, 0.12]], { pair: true, pattern: 'stripes', extra: 0.08 });
    cut('y', 'round', 'gold', [[1.72, 0, 0.3, 0.34, 0.36], [1.95, 0, 0.28, 0.33, 0.34], [2.02, 0, 0.28, 0.28, 0.28]], { pattern: 'stripes', extra: 0.05 });
    cut('z', 'bevel', 'basalt', [[-0.08, 0, 2.24, 0.24, 0.26], [0.1, 0, 2.26, 0.3, 0.31], [0.4, 0, 2.26, 0.3, 0.3], [0.56, 0, 2.22, 0.23, 0.22], [0.64, 0, 2.18, 0.14, 0.14]]);
    cut('y', 'wedge', 'gold', [[1.95, 0, 0.74, 0.03, 0.03], [2.02, 0, 0.75, 0.05, 0.1], [2.14, 0, 0.72, 0.08, 0.15], [2.26, 0, 0.66, 0.08, 0.1]]);
    cut('x', 'bevel', 'gold', [[0.2, 0.42, 2.3, 0.09, 0.09], [0.305, 0.42, 2.3, 0.09, 0.09]], { pair: true });
    cut('x', 'bevel', 'black', [[0.28, 0.43, 2.3, 0.045, 0.045], [0.315, 0.43, 2.3, 0.04, 0.04]], { pair: true });
    cut('y', 'bevel', 'gold', [[0.28, 0.17, 0.2, 0.1, 0.14], [0.6, 0.17, 0.16, 0.13, 0.15]], { pair: true });
    cut('z', 'bevel', 'gold', [[0.2, 0.17, 0.33, 0.12, 0.05], [0.56, 0.17, 0.32, 0.12, 0.04]], { pair: true });
    cut('y', 'round', 'red', [[2.5, 0, 0.18, 0.24, 0.24], [2.74, 0, 0.15, 0.27, 0.27]]);
    cut('y', 'round', 'white', [[2.7, 0, 0.17, 0.2, 0.2], [2.95, 0, 0.15, 0.14, 0.14], [3.1, 0, 0.13, 0.08, 0.08], [3.18, 0, 0.13, 0.08, 0.08, 0.03]]);
    solid([-0.55, 0.55, 0, 2.9, -0.95, 0.85]);
  },

  /** Anubis, who watches over the dead, lying on his shrine: 2.4 m long and 2.1 m high. */
  jackal(stone) {
    const { cut, solid } = stone;
    cut('y', 'box', 'gold', [[0, 0, 0, 0.5, 1.2], [0.1, 0, 0, 0.5, 1.2], [0.1, 0, 0, 0.44, 1.14], [0.8, 0, 0, 0.44, 1.14], [0.8, 0, 0, 0.52, 1.22], [0.92, 0, 0, 0.56, 1.26], [0.94, 0, 0, 0.56, 1.26, 0.04]], { pattern: 'glyphs', extra: 10.3 });
    cut('x', 'lion', 'black', [[-0.26, -0.15, 1.22, 0.95, 0.3, 0.12], [-0.16, -0.15, 1.22, 0.95, 0.3, 0.02], [0.16, -0.15, 1.22, 0.95, 0.3, 0.02], [0.26, -0.15, 1.22, 0.95, 0.3, 0.12]]);
    cut('x', 'haunch', 'black', [[0.18, -0.75, 1.18, 0.4, 0.27], [0.32, -0.75, 1.18, 0.4, 0.27, 0.03], [0.36, -0.75, 1.18, 0.4, 0.27, 0.1]], { pair: true });
    cut('z', 'bevel', 'black', [[0.3, 0.17, 1.02, 0.08, 0.1], [1.0, 0.17, 1.0, 0.07, 0.07], [1.14, 0.17, 0.99, 0.08, 0.05]], { pair: true });
    cut('y', 'bevel', 'black', [[1.2, 0, 0.5, 0.22, 0.26], [1.55, 0, 0.46, 0.16, 0.2], [1.72, 0, 0.5, 0.14, 0.18]]);
    cut('y', 'bevel', 'gold', [[1.5, 0, 0.47, 0.185, 0.225], [1.6, 0, 0.47, 0.18, 0.215]]);
    cut('x', 'jackal', 'black', [[-0.15, 0.68, 1.76, 0.4, 0.17, 0.05], [-0.09, 0.68, 1.76, 0.42, 0.18], [0.09, 0.68, 1.76, 0.42, 0.18], [0.15, 0.68, 1.76, 0.4, 0.17, 0.05]]);
    cut('y', 'bevel', 'black', [[1.85, 0.1, 0.5, 0.055, 0.1], [2.05, 0.11, 0.5, 0.05, 0.08], [2.32, 0.12, 0.5, 0.012, 0.02]], { pair: true });
    cut('x', 'bevel', 'gold', [[0.1, 0.72, 1.82, 0.05, 0.022], [0.158, 0.72, 1.82, 0.05, 0.022]], { pair: true });
    solid([-0.55, 0.55, 0, 1.5, -1.25, 1.25]);
  },

  /** The golden mask of a young king on a stand, 0.95 m high. */
  mask(stone) {
    const { cut } = stone;
    cut('y', 'bevel', 'basalt', [[0, 0, 0, 0.24, 0.2], [0.05, 0, 0, 0.24, 0.2]]);
    cut('y', 'round', 'blue', [[0.05, 0, 0.02, 0.36, 0.26], [0.16, 0, 0.03, 0.35, 0.26], [0.3, 0, 0, 0.2, 0.17]], { pattern: 'stripes', extra: 0.025 });
    addHead(stone, GOLDEN, 0.4, 0, 0.46, { lappets: 0.34 });
  },

  /** Apis, the holy bull of Memphis, 3.4 m long and 2.9 m high: black with a white blaze, a golden cloth, and the sun between his horns. Big flat faces, like the sphinx. */
  apisBull({ cut, solid }) {
    // Body: flanks, back and belly. The shoulders are higher and wider than the rump.
    cut('z', 'bevel', 'black', [[-1.5, 0, 1.42, 0.34, 0.42, 0.06], [-1.25, 0, 1.4, 0.5, 0.52], [-0.3, 0, 1.36, 0.5, 0.5], [0.45, 0, 1.48, 0.58, 0.62], [0.95, 0, 1.56, 0.46, 0.52], [1.25, 0, 1.66, 0.3, 0.36]]);
    cut('z', 'bevel', 'black', [[0.1, 0, 1.96, 0.24, 0.16, 0.06], [0.5, 0, 2.08, 0.28, 0.2], [0.95, 0, 1.96, 0.2, 0.18, 0.04]]); // the hump
    cut('z', 'wedge', 'black', [[0.75, 0, 1.0, 0.16, -0.3], [1.3, 0, 1.18, 0.1, -0.26]]); // the dewlap under his neck
    // Legs: each a thigh, a shin and a hoof.
    for (const [z, x] of [[0.62, 0.34], [-1.12, 0.32]]) {
      cut('y', 'box', 'black', [[0.14, x, z, 0.11, 0.12], [0.62, x, z - 0.03, 0.12, 0.13], [1.2, x, z, 0.19, 0.28]], { pair: true });
      cut('y', 'box', 'stoneShade', [[0, x, z + 0.03, 0.14, 0.17], [0.16, x, z + 0.01, 0.12, 0.14]], { pair: true });
    }
    // The head, a little lowered, with a white blaze down to the nose.
    cut('z', 'bevel', 'black', [[1.1, 0, 1.86, 0.24, 0.28], [1.36, 0, 1.86, 0.29, 0.31], [1.62, 0, 1.72, 0.2, 0.25], [1.9, 0, 1.55, 0.18, 0.19], [1.97, 0, 1.53, 0.18, 0.19, 0.05]]);
    cut('z', 'box', 'white', [[1.3, 0, 2.02, 0.09, 0.15], [1.66, 0, 1.9, 0.1, 0.1], [1.9, 0, 1.7, 0.07, 0.06]]);
    cut('z', 'box', 'roseDark', [[1.9, 0.09, 1.54, 0.045, 0.04], [1.985, 0.09, 1.54, 0.045, 0.04]], { pair: true });
    cut('x', 'box', 'gold', [[0.2, 1.5, 1.87, 0.06, 0.045], [0.285, 1.5, 1.87, 0.06, 0.045]], { pair: true });
    cut('x', 'bevel', 'black', [[0.24, 1.24, 1.95, 0.07, 0.07], [0.58, 1.18, 1.88, 0.05, 0.09]], { pair: true }); // ears
    // Horns that open like a lyre, and the sun in them.
    cut('x', 'box', 'bone', [[0.12, 1.32, 2.18, 0.08, 0.09], [0.4, 1.34, 2.24, 0.07, 0.08]], { pair: true });
    cut('y', 'box', 'bone', [[2.17, 0.4, 1.34, 0.08, 0.07], [2.5, 0.47, 1.36, 0.06, 0.06], [2.82, 0.36, 1.38, 0.02, 0.02]], { pair: true });
    cut('z', 'round', 'gold', [[1.3, 0, 2.46, 0.3, 0.3], [1.36, 0, 2.46, 0.32, 0.32], [1.42, 0, 2.46, 0.3, 0.3]], { pattern: 'metal' });
    // A cloth of gold and red over his back, a collar, and his tail.
    cut('z', 'bevel', 'red', [[-0.95, 0, 1.42, 0.535, 0.535], [-0.1, 0, 1.42, 0.545, 0.545]], { pattern: 'stripes', extra: 0.12 });
    cut('z', 'bevel', 'gold', [[0.9, 0, 1.58, 0.5, 0.56], [1.02, 0, 1.6, 0.44, 0.5]], { pattern: 'metal' });
    cut('y', 'box', 'black', [[0.5, 0, -1.6, 0.06, 0.06], [0.75, 0, -1.58, 0.05, 0.05], [1.6, 0, -1.5, 0.05, 0.05]]);
    solid([-0.6, 0.6, 0, 2.1, -1.6, 1.1]);
    solid([-0.35, 0.35, 0.9, 2.8, 1.1, 2]);
  },
};
