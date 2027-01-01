// Landmark kit: the words that the special buildings are written in. Every call adds a base shape, stretched and coloured. compileLandmarks.js packs the result.
// All places are metres from the middle of the building, with its front to +z and the ground at 0.15 (the height of a sidewalk).
import { PATTERN, PROFILE_NUMBERS } from '../../script/blocks.js';
import { ITEM, SPOTS } from '../../script/landmarkDecompresser.js';
import { OUTLINE_NAMES } from '../../script/sculptures.js';
import { INKS } from '../../script/signs.js';

/** @typedef {import('../../script/landmarkDecompresser.js').Item} Item */
/** @typedef {import('../../script/landmarkDecompresser.js').LandmarkOpening} LandmarkOpening */
/** Colours by name; only ever add to the end. */
export const PALETTE = {
  marble: [240, 230, 208], marbleDark: [212, 198, 170], gold: [222, 176, 84], blue: [46, 78, 156], red: [168, 54, 48], wood: [132, 88, 52], dark: [44, 34, 28], paving: [232, 200, 140],
  limestone: [214, 186, 136], casing: [236, 222, 192], redstone: [204, 156, 118], bentstone: [224, 202, 162], granite: [158, 112, 98], basalt: [64, 62, 70], linen: [228, 214, 184], bronze: [152, 108, 62],
  green: [84, 134, 74], lawn: [134, 154, 88], earth: [204, 168, 118], water: [96, 190, 208], skin: [178, 114, 76], turquoise: [72, 158, 152], floorBlue: [92, 112, 140], floorRed: [148, 74, 58], black: [34, 32, 38], white: [248, 246, 238], glass: [176, 208, 214], clay: [176, 116, 78], sky: [126, 176, 206], stone: [222, 200, 158], stoneDark: [176, 150, 110], stoneShade: [134, 110, 78], rose: [186, 132, 108], roseDark: [140, 92, 76], lips: [150, 84, 62], orange: [226, 122, 46], yellow: [240, 196, 74], meat: [188, 72, 66], bone: [240, 226, 200], crust: [196, 132, 70], crumb: [232, 196, 136], leaf: [74, 132, 62], purple: [104, 68, 132], grey: [150, 152, 156], steel: [188, 196, 202], night: [26, 30, 46], plaster: [226, 200, 158], ochre: [214, 156, 92], brick: [164, 92, 66], cream: [244, 232, 204], mint: [150, 200, 176], pink: [230, 150, 150], sand: [222, 190, 132],
};
/** @typedef {keyof typeof PALETTE} Color */
/** @typedef {{ pattern?: keyof typeof PATTERN, extra?: number, solid?: boolean, floor?: boolean, level?: number, room?: number, rows?: number[][], mirror?: 'x' | 'z' | 'xz', text?: string, ink?: keyof typeof INKS, turn?: number, yaw?: number }} Options yaw: degrees that a box is turned around its middle. rows: [count, x, y, z] for each row of copies */

const COLORS = Object.keys(PALETTE);

