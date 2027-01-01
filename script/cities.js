// Cities: draws the streets and houses near the camera, and tells the player where the floors and walls are.
// Everything in a city is a block: the shared cube, stretched. So a whole city is one mesh with a list of blocks, chosen again as the camera moves.
import * as THREE from 'three';
import { BUILDINGS, CITY, HOUSE, INTERIOR, VIEW } from './config.js';
import { PATTERN } from './blocks.js';
import { buildHouse } from './buildings.js';
import { openCities } from './cityDecompresser.js';
import { layOutCity, toCity } from './cityLayout.js';
import { casterUniforms, LAMP_CODE, setShadowBlocks } from './light.js';
import { ADD_SHADOW, BLOTS_FRAGMENT, DITHER_CODE, makeSolid, SHADOW_FRAGMENT, toGlsl } from './renderer.js';
import { CUBE, CUBE_CODE } from './shapes.js';
import { distToSquare, toLinear } from './shorthands.js';

/** @typedef {import('./blocks.js').Block} Block */
/** @typedef {import('./cityLayout.js').Rect} Rect */

// ============================================================================
// MATERIAL
// ============================================================================

/** Where the player is: doors open for them. */
const visitor = { value: new THREE.Vector3() };

/** The same blots as on grass and sand, in the block's own colour, and the patterns that only cities have. All of them fade once they get smaller than a pixel. */
const createBlockMaterial = () => makeSolid(new THREE.MeshLambertMaterial(), 'block', {
  uniforms: { ...casterUniforms, visitor },
  vertex: {
    common: `${CUBE_CODE}
uniform vec3 visitor;
attribute vec4 place; // its middle, and the pattern
attribute vec4 build; // half its size, and an extra number for the pattern
attribute vec3 tint;
varying vec3 vPlace;
varying vec3 vAway;
varying vec3 vInside;
flat varying vec3 vFacing;
flat varying ivec2 vChunk;
flat varying vec3 vHalf;
flat varying vec3 vTint;
flat varying vec2 vPattern;`,
    beginnormal_vertex: `vec3 corner = position;
vec3 eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix) - place.xyz;
// A door turns around its hinges. build.w: its sign says on which side they are; 1 or 2 which way is in.
mat2 swing = mat2(1.0);
vec2 hinge = vec2(0.0);
if (int(place.w + 0.5) == ${PATTERN.door} && build.w != 0.0) {
  vec3 away = (visitor - modelMatrix[3].xyz) * mat3(modelMatrix) - place.xyz;
  float open = (1.0 - smoothstep(${CITY.doorOpens.map(toGlsl)}, length(away.xz))) * step(abs(away.y), 2.5);
  float angle = (abs(build.w) < 1.5 ? 1.0 : -1.0) * sign(build.w) * open * 1.5;
  swing = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  hinge = vec2(sign(build.w) * build.x, 0.0);
  eye.xz = (eye.xz - hinge) * swing + hinge;
}
faceCube(eye, corner, objectNormal);
vFacing = abs(objectNormal);
objectNormal.xz = swing * objectNormal.xz;`,
    begin_vertex: `vInside = corner * build.xyz;
vPlace = place.xyz + vInside;
transformed = vPlace;
transformed.xz = place.xz + hinge + swing * (vInside.xz - hinge);
vAway = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
vChunk = ivec2(0);
vHalf = build.xyz;
vTint = tint;
vPattern = vec2(place.w, build.w);`,
    // Slightly nearer than it is, so that distant rough ground never pokes through a street.
    project_vertex: `gl_Position = projectionMatrix * vec4(mvPosition.xyz * ${toGlsl(1 - CITY.depthPull)}, 1.0);`,
  },
  fragment: {
    common: `${BLOTS_FRAGMENT}
${SHADOW_FRAGMENT}
${LAMP_CODE}
${DITHER_CODE}
varying vec3 vInside;
flat varying vec3 vHalf;
flat varying vec3 vTint;
flat varying vec2 vPattern;
float speck(vec2 spot, uint kind) { return float(scramble(uvec2(ivec2(floor(spot))), kind) & 255u) / 255.0; }
vec3 addPattern(vec3 color) {
  int pattern = int(vPattern.x + 0.5);
  if (pattern == ${PATTERN.plain} || pattern == ${PATTERN.glow}) return color;
  bool isFlat = vFacing.y > 0.6;
  bool facesEast = vFacing.x > vFacing.z;
  vec2 spot = isFlat ? vPlace.xz : facesEast ? vPlace.zy : vPlace.xy;
  float blur = max(fwidth(spot.x), fwidth(spot.y));
  vec2 pixel = (floor(spot * 16.0) + 0.5) / 16.0;
  if (pattern == ${PATTERN.scallops}) {
    if (isFlat) return color;
    // Teeth along the lower edge, with a darker arch over every gap.
    float down = floor((vHalf.y - vInside.y) * 16.0) / 16.0;
    float left = vHalf.y * 2.0 - down;
    float across = abs(fract(pixel.x / ${toGlsl(CITY.teeth.every)}) - 0.5) * 2.0;
    if (across < ${toGlsl(CITY.teeth.gap)} && left <= ${toGlsl(CITY.teeth.long)}) discard;
    float up = (left - ${toGlsl(CITY.teeth.long)}) / 0.5;
    if (up > 0.0 && across < 0.86 * sqrt(max(0.0, 1.0 - up * up))) return color * mix(0.92, 1.0, smoothstep(0.3, 0.9, blur));
    return left < 0.07 ? color * 0.72 : color;
  }
  if (pattern == ${PATTERN.stripe}) {
    float up = abs(vInside.y) / vHalf.y;
    return up < 0.45 && fract(pixel.x / 0.4) < 0.62 ? mix(vec3(0.82, 0.74, 0.55), color, smoothstep(0.1, 0.3, blur)) : color;
  }
  if (pattern == ${PATTERN.asphalt}) {
    float grain = speck(spot * 12.0, 501u);
    color *= mix(grain > 0.9 ? 1.55 : grain < 0.16 ? 0.72 : 1.0, 1.0, smoothstep(0.05, 0.16, blur));
    float worn = speck(spot * 1.5, 502u);
    color *= mix(worn > 0.86 ? 1.16 : 1.0, 1.0, smoothstep(0.4, 1.2, blur));
    // A broken line down the middle.
    if (vPattern.y > 0.5 && isFlat) {
      bool runsEast = vPattern.y < 1.5;
      float beside = abs(runsEast ? vInside.z : vInside.x);
      float along = runsEast ? vPlace.x : vPlace.z;
      if (beside < 0.075 && fract(along / 3.0) < 0.5 && speck(spot * 8.0, 503u) > 0.12) color = mix(vec3(${toLinear(CITY.lineColor).map(toGlsl)}), color, smoothstep(0.15, 0.6, blur));
    }
    return color;
  }
  if (pattern == ${PATTERN.tiles}) {
    vec2 tile = spot + vec2(mod(floor(spot.y), 2.0) * 0.5, 0.0);
    vec2 edge = abs(fract(tile) - 0.5);
    float own = speck(tile, 504u);
    float joint = max(edge.x, edge.y) > 0.455 ? 0.76 : 1.0;
    // Some corners are chipped.
    if (own > 0.7 && edge.x + edge.y > 0.8) joint = 0.84;
    return color * mix(joint, 0.95, smoothstep(0.08, 0.3, blur)) * (0.96 + 0.08 * own);
  }
  if (pattern == ${PATTERN.glass}) {
    // See-through glass, as old consoles drew it: only some of its pixels are there, more of them in a slanted streak.
    bool isStreak = fract((spot.x + spot.y) * 0.9) < 0.16;
    // At night, windows further off fill up with light. From close by you can still look through.
    float lit = 0.75 * lampPower * smoothstep(4.0, 11.0, length(vAway));
    if (ditherAt() > (isStreak ? 0.5 : 0.13) + lit) discard;
    return color;
  }
  if (pattern == ${PATTERN.door}) {
    // Boards, two sunken panels and a knob.
    vec2 up = vec2(vInside.x / vHalf.x, vInside.y / vHalf.y);
    float panel = max(abs(up.x) / 0.68, abs(abs(up.y + 0.04) - 0.46) / 0.36);
    float board = fract((vInside.x + vHalf.x) * 5.0) < 0.1 ? 0.86 : 1.0;
    vec2 knob = abs(vec2(abs(up.x) - 0.84, up.y + 0.06)) * vHalf.xy;
    if (vPattern.y * up.x <= 0.0 && max(knob.x, knob.y) < 0.045) return vec3(${toLinear([226, 184, 92]).map(toGlsl)});
    return color * (panel < 0.86 ? 0.84 * board : panel < 1.0 ? 0.66 : board);
  }
  if (pattern == ${PATTERN.wood}) {
    float board = floor((vHalf.x > vHalf.z || isFlat ? vPlace.x : vPlace.z) * 6.0);
    float grain = speck(vec2(board, floor((isFlat ? vPlace.z * 0.8 : vPlace.y * 10.0) + board * 3.0)), 505u);
    return color * mix(grain > 0.72 ? 0.86 : grain < 0.12 ? 1.12 : 1.0, 1.0, smoothstep(0.08, 0.25, blur));
  }
  // A dark pane with a glint in its upper corner.
  vec2 corner = vec2((facesEast ? vHalf.z + vInside.z : vHalf.x + vInside.x), vHalf.y - vInside.y);
  bool isGlint = abs(corner.x + corner.y - 0.42) < 0.07 && corner.x > 0.1 && corner.y > 0.1;
  return isGlint ? vec3(0.8) : color * (corner.y > vHalf.y ? 1.0 : 0.8);
}`,
    color_fragment: `diffuseColor.rgb *= addPattern(vPattern.x > ${toGlsl(PATTERN.wood - 0.5)} ? vTint : addAllBlots(vTint, 1.0));`,
    // Lamps, and windows seen from outside, shine at night. Everything else in a room gets the light of its lamp.
    opaque_fragment: `int kind = int(vPattern.x + 0.5);
${ADD_SHADOW}
if (kind == ${PATTERN.glow}) gl_FragColor.rgb = mix(gl_FragColor.rgb, vTint * 1.1, lampPower);
else if (kind == ${PATTERN.window} || kind == ${PATTERN.glass}) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${toLinear(INTERIOR.lamp).map(toGlsl)}) * (0.75 + 0.25 * vInside.y / vHalf.y), 0.85 * lampPower);
else gl_FragColor.rgb += diffuseColor.rgb * lampLight(vAway + cameraPosition, inverseTransformDirection(normal, viewMatrix));`,
  },
});

