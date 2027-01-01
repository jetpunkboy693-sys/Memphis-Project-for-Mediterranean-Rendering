// Player model: reads the characters made in Blender and plays their animations. tools/exportModel.py writes the file,
// and characterMaker.js builds a person from it.
// Like on the PS1, every point follows exactly one bone, so the graphics card needs one matrix per bone and no blending.
import * as THREE from 'three';
import { makeCharacter } from './characterMaker.js';
import { PHYSICS } from './config.js';
import { CASTER, LAMP_CODE, lampUniforms } from './light.js';
import { makeSolid } from './renderer.js';
import { clamp, lerp, toLinear } from './shorthands.js';

const PLACE = 1 / 1024; // metres per step in the file
const TURN = 1 / 8192;

/** turns: x, y, z of a quaternion (its w follows from them) and offsets: metres. Both hold 3 numbers per key per bone.
 * @typedef {{ seconds: number, metres: number, keys: number, turns: Float32Array, offsets: Float32Array }} Clip */
/** covers: the heights between which it hides the body. points: 3 numbers each. owners: the bone of each point. triangles: 3 points and a colour each.
 * @typedef {{ covers: number[], points: number[], owners: number[], triangles: number[][] }} Part */
/** names, parents and joints: one entry (3 for joints) per bone. clips: idle, walk, run, jump.
 * @typedef {{ names: string[], parents: number[], joints: number[], palette: { name: string, color: number[] }[], parts: Record<string, Part>, clips: Clip[] }} Model */

// ============================================================================
// READING
// ============================================================================

/** @param {ArrayBuffer} file @returns {Model} */
export function readModel(file) {
  const numbers = new Int16Array(file);
  let at = 0;
  const next = () => numbers[at++];
  const list = (/** @type {number} */ count, scale = 1) => Array.from({ length: count }, () => next() * scale);

  const readName = () => String.fromCharCode(...list(next()));

  // --- Bones and parts ---
  const bones = next();
  /** @type {string[]} */
  const names = [];
  /** @type {number[]} */
  const parents = [];
  /** @type {number[]} */
  const joints = [];
  for (let i = 0; i < bones; i++) {
    names.push(readName());
    parents.push(next());
    joints.push(...list(3, PLACE));
  }
  const palette = Array.from({ length: next() }, () => ({ name: readName(), color: list(3) }));
  /** @type {Record<string, Part>} */
  const parts = {};
  for (let left = next(); left > 0; left--) {
    const name = readName();
    const covers = list(2, PLACE);
    const pointCount = next();
    const axes = [0, 1, 2].map(() => list(pointCount, PLACE));
    const points = Array.from({ length: pointCount * 3 }, (_, i) => axes[i % 3][Math.floor(i / 3)]);
    const owners = list(pointCount);
    const triangleCount = next();
    const corners = [0, 1, 2].map(() => {
      let last = 0;
      return list(triangleCount).map((step) => (last += step));
    });
    parts[name] = { covers, points, owners, triangles: list(triangleCount).map((paint, i) => [corners[0][i], corners[1][i], corners[2][i], paint]) };
  }

  // --- Animations. A step stores half a loop: the other half is the same with left and right swapped ---
  const twins = parents.map((_, i) => parents.findIndex((_, j) =>
    Math.abs(joints[i * 3] + joints[j * 3]) < 0.003 && Math.abs(joints[i * 3 + 1] - joints[j * 3 + 1]) < 0.003 && Math.abs(joints[i * 3 + 2] - joints[j * 3 + 2]) < 0.003));
  const clips = Array.from({ length: next() }, () => {
    const [seconds, metres, stored, isStep] = [next() / 1000, next() / 1000, next(), next()];
    const keys = isStep ? stored * 2 : stored;
    const [turns, offsets] = [TURN, PLACE].map((scale, kind) => {
      const values = new Float32Array(bones * keys * 3);
      for (let bone = 0; bone < bones; bone++) {
        if (!next()) continue;
        for (let axis = 0; axis < 3; axis++) for (let key = 0; key < stored; key++) {
          const value = next() * scale;
          values[(bone * keys + key) * 3 + axis] = value;
          // In a mirror, a turn keeps its x and flips y and z; a movement does the opposite.
          if (isStep) values[(twins[bone] * keys + key + stored) * 3 + axis] = (axis === 0) === (kind === 0) ? value : -value;
        }
      }
      return values;
    });
    return { seconds, metres, keys, turns, offsets };
  });
  return { names, parents, joints, palette, parts, clips };
}

// ============================================================================
// POSING
// ============================================================================

/** Adds one value of a clip, on a smooth curve through its keys. @param {Float32Array} values @param {number} bone @param {number} keys
 * @param {number} phase 0-1 @param {number} weight @param {number[]} out @param {number} to */
function addSample(values, bone, keys, phase, weight, out, to) {
  const place = phase * keys;
  const key = Math.floor(place);
  const t = place - key;
  const from = bone * keys;
  const [k0, k1, k2, k3] = [-1, 0, 1, 2].map((step) => (from + ((key + step + keys) % keys)) * 3);
  for (let axis = 0; axis < 3; axis++) {
    const [a, b, c, d] = [values[k0 + axis], values[k1 + axis], values[k2 + axis], values[k3 + axis]];
    out[to + axis] += weight * (b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))));
  }
}

