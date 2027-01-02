// Cities: draws the streets, buildings and street things near the camera, and tells the player where floors, walls and doors are.
// Everything is a block (blocks.js). Blocks become lists of numbers once, and a whole city is drawn as five meshes: cubes, round shapes, blossoms, glass, and the triangles of its streets.
// Which lists are handed to the graphics card is chosen again whenever the camera sees something else; see culling.js.
import * as THREE from 'three';
import { BLOSSOM_BLOCK, CUBE_BLOCK, isClear, PART, PATTERN, simplify, TAPER_BLOCK } from './blocks.js';
import { openBuildings } from './buildingDecompresser.js';
import { buildHouse, findCasters } from './buildings.js';
import { openCities } from './cityDecompresser.js';
import { layOutCity, placeAt, placeFrom, toCity } from './cityLayout.js';
import { createBlossomMaterial, createCubeMaterial, createGlassMaterial, createRoundMaterial, createStreetMaterial, createTaperMaterial, openDoors } from './cityMaterial.js';
import { ARCADE, CITY, HOUSE, INTERIOR, SHADOWS, VIEW } from './config.js';
import { CULLING, findHidden, isInView, lookAround, OUTSIDE, turnView } from './culling.js';
import { settle } from './layers.js';
import { setLamps, setShadowBuildings, setStreetLamps } from './light.js';
import { openLandmarks, SPOTS } from './landmarkDecompresser.js';
import { buildLandmark } from './landmarks.js';
import { PAVING_NUMBERS, paveStreets } from './roads.js';
import { lampOf } from './rooms.js';
import { BLOSSOM, CUBE, ROUND, TAPER } from './shapes.js';
import { createSculptures } from './sculptures.js';
import { clamp, createRandom } from './shorthands.js';
import { findLawns, growsAt, visitLawn } from './lawns.js';
import { buildAlley, buildIsland, buildLight, buildPlanter, buildPocketGarden, buildSignal, buildStreetSign } from './streetThings.js';
import { buildGarden } from './yards.js';

/** @typedef {import('./blocks.js').Block} Block */
/** @typedef {import('./blocks.js').Rect} Rect */
/** @typedef {import('./cityLayout.js').Stand} Stand */
/** @typedef {import('./cityLayout.js').Lot} Lot */
/** @typedef {import('./cityDecompresser.js').City} City */
/** @typedef {import('./culling.js').Box} Box */
/** @typedef {import('./culling.js').View} View */
/** Blocks as numbers, sorted by what draws them. @typedef {{ cubes: Float32Array, rounds: Float32Array, tapers: Float32Array, blossoms: Float32Array, panes: Float32Array }} Numbers */
const SORTS = /** @type {const} */ (['cubes', 'rounds', 'tapers', 'blossoms', 'panes']);

const MATERIALS = { cubes: createCubeMaterial(), rounds: createRoundMaterial(), tapers: createTaperMaterial(), blossoms: createBlossomMaterial(), panes: createGlassMaterial(), street: createStreetMaterial() };

// ============================================================================
// BLOCKS AS NUMBERS
// ============================================================================

const SIZE = 12; // numbers for each block: middle, pattern; half its size, extra; colour, turn, flare or profile, lean

/** Blocks that stand somewhere, as numbers for the graphics card. @param {Block[]} blocks @param {Stand} stand @returns {Numbers} */
function toNumbers(blocks, stand) {
  blocks = blocks.filter(({ isGhost }) => !isGhost);
  /** @param {Block[]} own */
  const write = (own) => {
    const numbers = new Float32Array(own.length * SIZE);
    own.forEach(({ x0, x1, y0, y1, z0, z1, color, pattern, extra, flare, lean, profile, turn = 0 }, i) => {
      const { x, z } = placeAt(stand, (x0 + x1) / 2, (z0 + z1) / 2);
      const [red, green, blue] = color;
      numbers.set([x, (y0 + y1) / 2, z, pattern, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, extra, Math.round(red) * 65536 + Math.round(green) * 256 + Math.round(blue), stand.turn + turn, profile >= 0 ? profile : flare, lean], i * SIZE);
    });
    return numbers;
  };
  return {
    cubes: write(blocks.filter(({ profile, pattern }) => profile === CUBE_BLOCK && !isClear(pattern))), rounds: write(blocks.filter(({ profile }) => profile >= 0)), tapers: write(blocks.filter(({ profile }) => profile === TAPER_BLOCK)),
    blossoms: write(blocks.filter(({ profile }) => profile === BLOSSOM_BLOCK)), panes: write(blocks.filter(({ pattern }) => isClear(pattern))),
  };
}

/** A mesh with a list of blocks. @param {{ positions: number[], normals: number[] }} shape @param {THREE.Material} material */
function createField({ positions, normals }, material) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  let room = 0;
  /** @type {THREE.InstancedInterleavedBuffer} */
  let buffer;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    /** @param {Float32Array[]} lists */
    fill(lists) {
      const count = lists.reduce((sum, list) => sum + list.length, 0);
      mesh.visible = count > 0;
      if (!count) return;
      if (count > room) {
        room = Math.ceil((count * 1.3) / SIZE) * SIZE;
        geometry.dispose(); // the graphics card needs a new, bigger list
        buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(room), SIZE);
        geometry.setAttribute('place', new THREE.InterleavedBufferAttribute(buffer, 4, 0));
        geometry.setAttribute('build', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
        geometry.setAttribute('look', new THREE.InterleavedBufferAttribute(buffer, 4, 8));
      }
      let at = 0;
      for (const list of lists) {
        buffer.array.set(list, at);
        at += list.length;
      }
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count);
      buffer.needsUpdate = true;
      geometry.instanceCount = count / SIZE;
    },
  };
}

/** The streets of a city. @param {import('./cityLayout.js').Layout} layout @param {{ lot: Stand, pits: number[][] }[]} landmarks */
function createStreets({ network, depthOfGround, bounds }, landmarks) {
  const pits = landmarks.flatMap(({ lot, pits: own }) => own.map(([x0, x1, z0, z1]) => ({ lot, x0, x1, z0, z1 })));
  const awayFromPits = (/** @type {number} */ x, /** @type {number} */ z) => pits.reduce((least, { lot, x0, x1, z0, z1 }) => {
    const own = placeFrom(lot, x, z);
    return Math.min(least, Math.max(x0 - own.x, own.x - x1, z0 - own.z, own.z - z1));
  }, 99);
  const around = network.reach;
  const buffer = new THREE.InterleavedBuffer(paveStreets(network, depthOfGround, { x0: bounds.x0 - around, x1: bounds.x1 + around, z0: bounds.z0 - around, z1: bounds.z1 + around }, awayFromPits), PAVING_NUMBERS);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute('kind', new THREE.InterleavedBufferAttribute(buffer, 1, 3));
  geometry.setAttribute('road', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
  const { array, count } = buffer;
  const normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((corner) => [array[corner * PAVING_NUMBERS], array[corner * PAVING_NUMBERS + 1], array[corner * PAVING_NUMBERS + 2]]);
    const [u, v] = [b.map((value, n) => value - a[n]), c.map((value, n) => value - a[n])];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...normal) || 1;
    for (let corner = 0; corner < 3; corner++) normals.set(normal.map((value) => value / length), (i + corner) * 3);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  const mesh = new THREE.Mesh(geometry, MATERIALS.street);
  mesh.frustumCulled = false;
  return mesh;
}

// ============================================================================
// ONE CITY
// ============================================================================

