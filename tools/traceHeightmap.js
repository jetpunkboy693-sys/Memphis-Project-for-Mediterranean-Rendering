// Heightmap tracer: turns a measured height picture into curves the engine can use.
// Run with: npm run trace, then: npm run points. It writes assets/terrain/source/memphisGiza.json and
// replaces it completely, so put hand-made terrain in another file in that folder.
//
// Order of work: read the picture -> find today's Nile, fill it in and lay out the ancient one -> clean out other
// modern things -> trace height lines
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
  file: new URL('../../References/Terrain_Data/Memphis_Giza_Heightmap_16bit.png', import.meta.url),
  maxHeight: 200, // metres at full white
  emptyRows: 72, // the survey tile stops at 30 degrees north; the rows above it are blank
  west: 31.0798611, // degrees, from the .aux.xml file beside the picture
  north: 30.0201389,
  step: 1 / 3600,
};
const ORIGIN = { latitude: 29.8445, longitude: 31.2508 }; // Memphis (Mit Rahina) becomes world (0, 0)
const METRES_PER_DEGREE = { latitude: 110850, longitude: 96560 }; // at this latitude

const LEVELS = [16, 18, 20, 22, 24, 27, 30, 35, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190];
const POINT_SPACING = 160; // metres between points along a height line. Even spacing keeps the curves calm
const POINT_GRID = 8; // metres; must be one of GRIDS in terrainDecompresser.js
const SHORTEST_LINE = 700; // metres; smaller rings are dropped
const LARGEST_ERROR = 3.5; // metres; anything worse gets an extra curve
const FIX_ROUNDS = 2; // more rounds hardly help

/** Makes the land bolder, like a game world: everything above the floodplain grows by `gain`. The floodplain and the rivers
 * keep their real heights. From `from` to `full` metres the change comes in gradually. */
const BOLD = { gain: 1.7, from: 22, full: 32 };
/** The game's land is this many times bigger than the real one, in every direction. This file works in real metres;
 * the number goes into the source file, and npm run points applies it. After changing it, move the PLACES in config.js too. */
const SCALE = 2;
const NILE = { lowest: 13, highest: 15.7, halfWidth: 200, bankHeight: 3.5, spacing: 480, clearance: 70 };

/**
 * The Nile in the New Kingdom, about 1500-1100 BC, from south to north. Memphis stood between two branches.
 * Positions are world metres, read off two published maps that were fitted to known places (errors about 100-300 m):
 * - J. Bunbury 2013, Studia Quaternaria 30(2), figure 5F, from about 140 boreholes: both branches near Memphis, z from -5900 to 1600.
 * - E. Ghoneim and others 2024, the "Ahramat Branch": the western branch all the way to Giza. 200-700 m wide in its prime.
 * Everything marked "guess" is on neither map; it only joins the known parts smoothly.
 */
const ANCIENT = {
  joinToday: -12800, // north of this z the main branch follows today's river (guess)
  main: {
    halfWidth: 280,
    points: [
      [560, 4825], [330, 4000], [210, 3200], [230, 2400], // guess
      [391, 1623], [750, 873], [1157, 123], [1430, -627], [1493, -1377], [1282, -2127], [922, -2877], [610, -3627], [500, -4377], [586, -5127], [797, -5877],
      [1060, -6600], [1260, -7400], [1330, -8200], [1250, -9000], [1040, -9800], [720, -10550], [330, -11250], [-150, -11900], [-640, -12450], // guess
    ],
  },
  west: {
    halfWidth: 120, // it was already shrinking by then
    points: [
      [-1640, 4825], [-1590, 4100], [-1520, 3400], [-1490, 2700], [-1480, 2100], [-1450, 1550], [-1330, 873], [-1150, 123], [-980, -627], [-830, -1377], [-640, -2127],
      [-490, -2877], [-580, -3627], [-945, -4377], [-1500, -5000], [-2300, -5450], [-3000, -5950], [-3650, -6450], [-4300, -7050], [-4950, -7650], [-5471, -8235],
      [-5950, -8863], [-6373, -9490], [-6700, -10200], [-7050, -10900], [-7500, -11500], [-7961, -12000], [-8400, -12600], [-8700, -13255], [-8880, -14000],
      [-8900, -14800], [-8920, -15600], [-8950, -16400], [-9000, -17100], // guess
    ],
  },
};

