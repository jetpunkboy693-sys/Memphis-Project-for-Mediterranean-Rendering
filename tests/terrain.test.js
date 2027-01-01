// Terrain tests: packing, curves, chunk borders. Run with: npm test
import assert from 'node:assert/strict';
import test from 'node:test';
import { cutRing, fillBiomes, createBiomeMap } from '../script/biomes.js';
import { BIOMES, DETAIL_LEVELS, TERRAIN } from '../script/config.js';
import { buildChunkShape, buildCurves, buildTileIndex, createTerrainSampler, loadTerrain, readTileGround, sampleLink, TILE_QUADS, TILE_SIZE } from '../script/proceduralGenerator.js';
import { linkTo, openTerrain, REGION_SIZE } from '../script/terrainDecompresser.js';
import { cutArea, joinSources, packTerrain, readBiomes, readSource } from '../tools/compilePoints.js';
import { readDrawing, writeDrawing } from '../tools/drawing.js';

// The hilly valley from Day 1. It lives on as a test area with every kind of shape in it.
const valley = joinSources([await readSource(new URL('./prototypeArea.json', import.meta.url))]);
const HILLS = [{ name: 'hills', color: [143, 115, 80], roughness: 0.3 }];
const terrain = await loadTerrain(await packTerrain(valley), HILLS);
const { sampler } = terrain;
await terrain.prepare(0, 0, 5000);

const makePoint = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y, /** @type {number[]} */ links, straight = false) => ({ x, z, y, links, straight });

/** Every region of a packed file, unpacked. @param {Uint8Array} file */
async function readAll(file) {
  const source = await openTerrain(file);
  return Promise.all(source.regions.map(async ({ x, z }) => {
    const region = await source.readRegion(x, z);
    assert.ok(region);
    return { x, z, ...region };
  }));
}

test('packing keeps positions, order and straight lines', async () => {
  const points = [makePoint(-900001, 1200000, -12.5, []), makePoint(-899900, 1200007, 3.5, []), makePoint(-899700, 1199960, 250, [])];
  const packed = await packTerrain({ curves: [{ points, straight: true }, { points: points.slice(0, 1) }], styles: [], shapes: [] });
  const [{ curves }] = await readAll(packed);
  const place = (/** @type {{ x: number, z: number, y: number }} */ { x, z, y }) => [x, z, y];
  assert.deepEqual(curves.map((curve) => curve.points.map(place)), [points.map(place), [place(points[0])]]);
  assert.deepEqual(curves[0].points.map((point) => point.links), [[1], [0, 2], [1]]);
  assert.deepEqual(curves.map((curve) => curve.points[0].straight), [true, false]);
});

/** A round lake of one biome, as handles. */
const makeRing = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ radius, count = 24) => Array.from({ length: count }, (_, i) =>
  ({ x: x + Math.cos((i / count) * Math.PI * 2) * radius, z: z + Math.sin((i / count) * Math.PI * 2) * radius }));

test('biomes come from their drawn outlines, whatever the height, and later ones lie on top', async () => {
  const [fields, cliff] = ['fields', 'cliff'].map((name) => BIOMES.findIndex((biome) => biome.name === name));
  const biomes = [{ biome: fields, rings: [makeRing(500, 500, 6000), makeRing(500, 500, 1500)] }, { biome: cliff, rings: [makeRing(-3000, 500, 700)] }];
  const curves = [{ points: [makePoint(0, 0, 900, [])] }];
  const land = await loadTerrain(await packTerrain({ curves, styles: [], shapes: [], biomes }));
  await land.prepare(0, 0, 8000);
  const { readBiome } = land.biomeMap;
  assert.equal(readBiome(500, 3500), fields, 'high up, and still fields');
  assert.equal(readBiome(500, 500), 0, 'a ring in a ring is a hole');
  assert.equal(readBiome(-3000, 500), cliff);
  assert.equal(readBiome(500, 7000), 0);
  // The areas lie in four regions. Where those meet, nothing may show.
  for (let angle = 0; angle < Math.PI * 2; angle += 0.05) {
    const at = (/** @type {number} */ radius) => readBiome(500 + Math.cos(angle) * radius, 500 + Math.sin(angle) * radius);
    assert.ok(at(5850) === fields && at(6050) === 0, `the outline is wrong at ${angle}`);
  }
  const { greens } = land.sampler.sampleGrid({ side: 2, spacing: 3000, startX: 500, startZ: 3500 }, true);
  assert.ok(greens[0] > 200 && greens[2] < 0);
});