const isIn = (/** @type {Rect} */ { x0, x1, z0, z1 }, /** @type {number} */ x, /** @type {number} */ z, room = 0) => x > x0 - room && x < x1 + room && z > z0 - room && z < z1 + room;
const LOOKUP = 24; // metres
/** Things by squares of LOOKUP metres, so that nobody has to ask all buildings of a town where they stand. Worked out once for every list. @type {WeakMap<{ whole: Box }[], Map<string, number[]>>} */
const lookups = new WeakMap();
/** Things whose box reaches within some metres of a spot, in the order of their list. @template {{ whole: Box }} T @param {T[]} list @param {number} x @param {number} z @param {number} reach @returns {T[]} */
function findAround(list, x, z, reach) {
  let squares = lookups.get(list);
  if (!squares) {
    lookups.set(list, (squares = new Map()));
    for (const [number, { whole }] of list.entries()) for (let column = Math.floor(whole.x0 / LOOKUP); column * LOOKUP <= whole.x1; column++) for (let row = Math.floor(whole.z0 / LOOKUP); row * LOOKUP <= whole.z1; row++) {
      const own = squares.get(`${column},${row}`);
      if (own) own.push(number);
      else squares.set(`${column},${row}`, [number]);
    }
  }
  /** @type {number[]} */
  const found = [];
  const [x0, x1, z0, z1] = [x - reach, x + reach, z - reach, z + reach].map((value) => Math.floor(value / LOOKUP));
  for (let column = x0; column <= x1; column++) for (let row = z0; row <= z1; row++) for (const number of squares.get(`${column},${row}`) ?? []) if (isIn(list[number].whole, x, z, reach)) found.push(number);
  return (found.length > 1 ? [...new Set(found)].sort((a, b) => a - b) : found).map((number) => list[number]);
}
const HIGHEST = 2.4; // metres that washing and dovecotes reach above a terrace, at most
const BUDGET = 3; // milliseconds per frame for houses that were not seen from this near before, so that the game never stutters. Until their turn they stay simpler

/** The door that hangs in an opening. @param {Box} opening @param {Block[]} doors */
const findDoorIn = (opening, doors) => doors.find((door) => Math.abs(door.y0 - opening.y0) < 0.2 && isIn(opening, (door.x0 + door.x1) / 2, (door.z0 + door.z1) / 2, 0.05));

/** A box around a turned one. @param {Stand} stand @param {number} halfX @param {number} halfZ @param {number} high @returns {Box} */
function boxAround({ x, z, turn }, halfX, halfZ, high) {
  const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const [wide, deep] = [c * halfX + s * halfZ, s * halfX + c * halfZ];
  return { x0: x - wide, x1: x + wide, y0: 0, y1: high, z0: z - deep, z1: z + deep };
}

/** Something on a street. until: metres from which it is no longer drawn. @typedef {{ stand: Stand, whole: Box, until: number, has: (detail: number) => boolean, get: (detail: number) => Numbers, solids: () => Block[], boxes: () => number[][] }} Thing */
/** What a house has once its rooms are worked out. outside: blocks that stand in no room. @typedef {{ outside: Block[], shell: Numbers, yard: Numbers, rooms: Numbers[], solids: Block[], blocks: Block[], doors: Block[], machines: Block[], lamps: import('./buildings.js').Lamp[], holes: { box: Box, isPane: boolean, door: Block | undefined }[][], boxes: number[][] }} Inside */

const SQUARE = 48; // metres
/** Cuts a wide open place, such as the green of the National Mall, into squares that each have their own detail: nobody needs to see every bench at its far end. Things bigger than a square belong to none of them.
 * @param {(level: number) => Block[]} build @param {Stand} stand @param {number[]} from metres at which each level begins
 * @returns {{ whole: Box | null, get: (level: number) => Numbers }[]} whole: null = it is always drawn */
function cutUp(build, stand, from) {
  const nameOf = (/** @type {Block} */ { x0, x1, z0, z1 }) => (Math.max(x1 - x0, z1 - z0) > SQUARE ? 'big' : `${Math.floor((x0 + x1) / 2 / SQUARE)},${Math.floor((z0 + z1) / 2 / SQUARE)}`);
  /** Lists of blocks by square, for each level. @type {Map<string, Block[]>[]} */
  const levels = [];
  const atLevel = (/** @type {number} */ level) => {
    if (levels[level]) return levels[level];
    /** @type {Map<string, Block[]>} */
    const lists = new Map();
    const blocks = build(Math.min(level, 2));
    for (const block of level ? simplify(blocks, from[level]) : blocks) {
      const name = nameOf(block);
      const list = lists.get(name);
      if (list) list.push(block);
      else lists.set(name, [block]);
    }
    return (levels[level] = lists);
  };
  return [...atLevel(0)].map(([name, blocks]) => {
    /** @type {Numbers[]} */
    const numbers = [];
    const [x0, z0] = [Math.min(...blocks.map((block) => block.x0)), Math.min(...blocks.map((block) => block.z0))];
    const [x1, z1] = [Math.max(...blocks.map((block) => block.x1)), Math.max(...blocks.map((block) => block.z1))];
    const middle = placeAt(stand, (x0 + x1) / 2, (z0 + z1) / 2);
    return { whole: name === 'big' ? null : boxAround({ ...middle, turn: stand.turn }, (x1 - x0) / 2, (z1 - z0) / 2, Math.max(...blocks.map(({ y1 }) => y1))), get: (level) => (numbers[level] ??= toNumbers(atLevel(level).get(name) ?? [], stand)) };
  });
}

