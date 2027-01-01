// Light: the sun and the sky, and the ray tracing that gives shadows on the land and reflections in the water.
// Rays are traced in the shaders. For shadows, against people's limbs and the plants' own triangles, leaf by leaf.
// For reflections, against simple shapes: limbs, trunks and balls.
// The shadows are drawn in small square blocks on the ground, so they fit the pixel look.
import * as THREE from 'three';
import { DAY, FOG, INTERIOR, LIGHT, SHADOWS, SKY, SUN } from './config.js';
import { clamp, lerp, smooth, toLinear } from './shorthands.js';

const glsl = (/** @type {number} */ value) => value.toFixed(4);
const vec3 = (/** @type {number[]} */ values) => `vec3(${values.map(glsl)})`;

// ============================================================================
// SKY
// ============================================================================

/** Colour of the haze where the player is. atmosphere.js sets it. */
export const haze = { value: new THREE.Color() };

/** Where the light comes from now: the sun, or the moon at night. setHour moves it. */
export const SUN_DIRECTION = new THREE.Vector3(...LIGHT.sun.direction).normalize();
const color = (/** @type {number[]} */ value) => new THREE.Color().setRGB(.../** @type {[number, number, number]} */ (toLinear(value)));

/** What every material needs to know about the light. */
export const lightUniforms = {
  SUN: { value: SUN_DIRECTION }, skyColor: { value: color(SKY.color) }, sunGlow: { value: color(SUN.glowColor) }, sunTint: { value: color(SUN.color) },
  shadowPower: { value: 1 }, // 0 = no shadows, 1 = as dark as they get
  lampPower: { value: 0 }, // 0 = lamps are off, 1 = they shine in full
};

/** The light at an hour of the day. isDay: the sun is up, not the moon. place: direction of the one that is up. day, night: how much it is either, 0-1.
 * Colours are 0-255. @param {number} hour 0-24 */
export function lightAt(hour) {
  const turn = ((hour - 6) / 12) * Math.PI;
  const length = Math.hypot(1, DAY.south);
  const sunHeight = Math.sin(turn) / length;
  const isDay = sunHeight >= 0;
  const flip = isDay ? 1 : -1;
  const place = [(Math.cos(turn) / length) * flip, Math.abs(sunHeight), DAY.south / length];
  const day = smooth(clamp((sunHeight - DAY.dusk.sunHeight) / (DAY.full - DAY.dusk.sunHeight), 0, 1));
  const night = smooth(clamp((DAY.dusk.sunHeight - sunHeight) / (DAY.dusk.sunHeight - DAY.night.sunHeight), 0, 1));
  const mix = (/** @type {number} */ noon, /** @type {number} */ dusk, /** @type {number} */ dark) => lerp(lerp(dusk, noon, day), dark, night);
  const mixAll = (/** @type {number[]} */ noon, /** @type {number[]} */ dusk, /** @type {number[]} */ dark) => noon.map((value, i) => mix(value, dusk[i], dark[i]));
  const rising = smooth(clamp(Math.abs(sunHeight) / 0.14, 0, 1)); // sun and moon change places while neither gives light
  return {
    isDay, place, day, night,
    sky: mixAll(SKY.color, DAY.dusk.sky, DAY.night.sky),
    tintHaze: (/** @type {number[]} */ haze) => mixAll(haze, DAY.dusk.haze, DAY.night.haze),
    disc: isDay ? mixAll(SUN.color, [255, 190, 112], [255, 150, 90]) : [214, 226, 246], // the sun or moon itself
    sun: mixAll(LIGHT.sun.color, DAY.dusk.sun, DAY.night.sun),
    sunStrength: mix(LIGHT.sun.strength, DAY.dusk.sunStrength, DAY.night.sunStrength) * rising,
    around: mixAll(LIGHT.sky.color, DAY.dusk.around, DAY.night.around),
    ground: mixAll(LIGHT.sky.ground, DAY.dusk.around, DAY.night.around),
    aroundStrength: mix(LIGHT.sky.strength, DAY.dusk.aroundStrength, DAY.night.aroundStrength),
    shadowPower: rising * (isDay ? 1 : 0.6),
  };
}

