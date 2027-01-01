// Surroundings: what is around the player, for everything that is not drawn: which sounds there are, and how cool the river makes the air.
import { windTime } from './renderer.js';
import { clamp, lerp } from './shorthands.js';

const LOOK_EVERY = 0.4; // seconds between two looks around
const RINGS = [0, 12, 30, 60, 110]; // metres
const HEARD_FROM = 160; // metres up in the air, where only the wind is left

/** @param {ReturnType<typeof import('./player.js').createPlayer>} player
 * @param {ReturnType<typeof import('./chunkManager.js').createChunkManager>} chunkManager */
export function createSurroundings(player, chunkManager) {
  let wait = 0;
  /** What the last look around found, each from 0 to 1. */
  const found = { water: 0, grass: 0, sand: 0 };
  /** The same, but changing slowly. */
  const now = { ...found };

  function lookAround() {
    const { x, z } = player.position;
    let water = 0;
    let [grass, seen] = [0, 0];
    for (const ring of RINGS) for (let side = 0; side < (ring ? 6 : 1); side++) {
      const angle = (side / 6) * Math.PI * 2 + ring;
      const [atX, atZ] = [x + Math.cos(angle) * ring, z + Math.sin(angle) * ring];
      const land = chunkManager.getGround(atX, atZ);
      if (!land) continue;
      if ((chunkManager.getWater(atX, atZ) ?? -Infinity) > land.height) water = Math.max(water, 1 - ring / 150);
      grass += land.grass;
      seen++;
    }
    const height = Math.max(0, player.position.y - (chunkManager.getGround(x, z)?.height ?? 0));
    const near = clamp(1 - height / HEARD_FROM, 0, 1) ** 2;
    found.water = water * near;
    found.grass = (seen ? grass / seen : 0) * near;
    found.sand = seen ? clamp(1 - (grass / seen) * 4, 0, 1) * near * (1 - water) : 0;
  }

  return {
    /** @param {number} seconds since the last frame */
    update(seconds) {
      wait -= seconds;
      if (wait <= 0) {
        wait = LOOK_EVERY;
        lookAround();
      }
      const ease = 1 - Math.exp(-1.5 * seconds);
      for (const name of /** @type {const} */ (['water', 'grass', 'sand'])) now[name] = lerp(now[name], found[name], ease);

      // About the same gusts that move the grass; see gustAt in renderer.js.
      const time = windTime.value;
      const gust = clamp(0.5 + 0.3 * Math.sin(time * 1.3) * Math.sin(time * 0.17) + 0.2 * Math.sin(time * 0.41 + 2), 0, 1);
      const under = player.getUnder();
      const isOnFoot = player.walking || (player.physics && player.isOnGround());
      const speed = player.physics ? Math.hypot(player.velocity.x, player.velocity.z) : player.pace;
      /** @type {'water' | 'mud' | 'grass' | 'sand' | 'street' | null} */
      const ground = !under || !isOnFoot ? null : under.isStreet ? 'street' : under.depth > 0.04 ? 'water' : under.depth > -0.9 ? 'mud' : under.grass > 0.15 ? 'grass' : 'sand';
      return {
        water: now.water,
        hearing: { wind: 0.1 + 0.9 * gust ** 1.6, leaves: now.grass * gust ** 2, river: now.water ** 2, sand: now.sand * (0.2 + 0.8 * gust ** 2), ground, speed },
      };
    },
  };
}
