// Plants: palms, tamarisks and bushes. Their shapes are built here from a few numbers, so they take no files.
// They stand in groves (GROVES in config.js). Each kind has a full shape for close by and a very simple one for far away.
import * as THREE from 'three';
import { CHUNK, GROVES, PLANTS, SHADOWS } from './config.js';
import { CASTER } from './light.js';
import { makeSolid, toGlsl, WIND_CODE, windTime } from './renderer.js';
import { lerp, toLinear } from './shorthands.js';

/** @typedef {number[]} Spot x, y, z and how much the wind moves it, 0-1. Then its place on the pattern: across (0-1) and along (metres) */

/** Patterns that the graphics card draws on a surface. All leaves share one, and all trunks another. */
const PATTERN = { none: 0, leaf: 1, bark: 2 };

// ============================================================================
// SHAPES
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

  /** @param {Spot} a @param {Spot} b @param {Spot} c counter-clockwise, seen from outside @param {number[]} color 0-255 @param {number} [pattern] one of PATTERN
   * @param {boolean} [isFlat] seen from both sides */
  function addTriangle(a, b, c, color, pattern = PATTERN.none, isFlat = false) {
    const linear = toLinear(color);
    for (const [x, y, z, sway, across = 0, along = 0] of [a, b, c]) {
      positions.push(x, y, z);
      colors.push(...linear);
      sways.push(sway);
      skins.push(pattern, across, along);
    }
    if (isFlat) addTriangle(a, c, b, color.map((channel) => channel * 0.86), pattern);
  }

  return {
    addTriangle,

    /** A tube through rings, from bottom to top. @param {{ spot: Spot, radius: number }[]} rings @param {number} sides @param {number[]} color @param {number} [pattern] */
    addTube(rings, sides, color, pattern = PATTERN.none) {
      const place = (/** @type {number} */ ring, /** @type {number} */ side) => {
        const { spot: [x, y, z, sway], radius } = rings[ring];
        const angle = (side / sides) * Math.PI * 2;
        // Bark runs around the trunk; on a leaf, every side is half a leaf, with its rib at the edge.
        const across = pattern === PATTERN.bark ? side / sides : side % 2;
        return [x + Math.cos(angle) * radius, y, z - Math.sin(angle) * radius, sway, across, y];
      };
      for (let ring = 0; ring < rings.length - 1; ring++) for (let side = 0; side < sides; side++) {
        const shade = color.map((channel) => channel * (ring % 2 ? 0.93 : 1));
        addTriangle(place(ring, side), place(ring, side + 1), place(ring + 1, side + 1), shade, pattern);
        if (rings[ring + 1].radius) addTriangle(place(ring, side), place(ring + 1, side + 1), place(ring + 1, side), shade, pattern);
      }
    },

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
        if (skins[i * 3] !== PATTERN.leaf) return;
        const [x, y, z] = [array[i * 3] * 0.55, array[i * 3 + 1] * 0.35 + 0.75, array[i * 3 + 2] * 0.55];
        const length = Math.hypot(x, y, z);
        array.set([x / length, y / length, z / length], i * 3);
      });
      return geometry;
    },
  };
}

const GOLDEN_TURN = 2.39996; // leaves placed this far apart around a stem never line up

