// Plants: what they look like, and drawing the ones near the camera. Nothing is stored: a trunk and leaves are made from the
// attributes in PLANTS (config.js). Every leaf of every kind is the same pattern, which the graphics card cuts out of simple cards.
// flora.js decides where plants grow.
import * as THREE from 'three';
import { CHUNK, PLANT_SWAY, PLANTS, SHADOWS } from './config.js';
import { CELL_SIZE, CELLS, PLANT_NUMBERS } from './flora.js';
import { CASTER, LAMP_CODE, lampUniforms, setPlantShapes, setShadowPlants } from './light.js';
import { floodRise, makeSolid, toGlsl, WIND_CODE, windTime } from './renderer.js';
import { clamp, createRandom, lerp, toLinear } from './shorthands.js';

/** x, y, z and how much the wind moves it, 0-1. Then its place on the pattern: across (from -1 to 1, 0 is the middle rib) and along (1 per leaf) @typedef {number[]} Spot */
/** @typedef {import('./config.js').Trunk} Trunk */
/** @typedef {import('./config.js').Crown} Crown */

/** What the graphics card draws on a surface. Above `bark`, the rest of the number is how clearly the rings show; above `leaf`, how fat the leaves are. */
const PATTERN = { none: 0, bark: 1, leaf: 2 };
const FLOATS = 2; // added to how much a spot sways, when it rides on the water

// ============================================================================
// SHAPE
// ============================================================================

/** Collects triangles and turns them into a mesh shape. */
function createShape() {
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const colors = [];
  /** @type {number[]} */
  const sways = [];
  /** Pattern number, across and along, for each point. @type {number[]} */
  const skins = [];

  /** Seen from both sides. @param {Spot} a @param {Spot} b @param {Spot} c @param {number[]} color 0-255 @param {number} [pattern] see PATTERN */
  function addTriangle(a, b, c, color, pattern = PATTERN.none) {
    const linear = toLinear(color);
    for (const [x, y, z, sway, across = 0, along = 0] of [a, b, c]) {
      positions.push(x, y, z);
      colors.push(...linear);
      sways.push(sway);
      skins.push(pattern, across, along);
    }
  }

  return {
    addTriangle,
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setAttribute('sway', new THREE.Float32BufferAttribute(sways, 1));
      geometry.setAttribute('skin', new THREE.Float32BufferAttribute(skins, 3));
      geometry.computeVertexNormals();
      // Light shines through leaves, so they are lit mostly from above, whichever way they face.
      const { array } = geometry.attributes.normal;
      sways.forEach((_, i) => {
        if (skins[i * 3] >= PATTERN.bark && skins[i * 3] < PATTERN.leaf) return;
        const [x, y, z] = [array[i * 3] * 0.5, Math.abs(array[i * 3 + 1]) * 0.35 + 0.75, array[i * 3 + 2] * 0.5];
        const length = Math.hypot(x, y, z);
        array.set([x / length, y / length, z / length], i * 3);
      });
      return geometry;
    },
  };
}
/** @typedef {ReturnType<typeof createShape>} Shape */

const GOLDEN_TURN = 2.39996; // leaves placed this far apart around a stem never line up
const shadeOf = (/** @type {number[]} */ color, /** @type {number} */ shade) => color.map((channel) => Math.min(255, channel * shade));

// ============================================================================
// TRUNKS
// ============================================================================

/** A tube through rings, from bottom to top. @param {Shape} shape @param {{ spot: Spot, radius: number }[]} rings @param {number} sides @param {number[]} color
 * @param {number} pattern @param {number} rows of scales per metre */
function addTube(shape, rings, sides, color, pattern, rows) {
  const place = (/** @type {number} */ ring, /** @type {number} */ side) => {
    const { spot: [x, y, z, sway], radius } = rings[ring];
    const angle = (side / sides) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, y, z - Math.sin(angle) * radius, sway, side / sides, y * rows];
  };
  for (let ring = 0; ring < rings.length - 1; ring++) for (let side = 0; side < sides; side++) {
    const shade = shadeOf(color, ring % 2 ? 0.93 : 1);
    shape.addTriangle(place(ring, side), place(ring, side + 1), place(ring + 1, side + 1), shade, pattern);
    if (rings[ring + 1].radius) shape.addTriangle(place(ring, side), place(ring + 1, side + 1), place(ring + 1, side), shade, pattern);
  }
}

/** Makes a trunk from its attributes, and tells where leaves can grow: at the end of every branch, or on top.
 * @param {Shape} shape @param {Trunk} trunk @param {() => number} random @param {number} level 0 = full, 2 = furthest away
 * @returns {Spot[]} x, y, z and sway */
