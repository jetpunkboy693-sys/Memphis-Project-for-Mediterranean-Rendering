// Sculptor: turns the lumps of clay of artifacts.bin into triangles. It runs in the background worker.
// Every spot in space has a number: how far it lies from the surface, below 0 inside. Lumps that melt into each other blend these numbers.
// Statues are then made low-poly by chisel.js, and get one flat shade per triangle; jars, jewels and masks stay smooth.
// Where the number changes its sign, the surface runs; one corner is put into every small cell that it passes through, and neighbours are joined ("surface nets").

import { chisel } from './chisel.js';

/** @typedef {import('./artifactDecompresser.js').Clay} Clay */
/** @typedef {import('./artifactDecompresser.js').Lump} Lump */
/** positions: 3 numbers per corner. normals: 3 whole numbers up to 127. paints: colour, pattern and extra (in hundredths) per corner. @typedef {{ positions: Float32Array, normals: Int8Array, paints: Uint8Array }} Sculpture */

/** spots, ways: where each corner is, and which way the surface faces there. paints: colour, pattern and extra of each triangle, in one number. @typedef {{ spots: number[], ways: number[], triangles: number[], paints: number[], weights: number[] }} Model */

const FINE = 2.4; // how much more the finer parts of a statue count when it is chiselled, such as its face
const DEGREES = Math.PI / 720; // quarter degrees

/** The distance to one lump. @param {Lump} lump @returns {(x: number, y: number, z: number) => number} */
function measureLump({ shape, at: [atX, atY, atZ], size: [a, b, c], round, end, turn }) {
  const [sinX, cosX, sinY, cosY, sinZ, cosZ] = turn.flatMap((value) => [Math.sin(value * DEGREES), Math.cos(value * DEGREES)]);
  const isTurned = turn.some((value) => value !== 0);
  /** In the lump's own directions. */
  const own = [0, 0, 0];
  const enter = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    x -= atX;
    y -= atY;
    z -= atZ;
    if (isTurned) { // the opposite way around: y, x, z
      [x, z] = [cosY * x - sinY * z, sinY * x + cosY * z];
      [y, z] = [cosX * y + sinX * z, cosX * z - sinX * y];
      [x, y] = [cosZ * x + sinZ * y, cosZ * y - sinZ * x];
    }
    own[0] = x;
    own[1] = y;
    own[2] = z;
  };
  if (shape === 0) return (x, y, z) => {
    enter(x, y, z);
    const near = Math.hypot(own[0] / a, own[1] / b, own[2] / c);
    const steep = Math.hypot(own[0] / (a * a), own[1] / (b * b), own[2] / (c * c));
    return steep < 1e-9 ? -Math.min(a, b, c) : (near * (near - 1)) / steep;
  };
  if (shape === 1) {
    const long = a * a + b * b + c * c || 1;
    return (x, y, z) => {
      enter(x, y, z);
      const t = Math.max(0, Math.min(1, (own[0] * a + own[1] * b + own[2] * c) / long));
      return Math.hypot(own[0] - a * t, own[1] - b * t, own[2] - c * t) - (round + (end - round) * t);
    };
  }
  if (shape === 2) return (x, y, z) => {
    enter(x, y, z);
    const [offX, offY, offZ] = [Math.abs(own[0]) - a + round, Math.abs(own[1]) - b + round, Math.abs(own[2]) - c + round];
    return Math.hypot(Math.max(offX, 0), Math.max(offY, 0), Math.max(offZ, 0)) + Math.min(Math.max(offX, offY, offZ), 0) - round;
  };
  // A drum: a = radius at its foot, b = height, c = radius at its top, round = depth as a share of its width.
  const slant = Math.cos(Math.atan2(Math.abs(a - c), b));
  return (x, y, z) => {
    enter(x, y, z);
    const t = Math.max(0, Math.min(1, own[1] / b));
    const side = (Math.hypot(own[0], own[2] / round) - (a + (c - a) * t)) * slant * Math.min(1, round);
    const lid = Math.max(-own[1], own[1] - b);
    return side > 0 && lid > 0 ? Math.hypot(side, lid) : Math.max(side, lid);
  };
}

/** How far a lump reaches from its middle, to all sides. @param {Lump} lump */
const reachOf = ({ shape, size: [a, b, c], round, end }) => (shape === 1 ? Math.hypot(a, b, c) + Math.max(round, end) : shape === 3 ? Math.hypot(Math.max(a, c) * Math.max(1, round), b) : Math.hypot(a, b, c));

