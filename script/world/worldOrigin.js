// World origin: keeps the player near (0 0 0) by moving the world instead.
// The origin always sits at the centre of a chunk. ANYTHING placed in the world must be registered here.
import { CHUNK } from '../config.js';

/** @typedef {(shiftX: number, shiftZ: number) => void} ShiftHandler  subtract the shift from your position */

export function createWorldOrigin() {
  /** @type {Set<ShiftHandler>} */
  const handlers = new Set();

  const origin = {
    chunkX: 0,
    chunkZ: 0,

    /** Call `handler` on every origin move. Returns a function that stops it. @param {ShiftHandler} handler */
    register(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },

    /** Any object with a position: props, NPCs, lights, sounds, the camera.
     * @param {{ position: { x: number, z: number } }} object */
    trackObject(object) {
      return origin.register((shiftX, shiftZ) => {
        object.position.x -= shiftX;
        object.position.z -= shiftZ;
      });
    },

    /** A whole Rapier physics world. @param {import('@dimforge/rapier3d-compat').World} physics */
    trackPhysics(physics) {
      return origin.register((shiftX, shiftZ) => {
        const move = (/** @type {{ x: number, y: number, z: number }} */ spot) => ({ x: spot.x - shiftX, y: spot.y, z: spot.z - shiftZ });
        physics.forEachRigidBody((body) => {
          const target = body.isKinematic() ? body.nextTranslation() : null;
          body.setTranslation(move(body.translation()), false); // false: sleeping bodies stay asleep
          if (target) body.setNextKinematicTranslation(move(target));
        });
        physics.forEachCollider((collider) => {
          if (!collider.parent()) collider.setTranslation(move(collider.translation()));
        });
      });
    },

    /** @param {number} chunkX @param {number} chunkZ */
    moveTo(chunkX, chunkZ) {
      const shiftX = (chunkX - origin.chunkX) * CHUNK.size;
      const shiftZ = (chunkZ - origin.chunkZ) * CHUNK.size;
      if (!shiftX && !shiftZ) return;
      origin.chunkX = chunkX;
      origin.chunkZ = chunkZ;
      handlers.forEach((handler) => handler(shiftX, shiftZ));
    },

    /** Moves the origin once the player has clearly left the centre chunk.
     * @param {{ x: number, z: number }} player local position */
    follow(player) {
      const limit = CHUNK.size / 2 + CHUNK.swapMargin;
      if (Math.abs(player.x) <= limit && Math.abs(player.z) <= limit) return;
      origin.moveTo(
        origin.chunkX + Math.round(player.x / CHUNK.size),
        origin.chunkZ + Math.round(player.z / CHUNK.size),
      );
    },

    /** Local position to true world position. @param {{ x: number, z: number }} local */
    toWorld: (local) => ({
      x: origin.chunkX * CHUNK.size + local.x,
      z: origin.chunkZ * CHUNK.size + local.z,
    }),
  };
  return origin;
}