function growTrunk(shape, { height, radius: [foot, top], lean = 0, rows = 0, stripe = 0, forks = 0, forkAt = 1, reach = 0, sides = 6, color }, random, level) {
  const pattern = PATTERN.bark + (rows ? 0.05 + stripe * 0.9 : 0);
  const round = level ? 3 : sides;
  const steps = level ? 1 : forks ? 2 : 5;
  const turn = random() * Math.PI * 2;
  const stemHeight = height * (forks ? forkAt : 1);
  const at = (/** @type {number} */ share) => {
    const out = lean * share * share * (stemHeight / height);
    return [Math.cos(turn) * out, stemHeight * share, Math.sin(turn) * out, share * share * 0.12 * (stemHeight / height)];
  };
  const stemTop = forks ? lerp(foot, top, 0.35) : top;
  addTube(shape, Array.from({ length: steps + 1 }, (_, i) => {
    const spot = at(i / steps);
    if (!i) spot[1] = -0.3; // it stands in the ground, also on a slope
    return { spot, radius: lerp(foot, stemTop, i / steps) + (i ? 0 : foot * 0.25) };
  }), round, color, pattern, rows);
  const start = at(1);
  if (!forks) return [start];

  return Array.from({ length: forks }, (_, i) => {
    const angle = turn + i * GOLDEN_TURN;
    const share = (i + 0.5) / forks; // the first branches go up, the later ones out
    const out = reach * Math.sqrt(share) * lerp(0.8, 1.15, random());
    const end = [start[0] + Math.cos(angle) * out, lerp(height, stemHeight + (height - stemHeight) * 0.55, share * share) * lerp(0.94, 1.06, random()), start[2] + Math.sin(angle) * out, 0.22];
    if (level < 2) {
      const bend = [lerp(start[0], end[0], 0.6), lerp(start[1], end[1], 0.42), lerp(start[2], end[2], 0.6), 0.12];
      const rings = [{ spot: start, radius: stemTop * 0.75 }, { spot: bend, radius: lerp(stemTop, top, 0.6) * 0.8 }, { spot: end, radius: top }];
      addTube(shape, level ? [rings[0], rings[2]] : rings, level ? 3 : Math.min(sides, 4), color, pattern, rows);
    }
    return end;
  });
}

// ============================================================================
// LEAVES
// A twig is a strip folded along its middle, and the graphics card cuts single leaves out of it. All crowns are made of such strips.
// ============================================================================

/** @param {Shape} shape @param {Spot[]} middle the twig's middle line @param {number[]} wide half its width at each of those @param {number[]} side direction across it: x, z
 * @param {number} fold how far its edges hang down, as a share of the width @param {number[]} leaf fatness and leaves per metre @param {number[]} color */
function addTwig(shape, middle, wide, [sideX, sideZ], fold, [fat, perMetre], color) {
  const pattern = PATTERN.leaf + clamp(fat, 0.02, 0.98);
  let along = 0;
  for (let part = 0; part < middle.length - 1; part++) {
    const [a, b] = [middle[part], middle[part + 1]];
    const next = along + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * perMetre;
    for (const side of [1, -1]) {
      // Leaves point forward, towards the tip: the pattern lies further back at the edges.
      const edge = (/** @type {Spot} */ [x, y, z, sway], /** @type {number} */ half, /** @type {number} */ at) =>
        [x + sideX * half * side, y - half * fold, z + sideZ * half * side, sway, side, at - half * perMetre * 0.8];
      const [middleA, middleB] = [[...a, 0, along], [...b, 0, next]];
      shape.addTriangle(middleA, middleB, edge(a, wide[part], along), color, pattern);
      if (wide[part + 1]) shape.addTriangle(edge(a, wide[part], along), middleB, edge(b, wide[part + 1], next), color, pattern);
    }
    along = next;
  }
}

/** A small thing that is not green: a flower, or fruit. @param {Shape} shape @param {Spot} spot @param {number} size @param {number[]} color @param {number} turn */
function addBloom(shape, [x, y, z, sway], size, color, turn) {
  const [outX, outZ] = [Math.cos(turn) * size, Math.sin(turn) * size];
  const corner = (/** @type {number} */ along, /** @type {number} */ up) => [x + outX * along, y + up * size, z + outZ * along, sway];
  shape.addTriangle(corner(-1, 0), corner(1, 0), corner(0, 1.3), color);
  shape.addTriangle(corner(1, 0), corner(-1, 0), corner(0, -1.3), shadeOf(color, 0.85));
}

/** Ways in which leaves grow at the end of a branch. few: how many of its parts a level keeps, and how much bigger they get to make up for it.
 * @type {Record<Crown['kind'], (shape: Shape, tip: Spot, crown: Crown, random: () => number, level: number) => void>} */
