// Shape ground: bends the ground grid to meet every shape at its rim, and marks which ground lies under one.
import { SHAPE } from '../config.js';
import { clamp, lerp, smooth } from '../shorthands.js';

/** @typedef {import('./shapeNetwork.js').Shape} Shape */
/** @typedef {import('./shapeNetwork.js').ShapePart} ShapePart */
/** @typedef {{ side: number, spacing: number, startX: number, startZ: number }} Grid */
/** Where a grid spot sits next to a shape. across: metres right of the middle line. beyond: metres past an open end.
 * @typedef {{ distSq: number, across: number, beyond: number, y: number, width: number, depth: number }} NearestSpot */

const FAR_OUTSIDE = -64; // metres; anything further is simply "not near a shape"

/**
 * @param {Shape[]} shapes @param {Float32Array} heights changed in place @param {Grid} grid
 * @returns {{ inside: Float32Array, steep: Uint8Array }} inside: metres within the nearest shape's rim, below 0 is
 * outside. steep: 1 where the ground jumps between two rims of different height, so it must keep full detail
 */
export function fitGround(shapes, heights, grid) {
  const inside = new Float32Array(heights.length).fill(FAR_OUTSIDE);
  const steep = new Uint8Array(heights.length);
  // The natural ground has a pull of 1. Beside a rim, a shape's pull grows without limit, so close
  // neighbours share the land between them but each one always wins at its own rim.
  const pulls = new Float32Array(heights.length).fill(1);
  for (const { style, parts, reach } of shapes) {
    /** @type {Map<number, NearestSpot>} */
    const nearest = new Map();
    for (const part of parts) findNearest(part, reach, grid, nearest);

    const [leftAcross, leftHeight] = style.edges[0];
    const [rightAcross, rightHeight] = style.edges[style.edges.length - 1];
    for (const [spot, { across, beyond, y, width, depth }] of nearest) {
      const left = leftAcross * width;
      const right = rightAcross * width;
      const within = Math.min(across - left, right - across, -beyond);
      inside[spot] = Math.max(inside[spot], within);
      if (within > 0 && Math.abs(rightHeight - leftHeight) * depth > SHAPE.steepRims) steep[spot] = 1;
      // Level with the nearest rim first, also a little way under the shape, then ease back to the natural ground.
      const rim = y + depth * (across - left < right - across ? leftHeight : rightHeight) - SHAPE.rimDrop;
      const ease = smooth(clamp((-within - style.shoulder) / style.blend, 0, 1));
      const pull = (1 - ease) / (ease + 1e-4);
      heights[spot] = (heights[spot] * pulls[spot] + rim * pull) / (pulls[spot] + pull);
      pulls[spot] += pull;
    }
  }
  return { inside, steep };
}

/** Checks one part against the grid spots around it, keeping the closest match for each.
 * @param {ShapePart} part @param {number} reach @param {Grid} grid @param {Map<number, NearestSpot>} nearest */
function findNearest(part, reach, { side, spacing, startX, startZ }, nearest) {
  const range = part.radius + reach;
  const toStep = (/** @type {number} */ value) => clamp(Math.floor(value / spacing), -1, side - 1);
  const [firstColumn, lastColumn] = [toStep(part.x - range - startX) + 1, toStep(part.x + range - startX)];
  const [firstRow, lastRow] = [toStep(part.z - range - startZ) + 1, toStep(part.z + range - startZ)];
  const { stations } = part;

  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const x = startX + column * spacing;
      const z = startZ + row * spacing;
      if (Math.hypot(x - part.x, z - part.z) > range) continue;
      const known = nearest.get(row * side + column);
      let bestSq = known?.distSq ?? reach * reach;
      let best = -1;
      for (let i = 0; i < stations.length - 1; i++) {
        const { distSq } = projectOnto(stations[i], stations[i + 1], x, z);
        if (distSq >= bestSq) continue;
        bestSq = distSq;
        best = i;
      }
      if (best < 0) continue;

      const from = stations[best];
      const to = stations[best + 1];
      const { t, freeT, length } = projectOnto(from, to, x, z);
      let beyond = -Infinity;
      if (part.isStart && best === 0) beyond = -freeT * length;
      if (part.isEnd && best === stations.length - 2) beyond = Math.max(beyond, (freeT - 1) * length);
      const sideways = ((x - from.x) * (from.z - to.z) + (z - from.z) * (to.x - from.x)) / length;
      nearest.set(row * side + column, {
        distSq: bestSq,
        across: beyond > 0 ? sideways : Math.sign(sideways) * Math.sqrt(bestSq),
        beyond,
        y: lerp(from.y, to.y, t),
        width: lerp(from.width, to.width, t),
        depth: lerp(from.depth, to.depth, t),
      });
    }
  }
}

/** Closest place to (x, z) on the line between two stations.
 * @param {{ x: number, z: number }} from @param {{ x: number, z: number }} to @param {number} x @param {number} z */
function projectOnto(from, to, x, z) {
  const alongX = to.x - from.x;
  const alongZ = to.z - from.z;
  const lengthSq = alongX * alongX + alongZ * alongZ;
  const freeT = ((x - from.x) * alongX + (z - from.z) * alongZ) / lengthSq;
  const t = clamp(freeT, 0, 1);
  const distSq = (from.x + alongX * t - x) ** 2 + (from.z + alongZ * t - z) ** 2;
  return { t, freeT, distSq, length: Math.sqrt(lengthSq) };
}
