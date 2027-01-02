// City tests: the files of buildings and cities, house plans, streets, and walking through all of it. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { BLOSSOM_BLOCK, createPile, overlaps, PART, PATTERN } from '../script/blocks.js';
import { openBuildings } from '../script/buildingDecompresser.js';
import { buildHouse, colorGap, STYLES } from '../script/buildings.js';
import { createCities } from '../script/cities.js';
import { BLOCK, openCities } from '../script/cityDecompresser.js';
import { collide, fromCity, alleyWay, layOutCity, listCityPlants, placeAt, placeFrom, toCity } from '../script/cityLayout.js';
import { CHUNK, CITY, HOUSE, INTERIOR, PHYSICS, PLANTS } from '../script/config.js';
import { createWedge, findHidden, isInView, lookAround, OUTSIDE, turnView } from '../script/culling.js';
import { PLANT_NUMBERS } from '../script/flora.js';
import { levelOf } from '../script/housePlan.js';
import { createPlayerPhysics } from '../script/playerPhysics.js';
import { buildChunkShape, loadTerrain, readTileGround, TILE_SIZE } from '../script/proceduralGenerator.js';
import { bendLine, clearEnds, PAVING, PAVING_NUMBERS, paveStreets, spotOnEdge } from '../script/roads.js';
import { furnishRooms } from '../script/rooms.js';
import { createRandom } from '../script/shorthands.js';
import { buildAlley } from '../script/streetThings.js';
import { createWorldOrigin } from '../script/worldOrigin.js';
import { settle } from '../script/layers.js';
import { findFights } from './findFights.js';
import { buildingDir, packBuildings, readBuildingSources } from '../tools/compileBuildings.js';
import { buildLandmarkFile, landmarkDir, LANDMARKS, packLandmarks } from '../tools/compileLandmarks.js';
import { cityDir, packCities, readCitySources } from '../tools/compileCities.js';

const files = { cities: new Uint8Array(await readFile(new URL('cities.bin', cityDir))), buildings: new Uint8Array(await readFile(new URL('buildings.bin', buildingDir))), landmarks: new Uint8Array(await readFile(new URL('landmarks.bin', landmarkDir))) };
const source = openCities(files.cities);
const catalog = openBuildings(files.buildings);
const [memphis] = source.findCities(0, 0, 100);
const layout = layOutCity(memphis);
const { network } = layout;

const origin = createWorldOrigin();
const cities = createCities(new THREE.Scene(), origin, files);
const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 6000);
camera.rotation.order = 'YXZ';
/** Puts the camera somewhere, as the game does every frame. @param {number} x @param {number} y @param {number} z local position @param {number} [seconds] */
function lookFrom(x, y, z, seconds = 0) {
  camera.position.set(x, y, z);
  camera.updateMatrixWorld();
  return cities.update(camera, camera.position, seconds);
}
lookFrom(0, 30, 0);
const [town] = cities.shown.values();
const { houses } = town;

/** Somebody who stands at a spot of a house. Speeds are in its own directions. @param {import('../script/cityLayout.js').Lot} lot @param {number} x @param {number} z @param {number} height above the streets */
function putPerson(lot, x, z, height) {
  const physics = createPlayerPhysics((atX, atZ, feet) => cities.getGround(atX, atZ, feet) ?? { height: memphis.y, slopeX: 0, slopeZ: 0 }, cities.getSolids);
  const toWorld = (/** @type {number} */ ownX, /** @type {number} */ ownZ) => {
    const spot = placeAt(lot, ownX, ownZ);
    return fromCity(memphis, spot.x, spot.z);
  };
  const feet = { ...toWorld(x, z), y: memphis.y + height };
  const where = () => {
    const spot = toCity(memphis, feet.x, feet.z);
    const [c, s, offX, offZ] = [Math.cos(lot.turn), Math.sin(lot.turn), spot.x - lot.x, spot.z - lot.z];
    return { x: c * offX - s * offZ, z: s * offX + c * offZ, y: feet.y - memphis.y };
  };
  return {
    feet, where,
    /** @param {number} speedX @param {number} speedZ @param {number} seconds */
    walk(speedX, speedZ, seconds) {
      const [from, to] = [toWorld(0, 0), toWorld(speedX, speedZ)];
      for (let time = 0; time < seconds; time += 1 / 60) physics.update(feet, { x: to.x - from.x, z: to.z - from.z }, false, 1 / 60);
    },
    /** Walks straight to a spot. Gives back how far away it still is at the end. @param {number} toX @param {number} toZ */
    walkTo(toX, toZ) {
      let away = Infinity;
      for (let time = 0; time < 6 && away > 0.12; time += 1 / 60) {
        const { x: ownX, z: ownZ } = where();
        away = Math.max(1e-9, Math.hypot(toX - ownX, toZ - ownZ));
        const speed = Math.min(2.5, away * 8);
        this.walk(((toX - ownX) / away) * speed, ((toZ - ownZ) / away) * speed, 1 / 120);
      }
      return away;
    },
  };
}

// ============================================================================
// FILES
// ============================================================================

