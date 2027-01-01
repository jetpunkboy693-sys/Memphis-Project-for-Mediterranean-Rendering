// Light: the sun and the sky, and the ray tracing that gives shadows on the land and reflections in the water.
// Rays are traced in the shaders. For shadows, against people's limbs and the plants' own triangles, leaf by leaf.
// For reflections, against simple shapes: limbs, trunks and balls.
// The shadows are drawn in small square blocks on the ground, so they fit the pixel look.
import * as THREE from 'three';
import { CITY, CLOUDS, DAY, FOG, INTERIOR, LIGHT, SHADOWS, SKY, SUN } from './config.js';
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
  lampPower: { value: 0 }, // 0 = streetlights are off, 1 = they shine in full
  roomPower: { value: 1 }, // the same for lamps in rooms, which never go off completely
  dayShare: { value: 1 }, // 1 = it is day
  cloudColor: { value: color(CLOUDS.day) }, cloudTime: { value: 0 },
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
    clouds: mixAll(CLOUDS.day, CLOUDS.dusk, CLOUDS.night),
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
  lightUniforms.roomPower.value = Math.max(INTERIOR.light.byDay, lightUniforms.lampPower.value);
  lightUniforms.dayShare.value = light.day;
  lightUniforms.cloudColor.value.copy(color(light.clouds));
  return light;
}

