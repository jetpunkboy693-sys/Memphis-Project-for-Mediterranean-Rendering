// Landmark decompresser: unpacks landmarks.bin, which holds the buildings that are made by hand: the Parliament, the Supreme Court, every sort of store, and the sculptures in and around them.
// Each is a list of base shapes (boxes, tapered boxes, round shapes), stretched and coloured by numbers. Three things keep the list short: a shape can be repeated in rows, mirrored,
// or be a whole group of shapes, such as a column or a statue, that is stored once and used everywhere.
// The format is described in References/landmarkInfo.md. The matching compresser is tools/compileLandmarks.js; both use the functions called code....
import { createNumberCoder } from './bitPacker.js';
import { codeList, codeText } from './terrainDecompresser.js';

export const LANDMARKS_MAGIC = [0x4d, 0x50, 0x4c, 0x34]; // "MPL4"
const STEP = 0.01; // metres; thin things such as glass need it

/** What an item is. From `round` on it is a round shape, with its number in PROFILES added. */
export const ITEM = { box: 0, taper: 1, group: 2, steps: 3, sculpture: 4, round: 8 };

/** One shape, or a group of them. x, y, z: the middle of its foot. wide, high, deep: its size. inX, inZ: of a taper: metres its top is shorter on each side. For a group or a sculpture, `wide` is how much bigger than stored it is, and `inX` its number.
 * color: number in the palette. extra: for its pattern. room: number of the room it stands in, or -1 = outside. isSolid: nobody walks through it. isFloor: people walk on top of it. level: 0 = only drawn from nearby, 1 = also from the street, 2 = always.
 * yaw: degrees that a box or taper is turned around its middle. turn: quarter turns. For steps: which way they go down, 0 = towards +z. text, ink: for signs. rows: copies in a row: how many, and how far apart. mirror: 1 = also at -x, 2 = also at -z, 3 = both.
 * @typedef {{ shape: number, x: number, y: number, z: number, wide: number, high: number, deep: number, inX: number, inZ: number, color: number, pattern: number, extra: number, room: number, isSolid: boolean, isFloor: boolean, level: number,
 *   turn: number, yaw: number, text: string, ink: number, rows: { count: number, x: number, y: number, z: number }[], mirror: number }} Item */
/** lampY: height of its lamp. lamp: 0 = a golden chandelier, 1 = bright panels on the ceiling, 2 = a hanging shade, 3 = none to be seen. hole: where stairs come up through its floor: x0, x1, z0, z1, or nothing. floor, ceiling: numbers in the palette. @typedef {{ x0: number, x1: number, z0: number, z1: number, base: number, top: number, lampY: number, lamp: number, hole: number[], floor: number, floorPattern: number, ceiling: number }} LandmarkRoom */
/** kind: door = can be opened, gate = always shut, tall = a high window, arch = open, shop = one big pane of glass, sash = a window of a home, doors = two wings that open together, with glass over them. @typedef {{ from: number, to: number, low: number, high: number, kind: 'door' | 'gate' | 'tall' | 'arch' | 'shop' | 'sash' | 'doors' }} LandmarkOpening */
/** As in housePlan.js. @typedef {{ along: 'x' | 'z', at: number, sign: number, from: number, to: number, low: number, top: number, thick: number, inner: number, outer: number, color: number, pattern: number, openings: LandmarkOpening[] }} LandmarkWall */
/** bodies: boxes that fill it from inside, for shadows and for hiding what lies behind: x0, x1, y1, z0, z1. pits: holes in the ground: x0, x1, z0, z1, the height of their floor, and of the water in them (at or below the floor: none). spots: where somebody can press E: x, y, z, what happens there (a number from SPOTS), and which of its texts.
 * reach: metres from which its rooms and then its details are drawn. @typedef {{ width: number, depth: number, top: number, reach: number[], rooms: LandmarkRoom[], walls: LandmarkWall[], items: Item[], bodies: number[][], pits: number[][], spots: number[][], texts: string[] }} Landmark */
/** @typedef {{ palette: number[][], groups: Item[][], landmarks: Landmark[], sculptures: import('./sculptures.js').Sculpture[] }} LandmarkFile */

