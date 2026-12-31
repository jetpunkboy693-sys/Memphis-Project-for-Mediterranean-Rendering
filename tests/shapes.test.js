// Shape tests: packing, parts that join, and ground that meets the rim. Run with: npm test
import assert from 'node:assert/strict';
import test from 'node:test';
import { CHUNK, DETAIL_LEVELS, SHAPE, SURFACES } from '../script/config.js';
import { buildChunkShape, buildPartIndex, buildPartShape, findOwner, loadTerrain, readPartGround, readTileGround, TILE_SIZE } from '../script/proceduralGenerator.js';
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
  assert.ok(allShapes.every(({ style: { textures } }) => textures.every((texture) => texture < SURFACES.length)));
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
        const ground = readTileGround(tile.positions, tile.finest, x + half - column * TILE_SIZE, z + half - row * TILE_SIZE).height;
        worst = Math.max(worst, Math.abs(ground - y));
        checked++;
      }
    }
  }
  assert.ok(checked > 200);
  assert.ok(worst < 1, `ground misses a rim by ${worst.toFixed(2)} m`);
});

test('shapes leave the ground beyond their reach alone', async () => {
  // Reaches that a 32-bit number cannot hold exactly, once squared, must not matter.
  const flat = { points: [{ x: 0, z: 0, y: 40, color: [100, 90, 70], roughness: 0.4 }] };
  const shape = { style: 0, closed: false, points: [makePoint(-300, -500), makePoint(-310, 40), makePoint(-290, 600)] };
  const widths = [1.05, 1.15, 1.3, 1.85];
  const plain = await buildChunkShape(await loadTerrain(await packTerrain({ curves: [flat], styles: [], shapes: [] })), 0, 0);
  for (const width of widths) {
    const shapes = [{ ...shape, points: shape.points.map((point) => ({ ...point, width })) }];
    const built = await buildChunkShape(await loadTerrain(await packTerrain({ curves: [flat], styles: [style], shapes })), 0, 0);
    const nearX = [0, 1]; // tile columns the shape can touch
    built.tiles.forEach(({ inside }, i) => {
      if (!nearX.includes(i % CHUNK.tilesPerSide)) assert.equal(inside, null, `tile ${i} at width ${width}`);
    });
    assert.ok(built.tiles.some(({ inside }) => inside));
  }
  assert.ok(plain.tiles.every(({ inside }) => inside === null));
});

test('standing on a shape gives its own height', () => {
  const positions = [0, 5, 0, 10, 7, 0, 0, 5, -10, 10, 7, -10];
  const ground = readPartGround(positions, [0, 1, 3, 3, 2, 0], 5, -5);
  assert.equal(ground?.height, 6);
  assert.ok(Math.abs(ground.slopeX - 0.2) < 1e-9 && Math.abs(ground.slopeZ) < 1e-9, 'and how steep it is');
  assert.equal(readPartGround(positions, [0, 1, 3, 3, 2, 0], 11, -5), null);
});
