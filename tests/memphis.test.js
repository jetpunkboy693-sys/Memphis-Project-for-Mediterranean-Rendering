// Memphis tests: the real terrain.bin that the game ships. Run with: npm test
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { CHUNK, DETAIL_LEVELS } from '../script/config.js';
import { buildChunkShape, loadTerrain, TILE_QUADS } from '../script/proceduralGenerator.js';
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
  // Read from the survey, away from buildings, then made bolder as in traceHeightmap.js: the desert grows, the valley does not.
  // The engine adds bumps and crags, hence the slack.
  const places = {
    'fields by Giza': [-8000, -13000, 17.7, 4],
    Memphis: [0, 0, 19.7, 5], // the lowest survey height nearby; the rest is houses
    Saqqara: [-4400, -2900, 59, 8], // 45.8 m in the survey
    'desert in the west': [-12000, 500, 131.7, 10], // 88.6 m in the survey
  };
  for (const [name, [x, z, height, slack]] of Object.entries(places)) {
    await terrain.prepare(x, z, 10);
    const found = terrain.sampler.sampleHeight(x, z);
    assert.ok(Math.abs(found - height) < slack, `${name} is at ${found.toFixed(1)} m instead of about ${height} m`);
  }
});

test('both branches of the Nile run through the whole area in one piece', async () => {
  await terrain.prepare(0, -6000, 12000);
  const shapes = terrain.findShapes(0, -6000, 12000);
  assert.equal(shapes.length, 2);
  for (const { parts } of shapes) {
    assert.ok(parts.length > 150);
    assert.ok(parts[0].isStart && parts.at(-1)?.isEnd);
    parts.slice(1).forEach((part, i) => {
      const [end, start] = [/** @type {any} */ (parts[i].stations.at(-1)), part.stations[0]];
      for (const name of /** @type {const} */ (['x', 'z', 'y', 'width', 'rightX', 'rightZ'])) assert.ok(Math.abs(end[name] - start[name]) < 1e-9, name);
      // The texture may shift by less than a texture pixel where a new region starts.
      const shift = Math.abs(end.along - start.along) % 16;
      assert.ok(Math.min(shift, 16 - shift) < 0.05, `texture jumps by ${shift} m`);
    });
  }
});

test('Memphis lies between the two branches, and today\'s river bed is dry land', async () => {
  await terrain.prepare(0, 0, 6000);
  const crossings = terrain.findShapes(0, 0, 6000).map(({ parts }) => {
    const stations = parts.flatMap((part) => part.stations);
    return stations.reduce((best, station) => (Math.abs(station.z) < Math.abs(best.z) ? station : best)).x;
  }).sort((a, b) => a - b);
  assert.ok(crossings[0] < -800 && crossings[1] > 800, `the branches pass Memphis at x = ${crossings.map(Math.round)}`);
  // The middle of today's river, where the survey has water at 14 to 14.5 m.
  for (const [x, z] of [[4114, 0], [3397, -3000], [3041, -5500]]) {
    const found = terrain.sampler.sampleHeight(x, z);
    assert.ok(found > 17, `today's river still leaves a hole at ${x}, ${z}: ${found.toFixed(1)} m`);
  }
});

test('two workers that load different places agree on their shared border', async () => {
  const other = await loadTerrain(file);
  await buildChunkShape(other, 3, -4); // give it a different history
  for (const [x, z] of [[-2, -3], [-3, -2]]) { // where the western branch crosses, and on the plateau edge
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
