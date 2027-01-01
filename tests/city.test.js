// City tests: the city file, streets, houses, and walking through them. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { PATTERN } from '../script/blocks.js';
import { buildHouse, colorGap } from '../script/buildings.js';
import { createWedge, findHidden, isInView, lookAround, OUTSIDE } from '../script/culling.js';
import { createCities } from '../script/cities.js';
import { openCities, PLOT } from '../script/cityDecompresser.js';
import { depthInCity, fromCity, layOutCity, listCityPlants, toCity } from '../script/cityLayout.js';
import { BUILDINGS, CHUNK, CITY, HOUSE, INTERIOR, PHYSICS, PLANTS } from '../script/config.js';
import { PLANT_NUMBERS } from '../script/flora.js';
import { overlaps } from '../script/rooms.js';
import { createPlayerPhysics } from '../script/playerPhysics.js';
import { buildChunkShape, loadTerrain, readTileGround, TILE_SIZE } from '../script/proceduralGenerator.js';
import { createWorldOrigin } from '../script/worldOrigin.js';
import { cityDir, packCities, readCitySources } from '../tools/compileCities.js';

const file = new Uint8Array(await readFile(new URL('cities.bin', cityDir)));
const source = openCities(file);
const [memphis] = source.findCities(0, 0, 100);
const layout = layOutCity(memphis);

const origin = createWorldOrigin();
const cities = createCities(new THREE.Scene(), origin, file);
const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 6000);
camera.rotation.order = 'YXZ';
/** Puts the camera somewhere, as the game does every frame. @param {number} x @param {number} y @param {number} z local position @param {number} [yaw] @param {number} [pitch] @param {number} [seconds] */
function lookFrom(x, y, z, yaw = 0, pitch = 0, seconds = 0) {
  camera.position.set(x, y, z);
  camera.rotation.set(pitch, yaw, 0);
  camera.updateMatrixWorld();
  return cities.update(camera, camera.position, seconds);
}
lookFrom(0, 30, 0);
/** Somebody who stands at a spot of Memphis. @param {number} x @param {number} z @param {number} height above the streets */
function putPerson(x, z, height) {
  const physics = createPlayerPhysics((atX, atZ, feet) => cities.getGround(atX, atZ, feet) ?? { height: memphis.y, slopeX: 0, slopeZ: 0 }, cities.getSolids);
  const feet = { ...fromCity(memphis, x, z), y: memphis.y + height };
  return {
    /** @param {number} speedX @param {number} speedZ in the city's own directions @param {number} seconds @param {() => void} [each] */
    walk(speedX, speedZ, seconds, each) {
      const [from, to] = [fromCity(memphis, 0, 0), fromCity(memphis, speedX, speedZ)];
      for (let time = 0; time < seconds; time += 1 / 60) {
        physics.update(feet, { x: to.x - from.x, z: to.z - from.z }, false, 1 / 60);
        each?.();
      }
    },
    where: () => ({ ...toCity(memphis, feet.x, feet.z), y: feet.y - memphis.y }),
  };
}
const houses = layout.lots.map((lot) => ({ lot, ...buildHouse(lot) }));

test('cities.bin is up to date with its plan, and tiny', async () => {
  assert.deepEqual(packCities(await readCitySources()), file, 'run: npm run cities');
  assert.ok(file.length < layout.lots.length * 2, `${file.length} bytes for ${layout.lots.length} houses`);
  assert.throws(() => openCities(new Uint8Array([1, 2, 3, 4, 5])), /Not a city/);
  assert.equal(source.findCities(90000, 0, 5000).length, 0);
});

test('the city is a blob of blocks, with streets around each and none twice', () => {
  assert.ok(layout.blocks.length > 12 && layout.lots.length > 60);
  assert.equal(new Set(layout.roads.map(({ x0, z0 }) => `${x0},${z0}`)).size, layout.roads.length);
  for (const { x0, x1, z0, z1 } of layout.blocks) assert.ok(layout.blocks.every((other) => (other.x0 === x0 && other.z0 === z0) || other.x0 >= x1 || other.x1 <= x0 || other.z0 >= z1 || other.z1 <= z0));
  const used = memphis.plots.filter((plot) => plot !== PLOT.empty).length;
  assert.equal(layout.lots.length, used);
  const there = fromCity(memphis, 30, -80);
  const back = toCity(memphis, there.x, there.z);
  assert.ok(Math.hypot(back.x - 30, back.z + 80) < 1e-9);
});

