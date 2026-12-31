// Heightmap tracer: turns a measured height picture into curves the engine can use.
// Run with: npm run trace, then: npm run points. It writes assets/terrain/source/memphisGiza.json and
// replaces it completely, so put hand-made terrain in another file in that folder.
//
// Order of work: read the picture -> find the Nile and its islands -> clean out modern things
// -> trace the river's banks and bed, then the height lines of the land
// -> build the land with the real engine, compare, and add curves where it is wrong.
import { readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { inflateSync } from 'node:zlib';
import { PROFILES } from '../script/config.js';
import { loadTerrain } from '../script/proceduralGenerator.js';
import { clamp, lerp, smooth } from '../script/shorthands.js';
import { joinSources, packTerrain } from './compilePoints.js';

// ============================================================================
// SETTINGS
// ============================================================================

const PICTURE = {
  file: new URL('../../References/Terrain_Data/Memphis_Region_Heightmap_16bit.png', import.meta.url),
  maxHeight: 600, // metres at full white
  west: 30.9998611, // degrees, of the picture's top left corner
  north: 29.9998611,
  step: 1 / 3600,
};
const ORIGIN = { latitude: 29.8445, longitude: 31.2508 }; // Memphis (Mit Rahina) becomes world (0, 0)
const METRES_PER_DEGREE = { latitude: 110850, longitude: 96560 }; // at this latitude

const LEVELS = [16, 18, 20, 22, 24, 26, 30, 34, 38, 48, 58, 65, 72, 80, 90, 100, 108, 116, 130, 140, 150, 160, 170, 180, 190, 210, 230, 260, 290, 320, 360, 400, 450];
const POINT_SPACING = 160; // metres between points along a height line. Even spacing keeps the curves calm
const POINT_GRID = 8; // metres; must be one of GRIDS in terrainDecompresser.js
const SHORTEST_LINE = 700; // metres; smaller rings are dropped
const LARGEST_ERROR = 3.5; // metres; anything worse gets an extra curve
const FIX_ROUNDS = 2; // more rounds hardly help

/** Shapes the desert like a game world. The floodplain and the river keep their real heights. Then the land rises strongly at the desert's edge,
 * and goes on in turns: flat land, another rise, flat land. Each entry is a real height, and how much the land above it is stretched (below 1 = flattened). */
const DESERT = [[0, 1], [26, 3.2], [38, 0.45], [58, 2.6], [72, 0.45], [100, 2.4], [116, 0.6], [150, 1.7]];
/** The game's land is this many times bigger than the real one, in every direction: 1 is true to life, and fits a player of 2 m. This file works in real metres;
 * the number goes into the source file, and npm run points applies it. After changing it, move the PLACES in config.js too. */
const SCALE = 1;
// The river, in survey metres. lowest, highest: heights at which flat ground is water. margin: how far the sheet of water reaches past the banks,
// so that it can flood low ground beside them.
const NILE = { lowest: 12.5, highest: 19, spacing: 480, clearance: 60, margin: 90, widest: 1200, sheetHalf: 200, fieldsAbove: 11 };
/** See slideNile. eastBank: metres of green land that stay between the river's middle and the eastern desert. west, east: metres around the river's middle that move as one.
 * stretched: how far to the west the fields are stretched. */
const SLIDE = { eastBank: 800, west: 900, east: 500, stretched: 4000 };
/** Lines that run along the banks. away: metres from the water, below 0 is in it. rise: metres above the water. most: the land may be lower than that.
 * Small islands lie inside the shore line only, so that one is a bit above the water. shortest: rings smaller than this are dropped. */
const BANKS = [
  { away: -90, rise: -4.5, look: 'bed', shortest: 500 },
  { away: -35, rise: -2, look: 'bed', shortest: 400 },
  { away: -14, rise: -2, look: 'bed', shortest: 200 }, // keeps narrow channels open, or islands would grow onto the land
  { away: 8, rise: 0.3, look: 'bank', shortest: 260 },
  { away: 42, rise: 1.5, look: 'floodplain', shortest: 260 },
];

const SOURCE_STYLES = {
  // Only water: a flat sheet that lies in the land. The river's bed, banks and islands are land.
  nile: { edges: [[-200, 0], [-100, 0], [0, 0], [100, 0], [200, 0]], textures: ['water', 'water', 'water', 'water'], color: '#7f9653', shoulder: 0, blend: 0 },
};
const profile = (/** @type {string} */ name) => PROFILES.findIndex((entry) => entry.name === name);
const SOURCE_LOOKS = {
  floodplain: { color: '#7f9653', roughness: 0.015, grass: 1 },
  bank: { color: '#94845a', roughness: 0.02, grass: 1 },
  bed: { color: '#8a7650', roughness: 0.02, grass: 1 },
  desertEdge: { color: '#dbc090', roughness: 0.12, dunes: 0.5 },
  flats: { color: '#d6b787', roughness: 0.04, dunes: 0.35 },
  plateau: { color: '#cfae7c', roughness: 0.2, rockiness: 0.2, strata: 0.2, grooves: 0.3, dunes: 1 },
  scarp: { color: '#c49d6e', roughness: 0.12, rockiness: 0.65, strata: 0.7, grooves: 0.6 },
  cliff: { color: '#b58c62', roughness: 0.05, rockiness: 0.8, strata: 0.9, grooves: 0.9, profile: profile('cliffs') },
};

// ============================================================================
// PICTURE
// ============================================================================

/** One height per picture pixel. @typedef {{ width: number, height: number, values: Float32Array }} Sheet */

/** Reads a 16-bit grey PNG; browsers and most libraries would cut it down to 8 bits. @param {Buffer} file */
function readPng(file) {
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  if (file[24] !== 16 || file[25] !== 0 || file[28] !== 0) throw new Error('The heightmap must be a 16-bit grey PNG without interlacing');
  const parts = [];
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(parts));
  const rowSize = width * 2;
  const pixels = Buffer.alloc(rowSize * height);
  for (let row = 0; row < height; row++) {
    const filter = raw[row * (rowSize + 1)];
    for (let i = 0; i < rowSize; i++) {
      const left = i >= 2 ? pixels[row * rowSize + i - 2] : 0;
      const up = row ? pixels[(row - 1) * rowSize + i] : 0;
      const corner = row && i >= 2 ? pixels[(row - 1) * rowSize + i - 2] : 0;
      const guess = left + up - corner;
      const [dLeft, dUp, dCorner] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const paeth = dLeft <= dUp && dLeft <= dCorner ? left : dUp <= dCorner ? up : corner;
      pixels[row * rowSize + i] = raw[row * (rowSize + 1) + 1 + i] + [0, left, up, (left + up) >> 1, paeth][filter];
    }
  }
  return { width, height, read: (/** @type {number} */ spot) => pixels.readUInt16BE(spot * 2) };
}

