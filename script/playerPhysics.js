// Player physics: the second player mode. Gravity, jumping, and ground that is too steep to climb.
// It works with feet, not eyes, and never touches three.js, so tests can run it on made-up ground.
import { PHYSICS } from './config.js';

/** The polygon at a spot. slopeX, slopeZ: metres it climbs per metre east and south.
 * @typedef {{ height: number, slopeX: number, slopeZ: number }} Ground */

/** Something round that nobody can walk through, such as a trunk. top: its height in the world. @typedef {{ x: number, z: number, radius: number, top: number }} RoundSolid */
/** A wall or a piece of furniture: a box in the metres of its city. frame: where the city's middle is, and how it is turned. @typedef {{ frame: { x: number, z: number, turn: number }, box: { x0: number, x1: number, z0: number, z1: number }, bottom: number, top: number }} BoxSolid */
/** @typedef {RoundSolid | BoxSolid} Solid */

/** The nearest way out of a box for a spot, or null when it is far enough away: which direction, and how many metres. @param {BoxSolid} solid @param {number} x @param {number} z */
function leaveBox({ frame, box: { x0, x1, z0, z1 } }, x, z) {
  const [c, s, offX, offZ] = [Math.cos(frame.turn), Math.sin(frame.turn), x - frame.x, z - frame.z];
  const [ownX, ownZ] = [c * offX - s * offZ, s * offX + c * offZ];
  const [nearX, nearZ] = [Math.max(x0, Math.min(x1, ownX)), Math.max(z0, Math.min(z1, ownZ))];
  let [outX, outZ] = [ownX - nearX, ownZ - nearZ];
  let away = Math.hypot(outX, outZ);
  if (away >= PHYSICS.body) return null;
  if (away < 1e-6) {
    // Inside it: out through the nearest side.
    const ways = [[x0 - ownX, -1, 0], [ownX - x1, 1, 0], [z0 - ownZ, 0, -1], [ownZ - z1, 0, 1]].sort((a, b) => b[0] - a[0]);
    [away, outX, outZ] = ways[0];
  } else [outX, outZ] = [outX / away, outZ / away];
  return { x: c * outX + s * outZ, z: -s * outX + c * outZ, metres: PHYSICS.body - away };
}

/** Moves the feet out of anything solid, and takes away the speed towards it, so the player slides around it.
 * @param {{ x: number, y: number, z: number }} feet changed in place @param {Solid[]} solids @param {{ x: number, z: number }} [velocity] changed too */
export function pushOut(feet, solids, velocity) {
  for (const solid of solids) {
    if (feet.y > solid.top) continue;
    let [offX, offZ, metres] = [0, 0, 0];
    if ('box' in solid) {
      if (feet.y + PHYSICS.tall < solid.bottom || feet.y + PHYSICS.stepUp > solid.top) continue; // over the head, or low enough to step on
      const way = leaveBox(solid, feet.x, feet.z);
      if (!way) continue;
      [offX, offZ, metres] = [way.x, way.z, way.metres];
    } else {
      const room = solid.radius + PHYSICS.body;
      [offX, offZ] = [feet.x - solid.x, feet.z - solid.z];
      let away = Math.hypot(offX, offZ);
      if (away >= room) continue;
      if (away < 1e-6) [offX, offZ, away] = [1, 0, 1]; // right in the middle: any way out will do
      [offX, offZ, metres] = [offX / away, offZ / away, room - Math.hypot(feet.x - solid.x, feet.z - solid.z)];
    }
    feet.x += offX * metres;
    feet.z += offZ * metres;
    const inwards = velocity ? velocity.x * offX + velocity.z * offZ : 0;
    if (velocity && inwards < 0) {
      velocity.x -= offX * inwards;
      velocity.z -= offZ * inwards;
    }
  }
}

const TOO_STEEP = Math.tan((PHYSICS.steepestWalk * Math.PI) / 180);

/** Is this polygon steeper than a person can climb? @param {Ground} ground */
export const isTooSteep = ({ slopeX, slopeZ }) => Math.hypot(slopeX, slopeZ) > TOO_STEEP;

/** @param {(x: number, z: number, feet: number) => Ground | null} getGround local position in, and the height of the feet; null while that land is loading
 * @param {(x: number, z: number) => Solid[]} [getSolids] what stands in the way there */
export function createPlayerPhysics(getGround, getSolids = () => []) {
  const velocity = { x: 0, y: 0, z: 0 };
  let onGround = false;
  let rest = 0; // seconds until the next jump is allowed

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
    if (!jump || rest > 0) return;
    // Running uphill already lifts the player, so a jump adds to that.
    velocity.y = PHYSICS.jumpSpeed + Math.max(0, velocity.x * slopeX + velocity.z * slopeZ);
    onGround = false;
  }

  /** @param {{ x: number, y: number, z: number }} feet @param {{ x: number, z: number }} wish @param {boolean} jump @param {number} seconds @param {Solid[]} solids */
  function step(feet, wish, jump, seconds, solids) {
    const here = getGround(feet.x, feet.z, feet.y);
    if (!here) return; // wait for the land, or the player would fall through it
    rest -= seconds;
    if (onGround) pushOnGround(here, wish, jump, seconds);
    else {
      velocity.y = Math.max(velocity.y - PHYSICS.gravity * seconds, -PHYSICS.fastestFall);
      const steer = 1 - Math.exp(-PHYSICS.airControl * seconds);
      velocity.x += (wish.x - velocity.x) * steer;
      velocity.z += (wish.z - velocity.z) * steer;
      feet.y += velocity.y * seconds;
    }

    // --- Sideways. A steep polygon that rises in front is a wall: only movement along it is left ---
    let next = getGround(feet.x + velocity.x * seconds, feet.z + velocity.z * seconds, feet.y);
    for (let attempt = 0; next && isTooSteep(next) && next.height > feet.y + 0.001; attempt++) {
      const steepness = Math.hypot(next.slopeX, next.slopeZ);
      const [upX, upZ] = [next.slopeX / steepness, next.slopeZ / steepness];
      const climbing = velocity.x * upX + velocity.z * upZ;
      if (climbing <= 1e-9) break;
      const isCorner = attempt === 2; // walls on several sides
      velocity.x = isCorner ? 0 : velocity.x - upX * climbing;
      velocity.z = isCorner ? 0 : velocity.z - upZ * climbing;
      next = getGround(feet.x + velocity.x * seconds, feet.z + velocity.z * seconds, feet.y);
      if (isCorner) break;
    }
    if (!next) {
      velocity.x = velocity.z = 0;
      next = here;
    }
    feet.x += velocity.x * seconds;
    feet.z += velocity.z * seconds;
    pushOut(feet, solids, velocity);
    next = getGround(feet.x, feet.z, feet.y) ?? next;

    // --- Up and down: stay on the ground, step off an edge, or land ---
    if (onGround && feet.y - next.height > PHYSICS.stepDown) {
      onGround = false;
      velocity.y = 0;
    }
    const wasBelow = feet.y <= next.height;
    if (onGround || wasBelow) feet.y = next.height;
    if (onGround || (wasBelow && velocity.y <= 0)) { // on the way up, a jump goes on
      if (!onGround) rest = PHYSICS.jumpRest;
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
      const solids = getSolids(feet.x, feet.z); // nobody gets further than their reach in one frame
      const steps = Math.ceil(seconds / PHYSICS.step); // small steps, so a slow computer gets the same jump
      for (let i = 0; i < steps; i++) step(feet, wish, jump, seconds / steps, solids);
    },
  };
}
