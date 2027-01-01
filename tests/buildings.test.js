// Tests of the special kinds of buildings: stores, arcades, apartment houses, landmarks, office towers, courts, pools, markets and jetties. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { createPile, PATTERN } from '../script/blocks.js';
import { openBuildings } from '../script/buildingDecompresser.js';
import { buildHouse } from '../script/buildings.js';
import { ARTIFACT_NAMES } from '../tools/compileArtifacts.js';
import { openArtifacts } from '../script/artifactDecompresser.js';
import { TITLES, writeBlurb } from '../script/blurbs.js';
import { createCities } from '../script/cities.js';
import { openCities } from '../script/cityDecompresser.js';
import { fromCity, layOutCity, listCityPlants, listStalls, placeAt, pondAt, toCity } from '../script/cityLayout.js';
import { CITY, PHYSICS } from '../script/config.js';
import { OUTSIDE } from '../script/culling.js';
import { dotsOf } from '../script/font.js';
import { buildGround, listSurfaces, waterOf } from '../script/grounds.js';
import { levelOf } from '../script/housePlan.js';
import { openLandmarks } from '../script/landmarkDecompresser.js';
import { buildLandmark } from '../script/landmarks.js';
import { nameMarket, nameStore, ordinal, STORES } from '../script/names.js';
import { createPlayerPhysics } from '../script/playerPhysics.js';
import { furnishRooms } from '../script/rooms.js';
import { createRandom } from '../script/shorthands.js';
import { GAMES, STORE_SETS } from '../script/stores.js';
import { buildAlley } from '../script/streetThings.js';
import { sculpt } from '../script/sculptor.js';
import { PUPPET_PARTS, poseAt } from '../script/theatre.js';
import { designTower, TOWER_SHAPES } from '../script/towers.js';
import { createWorldOrigin } from '../script/worldOrigin.js';
import { LANDMARKS } from '../tools/compileLandmarks.js';

const read = async (/** @type {string} */ name) => new Uint8Array(await readFile(new URL(`../assets/${name}`, import.meta.url)));
const files = { cities: await read('cities/cities.bin'), buildings: await read('buildings/buildings.bin'), landmarks: await read('landmarks/landmarks.bin'), artifacts: await read('artifacts/artifacts.bin') };
const artifactFile = openArtifacts(files.artifacts);
const catalog = openBuildings(files.buildings);
const landmarkFile = openLandmarks(files.landmarks);
const source = openCities(files.cities);
const allCities = source.findCities(0, 0, 50000);
const [memphis] = source.findCities(0, 0, 50);
const layout = layOutCity(memphis);

/** Stands in for artifacts.js, which needs a worker: remembers which sculptures would be drawn. */
/** One list for each town. @type {{ model: { number: number } }[][]} */
const shownSculptures = [];
const artifacts = /** @type {import('../script/artifacts.js').Artifacts} */ (/** @type {unknown} */ ({
  ...artifactFile, levelFor: () => 1, countReady: () => 0, find: () => null,
  createField: () => {
    const number = shownSculptures.push([]) - 1;
    return { group: new THREE.Group(), fill: (/** @type {{ model: { number: number } }[]} */ list) => void (shownSculptures[number] = list), free() {} };
  },
}));

/** Everything around a place of the world. @param {number} x @param {number} z */
function visit(x, z) {
  const origin = createWorldOrigin();
  const [chunkX, chunkZ] = [Math.round(x / 2048), Math.round(z / 2048)];
  origin.moveTo(chunkX, chunkZ);
  const cities = createCities(new THREE.Scene(), origin, files, artifacts);
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 6000);
  camera.position.set(x - chunkX * 2048, 300, z - chunkZ * 2048);
  camera.updateMatrixWorld();
  cities.update(camera);
  return { cities, toLocal: (/** @type {{ x: number, z: number }} */ spot) => ({ x: spot.x - chunkX * 2048, z: spot.z - chunkZ * 2048 }) };
}

const plot = (/** @type {number} */ wide, /** @type {number} */ seed, corner = 0) => ({ x: 0, z: 0, turn: 0, width: wide * CITY.cell, depth: 4 * CITY.cell, cells: [wide, 4], special: -1, reach: 0, seed, corner });
/** What stands in each room. @param {ReturnType<typeof buildHouse>} house @param {number} seed */
const contentsOf = ({ plan }, seed) => furnishRooms(createPile(), plan, createRandom(seed ^ 0x71717));