// ============================================================================
// SHEETS
// Small picture tools.
// ============================================================================

/** @param {Sheet} sheet @param {(value: number, spot: number) => number} change @returns {Sheet} */
const mapSheet = (sheet, change) => ({ ...sheet, values: sheet.values.map(change) });

/** Runs `pick` over a sliding window, first along the rows and then along the columns.
 * @param {Sheet} sheet @param {number} reach @param {(values: Float32Array, from: number, to: number, step: number, middle: number) => number} pick */
function slide({ width, height, values }, reach, pick) {
  const rows = new Float32Array(values.length);
  const out = new Float32Array(values.length);
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const start = row * width;
    rows[start + column] = pick(values, start + Math.max(0, column - reach), start + Math.min(width - 1, column + reach), 1, start + column);
  }
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const spot = row * width + column;
    out[spot] = pick(rows, Math.max(0, row - reach) * width + column, Math.min(height - 1, row + reach) * width + column, width, spot);
  }
  return { width, height, values: out };
}

const lowest = (/** @type {Float32Array} */ values, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ step) => {
  let result = Infinity;
  for (let at = from; at <= to; at += step) if (values[at] < result) result = values[at];
  return result;
};
const highest = (/** @type {Float32Array} */ values, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ step) => {
  let result = -Infinity;
  for (let at = from; at <= to; at += step) if (values[at] > result) result = values[at];
  return result;
};
/** Removes bumps narrower than the window and leaves the rest. @param {Sheet} sheet @param {number} reach */
const removeBumps = (sheet, reach) => slide(slide(sheet, reach, lowest), reach, highest);
/** Removes pits instead. @param {Sheet} sheet @param {number} reach */
const removePits = (sheet, reach) => slide(slide(sheet, reach, highest), reach, lowest);

/** @param {Sheet} sheet @param {number} spread pixels */
function blur(sheet, spread) {
  return slide(sheet, Math.ceil(spread * 2.5), (values, from, to, step, middle) => {
    let total = 0;
    let weights = 0;
    for (let at = from; at <= to; at += step) {
      const weight = Math.exp(-(((at - middle) / step / spread) ** 2) / 2);
      total += values[at] * weight;
      weights += weight;
    }
    return total / weights;
  });
}

/** Value between pixels. @param {Sheet} sheet @param {number} column @param {number} row */
function readSheet({ width, height, values }, column, row) {
  const left = clamp(Math.floor(column), 0, width - 2);
  const top = clamp(Math.floor(row), 0, height - 2);
  const u = clamp(column - left, 0, 1);
  const v = clamp(row - top, 0, 1);
  const at = top * width + left;
  return lerp(lerp(values[at], values[at + 1], u), lerp(values[at + width], values[at + width + 1], u), v);
}

// ============================================================================
// PLACES
// Picture pixels to world metres and back.
// ============================================================================

const PIXEL = { x: METRES_PER_DEGREE.longitude * PICTURE.step, z: METRES_PER_DEGREE.latitude * PICTURE.step };
const CORNER = {
  x: (PICTURE.west + PICTURE.step / 2 - ORIGIN.longitude) * METRES_PER_DEGREE.longitude,
  z: (ORIGIN.latitude - PICTURE.north + PICTURE.step * 0.5) * METRES_PER_DEGREE.latitude,
};
/** @param {number} column @param {number} row */
const toWorld = (column, row) => ({ x: CORNER.x + column * PIXEL.x, z: CORNER.z + row * PIXEL.z });
/** @param {number} x @param {number} z */
const toPixel = (x, z) => ({ column: (x - CORNER.x) / PIXEL.x, row: (z - CORNER.z) / PIXEL.z });