const SOURCE_STYLES = {
  nile: {
    edges: [[-200, 0], [-188, -0.6], [-176, -2.6], [-164, -3.8], [-82, -3.8], [0, -3.8], [82, -3.8], [164, -3.8], [176, -2.6], [188, -0.6], [200, 0]],
    textures: ['sand', 'mud', 'mud', 'water', 'water', 'water', 'water', 'mud', 'mud', 'sand'],
    color: '#839a56', roughness: 0.02, grass: 1, shoulder: 16, blend: 70,
  },
};
const profile = (/** @type {string} */ name) => PROFILES.findIndex((entry) => entry.name === name);
const SOURCE_LOOKS = {
  floodplain: { color: '#7f9653', roughness: 0.015, grass: 1 },
  desertEdge: { color: '#dbc090', roughness: 0.12, dunes: 0.5 },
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
  z: (ORIGIN.latitude - PICTURE.north + PICTURE.step * (PICTURE.emptyRows + 0.5)) * METRES_PER_DEGREE.latitude,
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

/** @param {Sheet} raw */
function cleanLand(raw) {
  // Two quarries go below the river; nothing natural here does.
  const filled = removePits(mapSheet(raw, (value) => (value < NILE.lowest ? 0 : value)), 14);
  const whole = mapSheet(raw, (value, spot) => (value < NILE.lowest ? filled.values[spot] : value));
  const open = blur(removeBumps(whole, 1), 1.3); // desert: keep the real shapes
  const town = blur(removeBumps(whole, 5), 3.5); // built-up land: keep only the broad ground
  const broad = blur(removeBumps(whole, 8), 6);
  // Towns and fields fill the low valley. On the east bank they climb to about 80 m.
  return mapSheet(open, (value, spot) => {
    const column = spot % raw.width;
    const row = Math.floor(spot / raw.width);
    const isEast = column > lerp(560, 800, clamp(row / 330, 0, 1));
    const edge = isEast ? 75 : 32;
    return lerp(town.values[spot], value, smooth(clamp((broad.values[spot] - edge) / 15, 0, 1)));
  });
}

// ============================================================================
// NILE
// The survey levels open water, so the river is wherever the picture is perfectly flat at river height.
// ============================================================================

/** Today's river. @param {Sheet} raw @returns {River} */
function traceNile(raw) {
  const { width, height } = raw;
  const low = slide(raw, 1, lowest);
  const high = slide(raw, 1, highest);
  const water = mapSheet(raw, (value, spot) =>
    Number(high.values[spot] - low.values[spot] < 0.05 && value > NILE.lowest && value < NILE.highest));
  const joined = removePits(water, 3).values; // bridges cut the river in two; close those gaps

  // How far each water pixel is from land, in pixels. The two passes of a classic distance map.
  const room = new Float32Array(joined.length);
  const reach = (/** @type {number} */ spot, /** @type {number[][]} */ steps) => {
    if (!joined[spot]) return 0;
    const column = spot % width;
    const row = Math.floor(spot / width);
    return Math.min(room[spot], ...steps.map(([stepX, stepZ]) => {
      const inside = column + stepX >= 0 && column + stepX < width && row + stepZ >= 0 && row + stepZ < height;
      return inside ? room[spot + stepX + stepZ * width] + Math.hypot(stepX, stepZ) : Infinity; // the picture's edge is no bank
    }));
  };
  room.fill(1e6);
  for (let spot = 0; spot < room.length; spot++) room[spot] = reach(spot, [[-1, 0], [-1, -1], [0, -1], [1, -1]]);
  for (let spot = room.length - 1; spot >= 0; spot--) room[spot] = reach(spot, [[1, 0], [1, 1], [0, 1], [-1, 1]]);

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
  let spot = (height - 1) * width;
  for (let next = spot; next < room.length; next++) if (cost[next] < cost[spot]) spot = next;
  if (cost[spot] === Infinity) throw new Error('The river does not run from the top to the bottom of the picture');
  /** @type {{ x: number, z: number, halfWidth: number, level: number }[]} */
  const path = [];
  for (; spot >= 0; spot = cameFrom[spot]) {
    path.push({ ...toWorld(spot % width, Math.floor(spot / width)), halfWidth: room[spot] * ((PIXEL.x + PIXEL.z) / 2), level: raw.values[spot] });
  }

  // One point every so often, each the average of the path around it. Only ever downhill to the north.
  const points = [];
  let walked = NILE.spacing;
  let level = Infinity;
  for (let i = 0; i < path.length; i++) {
    if (i) walked += gap(path[i], path[i - 1]);
    if (walked < NILE.spacing && i < path.length - 1) continue;
    walked = 0;
    const around = path.slice(Math.max(0, i - 7), i + 8);
    const average = (/** @type {'x' | 'z' | 'halfWidth'} */ name) => around.reduce((sum, point) => sum + point[name], 0) / around.length;
    level = Math.min(level, ...around.map((point) => point.level));
    points.push({ x: average('x'), z: average('z'), halfWidth: Math.max(average('halfWidth'), 90), level });
  }
  // The last piece can come out very short, which would kink the curve.
  if (gap(points[points.length - 1], points[points.length - 2]) < NILE.spacing / 2) points.splice(-2, 1);
  return points;
}

/** From south to north. halfWidth is in metres, level is the height of the water. @typedef {{ x: number, z: number, halfWidth: number, level: number }[]} River */

/** Turns today's river back into land, down to where the ancient one takes over. The gap is filled like a sheet stretched from bank to bank.
 * @param {Sheet} raw @param {River} today @returns {Sheet} */
function fillToday(raw, today) {
  const { width, height, values } = raw;
  const low = slide(raw, 1, lowest);
  const high = slide(raw, 1, highest);
  const water = mapSheet(raw, (value, spot) =>
    Number(value < NILE.lowest || (high.values[spot] - low.values[spot] < 0.05 && value < NILE.highest)));
  const wide = slide(water, 4, highest).values; // also the sloping banks and the islands' edges
  const spots = [];
  const filled = Float32Array.from(values);
  for (let row = 1; row < height - 1; row++) for (let column = 1; column < width - 1; column++) {
    const place = toWorld(column, row);
    if (place.z < ANCIENT.joinToday) continue;
    const away = distToRiver(today, place);
    if (away > 60 && !(wide[row * width + column] && away < 1500)) continue;
    spots.push(row * width + column);
    filled[row * width + column] = 20; // a fair first guess, so it settles sooner
  }
  for (let pass = 0; pass < 400; pass++) for (const spot of spots) {
    const around = (filled[spot - 1] + filled[spot + 1] + filled[spot - width] + filled[spot + width]) / 4;
    filled[spot] += (around - filled[spot]) * 1.8;
  }
  return { width, height, values: filled };
}

/** Gives an ancient branch its water level: just under the lowest land nearby, and never uphill on its way north.
 * @param {{ halfWidth: number, points: number[][] }} branch @param {Sheet} land @returns {River} */
function layRiver({ halfWidth, points }, land) {
  let level = Infinity;
  return points.map(([x, z]) => {
    const { column, row } = toPixel(x, z);
    for (let stepZ = -12; stepZ <= 12; stepZ += 3) for (let stepX = -12; stepX <= 12; stepX += 3) {
      level = Math.min(level, readSheet(land, column + stepX, row + stepZ) - NILE.bankHeight);
    }
    return { x, z, halfWidth, level };
  });
}

/** Metres to the nearest bank of any river; below 0 in the water. @param {River[]} rivers @param {Spot} spot */
const distToWater = (rivers, spot) => Math.min(...rivers.map((river) => distToRiver(river, spot)));

/** @param {River} nile @param {Spot} spot */
function distToRiver(nile, spot) {
  let best = Infinity;
  for (let i = 1; i < nile.length; i++) {
    const [a, b] = [nile[i - 1], nile[i]];
    const t = clamp(((spot.x - a.x) * (b.x - a.x) + (spot.z - a.z) * (b.z - a.z)) / gap(a, b) ** 2, 0, 1);
    best = Math.min(best, gap(spot, { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }) - lerp(a.halfWidth, b.halfWidth, t));
  }
  return best;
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

/** Calms a line, then places points at even distances. Lines that are too short vanish. @param {Line} line @returns {Line[]} */
function spacePoints({ spots, closed }) {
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
  if (length < SHORTEST_LINE) return [];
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

const FIELDS = { highest: 25, narrowest: 5 }; // metres, and pixels to each side (about 150 m)

/** Marks the valley floor, where the Nile brought water and mud: low land that is broad and joined to Memphis.
 * Hollows in the desert and narrow wadis can be just as low, but nothing grows there. @param {Sheet} land @returns {Sheet} 1 = valley floor */
function findValley(land) {
  const { width, height } = land;
  const low = mapSheet(land, (value) => Number(value < FIELDS.highest));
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

/** @param {Sheet} land */
function createPainter(land) {
  const valley = findValley(land);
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
    const steep = readSheet(slope, column, row);
    if (steep > 0.17) return 'cliff';
    if (steep > 0.06 && height > FIELDS.highest) return 'scarp';
    if (height < FIELDS.highest && readSheet(valley, column, row) > 0.5) return 'floodplain';
    return height < 55 ? 'desertEdge' : 'plateau';
  };
}

// ============================================================================
// CHECKING
// ============================================================================

/** @typedef {{ grid: number, closed?: boolean, look: string, points: (number | string)[][] }} Chain */

/** Height in the game of a height in the survey. @param {number} height */
function toBold(height) {
  const { gain, from, full } = BOLD;
  const inside = clamp(height, from, full) - from;
  return height + (gain - 1) * (inside ** 2 / (2 * (full - from)) + Math.max(0, height - full));
}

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
 * @param {any} source @param {Sheet} land @param {River[]} rivers */
async function measureErrors(source, land, rivers) {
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
    if (spot.x > far.x || spot.z > far.z || distToWater(rivers, spot) < NILE.clearance) return;
    const { column, row } = toPixel(spot.x, spot.z);
    const real = readSheet(land, column, row);
    const stretch = toBold(real + 0.5) - toBold(real - 0.5);
    errors.push({ ...spot, error: (height - toBold(real)) / stretch });
  }));
  return errors;
}