const CROWNS = {
  // Long feathered leaves that rise, bend over and hang down.
  fronds(shape, [x, y, z, sway], { count, long, wide, rise = 1, leaf, color, bloom }, random, level) {
    const leaves = [count, 9, 5][level];
    const parts = [4, 2, 2][level];
    for (let i = 0; i < leaves; i++) {
      const angle = i * GOLDEN_TURN;
      const lift = lerp(rise, -0.25, i / leaves); // the oldest leaves hang lowest
      const length = long * lerp(0.85, 1.05, random());
      const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
      const half = wide * [1, 1.5, 2.2][level];
      const shares = Array.from({ length: parts + 1 }, (_, part) => part / parts);
      addTwig(shape, shares.map((share) => {
        const out = length * Math.sin(share * 1.5) * lerp(0.75, 1, 1 - Math.max(0, lift) * 0.5);
        return [x + outX * out, y + lift * out * 0.62 - 2.1 * share ** 3 + 0.1, z + outZ * out, sway + 0.55 * share * share];
      }), shares.map((share) => (share === 1 ? 0 : half * Math.sin(Math.min(1, share * 1.15 + 0.12) * Math.PI) ** 0.7)), [-outZ, outX], 0.5, leaf, shadeOf(color, lerp(0.82, 1.12, random())));
      if (bloom && !level && i / leaves < bloom.share) { // bunches of fruit, under the leaves
        const place = [x + outX * 0.42, y - 0.5, z + outZ * 0.42, sway];
        addBloom(shape, place, bloom.size * 1.6, bloom.color, angle);
        addBloom(shape, place, bloom.size * 1.6, shadeOf(bloom.color, 0.9), angle + 1.6);
      }
    }
  },

  // Round leaves on stalks, split into blades like a hand fan.
  fans(shape, [x, y, z, sway], { count, long, wide, rise = 1, leaf: [fat, blades], color, bloom }, random, level) {
    const leaves = [count, 5, 3][level];
    const slices = [4, 2, 1][level];
    for (let i = 0; i < leaves; i++) {
      const angle = i * GOLDEN_TURN;
      const lift = lerp(rise, -0.6, i / leaves);
      const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
      const stalk = long * 0.45;
      const foot = [x + outX * stalk, y + lift * stalk, z + outZ * stalk, sway + 0.15];
      const size = wide * [1, 1.25, 1.7][level] * lerp(0.85, 1.1, random());
      const tint = shadeOf(color, lerp(0.8, 1.12, random()));
      const rim = (/** @type {number} */ slice) => {
        const open = lerp(-1.75, 1.75, slice / slices); // around the leaf's own middle
        const [ahead, beside] = [Math.cos(open) * size, Math.sin(open) * size];
        return [foot[0] + outX * ahead - outZ * beside, foot[1] + lift * ahead * 0.7 - Math.abs(beside) * 0.25 - size * 0.12, foot[2] + outZ * ahead + outX * beside, sway + 0.4, 1, (slice / slices) * blades];
      };
      for (let slice = 0; slice < slices; slice++) {
        const middle = [...foot, 0, ((slice + 0.5) / slices) * blades];
        shape.addTriangle(middle, rim(slice), rim(slice + 1), tint, PATTERN.leaf + fat);
      }
      if (!level) shape.addTriangle([x, y, z, sway], [x, y - 0.05, z, sway], foot, shadeOf(color, 0.8));
      if (bloom && !level && i / leaves < bloom.share) addBloom(shape, [x + outX * 0.25, y - 0.2, z + outZ * 0.25, sway], bloom.size * 1.5, bloom.color, angle);
    }
  },

  // Twigs all around the end of a branch. rise says whether they reach up or hang down.
  cards(shape, [x, y, z, sway], { count, long, wide, radius = 1, flat = 1, rise = 0, leaf, color, bloom }, random, level) {
    const twigs = [count, Math.ceil(count / 3.5), 3][level];
    const grown = [1, 1.65, 2.3][level];
    for (let i = 0; i < twigs; i++) {
      const angle = i * GOLDEN_TURN + random();
      const share = (i + 0.5) / twigs;
      const up = 1 - 1.5 * share; // from the top of the ball to a bit below its middle
      const out = Math.sqrt(1 - up * up);
      const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
      const start = [x + outX * out * radius * 0.45, y + up * radius * flat * 0.75, z + outZ * out * radius * 0.45];
      const length = long * lerp(0.75, 1.15, random()) * lerp(1, grown, 0.45);
      const steep = rise + up * 0.5;
      const flatOut = lerp(0.35, 1, out);
      const scale = length / Math.hypot(flatOut, steep);
      const at = (/** @type {number} */ part) => [start[0] + outX * flatOut * scale * part * (rise < -0.5 ? 1 - part * 0.35 : 1), start[1] + scale * (steep * part * (rise < -0.5 ? part : 1) - 0.18 * part * part), start[2] + outZ * flatOut * scale * part * (rise < -0.5 ? 1 - part * 0.35 : 1), sway + 0.4 * part];
      const half = wide * grown;
      const tint = shadeOf(color, lerp(0.74, 1.14, clamp(0.5 + up * 0.35 + (random() - 0.5) * 0.5, 0, 1))); // darker below
      if (level === 2) addTwig(shape, [at(0), at(1)], [half, half * 0.5], [-outZ, outX], 0.45, leaf, tint);
      else addTwig(shape, [at(0), at(0.55), at(1)], [half * 0.55, half, 0], [-outZ, outX], 0.45, leaf, tint);
      if (bloom && random() < bloom.share && level < 2) addBloom(shape, at(0.85), bloom.size * grown, bloom.color, angle);
    }
  },

  // Bare stalks, each with a tuft of thin threads on top.
  reeds(shape, [x, y, z], { count, long, wide, radius = 1, leaf, color }, random, level) {
    const stalks = [count, 6, 4][level];
    const thick = [0.035, 0.07, 0.16][level];
    for (let i = 0; i < stalks; i++) {
      const angle = i * GOLDEN_TURN;
      const away = Math.sqrt((i + 0.5) / stalks) * radius;
      const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
      const [footX, footZ] = [x + outX * away * 0.6, z + outZ * away * 0.6];
      const height = long * lerp(0.62, 1.05, random());
      const top = [footX + outX * away * 0.5, y + height, footZ + outZ * away * 0.5, 0.45];
      const tint = shadeOf(color, lerp(0.8, 1.08, random()));
      const turn = random() * Math.PI;
      const [sideX, sideZ] = [Math.cos(turn) * thick, Math.sin(turn) * thick];
      shape.addTriangle([footX - sideX, y - 0.6, footZ - sideZ, 0], [footX + sideX, y - 0.6, footZ + sideZ, 0], top, tint);
      const threads = [5, 3, 2][level];
      for (let n = 0; n < threads; n++) {
        const open = turn + (n / threads) * Math.PI * 2;
        const [toX, toZ] = [Math.cos(open), Math.sin(open)];
        const size = wide * [1, 1.2, 1.5][level];
        addTwig(shape, [top, [top[0] + toX * size * 0.7, top[1] + size * 0.45, top[2] + toZ * size * 0.7, 0.55], [top[0] + toX * size * 1.35, top[1] + size * 0.05, top[2] + toZ * size * 1.35, 0.65]],
          [0.04, size * 0.42, size * 0.3], [-toZ, toX], 0.3, leaf, shadeOf(color, lerp(1.05, 1.3, random())));
      }
    }
  },

  // Leaves that float on the water, with a flower here and there.
  pads(shape, [x, , z], { count, long, radius = 1, color, bloom }, random, level) {
    const pads = [count, 5, 3][level];
    for (let i = 0; i < pads; i++) {
      const angle = i * GOLDEN_TURN;
      const away = Math.sqrt((i + 0.3) / pads) * radius;
      const [middleX, middleZ] = [x + Math.cos(angle) * away, z + Math.sin(angle) * away];
      const size = long * lerp(0.7, 1.15, random()) * [1, 1.2, 1.6][level];
      const height = 0.04 + random() * 0.03;
      const tint = shadeOf(color, lerp(0.8, 1.15, random()));
      const corners = level ? 4 : 6;
      const rim = (/** @type {number} */ corner) => {
        const open = angle + 0.2 + (corner / corners) * (Math.PI * 2 - 0.4); // a notch in every leaf
        return [middleX + Math.cos(open) * size, height, middleZ + Math.sin(open) * size, FLOATS];
      };
      for (let corner = 0; corner < corners; corner++) shape.addTriangle([middleX, height, middleZ, FLOATS], rim(corner + 1), rim(corner), corner % 2 ? tint : shadeOf(tint, 0.93));
      if (!bloom || random() > bloom.share || level > 1) continue;
      const petals = level ? 3 : 6;
      const petalColor = random() < 0.5 ? bloom.color : [150, 170, 226]; // the white and the blue lotus
      const [flowerX, flowerZ] = [middleX + Math.cos(angle) * size * 1.2, middleZ + Math.sin(angle) * size * 1.2];
      for (let n = 0; n < petals; n++) {
        const [a, b] = [(n / petals) * Math.PI * 2, ((n + 1) / petals) * Math.PI * 2];
        const tip = (a + b) / 2;
        shape.addTriangle([flowerX + Math.cos(a) * 0.05, height + 0.1, flowerZ + Math.sin(a) * 0.05, FLOATS], [flowerX + Math.cos(b) * 0.05, height + 0.1, flowerZ + Math.sin(b) * 0.05, FLOATS],
          [flowerX + Math.cos(tip) * bloom.size, height + 0.1 + bloom.size * 0.9, flowerZ + Math.sin(tip) * bloom.size, FLOATS], shadeOf(petalColor, n % 2 ? 1 : 0.9));
      }
      shape.addTriangle([flowerX - 0.05, height + 0.12, flowerZ, FLOATS], [flowerX + 0.05, height + 0.12, flowerZ, FLOATS], [flowerX, height + 0.26, flowerZ, FLOATS], [236, 196, 84]);
    }
  },
};

