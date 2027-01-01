// Blocks: what every house is made of. One block is the cube that the rocks and the sun are made of, stretched to any width, height and length,
// with a colour and a pattern. cities.js draws them. No three.js here.
import { HOUSE } from './config.js';

/** What the graphics card draws on a block. */
export const PATTERN = { plain: 0, scallops: 1, stripe: 2, asphalt: 3, tiles: 4, wood: 5, window: 6, glow: 7, glass: 8, door: 9, cloth: 10, bricks: 11 };

/** From x0 to x1, y0 to y1 and z0 to z1. solid: nobody can walk through it. extra: one more number for the pattern. part: a PART, or the number of the room it stands in. @typedef {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number[], pattern: number, solid: boolean, extra?: number, part?: number }} Block */
/** A hole in a wall, in metres along it and up from its foot. @typedef {{ from: number, to: number, low: number, high: number, kind: 'door' | 'window' | 'shop' | 'passage' }} Opening */

/** Blocks that stand in no room: walls and floors, and what is outside. Both are drawn apart from the rooms; see culling.js. */
export const PART = { shell: -1, outside: -2 };
/** Seen from above. @typedef {{ x0: number, x1: number, z0: number, z1: number }} Rect */

export const shade = (/** @type {number[]} */ color, /** @type {number} */ by) => color.map((channel) => Math.min(255, channel * by));

/** Collects blocks. Rooms are planned with the front to the south (+z) and the middle at (0, 0); `place` puts them on their plot.
 * @param {number} x @param {number} z @param {number} faces 1 = as planned, -1 = turned half around */
export function createPile(x, z, faces) {
  /** @type {Block[]} */
  const blocks = [];
  const span = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ middle) => (faces > 0 ? [middle + a, middle + b] : [middle - b, middle - a]);
  return {
    blocks,
    faces,
    part: PART.shell, // of the blocks that are added next
    span: (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ z0, /** @type {number} */ z1) => {
      const [[a, b], [c, d]] = [span(x0, x1, x), span(z0, z1, z)];
      return { x0: a, x1: b, z0: c, z1: d };
    },
    /** @param {number[]} box x0, x1, y0, y1, z0, z1 @param {number[]} color 0-255 @param {number} [pattern] @param {boolean} [solid] @param {number} [extra] */
    add([x0, x1, y0, y1, z0, z1], color, pattern = PATTERN.plain, solid = false, extra = 0) {
      if (x1 - x0 < 0.005 || y1 - y0 < 0.005 || z1 - z0 < 0.005) return;
      blocks.push({ ...this.span(x0, x1, z0, z1), y0, y1, color, pattern, solid, extra, part: this.part });
    },
  };
}
/** @typedef {ReturnType<typeof createPile>} Pile */

// ============================================================================
// WALLS
// ============================================================================

/** The four sides of a house. along: the axis the wall runs along. sign: which way is out. @typedef {{ along: 'x' | 'z', at: number, sign: number, from: number, to: number, openings: Opening[] }} Wall */

/** Puts a block on a wall. out: metres from its outer face, below 0 is into the wall. @param {Wall} wall @param {number} from @param {number} to @param {number} low @param {number} high @param {number} inner @param {number} outer */
export function onWall({ along, at, sign }, from, to, low, high, inner, outer) {
  const [a, b] = [at + sign * inner, at + sign * outer].sort((p, q) => p - q);
  return along === 'x' ? [from, to, low, high, a, b] : [a, b, low, high, from, to];
}

/** Builds a wall around its openings. @param {Pile} pile @param {Wall} wall @param {number} low @param {number} high @param {number[]} color */
export function addWall(pile, wall, low, high, color) {
  let done = wall.from;
  for (const { from, to, low: sill, high: top } of [...wall.openings].sort((a, b) => a.from - b.from)) {
    pile.add(onWall(wall, done, from, low, high, -HOUSE.wall, 0), color, PATTERN.plain, true);
    pile.add(onWall(wall, from, to, low, low + sill, -HOUSE.wall, 0), color, PATTERN.plain, true);
    pile.add(onWall(wall, from, to, low + top, high, -HOUSE.wall, 0), color, PATTERN.plain, true);
    done = to;
  }
  pile.add(onWall(wall, done, wall.to, low, high, -HOUSE.wall, 0), color, PATTERN.plain, true);
}
