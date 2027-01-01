// Culling: finds out what nobody can see, so that it is not drawn. Three ideas work together:
// - Somebody in a room sees only that room, and what shows through its windows, doors and stairwells. Through every opening the view gets narrower.
// - The same goes for looking into a house from outside.
// - A house hides what lies right behind it.
// Whenever it is not sure, it says that something can be seen. There is no three.js here. Places are in a city's own metres, or in a house's: turnView goes from one to the other.

/** What lies inside all of these planes may be seen: x, y, z and a distance each. @typedef {number[][]} View */
/** @typedef {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number }} Box */
/** @typedef {{ x: number, y: number, z: number }} Eye */
/** A hole in a wall or ceiling, and the two rooms it joins. OUTSIDE counts as one. isDoor: it can be shut. isPane: it has glass and bars. @typedef {Box & { a: number, b: number, isDoor: boolean, isPane?: boolean }} Portal */
/** Where a house stands, and how it is turned. @typedef {{ x: number, z: number, turn: number }} Stand */

export const OUTSIDE = -1;
/** For the debug panel: with this off, everything is drawn, to check that culling never hides too much. */
export const CULLING = { isOn: true };
const DEEPEST = 5; // openings that somebody can look through at once
const IN_THE_WAY = 0.35; // metres; this close to an opening, its edges say nothing about what can be seen

/** Can any of a box be seen? @param {View} view @param {Box} box */
export const isInView = (view, { x0, x1, y0, y1, z0, z1 }) =>
  view.every(([x, y, z, distance]) => x * (x > 0 ? x1 : x0) + y * (y > 0 ? y1 : y0) + z * (z > 0 ? z1 : z0) + distance >= 0);

/** The view through an opening: what was in view, and also lies inside the four planes from the eye along its edges. @param {View} view @param {Eye} eye @param {Box} opening @returns {View} */
function lookThrough(view, eye, { x0, x1, y0, y1, z0, z1 }) {
  const [wide, high, deep] = [x1 - x0, y1 - y0, z1 - z0];
  const [x, y, z] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  /** Its corners, all the way around. @type {number[][]} */
  let corners;
  if (deep <= wide && deep <= high) {
    if (Math.abs(eye.z - z) < IN_THE_WAY) return view;
    corners = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  } else if (wide <= high) {
    if (Math.abs(eye.x - x) < IN_THE_WAY) return view;
    corners = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
  } else {
    if (Math.abs(eye.y - y) < IN_THE_WAY) return view;
    corners = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  }
  return [...view, ...corners.map((corner, i) => {
    const [a, b] = [corner, corners[(i + 1) % 4]].map(([cx, cy, cz]) => [cx - eye.x, cy - eye.y, cz - eye.z]);
    const plane = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const side = plane[0] * (x - eye.x) + plane[1] * (y - eye.y) + plane[2] * (z - eye.z) < 0 ? -1 : 1;
    const [px, py, pz] = plane.map((value) => value * side);
    return [px, py, pz, -(px * eye.x + py * eye.y + pz * eye.z)];
  })];
}

/** A view in the own metres of a house, or back again in the city's. @param {View} view @param {Stand} stand @param {boolean} [isBack] @returns {View} */
export function turnView(view, { x: atX, z: atZ, turn }, isBack = false) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  if (isBack) return view.map(([x, y, z, distance]) => {
    const [ownX, ownZ] = [c * x + s * z, c * z - s * x];
    return [ownX, y, ownZ, distance - ownX * atX - ownZ * atZ];
  });
  return view.map(([x, y, z, distance]) => [c * x - s * z, y, s * x + c * z, distance + x * atX + z * atZ]);
}

/** Looks around a house, starting in one of its rooms or outside. @param {Portal[]} portals of the house @param {number} start the room the eye is in, or OUTSIDE @param {Eye} eye @param {View} view
 * @param {(door: Portal) => boolean} isShut is this door shut? @returns {{ rooms: Set<number>, outside: View[] }} rooms: those that can be seen. outside: every view that leads out of the house */
export function lookAround(portals, start, eye, view, isShut) {
  /** @type {Set<number>} */
  const rooms = new Set(start === OUTSIDE ? [] : [start]);
  /** @type {View[]} */
  const outside = [];
  /** @param {number} room @param {View} seen @param {Portal | null} from @param {number} depth */
  const visit = (room, seen, from, depth) => {
    for (const portal of portals) {
      if (portal === from || (portal.a !== room && portal.b !== room) || (portal.isDoor && isShut(portal)) || !isInView(seen, portal)) continue;
      const next = portal.a === room ? portal.b : portal.a;
      const through = lookThrough(seen, eye, portal);
      if (next === OUTSIDE) {
        if (start !== OUTSIDE) outside.push(through);
        continue;
      }
      rooms.add(next);
      if (depth < DEEPEST) visit(next, through, portal, depth + 1);
    }
  };
  visit(start, view, null, 1);
  return { rooms, outside };
}