/** @typedef {{ x: number, z: number }} Spot */
const gap = (/** @type {Spot} */ a, /** @type {Spot} */ b) => Math.hypot(a.x - b.x, a.z - b.z);

// ============================================================================
// CLEANING
// The survey measured rooftops, bridges and quarries. The game needs the land under them.
// ============================================================================

/** @param {Sheet} raw @param {River} nile */
function cleanLand(raw, nile) {
  // Quarries go below the river; nothing natural here does.
  const filled = removePits(mapSheet(raw, (value) => (value < NILE.lowest ? 0 : value)), 14);
  const whole = mapSheet(raw, (value, spot) => (value < NILE.lowest ? Math.max(filled.values[spot], NILE.lowest) : value));
  const open = blur(removeBumps(whole, 1), 1.3); // desert: keep the real shapes
  const town = blur(removeBumps(whole, 5), 3.5); // built-up land: keep only the broad ground
  const broad = blur(removeBumps(whole, 8), 6);
  // Towns and fields fill the low valley. On the east bank they climb to about 80 m.
  const eastFrom = Array.from({ length: raw.height }, (_, row) => toPixel(readRiver(nile, toWorld(0, row).z).x, 0).column);
  return mapSheet(open, (value, spot) => {
    const edge = spot % raw.width > eastFrom[Math.floor(spot / raw.width)] ? 75 : 32;
    return lerp(town.values[spot], value, smooth(clamp((broad.values[spot] - edge) / 15, 0, 1)));
  });
}

// ============================================================================
// NILE
// The survey levels open water, so the river is wherever the picture is perfectly flat at river height.
// ============================================================================

/** How far each marked pixel is from the nearest unmarked one, in pixels. The two passes of a classic distance map. The picture's edge does not count.
 * @param {Sheet} marks @returns {Float32Array} */
function measureRoom({ width, height, values }) {
  const room = new Float32Array(values.length).fill(1e6);
  const reach = (/** @type {number} */ spot, /** @type {number[][]} */ steps) => {
    if (!values[spot]) return 0;
    const column = spot % width;
    const row = Math.floor(spot / width);
    let best = room[spot];
    for (const [stepX, stepZ] of steps) {
      if (column + stepX < 0 || column + stepX >= width || row + stepZ < 0 || row + stepZ >= height) continue;
      best = Math.min(best, room[spot + stepX + stepZ * width] + Math.hypot(stepX, stepZ));
    }
    return best;
  };
  for (let spot = 0; spot < room.length; spot++) room[spot] = reach(spot, [[-1, 0], [-1, -1], [0, -1], [1, -1]]);
  for (let spot = room.length - 1; spot >= 0; spot--) room[spot] = reach(spot, [[1, 0], [1, 1], [0, 1], [-1, 1]]);
  return room;
}

/** The river's middle line, and for every pixel how many metres it is from the water (below 0 is in it).
 * @param {Sheet} raw @returns {{ nile: River, away: Sheet }} */