test('planters stand at even distances, with a tree between two shrubs', () => {
  const plants = listCityPlants(memphis);
  assert.equal(plants.length, layout.planters.length * 3 + layout.gardens.length * 9);
  const kindOf = (/** @type {number} */ id) => id >> 12;
  for (const planter of layout.planters) {
    const [tree, ...shrubs] = planter.plants;
    assert.ok(kindOf(tree) <= 2 && shrubs.length === 2 && shrubs.every((id) => kindOf(id) === 3));
    assert.ok(houses.every(({ body }) => planter.x < body.x0 || planter.x > body.x1 || planter.z < body.z0 || planter.z > body.z1), 'a planter in a house');
  }
  const row = layout.planters.filter(({ isLong, z }) => isLong && z === layout.planters[0].z).map(({ x }) => x).sort((a, b) => a - b);
  assert.ok(Math.abs(row[1] - row[0] - memphis.planters) < 1e-9);
});

test('houses stay on their plots, whatever the number, and look the same every time', () => {
  for (const { lot, levels, body } of houses) {
    assert.deepEqual(buildHouse(lot).levels, levels);
    assert.ok(body.x0 >= lot.x - lot.width / 2 && body.x1 <= lot.x + lot.width / 2 && body.z0 >= lot.z - lot.depth / 2 && body.z1 <= lot.z + lot.depth / 2);
    assert.ok(levels[0].length > levels[1].length && levels[1].length > levels[2].length && levels[2].length <= 3);
    const room = 0.15; // only the edge of the roof's cloth may reach over
    for (const block of levels.flat()) assert.ok(block.x0 >= lot.x - lot.width / 2 - room && block.x1 <= lot.x + lot.width / 2 + room && block.z0 >= lot.z - lot.depth / 2 - room && block.z1 <= lot.z + lot.depth / 2 + room, 'something stands on another plot');
    for (const block of levels.flat()) assert.ok(block.x1 > block.x0 && block.y1 > block.y0 && block.z1 > block.z0 && block.color.every((channel) => channel >= 0 && channel <= 255));
  }
  assert.ok(new Set(houses.map(({ wall }) => wall.map(Math.round).join())).size > houses.length * 0.8, 'houses are painted too much alike');
  const wood = houses.map(({ levels }) => levels[0].filter(({ pattern }) => pattern === PATTERN.wood).length);
  assert.ok(wood.filter((count) => count > 5).length > houses.length * 0.9, 'nearly every house has furniture');
});

test('every house has all required things, each in a place of its own', () => {
  const wanted = Array.from({ length: 1500 }, (_, i) => buildHouse({ ...layout.lots[0], plot: PLOT.firstKind + (i % BUILDINGS.length), faces: i % 2 ? 1 : -1, seed: i * 7919 }));
  let hidden = 0;
  let beds = 0;
  for (const { things, entrance, floors } of [...houses, ...wanted]) {
    for (const { name, count: [low], awayFromDoor } of INTERIOR.required) {
      const own = things.filter((thing) => thing.name === name);
      assert.ok(own.length >= low, `a house without enough of: ${name}`);
      if (awayFromDoor) assert.ok(own.every(({ floor, area }) => floor > 0 || !overlaps(area, entrance)), `${name} right behind the front door`);
    }
    for (const { name, floor, area } of things) {
      if (name !== 'bed' && name !== 'mattress') continue;
      beds++;
      if (floor > 0 || floors.length > 1 || area.z1 < entrance.z0) hidden++;
    }
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => assert.ok(a.floor !== b.floor || !overlaps(a.area, b.area), `${a.name} stands in ${b.name}`)));
  }
  console.log(`${((hidden / beds) * 100).toFixed(0)}% of all beds lie upstairs or behind the entrance`);
});

