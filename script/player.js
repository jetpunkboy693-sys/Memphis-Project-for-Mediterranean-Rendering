// Player: input and movement. Fly around, walk on the ground, or switch physics on (see playerPhysics.js).
import * as THREE from 'three';
import { CHUNK, PHYSICS } from './config.js';
import { createPlayerPhysics, pushOut } from './playerPhysics.js';
import { clamp, lerp } from './shorthands.js';

// Metres, and metres per second. The player is a person of about 2 m, so the land feels as big as it is.
export const EYE_HEIGHT = 1.85;
const WALK_SPEED = 2.5;
const RUN_SPEED = 7.5;
const FLY_SPEED = 200;
const FAST_FLY_SPEED = 800;
const CLIMB_EFFORT = 0.9; // how much steep ground slows you down: a slope of 45 degrees leaves 40%
const SLOWEST_CLIMB = 0.12; // share of the speed that is always left, so nobody gets stuck
const LOOK_SPEED = 0.0022;

/**
 * @param {HTMLElement} canvas
 * @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {(x: number, z: number, feet: number) => import('./playerPhysics.js').Ground & { grass?: number, isStreet?: boolean } | null} getLand local position in, and the height of the feet; null while that land is loading
 * @param {(x: number, z: number) => number | null} getWater height of the water there
 * @param {(x: number, z: number) => import('./playerPhysics.js').Solid[]} getSolids trunks there
 */
export function createPlayer(canvas, origin, getLand, getWater, getSolids) {
  /** What carries the player: land, or deep water, in which they float. @param {number} x @param {number} z @param {number} feet */
  function getGround(x, z, feet) {
    const land = getLand(x, z, feet);
    const float = (getWater(x, z) ?? -Infinity) - PHYSICS.swimAt;
    return land && land.height < float ? { height: float, slopeX: 0, slopeZ: 0 } : land;
  }

  const keys = new Set();
  const physics = createPlayerPhysics(getGround, getSolids);
  /** isBusy: somebody plays at a machine, and the keys belong to that. position is where the eyes are. pace: metres per second that the player moves over the ground. velocity and isOnGround only count while physics is on. */
  const player = { position: new THREE.Vector3(), yaw: 0, pitch: -0.12, walking: false, physics: false, velocity: physics.velocity, isOnGround: physics.isOnGround, update, goTo, setPhysics, getUnder, pace: 0, isBusy: false };
  origin.trackObject(player);

  // --- Input ---
  addEventListener('keydown', (event) => {
    if (player.isBusy) return;
    if (event.code === 'KeyF' && !event.repeat && !player.physics) player.walking = !player.walking;
    if (event.code === 'KeyP' && !event.repeat) setPhysics(!player.physics);
    if (event.code === 'Space') event.preventDefault(); // or it would press the last button clicked
    keys.add(event.code);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear()); // otherwise keys stick after alt-tab
  canvas.addEventListener('click', () => canvas.requestPointerLock());
  addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== canvas || player.isBusy) return;
    player.yaw -= event.movementX * LOOK_SPEED;
    player.pitch = clamp(player.pitch - event.movementY * LOOK_SPEED, -1.5, 1.5);
  });

  const axis = (/** @type {string} */ plus, /** @type {string} */ minus) => Number(keys.has(plus)) - Number(keys.has(minus));
  const step = new THREE.Vector3();
  const look = new THREE.Euler(0, 0, 0, 'YXZ');

  /** Switches gravity, jumping and steep slopes on or off. @param {boolean} on */
  function setPhysics(on) {
    player.physics = on;
    physics.reset();
  }

  /** What is under the player. depth: metres of water over the ground, below 0 on dry land. */
  function getUnder() {
    const { x, z } = player.position;
    const feet = player.position.y - EYE_HEIGHT;
    const land = getLand(x, z, feet);
    if (!land) return null;
    return { isStreet: land.isStreet ?? false, grass: land.grass ?? 0, depth: (getWater(x, z) ?? -Infinity) - land.height, above: feet - land.height, feet };
  }

  /** Share of the walking speed that is left when going uphill. @param {number} climb metres up per metre ahead */
  const slowUphill = (climb) => Math.max(SLOWEST_CLIMB, Math.exp(-CLIMB_EFFORT * Math.max(0, climb)));

  /** @param {number} seconds since the last frame */
  function update(seconds) {
    if (player.isBusy) keys.clear();
    const isFast = keys.has('ShiftLeft');
    const onFoot = player.walking || player.physics;
    let speed = onFoot ? (isFast ? RUN_SPEED : WALK_SPEED) : isFast ? FAST_FLY_SPEED : FLY_SPEED;
    step.set(axis('KeyD', 'KeyA'), 0, axis('KeyS', 'KeyW'));
    if (onFoot) step.applyAxisAngle(THREE.Object3D.DEFAULT_UP, player.yaw);
    else step.applyEuler(look.set(player.pitch, player.yaw, 0)).add({ x: 0, y: axis('KeyE', 'KeyQ'), z: 0 });
    if (step.lengthSq() > 1) step.normalize();
    if (onFoot) speed *= lerp(1, PHYSICS.wading, clamp((getUnder()?.depth ?? 0) / PHYSICS.swimAt, 0, 1));
    player.pace = step.lengthSq() ? speed : 0;
    if (player.physics) {
      const under = getGround(player.position.x, player.position.z, player.position.y - EYE_HEIGHT);
      if (under && physics.isOnGround()) speed *= slowUphill(step.x * under.slopeX + step.z * under.slopeZ);
      player.position.y -= EYE_HEIGHT;
      physics.update(player.position, step.multiplyScalar(speed), keys.has('Space'), seconds);
      player.position.y += EYE_HEIGHT;
      return;
    }
    if (player.walking && step.lengthSq()) {
      const { x, y, z } = player.position;
      const here = getGround(x, z, y - EYE_HEIGHT);
      const ahead = getGround(x + step.x, z + step.z, y - EYE_HEIGHT);
      if (here && ahead) speed *= slowUphill(ahead.height - here.height);
    }
    player.position.addScaledVector(step, speed * seconds);
    if (player.walking) {
      player.position.y -= EYE_HEIGHT;
      pushOut(player.position, getSolids(player.position.x, player.position.z));
      player.position.y += EYE_HEIGHT;
    }

    const ground = getGround(player.position.x, player.position.z, player.position.y - EYE_HEIGHT);
    if (!ground) return; // that chunk is still loading
    const floor = ground.height + EYE_HEIGHT;
    if (player.walking) player.position.y = lerp(player.position.y, floor, 1 - Math.exp(-14 * seconds));
    player.position.y = Math.max(player.position.y, floor);
  }

  /** Jumps to any place in the world. @param {import('./config.js').Place} place */
  function goTo({ x, z, y, yaw, pitch }) {
    const [chunkX, chunkZ] = [Math.round(x / CHUNK.size), Math.round(z / CHUNK.size)];
    origin.moveTo(chunkX, chunkZ);
    player.position.set(x - chunkX * CHUNK.size, y, z - chunkZ * CHUNK.size);
    Object.assign(player, { yaw, pitch });
    physics.reset();
  }
  return player;
}
