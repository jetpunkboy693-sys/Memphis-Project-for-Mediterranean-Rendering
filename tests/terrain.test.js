// Terrain tests: packing, curves, chunk borders. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { DETAIL_LEVELS, TERRAIN } from '../script/config.js';
import { buildChunkShape, buildTileIndex, readTileHeight, TILE_QUADS } from '../script/terrain/chunkShape.js';
import { buildCurves, sampleLink } from '../script/terrain/curveNetwork.js';
import { packTerrain, unpackTerrain } from '../script/terrain/pointCodec.js';
import { loadTerrain } from '../script/terrain/terrainData.js';
import { createTerrainSampler } from '../script/terrain/terrainSampler.js';

const file = new Uint8Array(await readFile(new URL('../assets/terrain/prototypeArea.mpt', import.meta.url)));
const terrain = await loadTerrain(file);
const { sampler } = terrain;

const makePoint = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y, /** @type {number[]} */ links, color = [10, 20, 30]) =>
  ({ x, z, y, links, color, roughness: 0.2 });

test('packing keeps positions, links and grouped attributes', async () => {
  const source = [
    makePoint(-900000, 1200000, -12.25, [1]),
    makePoint(5, 7, 3.5, [0, 2], [200, 0, 0]),
    makePoint(300, -40, 250, [1, 3], [12, 22, 28]), // close enough to share the first group
    makePoint(0, 0, 0, [2]),
  ];
  const { points: result } = await unpackTerrain(await packTerrain({ points: source, styles: [], shapes: [] }));
  assert.equal(new Set(result.map((point) => point.color.join())).size, 2);
  for (const point of source) {
    const match = result.find((entry) => entry.x === point.x && entry.z === point.z);
    assert.ok(match);
    assert.equal(match.y, point.y);
    assert.deepEqual(match.links.map((i) => result[i].x), point.links.map((i) => source[i].x));
  }
});

test('damaged files are refused', async () => {
  await assert.rejects(unpackTerrain(new Uint8Array([1, 2, 3, 4, 5])), /Not a terrain/);
});

test('averaged curves pass through their points without kinks', () => {
  const chain = [[0, 0, 0], [100, 40, 10], [200, -60, 5], [330, 0, 40]].map(([x, z, y], i, all) =>
    makePoint(x, z, y, [i - 1, i + 1].filter((n) => n >= 0 && n < all.length)));
  assert.deepEqual(sampleLink(chain, 1, 2, 0), [100, 40, 10]);
  assert.deepEqual(sampleLink(chain, 1, 2, 1), [200, -60, 5]);
  const step = 1e-5;
  for (let axis = 0; axis < 3; axis++) {
    const before = (sampleLink(chain, 0, 1, 1)[axis] - sampleLink(chain, 0, 1, 1 - step)[axis]) / step;
    const after = (sampleLink(chain, 1, 2, step)[axis] - sampleLink(chain, 1, 2, 0)[axis]) / step;
    assert.ok(Math.abs(before - after) < 0.05, `kink on axis ${axis}: ${before} vs ${after}`);
  }
});

test('ground has no sudden steps, even under a cliff', () => {
  let previous = sampler.sampleGround(-4000, 77).height;
  for (let x = -4000; x <= 4000; x += 0.5) {
    const { height } = sampler.sampleGround(x, 77);
    assert.ok(Number.isFinite(height) && Math.abs(height - previous) < 1.5, `step at x=${x}`);
    previous = height;
  }
});

test('neighbouring chunks and tiles meet exactly', () => {
  const west = buildChunkShape(terrain, 0, 0).tiles;
  const east = buildChunkShape(terrain, 1, 0).tiles;
  const side = TILE_QUADS + 1;
  for (const [left, right, shift] of /** @type {const} */ ([[west[3], east[0], 2048], [west[0], west[1], 0]])) {
    for (let row = 0; row < side; row++) {
      const a = (row * side + side - 1) * 3;
      const b = row * side * 3;
      assert.equal(left.positions[a], right.positions[b] + shift);
      for (const list of /** @type {const} */ (['positions', 'normals', 'colors'])) {
        for (let axis = list === 'positions' ? 1 : 0; axis < 3; axis++) assert.equal(left[list][a + axis], right[list][b + axis]);
      }
    }
  }
});

test('every mix of detail levels joins without gaps, overlaps or flipped triangles', () => {
  const side = TILE_QUADS + 1;
  const strides = DETAIL_LEVELS.map((level) => level.stride);
  for (const stride of strides) {
    const options = strides.filter((other) => other >= stride);
    for (const north of options) for (const south of options) for (const west of options) for (const east of options) {
      const index = buildTileIndex(stride, [north, south, west, east]);
      let area = 0;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((v) => [v % side, Math.floor(v / side)]);
        const triangle = (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1]);
        assert.ok(triangle > 0, `flat or flipped triangle at stride ${stride}, edges ${[north, south, west, east]}`);
        area += triangle / 2;
      }
      assert.equal(area, TILE_QUADS ** 2);
      // Border vertices used must be exactly the ones the neighbour uses.
      const used = new Set(index);
      for (let step = 0; step <= TILE_QUADS; step++) {
        assert.equal(used.has(step), step % north === 0);
        assert.equal(used.has(TILE_QUADS * side + step), step % south === 0);
        assert.equal(used.has(step * side), step % west === 0);
        assert.equal(used.has(step * side + TILE_QUADS), step % east === 0);
      }
    }
  }
});

test('ground far outside the drawn area is plain desert', () => {
  const far = sampler.sampleGround(4e6, -4e6);
  assert.ok(Math.abs(far.height - TERRAIN.base.height) <= TERRAIN.maxRoughHeight);
});

test('ground between two curves slopes evenly, with no rims or dips', () => {
  const line = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ first) =>
    [-1500, 0, 1500].map((z, i) => ({ ...makePoint(x, z, y, [i - 1, i + 1].filter((n) => n >= 0 && n < 3).map((n) => n + first)), roughness: 0 }));
  const slope = createTerrainSampler(buildCurves([...line(-400, 0, 0), ...line(400, 80, 3)]));
  let previous = -1;
  for (let x = -376; x <= 376; x += 16) {
    const { height } = slope.sampleGround(x, 40);
    assert.ok(height > previous, `dips at x=${x}`);
    assert.ok(Math.abs(height - (x + 400) * 0.1) < 4, `uneven at x=${x}: ${height}`);
    previous = height;
  }
});

test('camera ground height matches the drawn triangles', () => {
  const [{ positions }] = buildChunkShape(terrain, 0, 0).tiles;
  const at = (/** @type {number} */ column, /** @type {number} */ row) => positions[(row * (TILE_QUADS + 1) + column) * 3 + 1];
  const close = (/** @type {number} */ a, /** @type {number} */ b) => assert.ok(Math.abs(a - b) < 1e-3, `${a} vs ${b}`);
  close(readTileHeight(positions, 0, 0), at(0, 0));
  close(readTileHeight(positions, 512, 512), at(64, 64));
  close(readTileHeight(positions, 84, 164), (at(11, 20) + at(10, 21)) / 2); // middle of the shared edge
  close(readTileHeight(positions, 86, 166), at(10, 21) * 0.25 + at(11, 20) * 0.25 + at(11, 21) * 0.5);
});