/** Short extra curves where the land is most wrong. Each follows the direction in which the land changes least,
 * so it runs along a ridge or a valley instead of across it.
 * @param {Awaited<ReturnType<typeof measureErrors>>} errors @param {Sheet} land @param {(spot: Spot) => string} paint
 * @param {River[]} rivers @returns {Chain[]} */
function fixErrors(errors, land, paint, rivers) {
  /** @type {Chain[]} */
  const fixes = [];
  /** @type {Spot[]} */
  const done = [];
  const heightAt = (/** @type {Spot} */ spot) => {
    const { column, row } = toPixel(spot.x, spot.z);
    return toBold(readSheet(land, column, row));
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
      if (!spots.every((near) => isInside(near) && distToWater(rivers, near) > NILE.clearance)) continue;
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
  const height = picture.height - PICTURE.emptyRows;
  /** @type {Sheet} */
  const raw = {
    width: picture.width,
    height,
    values: Float32Array.from({ length: picture.width * height }, (_, i) => (picture.read(i + PICTURE.emptyRows * picture.width) / 65535) * PICTURE.maxHeight),
  };
  const today = traceNile(raw);
  const land = cleanLand(fillToday(raw, today));
  const main = layRiver(ANCIENT.main, land);
  const north = today.filter(({ z }) => z < ANCIENT.joinToday);
  main.forEach((point) => (point.level = Math.max(point.level, north[0].level))); // water never has to climb into today's bed
  const rivers = [[...main, ...north], layRiver(ANCIENT.west, land)];
  const paint = createPainter(land);

  const lines = LEVELS.flatMap((level) => traceLevel(land, level)
    .flatMap((line) => keepParts(line, (spot) => distToWater(rivers, spot) > NILE.clearance))
    .flatMap(spacePoints)
    .map((line) => toChain(line, () => toBold(level), paint)));

  const source = {
    note: 'Made by tools/traceHeightmap.js from Memphis_Giza_Heightmap_16bit.png. Tracing again replaces this file: put hand-made terrain in another one. World (0, 0) is Memphis. The Nile runs as it did in the New Kingdom; sources are in the tool.',
    scale: SCALE,
    looks: SOURCE_LOOKS,
    styles: SOURCE_STYLES,
    chains: lines,
    shapes: rivers.map((river, n) => ({
      name: ['nile', 'westernBranch'][n],
      style: 'nile',
      points: river.map(({ x, z, halfWidth, level }, i) => [
        Math.round(x), Math.round(z), Math.round((level + NILE.bankHeight) * 4) / 4,
        Math.round((halfWidth / NILE.halfWidth) * 20) / 20, i === 0 || i === river.length - 1 ? 0 : 1,
      ]),
    })),
  };

  for (let round = 0; ; round++) {
    const errors = await measureErrors(source, land, rivers);
    const sizes = errors.map(({ error }) => Math.abs(error)).sort((a, b) => a - b);
    const typical = Math.sqrt(sizes.reduce((sum, size) => sum + size * size, 0) / sizes.length);
    const points = source.chains.reduce((sum, chain) => sum + chain.points.length, 0);
    console.log(`${source.chains.length} curves, ${points} points: typical error ${typical.toFixed(2)} m, 99% within ${sizes[Math.floor(sizes.length * 0.99)].toFixed(1)} m, worst ${sizes.at(-1)?.toFixed(1)} m`);
    if (round === FIX_ROUNDS) break;
    source.chains.push(...fixErrors(errors, land, paint, rivers));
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