/** A plant a few pixels high: a crown with eight sides, and a trunk of two thin triangles. @param {import('./config.js').Plant} plant */
export function buildBlob({ trunk, crown: { kind, long, radius = 0, rise = 0, color }, floats }) {
  const shape = createShape();
  const top = trunk?.height ?? 0;
  const dark = shadeOf(color, 0.8);
  if (kind === 'pads') { // a few leaves that lie on the water
    const wide = radius * 0.8;
    shape.addTriangle([-wide, 0.03, -wide, FLOATS], [-wide, 0.03, wide, FLOATS], [wide, 0.03, 0, FLOATS], dark);
    return shape.build();
  }
  const isPalm = kind === 'fronds';
  const wide = isPalm ? long * 0.62 : kind === 'reeds' ? radius : (trunk?.reach ?? 0) + radius * 0.75 + long * 0.3;
  const [low, high] = isPalm ? [top - 0.9, top + 1.1] : kind === 'reeds' ? [0, long * 0.9] : [trunk ? top * 0.45 : 0, top + Math.max(rise, 0) * 0.5 + long * 0.55];
  const middle = lerp(low, high, isPalm ? 0.45 : 0.5);
  for (let i = 0; i < 4; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / 4) * Math.PI * 2).map((turn) => [Math.cos(turn) * wide, middle, Math.sin(turn) * wide, 0]);
    shape.addTriangle([0, high, 0, 0], b, a, dark);
    shape.addTriangle([0, low, 0, 0], a, b, shadeOf(dark, 0.8));
  }
  if (trunk) for (const [x, z] of [[1, 0], [0, 1]]) shape.addTriangle([-x * trunk.radius[0], 0, -z * trunk.radius[0], 0], [x * trunk.radius[0], 0, z * trunk.radius[0], 0], [0, middle, 0, 0], trunk.color);
  return shape.build();
}