/** Floors of a house on which somebody who comes in cannot walk to the next stairs, or into one of the rooms. @param {ReturnType<typeof buildHouse>} house */
function findBlockedFloors({ levels, surfaces, lamps, floors, body }) {
  const step = 0.1;
  const flights = surfaces.filter(({ slope }) => slope);
  const [width, depth] = [Math.ceil((body.x1 - body.x0) / step), Math.ceil((body.z1 - body.z0) / step)];
  const spotAt = (/** @type {number} */ x, /** @type {number} */ z) => Math.round((z - body.z0) / step) * width + Math.round((x - body.x0) / step);
  /** Just before the first step, or just after the last. @param {typeof flights[0]} flight @param {boolean} isTop */
  const besideStairs = ({ x0, x1, z0, z1, slope = 0 }, isTop) => spotAt((slope > 0) === isTop ? x1 + 0.45 : x0 - 0.45, (z0 + z1) / 2);
  const door = /** @type {import('../script/blocks.js').Block} */ (levels[0].find(({ pattern }) => pattern === PATTERN.door));
  const doorZ = (door.z0 + door.z1) / 2;
  return floors.map((_, floor) => floor).filter((floor) => {
    const base = lamps[floor * 2].floor;
    const isTaken = new Uint8Array(width * depth);
    for (const { x0, x1, y0, y1, z0, z1, solid } of levels[0]) {
      if (!solid || y1 <= base + PHYSICS.stepUp || y0 >= base + PHYSICS.tall) continue;
      const [west, north] = [Math.max(0, Math.floor((x0 - 0.4 - body.x0) / step)), Math.max(0, Math.floor((z0 - 0.4 - body.z0) / step))];
      const [east, south] = [Math.min(width, Math.ceil((x1 + 0.4 - body.x0) / step)), Math.min(depth, Math.ceil((z1 + 0.4 - body.z0) / step))];
      for (let row = north; row < south; row++) for (let column = west; column < east; column++) {
        const [x, z] = [body.x0 + column * step, body.z0 + row * step];
        if (Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < PHYSICS.body - 0.02) isTaken[row * width + column] = 1;
      }
    }
    const queue = [floor ? besideStairs(flights[floor - 1], true) : spotAt((door.x0 + door.x1) / 2, doorZ + Math.sign((body.z0 + body.z1) / 2 - doorZ) * 0.7)];
    const seen = new Uint8Array(width * depth);
    for (let spot = queue.pop(); spot !== undefined; spot = queue.pop()) {
      if (spot < 0 || spot >= seen.length || isTaken[spot] || seen[spot]) continue;
      seen[spot] = 1;
      queue.push(spot - 1, spot + 1, spot - width, spot + width);
    }
    const isOpen = lamps.slice(floor * 2, floor * 2 + 2).every(({ room }) => {
      let free = 0;
      for (let z = room.z0; z < room.z1; z += 0.2) for (let x = room.x0; x < room.x1; x += 0.2) free += seen[spotAt(x, z)];
      return free > 30;
    });
    return !isOpen || !seen[besideStairs(flights[floor], false)];
  });
}

test('furniture never blocks the way to a room or the stairs', () => {
  for (let i = 0; i < 300; i++) {
    const house = buildHouse({ ...layout.lots[0], plot: PLOT.firstKind + (i % BUILDINGS.length), faces: i % 2 ? 1 : -1, seed: i * 7919 });
    assert.deepEqual(findBlockedFloors(house), [], `house ${i}`);
  }
  houses.forEach((house, i) => assert.deepEqual(findBlockedFloors(house), [], `house ${i} of Memphis`));
});

test('floors stand out from the walls, roofs are open, and every room has a lamp', () => {
  for (const { floors, wall, lamps, levels, surfaces, body } of houses) {
    assert.ok(floors.every((color) => colorGap(color, wall) > INTERIOR.floorGap - 15));
    assert.equal(lamps.length, floors.length * 2);
    for (const { x, y, z, floor, room } of lamps) assert.ok(x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1 && y > floor + 2);
    const roof = Math.max(...surfaces.filter(({ slope }) => !slope).map(({ y }) => y));
    const [middleX, middleZ] = [(body.x0 + body.x1) / 2, (body.z0 + body.z1) / 2];
    for (const level of levels) assert.ok(level.every((block) => block.y1 <= roof + 1e-9 || block.x0 > middleX || block.x1 < middleX || block.z0 > middleZ || block.z1 < middleZ), 'something lies over the terrace');
    assert.ok(levels[0].some(({ pattern }) => pattern === PATTERN.door) && levels[0].some(({ pattern }) => pattern === PATTERN.glass));
  }
});

