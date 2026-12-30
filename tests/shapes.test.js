// Shape tests: packing, parts that join, and ground that meets the rim. Run with: npm test
import assert from 'node:assert/strict';
import test from 'node:test';
import { CHUNK, DETAIL_LEVELS, SHAPE, TEXTURE_NAMES } from '../script/config.js';
import { buildChunkShape, buildPartIndex, buildPartShape, findOwner, loadTerrain, readPartHeight, readTileHeight, TILE_SIZE } from '../script/proceduralGenerator.js';
import { openTerrain } from '../script/terrainDecompresser.js';
import { joinSources, packTerrain, readSource } from '../tools/compilePoints.js';

const terrain = await loadTerrain(await packTerrain(joinSources([await readSource(new URL('./prototypeArea.json', import.meta.url))])));
await terrain.prepare(0, 0, 6000);
const allShapes = terrain.findShapes(0, 0, 6000);
const makePoint = (/** @type {number} */ x, /** @type {number} */ z) => ({ x, z, y: 4.25, width: 1.2, depth: 0.85 });
const style = { edges: [[-9.5, 0], [0, -2.4], [9.5, 0.3]], textures: [1, 0], color: [120, 90, 60], roughness: 0.2, shoulder: 12, blend: 40 };

test('packing keeps shapes and styles', async () => {
  const shapes = [{ style: 0, closed: true, points: [makePoint(0, 0), makePoint(90, -400000), makePoint(-300, 80)] }];
  const packed = await openTerrain(await packTerrain({ curves: [], styles: [style], shapes }));
  const [{ x, z }] = packed.regions;
  const region = await packed.readRegion(x, z);
  assert.ok(region);
  const round = (/** @type {unknown} */ value) => JSON.parse(JSON.stringify(value, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
  assert.deepEqual(round(region.shapes.map(({ style: number, closed, points }) => ({ style: number, closed, points }))), shapes);
  assert.deepEqual(round(packed.styles), [style]);
});

test('badly drawn styles are refused', async () => {
  const pack = (/** @type {object} */ change) => packTerrain({ curves: [], styles: [{ ...style, ...change }], shapes: [] });
  await assert.rejects(pack({ textures: [0] }), /one texture/);
  await assert.rejects(pack({ edges: [[0, 0], [-1, 0], [5, 0]] }), /left to right/);
});

test('every part joins the next one exactly, even across chunks', () => {
  let chunkCrossings = 0;
  for (const shape of allShapes) {
    const rowSize = shape.style.textures.length * 2 * 3;
    const built = shape.parts.map((part) => {
      const owner = findOwner(part);
      return { ...owner, ...buildPartShape(shape, part, owner.chunkX, owner.chunkZ) };
    });
    built.slice(1).forEach((next, i) => {
      const part = built[i];
      if (part.chunkX !== next.chunkX || part.chunkZ !== next.chunkZ) chunkCrossings++;
      const last = part.positions.subarray(-rowSize);
      for (let at = 0; at < rowSize; at++) {
        const shift = [part.chunkX - next.chunkX, 0, part.chunkZ - next.chunkZ][at % 3] * CHUNK.size;
        assert.equal(last[at] + shift, next.positions[at]);
      }
    });
  }
  assert.ok(chunkCrossings >= 4, 'the test area should have shapes that cross chunks');
});

test('each part is drawn by exactly one chunk', () => {
  const total = allShapes.reduce((sum, shape) => sum + shape.parts.length, 0);
  let drawn = 0;
  for (let z = -3; z <= 3; z++) for (let x = -1; x <= 1; x++) {
    drawn += allShapes.flatMap((shape) => shape.parts).filter((part) => {
      const owner = findOwner(part);
      return owner.chunkX === x && owner.chunkZ === z;
    }).length;
  }
  assert.equal(drawn, total);
  assert.ok(allShapes.every(({ style: { textures } }) => textures.every((texture) => texture < TEXTURE_NAMES.length)));
});

test('shape triangles face up and keep the shared end stations at every detail level', () => {
  const shape = allShapes[0];
  const { positions, strips } = buildPartShape(shape, shape.parts[10], 0, 0);
  for (const { stride } of DETAIL_LEVELS) {
    const index = buildPartIndex(strips, stride);
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((v) => positions.subarray(v * 3, v * 3 + 3));
      assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0);
    }
    const used = new Set(index);
    for (let v = 0; v < strips * 2; v++) {
      assert.ok(used.has(v) && used.has(SHAPE.partSteps * strips * 2 + v));
    }
  }
});

test('ground meets every shape at its rim', async () => {
  const { tiles, parts } = await buildChunkShape(terrain, 0, 0);
  const half = CHUNK.size / 2;
  let checked = 0;
  let worst = 0;
  for (const { positions, strips } of parts) {
    for (let station = 0; station <= SHAPE.partSteps; station += 4) {
      for (const vertex of [0, strips * 2 - 1]) { // the two rims
        const [x, y, z] = positions.subarray((station * strips * 2 + vertex) * 3);
        if (Math.max(Math.abs(x), Math.abs(z)) >= half) continue;
        const column = Math.floor((x + half) / TILE_SIZE);
        const row = Math.floor((z + half) / TILE_SIZE);
        const tile = tiles[row * CHUNK.tilesPerSide + column];
        const ground = readTileHeight(tile.positions, x + half - column * TILE_SIZE, z + half - row * TILE_SIZE);
        worst = Math.max(worst, Math.abs(ground - y));
        checked++;
      }
    }
  }
  assert.ok(checked > 200);
  assert.ok(worst < 1, `ground misses a rim by ${worst.toFixed(2)} m`);
});

test('standing on a shape gives its own height', () => {
  const positions = [0, 5, 0, 10, 7, 0, 0, 5, -10, 10, 7, -10];
  assert.equal(readPartHeight(positions, [0, 1, 3, 3, 2, 0], 5, -5), 6);
  assert.equal(readPartHeight(positions, [0, 1, 3, 3, 2, 0], 11, -5), null);
});

test('an overhang has land above land, a ceiling facing down, and a floor for each', () => {
  const shape = allShapes.find(({ style: { edges } }) => edges.some(([across], i) => i > 0 && across < edges[i - 1][0]));
  assert.ok(shape, 'the test valley should have an overhang');
  const middle = shape.parts[Math.floor(shape.parts.length / 2)];
  const { positions, normals, strips } = buildPartShape(shape, middle, 0, 0);
  const station = middle.stations[8];
  const index = buildPartIndex(strips, 1);
  const under = [station.x + station.rightX * 6, station.z + station.rightZ * 6]; // below the lip
  const top = readPartHeight(positions, index, under[0], under[1]);
  const cave = readPartHeight(positions, index, under[0], under[1], station.y + 1.7);
  assert.ok(top !== null && cave !== null);
  assert.ok(top - cave > 20, `roof at ${top}, floor at ${cave}`);
  // Lighting must agree with the triangles: every strip's slope points out of the side that is drawn.
  let ceilings = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((v) => positions.subarray(v * 3, v * 3 + 3));
    const u = [0, 1, 2].map((axis) => b[axis] - a[axis]);
    const v = [0, 1, 2].map((axis) => c[axis] - a[axis]);
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const normal = normals.subarray(index[i] * 3, index[i] * 3 + 3);
    assert.ok(face.reduce((sum, value, axis) => sum + value * normal[axis], 0) > 0);
    if (normal[1] < -0.1) ceilings++;
  }
  assert.ok(ceilings > 0);
});
