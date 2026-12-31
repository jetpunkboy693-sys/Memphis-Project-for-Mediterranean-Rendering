// Procedural generator: turns terrain info into everything a chunk draws.
// Order of work: curves -> shapes -> ground -> chunks. terrainDecompresser.js reads the file.
// There is no three.js here, so it also runs in a background worker and in tests.
import { ALONG_REPEAT, CHUNK, DETAIL_LEVELS, DUNE_SEED, DUNES, FACETS, GRASS, GREEN, LIGHT, PROFILES, ROCK, SHAPE, SHORE, STEP_RISER, STRATA, SURFACES, TERRAIN } from './config.js';
import { growPlants } from './flora.js';
import { clamp, gridKey, lerp, smooth, toLinear } from './shorthands.js';
import { linkTo, openTerrain, REGION_SIZE } from './terrainDecompresser.js';

/** @typedef {import('./terrainDecompresser.js').TerrainPoint} TerrainPoint */
/** @typedef {import('./terrainDecompresser.js').Curve} Curve */
/** @typedef {import('./terrainDecompresser.js').ShapeStyle} ShapeStyle */
/** @typedef {import('./terrainDecompresser.js').ShapeLine} ShapeLine */
/** @typedef {import('./terrainDecompresser.js').Look} Look */

// ============================================================================
// TRAITS
// Everything about the ground except its height, as one row of numbers. Each number spreads from the
// curves over the land in the same way. TRAIT says where in the row each one sits.
// ============================================================================

/** Profiles that cut the land into steps. Each has its own trait, saying how strongly it applies. */
const STEP_PROFILES = PROFILES.flatMap(({ stepHeight = 0, flatness = 0 }, number) => (stepHeight ? [{ number, stepHeight, flatness }] : []));
const TRAIT = { roughness: 0, color: 1, rockiness: 4, strata: 5, grooves: 6, dunes: 7, grass: 8, steps: 9 };
const TRAIT_COUNT = TRAIT.steps + STEP_PROFILES.length;

/** @param {Look} look @returns {number[]} */
const toTraits = ({ color, roughness, profile = 0, rockiness = 0, strata = 0, grooves = 0, dunes = 0, grass = 0 }) =>
  [roughness, ...toLinear(color), rockiness, strata, grooves, dunes, grass, ...STEP_PROFILES.map(({ number }) => Number(number === profile))];

const BASE_TRAITS = toTraits(TERRAIN.base);
const ROCK_COLOR = toLinear(ROCK.color);
const DUNE_COLOR = toLinear(DUNES.color);
const GREEN_SHIFT = toLinear(GREEN.colors.field).map((channel, c) => channel - toLinear(GREEN.colors.desert)[c]);

// ============================================================================
// CURVES
// Turns linked points into averaged bezier curves, cut into short straight pieces.
// ============================================================================

/**
 * @typedef {{ ax: number, az: number, ay: number, bx: number, bz: number, by: number,
 *   traits: number[] }} CurvePiece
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

/** Only the parts of a point that a curve needs. @typedef {{ x: number, z: number, y: number, links: number[], profile?: number }} LinkedSpot */

/**
 * Where does the curve owned by `owner` say the link towards `other` runs?
 * @param {LinkedSpot[]} points @param {number} owner @param {number} other
 * @param {number} t 0 at owner, 1 at other
 * @returns {number[] | null} x, z, y; or null when the owner has no curve on this link, or a straight profile
 */
function estimateLink(points, owner, other, t) {
  const point = points[owner];
  if (point.links.length !== 2 || !point.links.includes(other) || PROFILES[point.profile ?? 0].straight) return null;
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
  // Neither end bends this link: a straight line.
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
const holdSpot = ({ x, z, y, ...look }) => ({ ax: x, az: z, ay: y, bx: x, bz: z, by: y, traits: toTraits(look) });

/** @param {TerrainPoint[]} points @param {number} start @param {number} end */
function cutLink(points, start, end) {
  const a = points[start];
  const b = points[end];
  const [fromA, toB] = [toTraits(a), toTraits(b)];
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
      traits: fromA.map((value, i) => lerp(value, toB[i], middle)),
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
  const stations = placeStations(line, style.profile);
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

/** @param {ShapeLine} line @param {number} [profile] whether the line bends or runs straight @returns {Station[]} */
function placeStations({ points, closed, first, last, along }, profile = 0) {
  const count = points.length;
  const linked = points.map((point, i) => ({ ...point, profile, links: linkTo(i, count, closed) }));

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

  // A loop stretches its length slightly to fit a whole number of repeats, so the ends match.
  if (closed) {
    const total = stations[end].along;
    const stretch = (Math.max(1, Math.round(total / ALONG_REPEAT)) * ALONG_REPEAT) / total;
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

const WATER = SURFACES.findIndex(({ name }) => name === 'water');

/** A shape made of nothing but water is a sheet: it lies in the land and does not bend it. The land under it is the river's bed.
 * @param {{ style: ShapeStyle }} shape */
export const isSheet = ({ style }) => style.textures.every((texture) => texture === WATER);

/** Both rims of every shape, as curve pieces. They teach the land around a shape to meet it.
 * @param {Shape[]} shapes @returns {CurvePiece[]} */
export function traceRims(shapes) {
  const stride = 4;
  return shapes.filter((shape) => !isSheet(shape)).flatMap(({ style, parts }) => {
    const traits = toTraits(style);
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
          traits,
        }));
      }));
  });
}

// ============================================================================
// SHAPES: MESH
// Builds the vertices of one part of a shape, for the chunk that owns it.
// ============================================================================

/** surface holds the number of each vertex's surface, from SURFACES.
 * isWater: it is a sheet of water, which can be waded into.
 * @typedef {{ positions: Float32Array, normals: Float32Array, surface: Float32Array, flow: Float32Array, strips: number, steps: number, isWater: boolean,
 *   centre: number[], radius: number }} PartShape */

// Vertices sit on a 1/64 m grid. Graphics cards hold those numbers exactly, so parts in
// different chunks meet without the tiniest gap.
const snap = (/** @type {number} */ value) => Math.round(value * 64) / 64;

/** The chunk that draws a part is the one its middle lies in. @param {ShapePart} part */
export const findOwner = (part) => ({ chunkX: Math.round(part.x / CHUNK.size), chunkZ: Math.round(part.z / CHUNK.size) });

/** @param {Shape} shape @param {ShapePart} part @param {number} chunkX @param {number} chunkZ
 * @param {boolean} [isFull] false: only its two ends, for chunks far away @returns {PartShape} */