// ============================================================================
// STORES AND APARTMENTS
// ============================================================================

test('every store sells its goods behind a door of its own, with a window and a sign on the street', () => {
  for (const kind of catalog.kinds.filter(({ store }) => store)) for (let seed = 1; seed < 40; seed++) {
    const store = STORES[kind.store - 1];
    const lot = plot(3 + (seed % 3), seed * 977, store === 'corner' ? (seed % 2 ? 1 : -1) : 0);
    const house = buildHouse(lot, kind);
    const { rooms, walls, stories } = house.plan;
    const contents = contentsOf(house, lot.seed);
    const shop = rooms.find(({ type }) => type === 'store');
    assert.ok(shop && shop.floor === 0, `${store} ${seed} has no shop`);
    const pieces = contents[shop.number];
    const wanted = new Set(STORE_SETS[store].shop.map((name) => name.split(/[*|]/)[0]));
    assert.ok(pieces.filter((name) => wanted.has(name)).length >= 2, `${store} ${seed} sells next to nothing: ${pieces}`);
    assert.ok(rooms.filter(({ floor, type }) => !floor && type === 'store').length === 1, 'a shop is one big room');
    const fronts = walls.filter(({ inner, outer }) => inner === shop.number && outer === OUTSIDE).flatMap(({ openings }) => openings.map(({ kind: sort }) => sort));
    assert.ok(fronts.includes('door') && fronts.includes('shop'));
    assert.ok(house.build(1).some(({ pattern }) => pattern === PATTERN.sign), 'no sign');
    if (store === 'corner') {
      const side = lot.corner > 0 ? 'right' : 'left';
      assert.ok(walls.some((wall) => wall.side === side && wall.openings.some(({ kind: sort }) => sort === 'shop')), 'a corner store looks around the corner');
    }
    // Above some shops somebody lives, behind a locked door. A commercial building has nothing of a home at all.
    const isLived = contents.flat().some((name) => ['bigBed', 'bed', 'mattress', 'kitchen', 'tub'].includes(name));
    assert.equal(isLived, stories > 1, `${store} ${seed}: ${contents.flat()}`);
    if (stories === 1) assert.ok(!house.plan.stairs && house.build(0).every(({ pattern }) => pattern !== PATTERN.laundry));
    assert.ok(rooms.filter(({ floor }) => !floor).every(({ type }) => ['hall', 'store', 'stock'].includes(type)));
    if (stories > 1) assert.ok(contents.flat().includes('kitchen') && contents.flat().some((name) => ['bigBed', 'bed', 'mattress'].includes(name)), `${store} ${seed}: no home above`);
  }
});

test('every floor of an apartment house is a home behind one door', () => {
  for (const kind of catalog.kinds.filter(({ flats }) => flats)) for (let seed = 1; seed < 40; seed++) {
    const lot = plot(4 + (seed % 2), seed * 631);
    const house = buildHouse(lot, kind);
    const { rooms, walls, stories } = house.plan;
    const contents = contentsOf(house, lot.seed);
    assert.ok(stories >= 3);
    for (let floor = 0; floor < stories; floor++) {
      const own = rooms.filter((room) => room.floor === floor);
      const things = own.flatMap(({ number }) => contents[number]);
      assert.ok(things.includes('kitchen') && things.includes('tub'), `floor ${floor} of ${seed}: ${things}`);
      assert.ok(things.some((name) => ['bigBed', 'bed', 'mattress'].includes(name)) && things.some((name) => ['table', 'carpet'].includes(name)));
      const [hall] = own;
      const ways = walls.filter((wall) => wall.floor === floor && wall.outer !== OUTSIDE && (wall.inner === hall.number || wall.outer === hall.number)).flatMap(({ openings }) => openings);
      assert.deepEqual(ways.map(({ kind: sort }) => sort), ['door'], 'one front door for each home');
    }
  }
});

test('names fit on signs, every letter can be written, and there are many', () => {
  const random = createRandom(5);
  const names = new Set();
  for (let i = 0; i < 900; i++) names.add(nameStore(STORES[i % STORES.length], random));
  for (const text of [...names, nameMarket(55), ...catalog.towers.map(({ name }) => name)]) {
    assert.ok(text.length <= 30 && [...text].every((letter) => letter === ' ' || dotsOf(letter)), `"${text}" cannot be written`);
  }
  assert.ok(names.size > 150, `${names.size} names`);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 21, 55, 112].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '21st', '55th', '112th']);
  assert.equal(nameMarket(55), '55th Avenue Market!');
});

