// Blocks: what every building is made of, in any style. There are four shared shapes, and all are only ever stretched, turned and coloured by numbers:
// - a cube, for walls, floors and furniture. Its top may be wider or narrower than its foot (flare), and it may slope like an awning (lean).
// - a round one with 8 sides, for pots, columns, cushions and lamps. A profile says how wide it is at each height.
// - a blossom: a flat square with 4 to 6 triangles around it.
// - a taper: a box whose top is shorter than its foot, each way by its own number. So it is a pyramid, a gable, an obelisk or a wall that leans back.
// Everything here is in a building's own metres: its front looks to +z, and its middle is at (0, 0). cities.js draws it. No three.js here.

import { CITY } from './config.js';

/** What the graphics card draws on a block; see cityMaterial.js. */
export const PATTERN = {
  plain: 0, wall: 1, bricks: 2, bands: 3, tiles: 4, wood: 5, cloth: 6, laundry: 7, window: 8, glass: 9, door: 10, glow: 11, signal: 12,
  bread: 13, water: 14, leaves: 15, metal: 16, reed: 17, rug: 18, earth: 19, lawn: 20, paving: 21,
  sign: 22, courses: 23, screen: 24, pool: 25, marble: 26, net: 27, scales: 28, logo: 29, glyphs: 30, ticker: 31, stripes: 32, face: 33,
};
/** Patterns that let light through. They are drawn after everything else. */
export const isClear = (/** @type {number} */ pattern) => pattern === PATTERN.glass || pattern === PATTERN.pool;

/** How wide the round shape is at five heights from its foot to its top, as shares of its radius. The order is the number that the graphics card gets, and that landmarks.bin stores: only ever add to the end. */
export const PROFILES = {
  pole: [1, 1, 1, 1, 1], jar: [0.55, 0.96, 1, 0.66, 0.5], bowl: [0.42, 0.74, 0.92, 1, 1], pot: [0.66, 0.76, 0.85, 0.93, 1], cushion: [0.74, 1, 1, 0.96, 0.66],
  dome: [1, 0.95, 0.82, 0.55, 0.12], vase: [0.5, 0.95, 0.72, 0.34, 0.5], plate: [0.6, 0.86, 1, 1, 0.94], papyrus: [0.72, 0.82, 0.76, 0.7, 1.15], basket: [0.78, 0.92, 1, 0.94, 1.04],
  ball: [0.45, 0.92, 1, 0.86, 0.4], lampshade: [1, 0.92, 0.8, 0.66, 0.5],
  cone: [1, 0.76, 0.52, 0.28, 0.04], lotus: [0.5, 0.56, 0.7, 0.9, 1.3], column: [1, 0.96, 0.92, 0.88, 0.84], dovecote: [1, 0.98, 0.9, 0.72, 0.42], drumstick: [0.3, 0.72, 1, 0.96, 0.5],
};
const ROUND_WIDTHS = Object.values(PROFILES).map((widths) => widths.reduce((sum, wide) => sum + wide, 0) / widths.length);
export const PROFILE_NUMBERS = Object.fromEntries(Object.keys(PROFILES).map((name, number) => [name, number]));

/** From x0 to x1, y0 to y1 and z0 to z1. solid: nobody can walk through it.  isGhost: not drawn; it stands for a sculpture. turn: how it is turned around its own middle; such a block is never solid. extra: one more number for the pattern. flare: metres its top reaches further out than its foot, on every side.
 * lean: metres its far edge (+z) hangs lower than the near one. For a taper, both mean something else: metres that its top is shorter than its foot on each side, along x and along z. profile: a number from PROFILES, CUBE_BLOCK for a cube, BLOSSOM_BLOCK or TAPER_BLOCK. part: a PART, or the number of the room it stands in.
 * @typedef {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number[], pattern: number, solid: boolean, extra: number, flare: number, lean: number, profile: number, part: number, isGhost?: boolean, turn?: number }} Block */
/** @typedef {{ solid?: boolean, extra?: number, flare?: number, lean?: number, isGhost?: boolean }} Options */
/** Seen from above. @typedef {{ x0: number, x1: number, z0: number, z1: number }} Rect */