/** A list of shapes, and the words that add to it. @param {Record<string, number>} groupNumbers numbers of the groups that can be used, and those of sculptures as `sculpture:name` */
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
    /** A whole group, or a sculpture. size: how much bigger than it was made. @param {string} name @param {number} x @param {number} y @param {number} z @param {number} [size] @param {Options} [options] */
    use(name, x, y, z, size = 1, options = {}) {
      const isSculpture = `sculpture:${name}` in groupNumbers;
      if (!isSculpture && !(name in groupNumbers)) throw new Error(`There is no group or sculpture called ${name}`);
      add(isSculpture ? ITEM.sculpture : ITEM.group, [x - size / 2, x + size / 2, y, y, z, z], 'marble', { level: 2, ...options });
      Object.assign(items[items.length - 1], { inX: groupNumbers[isSculpture ? `sculpture:${name}` : name], color: 0, pattern: 0, ...(options.room === undefined ? {} : { level: 2 }) });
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
  /** @type {string[]} */
  const texts = [];
  return {
    ...kit, rooms, walls, pits, spots, texts,
    /** A hole in the ground. water: how high it stands; without it, there is none. @param {number[]} area x0, x1, z0, z1 @param {number} floor @param {number} [water] */
    pit: (area, floor, water = floor) => void pits.push([...area, floor, water]),
    /** Somewhere to press E. @param {typeof SPOTS[number]} kind @param {number} x @param {number} y @param {number} z */
    spot: (kind, x, y, z) => void spots.push([x, y, z, SPOTS.indexOf(kind), 0]),
    /** A board to read, on a stand that looks to +z before its quarter turns. @param {string} text a title, a bar, and a few sentences @param {number} x @param {number} y @param {number} z @param {Options} options */
    plaque(text, x, y, z, options) {
      kit.use('plaque', x, y, z, 1, options);
      spots.push([x, y + 1.1, z, SPOTS.indexOf('read'), texts.push(text) - 1]);
    },
    /** Gives back its number. @param {number[]} area x0, x1, z0, z1 @param {number} base @param {number} top @param {{ floor?: Color, pattern?: keyof typeof PATTERN, ceiling?: Color, lamp?: number, light?: 'chandelier' | 'panels' | 'shade' | 'none', hole?: number[] }} [options] lamp: metres above the floor. hole: where stairs come up: x0, x1, z0, z1 */
    room([x0, x1, z0, z1], base, top, { floor = 'floorBlue', pattern = 'tiles', ceiling = 'marbleDark', lamp = 3.6, light = 'chandelier', hole = [] } = {}) {
      return rooms.push({ x0, x1, z0, z1, base, top, lampY: base + lamp, lamp: ['chandelier', 'panels', 'shade', 'none'].indexOf(light), hole, floor: COLORS.indexOf(floor), floorPattern: PATTERN[pattern], ceiling: COLORS.indexOf(ceiling) }) - 1;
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
/** What a source file gives back. area: its paved ground: x0, x1, z0, z1. bodies: boxes that fill it: x0, x1, top, z0, z1. trees: real plants at exact places: x, z, height of the soil, name, size, and up to two rows of copies: how many, and how far apart along x and z.
 * @typedef {{ name: string, area: number[], top: number, reach?: number[], bodies: number[][], trees?: { at: number[], plant: string, size: number, rows?: number[][], mirror?: boolean }[], build: (building: Building) => void }} Source */

/** The words that sculptures are written in: rows of parallel faces; see script/sculptures.js. */
export function createStone() {
  /** @type {import('../../script/sculptures.js').Row[]} */
  const rows = [];
  /** @type {number[][]} */
  const solids = [];
  return {
    rows, solids,
    /** @param {'x' | 'y' | 'z'} axis along which the faces follow each other @param {keyof typeof import('../../script/sculptures.js').OUTLINES} outline @param {Color} color
     * @param {number[][]} faces where it is on the axis, its middle and half its size the other two ways (x before y or z; seen from the side: z, then y), and metres that its rim is inset
     * @param {{ pair?: boolean, fine?: boolean, pattern?: keyof typeof PATTERN, extra?: number }} [options] pair: another one at -x. fine: left out from further away */
    cut(axis, outline, color, faces, { pair = false, fine = false, pattern = 'plain', extra = 0 } = {}) {
      rows.push({ outline: OUTLINE_NAMES.indexOf(outline), axis: ['x', 'y', 'z'].indexOf(axis), color: COLORS.indexOf(color), pattern: PATTERN[pattern], extra, isPair: pair, isFine: fine, faces });
    },
    /** What people bump into. @param {number[]} box x0, x1, y0, y1, z0, z1 */
    solid: (box) => void solids.push(box),
  };
}
/** @typedef {ReturnType<typeof createStone>} Stone */
