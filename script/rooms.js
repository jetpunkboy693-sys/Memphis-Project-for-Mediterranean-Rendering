// Rooms: furnishes a house. What belongs in a room was decided by hand: every purpose has a few sets, and the seed only picks one of them.
// This file then finds a sensible place for each piece: beds with their head to a wall, tables with space around them, and nothing in front of a door or window.
// A piece that would cut off a door or the stairs is taken out again.
import { onFace, overlaps, PART, PATTERN, pick } from './blocks.js';
import { HOUSE, INTERIOR, PHYSICS } from './config.js';
import { addFlowers, PIECES } from './furniture.js';
import { clamp, lerp } from './shorthands.js';
import { hangLogo, STORE_PIECES, STORE_SETS } from './stores.js';

/** @typedef {import('./blocks.js').Pile} Pile */
/** @typedef {import('./blocks.js').Rect} Rect */
/** @typedef {import('./housePlan.js').Room} Room */
/** @typedef {import('./furniture.js').Piece} Piece */
/** @typedef {() => number} Random */

/** Sets for each purpose, the most important piece first. What does not fit is left out, but the first ones always find room; a test checks that.
 * Two names with a | between them: the second is used where the first is too big. The parts of a store are in stores.js. @type {Record<Exclude<import('./housePlan.js').RoomType, 'store' | 'stock'>, string[][]>} */
const SETS = {
  hall: [['mat', 'bench', 'hanging', 'flowers'], ['mat', 'flowers', 'jars', 'hanging']], // never beds or dining: this is where the front door is
  landing: [['mat', 'flowers', 'hanging'], ['mat', 'sideboard', 'hanging'], ['mat', 'shelf', 'flowers']],
  kitchen: [['kitchen', 'pantry', 'jars', 'sacks'], ['kitchen', 'sideboard', 'baskets', 'flowers'], ['kitchen', 'pantry', 'baskets']],
  dining: [['table', 'sideboard', 'flowers', 'hanging'], ['carpet', 'sideboard', 'hanging', 'flowers'], ['table', 'shelf', 'hanging', 'jars']],
  living: [['sofa', 'tea', 'shelf', 'flowers', 'hanging'], ['sofa', 'tea', 'sofa', 'hanging', 'flowers'], ['sofa', 'tea', 'sideboard', 'hanging', 'flowers']],
  bedroom: [['bigBed|bed', 'nightTable', 'wardrobe', 'mat', 'hanging'], ['bigBed|bed', 'wardrobe', 'sideboard', 'mat', 'flowers'], ['bigBed|bed', 'nightTable', 'nightTable', 'wardrobe', 'hanging']],
  children: [['mattress', 'mattress', 'toys', 'shelf', 'mat'], ['bed', 'mattress', 'toys', 'hanging', 'mat']],
  bath: [['tub', 'basin', 'mat', 'flowers'], ['tub', 'basin', 'jars', 'mat']],
  study: [['shelf', 'cushions', 'shelf', 'hanging', 'flowers'], ['cushions', 'shelf', 'sideboard', 'mat', 'flowers']], // somewhere quiet to read. Desks belong into offices, not into homes
  storage: [['jars', 'sacks', 'pantry', 'baskets'], ['sacks', 'pantry', 'jars', 'wardrobe']],
};

const STORE_LIGHT = [255, 244, 222];
const ALL_PIECES = { ...PIECES, ...STORE_PIECES };
/** What one room gets, in order. @param {Room} room @param {Random} random */
function listPieces({ type, goods, hasDining }, random) {
  if (type === 'store' || type === 'stock') {
    if (!goods) return [];
    return STORE_SETS[goods][type === 'store' ? 'shop' : 'stock'].flatMap((name) => {
      const [piece, count = '1'] = name.split('*');
      return Array.from({ length: Number(count) }, () => piece);
    });
  }
  const names = [...pick(SETS[type], random)];
  if (hasDining) names.splice(1, 0, random() < 0.5 ? 'table|carpet' : 'carpet'); // a small home: people eat in the kitchen
  return names;
}