export const [CUBE_BLOCK, BLOSSOM_BLOCK, TAPER_BLOCK] = [-1, -2, -3];

/** Blocks that stand in no room: walls and floors, and what is outside. Both are drawn apart from the rooms; see culling.js. */
export const PART = { shell: -1, outside: -2 };

export const shade = (/** @type {number[]} */ color, /** @type {number} */ by) => color.map((channel) => Math.min(255, channel * by));
/** One of a list, by chance. @template T @param {T[]} list @param {() => number} random */
export const pick = (list, random) => list[Math.floor(random() * list.length)];

/** Collects blocks. */
export function createPile() {
  /** @type {Block[]} */
  const blocks = [];
  return {
    blocks,
    part: PART.shell, // of the blocks that are added next
    /** @param {number[]} box x0, x1, y0, y1, z0, z1 @param {number[]} color 0-255 @param {number} [pattern] @param {Options} [options] */
    add([x0, x1, y0, y1, z0, z1], color, pattern = PATTERN.plain, { solid = false, extra = 0, flare = 0, lean = 0, isGhost } = {}) {
      if (x1 - x0 < 0.004 || y1 - y0 < 0.004 || z1 - z0 < 0.004) return;
      blocks.push({ x0, x1, y0, y1, z0, z1, color, pattern, solid, extra, flare, lean, profile: CUBE_BLOCK, part: this.part, ...(isGhost && { isGhost }) });
    },
    /** A flower that looks up and a bit to one side. Its petals, and which way it looks, follow from where it grows. @param {number} x @param {number} y @param {number} z its middle @param {number} radius @param {number[]} color of the petals
     * @param {number} [tilt] how far it looks to the side: 0 = straight up, 1.5 = like a flower on a wall */
    blossom(x, y, z, radius, color, tilt = 0.6) {
      const chance = Math.abs(Math.sin(x * 127.1 + z * 311.7 + y * 74.7) * 43758.5) % 1;
      blocks.push({ x0: x - radius, x1: x + radius, y0: y - radius, y1: y + radius, z0: z - radius, z1: z + radius, color, pattern: PATTERN.plain, solid: false, extra: 4 + Math.floor(chance * 3) + ((chance * 7919) % 1) * 0.99, flare: 0, lean: tilt, profile: BLOSSOM_BLOCK, part: this.part });
    },
    /** Something round that stands at a spot. @param {number} x @param {number} y its foot @param {number} z @param {number} radius @param {number} high @param {keyof typeof PROFILES} profile @param {number[]} color
     * @param {number} [pattern] @param {Options} [options] */
    round(x, y, z, radius, high, profile, color, pattern = PATTERN.plain, { solid = false, extra = 0 } = {}) {
      blocks.push({ x0: x - radius, x1: x + radius, y0: y, y1: y + high, z0: z - radius, z1: z + radius, color, pattern, solid, extra, flare: 0, lean: 0, profile: PROFILE_NUMBERS[profile], part: this.part });
    },
    /** Something round that is longer one way than the other, such as a fish. @param {number[]} box x0, x1, y0, y1, z0, z1 @param {keyof typeof PROFILES} profile @param {number[]} color @param {number} [pattern] @param {Options} [options] */
    oval([x0, x1, y0, y1, z0, z1], profile, color, pattern = PATTERN.plain, { solid = false, extra = 0 } = {}) {
      blocks.push({ x0, x1, y0, y1, z0, z1, color, pattern, solid, extra, flare: 0, lean: 0, profile: PROFILE_NUMBERS[profile], part: this.part });
    },
    /** A box whose top is shorter by `inX` and `inZ` metres on each side. @param {number[]} box x0, x1, y0, y1, z0, z1 @param {number} inX @param {number} inZ @param {number[]} color @param {number} [pattern] @param {Options} [options] */
    taper([x0, x1, y0, y1, z0, z1], inX, inZ, color, pattern = PATTERN.plain, { solid = false, extra = 0 } = {}) {
      blocks.push({ x0, x1, y0, y1, z0, z1, color, pattern, solid, extra, flare: inX, lean: inZ, profile: TAPER_BLOCK, part: this.part });
    },
  };
}
/** @typedef {ReturnType<typeof createPile>} Pile */

