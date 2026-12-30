// Procedural generator: turns terrain info into everything a chunk draws.
// Order of work: curves -> shapes -> ground -> chunks. terrainDecompresser.js reads the file.
// There is no three.js here, so it also runs in a background worker and in tests.
import { CHUNK, SHAPE, TERRAIN, TEXTURE_SIZE } from './config.js';
import { clamp, gridKey, lerp, smooth, toLinear } from './shorthands.js';
import { linkTo, openTerrain, REGION_SIZE } from './terrainDecompresser.js';

/** @typedef {import('./terrainDecompresser.js').TerrainPoint} TerrainPoint */
/** @typedef {import('./terrainDecompresser.js').Curve} Curve */
/** @typedef {import('./terrainDecompresser.js').ShapeStyle} ShapeStyle */
/** @typedef {import('./terrainDecompresser.js').ShapeLine} ShapeLine */

// ============================================================================
// CURVES
// Turns linked points into averaged bezier curves, cut into short straight pieces.
// ============================================================================

/**
 * @typedef {{ ax: number, az: number, ay: number, bx: number, bz: number, by: number,
 *   length: number, color: number[], roughness: number }} CurvePiece
 */

/**
 * A point P that touches A and B owns one quadratic bezier: A -> P -> B.
 * The control handle is placed so the curve really passes through P (at t = 0.5).
 * @param {number} a @param {number} p @param {number} b @param {number} t
 */
function bezierThrough(a, p, b, t) {
  const handle = 2 * p - (a + b) / 2;
  return (1 - t) * (1 - t) * a + 2 * t * (1 - t) * handle + t * t * b;
}

/** Only the parts of a point that a curve needs. @typedef {{ x: number, z: number, y: number, links: number[] }} LinkedSpot */

/**
 * Where does the curve owned by `owner` say the link towards `other` runs?
 * @param {LinkedSpot[]} points @param {number} owner @param {number} other
 * @param {number} t 0 at owner, 1 at other
 * @returns {number[] | null} x, z, y; or null when the owner has no curve on this link
 */
function estimateLink(points, owner, other, t) {
  const point = points[owner];
  if (point.links.length !== 2 || !point.links.includes(other)) return null;
  const far = points[point.links[0] === other ? point.links[1] : point.links[0]];
  const near = points[other];
  return /** @type {const} */ (['x', 'z', 'y']).map((axis) =>
    bezierThrough(far[axis], point[axis], near[axis], 0.5 + t / 2),
  );
}

/**
 * Neighbouring points both own a curve over the link between them, and the two rarely agree.
 * Average them, trusting each curve most near its own point. This leaves no kinks.
 * @param {LinkedSpot[]} points @param {number} a @param {number} b @param {number} t
 */
export function sampleLink(points, a, b, t) {
  const fromA = estimateLink(points, a, b, t);
  const fromB = estimateLink(points, b, a, 1 - t);
  if (fromA && fromB) return fromA.map((value, i) => lerp(value, fromB[i], t));
  if (fromA || fromB) return /** @type {number[]} */ (fromA ?? fromB);
  // Neither end has two links, so this is a lone pair: a straight line.
  const start = points[a];
  const end = points[b];
  return [lerp(start.x, end.x, t), lerp(start.z, end.z, t), lerp(start.y, end.y, t)];
}

/** @param {Curve[]} curves @returns {CurvePiece[]} */
export function buildCurves(curves) {
  return curves.flatMap(({ points, first, last }) => {
    if (points.length === 1) return [holdSpot(points[0])];
    /** @type {CurvePiece[]} */
    const pieces = [];
    for (let i = first; i < last; i++) pieces.push(...cutLink(points, i, (i + 1) % points.length));
    return pieces;
  });
}

/** A lone point: a curve with no length. @param {TerrainPoint} point @returns {CurvePiece} */
const holdSpot = ({ x, z, y, color, roughness }) =>
  ({ ax: x, az: z, ay: y, bx: x, bz: z, by: y, length: 0, color: toLinear(color), roughness });

/** @param {TerrainPoint[]} points @param {number} start @param {number} end */
function cutLink(points, start, end) {
  const a = points[start];
  const b = points[end];
  const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / TERRAIN.curveStep));
  /** @type {CurvePiece[]} */
  const pieces = [];
  let last = sampleLink(points, start, end, 0);
  for (let i = 1; i <= count; i++) {
    const next = sampleLink(points, start, end, i / count);
    const middle = (i - 0.5) / count;
    pieces.push({
      ax: last[0], az: last[1], ay: last[2],
      bx: next[0], bz: next[1], by: next[2],
      length: Math.hypot(next[0] - last[0], next[1] - last[1]),
      color: toLinear(a.color.map((channel, c) => lerp(channel, b.color[c], middle))),
      roughness: lerp(a.roughness, b.roughness, middle),
    });
    last = next;
  }
  return pieces;
}

// ============================================================================
// SHAPES: PATHS AND PARTS
// Turns a shape's few points into a smooth line of stations, then cuts it into parts.
// A station is one cross-section of the shape. Neighbouring parts share a station, so they always join.
// ============================================================================

/**
 * rightX, rightZ point to the right of travel. slope is metres climbed per metre. along is metres from the start.
 * @typedef {{ x: number, z: number, y: number, width: number, depth: number,
 *   rightX: number, rightZ: number, slope: number, along: number }} Station
 */
/** @typedef {{ stations: Station[], isStart: boolean, isEnd: boolean, x: number, z: number, radius: number }} ShapePart */
/** radius covers the middle line only. reach is how far from it the shape can touch the ground.
 * id and order: a long shape is stored in pieces, one per region. Pieces with the same id are one shape.
 * @typedef {{ id: number, order: number, style: ShapeStyle, parts: ShapePart[], reach: number }} Shape */

