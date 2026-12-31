// Memphis tests: the real terrain.bin that the game ships. Run with: npm test
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { CHUNK, DETAIL_LEVELS, PLANTS, SHORE } from '../script/config.js';
import { PLANT_NUMBERS } from '../script/flora.js';
import { aboveWater, buildChunkShape, isSheet, loadTerrain, TILE_QUADS } from '../script/proceduralGenerator.js';
import { joinSources, packTerrain, readSource } from '../tools/compilePoints.js';

const terrainDir = new URL('../assets/terrain/', import.meta.url);
const file = new Uint8Array(await readFile(new URL('terrain.bin', terrainDir)));
const terrain = await loadTerrain(file);

test('terrain.bin is up to date with its source files', async () => {
  const names = (await readdir(new URL('source/', terrainDir))).filter((name) => name.endsWith('.json')).sort();
  const sources = await Promise.all(names.map((name) => readSource(new URL(`source/${name}`, terrainDir))));
  assert.deepEqual(await packTerrain(joinSources(sources)), file, 'run: npm run points');
});

test('known places have the right heights', async () => {
  // Read from the survey, away from buildings, then made bolder as in traceHeightmap.js (the desert grows,
  // the valley does not) and twice as big, like the whole world.
  // The engine adds bumps and crags, hence the slack.
  const places = {
    'fields by Giza': [-16000, -26000, 35.4, 8],
    Memphis: [0, 0, 39.4, 10], // the lowest survey height nearby; the rest is houses
    Saqqara: [-8800, -5800, 118, 16], // 45.8 m in the survey
    'desert in the west': [-24000, 1000, 263.4, 20], // 88.6 m in the survey
  };
  // Dunes lie on top of the measured land, so leave them out here.
  const source = await readSource(new URL('source/memphisGiza.json', terrainDir));
  for (const look of Object.values(source.looks)) look.dunes = 0;
  const bare = await loadTerrain(await packTerrain(joinSources([source])));
  for (const [name, [x, z, height, slack]] of Object.entries(places)) {
    await bare.prepare(x, z, 10);
    const found = bare.sampler.sampleHeight(x, z);
    assert.ok(Math.abs(found - height) < slack, `${name} is at ${found.toFixed(1)} m instead of about ${height} m`);
  }
});

test('the Nile runs through the whole area in one piece, and there is no western branch', async () => {
  await terrain.prepare(8000, 8000, 45000);
  const shapes = terrain.findShapes(8000, 8000, 45000);
  assert.equal(shapes.length, 1);
  const [{ parts }] = shapes;
  assert.ok(isSheet(shapes[0]) && parts[0].isStart && parts.at(-1)?.isEnd);
  parts.slice(1).forEach((part, i) => {
    const [end, start] = [/** @type {any} */ (parts[i].stations.at(-1)), part.stations[0]];
    for (const name of /** @type {const} */ (['x', 'z', 'y', 'width', 'rightX', 'rightZ'])) assert.ok(Math.abs(end[name] - start[name]) < 1e-9, name);
    assert.ok(start.y <= end.y + 1e-9, 'water never runs uphill');
  });
  await terrain.prepare(-2300, 0, 100);
  assert.ok(terrain.sampler.sampleHeight(-2300, 0) > 34, 'the western branch still leaves a hole');
});

test('the river has a bed under it, dry banks and islands', async () => {
  const { tiles, parts } = await buildChunkShape(terrain, 3, -7); // around one of the islands
  assert.ok(parts.length && parts.every(({ isWater }) => isWater));
  const above = tiles.flatMap(({ wet }) => (wet ? [...wet].map(aboveWater) : [SHORE.dry]));
  assert.ok(Math.min(...above) < -4, `the deepest spot is ${Math.min(...above)} m`);
  assert.ok(above.some((metres) => metres > 1 && metres < 3.5));
  assert.ok(tiles.every(({ inside }) => !inside), 'water must not push the ground away');
});

test('plants are the same every time, keep to their places and get rarer away from the river', async () => {
  const grow = async (/** @type {number} */ x, /** @type {number} */ z) => {
    const { plants } = await buildChunkShape(terrain, x, z);
    assert.ok(plants);
    return plants;
  };
  const river = await grow(4, 0);
  assert.deepEqual(await grow(4, 0), river);
  const count = (/** @type {{ list: Float32Array }} */ { list }) => list.length / PLANT_NUMBERS;
  const desert = await grow(-10, 2);
  assert.ok(count(river) > 2000 && count(desert) > 5 && count(desert) < count(river) / 8, `${count(river)} by the river, ${count(desert)} in the desert`);
  const kinds = new Set(river.list.filter((_, i) => i % PLANT_NUMBERS === 3));
  assert.ok(kinds.size >= 9, `only ${kinds.size} kinds`);
  assert.equal(river.starts.at(-1), count(river));
  for (let i = 0; i < 300; i++) {
    const [x, , z, kind] = river.list.subarray(i * PLANT_NUMBERS);
    for (let n = i + 1; n < 300; n++) {
      const [otherX, , otherZ, other] = river.list.subarray(n * PLANT_NUMBERS);
      assert.ok(Math.hypot(x - otherX, z - otherZ) >= PLANTS[kind].room + PLANTS[other].room - 0.01);
    }
  }
});

test('two workers that load different places agree on their shared border', async () => {
  const other = await loadTerrain(file);
  await buildChunkShape(other, 3, -4); // give it a different history
  for (const [x, z] of [[3, 0], [-5, -3]]) { // on the river bank, and on the plateau edge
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