test('Memphis has some of everything, but mostly homes', () => {
  const { cities } = visit(0, 0);
  const town = [...cities.shown.values()].find(({ city }) => city === memphis || (city.x === 0 && city.z === 0));
  assert.ok(town);
  const stores = new Set(town.houses.map(({ kind }) => kind.store));
  for (let store = 0; store <= STORES.length; store++) assert.ok(stores.has(store), `no ${STORES[store - 1]}`);
  const share = town.houses.filter(({ kind }) => kind.store).length / town.houses.length;
  assert.ok(share > 0.04 && share < 0.2, `${(share * 100).toFixed(0)}% stores`);
  assert.ok(town.houses.some(({ kind }) => kind.flats) && new Set(town.houses.map(({ kind }) => kind.craft)).size > 4);
  assert.ok(town.houses.filter(({ kind }) => STORES[kind.store - 1] === 'corner').length < 8, 'too many corner stores');
  for (const { lot, kind } of town.houses) if (STORES[kind.store - 1] === 'corner') assert.ok(lot.corner, 'a corner store that is not at a corner');
  const machines = town.houses.flatMap((house) => (STORES[house.kind.store - 1] === 'arcade' ? house.getInside().machines : []));
  assert.ok(machines.length > 3 && machines.every(({ extra }) => extra < GAMES));
});

// ============================================================================
// PLACES TO PLAY, AND MARKETS
// ============================================================================

test('a court of each kind stands on free ground, and a pool can be entered and left on foot', () => {
  assert.deepEqual([...new Set(layout.grounds.map(({ sort }) => sort))].sort(), ['pool', 'seker', 'station', 'tennis']);
  for (const ground of layout.grounds) for (const { x0, x1, z0, z1 } of buildGround(ground, 0)) {
    assert.ok(x0 > -ground.width / 2 - 0.3 && x1 < ground.width / 2 + 0.3 && z0 > -ground.depth / 2 - 0.3 && z1 < ground.depth / 2 + 0.3, `${ground.sort}: something stands on another plot`);
  }
  const pool = layout.grounds.find(({ sort }) => sort === 'pool');
  const water = pool && waterOf(pool);
  assert.ok(pool && water && listSurfaces(pool).length > 5);
  const { cities, toLocal } = visit(0, 0);
  const local = (/** @type {number} */ x, /** @type {number} */ z) => {
    const spot = placeAt(pool, x, z);
    return toLocal(fromCity(memphis, spot.x, spot.z));
  };
  const physics = createPlayerPhysics((x, z, feet) => cities.getGround(x, z, feet), cities.getSolids);
  const feet = { ...local(0, pool.depth / 2), y: memphis.y + CITY.kerb };
  /** @param {number} x @param {number} z */
  const walkTo = (x, z) => {
    const goal = local(x, z);
    for (let i = 0; i < 1500 && Math.hypot(goal.x - feet.x, goal.z - feet.z) > 0.15; i++) {
      const away = Math.hypot(goal.x - feet.x, goal.z - feet.z);
      physics.update(feet, { x: ((goal.x - feet.x) / away) * 2.5, z: ((goal.z - feet.z) / away) * 2.5 }, false, 1 / 60);
    }
    assert.ok(Math.hypot(goal.x - feet.x, goal.z - feet.z) < 0.2, `stuck on the way to ${x}, ${z}, at height ${(feet.y - memphis.y).toFixed(2)}`);
  };
  walkTo(0, 3.4); // up the steps
  assert.ok(feet.y - memphis.y > 1.3);
  walkTo(-10.1, 2);
  walkTo(-10.1, -5.1); // down the steps into the water
  walkTo(0, -3);
  assert.ok((cities.getWater(feet.x, feet.z) ?? 0) - feet.y > 0.8, 'the water is deep enough to swim');
  walkTo(-10.1, -5.1);
  walkTo(-10.1, 2.4); // and out again
  assert.ok(feet.y - memphis.y > 1.3 && cities.getWater(feet.x, feet.z) === null);
});

