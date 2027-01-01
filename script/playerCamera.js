// Player camera: sees through the player's eyes, or from behind them. C switches while physics is on.
import * as THREE from 'three';
import { PLAYER_LOOK, PLAYER_VIEW } from './config.js';
import { EYE_HEIGHT } from './player.js';
import { createPerson, readModel } from './playerModel.js';

/**
 * @param {THREE.Scene} scene @param {THREE.PerspectiveCamera} camera
 * @param {ReturnType<typeof import('./player.js').createPlayer>} player
 * @param {(x: number, z: number, feet: number) => import('./playerPhysics.js').Ground | null} getGround local position in
 * @param {(place: THREE.Vector3, room: number) => boolean} isBlocked is there a wall?
 * @param {ArrayBuffer} modelFile
 */
export function createPlayerCamera(scene, camera, player, getGround, isBlocked, modelFile) {
  const { distance, rise, clearance } = PLAYER_VIEW;
  camera.rotation.order = 'YXZ';
  let isBehind = false;

  // --- The player's body ---
  const model = readModel(modelFile);
  const person = createPerson(model, PLAYER_LOOK);
  const body = person.mesh;
  scene.add(body); // it is placed next to the player every frame, so it needs no origin tracking

  addEventListener('keydown', (event) => {
    if (event.code === 'KeyC' && !event.repeat && player.physics) isBehind = !isBehind;
    if (event.code === 'KeyC') body.rotation.y = player.yaw;
  });

  const back = new THREE.Vector3();
  const spot = new THREE.Vector3();

  return {
    model,
    person,
    /** Shapes that cast the player's shadow. */
    getCasters: () => (player.physics ? person.getCasters() : []),

    /** Is the camera behind the player now? */
    isBehind: () => isBehind,

    /** Call this after the player moved and the world was re-centred. @param {number} seconds since the last frame */
    update(seconds) {
      if (!player.physics) isBehind = false;
      camera.rotation.set(player.pitch, player.yaw, 0);
      camera.position.copy(player.position);
      body.position.copy(player.position);
      body.position.y -= EYE_HEIGHT;
      body.visible = isBehind;
      if (!player.physics) return;
      person.update(player.velocity, player.isOnGround(), seconds); // in first person too: the shadow shows it
      if (!isBehind) return;

      // Move back step by step, and stop before a hill gets in between.
      back.set(0, 0, 1).applyEuler(camera.rotation);
      camera.position.y += rise;
      for (let gone = 0; gone < distance; gone += 0.25) {
        spot.copy(camera.position).addScaledVector(back, 0.25);
        if (isBlocked(spot, 0.15)) break;
        const ground = getGround(spot.x, spot.z, spot.y);
        if (ground && spot.y < ground.height + clearance) {
          // Looking up from the ground: slide along it instead of stopping, unless it is a wall.
          if (ground.height + clearance - spot.y > 0.5) break;
          spot.y = ground.height + clearance;
        }
        camera.position.copy(spot);
      }
    },
  };
}
