// City compresser: packs assets/cities/source/cities.json into assets/cities/cities.bin. Run with: npm run cities.
// The format is described in cityInfo.md, in the References folder beside this project.
import { readFile, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { CITIES_MAGIC, codeCity, codePlaces, PLOT } from '../script/cityDecompresser.js';
import { layOutCity } from '../script/cityLayout.js';
import { BUILDINGS, PLANTS } from '../script/config.js';
import { loadTerrain } from '../script/proceduralGenerator.js';

/** @typedef {import('../script/cityDecompresser.js').City} City */

export const cityDir = new URL('../assets/cities/', import.meta.url);

const findPlants = (/** @type {string[]} */ names = []) => names.map((name) => {
  const plant = PLANTS.find((other) => other.name === name);
  if (!plant) throw new Error(`cities.json: there is no plant called ${name}`);
  return plant.id;
});

/** @param {string} letter */
function readPlot(letter) {
  if (letter === '.') return PLOT.empty;
  if (letter === '*') return PLOT.any;
  const kind = letter.charCodeAt(0) - 97;
  if (!BUILDINGS[kind]) throw new Error(`cities.json: "${letter}" is no kind of house`);
  return PLOT.firstKind + kind;
}

/** @param {{ cities: any[] }} source @param {(x: number, z: number) => Promise<number>} measureLand height of the land at a place @returns {Promise<City[]>} */
export const readCities = ({ cities }, measureLand) => Promise.all(cities.map(async ({ name, x, z, height, turn = 0, seed = 0, lot, block, road, sidewalk, planters = 0, trees, shrubs, plan }) => {
  const columns = plan[0].length;
  if (plan.some((/** @type {string} */ row) => row.length !== columns)) throw new Error(`${name}: every row of the plan must be equally long`);
  return {
    x: Math.round(x), z: Math.round(z), y: height ?? await measureLand(x, z), turn: (turn / 180) * Math.PI, seed, lot, block, road, sidewalk, planters,
    trees: findPlants(trees), shrubs: findPlants(shrubs), columns, rows: plan.length, plots: plan.flatMap((/** @type {string} */ row) => [...row].map(readPlot)),
  };
}));

/** @param {City[]} cities @returns {Uint8Array} */
export function packCities(cities) {
  const bodies = cities.map((city) => {
    const coder = createNumberCoder();
    codeCity(coder, city);
    return coder.finish();
  });
  const coder = createNumberCoder();
  codePlaces(coder, cities.map((city, i) => ({ x: city.x, z: city.z, radius: Math.ceil(layOutCity(city).radius), size: bodies[i].length })));
  const header = coder.finish();
  return new Uint8Array(Buffer.concat([Uint8Array.from([...CITIES_MAGIC, header.length % 256, header.length >> 8]), header, ...bodies]));
}

/** Everything in assets/cities/source/. */
export async function readCitySources() {
  const [source, terrainFile] = await Promise.all([readFile(new URL('source/cities.json', cityDir), 'utf8'), readFile(new URL('../assets/terrain/terrain.bin', import.meta.url))]);
  const terrain = await loadTerrain(new Uint8Array(terrainFile));
  return readCities(JSON.parse(source), async (x, z) => {
    // The average around the middle, so that the city neither stands on a hill nor lies in a pit.
    await terrain.prepare(x, z, 200);
    const { heights } = terrain.sampler.sampleGrid({ side: 9, spacing: 40, startX: x - 160, startZ: z - 160 });
    return heights.reduce((sum, height) => sum + height, 0) / heights.length + 0.4;
  });
}

if (import.meta.filename === process.argv[1]) {
  const cities = await readCitySources();
  const packed = packCities(cities);
  await writeFile(new URL('cities.bin', cityDir), packed);
  const houses = cities.reduce((sum, city) => sum + layOutCity(city).lots.length, 0);
  console.log(`${cities.length} cities, ${houses} houses -> cities.bin: ${packed.length} bytes`);
}
