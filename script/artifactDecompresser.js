// Artifact decompresser: unpacks artifacts.bin, which holds everything that is too precious for plain blocks: statues, the Sphinx, treasures, gods.
// An artifact is not stored as triangles. It is stored the way a sculptor works: a few lumps of clay (balls, rods, boxes, drums) that melt into each other, get cut, and are painted.
// sculptor.js turns that into a fine mesh when somebody gets near, as detailed as the distance needs. So a statue takes a few hundred bytes.
// The format is described in References/artifactInfo.md. The matching compresser is tools/compileArtifacts.js; both use the functions called code....
import { createNumberCoder } from './bitPacker.js';
import { codeList } from './terrainDecompresser.js';

export const ARTIFACTS_MAGIC = [0x4d, 0x50, 0x41, 0x31]; // "MPA1"
const STEP = 0.005; // metres

/** What a lump can be. ball: three half sizes. rod: from `at` to `to`, with a radius at each end. box: half sizes and rounded edges. drum: stands on `at`; radius at its foot and at its top, height, and how deep it is for its width. */
export const LUMPS = /** @type {const} */ (['ball', 'rod', 'box', 'drum']);
/** What it does. paint only colours what is there. */
export const DEEDS = /** @type {const} */ (['add', 'cut', 'paint']);

/** size: ball, box: half sizes; rod: how far its end lies from `at`; drum: radius at the foot, height, radius at the top. round: ball: 0; rod: radius at its start; box: radius of its edges; drum: depth as a share of its width. end: rod: radius at its end.
 * turn: quarter degrees around x, y and z. soft: metres over which it melts into what is there. color: number in the palette. pattern, extra: as for blocks. isPair: also on the other side, at -x.
 * @typedef {{ shape: number, deed: number, at: number[], size: number[], round: number, end: number, turn: number[], soft: number, color: number, pattern: number, extra: number, isPair: boolean }} Lump */
/** A part with its own fineness: how big its smallest details are, in metres. @typedef {{ cell: number, lumps: Lump[] }} Clay */
/** solids: boxes that stand for it where people walk and where shadows fall: x0, x1, y0, y1, z0, z1. facets: triangles that it is chiselled down to; 0 = smooth. @typedef {{ clays: Clay[], solids: number[][], facets: number }} Artifact */
/** @typedef {{ palette: number[][], artifacts: Artifact[] }} ArtifactFile */

const SORT = { shape: 0, place: 1, size: 2, radius: 3, turn: 4, color: 5, flag: 6, soft: 7, solid: 8, palette: 9, facets: 10 };

/** @param {import('./bitPacker.js').NumberCoder} coder @param {ArtifactFile} [file] @returns {ArtifactFile} */
export function codeArtifacts(coder, file) {
  const { codeNumber } = coder;
  const metres = (/** @type {number | undefined} */ value, /** @type {number} */ sort, hintA = 0, hintB = 0) => Math.round(codeNumber(Math.round((value ?? 0) / STEP), sort, hintA, hintB) * STEP * 1000) / 1000;
  const list = (/** @type {number[] | undefined} */ value, /** @type {number} */ count, /** @type {number} */ sort, hint = 0) => Array.from({ length: count }, (_, i) => metres(value?.[i], sort, i, hint));
  let lastColor = 0;
  /** @param {Lump | undefined} lump @returns {Lump} */
  const codeLump = (lump) => {
    const shape = codeNumber(lump?.shape ?? 0, SORT.shape);
    const flags = codeNumber(lump ? lump.deed + Number(lump.isPair) * 4 + Number(lump.turn.some((value) => value !== 0)) * 8 + Number(lump.pattern > 0) * 16 + Number(lump.extra > 0) * 32 : 0, SORT.flag, shape);
    const has = (/** @type {number} */ bit) => Math.floor(flags / bit) % 2 === 1;
    const [at, size] = [list(lump?.at, 3, SORT.place, shape), list(lump?.size, 3, SORT.size, shape)];
    return {
      shape, deed: flags % 4, at, size, round: shape ? metres(lump?.round, SORT.radius, 0, shape) : 0, end: shape === 1 ? metres(lump?.end, SORT.radius, 1) : 0,
      turn: has(8) ? [0, 1, 2].map((i) => codeNumber(lump?.turn[i] ?? 0, SORT.turn, i)) : [0, 0, 0], soft: metres(lump?.soft, SORT.soft),
      color: (lastColor = codeNumber(lump?.color ?? 0, SORT.color, lastColor)), pattern: has(16) ? codeNumber(lump?.pattern ?? 0, SORT.color, 200) : 0, extra: has(32) ? metres(lump?.extra, SORT.soft, 1) : 0, isPair: has(4),
    };
  };
  return {
    palette: codeList(coder, file?.palette, (color) => [0, 1, 2].map((i) => codeNumber(Math.round((color?.[i] ?? 0) / 2), SORT.palette, i) * 2)),
    artifacts: codeList(coder, file?.artifacts, (artifact) => ({
      clays: codeList(coder, artifact?.clays, (clay) => ({ cell: metres(clay?.cell, SORT.soft, 2), lumps: codeList(coder, clay?.lumps, codeLump) })),
      solids: codeList(coder, artifact?.solids, (box) => list(box, 6, SORT.solid)), facets: codeNumber(Math.round((artifact?.facets ?? 0) / 20), SORT.facets) * 20,
    })),
  };
}

/** @param {Uint8Array} file @returns {ArtifactFile} */
export function openArtifacts(file) {
  if (ARTIFACTS_MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not an artifact file');
  return codeArtifacts(createNumberCoder(file.subarray(ARTIFACTS_MAGIC.length)));
}