// ============================================================================
// BLOCKS
// ============================================================================

const NUMBERS = 11; // for each block: middle, pattern, half its size, extra, colour

/** Blocks as numbers for the graphics card. @param {Omit<Block, 'solid'>[]} blocks */
const toNumbers = (blocks) => Float32Array.from(blocks.flatMap(({ x0, x1, y0, y1, z0, z1, color, pattern, extra = 0 }) =>
  [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, pattern, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, extra, ...toLinear(color)]));

/** Streets, sidewalks, yards and planters: always drawn. @param {import('./cityLayout.js').Layout} layout */
function paveCity({ blocks, roads, planters }) {
  const { kerb, sink, kerbWide } = CITY;
  /** @type {Omit<Block, 'solid'>[]} */
  const paving = roads.map(({ along, ...road }) => ({ ...road, y0: -sink - 1, y1: 0, color: CITY.asphalt, pattern: PATTERN.asphalt, extra: along }));
  for (const { x0, x1, z0, z1 } of blocks) {
    // The kerb is a rim of darker stone around the tiles.
    paving.push({ x0, x1, z0, z1, y0: -1, y1: kerb - 0.02, color: CITY.kerbColor, pattern: PATTERN.plain });
    paving.push({ x0: x0 + kerbWide, x1: x1 - kerbWide, z0: z0 + kerbWide, z1: z1 - kerbWide, y0: 0, y1: kerb, color: CITY.sandstone, pattern: PATTERN.tiles });
  }
  const { long, wide, high, rim } = CITY.planter;
  for (const { x, z, isLong } of planters) {
    const [halfX, halfZ] = isLong ? [long / 2, wide / 2] : [wide / 2, long / 2];
    paving.push({ x0: x - halfX, x1: x + halfX, z0: z - halfZ, z1: z + halfZ, y0: 0, y1: kerb + high, color: CITY.planterColor, pattern: PATTERN.plain });
    paving.push({ x0: x - halfX + rim, x1: x + halfX - rim, z0: z - halfZ + rim, z1: z + halfZ - rim, y0: 0, y1: kerb + high + 0.02, color: CITY.soil, pattern: PATTERN.plain });
  }
  return toNumbers(paving);
}

