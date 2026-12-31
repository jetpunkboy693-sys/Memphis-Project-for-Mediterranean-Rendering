// Player tests: gravity, jumping and steep slopes. Run with: npm test
import assert from 'node:assert/strict';
import test from 'node:test';
import { FOG, PHYSICS } from '../script/config.js';
import { mixFog } from '../script/atmosphere.js';
import { lightAt } from '../script/light.js';
import { LOOP_NAMES, makeSound, SAMPLE_RATE, STEP_NAMES } from '../script/sounds.js';
import { createPlayerPhysics, isTooSteep } from '../script/playerPhysics.js';

const STILL = { x: 0, z: 0 };
/** Level ground up to x = 0, then a slope of this many degrees. @param {number} degrees */
const makeHill = (degrees) => (/** @type {number} */ x) => {
  const slope = Math.tan((degrees * Math.PI) / 180);
  return x < 0 ? { height: 0, slopeX: 0, slopeZ: 0 } : { height: x * slope, slopeX: slope, slopeZ: 0 };
};
/** @param {ReturnType<typeof createPlayerPhysics>} physics @param {{ x: number, y: number, z: number }} feet
 * @param {{ x: number, z: number }} wish @param {number} seconds @param {boolean} [jump] */
function play(physics, feet, wish, seconds, jump = false) {
  let highest = feet.y;
  for (let time = 0; time < seconds; time += 1 / 60) {
    physics.update(feet, wish, jump, 1 / 60);
    highest = Math.max(highest, feet.y);
  }
  return highest;
}

test('the player falls, lands, and jumps about 1.2 m', () => {
  const physics = createPlayerPhysics(makeHill(0));
  const feet = { x: -50, y: 20, z: 0 };
  play(physics, feet, STILL, 1);
  assert.ok(Math.abs(feet.y - (20 - PHYSICS.gravity / 2)) < 0.2, `fell to ${feet.y}`);
  play(physics, feet, STILL, 3);
  assert.equal(feet.y, 0);
  physics.update(feet, STILL, true, 1 / 60);
  const highest = play(physics, feet, STILL, 2);
  assert.ok(Math.abs(highest - PHYSICS.jumpSpeed ** 2 / (2 * PHYSICS.gravity)) < 0.1, `jumped ${highest} m`);
  assert.equal(feet.y, 0);
});

test('slopes up to 45 degrees can be climbed, steeper ones cannot, not even by jumping', () => {
  for (const [degrees, climbs] of /** @type {const} */ ([[30, true], [44, true], [46, false], [70, false]])) {
    const ground = makeHill(degrees);
    assert.equal(isTooSteep(ground(1)), !climbs);
    for (const jump of [false, true]) {
      const physics = createPlayerPhysics(ground);
      const feet = { x: -3, y: 0, z: 0 };
      play(physics, feet, { x: 6, z: 0 }, 8, jump);
      assert.ok(climbs ? feet.x > 10 : feet.x < 1.5, `${degrees} degrees, jump ${jump}: reached x = ${feet.x}`);
      assert.ok(feet.y >= ground(feet.x).height - 1e-9, 'sank into the ground');
    }
  }
});

test('walking along a wall still works', () => {
  const physics = createPlayerPhysics(makeHill(60));
  const feet = { x: -1, y: 0, z: 0 };
  play(physics, feet, { x: 4, z: 4 }, 3);
  assert.ok(feet.x < 0.1 && feet.z > 10, `ended at ${feet.x}, ${feet.z}`);
});

test('dropping onto a steep slope slides the player down to its foot, even against the keys', () => {
  const physics = createPlayerPhysics(makeHill(55));
  const feet = { x: 20, y: 40, z: 0 };
  play(physics, feet, { x: 6, z: 0 }, 2);
  assert.ok(physics.isOnGround() && physics.velocity.x < -1, `speed ${physics.velocity.x}`);
  play(physics, feet, STILL, 12);
  assert.ok(feet.x <= 0 && feet.y === 0);
  assert.ok(Math.abs(physics.velocity.x) < 0.01, 'stops on level ground');
});

test('the player waits while the land is loading', () => {
  const feet = { x: 0, y: 5, z: 0 };
  play(createPlayerPhysics(() => null), feet, { x: 6, z: 0 }, 1);
  assert.deepEqual(feet, { x: 0, y: 5, z: 0 });
});

