// Procedural generator: turns a small terrain file into everything a chunk draws.
// Order of work: read the file -> curves -> shapes -> ground -> chunks.
// There is no three.js here, so it also runs in a background worker and in tests.
import { CHUNK, SHAPE, TERRAIN, TEXTURE_SIZE } from './config.js';
import { clamp, gridKey, lerp, smooth, toLinear } from './shorthands.js';

// ============================================================================
// BYTES
// Reads and writes whole numbers so that small values take only 1 byte.
// ============================================================================

/** @param {number[]} bytes @param {number} value */
function writeUint(bytes, value) {
  while (value >= 0x80) {
    bytes.push((value % 0x80) | 0x80);
    value = Math.floor(value / 0x80);
  }
  bytes.push(value);
}

/** @param {number[]} bytes @param {number} value */
const writeInt = (bytes, value) => writeUint(bytes, value < 0 ? -value * 2 - 1 : value * 2);

/** @param {Uint8Array} bytes */
function createReader(bytes) {
  let position = 0;
  const readByte = () => {
    if (position >= bytes.length) throw new Error('Terrain file ends too early');
    return bytes[position++];
  };
  const readUint = () => {
    let value = 0;
    let scale = 1;
    for (;;) {
      const byte = readByte();
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) return value;
      scale *= 0x80;
    }
  };
  const readInt = () => {
    const value = readUint();
    return value % 2 ? -(value + 1) / 2 : value / 2;
  };
  return { readByte, readUint, readInt };
}

/** Writes a list of numbers as differences from the one before, which stay small.
 * @param {number[]} bytes @param {number[]} values @param {number} step precision */
function writeColumn(bytes, values, step) {
  let previous = 0;
  for (const value of values) {
    const rounded = Math.round(value / step);
    writeInt(bytes, rounded - previous);
    previous = rounded;
  }
}

/** @param {ReturnType<typeof createReader>} reader @param {number} count @param {number} step */
function readColumn(reader, count, step) {
  let value = 0;
  return Array.from({ length: count }, () => (value += reader.readInt()) * step);
}

// ============================================================================
// SHAPE FILE FORMAT
// Packs shapes. A shape is a line of points plus a style, and many shapes can share a style.
// ============================================================================

/**
 * A style is a cross-section, cut from left to right as you travel along the line.
 * edges: [metres across, height] pairs, left to right. The first and last are the rims, where the ground meets the shape.
 * textures: one texture number for each strip between two edges.
 * color and roughness describe the ground beside the shape. It stays level with the rim for `shoulder`
 * metres, then eases back to the natural ground over `blend` metres.
 * @typedef {{ edges: number[][], textures: number[], color: number[], roughness: number, shoulder: number, blend: number }} ShapeStyle
 */
/**
 * width stretches the cross-section sideways, depth stretches its heights; 1 = as drawn.
 * @typedef {{ x: number, z: number, y: number, width: number, depth: number }} ShapePoint
 */
/** @typedef {{ style: number, closed: boolean, points: ShapePoint[] }} ShapeLine */

const ACROSS_STEP = 0.25;
const EDGE_HEIGHT_STEP = 0.1;
/** Precision of each stored column. @type {[keyof ShapePoint, number][]} */
const POINT_COLUMNS = [['x', 1], ['z', 1], ['y', 0.25], ['width', 0.05], ['depth', 0.05]];

/** @param {number[]} bytes @param {ShapeStyle[]} styles @param {ShapeLine[]} shapes */
function writeShapes(bytes, styles, shapes) {
  writeUint(bytes, styles.length);
  for (const { edges, textures, color, roughness, shoulder, blend } of styles) {
    if (textures.length !== edges.length - 1) throw new Error('A style needs one texture between each pair of edges');
    if (edges.some(([across], i) => i > 0 && across <= edges[i - 1][0])) throw new Error('Style edges must go from left to right');
    writeUint(bytes, edges.length);
    writeColumn(bytes, edges.map(([across]) => across), ACROSS_STEP);
    writeColumn(bytes, edges.map(([, height]) => height), EDGE_HEIGHT_STEP);
    textures.forEach((texture) => writeUint(bytes, texture));
    bytes.push(...color, Math.round(roughness * 255));
    writeUint(bytes, shoulder);
    writeUint(bytes, blend);
  }
  writeUint(bytes, shapes.length);
  for (const { style, closed, points } of shapes) {
    if (points.length < (closed ? 3 : 2)) throw new Error('A shape needs more points');
    writeUint(bytes, style * 2 + Number(closed));
    writeUint(bytes, points.length);
    for (const [name, step] of POINT_COLUMNS) writeColumn(bytes, points.map((point) => point[name]), step);
  }
}