test('only some boulevards are markets, with full stalls and a sign at both ends', () => {
  const boulevards = layout.alleys.filter(({ sort }) => sort === 'boulevard');
  const markets = boulevards.filter(({ market }) => market);
  assert.ok(markets.length > 2 && markets.length < boulevards.length / 2, `${markets.length} of ${boulevards.length}`);
  assert.equal(new Set(markets.map(({ market }) => market)).size, markets.length, 'two markets with one name');
  for (const market of markets) {
    const signs = buildAlley(market, 0).filter(({ pattern }) => pattern === PATTERN.sign);
    assert.ok(signs.length >= listStalls(market).length + 4);
  }
});

// ============================================================================
// LANDMARKS AND TOWERS
// ============================================================================

test('every landmark stands somewhere, gets simpler from far away, and has floors under its doors', () => {
  const placed = new Set(allCities.flatMap((city) => layOutCity(city).places.filter(({ tower }) => tower < 0).map(({ number }) => number)));
  assert.equal(placed.size, LANDMARKS.length);
  for (const city of allCities) for (const place of layOutCity(city).places) {
    if (place.tower >= 0) continue;
    const { name } = LANDMARKS[place.number];
    const building = buildLandmark(place, landmarkFile, artifactFile.artifacts);
    const levels = [0, 1, 2].map((level) => building.build(level));
    assert.ok(levels[0].length >= levels[1].length && levels[1].length >= levels[2].length && levels[2].length < 500, `${name}: ${levels.map(({ length }) => length)}`);
    for (const { x0, x1, y0, y1, z0, z1, color, part } of levels.flat()) assert.ok(x1 > x0 && y1 > y0 && z1 > z0 && color?.length === 3 && part < building.plan.rooms.length, `${name} has a broken block`);
    for (const { a, b, isDoor, ...door } of building.portals) {
      if (!isDoor || b !== OUTSIDE) continue;
      const floor = building.plan.rooms[a];
      assert.ok(Math.abs(door.y0 - floor.base) < 0.15, `${name}: a door that hangs in the air`);
    }
  }
});

/** The National Mall, seen from above. */
function visitMall() {
  const { cities, toLocal } = visit(250, -455);
  const town = [...cities.shown.values()].find(({ city }) => city.sites.length > 5);
  assert.ok(town);
  const find = (/** @type {string} */ name) => {
    const found = town.landmarks.find(({ lot }) => lot.tower < 0 && LANDMARKS[lot.number].name === name);
    assert.ok(found, `no ${name}`);
    return found;
  };
  return { cities, toLocal, town, find };
}

test('the halls on the Mall can be walked into, down to the theatre, and nobody gets into the Parliament or the throne hall', () => {
  const { cities, toLocal, town, find } = visitMall();
  const doorsOf = (/** @type {string} */ name) => find(name).getInside().doors.length;
  assert.equal(doorsOf('Parliament of Aegypt'), 0);
  assert.ok(['Treasury of Aegypt', 'National Museum of Aegypt', 'Palace of the Pharaoh', 'National Aegyptian Stock Exchange'].map(doorsOf).every((count) => count > 0));
  /** Opens the door and walks a way through the building. @param {string} name @param {number[][]} way x and z in its own metres, the first in front of the door */
  const walk = (name, way) => {
    const { lot, getInside, plan } = find(name);
    const local = (/** @type {number[]} */ [x, z]) => {
      const spot = placeAt(lot, x, z);
      return toLocal(fromCity(town.city, spot.x, spot.z));
    };
    const physics = createPlayerPhysics((x, z, feet) => cities.getGround(x, z, feet), cities.getSolids);
    const feet = { ...local(way[0]), y: town.city.y + 3 };
    for (let i = 0; i < 60; i++) physics.update(feet, { x: 0, z: 0 }, false, 1 / 60);
    const [door] = getInside().doors;
    cities.useDoor({ door, city: town.city, lot });
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 6000);
    camera.position.set(feet.x, feet.y + 1.8, feet.z);
    camera.updateMatrixWorld();
    for (let i = 0; i < 40; i++) cities.update(camera, camera.position, 1 / 60);
    for (const spot of way.slice(1)) {
      const goal = local(spot);
      for (let i = 0; i < 1400 && Math.hypot(goal.x - feet.x, goal.z - feet.z) > 0.2; i++) {
        const away = Math.hypot(goal.x - feet.x, goal.z - feet.z);
        physics.update(feet, { x: ((goal.x - feet.x) / away) * 3, z: ((goal.z - feet.z) / away) * 3 }, false, 1 / 60);
      }
      assert.ok(Math.hypot(goal.x - feet.x, goal.z - feet.z) < 0.3, `${name}: stuck on the way to ${spot}`);
    }
    assert.ok(plan.rooms.some(({ base }) => Math.abs(feet.y - town.city.y - base) < 0.06), `${name}: not on a floor`);
  };
  walk('Treasury of Aegypt', [[0, 10.4], [0, 5], [-6, 5.4]]);
  walk('National Museum of Aegypt', [[0, 13], [0, 8.8], [-4, 4], [-10, 2.2], [-4, 4], [4, 4.6], [10, 2.4], [12.4, -2.5], [18, -3], [18, -12], [18, -25], [18, -28.5], [13, -28.5], [0.5, -28.5]]);
  walk('Palace of the Pharaoh', [[-66.5, 31], [-72, 31], [-82, 24], [-82, 15], [-77, 10], [-77, -10], [-82, -12], [-82, -18]]);
});