/** Gives all materials the light of an hour. @param {number} hour 0-24 */
export function setHour(hour) {
  const light = lightAt(hour);
  const [x, y, z] = light.place;
  SUN_DIRECTION.set(x, Math.max(y, DAY.lowestShadow), z).normalize();
  lightUniforms.skyColor.value.copy(color(light.sky));
  lightUniforms.sunTint.value.copy(color(light.disc));
  lightUniforms.sunGlow.value.copy(light.isDay ? color(SUN.glowColor) : color([84, 104, 150]));
  lightUniforms.shadowPower.value = light.shadowPower;
  lightUniforms.lampPower.value = smooth(clamp(1 - light.day * 2.5, 0, 1)); // they come on at dusk
  return light;
}

/** skyAt: the colour of the sky in a direction, for the sky itself and for its reflection. */
export const SKY_CODE = `uniform vec3 SUN;
uniform vec3 skyColor;
uniform vec3 sunGlow;
uniform vec3 sunTint;
uniform float shadowPower;
vec3 skyAt(vec3 direction, vec3 haze) {
  vec3 color = mix(haze, skyColor, floor(smoothstep(0.0, ${glsl(SKY.clearFrom)}, direction.y) * ${glsl(FOG.skySteps)} + 0.5) / ${glsl(FOG.skySteps)});
  float near = max(0.0, dot(direction, SUN));
  color += sunGlow * (${glsl(SUN.glow)} * pow(near, 90.0) + ${glsl(SUN.glow * 0.45)} * pow(near, 10.0));
  return color;
}
// The same with the sun in it, as a square. Only for mirrors: the real one is a cube (atmosphere.js).
vec3 skyWithSun(vec3 direction, vec3 haze) {
  vec3 across = normalize(cross(SUN, vec3(0.0, 1.0, 0.0)));
  vec2 off = abs(vec2(dot(direction, across), dot(direction, cross(across, SUN))));
  return max(off.x, off.y) < ${Math.sin((SUN.radius * Math.PI) / 180).toFixed(6)} && dot(direction, SUN) > 0.0 ? sunTint : skyAt(direction, haze);
}`;

// ============================================================================
// RAYS
// ============================================================================

/** What a ray can hit in a mirror; people cast shadows with limbs too. The number goes to the graphics card. */
export const CASTER = { limb: 0, crown: 1, shrub: 2, tree: 3 };

const from = Array.from({ length: SHADOWS.most }, () => new THREE.Vector4());
const to = Array.from({ length: SHADOWS.most }, () => new THREE.Vector4());
/** For each group: the area its shadows can fall on, as lowest x, lowest z, highest x, highest z. */
const areas = Array.from({ length: SHADOWS.groups }, () => new THREE.Vector4());
/** Where each group ends in the list. */
const ends = new Int32Array(SHADOWS.groups);
/** Place, turn, size and shape of every plant that casts a shadow now; see setShadowPlants. */
const plantSpots = new THREE.DataTexture(new Float32Array(SHADOWS.plants * 8), SHADOWS.plants * 2, 1, THREE.RGBAFormat, THREE.FloatType);
/** Lamps of the houses nearby, and the one city whose houses and lamps count. */
export const lampUniforms = {
  lampPower: lightUniforms.lampPower, blockFrame: { value: new THREE.Vector4() }, blockTurn: { value: new THREE.Vector2(1, 0) }, lampCount: { value: 0 },
  lampSpots: { value: Array.from({ length: INTERIOR.light.most }, () => new THREE.Vector4()) }, lampRooms: { value: Array.from({ length: INTERIOR.light.most }, () => new THREE.Vector4()) },
};
/** Furniture that throws shadows: one row for every lamp, and two places for every thing: its lowest and its highest corner. */
const roomThings = new THREE.DataTexture(new Float32Array(INTERIOR.shadow.most * 2 * INTERIOR.light.most * 4), INTERIOR.shadow.most * 2, INTERIOR.light.most, THREE.RGBAFormat, THREE.FloatType);
/** All materials share these. Nothing is ever drawn into a shadow picture: every shadow is worked out from these few numbers. */
export const casterUniforms = {
  ...lightUniforms, ...lampUniforms,
  casterFrom: { value: from }, casterTo: { value: to }, casterCount: { value: 0 },
  casterAreas: { value: areas }, casterEnds: { value: ends },
  blockCount: { value: 0 },
  shadowBlocks: { value: Array.from({ length: SHADOWS.blocks }, () => new THREE.Vector4()) }, blockTops: { value: new Float32Array(SHADOWS.blocks) },
  roomThings: { value: roomThings },
  plantShapes: { value: /** @type {THREE.DataTexture | null} */ (null) }, plantSpots: { value: plantSpots }, plantCount: { value: 0 },
};

