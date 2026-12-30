// Terrain tests: packing, curves, chunk borders. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CHUNK, DETAIL_LEVELS, TERRAIN } from '../script/config.js';
import { buildChunkShape, getChunkIndex, readShapeHeight } from '../script/terrain/chunkShape.js';
import { buildCurves, sampleLink } from '../script/terrain/curveNetwork.js';
import { packPoints, unpackPoints } from '../script/terrain/pointCodec.js';
import { createTerrainSampler } from '../script/terrain/terrainSampler.js';

const file = new Uint8Array(await readFile(new URL('../assets/terrain/prototypeArea.mpt', import.meta.url)));
const points = await unpackPoints(file);
const sampler = createTerrainSampler(buildCurves(points));

const makePoint = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y, /** @type {number[]} */ links, color = [10, 20, 30]) =>
  ({ x, z, y, links, color, roughness: 0.2 });

test('packing keeps positions, links and grouped attributes', async () => {
  const source = [
    makePoint(-900000, 1200000, -12.25, [1]),
    makePoint(5, 7, 3.5, [0, 2], [200, 0, 0]),
    makePoint(300, -40, 250, [1, 3], [12, 22, 28]), // close enough to share the first group
    makePoint(0, 0, 0, [2]),
  ];
  const result = await unpackPoints(await packPoints(source));
  assert.equal(new Set(result.map((point) => point.color.join())).size, 2);
  for (const point of source) {
    const match = result.find((entry) => entry.x === point.x && entry.z === point.z);
    assert.ok(match);
    assert.equal(match.y, point.y);
    assert.deepEqual(match.links.map((i) => result[i].x), point.links.map((i) => source[i].x));
  }
});

test('damaged files are refused', async () => {
  await assert.rejects(unpackPoints(new Uint8Array([1, 2, 3, 4, 5])), /Not a terrain/);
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

test('ground has no sudden steps', () => {
  let previous = sampler.sampleGround(-1280, 77).height;
  for (let x = -1280; x <= 1280; x += 0.25) {
    const { height } = sampler.sampleGround(x, 77);
    assert.ok(Number.isFinite(height) && Math.abs(height - previous) < 0.75, `step at x=${x}`);
    previous = height;
  }
});

test('neighbouring chunks meet exactly', () => {
  for (const { spacing } of DETAIL_LEVELS) {
    const west = buildChunkShape(sampler, 1, 0, spacing);
    const east = buildChunkShape(sampler, 2, 0, spacing);
    const side = CHUNK.size / spacing + 1;
    for (let row = 0; row < side; row++) {
      for (const list of /** @type {const} */ (['positions', 'normals', 'colors'])) {
        const first = list === 'positions' ? 1 : 0; // local x differs, height must not
        for (let axis = first; axis < 3; axis++) {
          assert.equal(west[list][(row * side + side - 1) * 3 + axis], east[list][row * side * 3 + axis]);
        }
      }
    }
  }
});

test('skirts are deep enough to hide gaps between detail levels', () => {
  let worst = 0;
  const coarse = DETAIL_LEVELS[2].spacing;
  for (let edge = -3; edge <= 2; edge++) {
    const line = edge * CHUNK.size + CHUNK.size / 2;
    for (const sample of [(/** @type {number} */ s) => sampler.sampleGround(line, s).height, (/** @type {number} */ s) => sampler.sampleGround(s, line).height]) {
      for (let along = -1280; along < 1280; along += 8) {
        const start = Math.floor(along / coarse) * coarse;
        const t = (along - start) / coarse;
        worst = Math.max(worst, Math.abs(sample(along) - (sample(start) * (1 - t) + sample(start + coarse) * t)));
      }
    }
  }
  assert.ok(worst < CHUNK.skirtDepth, `gap of ${worst.toFixed(1)} m`);
});

test('all triangles face up or outwards, and tiles cover the whole chunk', () => {
  const { spacing } = DETAIL_LEVELS[2];
  const { positions } = buildChunkShape(sampler, 0, 0, spacing);
  const { index, ranges } = getChunkIndex(spacing);
  assert.equal(ranges.reduce((sum, range) => sum + range.count, 0), index.length);
  const corner = (/** @type {number} */ i) => positions.subarray(index[i] * 3, index[i] * 3 + 3);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const up = u[2] * v[0] - u[0] * v[2];
    const outwards = (u[1] * v[2] - u[2] * v[1]) * (a[0] + b[0] + c[0]) + (u[0] * v[1] - u[1] * v[0]) * (a[2] + b[2] + c[2]);
    assert.ok(up > 0 || (up === 0 && outwards > 0), `triangle ${i / 3} faces the wrong way`);
  }
});

test('ground far outside the drawn area is plain desert', () => {
  const far = sampler.sampleGround(4e6, -4e6);
  assert.ok(Math.abs(far.height - TERRAIN.base.height) <= TERRAIN.maxRoughHeight);
});

test('ground between two curves slopes evenly, with no rims or dips', () => {
  const line = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ first) =>
    [-1500, 0, 1500].map((z, i) => ({ ...makePoint(x, z, y, [i - 1, i + 1].filter((n) => n >= 0 && n < 3).map((n) => n + first)), roughness: 0 }));
  const slope = createTerrainSampler(buildCurves([...line(-100, 0, 0), ...line(100, 80, 3)]));
  let previous = -1;
  for (let x = -92; x <= 92; x += 4) {
    const { height } = slope.sampleGround(x, 40);
    assert.ok(height > previous, `dips at x=${x}`);
    assert.ok(Math.abs(height - (x + 100) * 0.4) < 4, `uneven at x=${x}: ${height}`);
    previous = height;
  }
});

test('camera ground height matches the drawn vertices', () => {
  const { spacing } = DETAIL_LEVELS[1];
  const { positions } = buildChunkShape(sampler, 1, 0, spacing);
  for (const vertex of [0, 40, 500, 1000]) {
    const height = readShapeHeight(positions, spacing, positions[vertex * 3], positions[vertex * 3 + 2]);
    assert.ok(Math.abs(height - positions[vertex * 3 + 1]) < 1e-3);
  }
});