/** A date palm, about 9 m high. @param {boolean} isFar */
function buildPalm(isFar) {
  const shape = createShape();
  const { trunk, leaf, date } = PLANTS.palm.colors;
  const height = 7.6;
  const steps = isFar ? 1 : 5;
  const lean = (/** @type {number} */ share) => 0.7 * share * share;
  shape.addTube(Array.from({ length: steps + 1 }, (_, i) => {
    const share = i / steps;
    return { spot: [lean(share), height * share - (i ? 0 : 0.3), 0, share * share * 0.12], radius: lerp(0.26, 0.17, share) + (i ? 0 : 0.06) };
  }), isFar ? 3 : 6, trunk, PATTERN.bark);

  // A leaf is a roof-shaped strip that rises, bends over and hangs down.
  const leaves = isFar ? 8 : 17;
  const parts = isFar ? 2 : 4;
  for (let i = 0; i < leaves; i++) {
    const angle = i * GOLDEN_TURN;
    const rise = lerp(1.25, -0.25, i / leaves); // the oldest leaves hang lowest
    const long = lerp(2.9, 3.5, (i * 0.37) % 1);
    const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
    const color = leaf.map((channel) => channel * lerp(0.86, 1.1, (i * 0.61) % 1));
    const spine = Array.from({ length: parts + 1 }, (_, part) => {
      const share = part / parts;
      const out = long * Math.sin(share * 1.5) * lerp(0.75, 1, 1 - Math.max(0, rise) * 0.5);
      const wide = (isFar ? 0.95 : 0.6) * Math.sin(Math.min(1, share * 1.15 + 0.12) * Math.PI) ** 0.7;
      return { x: lean(1) + outX * out, y: height + rise * out * 0.62 - 2.1 * share * share * share + 0.1, z: outZ * out, wide: share === 1 ? 0 : wide, sway: 0.12 + 0.55 * share * share, along: share * long };
    });
    for (let part = 0; part < parts; part++) {
      const [a, b] = [spine[part], spine[part + 1]];
      for (const side of [1, -1]) {
        const edge = (/** @type {typeof a} */ { x, y, z, wide, sway, along }) => [x - outZ * wide * side, y - wide * 0.45, z + outX * wide * side, sway, 1, along];
        const [middleA, middleB] = [a, b].map(({ x, y, z, sway, along }) => [x, y, z, sway, 0, along]);
        const flip = (/** @type {Spot[]} */ [p, q, r]) => /** @type {[Spot, Spot, Spot]} */ (side > 0 ? [p, r, q] : [p, q, r]);
        shape.addTriangle(...flip([middleA, middleB, edge(a)]), color, PATTERN.leaf, true);
        if (b.wide) shape.addTriangle(...flip([edge(a), middleB, edge(b)]), color, PATTERN.leaf, true);
      }
    }
  }
  if (isFar) return shape.build();
  for (let i = 0; i < 3; i++) { // bunches of dates
    const angle = i * 2.1 + 0.5;
    const [x, z] = [lean(1) + Math.cos(angle) * 0.42, Math.sin(angle) * 0.42];
    shape.addTube([{ spot: [x, height - 1.05, z, 0.14], radius: 0.02 }, { spot: [x, height - 0.7, z, 0.13], radius: 0.17 }, { spot: [x * 0.9, height - 0.05, z * 0.6, 0.12], radius: 0 }], 4, date);
  }
  return shape.build();
}

/** Many thin pointed sprays that grow from a few stems: feathery like a tamarisk, or low and dense like a bush.
 * @param {typeof PLANTS.tamarisk | typeof PLANTS.bush} plant @param {boolean} isFar */
function buildShrub({ height, spread, stems, sprays, thickness, colors }, isFar) {
  const shape = createShape();
  const count = isFar ? Math.ceil(sprays / 5) : sprays;
  const thick = isFar ? 2.6 : 1;
  for (let i = 0; i < stems && !isFar; i++) {
    const angle = i * GOLDEN_TURN;
    shape.addTube([
      { spot: [Math.cos(angle) * 0.08, -0.2, Math.sin(angle) * 0.08, 0], radius: 0.07 },
      { spot: [Math.cos(angle) * spread * 0.42, height * 0.62, Math.sin(angle) * spread * 0.42, 0.12], radius: 0 },
    ], 3, colors.stem);
  }
  for (let i = 0; i < count; i++) {
    const share = (i + 0.5) / count;
    const angle = i * GOLDEN_TURN;
    const reach = Math.sqrt(share) * spread; // the outer sprays start lower and lean out further
    const foot = height * lerp(0.42, 0.06, share);
    const tip = height * lerp(1, 0.5, share * share) * lerp(0.88, 1.08, (i * 0.71) % 1);
    const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
    const color = (i % 9 === 4 ? colors.bloom : colors.leaf).map((channel) => channel * lerp(0.82, 1.1, (i * 0.43) % 1));
    const wide = thickness * thick;
    shape.addTube([
      { spot: [outX * reach * 0.35, foot, outZ * reach * 0.35, 0.08], radius: wide * 0.3 },
      { spot: [outX * reach * 0.8, lerp(foot, tip, 0.7), outZ * reach * 0.8, 0.3], radius: wide },
      { spot: [outX * reach * 1.25, tip, outZ * reach * 1.25, 0.7], radius: 0 },
    ], 3, color, PATTERN.leaf);
  }
  return shape.build();
}

// ============================================================================
// GROVES
// ============================================================================

