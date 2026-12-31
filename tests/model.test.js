// Model and plant tests: the player's file, its animations and the plants. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { listStyles, makeCharacter, randomLook } from '../script/characterMaker.js';
import { PLANTS, PLAYER_LOOK, SHADOWS } from '../script/config.js';
import { CASTER, casterUniforms, setCasters, setPlantShapes, setShadowPlants, SUN_DIRECTION } from '../script/light.js';
import { buildPlant, toCasters } from '../script/plants.js';
import { createPerson, poseModel, readModel } from '../script/playerModel.js';
import { createRandom } from '../script/shorthands.js';

const file = await readFile(new URL('../assets/models/player.model', import.meta.url));
const model = readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const [IDLE, WALK, RUN, JUMP] = [0, 1, 2, 3];
const player = makeCharacter(model, PLAYER_LOOK);

/** Heights of the lowest and highest point, and the middle of the hips, in one pose. @param {number} clip @param {number} phase
 * @param {import('../script/characterMaker.js').Character} [person] */
function measure(clip, phase, person = player) {
  const matrices = new Float32Array(model.parents.length * 16);
  poseModel(model, person.joints, model.clips.map((_, i) => ({ phase, weight: Number(i === clip) })), matrices);
  let [lowest, highest] = [Infinity, -Infinity];
  person.owners.forEach((bone, i) => {
    const [x, y, z] = person.points.slice(i * 3, i * 3 + 3);
    const height = matrices[bone * 16 + 1] * x + matrices[bone * 16 + 5] * y + matrices[bone * 16 + 9] * z + matrices[bone * 16 + 13];
    [lowest, highest] = [Math.min(lowest, height), Math.max(highest, height)];
  });
  return { lowest, highest };
}
const phases = Array.from({ length: 32 }, (_, i) => i / 32);
/** How far the top of the head goes up and down. @param {number} clip */
const bobbing = (clip) => {
  const tops = phases.map((phase) => measure(clip, phase).highest);
  return Math.max(...tops) - Math.min(...tops);
};

test('the player is a person of about 1.9 m who stands on the ground', () => {
  const { lowest, highest } = measure(IDLE, 0);
  assert.ok(Math.abs(lowest) < 0.01 && Math.abs(highest - 1.9) < 0.05, `${lowest} to ${highest}`);
  assert.ok(player.triangles.length < 700);
  assert.ok(player.owners.every((bone) => bone >= 0 && bone < model.parents.length));
  assert.ok(model.parents.every((parent, i) => parent < i), 'parents come first');
});

test('breathing is subtle, walking bobs a little and running a lot', () => {
  const [idle, walk, run] = [IDLE, WALK, RUN].map(bobbing);
  assert.ok(idle > 0.005 && idle < 0.03, `idle: ${idle}`);
  assert.ok(walk > idle && walk < 0.16, `walk: ${walk}`);
  assert.ok(run > walk * 1.4, `run: ${run}, walk: ${walk}`);
});

test('feet stay on the ground while walking', () => {
  for (const phase of phases) {
    const { lowest } = measure(WALK, phase);
    assert.ok(Math.abs(lowest) < 0.05, `${lowest} m at ${phase}`);
  }
});

test('a jump has its own animation: crouched on the ground, stretched when pushing off, knees up at the top', () => {
  assert.equal(model.clips.length, 4);
  const crouch = measure(JUMP, 0);
  const push = measure(JUMP, 1 / 8);
  const top = measure(JUMP, 3 / 8);
  assert.ok(Math.abs(crouch.lowest) < 0.02 && crouch.highest < 1.65, `crouched: ${crouch.lowest} to ${crouch.highest}`);
  assert.ok(push.highest > 2, `arms reach ${push.highest} m`);
  assert.ok(top.lowest > 0.04, `feet at ${top.lowest} m`);
  const person = createPerson(model, PLAYER_LOOK);
  const hipsAt = () => person.matrices[13];
  const standing = (person.update({ x: 0, y: 0, z: 0 }, true, 0.5), hipsAt());
  for (let y = 7; y > -7; y -= 0.33) person.update({ x: 0, y, z: 0 }, false, 1 / 60);
  for (let i = 0; i < 6; i++) person.update({ x: 0, y: 0, z: 0 }, true, 1 / 60);
  assert.ok(hipsAt() < standing - 0.05, 'the knees give way when landing');
  for (let i = 0; i < 60; i++) person.update({ x: 0, y: 0, z: 0 }, true, 1 / 60);
  assert.ok(Math.abs(hipsAt() - standing) < 0.02, 'and then the person stands again');
});

