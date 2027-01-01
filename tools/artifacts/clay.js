// Clay kit: the words that artifacts are written in. Everything is in metres, with the front to +z, left and right along x, and the foot at y = 0.
import { PATTERN } from '../../script/blocks.js';
import { DEEDS, LUMPS } from '../../script/artifactDecompresser.js';

/** Colours by name; only ever add to the end. */
export const PAINTS = {
  stone: [206, 180, 134], stoneDark: [172, 146, 104], gold: [226, 178, 80], blue: [38, 66, 148], skin: [168, 104, 66], black: [34, 30, 34], white: [244, 240, 228], red: [176, 52, 44], linen: [232, 222, 196], granite: [88, 84, 92], rose: [176, 118, 100],
  turquoise: [62, 156, 156], green: [70, 124, 84], wood: [126, 80, 46], alabaster: [236, 220, 190], feather: [122, 92, 66], sethskin: [146, 62, 46], grey: [128, 126, 128], ivory: [250, 244, 224], bronze: [164, 112, 58], lapis: [28, 46, 112],
};
/** @typedef {keyof typeof PAINTS} Paint */
/** soft: how far it melts into the rest. turn: degrees around x, y and z. pair: also at -x. as: what it does, see DEEDS. */
/** @typedef {{ soft?: number, turn?: number[], pair?: boolean, as?: typeof DEEDS[number], pattern?: keyof typeof PATTERN, extra?: number, round?: number, deep?: number }} Options */
const NAMES = Object.keys(PAINTS);

export function createClay() {
  /** @type {import('../../script/artifactDecompresser.js').Clay[]} */
  const clays = [];
  /** @type {number[][]} */
  const solids = [];
  const add = (/** @type {typeof LUMPS[number]} */ shape, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Paint} */ color, /** @type {Options} */ { soft = 0.02, turn = [0, 0, 0], pair = false, as = 'add', pattern = 'plain', extra = 0 } = {}, round = 0, end = 0) => {
    clays[clays.length - 1].lumps.push({ shape: LUMPS.indexOf(shape), deed: DEEDS.indexOf(as), at, size, round, end, turn: turn.map((value) => Math.round(value * 4)), soft, color: NAMES.indexOf(color), pattern: PATTERN[pattern], extra, isPair: pair });
  };
  return {
    clays, solids,
    /** Starts a part. cell: metres of its smallest details. @param {number} cell */
    clay: (cell) => void clays.push({ cell, lumps: [] }),
    /** @param {number[]} at @param {number[] | number} half @param {Paint} color @param {Options} [options] */
    ball: (at, half, color, options) => add('ball', at, Array.isArray(half) ? half : [half, half, half], color, options),
    /** @param {number[]} from @param {number[]} to @param {number} start radius @param {number} end radius @param {Paint} color @param {Options} [options] */
    rod: (from, to, start, end, color, options) => add('rod', from, to.map((value, i) => value - from[i]), color, options, start, end),
    /** @param {number[]} at its middle @param {number[]} half @param {Paint} color @param {Options} [options] */
    box: (at, half, color, options) => add('box', at, half, color, options, options?.round ?? Math.min(...half) * 0.3),
    /** @param {number[]} foot @param {number} high @param {number} low radius at the foot @param {number} top radius @param {Paint} color @param {Options} [options] */
    drum: (foot, high, low, top, color, options) => add('drum', foot, [low, high, top], color, options, options?.deep ?? 1),
    /** What people bump into, and what throws the shadow: x0, x1, y0, y1, z0, z1. @param {number[]} box */
    solid: (...box) => void solids.push(box),
  };
}
/** @typedef {ReturnType<typeof createClay>} ClayKit */