/** Strength of a room's lamp: 1 = as in a home. @param {Room} room */
export const powerOf = ({ type, area }) => (type === 'store' || type === 'stock' ? clamp(((area.x1 - area.x0) * (area.z1 - area.z0)) / 32, 1, 2.6) : 1);

/** Where a room's lamp hangs: in its middle, and in a hall beside the stairs. @param {Room} room */
export function lampOf({ area, top, type, kept }) {
  const stairs = type === 'hall' || type === 'landing' ? kept[kept.length - 1] : null;
  const isLeft = stairs && stairs.x0 - area.x0 > area.x1 - stairs.x1;
  const x = stairs ? (isLeft ? (area.x0 + stairs.x0) / 2 : (stairs.x1 + area.x1) / 2) : (area.x0 + area.x1) / 2;
  return { x, y: top - 0.66, z: (area.z0 + area.z1) / 2 };
}

// ============================================================================
// WAYS
// ============================================================================

const STEP = 0.2; // metres between two spots that are checked
const BODY = PHYSICS.body + 0.02;

/** Can somebody still walk between all openings of a room, and use a good part of it? @param {Room} room @param {Rect[]} solids */
export function isPassable({ area, ways }, solids) {
  const [wide, deep] = [Math.floor((area.x1 - area.x0) / STEP) + 1, Math.floor((area.z1 - area.z0) / STEP) + 1];
  const seen = new Uint8Array(wide * deep);
  let free = 0;
  for (let i = 0; i < seen.length; i++) {
    const [x, z] = [area.x0 + (i % wide) * STEP, area.z0 + Math.floor(i / wide) * STEP];
    const isTaken = x < area.x0 + BODY || x > area.x1 - BODY || z < area.z0 + BODY || z > area.z1 - BODY || solids.some(({ x0, x1, z0, z1 }) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < BODY);
    if (isTaken) seen[i] = 2;
    else free++;
  }
  /** The nearest free spot. @param {{ x: number, z: number }} way */
  const spotOf = ({ x, z }) => {
    let [best, closest] = [-1, 0.5];
    seen.forEach((state, i) => {
      const away = Math.hypot(area.x0 + (i % wide) * STEP - x, area.z0 + Math.floor(i / wide) * STEP - z);
      if (state !== 2 && away < closest) [best, closest] = [i, away];
    });
    return best;
  };
  const spots = ways.map(spotOf);
  if (spots.includes(-1)) return false;
  const queue = [spots[0]];
  let reached = 0;
  for (let spot = queue.pop(); spot !== undefined; spot = queue.pop()) {
    if (seen[spot]) continue;
    seen[spot] = 1;
    reached++;
    const column = spot % wide;
    if (column) queue.push(spot - 1);
    if (column < wide - 1) queue.push(spot + 1);
    if (spot >= wide) queue.push(spot - wide);
    if (spot + wide < seen.length) queue.push(spot + wide);
  }
  return spots.every((spot) => seen[spot] === 1) && reached > free * 0.7 && reached > 12;
}

// ============================================================================
// PLACES
// ============================================================================

const GAP = 0.06; // metres between two things