/** Mixes clips and writes one matrix per bone. @param {Model} model @param {number[]} joints the person's own @param {{ phase: number, weight: number }[]} mix one per clip; weights add up to 1
 * @param {Float32Array} matrices 16 numbers per bone, column by column */
export function poseModel({ parents, clips }, joints, mix, matrices) {
  for (let bone = 0; bone < parents.length; bone++) {
    const pose = [0, 0, 0, 0, 0, 0]; // turn, offset
    clips.forEach(({ turns, offsets, keys }, i) => {
      const { phase, weight } = mix[i];
      if (weight < 0.001) return;
      addSample(turns, bone, keys, phase, weight, pose, 0);
      addSample(offsets, bone, keys, phase, weight, pose, 3);
    });
    const [x, y, z] = pose;
    const w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z));
    const own = [
      1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
      2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
      2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
    ];
    // Turn around the joint: go to it, turn, and go back.
    const [jx, jy, jz] = [joints[bone * 3], joints[bone * 3 + 1], joints[bone * 3 + 2]];
    for (let row = 0; row < 3; row++) own.push([jx, jy, jz][row] + pose[3 + row] - own[row] * jx - own[3 + row] * jy - own[6 + row] * jz);

    const to = bone * 16;
    const from = parents[bone] * 16;
    for (let column = 0; column < 4; column++) {
      for (let row = 0; row < 3; row++) {
        const [a, b, c] = [own[column * 3], own[column * 3 + 1], own[column * 3 + 2]];
        matrices[to + column * 4 + row] = parents[bone] < 0 ? own[column * 3 + row]
          : matrices[from + row] * a + matrices[from + 4 + row] * b + matrices[from + 8 + row] * c + (column === 3 ? matrices[from + 12 + row] : 0);
      }
    }
    matrices[to + 15] = 1;
  }
}

// ============================================================================
// DRAWING
// ============================================================================