/** skyAt: the colour of the sky in a direction, for the sky itself and for its reflection. */
export const SKY_CODE = `uniform vec3 SUN;
uniform vec3 skyColor;
uniform vec3 sunGlow;
uniform vec3 sunTint;
uniform float shadowPower;
uniform vec3 cloudColor;
uniform float cloudTime;
float cloudHash(vec2 spot) { return fract(sin(dot(spot, vec2(127.1, 311.7))) * 43758.5453); }
float cloudNoise(vec2 spot) {
  vec2 cell = floor(spot);
  vec2 part = spot - cell;
  part *= part * (3.0 - 2.0 * part);
  return mix(mix(cloudHash(cell), cloudHash(cell + vec2(1.0, 0.0)), part.x), mix(cloudHash(cell + vec2(0.0, 1.0)), cloudHash(cell + 1.0), part.x), part.y);
}
// How thick the clouds are at a square of their layer, from 0 to 1.
float cloudAt(vec2 square) {
  vec2 spot = square * ${glsl(CLOUDS.size)};
  float value = cloudNoise(spot * 0.9) * 0.55 + cloudNoise(spot * 2.3 + 7.0) * 0.3 + cloudNoise(spot * 5.9 - 3.0) * 0.15;
  return smoothstep(${glsl(0.8 - CLOUDS.cover * 0.8)}, ${glsl(0.92 - CLOUDS.cover * 0.8)}, value);
}
vec3 addClouds(vec3 color, vec3 direction) {
  float show = smoothstep(${glsl(CLOUDS.from[0])}, ${glsl(CLOUDS.from[1])}, direction.y);
  if (show <= 0.0) return color;
  // They lie in a flat layer, cut into squares. Towards the horizon those get smaller than a pixel, so the squares grow with the distance.
  float grow = exp2(max(0.0, floor(log2(0.5 / max(direction.y, 0.02)))));
  vec2 square = floor((direction.xz / (direction.y + 0.1) + cloudTime * ${glsl(CLOUDS.speed)} * vec2(0.8, 0.6)) / ${glsl(CLOUDS.size)} / grow) * grow;
  float thick = cloudAt(square);
  if (thick <= 0.0) return color;
  // The side that looks away from the sun is a shade darker.
  float behind = cloudAt(square + floor(SUN.xz * 4.0 + 0.5));
  vec3 cloud = cloudColor * (behind > 0.5 ? ${glsl(CLOUDS.shade)} : 1.0);
  return mix(color, cloud, floor(thick * 3.0 + 0.5) / 3.0 * show * ${glsl(CLOUDS.strength)});
}
vec3 skyAt(vec3 direction, vec3 haze) {
  vec3 color = mix(haze, skyColor, floor(smoothstep(0.0, ${glsl(SKY.clearFrom)}, direction.y) * ${glsl(FOG.skySteps)} + 0.5) / ${glsl(FOG.skySteps)});
  color = addClouds(color, direction);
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
const vec4s = (/** @type {number} */ count) => ({ value: Array.from({ length: count }, () => new THREE.Vector4()) });
/** Lamps in the rooms nearby, and streetlights. frames: x and z of the middle of their house, and the cosine and sine of its turn. spots: in the house's own metres; w is the floor of the room. */
export const lampUniforms = {
  lampPower: lightUniforms.lampPower, roomPower: lightUniforms.roomPower, townHeight: { value: 0 }, lampCount: { value: 0 }, lampSpots: vec4s(INTERIOR.light.most), lampRooms: vec4s(INTERIOR.light.most), lampFrames: vec4s(INTERIOR.light.most), lampTops: { value: Array.from({ length: INTERIOR.light.most }, () => new THREE.Vector2()) },
  streetCount: { value: 0 }, streetLamps: vec4s(CITY.lights.most),
};
/** @param {number} wide @param {number} high */
const numberPicture = (wide, high) => new THREE.DataTexture(new Float32Array(wide * high * 4), wide, high, THREE.RGBAFormat, THREE.FloatType);
/** Furniture that throws shadows: one row for every lamp, and two places for every thing: its lowest and its highest corner.
 * After them come the openings of the room that light can pass: 1 = an open hole, 2 = a window with bars. */
const roomThings = numberPicture((INTERIOR.shadow.most + INTERIOR.shadow.holes) * 2, INTERIOR.light.most);
/** Buildings and street things. The first row has 3 places for each group: its frame, its outline seen from above, and its height with the boxes that are its own. The second row has 2 places for each box. */
const shadowBoxes = numberPicture(Math.max(SHADOWS.buildings * 3, SHADOWS.boxes * 2), 2);
/** All materials share these. Nothing is ever drawn into a shadow picture: every shadow is worked out from these few numbers. */
export const casterUniforms = {
  ...lightUniforms, ...lampUniforms,
  casterFrom: { value: from }, casterTo: { value: to }, casterCount: { value: 0 },
  casterAreas: { value: areas }, casterEnds: { value: ends },
  groupCount: { value: 0 }, shadowBoxes: { value: shadowBoxes }, roomThings: { value: roomThings },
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

/** Where something stands, in local metres. @typedef {{ x: number, z: number, turn: number }} Frame */
/** A hole that light can pass, in the own metres of its house. @typedef {{ box: import('./culling.js').Box, isPane: boolean }} Hole */
/** Things that cast shadows together. boxes: lowest and highest x, y and z of each, in its own metres and above the streets. bodies: how many of them, from the first, are the walls of a house. @typedef {{ frame: Frame, boxes: number[][], bodies?: number }} ShadowGroup */

/** Buildings and things on the streets of one city. @param {number} height of its streets @param {ShadowGroup[]} groups nearest first */
export function setShadowBuildings(height, groups) {
  const numbers = /** @type {Float32Array} */ (shadowBoxes.image.data);
  const row = shadowBoxes.image.width * 4;
  lampUniforms.townHeight.value = height;
  let [count, used] = [0, 0];
  for (const { frame, boxes, bodies = 0 } of groups) {
    if (count === SHADOWS.buildings || used + boxes.length > SHADOWS.boxes) break;
    const edge = (/** @type {number} */ i, /** @type {(...values: number[]) => number} */ choose) => choose(...boxes.map((box) => box[i]));
    numbers.set([frame.x, frame.z, Math.cos(frame.turn), Math.sin(frame.turn), edge(0, Math.min), edge(4, Math.min), edge(1, Math.max), edge(5, Math.max), edge(3, Math.max), used, boxes.length, bodies], count++ * 12);
    for (const [x0, x1, y0, y1, z0, z1] of boxes) numbers.set([x0, y0, z0, 0, x1, y1, z1, 0], row + used++ * 8);
  }
  casterUniforms.groupCount.value = count;
  shadowBoxes.needsUpdate = true;
}

/** Lamps in rooms. @param {{ frame: Frame, lamp: import('./buildings.js').Lamp, holes: Hole[] }[]} lamps nearest first */
export function setLamps(lamps) {
  const count = Math.min(lamps.length, INTERIOR.light.most);
  lampUniforms.lampCount.value = count;
  if (!count) return;
  const things = /** @type {Float32Array} */ (roomThings.image.data);
  const row = (INTERIOR.shadow.most + INTERIOR.shadow.holes) * 8;
  lamps.slice(0, count).forEach(({ frame, lamp: { x, y, z, floor, top, power, room, casters }, holes }, i) => {
    things.fill(0, i * row, (i + 1) * row);
    for (let n = 0; n < casters.length / 6; n++) things.set([...casters.subarray(n * 6, n * 6 + 3), 1, ...casters.subarray(n * 6 + 3, n * 6 + 6), 0], i * row + n * 8);
    holes.slice(0, INTERIOR.shadow.holes).forEach(({ box, isPane }, n) => things.set([box.x0, box.y0, box.z0, isPane ? 2 : 1, box.x1, box.y1, box.z1, 0], i * row + (INTERIOR.shadow.most + n) * 8));
    lampUniforms.lampSpots.value[i].set(x, y, z, floor);
    lampUniforms.lampTops.value[i].set(top, power);
    lampUniforms.lampRooms.value[i].set(room.x0, room.z0, room.x1, room.z1);
    lampUniforms.lampFrames.value[i].set(frame.x, frame.z, Math.cos(frame.turn), Math.sin(frame.turn));
  });
  roomThings.needsUpdate = true;
}

/** Streetlights, and fires in front of big buildings. A turn of 200 and more is a beacon; see streetLight. @param {{ x: number, y: number, z: number, turn: number }[]} spots nearest first, local. Their arms point along their turn; 100 = it has no arms */
export function setStreetLamps(spots) {
  lampUniforms.streetCount.value = Math.min(spots.length, CITY.lights.most);
  spots.slice(0, CITY.lights.most).forEach(({ x, y, z, turn }, i) => lampUniforms.streetLamps.value[i].set(x, y, z, turn));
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
uniform float townHeight;
uniform int groupCount;
uniform highp sampler2D shadowBoxes;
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
bool hitPlant(vec3 spot, vec3 ray, float limit, int first, int count) {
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
      float far = dot(sideC, up) / turned;
      if (v < 0.0 || u + v > 1.0 || far < 0.0 || far > limit) continue;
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
// Is a building or a thing on a street in the way? The ray ends after limit times its length. Each group is first asked as a whole, then box by box.
bool hitBuildings(vec3 spot, vec3 ray, float limit) {
  for (int i = 0; i < groupCount; i++) {
    vec4 frame = texelFetch(shadowBoxes, ivec2(i * 3, 0), 0);
    vec4 outline = texelFetch(shadowBoxes, ivec2(i * 3 + 1, 0), 0);
    vec2 off = spot.xz - frame.xy;
    vec3 from = vec3(frame.z * off.x - frame.w * off.y, spot.y - townHeight, frame.w * off.x + frame.z * off.y);
    vec3 inverse = 1.0 / (vec3(frame.z * ray.x - frame.w * ray.z, ray.y, frame.w * ray.x + frame.z * ray.z) + vec3(0.00001));
    vec2 a = (outline.xy - from.xz) * inverse.xz;
    vec2 b = (outline.zw - from.xz) * inverse.xz;
    vec2 enter = min(a, b);
    vec2 leave = max(a, b);
    float start = max(max(enter.x, enter.y), 0.0);
    if (start >= min(min(leave.x, leave.y), limit)) continue;
    vec4 list = texelFetch(shadowBoxes, ivec2(i * 3 + 2, 0), 0);
    if (ray.y > 0.0 && start >= (list.x - from.y) * inverse.y) continue;
    int last = int(list.y + list.z);
    for (int n = int(list.y); n < last; n++) {
      vec3 low = (texelFetch(shadowBoxes, ivec2(n * 2, 1), 0).xyz - from) * inverse;
      vec3 high = (texelFetch(shadowBoxes, ivec2(n * 2 + 1, 1), 0).xyz - from) * inverse;
      vec3 near3 = min(low, high);
      vec3 far3 = max(low, high);
      if (max(max(near3.x, near3.y), max(near3.z, 0.0)) < min(min(far3.x, far3.y), min(far3.z, limit))) return true;
    }
  }
  return false;
}
// Is a plant in the way? Seen from above, its shadow lies in a strip along the ray. Outside it, its triangles are never touched.
bool hitPlants(vec3 spot, vec3 ray, float limit) {
  float flatRay = max(length(ray.xz), 0.0001);
  vec2 ahead2 = ray.xz / flatRay;
  for (int i = 0; i < plantCount; i++) {
    vec4 plant = texelFetch(plantSpots, ivec2(i * 2, 0), 0);
    vec2 off = plant.xz - spot.xz;
    vec4 build = texelFetch(plantSpots, ivec2(i * 2 + 1, 0), 0);
    float radius = floor(build.w / 1024.0) / 8.0;
    if (abs(off.x * ahead2.y - off.y * ahead2.x) > radius) continue;
    float ahead = dot(off, ahead2);
    float height = mod(build.w, 1024.0) / 8.0 + plant.y - spot.y;
    if (ahead < -radius || ahead > radius + min(limit * flatRay, max(0.0, height) * flatRay / max(ray.y, 0.001))) continue;
    float c = cos(plant.w);
    float s = sin(plant.w);
    mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    vec3 size = build.xyx;
    if (hitPlant(((spot - plant.xyz) * turn) / size, (ray * turn) / size, limit, int(build.z / 1024.0), int(mod(build.z, 1024.0)))) return true;
  }
  return false;
}
// Shadows are not simply darker: the blue sky still lights them, so they are a bit cooler than what lies in the sun.
vec3 shadowAt(vec3 spot) {
  if (shadowPower < 0.01 || distance(spot, cameraPosition) > ${glsl(SHADOWS.reach)}) return vec3(1.0);
  spot.xz = (floor(spot.xz / ${glsl(SHADOWS.block)}) + 0.5) * ${glsl(SHADOWS.block)};
  vec3 dark = mix(vec3(1.0), ${vec3(SHADOWS.light)}, shadowPower);
  int first = 0;
  for (int group = 0; group < ${SHADOWS.groups}; group++) {
    int last = casterEnds[group];
    vec4 area = casterAreas[group];
    if (last > first && all(greaterThan(spot.xz, area.xy)) && all(lessThan(spot.xz, area.zw)) && hitCaster(spot, SUN, first, last) >= 0) return dark;
    first = last;
  }
  // Those of buildings get fainter with distance, until no ray is sent for them any more.
  float far = smoothstep(${glsl(SHADOWS.fade[0])}, ${glsl(SHADOWS.fade[1])}, distance(spot, cameraPosition));
  if (far < 1.0 && hitBuildings(spot, SUN, 100000.0)) return mix(dark, vec3(1.0), far);
  return hitPlants(spot, SUN, 100000.0) ? dark : vec3(1.0);
}
#define HAS_RAYS`;