// ============================================================================
// WALLS
// ============================================================================

/** A hole in a wall, in metres along it and up from its foot. @typedef {{ from: number, to: number, low: number, high: number, kind: 'door' | 'window' | 'shop' | 'passage' }} Opening */
/** One face of a wall. along: the axis it runs along. at: where it stands. sign: which way it looks. @typedef {{ along: 'x' | 'z', at: number, sign: number, from: number, to: number, openings: Opening[] }} Face */

/** A box on a face: from and to along it, low and high, and from near to far metres away from it. Below 0 is inside the wall.
 * @param {Pick<Face, 'along' | 'at' | 'sign'>} face @param {number} from @param {number} to @param {number} low @param {number} high @param {number} near @param {number} far */
export function onFace({ along, at, sign }, from, to, low, high, near, far) {
  const [a, b] = sign > 0 ? [at + near, at + far] : [at - far, at - near];
  return along === 'x' ? [from, to, low, high, a, b] : [a, b, low, high, from, to];
}

/** A spot on a face: x and z. @param {Pick<Face, 'along' | 'at' | 'sign'>} face @param {number} middle along it @param {number} away metres from it */
export const spotOnFace = ({ along, at, sign }, middle, away) => (along === 'x' ? { x: middle, z: at + sign * away } : { x: at + sign * away, z: middle });

/** Builds a wall around its openings, behind a face. @param {Pile} pile @param {Face} face @param {number} thick @param {number} low @param {number} high @param {number[]} color @param {number} pattern */
export function addWall(pile, face, thick, low, high, color, pattern) {
  const part = (/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ bottom, /** @type {number} */ top) => pile.add(onFace(face, from, to, bottom, top, -thick, 0), color, pattern, { solid: true });
  let done = face.from;
  for (const { from, to, low: sill, high: top } of [...face.openings].sort((a, b) => a.from - b.from)) {
    part(done, from, low, high);
    part(from, to, low, low + sill);
    part(from, to, low + top, high);
    done = to;
  }
  part(done, face.to, low, high);
}

/** What is left of a floor around a hole. @param {number[]} floor x0, x1, y0, y1, z0, z1 @param {Rect | null} hole */
export const cutHole = ([x0, x1, y0, y1, z0, z1], hole) => (hole ? [
  [x0, hole.x0, y0, y1, z0, z1], [hole.x1, x1, y0, y1, z0, z1], [hole.x0, hole.x1, y0, y1, z0, hole.z0], [hole.x0, hole.x1, y0, y1, hole.z1, z1],
] : [[x0, x1, y0, y1, z0, z1]]);

/** How much of the world one pixel shows, in metres for every metre of distance. */
const PIXEL = 0.006;
/** Blocks as they look from some distance: without what is smaller than a pixel, and with plain boxes for round things only a few pixels wide, which take a tenth of the triangles. @param {Block[]} blocks @param {number} distance metres */
export function simplify(blocks, distance) {
  const pixel = distance * PIXEL;
  const { drop, thin, box, lamps } = CITY.simpler;
  return blocks.flatMap((block) => {
    const { x0, x1, y0, y1, z0, z1, pattern, profile } = block;
    const [, second, most] = [x1 - x0, y1 - y0, z1 - z0].sort((a, b) => a - b);
    if (most < pixel * (pattern === PATTERN.glow ? lamps : drop) || second < pixel * thin || profile === BLOSSOM_BLOCK) return [];
    if (profile < 0 || x1 - x0 > pixel * box) return [block];
    // As wide as the round shape is on average. An eighth is cut off at its corners.
    const inset = (1 - (ROUND_WIDTHS[profile] * 0.89)) / 2;
    return [{ ...block, x0: x0 + (x1 - x0) * inset, x1: x1 - (x1 - x0) * inset, z0: z0 + (z1 - z0) * inset, z1: z1 - (z1 - z0) * inset, profile: CUBE_BLOCK }];
  });
}

/** Do two places overlap? @param {Rect} a @param {Rect} b */
export const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