test('sculptures in a room are drawn from every side of it', () => {
  const { cities, toLocal, town, find } = visitMall();
  const { lot } = find('National Museum of Aegypt');
  const sphinx = ARTIFACT_NAMES.indexOf('sphinx');
  for (const [x, z] of [[-24.4, -12], [-24.4, -44], [-18, -30], [-33, -27]]) {
    const own = [[x, z], [-24.4, -30]].map(([atX, atZ]) => {
      const spot = placeAt(lot, atX, atZ);
      return toLocal(fromCity(town.city, spot.x, spot.z));
    });
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.05, 6000);
    camera.position.set(own[0].x, town.city.y + 4, own[0].z);
    camera.lookAt(own[1].x, town.city.y + 3, own[1].z);
    camera.updateMatrixWorld();
    for (let i = 0; i < 30; i++) cities.update(camera, camera.position, 1 / 60);
    assert.ok(shownSculptures.flat().some(({ model }) => model.number === sphinx), `the sphinx is missing from ${x}, ${z}`);
  }
});

test('nothing from outside cuts through a room', () => {
  landmarkFile.landmarks.forEach(({ items, rooms }, number) => {
    for (const { room, shape, x, y, z, wide, high, deep, turn, mirror } of items) {
      if (room >= 0 || shape > 1) continue;
      const [halfX, halfZ] = (turn % 2 ? [deep, wide] : [wide, deep]).map((value) => value / 2);
      for (const at of mirror ? [x, -x] : [x]) for (const own of rooms) {
        if (own.base < 0) continue; // a cellar lies under the paving
        const shared = [Math.min(at + halfX, own.x1) - Math.max(at - halfX, own.x0), Math.min(y + high, own.top) - Math.max(y, own.base), Math.min(z + halfZ, own.z1) - Math.max(z - halfZ, own.z0)];
        assert.ok(shared.some((value) => value < 0.3), `${LANDMARKS[number].name}: something at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)} sticks into a room`);
      }
    }
  });
});

test('statues are low-poly, closed, and light to draw; jars and jewels stay smooth', () => {
  for (const name of ['seatedKing', 'sphinx', 'queen', 'horusHead']) {
    const { clays, facets } = artifactFile.artifacts[ARTIFACT_NAMES.indexOf(name)];
    const near = sculpt(clays, 1, facets);
    const count = near.positions.length / 9;
    assert.ok(facets > 0 && count <= facets + 1 && count > facets * 0.9, `${name}: ${count} triangles`);
    for (let i = 0; i < near.normals.length; i += 9) assert.ok(near.normals[i] === near.normals[i + 3] && near.normals[i + 1] === near.normals[i + 7], 'one shade for each triangle');
    assert.ok(sculpt(clays, 3, facets).positions.length < near.positions.length / 3);
  }
  assert.equal(artifactFile.artifacts[ARTIFACT_NAMES.indexOf('amphora')].facets, 0);
});

test('the film ends with Seth on his knees and a nod from Horus, and every board has words that fit', () => {
  for (const [who, parts] of Object.entries(PUPPET_PARTS)) for (const [part, number] of Object.entries(parts)) {
    const name = ARTIFACT_NAMES[number];
    assert.ok(name && (part === 'weapon' ? ['khopesh', 'forkedSpear'].includes(name) : name.toLowerCase().endsWith(part.toLowerCase()) && name.startsWith('seth') === (who === 'seth')), `${who} ${part} is ${name}`);
  }
  assert.ok(poseAt(33, -1).hip < 0.55 && poseAt(33, 1).hip > 0.9 && poseAt(34.9, 1).nod > 0.5 && poseAt(37, 1).nod < 0.05);
  TITLES.forEach((title, number) => {
    const page = writeBlurb(number);
    assert.ok(page.title === title && page.text.length < 380 && [...page.text].every((letter) => letter === ' ' || dotsOf(letter)));
  });
});