function traceNile(raw) {
  const { width, height } = raw;
  const low = slide(raw, 1, lowest);
  const high = slide(raw, 1, highest);
  const flat = mapSheet(raw, (value, spot) =>
    Number(high.values[spot] - low.values[spot] < 0.05 && value > NILE.lowest && value < NILE.highest));
  // The flat test misses the outermost pixels. Bridges cut the river in two; close those narrow gaps, but not over islands.
  const joined = removePits(slide(flat, 1, highest), 1).values;
  const room = measureRoom({ ...raw, values: joined });

  // Cheapest way from the north edge to the south edge, where wide water is cheap. It follows the main channel.
  const cost = new Float64Array(room.length).fill(Infinity);
  const cameFrom = new Int32Array(room.length).fill(-1);
  /** Spots to visit, sorted into buckets by cost. @type {number[][]} */
  const buckets = [];
  const visit = (/** @type {number} */ spot, /** @type {number} */ total, /** @type {number} */ from) => {
    if (total >= cost[spot]) return;
    cost[spot] = total;
    cameFrom[spot] = from;
    (buckets[Math.floor(total * 50)] ??= []).push(spot);
  };
  for (let column = 0; column < width; column++) if (room[column] > 0) visit(column, 1 / room[column] ** 2, -1);
  for (let bucket = 0; bucket < buckets.length; bucket++) {
    for (const spot of buckets[bucket] ?? []) {
      for (const stepZ of [-1, 0, 1]) for (const stepX of [-1, 0, 1]) {
        const column = (spot % width) + stepX;
        const next = spot + stepX + stepZ * width;
        if ((!stepX && !stepZ) || column < 0 || column >= width || next < 0 || next >= room.length || !room[next]) continue;
        visit(next, cost[spot] + Math.hypot(stepX, stepZ) / room[next] ** 2, spot);
      }
    }
  }
  /** Only water that is joined to the river counts, not ponds. */
  const wet = mapSheet(raw, (_, at) => Number(cost[at] < Infinity));
  let spot = (height - 1) * width;
  for (let next = spot; next < room.length; next++) if (cost[next] < cost[spot]) spot = next;
  if (cost[spot] === Infinity) throw new Error('The river does not run from the top to the bottom of the picture');
  /** @type {{ x: number, z: number, halfWidth: number, level: number }[]} */
  const path = [];
  for (; spot >= 0; spot = cameFrom[spot]) {
    path.push({ ...toWorld(spot % width, Math.floor(spot / width)), halfWidth: room[spot] * ((PIXEL.x + PIXEL.z) / 2), level: raw.values[spot] });
  }

  // One point every so often, each the average of the path around it. Only ever downhill to the north.
  const size = (PIXEL.x + PIXEL.z) / 2;
  const [inside, outside] = [room, measureRoom(mapSheet(wet, (value) => 1 - value))];
  const away = blur(mapSheet(wet, (value, at) => (value ? 0.5 - inside[at] : outside[at] - 0.5) * size), 0.8);
  /** @type {River} */
  const nile = [];
  let walked = NILE.spacing;
  let level = Infinity;
  for (let i = 0; i < path.length; i++) {
    if (i) walked += gap(path[i], path[i - 1]);
    if (walked < NILE.spacing && i < path.length - 1) continue;
    walked = 0;
    const around = path.slice(Math.max(0, i - 7), i + 8);
    const average = (/** @type {'x' | 'z'} */ name) => around.reduce((sum, point) => sum + point[name], 0) / around.length;
    level = Math.min(level, ...around.map((point) => point.level));
    nile.push({ x: average('x'), z: i && i < path.length - 1 ? average('z') : path[i].z, halfWidth: 0, level });
  }
  // The last piece can come out very short, which would kink the curve.
  if (gap(nile[nile.length - 1], nile[nile.length - 2]) < NILE.spacing / 2) nile.splice(-2, 1);

  // The sheet of water must reach all channels, also the ones behind islands.
  const wide = nile.map((point, i) => {
    const [before, after] = [nile[Math.max(0, i - 1)], nile[Math.min(nile.length - 1, i + 1)]];
    const long = gap(before, after);
    const [rightX, rightZ] = [-(after.z - before.z) / long, (after.x - before.x) / long];
    let reach = 0;
    for (let across = -NILE.widest; across <= NILE.widest; across += size) {
      const { column, row } = toPixel(point.x + rightX * across, point.z + rightZ * across);
      if (readSheet(away, column, row) < 0) reach = Math.max(reach, Math.abs(across));
    }
    return reach + NILE.margin;
  });
  nile.forEach((point, i) => (point.halfWidth = Math.max(...wide.slice(Math.max(0, i - 1), i + 2))));
  return { nile, away };
}

/** Slides the river east, so that the west bank, where Memphis stands, has the wide fields, and the desert begins soon after the east bank.
 * The river, its banks and its islands move as one piece. The fields west of it are stretched, and those east of it pressed together.
 * @param {Sheet} raw @param {River} nile @returns {Sheet} */
function slideNile(raw, nile) {
  const { width, height, values } = raw;
  const { eastBank, west, east, stretched } = SLIDE;
  const rivers = Array.from({ length: height }, (_, row) => {
    const river = readRiver(nile, toWorld(0, row).z);
    return { ...river, column: toPixel(river.x, 0).column };
  });
  // The green land east of the river ends where the ground stays high for a while.
  const calm = blur(raw, 6);
  const edges = rivers.map(({ column, level }, row) => {
    let last = column;
    for (let at = Math.round(column); at < width && at - last < 400 / PIXEL.x; at++) if (calm.values[row * width + at] < level + NILE.fieldsAbove) last = at;
    return last;
  });
  const smoothed = (/** @type {number[]} */ list) => list.map((_, row) => {
    let [sum, weights] = [0, 0];
    for (let near = Math.max(0, row - 200); near <= Math.min(height - 1, row + 200); near++) {
      const weight = Math.exp(-(((near - row) / 80) ** 2) / 2);
      sum += list[near] * weight;
      weights += weight;
    }
    return sum / weights;
  });
  const shifts = smoothed(edges.map((edge, row) => Math.max(0, edge - rivers[row].column - eastBank / PIXEL.x)));
  const out = new Float32Array(values.length);
  for (let row = 0; row < height; row++) {
    const { column: river } = rivers[row];
    const shift = shifts[row];
    // Columns in the old picture, and where they go. Past the last one nothing moves.
    const from = [river - stretched / PIXEL.x, river - west / PIXEL.x, river + east / PIXEL.x];
    from.push(Math.max(edges[row], from[2] + shift + 12));
    const to = [from[0], from[1] + shift, from[2] + shift, from[3]];
    for (let column = 0; column < width; column++) {
      let source = column;
      for (let i = 0; i < 3; i++) if (column >= to[i] && column < to[i + 1]) source = lerp(from[i], from[i + 1], (column - to[i]) / (to[i + 1] - to[i]));
      const left = Math.min(width - 2, Math.floor(source));
      out[row * width + column] = lerp(values[row * width + left], values[row * width + left + 1], source - left);
    }
  }
  const largest = Math.max(...shifts);
  console.log(`The Nile moves east by up to ${Math.round(largest * PIXEL.x)} m, at z = ${Math.round(toWorld(0, shifts.indexOf(largest)).z)}`);
  return { width, height, values: out };
}

