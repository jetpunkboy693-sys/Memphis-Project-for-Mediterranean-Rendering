// Heightmap tracer: turns a measured height picture into curves the engine can use. Only heights: what the land looks like is drawn in biomes.svg.
// Run with: npm run trace, then: npm run points. It writes assets/terrain/source/memphisGiza.json and
// replaces it completely, so put hand-made terrain in another file in that folder.
//
// Order of work: read the picture -> find today's Nile and turn its bed back into land -> clean out modern things
// -> lay the Nile of the New Kingdom -> trace its banks and bed, then the height lines of the land
// -> build the land with the real engine, compare, and add curves where it is wrong.
import { readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { inflateSync } from 'node:zlib';
import { loadTerrain, valueNoise } from '../script/proceduralGenerator.js';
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
// so that it can flood low ground beside them. ragged: metres by which the banks wind in and out.
const NILE = { lowest: 12.5, highest: 19, spacing: 480, clearance: 60, margin: 90, sheetHalf: 200, ragged: [{ scale: 420, amount: 34 }, { scale: 130, amount: 10 }] };
/**
 * The Nile in the New Kingdom, about 1500-1100 BC, from south to north. Memphis stood between two branches.
 * Positions are world metres, read off two published maps that were fitted to known places (errors about 100-300 m):
 * - J. Bunbury 2013, Studia Quaternaria 30(2), figure 5F, from about 140 boreholes: both branches near Memphis, z from -5900 to 1600.
 * - E. Ghoneim and others 2024, the "Ahramat Branch": the western branch, from Memphis to Giza.
 * Everything marked "guess" is on neither map. The main branch joins today's river there, and the western one keeps along the foot of the desert, as that study describes it.
 * halfWidth: metres from the middle to a bank. known: between these z the course is from the maps; the rest is made smoother, so that the joins do not show.
 */
const BRANCHES = [
  { name: 'nile', halfWidth: 280, known: [-5877, 1623], followToday: { north: -12800, south: 11500 }, points: [ // beyond these it takes the middle line of today's river (guess)
    [1290, 10000], [990, 8400], [740, 6700], [560, 4825], [330, 4000], [210, 3200], [230, 2400], // guess
    [391, 1623], [750, 873], [1157, 123], [1430, -627], [1493, -1377], [1282, -2127], [922, -2877], [610, -3627], [500, -4377], [586, -5127], [797, -5877],
    [1060, -6600], [1260, -7400], [1330, -8200], [1250, -9000], [1040, -9800], [720, -10550], [330, -11250], [-150, -11900], [-540, -12450], // guess
  ] },
  { name: 'nileWest', halfWidth: 120, known: [-13255, 4825], points: [ // it was already shrinking by then
    [-2600, 26400], [-2560, 25000], [-2500, 23600], [-2300, 22200], [-1950, 20800], [-1620, 19300], [-1180, 17900], [-1000, 16500], [-1350, 15100], [-1700, 13600], [-1760, 12000], [-1780, 10400], [-1880, 8800], [-1980, 7300], [-1850, 6000], // guess
    [-1640, 4825], [-1590, 4100], [-1520, 3400], [-1490, 2700], [-1480, 2100], [-1450, 1550], [-1330, 873], [-1150, 123], [-980, -627], [-830, -1377], [-640, -2127],
    [-490, -2877], [-580, -3627], [-945, -4377], [-1500, -5000], [-2300, -5450], [-3000, -5950], [-3650, -6450], [-4300, -7050], [-4950, -7650], [-5471, -8235],
    [-5950, -8863], [-6373, -9490], [-6700, -10200], [-7050, -10900], [-7500, -11500], [-7961, -12000], [-8400, -12600], [-8700, -13255], [-8880, -14000],
    [-8900, -14800], [-8920, -15600], [-8950, -16400], [-9000, -17400], // guess
  ] },
];
/** Lines that run along the banks. name: for the tools that draw plants beside them. away: metres from the water, below 0 is in it. rise: metres above the water. most: the land may be lower than that.
 * shortest: rings smaller than this are dropped. */
const BANKS = [
  { away: -90, rise: -4.5, shortest: 500 },
  { away: -35, rise: -2, shortest: 400 },
  { name: 'shallows', away: -14, rise: -2, shortest: 200 },
  { name: 'shore', away: 8, rise: 0.3, shortest: 260 },
  { name: 'bank', away: 42, rise: 1.5, shortest: 260 },
];

const SOURCE_STYLES = {
  // Only water: a flat sheet that lies in the land. The river's bed and banks are land.
  nile: { edges: [[-200, 0], [-100, 0], [0, 0], [100, 0], [200, 0]], textures: ['water', 'water', 'water', 'water'], shoulder: 0, blend: 0 },
};
/** Plain land, to compare only the curves with the survey. */
const PLAIN = [{ name: 'plain', color: [128, 128, 128] }];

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

/** Today's river: its middle line, and for every pixel how many metres it is from the water (below 0 is in it).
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
  return { nile, away };
}

/** Turns today's river back into land. The gap is filled like a sheet that is stretched from bank to bank.
 * @param {Sheet} raw @param {Sheet} away metres to today's water @param {River} today @returns {Sheet} */
function fillToday(raw, away, today) {
  const { width, height, values } = raw;
  const filled = Float32Array.from(values);
  /** @type {number[]} */
  const spots = [];
  // Its banks slope for a while, and ponds beside it are old pieces of its bed.
  for (let row = 1; row < height - 1; row++) {
    const { level } = readRiver(today, toWorld(0, row).z);
    for (let column = 1; column < width - 1; column++) {
      const spot = row * width + column;
      if (away.values[spot] > 75 && !(away.values[spot] < 900 && values[spot] < level + 1.5)) continue;
      spots.push(spot);
      filled[spot] = 19; // a fair first guess, so that it settles sooner
    }
  }
  for (let pass = 0; pass < 500; pass++) for (const spot of spots) {
    const around = (filled[spot - 1] + filled[spot + 1] + filled[spot - width] + filled[spot + width]) / 4;
    filled[spot] += (around - filled[spot]) * 1.85;
  }
  return { width, height, values: filled };
}

/** A smooth line through points, with a spot every 40 m or so. @param {number[][]} points @returns {Spot[]} */
function bendThrough(points) {
  const at = (/** @type {number} */ i) => points[clamp(i, 0, points.length - 1)];
  const spots = points.slice(1).flatMap((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const count = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 40);
    return Array.from({ length: count }, (_, n) => {
      const t = n / count;
      const mix = (/** @type {number} */ k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      return { x: mix(0), z: mix(1) };
    });
  });
  const [x, z] = points[points.length - 1];
  return [...spots, { x, z }];
}

/** Lays the old branches into the land. The water stands as high as today's river at the same place. @param {Sheet} raw @param {River} today
 * @returns {{ rivers: { name: string, river: River }[], away: Sheet }} away: metres to the water for every pixel; below 0 is in it, and far from all of it just a big number */
function layBranches(raw, today) {
  const { width, height } = raw;
  const away = mapSheet(raw, () => 2000);
  const rivers = BRANCHES.map(({ name, halfWidth, known, followToday, points }) => {
    const ends = (/** @type {(z: number) => boolean} */ test) => today.filter(({ z }) => test(z)).map(({ x, z }) => [x, z]);
    let course = followToday ? [...ends((z) => z > followToday.south), ...points, ...ends((z) => z < followToday.north)] : points;
    for (let pass = 0; pass < 14; pass++) course = course.map((spot, i) => {
      if (!i || i === course.length - 1 || (spot[1] >= known[0] && spot[1] <= known[1])) return spot;
      return [0, 1].map((n) => (course[i - 1][n] + spot[n] * 2 + course[i + 1][n]) / 4);
    });
    const line = bendThrough(course);
    // Each short piece measures the pixels around it.
    const REACH = halfWidth + 500;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const [low, high] = [toPixel(Math.min(a.x, b.x) - REACH, Math.min(a.z, b.z) - REACH), toPixel(Math.max(a.x, b.x) + REACH, Math.max(a.z, b.z) + REACH)];
      const length = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
      for (let row = Math.max(0, Math.floor(low.row)); row <= Math.min(height - 1, high.row); row++) for (let column = Math.max(0, Math.floor(low.column)); column <= Math.min(width - 1, high.column); column++) {
        const { x, z } = toWorld(column, row);
        const t = clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / length, 0, 1);
        const spot = row * width + column;
        away.values[spot] = Math.min(away.values[spot], Math.hypot(a.x + (b.x - a.x) * t - x, a.z + (b.z - a.z) * t - z) - halfWidth);
      }
    }
    /** @type {River} */
    const river = [];
    let walked = NILE.spacing;
    line.forEach((spot, i) => {
      if (i) walked += gap(spot, line[i - 1]);
      if (walked < NILE.spacing && i < line.length - 1) return;
      walked = 0;
      river.push({ ...spot, halfWidth: halfWidth + NILE.margin + NILE.ragged.reduce((sum, { amount }) => sum + amount, 0), level: readRiver(today, spot.z).level });
    });
    if (gap(river[river.length - 1], river[river.length - 2]) < NILE.spacing / 2) river.splice(-2, 1);
    return { name, river };
  });
  return {
    rivers,
    away: mapSheet(away, (value, spot) => {
      const { x, z } = toWorld(spot % width, Math.floor(spot / width));
      return value + NILE.ragged.reduce((sum, { scale, amount }) => sum + valueNoise(x / scale + 9.3, z / scale - 4.1) * amount, 0);
    }),
  };
}