/** One shape in local metres. A limb runs from a to b. A crown, shrub or tree sits around a, and b holds its turn (x) and half its height (y).
 * @typedef {{ kind: number, a: number[], b: number[], radius: number }} Caster */

const SLOPE = 6; // metres that the ground may lie below the foot of a caster, on which its shadow still counts

/** Gives the shaders the shapes for this frame, the most important first. Each list is a group that stands together.
 * @param {Caster[][]} groups people: they cast shadows, and the water mirrors them @param {Caster[]} [mirrored] simple shapes of plants, only for the water: their shadows are traced on the real ones */
export function setCasters(groups, mirrored = []) {
  let count = 0;
  let group = 0;
  for (const list of groups) {
    if (!list.length || count === SHADOWS.most || group === SHADOWS.groups) continue;
    const area = [Infinity, Infinity, -Infinity, -Infinity];
    const shown = list.slice(0, SHADOWS.most - count);
    const lowest = Math.min(...shown.map(({ a, b, kind }) => Math.min(a[1], kind === CASTER.limb ? b[1] : a[1]))) - SLOPE;
    for (const { kind, a, b, radius } of shown) {
      from[count].set(a[0], a[1], a[2], radius);
      to[count++].set(b[0], b[1], b[2], kind);
      for (const end of kind === CASTER.limb ? [a, b] : [a]) {
        // From right below the shape to where the sun throws its shadow on the lowest ground.
        const fall = (end[1] + radius - lowest) / SUN_DIRECTION.y;
        for (const far of [0, fall]) {
          const [x, z] = [end[0] - SUN_DIRECTION.x * far, end[2] - SUN_DIRECTION.z * far];
          area[0] = Math.min(area[0], x - radius);
          area[1] = Math.min(area[1], z - radius);
          area[2] = Math.max(area[2], x + radius);
          area[3] = Math.max(area[3], z + radius);
        }
      }
    }
    areas[group].fromArray(area);
    ends[group++] = count;
  }
  for (; group < SHADOWS.groups; group++) ends[group] = count; // empty
  for (const { kind, a, b, radius } of mirrored) {
    if (count === SHADOWS.most) break;
    from[count].set(a[0], a[1], a[2], radius);
    to[count++].set(b[0], b[1], b[2], kind);
  }
  casterUniforms.casterCount.value = count;
}

// --- Plants: their real triangles, as numbers in a texture. Every plant near the camera names its shape, its place, turn and size ---

const BUNCH = 12; // triangles that share one ball. A ray that misses the ball skips them all
const ROW = 256; // numbers in groups of 4 per row of the texture; a triangle takes 4 groups

/** Hands over the triangles that shadows are traced on. @param {THREE.BufferGeometry[]} geometries with `position` and `skin`, see plants.js
 * @returns {{ first: number, count: number, radius: number, height: number }[]} which bunches are its own, and how far it reaches */