test('an outline cut at a region border stays the same inside', () => {
  const ring = makeRing(0, 0, 3000);
  const cut = cutArea(ring, -512, -4000, 8000);
  const [whole, part] = [ring, cut].map((handles) => createBiomeMap((x, z) => fillBiomes([{ biome: 5, rings: [handles] }], x, z)));
  for (let z = -3200; z <= 3200; z += 160) for (let x = 0; x <= 3200; x += 160) assert.equal(part.readBiome(x, z), whole.readBiome(x, z), `${x}, ${z}`);
  let gaps = 0;
  let last = [NaN, NaN];
  cutRing(ring, (ax, az, bx, bz) => {
    if (Math.hypot(ax - last[0], az - last[1]) > 1e-6) gaps++;
    last = [bx, bz];
  });
  assert.equal(gaps, 0, 'the pieces of a ring join');
});

test('drawings survive a round trip, and Inkscape may change how they are written', () => {
  const ring = makeRing(100, -200, 400, 12).map(({ x, z }) => ({ x: Math.round(x) + 0, z: Math.round(z) + 0 }));
  const svg = writeDrawing('test', [{ name: 'fields', color: '#7f9653', shapes: [{ rings: [{ points: ring, closed: true }] }] }], [0, 0, 1, 1]);
  const [{ rings: [{ points, closed }] }] = readDrawing(svg);
  assert.ok(closed);
  assert.deepEqual(points, ring);
  assert.equal(readBiomes(svg)[0].biome, BIOMES.findIndex(({ name }) => name === 'fields'));
  const byHand = `<svg><g inkscape:label="fields" transform="translate(1000,0)"><path d="m 0,0 h 800 v 800 c -100,100 -700,100 -800,0 z"/></g>
    <g inkscape:label="river bank"><path style="stroke-width:30" d="M0 0L500 0"/></g></svg>`;
  const [area, line] = readDrawing(byHand);
  assert.ok(area.rings[0].closed && area.rings[0].points.every(({ x, z }) => x > 970 && x < 1830 && z > -30 && z < 920));
  assert.ok(!line.rings[0].closed && line.width === 30 && line.layer === 'river bank');
  assert.throws(() => readBiomes(byHand), /river bank/);
});

test('lines cut at region borders bend exactly like the whole line', async () => {
  const ring = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    return makePoint(Math.round(Math.cos(angle) * 6000) * 8, Math.round(Math.sin(angle) * 5000) * 8, i, []);
  });
  for (const closed of [true, false]) {
    const linked = ring.map((point, i) => ({ ...point, links: linkTo(i, ring.length, closed) }));
    const whole = buildCurves([{ points: linked, first: 0, last: closed ? 24 : 23 }]);
    const regions = await readAll(await packTerrain({ curves: [{ points: ring, closed, grid: 4 }], styles: [], shapes: [] }));
    assert.ok(regions.length > 8);
    const cut = regions.flatMap(({ curves }) => buildCurves(curves));
    const describe = (/** @type {typeof whole} */ pieces) => pieces.map((p) => [p.ax, p.az, p.ay, p.bx, p.bz, p.by].map((n) => n.toFixed(6)).join()).sort();
    assert.deepEqual(describe(cut), describe(whole));
    for (const { x, z, curves } of regions) {
      assert.ok(curves.every(({ points, first }) => Math.floor(points[first].x / REGION_SIZE) === x && Math.floor(points[first].z / REGION_SIZE) === z));
    }
  }
});