/** @param {string} name */
const createPlantMaterial = (name) => makeSolid(new THREE.MeshLambertMaterial({ vertexColors: true }), name, {
  uniforms: { windTime },
  vertex: {
    common: `${WIND_CODE}
attribute float sway;
attribute vec3 skin; // pattern number, across, along
flat varying float vPattern;
varying vec2 vSkin;`,
    // The whole plant bends with the gusts, and its leaves tremble on their own.
    begin_vertex: `vec2 root = instanceMatrix[3].xz;
vec2 push = windPush(root, 0.5) * sway * ${toGlsl(PLANTS.sway)};
push += sin(windTime * 2.6 + vec2(position.x + root.x, position.z * 1.3 + root.y) * 1.7) * sway * ${toGlsl(PLANTS.tremble)};
transformed += vec3(push.x, -0.3 * abs(push.x + push.y) * sway, push.y);
vPattern = skin.x;
vSkin = skin.yz;`,
  },
  fragment: {
    common: `flat varying float vPattern;
varying vec2 vSkin;
// Ribs run from the middle of a leaf to its edge and point towards the tip. The middle rib is lighter.
float drawRibs() {
  float ribs = vSkin.y * ${toGlsl(PLANTS.ribs)} - vSkin.x * 1.1;
  float shade = fract(ribs) < 0.42 ? 0.8 : 1.07;
  if (vSkin.x < 0.13) shade = 1.2;
  return mix(shade, 1.0, smoothstep(0.35, 0.9, fwidth(ribs)));
}
// Old leaves leave a ring of scales on a palm's trunk, each row half a step further round.
float drawBark() {
  vec2 place = vec2(vSkin.x * 7.0, vSkin.y * ${toGlsl(PLANTS.scales)});
  float row = floor(place.y);
  place.x += mod(row, 2.0) * 0.5;
  vec2 inside = fract(place);
  float shade = inside.y < 0.24 ? 0.8 : inside.y > abs(inside.x - 0.5) * 1.2 + 0.36 ? 1.08 : 0.94;
  return mix(shade, 0.97, smoothstep(0.35, 0.9, fwidth(vSkin.y * ${toGlsl(PLANTS.scales)})));
}`,
    color_fragment: 'if (vPattern > 0.5) diffuseColor.rgb *= vPattern < 1.5 ? drawRibs() : drawBark();',
  },
});

/** Chooses where the plants of a grove stand. The same seed always gives the same grove.
 * @param {import('./config.js').Grove} grove @returns {{ kind: keyof typeof GROVE_KINDS, x: number, z: number, turn: number, size: number }[]} metres from its middle */
export function placeGrove({ seed, radius, palms, tamarisks, bushes }) {
  let state = seed;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  /** @type {ReturnType<typeof placeGrove>} */
  const placed = [];
  for (const [kind, count] of /** @type {[keyof typeof GROVE_KINDS, number][]} */ ([['palm', palms], ['tamarisk', tamarisks], ['bush', bushes]])) {
    for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
      const angle = random() * Math.PI * 2;
      const away = Math.sqrt(random()) * radius;
      const spot = { kind, x: Math.cos(angle) * away, z: Math.sin(angle) * away, turn: random() * Math.PI * 2, size: lerp(0.75, 1.25, random()) };
      if (placed.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < GROVE_KINDS[kind].room + GROVE_KINDS[other.kind].room)) continue;
      placed.push(spot);
      i++;
    }
  }
  return placed;
}

/** room: metres around it that other plants stay out of. */
const GROVE_KINDS = {
  palm: { ...PLANTS.palm, build: buildPalm },
  tamarisk: { ...PLANTS.tamarisk, build: (/** @type {boolean} */ isFar) => buildShrub(PLANTS.tamarisk, isFar) },
  bush: { ...PLANTS.bush, build: (/** @type {boolean} */ isFar) => buildShrub(PLANTS.bush, isFar) },
};

