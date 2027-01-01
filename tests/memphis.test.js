// Memphis tests: the real terrain.bin that the game ships. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { BIOMES, CHUNK, DETAIL_LEVELS, PLANTS, SHORE } from '../script/config.js';
import { PLANT_NUMBERS } from '../script/flora.js';
import { openPlants } from '../script/plantDecompresser.js';
import { aboveWater, buildChunkShape, grassLeft, isSheet, loadTerrain, metresGreen, readTileGround, TILE_QUADS, TILE_SIZE } from '../script/proceduralGenerator.js';
import { packPlants, plantDir, readPlantSources } from '../tools/compilePlants.js';
import { packTerrain, readAllSources } from '../tools/compilePoints.js';

const terrainDir = new URL('../assets/terrain/', import.meta.url);
const file = new Uint8Array(await readFile(new URL('terrain.bin', terrainDir)));
const terrain = await loadTerrain(file);

test('terrain.bin is up to date with its source files', async () => {
  assert.deepEqual(await packTerrain((await readAllSources()).terrain), file, 'run: npm run points');
});

test('known places have the right heights', async () => {
  // Read from the survey, away from buildings, then reshaped as DESERT in traceHeightmap.js says (the desert grows,
  // the valley does not).
  // The engine adds bumps and crags, hence the slack.
  const places = {
    'fields by Giza': [-8000, -13000, 17.7, 4],
    Memphis: [0, 0, 19.7, 5], // the lowest survey height nearby; the rest is houses
    Saqqara: [-4400, -2900, 68, 8], // 45.8 m in the survey
    'desert in the west': [-12000, 500, 117.3, 10], // 88.6 m in the survey
  };
  // Dunes lie on top of the measured land, so leave them out here.
  const bare = await loadTerrain(file, BIOMES.map((biome) => ({ ...biome, dunes: 0 })));
  for (const [name, [x, z, height, slack]] of Object.entries(places)) {
    await bare.prepare(x, z, 10);
    const found = bare.sampler.sampleHeight(x, z);
    assert.ok(Math.abs(found - height) < slack, `${name} is at ${found.toFixed(1)} m instead of about ${height} m`);
  }
});

test('the Nile of the New Kingdom runs on both sides of Memphis, and today\'s bed is land again', async () => {
  const waterAt = async (/** @type {number} */ x, /** @type {number} */ z) => {
    await terrain.prepare(x, z, 200);
    const sheet = terrain.findShapes(x, z, 50).filter(isSheet);
    return { land: terrain.sampler.sampleHeight(x, z), sheets: sheet.length };
  };
  // The middle of both branches, as on the published maps.
  for (const [x, z] of [[1157, 123], [1493, -1377], [500, -4377], [-1150, 123], [-490, -2877], [-5471, -8235]]) {
    const { land, sheets } = await waterAt(x, z);
    assert.ok(sheets > 0 && land < 14, `no river at ${x}, ${z}: the land is ${land.toFixed(1)} m high`);
  }
  for (const [x, z] of [[4050, -500], [4200, 4000], [3050, -6500], [0, 0]]) {
    const { land } = await waterAt(x, z);
    assert.ok(land > 16.5 && land < 26, `today's river still leaves a hole at ${x}, ${z}: ${land.toFixed(1)} m`);
  }
});

test('the river has a bed under it, and dry banks', async () => {
  const { tiles, parts } = await buildChunkShape(terrain, 1, 0); // where it passes Memphis
  assert.ok(parts.length && parts.every(({ isWater }) => isWater));
  const above = tiles.flatMap(({ wet }) => (wet ? [...wet].map(aboveWater) : [SHORE.dry]));
  assert.ok(Math.min(...above) < -4, `the deepest spot is ${Math.min(...above)} m`);
  assert.ok(above.some((metres) => metres > 1 && metres < 3.5));
  assert.ok(tiles.every(({ inside }) => !inside), 'water must not push the ground away');
});

