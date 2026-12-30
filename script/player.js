// Player: a free camera for now. Fly around, or walk on the ground.
import * as THREE from 'three';
import { CHUNK } from './config.js';
import { clamp, lerp } from './shorthands.js';

// Metres, and metres per second. The player is a person of about 2 m, so the land feels as big as it is.
const EYE_HEIGHT = 1.85;
const WALK_SPEED = 2.5;
const RUN_SPEED = 6;
const FLY_SPEED = 200;
const FAST_FLY_SPEED = 800;
const CLIMB_EFFORT = 0.9; // how much steep ground slows you down: a slope of 45 degrees leaves 40%
const SLOWEST_CLIMB = 0.12; // share of the speed that is always left, so nobody gets stuck
const LOOK_SPEED = 0.0022;

/**
 * @param {THREE.PerspectiveCamera} camera @param {HTMLElement} canvas
 * @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {(x: number, z: number) => number | null} getGroundHeight local position in, height out
 */
export function createPlayer(camera, canvas, origin, getGroundHeight) {
  const keys = new Set();
  const player = { position: camera.position, yaw: 0, pitch: -0.12, walking: false, update, goTo };
  camera.rotation.order = 'YXZ';
  origin.trackObject(camera);

  // --- Input ---
  addEventListener('keydown', (event) => {
    if (event.code === 'KeyF' && !event.repeat) player.walking = !player.walking;
    keys.add(event.code);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear()); // otherwise keys stick after alt-tab
  canvas.addEventListener('click', () => canvas.requestPointerLock());
  addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== canvas) return;
    player.yaw -= event.movementX * LOOK_SPEED;
    player.pitch = clamp(player.pitch - event.movementY * LOOK_SPEED, -1.5, 1.5);
  });

  const axis = (/** @type {string} */ plus, /** @type {string} */ minus) => Number(keys.has(plus)) - Number(keys.has(minus));
  const step = new THREE.Vector3();

  /** @param {number} seconds since the last frame */
  function update(seconds) {
    camera.rotation.set(player.pitch, player.yaw, 0);
    const isFast = keys.has('ShiftLeft');
    let speed = player.walking ? (isFast ? RUN_SPEED : WALK_SPEED) : isFast ? FAST_FLY_SPEED : FLY_SPEED;
    step.set(axis('KeyD', 'KeyA'), 0, axis('KeyS', 'KeyW'));
    if (player.walking) step.applyAxisAngle(THREE.Object3D.DEFAULT_UP, player.yaw);
    else step.applyEuler(camera.rotation).add({ x: 0, y: axis('KeyE', 'KeyQ'), z: 0 });
    if (step.lengthSq() > 1) step.normalize();
    if (player.walking && step.lengthSq()) {
      const { x, z } = camera.position;
      const here = getGroundHeight(x, z);
      const ahead = getGroundHeight(x + step.x, z + step.z);
      if (here !== null && ahead !== null) speed *= Math.max(SLOWEST_CLIMB, Math.exp(-CLIMB_EFFORT * Math.max(0, ahead - here)));
    }
    camera.position.addScaledVector(step, speed * seconds);

    const ground = getGroundHeight(camera.position.x, camera.position.z);
    if (ground === null) return; // that chunk is still loading
    const floor = ground + EYE_HEIGHT;
    if (player.walking) camera.position.y = lerp(camera.position.y, floor, 1 - Math.exp(-14 * seconds));
    camera.position.y = Math.max(camera.position.y, floor);
  }

  /** Jumps to any place in the world. @param {import('./config.js').Place} place */
  function goTo({ x, z, y, yaw, pitch }) {
    const [chunkX, chunkZ] = [Math.round(x / CHUNK.size), Math.round(z / CHUNK.size)];
    origin.moveTo(chunkX, chunkZ);
    camera.position.set(x - chunkX * CHUNK.size, y, z - chunkZ * CHUNK.size);
    Object.assign(player, { yaw, pitch });
  }
  return player;
}