/** @param {THREE.Scene} scene @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {ReturnType<typeof import('./chunkManager.js').createChunkManager>} chunkManager */
export function createPlants(scene, origin, chunkManager) {
  const material = createPlantMaterial('plant');
  const shapes = Object.fromEntries(Object.entries(GROVE_KINDS).map(([kind, { build }]) => [kind, [build(false), build(true)]]));

  const groves = GROVES.map((grove) => {
    const chunk = { x: Math.round(grove.x / CHUNK.size), z: Math.round(grove.z / CHUNK.size) };
    const group = new THREE.Group(); // stands in the middle of its chunk, so the wind runs on evenly
    const plants = placeGrove(grove).map((plant) => ({ ...plant, x: plant.x + grove.x - chunk.x * CHUNK.size, z: plant.z + grove.z - chunk.z * CHUNK.size, y: NaN, distance: Infinity }));
    const kinds = Object.entries(GROVE_KINDS).map(([kind, { simpleFrom, hiddenFrom }]) => {
      const own = plants.filter((plant) => plant.kind === kind);
      const meshes = shapes[kind].map((shape) => {
        const mesh = new THREE.InstancedMesh(shape, material, Math.max(1, own.length));
        mesh.count = 0;
        mesh.frustumCulled = false; // checked by distance instead; a grove is only a few draw calls
        group.add(mesh);
        return mesh;
      });
      return { kind, own, meshes, simpleFrom, hiddenFrom };
    });
    scene.add(group);
    return { chunk, group, kinds };
  });

  const placeGroves = () => groves.forEach(({ chunk, group }) =>
    group.position.set((chunk.x - origin.chunkX) * CHUNK.size, 0, (chunk.z - origin.chunkZ) * CHUNK.size));
  placeGroves();
  origin.register(placeGroves);

  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const last = new THREE.Vector3(Infinity, 0, 0);
  let lastVersion = -1;
  origin.register(() => last.setX(Infinity));

  /** The simple shapes that rays hit instead of a plant's real triangles.
   * @param {string} kind @param {{ turn: number, size: number, y: number }} plant @param {number} x @param {number} z local position @returns {import('./light.js').Caster[]} */
  function toCasters(kind, { turn, size, y }, x, z) {
    if (kind !== 'palm') {
      const { height, spread } = PLANTS[/** @type {'tamarisk' | 'bush'} */ (kind)];
      return [{ kind: CASTER.shrub, a: [x, y + height * size * 0.5, z], b: [turn, height * size * 0.52, 0], radius: spread * size * 0.95 }];
    }
    const top = [x + Math.cos(turn) * 0.7 * size, y + 7.7 * size, z - Math.sin(turn) * 0.7 * size];
    return [{ kind: CASTER.crown, a: top, b: [turn, 1.3 * size, 0], radius: 3.2 * size }, { kind: CASTER.limb, a: [x, y - 0.3, z], b: top, radius: 0.21 * size }];
  }
  /** Casters of the plants near the camera, nearest first. @type {import('./light.js').Caster[]} */
  let casters = [];

  return {
    groves,
    getCasters: () => casters,
    /** Puts every plant on the ground, in the shape that fits its distance. @param {THREE.Vector3} eye the camera, local */
    update(eye) {
      const isNewLand = lastVersion !== chunkManager.getVersion();
      if (!isNewLand && last.distanceTo(eye) < 4) return;
      lastVersion = chunkManager.getVersion();
      last.copy(eye);
      /** @type {{ distance: number, shapes: import('./light.js').Caster[] }[]} */
      const near = [];
      for (const { group, kinds } of groves) {
        for (const { kind, own, meshes, simpleFrom, hiddenFrom } of kinds) {
          const counts = [0, 0];
          for (const plant of own) {
            const [x, z] = [plant.x + group.position.x, plant.z + group.position.z];
            if (isNewLand) plant.y = chunkManager.getGround(x, z)?.height ?? NaN;
            const distance = Math.hypot(x - eye.x, plant.y - eye.y, z - eye.z);
            if (!(distance < hiddenFrom)) continue; // also when its land is still loading
            if (distance < SHADOWS.reach) near.push({ distance: distance / (kind === 'palm' ? 2 : 1), shapes: toCasters(kind, plant, x, z) }); // big ones first
            const level = distance < simpleFrom ? 0 : 1;
            matrix.makeRotationY(plant.turn).scale(scale.setScalar(plant.size)).setPosition(plant.x, plant.y, plant.z);
            meshes[level].setMatrixAt(counts[level]++, matrix);
          }
          meshes.forEach((mesh, level) => {
            mesh.count = counts[level];
            mesh.visible = counts[level] > 0;
            mesh.instanceMatrix.needsUpdate = true;
          });
        }
      }
      casters = near.sort((a, b) => a.distance - b.distance).flatMap(({ shapes }) => shapes);
    },
  };
}
