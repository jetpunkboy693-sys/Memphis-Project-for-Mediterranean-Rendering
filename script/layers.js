// Layers: where two blocks end in the same plane, the graphics card cannot tell which one is in front, and both flicker through each other.
// So after something is built, the smaller one of such a pair comes forward by a few millimetres, like a picture on its wall. No building has to take care of that itself.
import { BLOSSOM_BLOCK, CUBE_BLOCK, isClear, PATTERN, TAPER_BLOCK } from './blocks.js';

/** @typedef {import('./blocks.js').Block} Block */
/** A flat side of a block. axis: 0 = x, 1 = y, 2 = z. sign: which way it looks. at: where its plane lies. u0 to v1: where it is along the two other axes. @typedef {{ block: Block, axis: number, sign: number, at: number, u0: number, u1: number, v0: number, v1: number, layer: number }} Side */

/** Metres; further apart than this, one is always in front. */
export const CLOSEST = 0.0025;
const LAYER = 0.004; // metres between two of them, once they are settled
/** Patterns that are drawn from the middle of their own block, so that two of the same colour differ as well. */
const OWN_MIDDLE = new Set([PATTERN.sign, PATTERN.logo, PATTERN.glyphs, PATTERN.rug, PATTERN.bands, PATTERN.window, PATTERN.door, PATTERN.ticker]);
const ENDS = /** @type {const} */ ([['x0', 'x1'], ['y0', 'y1'], ['z0', 'z1']]);

/** The flat sides of blocks, by the way they look. Turned ones are left out, and what can be seen through. @param {Block[]} blocks @returns {Side[][]} */
export function listSides(blocks) {
  /** @type {Side[][]} */
  const sides = Array.from({ length: 6 }, () => []);
  for (const block of blocks) {
    const { profile, pattern, flare, lean, x0, x1, y0, y1, z0, z1 } = block;
    if (block.turn || block.isGhost || profile === BLOSSOM_BLOCK || isClear(pattern) || pattern === PATTERN.net || pattern === PATTERN.laundry) continue;
    const isCube = profile === CUBE_BLOCK && !flare && !lean;
    // A round lid is narrower than its box, and the top of a taper shorter.
    const [inX, inZ] = isCube ? [0, 0] : profile === TAPER_BLOCK ? [flare, lean] : profile === CUBE_BLOCK ? [0, 0] : [(x1 - x0) * 0.16, (z1 - z0) * 0.16];
    if (isCube) {
      for (const sign of [-1, 1]) {
        sides[sign > 0 ? 3 : 0].push({ block, axis: 0, sign, at: sign > 0 ? x1 : x0, u0: y0, u1: y1, v0: z0, v1: z1, layer: 0 });
        sides[sign > 0 ? 5 : 2].push({ block, axis: 2, sign, at: sign > 0 ? z1 : z0, u0: x0, u1: x1, v0: y0, v1: y1, layer: 0 });
      }
      if (y0 > 0.4) sides[1].push({ block, axis: 1, sign: -1, at: y0, u0: x0, u1: x1, v0: z0, v1: z1, layer: 0 }); // what is lower, nobody sees from below
    }
    if (!lean || profile === TAPER_BLOCK) sides[4].push({ block, axis: 1, sign: 1, at: y1, u0: x0 + inX, u1: x1 - inX, v0: z0 + inZ, v1: z1 - inZ, layer: 0 });
  }
  return sides;
}

/** Would it show if two sides flickered through each other? @param {Side} a @param {Side} b */
export function collides(a, b) {
  const [wide, high] = [Math.min(a.u1, b.u1) - Math.max(a.u0, b.u0), Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0)];
  if (wide < 0.012 || high < 0.012 || wide * high < 0.003) return false;
  const [one, other] = [a.block, b.block];
  return one.pattern !== other.pattern || OWN_MIDDLE.has(one.pattern) || one.color.some((channel, c) => Math.abs(channel - other.color[c]) >= 2);
}

/** Changes the blocks in place. @param {Block[]} blocks @returns {Block[]} the same ones */
export function settle(blocks) {
  for (const list of listSides(blocks)) {
    list.sort((a, b) => a.at - b.at);
    for (let from = 0, to = 1; from < list.length; from = to++) {
      while (to < list.length && list[to].at - list[to - 1].at < LAYER) to++;
      if (to - from < 2) continue;
      // The biggest one lies at the bottom, and everything that touches it on top of it.
      const near = list.slice(from, to).sort((a, b) => (b.u1 - b.u0) * (b.v1 - b.v0) - (a.u1 - a.u0) * (a.v1 - a.v0));
      near.forEach((side, i) => {
        let isClash = true;
        while (isClash) {
          isClash = false;
          for (let n = 0; n < i; n++) if (Math.abs(near[n].at - side.at) < LAYER * 0.9 && collides(near[n], side)) {
            side.at = near[n].at + side.sign * LAYER;
            if (++side.layer > 12) return;
            isClash = true;
          }
        }
        if (side.layer) side.block[ENDS[side.axis][side.sign > 0 ? 1 : 0]] = side.at;
      });
    }
  }
  return blocks;
}