/** From south to north. halfWidth is that of the whole sheet of water, in metres; level is the height of the water.
 * @typedef {{ x: number, z: number, halfWidth: number, level: number }[]} River */

/** The river at some distance north or south. @param {River} nile @param {number} z */
function readRiver(nile, z) {
  const next = clamp(nile.findIndex((point) => point.z <= z), 1, nile.length - 1);
  const [a, b] = [nile[next < 0 ? nile.length - 1 : next - 1], nile[next]];
  const t = clamp((a.z - z) / (a.z - b.z || 1), 0, 1);
  return { x: lerp(a.x, b.x, t), level: lerp(a.level, b.level, t) };
}

// ============================================================================
// HEIGHT LINES
// ============================================================================

/** A run of world positions. @typedef {{ spots: Spot[], closed: boolean }} Line */

/** Follows one height through the whole picture. @param {Sheet} sheet @param {number} level @returns {Line[]} */
function traceLevel({ width, height, values }, level) {
  // Every pixel square the line crosses gives a short piece between two of its sides. A side is named
  // by its pixel: even numbers for the side to the right, odd for the side below.
  /** @type {Map<number, number[]>} */
  const joins = new Map();
  const join = (/** @type {number} */ a, /** @type {number} */ b) => {
    for (const [from, to] of [[a, b], [b, a]]) {
      const list = joins.get(from);
      if (list) list.push(to);
      else joins.set(from, [to]);
    }
  };
  for (let row = 0; row < height - 1; row++) for (let column = 0; column < width - 1; column++) {
    const at = row * width + column;
    const corners = [values[at], values[at + 1], values[at + width + 1], values[at + width]];
    const above = corners.map((value) => value >= level);
    const sides = [at * 2, (at + 1) * 2 + 1, (at + width) * 2, at * 2 + 1]; // top, right, bottom, left
    const crossed = sides.filter((_, i) => above[i] !== above[(i + 1) % 4]);
    if (crossed.length === 2) join(crossed[0], crossed[1]);
    if (crossed.length === 4) {
      // A saddle: the middle decides which two corners belong together.
      const middle = corners.reduce((sum, value) => sum + value, 0) / 4 >= level;
      const [first, second] = middle === above[0] ? [[0, 1], [2, 3]] : [[3, 0], [1, 2]];
      join(sides[first[0]], sides[first[1]]);
      join(sides[second[0]], sides[second[1]]);
    }
  }
  const place = (/** @type {number} */ side) => {
    const at = side >> 1;
    const next = at + (side % 2 ? width : 1);
    const t = (level - values[at]) / (values[next] - values[at]);
    return toWorld((at % width) + (side % 2 ? 0 : t), Math.floor(at / width) + (side % 2 ? t : 0));
  };

  const lines = [];
  const used = new Set();
  const follow = (/** @type {number} */ start) => {
    const spots = [];
    /** @type {number | undefined} */
    let side = start;
    while (side !== undefined) {
      used.add(side);
      spots.push(place(side));
      side = joins.get(side)?.find((next) => !used.has(next));
    }
    return spots;
  };
  // Open lines first, from an end; what is left are rings.
  for (const [side, next] of joins) if (next.length === 1 && !used.has(side)) lines.push({ spots: follow(side), closed: false });
  for (const side of joins.keys()) if (!used.has(side)) lines.push({ spots: follow(side), closed: true });
  return lines;
}

/** Keeps the parts of a line that pass the test. @param {Line} line @param {(spot: Spot) => boolean} test @returns {Line[]} */
function keepParts({ spots, closed }, test) {
  const keep = spots.map(test);
  if (keep.every(Boolean)) return [{ spots, closed }];
  // Start a ring just after a gap, so no part is split at the seam.
  const shift = closed ? keep.indexOf(false) : 0;
  /** @type {Line[]} */
  const parts = [];
  let open = false;
  spots.forEach((_, i) => {
    const at = (i + shift) % spots.length;
    if (keep[at] && !open) parts.push({ spots: [], closed: false });
    if (keep[at]) parts[parts.length - 1].spots.push(spots[at]);
    open = keep[at];
  });
  return parts;
}

/** Calms a line, then places points at even distances. Lines that are too short vanish. @param {Line} line @param {number} [shortest] @returns {Line[]} */
function spacePoints({ spots, closed }, shortest = SHORTEST_LINE) {
  const reach = 3;
  const count = spots.length;
  const calm = spots.map((spot, i) => {
    const size = closed ? reach : Math.min(reach, i, count - 1 - i); // the ends of an open line stay put
    let [x, z] = [0, 0];
    for (let n = -size; n <= size; n++) {
      const near = spots[(i + n + count) % count];
      x += near.x / (size * 2 + 1);
      z += near.z / (size * 2 + 1);
    }
    return { x, z };
  });
  if (closed) calm.push(calm[0]);
  const length = calm.slice(1).reduce((sum, spot, i) => sum + gap(spot, calm[i]), 0);
  if (length < shortest) return [];
  const steps = Math.max(closed ? 5 : 2, Math.round(length / POINT_SPACING));
  const out = [calm[0]];
  let walked = 0;
  for (let i = 1; i < calm.length; i++) {
    const piece = gap(calm[i], calm[i - 1]);
    while (out.length <= steps && walked + piece >= (out.length * length) / steps - 1e-6) {
      const t = piece ? ((out.length * length) / steps - walked) / piece : 0;
      out.push({ x: lerp(calm[i - 1].x, calm[i].x, t), z: lerp(calm[i - 1].z, calm[i].z, t) });
    }
    walked += piece;
  }
  if (closed) out.pop(); // the same place as the first
  return [{ spots: out, closed }];
}