test('the second half of a step mirrors the first', () => {
  for (const { keys, turns } of [model.clips[WALK], model.clips[RUN]]) {
    const bend = (/** @type {number} */ bone, /** @type {number} */ key) => turns[(bone * keys + (key % keys)) * 3];
    const left = model.joints.findIndex((x, i) => i % 3 === 0 && x < -0.05 && Math.abs(model.joints[i + 1] - 0.98) < 0.01) / 3;
    const right = model.joints.findIndex((x, i) => i % 3 === 0 && x > 0.05 && Math.abs(model.joints[i + 1] - 0.98) < 0.01) / 3;
    assert.ok(left > 0 && right > 0);
    for (let key = 0; key < keys; key++) assert.equal(bend(left, key), bend(right, key + keys / 2));
  }
});

test('people of every kind come out whole, at their own height', () => {
  const random = createRandom(5);
  const seen = new Set();
  for (let i = 0; i < 120; i++) {
    const look = randomLook(model, random);
    const person = makeCharacter(model, look);
    seen.add(look.hair).add(look.clothes).add(look.gender);
    assert.ok(person.points.every(Number.isFinite) && person.points.length === person.owners.length * 3);
    assert.ok(person.triangles.length > 250 && person.triangles.length < 850, `${person.triangles.length} triangles`);
    assert.ok(person.triangles.every(([a, b, c, color]) => Math.max(a, b, c) < person.owners.length && person.colors[color]?.length === 3));
    const { lowest, highest } = measure(IDLE, 0, person);
    assert.ok(Math.abs(lowest) < 0.01, `feet at ${lowest}`);
    assert.ok(Math.abs((highest - lowest) * person.size - look.height) < 0.09, `${highest * person.size} m instead of ${look.height}`);
  }
  for (const style of [...listStyles(model, 'hair'), ...listStyles(model, 'clothes')]) assert.ok(seen.has(style), `never saw ${style}`);
});

test('attributes change the body the way they say', () => {
  /** Width of the waist and the shoulders. @param {object} change */
  const measureBody = (change) => {
    const { points, size } = makeCharacter(model, { ...PLAYER_LOOK, hair: 'none', collar: false, bracelets: false, ...change });
    const width = (/** @type {number} */ low, /** @type {number} */ high) => {
      const xs = points.filter((_, i) => i % 3 === 0 && points[i + 1] > low && points[i + 1] < high && Math.abs(points[i]) < 0.21);
      return (Math.max(...xs) - Math.min(...xs)) * size;
    };
    return { waist: width(1.1, 1.14), shoulders: width(1.42, 1.44) };
  };
  const [average, thin, heavy, female] = [{}, { build: -1 }, { build: 1 }, { gender: 'female' }].map(measureBody);
  assert.ok(thin.waist < average.waist && average.waist < heavy.waist);
  assert.ok(female.shoulders < average.shoulders);
  assert.ok(makeCharacter(model, { ...PLAYER_LOOK, clothes: 'coat', bracelets: false }).triangles.filter(([, , , color]) => /skin/.test(model.palette[color].name)).length <
    makeCharacter(model, { ...PLAYER_LOOK, clothes: 'shorts' }).triangles.filter(([, , , color]) => /skin/.test(model.palette[color].name)).length, 'a coat hides skin');
});