/** @param {City} city @param {import('./buildingDecompresser.js').Catalog} catalog @param {import('./landmarkDecompresser.js').LandmarkFile} landmarkFile @param {ReturnType<typeof createSculptures>} sculptures */
function createCity(city, { kinds, specials }, landmarkFile, sculptures) {
  const layout = layOutCity(city);
  const chances = kinds.flatMap((kind) => Array.from({ length: kind.weight }, () => kind));

  // --- Houses. Plans are quick; walls and rooms are only worked out when somebody gets near ---
  /** What every building can do, a house as well as a landmark. reach: metres from which its rooms and then its windows are drawn.
   * @template {{ plan: { rooms: (import('./housePlan.js').Room | ReturnType<typeof buildLandmark>['plan']['rooms'][0])[] }, top: number, bodies: Box[], portals: import('./culling.js').Portal[], build: (level: number) => Block[] }} T @template {Lot | import('./cityLayout.js').Place} L
   * @param {L} lot @param {T} house @param {Box} whole @param {number[]} reach */
  const raise = (lot, house, whole, reach) => {
    /** @type {(Numbers | undefined)[]} */
    const flat = [];
    /** @type {Inside | undefined} */
    let inside;
    const sort = (/** @type {Block[]} */ blocks, /** @type {(part: number) => boolean} */ fits) => toNumbers(blocks.filter(({ part }) => fits(part)), lot);
    return {
      lot, ...house,
      whole, reach,
      /** Metres from which its rooms can be looked into. Big halls are worth it from further away. */
      insideUntil: 'models' in house ? CITY.insideUntil * 2 : CITY.insideUntil,
      /** From further away. @param {number} level 1 and 2, and for landmarks also 3 and 4 */
      getFlat: (level) => (flat[level] ??= toNumbers(simplify(house.build(Math.min(level, 2)), [...reach, ...CITY.simpler.from][level - 1]), lot)),
      hasFlat: (/** @type {number} */ level) => flat[level] !== undefined,
      squares: 'models' in house && !house.plan.rooms.length && whole.x1 - whole.x0 > SQUARE * 2 ? cutUp(house.build, lot, [0, ...reach, ...CITY.simpler.from]) : null,
      hasInside: () => inside !== undefined,
      getInside() {
        if (inside) return inside;
        const blocks = house.build(0);
        const lamps = house.plan.rooms.map((room) => {
          const { x, y, z, power } = 'lamp' in room ? room.lamp : { ...lampOf(room), power: 1 };
          return { x, y, z, power, top: room.top + 0.18, floor: room.base, room: room.area, casters: findCasters(blocks, room, y, 'models' in house) };
        });
        // What casts a shadow outside: the house itself, and the biggest things on and around it.
        const size = (/** @type {Block} */ { x0, x1, y0, y1, z0, z1 }) => Math.max((x1 - x0) * (z1 - z0), (y1 - y0) * Math.max(x1 - x0, z1 - z0));
        const extras = blocks.filter((block) => block.y1 > 0.5 && ((block.part === PART.outside && block.y1 - block.y0 + size(block) > 0.3) || (block.part === PART.shell && block.y0 >= HOUSE.ground + HOUSE.storey && block.solid && Math.min(block.x1 - block.x0, block.z1 - block.z0) < 0.21)))
          .sort((a, b) => size(b) - size(a)).slice(0, 16);
        const doors = blocks.filter(({ pattern }) => pattern === PATTERN.door);
        // The holes of each room that lead outside.
        const holes = house.plan.rooms.map(({ number }) => house.portals.filter(({ a, b }) => a === number && b === OUTSIDE).map((portal) => ({ box: portal, isPane: portal.isPane ?? false, door: portal.isDoor ? findDoorIn(portal, doors) : undefined })));
        return (inside = {
          holes, outside: blocks.filter(({ part }) => part === PART.outside), blocks: blocks.filter(({ pattern, profile }) => pattern !== PATTERN.door && pattern !== PATTERN.glow && profile !== TAPER_BLOCK), lamps,
          shell: sort(blocks, (part) => part === PART.shell), yard: sort(blocks, (part) => part === PART.outside), rooms: house.plan.rooms.map(({ number }) => sort(blocks, (part) => part === number)),
          solids: blocks.filter(({ solid }) => solid), doors, machines: blocks.filter(({ pattern, extra }) => pattern === PATTERN.screen && extra < 8),
          boxes: extras.map(({ x0, x1, y0, y1, z0, z1 }) => [x0, x1, y0, y1, z0, z1]),
        });
      },
      /** The house as boxes. @returns {number[][]} */
      getBodies: () => house.bodies.map(({ x0, x1, z0, z1, y1 }) => [x0 + 0.04, x1 - 0.04, 0, y1 - 0.08, z0 + 0.04, z1 - 0.04]),
    };
  };
  const houses = layout.lots.map((lot) => {
    const kind = lot.special >= 0 ? specials[lot.special].kind : chances[Math.floor(createRandom(lot.seed ^ 0x1234)() * chances.length)];
    const house = buildHouse(lot.special >= 0 ? { ...lot, seed: specials[lot.special].seed } : lot, kind);
    return raise(lot, house, boxAround(lot, lot.width / 2 + 0.3, lot.depth / 2 + 0.3 + lot.reach, house.top + HIGHEST), [CITY.roomsUntil, CITY.detailUntil]);
  });
  const landmarks = layout.places.map((place) => {
    const building = buildLandmark(place, landmarkFile);
    return Object.assign(raise(place, building, boxAround(place, Math.max(place.area[1], building.width / 2), Math.max(-place.area[2], place.area[3] + place.reach, building.depth / 2), building.top), building.reach), {
      /** Its sculptures, in the metres of the city. */
      sculptures: building.models.map((model) => ({ ...model, ...placeAt(place, model.x, model.z), yaw: model.yaw + place.turn })),
      /** Every thing outside that throws a shadow: columns, statues, trees in tubs. @type {number[][] | null} */
      casters: null,
      /** Fires in front of it. @type {{ x: number, y: number, z: number }[] | null} */
      fires: null,
    });
  });
  /** Every lawn, and where it stands. Worked out when somebody first gets near. @type {{ stand: Stand, whole: Box, lawns: import('./lawns.js').Lawn[] | null, find: () => Block[] }[]} */
  const lawns = landmarks.map(({ lot, whole, build }) => ({ stand: lot, whole, lawns: null, find: () => build(1).filter(({ part }) => part === PART.outside) }));
  const modelField = sculptures.createField();
  /** @type {(typeof houses[0] | typeof landmarks[0])[]} */
  const buildings = [...houses, ...landmarks];

  // --- Street things ---
  /** @param {Stand} stand @param {number} halfX @param {number} halfZ @param {number} high @param {number} until @param {(detail: number) => Block[]} build @param {number} [flatFrom] metres from which it is simpler @returns {Thing & { flatFrom: number }} */
  const createThing = (stand, halfX, halfZ, high, until, build, flatFrom = 30) => {
    /** @type {(Numbers | undefined)[]} */
    const numbers = [];
    /** @type {Block[] | undefined} */
    let solids;
    return {
      stand, until, flatFrom, whole: boxAround(stand, halfX, halfZ, high), has: (detail) => numbers[detail] !== undefined, get: (detail) => (numbers[detail] ??= toNumbers(detail ? simplify(settle(build(detail)), flatFrom) : settle(build(detail)), stand)),
      solids: () => (solids ??= build(0).filter(({ solid }) => solid)),
      boxes: () => build(1).filter(({ y0, y1, pattern }) => y1 - y0 > 0.1 && pattern !== PATTERN.glow).sort((a, b) => b.y1 - b.y0 - a.y1 + a.y0).slice(0, 9).map(({ x0, x1, y0, y1, z0, z1, profile }) => {
        const inset = profile < 0 ? 0 : (x1 - x0) * 0.08; // a round thing throws a shadow nearly as wide
        return [x0 + inset, x1 - inset, y0, y1, z0 + inset, z1 - inset];
      }),
    };
  };
  const { lights: { high } } = CITY;
  // --- Is this a dense centre? Everything that people enter from around here, levelled out over the ground. A building counts where its front is: behind it, a street can be very quiet ---
  const masses = buildings.map(({ lot, bodies }) => ({ ...placeAt(lot, 0, 'area' in lot ? lot.area[3] : lot.depth / 2), size: bodies.reduce((sum, { x0, x1, y1, z0, z1 }) => sum + (x1 - x0) * (z1 - z0) * y1, 0) }));
  const densityAt = (/** @type {number} */ x, /** @type {number} */ z) => masses.reduce((sum, own) => sum + (Math.hypot(own.x - x, own.z - z) < CITY.dense.radius ? own.size : 0), 0) / (Math.PI * CITY.dense.radius ** 2);
  const signs = layout.corners.filter(({ x, z }) => densityAt(x, z) > CITY.dense.from);
  const things = [
    ...layout.lights.map((stand) => createThing(stand, 1.5, 1.5, high + 0.6, 190, buildLight)),
    ...signs.map((corner) => createThing(corner, 2, 2, 4.2, 170, () => buildStreetSign(corner), 200)),
    ...layout.signals.map((signal) => createThing(signal, 0.3, 0.3, 3.6, 150, (detail) => buildSignal(signal.phase, detail))),
    ...layout.alleys.map((alley) => createThing(alley, Math.max(alley.width / 2, ...alley.sides.map(Math.abs)) + 0.6, alley.depth / 2 + alley.reach, 4, alley.sort === 'gap' ? 60 : alley.sort === 'boulevard' ? 300 : 110, (detail) => buildAlley(alley, detail), alley.sort === 'gap' ? 16 : 30)),
    ...layout.gardens.map((garden) => createThing(garden, garden.width / 2, garden.depth / 2, 2.4, 220, (detail) => (garden.width > 8 ? buildGarden(garden, detail) : buildPocketGarden(garden, detail)), 55)),
    ...layout.network.islands.map((island, i) => createThing({ ...island, turn: 0 }, 3, 3, 1.5, 250, (detail) => buildIsland(city.seed + i, detail), 50)),
  ];
  for (const garden of layout.gardens) lawns.push({ stand: garden, whole: boxAround(garden, garden.width / 2, garden.depth / 2, 3), lawns: null, find: () => (garden.width > 8 ? buildGarden(garden, 1) : buildPocketGarden(garden, 1)) });
  layout.network.islands.forEach((island, i) => lawns.push({ stand: { ...island, turn: 0 }, whole: boxAround({ ...island, turn: 0 }, 6, 6, 3), lawns: null, find: () => buildIsland(city.seed + i, 1) }));
  /** All of its streets. */
  const ground = { x0: layout.bounds.x0 - layout.network.reach, x1: layout.bounds.x1 + layout.network.reach, y0: -1, y1: 1, z0: layout.bounds.z0 - layout.network.reach, z1: layout.bounds.z1 + layout.network.reach };
  const planters = layout.planters.map((stand) => createThing(stand, CITY.planter.long / 2, CITY.planter.wide / 2, 0.3, 130, buildPlanter));

  // --- Meshes ---
  const fields = { cubes: createField(CUBE, MATERIALS.cubes), rounds: createField(ROUND, MATERIALS.rounds), tapers: createField(TAPER, MATERIALS.tapers), blossoms: createField(BLOSSOM, MATERIALS.blossoms), panes: createField(CUBE, MATERIALS.panes) };
  const streets = layout.network.edges.length ? createStreets(layout, landmarks) : new THREE.Mesh(new THREE.BufferGeometry(), MATERIALS.street); // a monument may stand alone
  const mesh = new THREE.Group();
  mesh.rotation.y = city.turn;
  mesh.add(streets, fields.cubes.mesh, fields.rounds.mesh, fields.tapers.mesh, fields.blossoms.mesh, modelField.group, fields.panes.mesh);
  // Buildings are painted first, then the streets, then the land and its plants.
  [streets, fields.cubes.mesh, fields.rounds.mesh, fields.tapers.mesh, fields.blossoms.mesh].forEach((child, i) => (child.renderOrder = [-1, -3, -2, -3, -2][i]));

  /** Houses that lie behind others, and where the eye was when that was worked out. @type {boolean[]} */
  let hidden = [];
  const hiddenFrom = new THREE.Vector3(Infinity, 0, 0);
  const occluders = buildings.filter(({ bodies }) => bodies.length).map((building) => ({ stand: building.lot, number: buildings.indexOf(building), box: { ...building.bodies[0], y0: -1 } }));
  const wholes = buildings.map(({ whole }) => whole);
  let shownKey = -1;
  const [frustum, matrix, eye] = [new THREE.Frustum(), new THREE.Matrix4(), new THREE.Vector3()];

  /** The room that a spot of a house lies in, or -1. @param {typeof buildings[0]} house @param {{ x: number, z: number }} spot @param {number} y @param {number} [margin] metres around it that count as well */
  const findRoom = ({ plan }, { x, z }, y, margin = 0) => plan.rooms.findIndex(({ area, base, top }) => isIn(area, x, z, margin) && y > base - 0.05 - margin && y < top + margin);

  return {
    city, layout, mesh, signs, densityAt, houses, landmarks, buildings, things, lawns,
    /** Blades on the green ground beside winding streets, by kind and square. @type {Map<string, Float32Array>} */
    greens: new Map(),

    /** Chooses what is drawn: only what the camera can see. Runs every frame, but hands the graphics card a new list only when something changed.
     * @param {THREE.PerspectiveCamera} camera @param {(door: Block) => boolean} isShut @returns {boolean} can anything outside be seen? */
    choose(camera, isShut) {
      mesh.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld), camera.coordinateSystem, camera.reversedDepth);
      mesh.worldToLocal(eye.copy(camera.position));
      const picture = frustum.planes.map(({ normal: { x, y, z }, constant }) => [x, y, z, constant]);
      const { isOn } = CULLING;
      /** Looks around a house, from one of its rooms or from outside. @param {typeof buildings[0]} house @param {number} start @param {View} view in the city's metres */
      const look = (house, start, view) => {
        const { doors } = house.getInside();
        const own = { ...placeFrom(house.lot, eye.x, eye.z), y: eye.y };
        const found = lookAround(house.portals, start, own, turnView(view, house.lot), (portal) => {
          const door = findDoorIn(portal, doors);
          return door !== undefined && isShut(door);
        });
        return { rooms: found.rooms, outside: found.outside.map((own) => turnView(own, house.lot, true)) };
      };

      // --- Is the camera in a house? Then it sees the rest of the world only through what is open ---
      let [home, room] = [-1, -1];
      home = buildings.findIndex(({ lot, whole, bodies }, i) => {
        if (!isIn(whole, eye.x, eye.z)) return false;
        const own = placeFrom(lot, eye.x, eye.z);
        return bodies.some((body) => isIn(body, own.x, own.z) && eye.y > 0 && eye.y < body.y1) || ('models' in buildings[i] && findRoom(buildings[i], own, eye.y, CITY.doorway) >= 0);
      });
      let views = [picture];
      /** Rooms of the house the camera is in; null = all of them. @type {Set<number> | null} */
      let ownRooms = null;
      if (home >= 0) {
        room = findRoom(buildings[home], placeFrom(buildings[home].lot, eye.x, eye.z), eye.y);
        if (room >= 0 && isOn) { // not in a doorway or on the stairs between two floors, where everything may show
          const { rooms, outside } = look(buildings[home], room, picture);
          [views, ownRooms] = [outside, rooms];
        }
      } else if (isOn && hiddenFrom.distanceTo(eye) > 0.25) {
        hiddenFrom.copy(eye);
        hidden = findHidden(eye, wholes, occluders);
      }
      const isIndoors = room >= 0 && isOn;
      /** The windows of a landmark are high, and show what stands across the square. */
      const sight = home >= 0 && 'models' in buildings[home] ? CITY.acrossSquare : CITY.adjacent;
      const isSeen = (/** @type {Box} */ box) => !isOn || views.some((view) => isInView(view, box));

      // --- What to draw. The key says what was chosen, so that nothing is sent twice ---
      /** @type {Record<keyof Numbers, Float32Array[]>} */
      const lists = { cubes: [], rounds: [], tapers: [], blossoms: [], panes: [] };
      let key = 17;
      /** @type {import('./sculptures.js').Model[]} */
      const shownModels = [];
      /** Adds the sculptures of a landmark. rooms: those that can be seen. @param {typeof buildings[0]} house @param {number} number @param {number} distance of the whole building @param {Iterable<number>} rooms */
      const showSculptures = (house, number, distance, rooms) => {
        if (!('sculptures' in house) || !house.sculptures.length) return;
        const seen = new Set(rooms);
        house.sculptures.forEach((model, i) => {
          if (model.room >= 0 ? !seen.has(model.room) : distance > 60 + model.size * 190) return; // further off they are smaller than a few pixels
          const away = Math.hypot(model.x - eye.x, model.y - eye.y, model.z - eye.z);
          const reach = model.size * 2.4;
          // What shares a house with the camera is seen directly; only the rest of the world shows through windows.
          if (isOn && !(house === buildings[home] && model.room >= 0 ? [picture] : views).some((view) => isInView(view, { x0: model.x - reach, x1: model.x + reach, y0: model.y - 0.2, y1: model.y + reach, z0: model.z - reach, z1: model.z + reach }))) return;
          const level = sculptures.levelFor(model.number, model.size, away);
          shownModels.push({ ...model, level });
          key = (Math.imul(key, 31) + number * 4096 + i * 8 + level) | 0;
        });
      };
      const show = (/** @type {Numbers} */ numbers, /** @type {number} */ name) => {
        for (const sort of SORTS) if (numbers[sort].length) lists[sort].push(numbers[sort]);
        key = (Math.imul(key, 31) + name) | 0;
      };
      const up = Math.max(0, eye.y - 8);
      const distanceTo = (/** @type {Box} */ { x0, x1, z0, z1 }) => Math.hypot(Math.max(x0 - eye.x, 0, eye.x - x1), Math.max(z0 - eye.z, 0, eye.z - z1), up);
      streets.visible = views.length > 0 && Math.hypot(eye.x, eye.z, up) < layout.radius + CITY.gone.landmark && isSeen(ground);
      const start = performance.now();
      const isLate = () => performance.now() - start > BUDGET;
      // The nearest first: what they cover does not have to be painted at all.
      const order = buildings.map((house, number) => ({ house, number, distance: number === home ? 0 : distanceTo(house.whole) })).sort((a, b) => a.distance - b.distance);
      order.forEach(({ house, number, distance }) => {
        const isHome = number === home;
        if (distance > ('models' in house ? CITY.gone.landmark : CITY.gone.house)) return;
        if (!isHome && ((isIndoors && distance > sight) || (home < 0 && isOn && hidden[number]) || !isSeen(house.whole))) return;
        const steps = [...house.reach, ...('models' in house ? CITY.simpler.from : [])];
        let level = steps.filter((from) => distance >= from).length;
        if (house.squares) {
          showSculptures(house, number, distance, []);
          house.squares.forEach(({ whole, get }, i) => {
            if (whole && !isSeen(whole)) return;
            const own = whole ? steps.filter((from) => distanceTo(whole) >= from).length : level;
            show(get(own), (i + 1) * 7919 + number * 64 + own);
          });
          return;
        }
        if (level === 0 && !house.hasInside() && !isHome && distance > 6 && isLate()) level = 1;
        if (level === 1 && !house.hasFlat(1) && isLate()) level = 2;
        const name = number * 64;
        if (level) {
          showSculptures(house, number, distance, []);
          return show(house.getFlat(level), name + level);
        }
        const inside = house.getInside();
        show(inside.shell, name);
        if (!isHome || views.length) show(inside.yard, name + 3);
        if (isHome) {
          for (const own of ownRooms ?? inside.rooms.keys()) show(inside.rooms[own], name + 4 + own);
          showSculptures(house, number, 0, ownRooms ?? inside.rooms.keys());
          return;
        }
        // While somebody is indoors, the insides of other houses are left out.
        const isNear = !isIndoors && distance <= house.insideUntil;
        const rooms = new Set(isNear ? views.flatMap((view) => [...look(house, OUTSIDE, view).rooms]) : []);
        showSculptures(house, number, distance, isOn || !isNear ? rooms : inside.rooms.keys());
        if (!isNear) return;
        for (const own of isOn ? rooms : inside.rooms.keys()) show(inside.rooms[own], name + 4 + own);
      });
      [things, planters].forEach((list, sort) => list.forEach((thing, number) => {
        const distance = distanceTo(thing.whole);
        if (distance > thing.until || (isIndoors && distance > sight) || !isSeen(thing.whole)) return;
        const detail = distance < thing.flatFrom || sort ? 0 : 1;
        if (!thing.has(detail) && isLate()) return;
        show(thing.get(detail), (number + 1) * 1000003 + sort * 7 + detail);
      }));
      if (key !== shownKey) {
        shownKey = key;
        modelField.fill(shownModels);
        for (const sort of SORTS) fields[sort].fill(lists[sort]);
      }
      return views.length > 0;
    },
    free() {
      modelField.free();
      for (const child of mesh.children) if (child instanceof THREE.Mesh) child.geometry.dispose();
    },
  };
}