export function buildPartShape({ style }, part, chunkX, chunkZ, isFull = true) {
  const stations = isFull ? part.stations : [part.stations[0], part.stations[part.stations.length - 1]];
  const { edges, textures } = style;
  const strips = textures.length;
  // Each strip has its own two vertices per station, so its surface and slope stop sharply at the edge.
  const count = stations.length * strips * 2;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const surface = new Float32Array(count);
  const flow = new Float32Array(count * 2); // direction of travel, for water
  let at = 0;
  for (const station of stations) {
    const section = edges.map(([across, height]) => [across * station.width, station.y + height * station.depth]);
    for (let strip = 0; strip < strips; strip++) {
      const [start, end] = [section[strip], section[strip + 1]];
      const rise = (end[1] - start[1]) / (end[0] - start[0]);
      // Sideways direction (right, rising) crossed with the direction of travel (forward, climbing).
      const normal = [
        -rise * station.rightX - station.slope * station.rightZ,
        1,
        -rise * station.rightZ + station.slope * station.rightX,
      ];
      const length = Math.hypot(...normal);
      for (const [across, height] of [start, end]) {
        positions[at] = snap(station.x + station.rightX * across) - chunkX * CHUNK.size;
        positions[at + 1] = height;
        positions[at + 2] = snap(station.z + station.rightZ * across) - chunkZ * CHUNK.size;
        normal.forEach((value, axis) => (normals[at + axis] = value / length));
        surface[at / 3] = textures[strip];
        flow[(at / 3) * 2] = station.rightZ;
        flow[(at / 3) * 2 + 1] = -station.rightX;
        at += 3;
      }
    }
  }
  return { positions, normals, surface, flow, strips, isWater: isSheet({ style }), steps: stations.length - 1, ...measureBall(positions) };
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
 * @param {number} strips @param {number} stride @param {number} [steps] how many the part has */
export function buildPartIndex(strips, stride, steps = SHAPE.partSteps) {
  /** @type {number[]} */
  const index = [];
  const vertexAt = (/** @type {number} */ station, /** @type {number} */ strip, /** @type {number} */ side) =>
    (station * strips + strip) * 2 + side;
  for (let station = 0; station < steps; station += stride) {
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

/** A part's triangle at a spot, as in readTileGround, or null when the spot is not on it.
 * @param {ArrayLike<number>} positions @param {ArrayLike<number>} index full-detail triangles
 * @param {number} x @param {number} z chunk position */
export function readPartGround(positions, index, x, z) {
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const bx = positions[b] - positions[a];
    const bz = positions[b + 2] - positions[a + 2];
    const cx = positions[c] - positions[a];
    const cz = positions[c + 2] - positions[a + 2];
    const area = bx * cz - cx * bz;
    if (!area) continue;
    const px = x - positions[a];
    const pz = z - positions[a + 2];
    const u = (px * cz - cx * pz) / area;
    const v = (bx * pz - px * bz) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const [riseB, riseC] = [positions[b + 1] - positions[a + 1], positions[c + 1] - positions[a + 1]];
    return { height: positions[a + 1] + u * riseB + v * riseC, slopeX: (riseB * cz - riseC * bz) / area, slopeZ: (riseC * bx - riseB * cx) / area };
  }
  return null;
}

// ============================================================================
// SHAPES: GROUND FIT
// Bends the ground grid to meet every shape at its rim, and marks which ground lies under one.
// ============================================================================

/** shifts: how far each spot is moved from its place on the grid, as x and z pairs. Spots on the grid's border never move outwards.
 * @typedef {{ side: number, spacing: number, startX: number, startZ: number, shifts?: Float32Array }} Grid */
/** Where each grid spot sits next to a shape, one list per value. distSq starts at the shape's reach, squared: anything
 * further is not near it. across: metres right of the middle line. beyond: metres past an open end.
 * @typedef {Record<'distSq' | 'across' | 'beyond' | 'y' | 'width' | 'depth', Float32Array>} NearestSpots */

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
    if (isSheet({ style })) continue;
    const list = () => new Float32Array(heights.length);
    const limit = Math.fround(reach * reach); // rounded as the lists round it, so the two can be compared
    /** @type {NearestSpots} */
    const nearest = { distSq: list().fill(limit), across: list(), beyond: list(), y: list(), width: list(), depth: list() };
    for (const part of parts) findNearest(part, reach, grid, nearest);

    const [leftAcross, leftHeight] = style.edges[0];
    const [rightAcross, rightHeight] = style.edges[style.edges.length - 1];
    for (let spot = 0; spot < heights.length; spot++) {
      if (nearest.distSq[spot] >= limit) continue;
      const across = nearest.across[spot];
      const width = nearest.width[spot];
      const depth = nearest.depth[spot];
      const left = leftAcross * width;
      const right = rightAcross * width;
      const within = Math.min(across - left, right - across, -nearest.beyond[spot]);
      inside[spot] = Math.max(inside[spot], within);
      if (within > 0 && Math.abs(rightHeight - leftHeight) * depth > SHAPE.steepRims) steep[spot] = 1;
      // Level with the nearest rim first, also a little way under the shape, then ease back to the natural ground.
      const rim = nearest.y[spot] + depth * (across - left < right - across ? leftHeight : rightHeight) - SHAPE.rimDrop;
      const ease = smooth(clamp((-within - style.shoulder) / style.blend, 0, 1));
      const pull = (1 - ease) / (ease + 1e-4);
      heights[spot] = (heights[spot] * pulls[spot] + rim * pull) / (pulls[spot] + pull);
      pulls[spot] += pull;
    }
  }
  return { inside, steep };
}

/** Finds how wet the ground is beside and under sheets of water, and gives the shore small hollows and mounds. Some of them the river can flood.
 * @param {Shape[]} shapes @param {Float32Array} heights changed in place @param {Grid} grid
 * @returns {Uint8Array | null} 0 = dry, 255 = SHORE.range metres lower than dry ground. null: there is no water here */
function wetGround(shapes, heights, grid) {
  /** @type {Uint8Array | null} */
  let wet = null;
  for (const { style, parts, reach } of shapes.filter(isSheet)) {
    const list = () => new Float32Array(heights.length);
    const limit = Math.fround(reach * reach);
    /** @type {NearestSpots} */
    const nearest = { distSq: list().fill(limit), across: list(), beyond: list(), y: list(), width: list(), depth: list() };
    for (const part of parts) findNearest(part, reach, grid, nearest);
    const half = style.edges[style.edges.length - 1][0];
    for (let spot = 0; spot < heights.length; spot++) {
      if (nearest.distSq[spot] >= limit) continue;
      const within = Math.min(half * nearest.width[spot] - Math.abs(nearest.across[spot]), -nearest.beyond[spot]);
      if (within <= 0) continue;
      const edge = smooth(clamp(within / SHORE.edge, 0, 1)); // no change may start suddenly
      const above = heights[spot] - nearest.y[spot];
      const x = grid.startX + (spot % grid.side) * grid.spacing + (grid.shifts ? grid.shifts[spot * 2] : 0);
      const z = grid.startZ + Math.floor(spot / grid.side) * grid.spacing + (grid.shifts ? grid.shifts[spot * 2 + 1] : 0);
      const near = edge * smooth(clamp(1 - Math.abs(above - SHORE.bumpsAt) / SHORE.bumpsReach, 0, 1));
      if (near > 0) for (const { scale, height } of SHORE.bumps) heights[spot] += valueNoise(x / scale + 23.1, z / scale - 7.7) * height * near;
      const soaked = clamp((SHORE.dry - heights[spot] + nearest.y[spot]) / SHORE.range, 0, 1) * edge;
      if (soaked > 0) (wet ??= new Uint8Array(heights.length))[spot] = Math.max(wet[spot], soaked * 255);
    }
  }
  return wet;
}

/** Metres that a spot lies above the water. @param {number} wet 0-255 */
export const aboveWater = (wet) => SHORE.dry - (wet / 255) * SHORE.range;

/** Checks one part against the grid spots around it, keeping the closest match for each.
 * @param {ShapePart} part @param {number} reach @param {Grid} grid @param {NearestSpots} nearest */
function findNearest({ stations, isStart, isEnd, ...part }, reach, { side, spacing, startX, startZ, shifts }, nearest) {
  const range = part.radius + reach + (shifts ? FACETS.shift : 0);
  const toStep = (/** @type {number} */ value) => clamp(Math.floor(value / spacing), -1, side - 1);
  const [firstColumn, lastColumn] = [toStep(part.x - range - startX) + 1, toStep(part.x + range - startX)];
  const [firstRow, lastRow] = [toStep(part.z - range - startZ) + 1, toStep(part.z + range - startZ)];
  if (firstColumn > lastColumn || firstRow > lastRow) return;
  const last = stations.length - 2;
  // Plain number lists: a wide river checks millions of pairs, and reading objects would double the time.
  const fromX = Float64Array.from(stations, ({ x }) => x);
  const fromZ = Float64Array.from(stations, ({ z }) => z);
  const alongX = fromX.map((x, i) => fromX[Math.min(i + 1, last + 1)] - x);
  const alongZ = fromZ.map((z, i) => fromZ[Math.min(i + 1, last + 1)] - z);
  const lengthSq = alongX.map((x, i) => x * x + alongZ[i] * alongZ[i]);

  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const spot = row * side + column;
      const x = startX + column * spacing + (shifts ? shifts[spot * 2] : 0);
      const z = startZ + row * spacing + (shifts ? shifts[spot * 2 + 1] : 0);
      const middleX = x - part.x;
      const middleZ = z - part.z;
      const middleSq = middleX * middleX + middleZ * middleZ;
      if (middleSq > range * range) continue;
      let bestSq = nearest.distSq[spot];
      // Even the closest end of this part may be further than a match we already have.
      if (middleSq > (Math.sqrt(bestSq) + part.radius) ** 2) continue;
      let best = -1;
      for (let i = 0; i <= last; i++) {
        const offX = x - fromX[i];
        const offZ = z - fromZ[i];
        const freeT = (offX * alongX[i] + offZ * alongZ[i]) / lengthSq[i];
        const t = freeT < 0 ? 0 : freeT > 1 ? 1 : freeT;
        const distSq = (alongX[i] * t - offX) ** 2 + (alongZ[i] * t - offZ) ** 2;
        if (distSq >= bestSq) continue;
        bestSq = distSq;
        best = i;
      }
      if (best < 0) continue;

      const from = stations[best];
      const to = stations[best + 1];
      const length = Math.sqrt(lengthSq[best]);
      const offX = x - from.x;
      const offZ = z - from.z;
      const freeT = (offX * alongX[best] + offZ * alongZ[best]) / lengthSq[best];
      const t = clamp(freeT, 0, 1);
      let beyond = -Infinity;
      if (isStart && best === 0) beyond = -freeT * length;
      if (isEnd && best === last) beyond = Math.max(beyond, (freeT - 1) * length);
      const sideways = (offZ * alongX[best] - offX * alongZ[best]) / length;
      nearest.distSq[spot] = bestSq;
      nearest.across[spot] = beyond > 0 ? sideways : Math.sign(sideways) * Math.sqrt(bestSq);
      nearest.beyond[spot] = beyond;
      nearest.y[spot] = lerp(from.y, to.y, t);
      nearest.width[spot] = lerp(from.width, to.width, t);
      nearest.depth[spot] = lerp(from.depth, to.depth, t);
    }
  }
}

// ============================================================================
// GROUND: DETAIL
// Adds everything smaller than the curves: steps, rock layers, crags and bumps.
// It depends only on world position and the numbers spread from the curves,
// so every chunk and every detail level agrees on the same ground.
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