test('both files are up to date with their sources, and tiny', async () => {
  const samples = getSamples();
  const built = await readBuildingSources();
  assert.deepEqual(packBuildings(built.catalog), files.buildings, 'run: npm run buildings');
  assert.deepEqual(packCities(await readCitySources()), files.cities, 'run: npm run cities');
  assert.ok(files.cities.length < (layout.lots.length + layout.places.length) * 5, `${files.cities.length} bytes for ${layout.lots.length} houses and ${layout.places.length} other buildings`);
  assert.throws(() => openCities(new Uint8Array([1, 2, 3, 4, 5])), /Not a city/);
  assert.throws(() => openBuildings(new Uint8Array([1, 2, 3, 4, 5])), /Not a building/);
  assert.equal(source.findCities(90000, 0, 5000).length, 0);
  assert.ok([...catalog.kinds, ...catalog.specials.map(({ kind }) => kind)].every(({ style }) => STYLES[style].name === 'egyptian'));
});

// ============================================================================
// HOUSES
// ============================================================================

/** Many houses on plots of all sizes. */
const makeSamples = () => Array.from({ length: 480 }, (_, i) => {
  const lot = { x: 0, z: 0, turn: 0, width: CITY.cell * [3, 4, 5][i % 3], depth: CITY.cell * (i % 2 ? 4 : 3), cells: [3, 4], special: -1, reach: 0, seed: i * 7919 + 3 };
  return { lot, house: buildHouse(lot, catalog.kinds[i % catalog.kinds.length]) };
});
/** @type {ReturnType<typeof makeSamples> | undefined} */
let madeSamples;
const getSamples = () => (madeSamples ??= makeSamples());

test('every house has a kitchen, a bed and a place to eat, each in a room that makes sense', () => {
  const samples = getSamples();
  const shapes = new Set();
  for (const { lot, house: { plan } } of samples) {
    const contents = furnishRooms(createPile(), plan, createRandom(lot.seed ^ 0x71717));
    const holds = (/** @type {string[]} */ names) => plan.rooms.filter(({ number }) => contents[number].some((name) => names.includes(name)));
    shapes.add(plan.heights.join());
    const [beds, meals, stoves] = [holds(['bigBed', 'bed', 'mattress']), holds(['table', 'carpet']), holds(['kitchen'])];
    assert.ok(beds.length && meals.length && stoves.length, `house ${lot.seed} lacks something: ${contents.map((list, i) => `${plan.rooms[i].type} ${list}`).join('; ')}`);
    assert.ok(beds.every(({ type }) => type === 'bedroom' || type === 'children'), 'a bed in the wrong room');
    assert.ok(meals.every(({ type }) => type === 'dining' || type === 'kitchen'), 'a dining place in the wrong room');
    assert.ok(stoves.every(({ type, floor }) => type === 'kitchen' && floor === 0));
    assert.equal(plan.rooms[0].type, 'hall', 'the front door leads into the hall');
  }
  assert.ok(shapes.size > 40, `only ${shapes.size} shapes`);
});

test('flowers have 4 to 6 petals, and no two look quite the same', () => {
  const pile = createPile();
  for (let i = 0; i < 300; i++) pile.blossom(i * 0.37, 1, i * 0.11, 0.1, [200, 80, 90]);
  const counts = pile.blocks.map(({ extra }) => Math.floor(extra));
  assert.deepEqual([...new Set(counts)].sort(), [4, 5, 6]);
  assert.ok(new Set(pile.blocks.map(({ extra }) => extra.toFixed(3))).size > 250);
  assert.ok(pile.blocks.every(({ profile }) => profile === BLOSSOM_BLOCK));
});

test('houses stay on their plots and look the same every time', () => {
  const samples = getSamples();
  for (const { lot, house } of samples.slice(0, 120)) {
    const levels = [0, 1, 2].map(house.build);
    assert.deepEqual(house.build(0), levels[0]);
    assert.ok(levels[0].length > levels[1].length && levels[1].length > levels[2].length && levels[2].length < 40);
    for (const { x0, x1, y0, y1, z0, z1, color } of levels.flat()) {
      assert.ok(x1 > x0 && y1 > y0 && z1 > z0 && color.every((channel) => channel >= 0 && channel <= 255));
      assert.ok(x0 >= -lot.width / 2 - 0.3 && x1 <= lot.width / 2 + 0.3 && z0 >= -lot.depth / 2 - 0.1 && z1 <= lot.depth / 2 + 1.2, 'something stands on another plot');
    }
    assert.ok(house.floors.every(({ color }) => colorGap(color, house.colors.wall) > INTERIOR.floorGap - 1));
  }
});

test('washing hangs on a terrace of every house, and nothing is built over one', () => {
  const samples = getSamples();
  for (const { house } of samples) {
    const washing = house.build(1).filter(({ pattern }) => pattern === PATTERN.laundry);
    assert.ok(washing.length > 0 && washing.every(({ y0 }) => y0 > levelOf(1)));
    for (const { level, y, cells } of house.plan.terraces) for (const { column, row } of cells) {
      const { xs, zs } = house.plan;
      const [x, z] = [(xs[column] + xs[column + 1]) / 2 + 0.03, (zs[row] + zs[row + 1]) / 2 + 0.03];
      assert.ok(house.build(2).every((block) => block.y1 <= y + 1e-9 || block.x0 > x || block.x1 < x || block.z0 > z || block.z1 < z), `a roof over the terrace on level ${level}`);
    }
  }
});