/** @param {ReturnType<typeof createReader>} reader */
function readShapes(reader) {
  const styles = Array.from({ length: reader.readUint() }, () => {
    const count = reader.readUint();
    const across = readColumn(reader, count, ACROSS_STEP);
    const heights = readColumn(reader, count, EDGE_HEIGHT_STEP);
    return {
      edges: across.map((value, i) => [value, heights[i]]),
      textures: Array.from({ length: count - 1 }, reader.readUint),
      color: [reader.readByte(), reader.readByte(), reader.readByte()],
      roughness: reader.readByte() / 255,
      shoulder: reader.readUint(),
      blend: reader.readUint(),
    };
  });
  const shapes = Array.from({ length: reader.readUint() }, () => {
    const head = reader.readUint();
    const points = Array.from({ length: reader.readUint() }, () => ({ x: 0, z: 0, y: 0, width: 1, depth: 1 }));
    for (const [name, step] of POINT_COLUMNS) {
      readColumn(reader, points.length, step).forEach((value, i) => (points[i][name] = value));
    }
    return { style: Math.floor(head / 2), closed: head % 2 === 1, points };
  });
  return { styles, shapes };
}

// ============================================================================
// TERRAIN FILE FORMAT
// Packs terrain points and shapes into a tiny binary file, and unpacks them again.
// Points with similar attributes share one group, so colour and roughness are stored once.
// Everything else is stored as small differences from the previous point, then deflated.
// ============================================================================

/**
 * @typedef {{ x: number, z: number, y: number, color: number[], roughness: number, links: number[] }} TerrainPoint
 * x, z, y are metres; color is 0-255 RGB; roughness is 0-1;
 * links holds the indexes of the (up to) 2 other points this one touches.
 */

const MAGIC = [0x4d, 0x50, 0x54, 0x32]; // "MPT2"
const HEIGHT_STEP = 0.25; // metres; x and z are kept to 1 m
const COLOR_TOLERANCE = 10;
const ROUGH_TOLERANCE = 0.03;

// --- Grouping ----------------------------------------------------------------

/** Puts each point in the first group with similar attributes. @param {TerrainPoint[]} points */
function groupPoints(points) {
  /** @type {{ color: number[], roughness: number, members: number[] }[]} */
  const groups = [];
  points.forEach((point, index) => {
    let group = groups.find(
      (entry) =>
        Math.abs(entry.roughness - point.roughness) <= ROUGH_TOLERANCE &&
        entry.color.every((channel, i) => Math.abs(channel - point.color[i]) <= COLOR_TOLERANCE),
    );
    if (!group) {
      if (point.color.some((channel) => channel < 0 || channel > 255) || point.roughness < 0 || point.roughness > 1) {
        throw new Error(`Point ${index} has a colour or roughness out of range`);
      }
      group = { color: point.color, roughness: point.roughness, members: [] };
      groups.push(group);
    }
    group.members.push(index);
  });
  return groups;
}

// --- Compression (built into both browsers and Node) -------------------------