/** From south to north. halfWidth is that of the whole sheet of water, in metres; level is the height of the water.
 * @typedef {{ x: number, z: number, halfWidth: number, level: number }[]} River */

/** The river at some distance north or south. @param {River} nile @param {number} z */
function readRiver(nile, z) {
  const found = nile.findIndex((point) => point.z <= z);
  const next = found < 0 ? nile.length - 1 : Math.max(1, found); // past its north end, the last piece counts
  const [a, b] = [nile[next - 1], nile[next]];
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
// CHECKING
// ============================================================================

/** @typedef {{ name?: string, grid: number, closed?: boolean, points: number[][] }} Chain */

/** How much the land is stretched at a height. @param {number} height */
const stretchAt = (height) => /** @type {number[]} */ (DESERT.findLast(([from]) => height >= from) ?? DESERT[0])[1];

/** Height in the game of a height in the survey. @param {number} height */
const toBold = (height) => DESERT.reduce((sum, [from, stretch], i) => sum + clamp(height - from, 0, (DESERT[i + 1]?.[0] ?? Infinity) - from) * stretch, 0);

const CHECK = { spacing: 64, side: 32 }; // the land is compared on a 64 m grid, in squares of 32 x 32 spots

/** Builds some squares of land and returns their heights. Runs in several threads at once. @param {Uint8Array} file @param {Spot[]} squares */
async function buildSquares(file, squares) {
  const terrain = await loadTerrain(file, PLAIN);
  const half = (CHECK.side * CHECK.spacing * SCALE) / 2;
  const built = [];
  for (const { x, z } of squares) {
    const [startX, startZ] = [x * SCALE, z * SCALE];
    await terrain.prepare(startX + half, startZ + half, half);
    built.push(terrain.sampler.sampleGrid({ side: CHECK.side, spacing: CHECK.spacing * SCALE, startX, startZ }).heights.map((height) => height / SCALE));
  }
  return built;
}

/** Height of the built land minus height of the picture, in survey metres.
 * @param {any} source @param {Sheet} land @param {Sheet} away */
async function measureErrors(source, land, away) {
  const file = await packTerrain(joinSources([source]));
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
 * @param {Awaited<ReturnType<typeof measureErrors>>} errors @param {Sheet} land @param {Sheet} away @returns {Chain[]} */
function fixErrors(errors, land, away) {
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
    if (best.spots.length) fixes.push(toChain({ spots: best.spots, closed: false }, heightAt));
  }
  return fixes;
}

/** @param {Line} line @param {(spot: Spot) => number} heightAt @returns {Chain} */
function toChain({ spots, closed }, heightAt) {
  const round = (/** @type {number} */ value) => Math.round(value / POINT_GRID) * POINT_GRID;
  return {
    grid: POINT_GRID,
    ...(closed ? { closed } : {}),
    points: spots.map((spot) => [round(spot.x), round(spot.z), Math.round(heightAt(spot) * 4) / 4]),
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
  const today = traceNile(survey);
  const land = blur(cleanLand(fillToday(survey, today.away, today.nile), today.nile), 0.8);
  const { rivers, away } = layBranches(survey, today.nile);
  const read = (/** @type {Sheet} */ sheet, /** @type {Spot} */ { x, z }) => {
    const { column, row } = toPixel(x, z);
    return readSheet(sheet, column, row);
  };

  const banks = BANKS.flatMap(({ name, away: distance, rise, shortest }) => traceLevel(away, distance)
    .flatMap((line) => spacePoints(line, shortest))
    .map((line) => ({ ...(name && { name }), ...toChain(line, (spot) => readRiver(today.nile, spot.z).level + rise) })));
  const lines = LEVELS.flatMap((level) => traceLevel(land, level)
    .flatMap((line) => keepParts(line, (spot) => read(away, spot) > NILE.clearance))
    .flatMap((line) => spacePoints(line))
    .map((line) => toChain(line, () => toBold(level))));

  const source = {
    note: 'Made by tools/traceHeightmap.js from Memphis_Region_Heightmap_16bit.png. Tracing again replaces this file: put hand-made terrain in another one. World (0, 0) is Memphis. The Nile is that of the New Kingdom, with two branches; see BRANCHES.',
    scale: SCALE,
    styles: SOURCE_STYLES,
    chains: [...banks, ...lines],
    shapes: rivers.map(({ name, river }) => ({
      name,
      style: 'nile',
      points: river.map(({ x, z, halfWidth, level }) => [Math.round(x), Math.round(z), Math.round(level * 8) / 8, Math.round((halfWidth / NILE.sheetHalf) * 20) / 20]),
    })),
  };
  for (const { name, river } of rivers) console.log(`${name}: ${river.length} points, water at ${river[0].level.toFixed(1)} to ${river[river.length - 1].level.toFixed(1)} m`);

  for (let round = 0; ; round++) {
    const errors = await measureErrors(source, land, away);
    const sizes = errors.map(({ error }) => Math.abs(error)).sort((a, b) => a - b);
    const typical = Math.sqrt(sizes.reduce((sum, size) => sum + size * size, 0) / sizes.length);
    const points = source.chains.reduce((sum, chain) => sum + chain.points.length, 0);
    console.log(`${source.chains.length} curves, ${points} points: typical error ${typical.toFixed(2)} m, 99% within ${sizes[Math.floor(sizes.length * 0.99)].toFixed(1)} m, worst ${sizes.at(-1)?.toFixed(1)} m`);
    if (round === FIX_ROUNDS) break;
    source.chains.push(...fixErrors(errors, land, away));
  }

  // One curve per line keeps the file readable and its Git history small.
  const list = (/** @type {object[]} */ entries) => `[\n${entries.map((entry) => `    ${JSON.stringify(entry)}`).join(',\n')}\n  ]`;
  const text = `{
    "note": ${JSON.stringify(source.note)},
    "scale": ${source.scale},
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
