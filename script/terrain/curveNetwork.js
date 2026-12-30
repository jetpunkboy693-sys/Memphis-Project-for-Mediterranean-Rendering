// Curve network: turns linked points into averaged bezier curves, cut into short straight pieces.
import { TERRAIN } from '../config.js';
import { lerp, toLinear } from '../shorthands.js';

/** @typedef {import('./pointCodec.js').TerrainPoint} TerrainPoint */
/**
 * @typedef {{ ax: number, az: number, ay: number, bx: number, bz: number, by: number,
 *   length: number, color: number[], roughness: number }} CurvePiece
 */

/**
 * A point P that touches A and B owns one quadratic bezier: A -> P -> B.
 * The control handle is placed so the curve really passes through P (at t = 0.5).
 * @param {number} a @param {number} p @param {number} b @param {number} t
 */
function bezierThrough(a, p, b, t) {
  const handle = 2 * p - (a + b) / 2;
  return (1 - t) * (1 - t) * a + 2 * t * (1 - t) * handle + t * t * b;
}

/** Only the parts of a point that a curve needs. @typedef {{ x: number, z: number, y: number, links: number[] }} LinkedSpot */

/**
 * Where does the curve owned by `owner` say the link towards `other` runs?
 * @param {LinkedSpot[]} points @param {number} owner @param {number} other
 * @param {number} t 0 at owner, 1 at other
 * @returns {number[] | null} x, z, y; or null when the owner has no curve on this link
 */
function estimateLink(points, owner, other, t) {
  const point = points[owner];
  if (point.links.length !== 2 || !point.links.includes(other)) return null;
  const far = points[point.links[0] === other ? point.links[1] : point.links[0]];
  const near = points[other];
  return /** @type {const} */ (['x', 'z', 'y']).map((axis) =>
    bezierThrough(far[axis], point[axis], near[axis], 0.5 + t / 2),
  );
}

/**
 * Neighbouring points both own a curve over the link between them, and the two rarely agree.
 * Average them, trusting each curve most near its own point. This leaves no kinks.
 * @param {LinkedSpot[]} points @param {number} a @param {number} b @param {number} t
 */
export function sampleLink(points, a, b, t) {
  const fromA = estimateLink(points, a, b, t);
  const fromB = estimateLink(points, b, a, 1 - t);
  if (fromA && fromB) return fromA.map((value, i) => lerp(value, fromB[i], t));
  if (fromA || fromB) return /** @type {number[]} */ (fromA ?? fromB);
  // Neither end has two links, so this is a lone pair: a straight line.
  const start = points[a];
  const end = points[b];
  return [lerp(start.x, end.x, t), lerp(start.z, end.z, t), lerp(start.y, end.y, t)];
}

/** @param {TerrainPoint[]} points @returns {CurvePiece[]} */
export function buildCurves(points) {
  /** @type {CurvePiece[]} */
  const pieces = [];
  const seen = new Set();
  points.forEach((point, index) => {
    for (const link of point.links) {
      const start = Math.min(index, link);
      const end = Math.max(index, link);
      const key = `${start}-${end}`;
      if (seen.has(key)) continue; // both ends usually list the same link
      seen.add(key);
      pieces.push(...cutLink(points, start, end));
    }
  });
  return pieces;
}

/** @param {TerrainPoint[]} points @param {number} start @param {number} end */
function cutLink(points, start, end) {
  const a = points[start];
  const b = points[end];
  const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / TERRAIN.curveStep));
  /** @type {CurvePiece[]} */
  const pieces = [];
  let last = sampleLink(points, start, end, 0);
  for (let i = 1; i <= count; i++) {
    const next = sampleLink(points, start, end, i / count);
    const middle = (i - 0.5) / count;
    pieces.push({
      ax: last[0], az: last[1], ay: last[2],
      bx: next[0], bz: next[1], by: next[2],
      length: Math.hypot(next[0] - last[0], next[1] - last[1]),
      color: toLinear(a.color.map((channel, c) => lerp(channel, b.color[c], middle))),
      roughness: lerp(a.roughness, b.roughness, middle),
    });
    last = next;
  }
  return pieces;
}