/** @param {import('./cityDecompresser.js').City} city @param {THREE.Material} material */
function createCity(city, material) {
  const layout = layOutCity(city);
  const paving = paveCity(layout);
  // A house is worked out the first time somebody gets near it.
  /** @type {(ReturnType<typeof buildHouse> & { numbers: Float32Array[], solids: Block[] } | null)[]} */
  const houses = layout.lots.map(() => null);
  const getHouse = (/** @type {number} */ number) => {
    let house = houses[number];
    if (!house) {
      const built = buildHouse(layout.lots[number]);
      houses[number] = house = { ...built, numbers: built.levels.map(toNumbers), solids: built.levels[0].filter(({ solid }) => solid) };
    }
    return house;
  };

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(CUBE.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(CUBE.normals, 3));
  let room = 0;
  /** @type {THREE.InstancedInterleavedBuffer} */
  let buffer;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.y = city.turn;
  mesh.frustumCulled = false;

  return {
    city, layout, mesh, getHouse,
    /** Chooses how each house is drawn. @param {{ x: number, y: number, z: number }} eye in the city's own metres */
    choose(eye) {
      /** @type {Float32Array[]} */
      const lists = [paving];
      let count = paving.length;
      layout.lots.forEach((lot, number) => {
        const distance = Math.hypot(distToSquare(eye.x, eye.z, lot.x, lot.z, Math.max(lot.width, lot.depth) / 2), Math.max(0, eye.y - 6));
        const list = getHouse(number).numbers[distance < CITY.roomsUntil ? 0 : distance < CITY.detailUntil ? 1 : 2];
        lists.push(list);
        count += list.length;
      });
      if (count > room) {
        room = Math.ceil(count * 1.3);
        geometry.dispose(); // the graphics card needs a new, bigger list
        buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.ceil(room / NUMBERS) * NUMBERS), NUMBERS);
        geometry.setAttribute('place', new THREE.InterleavedBufferAttribute(buffer, 4, 0));
        geometry.setAttribute('build', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
        geometry.setAttribute('tint', new THREE.InterleavedBufferAttribute(buffer, 3, 8));
      }
      let at = 0;
      for (const list of lists) {
        buffer.array.set(list, at);
        at += list.length;
      }
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count);
      buffer.needsUpdate = true;
      geometry.instanceCount = count / NUMBERS;
    },
  };
}