/** Sculpts one part. @param {Clay} clay @param {number} level 0 = finest; every further one has cells twice as big @param {Model} model gets its corners and triangles */
function sculptClay({ cell, lumps }, level, model) {
  const first = model.spots.length / 3;
  const size = cell * 2 ** level;
  const all = lumps.flatMap((lump) => (lump.isPair ? [lump, { ...lump, at: [-lump.at[0], lump.at[1], lump.at[2]], size: lump.shape === 1 ? [-lump.size[0], lump.size[1], lump.size[2]] : lump.size, turn: [lump.turn[0], -lump.turn[1], -lump.turn[2]] }] : [lump]))
    .map((lump) => ({ ...lump, measure: measureLump(lump) }));
  /** The lumps that count in the block that is worked on. */
  let active = all;
  /** @param {number} x @param {number} y @param {number} z */
  const fieldAt = (x, y, z) => {
    let value = 1e3;
    for (let i = 0; i < active.length; i++) {
      const { deed, soft, measure } = active[i];
      if (deed === 2) continue;
      const own = deed ? -measure(x, y, z) : measure(x, y, z);
      const blend = soft > 0 ? Math.max(0, soft - Math.abs(value - own)) : 0;
      const extra = blend ? (blend * blend) / (soft * 4) : 0;
      value = deed ? Math.max(value, own) + extra : Math.min(value, own) - extra;
    }
    return value;
  };
  /** The lump that colours a spot: the nearest one, or the last paint over it. @param {number} x @param {number} y @param {number} z */
  const paintAt = (x, y, z) => {
    let [best, nearest] = [all[0], Infinity];
    for (const lump of active) {
      if (lump.deed === 1) continue;
      const away = lump.measure(x, y, z);
      if (lump.deed === 2) {
        if (away < 0) [best, nearest] = [lump, -Infinity];
      } else if (away < nearest - 1e-6) [best, nearest] = [lump, away];
    }
    return best;
  };

  // --- How big it is ---
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const lump of all) {
    if (lump.deed) continue;
    const reach = reachOf(lump);
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Math.min(low[axis], lump.at[axis] - reach);
      high[axis] = Math.max(high[axis], lump.at[axis] + reach);
    }
  }
  const BLOCK = 4;
  const blocks = [0, 1, 2].map((axis) => Math.ceil((high[axis] - low[axis]) / size / BLOCK) + 1);
  const [sideX, sideY, sideZ] = blocks.map((value) => value * BLOCK + 1);
  const start = low.map((value) => value - size * 1.5);
  const at = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ k) => (k * sideY + j) * sideX + i;

  // --- Measure, but only near the surface: a block whose middle lies far from it is all inside or all outside ---
  const values = new Float32Array(sideX * sideY * sideZ).fill(NaN);
  const far = size * BLOCK * 0.87 * 1.7 + size;
  /** @type {{ from: number[], lumps: typeof all }[]} */
  const near = [];
  const softest = Math.max(...all.map(({ soft }) => soft));
  const away = new Float32Array(all.length);
  for (let k = 0; k < blocks[2]; k++) for (let j = 0; j < blocks[1]; j++) for (let i = 0; i < blocks[0]; i++) {
    const middle = [i, j, k].map((value, axis) => start[axis] + (value + 0.5) * BLOCK * size);
    active = all;
    let least = Infinity;
    for (let n = 0; n < all.length; n++) {
      away[n] = all[n].measure(middle[0], middle[1], middle[2]);
      if (!all[n].deed) least = Math.min(least, away[n]);
    }
    if (least > far + softest || Math.abs(fieldAt(middle[0], middle[1], middle[2])) >= far) continue;
    // Only what could be the nearest lump somewhere in this block, or melt into it.
    near.push({ from: [i * BLOCK, j * BLOCK, k * BLOCK], lumps: all.filter(({ deed, soft }, n) => away[n] < (deed ? far : Math.max(least, 0) + far * 2) + soft) });
  }
  for (const { from: [fromX, fromY, fromZ], lumps: own } of near) for (let k = fromZ; k <= fromZ + BLOCK; k++) for (let j = fromY; j <= fromY + BLOCK; j++) for (let i = fromX; i <= fromX + BLOCK; i++) {
    const spot = at(i, j, k);
    active = own;
    if (Number.isNaN(values[spot])) values[spot] = fieldAt(start[0] + i * size, start[1] + j * size, start[2] + k * size);
  }

  // --- One corner in every cell that the surface passes through ---
  /** @type {Map<number, number>} */
  const corners = new Map();
  const { spots, ways } = model;
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const own = new Float32Array(8);
  /** Which lumps to ask for the colour at a corner. @type {(typeof all)[]} */
  const askers = [];
  for (const { from: [fromX, fromY, fromZ], lumps: around } of near) for (let k = fromZ; k < fromZ + BLOCK; k++) for (let j = fromY; j < fromY + BLOCK; j++) for (let i = fromX; i < fromX + BLOCK; i++) {
    let inside = 0;
    for (let n = 0; n < 8; n++) {
      own[n] = values[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))];
      if (own[n] < 0) inside++;
    }
    if (!inside || inside === 8) continue;
    let [x, y, z, hits] = [0, 0, 0, 0];
    for (const [a, b] of EDGES) {
      if (own[a] < 0 === own[b] < 0) continue;
      const t = own[a] / (own[a] - own[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      hits++;
    }
    [x, y, z] = [start[0] + (i + x / hits) * size, start[1] + (j + y / hits) * size, start[2] + (k + z / hits) * size];
    active = around;
    askers.push(around);
    const step = size * 0.4;
    const way = [fieldAt(x + step, y, z) - fieldAt(x - step, y, z), fieldAt(x, y + step, z) - fieldAt(x, y - step, z), fieldAt(x, y, z + step) - fieldAt(x, y, z - step)];
    const length = Math.hypot(...way) || 1;
    corners.set(at(i, j, k), spots.length / 3 - first);
    spots.push(x, y, z);
    ways.push(...way.map((value) => value / length));
  }

  // --- A square around every edge that crosses the surface ---
  const steps = [1, sideX, sideX * sideY];
  for (const [spot] of corners) for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [steps[(axis + 1) % 3], steps[(axis + 2) % 3]];
    const [a, b] = [values[spot], values[spot + steps[axis]]];
    if (Number.isNaN(a) || Number.isNaN(b) || a < 0 === b < 0) continue;
    const ring = [spot, spot - u, spot - u - v, spot - v].map((cellAt) => corners.get(cellAt));
    if (ring.some((corner) => corner === undefined)) continue;
    const [p, q, r, s] = /** @type {number[]} */ (a < 0 ? ring : ring.reverse());
    for (const triangle of [[p, q, r], [p, r, s]]) {
      const middle = [0, 1, 2].map((n) => triangle.reduce((sum, corner) => sum + spots[(first + corner) * 3 + n], 0) / 3);
      active = askers[p];
      const { color, pattern, extra } = paintAt(middle[0], middle[1], middle[2]);
      model.triangles.push(...triangle.map((corner) => first + corner));
      model.weights.push((1 / cell) ** FINE);
      model.paints.push(color + pattern * 256 + Math.round(extra * 100) * 65536);
    }
  }
}