for (const half of [0, 1]) test(`in every house somebody can climb all stairs, and step out on every terrace: half ${half + 1}`, () => {
  let doors = 0;
  for (const { lot, plan, getInside } of houses.filter((_, i) => i % 2 === half)) {
    const { zone, middle, turn, way } = plan.stairs;
    const [near, far] = [(middle + (way > 0 ? zone.x1 : zone.x0)) / 2, (middle + (way > 0 ? zone.x0 : zone.x1)) / 2];
    const front = zone.z1 + 0.45;
    const person = putPerson(lot, near, front, levelOf(0));
    for (let floor = 0; floor < plan.stories; floor++) {
      for (const [x, z] of [[near, front], [near, (zone.z0 + turn) / 2 + 0.05], [far, (zone.z0 + turn) / 2 + 0.05], [far, front]]) {
        const away = person.walkTo(x, z);
        assert.ok(away < 0.13, `${away.toFixed(2)} m left on the stairs of house ${lot.seed}, floor ${floor}, at height ${person.where().y.toFixed(2)}`);
      }
      assert.ok(Math.abs(person.where().y - levelOf(floor + 1)) < 0.03, `got to ${person.where().y.toFixed(2)} m instead of ${levelOf(floor + 1).toFixed(2)} m`);
    }
    // The lower terraces have doors.
    const lower = plan.terraces.filter(({ level, cells }) => !(level === plan.stories && cells.some(({ column, row }) => column === plan.hall.column && row === plan.hall.row)));
    const own = getInside().doors.filter(({ y0 }) => y0 > levelOf(1) - 0.1);
    assert.ok(own.length >= lower.length, 'a terrace without a door');
    doors += own.length;
  }
  assert.ok(doors > 8, `${doors} doors to terraces`);
});

test('furniture never blocks the way from the front door to any room', () => {
  const step = 0.1;
  for (const { plan, getInside, lot } of houses) {
    const { solids } = getInside();
    for (let floor = 0; floor < plan.stories; floor++) {
      const base = levelOf(floor);
      const [wide, deep] = [Math.ceil((plan.half * 2) / step), Math.ceil((plan.front - plan.back) / step)];
      const isTaken = new Uint8Array(wide * deep);
      const spotAt = (/** @type {number} */ x, /** @type {number} */ z) => Math.round((z - plan.back) / step) * wide + Math.round((x + plan.half) / step);
      for (const { x0, x1, y0, y1, z0, z1 } of solids) {
        if (y1 <= base + PHYSICS.stepUp || y0 >= base + PHYSICS.tall) continue;
        for (let z = Math.max(plan.back, z0 - 0.3); z <= Math.min(plan.front - step, z1 + 0.3); z += step / 2) for (let x = Math.max(-plan.half, x0 - 0.3); x <= Math.min(plan.half - step, x1 + 0.3); x += step / 2) {
          const spot = spotAt(x, z);
          const [atX, atZ] = [(spot % wide) * step - plan.half, Math.floor(spot / wide) * step + plan.back];
          if (Math.hypot(Math.max(x0 - atX, 0, atX - x1), Math.max(z0 - atZ, 0, atZ - z1)) < PHYSICS.body - 0.02) isTaken[spot] = 1;
        }
      }
      const own = plan.rooms.filter((room) => room.floor === floor);
      const hall = own.find(({ type }) => type === 'hall' || type === 'landing');
      assert.ok(hall);
      const start = hall.ways[hall.ways.length - 1]; // at the foot of the stairs
      const seen = new Uint8Array(wide * deep);
      const queue = [spotAt(start.x, start.z)];
      for (let spot = queue.pop(); spot !== undefined; spot = queue.pop()) {
        if (spot < 0 || spot >= seen.length || seen[spot] || isTaken[spot]) continue;
        seen[spot] = 1;
        queue.push(spot - 1, spot + 1, spot - wide, spot + wide);
      }
      for (const { area, type } of own) {
        let free = 0;
        for (let z = area.z0; z < area.z1; z += 0.2) for (let x = area.x0; x < area.x1; x += 0.2) free += seen[spotAt(x, z)];
        assert.ok(free > 25, `nobody can get into the ${type} of house ${lot.seed}`);
      }
    }
  }
});

test('shut doors stop the player, open ones let them in, and no wall can be walked through', () => {
  let entered = 0;
  for (const { lot, plan } of houses.filter((_, i) => i % 6 === 0)) {
    const isInside = (/** @type {{ x: number, z: number }} */ { z }) => z < plan.front - 0.1;
    const middle = (plan.door.from + plan.door.to) / 2;
    const guest = putPerson(lot, middle, plan.front + 0.6, CITY.kerb);
    guest.walk(0, -2.5, 1);
    assert.ok(!isInside(guest.where()), 'walked through a shut door');
    const eyes = new THREE.Vector3(guest.feet.x, guest.feet.y + 1.85, guest.feet.z);
    const found = cities.findDoor(eyes, memphis.turn + lot.turn);
    assert.ok(found && !cities.findDoor(eyes, memphis.turn + lot.turn + Math.PI), 'only a door in front of somebody can be used');
    cities.useDoor(found);
    for (let i = 0; i < 40; i++) lookFrom(eyes.x, eyes.y, eyes.z, 1 / 60);
    guest.walk(0, -2.5, 0.9);
    if (isInside(guest.where()) && Math.abs(guest.where().y - levelOf(0)) < 0.01) entered++;
    const thief = putPerson(lot, -plan.half - 0.35, (plan.front + plan.zs[plan.rows - 1]) / 2, CITY.kerb);
    if (plan.heights[(plan.rows - 1) * plan.columns]) thief.walk(7.5, 0, 1);
    assert.ok(thief.where().x < -plan.half + 0.05, 'walked through a wall');
  }
  assert.equal(entered, houses.filter((_, i) => i % 6 === 0).length);
});