/** @param {ShapeLine} line @param {ShapeStyle[]} styles @returns {Shape} */
export function buildShape(line, styles) {
  const style = styles[line.style];
  const stations = placeStations(line);
  const parts = [];
  for (let first = 0; first < stations.length - 1; first += SHAPE.partSteps) {
    parts.push(makePart(stations.slice(first, first + SHAPE.partSteps + 1), {
      isStart: !line.closed && line.first === 0 && first === 0,
      isEnd: !line.closed && line.last === line.points.length - 1 && first + SHAPE.partSteps === stations.length - 1,
    }));
  }
  const widest = Math.max(...stations.map((station) => station.width));
  const rim = Math.max(...style.edges.map(([across]) => Math.abs(across)));
  return { id: line.id, order: line.order, style, parts, reach: rim * widest + style.shoulder + style.blend };
}

/** Joins the pieces of each shape again. The order never depends on what was loaded first.
 * @param {Shape[]} pieces @returns {Shape[]} */
function joinShapes(pieces) {
  /** @type {Shape[]} */
  const shapes = [];
  for (const piece of [...pieces].sort((a, b) => a.id - b.id || a.order - b.order)) {
    const last = shapes[shapes.length - 1];
    if (last?.id !== piece.id) shapes.push({ ...piece });
    else Object.assign(last, { parts: [...last.parts, ...piece.parts], reach: Math.max(last.reach, piece.reach) });
  }
  return shapes;
}

/** @param {ShapeLine} line @returns {Station[]} */
function placeStations({ points, closed, first, last, along }) {
  const count = points.length;
  const linked = points.map((point, i) => ({ ...point, links: linkTo(i, count, closed) }));

  /** Every link gets a whole number of parts, so part borders always fall on a station. @param {number} from @returns {Station[]} */
  const cutIntoStations = (from) => {
    const to = (from + 1) % count;
    const steps = Math.max(1, Math.round(measureLink(linked, from, to) / (SHAPE.stepLength * SHAPE.partSteps))) * SHAPE.partSteps;
    return Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps;
      const [x, z, y] = sampleLink(linked, from, to, t);
      const width = lerp(points[from].width, points[to].width, t);
      const depth = lerp(points[from].depth, points[to].depth, t);
      return { x, z, y, width, depth, rightX: 0, rightZ: 0, slope: 0, along };
    });
  };
  const stations = cutIntoStations(first);
  for (let from = first + 1; from < last; from++) stations.push(...cutIntoStations(from).slice(1));

  // Direction of travel, from the stations before and after. Where the shape carries on in
  // another region, that region's nearest station is used, so both sides turn the same way.
  const end = stations.length - 1;
  const beforeFirst = closed ? stations[end - 1] : first > 0 ? /** @type {Station} */ (cutIntoStations(first - 1).at(-2)) : stations[0];
  const afterLast = closed ? stations[1] : last < count - 1 ? cutIntoStations(last)[1] : stations[end];
  stations.forEach((station, i) => {
    const before = i > 0 ? stations[i - 1] : beforeFirst;
    const after = i < end ? stations[i + 1] : afterLast;
    const travelX = after.x - before.x;
    const travelZ = after.z - before.z;
    const length = Math.hypot(travelX, travelZ);
    station.rightX = -travelZ / length;
    station.rightZ = travelX / length;
    station.slope = (after.y - before.y) / length;
    if (i > 0) station.along = stations[i - 1].along + Math.hypot(station.x - stations[i - 1].x, station.z - stations[i - 1].z);
  });

  // A loop stretches its texture slightly to fit a whole number of repeats, so the ends match.
  if (closed) {
    const total = stations[end].along;
    const stretch = (Math.max(1, Math.round(total / TEXTURE_SIZE.metres)) * TEXTURE_SIZE.metres) / total;
    stations.forEach((station) => (station.along *= stretch));
  }
  return stations;
}

/** @param {LinkedSpot[]} points @param {number} from @param {number} to */
function measureLink(points, from, to) {
  let length = 0;
  let [lastX, lastZ] = sampleLink(points, from, to, 0);
  for (let step = 1; step <= 16; step++) {
    const [x, z] = sampleLink(points, from, to, step / 16);
    length += Math.hypot(x - lastX, z - lastZ);
    [lastX, lastZ] = [x, z];
  }
  return length;
}

/** @param {Station[]} stations @param {{ isStart: boolean, isEnd: boolean }} ends @returns {ShapePart} */
function makePart(stations, ends) {
  const { x, z } = stations[SHAPE.partSteps / 2];
  const radius = Math.max(...stations.map((station) => Math.hypot(station.x - x, station.z - z)));
  return { stations, ...ends, x, z, radius };
}

/** Both rims of every shape, as curve pieces. They teach the land around a shape to meet it.
 * @param {Shape[]} shapes @returns {CurvePiece[]} */
export function traceRims(shapes) {
  const stride = 4;
  return shapes.flatMap(({ style, parts }) => {
    const color = toLinear(style.color);
    const { roughness } = style;
    return [style.edges[0], style.edges[style.edges.length - 1]].flatMap(([across, height]) =>
      parts.flatMap(({ stations }) => {
        const rim = stations.filter((_, i) => i % stride === 0).map((station) => ({
          x: station.x + station.rightX * across * station.width,
          z: station.z + station.rightZ * across * station.width,
          y: station.y + height * station.depth,
        }));
        return rim.slice(1).map((end, i) => ({
          ax: rim[i].x, az: rim[i].z, ay: rim[i].y,
          bx: end.x, bz: end.z, by: end.y,
          length: Math.hypot(end.x - rim[i].x, end.z - rim[i].z),
          color,
          roughness,
        }));
      }));
  });
}