test('the ground does not depend on which place was built first', async () => {
  const fresh = await loadTerrain(await packTerrain(valley), HILLS);
  const [near] = (await buildChunkShape(fresh, 1, -1)).tiles;
  await buildChunkShape(terrain, -1, 1);
  const [again] = (await buildChunkShape(terrain, 1, -1)).tiles;
  assert.deepEqual(near.positions, again.positions);
});

test('damaged files are refused', async () => {
  await assert.rejects(openTerrain(new Uint8Array([1, 2, 3, 4, 5])), /Not a terrain/);
  const packed = await packTerrain(valley);
  await assert.rejects(openTerrain(packed.subarray(0, -3)), /damaged/);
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
  let previous = sampler.sampleHeight(-4000, 77);
  for (let x = -4000; x <= 4000; x += 0.5) {
    const height = sampler.sampleHeight(x, 77);
    assert.ok(Number.isFinite(height) && Math.abs(height - previous) < 1.5, `step at x=${x}`);
    previous = height;
  }
});

test('neighbouring chunks and tiles meet exactly', async () => {
  const west = (await buildChunkShape(terrain, 0, 0)).tiles;
  const east = (await buildChunkShape(terrain, 1, 0)).tiles;
  for (const [left, right, shift] of /** @type {const} */ ([[west[3], east[0], 2048], [west[0], west[1], 0]])) {
    // Tiles can have grids of different detail; compare the spots that both have.
    const [leftStep, rightStep] = [left, right].map(({ finest }) => DETAIL_LEVELS[finest].stride);
    const [leftSide, rightSide] = [leftStep, rightStep].map((step) => TILE_QUADS / step + 1);
    for (let row = 0; row <= TILE_QUADS; row += Math.max(leftStep, rightStep)) {
      const a = ((row / leftStep) * leftSide + leftSide - 1) * 3;
      const b = (row / rightStep) * rightSide * 3;
      assert.equal(left.positions[a], right.positions[b] + shift);
      for (const axis of [1, 2]) assert.equal(left.positions[a + axis], right.positions[b + axis]);
    }
  }
});

test('chunks built for the far view have the same corners as full ones', async () => {
  const last = DETAIL_LEVELS.length - 1;
  const { stride } = DETAIL_LEVELS[last];
  const full = (await buildChunkShape(terrain, 0, 0)).tiles;
  const far = (await buildChunkShape(terrain, 0, 0, false)).tiles;
  far.forEach((tile, i) => {
    assert.equal(tile.finest, last);
    const step = DETAIL_LEVELS[full[i].finest].stride;
    const [farSide, fullSide] = [TILE_QUADS / stride + 1, TILE_QUADS / step + 1];
    for (let spot = 0; spot < farSide ** 2; spot++) {
      const same = (Math.floor(spot / farSide) * fullSide + (spot % farSide)) * (stride / step);
      for (let axis = 0; axis < 3; axis++) {
        const [a, b] = [tile.positions[spot * 3 + axis], full[i].positions[same * 3 + axis]];
        assert.ok(Math.abs(a - b) < 1e-3, `${a} vs ${b}`);
      }
    }
  });
});