// ============================================================================
// STREETS
// ============================================================================

test('Memphis has both kinds of streets, and procedural and special parts', () => {
  assert.ok(network.edges.filter(({ isBend }) => isBend).length > 6 && network.edges.filter(({ isBend, island }) => !isBend && !island).length > 30);
  assert.ok(network.islands.length > 0, 'no roundabouts');
  assert.ok(memphis.grids[0].plan.includes(BLOCK.procedural) && memphis.grids[0].plan.some((kind) => kind >= BLOCK.special));
  assert.equal(layout.lots.filter(({ special }) => special >= 0).length, catalog.specials.length);
  assert.ok(network.nodes.every(({ arms }) => arms.length > 0));
  // Every street can be reached from every other one.
  const seen = new Set([network.nodes[0]]);
  for (const { arms } of seen) for (const { edge } of arms) seen.add(edge.from).add(edge.to);
  assert.equal(seen.size, network.nodes.length);
  const line = bendLine([{ x: 0, z: 0 }, { x: 50, z: 40 }, { x: 100, z: 0 }], 5);
  assert.ok(line[0].x === 0 && line[line.length - 1].x === 100 && line.length > 10);
});

test('no plot lies on a street or on another plot, and each takes whole cells', () => {
  const between = memphis.road / 2 + memphis.sidewalk;
  layout.lots.forEach((lot, i) => {
    assert.ok(lot.width === lot.cells[0] * CITY.cell && lot.depth === lot.cells[1] * CITY.cell);
    for (const x of [-0.5, 0, 0.5]) for (const z of [-0.5, 0, 0.5]) {
      const spot = placeAt(lot, x * lot.width, z * lot.depth);
      assert.ok(network.findRoad(spot.x, spot.z).away > between - 0.3, 'a house on the sidewalk');
    }
    for (const other of layout.lots.slice(i + 1)) assert.ok(!collide(lot, other, -0.05), 'two plots overlap');
    // Its front looks at a street.
    const ahead = placeAt(lot, 0, lot.depth / 2 + between);
    assert.ok(network.findRoad(ahead.x, ahead.z).away < 1.5);
  });
});

test('alleys between winding houses reach the sidewalk and are full of plants, but the path stays free', () => {
  const between = memphis.road / 2 + memphis.sidewalk;
  const pretty = layout.alleys.filter(({ sort }) => sort === 'path');
  let plants = 0;
  for (const alley of pretty) {
    const way = alleyWay(alley);
    for (const x of [-0.5, 0, 0.5]) {
      const end = placeAt(alley, x * way, alley.depth / 2 + alley.reach + 0.3);
      assert.ok(network.findRoad(end.x, end.z).away < between, 'a gap between an alley and the sidewalk');
    }
    for (const { x, z } of layout.greenery) {
      const own = placeFrom(alley, x, z);
      if (Math.abs(own.z) > alley.depth / 2 || Math.abs(own.x) > alley.width) continue;
      plants++;
      assert.ok(Math.abs(own.x) > way / 2 + 0.2, 'a plant on the path');
    }
    const blocks = buildAlley(alley, 0);
    assert.ok(blocks.filter(({ profile }) => profile === BLOSSOM_BLOCK).length > 15, 'hardly any flowers');
    assert.ok(blocks.every(({ x0, x1, y0, y1, solid }) => !solid || y1 < CITY.kerb || y0 > 2 || x0 > way / 2 || x1 < -way / 2));
  }
  assert.ok(plants > pretty.length * 5, `${plants} plants in ${pretty.length} alleys`);
});

test('street triangles look up, kerbs look at the street, and nothing is paved twice', () => {
  const { bounds } = layout;
  const numbers = paveStreets(network, layout.depthOfGround, { x0: bounds.x0 - 40, x1: bounds.x1 + 40, z0: bounds.z0 - 40, z1: bounds.z1 + 40 });
  let asphalt = 0;
  for (let i = 0; i < numbers.length; i += PAVING_NUMBERS * 3) {
    const [a, b, c] = [0, 1, 2].map((corner) => numbers.slice(i + corner * PAVING_NUMBERS, i + corner * PAVING_NUMBERS + 3));
    const [u, v] = [b.map((value, n) => value - a[n]), c.map((value, n) => value - a[n])];
    const up = u[2] * v[0] - u[0] * v[2];
    const kind = numbers[i + 3];
    if (kind === PAVING.kerb) continue;
    assert.ok(up > -1e-3, 'a street that can only be seen from below');
    if (kind === PAVING.asphalt) asphalt += up / 2; // parking bays are extra
  }
  // The area of all asphalt is what somebody would measure on a map.
  let [hits, tries] = [0, 0];
  const area = (bounds.x1 - bounds.x0 + 40) * (bounds.z1 - bounds.z0 + 40);
  for (let z = bounds.z0 - 20; z < bounds.z1 + 20; z += 1.3) for (let x = bounds.x0 - 20; x < bounds.x1 + 20; x += 1.3) {
    tries++;
    if (network.findRoad(x, z).away < memphis.road / 2) hits++;
  }
  assert.ok(Math.abs(asphalt / ((area * hits) / tries) - 1) < 0.03, `${asphalt.toFixed(0)} m2 of asphalt`);
});