/** Soft bumps, in metres. @param {number} x @param {number} z @param {number} roughness 0-1 */
function roughenHeight(x, z, roughness) {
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

/** Sharp crests with hollows between them, in metres. @param {number} x @param {number} z @param {number} rockiness 0-1 */
function cragHeight(x, z, rockiness) {
  const scale = 1 / ROCK.scale;
  const large = 1 - Math.abs(valueNoise(x * scale + 11.3, z * scale - 57.1)) * 2;
  const small = 1 - Math.abs(valueNoise(x * scale * 2.7 - 83.9, z * scale * 2.7 + 23.5)) * 2;
  return (large * 0.7 + small * 0.3) * rockiness * ROCK.maxHeight;
}

/** Turns an even slope into flat treads and steep risers.
 * @param {number} height @param {{ stepHeight: number, flatness: number }} profile */
function stepHeightAt(height, { stepHeight, flatness }) {
  const steps = height / stepHeight;
  const whole = Math.floor(steps);
  const part = steps - whole;
  const riser = smooth(clamp((part - 0.5) / STEP_RISER + 0.5, 0, 1));
  return (whole + lerp(part, riser, flatness)) * stepHeight;
}

/** Rock layers, bottom to top, repeating forever. A hard layer wears back slowly, so it stands as a small cliff;
 * the soft ones between them become gentle ledges. `from` and `size` are the layer's share of an even slope,
 * `bottom` and `thickness` are where it really ends up. Both columns add up to the same total. */
const LAYERS = (() => {
  const total = STRATA.layers.reduce((sum, layer) => sum + layer.thickness, 0);
  const worn = STRATA.layers.map((layer) => layer.thickness * (1 - layer.hardness));
  const wornTotal = worn.reduce((sum, size) => sum + size, 0);
  let from = 0;
  let bottom = 0;
  return STRATA.layers.map(({ thickness }, i) => {
    const layer = { from, size: (worn[i] / wornTotal) * total, bottom, thickness };
    from += layer.size;
    bottom += thickness;
    return layer;
  });
})();
const LAYERS_TOTAL = LAYERS.reduce((sum, layer) => sum + layer.thickness, 0);

/** Layers are not perfectly level: they rise and sink slowly across the land. @param {number} x @param {number} z */
const layerDrift = (x, z) => valueNoise(x / STRATA.driftScale + 5.5, z / STRATA.driftScale - 8.2) * STRATA.drift;

/** How far wear moves a height up or down, at full strength. @param {number} height above the drifting layers */
function wearLayers(height) {
  const inside = height - Math.floor(height / LAYERS_TOTAL) * LAYERS_TOTAL;
  let i = LAYERS.length - 1;
  while (i > 0 && inside < LAYERS[i].from) i--;
  const { from, size, bottom, thickness } = LAYERS[i];
  return bottom + ((inside - from) / size) * thickness - inside;
}

/** How much of the ground is covered by dunes here, 0-1. @param {number} x @param {number} z @param {number} height of the land without dunes @param {number} dunes the land's own value */
function coverWithDunes(x, z, height, dunes) {
  if (dunes < 0.1 || height > DUNES.highest[1]) return 0; // a trace that spread from far away, for example onto fields
  const field = valueNoise(x / DUNES.fieldScale + 71.3, z / DUNES.fieldScale - 44.9);
  const low = 1 - smooth(clamp((height - DUNES.highest[0]) / (DUNES.highest[1] - DUNES.highest[0]), 0, 1));
  return ((dunes - 0.1) / 0.9) * low * smooth(clamp((field - DUNES.fieldShare) / 0.4, 0, 1));
}

/** One hill: its middle, then how x and z turn into its long and its wide direction (1 = its edge), and its height.
 * @typedef {{ cellX: number, cellZ: number, x: number, z: number, longX: number, longZ: number, wideX: number, wideZ: number, height: number }} Dune */

/** Hills made lately, so that neighbouring spots do not make them again. One list per kind. @type {Dune[][]} */
const recentDunes = DUNES.hills.map(() => []);

/** The hill that belongs to a square. @param {number} kind @param {number} cellX @param {number} cellZ @returns {Dune} */
function getDune(kind, cellX, cellZ) {
  const place = (cellX & 63) * 64 + (cellZ & 63);
  const recent = recentDunes[kind][place];
  if (recent && recent.cellX === cellX && recent.cellZ === cellZ) return recent;
  const { spacing, height } = DUNES.hills[kind];
  const random = (/** @type {number} */ which) =>
    hashCorner(cellX + DUNE_SEED * 7919 + (kind * 8 + which) * 104729, cellZ - (kind * 8 + which) * 15485863) / 2 + 0.5;
  const angle = random(2) * Math.PI;
  const long = lerp(0.6, 1, random(3)) * spacing; // never more than one square, so only the squares around a spot matter
  const wide = long * lerp(0.6, 1, random(4));
  return (recentDunes[kind][place] = {
    cellX,
    cellZ,
    x: (cellX + random(0)) * spacing,
    z: (cellZ + random(1)) * spacing,
    longX: Math.cos(angle) / long,
    longZ: Math.sin(angle) / long,
    wideX: -Math.sin(angle) / wide,
    wideZ: Math.cos(angle) / wide,
    height: random(6) < DUNES.chance ? height * lerp(0.4, 1, random(5)) : 0,
  });
}

/** All hills at a spot together: their height, and how much they climb per metre east and south. @param {number} x @param {number} z */
function sumDunes(x, z) {
  let [height, slopeX, slopeZ] = [0, 0, 0];
  for (let kind = 0; kind < DUNES.hills.length; kind++) {
    const { spacing } = DUNES.hills[kind];
    const cellX = Math.floor(x / spacing);
    const cellZ = Math.floor(z / spacing);
    for (let i = 0; i < 9; i++) {
      const dune = getDune(kind, cellX + (i % 3) - 1, cellZ + Math.floor(i / 3) - 1);
      const [offX, offZ] = [x - dune.x, z - dune.z];
      const long = offX * dune.longX + offZ * dune.longZ;
      const wide = offX * dune.wideX + offZ * dune.wideZ;
      const inside = 1 - long * long - wide * wide;
      if (inside <= 0) continue;
      // Rounded on top, and flat where it meets the ground, so no edge shows.
      height += inside * inside * dune.height;
      const fall = -4 * inside * dune.height;
      slopeX += fall * (long * dune.longX + wide * dune.wideX);
      slopeZ += fall * (long * dune.longZ + wide * dune.wideZ);
    }
  }
  return { height, slopeX, slopeZ };
}

/** Brightness of the sand: soft light on the side towards the sun, soft shade on the other. @param {number} x @param {number} z */
function shadeDunes(x, z) {
  const { slopeX, slopeZ } = sumDunes(x, z);
  const [sunX, , sunZ] = LIGHT.sun.direction;
  const light = -(slopeX * sunX + slopeZ * sunZ) / Math.hypot(sunX, sunZ);
  return 1 + clamp(light * DUNES.shade, -0.25, 0.1);
}

/** Final height of a spot. @param {number} x @param {number} z @param {number} height from the curves
 * @param {Float32Array} traits @param {number} at where this spot's traits start @param {number} cover share of the ground under dunes */
function addDetail(x, z, height, traits, at, cover) {
  STEP_PROFILES.forEach((profile, i) => {
    const share = traits[at + TRAIT.steps + i];
    if (share > 0.01) height += (stepHeightAt(height, profile) - height) * share;
  });
  const rockiness = traits[at + TRAIT.rockiness] * (1 - cover); // sand buries the rock
  if (rockiness > 0.01) height += cragHeight(x, z, rockiness);
  const strata = traits[at + TRAIT.strata] * (1 - cover);
  if (strata > 0.01) height += wearLayers(height - layerDrift(x, z)) * strata;
  const roughness = traits[at + TRAIT.roughness];
  if (roughness > 0) {
    height += roughenHeight(x, z, roughness);
    height += valueNoise(x / FACETS.reliefScale - 31.7, z / FACETS.reliefScale + 12.9) * FACETS.relief * Math.min(1, roughness / FACETS.fullFrom) * (1 - cover); // sand is smooth
  }
  return height;
}

/** How green the ground's own colour is, 0-1. It ends a little after the grass does. The same sum as in the shader. @param {number} green metres from the desert */
const greenShare = (green) => smooth(clamp((green - GREEN.soft[0]) / (GREEN.soft[1] - GREEN.soft[0]), 0, 1));

/** Distance from the desert as one byte: 0 = GREEN.reach metres or more inside the green land, 255 = as far outside. @param {number} green metres */
const codeGreen = (green) => Math.round(clamp(0.5 - green / GREEN.reach / 2, 0, 1) * 255);
/** Share of the grass that is left near the desert, 0-1. @param {number} code see codeGreen */
export const grassLeft = (code) => smooth(clamp(((0.5 - code / 255) * 2 * GREEN.reach) / GREEN.fade, 0, 1));

/** How thick the grass is, 0-1. It covers all fields, thicker in some places than in others, and thins out towards bare land and slopes.
 * @param {number} x @param {number} z @param {number} upward 1 = level @param {number} green metres from the desert */
function growGrass(x, z, upward, green) {
  if (green <= -GREEN.reach || upward < 0.8) return 0; // up to the border and a bit past it; the fade itself is worked out per blade and per pixel
  const patch = valueNoise(x / GRASS.patchScale + 3.7, z / GRASS.patchScale - 61.2) + 0.5 * valueNoise(x / (GRASS.patchScale * 0.3) - 17.1, z / (GRASS.patchScale * 0.3) + 9.6);
  const thickness = lerp(GRASS.thinnest, 1, smooth(clamp(patch * 0.7 + 0.5, 0, 1)));
  return thickness * clamp((upward - 0.8) / 0.12, 0, 1);
}

/** Final colour of a spot, and how strongly layers and grooves are drawn over it. They only show where the ground is steep.
 * @param {number} x @param {number} z @param {number} upward slope: 1 = level ground, 0 = a wall
 * @param {Float32Array} traits @param {number} at where this spot's traits start @param {number} cover share of the ground under dunes
 * @param {{ colors: Uint16Array, marks: Uint8Array }} tile the largest number means full @param {number} vertex @param {number} green see measureGreen @param {number} [wet] 0-255, see wetGround */
function paintGround(x, z, upward, traits, at, cover, { colors, marks }, vertex, green, wet = 0) {
  const rockiness = traits[at + TRAIT.rockiness] * (1 - cover);
  const strata = traits[at + TRAIT.strata] * (1 - cover);
  const grooves = traits[at + TRAIT.grooves] * (1 - cover);
  let bare = 0;
  let shade = 1;
  for (const { scale, amount } of TERRAIN.patches) shade += valueNoise(x / scale, z / scale) * amount;
  if (cover > 0) shade *= lerp(1, shadeDunes(x, z), cover);
  if (rockiness > 0.01 || strata > 0.01 || grooves > 0.01) {
    const steep = smooth(clamp((1 - upward - ROCK.bareFrom) / (ROCK.bareTo - ROCK.bareFrom), 0, 1));
    bare = steep * Math.max(rockiness, strata);
    marks[vertex * 4] = clamp(strata * steep, 0, 1) * 255;
    marks[vertex * 4 + 1] = clamp(grooves * steep, 0, 1) * 255;
    marks[vertex * 4 + 2] = (layerDrift(x, z) / STRATA.drift + 1) * 0.5 * 255; // how far the layers have risen here
  }
  marks[vertex * 4 + 3] = growGrass(x, z, upward, green) * clamp((aboveWater(wet) - SHORE.grassFrom[0]) / (SHORE.grassFrom[1] - SHORE.grassFrom[0]), 0, 1) * 255;
  // The colours of field and desert blend over hundreds of metres. This moves the change to where the grass ends.
  const shift = greenShare(green) - traits[at + TRAIT.grass];
  for (let c = 0; c < 3; c++) colors[vertex * 3 + c] = clamp(lerp(lerp(Math.max(0, traits[at + TRAIT.color + c] + GREEN_SHIFT[c] * shift), DUNE_COLOR[c], cover * 0.7), ROCK_COLOR[c], bare) * shade, 0, 1) * 65535;
}

// ============================================================================
// GROUND: BETWEEN CURVES
// Fills the space between curves for one block of land.
// Each curve holds the ground at its own height, and the values spread out from it like heat.
// The result slopes evenly between curves and never rises above or dips below them.
// Heights use the finest grid. Everything else changes slowly, so it stops one grid earlier.
// ============================================================================

// Big shapes settle on small coarse grids, where passes are cheap. Finer grids only polish.
const SOLVE_STEPS = [
  { coarseness: 8, passes: 120, traitPasses: 50 },
  { coarseness: 4, passes: 60, traitPasses: 16 },
  { coarseness: 2, passes: 24, traitPasses: 6 },
  { coarseness: 1, passes: 6, traitPasses: 0 },
];
const TRAIT_COARSENESS = 2; // the last grid used for traits. They need fewer passes too: nobody sees a colour that is 1% off
const OVER_RELAX = 1.75; // pushes each step a bit further, so it settles sooner
const HOLD_STRENGTH = 24; // how firmly a curve pins the ground

/** One number for every grid spot. @typedef {Float32Array} Plane */
/** heights has one plane; traits has one per trait, on a coarser grid. A single number means "the same everywhere".
 * @typedef {{ heights: Plane, traits: Plane[] }} Field */

const HEIGHT_SIDE = (TERRAIN.fieldBlock * 2) / TERRAIN.fieldSpacing + 1;
const TRAIT_SPACING = TERRAIN.fieldSpacing * TRAIT_COARSENESS;
const TRAIT_SIDE = (TERRAIN.fieldBlock * 2) / TRAIT_SPACING + 1;

/** Open land, used where no curve is near. @type {Field} */
const OPEN_FIELD = {
  heights: new Float32Array(HEIGHT_SIDE ** 2).fill(TERRAIN.base.height),
  traits: BASE_TRAITS.map((value) => new Float32Array(TRAIT_SIDE ** 2).fill(value)),
};

/**
 * @param {CurvePiece[]} pieces curves near this block
 * @param {number} centreX @param {number} centreZ @param {number} halfSize metres
 * @returns {Field}
 */
function solveField(pieces, centreX, centreZ, halfSize) {
  if (!pieces.length) return OPEN_FIELD;
  const base = [TERRAIN.base.height, ...BASE_TRAITS];
  // A trait that is the same on every curve and in open land needs no spreading. Most blocks have several.
  const varies = base.map((value, c) => c === 0 || pieces.some((piece) => piece.traits[c - 1] !== value));
  /** @type {Plane[]} */
  let planes = [];
  let side = 0;
  /** @type {Plane[]} */
  let traits = [];
  for (const { coarseness, passes, traitPasses } of SOLVE_STEPS) {
    const spacing = TERRAIN.fieldSpacing * coarseness;
    const nextSide = (halfSize * 2) / spacing + 1;
    const channels = coarseness >= TRAIT_COARSENESS ? base.length : 1;
    planes = Array.from({ length: channels }, (_, c) =>
      side && varies[c] ? refinePlane(planes[c], side, nextSide) : new Float32Array(nextSide * nextSide).fill(base[c]));
    side = nextSide;
    const holds = holdCurves(pieces, varies.slice(0, channels), centreX - halfSize, centreZ - halfSize, spacing, side);
    const basePull = (spacing / TERRAIN.baseDistance) ** 2;
    const share = holds.strength.map((hold) => OVER_RELAX / (4 + hold + basePull));
    planes.forEach((plane, c) => {
      if (varies[c]) spreadPlane(plane, share, holds.strength, holds.targets[c], basePull * base[c], side, c ? traitPasses : passes);
    });
    if (coarseness === TRAIT_COARSENESS) traits = planes.slice(1);
  }
  return { heights: planes[0], traits };
}

/** Doubles the grid detail, averaging the new in-between spots.
 * @param {Plane} plane @param {number} side @param {number} nextSide */
function refinePlane(plane, side, nextSide) {
  const next = new Float32Array(nextSide * nextSide);
  for (let row = 0; row < nextSide; row++) {
    const top = (row >> 1) * side;
    const bottom = ((row + 1) >> 1) * side;
    for (let column = 0; column < nextSide; column++) {
      const left = column >> 1;
      const right = (column + 1) >> 1;
      next[row * nextSide + column] = (plane[top + left] + plane[top + right] + plane[bottom + left] + plane[bottom + right]) / 4;
    }
  }
  return next;
}

/** Finds the grid spots beside a curve, and the value each is held at. Crossing curves are averaged.
 * @param {CurvePiece[]} pieces @param {boolean[]} varies which values to collect: height first, then the traits
 * @param {number} startX @param {number} startZ @param {number} spacing @param {number} side */
function holdCurves(pieces, varies, startX, startZ, spacing, side) {
  const strength = new Float32Array(side * side);
  const totals = new Float32Array(side * side);
  const targets = varies.map((needed) => new Float32Array(needed ? side * side : 0));
  const wanted = varies.flatMap((needed, c) => (needed && c > 0 ? [c] : []));
  const reach = spacing * 1.5;
  for (const { ax: worldX, az: worldZ, ay, bx, bz, by, traits } of pieces) {
    const ax = worldX - startX;
    const az = worldZ - startZ;
    const alongX = bx - worldX;
    const alongZ = bz - worldZ;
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
        const distance = Math.sqrt((x - alongX * t) ** 2 + (z - alongZ * t) ** 2);
        if (distance >= reach) continue;
        const weight = (1 - distance / reach) ** 2;
        const spot = row * side + column;
        if (weight > strength[spot]) strength[spot] = weight;
        totals[spot] += weight;
        targets[0][spot] += (ay + (by - ay) * t) * weight;
        for (const c of wanted) targets[c][spot] += traits[c - 1] * weight;
      }
    }
  }
  for (let spot = 0; spot < totals.length; spot++) {
    if (!totals[spot]) continue;
    strength[spot] *= HOLD_STRENGTH;
    targets[0][spot] /= totals[spot];
    for (const c of wanted) targets[c][spot] /= totals[spot];
  }
  return { strength, targets };
}