/** facets: how many triangles it may have from nearby; 0 = it stays smooth. @param {Clay[]} clays @param {number} level @param {number} [facets] @returns {Sculpture} */
export function sculpt(clays, level, facets = 0) {
  /** @type {Model} */
  const model = { spots: [], ways: [], triangles: [], paints: [], weights: [] };
  for (const clay of clays) sculptClay(clay, facets ? Math.max(1, Math.min(2, level)) : level, model);
  const { ways } = model;
  const { spots, triangles, paints } = facets ? chisel(model, facets / 2 ** Math.max(0, level - 1)) : model;
  const positions = Float32Array.from(triangles.flatMap((corner) => [spots[corner * 3], spots[corner * 3 + 1], spots[corner * 3 + 2]]));
  const normals = new Int8Array(positions.length);
  if (!facets) triangles.forEach((corner, i) => normals.set([0, 1, 2].map((axis) => Math.round(ways[corner * 3 + axis] * 127)), i * 3));
  else for (let i = 0; i < positions.length; i += 9) { // one flat shade for the whole triangle
    const [ux, uy, uz, vx, vy, vz] = [3, 4, 5, 6, 7, 8].map((n) => positions[i + n] - positions[i + (n % 3)]);
    const way = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...way) || 1;
    for (let n = 0; n < 9; n++) normals[i + n] = Math.round((way[n % 3] / length) * 127);
  }
  return { positions, normals, paints: Uint8Array.from(paints.flatMap((paint) => Array.from({ length: 3 }, () => [paint % 256, (paint >> 8) % 256, paint >> 16, 0]).flat())) };
}