test('from a room, only what its openings show is drawn', () => {
  const everywhere = [[0, 1, 0, 1e6]]; // one plane that everything lies inside of
  let closed = 0;
  for (const { portals, lamps, levels } of houses) {
    for (const [room, { x, y, z }] of lamps.entries()) {
      const eye = { x, y: y - 0.7, z };
      const open = lookAround(portals, room, eye, everywhere, false);
      const shut = lookAround(portals, room, eye, everywhere, true);
      assert.ok(open.rooms.has(room) && open.rooms.has(room ^ 1), 'the other room shows through the opening between them');
      assert.ok(shut.outside.length <= open.outside.length && shut.rooms.size <= open.rooms.size);
      // Looking straight at the ceiling's far corner, away from every hole, nothing outside can be seen.
      if (!lookAround(portals, room, eye, [[0, 0, 1, -z - 500]], false).outside.length) closed++;
      // Whatever is seen outside lies behind an opening: every view holds the far side of one of them.
      for (const view of open.outside) assert.ok(portals.some((portal) => portal.b === OUTSIDE && isInView(view, portal)));
    }
    assert.ok(levels[0].filter(({ part = -1 }) => part >= 0).every(({ part = -1 }) => part < lamps.length));
  }
  assert.ok(closed > 0);
  // A view through a small window is narrow.
  const pane = { x0: -0.5, x1: 0.5, y0: 1, y1: 2, z0: -0.1, z1: 0.1, a: 0, b: OUTSIDE, isDoor: false };
  const { outside: [view] } = lookAround([pane], 0, { x: 0, y: 1.5, z: 3 }, everywhere, false);
  const ball = (/** @type {number} */ x, /** @type {number} */ z) => ({ x0: x - 1, x1: x + 1, y0: 0, y1: 2, z0: z - 1, z1: z + 1 });
  assert.ok(isInView(view, ball(0, -20)) && isInView(view, ball(3, -20)) && !isInView(view, ball(12, -20)) && !isInView(view, ball(0, 20)));
});

test('a house hides only what lies fully behind it, and the wedge keeps everything in the picture', () => {
  const wall = { x0: -6, x1: 6, y0: -1, y1: 4, z0: -20, z1: -12 };
  const thing = (/** @type {number} */ x, /** @type {number} */ z, high = 3) => ({ x0: x - 2, x1: x + 2, y0: 0, y1: high, z0: z - 2, z1: z + 2 });
  const eye = { x: 0, y: 2, z: 0 };
  assert.deepEqual(findHidden(eye, [wall, thing(0, -30), thing(14, -30), thing(0, -30, 9), thing(0, -8)], [wall]), [false, true, false, false, false]);
  assert.deepEqual(findHidden({ x: 0, y: 2, z: -10 }, [wall, thing(0, -30)], [wall]), [false, false], 'from close by, somebody could look through its windows');
  for (let yaw = 0; yaw < 6.2; yaw += 0.3) {
    const wedge = createWedge(yaw, 0);
    for (let off = -0.95; off <= 0.95; off += 0.1) { // the picture reaches 47 degrees to each side, and the wedge may lag 12 behind
      assert.ok(!wedge.isOut(-Math.sin(yaw + off) * 50, -Math.cos(yaw + off) * 50, 0));
    }
    assert.ok(wedge.isOut(Math.sin(yaw) * 50, Math.cos(yaw) * 50, 5) && !createWedge(yaw, 1).isOut(Math.sin(yaw) * 50, Math.cos(yaw) * 50, 5));
  }
});

