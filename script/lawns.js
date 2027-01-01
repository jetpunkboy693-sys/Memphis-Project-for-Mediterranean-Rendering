// Lawns: real grass on the lawns of cities, such as those of the National Mall and the parks. A lawn is any block with the lawn pattern, so nothing about it is stored.
// It gets the same blades as the fields (grass.js), sounds like grass underfoot, and looks like them from further away.
import { CUBE_BLOCK, PATTERN } from './blocks.js';
import { GREEN } from './config.js';
import { createRandom, toLinear } from './shorthands.js';

/** x0 to z1: in the metres of what it belongs to. y: its height. isRound: a circle that fits in there. holes: what stands on it, where no blade grows. cells: its blades, by kind and square. @typedef {{ x0: number, x1: number, z0: number, z1: number, y: number, isRound: boolean, holes: import('./blocks.js').Rect[], cells: Map<string, Float32Array> }} Lawn */
/** The blades of one square. things: x, y, z and a random number for each, from the middle of the city. @typedef {(things: Float32Array) => void} AddBlades */

const CELL = 6; // metres; blades are made in squares of this size, only near the camera
/** The colour of the fields, as the ground there stores it. */
export const LAWN_COLOR = Uint16Array.from(toLinear(GREEN.colors.field).map((channel) => Math.round(channel * 65535)));

/** @param {import('./blocks.js').Block[]} blocks of a building or garden @returns {Lawn[]} */
export function findLawns(blocks) {
  return blocks.filter(({ pattern, x0, x1, z0, z1 }) => pattern === PATTERN.lawn && Math.min(x1 - x0, z1 - z0) > 0.8).map((lawn) => ({
    x0: lawn.x0, x1: lawn.x1, z0: lawn.z0, z1: lawn.z1, y: lawn.y1, isRound: lawn.profile !== CUBE_BLOCK, cells: new Map(),
    holes: blocks.filter((other) => other !== lawn && other.y1 > lawn.y1 + 0.02 && other.y0 < lawn.y1 + 0.3 && other.x0 < lawn.x1 && other.x1 > lawn.x0 && other.z0 < lawn.z1 && other.z1 > lawn.z0),
  }));
}

/** Does grass grow at a spot? @param {Lawn} lawn @param {number} x @param {number} z */
export const growsAt = ({ x0, x1, z0, z1, isRound, holes }, x, z) => x > x0 && x < x1 && z > z0 && z < z1 &&
  (!isRound || Math.hypot((x - (x0 + x1) / 2) / (x1 - x0), (z - (z0 + z1) / 2) / (z1 - z0)) < 0.46) && !holes.some((hole) => x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1);

/** Hands over the blades of a lawn near a spot. @param {Lawn} lawn @param {{ x: number, z: number }} eye in the metres of the lawn @param {number} reach @param {number} density blades per square metre @param {string} kind a name for this sort of blade
 * @param {number} ground height of the streets in the world @param {(x: number, z: number) => { x: number, z: number }} place from the metres of the lawn to where the blades are wanted @param {AddBlades} add */
export function visitLawn(lawn, eye, reach, density, kind, ground, place, add) {
  const { x0, x1, z0, z1, y, cells } = lawn;
  const from = (/** @type {number} */ low, /** @type {number} */ at) => Math.max(0, Math.floor((at - reach - low) / CELL));
  for (let column = from(x0, eye.x); x0 + column * CELL < Math.min(x1, eye.x + reach); column++) for (let row = from(z0, eye.z); z0 + row * CELL < Math.min(z1, eye.z + reach); row++) {
    const key = `${kind},${column},${row}`;
    let things = cells.get(key);
    if (!things) {
      const random = createRandom(Math.imul(column + 7, 73856093) ^ Math.imul(row + 3, 19349663) ^ Math.round(x0 * 91 + z0 * 37) ^ Math.round(density * 1000));
      /** @type {number[]} */
      const grown = [];
      const [left, top] = [x0 + column * CELL, z0 + row * CELL];
      for (let left2 = Math.round(CELL * CELL * density); left2 > 0; left2--) {
        const [x, z, value] = [left + random() * CELL, top + random() * CELL, random() * 0.3]; // a low number is a short blade: lawns are mown
        if (!growsAt(lawn, x, z)) continue;
        const spot = place(x, z);
        grown.push(spot.x, ground + y - 0.03, spot.z, value);
      }
      cells.set(key, (things = Float32Array.from(grown)));
    }
    if (things.length) add(things);
  }
}