export function setPlantShapes(geometries) {
  const total = geometries.reduce((sum, { attributes }) => sum + attributes.position.count / 3, 0);
  const bunches = geometries.reduce((sum, { attributes }) => sum + Math.ceil(attributes.position.count / 3 / BUNCH), 0);
  const rows = Math.ceil((bunches * 2 + total * 4) / ROW);
  const numbers = new Float32Array(rows * ROW * 4);
  // First every bunch: middle and size of its ball, where its triangles start and how many there are. Then all triangles.
  let bunch = 0;
  let at = bunches * 8;
  const shapes = geometries.map(({ attributes }) => {
    const [points, skins] = [attributes.position.array, attributes.skin.array];
    const shape = { first: bunch, count: Math.ceil(points.length / 9 / BUNCH), radius: 0, height: 0 };
    for (let from = 0; from < points.length; from += BUNCH * 9) {
      const own = points.subarray(from, from + BUNCH * 9);
      const middle = [0, 0, 0];
      own.forEach((/** @type {number} */ value, /** @type {number} */ i) => (middle[i % 3] += value / (own.length / 3)));
      let reach = 0;
      for (let i = 0; i < own.length; i += 3) reach = Math.max(reach, Math.hypot(own[i] - middle[0], own[i + 1] - middle[1], own[i + 2] - middle[2]));
      numbers.set([...middle, reach * reach * 1.001, at / 4 + (from / 9) * 4, own.length / 9], bunch++ * 8);
    }
    for (let i = 0; i < points.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((corner) => [points[i + corner], points[i + corner + 1], points[i + corner + 2]]);
      const [pattern, acrossA, alongA, , acrossB, alongB, , acrossC, alongC] = skins.subarray(i, i + 9);
      numbers.set([...a, pattern, ...b, acrossA, ...c, acrossB, acrossC, alongA, alongB, alongC], at);
      at += 16;
      for (const [x, y, z] of [a, b, c]) {
        shape.radius = Math.max(shape.radius, Math.hypot(x, z));
        shape.height = Math.max(shape.height, y);
      }
    }
    return shape;
  });
  const texture = new THREE.DataTexture(numbers, ROW, rows, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  casterUniforms.plantShapes.value = texture;
  return shapes;
}

/** The plants whose shadows show now. @param {{ x: number, y: number, z: number, turn: number, wide: number, high: number, shape: ReturnType<typeof setPlantShapes>[number] }[]} plants nearest first, local position */
export function setShadowPlants(plants) {
  const numbers = /** @type {Float32Array} */ (plantSpots.image.data);
  const count = Math.min(plants.length, SHADOWS.plants);
  for (let i = 0; i < count; i++) {
    const { x, y, z, turn, wide, high, shape } = plants[i];
    // Whole numbers up to 16 million fit exactly, so two of them can share one place.
    numbers.set([x, y, z, turn, wide, high, shape.first * 1024 + shape.count, Math.ceil(shape.radius * wide * 8) * 1024 + Math.ceil(shape.height * high * 8)], i * 8);
  }
  casterUniforms.plantCount.value = count;
  plantSpots.needsUpdate = true;
}

/** Houses, as boxes that all stand in one city. @param {{ x: number, y: number, z: number, turn: number } | null} frame where that city's middle is, local, and how it is turned
 * @param {{ x0: number, x1: number, z0: number, z1: number, y1: number }[]} blocks nearest first, in the city's own metres
 * @param {import('./buildings.js').Lamp[]} [lamps] nearest first */
export function setShadowBlocks(frame, blocks, lamps = []) {
  const count = frame ? Math.min(blocks.length, SHADOWS.blocks) : 0;
  casterUniforms.blockCount.value = count;
  lampUniforms.lampCount.value = frame ? Math.min(lamps.length, INTERIOR.light.most) : 0;
  const things = /** @type {Float32Array} */ (roomThings.image.data);
  const row = INTERIOR.shadow.most * 8;
  roomThings.needsUpdate = lampUniforms.lampCount.value > 0;
  lamps.slice(0, lampUniforms.lampCount.value).forEach(({ x, y, z, floor, room, casters }, i) => {
    things.fill(0, i * row, (i + 1) * row);
    for (let n = 0; n < casters.length / 6; n++) things.set([...casters.subarray(n * 6, n * 6 + 3), 1, ...casters.subarray(n * 6 + 3, n * 6 + 6), 0], i * row + n * 8);
    lampUniforms.lampSpots.value[i].set(x, y, z, floor);
    lampUniforms.lampRooms.value[i].set(room.x0, room.z0, room.x1, room.z1);
  });
  if (!frame) return;
  casterUniforms.blockFrame.value.set(frame.x, frame.y, frame.z, 0);
  casterUniforms.blockTurn.value.set(Math.cos(frame.turn), Math.sin(frame.turn));
  const inset = 0.04; // so that a wall does not shade itself
  for (let i = 0; i < count; i++) {
    const { x0, x1, z0, z1, y1 } = blocks[i];
    casterUniforms.shadowBlocks.value[i].set(x0 + inset, z0 + inset, x1 - inset, z1 - inset);
    casterUniforms.blockTops.value[i] = y1;
  }
}

/** hitCaster: the kind of simple shape a ray hits, or -1. shadowAt: how much light is left at a spot. */
export const RAY_CODE = `uniform vec4 casterFrom[${SHADOWS.most}];
uniform vec4 casterTo[${SHADOWS.most}];
uniform int casterCount;
uniform vec4 casterAreas[${SHADOWS.groups}];
uniform int casterEnds[${SHADOWS.groups}];
uniform highp sampler2D plantShapes;
uniform highp sampler2D plantSpots;
uniform int plantCount;
uniform vec4 blockFrame;
uniform vec2 blockTurn;
uniform int blockCount;
uniform vec4 shadowBlocks[${SHADOWS.blocks}];
uniform float blockTops[${SHADOWS.blocks}];
int hitCaster(vec3 spot, vec3 ray, int first, int last) {
  for (int i = first; i < last; i++) {
    vec4 a = casterFrom[i];
    vec4 b = casterTo[i];
    int kind = int(b.w);
    vec3 offset = a.xyz - spot;
    if (kind == ${CASTER.limb}) {
      // Closest distance between the ray and the middle line of the limb.
      vec3 line = b.xyz - a.xyz;
      float along = dot(ray, line);
      float lengthSq = dot(line, line);
      float ahead = dot(ray, offset);
      float t = clamp((along * ahead - dot(line, offset)) / max(lengthSq - along * along, 0.0001), 0.0, 1.0);
      vec3 gap = offset + line * t;
      gap -= ray * max(0.0, dot(ray, gap));
      if (dot(gap, gap) < a.w * a.w) return kind;
    } else {
      // A flattened ball.
      vec3 squash = vec3(1.0, a.w / b.y, 1.0);
      vec3 ballRay = normalize(ray * squash);
      vec3 ballOffset = offset * squash;
      float ahead = dot(ballOffset, ballRay);
      if (ahead <= 0.0) continue;
      vec3 off = ballRay * ahead - ballOffset; // from the middle to where the ray comes closest
      if (dot(off, off) < a.w * a.w) return kind;
    }
  }
  return -1;
}
vec4 readShape(int number) { return texelFetch(plantShapes, ivec2(number % ${ROW}, number / ${ROW}), 0); }
// Does a ray hit one of a plant's triangles? Both are in the plant's own metres. Between its leaves the ray goes on.
bool hitPlant(vec3 spot, vec3 ray, int first, int count) {
  float raySq = dot(ray, ray);
  for (int bunch = first; bunch < first + count; bunch++) {
    vec4 ball = readShape(bunch * 2);
    vec3 aside = cross(ball.xyz - spot, ray);
    if (dot(aside, aside) > ball.w * raySq) continue;
    vec4 list = readShape(bunch * 2 + 1);
    int end = int(list.x) + int(list.y) * 4;
    for (int i = int(list.x); i < end; i += 4) {
      vec4 a = readShape(i);
      vec4 b = readShape(i + 1);
      vec4 c = readShape(i + 2);
      vec3 sideB = b.xyz - a.xyz;
      vec3 sideC = c.xyz - a.xyz;
      vec3 across = cross(ray, sideC);
      float turned = dot(sideB, across);
      if (abs(turned) < 0.000001) continue;
      vec3 off = spot - a.xyz;
      float u = dot(off, across) / turned;
      if (u < 0.0 || u > 1.0) continue;
      vec3 up = cross(off, sideB);
      float v = dot(ray, up) / turned;
      if (v < 0.0 || u + v > 1.0 || dot(sideC, up) / turned < 0.0) continue;
      if (a.w < 2.0) return true; // wood, flowers and pads are solid
      vec4 skin = readShape(i + 3);
      vec3 share = vec3(1.0 - u - v, u, v);
      float side = abs(dot(share, vec3(b.w, c.w, skin.x)));
      float place = abs(fract(dot(share, skin.yzw) * ${glsl(SHADOWS.leaves)}) - 0.5) * 2.0;
      if (side < 0.12 || place < (a.w - 2.0) * pow(max(sin(3.1416 * min(1.0, side * 0.93 + 0.06)), 0.0), 0.6) + 0.12) return true;
    }
  }
  return false;
}
float shadowAt(vec3 spot) {
  if (distance(spot, cameraPosition) > ${glsl(SHADOWS.reach)}) return 1.0;
  spot.xz = (floor(spot.xz / ${glsl(SHADOWS.block)}) + 0.5) * ${glsl(SHADOWS.block)};
  float dark = mix(1.0, ${glsl(SHADOWS.light)}, shadowPower);
  int first = 0;
  for (int group = 0; group < ${SHADOWS.groups}; group++) {
    int last = casterEnds[group];
    vec4 area = casterAreas[group];
    if (last > first && all(greaterThan(spot.xz, area.xy)) && all(lessThan(spot.xz, area.zw)) && hitCaster(spot, SUN, first, last) >= 0) return dark;
    first = last;
  }
  if (blockCount > 0) {
    // Houses: where does the ray enter and leave each box?
    vec3 off = spot - blockFrame.xyz;
    vec3 from = vec3(blockTurn.x * off.x - blockTurn.y * off.z, off.y, blockTurn.y * off.x + blockTurn.x * off.z);
    vec3 ray = vec3(blockTurn.x * SUN.x - blockTurn.y * SUN.z, SUN.y, blockTurn.y * SUN.x + blockTurn.x * SUN.z);
    vec2 flatRay = 1.0 / (ray.xz + vec2(0.00001));
    for (int i = 0; i < blockCount; i++) {
      vec2 a = (shadowBlocks[i].xy - from.xz) * flatRay;
      vec2 b = (shadowBlocks[i].zw - from.xz) * flatRay;
      vec2 enter = min(a, b);
      vec2 leave = max(a, b);
      if (max(max(enter.x, enter.y), 0.0) < min(min(leave.x, leave.y), (blockTops[i] - from.y) / ray.y)) return dark;
    }
  }
  // Seen from above, a plant's shadow lies in a strip that points away from the sun. Outside it, its triangles are never touched.
  float flatSun = length(SUN.xz);
  vec2 toSun = SUN.xz / flatSun;
  for (int i = 0; i < plantCount; i++) {
    vec4 plant = texelFetch(plantSpots, ivec2(i * 2, 0), 0);
    vec2 off = plant.xz - spot.xz;
    vec4 build = texelFetch(plantSpots, ivec2(i * 2 + 1, 0), 0);
    float radius = floor(build.w / 1024.0) / 8.0;
    if (abs(off.x * toSun.y - off.y * toSun.x) > radius) continue;
    float ahead = dot(off, toSun);
    float height = mod(build.w, 1024.0) / 8.0 + plant.y - spot.y;
    if (ahead < -radius || ahead > radius + max(0.0, height) * flatSun / SUN.y) continue;
    float c = cos(plant.w);
    float s = sin(plant.w);
    mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    vec3 size = build.xyx;
    if (hitPlant(((spot - plant.xyz) * turn) / size, (SUN * turn) / size, int(build.z / 1024.0), int(mod(build.z, 1024.0)))) return dark;
  }
  return 1.0;
}`;

/** findLamp: the lamp of the room that a spot lies in, or -1. lampLight: its light. Walls keep it inside. toTown turns a spot from local metres to the city's own.
 * normal: a direction in the world. Needs blockFrame and blockTurn. */
export const LAMP_CODE = `uniform float lampPower;
uniform int lampCount;
uniform vec4 lampSpots[${INTERIOR.light.most}];
uniform vec4 lampRooms[${INTERIOR.light.most}];
vec3 turnToTown(vec3 way) { return vec3(blockTurn.x * way.x - blockTurn.y * way.z, way.y, blockTurn.y * way.x + blockTurn.x * way.z); }
vec3 toTown(vec3 spot) { return turnToTown(spot - blockFrame.xyz); }
int findLamp(vec3 place) {
  for (int i = 0; i < lampCount; i++) {
    vec4 room = lampRooms[i];
    // Half a wall further than the room, so that the opening between two rooms is lit, but never the outside of the house.
    if (all(greaterThan(place.xz, room.xy - 0.15)) && all(lessThan(place.xz, room.zw + 0.15)) && place.y > lampSpots[i].w - 0.05 && place.y < lampSpots[i].y + 0.7) return i;
  }
  return -1;
}
vec3 lampLight(int lamp, vec3 place, vec3 side) {
  if (lamp < 0 || lampPower < 0.01) return vec3(0.0);
  vec3 way = lampSpots[lamp].xyz - place;
  float facing = 0.4 + 0.6 * max(0.0, dot(side, normalize(way)));
  return ${vec3(toLinear(INTERIOR.lamp))} * lampPower * ${glsl(INTERIOR.light.power)} * facing / (1.0 + dot(way, way) * ${glsl(INTERIOR.light.fade)});
}`;

/** isShaded: does furniture or a person stand between a spot in a room and its lamp? A ray goes there and back, as for shadows outside. Needs LAMP_CODE and RAY_CODE. */
export const ROOM_SHADOW_CODE = `uniform highp sampler2D roomThings;
bool isShaded(int lamp, vec3 place, vec3 side) {
  // In small squares along the surface, and a little off it.
  vec3 blocky = (floor(place / ${glsl(INTERIOR.shadow.block)}) + 0.5) * ${glsl(INTERIOR.shadow.block)};
  vec3 from = mix(blocky, place, step(0.5, abs(side))) + side * 0.02;
  vec3 way = lampSpots[lamp].xyz - from;
  if (dot(way, side) <= 0.0) return false; // turned away from it: dark enough already
  vec3 inverse = 1.0 / (way + vec3(0.00001));
  for (int i = 0; i < ${INTERIOR.shadow.most}; i++) {
    vec4 low = texelFetch(roomThings, ivec2(i * 2, lamp), 0);
    if (low.w < 0.5) break;
    vec3 a = (low.xyz - from) * inverse;
    vec3 b = (texelFetch(roomThings, ivec2(i * 2 + 1, lamp), 0).xyz - from) * inverse;
    vec3 enter = min(a, b);
    vec3 leave = max(a, b);
    if (max(max(enter.x, enter.y), max(enter.z, 0.0)) < min(min(leave.x, leave.y), min(leave.z, 0.98))) return true;
  }
  // People: the same limbs as in the sun.
  vec3 ray = normalize(vec3(blockTurn.x * way.x + blockTurn.y * way.z, way.y, -blockTurn.y * way.x + blockTurn.x * way.z));
  vec3 spot = vec3(blockTurn.x * from.x + blockTurn.y * from.z, from.y, -blockTurn.y * from.x + blockTurn.x * from.z) + blockFrame.xyz;
  return casterEnds[0] > 0 && hitCaster(spot, ray, 0, casterEnds[0]) >= 0;
}`;

/** What a ray sees when it hits each kind, for reflections. */
export const REFLECTED_COLORS = `const vec3 CASTER_COLORS[4] = vec3[](${[[120, 84, 58], [84, 108, 56], [98, 114, 76], [88, 112, 60]].map((color) => vec3(toLinear(color)))});`;