test('walls and shut doors stop the player, and open doors let them in', () => {
  let entered = 0;
  for (const { lot, levels, body } of houses.slice(0, 30)) {
    const middle = (body.x0 + body.x1) / 2;
    const front = lot.faces > 0 ? body.z1 : body.z0;
    const inside = (/** @type {{ x: number, z: number }} */ { x, z }) => x > body.x0 && x < body.x1 && z > body.z0 && z < body.z1;
    // The back wall has no door.
    const rear = putPerson(middle, lot.faces > 0 ? body.z0 - 0.5 : body.z1 + 0.5, CITY.kerb);
    rear.walk(0, lot.faces * PHYSICS.jumpSpeed, 1.5, () => assert.ok(!inside(rear.where()), 'walked through a wall'));
    // The door is where the floor reaches through the front wall.
    const sill = /** @type {import('../script/blocks.js').Block} */ (levels[0].find((block) => Math.abs(block.x1 - block.x0 - HOUSE.door[0]) < 1e-6 && Math.abs((lot.faces > 0 ? block.z1 : block.z0) - front) < 1e-6));
    const guest = putPerson((sill.x0 + sill.x1) / 2, front + lot.faces * 0.8, CITY.kerb);
    guest.walk(0, -lot.faces * 2.5, 1);
    assert.ok(!inside(guest.where()), 'walked through a shut door');
    const { x, z } = fromCity(memphis, guest.where().x, guest.where().z);
    const eyes = new THREE.Vector3(x, memphis.y + CITY.kerb + 1.85, z);
    const found = cities.findDoor(eyes, memphis.turn + (lot.faces > 0 ? 0 : Math.PI));
    assert.ok(found && !cities.findDoor(eyes, memphis.turn + (lot.faces > 0 ? Math.PI : 0)), 'only a door in front of somebody can be used');
    cities.useDoor(found);
    for (let i = 0; i < 40; i++) lookFrom(eyes.x, eyes.y, eyes.z, 0, 0, 1 / 60);
    guest.walk(0, -lot.faces * 2.5, 1);
    if (inside(guest.where()) && Math.abs(guest.where().y - CITY.kerb - 0.15) < 0.01) entered++;
  }
  assert.equal(entered, 30);
});

test('stairs lead to every floor and up to the terrace, and nobody falls back down', () => {
  const tall = houses.filter(({ floors }) => floors.length > 1);
  assert.ok(tall.length > 15 && tall.length < houses.length * 0.7, `${tall.length} tall houses`);
  for (const { surfaces, floors, body } of houses) {
    const flights = surfaces.filter(({ slope }) => slope);
    assert.equal(flights.length, floors.length);
    flights.forEach((steps, i) => {
      const [from, to] = [surfaces[i * 2].y, surfaces[i * 2 + 2].y];
      const slope = steps.slope ?? 0;
      assert.ok(Math.abs(slope) < 1, 'too steep to climb');
      const way = Math.sign(slope);
      const person = putPerson(way > 0 ? steps.x0 - 0.4 : steps.x1 + 0.4, (steps.z0 + steps.z1) / 2, from);
      person.walk(way * 2.5, 0, 2.9);
      const { x, y } = person.where();
      assert.ok(Math.abs(y - to) < 0.02, `flight ${i} got to ${y.toFixed(2)} m instead of ${to.toFixed(2)} m`);
      assert.ok(x > body.x0 && x < body.x1, 'walked off the house');
      person.walk(0, 0, 1);
      assert.ok(Math.abs(person.where().y - to) < 0.02, 'fell back down');
    });
  }
});

test('the land is level under the city, and trees grow in its planters', async () => {
  const terrain = await loadTerrain(new Uint8Array(await readFile(new URL('../assets/terrain/terrain.bin', import.meta.url))));
  const { tiles, plants } = await buildChunkShape(terrain, 0, 0, true, null, source);
  assert.ok(plants && plants.list.length / PLANT_NUMBERS === listCityPlants(memphis).length, 'everything is planted once');
  assert.ok(plants.list.filter((_, i) => i % PLANT_NUMBERS === 3).every((kind) => PLANTS[kind]));
  const heightAt = (/** @type {number} */ x, /** @type {number} */ z) => {
    const [cornerX, cornerZ] = [x + CHUNK.size / 2, z + CHUNK.size / 2];
    const [column, row] = [cornerX, cornerZ].map((value) => Math.floor(value / TILE_SIZE));
    const { positions, finest } = tiles[row * CHUNK.tilesPerSide + column];
    return readTileGround(positions, finest, cornerX - column * TILE_SIZE, cornerZ - row * TILE_SIZE).height;
  };
  for (const { x0, x1, z0, z1 } of layout.roads) {
    const { x, z } = fromCity(memphis, (x0 + x1) / 2, (z0 + z1) / 2);
    assert.ok(depthInCity(memphis, (x0 + x1) / 2, (z0 + z1) / 2) > 0);
    assert.ok(Math.abs(heightAt(x, z) - memphis.y + CITY.sink) < 0.05, `the land is ${heightAt(x, z) - memphis.y} m off under a street`);
  }
});
