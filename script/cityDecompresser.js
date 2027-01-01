// City decompresser: unpacks cities.bin, which says where every city has which streets, and which of its blocks are procedural or special.
// Nothing else is stored: cityLayout.js works out the plots, lights and planters from that and a seed, and buildings.js the houses. So a city takes about a hundred bytes.
// The format is described in References/cityInfo.md. The matching compresser is tools/compileCities.js; both use the functions called code....
import { createNumberCoder } from './bitPacker.js';
import { codeList, FIELD } from './terrainDecompresser.js';

export const CITIES_MAGIC = [0x4d, 0x50, 0x43, 0x34]; // "MPC4"
export const CITY_STEP = 0.25; // metres; how exactly lengths and heights are stored
export const TURNS = 256; // steps in a full turn

/** What a block of a grid can hold. procedural: houses that follow from the seed. garden: a public one. From `special` on: the same houses around a special building from buildings.bin. From `tower` on: an office tower from there, on a square of its own. */
export const BLOCK = { empty: 0, procedural: 1, garden: 2, special: 8, tower: 64 };

/** Straight streets with blocks between them. x, z: its middle in the city's own metres. plan: one BLOCK number each, row by row from the north. @typedef {{ x: number, z: number, columns: number, rows: number, plan: number[] }} Grid */
/** A winding street: the handles of quadratic Bezier curves. Houses stand along it. @typedef {{ handles: { x: number, z: number }[] }} Bend */
/** Something that grows in a place: an ellipse at x, z with half its width and depth, metres between two plants, their size, and what grows there. where: 0 = on land, 1 = along the shore of a pond, 2 = in the water. @typedef {{ x: number, z: number, halfX: number, halfZ: number, every: number, size: number, where: number, plants: number[] }} Grove */
/** A pond: an ellipse. @typedef {{ x: number, z: number, halfX: number, halfZ: number, deep: number }} Pond */
/** Plants in a row, at exact places: how many, how far apart, and whether the same stands at -x too. @typedef {{ x: number, z: number, up: number, id: number, size: number, count: number, stepX: number, stepZ: number, isPair: boolean }} Tree */
/** A building from landmarks.bin that stands by itself. number: which one. area: the level ground around it, in its own metres: x0, x1, z0, z1. isPaved: people walk on paving there; without it, the land itself shows. clear: rectangles where nothing grows.
 * @typedef {{ number: number, x: number, z: number, turn: number, area: number[], isPaved: boolean, ponds: Pond[], groves: Grove[], clear: number[][], trees: Tree[] }} Site */
/** house: -1 = none at all, 0 = houses of all kinds, or 1 + the number of the only one. dock: where there is water on the right of winding streets: metres from their middle to where jetties end, or 0. x, z: its middle. y: height of its streets. turn: in radians. road, sidewalk: metres wide. trees, shrubs: 16-bit numbers of plants, see PLANTS in config.js.
 * @typedef {{ x: number, z: number, y: number, turn: number, road: number, sidewalk: number, seed: number, trees: number[], shrubs: number[], grids: Grid[], bends: Bend[], sites: Site[], house: number, dock: number }} City */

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
    return { handles: codeList(coder, bend?.handles, (handle, i) => {
      atX += codeNumber((handle?.x ?? 0) - atX, i ? FIELD.x : FIELD.firstX);
      atZ += codeNumber((handle?.z ?? 0) - atZ, i ? FIELD.z : FIELD.firstZ);
      return { x: atX, z: atZ };
    }) };
  });
  const sites = codeList(coder, city?.sites, (site) => {
    const few = (/** @type {number[] | undefined} */ list, /** @type {number} */ count) => Array.from({ length: count }, (_, i) => whole(Math.round(list?.[i] ?? 0)));
    const [number, siteX, siteZ] = few(site && [site.number, site.x, site.z], 3);
    const siteTurn = (whole(Math.round(((site?.turn ?? 0) / (Math.PI * 2)) * TURNS)) / TURNS) * Math.PI * 2;
    return {
      number, x: siteX, z: siteZ, turn: siteTurn, area: few(site?.area, 4), isPaved: whole(Number(site?.isPaved ?? false)) === 1,
      ponds: codeList(coder, site?.ponds, (pond) => {
        const [pondX, pondZ, halfX, halfZ] = few(pond && [pond.x, pond.z, pond.halfX, pond.halfZ], 4);
        return { x: pondX, z: pondZ, halfX, halfZ, deep: length(pond?.deep) };
      }),
      groves: codeList(coder, site?.groves, (grove) => {
        const [groveX, groveZ, halfX, halfZ, where] = few(grove && [grove.x, grove.z, grove.halfX, grove.halfZ, grove.where], 5);
        return { x: groveX, z: groveZ, halfX, halfZ, where, every: length(grove?.every), size: length(grove?.size), plants: plants(grove?.plants) };
      }),
      clear: codeList(coder, site?.clear, (area) => few(area, 4)),
      trees: codeList(coder, site?.trees, (tree) => ({
        x: length(tree?.x), z: length(tree?.z), up: length(tree?.up), id: codeNumber(tree?.id ?? 0, FIELD.texture), size: codeNumber(Math.round((tree?.size ?? 0) * 20), FIELD.plain, 1) / 20,
        count: whole(tree?.count), stepX: length(tree?.stepX), stepZ: length(tree?.stepZ), isPair: whole(Number(tree?.isPair ?? false)) === 1,
      })),
    };
  });
  const [house, dock] = [whole(city?.house), whole(city?.dock)];
  return { x, z, y, turn, road, sidewalk, seed, trees, shrubs, grids, bends, sites, house, dock };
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