// ============================================================================
// LOOKS
// Chooses what the land looks like from its height and steepness.
// ============================================================================

const FIELDS = { narrowest: 5 }; // pixels to each side (about 150 m)

/** Marks the valley floor, where the Nile brought water and mud: low land that is broad and joined to Memphis.
 * Hollows in the desert and narrow wadis can be just as low, but nothing grows there. @param {Sheet} land @param {(z: number) => number} highestAt of the fields @returns {Sheet} 1 = valley floor */
function findValley(land, highestAt) {
  const { width, height } = land;
  const low = mapSheet(land, (value, spot) => Number(value < highestAt(toWorld(0, Math.floor(spot / land.width)).z)));
  const core = slide(low, FIELDS.narrowest, lowest).values; // only its broad parts are left
  const joined = new Float32Array(core.length);
  const start = toPixel(0, 0);
  const queue = [Math.round(start.row) * width + Math.round(start.column)];
  if (!core[queue[0]]) throw new Error('Memphis is not on the valley floor');
  joined[queue[0]] = 1;
  for (let spot = queue.pop(); spot !== undefined; spot = queue.pop()) {
    const column = spot % width;
    for (const [next, isInside] of /** @type {[number, boolean][]} */ ([
      [spot - 1, column > 0], [spot + 1, column < width - 1], [spot - width, spot >= width], [spot + width, spot < width * (height - 1)],
    ])) {
      if (!isInside || !core[next] || joined[next]) continue;
      joined[next] = 1;
      queue.push(next);
    }
  }
  return slide({ ...land, values: joined }, FIELDS.narrowest + 1, highest); // back to its full width
}

const FLAT = 0.008; // metres up per metre; calmer desert than this becomes a plain

const LARGEST_MOUND = 6; // square kilometres; anything bigger that rises from the fields is a real hill

/** Towns stand on the rubble of older ones, so in the survey they are low mounds in the fields. They rise just above the height where the desert
 * begins, and would become little deserts of their own. This lowers every one that is surrounded by fields back to field height.
 * @param {Sheet} land @param {River} nile @returns {Sheet} */
function lowerMounds(land, nile) {
  const { width, height, values } = land;
  const highest = Array.from({ length: height }, (_, row) => readRiver(nile, toWorld(0, row).z).level + NILE.fieldsAbove);
  const seen = new Uint8Array(values.length);
  const out = Float32Array.from(values);
  let mounds = 0;
  for (let start = 0; start < values.length; start++) {
    if (seen[start] || values[start] < highest[Math.floor(start / width)]) continue;
    // Everything high that hangs together with this spot.
    const spots = [start];
    let isSurrounded = true;
    seen[start] = 1;
    for (let i = 0; i < spots.length; i++) {
      const [column, row] = [spots[i] % width, Math.floor(spots[i] / width)];
      if (!column || !row || column === width - 1 || row === height - 1) {
        isSurrounded = false; // it goes on outside the picture
        continue;
      }
      for (const next of [spots[i] - 1, spots[i] + 1, spots[i] - width, spots[i] + width]) {
        if (seen[next] || values[next] < highest[Math.floor(next / width)]) continue;
        seen[next] = 1;
        spots.push(next);
      }
    }
    if (!isSurrounded || (spots.length * PIXEL.x * PIXEL.z) / 1e6 > LARGEST_MOUND) continue;
    mounds++;
    for (const spot of spots) out[spot] = highest[Math.floor(spot / width)] - 1;
  }
  console.log(`${mounds} mounds in the fields lowered`);
  return { width, height, values: out };
}

/** @param {Sheet} land @param {River} nile */
function createPainter(land, nile) {
  // The valley floor rises to the south, together with the river.
  const highestAt = (/** @type {number} */ z) => readRiver(nile, z).level + NILE.fieldsAbove;
  const valley = findValley(land, highestAt);
  const calm = blur(land, 2);
  const slope = mapSheet(calm, (_, spot) => {
    const column = clamp(spot % land.width, 1, land.width - 2);
    const row = clamp(Math.floor(spot / land.width), 1, land.height - 2);
    const at = row * land.width + column;
    return Math.hypot((calm.values[at + 1] - calm.values[at - 1]) / (2 * PIXEL.x), (calm.values[at + land.width] - calm.values[at - land.width]) / (2 * PIXEL.z));
  });
  return (/** @type {Spot} */ { x, z }) => {
    const { column, row } = toPixel(x, z);
    const height = readSheet(land, column, row);
    const steep = (readSheet(slope, column, row) * stretchAt(height)) / 1.7; // as it will look in the game
    if (steep > 0.17) return 'cliff';
    if (steep > 0.06 && height > highestAt(z)) return 'scarp';
    if (height < highestAt(z) && readSheet(valley, column, row) > 0.5) return 'floodplain';
    if (steep < FLAT) return 'flats';
    return height < 55 ? 'desertEdge' : 'plateau';
  };
}