/** One plant of a kind. @param {import('./config.js').Plant} plant @param {number} seed another one gives another plant @param {number} level 0 = full, 2 = furthest away */
export function buildPlant({ trunk, crown }, seed, level) {
  const shape = createShape();
  const random = createRandom(seed);
  const tips = trunk ? growTrunk(shape, trunk, random, level) : [[0, 0, 0, 0]];
  // Far away, a few big leaves stand for the ones of several branches.
  const shown = level === 2 && tips.length > 3 ? tips.filter((_, i) => i % 2 === 0) : tips;
  // They are a bit darker too, or they could not be told from the grass behind them.
  const seen = level === 2 ? { ...crown, color: shadeOf(crown.color, 0.8) } : crown;
  for (const tip of shown) CROWNS[crown.kind](shape, tip, seen, random, level);
  return shape.build();
}

// ============================================================================
// MATERIAL
// ============================================================================

const createPlantMaterial = () => makeSolid(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'plant', {
  uniforms: { windTime, floodRise, ...lampUniforms },
  vertex: {
    common: `${WIND_CODE}
uniform float floodRise;
attribute vec4 place; // where it stands, and its turn
attribute vec2 build; // width and height
attribute float sway;
attribute vec3 skin; // pattern, across, along
flat varying float vPattern;
flat varying float vTone;
varying vec2 vSkin;
varying vec3 vSpot;`,
    beginnormal_vertex: `float c = cos(place.w);
float s = sin(place.w);
mat3 turned = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
objectNormal = turned * objectNormal;`,
    // The whole plant bends with the gusts, and its leaves tremble on their own. What floats only rides up and down.
    begin_vertex: `transformed = turned * (position * build.xyx);
if (sway < ${toGlsl(FLOATS - 0.5)}) {
  vec2 push = windPush(place.xz, 0.5) * sway * ${toGlsl(PLANT_SWAY.bend)} * build.y;
  push += sin(windTime * 2.6 + vec2(position.x + place.x, position.z * 1.3 + place.z) * 1.7) * sway * ${toGlsl(PLANT_SWAY.tremble)};
  transformed += vec3(push.x, -0.3 * abs(push.x + push.y) * sway, push.y);
} else transformed.y += floodRise + 0.03 * sin(windTime * 1.3 + place.x + position.x * 2.0);
transformed += place.xyz;
vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;
vPattern = skin.x;
vSkin = skin.yz;
vTone = 0.88 + 0.24 * fract(place.w * 57.3); // no two are quite the same colour`,
  },
  fragment: {
    opaque_fragment: 'gl_FragColor.rgb += diffuseColor.rgb * streetLight(vSpot, vec3(0.0));', // lamps light leaves from all sides
    common: `varying vec3 vSpot;
uniform float townHeight;
${LAMP_CODE}
flat varying float vPattern;
flat varying float vTone;
varying vec2 vSkin;
// The one leaf that all plants share, repeated on both sides of a twig. fat: how much room it fills between its neighbours.
// Once leaves are smaller than a pixel they close up, or the crown would only flicker.
float drawLeaf(float fat) {
  float side = abs(vSkin.x);
  float blur = fwidth(vSkin.y);
  float place = abs(fract(vSkin.y) - 0.5) * 2.0;
  float room = fat * pow(max(sin(3.1416 * min(1.0, side * 0.93 + 0.06)), 0.0), 0.6);
  bool isRib = side < 0.07;
  if (!isRib && place > max(room, smoothstep(0.35, 0.9, blur) * (1.7 - 0.8 * side))) discard;
  float shade = isRib ? 0.8 : place < room * 0.3 ? 1.14 : 0.92;
  return mix(shade, 0.92, smoothstep(0.3, 0.8, blur));
}
// Old leaves leave a ring of scales on a trunk, each row half a step further round.
float drawBark(float clear) {
  vec2 place = vec2(vSkin.x * 7.0, vSkin.y);
  float row = floor(place.y);
  place.x += mod(row, 2.0) * 0.5;
  vec2 inside = fract(place);
  float shade = inside.y < 0.24 ? 0.78 : inside.y > abs(inside.x - 0.5) * 1.2 + 0.36 ? 1.08 : 0.94;
  return mix(1.0, mix(shade, 0.97, smoothstep(0.35, 0.9, fwidth(vSkin.y))), min(1.0, clear * 1.1));
}`,
    color_fragment: `diffuseColor.rgb *= vTone;
if (vPattern >= 2.0) diffuseColor.rgb *= drawLeaf(vPattern - 2.0);
else if (vPattern > 1.01) diffuseColor.rgb *= drawBark(vPattern - 1.0);`,
    normal_fragment_begin: 'if (vPattern < 1.0 || vPattern >= 2.0) normal = normalize(vNormal); // leaves are lit the same on both sides',
  },
});