/** Repeatedly moves every spot towards the average of its 4 neighbours, its curve, and (very weakly) open land.
 * This is the busiest loop of the whole generator, so it is written for speed.
 * @param {Plane} plane @param {Float32Array} share @param {Float32Array} strength @param {Float32Array} targets
 * @param {number} basePush pull towards open land, times its value @param {number} side @param {number} passes */
function spreadPlane(plane, share, strength, targets, basePush, side, passes) {
  const last = side - 1;
  const push = new Float32Array(plane.length);
  for (let spot = 0; spot < push.length; spot++) push[spot] = strength[spot] * targets[spot] + basePush;
  for (let pass = 0; pass < passes; pass++) {
    for (let row = 0; row < side; row++) {
      const start = row * side;
      const above = row > 0 ? -side : side; // borders mirror inwards
      const below = row < last ? side : -side;
      let left = plane[start + 1];
      for (let spot = start; spot < start + last; spot++) {
        const pull = plane[spot + above] + plane[spot + below] + left + plane[spot + 1] + push[spot];
        left = plane[spot] += pull * share[spot] - plane[spot] * OVER_RELAX;
      }
      const end = start + last;
      plane[end] += (plane[end + above] + plane[end + below] + left * 2 + push[end]) * share[end] - plane[end] * OVER_RELAX;
    }
  }
}

