// Pick detail: chooses a detail level from the player's distance. Used by ground tiles and shape parts.
import { DETAIL_LEVELS, DETAIL_MARGIN } from '../config.js';

/**
 * Finer detail switches in at once; coarser detail waits for an extra margin, to stop flickering.
 * @param {number} distance @param {number} current -1 when nothing is chosen yet
 */
export function pickDetail(distance, current) {
  const ideal = DETAIL_LEVELS.findIndex((level) => distance <= level.maxDistance);
  if (current >= 0 && ideal > current && distance <= DETAIL_LEVELS[current].maxDistance + DETAIL_MARGIN) return current;
  return ideal;
}
