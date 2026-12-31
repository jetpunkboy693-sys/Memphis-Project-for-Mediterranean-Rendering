// Plant compresser: packs assets/plants/source/ into assets/plants/plants.bin. Run with: npm run plants.
// plants.svg says where things grow: every layer is one planting, areas are filled and lines are followed over the width of their stroke.
// plantings.json says what grows in each. The format is described in plantInfo.md, in the References folder beside this project.
import { readFile, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { PLANTS } from '../script/config.js';
import { codePlantHeader, codePlantLines, PLANT_GRID, PLANTS_MAGIC } from '../script/plantDecompresser.js';
import { gridKey } from '../script/shorthands.js';
import { BIOME_MARGIN, REGION_SIZE } from '../script/terrainDecompresser.js';
import { cutArea } from './compilePoints.js';
import { readDrawing } from './drawing.js';

/** @typedef {{ x: number, z: number }} Spot */
/** @typedef {import('../script/plantDecompresser.js').PlantLine} PlantLine */
/** @typedef {import('../script/plantDecompresser.js').Planting} Planting */

export const plantDir = new URL('../assets/plants/', import.meta.url);

/** The parts of a line that touch a square, each with one handle more at both ends, so that it bends the same way. @param {Spot[]} line @param {number} west @param {number} north @param {number} size */
function cutPath(line, west, north, size) {
  const isIn = line.map(({ x, z }) => x >= west && z >= north && x <= west + size && z <= north + size);
  const kept = line.map((_, i) => isIn[i] || isIn[i - 1] || isIn[i + 1]);
  /** @type {Spot[][]} */
  const parts = [];
  line.forEach((spot, i) => {
    if (!kept[i]) return;
    if (!kept[i - 1]) parts.push([]);
    parts[parts.length - 1].push(spot);
  });
  return parts;
}

/** @param {Planting[]} plantings @param {PlantLine[]} lines @returns {Uint8Array} */
export function packPlants(plantings, lines) {
  /** @type {Map<string, { x: number, z: number, lines: PlantLine[] }>} */
  const regions = new Map();
  for (const line of lines) {
    const spots = line.rings.flat();
    const span = (/** @type {'x' | 'z'} */ axis) => [
      Math.min(...spots.map((spot) => spot[axis])) - line.width / 2, Math.max(...spots.map((spot) => spot[axis])) + line.width / 2].map((value) => Math.floor(value / REGION_SIZE));
    const [[west, east], [north, south]] = [span('x'), span('z')];
    for (let z = north; z <= south; z++) for (let x = west; x <= east; x++) {
      /** @type {[number, number, number]} */
      const square = [x * REGION_SIZE - BIOME_MARGIN, z * REGION_SIZE - BIOME_MARGIN, REGION_SIZE + BIOME_MARGIN * 2];
      const rings = line.isArea ? line.rings.map((ring) => cutArea(ring, ...square)).filter((ring) => ring.length > 2) : line.rings.flatMap((ring) => cutPath(ring, ...square));
      if (!rings.length) continue;
      const key = gridKey(x, z);
      const region = regions.get(key) ?? { x, z, lines: [] };
      regions.set(key, region);
      region.lines.push({ ...line, rings });
    }
  }
  const sorted = [...regions.values()].sort((a, b) => a.z - b.z || a.x - b.x);
  const bodies = sorted.map(({ x, z, lines: own }) => {
    const coder = createNumberCoder();
    // Alike beside alike, and then from north to south: the differences stay small.
    const order = [...own].sort((a, b) => a.planting - b.planting || a.rings[0][0].z - b.rings[0][0].z);
    codePlantLines(coder, order.map(({ rings, ...line }) => ({
      ...line,
      rings: rings.map((ring) => ({ xs: ring.map((spot) => Math.round((spot.x - x * REGION_SIZE) / PLANT_GRID)), zs: ring.map((spot) => Math.round((spot.z - z * REGION_SIZE) / PLANT_GRID)) })),
    })));
    return coder.finish();
  });
  const coder = createNumberCoder();
  codePlantHeader(coder, { plantings, places: sorted.map(({ x, z }, i) => ({ x, z, size: bodies[i].length })) });
  const header = coder.finish();
  return new Uint8Array(Buffer.concat([Uint8Array.from([...PLANTS_MAGIC, header.length % 256, header.length >> 8]), header, ...bodies]));
}

/** @param {string} svg @param {Record<string, any>} mixes as in plantings.json */
export function readPlantings(svg, mixes) {
  const names = Object.keys(mixes).filter((name) => name !== 'note');
  /** @type {Planting[]} */
  const plantings = names.map((name) => ({
    order: mixes[name].order,
    clumps: mixes[name].clumps,
    plants: Object.entries(mixes[name].plants).flatMap(([plant, count]) => {
      const found = PLANTS.find((other) => other.name === plant);
      if (!found) throw new Error(`plantings.json: there is no plant called ${plant}`);
      return [/** @type {[number, number]} */ ([found.id, Math.max(1, Math.round(count))])];
    }),
  }));
  const lines = readDrawing(svg).map(({ layer, rings, width }) => {
    const planting = names.indexOf(layer);
    if (planting < 0) throw new Error(`plants.svg has a layer called "${layer}", but plantings.json has no such planting`);
    const isArea = rings.every(({ closed }) => closed) && !width;
    return { planting, isArea, width: isArea ? 0 : Math.round(width), rings: rings.map(({ points, closed }) => (closed && !isArea ? [...points, points[0]] : points)) };
  });
  return { plantings, lines };
}

/** Everything in assets/plants/source/. */
export async function readPlantSources() {
  const [svg, mixes] = await Promise.all(['source/plants.svg', 'source/plantings.json'].map((name) => readFile(new URL(name, plantDir), 'utf8')));
  return readPlantings(svg, JSON.parse(mixes));
}

if (import.meta.filename === process.argv[1]) {
  const { plantings, lines } = await readPlantSources();
  const packed = packPlants(plantings, lines);
  await writeFile(new URL('plants.bin', plantDir), packed);
  const handles = lines.reduce((sum, { rings }) => sum + rings.reduce((all, ring) => all + ring.length, 0), 0);
  console.log(`${plantings.length} plantings, ${lines.length} lines and areas, ${handles} handles -> plants.bin: ${packed.length} bytes`);
}