test('planters, lights and signals stand where they belong', () => {
  const half = memphis.road / 2;
  for (const { x, z, plants } of layout.planters) {
    const { away } = network.findRoad(x, z);
    assert.ok(away > half + 0.6 && away < half + memphis.sidewalk - 1, 'a planter is not on a sidewalk');
    assert.ok(plants[0] >> 12 <= 2 && plants.slice(1).every((id) => id >> 12 === 3), 'a tree and two bushes');
  }
  for (const stand of layout.lights) {
    assert.ok(Math.abs(network.findRoad(stand.x, stand.z).away - half) < 0.6, 'a streetlight is not at the edge of the street');
    const [over, behind] = [CITY.lights.arm, -CITY.lights.arm].map((z) => placeAt(stand, 0, z));
    assert.ok(network.findRoad(over.x, over.z).away < half && network.findRoad(behind.x, behind.z).away > half, 'its arms hang over the street and the sidewalk');
  }
  for (const node of network.nodes) {
    const isPlain = node.arms.length > 2 && !node.arms.some(({ edge }) => edge.island);
    const own = layout.signals.filter(({ x, z }) => Math.hypot(x - node.x, z - node.z) < 20);
    if (isPlain) assert.ok(own.length >= node.arms.length - 1 && new Set(own.map(({ phase }) => phase)).size === 2, 'a crossing without traffic lights');
  }
  // Nothing stands in front of a front door.
  for (const { lot, plan } of houses) for (const stand of [...layout.lights, ...layout.signals]) {
    const door = placeAt(lot, (plan.door.from + plan.door.to) / 2, plan.front + 0.5);
    assert.ok(Math.hypot(stand.x - door.x, stand.z - door.z) > 1);
  }
  const count = (/** @type {string} */ name) => layout.alleys.filter(({ sort }) => sort === name).length;
  assert.ok(count('boulevard') > 10 && count('path') > 50 && count('gap') > 60, `${count('boulevard')} boulevards, ${count('path')} paths, ${count('gap')} narrow alleys`);
  assert.ok(Math.abs(spotOnEdge(network.edges[0], 0).x - network.edges[0].from.x) < 1e-6);
});

test('every crossing with lights or an island has crosswalks, and parking bays only take free kerb', () => {
  const half = memphis.road / 2;
  const { crosswalk, parking, planter } = CITY;
  let crossings = 0;
  for (const edge of network.edges) {
    if (edge.island || edge.length < 60) continue;
    for (const [node, clear] of [[edge.from, clearEnds(edge)[0]], [edge.to, clearEnds(edge)[1]]]) {
      if (/** @type {import('../script/roads.js').Node} */ (node).arms.length < 3) continue;
      crossings++;
      // Both ends of the stripes lie on a sidewalk, and nothing stands there.
      for (const side of [-1, 1]) {
        const along = /** @type {number} */ (clear) + (crosswalk.from + crosswalk.to) / 2;
        const spot = spotOnEdge(edge, node === edge.from ? along : edge.length - along, side * (half + 1));
        assert.equal(layout.groundAt(spot.x, spot.z), CITY.kerb);
        for (const other of [...layout.lights, ...layout.signals, ...layout.planters, ...layout.bays]) assert.ok(Math.hypot(other.x - spot.x, other.z - spot.z) > 1.4, 'something stands in the way at a crosswalk');
      }
    }
  }
  assert.ok(crossings > 40, `${crossings} crosswalks`);
  assert.ok(layout.bays.length > 60, `${layout.bays.length} parking bays`);
  for (const bay of layout.bays) {
    assert.ok(Math.abs(bay.width / parking.long - Math.round(bay.width / parking.long)) < 1e-6);
    const isIn = (/** @type {{ x: number, z: number }} */ spot, /** @type {number} */ room) => {
      const own = placeFrom(bay, spot.x, spot.z);
      return Math.abs(own.x) < bay.width / 2 + room && Math.abs(own.z) < bay.depth / 2 + 0.6;
    };
    assert.ok(!layout.lights.some((light) => isIn(light, 0.2)) && !layout.signals.some((signal) => isIn(signal, 0.2)), 'a pole in a parking bay');
    assert.ok(!layout.planters.some((own) => isIn(own, planter.long / 2)), 'a planter in a parking bay');
    assert.ok(!layout.alleys.some((alley) => isIn(placeAt(alley, 0, alley.depth / 2 + alley.reach + 1), 0)), 'parking in front of an alley');
    assert.equal(layout.groundAt(bay.x, bay.z), 0);
    assert.ok(layout.bays.every((other) => other === bay || !collide(bay, other, 0)));
  }
});

test('somebody can walk through every narrow alley and every boulevard', () => {
  const ways = layout.alleys.filter(({ sort }) => sort !== 'path');
  for (const alley of ways) {
    const solids = buildAlley(alley, 0).filter(({ solid, y1, y0 }) => solid && y1 > CITY.kerb + PHYSICS.stepUp && y0 < CITY.kerb + PHYSICS.tall);
    const half = alley.width / 2;
    if (alley.sort === 'gap') assert.ok(solids.length > 1, 'an empty alley');
    // From one end to the other, 10 cm at a time, somewhere between the walls.
    const spots = Array.from({ length: 41 }, (_, i) => (i / 40 - 0.5) * 2 * (half - PHYSICS.body + 0.01));
    let open = spots.map(() => true);
    for (let z = alley.depth / 2; z > -alley.depth / 2; z -= 0.1) {
      const isFree = spots.map((x) => solids.every(({ x0, x1, z0, z1 }) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) > PHYSICS.body - 0.02));
      const next = isFree.map((free, i) => free && open[i]);
      // Sideways as far as it is free.
      for (let i = 1; i < next.length; i++) next[i] ||= isFree[i] && next[i - 1];
      for (let i = next.length - 2; i >= 0; i--) next[i] ||= isFree[i] && next[i + 1];
      open = next;
      assert.ok(open.some(Boolean), `no way through a ${alley.sort}`);
    }
  }
});

