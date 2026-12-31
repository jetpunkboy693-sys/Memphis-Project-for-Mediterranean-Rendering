// Shorthands: small helpers reused all over the game. Add shared shapes and maths here.

/** @param {number} value @param {number} low @param {number} high */
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** @param {number} from @param {number} to @param {number} t */
export const lerp = (from, to, t) => from + (to - from) * t;

/** Eased 0-1 ramp. @param {number} t */
export const smooth = (t) => t * t * (3 - 2 * t);

/** Text key for a grid square. @param {number} x @param {number} z */
export const gridKey = (x, z) => `${x},${z}`;

/**
 * Shortest distance from a position to a square; 0 when inside it.
 * @param {number} x @param {number} z
 * @param {number} centreX @param {number} centreZ @param {number} halfSize
 */
export const distToSquare = (x, z, centreX, centreZ, halfSize) =>
  Math.hypot(
    Math.max(Math.abs(x - centreX) - halfSize, 0),
    Math.max(Math.abs(z - centreZ) - halfSize, 0),
  );

/** 0-255 screen colour to the linear light that shaders use. @param {number[]} color */
export const toLinear = (color) => color.map((channel) => (channel / 255) ** 2.2);

/** Random numbers from 0 to 1 that are the same every time. @param {number} seed */
export function createRandom(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
