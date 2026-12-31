// Player physics: the second player mode. Gravity, jumping, and ground that is too steep to climb.
// It works with feet, not eyes, and never touches three.js, so tests can run it on made-up ground.
import { PHYSICS } from './config.js';

/** The polygon at a spot. slopeX, slopeZ: metres it climbs per metre east and south.
 * @typedef {{ height: number, slopeX: number, slopeZ: number }} Ground */

const TOO_STEEP = Math.tan((PHYSICS.steepestWalk * Math.PI) / 180);

/** Is this polygon steeper than a person can climb? @param {Ground} ground */
export const isTooSteep = ({ slopeX, slopeZ }) => Math.hypot(slopeX, slopeZ) > TOO_STEEP;

/** @param {(x: number, z: number) => Ground | null} getGround local position in; null while that land is loading */
export function createPlayerPhysics(getGround) {
  const velocity = { x: 0, y: 0, z: 0 };
  let onGround = false;

  /** Speed while the feet are on a polygon. @param {Ground} ground @param {{ x: number, z: number }} wish @param {boolean} jump @param {number} seconds */
  function pushOnGround(ground, wish, jump, seconds) {
    const { slopeX, slopeZ } = ground;
    if (isTooSteep(ground)) {
      // Slide: gravity pulls down the slope, the rock rubs against it, and walking does not help.
      const stretch = 1 + slopeX ** 2 + slopeZ ** 2;
      velocity.x -= (PHYSICS.gravity * slopeX * seconds) / stretch;
      velocity.z -= (PHYSICS.gravity * slopeZ * seconds) / stretch;
      const speed = Math.hypot(velocity.x, velocity.z, velocity.x * slopeX + velocity.z * slopeZ);
      const rubbed = Math.min(speed - (PHYSICS.gravity * PHYSICS.slideFriction * seconds) / Math.sqrt(stretch), PHYSICS.fastestSlide);
      const share = speed ? Math.max(0, rubbed) / speed : 0;
      velocity.x *= share;
      velocity.z *= share;
      return;
    }
    const grip = 1 - Math.exp(-PHYSICS.grip * seconds);
    velocity.x += (wish.x - velocity.x) * grip;
    velocity.z += (wish.z - velocity.z) * grip;
    if (!jump) return;
    // Running uphill already lifts the player, so a jump adds to that.
    velocity.y = PHYSICS.jumpSpeed + Math.max(0, velocity.x * slopeX + velocity.z * slopeZ);
    onGround = false;
  }

  /** @param {{ x: number, y: number, z: number }} feet @param {{ x: number, z: number }} wish @param {boolean} jump @param {number} seconds */
  function step(feet, wish, jump, seconds) {
    const here = getGround(feet.x, feet.z);
    if (!here) return; // wait for the land, or the player would fall through it
    if (onGround) pushOnGround(here, wish, jump, seconds);
    else {
      velocity.y = Math.max(velocity.y - PHYSICS.gravity * seconds, -PHYSICS.fastestFall);
      const steer = 1 - Math.exp(-PHYSICS.airControl * seconds);
      velocity.x += (wish.x - velocity.x) * steer;
      velocity.z += (wish.z - velocity.z) * steer;
      feet.y += velocity.y * seconds;
    }

    // --- Sideways. A steep polygon that rises in front is a wall: only movement along it is left ---
    let next = getGround(feet.x + velocity.x * seconds, feet.z + velocity.z * seconds);
    for (let attempt = 0; next && isTooSteep(next) && next.height > feet.y + 0.001; attempt++) {
      const steepness = Math.hypot(next.slopeX, next.slopeZ);
      const [upX, upZ] = [next.slopeX / steepness, next.slopeZ / steepness];
      const climbing = velocity.x * upX + velocity.z * upZ;
      if (climbing <= 1e-9) break;
      const isCorner = attempt === 2; // walls on several sides
      velocity.x = isCorner ? 0 : velocity.x - upX * climbing;
      velocity.z = isCorner ? 0 : velocity.z - upZ * climbing;
      next = getGround(feet.x + velocity.x * seconds, feet.z + velocity.z * seconds);
      if (isCorner) break;
    }
    if (!next) {
      velocity.x = velocity.z = 0;
      next = here;
    }
    feet.x += velocity.x * seconds;
    feet.z += velocity.z * seconds;

    // --- Up and down: stay on the ground, step off an edge, or land ---
    if (onGround && feet.y - next.height > PHYSICS.stepDown) {
      onGround = false;
      velocity.y = 0;
    }
    const wasBelow = feet.y <= next.height;
    if (onGround || wasBelow) feet.y = next.height;
    if (onGround || (wasBelow && velocity.y <= 0)) { // on the way up, a jump goes on
      velocity.y = 0;
      onGround = true;
    }
  }

  return {
    velocity,
    isOnGround: () => onGround,

    /** Starts from standing still in the air. */
    reset() {
      Object.assign(velocity, { x: 0, y: 0, z: 0 });
      onGround = false;
    },

    /** Moves the feet. @param {{ x: number, y: number, z: number }} feet changed in place
     * @param {{ x: number, z: number }} wish the speed the player asks for @param {boolean} jump @param {number} seconds */
    update(feet, wish, jump, seconds) {
      const steps = Math.ceil(seconds / PHYSICS.step); // small steps, so a slow computer gets the same jump
      for (let i = 0; i < steps; i++) step(feet, wish, jump, seconds / steps);
    },
  };
}