// ============================================================================
// CHECKING
// ============================================================================

/** @typedef {{ grid: number, closed?: boolean, look: string, points: (number | string)[][] }} Chain */

/** How much the land is stretched at a height. @param {number} height */
const stretchAt = (height) => /** @type {number[]} */ (DESERT.findLast(([from]) => height >= from) ?? DESERT[0])[1];

/** Height in the game of a height in the survey. @param {number} height */
const toBold = (height) => DESERT.reduce((sum, [from, stretch], i) => sum + clamp(height - from, 0, (DESERT[i + 1]?.[0] ?? Infinity) - from) * stretch, 0);

const CHECK = { spacing: 64, side: 32 }; // the land is compared on a 64 m grid, in squares of 32 x 32 spots

/** Builds some squares of land and returns their heights. Runs in several threads at once. @param {Uint8Array} file @param {Spot[]} squares */
async function buildSquares(file, squares) {
  const terrain = await loadTerrain(file);
  const half = (CHECK.side * CHECK.spacing * SCALE) / 2;
  const built = [];
  for (const { x, z } of squares) {
    const [startX, startZ] = [x * SCALE, z * SCALE];
    await terrain.prepare(startX + half, startZ + half, half);
    built.push(terrain.sampler.sampleGrid({ side: CHECK.side, spacing: CHECK.spacing * SCALE, startX, startZ }).heights.map((height) => height / SCALE));
  }
  return built;
}

/** Height of the built land minus height of the picture, in survey metres. The looks are made plain first, so only the curves count.
 * @param {any} source @param {Sheet} land @param {Sheet} away */
async function measureErrors(source, land, away) {
  const looks = Object.fromEntries(Object.keys(SOURCE_LOOKS).map((name) => [name, { color: '#808080' }]));
  const file = await packTerrain(joinSources([{ ...source, looks }]));
  const { spacing, side } = CHECK;
  const far = toWorld(land.width - 1, land.height - 1);
  /** @type {Spot[]} */
  const squares = [];
  for (let z = CORNER.z; z < far.z; z += side * spacing) for (let x = CORNER.x; x < far.x; x += side * spacing) squares.push({ x, z });

  // Neighbouring squares share work, so each thread gets a band of them.
  const threads = clamp(availableParallelism() - 2, 1, 4);
  const perThread = Math.ceil(squares.length / threads);
  const bands = Array.from({ length: threads }, (_, i) => squares.slice(i * perThread, (i + 1) * perThread));
  const built = (await Promise.all(bands.map((band) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { file, squares: band } });
    worker.once('message', resolve);
    worker.once('error', reject);
  })))).flat();

  /** @type {(Spot & { error: number })[]} */
  const errors = [];
  built.forEach((heights, n) => heights.forEach((/** @type {number} */ height, /** @type {number} */ i) => {
    const spot = { x: squares[n].x + (i % side) * spacing, z: squares[n].z + Math.floor(i / side) * spacing };
    if (spot.x > far.x || spot.z > far.z || spot.z < CORNER.z) return;
    const { column, row } = toPixel(spot.x, spot.z);
    if (readSheet(away, column, row) < NILE.clearance * 1.5) return;
    const real = readSheet(land, column, row);
    const stretch = Math.max(1, stretchAt(real)); // on flattened land, a metre stays a metre
    errors.push({ ...spot, error: (height - toBold(real)) / stretch });
  }));
  return errors;
}

/** Short extra curves where the land is most wrong. Each follows the direction in which the land changes least,
 * so it runs along a ridge or a valley instead of across it.
 * @param {Awaited<ReturnType<typeof measureErrors>>} errors @param {Sheet} land @param {(spot: Spot) => string} paint
 * @param {Sheet} away @returns {Chain[]} */
function fixErrors(errors, land, paint, away) {
  /** @type {Chain[]} */
  const fixes = [];
  /** @type {Spot[]} */
  const done = [];
  const heightAt = (/** @type {Spot} */ spot) => {
    const { column, row } = toPixel(spot.x, spot.z);
    return toBold(readSheet(land, column, row));
  };
  const awayFrom = (/** @type {Spot} */ spot) => {
    const { column, row } = toPixel(spot.x, spot.z);
    return readSheet(away, column, row);
  };
  const far = toWorld(land.width - 1, land.height - 1);
  const isInside = (/** @type {Spot} */ { x, z }) => x >= CORNER.x && z >= CORNER.z && x <= far.x && z <= far.z;
  for (const spot of errors.filter(({ error }) => Math.abs(error) > LARGEST_ERROR).sort((a, b) => Math.abs(b.error) - Math.abs(a.error))) {
    if (done.some((other) => gap(spot, other) < POINT_SPACING * 2)) continue;
    done.push(spot);
    const middle = heightAt(spot);
    let best = { change: Infinity, spots: /** @type {Spot[]} */ ([]) };
    for (let turn = 0; turn < 12; turn++) {
      const angle = (turn / 12) * Math.PI;
      const spots = [-1, 0, 1].map((n) => ({ x: spot.x + Math.cos(angle) * n * POINT_SPACING, z: spot.z + Math.sin(angle) * n * POINT_SPACING }));
      if (!spots.every((near) => isInside(near) && awayFrom(near) > NILE.clearance)) continue;
      const change = Math.max(...spots.map((near) => Math.abs(heightAt(near) - middle)));
      if (change < best.change) best = { change, spots };
    }
    if (best.spots.length) fixes.push(toChain({ spots: best.spots, closed: false }, heightAt, paint));
  }
  return fixes;
}