/** Does the line from the eye to a spot pass through a box? @param {Eye} eye @param {number} x @param {number} y @param {number} z @param {Box} box */
function isBehind(eye, x, y, z, box) {
  let [enter, leave] = [0, 1];
  for (const [from, to, low, high] of [[eye.x, x, box.x0, box.x1], [eye.y, y, box.y0, box.y1], [eye.z, z, box.z0, box.z1]]) {
    const way = to - from;
    if (Math.abs(way) < 1e-9) {
      if (from < low || from > high) return false;
      continue;
    }
    const [a, b] = [(low - from) / way, (high - from) / way];
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter < leave;
}

const SLACK = 0.3; // metres; how far the eye may move before this has to be worked out again
const TOO_CLOSE = 5; // metres; from this close, somebody could look right through a house: in at one window and out at another

const MOST = 14; // houses that are asked; the nearest ones hide the most

/** Which things are hidden behind a house? If all corners of a box are behind the same one, all of the box is.
 * @param {Eye} eye @param {Box[]} things in the city's metres @param {{ stand: Stand, box: Box, number: number }[]} houses solid ones, each box in the own metres of its house. It may not hide thing `number`, which is the house itself @returns {boolean[]} */
export function findHidden(eye, things, houses) {
  const walls = houses.flatMap(({ stand, box: { x0, x1, y0, y1, z0, z1 }, number }) => {
    const [offX, offZ] = [eye.x - stand.x, eye.z - stand.z];
    if (Math.abs(offX) + Math.abs(offZ) > 120) return [];
    const [c, s] = [Math.cos(stand.turn), Math.sin(stand.turn)];
    const own = { x: c * offX - s * offZ, y: eye.y, z: s * offX + c * offZ };
    const distance = Math.hypot(Math.max(x0 - own.x, 0, own.x - x1), Math.max(z0 - own.z, 0, own.z - z1));
    return distance < TOO_CLOSE ? [] : [{ number, distance, own, stand, c, s, box: { x0: x0 + SLACK, x1: x1 - SLACK, y0, y1: y1 - SLACK, z0: z0 + SLACK, z1: z1 - SLACK } }];
  }).sort((a, b) => a.distance - b.distance).slice(0, MOST);
  return things.map(({ x0, x1, y0, y1, z0, z1 }, thing) => {
    const nearest = Math.hypot(Math.max(x0 - eye.x, 0, eye.x - x1), Math.max(z0 - eye.z, 0, eye.z - z1));
    for (const { number, distance, own, stand, c, s, box } of walls) {
      if (distance > nearest + 30) break;
      if (number === thing) continue;
      let isHidden = true;
      // The highest corners first: those are the ones that usually show.
      for (const y of [y1 + SLACK, y0]) for (const x of [x0 - SLACK, x1 + SLACK]) for (const z of [z0 - SLACK, z1 + SLACK]) {
        isHidden &&= isBehind(own, c * (x - stand.x) - s * (z - stand.z), y, s * (x - stand.x) + c * (z - stand.z), box);
      }
      if (isHidden) return true;
    }
    return false;
  });
}

// ============================================================================
// WEDGE
// For plants and grass: a wide slice of the land in front of the camera, seen from above.
// ============================================================================

const HALF = (72 * Math.PI) / 180; // wider than the picture on both sides, so that it only has to follow larger turns
const [SIDE, AHEAD] = [Math.cos(HALF), Math.sin(HALF)];
export const TURN_STEP = (12 * Math.PI) / 180; // after turning this far, things are chosen again
const STEEPEST = 0.45; // looking further up or down than this, the picture reaches around the viewer

/** isOut: does a spot lie outside of it, by more than some metres? Given from the camera. differs: has the camera turned so far that things must be chosen again?
 * @typedef {{ yaw: number, isAround: boolean, isOut: (offX: number, offZ: number, margin: number) => boolean, differs: (last: Wedge) => boolean }} Wedge */

/** @param {number} yaw @param {number} pitch where the camera looks @returns {Wedge} */
export function createWedge(yaw, pitch) {
  const [x, z] = [-Math.sin(yaw), -Math.cos(yaw)];
  const isAround = Math.abs(pitch) > STEEPEST || !CULLING.isOn;
  return {
    yaw,
    isAround,
    isOut: (offX, offZ, margin) => !isAround && Math.abs(offX * z - offZ * x) * SIDE - (offX * x + offZ * z) * AHEAD > margin,
    differs: (last) => isAround !== last.isAround || (!isAround && Math.cos(yaw - last.yaw) < Math.cos(TURN_STEP)),
  };
}