test('plots in a bend reach the sidewalk over their whole width', () => {
  const between = memphis.road / 2 + memphis.sidewalk;
  assert.ok(layout.lots.some(({ reach }) => reach > 0.3));
  for (const lot of layout.lots) for (const x of [-0.5, 0, 0.5]) {
    const front = placeAt(lot, x * lot.width, lot.depth / 2 + lot.reach + 0.2);
    assert.ok(network.findRoad(front.x, front.z).away < between, 'a gap between a house and the sidewalk');
  }
});

test('the land is level under the city, and everything is planted once', async () => {
  const terrain = await loadTerrain(new Uint8Array(await readFile(new URL('../assets/terrain/terrain.bin', import.meta.url))));
  const { tiles, plants } = await buildChunkShape(terrain, 0, 0, true, null, source);
  // Other cities reach into this chunk too.
  const planted = source.findCities(0, 0, CHUNK.size / 2).flatMap(listCityPlants).filter(({ x, z }) => Math.max(Math.abs(x), Math.abs(z)) < CHUNK.size / 2);
  assert.ok(plants);
  assert.equal(plants.list.length / PLANT_NUMBERS, planted.length);
  assert.ok(plants.list.filter((_, i) => i % PLANT_NUMBERS === 3).every((kind) => PLANTS[kind]));
  const heightAt = (/** @type {number} */ x, /** @type {number} */ z) => {
    const [cornerX, cornerZ] = [x + CHUNK.size / 2, z + CHUNK.size / 2];
    const [column, row] = [cornerX, cornerZ].map((value) => Math.floor(value / TILE_SIZE));
    const { positions, finest } = tiles[row * CHUNK.tilesPerSide + column];
    return readTileGround(positions, finest, cornerX - column * TILE_SIZE, cornerZ - row * TILE_SIZE).height;
  };
  for (const edge of network.edges) for (const along of [0, edge.length / 2, edge.length]) {
    const spot = spotOnEdge(edge, along);
    const { x, z } = fromCity(memphis, spot.x, spot.z);
    assert.ok(Math.abs(heightAt(x, z) - memphis.y + CITY.sink) < 0.05, `the land is ${heightAt(x, z) - memphis.y} m off under a street`);
    assert.equal(layout.groundAt(spot.x, spot.z), 0);
  }
});

// ============================================================================
// CULLING
// ============================================================================

test('from a room, only what its openings show is drawn', () => {
  const everywhere = [[0, 1, 0, 1e6]]; // one plane that everything lies inside of
  for (const { portals, plan, getInside } of houses.slice(0, 60)) {
    for (const { number, x, y, z } of getInside().lamps.map((lamp, number) => ({ ...lamp, number }))) {
      const eye = { x, y: y - 0.7, z };
      const open = lookAround(portals, number, eye, everywhere, () => false);
      const shut = lookAround(portals, number, eye, everywhere, () => true);
      assert.ok(open.rooms.has(number) && shut.outside.length <= open.outside.length && shut.rooms.size <= open.rooms.size);
      if (plan.rooms[number].parent >= 0 && plan.rooms[number].type !== 'landing') assert.ok(open.rooms.has(plan.rooms[number].parent), 'the next room shows through the opening between them');
      for (const view of open.outside) assert.ok(portals.some((portal) => portal.b === OUTSIDE && isInView(view, portal)));
    }
    assert.ok(getInside().blocks.every(({ part }) => part >= PART.outside && part < plan.rooms.length));
  }
  // A view can be turned into a house and back.
  const view = [[0.6, 0, 0.8, 3], [0, 1, 0, 2]];
  const stand = { x: 12, z: -7, turn: 0.7 };
  const inside = turnView(view, stand);
  const spot = placeAt(stand, 2, 5);
  assert.ok(Math.abs(inside[0][0] * 2 + inside[0][2] * 5 + inside[0][3] - (0.6 * spot.x + 0.8 * spot.z + 3)) < 1e-9);
  turnView(inside, stand, true).forEach((plane, i) => plane.forEach((value, n) => assert.ok(Math.abs(value - view[i][n]) < 1e-9)));
});