// ============================================================================
// DRAWING
// Chooses the plants near the camera and the right shape for each. Plants in reach of detail are chosen again after a few metres;
// all others, which are most of them, only after a longer walk.
// ============================================================================

const VARIANTS = 2; // plants of one kind that differ in shape, on top of size, turn and colour
const [NEAR_STEP, FAR_STEP] = [4, 40]; // metres the camera moves before plants are chosen again
const WIDEST = 7; // metres; no crown reaches further
const SIMPLE_UNTIL = 210; // metres; past this, a much simpler shape is used
const BLOB_FROM = 420; // metres; and past this, when a crown is a few pixels wide, the simplest

/** A mesh with a list of plants that can grow. @param {THREE.BufferGeometry} shape @param {THREE.Material} material */
function createPile(shape, material) {
  const geometry = new THREE.InstancedBufferGeometry();
  Object.assign(geometry, { attributes: { ...shape.attributes } });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // it surrounds the camera
  let room = 0;
  let count = 0;
  /** @type {THREE.InstancedBufferAttribute} */
  let places;
  /** @type {THREE.InstancedBufferAttribute} */
  let builds;
  const grow = () => {
    const old = room ? [places.array, builds.array] : [];
    room = Math.max(32, room * 2);
    geometry.dispose(); // the graphics card needs new, bigger lists
    places = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    builds = new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2);
    old.forEach((list, i) => [places, builds][i].array.set(list));
    geometry.setAttribute('place', places);
    geometry.setAttribute('build', builds);
  };
  grow();
  return {
    mesh,
    clear() { count = 0; },
    /** @param {number} x @param {number} y @param {number} z @param {number} turn @param {number} wide @param {number} high */
    add(x, y, z, turn, wide, high) {
      if (count === room) grow();
      places.setXYZW(count, x, y, z, turn);
      builds.setXY(count++, wide, high);
    },
    send() {
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      for (const list of [places, builds]) {
        list.clearUpdateRanges();
        list.addUpdateRange(0, count * list.itemSize);
        list.needsUpdate = true;
      }
    },
  };
}

