// Model and plant tests: the player's file, its animations and the groves. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GROVES } from '../script/config.js';
import { placeGrove } from '../script/plants.js';
import { poseModel, readModel } from '../script/playerModel.js';

const file = await readFile(new URL('../assets/models/player.model', import.meta.url));
const model = readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const [IDLE, WALK, RUN] = [0, 1, 2];

/** Heights of the lowest and highest point, and the middle of the hips, in one pose. @param {number} clip @param {number} phase */
function measure(clip, phase) {
  const matrices = new Float32Array(model.parents.length * 16);
  poseModel(model, model.clips.map((_, i) => ({ phase, weight: Number(i === clip) })), matrices);
  let [lowest, highest] = [Infinity, -Infinity];
  model.owners.forEach((bone, i) => {
    const [x, y, z] = model.points.slice(i * 3, i * 3 + 3);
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
  assert.ok(model.triangles.length < 600);
  assert.ok(model.owners.every((bone) => bone >= 0 && bone < model.parents.length));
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

test('the second half of a step mirrors the first', () => {
  for (const { keys, turns } of [model.clips[WALK], model.clips[RUN]]) {
    const bend = (/** @type {number} */ bone, /** @type {number} */ key) => turns[(bone * keys + (key % keys)) * 3];
    const left = model.joints.findIndex((x, i) => i % 3 === 0 && x < -0.05 && Math.abs(model.joints[i + 1] - 0.98) < 0.01) / 3;
    const right = model.joints.findIndex((x, i) => i % 3 === 0 && x > 0.05 && Math.abs(model.joints[i + 1] - 0.98) < 0.01) / 3;
    assert.ok(left > 0 && right > 0);
    for (let key = 0; key < keys; key++) assert.equal(bend(left, key), bend(right, key + keys / 2));
  }
});

test('a grove is the same every time, and its plants leave each other room', () => {
  for (const grove of GROVES) {
    const plants = placeGrove(grove);
    assert.deepEqual(placeGrove(grove), plants);
    assert.equal(plants.length, grove.palms + grove.tamarisks + grove.bushes);
    assert.ok(plants.every(({ x, z }) => Math.hypot(x, z) <= grove.radius));
    plants.forEach((a, i) => plants.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.7)));
  }
});