const plantFile = openPlants(new Uint8Array(await readFile(new URL('plants.bin', plantDir))));
/** The plants of a chunk as lists of numbers. @param {number} x @param {number} z */
async function grow(x, z) {
  const { plants, tiles } = await buildChunkShape(terrain, x, z, true, plantFile);
  assert.ok(plants);
  return { plants, tiles, all: Array.from({ length: plants.list.length / PLANT_NUMBERS }, (_, i) => plants.list.subarray(i * PLANT_NUMBERS, (i + 1) * PLANT_NUMBERS)) };
}

test('plants.bin is up to date with its drawing', async () => {
  const { plantings, lines } = await readPlantSources();
  assert.deepEqual(packPlants(plantings, lines), new Uint8Array(await readFile(new URL('plants.bin', plantDir))), 'run: npm run plants');
  assert.equal(new Set(PLANTS.map(({ id }) => id)).size, PLANTS.length, 'every plant has its own number');
  assert.ok(PLANTS.every(({ id }) => id >= 0x1000 && id < 0x10000));
  assert.throws(() => openPlants(new Uint8Array([1, 2, 3, 4, 5])), /Not a plant/);
});

test('plants are the same every time, keep apart, and crowd on the banks of the Nile', async () => {
  const river = await grow(0, -2); // both branches pass here
  assert.deepEqual((await grow(0, -2)).plants, river.plants);
  const desert = await grow(-5, 1);
  assert.ok(river.all.length > 1500 && desert.all.length < river.all.length / 8, `${river.all.length} by the river, ${desert.all.length} in the desert`);
  assert.ok(new Set(river.all.map((plant) => plant[3])).size >= 8);
  assert.equal(river.plants.starts.at(-1), river.all.length);
  river.all.slice(0, 300).forEach(([x, , z, kind], i) => {
    for (const [otherX, , otherZ, other] of river.all.slice(i + 1, 300)) assert.ok(Math.hypot(x - otherX, z - otherZ) >= PLANTS[kind].room + PLANTS[other].room - 0.01);
  });
  // How thickly trees stand right on the bank, and in the fields behind it.
  const trees = river.all.filter(([, , , kind]) => PLANTS[kind].solid);
  const heights = trees.map(([x, y, z]) => {
    const [column, row] = [x, z].map((value) => Math.min(CHUNK.tilesPerSide - 1, Math.floor((value + CHUNK.size / 2) / TILE_SIZE)));
    const { wet } = river.tiles[row * CHUNK.tilesPerSide + column];
    return wet ? y : Infinity;
  });
  assert.ok(heights.filter(Number.isFinite).length > trees.length * 0.5, 'most trees stand near the water');
  console.log(`${river.all.length} plants in a chunk by the river, ${desert.all.length} in the desert`);
});

test('trees stop where the sand begins: only desert plants grow on it', async () => {
  const plantFile = openPlants(new Uint8Array(await readFile(new URL('plants.bin', plantDir))));
  let [onSand, inGreen] = [0, 0];
  for (const [chunkX, chunkZ] of [[-1, -1], [-2, -1]]) { // the fields and dunes of Saqqara, where the game starts
    const { plants, tiles } = await buildChunkShape(terrain, chunkX, chunkZ, true, plantFile);
    assert.ok(plants);
    for (let at = 0; at < plants.list.length; at += PLANT_NUMBERS) {
      /** @type {number[]} */
      const [x, z, kind] = [plants.list[at] + CHUNK.size / 2, plants.list[at + 2] + CHUNK.size / 2, plants.list[at + 3]];
      const [column, row] = [Math.floor(x / TILE_SIZE), Math.floor(z / TILE_SIZE)];
      /** @type {import('../script/proceduralGenerator.js').TileShape} */
      const tile = tiles[row * CHUNK.tilesPerSide + column];
      const { spot } = readTileGround(tile.positions, tile.finest, x - column * TILE_SIZE, z - row * TILE_SIZE);
      const green = tile.dry ? metresGreen(tile.dry[spot]) : tile.marks[spot * 4 + 3] ? Infinity : -Infinity;
      if (PLANTS[kind].onSand) onSand += Number(green < 0);
      else if (tile.wet?.[spot] && aboveWater(tile.wet[spot]) <= 7) continue; // right by the water they may stand anywhere
      else {
        assert.ok(green >= 50, `${PLANTS[kind].name} stands ${-green} m out in the sand`);
        inGreen++;
      }
    }
  }
  assert.ok(onSand > 10 && inGreen > 100, `${onSand} on sand, ${inGreen} in the green`);
});