/** Three own points per triangle, so each can have one colour and one slope. @param {import('./characterMaker.js').Character} character */
function buildGeometry({ points, owners, colors, triangles }) {
  const count = triangles.length * 3;
  const positions = new Float32Array(count * 3);
  const paints = new Uint16Array(count * 3);
  const bones = new Float32Array(count);
  const linear = colors.map((color) => toLinear(color).map((channel) => channel * 65535));
  triangles.forEach((triangle, i) => {
    for (let corner = 0; corner < 3; corner++) {
      const at = i * 3 + corner;
      bones[at] = owners[triangle[corner]];
      for (let axis = 0; axis < 3; axis++) {
        positions[at * 3 + axis] = points[triangle[corner] * 3 + axis];
        paints[at * 3 + axis] = linear[triangle[3]][axis];
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(paints, 3, true));
  geometry.setAttribute('bone', new THREE.BufferAttribute(bones, 1));
  geometry.computeVertexNormals();
  return geometry;
}

// Speeds at which the body is fully walking, starts to run, and is fully running.
const PACE = { walk: 1.6, runFrom: 3, run: 6 };
const BLEND_SPEED = 9; // how quickly one animation turns into another
const TURN_SPEED = 12;
// Moments of the jump animation: pushing off, about to land, and with the knees bent on the ground. land: seconds that this last one is held.
const JUMP = { start: 0.1, end: 0.77, landed: 0.875, land: 0.13, blendIn: 26 };

/** One person in the world. Any number of them can share one model. @param {Model} model @param {import('./characterMaker.js').Look} look */
export function createPerson(model, look) {
  const matrices = new Float32Array(model.parents.length * 16);
  const material = makeSolid(new THREE.MeshLambertMaterial({ vertexColors: true }), 'model', {
    uniforms: { bones: { value: matrices }, ...lampUniforms },
    vertex: {
      common: `attribute float bone;\nuniform mat4 bones[${model.parents.length}];\nvarying vec3 vSpot;`,
      beginnormal_vertex: 'mat4 ownBone = bones[int(bone)];\nobjectNormal = mat3(ownBone) * objectNormal;',
      begin_vertex: 'transformed = (ownBone * vec4(transformed, 1.0)).xyz;\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    },
    fragment: { // lamps light people too
      common: `varying vec3 vSpot;\nuniform vec4 blockFrame;\nuniform vec2 blockTurn;\n${LAMP_CODE}`,
      opaque_fragment: `vec3 place = toTown(vSpot);\ngl_FragColor.rgb += diffuseColor.rgb * lampLight(findLamp(place), place, turnToTown(inverseTransformDirection(normal, viewMatrix)));`,
    },
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  let person = makeCharacter(model, look);
  /** Changes how the person looks, at any time. @param {import('./characterMaker.js').Look} next */
  function setLook(next) {
    person = makeCharacter(model, next);
    mesh.geometry.dispose();
    mesh.geometry = buildGeometry(person);
    mesh.scale.setScalar(person.size);
  }
  setLook(look);
  mesh.frustumCulled = false; // it is only shown when the camera looks at it

  const mix = model.clips.map((_, i) => ({ phase: 0, weight: Number(i === 0) }));
  const [idle, walk, run, jump] = mix;
  const ground = { walk: 0, run: 0 }; // shares of the movement on the ground
  let landing = Infinity; // seconds since the feet touched the ground

  // --- Shapes for shadows and reflections: one between each joint and the next ---
  const boneNamed = (/** @type {string} */ name) => model.names.indexOf(name);
  const place = new THREE.Vector3();
  /** Where a point that follows a bone is now. @param {number} bone @param {number[]} point */
  function findPoint(bone, [x, y, z]) {
    const at = bone * 16;
    const [px, py, pz] = [0, 1, 2].map((row) => matrices[at + row] * x + matrices[at + 4 + row] * y + matrices[at + 8 + row] * z + matrices[at + 12 + row]);
    return place.set(px, py, pz).applyMatrix4(mesh.matrixWorld).toArray();
  }
  const jointOf = (/** @type {number} */ bone) => person.joints.slice(bone * 3, bone * 3 + 3);
  const LIMBS = [
    { bone: 'hips', to: 'head', radius: 0.15 }, { bone: 'hips', end: 0.62, radius: 0.17 }, { bone: 'head', end: 1.82, radius: 0.1 },
    ...['L', 'R'].flatMap((side) => [
      { bone: `upperArm.${side}`, to: `foreArm.${side}`, radius: 0.045 }, { bone: `foreArm.${side}`, end: 0.84, radius: 0.04 },
      { bone: `thigh.${side}`, to: `shin.${side}`, radius: 0.07 }, { bone: `shin.${side}`, to: `foot.${side}`, radius: 0.05 },
    ]),
  ].map(({ bone, to = '', end = 0, radius }) => ({ bone: boneNamed(bone), to: boneNamed(to), end, radius }));

  return {
    mesh,
    matrices,
    setLook,
    /** Call this after the mesh got its place. @returns {import('./light.js').Caster[]} */
    getCasters() {
      mesh.updateMatrixWorld();
      return LIMBS.map(({ bone, to, end, radius }) => {
        const start = jointOf(bone);
        return { kind: CASTER.limb, a: findPoint(bone, start), b: to < 0 ? findPoint(bone, [start[0], end, start[2]]) : findPoint(to, jointOf(to)), radius: radius * person.size };
      });
    },

    /** Plays the animation that fits the movement. Steps follow the distance walked, so the feet do not slide.
     * @param {{ x: number, y: number, z: number }} velocity @param {boolean} isOnGround @param {number} seconds */
    update(velocity, isOnGround, seconds) {
      const speed = Math.hypot(velocity.x, velocity.z);
      const isRunning = clamp((speed - PACE.runFrom) / (PACE.run - PACE.runFrom), 0, 1);
      const isMoving = clamp(speed / PACE.walk, 0, 1);
      const share = 1 - Math.exp(-BLEND_SPEED * seconds);
      // --- Jump: the speed up or down says which moment of it to show, so it fits high and low jumps, and falls ---
      if (!isOnGround) {
        const fallen = clamp(0.5 - velocity.y / PHYSICS.jumpSpeed / 2, 0, 1);
        jump.phase = lerp(JUMP.start, JUMP.end, fallen);
        jump.weight = lerp(jump.weight, 1, 1 - Math.exp(-JUMP.blendIn * seconds));
        landing = 0;
      } else {
        landing += seconds;
        const isLanding = landing < JUMP.land;
        if (isLanding) jump.phase = Math.min(JUMP.landed, jump.phase + seconds * 1.6);
        // Someone who runs on does not stop to bend the knees that deep.
        jump.weight = lerp(jump.weight, isLanding ? 1 - 0.55 * isMoving : 0, 1 - Math.exp(-(isLanding ? JUMP.blendIn : BLEND_SPEED) * seconds));
      }

      // --- The rest is shared by standing, walking and running ---
      const others = 1 - jump.weight;
      ground.run = lerp(ground.run, isMoving * isRunning, share);
      ground.walk = lerp(ground.walk, isMoving * (1 - isRunning), share);
      run.weight = ground.run * others;
      walk.weight = ground.walk * others;
      idle.weight = (1 - ground.run - ground.walk) * others;

      idle.phase = (idle.phase + seconds / model.clips[0].seconds) % 1;
      const moving = walk.weight + run.weight;
      if (moving > 0.01 && isOnGround) {
        const metres = (walk.weight * model.clips[1].metres + run.weight * model.clips[2].metres) / moving;
        walk.phase = run.phase = (walk.phase + (speed * seconds) / (metres * person.size)) % 1; // tall people take longer steps
      }
      if (speed > 0.3) {
        const turn = Math.atan2(-velocity.x, -velocity.z) - mesh.rotation.y;
        mesh.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-TURN_SPEED * seconds));
      }
      poseModel(model, person.joints, mix, matrices);
    },
  };
}