// ============================================================================
// SHAPES: MESH
// Builds the vertices of one part of a shape, for the chunk that owns it.
// ============================================================================

/** surface holds the texture position and the texture number of each vertex.
 * @typedef {{ positions: Float32Array, normals: Float32Array, surface: Float32Array, strips: number,
 *   centre: number[], radius: number }} PartShape */

// Vertices sit on a 1/64 m grid. Graphics cards hold those numbers exactly, so parts in
// different chunks meet without the tiniest gap.
const snap = (/** @type {number} */ value) => Math.round(value * 64) / 64;

/** The chunk that draws a part is the one its middle lies in. @param {ShapePart} part */
export const findOwner = (part) => ({ chunkX: Math.round(part.x / CHUNK.size), chunkZ: Math.round(part.z / CHUNK.size) });

/** @param {Shape} shape @param {ShapePart} part @param {number} chunkX @param {number} chunkZ @returns {PartShape} */
export function buildPartShape({ style }, { stations }, chunkX, chunkZ) {
  const { edges, textures } = style;
  const strips = textures.length;
  // Each strip has its own two vertices per station, so its texture and slope stop sharply at the edge.
  const count = stations.length * strips * 2;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const surface = new Float32Array(count * 3);
  // Textures repeat, so whole repeats can be dropped to keep the numbers small.
  const firstRepeat = Math.floor(stations[0].along / TEXTURE_SIZE.metres);
  let at = 0;
  for (const station of stations) {
    const section = edges.map(([across, height]) => [across * station.width, station.y + height * station.depth]);
    for (let strip = 0; strip < strips; strip++) {
      const [start, end] = [section[strip], section[strip + 1]];
      const run = end[0] - start[0]; // below 0 where the shape folds back under itself, so the strip faces down
      const rise = end[1] - start[1];
      // Sideways direction (right, rising) crossed with the direction of travel (forward, climbing).
      const normal = [
        -rise * station.rightX - station.slope * station.rightZ * run,
        run,
        -rise * station.rightZ + station.slope * station.rightX * run,
      ];
      const length = Math.hypot(...normal);
      for (const [across, height] of [start, end]) {
        positions[at] = snap(station.x + station.rightX * across) - chunkX * CHUNK.size;
        positions[at + 1] = height;
        positions[at + 2] = snap(station.z + station.rightZ * across) - chunkZ * CHUNK.size;
        normal.forEach((value, axis) => (normals[at + axis] = value / length));
        surface[at] = across / TEXTURE_SIZE.metres;
        surface[at + 1] = station.along / TEXTURE_SIZE.metres - firstRepeat;
        surface[at + 2] = textures[strip];
        at += 3;
      }
    }
  }
  return { positions, normals, surface, strips, ...measureBall(positions) };
}

/** @param {Float32Array} positions */
function measureBall(positions) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  positions.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return {
    centre: low.map((value, axis) => (value + high[axis]) / 2),
    radius: Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2,
  };
}

/** Triangle list for a part. Lower detail skips stations but always keeps the first and last,
 * so parts with different detail still join.
 * @param {number} strips @param {number} stride */
export function buildPartIndex(strips, stride) {
  /** @type {number[]} */
  const index = [];
  const vertexAt = (/** @type {number} */ station, /** @type {number} */ strip, /** @type {number} */ side) =>
    (station * strips + strip) * 2 + side;
  for (let station = 0; station < SHAPE.partSteps; station += stride) {
    for (let strip = 0; strip < strips; strip++) {
      const a = vertexAt(station, strip, 0);
      const b = vertexAt(station, strip, 1);
      const c = vertexAt(station + stride, strip, 0);
      const d = vertexAt(station + stride, strip, 1);
      index.push(a, b, d, d, c, a);
    }
  }
  return Uint16Array.from(index);
}

/** Height of the part's floor at a spot, or null when there is none. Under an overhang there are two floors:
 * the answer is the highest one that is not above `reach`.
 * @param {ArrayLike<number>} positions @param {ArrayLike<number>} index full-detail triangles
 * @param {number} x @param {number} z chunk position @param {number} [reach] highest floor to consider */
export function readPartHeight(positions, index, x, z, reach = Infinity) {
  let floor = null;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const bx = positions[b] - positions[a];
    const bz = positions[b + 2] - positions[a + 2];
    const cx = positions[c] - positions[a];
    const cz = positions[c + 2] - positions[a + 2];
    const area = bx * cz - cx * bz;
    if (area >= 0) continue; // seen from below: a ceiling, not a floor
    const px = x - positions[a];
    const pz = z - positions[a + 2];
    const u = (px * cz - cx * pz) / area;
    const v = (bx * pz - px * bz) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const height = positions[a + 1] + u * (positions[b + 1] - positions[a + 1]) + v * (positions[c + 1] - positions[a + 1]);
    if (height <= reach && (floor === null || height > floor)) floor = height;
  }
  return floor;
}

// ============================================================================
// SHAPES: GROUND FIT
// Bends the ground grid to meet every shape at its rim, and marks which ground lies under one.
// ============================================================================

/** @typedef {{ side: number, spacing: number, startX: number, startZ: number }} Grid */
/** Where a grid spot sits next to a shape. across: metres right of the middle line. beyond: metres past an open end.
 * @typedef {{ distSq: number, across: number, beyond: number, y: number, width: number, depth: number }} NearestSpot */

const FAR_OUTSIDE = -64; // metres; anything further is simply "not near a shape"

