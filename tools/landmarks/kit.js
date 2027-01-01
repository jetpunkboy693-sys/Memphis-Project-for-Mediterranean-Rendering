// Landmark kit: the words that the special buildings are written in. Every call adds a base shape, stretched and coloured. compileLandmarks.js packs the result.
// All places are metres from the middle of the building, with its front to +z and the ground at 0.15 (the height of a sidewalk).
import { PATTERN, PROFILE_NUMBERS } from '../../script/blocks.js';
import { TITLES } from '../../script/blurbs.js';
import { ITEM, SPOTS } from '../../script/landmarkDecompresser.js';
import { INKS } from '../../script/signs.js';

/** @typedef {import('../../script/landmarkDecompresser.js').Item} Item */
/** @typedef {import('../../script/landmarkDecompresser.js').LandmarkOpening} LandmarkOpening */
/** Colours by name; only ever add to the end. */
export const PALETTE = {
  marble: [240, 230, 208], marbleDark: [212, 198, 170], gold: [222, 176, 84], blue: [46, 78, 156], red: [168, 54, 48], wood: [132, 88, 52], dark: [44, 34, 28], paving: [232, 200, 140],
  limestone: [214, 186, 136], casing: [236, 222, 192], redstone: [204, 156, 118], bentstone: [224, 202, 162], granite: [158, 112, 98], basalt: [64, 62, 70], linen: [228, 214, 184], bronze: [152, 108, 62],
  green: [84, 134, 74], lawn: [134, 154, 88], earth: [204, 168, 118], water: [96, 190, 208], skin: [178, 114, 76], turquoise: [72, 158, 152], floorBlue: [92, 112, 140], floorRed: [148, 74, 58], black: [34, 32, 38], white: [248, 246, 238], glass: [176, 208, 214], clay: [176, 116, 78], sky: [126, 176, 206],
};
/** @typedef {keyof typeof PALETTE} Color */
/** @typedef {{ pattern?: keyof typeof PATTERN, extra?: number, solid?: boolean, floor?: boolean, level?: number, room?: number, rows?: number[][], mirror?: 'x' | 'z' | 'xz', text?: string, ink?: keyof typeof INKS, turn?: number, yaw?: number }} Options yaw: degrees that a box is turned around its middle. rows: [count, x, y, z] for each row of copies */

const COLORS = Object.keys(PALETTE);

/** A list of shapes, and the words that add to it. @param {Record<string, number>} groupNumbers numbers of the groups that can be used, and those of artifacts.bin as `artifact:name` */
export function createKit(groupNumbers) {
  /** @type {Item[]} */
  const items = [];
  /** @param {number} shape @param {number[]} box x0, x1, y0, y1, z0, z1 @param {Color} color @param {Options} [options] @param {number} [inX] @param {number} [inZ] */
  const add = (shape, [x0, x1, y0, y1, z0, z1], color, { pattern = 'plain', extra = 0, solid = false, floor = false, level, room = -1, rows = [], mirror, text = '', ink = 'cream', turn = 0, yaw = 0 } = {}, inX = 0, inZ = 0) => {
    const size = [x1 - x0, y1 - y0, z1 - z0];
    const most = Math.max(...size);
    items.push({
      shape, x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, wide: size[0], high: size[1], deep: size[2], inX, inZ, color: COLORS.indexOf(color), pattern: PATTERN[pattern], extra, room, isSolid: solid, isFloor: floor,
      level: room >= 0 ? 0 : level ?? (most >= 5 ? 2 : most >= 1.4 ? 1 : 0), turn, yaw: Math.round(yaw), text, ink: Object.keys(INKS).indexOf(ink), rows: rows.map(([count, x = 0, y = 0, z = 0]) => ({ count, x, y, z })), mirror: mirror ? { x: 1, z: 2, xz: 3 }[mirror] : 0,
    });
  };
  return {
    items,
    /** @param {number[]} box @param {Color} color @param {Options} [options] */
    box: (box, color, options) => add(ITEM.box, box, color, options),
    /** Narrower at its top, by inX and inZ on each side. @param {number[]} box @param {number} inX @param {number} inZ @param {Color} color @param {Options} [options] */
    taper: (box, inX, inZ, color, options) => add(ITEM.taper, box, color, options, inX, inZ),
    /** @param {number} x @param {number} y @param {number} z @param {number} radius @param {number} high @param {keyof typeof PROFILE_NUMBERS} profile @param {Color} color @param {Options} [options] */
    round: (x, y, z, radius, high, profile, color, options) => add(ITEM.round + PROFILE_NUMBERS[profile], [x - radius, x + radius, y, y + high, z - radius, z + radius], color, options),
    /** @param {number[]} box @param {keyof typeof PROFILE_NUMBERS} profile @param {Color} color @param {Options} [options] */
    oval: (box, profile, color, options) => add(ITEM.round + PROFILE_NUMBERS[profile], box, color, options),
    /** A board with writing. @param {number[]} box @param {string} text @param {Color} color @param {Options} [options] */
    sign: (box, text, color, options) => add(ITEM.box, box, color, { pattern: 'sign', text, level: 2, ...options }),
    /** Steps that go down towards +z, or after quarter turns towards +x, -z and -x. @param {number[]} box @param {Color} color @param {Options} [options] */
    steps: (box, color, options) => add(ITEM.steps, box, color, { pattern: 'marble', ...options }),
    /** A whole group, or a sculpture from artifacts.bin. size: how much bigger than it was made. @param {string} name @param {number} x @param {number} y @param {number} z @param {number} [size] @param {Options} [options] */
    use(name, x, y, z, size = 1, options = {}) {
      const isArtifact = `artifact:${name}` in groupNumbers;
      if (!isArtifact && !(name in groupNumbers)) throw new Error(`There is no group or sculpture called ${name}`);
      add(isArtifact ? ITEM.artifact : ITEM.group, [x - size / 2, x + size / 2, y, y, z, z], 'marble', { level: 2, ...options });
      Object.assign(items[items.length - 1], { inX: groupNumbers[isArtifact ? `artifact:${name}` : name], color: 0, pattern: 0, ...(options.room === undefined ? {} : { level: 2 }) });
    },
  };
}