/** Furnishes one room. @param {Pile} pile @param {Room} room @param {Random} random @param {number} seed of the plot @returns {string[]} names of what it got */
function furnishRoom(pile, room, random, seed) {
  const { area, base, number, faces, kept, type } = room;
  pile.part = number;
  /** Where nothing more fits, and what nobody can walk through. */
  const taken = [...kept];
  const solids = type === 'hall' || type === 'landing' ? [{ ...kept[kept.length - 1], z1: kept[kept.length - 1].z1 - 0.95 }] : [];
  const isFree = (/** @type {Rect} */ spot) => spot.x0 >= area.x0 - 1e-6 && spot.x1 <= area.x1 + 1e-6 && spot.z0 >= area.z0 - 1e-6 && spot.z1 <= area.z1 + 1e-6 &&
    !taken.some((other) => overlaps({ x0: other.x0 - GAP, x1: other.x1 + GAP, z0: other.z0 - GAP, z1: other.z1 + GAP }, spot));

  /** Builds a piece, and takes it out again if it is in the way. @param {Piece} piece @param {Rect} spot @param {import('./furniture.js').Maker} maker */
  const attempt = (piece, spot, maker) => {
    const before = pile.blocks.length;
    if (piece === STORE_PIECES.logoWall && room.goods) hangLogo(maker, room.goods, seed);
    else piece.build(maker, piece.size.wide);
    const own = pile.blocks.slice(before).filter(({ solid, y1 }) => solid && y1 > base + PHYSICS.stepUp);
    if (own.length && !isPassable(room, [...solids, ...own])) {
      pile.blocks.length = before;
      return false;
    }
    solids.push(...own);
    taken.push(spot);
    return true;
  };

  /** @param {Piece} piece */
  const putOnWall = (piece) => {
    const { wide, deep, high } = piece.size;
    // Walls without an opening come first, and then the longest ones.
    const order = faces.map((face) => ({ face, score: (face.openings.some(({ kind }) => kind !== 'window') ? 3 : 0) + (high > 1 && face.openings.length ? 2 : 0) - (face.to - face.from) * 0.1 + random() * 1.5 })).sort((a, b) => a.score - b.score);
    for (const { face } of order) {
      const [first, last] = [face.from + 0.03, face.to - wide - 0.03];
      if (last < first) continue;
      const count = Math.max(1, Math.ceil((last - first) / 0.25));
      const starts = Array.from({ length: count + 1 }, (_, i) => lerp(first, last, i / count));
      const middle = (first + last) / 2;
      // From the corners inwards, or from the middle outwards.
      starts.sort((a, b) => (piece.place === 'corner' ? -1 : 1) * (Math.abs(a - middle) - Math.abs(b - middle)) || a - b);
      if (piece.place === 'corner' && random() < 0.5) [starts[0], starts[1]] = [starts[1], starts[0]];
      for (const from of starts) {
        const box = onFace(face, from, from + wide, 0, 1, 0, deep);
        const spot = { x0: box[0], x1: box[1], z0: box[4], z1: box[5] };
        if (!isFree(spot)) continue;
        if (!face.openings.every((hole) => hole.to + 0.12 < from || hole.from - 0.12 > from + wide || (hole.kind === 'window' && hole.low >= high) || (hole.kind === 'shop' && hole.low >= high))) continue;
        const toSpot = (/** @type {number} */ a, /** @type {number} */ b) => (face.along === 'x' ? { x: from + a, z: face.at + face.sign * b } : { x: face.at + face.sign * b, z: from + a });
        const isBuilt = attempt(piece, spot, {
          random,
          box: ([a0, a1, low, top, b0, b1], ...rest) => pile.add(onFace(face, from + a0, from + a1, base + low, base + top, b0, b1), ...rest),
          round: ([a, b, low, radius, tall], profile, ...rest) => pile.round(toSpot(a, b).x, base + low, toSpot(a, b).z, radius, tall, profile, ...rest),
          oval: ([a0, a1, low, top, b0, b1], ...rest) => pile.oval(onFace(face, from + a0, from + a1, base + low, base + top, b0, b1), ...rest),
          flowers: (a, b, low, size) => addFlowers(pile, toSpot(a, b).x, base + low, toSpot(a, b).z, size, random),
        });
        if (isBuilt) return true;
      }
    }
    return false;
  };

  /** @param {Piece} piece */
  const putInMiddle = (piece) => {
    const middle = { x: (area.x0 + area.x1) / 2, z: (area.z0 + area.z1) / 2 };
    const isTurned = area.z1 - area.z0 > area.x1 - area.x0;
    for (const turned of [isTurned, !isTurned]) {
      const [halfX, halfZ] = [piece.size.wide / 2, piece.size.deep / 2].toSorted((a, b) => (turned === piece.size.wide > piece.size.deep ? a - b : b - a));
      const spots = [];
      for (let x = area.x0 + halfX; x <= area.x1 - halfX; x += 0.2) for (let z = area.z0 + halfZ; z <= area.z1 - halfZ; z += 0.2) spots.push({ x, z, away: Math.hypot(x - middle.x, z - middle.z) });
      spots.sort((a, b) => a.away - b.away);
      for (const { x, z } of spots) {
        const spot = { x0: x - halfX, x1: x + halfX, z0: z - halfZ, z1: z + halfZ };
        const around = piece.around ?? 0;
        if (!isFree({ x0: spot.x0 - around, x1: spot.x1 + around, z0: spot.z0 - around, z1: spot.z1 + around })) continue;
        const isBuilt = attempt(piece, spot, {
          random,
          box: ([a0, a1, low, top, b0, b1], ...rest) => pile.add(turned ? [x + b0, x + b1, base + low, base + top, z + a0, z + a1] : [x + a0, x + a1, base + low, base + top, z + b0, z + b1], ...rest),
          round: ([a, b, low, radius, tall], profile, ...rest) => pile.round(x + (turned ? b : a), base + low, z + (turned ? a : b), radius, tall, profile, ...rest),
          oval: ([a0, a1, low, top, b0, b1], ...rest) => pile.oval(turned ? [x + b0, x + b1, base + low, base + top, z + a0, z + a1] : [x + a0, x + a1, base + low, base + top, z + b0, z + b1], ...rest),
          flowers: (a, b, low, size) => addFlowers(pile, x + (turned ? b : a), base + low, z + (turned ? a : b), size, random),
        });
        if (isBuilt) return true;
      }
    }
    return false;
  };

  const names = listPieces(room, random);
  /** @type {string[]} */
  const found = [];
  for (const choice of names) {
    const name = choice.split('|').find((option) => (ALL_PIECES[option].place === 'middle' ? putInMiddle : putOnWall)(ALL_PIECES[option]));
    if (name) found.push(name);
  }

  // --- The lamp. A big room gets several, which all hang where they light it evenly, but only the one in the middle counts for the shadows ---
  const { x, y, z } = lampOf(room);
  if (type === 'store' || type === 'stock') { // bright tubes along the ceiling
    for (let atX = area.x0 + 1.6; atX < area.x1 - 1; atX += 3.2) for (let atZ = area.z0 + 1.3; atZ < area.z1 - 0.8; atZ += 2.6) {
      pile.add([atX - 0.75, atX + 0.75, room.top - 0.1, room.top, atZ - 0.12, atZ + 0.12], [206, 206, 200]);
      pile.add([atX - 0.7, atX + 0.7, room.top - 0.13, room.top - 0.1, atZ - 0.07, atZ + 0.07], STORE_LIGHT, PATTERN.glow, { extra: 1 });
    }
    return found;
  }
  pile.add([x - 0.012, x + 0.012, y + 0.16, room.top, z - 0.012, z + 0.012], HOUSE.dark);
  pile.round(x, y + 0.1, z, 0.2, 0.14, 'lampshade', HOUSE.gold, PATTERN.metal);
  pile.round(x, y - 0.06, z, 0.11, 0.18, 'ball', INTERIOR.lamp, PATTERN.glow, { extra: 1 });
  return found;
}

/** What each room of a house holds, by its number. @param {Pile} pile @param {import('./housePlan.js').Plan} plan @param {Random} random @returns {string[][]} */
export function furnishRooms(pile, { rooms, seed }, random) {
  const contents = rooms.map((room) => furnishRoom(pile, room, random, seed));
  pile.part = PART.shell;
  return contents;
}