// ============================================================================
// CITIES
// ============================================================================

const STEP = 4; // metres the camera moves before houses are chosen again
const STEP_UP = 0.6; // metres; a floor this much above the feet can still be stepped on
const isIn = (/** @type {Rect} */ { x0, x1, z0, z1 }, /** @type {number} */ x, /** @type {number} */ z, room = 0) => x > x0 - room && x < x1 + room && z > z0 - room && z < z1 + room;

/** @param {THREE.Scene} scene @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin @param {Uint8Array} file */
export function createCities(scene, origin, file) {
  const source = openCities(file);
  const material = createBlockMaterial();
  /** Cities in sight. @type {Map<import('./cityDecompresser.js').City, ReturnType<typeof createCity>>} */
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
    for (const found of shown.values()) {
      const { position } = found.mesh;
      if (Math.hypot(x - position.x, z - position.z) > found.layout.radius) continue;
      const world = origin.toWorld({ x, z });
      return { found, spot: toCity(found.city, world.x, world.z) };
    }
    return null;
  }
  /** Houses whose plot is near a spot. @param {ReturnType<typeof createCity>} city @param {{ x: number, z: number }} spot @param {number} reach */
  const findHouses = ({ layout, getHouse }, spot, reach) => layout.lots.flatMap((lot, number) =>
    (Math.abs(spot.x - lot.x) < lot.width / 2 + reach && Math.abs(spot.z - lot.z) < lot.depth / 2 + reach ? [getHouse(number)] : []));

  /** Shadows of the houses around the camera. @param {THREE.Vector3} eye */
  function castShadows(eye) {
    let nearest = null;
    for (const found of shown.values()) if (Math.hypot(eye.x - found.mesh.position.x, eye.z - found.mesh.position.z) < found.layout.radius + 150) nearest = found;
    if (!nearest) return setShadowBlocks(null, []);
    const { x, z } = origin.toWorld(eye);
    const spot = toCity(nearest.city, x, z);
    const near = nearest.layout.lots.map((lot, number) => ({ number, distance: Math.hypot(lot.x - spot.x, lot.z - spot.z) })).sort((a, b) => a.distance - b.distance);
    const { getHouse, mesh, city } = nearest;
    setShadowBlocks({ x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, turn: city.turn }, near.map(({ number }) => getHouse(number).body),
      near.slice(0, INTERIOR.light.most / 2).flatMap(({ number }) => getHouse(number).lamps));
  }

  return {
    shown,
    kinds: BUILDINGS,

    /** @param {THREE.Vector3} eye the camera, local @param {THREE.Vector3} [player] doors open for them */
    update(eye, player = eye) {
      visitor.value.copy(player);
      if (last.distanceTo(eye) < STEP) return;
      last.copy(eye);
      const world = origin.toWorld(eye);
      const near = new Set(source.findCities(world.x, world.z, VIEW.far));
      for (const [city, { mesh }] of shown) {
        if (near.has(city)) continue;
        scene.remove(mesh);
        mesh.geometry.dispose();
        shown.delete(city);
      }
      for (const city of near) {
        let found = shown.get(city);
        if (!found) {
          shown.set(city, (found = createCity(city, material)));
          place(found);
          scene.add(found.mesh);
        }
        found.choose({ ...toCity(city, world.x, world.z), y: eye.y - city.y });
      }
      castShadows(eye);
    },

    /** The floor under somebody's feet: a street, a room or a roof. null outside every city. @param {number} x @param {number} z local position
     * @param {number} [feet] height of the feet; floors above them do not count. Without it, the highest one is given */
    getGround(x, z, feet = Infinity) {
      const here = findCity(x, z);
      if (!here) return null;
      const { found, spot } = here;
      const { city, layout } = found;
      const block = layout.blockAt(spot.x, spot.z);
      let height = block ? CITY.kerb : 0;
      let slope = 0;
      if (!block && !layout.roads.some((road) => isIn(road, spot.x, spot.z))) return null;
      if (block) {
        for (const { surfaces } of findHouses(found, spot, 0)) {
          for (const surface of surfaces) {
            if (!isIn(surface, spot.x, spot.z) || (surface.hole && isIn(surface.hole, spot.x, spot.z))) continue;
            const here = surface.y + (surface.slope ?? 0) * (spot.x - surface.x0);
            if (here > height && city.y + here <= feet + STEP_UP) [height, slope] = [here, surface.slope ?? 0];
          }
        }
      }
      return { height: city.y + height, slopeX: slope * Math.cos(city.turn), slopeZ: -slope * Math.sin(city.turn), grass: 0, isStreet: true };
    },

    /** Walls and furniture near a spot. @param {number} x @param {number} z local position @returns {import('./playerPhysics.js').Solid[]} */
    getSolids(x, z) {
      const here = findCity(x, z);
      if (!here) return [];
      const { found: { city, mesh, ...found }, spot } = here;
      const frame = { x: mesh.position.x, z: mesh.position.z, turn: city.turn };
      const { long, wide, high } = CITY.planter;
      const rims = found.layout.planters.flatMap(({ x: atX, z: atZ, isLong }) => {
        if (Math.abs(atX - spot.x) > 4 || Math.abs(atZ - spot.z) > 4) return [];
        const [halfX, halfZ] = isLong ? [long / 2, wide / 2] : [wide / 2, long / 2];
        return [{ x0: atX - halfX, x1: atX + halfX, z0: atZ - halfZ, z1: atZ + halfZ, y0: 0, y1: CITY.kerb + high }];
      });
      const walls = findHouses({ city, mesh, ...found }, spot, 3).flatMap(({ solids }) => solids.filter((solid) => isIn(solid, spot.x, spot.z, 3)));
      return [...rims, ...walls].map((box) => ({ frame, box: { x0: box.x0, x1: box.x1, z0: box.z0, z1: box.z1 }, bottom: city.y + box.y0, top: city.y + box.y1 }));
    },

    /** Is a spot inside a wall, a floor or a piece of furniture? For the camera. @param {{ x: number, y: number, z: number }} place local position @param {number} room metres to stay away */
    isBlocked({ x, y, z }, room) {
      const here = findCity(x, z);
      if (!here || y > here.found.city.y + HOUSE.storey * 3 + 3) return false;
      const { found, spot } = here;
      const height = y - found.city.y;
      return findHouses(found, spot, room).some(({ levels, body }) => isIn(body, spot.x, spot.z, room) &&
        levels[0].some((block) => block.pattern !== PATTERN.door && height > block.y0 - room && height < block.y1 + room && isIn(block, spot.x, spot.z, room)));
    },
  };
}
