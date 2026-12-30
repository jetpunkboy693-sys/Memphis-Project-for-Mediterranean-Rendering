// Ground field: fills the space between curves for one block of land.
// Each curve holds the ground at its own height, and the values spread out from it like heat.
// The result slopes evenly between curves and never rises above or dips below them.
import { TERRAIN } from '../config.js';

/** @typedef {import('./curveNetwork.js').CurvePiece} CurvePiece */

export const FIELD_CHANNELS = 5; // height, roughness, red, green, blue
// Big shapes settle on small coarse grids, where passes are cheap. Finer grids only polish.
const SOLVE_STEPS = [
  { coarseness: 8, passes: 120 },
  { coarseness: 4, passes: 60 },
  { coarseness: 2, passes: 24 },
  { coarseness: 1, passes: 6 },
];
const OVER_RELAX = 1.75; // pushes each step a bit further, so it settles sooner
const HOLD_STRENGTH = 24; // how firmly a curve pins the ground

/**
 * @param {CurvePiece[]} pieces curves near this block
 * @param {number} centreX @param {number} centreZ @param {number} halfSize metres
 */
export function solveField(pieces, centreX, centreZ, halfSize) {
  /** @type {Float32Array | null} */
  let values = null;
  let side = 0;
  for (const { coarseness, passes } of SOLVE_STEPS) {
    const spacing = TERRAIN.fieldSpacing * coarseness;
    const nextSide = (halfSize * 2) / spacing + 1;
    values = values ? refineGrid(values, side, nextSide) : fillWithBase(nextSide);
    side = nextSide;
    const holds = holdCurves(pieces, centreX - halfSize, centreZ - halfSize, spacing, side);
    spreadValues(values, holds, side, passes, (spacing / TERRAIN.baseDistance) ** 2);
  }
  return { values: /** @type {Float32Array} */ (values), side };
}

const baseValues = () => [TERRAIN.base.height, TERRAIN.base.roughness, ...TERRAIN.base.color];

/** @param {number} side */
function fillWithBase(side) {
  const base = baseValues();
  return new Float32Array(side * side * FIELD_CHANNELS).map((_, i) => base[i % FIELD_CHANNELS]);
}

/** Doubles the grid detail, averaging the new in-between spots.
 * @param {Float32Array} values @param {number} side @param {number} nextSide */
function refineGrid(values, side, nextSide) {
  const next = new Float32Array(nextSide * nextSide * FIELD_CHANNELS);
  for (let row = 0; row < nextSide; row++) {
    for (let column = 0; column < nextSide; column++) {
      const top = (row >> 1) * side;
      const bottom = ((row + 1) >> 1) * side;
      const left = column >> 1;
      const right = (column + 1) >> 1;
      for (let c = 0; c < FIELD_CHANNELS; c++) {
        next[(row * nextSide + column) * FIELD_CHANNELS + c] =
          (values[(top + left) * FIELD_CHANNELS + c] + values[(top + right) * FIELD_CHANNELS + c] +
            values[(bottom + left) * FIELD_CHANNELS + c] + values[(bottom + right) * FIELD_CHANNELS + c]) / 4;
      }
    }
  }
  return next;
}

/** Finds the grid spots beside a curve, and the value each is held at. Crossing curves are averaged.
 * @param {CurvePiece[]} pieces @param {number} startX @param {number} startZ @param {number} spacing @param {number} side */
function holdCurves(pieces, startX, startZ, spacing, side) {
  const strength = new Float32Array(side * side);
  const totals = new Float32Array(side * side);
  const targets = new Float32Array(side * side * FIELD_CHANNELS);
  const reach = spacing * 1.5;
  for (const piece of pieces) {
    const ax = piece.ax - startX;
    const az = piece.az - startZ;
    const alongX = piece.bx - piece.ax;
    const alongZ = piece.bz - piece.az;
    const lengthSq = alongX * alongX + alongZ * alongZ || 1;
    const firstColumn = Math.max(0, Math.ceil((Math.min(ax, ax + alongX) - reach) / spacing));
    const lastColumn = Math.min(side - 1, Math.floor((Math.max(ax, ax + alongX) + reach) / spacing));
    const firstRow = Math.max(0, Math.ceil((Math.min(az, az + alongZ) - reach) / spacing));
    const lastRow = Math.min(side - 1, Math.floor((Math.max(az, az + alongZ) + reach) / spacing));
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const x = column * spacing - ax;
        const z = row * spacing - az;
        const t = Math.max(0, Math.min(1, (x * alongX + z * alongZ) / lengthSq));
        const distance = Math.hypot(x - alongX * t, z - alongZ * t);
        if (distance >= reach) continue;
        const weight = (1 - distance / reach) ** 2;
        const spot = row * side + column;
        strength[spot] = Math.max(strength[spot], weight);
        totals[spot] += weight;
        targets[spot * FIELD_CHANNELS] += (piece.ay + (piece.by - piece.ay) * t) * weight;
        targets[spot * FIELD_CHANNELS + 1] += piece.roughness * weight;
        for (let c = 0; c < 3; c++) targets[spot * FIELD_CHANNELS + 2 + c] += piece.color[c] * weight;
      }
    }
  }
  for (let spot = 0; spot < totals.length; spot++) {
    if (!totals[spot]) continue;
    strength[spot] *= HOLD_STRENGTH;
    for (let c = 0; c < FIELD_CHANNELS; c++) targets[spot * FIELD_CHANNELS + c] /= totals[spot];
  }
  return { strength, targets };
}

/** Repeatedly moves every spot towards the average of its 4 neighbours, its curve, and (very weakly) open desert.
 * @param {Float32Array} values @param {{ strength: Float32Array, targets: Float32Array }} holds
 * @param {number} side @param {number} passes @param {number} basePull */
function spreadValues(values, { strength, targets }, side, passes, basePull) {
  const base = baseValues();
  const last = side - 1;
  for (let pass = 0; pass < passes; pass++) {
    for (let row = 0; row < side; row++) {
      const above = (row > 0 ? -side : side) * FIELD_CHANNELS; // borders mirror inwards
      const below = (row < last ? side : -side) * FIELD_CHANNELS;
      for (let column = 0; column < side; column++) {
        const left = (column > 0 ? -1 : 1) * FIELD_CHANNELS;
        const right = (column < last ? 1 : -1) * FIELD_CHANNELS;
        const spot = row * side + column;
        const hold = strength[spot];
        const share = OVER_RELAX / (4 + hold + basePull);
        for (let c = 0; c < FIELD_CHANNELS; c++) {
          const at = spot * FIELD_CHANNELS + c;
          const pull = values[at + above] + values[at + below] + values[at + left] + values[at + right] +
            hold * targets[at] + basePull * base[c];
          values[at] += pull * share - values[at] * OVER_RELAX;
        }
      }
    }
  }
}