/**
 * @param {Shape[]} shapes @param {Float32Array} heights changed in place @param {Grid} grid
 * @returns {{ inside: Float32Array, steep: Uint8Array }} inside: metres within the nearest shape's rim, below 0 is
 * outside. steep: 1 where the ground jumps between two rims of different height, so it must keep full detail
 */
function fitGround(shapes, heights, grid) {
  const inside = new Float32Array(heights.length).fill(FAR_OUTSIDE);
  const steep = new Uint8Array(heights.length);
  // The natural ground has a pull of 1. Beside a rim, a shape's pull grows without limit, so close
  // neighbours share the land between them but each one always wins at its own rim.
  const pulls = new Float32Array(heights.length).fill(1);
  for (const { style, parts, reach } of shapes) {
    /** @type {Map<number, NearestSpot>} */
    const nearest = new Map();
    for (const part of parts) findNearest(part, reach, grid, nearest);

    const [leftAcross, leftHeight] = style.edges[0];
    const [rightAcross, rightHeight] = style.edges[style.edges.length - 1];
    for (const [spot, { across, beyond, y, width, depth }] of nearest) {
      const left = leftAcross * width;
      const right = rightAcross * width;
      const within = Math.min(across - left, right - across, -beyond);
      inside[spot] = Math.max(inside[spot], within);
      if (within > 0 && Math.abs(rightHeight - leftHeight) * depth > SHAPE.steepRims) steep[spot] = 1;
      // Level with the nearest rim first, also a little way under the shape, then ease back to the natural ground.
      const rim = y + depth * (across - left < right - across ? leftHeight : rightHeight) - SHAPE.rimDrop;
      const ease = smooth(clamp((-within - style.shoulder) / style.blend, 0, 1));
      const pull = (1 - ease) / (ease + 1e-4);
      heights[spot] = (heights[spot] * pulls[spot] + rim * pull) / (pulls[spot] + pull);
      pulls[spot] += pull;
    }
  }
  return { inside, steep };
}

/** Checks one part against the grid spots around it, keeping the closest match for each.
 * @param {ShapePart} part @param {number} reach @param {Grid} grid @param {Map<number, NearestSpot>} nearest */
function findNearest(part, reach, { side, spacing, startX, startZ }, nearest) {
  const range = part.radius + reach;
  const toStep = (/** @type {number} */ value) => clamp(Math.floor(value / spacing), -1, side - 1);
  const [firstColumn, lastColumn] = [toStep(part.x - range - startX) + 1, toStep(part.x + range - startX)];
  const [firstRow, lastRow] = [toStep(part.z - range - startZ) + 1, toStep(part.z + range - startZ)];
  const { stations } = part;

  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const x = startX + column * spacing;
      const z = startZ + row * spacing;
      if (Math.hypot(x - part.x, z - part.z) > range) continue;
      const known = nearest.get(row * side + column);
      let bestSq = known?.distSq ?? reach * reach;
      let best = -1;
      for (let i = 0; i < stations.length - 1; i++) {
        const { distSq } = projectOnto(stations[i], stations[i + 1], x, z);
        if (distSq >= bestSq) continue;
        bestSq = distSq;
        best = i;
      }
      if (best < 0) continue;

      const from = stations[best];
      const to = stations[best + 1];
      const { t, freeT, length } = projectOnto(from, to, x, z);
      let beyond = -Infinity;
      if (part.isStart && best === 0) beyond = -freeT * length;
      if (part.isEnd && best === stations.length - 2) beyond = Math.max(beyond, (freeT - 1) * length);
      const sideways = ((x - from.x) * (from.z - to.z) + (z - from.z) * (to.x - from.x)) / length;
      nearest.set(row * side + column, {
        distSq: bestSq,
        across: beyond > 0 ? sideways : Math.sign(sideways) * Math.sqrt(bestSq),
        beyond,
        y: lerp(from.y, to.y, t),
        width: lerp(from.width, to.width, t),
        depth: lerp(from.depth, to.depth, t),
      });
    }
  }
}

/** Closest place to (x, z) on the line between two stations.
 * @param {{ x: number, z: number }} from @param {{ x: number, z: number }} to @param {number} x @param {number} z */
function projectOnto(from, to, x, z) {
  const alongX = to.x - from.x;
  const alongZ = to.z - from.z;
  const lengthSq = alongX * alongX + alongZ * alongZ;
  const freeT = ((x - from.x) * alongX + (z - from.z) * alongZ) / lengthSq;
  const t = clamp(freeT, 0, 1);
  const distSq = (from.x + alongX * t - x) ** 2 + (from.z + alongZ * t - z) ** 2;
  return { t, freeT, distSq, length: Math.sqrt(lengthSq) };
}

// ============================================================================
// GROUND: ROUGHNESS
// Layered noise that depends only on world position,
// so every chunk and every detail level agrees on the same bumps.
// ============================================================================

/** Repeatable random value from -1 to 1 for a whole-number grid corner. @param {number} x @param {number} z */
function hashCorner(x, z) {
  let hash = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1);
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 0x7fffffff - 1;
}

/** @param {number} x @param {number} z */
function valueNoise(x, z) {
  const cellX = Math.floor(x);
  const cellZ = Math.floor(z);
  const blendX = smooth(x - cellX);
  const blendZ = smooth(z - cellZ);
  return lerp(
    lerp(hashCorner(cellX, cellZ), hashCorner(cellX + 1, cellZ), blendX),
    lerp(hashCorner(cellX, cellZ + 1), hashCorner(cellX + 1, cellZ + 1), blendX),
    blendZ,
  );
}