/** The simple shapes that the water mirrors instead of a plant's real triangles.
 * @param {import('./config.js').Plant} plant @param {number} x @param {number} y @param {number} z @param {number} turn @param {number} wide @param {number} high @returns {import('./light.js').Caster[]} */
export function toCasters({ shadow, trunk, crown }, x, y, z, turn, wide, high) {
  if (!shadow) return [];
  const tall = trunk?.height ?? 0;
  const across = ((trunk?.reach ?? 0) + (crown.radius ?? 0) * 0.45 + crown.long * (crown.rise && Math.abs(crown.rise) > 1 ? 0.45 : 0.75)) * wide;
  if (shadow === 'shrub') {
    const height = (tall + (crown.kind === 'reeds' ? crown.long : crown.long * 0.75)) * high;
    return [{ kind: CASTER.shrub, a: [x, y + height * 0.5, z], b: [turn, height * 0.52, 0], radius: across * 0.8 }];
  }
  const isPalm = shadow === 'palm';
  const top = [x, y + tall * high * (isPalm ? 1 : 0.9), z];
  const limb = { kind: CASTER.limb, a: [x, y - 0.3, z], b: top, radius: (trunk?.radius[0] ?? 0) * 0.8 * wide };
  return isPalm
    ? [{ kind: CASTER.crown, a: top, b: [turn, 1.3 * high, 0], radius: 3.3 * wide }, limb]
    : [{ kind: CASTER.tree, a: top, b: [turn, Math.max(1, tall * 0.3) * high, 0], radius: across }, limb];
}