// ============================================================================
// GROUND: ANY POSITION
// Answers "what is the ground like at this world position?"
// Overlapping field blocks are cross-faded, so there is no visible border between them.
// ============================================================================

const BLOCK = TERRAIN.fieldBlock; // distance between block centres; each block reaches this far each way
const MAX_BLOCKS = 300; // a 7 x 7 chunk area needs 289; finished blocks kept in memory, about 0.2 MB each

/** How far past a position the sampler may look for curves: two blocks, plus the reach of the coarsest grid. */
export const FIELD_MARGIN = BLOCK * 2 + TERRAIN.fieldSpacing * SOLVE_STEPS[0].coarseness * 1.5;

/** @param {(centreX: number, centreZ: number, halfSize: number) => CurvePiece[]} findPieces curves that touch a square,
 * always in the same order, so every worker gets exactly the same ground */
export function createTerrainSampler(findPieces) {
  /** @type {Map<string, Field>} */
  const blocks = new Map();

  /** @param {number} blockX @param {number} blockZ */
  function getBlock(blockX, blockZ) {
    const key = gridKey(blockX, blockZ);
    let block = blocks.get(key);
    if (block) blocks.delete(key); // moves it to the end of the line
    else {
      const [centreX, centreZ] = [blockX * BLOCK, blockZ * BLOCK];
      block = solveField(findPieces(centreX, centreZ, FIELD_MARGIN - BLOCK), centreX, centreZ, BLOCK);
      if (blocks.size >= MAX_BLOCKS) blocks.delete(/** @type {string} */ (blocks.keys().next().value)); // drop the one unused longest
    }
    blocks.set(key, block);
    return block;
  }

  /**
   * Fades the blocks into one sheet that covers a grid. The sheet's spots are the blocks' own spots,
   * so nothing has to be interpolated here.
   * @param {Grid} grid @param {number} spacing of the sheet: that of the planes
   * @param {number} blockSide spots along one side of a block's planes @param {(field: Field) => Plane[]} getPlanes
   */
  function joinBlocks({ side, spacing: step, startX, startZ }, spacing, blockSide, getPlanes) {
    const first = { column: Math.floor(startX / spacing), row: Math.floor(startZ / spacing) };
    const width = Math.floor((startX + (side - 1) * step) / spacing) - first.column + 2;
    const depth = Math.floor((startZ + (side - 1) * step) / spacing) - first.row + 2;
    const perBlock = BLOCK / spacing;
    /** @type {Plane[]} */
    const sheet = [];
    for (let blockZ = Math.floor(first.row / perBlock); blockZ * perBlock < first.row + depth + perBlock; blockZ++) {
      for (let blockX = Math.floor(first.column / perBlock); blockX * perBlock < first.column + width + perBlock; blockX++) {
        // Where the block starts on the sheet. It fades from 1 at its centre to 0 at the centres of its neighbours.
        const left = (blockX - 1) * perBlock - first.column;
        const top = (blockZ - 1) * perBlock - first.row;
        const [firstColumn, lastColumn] = [Math.max(0, left + 1), Math.min(width, left + blockSide - 1) - 1];
        const [firstRow, lastRow] = [Math.max(0, top + 1), Math.min(depth, top + blockSide - 1) - 1];
        if (firstColumn > lastColumn || firstRow > lastRow) continue;
        getPlanes(getBlock(blockX, blockZ)).forEach((plane, c) => {
          const joined = (sheet[c] ??= new Float32Array(width * depth));
          for (let row = firstRow; row <= lastRow; row++) {
            const shareZ = smooth(1 - Math.abs((row - top) / perBlock - 1));
            const from = (row - top) * blockSide - left;
            for (let column = firstColumn; column <= lastColumn; column++) {
              joined[row * width + column] += plane[from + column] * shareZ * smooth(1 - Math.abs((column - left) / perBlock - 1));
            }
          }
        });
      }
    }
    return { sheet, width, first };
  }

  /** Spreads one property of the joined blocks over a grid. @param {Grid} grid @param {number} spacing @param {number} blockSide
   * @param {(field: Field) => Plane[]} getPlanes @param {number} count how many planes there are
   * @returns {Float32Array} `count` numbers per grid spot */
  function readField(grid, spacing, blockSide, getPlanes, count) {
    const { side, spacing: step, startX, startZ, shifts } = grid;
    const { sheet, width, first } = joinBlocks(grid, spacing, blockSide, getPlanes);
    const out = new Float32Array(side * side * count);
    for (let row = 0; row < side; row++) {
      for (let column = 0; column < side; column++) {
        const placeX = (startX + column * step + (shifts ? shifts[(row * side + column) * 2] : 0)) / spacing - first.column;
        const placeZ = (startZ + row * step + (shifts ? shifts[(row * side + column) * 2 + 1] : 0)) / spacing - first.row;
        const left = Math.floor(placeX);
        const top = Math.floor(placeZ);
        const u = placeX - left;
        const v = placeZ - top;
        const at = top * width + left;
        const to = (row * side + column) * count;
        for (let c = 0; c < count; c++) {
          const plane = sheet[c];
          out[to + c] = (plane[at] * (1 - u) + plane[at + 1] * u) * (1 - v) + (plane[at + width] * (1 - u) + plane[at + width + 1] * u) * v;
        }
      }
    }
    return out;
  }

  /** How far each spot of a grid lies inside the green land, in metres; below 0 is desert.
   * @param {Grid} grid @param {boolean} isWide also measure it for spots up to GREEN.blobs from the border, for plants
   * @returns {{ greens: Float32Array, rooms: Float32Array | null }} greens: exact near the border, and just a big number further away. rooms: rougher, but right everywhere */
  function measureGreen(grid, isWide) {
    const { side, spacing: step, startX, startZ, shifts } = grid;
    // The sheet reaches past the grid, so that neighbouring chunks agree on their border.
    const pad = Math.ceil((isWide ? GREEN.blobs : GREEN.fade + 60) / TRAIT_SPACING) + 1;
    const { sheet: [grass], width, first } = joinBlocks({
      side: side + Math.ceil((2 * pad * TRAIT_SPACING) / step), spacing: step, startX: startX - pad * TRAIT_SPACING, startZ: startZ - pad * TRAIT_SPACING,
    }, TRAIT_SPACING, TRAIT_SIDE, (field) => [field.traits[TRAIT.grass]]);
    const depth = grass.length / width;

    // Grass fades slowly from the fields to the desert. Its value and how fast it changes tell where it is one half, which is the border.
    const near = grass.map((value, at) => {
      const [column, row] = [at % width, Math.floor(at / width)];
      const [left, right] = [column ? at - 1 : at, column < width - 1 ? at + 1 : at];
      const [above, below] = [row ? at - width : at, row < depth - 1 ? at + width : at];
      const change = Math.hypot((grass[right] - grass[left]) / (right - left), ((grass[below] - grass[above]) * width) / (below - above)) / TRAIT_SPACING;
      return clamp((value - 0.5) / Math.max(change, 1e-4), -400, 400);
    });
    // Further in, that guess jumps up. A classic distance map in two passes takes over there: rougher, but right.
    const wide = grass.map((value) => (value < 0.5 ? 0 : 1e6));
    const reach = (/** @type {number} */ at, /** @type {number} */ way) => {
      const column = at % width;
      const row = Math.floor(at / width);
      const look = (/** @type {number} */ stepX, /** @type {number} */ stepZ) => {
        if (column + stepX < 0 || column + stepX >= width || row + stepZ < 0 || row + stepZ >= depth) return;
        wide[at] = Math.min(wide[at], wide[at + stepX + stepZ * width] + Math.hypot(stepX, stepZ) * TRAIT_SPACING);
      };
      for (const [stepX, stepZ] of [[-1, 0], [-1, -1], [0, -1], [1, -1]]) look(stepX * way, stepZ * way);
    };
    for (let at = 0; at < wide.length; at++) reach(at, 1);
    for (let at = wide.length - 1; at >= 0; at--) reach(at, -1);
    const metres = near.map((value, at) => (value > TRAIT_SPACING ? clamp(wide[at] - TRAIT_SPACING / 2, TRAIT_SPACING, Math.min(value, 400)) : value));

    const greens = new Float32Array(side * side);
    const rooms = isWide ? new Float32Array(side * side) : null;
    for (let spot = 0; spot < greens.length; spot++) {
      const x = startX + (spot % side) * step + (shifts ? shifts[spot * 2] : 0);
      const z = startZ + Math.floor(spot / side) * step + (shifts ? shifts[spot * 2 + 1] : 0);
      const [placeX, placeZ] = [x / TRAIT_SPACING - first.column, z / TRAIT_SPACING - first.row];
      const [left, top] = [Math.floor(placeX), Math.floor(placeZ)];
      const [u, v] = [placeX - left, placeZ - top];
      const at = top * width + left;
      const read = (/** @type {Float32Array} */ plane) => lerp(lerp(plane[at], plane[at + 1], u), lerp(plane[at + width], plane[at + width + 1], u), v);
      greens[spot] = read(metres) + GREEN.ragged.reduce((sum, { scale, amount }) => sum + valueNoise(x / scale + 51.7, z / scale - 33.3) * amount, 0);
      if (rooms) rooms[spot] = Math.min(read(wide), GREEN.blobs);
    }
    return { greens, rooms };
  }

  /**
   * Samples a whole square grid at once. This is much faster than asking spot by spot.
   * @param {Grid} grid @param {'heights' | 'far' | 'full'} [want] heights: leave out how green the land is. full: also what plants need
   * @returns {{ heights: Float32Array, traits: Float32Array, covers: Float32Array, greens: Float32Array, rooms: Float32Array | null }} traits: TRAIT_COUNT numbers per spot. covers: share under dunes. greens, rooms: see measureGreen
   */
  function sampleGrid(grid, want = 'heights') {
    const { side, spacing, startX, startZ, shifts } = grid;
    const heights = readField(grid, TERRAIN.fieldSpacing, HEIGHT_SIDE, (field) => [field.heights], 1);
    const traits = readField(grid, TRAIT_SPACING, TRAIT_SIDE, (field) => field.traits, TRAIT_COUNT);
    const covers = new Float32Array(heights.length);
    for (let spot = 0; spot < heights.length; spot++) {
      const x = startX + (spot % side) * spacing + (shifts ? shifts[spot * 2] : 0);
      const z = startZ + Math.floor(spot / side) * spacing + (shifts ? shifts[spot * 2 + 1] : 0);
      const cover = coverWithDunes(x, z, heights[spot], traits[spot * TRAIT_COUNT + TRAIT.dunes]);
      covers[spot] = cover;
      heights[spot] = addDetail(x, z, heights[spot], traits, spot * TRAIT_COUNT, cover);
      // The land is finished here; now the wind lays sand over it.
      if (cover > 0) heights[spot] += (sumDunes(x, z).height - DUNES.sink * DUNES.hills[0].height) * cover;
    }
    return { heights, traits, covers, ...(want === 'heights' ? { greens: new Float32Array(0), rooms: null } : measureGreen(grid, want === 'full')) };
  }

  return {
    sampleGrid,
    /** Height of one spot. @param {number} x @param {number} z */
    sampleHeight: (x, z) => sampleGrid({ side: 1, spacing: 1, startX: x, startZ: z }).heights[0],
  };
}