// ============================================================================
// CITIES
// ============================================================================

const GREEN_CELL = 8; // metres; blades beside winding streets are made in squares of this size
/** @param {ReturnType<typeof createCity>} found @param {number} column @param {number} row @param {number} perMetre */
function growGreen({ city, layout }, column, row, perMetre) {
  const [x0, z0] = [column * GREEN_CELL, row * GREEN_CELL];
  // Most squares have none at all.
  if (![[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].some(([x, z]) => layout.greenAt(x0 + x * GREEN_CELL, z0 + z * GREEN_CELL) !== null)) return new Float32Array();
  const random = createRandom(Math.imul(column, 73856093) ^ Math.imul(row, 19349663) ^ Math.round(perMetre * 1000));
  /** @type {number[]} */
  const grown = [];
  for (let left = Math.round(GREEN_CELL ** 2 * perMetre); left > 0; left--) {
    const [x, z, value] = [x0 + random() * GREEN_CELL, z0 + random() * GREEN_CELL, random()];
    const height = layout.greenAt(x, z);
    if (height === null) continue;
    const spot = placeAt({ x: 0, z: 0, turn: city.turn }, x, z);
    grown.push(spot.x, city.y + height - 0.03, spot.z, value);
  }
  return Float32Array.from(grown);
}

const STEP = 3; // metres the camera moves before shadows and lamps are chosen again
const STEP_UP = 0.6; // metres; a floor this much above the feet can still be stepped on

/** @param {THREE.Scene} scene @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin @param {{ cities: Uint8Array, buildings: Uint8Array, landmarks: Uint8Array }} files */
export function createCities(scene, origin, files) {
  const source = openCities(files.cities);
  const catalog = openBuildings(files.buildings);
  const landmarkFile = openLandmarks(files.landmarks);
  const sculptures = createSculptures(landmarkFile);
  /** Doors that somebody opened, the oldest first. share: how far each stands open now. spot: its middle, in the city's metres.
   * @type {Map<Block, { city: City, spot: { x: number, z: number }, isOpen: boolean, share: number }>} */
  const moving = new Map();
  /** Cities in sight. @type {Map<City, ReturnType<typeof createCity>>} */
  const shown = new Map();
  const place = (/** @type {ReturnType<typeof createCity>} */ { city, mesh }) => {
    const local = origin.toWorld({ x: 0, z: 0 });
    mesh.position.set(city.x - local.x, city.y, city.z - local.z);
  };
  const last = new THREE.Vector3(Infinity, 0, 0);
  origin.register(() => {
    shown.forEach(place);
    last.setX(Infinity);
  });

  /** The city at a spot, and the spot in its own metres. @param {number} x @param {number} z local position */
  function findCity(x, z) {
    /** @type {{ found: ReturnType<typeof createCity>, spot: { x: number, z: number } } | null} */
    let best = null;
    let most = -Infinity;
    const world = origin.toWorld({ x, z });
    for (const found of shown.values()) {
      const { position } = found.mesh;
      if (Math.hypot(x - position.x, z - position.z) > found.layout.radius) continue;
      const spot = toCity(found.city, world.x, world.z);
      // The circles around two cities may overlap. Then the one counts on whose ground the spot lies.
      /** @type {number} */
      const inside = shown.size > 1 ? found.layout.depthAt(spot.x, spot.z) : 0;
      if (inside > most) [best, most] = [{ found, spot }, inside];
    }
    return best;
  }
  /** Houses or things near a spot, with the spot in their own metres. @template {{ whole: Box }} T @param {T[]} list @param {(item: T) => Stand} standOf @param {{ x: number, z: number }} spot @param {number} reach */
  const findNear = (list, standOf, spot, reach) => findAround(list, spot.x, spot.z, reach).map((item) => ({ item, own: placeFrom(standOf(item), spot.x, spot.z) }));
  /** The lawns of a building, garden or roundabout. @param {ReturnType<typeof createCity>['lawns'][0]} own */
  const getLawns = (own) => (own.lawns ??= findLawns(own.find()));
  /** Does grass grow there? @param {ReturnType<typeof createCity>} found @param {{ x: number, z: number }} spot in the city's metres @param {number} height above its streets */
  const isLawn = ({ lawns }, spot, height) => findNear(lawns, ({ stand }) => stand, spot, 0).some(({ item, own }) => getLawns(item).some((lawn) => Math.abs(lawn.y - height) < 0.2 && growsAt(lawn, own.x, own.z)));
  const lotOf = (/** @type {{ lot: Stand }} */ { lot }) => lot;
  /** Where something stands, in local metres. @param {ReturnType<typeof createCity>} found @param {Stand} stand @returns {Stand} */
  const toLocal = ({ city, mesh }, stand) => {
    const { x, z } = placeAt({ x: mesh.position.x, z: mesh.position.z, turn: city.turn }, stand.x, stand.z);
    return { x, z, turn: stand.turn + city.turn };
  };

  /** What throws a shadow around somebody in front of a landmark: its columns, statues and steps, the nearest ones first. @param {ReturnType<typeof createCity>['landmarks'][0]} building @param {{ x: number, z: number }} spot in the city's metres */
  function nearestCasters(building, spot) {
    building.casters ??= building.getInside().outside.filter(({ x0, x1, y0, y1, z0, z1, solid, isGhost }) => y1 > 0.5 && (isGhost || solid || y0 > 2) && (y1 - y0) * Math.max(x1 - x0, z1 - z0) > 0.35 && (x1 - x0) * (z1 - z0) < 900)
      .map(({ x0, x1, y0, y1, z0, z1, profile }) => {
        const inset = profile < 0 ? 0 : (x1 - x0) * 0.1;
        return [x0 + inset, x1 - inset, y0, y1, z0 + inset, z1 - inset];
      });
    const own = placeFrom(building.lot, spot.x, spot.z);
    const awayFrom = (/** @type {number[]} */ [x0, x1, , , z0, z1]) => Math.hypot(Math.max(x0 - own.x, 0, own.x - x1), Math.max(z0 - own.z, 0, own.z - z1));
    return building.casters.map((box) => ({ box, away: awayFrom(box) })).filter(({ away }) => away < 45).sort((a, b) => a.away - b.away).slice(0, SHADOWS.landmark).map(({ box }) => box);
  }

  /** Big halls hold more than can throw a shadow at once, so the nearest and biggest things do. @param {Float32Array} casters 6 numbers each @param {{ x: number, z: number }} eye in the metres of the building */
  function pickCasters(casters, eye) {
    if (casters.length / 6 <= INTERIOR.shadow.most) return casters;
    const rated = Array.from({ length: casters.length / 6 }, (_, i) => {
      const box = casters.subarray(i * 6, i * 6 + 6);
      const away = Math.hypot(Math.max(box[0] - eye.x, 0, eye.x - box[3]), Math.max(box[2] - eye.z, 0, eye.z - box[5]));
      return { box, rank: away - 1.5 * Math.min(4, Math.max(box[3] - box[0], box[4] - box[1], box[5] - box[2])) };
    });
    return Float32Array.from(rated.sort((a, b) => a.rank - b.rank).slice(0, INTERIOR.shadow.most).flatMap(({ box }) => [...box]));
  }

  /** Shadows and lamps around the camera. @param {THREE.Vector3} eye */
  function castShadows(eye) {
    let nearest = null;
    let least = 150;
    const here = origin.toWorld(eye);
    for (const found of shown.values()) {
      if (Math.hypot(eye.x - found.mesh.position.x, eye.z - found.mesh.position.z) > found.layout.radius + 150) continue;
      const own = toCity(found.city, here.x, here.z);
      const away = -found.layout.depthAt(own.x, own.z);
      if (away < least) [nearest, least] = [found, away];
    }
    if (!nearest) {
      setShadowBuildings(0, []);
      setLamps([]);
      return setStreetLamps([]);
    }
    const found = nearest;
    const world = origin.toWorld(eye);
    const spot = toCity(found.city, world.x, world.z);
    /** @template {{ whole: Box }} T @param {T[]} list @param {number} reach @returns {{ item: T, away: number }[]} */
    const sortNear = (list, reach) => list.map((item) => ({ item, away: Math.hypot(Math.max(item.whole.x0 - spot.x, 0, spot.x - item.whole.x1), Math.max(item.whole.z0 - spot.z, 0, spot.z - item.whole.z1)) })).filter(({ away }) => away < reach).sort((a, b) => a.away - b.away);
    // High buildings throw their shadow much further.
    const near = [...sortNear(found.houses, 70), ...sortNear(found.landmarks, 400).map(({ item, away }) => ({ item, away: Math.max(0, away - item.top * 1.5) })).filter(({ away }) => away < 70)].sort((a, b) => a.away - b.away);
    const groups = [
      ...near.slice(0, SHADOWS.buildings).map(({ item, away }) => ({ away, frame: toLocal(found, item.lot), bodies: item.bodies.length, boxes: [...item.getBodies(), ...(!item.hasInside() ? [] : 'casters' in item ? nearestCasters(item, spot) : away < 16 ? item.getInside().boxes : [])] })),
      ...sortNear(found.things, 26).slice(0, 10).map(({ item, away }) => ({ away: away + 6, frame: toLocal(found, item.stand), bodies: 0, boxes: item.boxes() })),
    ].filter(({ boxes }) => boxes.length).sort((a, b) => a.away - b.away);
    setShadowBuildings(found.mesh.position.y, groups);
    setLamps(near.filter(({ item, away }) => away < CITY.insideUntil && item.hasInside()).slice(0, 5).flatMap(({ item }) => {
      const [frame, own] = [toLocal(found, item.lot), placeFrom(item.lot, spot.x, spot.z)];
      const { lamps, holes } = item.getInside();
      return lamps.map((lamp, room) => ({ frame, lamp: 'models' in item ? { ...lamp, casters: pickCasters(lamp.casters, own) } : lamp, holes: holes[room].filter(({ door }) => !door || isOpen(door)), away: Math.hypot(lamp.x - own.x, lamp.y + found.city.y - eye.y, lamp.z - own.z) }));
    }).sort((a, b) => a.away - b.away));
    const height = found.mesh.position.y + CITY.kerb + CITY.lights.high - 0.32; // right below the shade, which would be in its own way
    // The lanterns of a boulevard hang as far apart as the two heads of a streetlight, only lower.
    const low = found.mesh.position.y + CITY.kerb + CITY.boulevard.high - 0.1;
    const fires = found.landmarks.flatMap((building) => {
      if (!building.fires && building.top < 25 && !isIn(building.whole, spot.x, spot.z, 90)) return []; // only from far away is a light on top of a monument worth it
      building.fires ??= building.build(1).filter(({ pattern, x0, x1, part }) => part === PART.outside && pattern === PATTERN.glow && x1 - x0 > 0.28).map(({ x0, x1, y1, z0, z1 }) => ({ ...placeAt(building.lot, (x0 + x1) / 2, (z0 + z1) / 2), y: y1 + 0.35 }));
      return building.fires.map(({ x, y, z }) => ({ light: { x, z, turn: (y > 25 ? 200 : 100) - found.city.turn }, y: found.mesh.position.y + y }));
    });
    setStreetLamps([...fires, ...found.layout.lights.map((light) => ({ light, y: height })), ...found.layout.lanterns.map((light) => ({ light, y: low }))].map((lamp) => ({ ...lamp, away: Math.hypot(lamp.light.x - spot.x, lamp.light.z - spot.z) }))
      .sort((a, b) => a.away - b.away).slice(0, CITY.lights.most).map(({ light, y }) => ({ ...toLocal(found, light), y })));
  }

  /** Swings the doors. @param {THREE.Vector3} player local @param {number} seconds */
  function moveDoors(player, seconds) {
    if (!moving.size) return;
    const world = origin.toWorld(player);
    for (const [door, state] of moving) {
      const spot = toCity(state.city, world.x, world.z);
      if (Math.hypot(spot.x - state.spot.x, spot.z - state.spot.z) > CITY.doors.shutsAt) state.isOpen = false;
      state.share = clamp(state.share + (seconds / CITY.doors.seconds) * (state.isOpen ? 1 : -1), 0, 1);
      if (!state.isOpen && !state.share) moving.delete(door);
    }
    const states = [...moving];
    openDoors.value.forEach((value, i) => {
      if (!states[i]) return void value.set(0, -99, 0, 0);
      const [door, { spot, share }] = states[i];
      value.set(spot.x, (door.y0 + door.y1) / 2, spot.z, share);
    });
  }
  const isOpen = (/** @type {Block} */ door) => (moving.get(door)?.share ?? 0) >= 0.6;
  let isFirst = true;
  let wait = 0;

  return {
    shown, catalog,

    /** @param {THREE.PerspectiveCamera} camera in its place for this frame @param {THREE.Vector3} [player] @param {number} [seconds] since the last frame
     * @returns {boolean} can anything outside be seen? Not from a room without a window in view */
    update(camera, player = camera.position, seconds = 0) {
      const { position } = camera;
      moveDoors(player, seconds);
      const isShut = (/** @type {Block} */ door) => !moving.has(door);
      wait -= seconds;
      const hasMoved = last.distanceTo(position) >= STEP;
      if (hasMoved || isFirst) {
        last.copy(position);
        const world = origin.toWorld(position);
        const near = new Set(source.findCities(world.x, world.z, VIEW.far));
        for (const [city, { mesh, free }] of shown) {
          if (near.has(city)) continue;
          scene.remove(mesh);
          free();
          shown.delete(city);
        }
        for (const city of near) {
          if (shown.has(city)) continue;
          const found = createCity(city, catalog, landmarkFile, sculptures);
          shown.set(city, found);
          place(found);
          scene.add(found.mesh);
        }
        isFirst = false;
      }
      const seesOutside = [...shown.values()].map((found) => found.choose(camera, isShut)).every(Boolean);
      if (hasMoved || wait <= 0) { // also now and then, because houses get their rooms one after another
        wait = 0.5;
        castShadows(position);
      }
      return seesOutside;
    },

    /** Hands over the blades of grass on all lawns near the camera. @param {THREE.Vector3} eye local @param {number} reach @param {number} perMetre @param {string} kind @param {(things: Float32Array, shiftX: number, shiftZ: number) => void} add things: from the middle of their city, and as high as the land */
    visitLawns(eye, reach, perMetre, kind, add) {
      const world = origin.toWorld(eye);
      for (const found of shown.values()) {
        const { city, mesh: { position }, lawns } = found;
        if (Math.hypot(eye.x - position.x, eye.z - position.z) > found.layout.radius + reach) continue;
        const spot = toCity(city, world.x, world.z);
        for (const { item, own } of findNear(lawns, ({ stand }) => stand, spot, reach)) for (const lawn of getLawns(item)) {
          if (Math.max(lawn.x0 - own.x, own.x - lawn.x1, lawn.z0 - own.z, own.z - lawn.z1) > reach) continue;
          visitLawn(lawn, own, reach, perMetre, kind, city.y, (x, z) => {
            const at = placeAt(item.stand, x, z);
            return placeAt({ x: 0, z: 0, turn: city.turn }, at.x, at.z);
          }, (things) => add(things, position.x, position.z));
        }
        // The green ground beside winding streets is one big lawn.
        for (let column = Math.floor((spot.x - reach) / GREEN_CELL); column * GREEN_CELL < spot.x + reach; column++) for (let row = Math.floor((spot.z - reach) / GREEN_CELL); row * GREEN_CELL < spot.z + reach; row++) {
          const key = `${kind},${column},${row}`;
          let things = found.greens.get(key);
          if (!things) found.greens.set(key, (things = growGreen(found, column, row, perMetre)));
          if (things.length) add(things, position.x, position.z);
        }
      }
    },

    /** Does a street, a sidewalk or a building cover the land there? @param {number} x @param {number} z in the world */
    isCovered: (x, z) => source.findCities(x, z, 0).some((city) => {
      const spot = toCity(city, x, z);
      return layOutCity(city).depthAt(spot.x, spot.z) > -0.4;
    }),

    /** Is a house so close that the camera must see what is right in front of it? @param {{ x: number, y: number, z: number }} place local position */
    isNearWall({ x, y, z }) {
      const here = findCity(x, z);
      return here !== null && findNear(here.found.buildings, lotOf, here.spot, CITY.nearWall).some(({ item, own }) => y < here.found.city.y + item.top + HIGHEST && item.bodies.some((body) => isIn(body, own.x, own.z, CITY.nearWall)));
    },

    /** The floor under somebody's feet: a street, a room or a roof. null outside every city. @param {number} x @param {number} z local position
     * @param {number} [feet] height of the feet; floors above them do not count. Without it, the highest one is given */
    getGround(x, z, feet = Infinity) {
      const here = findCity(x, z);
      if (!here) return null;
      const { found: { city, layout, buildings }, spot } = here;
      const around = findNear(buildings, lotOf, spot, 0);
      const ground = layout.groundAt(spot.x, spot.z) ?? -Infinity;
      // Over a pit there is no ground, and for somebody in a cellar it is the ceiling.
      const isHole = around.some(({ item, own }) => 'pits' in item && item.pits.some(([x0, x1, z0, z1]) => isIn({ x0, x1, z0, z1 }, own.x, own.z)));
      let height = isHole || city.y + ground > feet + STEP_UP ? -Infinity : ground;
      let [slopeX, slopeZ, turn] = [0, 0, 0];
      for (const { item, own } of around) for (const surface of item.surfaces) {
        if (own.x < surface.x0 || own.x > surface.x1 || own.z < surface.z0 || own.z > surface.z1 || (surface.hole && isIn(surface.hole, own.x, own.z))) continue;
        const spotOn = { y: surface.y + surface.slopeZ * (own.z - surface.z0) + (surface.slopeX ?? 0) * (own.x - surface.x0), slopeX: surface.slopeX ?? 0, slopeZ: surface.slopeZ };
        if (spotOn.y > height && city.y + spotOn.y <= feet + STEP_UP) [height, slopeX, slopeZ, turn] = [spotOn.y, spotOn.slopeX, spotOn.slopeZ, item.lot.turn + city.turn];
      }
      if (height === -Infinity) height = ground;
      if (height === -Infinity) return null;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const isGrass = height < 1 && (isLawn(here.found, spot, height) || (height === ground && layout.greenAt(spot.x, spot.z) !== null));
      return { height: city.y + height, slopeX: slopeX * c + slopeZ * s, slopeZ: slopeZ * c - slopeX * s, grass: isGrass ? 1 : 0, isStreet: !isGrass };
    },

    /** Height of the water in a pool or pond, or null. @param {number} x @param {number} z local position */
    getWater(x, z) {
      const here = findCity(x, z);
      if (!here) return null;
      for (const { item, own } of findNear(here.found.landmarks, lotOf, here.spot, 0)) for (const [x0, x1, z0, z1, floor, water] of item.pits) if (water > floor && isIn({ x0, x1, z0, z1 }, own.x, own.z)) return here.found.city.y + water;
      return null;
    },

    /** The door in front of somebody, or null. @param {{ x: number, y: number, z: number }} place local position @param {number} [yaw] where they look; without it, any door nearby will do */
    findDoor({ x, y, z }, yaw) {
      const here = findCity(x, z);
      if (!here) return null;
      const { found, spot } = here;
      for (const { item, own } of findNear(found.buildings, lotOf, spot, CITY.doors.reach)) for (const door of item.getInside().doors) {
        const [offX, offZ] = [(door.x0 + door.x1) / 2 - own.x, (door.z0 + door.z1) / 2 - own.z];
        const away = Math.hypot(offX, offZ);
        const height = y - found.city.y;
        if (away > CITY.doors.reach || height < door.y0 - 0.5 || height > door.y1 + 0.5) continue;
        // In the doorway itself it does not matter where they look.
        const turn = (yaw ?? 0) - found.city.turn - item.lot.turn;
        if (yaw !== undefined && away > 0.3 && -Math.sin(turn) * offX - Math.cos(turn) * offZ < away * 0.5) continue;
        // The other wing of a double door.
        const partner = item.getInside().doors.find((other) => other !== door && Math.abs(other.y0 - door.y0) < 0.01 && Math.abs(other.y1 - door.y1) < 0.01 &&
          Math.max(other.x0 - door.x1, door.x0 - other.x1) < 0.05 && Math.max(other.z0 - door.z1, door.z0 - other.z1) < 0.05);
        return { door, partner, city: found.city, lot: item.lot };
      }
      return null;
    },

    /** The arcade machine that somebody looks at, by the number of its game, or -1. @param {{ x: number, y: number, z: number }} place local position @param {number} yaw */
    findMachine({ x, y, z }, yaw) {
      const here = findCity(x, z);
      if (!here) return -1;
      for (const { item, own } of findNear(here.found.buildings, lotOf, here.spot, 0)) for (const screen of item.hasInside() ? item.getInside().machines : []) {
        const [offX, offZ] = [(screen.x0 + screen.x1) / 2 - own.x, (screen.z0 + screen.z1) / 2 - own.z];
        const away = Math.hypot(offX, offZ);
        const turn = yaw - here.found.city.turn - item.lot.turn;
        if (away < ARCADE.reach && Math.abs(y - here.found.city.y - screen.y1) < 1 && -Math.sin(turn) * offX - Math.cos(turn) * offZ > away * 0.75) return screen.extra;
      }
      return -1;
    },

    /** Where somebody can press E besides doors and machines: a board to read, a counter, a locked gate. @param {{ x: number, y: number, z: number }} place local position of the eyes @param {number} yaw
     * @returns {{ kind: typeof SPOTS[number], text: string, building: ReturnType<typeof createCity>['landmarks'][0], city: City } | null} */
    findSpot({ x, y, z }, yaw) {
      const here = findCity(x, z);
      if (!here) return null;
      for (const { item, own } of findNear(here.found.landmarks, lotOf, here.spot, 1)) for (const [atX, atY, atZ, kind, text] of item.spots) {
        const [offX, offZ] = [atX - own.x, atZ - own.z];
        const away = Math.hypot(offX, offZ);
        const turn = yaw - here.found.city.turn - item.lot.turn;
        const reach = SPOTS[kind] === 'locked' ? 3 : 2;
        if (away < reach && Math.abs(y - here.found.city.y - atY) < 1.6 && -Math.sin(turn) * offX - Math.cos(turn) * offZ > away * 0.55) return { kind: SPOTS[kind], text: item.texts[text], building: item, city: here.found.city };
      }
      return null;
    },

    /** Opens a door, or shuts it. @param {{ door: Block, partner?: Block, city: City, lot: Stand }} found see findDoor */
    useDoor({ door, partner, city, lot }) {
      const state = moving.get(door);
      if (partner && (state?.isOpen ?? false) === (moving.get(partner)?.isOpen ?? false)) this.useDoor({ door: partner, city, lot });
      if (state) {
        state.isOpen = !state.isOpen;
        return;
      }
      if (moving.size >= CITY.doors.most) moving.delete(/** @type {Block} */ (moving.keys().next().value));
      moving.set(door, { city, spot: placeAt(lot, (door.x0 + door.x1) / 2, (door.z0 + door.z1) / 2), isOpen: true, share: 0 });
    },

    /** Walls and furniture near a spot, doors that are shut, and what stands on the streets. @param {number} x @param {number} z local position @returns {import('./playerPhysics.js').Solid[]} */
    getSolids(x, z) {
      const here = findCity(x, z);
      if (!here) return [];
      const { found, spot } = here;
      const REACH = 2;
      /** @param {Block[]} blocks @param {Stand} stand @param {{ x: number, z: number }} own */
      const collect = (blocks, stand, own) => {
        const frame = toLocal(found, stand);
        return blocks.filter((block) => isIn(block, own.x, own.z, REACH)).map(({ x0, x1, y0, y1, z0, z1 }) => ({ frame, box: { x0, x1, z0, z1 }, bottom: found.city.y + y0, top: found.city.y + y1 }));
      };
      return [
        ...findNear(found.buildings, lotOf, spot, REACH).flatMap(({ item, own }) => {
          const { solids, doors } = item.getInside();
          return collect([...solids, ...doors.filter((door) => !isOpen(door))], item.lot, own);
        }),
        ...findNear(found.things, ({ stand }) => stand, spot, REACH).flatMap(({ item, own }) => collect(item.solids(), item.stand, own)),
      ];
    },

    /** Is a spot inside a wall, a floor or a piece of furniture? For the camera. @param {{ x: number, y: number, z: number }} place local position @param {number} room metres to stay away */
    isBlocked({ x, y, z }, room) {
      const here = findCity(x, z);
      if (!here) return false;
      const height = y - here.found.city.y;
      return findNear(here.found.buildings, lotOf, here.spot, room).some(({ item, own }) => item.getInside().blocks.some((block) => height > block.y0 - room && height < block.y1 + room && isIn(block, own.x, own.z, room)));
    },
  };
}