test('each region can have its own haze, blended at its edge', () => {
  const region = { name: 'delta', x: 0, z: 0, radius: 1000, blend: 1000, color: [0, 100, 200], near: 500 };
  const fog = { ...FOG, regions: [region] };
  assert.deepEqual(mixFog(900, 0, fog), { color: region.color, near: 500 });
  assert.deepEqual(mixFog(2000, 0, fog), FOG.base);
  const [red] = mixFog(1500, 0, fog).color;
  assert.ok(Math.abs(red - FOG.base.color[0] / 2) < 1);
  const [valley] = FOG.regions;
  for (const [x, z] of [[0, 0], [3900, 400], [1700, 20000], [-3000, -10000]]) assert.deepEqual(mixFog(x, z).color, valley.color, `blue at ${x}, ${z}`);
  for (const [x, z] of [[-10750, 2300], [11000, 3000], [-10650, -2250]]) assert.deepEqual(mixFog(x, z), FOG.base, `brown at ${x}, ${z}`);
});

test('nobody walks through a trunk, but everybody gets around it', () => {
  const trunk = { x: 0, z: 0.05, radius: 0.4, top: 9 };
  const physics = createPlayerPhysics(() => ({ height: 0, slopeX: 0, slopeZ: 0 }), () => [trunk]);
  const feet = { x: -4, y: 0, z: 0 };
  let closest = Infinity;
  for (let i = 0; i < 400; i++) {
    physics.update(feet, { x: 2.5, z: 0 }, false, 1 / 60);
    closest = Math.min(closest, Math.hypot(feet.x - trunk.x, feet.z - trunk.z));
  }
  assert.ok(closest > trunk.radius + PHYSICS.body - 1e-6, `came as close as ${closest} m`);
  assert.ok(feet.x > 1, `got stuck at ${feet.x}`);
});

test('light changes softly through the day, and there is always some', () => {
  let last = lightAt(0);
  for (let hour = 0.05; hour <= 24; hour += 0.05) {
    const now = lightAt(hour);
    assert.ok(now.aroundStrength > 0.7 && now.place[1] >= 0);
    assert.ok(Math.abs(now.sunStrength - last.sunStrength) < 0.3, `jumps at ${hour}`);
    now.sky.forEach((channel, i) => assert.ok(Math.abs(channel - last.sky[i]) < 12, `the sky jumps at ${hour}`));
    last = now;
  }
  assert.ok(lightAt(12).day === 1 && lightAt(0).night === 1 && lightAt(8).place[0] > 0 && lightAt(16).place[0] < 0, 'the sun goes from east to west');
});

test('sounds have no clicks, never clip, and loops close', () => {
  for (const name of STEP_NAMES) {
    const sound = makeSound('step', name, 2);
    assert.ok(sound.every((value) => Math.abs(value) <= 0.95) && Math.abs(sound[0]) < 0.02 && Math.abs(sound[sound.length - 1]) < 0.01, name);
  }
  for (const name of LOOP_NAMES) {
    const sound = makeSound('loop', name, 1);
    assert.ok(sound.length > SAMPLE_RATE * 7 && sound.every((value) => Math.abs(value) < 1), name);
    const steps = sound.map((value, i) => Math.abs(value - sound[(i + 1) % sound.length]));
    const largest = steps.subarray(0, -1).reduce((most, step) => Math.max(most, step), 0);
    assert.ok(steps[steps.length - 1] <= largest, `${name} clicks where it starts over`);
  }
});

test('holding the jump key hops again and again, with a rest on the ground in between', () => {
  const physics = createPlayerPhysics(makeHill(0));
  const feet = { x: -50, y: 0, z: 0 };
  play(physics, feet, STILL, 0.5);
  /** Seconds spent on the ground between jumps. @type {number[]} */
  const rests = [];
  let ground = -Infinity;
  for (let i = 0; i < 60 * 5; i++) {
    const wasOnGround = physics.isOnGround();
    physics.update(feet, STILL, true, 1 / 60);
    if (!wasOnGround && physics.isOnGround()) ground = i;
    if (wasOnGround && !physics.isOnGround() && ground > 0) rests.push((i - ground) / 60);
  }
  assert.ok(rests.length >= 5, `only ${rests.length} jumps in 5 seconds`);
  for (const rest of rests) assert.ok(rest >= PHYSICS.jumpRest - 0.001 && rest < PHYSICS.jumpRest + 0.05, `rested ${rest} s`);
});