/** @param {Uint8Array} bytes @param {CompressionStream | DecompressionStream} transform */
async function pipeBytes(bytes, transform) {
  const stream = new Blob([/** @type {any} */ (bytes)]).stream().pipeThrough(/** @type {any} */ (transform));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** @typedef {{ points: TerrainPoint[], styles: ShapeStyle[], shapes: ShapeLine[] }} TerrainData */

/** @param {TerrainData} terrain @returns {Promise<Uint8Array>} */
export async function packTerrain({ points, styles, shapes }) {
  const groups = groupPoints(points);
  const order = groups.flatMap((group) => group.members);
  const newIndex = new Map(order.map((oldIndex, index) => [oldIndex, index]));

  /** @type {number[]} */
  const bytes = [];
  writeUint(bytes, groups.length);
  for (const group of groups) {
    bytes.push(...group.color.map(Math.round), Math.round(group.roughness * 255));
    writeUint(bytes, group.members.length);
  }

  // One column per attribute: similar numbers sit together, which deflates better.
  const linkOffset = (/** @type {number} */ oldIndex, /** @type {number} */ slot) => {
    const target = points[oldIndex].links[slot];
    if (target === undefined) return 0; // a point never links to itself, so 0 means "none"
    const packed = newIndex.get(target);
    if (packed === undefined || target === oldIndex) throw new Error(`Point ${oldIndex} has a bad link`);
    return packed - /** @type {number} */ (newIndex.get(oldIndex));
  };
  for (const slot of [0, 1]) order.forEach((oldIndex) => writeInt(bytes, linkOffset(oldIndex, slot)));

  const sorted = order.map((oldIndex) => points[oldIndex]);
  writeColumn(bytes, sorted.map((point) => point.x), 1);
  writeColumn(bytes, sorted.map((point) => point.z), 1);
  writeColumn(bytes, sorted.map((point) => point.y), HEIGHT_STEP);
  writeShapes(bytes, styles, shapes);

  const packed = await pipeBytes(Uint8Array.from(bytes), new CompressionStream('deflate-raw'));
  return Uint8Array.from([...MAGIC, ...packed]);
}

/** @param {Uint8Array} file @returns {Promise<TerrainData>} */
export async function unpackTerrain(file) {
  if (MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a terrain file');
  const reader = createReader(await pipeBytes(file.subarray(4), new DecompressionStream('deflate-raw')));

  /** @type {TerrainPoint[]} */
  const points = [];
  const groupCount = reader.readUint();
  for (let g = 0; g < groupCount; g++) {
    const color = [reader.readByte(), reader.readByte(), reader.readByte()];
    const roughness = reader.readByte() / 255;
    const count = reader.readUint();
    for (let i = 0; i < count; i++) points.push({ x: 0, z: 0, y: 0, color, roughness, links: [] });
  }
  for (let slot = 0; slot < 2; slot++) {
    points.forEach((point, index) => {
      const offset = reader.readInt();
      if (offset) point.links.push(index + offset);
    });
  }
  for (const [axis, step] of /** @type {['x' | 'z' | 'y', number][]} */ ([['x', 1], ['z', 1], ['y', HEIGHT_STEP]])) {
    readColumn(reader, points.length, step).forEach((value, i) => (points[i][axis] = value));
  }
  return { points, ...readShapes(reader) };
}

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

/** @param {TerrainPoint[]} points @returns {CurvePiece[]} */
export function buildCurves(points) {
  /** @type {CurvePiece[]} */
  const pieces = [];
  const seen = new Set();
  points.forEach((point, index) => {
    for (const link of point.links) {
      const start = Math.min(index, link);
      const end = Math.max(index, link);
      const key = `${start}-${end}`;
      if (seen.has(key)) continue; // both ends usually list the same link
      seen.add(key);
      pieces.push(...cutLink(points, start, end));
    }
  });
  return pieces;
}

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
 * @typedef {{ style: ShapeStyle, parts: ShapePart[], reach: number }} Shape */

/** @param {TerrainData} terrain @returns {Shape[]} */
function buildShapes({ styles, shapes }) {
  return shapes.map((line) => {
    const style = styles[line.style];
    const stations = placeStations(line);
    const parts = [];
    for (let first = 0; first < stations.length - 1; first += SHAPE.partSteps) {
      parts.push(makePart(stations.slice(first, first + SHAPE.partSteps + 1), {
        isStart: !line.closed && first === 0,
        isEnd: !line.closed && first + SHAPE.partSteps === stations.length - 1,
      }));
    }
    const widest = Math.max(...stations.map((station) => station.width));
    const rim = Math.max(...style.edges.map(([across]) => Math.abs(across)));
    return { style, parts, reach: rim * widest + style.shoulder + style.blend };
  });
}

/** @param {ShapeLine} line @returns {Station[]} */
function placeStations({ points, closed }) {
  const count = points.length;
  const linked = points.map((point, i) => ({
    ...point,
    links: [i - 1, i + 1].map((n) => (closed ? (n + count) % count : n)).filter((n) => n >= 0 && n < count),
  }));

  // Every link gets a whole number of parts, so part borders always fall on a station.
  /** @type {Station[]} */
  const stations = [];
  for (let from = 0; from < (closed ? count : count - 1); from++) {
    const to = (from + 1) % count;
    const steps = Math.max(1, Math.round(measureLink(linked, from, to) / (SHAPE.stepLength * SHAPE.partSteps))) * SHAPE.partSteps;
    for (let step = stations.length ? 1 : 0; step <= steps; step++) {
      const t = step / steps;
      const [x, z, y] = sampleLink(linked, from, to, t);
      const width = lerp(points[from].width, points[to].width, t);
      const depth = lerp(points[from].depth, points[to].depth, t);
      stations.push({ x, z, y, width, depth, rightX: 0, rightZ: 0, slope: 0, along: 0 });
    }
  }

  // Direction of travel, from the stations before and after.
  const last = stations.length - 1;
  stations.forEach((station, i) => {
    const before = stations[i > 0 ? i - 1 : closed ? last - 1 : 0];
    const after = stations[i < last ? i + 1 : closed ? 1 : last];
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
    const total = stations[last].along;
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
function traceRims(shapes) {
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

/** Height of a part at a spot, or null when the spot is not on it.
 * @param {ArrayLike<number>} positions @param {ArrayLike<number>} index full-detail triangles
 * @param {number} x @param {number} z chunk position */
export function readPartHeight(positions, index, x, z) {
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
    return positions[a + 1] + u * (positions[b + 1] - positions[a + 1]) + v * (positions[c + 1] - positions[a + 1]);
  }
  return null;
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

/** @param {CurvePiece[]} pieces */
export function createTerrainSampler(pieces) {
  // Sort curves into squares, so a block only looks at the ones nearby.
  /** @type {Map<string, CurvePiece[]>} */
  const squares = new Map();
  for (const piece of pieces) {
    const key = gridKey(Math.floor(piece.ax / BLOCK), Math.floor(piece.az / BLOCK));
    const square = squares.get(key);
    if (square) square.push(piece);
    else squares.set(key, [piece]);
  }

  /** @type {Map<string, ReturnType<typeof solveField>>} */
  const blocks = new Map();

  /** @param {number} blockX @param {number} blockZ */
  function getBlock(blockX, blockZ) {
    const key = gridKey(blockX, blockZ);
    let block = blocks.get(key);
    if (block) return block;
    /** @type {CurvePiece[]} */
    const nearby = [];
    for (let z = blockZ - 2; z <= blockZ + 1; z++) {
      for (let x = blockX - 2; x <= blockX + 1; x++) nearby.push(...(squares.get(gridKey(x, z)) ?? []));
    }
    block = solveField(nearby, blockX * BLOCK, blockZ * BLOCK, BLOCK);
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
 * @returns {ChunkShape}
 */
export function buildChunkShape({ sampler, shapes }, chunkX, chunkZ) {
  const parts = shapes.flatMap((shape) =>
    shape.parts
      .filter((part) => {
        const owner = findOwner(part);
        return owner.chunkX === chunkX && owner.chunkZ === chunkZ;
      })
      .map((part) => buildPartShape(shape, part, chunkX, chunkZ)));
  return { tiles: buildTiles(sampler, shapes, chunkX, chunkZ), parts };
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
// Unpacks a terrain file and prepares everything needed to build chunks from it.
// ============================================================================

/** @typedef {Awaited<ReturnType<typeof loadTerrain>>} Terrain */

/** @param {Uint8Array} file */
export async function loadTerrain(file) {
  const data = await unpackTerrain(file);
  const shapes = buildShapes(data);
  const pieces = [...buildCurves(data.points), ...traceRims(shapes)];
  return { points: data.points, pieces, shapes, sampler: createTerrainSampler(pieces) };
}
