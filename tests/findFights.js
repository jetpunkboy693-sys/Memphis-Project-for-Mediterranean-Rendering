// Finds faces that lie in the same plane, look different, and can be seen: they would flicker. See script/layers.js.
import { CUBE_BLOCK, isClear, PATTERN } from '../script/blocks.js';
import { CLOSEST, collides, listSides } from '../script/layers.js';

/** @typedef {import('../script/blocks.js').Block} Block */

/** Is a spot inside something that cannot be seen through? @param {Block[]} blocks @param {number[]} spot */
const isBuried = (blocks, [x, y, z]) => blocks.some((block) => x > block.x0 && x < block.x1 && y > block.y0 && y < block.y1 && z > block.z0 && z < block.z1 &&
  !block.isGhost && !block.turn && block.profile === CUBE_BLOCK && !isClear(block.pattern) && block.pattern !== PATTERN.net);

/** @param {Block[]} blocks @returns {{ a: Block, b: Block, axis: number, at: number, box: number[] }[]} */
export function findFights(blocks) {
  const fights = [];
  for (const list of listSides(blocks)) {
    list.sort((a, b) => a.at - b.at);
    for (let i = 0; i < list.length; i++) for (let n = i + 1; n < list.length && list[n].at - list[i].at < CLOSEST; n++) {
      const [a, b] = [list[i], list[n]];
      if (!collides(a, b)) continue;
      const [u0, u1, v0, v1] = [Math.max(a.u0, b.u0), Math.min(a.u1, b.u1), Math.max(a.v0, b.v0), Math.min(a.v1, b.v1)];
      if ((u1 - u0) * (v1 - v0) < 0.02 || Math.min(u1 - u0, v1 - v0) < 0.03) continue; // smaller than a pixel from nearly everywhere
      const shows = [0.1, 0.5, 0.9].some((s) => [0.1, 0.5, 0.9].some((t) => {
        const spot = [u0 + (u1 - u0) * s, v0 + (v1 - v0) * t];
        spot.splice(a.axis, 0, a.at + a.sign * 0.02);
        return !isBuried(blocks, spot);
      }));
      if (shows) fights.push({ a: a.block, b: b.block, axis: a.axis * a.sign, at: a.at, box: [u0, u1, v0, v1] });
    }
  }
  return fights;
}