// ============================================================================
// CHUNKS
// Builds the raw vertex data for one chunk. No three.js here, so it runs in a worker.
// A chunk is split into tiles. The land is made of facets: flat triangles, about 13 m wide, whose corners are
// nudged off the grid so that no rows show. Lower detail skips grid lines. Only tiles with a shape on them get
// a finer grid, because the ground has to meet the shape's rim; elsewhere on the tile it follows the same facets.
//
// A tile's vertices: first every spot of its finest grid, then one more for each facet of each detail level it has.
// The graphics card takes a triangle's colour and slope from its last corner, so that is the facet's own vertex.
// ============================================================================

/** marks: strength of the layers, strength of the grooves, how far the layers have risen, and grass; see paintGround.
 * inside: metres within a shape's rim, where the shape covers the ground; below 0 is outside, null means no shape here.
 * wet: how low the ground lies next to a river, see wetGround; null means there is no water here.
 * dry: how near the desert is, see codeGreen; null means that all of the tile is on one side.
 * finest: the first detail level this tile has. keepDetail: never simplify this tile.
 * @typedef {{ positions: Float32Array, normals: Int16Array, colors: Uint16Array, marks: Uint8Array, inside: Float32Array | null, wet: Uint8Array | null, dry: Uint8Array | null, finest: number,
 *   keepDetail: boolean, lowest: number, highest: number }} TileShape */
/** plants: see flora.js. @typedef {{ tiles: TileShape[], parts: PartShape[], plants: ReturnType<typeof growPlants> | null }} ChunkShape */

export const TILE_SIZE = CHUNK.size / CHUNK.tilesPerSide;
export const TILE_QUADS = TILE_SIZE / CHUNK.vertexSpacing;
const TILE_SIDE = TILE_QUADS + 1;
const CHUNK_SIDE = CHUNK.size / CHUNK.vertexSpacing + 1;
const FACET_SIDE = (CHUNK_SIDE - 1) / 2 + 1; // land facets use every second line of the fine grid

/** How the vertices of a tile are ordered, for each finest level it can have. step: grid steps between its spots.
 * side: spots along one side. starts: where the facets of each stride begin. */
export const TILE_LAYOUTS = DETAIL_LEVELS.map(({ stride: step }, finest) => {
  const side = TILE_QUADS / step + 1;
  let count = side ** 2;
  /** @type {Record<number, number>} */
  const starts = {};
  for (const { stride } of DETAIL_LEVELS.slice(finest)) {
    starts[stride] = count;
    count += 2 * (TILE_QUADS / stride) ** 2;
  }
  return { step, side, starts, count };
});

/**
 * Everything one chunk draws: its ground, and its own parts of any bigger shapes.
 * Positions are relative to the chunk centre, so numbers stay small.
 * @param {Terrain} terrain @param {number} chunkX @param {number} chunkZ
 * @param {boolean} [isFull] false: only the last detail level, for chunks far away
 * @returns {Promise<ChunkShape>}
 */
export async function buildChunkShape(terrain, chunkX, chunkZ, isFull = true) {
  const [centreX, centreZ] = [chunkX * CHUNK.size, chunkZ * CHUNK.size];
  await terrain.prepare(centreX, centreZ, CHUNK.size / 2 + CHUNK.vertexSpacing);
  const shapes = terrain.findShapes(centreX, centreZ, CHUNK.size / 2 + CHUNK.vertexSpacing);
  const parts = shapes.flatMap((shape) =>
    shape.parts
      .filter((part) => {
        const owner = findOwner(part);
        return owner.chunkX === chunkX && owner.chunkZ === chunkZ;
      })
      .map((part) => buildPartShape(shape, part, chunkX, chunkZ, isFull)));
  if (!isFull) return { tiles: buildFarTiles(terrain.sampler, shapes, chunkX, chunkZ), parts, plants: null };
  const land = buildTiles(terrain.sampler, shapes, chunkX, chunkZ);
  return { tiles: land.tiles, parts, plants: growPlants(land, terrain.findShapes(centreX, centreZ, CHUNK.size / 2 + BLOCK).filter(isSheet), chunkX, chunkZ) };
}

/** Nudges facet corners off the grid, the same way for everyone. Corners on a tile's border only move along it, so each
 * tile stays a perfect square. @param {number} startX @param {number} startZ @param {number} [every] only give every so many corners
 * @returns {Float32Array} x and z pairs */
function nudgeCorners(startX, startZ, every = 1) {
  const spacing = CHUNK.vertexSpacing * 2;
  const perTile = TILE_QUADS / 2;
  const side = (FACET_SIDE - 1) / every + 1;
  const shifts = new Float32Array(side ** 2 * 2);
  for (let spot = 0; spot < side ** 2; spot++) {
    const column = (spot % side) * every;
    const row = Math.floor(spot / side) * every;
    const [x, z] = [Math.round(startX / spacing) + column, Math.round(startZ / spacing) + row];
    // Whole eighths of a metre, so every chunk gets exactly the same numbers.
    const nudge = (/** @type {number} */ offset) => Math.round(hashCorner(x + offset, z - offset) * FACETS.shift * 8) / 8;
    if (column % perTile) shifts[spot * 2] = nudge(7919);
    if (row % perTile) shifts[spot * 2 + 1] = nudge(-104729);
  }
  return shifts;
}

/** Fills in the spots of a fine grid that lie between facet corners: each is halfway along a facet's side.
 * @param {ArrayLike<number> & { [i: number]: number }} values the corners are already in place @param {number} side @param {number} size numbers per spot
 * @param {(column: number, row: number) => boolean} [wanted] */
function fillBetween(values, side, size, wanted) {
  for (let row = 0; row < side; row++) {
    for (let column = row % 2 ? 0 : 1; column < side; column += row % 2 ? 1 : 2) {
      if (wanted && !wanted(column, row)) continue;
      const spot = row * side + column;
      // The two facets of a square meet along the line from its top right to its bottom left.
      const step = row % 2 ? side - (column % 2) : 1;
      for (let i = 0; i < size; i++) values[spot * size + i] = (values[(spot - step) * size + i] + values[(spot + step) * size + i]) / 2;
    }
  }
}

