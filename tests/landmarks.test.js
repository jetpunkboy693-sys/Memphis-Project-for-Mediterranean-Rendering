// Tests for everything in landmarks.bin: the file, and that people can walk through every room that is open, and into none that is shut.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PART, PATTERN, simplify } from '../script/blocks.js';
import { CITY, PHYSICS } from '../script/config.js';
import { ITEM, openLandmarks } from '../script/landmarkDecompresser.js';
import { buildLandmark } from '../script/landmarks.js';
import { nameStore, STORES as SORTS } from '../script/names.js';
import { buildSculpture, roughen } from '../script/sculptures.js';
import { createRandom } from '../script/shorthands.js';
import { signOf } from '../script/signs.js';
import { buildLandmarkFile, landmarkDir, LANDMARKS, packLandmarks } from '../tools/compileLandmarks.js';
import { HOMES } from '../tools/landmarks/homes.js';
import { SCULPTURES } from '../tools/landmarks/sculptures.js';
import { STORES } from '../tools/landmarks/stores.js';
import { findFights } from './findFights.js';

const packed = new Uint8Array(await readFile(new URL('landmarks.bin', landmarkDir)));
const file = openLandmarks(packed);
/** Every building as it was drawn, and those that chance can put on a plot also with their second layout of furniture, mirrored. */
const buildings = LANDMARKS.flatMap(({ name, area }, number) => (number < 7 || number > 24 ? [false] : [false, true]).map((isOther) => {
  const place = { number, x: 0, z: 0, turn: 0, width: area[1] - area[0], depth: area[3] - area[2], seed: 5, area, trees: [], isScattered: isOther, isFlipped: isOther, layout: isOther ? 2 : 1, isOpen: false, reach: 0 };
  const building = buildLandmark(place, file);
  return { name, area, isOther, ...building, blocks: building.build(0) };
}));

test('the file is up to date, small, and keeps every number', () => {
  assert.deepEqual(packLandmarks(buildLandmarkFile()), packed, 'run: npm run landmarks');
  assert.ok(packed.length < 60000, `${packed.length} bytes`);
  assert.throws(() => openLandmarks(new Uint8Array([1, 2, 3, 4, 5])), /Not a landmark/);
  assert.equal(new Set(LANDMARKS.map(({ name }) => name)).size, LANDMARKS.length);
});

/** Rooms that stay shut; they only show through windows and grilles. */
const SHUT = { 'Supreme Court of Aegypt': [2, 3], 'Parliament of Aegypt': [0, 1, 2], 'Palace of the Pharaoh': [0, 3], 'National Bank of Aegypt': [1], 'National Library': [1, 2], 'Stock Exchange of Aegypt': [1, 2] };
const CELL = 0.2;

/** Every spot that somebody can walk to from the street in front. Gives back the numbers of the rooms they get into, and the highest floor. @param {typeof buildings[0]} building */
function explore({ area: [x0, x1, , z1], area, surfaces, blocks, pits, plan }) {
  const solids = blocks.filter(({ solid }) => solid);
  const near = new Map(); // solids by squares of 2 m, or this would take minutes
  for (const block of solids) for (let x = Math.floor((block.x0 - 0.4) / 2); x <= (block.x1 + 0.4) / 2; x++) for (let z = Math.floor((block.z0 - 0.4) / 2); z <= (block.z1 + 0.4) / 2; z++) {
    const key = `${x},${z}`;
    if (!near.has(key)) near.set(key, []);
    near.get(key).push(block);
  }
  const floorAt = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ feet) => {
    let best = pits.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) ? -Infinity : CITY.kerb;
    for (const { x0: a, x1: b, z0: c, z1: d, y, slopeX = 0, slopeZ, hole } of surfaces) {
      if (x < a || x > b || z < c || z > d || (hole && x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1)) continue;
      const high = y + slopeZ * (z - c) + slopeX * (x - a);
      if (high > best && high <= feet + 0.6) best = high;
    }
    return best;
  };
  const isFree = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y) => !(near.get(`${Math.floor(x / 2)},${Math.floor(z / 2)}`) ?? []).some((/** @type {any} */ box) =>
    y + PHYSICS.tall > box.y0 && y + PHYSICS.stepUp < box.y1 && Math.hypot(Math.max(box.x0 - x, 0, x - box.x1), Math.max(box.z0 - z, 0, z - box.z1)) < PHYSICS.body - 0.02);
  const seen = new Set();
  const rooms = new Set();
  let top = 0;
  /** @type {number[][]} */
  const queue = [];
  /** column, row: whole cells, so that nothing is lost by rounding. */
  const visit = (/** @type {number} */ column, /** @type {number} */ row, /** @type {number} */ feet) => {
    const [x, z] = [column * CELL, row * CELL];
    if (x < x0 || x > x1 || z < area[2] || z > z1) return;
    const y = floorAt(x, z, feet);
    const key = `${column},${row},${Math.round(y / 0.8)}`;
    if (y === -Infinity || seen.has(key) || !isFree(x, z, y)) return;
    seen.add(key);
    queue.push([column, row, y]);
  };
  for (let column = Math.ceil(x0 / CELL) + 1; column * CELL < x1; column += 4) visit(column, Math.floor((z1 - 0.3) / CELL), CITY.kerb);
  for (const [column, row, y] of queue) {
    const [x, z] = [column * CELL, row * CELL];
    top = Math.max(top, y);
    for (const { number, area: room, base } of plan.rooms) if (x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1 && Math.abs(y - base) < 0.1) rooms.add(number);
    for (const [right, down] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) visit(column + right, row + down, y);
  }
  return { rooms, top };
}