test('pyramids are as big as the real ones, and can be stood on', () => {
  const city = allCities.find(({ x }) => x === -11253);
  assert.ok(city);
  const { cities, toLocal } = visit(city.x, city.z);
  const heightAt = (/** @type {number} */ x, /** @type {number} */ z) => {
    const spot = toLocal(fromCity(city, x, z));
    return (cities.getGround(spot.x, spot.z)?.height ?? -Infinity) - city.y;
  };
  assert.ok(Math.abs(heightAt(0, 0) - 146.6) < 0.5);
  assert.ok(Math.abs(heightAt(57.6, 10) - 73.3) < 0.5 && Math.abs(heightAt(-10, -57.6) - 73.3) < 0.5);
  const spot = toLocal(fromCity(city, 57.6, 10));
  const { slopeX = 0, slopeZ = 0 } = cities.getGround(spot.x, spot.z) ?? {};
  assert.ok(slopeX < -1.2 && Math.abs(slopeZ) < 0.01 && slopeX > -Math.tan((89 * Math.PI) / 180) && Math.atan(-slopeX) * 57.3 > PHYSICS.steepestWalk, 'too steep to walk up');
});

test('each company has a tower that costs little from far away and carries its name', () => {
  assert.ok(catalog.towers.length >= 5 && catalog.towers.some(({ name }) => name === 'Aegyptopetrol'));
  assert.equal(new Set(catalog.towers.map(({ shape }) => shape)).size, TOWER_SHAPES.length);
  for (const tower of catalog.towers) {
    const place = { x: 0, z: 0, turn: 0, number: 0, tower: 0, width: 48, depth: 36, seed: 4, area: [], isPaved: true, ponds: [], groves: [], clear: [], trees: [] };
    const building = buildLandmark(place, designTower(tower, 48, 36), artifactFile.artifacts);
    const far = building.build(2);
    assert.ok(far.length < 90, `${tower.name}: ${far.length} blocks`);
    const high = Math.max(...far.map(({ y1 }) => y1));
    assert.ok(high > 60 && high < 130 && high < building.top + 1, `${tower.name} is ${high.toFixed(0)} m high`);
    assert.ok(far.filter(({ pattern }) => pattern === PATTERN.sign).length >= 3);
    assert.ok(building.build(0).some(({ pattern }) => pattern === PATTERN.door));
  }
});

// ============================================================================
// WATER
// ============================================================================

test('the reserve has ponds with plants in the right places, and jetties reach the river', () => {
  const reserve = allCities.find((city) => city.sites.some(({ ponds }) => ponds.length));
  assert.ok(reserve);
  const own = layOutCity(reserve);
  const plants = listCityPlants(reserve);
  const counts = { lotus: 0, papyrus: 0, trees: 0 };
  for (const { x, z, id } of plants) {
    const spot = toCity(reserve, x, z);
    const deep = pondAt(own, spot.x, spot.z);
    if (id >> 12 === 5) { counts.lotus++; assert.ok(deep > 0.5, 'a lotus on land'); }
    if (id >> 12 === 4) { counts.papyrus++; assert.ok(deep > 0, 'papyrus on dry land'); }
    if (id >> 12 <= 2) { counts.trees++; assert.ok(deep < 0.35, 'a tree in the water'); }
  }
  assert.ok(counts.lotus > 20 && counts.papyrus > 40 && counts.trees > 60, JSON.stringify(counts));
  const landing = allCities.find(({ dock }) => dock);
  assert.ok(landing);
  const { lots } = layOutCity(landing);
  const docks = lots.filter(({ dock }) => dock);
  assert.ok(docks.length > 4 && docks.length < lots.length && docks.every(({ dock = 0 }) => dock > 12 && dock < 30));
  const house = buildHouse(docks[0], catalog.kinds[landing.house - 1]);
  const { dock = 0, depth } = docks[0];
  assert.ok(house.surfaces.some(({ z0, y }) => Math.abs(z0 + depth / 2 + dock - 0.1) < 0.01 && y > CITY.kerb), 'nobody can walk on the jetty');
  assert.ok(levelOf(0) > CITY.kerb);
});