/** Does any land here lie near the border? @param {ArrayLike<number>} codes see codeGreen */
const isMixed = (codes) => Array.prototype.some.call(codes, (code) => code !== codes[0] || (code > 0 && code < 255));

/** An empty tile. @param {number} count vertices @param {number} finest @param {boolean} hasShape @param {boolean} hasWater @param {boolean} hasBorder @param {boolean} keepDetail @returns {TileShape} */
const createTile = (count, finest, hasShape, hasWater, hasBorder, keepDetail) => ({
  positions: new Float32Array(count * 3),
  normals: new Int16Array(count * 3),
  colors: new Uint16Array(count * 3),
  marks: new Uint8Array(count * 4),
  inside: hasShape ? new Float32Array(count) : null,
  wet: hasWater ? new Uint8Array(count) : null,
  dry: hasBorder ? new Uint8Array(count) : null,
  finest,
  keepDetail,
  lowest: Infinity,
  highest: -Infinity,
});

/** Tiles with only the last detail level. Its corners are a few of the full tiles' own, so both kinds meet exactly.
 * @param {ReturnType<typeof createTerrainSampler>} sampler
 * @param {Shape[]} shapes @param {number} chunkX @param {number} chunkZ @returns {TileShape[]} */
function buildFarTiles(sampler, shapes, chunkX, chunkZ) {
  const finest = DETAIL_LEVELS.length - 1;
  const { stride } = DETAIL_LEVELS[finest];
  const { side, count } = TILE_LAYOUTS[finest];
  const spacing = CHUNK.vertexSpacing * stride;
  const startX = chunkX * CHUNK.size - CHUNK.size / 2;
  const startZ = chunkZ * CHUNK.size - CHUNK.size / 2;
  const gridSide = (CHUNK_SIDE - 1) / stride + 1;
  const shifts = nudgeCorners(startX, startZ, stride / 2);
  const grid = { side: gridSide, spacing, startX, startZ, shifts };
  const { heights, traits, covers, greens } = sampler.sampleGrid(grid, 'far');
  const { inside } = fitGround(shapes, heights, grid);
  const wet = wetGround(shapes, heights, grid);

  return Array.from({ length: CHUNK.tilesPerSide ** 2 }, (_, tile) => {
    const firstColumn = (tile % CHUNK.tilesPerSide) * (side - 1);
    const firstRow = Math.floor(tile / CHUNK.tilesPerSide) * (side - 1);
    const spots = Array.from({ length: side ** 2 }, (_, i) => (firstRow + Math.floor(i / side)) * gridSide + firstColumn + (i % side));
    const shape = createTile(count, finest, spots.some((spot) => inside[spot] > FAR_OUTSIDE), spots.some((spot) => wet?.[spot]), isMixed(spots.map((spot) => codeGreen(greens[spot]))), false);
    spots.forEach((spot, vertex) => {
      shape.positions[vertex * 3] = (spot % gridSide) * spacing + shifts[spot * 2] - CHUNK.size / 2;
      shape.positions[vertex * 3 + 1] = heights[spot];
      shape.positions[vertex * 3 + 2] = Math.floor(spot / gridSide) * spacing + shifts[spot * 2 + 1] - CHUNK.size / 2;
      if (shape.inside) shape.inside[vertex] = inside[spot];
      if (shape.wet && wet) shape.wet[vertex] = wet[spot];
      if (shape.dry) shape.dry[vertex] = codeGreen(greens[spot]);
      shape.lowest = Math.min(shape.lowest, heights[spot]);
      shape.highest = Math.max(shape.highest, heights[spot]);
    });
    paintFacets(shape, stride, (tileColumn, tileRow, _isLower, upward, vertex) => {
      const spot = (firstRow + tileRow / stride) * gridSide + firstColumn + tileColumn / stride;
      const x = startX + (spot % gridSide) * spacing + shifts[spot * 2];
      const z = startZ + Math.floor(spot / gridSide) * spacing + shifts[spot * 2 + 1];
      paintGround(x, z, upward, traits, spot * TRAIT_COUNT, covers[spot], shape, vertex, greens[spot], wet?.[spot]);
    });
    return shape;
  });
}

/** @param {ReturnType<typeof createTerrainSampler>} sampler
 * @param {Shape[]} shapes @param {number} chunkX @param {number} chunkZ
 * @returns {{ tiles: TileShape[], greens: Float32Array, rooms: Float32Array }} greens, rooms: for every facet corner, see measureGreen */
function buildTiles(sampler, shapes, chunkX, chunkZ) {
  const spacing = CHUNK.vertexSpacing;
  const startX = chunkX * CHUNK.size - CHUNK.size / 2;
  const startZ = chunkZ * CHUNK.size - CHUNK.size / 2;

  // Facet corners first. Then the fine grid, which lies exactly on the facets until a shape bends it.
  const corners = nudgeCorners(startX, startZ);
  const { heights: cornerHeights, traits, covers, greens, rooms } = sampler.sampleGrid({ side: FACET_SIDE, spacing: spacing * 2, startX, startZ, shifts: corners }, 'full');
  const cornerWet = wetGround(shapes, cornerHeights, { side: FACET_SIDE, spacing: spacing * 2, startX, startZ, shifts: corners });
  const heights = new Float32Array(CHUNK_SIDE ** 2);
  const wet = new Float32Array(cornerWet ? heights.length : 0);
  const dry = new Float32Array(heights.length);
  const shifts = new Float32Array(CHUNK_SIDE ** 2 * 2);
  cornerHeights.forEach((height, corner) => {
    const spot = Math.floor(corner / FACET_SIDE) * 2 * CHUNK_SIDE + (corner % FACET_SIDE) * 2;
    heights[spot] = height;
    if (cornerWet) wet[spot] = cornerWet[corner];
    dry[spot] = codeGreen(greens[corner]);
    shifts[spot * 2] = corners[corner * 2];
    shifts[spot * 2 + 1] = corners[corner * 2 + 1];
  });
  fillBetween(heights, CHUNK_SIDE, 1);
  if (cornerWet) fillBetween(wet, CHUNK_SIDE, 1);
  fillBetween(dry, CHUNK_SIDE, 1);
  fillBetween(shifts, CHUNK_SIDE, 2);
  const fit = fitGround(shapes, heights, { side: CHUNK_SIDE, spacing, startX, startZ, shifts });

  const tiles = Array.from({ length: CHUNK.tilesPerSide ** 2 }, (_, tile) => {
    const firstColumn = (tile % CHUNK.tilesPerSide) * TILE_QUADS;
    const firstRow = Math.floor(tile / CHUNK.tilesPerSide) * TILE_QUADS;
    const ground = new Float32Array(TILE_SIDE ** 2);
    const inside = new Float32Array(TILE_SIDE ** 2);
    let keepDetail = false;
    let hasWater = false;
    const codes = new Float32Array(TILE_SIDE ** 2);
    for (let vertex = 0; vertex < ground.length; vertex++) {
      const spot = (firstRow + Math.floor(vertex / TILE_SIDE)) * CHUNK_SIDE + firstColumn + (vertex % TILE_SIDE);
      ground[vertex] = heights[spot];
      inside[vertex] = fit.inside[spot];
      if (fit.steep[spot]) keepDetail = true;
      if (wet[spot]) hasWater = true;
      codes[vertex] = dry[spot];
    }

    // Where no shape lies on the ground, it stays on its facets. A border counts for both tiles that share it, so they agree.
    const covered = (/** @type {number} */ from, /** @type {number} */ step) => {
      for (let i = 0; i < TILE_SIDE; i++) if (inside[from + i * step] > 0) return true;
      return false;
    };
    const [north, south] = [covered(0, 1), covered(TILE_QUADS * TILE_SIDE, 1)];
    const [west, east] = [covered(0, TILE_SIDE), covered(TILE_QUADS, TILE_SIDE)];
    const hasShape = inside.some((metres) => metres > 0);
    fillBetween(ground, TILE_SIDE, 1, (column, row) =>
      !hasShape || (row === 0 && !north) || (row === TILE_QUADS && !south) || (column === 0 && !west) || (column === TILE_QUADS && !east));

    // Under the middle of a wide river nobody sees the ground, so only tiles with a rim on them need the fine grid.
    const finest = hasShape && inside.some((metres) => metres <= 0) ? 0 : 1;
    const { step, side, count } = TILE_LAYOUTS[finest];
    const shape = createTile(count, finest, hasShape, hasWater, isMixed(codes), keepDetail);
    for (let vertex = 0; vertex < side ** 2; vertex++) {
      const column = firstColumn + (vertex % side) * step;
      const row = firstRow + Math.floor(vertex / side) * step;
      const spot = row * CHUNK_SIDE + column;
      const from = (row - firstRow) * TILE_SIDE + column - firstColumn;
      shape.positions[vertex * 3] = column * spacing + shifts[spot * 2] - CHUNK.size / 2;
      shape.positions[vertex * 3 + 1] = ground[from];
      shape.positions[vertex * 3 + 2] = row * spacing + shifts[spot * 2 + 1] - CHUNK.size / 2;
      if (shape.inside) shape.inside[vertex] = inside[from];
      if (shape.wet) shape.wet[vertex] = wet[spot];
      if (shape.dry) shape.dry[vertex] = dry[spot];
      shape.lowest = Math.min(shape.lowest, ground[from]);
      shape.highest = Math.max(shape.highest, ground[from]);
    }
    // Coarsest last, so that spots shared by several levels end up with the look of the widest facet.
    for (let level = finest; level < DETAIL_LEVELS.length; level++) {
      paintFacets(shape, DETAIL_LEVELS[level].stride, (tileColumn, tileRow, isLower, upward, vertex) => {
        // Land facets are painted from their own corner. A finer triangle uses the corner of the facet it lies on.
        const fineColumn = firstColumn + tileColumn;
        const fineRow = firstRow + tileRow;
        const toCorner = isLower !== (fineColumn % 2 === 1 && fineRow % 2 === 1) ? Math.ceil : Math.floor;
        const column = toCorner(fineColumn / 2);
        const row = toCorner(fineRow / 2);
        const at = row * FACET_SIDE + column;
        const x = startX + column * spacing * 2 + corners[at * 2];
        const z = startZ + row * spacing * 2 + corners[at * 2 + 1];
        paintGround(x, z, upward, traits, at * TRAIT_COUNT, covers[at], shape, vertex, greens[at], cornerWet?.[at]);
      });
    }
    return shape;
  });
  return { tiles, greens, rooms: /** @type {Float32Array} */ (rooms) };
}