for (const building of buildings) if (building.plan.rooms.length) test(`people can get into every open room: ${building.name}${building.isOther ? ', the other way around' : ''}`, () => {
  const { rooms, top } = explore(building);
  const shut = SHUT[/** @type {keyof typeof SHUT} */ (building.name)] ?? [];
  for (const { number } of building.plan.rooms) assert.equal(rooms.has(number), !shut.includes(number), `room ${number}`);
  if (STORES.some(({ name }) => name === building.name)) assert.ok(top < 1, `somebody got up to ${top} m in a store`);
});

test('no store has washing, stairs or anything else of a home', () => {
  const homely = HOMES.map(({ name }) => name);
  for (const { name, blocks } of buildings) {
    const { items } = file.landmarks[LANDMARKS.findIndex((other) => other.name === name)];
    const isStore = STORES.some((store) => store.name === name);
    if (isStore) assert.ok(!items.some(({ shape }) => shape === ITEM.steps) && !blocks.some(({ pattern }) => pattern === PATTERN.laundry), name);
    if (homely.includes(name)) assert.ok(blocks.some(({ pattern }) => pattern === PATTERN.laundry), name);
  }
});

test('nothing from outside reaches into a room, and everything in a room stays there', () => {
  for (const { name, blocks, plan } of buildings) for (const { x0, x1, y0, y1, z0, z1, part, isGhost, turn } of blocks) {
    if (isGhost || turn) continue; // what is turned has no box
    for (const { number, area, base, top } of plan.rooms) {
      const isIn = x0 < area.x1 - 0.12 && x1 > area.x0 + 0.12 && z0 < area.z1 - 0.12 && z1 > area.z0 + 0.12 && y0 < top - 0.1 && y1 > base + 0.1;
      if (part === PART.outside) assert.ok(!isIn, `${name}: a block at ${[x0, x1, y0, y1, z0, z1].map((value) => value.toFixed(2))} reaches into room ${number}`);
      if (part === number) assert.ok(x0 > area.x0 - 0.3 && x1 < area.x1 + 0.3 && z0 > area.z0 - 0.3 && z1 < area.z1 + 0.3 && y0 > base - 0.5 && y1 < top + 0.6, `${name}: a block of room ${number} at ${[x0, x1, y0, y1, z0, z1].map((value) => value.toFixed(2))} is not in it`);
    }
  }
});

test('from further away every building needs fewer blocks', () => {
  for (const { name, build, blocks } of buildings) {
    const [street, far] = [build(1).length, build(2).length];
    assert.ok(street <= blocks.length && far <= street && far < 900, `${name}: ${blocks.length}, ${street}, ${far}`);
  }
});

test('sculptures are closed, low-poly, and lose their finest parts far away', () => {
  Object.keys(SCULPTURES).forEach((name, i) => {
    const [near, far] = [buildSculpture(file.sculptures[i]), buildSculpture(file.sculptures[i], true)];
    const count = near.positions.length / 9;
    assert.ok(count > 200 && count < (name === 'sphinx' ? 320 : name === 'apisBull' ? 900 : 2400), `${name} has ${count} triangles`);
    assert.ok(far.positions.length <= near.positions.length);
    assert.ok(near.positions.every(Number.isFinite) && near.normals.every(Number.isFinite));
    // All sides of a closed shape add up to nothing: no hole, and none turned inside out.
    const sum = [0, 0, 0];
    let volume = 0;
    for (let t = 0; t < near.positions.length; t += 9) {
      const [a, b, c] = [0, 3, 6].map((n) => Array.from(near.positions.subarray(t + n, t + n + 3)));
      const cross = [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]];
      volume += (a[0] * cross[0] + a[1] * cross[1] + a[2] * cross[2]) / 6;
      const [p, q] = [b.map((value, n) => value - a[n]), c.map((value, n) => value - a[n])];
      [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]].forEach((value, n) => (sum[n] += value));
    }
    assert.ok(Math.hypot(...sum) < 0.02, `${name}: ${sum}`);
    assert.ok(volume > 0, `${name} is inside out`);
  });
});

