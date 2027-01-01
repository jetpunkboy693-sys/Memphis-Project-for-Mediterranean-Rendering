// City compresser: packs assets/cities/source/ into assets/cities/cities.bin. Run with: npm run cities.
// cities.json has the grids and everything else, and streets.svg the winding streets, which are drawn by hand: one layer per city, in its own metres.
// The format is described in cityInfo.md, in the References folder beside this project.
import { readFile, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { BLOCK, CITIES_MAGIC, codeCity, codePlaces } from '../script/cityDecompresser.js';
import { layOutCity } from '../script/cityLayout.js';
import { PLANTS } from '../script/config.js';
import { loadTerrain } from '../script/proceduralGenerator.js';
import { readBuildingSources } from './compileBuildings.js';
import { readDrawing } from './drawing.js';

/** @typedef {import('../script/cityDecompresser.js').City} City */

export const cityDir = new URL('../assets/cities/', import.meta.url);
const HANDLES = 40; // metres between the handles of a street that was drawn by hand

const findPlants = (/** @type {string[]} */ names = []) => names.map((name) => {
  const plant = PLANTS.find((other) => other.name === name);
  if (!plant) throw new Error(`cities.json: there is no plant called ${name}`);
  return plant.id;
});

/** @param {string} letter @param {Record<string, string>} specials letters, and the names of their buildings @param {string[]} names of all special buildings */
function readBlock(letter, specials, names) {
  if (letter === '.') return BLOCK.empty;
  if (letter === '*') return BLOCK.procedural;
  if (letter === 'g') return BLOCK.garden;
  const number = names.indexOf(specials?.[letter]);
  if (number < 0) throw new Error(`cities.json: "${letter}" is no kind of block. List it under "specials", with the name of a special building`);
  return BLOCK.special + number;
}

/** @param {{ cities: any[] }} source @param {string} streets the drawing @param {string[]} specialNames @param {(x: number, z: number) => Promise<number>} measureLand height of the land at a place @returns {Promise<City[]>} */
export const readCities = ({ cities }, streets, specialNames, measureLand) => {
  const drawn = readDrawing(streets, HANDLES);
  return Promise.all(cities.map(async ({ name, x, z, height, turn = 0, seed = 0, road, sidewalk, trees, shrubs, grids = [], specials }) => ({
    x: Math.round(x), z: Math.round(z), y: height ?? await measureLand(x, z), turn: (turn / 180) * Math.PI, seed, road, sidewalk, trees: findPlants(trees), shrubs: findPlants(shrubs),
    grids: grids.map((/** @type {{ x: number, z: number, plan: string[] }} */ { x: gridX, z: gridZ, plan }) => {
      const columns = plan[0].length;
      if (plan.some((row) => row.length !== columns)) throw new Error(`${name}: every row of a plan must be equally long`);
      return { x: gridX, z: gridZ, columns, rows: plan.length, plan: plan.flatMap((row) => [...row].map((letter) => readBlock(letter, specials, specialNames))) };
    }),
    bends: drawn.filter(({ layer }) => layer === name).flatMap(({ rings }) => rings.map(({ points }) => ({ handles: points.map((spot) => ({ x: Math.round(spot.x), z: Math.round(spot.z) })) }))),
  })));
};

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
  const [source, streets, { specialNames }, terrainFile] = await Promise.all([
    readFile(new URL('source/cities.json', cityDir), 'utf8'), readFile(new URL('source/streets.svg', cityDir), 'utf8'), readBuildingSources(), readFile(new URL('../assets/terrain/terrain.bin', import.meta.url)),
  ]);
  const terrain = await loadTerrain(new Uint8Array(terrainFile));
  return readCities(JSON.parse(source), streets, specialNames, async (x, z) => {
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
