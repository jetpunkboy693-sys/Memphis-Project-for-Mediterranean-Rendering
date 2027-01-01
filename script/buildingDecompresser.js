// Building decompresser: unpacks buildings.bin, which holds every kind of house and every special building, each as a list of attributes.
// The houses themselves are not stored: housePlan.js and buildings.js work them out from their kind and the seed of their plot.
// The format is described in References/buildingInfo.md. The matching compresser is tools/compileBuildings.js; both use the functions called code....
import { createNumberCoder } from './bitPacker.js';
import { codeList, codeText } from './terrainDecompresser.js';

export const BUILDINGS_MAGIC = [0x4d, 0x50, 0x42, 0x32]; // "MPB2"

/** One kind of building. style: number in STYLES (0 = Egyptian). weight: how often it is built in procedural areas; 0 = never. stories: fewest and most. deep: share of the plot, fewest and most.
 * ground, upper: numbers of the shapes it can have (housePlan.js). window: width, sill and top in metres. spacing: metres between windows. Colours are 0-255.
 * bandHigh: metres of painted stripes below the roof. parapet: height of the wall around the terraces. merlon: how that wall ends (egyptian.js).
 * store: 0 = none, or 1 + the number in STORES (names.js) of what is sold on its whole ground floor. flats: every floor is a home of its own. craft: 0 = none, or 1 + the number in CRAFTS (crafts.js) of what its owners live from.
 * @typedef {{ style: number, weight: number, stories: number[], deep: number[], ground: number[], upper: number[], window: number[], spacing: number, bandHigh: number, parapet: number, merlon: number,
 *   wall: number[], band: number[], trim: number[], shutter: number[], door: number[], stripes: number[], shop: boolean, beams: boolean, columns: boolean, flats: boolean, store: number, craft: number }} Kind */
/** A building that somebody chose by hand: its kind is its own, and so are its seed and its size in cells. @typedef {{ kind: Kind, seed: number, cells: number[] }} Special */
/** @typedef {{ kinds: Kind[], specials: Special[], towers: import('./towers.js').Tower[] }} Catalog */

/** What each number is about, so that the packer can learn from the numbers of the same sort before it. */
const SORT = { plain: 0, share: 1, shape: 2, metres: 3, color: 4, flag: 5, seed: 6, letter: 7 };

/** @param {import('./bitPacker.js').NumberCoder} coder @param {Kind} [kind] @returns {Kind} */
function codeKind(coder, kind) {
  const { codeNumber } = coder;
  const numbers = (/** @type {number[] | undefined} */ list, /** @type {number} */ count, /** @type {number} */ step, /** @type {number} */ sort) =>
    Array.from({ length: count }, (_, i) => codeNumber(Math.round((list?.[i] ?? 0) * step), sort, i) / step);
  const color = (/** @type {number[] | undefined} */ value) => numbers(value, 3, 0.5, SORT.color); // steps of 2 are too small to see
  const flag = (/** @type {boolean | undefined} */ value) => codeNumber(Number(value ?? false), SORT.flag) === 1;
  const shapes = (/** @type {number[] | undefined} */ value) => codeList(coder, value, (shape) => codeNumber(shape ?? 0, SORT.shape));
  return {
    style: codeNumber(kind?.style ?? 0, SORT.plain), weight: codeNumber(kind?.weight ?? 0, SORT.plain), stories: numbers(kind?.stories, 2, 1, SORT.plain), deep: numbers(kind?.deep, 2, 100, SORT.share),
    ground: shapes(kind?.ground), upper: shapes(kind?.upper), window: numbers(kind?.window, 3, 20, SORT.metres),
    spacing: numbers([kind?.spacing ?? 0], 1, 20, SORT.metres)[0], bandHigh: numbers([kind?.bandHigh ?? 0], 1, 20, SORT.metres)[0], parapet: numbers([kind?.parapet ?? 0], 1, 20, SORT.metres)[0], merlon: codeNumber(kind?.merlon ?? 0, SORT.shape),
    wall: color(kind?.wall), band: color(kind?.band), trim: color(kind?.trim), shutter: color(kind?.shutter), door: color(kind?.door), stripes: color(kind?.stripes),
    shop: flag(kind?.shop), beams: flag(kind?.beams), columns: flag(kind?.columns), flats: flag(kind?.flats), store: codeNumber(kind?.store ?? 0, SORT.shape), craft: codeNumber(kind?.craft ?? 0, SORT.shape),
  };
}

/** @param {import('./bitPacker.js').NumberCoder} coder @param {Catalog} [catalog] @returns {Catalog} */
export const codeCatalog = (coder, catalog) => ({
  kinds: codeList(coder, catalog?.kinds, (kind) => codeKind(coder, kind)),
  specials: codeList(coder, catalog?.specials, (special) => ({
    kind: codeKind(coder, special?.kind), seed: coder.codeNumber(special?.seed ?? 0, SORT.seed), cells: [0, 1].map((i) => coder.codeNumber(special?.cells[i] ?? 0, SORT.plain)),
  })),
  towers: codeList(coder, catalog?.towers, (tower) => {
    const color = (/** @type {number[] | undefined} */ value) => [0, 1, 2].map((i) => coder.codeNumber(Math.round((value?.[i] ?? 0) / 2), SORT.color, i) * 2);
    return {
      name: codeText(coder, tower?.name, SORT.letter), shape: coder.codeNumber(tower?.shape ?? 0, SORT.shape), floors: coder.codeNumber(tower?.floors ?? 0, SORT.plain), facade: coder.codeNumber(tower?.facade ?? 0, SORT.shape),
      half: [0, 1].map((i) => coder.codeNumber(tower?.half[i] ?? 0, SORT.plain)), wall: color(tower?.wall), accent: color(tower?.accent),
    };
  }),
});

/** @param {Uint8Array} file @returns {Catalog} */
export function openBuildings(file) {
  if (BUILDINGS_MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a building file');
  return codeCatalog(createNumberCoder(file.subarray(BUILDINGS_MAGIC.length)));
}