/** Bump height in metres. @param {number} x @param {number} z @param {number} roughness 0-1 */
function roughenHeight(x, z, roughness) {
  if (roughness <= 0) return 0;
  let height = 0;
  let strength = 0.5;
  let scale = 1 / TERRAIN.roughScale;
  for (let octave = 0; octave < TERRAIN.roughOctaves; octave++) {
    height += valueNoise(x * scale + octave * 37.7, z * scale - octave * 91.3) * strength;
    // Rough ground keeps its small bumps; smooth ground loses them quickly.
    strength *= lerp(0.3, 0.55, roughness);
    scale *= 2.03;
  }
  return height * roughness * TERRAIN.maxRoughHeight;
}

// ============================================================================
// GROUND: BETWEEN CURVES
// Fills the space between curves for one block of land.
// Each curve holds the ground at its own height, and the values spread out from it like heat.
// The result slopes evenly between curves and never rises above or dips below them.
// ============================================================================

const FIELD_CHANNELS = 5; // height, roughness, red, green, blue
// Big shapes settle on small coarse grids, where passes are cheap. Finer grids only polish.
const SOLVE_STEPS = [
  { coarseness: 8, passes: 120 },
  { coarseness: 4, passes: 60 },
  { coarseness: 2, passes: 24 },
  { coarseness: 1, passes: 6 },
];
const OVER_RELAX = 1.75; // pushes each step a bit further, so it settles sooner
const HOLD_STRENGTH = 24; // how firmly a curve pins the ground

/**
 * @param {CurvePiece[]} pieces curves near this block
 * @param {number} centreX @param {number} centreZ @param {number} halfSize metres
 */
function solveField(pieces, centreX, centreZ, halfSize) {
  /** @type {Float32Array | null} */
  let values = null;
  let side = 0;
  for (const { coarseness, passes } of SOLVE_STEPS) {
    const spacing = TERRAIN.fieldSpacing * coarseness;
    const nextSide = (halfSize * 2) / spacing + 1;
    values = values ? refineGrid(values, side, nextSide) : fillWithBase(nextSide);
    side = nextSide;
    const holds = holdCurves(pieces, centreX - halfSize, centreZ - halfSize, spacing, side);
    spreadValues(values, holds, side, passes, (spacing / TERRAIN.baseDistance) ** 2);
  }
  return { values: /** @type {Float32Array} */ (values), side };
}

const baseValues = () => [TERRAIN.base.height, TERRAIN.base.roughness, ...TERRAIN.base.color];

/** @param {number} side */
function fillWithBase(side) {
  const base = baseValues();
  return new Float32Array(side * side * FIELD_CHANNELS).map((_, i) => base[i % FIELD_CHANNELS]);
}

/** Doubles the grid detail, averaging the new in-between spots.
 * @param {Float32Array} values @param {number} side @param {number} nextSide */
function refineGrid(values, side, nextSide) {
  const next = new Float32Array(nextSide * nextSide * FIELD_CHANNELS);
  for (let row = 0; row < nextSide; row++) {
    for (let column = 0; column < nextSide; column++) {
      const top = (row >> 1) * side;
      const bottom = ((row + 1) >> 1) * side;
      const left = column >> 1;
      const right = (column + 1) >> 1;
      for (let c = 0; c < FIELD_CHANNELS; c++) {
        next[(row * nextSide + column) * FIELD_CHANNELS + c] =
          (values[(top + left) * FIELD_CHANNELS + c] + values[(top + right) * FIELD_CHANNELS + c] +
            values[(bottom + left) * FIELD_CHANNELS + c] + values[(bottom + right) * FIELD_CHANNELS + c]) / 4;
      }
    }
  }
  return next;
}

/** Finds the grid spots beside a curve, and the value each is held at. Crossing curves are averaged.
 * @param {CurvePiece[]} pieces @param {number} startX @param {number} startZ @param {number} spacing @param {number} side */
function holdCurves(pieces, startX, startZ, spacing, side) {
  const strength = new Float32Array(side * side);
  const totals = new Float32Array(side * side);
  const targets = new Float32Array(side * side * FIELD_CHANNELS);
  const reach = spacing * 1.5;
  for (const piece of pieces) {
    const ax = piece.ax - startX;
    const az = piece.az - startZ;
    const alongX = piece.bx - piece.ax;
    const alongZ = piece.bz - piece.az;
    const lengthSq = alongX * alongX + alongZ * alongZ || 1;
    const firstColumn = Math.max(0, Math.ceil((Math.min(ax, ax + alongX) - reach) / spacing));
    const lastColumn = Math.min(side - 1, Math.floor((Math.max(ax, ax + alongX) + reach) / spacing));
    const firstRow = Math.max(0, Math.ceil((Math.min(az, az + alongZ) - reach) / spacing));
    const lastRow = Math.min(side - 1, Math.floor((Math.max(az, az + alongZ) + reach) / spacing));
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const x = column * spacing - ax;
        const z = row * spacing - az;
        const t = Math.max(0, Math.min(1, (x * alongX + z * alongZ) / lengthSq));
        const distance = Math.hypot(x - alongX * t, z - alongZ * t);
        if (distance >= reach) continue;
        const weight = (1 - distance / reach) ** 2;
        const spot = row * side + column;
        strength[spot] = Math.max(strength[spot], weight);
        totals[spot] += weight;
        targets[spot * FIELD_CHANNELS] += (piece.ay + (piece.by - piece.ay) * t) * weight;
        targets[spot * FIELD_CHANNELS + 1] += piece.roughness * weight;
        for (let c = 0; c < 3; c++) targets[spot * FIELD_CHANNELS + 2 + c] += piece.color[c] * weight;
      }
    }
  }
  for (let spot = 0; spot < totals.length; spot++) {
    if (!totals[spot]) continue;
    strength[spot] *= HOLD_STRENGTH;
    for (let c = 0; c < FIELD_CHANNELS; c++) targets[spot * FIELD_CHANNELS + c] /= totals[spot];
  }
  return { strength, targets };
}