test('every mix of detail levels joins without gaps, overlaps or flipped triangles', async () => {
  const { tiles } = await buildChunkShape(terrain, 0, 0);
  for (const finest of [0, 1]) {
    const { positions } = /** @type {typeof tiles[0]} */ (tiles.find((tile) => tile.finest === finest));
    const step = DETAIL_LEVELS[finest].stride;
    const side = TILE_QUADS / step + 1;
    /** Which grid spot a vertex sits on. */
    const spots = new Map(Array.from({ length: side * side }, (_, i) => [`${positions[i * 3]},${positions[i * 3 + 2]}`, i]));
    const spotOf = (/** @type {number} */ vertex) => /** @type {number} */ (spots.get(`${positions[vertex * 3]},${positions[vertex * 3 + 2]}`));
    const strides = DETAIL_LEVELS.slice(finest).map((level) => level.stride);
    for (const stride of strides) {
      const options = strides.filter((other) => other >= stride && other <= stride * 4); // wider jumps never lie side by side
      for (const north of options) for (const south of options) for (const west of options) for (const east of options) {
        const index = buildTileIndex(stride, [north, south, west, east], finest);
        let area = 0;
        for (let i = 0; i < index.length; i += 3) {
          const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((v) => [positions[v * 3], positions[v * 3 + 2]]);
          const triangle = (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1]);
          assert.ok(triangle > 0, `flat or flipped triangle at stride ${stride}, edges ${[north, south, west, east]}`);
          area += triangle / 2;
        }
        assert.ok(Math.abs(area - TILE_SIZE ** 2) < 1e-6);
        // Border vertices used must be exactly the ones the neighbour uses.
        const used = new Set(Array.from(index, spotOf));
        for (let i = 0; i < side; i++) {
          assert.equal(used.has(i), (i * step) % north === 0);
          assert.equal(used.has((side - 1) * side + i), (i * step) % south === 0);
          assert.equal(used.has(i * side), (i * step) % west === 0);
          assert.equal(used.has(i * side + side - 1), (i * step) % east === 0);
        }
      }
    }
  }
});

test('every triangle has its own true slope and one colour', async () => {
  const { tiles } = await buildChunkShape(terrain, 0, 0);
  for (const { positions, normals, finest } of tiles) {
    for (let level = finest; level < DETAIL_LEVELS.length; level++) {
      const { stride } = DETAIL_LEVELS[level];
      const index = buildTileIndex(stride, [stride, stride, stride, stride], finest);
      const owners = new Set();
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
        owners.add(c); // the graphics card takes slope and colour from the last corner
        const normal = [0, 1, 2].map((axis) => normals[c + axis] / 32767);
        assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-3 && normal[1] > 0);
        for (const other of [a, b]) {
          const side = [0, 1, 2].map((axis) => positions[other + axis] - positions[c + axis]);
          const off = side.reduce((sum, value, axis) => sum + value * normal[axis], 0) / Math.hypot(...side);
          assert.ok(Math.abs(off) < 1e-3, 'the slope does not match the triangle');
        }
      }
      assert.equal(owners.size, index.length / 3, 'triangles share a corner');
    }
  }
});

test('ground far outside the drawn area is plain desert', async () => {
  await terrain.prepare(4e6, -4e6, 10);
  const far = sampler.sampleHeight(4e6, -4e6);
  assert.ok(Math.abs(far - TERRAIN.baseHeight) <= TERRAIN.maxRoughHeight);
});

const PLAIN = { name: 'plain', color: [10, 20, 30] };

test('ground between two curves slopes evenly, with no rims or dips', () => {
  const line = (/** @type {number} */ x, /** @type {number} */ y) =>
    ({ points: [-1500, 0, 1500].map((z, i) => makePoint(x, z, y, linkTo(i, 3, false))), first: 0, last: 2 });
  const pieces = buildCurves([line(-400, 0), line(400, 80)]);
  const slope = createTerrainSampler(() => pieces, undefined, [PLAIN]);
  let previous = -1;
  for (let x = -376; x <= 376; x += 16) {
    const height = slope.sampleHeight(x, 40);
    assert.ok(height > previous, `dips at x=${x}`);
    assert.ok(Math.abs(height - (x + 400) * 0.1) < 4, `uneven at x=${x}: ${height}`);
    previous = height;
  }
});