/** lampAt: the light of lamps and streetlights at a spot, both in local metres. side: where the surface looks. findLamp: the lamp of the room that a spot lies in, or -1. Walls keep its light inside.
 * toFrame, turnTo: from local metres to the own ones of a lamp's house. Needs townHeight. */
export const LAMP_CODE = `uniform float lampPower;
uniform float roomPower;
uniform int lampCount;
uniform vec4 lampSpots[${INTERIOR.light.most}];
uniform vec4 lampRooms[${INTERIOR.light.most}];
uniform vec4 lampFrames[${INTERIOR.light.most}];
uniform vec2 lampTops[${INTERIOR.light.most}]; // how high each room is, and how strong its lamp
uniform int streetCount;
uniform vec4 streetLamps[${CITY.lights.most}];
vec3 turnTo(vec4 frame, vec3 way) { return vec3(frame.z * way.x - frame.w * way.z, way.y, frame.w * way.x + frame.z * way.z); }
vec3 toFrame(vec4 frame, vec3 spot) { return turnTo(frame, vec3(spot.x - frame.x, spot.y - townHeight, spot.z - frame.y)); }
int findLamp(vec3 spot) {
  for (int i = 0; i < lampCount; i++) {
    vec4 room = lampRooms[i];
    vec3 place = toFrame(lampFrames[i], spot);
    // Half a wall further than the room, so that the opening between two rooms is lit, but never the outside of the house.
    if (all(greaterThan(place.xz, room.xy - 0.15)) && all(lessThan(place.xz, room.zw + 0.15)) && place.y > lampSpots[i].w - 0.05 && place.y < lampTops[i].x) return i; // up to the floor above
  }
  return -1;
}
vec3 lampLight(int lamp, vec3 place, vec3 side) {
  vec3 way = lampSpots[lamp].xyz - place;
  float facing = 0.4 + 0.6 * max(0.0, dot(side, normalize(way)));
  return ${vec3(toLinear(INTERIOR.lamp))} * roomPower * ${glsl(INTERIOR.light.power)} * lampTops[lamp].y * facing / (1.0 + dot(way, way) * ${glsl(INTERIOR.light.fade)});
}
// Light is drawn in squares that lie on the surface.
vec3 snapTo(vec3 spot, vec3 side, float size) {
  if (abs(side.y) > 0.7) return vec3((floor(spot.x / size) + 0.5) * size, spot.y, (floor(spot.z / size) + 0.5) * size);
  vec3 along = normalize(vec3(-side.z, 0.0, side.x) + vec3(0.00001, 0.0, 0.0));
  float at = dot(spot, along);
  vec3 moved = spot + along * ((floor(at / size) + 0.5) * size - at);
  moved.y = (floor(spot.y / size) + 0.5) * size;
  return moved;
}
// Streetlights. side: where the surface looks; zero for leaves, which are lit from everywhere. With HAS_RAYS, a ray goes to each lamp: houses, plants and people stop it.
vec3 streetLight(vec3 spot, vec3 side) {
  if (lampPower < 0.01) return vec3(0.0);
  bool isLeaf = dot(side, side) < 0.5;
  if (!isLeaf) spot = snapTo(spot, side, ${glsl(CITY.lights.block)}) + side * 0.03;
  float sum = 0.0;
  for (int i = 0; i < streetCount; i++) {
    vec4 lamp = streetLamps[i];
    vec2 off = spot.xz - lamp.xz;
    bool isBeacon = lamp.w > 150.0; // a light on top of something high, which shines softly on everything around it
    if (dot(off, off) > (isBeacon ? ${glsl(CITY.lights.beacon ** 2)} : ${glsl(CITY.lights.reach ** 2)})) continue;
    bool isFire = lamp.w > 50.0; // a fire or a lantern: one light without arms
    // The head on the nearer arm shines here.
    vec2 arm = vec2(sin(lamp.w), cos(lamp.w)) * (isFire ? 0.0 : dot(off, vec2(sin(lamp.w), cos(lamp.w))) > 0.0 ? ${glsl(CITY.lights.arm)} : ${glsl(-CITY.lights.arm)});
    vec3 way = lamp.xyz + vec3(arm.x, 0.0, arm.y) - spot;
    float away = length(way);
    if (isBeacon) {
      sum += (isLeaf ? 0.6 : 0.25 + 0.75 * max(0.0, dot(side, way / away))) * 0.16 * (1.0 - smoothstep(0.35, 1.0, length(off) / ${glsl(CITY.lights.beacon)}));
      continue;
    }
    // Less with the square of the distance, as real light, and nothing above the lampshade.
    float fade = (1.0 - smoothstep(0.55, 1.0, away / ${glsl(CITY.lights.reach)})) / (1.0 + away * away * ${glsl(CITY.lights.fade)}) * (isFire ? 0.8 : smoothstep(-0.12, 0.25, way.y / away));
    float facing = isLeaf ? 0.55 : max(0.0, dot(side, way / away));
    float light = fade * facing;
    if (light < 0.03 || i >= ${CITY.lights.rays}) { // too weak or too far away to see its shadow: no ray
      sum += i < ${CITY.lights.rays} ? light * 0.5 : light;
      continue;
    }
#ifdef HAS_RAYS
    if (hitBuildings(spot, way, 0.97) || (casterEnds[0] > 0 && hitCaster(spot, way / away, 0, casterEnds[0]) >= 0) || hitPlants(spot, way, 0.97)) light = 0.0;
#endif
    sum += light + fade * 0.05; // a little is thrown back by the walls around
  }
  return ${vec3(toLinear(CITY.lights.color))} * lampPower * ${glsl(CITY.lights.power)} * floor(sum * 28.0 + 0.5) / 28.0;
}
vec3 lampAt(vec3 spot, vec3 side) {
  int lamp = findLamp(spot);
  return lamp < 0 ? streetLight(spot, side) : lampLight(lamp, toFrame(lampFrames[lamp], spot), turnTo(lampFrames[lamp], side));
}`;

