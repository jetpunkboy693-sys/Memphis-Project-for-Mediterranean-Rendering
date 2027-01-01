// Building compresser: packs all files in assets/buildings/source/ into assets/buildings/buildings.bin. Run with: npm run buildings.
// The format is described in buildingInfo.md, in the References folder beside this project.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { BUILDINGS_MAGIC, codeCatalog } from '../script/buildingDecompresser.js';
import { STYLES } from '../script/buildings.js';
import { CRAFTS } from '../script/crafts.js';
import { MERLONS } from '../script/egyptian.js';
import { GROUND_SHAPES, UPPER_SHAPES } from '../script/housePlan.js';
import { STORES } from '../script/names.js';
import { TOWER_SHAPES } from '../script/towers.js';

export const buildingDir = new URL('../assets/buildings/', import.meta.url);

/** How the windows of a tower look; see PATTERN.facade in cityMaterial.js. */
const FACADES = ['windows', 'strips', 'bands'];

/** The number of a name in a list. @param {string[]} names @param {string} name @param {string} owner */
function numberOf(names, name, owner) {
  const number = names.indexOf(name);
  if (number < 0) throw new Error(`${owner}: "${name}" is not one of ${names.join(', ')}`);
  return number;
}

/** @param {any} source @param {string} style @returns {import('../script/buildingDecompresser.js').Kind} */
function readKind({ name, weight, ground, upper, merlon, shop = false, beams = false, columns = false, flats = false, store, craft, ...rest }, style) {
  return {
    ...rest, weight, shop, beams, columns, flats, store: store ? numberOf([...STORES], store, name) + 1 : 0, craft: craft ? numberOf(CRAFTS.map((other) => other.name), craft, name) + 1 : 0, style: numberOf(STYLES.map((other) => other.name), style, name), merlon: numberOf(MERLONS, merlon, name),
    ground: ground.map((/** @type {string} */ shape) => numberOf(GROUND_SHAPES.map((other) => other.name), shape, name)),
    upper: upper.map((/** @type {string} */ shape) => numberOf(UPPER_SHAPES.map((other) => other.name), shape, name)),
  };
}

/** Everything in assets/buildings/source/, with the names, which are not packed. */
export async function readBuildingSources() {
  const folder = new URL('source/', buildingDir);
  const files = (await readdir(folder)).filter((name) => name.endsWith('.json')).sort();
  const sources = await Promise.all(files.map(async (name) => JSON.parse(await readFile(new URL(name, folder), 'utf8'))));
  const specials = sources.flatMap(({ style, specials }) => specials.map((/** @type {any} */ special) => ({ name: special.name, style, special })));
  const towers = sources.flatMap(({ towers: own = [] }) => own);
  return {
    /** @type {import('../script/buildingDecompresser.js').Catalog} */
    catalog: {
      kinds: sources.flatMap(({ style, kinds }) => kinds.map((/** @type {any} */ kind) => readKind(kind, style))),
      specials: specials.map(({ style, special: { seed, cells, ...kind } }) => ({ seed, cells, kind: readKind(kind, style) })),
      towers: towers.map(({ shape, facade, ...tower }) => ({ ...tower, shape: numberOf(TOWER_SHAPES.map((other) => other.name), shape, tower.name), facade: numberOf(FACADES, facade, tower.name) })),
    },
    kindNames: sources.flatMap(({ kinds }) => kinds.map((/** @type {any} */ { name }) => /** @type {string} */ (name))),
    towerNames: towers.map(({ name }) => /** @type {string} */ (name)),
    specialNames: specials.map(({ name }) => /** @type {string} */ (name)),
  };
}

/** @param {import('../script/buildingDecompresser.js').Catalog} catalog */
export function packBuildings(catalog) {
  const coder = createNumberCoder();
  codeCatalog(coder, catalog);
  return new Uint8Array(Buffer.concat([Uint8Array.from(BUILDINGS_MAGIC), coder.finish()]));
}

if (import.meta.filename === process.argv[1]) {
  const { catalog } = await readBuildingSources();
  const packed = packBuildings(catalog);
  await writeFile(new URL('buildings.bin', buildingDir), packed);
  console.log(`${catalog.kinds.length} kinds and ${catalog.specials.length} special buildings and ${catalog.towers.length} towers -> buildings.bin: ${packed.length} bytes`);
}