/** @param {THREE.Scene} scene @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {ReturnType<typeof import('./chunkManager.js').createChunkManager>} chunkManager */
export function createPlants(scene, origin, chunkManager) {
  const material = createPlantMaterial();
  // piles[kind][level][variant]. The furthest levels need no variants.
  const shapes = PLANTS.map((plant, kind) => [0, 1, 2, 3].map((level) =>
    Array.from({ length: level < 2 ? VARIANTS : 1 }, (_, variant) => (level > 2 ? buildBlob(plant) : buildPlant(plant, kind * 97 + variant * 31 + 5, level)))));
  const piles = shapes.map((levels) => levels.map((variants) => variants.map((shape) => createPile(shape, material))));
  // Shadows are traced on the simple shapes: they have the same trunk and branches as the full ones, and far fewer triangles.
  const traced = setPlantShapes(shapes.flatMap((levels) => levels[1]));
  scene.add(...piles.flat(2).map(({ mesh }) => mesh)); // chosen again on every origin move, so no tracking is needed

  /** Two groups, each chosen again at its own pace: the plants up to SIMPLE_UNTIL, and the ones past it. */
  const last = [new THREE.Vector3(Infinity, 0, 0), new THREE.Vector3(Infinity, 0, 0)];
  let lastVersion = -1;
  /** @type {import('./culling.js').Wedge | null} */
  let lastWedge = null;
  origin.register(() => last.forEach((spot) => spot.setX(Infinity)));
  /** Casters of the plants near the camera, nearest first. @type {import('./light.js').Caster[]} */
  let casters = [];
  const furthest = Math.max(...PLANTS.map(({ hiddenFrom }) => hiddenFrom));

  /** Goes through the plants in all squares of land that lie between two distances.
   * @param {{ x: number, z: number }} eye local @param {number} from @param {number} to @param {(list: Float32Array, at: number, shiftX: number, shiftZ: number) => void} visit */
  function visitPlants(eye, from, to, visit) {
    for (const { group, plants } of chunkManager.chunks.values()) {
      if (!plants) continue;
      const { x: shiftX, z: shiftZ } = group.position;
      const half = CHUNK.size / 2;
      const [x, z] = [eye.x - shiftX + half, eye.z - shiftZ + half];
      const toCell = (/** @type {number} */ value) => clamp(Math.floor(value / CELL_SIZE), -1, CELLS);
      for (let row = Math.max(0, toCell(z - to)); row <= Math.min(CELLS - 1, toCell(z + to)); row++) {
        for (let column = Math.max(0, toCell(x - to)); column <= Math.min(CELLS - 1, toCell(x + to)); column++) {
          const [offX, offZ] = [Math.abs((column + 0.5) * CELL_SIZE - x), Math.abs((row + 0.5) * CELL_SIZE - z)];
          if (Math.hypot(Math.max(0, offX - CELL_SIZE / 2), Math.max(0, offZ - CELL_SIZE / 2)) > to) continue;
          if (Math.hypot(offX + CELL_SIZE / 2, offZ + CELL_SIZE / 2) < from) continue;
          const cell = row * CELLS + column;
          for (let i = plants.starts[cell]; i < plants.starts[cell + 1]; i++) visit(plants.list, i * PLANT_NUMBERS, shiftX, shiftZ);
        }
      }
    }
  }

  /** @param {THREE.Vector3} eye @param {boolean} isFar @param {import('./culling.js').Wedge} wedge what the camera can see */
  function choose(eye, isFar, wedge) {
    const margin = (isFar ? FAR_STEP : NEAR_STEP) + WIDEST;
    const mine = piles.flatMap((levels) => (isFar ? [...levels[2], ...levels[3]] : [...levels[0], ...levels[1]]));
    mine.forEach((pile) => pile.clear());
    /** @type {{ distance: number, shapes: import('./light.js').Caster[], x: number, y: number, z: number, turn: number, wide: number, high: number, shape: (typeof traced)[number] }[]} */
    const near = [];
    visitPlants(eye, isFar ? SIMPLE_UNTIL - FAR_STEP : 0, isFar ? furthest : SIMPLE_UNTIL + FAR_STEP, (list, at, shiftX, shiftZ) => {
      const plant = PLANTS[list[at + 3]];
      const [x, y, z] = [list[at] + shiftX, list[at + 1], list[at + 2] + shiftZ];
      const [turn, size, slim] = [list[at + 4], list[at + 5], list[at + 6]];
      const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      // The border between the two groups only moves when the far group is chosen, or a plant could be in both or in neither.
      const isPast = Math.hypot(x - last[1].x, y - last[1].y, z - last[1].z) > SIMPLE_UNTIL;
      if (isPast !== isFar) return;
      const random = (turn * 7.13) % 1; // each plant changes at its own distance, so no line shows
      const until = plant.hiddenFrom * lerp(0.75, 1, random);
      if (distance > until) return;
      const shown = Math.min(1, (until - distance) / (until * 0.12)); // small ones grow out of the ground, instead of appearing
      const [wide, high] = [(size / Math.sqrt(slim)) * shown, size * Math.sqrt(slim) * shown];
      const level = isFar ? (distance < BLOB_FROM * lerp(0.8, 1.2, random) ? 2 : 3) : distance < plant.simpleFrom * lerp(0.75, 1.1, random) ? 0 : 1;
      const variants = piles[list[at + 3]][level];
      const variant = Math.floor(turn * 1000) % VARIANTS;
      if (!wedge.isOut(x - eye.x, z - eye.z, margin)) variants[Math.min(variant, variants.length - 1)].add(x, y, z, turn, wide, high); // behind the camera, only its shadow counts
      if (isFar || !plant.shadow || distance > SHADOWS.reach) return;
      near.push({ distance: distance / (plant.shadow === 'shrub' ? 1 : 2), shapes: toCasters(plant, x, y, z, turn, wide, high), x, y, z, turn, wide, high, shape: traced[list[at + 3] * VARIANTS + variant] }); // big ones first
    });
    mine.forEach((pile) => pile.send());
    if (isFar) return;
    near.sort((a, b) => a.distance - b.distance);
    setShadowPlants(near);
    casters = near.slice(0, SHADOWS.most).flatMap((plant) => plant.shapes);
  }

  return {
    piles,
    getCasters: () => casters,

    /** Trunks that stand in the way at a spot. @param {number} x @param {number} z local position @returns {import('./playerPhysics.js').Solid[]} */
    getSolids(x, z) {
      /** @type {import('./playerPhysics.js').Solid[]} */
      const solids = [];
      visitPlants({ x, z }, 0, 3, (list, at, shiftX, shiftZ) => {
        const { solid, trunk } = PLANTS[list[at + 3]];
        const spot = { x: list[at] + shiftX, z: list[at + 2] + shiftZ };
        const size = list[at + 5];
        if (solid && Math.hypot(spot.x - x, spot.z - z) < 3) solids.push({ ...spot, radius: (solid * size) / Math.sqrt(list[at + 6]), top: list[at + 1] + (trunk?.height ?? 1) * size });
      });
      return solids;
    },

    /** @param {THREE.Vector3} eye the camera, local @param {import('./culling.js').Wedge} wedge what it can see */
    update(eye, wedge) {
      const isNewLand = lastVersion !== chunkManager.getVersion() || !lastWedge || wedge.differs(lastWedge);
      if (isNewLand) lastWedge = wedge;
      lastVersion = chunkManager.getVersion();
      const farMoved = isNewLand || last[1].distanceTo(eye) >= FAR_STEP;
      if (farMoved) {
        last[1].copy(eye);
        choose(eye, true, lastWedge ?? wedge);
      }
      if (!farMoved && last[0].distanceTo(eye) < NEAR_STEP) return;
      last[0].copy(eye);
      choose(eye, false, lastWedge ?? wedge);
    },
  };
}