/** A building: a kit, and its rooms, walls and everything else. @param {Record<string, number>} groupNumbers */
export function createBuilding(groupNumbers) {
  const kit = createKit(groupNumbers);
  /** @type {import('../../script/landmarkDecompresser.js').LandmarkRoom[]} */
  const rooms = [];
  /** @type {import('../../script/landmarkDecompresser.js').LandmarkWall[]} */
  const walls = [];
  /** @type {number[][]} */
  const pits = [];
  /** @type {number[][]} */
  const spots = [];
  return {
    ...kit, rooms, walls, pits, spots,
    /** A hole in the ground. water: how high it stands; without it, there is none. @param {number[]} area x0, x1, z0, z1 @param {number} floor @param {number} [water] */
    pit: (area, floor, water = floor) => void pits.push([...area, floor, water]),
    /** Somewhere to press E. @param {typeof SPOTS[number]} kind @param {number} x @param {number} y @param {number} z */
    spot: (kind, x, y, z) => void spots.push([x, y, z, SPOTS.indexOf(kind), 0]),
    /** A board to read, on a stand that looks to +z before its quarter turns. @param {typeof TITLES[number]} title @param {number} x @param {number} y @param {number} z @param {Options} options */
    blurb(title, x, y, z, options) {
      kit.use('blurb', x, y, z, 1, options);
      spots.push([x, y + 1.1, z, SPOTS.indexOf('read'), TITLES.indexOf(title)]);
    },
    /** Gives back its number. @param {number[]} area x0, x1, z0, z1 @param {number} base @param {number} top @param {{ floor?: Color, pattern?: keyof typeof PATTERN, ceiling?: Color, lamp?: number }} [options] lamp: metres above the floor */
    room([x0, x1, z0, z1], base, top, { floor = 'floorBlue', pattern = 'tiles', ceiling = 'marbleDark', lamp = 3.6 } = {}) {
      return rooms.push({ x0, x1, z0, z1, base, top, lampY: base + lamp, floor: COLORS.indexOf(floor), floorPattern: PATTERN[pattern], ceiling: COLORS.indexOf(ceiling) }) - 1;
    },
    /** A wall. at: its outer face. sign: which way that looks. inner, outer: the rooms on both sides; -1 = outside.
     * @param {'x' | 'z'} along @param {number} at @param {number} sign @param {number[]} ends from, to, low, top @param {number} inner @param {number} outer @param {(LandmarkOpening | [LandmarkOpening['kind'], number, number, number, number])[]} [openings] kind, middle, width, low, high @param {{ thick?: number, color?: Color, pattern?: keyof typeof PATTERN }} [options] */
    wall(along, at, sign, [from, to, low, top], inner, outer, openings = [], { thick = 0.5, color = 'marble', pattern = 'marble' } = {}) {
      walls.push({ along, at, sign, from, to, low, top, thick, inner, outer, color: COLORS.indexOf(color), pattern: PATTERN[pattern], openings: openings.map((own) => (Array.isArray(own) ? { kind: own[0], from: own[1] - own[2] / 2, to: own[1] + own[2] / 2, low: own[3], high: own[4] } : own)) });
    },
  };
}
/** @typedef {ReturnType<typeof createKit>} Kit */
/** @typedef {ReturnType<typeof createBuilding>} Building */
/** What a source file gives back. area: the land it needs, which gets level: x0, x1, z0, z1. ground: paved = people walk at the height of a sidewalk, open = the land itself shows. bodies: x0, x1, top, z0, z1.
 * ponds: x, z, half its width and depth, and how deep. groves: what grows where: x, z, half its width and depth, metres between two plants, their size, and their names. where: land, shore or water. clear: x0, x1, z0, z1 without plants. trees: real plants at exact places: x, z, height of the soil, name, size, and rows as for shapes.
 * @typedef {{ name: string, area: number[], top: number, reach?: number[], ground: 'paved' | 'open', bodies: number[][], slopes?: number[][], ponds?: number[][], groves?: { at: number[], every: number, size: number, where: 'land' | 'shore' | 'water', plants: string[] }[], clear?: number[][], trees?: { at: number[], plant: string, size: number, rows?: number[][], mirror?: boolean }[], build: (building: Building) => void }} Source */