/** Fills in the vertices that hold the facets of one detail level.
 * @param {TileShape} tile @param {number} stride
 * @param {(column: number, row: number, isLower: boolean, upward: number, vertex: number) => void} paint column, row: the grid spot this facet belongs to;
 * isLower: it is the bottom right half of its square; upward: 1 = level, 0 = a wall */
function paintFacets({ positions, normals, colors, marks, inside, wet, dry, finest }, stride, paint) {
  const { step, side, starts } = TILE_LAYOUTS[finest];
  let vertex = starts[stride];
  for (let row = 0; row < TILE_QUADS; row += stride) {
    for (let column = 0; column < TILE_QUADS; column += stride) {
      const a = (row / step) * side + column / step;
      const b = a + stride / step;
      const c = a + (stride / step) * side;
      for (let half = 0; half < 2; half++) {
        const own = half ? c + stride / step : a;
        // Slope of the triangle: its two sides that leave its own corner, crossed.
        // This runs for every triangle of the land, so it makes no lists of its own.
        const isLower = own !== a;
        const from = (isLower ? b : c) * 3;
        const to = (isLower ? c : b) * 3;
        const at = own * 3;
        const ux = positions[from] - positions[at];
        const uy = positions[from + 1] - positions[at + 1];
        const uz = positions[from + 2] - positions[at + 2];
        const vx = positions[to] - positions[at];
        const vy = positions[to + 1] - positions[at + 1];
        const vz = positions[to + 2] - positions[at + 2];
        const normalX = uy * vz - uz * vy;
        const normalY = uz * vx - ux * vz;
        const normalZ = ux * vy - uy * vx;
        const scale = 32767 / Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ);
        const start = vertex * 3;
        paint(isLower ? column + stride : column, isLower ? row + stride : row, isLower, (normalY * scale) / 32767, vertex);
        normals[start] = Math.round(normalX * scale);
        normals[start + 1] = Math.round(normalY * scale);
        normals[start + 2] = Math.round(normalZ * scale);
        for (let axis = 0; axis < 3; axis++) {
          positions[start + axis] = positions[at + axis];
          // The grid spot itself is only used where a border slides, by a triangle that lost its own corner.
          normals[at + axis] = normals[start + axis];
          colors[at + axis] = colors[start + axis];
        }
        for (let i = 0; i < 4; i++) marks[own * 4 + i] = marks[vertex * 4 + i];
        if (inside) inside[vertex] = inside[own];
        if (wet) wet[vertex] = wet[own];
        if (dry) dry[vertex] = dry[own];
        vertex++;
      }
    }
  }
}

/**
 * Triangle list for one tile. Where a neighbour is coarser, border vertices slide onto the
 * neighbour's vertices, so both sides share the same edge and no gap can open.
 * @param {number} stride this tile's stride
 * @param {number[]} edges stride to match along the north, south, west and east borders
 * @param {number} finest the first detail level the tile has
 */
export function buildTileIndex(stride, edges, finest) {
  const { step, side, starts } = TILE_LAYOUTS[finest];
  const toVertex = (/** @type {number} */ column, /** @type {number} */ row) => (row / step) * side + column / step;
  const [north, south, west, east] = edges;
  const vertexAt = (/** @type {number} */ column, /** @type {number} */ row) => {
    if (row === 0) column = slideTo(column, north);
    else if (row === TILE_QUADS) column = slideTo(column, south);
    else if (column === 0) row = slideTo(row, west);
    else if (column === TILE_QUADS) row = slideTo(row, east);
    return toVertex(column, row);
  };
  /** @type {number[]} */
  const index = [];
  let facet = starts[stride];
  for (let row = 0; row < TILE_QUADS; row += stride) {
    for (let column = 0; column < TILE_QUADS; column += stride) {
      const a = vertexAt(column, row);
      const b = vertexAt(column + stride, row);
      const c = vertexAt(column, row + stride);
      const d = vertexAt(column + stride, row + stride);
      // The last corner colours the whole triangle, so it is the facet's own vertex, unless that corner slid away.
      const ownA = a === toVertex(column, row) ? facet : a;
      const ownD = d === toVertex(column + stride, row + stride) ? facet + 1 : d;
      // Sliding can squash a triangle flat.
      if (a !== b && b !== c && c !== a) index.push(c, b, ownA);
      if (b !== c && c !== d && d !== b) index.push(b, c, ownD);
      facet += 2;
    }
  }
  return Uint16Array.from(index);
}

/** Nearest multiple of `stride`; ties go to the closer corner. @param {number} step @param {number} stride */
const slideTo = (step, stride) =>
  (step < TILE_QUADS / 2 ? Math.ceil(step / stride - 0.5) : Math.floor(step / stride + 0.5)) * stride;

/**
 * The full-detail triangle at a spot: its height there, and how much it climbs per metre east and south.
 * So the camera never dips under the ground it sees, and physics knows how steep it is.
 * @param {ArrayLike<number>} positions of one tile @param {number} finest its first detail level
 * @param {number} x @param {number} z metres from the tile's north-west corner
 * @returns spot: the triangle's own corner, for asking what grows there
 */
export function readTileGround(positions, finest, x, z) {
  const { step, side } = TILE_LAYOUTS[finest];
  const last = side - 2;
  const column = clamp(Math.floor(x / (CHUNK.vertexSpacing * step)), 0, last);
  const row = clamp(Math.floor(z / (CHUNK.vertexSpacing * step)), 0, last);
  // Corners are nudged by less than one square, so the triangle belongs to this square or one right beside it.
  let best = { height: 0, slopeX: 0, slopeZ: 0, spot: 0 };
  let closest = -Infinity;
  for (let squareZ = Math.max(0, row - 1); squareZ <= Math.min(last, row + 1); squareZ++) {
    for (let squareX = Math.max(0, column - 1); squareX <= Math.min(last, column + 1); squareX++) {
      const a = squareZ * side + squareX;
      const [b, c] = [(a + 1) * 3, (a + side) * 3];
      for (const own of [a * 3, (a + side + 1) * 3]) {
        // How much each corner counts at this spot. All three are above 0 only inside the triangle.
        const [bx, bz] = [positions[b] - positions[own], positions[b + 2] - positions[own + 2]];
        const [cx, cz] = [positions[c] - positions[own], positions[c + 2] - positions[own + 2]];
        const [px, pz] = [x + positions[0] - positions[own], z + positions[2] - positions[own + 2]];
        const area = bx * cz - cx * bz;
        const shareB = (px * cz - cx * pz) / area;
        const shareC = (bx * pz - px * bz) / area;
        const within = Math.min(shareB, shareC, 1 - shareB - shareC);
        if (within <= closest) continue;
        closest = within;
        const [riseB, riseC] = [positions[b + 1] - positions[own + 1], positions[c + 1] - positions[own + 1]];
        best = {
          height: positions[own + 1] + riseB * shareB + riseC * shareC,
          slopeX: (riseB * cz - riseC * bz) / area,
          slopeZ: (riseC * bx - riseB * cx) / area,
          spot: own / 3,
        };
      }
    }
  }
  return best;
}

// ============================================================================
// LOADING
// Unpacks only the regions around the place being built, and forgets the ones used longest ago.
// ============================================================================

/** @typedef {Awaited<ReturnType<typeof loadTerrain>>} Terrain */
/** @typedef {{ curves: Curve[], pieces: CurvePiece[], shapes: Shape[] }} Region */

const MAX_REGIONS = 64;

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
      const wanted = listRegions(centreX, centreZ, halfSize + FIELD_MARGIN + GREEN.blobs + TRAIT_SPACING * 3);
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