/** A building can hold several layouts of furniture, of which each copy shows one: this times the number of the layout is added to the room of an item. Without it, an item is in all of them. */
export const LAYOUT = 32;
/** What can happen where somebody presses E. locked: a gate that stays shut. */
export const SPOTS = /** @type {const} */ (['read', 'locked']);
export const OPENINGS = /** @type {const} */ (['door', 'gate', 'tall', 'arch', 'shop', 'sash', 'doors']);
/** What each number is about, so that the packer can learn from the numbers of the same sort before it. */
const SORT = { count: 0, shape: 1, place: 2, size: 3, color: 4, pattern: 5, flag: 6, room: 7, letter: 8, row: 9, wall: 10, inset: 11, face: 12 };

/** @param {import('./bitPacker.js').NumberCoder} coder @param {LandmarkFile} [file] @returns {LandmarkFile} */
export function codeLandmarks(coder, file) {
  const { codeNumber } = coder;
  const metres = (/** @type {number | undefined} */ value, /** @type {number} */ sort, hintA = 0, hintB = 0) => Math.round(codeNumber(Math.round((value ?? 0) / STEP), sort, hintA, hintB) * STEP * 100) / 100;
  const whole = (/** @type {number | undefined} */ value, /** @type {number} */ sort, hintA = 0, hintB = 0) => codeNumber(value ?? 0, sort, hintA, hintB);
  const list = (/** @type {number[] | undefined} */ value, /** @type {number} */ count, /** @type {number} */ sort) => Array.from({ length: count }, (_, i) => metres(value?.[i], sort, i));
  let [lastColor, lastPattern] = [0, 0];

  /** @param {Item | undefined} item @returns {Item} */
  const codeItem = (item) => {
    const shape = whole(item?.shape, SORT.shape);
    const isGroup = shape === ITEM.group || shape === ITEM.sculpture;
    const [x, y, z] = [metres(item?.x, SORT.place, 0, shape), metres(item?.y, SORT.place, 1, shape), metres(item?.z, SORT.place, 2, shape)];
    const wide = metres(item?.wide, SORT.size, 0, shape);
    const high = isGroup ? 0 : metres(item?.high, SORT.size, 1, shape);
    const deep = isGroup ? 0 : metres(item?.deep, SORT.size, 2, shape);
    const inX = isGroup ? whole(item?.inX, SORT.inset, 1, shape) : shape === ITEM.taper || shape === ITEM.steps ? metres(item?.inX, SORT.inset, 2) : 0;
    const inZ = shape === ITEM.taper ? metres(item?.inZ, SORT.inset, 3) : 0;
    const color = isGroup ? 0 : whole(item?.color, SORT.color, lastColor, shape);
    const pattern = isGroup ? 0 : whole(item?.pattern, SORT.pattern, lastPattern, color);
    if (!isGroup) [lastColor, lastPattern] = [color, pattern];
    // Everything that is rarely there lies behind one number.
    const flags = whole(item && Number(item.isSolid) + Number(item.isFloor) * 2 + item.level * 4 + Number(item.room >= 0) * 16 + Number(item.rows.length > 0) * 32 + Number(item.mirror > 0) * 64 + Number(item.turn > 0) * 128 + Number(item.text !== '') * 256 + Number(item.extra > 0) * 512 + Number(item.yaw !== 0) * 1024, SORT.flag, shape);
    const has = (/** @type {number} */ bit) => Math.floor(flags / bit) % 2 === 1;
    return {
      shape, x, y, z, wide, high, deep, inX, inZ, color, pattern,
      isSolid: has(1), isFloor: has(2), level: Math.floor(flags / 4) % 4,
      room: has(16) ? whole(item?.room, SORT.room) : -1,
      rows: has(32) ? codeList(coder, item?.rows, (row) => ({ count: whole(row?.count, SORT.row), x: metres(row?.x, SORT.row, 1), y: metres(row?.y, SORT.row, 2), z: metres(row?.z, SORT.row, 3) })) : [],
      mirror: has(64) ? whole(item?.mirror, SORT.room, 1) : 0, turn: has(128) ? whole(item?.turn, SORT.room, 2) : 0,
      text: has(256) ? codeText(coder, item?.text, SORT.letter) : '', ink: has(256) ? whole(item?.ink, SORT.room, 3) : 0, extra: has(512) ? metres(item?.extra, SORT.room, 4) : 0, yaw: has(1024) ? whole(item?.yaw, SORT.row, 5) : 0,
    };
  };

  const palette = codeList(coder, file?.palette, (color) => Array.from({ length: 3 }, (_, i) => whole(Math.round((color?.[i] ?? 0) / 2), SORT.letter, 300 + i) * 2));
  const groups = codeList(coder, file?.groups, (group) => codeList(coder, group, codeItem));
  const landmarks = codeList(coder, file?.landmarks, (landmark) => ({
    width: metres(landmark?.width, SORT.size, 5), depth: metres(landmark?.depth, SORT.size, 5), top: metres(landmark?.top, SORT.size, 6), reach: [0, 1].map((i) => whole(landmark?.reach[i], SORT.row, 9)),
    rooms: codeList(coder, landmark?.rooms, (room) => {
      const [x0, x1, z0, z1, base, top, lampY] = list(room && [room.x0, room.x1, room.z0, room.z1, room.base, room.top, room.lampY], 7, SORT.wall);
      return { x0, x1, z0, z1, base, top, lampY, lamp: whole(room?.lamp, SORT.room, 10), hole: codeList(coder, room?.hole, (value) => metres(value, SORT.wall)), floor: whole(room?.floor, SORT.color), floorPattern: whole(room?.floorPattern, SORT.pattern), ceiling: whole(room?.ceiling, SORT.color) };
    }),
    walls: codeList(coder, landmark?.walls, (wall) => {
      const flags = whole(wall && Number(wall.along === 'z') + Number(wall.sign < 0) * 2, SORT.flag, 20);
      const [at, from, to, low, top, thick] = list(wall && [wall.at, wall.from, wall.to, wall.low, wall.top, wall.thick], 6, SORT.wall);
      return {
        along: flags % 2 ? /** @type {const} */ ('z') : /** @type {const} */ ('x'), sign: flags > 1 ? -1 : 1, at, from, to, low, top, thick,
        inner: whole(wall?.inner, SORT.room, 5), outer: whole(wall?.outer, SORT.room, 6), color: whole(wall?.color, SORT.color), pattern: whole(wall?.pattern, SORT.pattern),
        openings: codeList(coder, wall?.openings, (opening) => {
          const [a, b, sill, high] = list(opening && [opening.from, opening.to, opening.low, opening.high], 4, SORT.wall);
          return { from: a, to: b, low: sill, high, kind: OPENINGS[whole(opening && OPENINGS.indexOf(opening.kind), SORT.room, 7)] };
        }),
      };
    }),
    items: codeList(coder, landmark?.items, codeItem),
    bodies: codeList(coder, landmark?.bodies, (body) => list(body, 5, SORT.wall)),
    pits: codeList(coder, landmark?.pits, (pit) => list(pit, 6, SORT.wall)),
    spots: codeList(coder, landmark?.spots, (spot) => [...list(spot, 3, SORT.wall), whole(spot?.[3], SORT.room, 8), whole(spot?.[4], SORT.room, 9)]),
    texts: codeList(coder, landmark?.texts, (text) => codeText(coder, text, SORT.letter)),
  }));
  const sculptures = codeList(coder, file?.sculptures, (sculpture) => ({
    rows: codeList(coder, sculpture?.rows, (row) => {
      const [outline, color, pattern] = [whole(row?.outline, SORT.shape, 50), whole(row?.color, SORT.color, 50), whole(row?.pattern, SORT.pattern, 50)];
      const flags = whole(row && row.axis + Number(row.isPair) * 4 + Number(row.isFine) * 8, SORT.flag, 50);
      // Each face is close to the one before, so only the difference is stored.
      const last = [0, 0, 0, 0, 0, 0];
      return {
        outline, color, pattern, axis: flags % 4, isPair: Math.floor(flags / 4) % 2 === 1, isFine: flags >= 8, extra: pattern ? metres(row?.extra, SORT.room, 4) : 0,
        faces: codeList(coder, row?.faces, (face) => last.map((value, i) => (last[i] = Math.round((value + metres((face?.[i] ?? 0) - value, SORT.face, i)) * 100) / 100))),
      };
    }),
    solids: codeList(coder, sculpture?.solids, (solid) => list(solid, 6, SORT.wall)),
  }));
  return { palette, groups, landmarks, sculptures };
}

/** @param {Uint8Array} file @returns {LandmarkFile} */
export function openLandmarks(file) {
  if (LANDMARKS_MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a landmark file');
  return codeLandmarks(createNumberCoder(file.subarray(LANDMARKS_MAGIC.length)));
}
