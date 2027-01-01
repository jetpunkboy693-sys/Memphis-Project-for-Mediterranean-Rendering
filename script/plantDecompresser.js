// Plant decompresser: unpacks plants.bin, which says where plants grow. The file is one long list of lines and shapes on the land, and what is
// planted along or inside each one. Single plants are not in it: flora.js works them out. The format is described in References/plantInfo.md.
// The matching compresser is tools/compilePlants.js. Both use the functions here that are called code..., as with terrain.bin.
import { createNumberCoder } from './bitPacker.js';
import { gridKey } from './shorthands.js';
import { BIOME_GRID, codeList, codeSteps, FIELD, REGION_SIZE } from './terrainDecompresser.js';

export const PLANTS_MAGIC = [0x4d, 0x50, 0x50, 0x31]; // "MPP1"
export const PER_HECTARE = 1e-4; // plants are counted per 100 x 100 m

/** What grows together. order: 0 = wild, 1 = in straight rows. clumps: 0 = even, 1 = in thick clumps with gaps between them.
 * plants: the 16-bit number of a plant (see PLANTS in config.js), and how many of it there are per hectare. @typedef {{ order: number, clumps: number, plants: [number, number][] }} Planting */
/** isArea: the plants fill it; otherwise they follow the line, over `width` metres. rings: lists of handles, as for biomes.
 * @typedef {{ planting: number, isArea: boolean, width: number, rings: { x: number, z: number }[][] }} PlantLine */
/** @typedef {{ planting: number, isArea: boolean, width: number, rings: { xs: number[], zs: number[] }[] }} PlantEntry as stored: in steps of BIOME_GRID / 2 */
/** @typedef {{ plantings: Planting[], places: { x: number, z: number, size: number }[] }} PlantHeader */

export const PLANT_GRID = BIOME_GRID / 2; // metres
const SHARE = 20; // steps in which order and clumps are stored

/** @typedef {import('./bitPacker.js').NumberCoder} NumberCoder */

/** @param {NumberCoder} coder @param {PlantHeader} [header] @returns {PlantHeader} */
export function codePlantHeader(coder, header) {
  const { codeNumber } = coder;
  let [x, z] = [0, 0];
  return {
    plantings: codeList(coder, header?.plantings, (planting) => ({
      order: codeNumber(Math.round((planting?.order ?? 0) * SHARE), FIELD.plain) / SHARE,
      clumps: codeNumber(Math.round((planting?.clumps ?? 0) * SHARE), FIELD.plain) / SHARE,
      plants: codeList(coder, planting?.plants, (plant) => [codeNumber(plant?.[0] ?? 0, FIELD.texture), codeNumber(plant?.[1] ?? 0, FIELD.size)]),
    })),
    places: codeList(coder, header?.places, (place) => {
      x += codeNumber((place?.x ?? 0) - x, FIELD.directory, 1);
      z += codeNumber((place?.z ?? 0) - z, FIELD.directory, 2);
      return { x, z, size: codeNumber(place?.size ?? 0, FIELD.directory, 3) };
    }),
  };
}

/** @param {NumberCoder} coder @param {PlantEntry[]} [entries] @returns {PlantEntry[]} */
export function codePlantLines(coder, entries) {
  const { codeNumber } = coder;
  let [planting, x, z] = [0, 0, 0];
  return codeList(coder, entries, (entry) => {
    planting += codeNumber((entry?.planting ?? 0) - planting, FIELD.biome);
    const isArea = codeNumber(Number(entry?.isArea ?? false), FIELD.head, planting) === 1;
    const width = isArea ? 0 : codeNumber(entry?.width ?? 0, FIELD.width, planting);
    const rings = codeList(coder, entry?.rings, (ring) => {
      const size = codeNumber(ring?.xs.length ?? 0, FIELD.ringSize, planting);
      const xs = [x + codeNumber((ring?.xs[0] ?? 0) - x, FIELD.ringX)];
      const zs = [z + codeNumber((ring?.zs[0] ?? 0) - z, FIELD.ringZ)];
      codeSteps(coder, xs, zs, size, isArea, PLANT_GRID, ring);
      [x, z] = [xs[0], zs[0]];
      return { xs, zs };
    });
    return { planting, isArea, width, rings };
  });
}

/** A line near the place asked for. Only spots inside its own region (west, north, east, south) count: the region beside it has its own copy.
 * @typedef {PlantLine & { mix: Planting, region: number[] }} FoundPlanting */

const MOST_REGIONS = 16; // kept unpacked

/** Reads the header of plants.bin. Regions stay packed until they are asked for. @param {Uint8Array} file */
export function openPlants(file) {
  if (PLANTS_MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a plant file');
  let position = PLANTS_MAGIC.length + 2;
  const headerSize = file[position - 2] + file[position - 1] * 256;
  const { plantings, places } = codePlantHeader(createNumberCoder(file.subarray(position, (position += headerSize))));
  const directory = new Map(places.map(({ x, z, size }) => {
    const start = position;
    position += size;
    return [gridKey(x, z), { start, size }];
  }));
  if (position !== file.length) throw new Error('Plant file is damaged: its length is wrong');

  /** @type {Map<string, FoundPlanting[]>} */
  const unpacked = new Map();
  /** @param {number} x @param {number} z */
  function readRegion(x, z) {
    const key = gridKey(x, z);
    const known = unpacked.get(key);
    if (known) return known;
    const place = directory.get(key);
    const [west, north] = [x * REGION_SIZE, z * REGION_SIZE];
    const lines = place ? codePlantLines(createNumberCoder(file.subarray(place.start, place.start + place.size))).map(({ rings, ...line }) => ({
      ...line,
      rings: rings.map(({ xs, zs }) => xs.map((step, i) => ({ x: west + step * PLANT_GRID, z: north + zs[i] * PLANT_GRID }))),
      mix: plantings[line.planting],
      region: [west, north, west + REGION_SIZE, north + REGION_SIZE],
    })) : [];
    if (unpacked.size >= MOST_REGIONS) unpacked.delete(/** @type {string} */ (unpacked.keys().next().value));
    unpacked.set(key, lines);
    return lines;
  }

  return {
    plantings,
    /** Everything planted that can touch a square. @param {number} centreX @param {number} centreZ @param {number} halfSize @returns {FoundPlanting[]} */
    findPlantings(centreX, centreZ, halfSize) {
      const found = [];
      const toRegion = (/** @type {number} */ value) => Math.floor(value / REGION_SIZE);
      for (let z = toRegion(centreZ - halfSize); z <= toRegion(centreZ + halfSize); z++) {
        for (let x = toRegion(centreX - halfSize); x <= toRegion(centreX + halfSize); x++) {
          found.push(...readRegion(x, z).filter(({ rings, width }) => rings.some((ring) => {
            const reach = halfSize + width / 2;
            let [west, east, north, south] = [Infinity, -Infinity, Infinity, -Infinity];
            for (const spot of ring) {
              [west, east] = [Math.min(west, spot.x), Math.max(east, spot.x)];
              [north, south] = [Math.min(north, spot.z), Math.max(south, spot.z)];
            }
            return west <= centreX + reach && east >= centreX - reach && north <= centreZ + reach && south >= centreZ - reach;
          })));
        }
      }
      return found;
    },
  };
}
