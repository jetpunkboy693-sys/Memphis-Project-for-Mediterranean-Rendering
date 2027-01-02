// City decompresser: unpacks cities.bin, which says where every city has which streets, and which of its blocks are procedural or special.
// Nothing else is stored: cityLayout.js works out the plots, lights and planters from that and a seed, and buildings.js the houses. So a city takes about a hundred bytes.
// The format is described in References/cityInfo.md. The matching compresser is tools/compileCities.js; both use the functions called code....
import { createNumberCoder } from './bitPacker.js';
import { codeList, FIELD } from './terrainDecompresser.js';

export const CITIES_MAGIC = [0x4d, 0x50, 0x43, 0x36]; // "MPC6"
export const CITY_STEP = 0.25; // metres; how exactly lengths and heights are stored
export const TURNS = 256; // steps in a full turn

/** What a block of a grid can hold. procedural: houses that follow from the seed. garden: a public one. play: courts, pools and markets, which follow from the seed too. From `special` on: the same houses around a special building from buildings.bin. */
export const BLOCK = { empty: 0, procedural: 1, garden: 2, play: 3, special: 8 };

/** Straight streets with blocks between them. x, z: its middle in the city's own metres. plan: one BLOCK number each, row by row from the north. @typedef {{ x: number, z: number, columns: number, rows: number, plan: number[] }} Grid */
/** A winding street: the handles of quadratic Bezier curves. isBare: no houses stand along it. @typedef {{ handles: { x: number, z: number }[], isBare: boolean }} Bend */
/** Plants in a row, at exact places: how many, how far apart, and whether the same stand at -x too. up: height of the soil. @typedef {{ x: number, z: number, up: number, id: number, size: number, count: number, stepX: number, stepZ: number, isPair: boolean }} Tree */
/** A building from landmarks.bin that stands by itself. number: which one. area: the level, paved ground around it, in its own metres: x0, x1, z0, z1. @typedef {{ number: number, x: number, z: number, turn: number, area: number[], trees: Tree[] }} Site */
/** A building that can stand on any plot. weight: how often, compared with the others. isOpen: it needs a play block. isFull: its walls reach from one side of its ground to the other. @typedef {{ number: number, weight: number, isOpen: boolean, isFull: boolean, area: number[], trees: Tree[] }} Choice */
/** What stands on the plots besides houses. shares: of the plots in grids and along winding streets that are none. @typedef {{ shares: number[], choices: Choice[] }} Mix */
/** x, z: its middle. y: height of its streets. turn: in radians. road, sidewalk: metres wide. trees, shrubs: 16-bit numbers of plants, see PLANTS in config.js.
 * @typedef {{ x: number, z: number, y: number, turn: number, road: number, sidewalk: number, seed: number, trees: number[], shrubs: number[], grids: Grid[], bends: Bend[], sites: Site[], mix: Mix }} City */

/** @param {import('./bitPacker.js').NumberCoder} coder @param {City} [city] @returns {City} */
export function codeCity(coder, city) {
  const { codeNumber } = coder;
  const length = (/** @type {number} */ value = 0) => codeNumber(Math.round(value / CITY_STEP), FIELD.width) * CITY_STEP;
  const whole = (/** @type {number} */ value = 0) => codeNumber(value, FIELD.plain);
  const [x, z] = [codeNumber(city?.x ?? 0, FIELD.startX), codeNumber(city?.z ?? 0, FIELD.startZ)];
  const y = length(city?.y);
  const turn = (whole(Math.round(((city?.turn ?? 0) / (Math.PI * 2)) * TURNS)) / TURNS) * Math.PI * 2;
  const [road, sidewalk] = [length(city?.road), length(city?.sidewalk)];
  const seed = whole(city?.seed);
  const plants = (/** @type {number[] | undefined} */ list) => codeList(coder, list, (id) => codeNumber(id ?? 0, FIELD.texture));
  const [trees, shrubs] = [plants(city?.trees), plants(city?.shrubs)];
  const grids = codeList(coder, city?.grids, (grid) => {
    const [gridX, gridZ] = [whole(grid?.x), whole(grid?.z)];
    const [columns, rows] = [whole(grid?.columns), whole(grid?.rows)];
    /** @type {number[]} */
    const plan = [];
    // Hints: the blocks to the left and above are often alike.
    for (let i = 0; i < columns * rows; i++) plan.push(codeNumber(grid?.plan[i] ?? 0, FIELD.head, i % columns ? plan[i - 1] : 0, plan[i - columns] ?? 0));
    return { x: gridX, z: gridZ, columns, rows, plan };
  });
  const bends = codeList(coder, city?.bends, (bend) => {
    let [atX, atZ] = [0, 0];
    return { isBare: whole(Number(bend?.isBare ?? false)) === 1, handles: codeList(coder, bend?.handles, (handle, i) => {
      atX += codeNumber((handle?.x ?? 0) - atX, i ? FIELD.x : FIELD.firstX);
      atZ += codeNumber((handle?.z ?? 0) - atZ, i ? FIELD.z : FIELD.firstZ);
      return { x: atX, z: atZ };
    }) };
  });
  const flag = (/** @type {boolean | undefined} */ value = false) => whole(Number(value)) === 1;
  /** Which building it is, and the ground and trees it brings along. @param {{ number: number, area: number[], trees: Tree[] }} [own] */
  const codeOwn = (own) => ({
    number: whole(own?.number), area: Array.from({ length: 4 }, (_, i) => length(own?.area[i])),
    trees: codeList(coder, own?.trees, (tree) => ({
      x: length(tree?.x), z: length(tree?.z), up: length(tree?.up), id: codeNumber(tree?.id ?? 0, FIELD.texture), size: codeNumber(Math.round((tree?.size ?? 0) * 20), FIELD.plain, 1) / 20,
      count: whole(tree?.count), stepX: length(tree?.stepX), stepZ: length(tree?.stepZ), isPair: flag(tree?.isPair),
    })),
  });
  const sites = codeList(coder, city?.sites, (site) => ({ ...codeOwn(site), x: length(site?.x), z: length(site?.z), turn: (whole(Math.round(((site?.turn ?? 0) / (Math.PI * 2)) * TURNS)) / TURNS) * Math.PI * 2 }));
  const shares = [0, 1].map((i) => whole(Math.round((city?.mix.shares[i] ?? 0) * 100)) / 100);
  const choices = codeList(coder, city?.mix.choices, (choice) => ({ ...codeOwn(choice), weight: whole(choice?.weight), isOpen: flag(choice?.isOpen), isFull: flag(choice?.isFull) }));
  return { x, z, y, turn, road, sidewalk, seed, trees, shrubs, grids, bends, sites, mix: { shares, choices } };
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
