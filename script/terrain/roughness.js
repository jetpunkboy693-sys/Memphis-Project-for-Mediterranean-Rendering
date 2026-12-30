// Roughening: layered noise that depends only on world position,
// so every chunk and every detail level agrees on the same bumps.
import { TERRAIN } from '../config.js';
import { lerp, smooth } from '../shorthands.js';

/** Repeatable random value from -1 to 1 for a whole-number grid corner. @param {number} x @param {number} z */
function hashCorner(x, z) {
  let hash = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1);
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 0x7fffffff - 1;
}

/** @param {number} x @param {number} z */
function valueNoise(x, z) {
  const cellX = Math.floor(x);
  const cellZ = Math.floor(z);
  const blendX = smooth(x - cellX);
  const blendZ = smooth(z - cellZ);
  return lerp(
    lerp(hashCorner(cellX, cellZ), hashCorner(cellX + 1, cellZ), blendX),
    lerp(hashCorner(cellX, cellZ + 1), hashCorner(cellX + 1, cellZ + 1), blendX),
    blendZ,
  );
}

/** Bump height in metres. @param {number} x @param {number} z @param {number} roughness 0-1 */
export function roughenHeight(x, z, roughness) {
  if (roughness <= 0) return 0;
  let height = 0;
  let strength = 0.5;
  let scale = 1 / TERRAIN.roughScale;
  for (let octave = 0; octave < TERRAIN.roughOctaves; octave++) {
    height += valueNoise(x * scale + octave * 37.7, z * scale - octave * 91.3) * strength;
    // Rough ground keeps its small bumps; smooth ground loses them quickly.
    strength *= lerp(0.3, 0.55, roughness);
    scale *= 2.03;
  }
  return height * roughness * TERRAIN.maxRoughHeight;
}

/** Small patches of lighter and darker ground: a multiplier around 1. @param {number} x @param {number} z */
export const patchColor = (x, z) =>
  1 + (valueNoise(x / 46, z / 46) + valueNoise(x / 13 + 71, z / 13)) * 0.5 * TERRAIN.colorPatches;