/** Rays in and around rooms. All places and directions are in the own metres of the lamp's house. Needs LAMP_CODE and RAY_CODE.
 * isShaded: does furniture or a person stand between a spot and the lamp of its room? sunInside: how much sun falls on a spot through windows, open doors and stairwells, 0-1.
 * skyInside: how much daylight the openings of a room give there, 1 = about the usual. windowLight: lamplight that falls out of rooms, for spots outside, in local metres. */
export const ROOM_SHADOW_CODE = `uniform highp sampler2D roomThings;
// In small squares along the surface, and a little off it.
vec3 snapInside(vec3 place, vec3 side) {
  vec3 blocky = (floor(place / ${glsl(INTERIOR.shadow.block)}) + 0.5) * ${glsl(INTERIOR.shadow.block)};
  return mix(blocky, place, step(0.5, abs(side))) + side * 0.02;
}
bool hitThings(int lamp, vec3 from, vec3 way, float limit) {
  vec3 inverse = 1.0 / (way + vec3(0.00001));
  for (int i = 0; i < ${INTERIOR.shadow.most}; i++) {
    vec4 low = texelFetch(roomThings, ivec2(i * 2, lamp), 0);
    if (low.w < 0.5) break;
    vec3 a = (low.xyz - from) * inverse;
    vec3 b = (texelFetch(roomThings, ivec2(i * 2 + 1, lamp), 0).xyz - from) * inverse;
    vec3 enter = min(a, b);
    vec3 leave = max(a, b);
    if (max(max(enter.x, enter.y), max(enter.z, 0.0)) < min(min(leave.x, leave.y), min(leave.z, limit))) return true;
  }
  return false;
}
vec3 leaveFrame(int lamp, vec3 way) { return turnTo(vec4(0.0, 0.0, lampFrames[lamp].z, -lampFrames[lamp].w), way); }
vec3 leaveHouse(int lamp, vec3 place) { return leaveFrame(lamp, place) + vec3(lampFrames[lamp].x, townHeight, lampFrames[lamp].y); }
bool isShaded(int lamp, vec3 place, vec3 side) {
  vec3 from = snapInside(place, side);
  vec3 way = lampSpots[lamp].xyz - from;
  if (dot(way, side) <= 0.0) return false; // turned away from it: dark enough already
  if (hitThings(lamp, from, way, 0.98)) return true;
  // People: the same limbs as in the sun.
  return casterEnds[0] > 0 && hitCaster(leaveHouse(lamp, from), normalize(leaveFrame(lamp, way)), 0, casterEnds[0]) >= 0;
}
// Does a ray pass through a hole in a wall? Gives back how far it has come behind it, or -1. isPane: its bars stop light too.
float passHole(vec3 low, vec3 high, bool isPane, vec3 from, vec3 ray) {
  vec3 size = high - low;
  int thin = size.x < size.y ? (size.x < size.z ? 0 : 2) : (size.y < size.z ? 1 : 2);
  if (abs(ray[thin]) < 0.00001) return -1.0;
  float near = (low[thin] - from[thin]) / ray[thin];
  float far = (high[thin] - from[thin]) / ray[thin];
  if (min(near, far) < 0.0) return -1.0;
  vec3 a = from + ray * near;
  vec3 b = from + ray * far;
  a[thin] = b[thin] = (low[thin] + high[thin]) * 0.5;
  if (any(lessThan(min(a, b), low)) || any(greaterThan(max(a, b), high))) return -1.0;
  vec3 share = ((a + b) * 0.5 - low) / size;
  if (isPane && (abs((thin == 0 ? share.z : share.x) - 0.5) < 0.035 || abs(share.y - 0.64) < 0.035)) return -1.0;
  return max(near, far);
}
const int FIRST_HOLE = ${INTERIOR.shadow.most};
const int LAST_HOLE = ${INTERIOR.shadow.most + INTERIOR.shadow.holes};
float sunInside(int lamp, vec3 place, vec3 side) {
  vec3 sun = turnTo(lampFrames[lamp], SUN);
  if (shadowPower < 0.05 || dot(side, sun) < 0.02) return 0.0;
  vec3 from = snapInside(place, side);
  for (int i = FIRST_HOLE; i < LAST_HOLE; i++) {
    vec4 low = texelFetch(roomThings, ivec2(i * 2, lamp), 0);
    if (low.w < 0.5) break;
    float far = passHole(low.xyz, texelFetch(roomThings, ivec2(i * 2 + 1, lamp), 0).xyz, low.w > 1.5, from, sun);
    if (far < 0.0) continue;
    if (hitThings(lamp, from, sun, far)) return 0.0;
    vec3 outside = leaveHouse(lamp, from + sun * (far + 0.1));
    return hitBuildings(outside, SUN, 100000.0) || hitPlants(outside, SUN, 100000.0) ? 0.0 : shadowPower;
  }
  return 0.0;
}
float skyInside(int lamp, vec3 place, vec3 side) {
  float sum = 0.0;
  for (int i = FIRST_HOLE; i < LAST_HOLE; i++) {
    vec4 low = texelFetch(roomThings, ivec2(i * 2, lamp), 0);
    if (low.w < 0.5) break;
    vec3 high = texelFetch(roomThings, ivec2(i * 2 + 1, lamp), 0).xyz;
    vec3 size = high - low.xyz;
    vec3 way = (low.xyz + high) * 0.5 - place;
    float far = dot(way, way);
    sum += (max(size.x, size.z) * max(size.y, min(size.x, size.z))) * max(0.12, dot(side, way) / sqrt(far + 0.01)) / (1.4 + far);
  }
  // Corners get less light than the middle of a wall.
  vec4 room = lampRooms[lamp];
  vec3 edge = min(place - vec3(room.x, lampSpots[lamp].w, room.y), vec3(room.z, lampTops[lamp].x - 0.18, room.w) - place);
  vec3 open = mix(smoothstep(0.0, 0.7, max(edge, 0.0)), vec3(1.0), step(0.5, abs(side)));
  return (${glsl(INTERIOR.sky.least)} + ${glsl(INTERIOR.sky.power)} * min(sum, 0.7)) * (0.8 + 0.2 * open.x) * (0.8 + 0.2 * open.y) * (0.8 + 0.2 * open.z);
}
vec3 windowLight(vec3 spot, vec3 side) {
  float sum = 0.0;
  if (lampPower < 0.01) return vec3(0.0);
  spot = snapTo(spot, side, ${glsl(CITY.lights.block)}) + side * 0.03;
  for (int lamp = 0; lamp < lampCount; lamp++) {
    vec3 place = toFrame(lampFrames[lamp], spot);
    vec3 way = place - lampSpots[lamp].xyz;
    float far = dot(way, way);
    if (far > 70.0) continue;
    float facing = dot(turnTo(lampFrames[lamp], side), -way);
    if (facing <= 0.0) continue;
    for (int i = FIRST_HOLE; i < LAST_HOLE; i++) {
      vec4 low = texelFetch(roomThings, ivec2(i * 2, lamp), 0);
      if (low.w < 0.5) break;
      float passed = passHole(low.xyz, texelFetch(roomThings, ivec2(i * 2 + 1, lamp), 0).xyz, low.w > 1.5, lampSpots[lamp].xyz, way);
      if (passed < 0.0 || passed > 1.0) continue;
      sum += facing / sqrt(far) / (1.0 + far * 0.05) * (1.0 - smoothstep(35.0, 70.0, far));
      break;
    }
  }
  return ${vec3(toLinear(INTERIOR.lamp))} * lampPower * ${glsl(INTERIOR.light.outside)} * floor(sum * 20.0 + 0.5) / 20.0;
}
// Where the ground meets a house, less of the sky shines on it.
float skyBeside(vec3 spot) {
  float least = 9.0;
  for (int i = 0; i < min(groupCount, 7); i++) {
    vec4 list = texelFetch(shadowBoxes, ivec2(i * 3 + 2, 0), 0);
    if (list.w < 0.5) continue;
    vec3 place = toFrame(texelFetch(shadowBoxes, ivec2(i * 3, 0), 0), spot);
    for (int n = int(list.y); n < int(list.y + list.w); n++) {
      vec2 low = texelFetch(shadowBoxes, ivec2(n * 2, 1), 0).xz;
      vec2 high = texelFetch(shadowBoxes, ivec2(n * 2 + 1, 1), 0).xz;
      least = min(least, length(max(max(low - place.xz, place.xz - high), vec2(0.0))));
    }
  }
  return 0.76 + 0.24 * smoothstep(0.0, 1.5, floor(least * 8.0) / 8.0);
}`;

/** What a ray sees when it hits each kind, for reflections. */
export const REFLECTED_COLORS = `const vec3 CASTER_COLORS[4] = vec3[](${[[120, 84, 58], [84, 108, 56], [98, 114, 76], [88, 112, 60]].map((color) => vec3(toLinear(color)))});`;