test('a house hides only what lies fully behind it, and the wedge keeps everything in the picture', () => {
  const box = { x0: -6, x1: 6, y0: -1, y1: 4, z0: -4, z1: 4 };
  const wall = { stand: { x: 0, z: -16, turn: 0 }, box, number: 0 };
  const thing = (/** @type {number} */ x, /** @type {number} */ z, high = 3) => ({ x0: x - 2, x1: x + 2, y0: 0, y1: high, z0: z - 2, z1: z + 2 });
  const eye = { x: 0, y: 2, z: 0 };
  const list = [thing(0, -16), thing(0, -30), thing(14, -30), thing(0, -30, 9), thing(0, -8)];
  assert.deepEqual(findHidden(eye, list, [wall]), [false, true, false, false, false]);
  assert.deepEqual(findHidden({ x: 0, y: 2, z: -10 }, list.slice(0, 2), [wall]), [false, false], 'from close by, somebody could look through its windows');
  // Turned by a quarter, it is only 8 m wide.
  assert.deepEqual(findHidden(eye, [list[0], thing(10, -30)], [wall]), [false, true]);
  assert.deepEqual(findHidden(eye, [list[0], thing(10, -30)], [{ ...wall, stand: { ...wall.stand, turn: Math.PI / 2 } }]), [false, false]);
  for (let yaw = 0; yaw < 6.2; yaw += 0.3) {
    const wedge = createWedge(yaw, 0);
    for (let off = -0.95; off <= 0.95; off += 0.1) { // the picture reaches 47 degrees to each side, and the wedge may lag 12 behind
      assert.ok(!wedge.isOut(-Math.sin(yaw + off) * 50, -Math.cos(yaw + off) * 50, 0));
    }
    assert.ok(wedge.isOut(Math.sin(yaw) * 50, Math.cos(yaw) * 50, 5) && !createWedge(yaw, 1).isOut(Math.sin(yaw) * 50, Math.cos(yaw) * 50, 5));
  }
  assert.ok(!overlaps({ x0: 0, x1: 1, z0: 0, z1: 1 }, { x0: 1, x1: 2, z0: 0, z1: 1 }) && HOUSE.ground > CITY.kerb);
});

// ============================================================================
// THE NATIONAL MALL AND BUILDING ROW
// ============================================================================

/** A world of its own, seen from the Mall, so that the other tests keep theirs. */
const makeFar = () => {
  const farOrigin = createWorldOrigin();
  const farCities = createCities(new THREE.Scene(), farOrigin, files);
  const view = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 6000);
  view.position.set(250, 40, -470);
  view.updateMatrixWorld();
  farCities.update(view, view.position, 0);
  return farCities;
};
/** @type {ReturnType<typeof makeFar> | undefined} */
let farWorld;
const getFar = () => (farWorld ??= makeFar());

test('every room of every landmark has a floor, also where the circles of two cities overlap', () => {
  const far = getFar();
  let rooms = 0;
  for (const { city, landmarks } of far.shown.values()) for (const { lot, plan, surfaces } of landmarks) for (const { area, base } of plan.rooms) {
    rooms++;
    for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) {
      const [x, z] = [area.x0 + ((area.x1 - area.x0) * i) / 10, area.z0 + ((area.z1 - area.z0) * j) / 10];
      // Stairs rise from some floors, and come up through others.
      if (surfaces.some((own) => (own.slopeZ || own.hole) && x > own.x0 - 0.2 && x < own.x1 + 0.2 && z > own.z0 - 0.2 && z < own.z1 + 0.2)) continue;
      const spot = placeAt(lot, x, z);
      const at = fromCity(city, spot.x, spot.z);
      const ground = far.getGround(at.x, at.z, city.y + base + 0.05);
      assert.ok(ground && Math.abs(ground.height - city.y - base) < 0.06, `landmark ${lot.number} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${ground && ground.height - city.y} instead of ${base}`);
    }
  }
  assert.ok(rooms > 30);
});

test('the ground of every landmark meets the sidewalk in front of it', () => {
  const far = getFar();
  for (const { city, landmarks, layout: own } of far.shown.values()) for (const { lot } of landmarks) {
    if (lot.width < 6) continue; // the paving of a corner lies partly under the sidewalk itself
    for (let x = lot.area[0] + 0.5; x < lot.area[1]; x += 2) for (let away = -0.4; away < 1; away += 0.05) {
      const spot = placeAt(lot, x, lot.area[3] + away);
      if (own.network.findRoad(spot.x, spot.z).away > own.network.half + own.network.walk + 1.2) continue; // no street on this side
      const at = fromCity(city, spot.x, spot.z);
      const ground = far.getGround(at.x, at.z, city.y + 0.5);
      assert.ok(ground && Math.abs(ground.height - city.y - CITY.kerb) < 0.02, `landmark ${lot.number}: a gap ${away.toFixed(2)} m in front of it at ${x.toFixed(1)}`);
    }
  }
});

test('lawns have blades, and sound like grass; paths beside them do not', () => {
  const far = getFar();
  const mall = [...far.shown.values()].find(({ landmarks }) => landmarks.some(({ lot }) => lot.number === 0));
  assert.ok(mall);
  const look = (/** @type {number} */ x, /** @type {number} */ z) => far.getGround(...(/** @type {[number, number]} */ (Object.values(fromCity(mall.city, x, z)))), mall.city.y + 0.5);
  assert.equal(look(45, 37)?.grass, 1);
  assert.equal(look(45, 37)?.isStreet, false);
  assert.equal(look(80, 30)?.grass, 0);
  let blades = 0;
  const eye = new THREE.Vector3(...Object.values(fromCity(mall.city, 45, 34)).flatMap((value, i) => (i ? [30, value] : [value])));
  far.visitLawns(eye, 12, 10, 'test', (things, shiftX, shiftZ) => {
    for (let i = 0; i < things.length; i += 4) {
      const spot = toCity(mall.city, things[i] + shiftX, things[i + 2] + shiftZ);
      assert.ok(Math.abs(things[i + 1] - mall.city.y - 0.2) < 0.15, `a blade ${things[i + 1] - mall.city.y} m high`);
      assert.ok(Math.abs(spot.z) > 14 && Math.abs(spot.z) < 42);
      blades++;
    }
  });
  assert.ok(blades > 1000, `${blades} blades`);
});