/** @param {Line} line @param {(spot: Spot) => number} heightAt @param {(spot: Spot) => string} paint @returns {Chain} */
function toChain({ spots, closed }, heightAt, paint) {
  const round = (/** @type {number} */ value) => Math.round(value / POINT_GRID) * POINT_GRID;
  const looks = spots.map(paint);
  // The most common look goes on the chain; only points that differ carry their own.
  const look = [...new Set(looks)].sort((a, b) => looks.filter((name) => name === b).length - looks.filter((name) => name === a).length)[0];
  return {
    look,
    grid: POINT_GRID,
    ...(closed ? { closed } : {}),
    points: spots.map((spot, i) => [round(spot.x), round(spot.z), Math.round(heightAt(spot) * 4) / 4, ...(looks[i] === look ? [] : [looks[i]])]),
  };
}

// ============================================================================
// RUNNING
// ============================================================================

async function run() {
  const picture = readPng(await readFile(PICTURE.file));
  /** @type {Sheet} */
  const survey = {
    width: picture.width,
    height: picture.height,
    values: Float32Array.from({ length: picture.width * picture.height }, (_, i) => (picture.read(i) / 65535) * PICTURE.maxHeight),
  };
  const raw = slideNile(survey, traceNile(survey).nile);
  const { nile, away } = traceNile(raw);
  const land = blur(lowerMounds(cleanLand(raw, nile), nile), 0.8);
  const paint = createPainter(land, nile);
  const read = (/** @type {Sheet} */ sheet, /** @type {Spot} */ { x, z }) => {
    const { column, row } = toPixel(x, z);
    return readSheet(sheet, column, row);
  };

  const banks = BANKS.flatMap(({ away: distance, rise, look, shortest }) => traceLevel(away, distance)
    .flatMap((line) => spacePoints(line, shortest))
    .map((line) => toChain(line, (spot) => readRiver(nile, spot.z).level + rise, () => look)));
  const lines = LEVELS.flatMap((level) => traceLevel(land, level)
    .flatMap((line) => keepParts(line, (spot) => read(away, spot) > NILE.clearance))
    .flatMap((line) => spacePoints(line))
    .map((line) => toChain(line, () => toBold(level), paint)));

  const source = {
    note: 'Made by tools/traceHeightmap.js from Memphis_Region_Heightmap_16bit.png. Tracing again replaces this file: put hand-made terrain in another one. World (0, 0) is Memphis. The Nile and its islands come from the survey, but south of Memphis they lie further east; see slideNile.',
    scale: SCALE,
    looks: SOURCE_LOOKS,
    styles: SOURCE_STYLES,
    chains: [...banks, ...lines],
    shapes: [{
      name: 'nile',
      style: 'nile',
      points: nile.map(({ x, z, halfWidth, level }) => [Math.round(x), Math.round(z), Math.round(level * 8) / 8, Math.round((halfWidth / NILE.sheetHalf) * 20) / 20]),
    }],
  };
  console.log(`The Nile: ${nile.length} points, water at ${nile[0].level.toFixed(1)} to ${nile[nile.length - 1].level.toFixed(1)} m, ${banks.length} lines along its banks and islands`);

  for (let round = 0; ; round++) {
    const errors = await measureErrors(source, land, away);
    const sizes = errors.map(({ error }) => Math.abs(error)).sort((a, b) => a - b);
    const typical = Math.sqrt(sizes.reduce((sum, size) => sum + size * size, 0) / sizes.length);
    const points = source.chains.reduce((sum, chain) => sum + chain.points.length, 0);
    console.log(`${source.chains.length} curves, ${points} points: typical error ${typical.toFixed(2)} m, 99% within ${sizes[Math.floor(sizes.length * 0.99)].toFixed(1)} m, worst ${sizes.at(-1)?.toFixed(1)} m`);
    if (round === FIX_ROUNDS) break;
    source.chains.push(...fixErrors(errors, land, paint, away));
  }

  // One curve per line keeps the file readable and its Git history small.
  const list = (/** @type {object[]} */ entries) => `[\n${entries.map((entry) => `    ${JSON.stringify(entry)}`).join(',\n')}\n  ]`;
  const text = `{
    "note": ${JSON.stringify(source.note)},
    "scale": ${source.scale},
    "looks": ${JSON.stringify(source.looks)},
    "styles": ${JSON.stringify(source.styles)},
    "chains": ${list(source.chains)},
    "shapes": ${list(source.shapes)}
  }
  `;
  await writeFile(new URL('../assets/terrain/source/memphisGiza.json', import.meta.url), text);
  console.log(`memphisGiza.json written: ${text.length} bytes. Now run: npm run points`);
}

if (isMainThread) await run();
else parentPort?.postMessage(await buildSquares(workerData.file, workerData.squares));