/** Repeatedly moves every spot towards the average of its 4 neighbours, its curve, and (very weakly) open desert.
 * @param {Float32Array} values @param {{ strength: Float32Array, targets: Float32Array }} holds
 * @param {number} side @param {number} passes @param {number} basePull */
function spreadValues(values, { strength, targets }, side, passes, basePull) {
  const base = baseValues();
  const last = side - 1;
  for (let pass = 0; pass < passes; pass++) {
    for (let row = 0; row < side; row++) {
      const above = (row > 0 ? -side : side) * FIELD_CHANNELS; // borders mirror inwards
      const below = (row < last ? side : -side) * FIELD_CHANNELS;
      for (let column = 0; column < side; column++) {
        const left = (column > 0 ? -1 : 1) * FIELD_CHANNELS;
        const right = (column < last ? 1 : -1) * FIELD_CHANNELS;
        const spot = row * side + column;
        const hold = strength[spot];
        const share = OVER_RELAX / (4 + hold + basePull);
        for (let c = 0; c < FIELD_CHANNELS; c++) {
          const at = spot * FIELD_CHANNELS + c;
          const pull = values[at + above] + values[at + below] + values[at + left] + values[at + right] +
            hold * targets[at] + basePull * base[c];
          values[at] += pull * share - values[at] * OVER_RELAX;
        }
      }
    }
  }
}

// ============================================================================
// GROUND: ANY POSITION
// Answers "what is the ground like at this world position?"
// Overlapping field blocks are cross-faded, so there is no visible border between them.
// ============================================================================

/** @typedef {{ height: number, roughness: number, r: number, g: number, b: number }} GroundSample */

const BLOCK = TERRAIN.fieldBlock; // distance between block centres; each block reaches this far each way
const MAX_BLOCKS = 72; // a 3 x 3 chunk area needs 49; finished blocks kept in memory, about 0.33 MB each

/** How far past a position the sampler may look for curves: two blocks, plus the reach of the coarsest grid. */
export const FIELD_MARGIN = BLOCK * 2 + TERRAIN.fieldSpacing * SOLVE_STEPS[0].coarseness * 1.5;

/** @param {(centreX: number, centreZ: number, halfSize: number) => CurvePiece[]} findPieces curves that touch a square,
 * always in the same order, so every worker gets exactly the same ground */
export function createTerrainSampler(findPieces) {
  /** @type {Map<string, ReturnType<typeof solveField>>} */
  const blocks = new Map();

  /** @param {number} blockX @param {number} blockZ */
  function getBlock(blockX, blockZ) {
    const key = gridKey(blockX, blockZ);
    let block = blocks.get(key);
    if (block) return block;
    const [centreX, centreZ] = [blockX * BLOCK, blockZ * BLOCK];
    block = solveField(findPieces(centreX, centreZ, FIELD_MARGIN - BLOCK), centreX, centreZ, BLOCK);
    if (blocks.size >= MAX_BLOCKS) blocks.delete(/** @type {string} */ (blocks.keys().next().value)); // drop the oldest
    blocks.set(key, block);
    return block;
  }

  const mix = new Float64Array(FIELD_CHANNELS);

  /** @param {number} x @param {number} z @param {GroundSample} [out] @returns {GroundSample} */
  function sampleGround(x, z, out = { height: 0, roughness: 0, r: 0, g: 0, b: 0 }) {
    const blockX = Math.floor(x / BLOCK);
    const blockZ = Math.floor(z / BLOCK);
    const fadeX = smooth(x / BLOCK - blockX);
    const fadeZ = smooth(z / BLOCK - blockZ);
    mix.fill(0);
    for (let corner = 0; corner < 4; corner++) {
      const right = corner & 1;
      const down = corner >> 1;
      const share = (right ? fadeX : 1 - fadeX) * (down ? fadeZ : 1 - fadeZ);
      if (share <= 0) continue;
      const { values, side } = getBlock(blockX + right, blockZ + down);
      const column = (x - (blockX + right - 1) * BLOCK) / TERRAIN.fieldSpacing;
      const row = (z - (blockZ + down - 1) * BLOCK) / TERRAIN.fieldSpacing;
      const left = Math.min(Math.floor(column), side - 2);
      const top = Math.min(Math.floor(row), side - 2);
      const u = column - left;
      const v = row - top;
      const at = (top * side + left) * FIELD_CHANNELS;
      const below = at + side * FIELD_CHANNELS;
      for (let c = 0; c < FIELD_CHANNELS; c++) {
        mix[c] += share * (
          (values[at + c] * (1 - u) + values[at + FIELD_CHANNELS + c] * u) * (1 - v) +
          (values[below + c] * (1 - u) + values[below + FIELD_CHANNELS + c] * u) * v);
      }
    }
    out.roughness = mix[1];
    out.r = mix[2];
    out.g = mix[3];
    out.b = mix[4];
    out.height = mix[0] + roughenHeight(x, z, out.roughness);
    return out;
  }

  return { sampleGround };
}

// ============================================================================
// CHUNKS
// Builds the raw vertex data for one chunk. No three.js here, so it runs in a worker.
// A chunk is split into tiles. Every tile keeps one full-detail grid of vertices, and lower
// detail levels simply skip grid lines, so changing detail never rebuilds the ground.
// ============================================================================