test('both wings of a double door open and shut together', () => {
  const far = getFar();
  let found = 0;
  for (const { city, landmarks } of far.shown.values()) for (const building of landmarks) for (const { box, door } of building.getInside().holes.flat()) {
    if (!door || box.x1 - box.x0 < 1.9) continue;
    const spot = placeAt(building.lot, (box.x0 + box.x1) / 2 - 0.5, (box.z0 + box.z1) / 2);
    const at = fromCity(city, spot.x, spot.z);
    const place = { ...at, y: city.y + box.y0 + 1.85 };
    const wings = far.findDoor(place);
    assert.ok(wings?.partner, `landmark ${building.lot.number} has a door with one wing`);
    const shut = far.getSolids(at.x, at.z).length;
    far.useDoor(wings);
    const view = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 6000);
    view.position.set(at.x, place.y, at.z);
    for (let i = 0; i < 10; i++) far.update(view, view.position, 0.1);
    assert.equal(far.getSolids(at.x, at.z).length, shut - 2, 'both wings are out of the way');
    far.useDoor(wings);
    for (let i = 0; i < 10; i++) far.update(view, view.position, 0.1);
    assert.equal(far.getSolids(at.x, at.z).length, shut);
    found++;
  }
  assert.ok(found >= 4, `${found} double doors`);
});

test('no grass grows on any sidewalk, street or plot', () => {
  for (const edge of network.edges) for (const side of [-1, 1]) for (let along = 1; along < edge.length; along += 3) for (const more of [-1, 0.5, 2, layout.network.walk - 0.1]) {
    const { x, z } = spotOnEdge(edge, along, side * (network.half + more));
    assert.equal(layout.greenAt(x, z), null, `${x.toFixed(1)}, ${z.toFixed(1)}`);
    const spot = fromCity(memphis, x, z);
    assert.ok(cities.isCovered(spot.x, spot.z), 'the grass of the fields stays out as well');
  }
  assert.ok(Array.from({ length: 2000 }, (_, i) => layout.greenAt(-380 + (i % 50) * 5, -140 + Math.floor(i / 50) * 7)).some((height) => height !== null), 'but it grows beside winding streets');
});

test('nothing on a house or a street flickers: no two faces that differ lie in the same plane', () => {
  houses.forEach((house, i) => {
    if (i % 4) return;
    for (const level of [0, 1, 2]) assert.deepEqual(findFights(house.build(level)), [], `house ${i}, level ${level}`);
  });
  for (const alley of layout.alleys.slice(0, 40)) for (const detail of [0, 1]) assert.deepEqual(findFights(settle(buildAlley(alley, detail))), []);
});

test('chance gives the town some of every kind of building, and each fits its plot', () => {
  const scattered = layout.places.filter(({ isScattered }) => isScattered);
  for (const { number, isOpen } of memphis.mix.choices) if (!isOpen) assert.ok(scattered.some((place) => place.number === number), `no ${LANDMARKS[number].name}`);
  for (const { number, isOpen } of memphis.mix.choices) if (!isOpen) {
    const copies = scattered.filter((place) => place.number === number);
    assert.equal(new Set(copies.map(({ isFlipped, layout: own }) => `${isFlipped}${own}`)).size, Math.min(4, copies.length), `${LANDMARKS[number].name}: copies that are alike`);
  }
  assert.ok(scattered.length > 50 && scattered.length < layout.lots.length, `${scattered.length} among ${layout.lots.length} houses`);
  assert.ok(layout.alleys.filter(({ isMarket }) => isMarket).length > 3, 'hardly any markets');
  const between = memphis.road / 2 + memphis.sidewalk;
  scattered.forEach((place, i) => {
    const own = { ...placeAt(place, (place.area[0] + place.area[1]) / 2, (place.area[2] + place.area[3]) / 2), turn: place.turn, width: place.width, depth: place.depth };
    for (const x of [-0.5, 0, 0.5]) for (const z of [-0.5, 0, 0.5]) {
      const spot = placeAt(own, x * own.width, z * own.depth);
      assert.ok(network.findRoad(spot.x, spot.z).away > between - 0.3, `${LANDMARKS[place.number].name} stands on a sidewalk`);
    }
    for (const lot of layout.lots) assert.ok(!collide(lot, own, -0.05), `${LANDMARKS[place.number].name} overlaps a house`);
    for (const other of scattered.slice(i + 1)) assert.ok(!collide({ ...placeAt(other, 0, (other.area[2] + other.area[3]) / 2), turn: other.turn, width: other.width, depth: other.depth }, own, -0.05), 'two buildings overlap');
  });
});

test('every street has a name of its own, and only the National Mall has signs', () => {
  const names = [...layout.streets.values()];
  assert.ok(names.length > 15 && new Set(names).size === names.length, names.join());
  assert.ok(names.every((name) => name.length <= 18 && /^[A-Z][a-z]+( [A-Z][a-z]+)+$/.test(name)), names.join());
  assert.ok(town.signs.length >= 4, `${town.signs.length} signs`);
  for (const { x, z, names: [one, other] } of town.signs) {
    assert.ok(Math.abs(z) < 60 && Math.abs(x) < 230, `a sign at ${x.toFixed()}, ${z.toFixed()}, which is no dense centre: ${town.densityAt(x, z).toFixed(2)}`);
    assert.ok(one !== other);
    const { away } = network.findRoad(x, z);
    assert.ok(away > network.half + 0.3 && away < network.half + network.walk, 'it stands on a sidewalk');
  }
});