test('every plant can be built at every level, and gets simpler with distance', () => {
  for (const plant of PLANTS) {
    const counts = [0, 1, 2].map((level) => {
      const { position, normal } = buildPlant(plant, 5, level).attributes;
      assert.ok([...position.array, ...normal.array].every(Number.isFinite), plant.name);
      return position.count / 3;
    });
    assert.ok(counts[0] > counts[1] && counts[1] > counts[2] && counts[2] <= 70 && counts[0] < 1500, `${plant.name}: ${counts} triangles`);
    assert.deepEqual(buildPlant(plant, 5, 0).attributes.position.array, buildPlant(plant, 5, 0).attributes.position.array);
    for (const { radius, a } of toCasters(plant, 1, 2, 3, 0.5, 1, 1)) assert.ok(radius > 0 && a.every(Number.isFinite), plant.name);
  }
});

test('shadows are traced on the real triangles of every plant, each with its own shape', () => {
  const geometries = PLANTS.map((plant) => buildPlant(plant, 5, 1));
  const shapes = setPlantShapes(geometries);
  const numbers = /** @type {any} */ (casterUniforms.plantShapes.value).image.data;
  shapes.forEach(({ first, count, radius, height }, i) => {
    const { array } = geometries[i].attributes.position;
    assert.ok(array.length / 9 < 300, `${PLANTS[i].name}: ${array.length / 9} triangles are too many to trace`);
    // Every triangle is in one bunch, and inside the ball around it.
    let seen = 0;
    for (let bunch = first; bunch < first + count; bunch++) {
      const [x, y, z, reachSq, start, size] = numbers.subarray(bunch * 8, bunch * 8 + 6);
      for (let triangle = 0; triangle < size; triangle++, seen++) for (let corner = 0; corner < 3; corner++) {
        const point = numbers.subarray((start + triangle * 4 + corner) * 4);
        assert.deepEqual([...point.subarray(0, 3)], [...array.subarray((seen * 3 + corner) * 3, (seen * 3 + corner) * 3 + 3)]);
        assert.ok((point[0] - x) ** 2 + (point[1] - y) ** 2 + (point[2] - z) ** 2 <= reachSq);
      }
    }
    assert.equal(seen, array.length / 9);
    assert.ok(radius > 0.3 && height < 20);
  });
  setShadowPlants(Array(200).fill({ x: 1, y: 2, z: 3, turn: 0.5, wide: 1, high: 1, shape: shapes[3] }));
  assert.equal(casterUniforms.plantCount.value, SHADOWS.plants);
  const packed = /** @type {any} */ (casterUniforms.plantSpots.value).image.data[6];
  assert.deepEqual([Math.floor(packed / 1024), packed % 1024], [shapes[3].first, shapes[3].count]);
});

test('a person casts a shadow from every limb, and the list for the graphics card never overflows', () => {
  const caster = { kind: CASTER.limb, a: [0, 0, 0], b: [0, 1, 0], radius: 0.1 };
  setCasters([[caster], Array(200).fill(caster)]);
  assert.equal(casterUniforms.casterCount.value, SHADOWS.most);
  // A pole of 10 m: its shadow must lie inside the area that pixels check first.
  setCasters([[], [{ kind: CASTER.limb, a: [5, 0, 5], b: [5, 10, 5], radius: 0.1 }]]);
  const [area] = casterUniforms.casterAreas.value;
  const [tipX, tipZ] = [5 - (SUN_DIRECTION.x / SUN_DIRECTION.y) * 10, 5 - (SUN_DIRECTION.z / SUN_DIRECTION.y) * 10];
  assert.ok(area.x < 5 && area.y < Math.min(5, tipZ) && area.z > tipX && area.w > 5);
  assert.deepEqual([...casterUniforms.casterEnds.value], Array(SHADOWS.groups).fill(1));
  const person = createPerson(model, PLAYER_LOOK);
  person.mesh.position.set(100, 40, -20);
  person.update({ x: 0, y: 0, z: 0 }, true, 1);
  const limbs = person.getCasters();
  assert.equal(limbs.length, 11);
  for (const { a, b } of limbs) for (const [x, y, z] of [a, b]) assert.ok(Math.abs(x - 100) < 0.7 && y > 39.9 && y < 42 && Math.abs(z + 20) < 0.7, `${[x, y, z]}`);
});