/** inside: metres within a shape's rim, where the shape covers the ground. Below 0 is outside. keepDetail: never simplify this tile.
 * @typedef {{ positions: Float32Array, normals: Float32Array, colors: Float32Array, inside: Float32Array, keepDetail: boolean,
 *   lowest: number, highest: number }} TileShape */
/** @typedef {{ tiles: TileShape[], parts: PartShape[] }} ChunkShape */

export const TILE_SIZE = CHUNK.size / CHUNK.tilesPerSide;
export const TILE_QUADS = TILE_SIZE / CHUNK.vertexSpacing;
const TILE_SIDE = TILE_QUADS + 1;

/**
 * Everything one chunk draws: its ground, and its own parts of any bigger shapes.
 * Positions are relative to the chunk centre, so numbers stay small.
 * @param {Terrain} terrain @param {number} chunkX @param {number} chunkZ
 * @returns {Promise<ChunkShape>}
 */
export async function buildChunkShape(terrain, chunkX, chunkZ) {
  const [centreX, centreZ] = [chunkX * CHUNK.size, chunkZ * CHUNK.size];
  await terrain.prepare(centreX, centreZ, CHUNK.size / 2 + CHUNK.vertexSpacing);
  const shapes = terrain.findShapes(centreX, centreZ, CHUNK.size / 2 + CHUNK.vertexSpacing);
  const parts = shapes.flatMap((shape) =>
    shape.parts
      .filter((part) => {
        const owner = findOwner(part);
        return owner.chunkX === chunkX && owner.chunkZ === chunkZ;
      })
      .map((part) => buildPartShape(shape, part, chunkX, chunkZ)));
  return { tiles: buildTiles(terrain.sampler, shapes, chunkX, chunkZ), parts };
}

/** @param {ReturnType<typeof createTerrainSampler>} sampler
 * @param {Shape[]} shapes @param {number} chunkX @param {number} chunkZ @returns {TileShape[]} */
function buildTiles(sampler, shapes, chunkX, chunkZ) {
  const spacing = CHUNK.vertexSpacing;
  const half = CHUNK.size / 2;

  // Sample the whole chunk once, plus one ring outside it so lighting matches across chunk borders.
  const side = CHUNK.size / spacing + 3;
  const startX = chunkX * CHUNK.size - half - spacing;
  const startZ = chunkZ * CHUNK.size - half - spacing;
  const ground = Array.from({ length: side * side }, (_, spot) =>
    sampler.sampleGround(startX + (spot % side) * spacing, startZ + Math.floor(spot / side) * spacing));
  const heights = Float32Array.from(ground, (sample) => sample.height);
  const fit = fitGround(shapes, heights, { side, spacing, startX, startZ });

  return Array.from({ length: CHUNK.tilesPerSide ** 2 }, (_, tile) => {
    const firstColumn = (tile % CHUNK.tilesPerSide) * TILE_QUADS;
    const firstRow = Math.floor(tile / CHUNK.tilesPerSide) * TILE_QUADS;
    const positions = new Float32Array(TILE_SIDE ** 2 * 3);
    const normals = new Float32Array(positions.length);
    const colors = new Float32Array(positions.length);
    const inside = new Float32Array(TILE_SIDE ** 2);
    let keepDetail = false;
    let lowest = Infinity;
    let highest = -Infinity;
    for (let vertex = 0; vertex < TILE_SIDE ** 2; vertex++) {
      const column = firstColumn + (vertex % TILE_SIDE);
      const row = firstRow + Math.floor(vertex / TILE_SIDE);
      const spot = (row + 1) * side + column + 1;
      const height = heights[spot];
      const { r, g, b } = ground[spot];
      const slopeX = heights[spot - 1] - heights[spot + 1];
      const slopeZ = heights[spot - side] - heights[spot + side];
      const length = Math.hypot(slopeX, 2 * spacing, slopeZ);
      positions.set([column * spacing - half, height, row * spacing - half], vertex * 3);
      normals.set([slopeX / length, (2 * spacing) / length, slopeZ / length], vertex * 3);
      colors.set([r, g, b], vertex * 3);
      inside[vertex] = fit.inside[spot];
      if (fit.steep[spot]) keepDetail = true;
      lowest = Math.min(lowest, height);
      highest = Math.max(highest, height);
    }
    return { positions, normals, colors, inside, keepDetail, lowest, highest };
  });
}

/**
 * Triangle list for one tile. Where a neighbour is coarser, border vertices slide onto the
 * neighbour's vertices, so both sides share the same edge and no gap can open.
 * @param {number} stride this tile's stride
 * @param {number[]} edges stride to match along the north, south, west and east borders
 */
export function buildTileIndex(stride, edges) {
  const [north, south, west, east] = edges;
  const vertexAt = (/** @type {number} */ column, /** @type {number} */ row) => {
    if (row === 0) column = slideTo(column, north);
    else if (row === TILE_QUADS) column = slideTo(column, south);
    else if (column === 0) row = slideTo(row, west);
    else if (column === TILE_QUADS) row = slideTo(row, east);
    return row * TILE_SIDE + column;
  };
  /** @type {number[]} */
  const index = [];
  const addTriangle = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => {
    if (a !== b && b !== c && c !== a) index.push(a, b, c); // sliding can squash a triangle flat
  };
  for (let row = 0; row < TILE_QUADS; row += stride) {
    for (let column = 0; column < TILE_QUADS; column += stride) {
      const a = vertexAt(column, row);
      const b = vertexAt(column + stride, row);
      const c = vertexAt(column, row + stride);
      const d = vertexAt(column + stride, row + stride);
      // The last corner colours the whole triangle. Ending on a and d gives neighbours different corners.
      addTriangle(c, b, a);
      addTriangle(b, c, d);
    }
  }
  return Uint16Array.from(index);
}