/** Heights along a line that climbs evenly from 0 to 200 m between two curves, in one biome. @param {object} biome */
function climbSlope(biome) {
  const line = (/** @type {number} */ x, /** @type {number} */ y) =>
    ({ points: [-1500, 0, 1500].map((z, i) => makePoint(x, z, y, linkTo(i, 3, false))), first: 0, last: 2 });
  const pieces = buildCurves([line(-400, 0), line(400, 200)]);
  const slope = createTerrainSampler(() => pieces, undefined, [{ ...PLAIN, ...biome }]);
  return Array.from({ length: 95 }, (_, i) => slope.sampleHeight(-376 + i * 8, 40));
}

test('profiles, strata and rockiness change the land, and only where asked', () => {
  const plain = climbSlope({});
  const steepest = (/** @type {number[]} */ heights) => Math.max(...heights.slice(1).map((height, i) => height - heights[i]));
  const flatShare = (/** @type {number[]} */ heights) => heights.slice(1).filter((height, i) => Math.abs(height - heights[i]) < 0.8).length / 94;
  assert.ok(flatShare(plain) < 0.02 && steepest(plain) < 3);
  const cliffs = climbSlope({ profile: 'cliffs' });
  assert.ok(flatShare(cliffs) > 0.35, `treads: ${flatShare(cliffs)}`);
  assert.ok(steepest(cliffs) > steepest(plain) * 2.5);
  assert.ok(flatShare(climbSlope({ profile: 'stepped' })) > 0.35);
  const layered = climbSlope({ strata: 1 });
  assert.ok(steepest(layered) > steepest(plain) * 1.6);
  const all = { cliffs, layered, crags: climbSlope({ rockiness: 1 }) };
  for (const [name, heights] of Object.entries(all)) {
    assert.notDeepEqual(heights, plain);
    // Detail may never drag the land away from its curves.
    assert.ok(heights.every((height, i) => Math.abs(height - plain[i]) < 40), `${name} drifts`);
  }
});

test('dunes are soft hills: never steep, with no sharp crest', () => {
  const flat = { points: [makePoint(0, 0, 100, [])], first: 0, last: 0 };
  const pieces = buildCurves([flat]);
  const { heights } = createTerrainSampler(() => pieces, undefined, [{ ...PLAIN, dunes: 1 }]).sampleGrid({ side: 401, spacing: 8, startX: -1600, startZ: -1600 });
  let [lowest, highest] = [Infinity, -Infinity];
  heights.forEach((height, i) => {
    [lowest, highest] = [Math.min(lowest, height), Math.max(highest, height)];
    if (i % 401 < 1 || i % 401 > 399) return;
    const [before, after] = [height - heights[i - 1], heights[i + 1] - height];
    assert.ok(Math.abs(after) / 8 < 0.6, `slope of ${after / 8}`);
    assert.ok(Math.abs(after - before) < 2, `sharp bend of ${after - before} m`);
  });
  assert.ok(highest - lowest > 20, `only ${highest - lowest} m high`);
});

test('a straight line has sharp corners', () => {
  const corner = [[0, 0], [100, 0], [100, 100]].map(([x, z], i) => makePoint(x, z, 0, linkTo(i, 3, false), true));
  assert.deepEqual(sampleLink(corner, 0, 1, 0.5), [50, 0, 0]);
  assert.deepEqual(sampleLink(corner, 1, 2, 0.5), [100, 50, 0]);
});

test('camera ground height matches the drawn triangles', async () => {
  for (const { positions, finest } of (await buildChunkShape(terrain, 0, 0)).tiles) {
    const { stride } = DETAIL_LEVELS[finest];
    const index = buildTileIndex(stride, [stride, stride, stride, stride], finest);
    for (let i = 0; i < index.length; i += 3 * 37) {
      // Three spots inside each triangle, near its corners.
      for (const shares of [[0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.3, 0.3, 0.4]]) {
        const [x, y, z] = [0, 1, 2].map((axis) => shares.reduce((sum, share, corner) => sum + share * positions[index[i + corner] * 3 + axis], 0));
        const found = readTileGround(positions, finest, x - positions[0], z - positions[2]).height;
        assert.ok(Math.abs(found - y) < 1e-2, `${found} vs ${y}`);
      }
    }
  }
});
