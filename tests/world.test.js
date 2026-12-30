// World tests: origin moves, physics, detail switching and picture size. Run with: npm test
import RAPIER from '@dimforge/rapier3d-compat';
import assert from 'node:assert/strict';
import test from 'node:test';
import { CHUNK, DETAIL_LEVELS, DETAIL_MARGIN } from '../script/config.js';
import { pickDetail } from '../script/chunkManager.js';
import { fitPixels } from '../script/renderer.js';
import { createWorldOrigin } from '../script/worldOrigin.js';

test('crossing a chunk edge re-centres the world and keeps true positions', () => {
  const origin = createWorldOrigin();
  const player = { position: { x: 0, z: 0 } };
  const prop = { position: { x: 300, z: -20 } };
  origin.trackObject(player);
  const stopTracking = origin.trackObject(prop);

  player.position.x = CHUNK.size / 2 + CHUNK.swapMargin - 1;
  origin.follow(player.position);
  assert.equal(origin.chunkX, 0, 'waits for the margin');

  player.position.x += 2;
  const before = origin.toWorld(player.position);
  origin.follow(player.position);
  assert.equal(origin.chunkX, 1);
  assert.deepEqual(origin.toWorld(player.position), before);
  assert.ok(Math.abs(player.position.x) <= CHUNK.size / 2);
  assert.equal(prop.position.x, 300 - CHUNK.size);

  stopTracking();
  origin.moveTo(0, 0);
  assert.equal(prop.position.x, 300 - CHUNK.size, 'untracked objects are left alone');
});

test('Rapier bodies move with the world', async () => {
  await RAPIER.init();
  const physics = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const origin = createWorldOrigin();
  origin.trackPhysics(physics);
  const moving = physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(100, 5, 0).setLinvel(2, 0, 0));
  const lift = physics.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(10, 0, 0));
  const wall = physics.createCollider(RAPIER.ColliderDesc.cuboid(1, 1, 1).setTranslation(50, 0, 0));
  physics.step();
  lift.setNextKinematicTranslation({ x: 11, y: 0, z: 0 });
  origin.moveTo(1, 0);
  assert.ok(Math.abs(moving.translation().x - (100 - CHUNK.size)) < 0.1);
  assert.equal(moving.linvel().x, 2);
  assert.equal(wall.translation().x, 50 - CHUNK.size);
  physics.step();
  assert.ok(Math.abs(lift.translation().x - (11 - CHUNK.size)) < 1e-3);
});

test('detail drops only after an extra margin', () => {
  const edge = DETAIL_LEVELS[0].maxDistance;
  assert.equal(pickDetail(0, -1), 0);
  assert.equal(pickDetail(edge + 1, 0), 0);
  assert.equal(pickDetail(edge + DETAIL_MARGIN + 1, 0), 1);
  assert.equal(pickDetail(edge - 1, 1), 0);
});

test('the picture is the biggest one with even pixels that fits the window', () => {
  /** @type {[number, number, number, number][]} window width and height, then the size of a game pixel */
  const windows = [
    [1280, 720, 4, 3], [2560, 1440, 8, 6], [3840, 2160, 12, 9], // filled exactly
    [1920, 1080, 5, 4], [846, 887, 2, 2], [320, 240, 1, 1], [160, 240, 0.5, 0.5],
  ];
  for (const [width, height, wide, high] of windows) assert.deepEqual(fitPixels(width, height), { wide, high }, `${width} x ${height}`);
});