/** Nearest multiple of `stride`; ties go to the closer corner. @param {number} step @param {number} stride */
const slideTo = (step, stride) =>
  (step < TILE_QUADS / 2 ? Math.ceil(step / stride - 0.5) : Math.floor(step / stride + 0.5)) * stride;

/**
 * Height of the full-detail triangle at a spot, so the camera never dips under the ground it sees.
 * @param {ArrayLike<number>} positions @param {number} x @param {number} z metres from the tile's north-west corner
 */
export function readTileHeight(positions, x, z) {
  const gridX = clamp(x / CHUNK.vertexSpacing, 0, TILE_QUADS);
  const gridZ = clamp(z / CHUNK.vertexSpacing, 0, TILE_QUADS);
  const column = Math.min(Math.floor(gridX), TILE_QUADS - 1);
  const row = Math.min(Math.floor(gridZ), TILE_QUADS - 1);
  const u = gridX - column;
  const v = gridZ - row;
  const corner = (/** @type {number} */ stepX, /** @type {number} */ stepZ) =>
    positions[((row + stepZ) * TILE_SIDE + column + stepX) * 3 + 1];
  const b = corner(1, 0);
  const c = corner(0, 1);
  // Each square is two triangles that meet along b-c; use the one underneath.
  const far = u + v <= 1 ? corner(0, 0) : corner(1, 1);
  const [alongB, alongC] = u + v <= 1 ? [u, v] : [1 - v, 1 - u];
  return far + alongB * (b - far) + alongC * (c - far);
}

// ============================================================================
// LOADING
// Unpacks only the regions around the place being built, and forgets the ones used longest ago.
// ============================================================================

/** @typedef {Awaited<ReturnType<typeof loadTerrain>>} Terrain */
/** @typedef {{ curves: Curve[], pieces: CurvePiece[], shapes: Shape[] }} Region */

const MAX_REGIONS = 64; // a 3 x 3 chunk area needs about 25

/** @param {Uint8Array} file */
export async function loadTerrain(file) {
  const source = await openTerrain(file);
  /** Unpacked regions, the one used longest ago first. @type {Map<string, Region>} */
  const regions = new Map();

  /** Numbers of every region whose curves or shapes can touch a square, row by row.
   * @param {number} centreX @param {number} centreZ @param {number} halfSize */
  function listRegions(centreX, centreZ, halfSize) {
    const reach = halfSize + source.spill;
    const toRegion = (/** @type {number} */ value) => Math.floor(value / REGION_SIZE);
    const list = [];
    for (let z = toRegion(centreZ - reach); z <= toRegion(centreZ + reach); z++) {
      for (let x = toRegion(centreX - reach); x <= toRegion(centreX + reach); x++) list.push({ x, z, key: gridKey(x, z) });
    }
    return list;
  }

  /** @param {number} x @param {number} z @returns {Promise<Region>} */
  async function buildRegion(x, z) {
    const { curves, shapes: lines } = (await source.readRegion(x, z)) ?? { curves: [], shapes: [] };
    const shapes = lines.map((line) => buildShape(line, source.styles));
    return { curves, pieces: [...buildCurves(curves), ...traceRims(shapes)], shapes };
  }

  /** @param {number} centreX @param {number} centreZ @param {number} halfSize */
  function findRegions(centreX, centreZ, halfSize) {
    return listRegions(centreX, centreZ, halfSize).map(({ key }) => {
      const region = regions.get(key);
      if (!region) throw new Error(`Region ${key} is not unpacked yet. Call prepare() first`);
      return region;
    });
  }

  const findPieces = (/** @type {number} */ centreX, /** @type {number} */ centreZ, /** @type {number} */ halfSize) =>
    findRegions(centreX, centreZ, halfSize).flatMap(({ pieces }) => pieces.filter((piece) =>
      Math.min(piece.ax, piece.bx) <= centreX + halfSize && Math.max(piece.ax, piece.bx) >= centreX - halfSize &&
      Math.min(piece.az, piece.bz) <= centreZ + halfSize && Math.max(piece.az, piece.bz) >= centreZ - halfSize));

  return {
    source,
    sampler: createTerrainSampler(findPieces),
    findPieces,

    /** Unpacks everything needed to sample the ground inside a square. Do this before anything else there.
     * @param {number} centreX @param {number} centreZ @param {number} halfSize */
    async prepare(centreX, centreZ, halfSize) {
      const wanted = listRegions(centreX, centreZ, halfSize + FIELD_MARGIN);
      const ready = await Promise.all(wanted.map(({ x, z, key }) => regions.get(key) ?? buildRegion(x, z)));
      wanted.forEach(({ key }, i) => {
        regions.delete(key); // moves it to the end of the line
        regions.set(key, ready[i]);
      });
      for (const key of regions.keys()) {
        if (regions.size <= Math.max(MAX_REGIONS, wanted.length)) break;
        regions.delete(key);
      }
    },

    /** Shapes that touch a square. @param {number} centreX @param {number} centreZ @param {number} halfSize */
    findShapes: (centreX, centreZ, halfSize) => joinShapes(findRegions(centreX, centreZ, halfSize).flatMap((region) => region.shapes)),

    /** Stored points near a square, for the debug panel. @param {number} centreX @param {number} centreZ @param {number} halfSize */
    findPoints: (centreX, centreZ, halfSize) =>
      findRegions(centreX, centreZ, halfSize).flatMap((region) => region.curves.flatMap((curve) => curve.points)),
  };
}