test('names and signs: every sort of store gets many names, and every text fits on its sign', () => {
  for (const store of SORTS) for (let seed = 0; seed < 40; seed++) assert.ok(nameStore(store, createRandom(seed)).length <= 26);
  for (const { items } of file.landmarks) for (const { text } of items) if (text) assert.ok(signOf(text) >= 0 && text.length <= 42, text);
});

test('the head of a sphinx shows at most 9 faces from the front, without its cloth and crown', () => {
  const number = Object.keys(SCULPTURES).indexOf('sphinx');
  const { rows } = file.sculptures[number];
  const face = rows.findIndex(({ pattern }) => pattern === PATTERN.face);
  // The face itself, and the nose, which follows it.
  const { normals } = buildSculpture({ rows: rows.slice(face, face + 2), solids: [] });
  const seen = new Set();
  for (let i = 0; i < normals.length; i += 9) if (normals[i + 2] > 0.02) seen.add([0, 1, 2].map((n) => normals[i + n].toFixed(2)).join());
  assert.ok(seen.size >= 5 && seen.size <= 9, `${seen.size} faces`);
});

test('no stairs or terraces float: under everything low that people walk on there is stone or earth', () => {
  for (const { name, blocks, surfaces, plan } of buildings) {
    const isInRoom = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y) => plan.rooms.some(({ area, base }) => x > area.x0 - 0.6 && x < area.x1 + 0.6 && z > area.z0 - 0.6 && z < area.z1 + 0.6 && y > base - 0.1);
    for (const { x0, x1, z0, z1, y, slopeZ, slopeX = 0 } of surfaces) for (const [u, v] of [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.98, 0.98], [0.5, 0.5]]) {
      const [x, z] = [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v];
      const high = y + slopeZ * (z - z0) + slopeX * (x - x0);
      if (high > 3.3 || high < 0.5 || isInRoom(x, z, high)) continue;
      // From the top down, one block has to follow the other, until the ground.
      let down = high;
      for (;;) {
        const next = blocks.filter((block) => x >= block.x0 - 0.01 && x <= block.x1 + 0.01 && z >= block.z0 - 0.01 && z <= block.z1 + 0.01 && block.y0 < down - 0.005 && block.y1 > down - 0.26).reduce((least, { y0 }) => Math.min(least, y0), down);
        if (next === down) break;
        down = next;
      }
      const isPlank = /pool|fisher/.test(name); // a diving board and a jetty stand on posts
      assert.ok(isPlank || down < 0.25, `${name}: nothing under the floor at ${x.toFixed(1)}, ${z.toFixed(1)}, which is ${high.toFixed(2)} high; it ends at ${down.toFixed(2)}`);
    }
  }
});

test('every window has a room or glass behind it, never stone', () => {
  for (const { name, blocks, plan } of buildings) for (const { x0, x1, z0, z1, y0, pattern, profile } of blocks) {
    if (pattern !== PATTERN.window) continue;
    // Only domes and roofs of glass may be drawn; everything that can be reached is a real opening.
    assert.ok(profile !== -1 || y0 > 15, `${name}: a painted window at ${x0.toFixed(1)}, ${y0.toFixed(1)}, ${z0.toFixed(1)}`);
    assert.ok(plan.rooms.length && x1 > x0 && z1 > z0);
  }
});

test('nothing flickers: no two faces that differ lie in the same plane', () => {
  for (const { name, build } of buildings) for (const level of [0, 1, 2]) {
    const [fight] = findFights(build(level));
    assert.equal(fight, undefined, `${name}, level ${level}: ${JSON.stringify(fight)}`);
  }
});

test('from far away, buildings and sculptures take few triangles', () => {
  for (const { name, build, reach } of buildings) {
    const costOf = (/** @type {import('../script/blocks.js').Block[]} */ blocks) => blocks.reduce((sum, { profile }) => sum + (profile >= 0 ? 70 : 8), 0);
    const [near, middle, far, furthest] = [build(0), simplify(build(1), reach[0]), simplify(build(2), reach[1]), simplify(build(2), CITY.simpler.from[1])].map(costOf);
    assert.ok(middle <= near && far <= middle && furthest <= far, `${name}: ${near}, ${middle}, ${far}, ${furthest}`);
    assert.ok(far < 9000 && furthest < 2500, `${name}: ${far} triangles from ${reach[1]} m, ${furthest} from far away`);
  }
  for (const sculpture of file.sculptures) assert.ok(buildSculpture(roughen(sculpture)).positions.length / 9 <= 120);
});

test('people on the stairs see the floors above and below them', () => {
  for (const { name, plan: { rooms }, portals } of buildings) {
    const flights = file.landmarks[LANDMARKS.findIndex((other) => other.name === name)].rooms.flatMap(({ hole }, number) => (hole.length ? [number] : []));
    for (const number of flights) assert.ok(portals.some(({ a, b, y0, y1 }) => b === number && a >= 0 && rooms[a].top <= y0 && y1 === rooms[number].base), `${name}: room ${number}`);
  }
});
