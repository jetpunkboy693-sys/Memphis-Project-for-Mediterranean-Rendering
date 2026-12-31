// City decompresser: unpacks cities.bin, which shares out the land of every city: a grid of streets, and on each plot between them one number.
// That number says which house stands there. The houses themselves are not stored: buildings.js works them out, so a city takes about a hundred bytes.
// The format is described in References/cityInfo.md. The matching compresser is tools/compileCities.js; both use the functions called code....
import { createNumberCoder } from './bitPacker.js';
import { codeList, FIELD } from './terrainDecompresser.js';

export const CITIES_MAGIC = [0x4d, 0x50, 0x43, 0x31]; // "MPC1"
export const CITY_STEP = 0.25; // metres; how exactly lengths and heights are stored
export const TURNS = 256; // steps in a full turn

/** What a plot can hold. From `special` on, numbers stand for single buildings that are made by hand. There are none yet. */
export const PLOT = { empty: 0, any: 1, firstKind: 2, special: 128 };

/** x, z: its middle. y: height of its streets. turn: in radians. lot: width and depth of a plot. block: plots per block, across and deep.
 * road, sidewalk: metres wide. planters: metres between two of them. trees, shrubs: 16-bit numbers of plants, see PLANTS in config.js.
 * columns, rows: how many plots there are. plots: one PLOT number each, row by row.
 * @typedef {{ x: number, z: number, y: number, turn: number, lot: number[], block: number[], road: number, sidewalk: number, planters: number, seed: number,
 *   trees: number[], shrubs: number[], columns: number, rows: number, plots: number[] }} City */

/** @param {import('./bitPacker.js').NumberCoder} coder @param {City} [city] @returns {City} */
export function codeCity(coder, city) {
  const { codeNumber } = coder;
  const length = (/** @type {number} */ value = 0) => codeNumber(Math.round(value / CITY_STEP), FIELD.width) * CITY_STEP;
  const whole = (/** @type {number} */ value = 0) => codeNumber(value, FIELD.plain);
  const [x, z] = [codeNumber(city?.x ?? 0, FIELD.startX), codeNumber(city?.z ?? 0, FIELD.startZ)];
  const y = length(city?.y);
  const turn = (whole(Math.round(((city?.turn ?? 0) / (Math.PI * 2)) * TURNS)) / TURNS) * Math.PI * 2;
  const lot = [length(city?.lot[0]), length(city?.lot[1])];
  const block = [whole(city?.block[0]), whole(city?.block[1])];
  const [road, sidewalk, planters] = [length(city?.road), length(city?.sidewalk), length(city?.planters)];
  const seed = whole(city?.seed);
  const trees = codeList(coder, city?.trees, (id) => codeNumber(id ?? 0, FIELD.texture));
  const shrubs = codeList(coder, city?.shrubs, (id) => codeNumber(id ?? 0, FIELD.texture));
  const [columns, rows] = [whole(city?.columns), whole(city?.rows)];
  /** @type {number[]} */
  const plots = [];
  // Hints: the plots to the left and above are often alike.
  for (let i = 0; i < columns * rows; i++) plots.push(codeNumber(city?.plots[i] ?? 0, FIELD.head, i % columns ? plots[i - 1] : 0, plots[i - columns] ?? 0));
  return { x, z, y, turn, lot, block, road, sidewalk, planters, seed, trees, shrubs, columns, rows, plots };
}

/** x, z, radius: a circle around each city, so that only the ones nearby have to be unpacked. @typedef {{ x: number, z: number, radius: number, size: number }} CityPlace */

/** @param {import('./bitPacker.js').NumberCoder} coder @param {CityPlace[]} [places] @returns {CityPlace[]} */
export function codePlaces(coder, places) {
  let [x, z] = [0, 0];
  return codeList(coder, places, (place) => {
    x += coder.codeNumber((place?.x ?? 0) - x, FIELD.directory, 1);
    z += coder.codeNumber((place?.z ?? 0) - z, FIELD.directory, 2);
    return { x, z, radius: coder.codeNumber(place?.radius ?? 0, FIELD.directory, 3), size: coder.codeNumber(place?.size ?? 0, FIELD.directory, 4) };
  });
}

/** Reads the list of cities. Each stays packed until somebody gets near. @param {Uint8Array} file */
export function openCities(file) {
  if (CITIES_MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a city file');
  let position = CITIES_MAGIC.length + 2;
  const headerSize = file[position - 2] + file[position - 1] * 256;
  const places = codePlaces(createNumberCoder(file.subarray(position, (position += headerSize)))).map((place) => {
    const start = position;
    position += place.size;
    return { ...place, start };
  });
  if (position !== file.length) throw new Error('City file is damaged: its length is wrong');
  /** @type {Map<number, City>} */
  const unpacked = new Map();
  return {
    places,
    /** Cities that reach into a square. The same city is always the same object. @param {number} centreX @param {number} centreZ @param {number} halfSize @returns {City[]} */
    findCities: (centreX, centreZ, halfSize) => places.flatMap(({ x, z, radius, start, size }, number) => {
      if (Math.max(Math.abs(x - centreX), Math.abs(z - centreZ)) > halfSize + radius) return [];
      let city = unpacked.get(number);
      if (!city) unpacked.set(number, (city = codeCity(createNumberCoder(file.subarray(start, start + size)))));
      return [city];
    }),
  };
}
