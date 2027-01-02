// City compresser: packs assets/cities/source/ into assets/cities/cities.bin. Run with: npm run cities.
// cities.json has the grids and everything else, and streets.svg the winding streets, which are drawn by hand: one layer per city, in its own metres.
// The format is described in cityInfo.md, in the References folder beside this project.
import { readFile, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { BLOCK, CITIES_MAGIC, codeCity, codePlaces } from '../script/cityDecompresser.js';
import { layOutCity } from '../script/cityLayout.js';
import { CITY, PLANTS } from '../script/config.js';
import { loadTerrain } from '../script/proceduralGenerator.js';
import { readBuildingSources } from './compileBuildings.js';
import { LANDMARKS } from './compileLandmarks.js';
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
  if (letter === 'p') return BLOCK.play;
  const number = names.indexOf(specials?.[letter]);
  if (number < 0) throw new Error(`cities.json: "${letter}" is no kind of block. List it under "specials", with the name of a special building`);
  return BLOCK.special + number;
}

/** A landmark with the ground and the trees it brings along. @param {string} landmark */
function readLandmark(landmark) {
  const number = LANDMARKS.findIndex(({ name }) => name === landmark);
  if (number < 0) throw new Error(`cities.json: there is no landmark called ${landmark}`);
  const { area, trees = [], bodies } = LANDMARKS[number];
  return {
    number, area, isFull: bodies.length > 0 && bodies[0][1] - bodies[0][0] > area[1] - area[0] - 3.2,
    trees: trees.flatMap(({ at: [treeX, treeZ, up = 0.15], plant, size, rows = [], mirror = false }) => {
      // Every row but the first becomes a list of its own.
      const [[count, stepX = 0, stepZ = 0] = [1], [more, moreX = 0, moreZ = 0] = [1]] = rows;
      return Array.from({ length: more }, (_, i) => ({ x: treeX + i * moreX, z: treeZ + i * moreZ, up, id: findPlants([plant])[0], size, count, stepX, stepZ, isPair: mirror }));
    }),
  };
}

/** One that stands somewhere. @param {{ landmark: string, x?: number, z?: number, turn?: number }} site @returns {import('../script/cityDecompresser.js').Site} */
function readSite({ landmark, x = 0, z = 0, turn = 0 }) {
  const { number, area, trees } = readLandmark(landmark);
  return { number, x, z, turn: (turn / 180) * Math.PI, area, trees };
}

const ROW = CITY.grid.row * CITY.cell;
/** What can stand on any plot. @param {{ shares: number[], plots: Record<string, number>, play: Record<string, number> }} [mix] names, and how often each one comes @returns {import('../script/cityDecompresser.js').Mix} */
function readMix({ shares, plots, play } = { shares: [0, 0], plots: {}, play: {} }) {
  const read = (/** @type {Record<string, number>} */ list, /** @type {boolean} */ isOpen) => Object.entries(list).map(([name, weight]) => {
    const own = readLandmark(name);
    if (!isOpen && own.area[3] - own.area[2] > ROW) throw new Error(`cities.json: ${name} is too deep for a plot`);
    return { ...own, weight, isOpen };
  });
  return { shares, choices: [...read(plots, false), ...read(play, true)] };
}

/** Buildings side by side, with their fronts on one line: each takes as much room as its ground is wide. @param {{ x: number, z: number, apart?: number, landmarks: string[] }} row x, z: where its left end and that line are */
function lineUp({ x, z, apart = 0, landmarks }) {
  return landmarks.map((landmark) => {
    const { area: [x0, x1, , z1] } = LANDMARKS.find(({ name }) => name === landmark) ?? { area: [0, 0, 0, 0] };
    const site = readSite({ landmark, x: x - x0, z: z - z1 });
    x += x1 - x0 + apart;
    return site;
  });
}

/** @param {{ cities: any[] }} source @param {string} streets the drawing @param {string[]} specialNames @param {(x: number, z: number) => Promise<number>} measureLand height of the land at a place @returns {Promise<City[]>} */
export const readCities = ({ cities }, streets, specialNames, measureLand) => {
  const drawn = readDrawing(streets, HANDLES);
  return Promise.all(cities.map(async ({ name, x, z, height, turn = 0, seed = 0, road = 7, sidewalk = 3.5, trees, shrubs, grids = [], specials, sites = [], row, mix, streets: straight = [] }) => ({
    x: Math.round(x), z: Math.round(z), y: height ?? await measureLand(x, z), turn: (turn / 180) * Math.PI, seed, road, sidewalk, trees: findPlants(trees), shrubs: findPlants(shrubs),
    grids: grids.map((/** @type {{ x: number, z: number, plan: string[] }} */ { x: gridX, z: gridZ, plan }) => {
      const columns = plan[0].length;
      if (plan.some((row) => row.length !== columns)) throw new Error(`${name}: every row of a plan must be equally long`);
      return { x: gridX, z: gridZ, columns, rows: plan.length, plan: plan.flatMap((row) => [...row].map((letter) => readBlock(letter, specials, specialNames))) };
    }),
    bends: drawn.filter(({ layer }) => layer === name).flatMap(({ rings }) => rings.map(({ points }) => ({ isBare: false, handles: points.map((spot) => ({ x: Math.round(spot.x), z: Math.round(spot.z) })) }))).concat(straight.map((/** @type {number[][]} */ line) => ({ isBare: true, handles: line.map(([atX, atZ]) => ({ x: atX, z: atZ })) }))),
    sites: [...sites.map(readSite), ...(row ? lineUp(row) : [])], mix: readMix(mix),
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