test('a planting only grows where it is drawn, and joins over chunk and region borders', async () => {
  const id = /** @type {import('../script/config.js').Plant} */ (PLANTS.find(({ name }) => name === 'olive')).id;
  // An orchard in straight rows on the corner of four regions, which also lies in the middle of a chunk.
  const ring = [[-300, -300], [300, -300], [300, 300], [-300, 300]].map(([x, z]) => ({ x, z }));
  const orchard = openPlants(packPlants([{ order: 1, clumps: 0, plants: [[id, 100]] }], [{ planting: 0, isArea: true, width: 0, rings: [ring] }]));
  const flat = await loadTerrain(await packTerrain({ curves: [{ points: [{ x: 0, z: 0, y: 40 }] }], styles: [], shapes: [] }), [{ name: 'plain', color: [1, 1, 1], grass: 1 }]); // trees need green land
  const { plants } = await buildChunkShape(flat, 0, 0, true, orchard);
  assert.ok(plants);
  const spots = Array.from({ length: plants.list.length / PLANT_NUMBERS }, (_, i) => [plants.list[i * PLANT_NUMBERS], plants.list[i * PLANT_NUMBERS + 2]]);
  const rounded = (/** @type {number[]} */ [x, z]) => Math.hypot(x, z) < 330; // the curve cuts the corners
  assert.ok(spots.every(rounded) && spots.length > 1000, `${spots.length} trees`);
  assert.ok(spots.every(([x, z]) => Math.abs((x / 10 + 1000.5) % 1) < 1e-3 || Math.abs(((x / 10 + 1000.5) % 1) - 1) < 1e-3 && z), 'in rows');
  assert.equal(new Set(spots.map(String)).size, spots.length, 'no tree grows twice');
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) assert.ok(spots.filter(([x, z]) => x * sx > 0 && z * sz > 0).length > 200, 'all four regions have their share');
});

test('grass is gone at the border', () => {
  assert.ok(grassLeft(0) === 1 && grassLeft(128) < 0.01 && grassLeft(255) === 0);
});

test('towns in the survey leave no little deserts in the fields', async () => {
  for (const [x, z] of [[2207, -692], [-136, 4684], [2064, 7628], [1750, -5364], [2200, -7412]]) {
    await terrain.prepare(x, z, 300);
    const { greens } = terrain.sampler.sampleGrid({ side: 9, spacing: 64, startX: x - 256, startZ: z - 256 }, true);
    assert.ok(greens.every((metres) => metres > 0), `desert in the fields at ${x}, ${z}`);
  }
});

test('two workers that load different places agree on their shared border', async () => {
  const other = await loadTerrain(file);
  await buildChunkShape(other, 3, -4); // give it a different history
  for (const [x, z] of [[1, 0], [-3, -2]]) { // on the river bank, and on the plateau edge
    const west = (await buildChunkShape(terrain, x, z)).tiles;
    const east = (await buildChunkShape(other, x + 1, z)).tiles;
    for (let tile = 0; tile < CHUNK.tilesPerSide; tile++) {
      const left = west[tile * CHUNK.tilesPerSide + CHUNK.tilesPerSide - 1];
      const right = east[tile * CHUNK.tilesPerSide];
      // Tiles can have grids of different detail; compare the spots that both have.
      const [leftStep, rightStep] = [left, right].map(({ finest }) => DETAIL_LEVELS[finest].stride);
      const [leftSide, rightSide] = [leftStep, rightStep].map((step) => TILE_QUADS / step + 1);
      for (let row = 0; row <= TILE_QUADS; row += Math.max(leftStep, rightStep)) {
        const a = left.positions[((row / leftStep) * leftSide + leftSide - 1) * 3 + 1];
        const b = right.positions[(row / rightStep) * rightSide * 3 + 1];
        assert.ok(Number.isFinite(a));
        assert.equal(a, b);
      }
    }
  }
});
