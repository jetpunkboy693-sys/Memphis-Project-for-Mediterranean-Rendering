// Terrain decompresser: turns terrain.bin into usable terrain info on the fly.
// The file is cut into square regions. Only the header is read at the start; a region is unpacked
// the first time somebody asks for it. The format is described in References/terrainInfo.md.
// The matching compresser is tools/compilePoints.js. Both use the functions here that are called code...: these pack what
// they are given, or unpack when they are given nothing, so reading and writing can never drift apart.
import { createNumberCoder } from './bitPacker.js';

// ============================================================================
// FORMAT
// Numbers shared with the compresser. Change them only together with terrainInfo.md.
// ============================================================================

export const MAGIC = [0x4d, 0x50, 0x54, 0x39]; // "MPT9"
export const REGION_SIZE = 16384; // metres; must stay a multiple of every grid below
export const GRIDS = [1, 2, 4, 8, 16]; // metres; how exactly a curve's x and z are stored
export const CURVE_HEIGHT_STEP = 0.5; // metres
export const HEIGHT_STEP = 0.25; // metres, for shapes
export const ALONG_STEP = 1 / 16; // metres; where a cut shape's texture carries on

export const ACROSS_STEP = 0.25; // metres, across a shape's cross-section
export const EDGE_HEIGHT_STEP = 0.1;
/** Precision of each stored column of shape points. @type {[keyof ShapePoint, number][]} */
export const SHAPE_COLUMNS = [['x', 1], ['z', 1], ['y', HEIGHT_STEP], ['width', 0.05], ['depth', 0.05]];

/** A curve's head number: these flags, then the grid number. straight: it runs straight from point to point instead of bending. */
export const CURVE_FLAGS = { closed: 1, leadIn: 2, leadOut: 4, level: 8, straight: 16, grid: 32 };
export const BIOME_GRID = 16; // metres; how exactly the outlines of biomes are stored
export const BIOME_MARGIN = 512; // metres that a region knows of the outlines around it. More than any handle can reach

/**
 * x, z, y are metres. links holds the (up to) 2 other points of the same line that this one touches.
 * @typedef {{ x: number, z: number, y: number, links: number[], straight: boolean }} TerrainPoint
 */
/**
 * A run of points, each touching the one before and the one after. When a line is cut at a region border,
 * both halves also keep a few points of the other one, so they still bend the same way.
 * Only the links from point `first` up to point `last` belong to this region.
 * @typedef {{ points: TerrainPoint[], first: number, last: number }} Curve
 */
/**
 * A style is a cross-section, cut from left to right as you travel along the line.
 * edges: [metres across, height] pairs, left to right. The first and last are the rims, where the ground meets the shape.
 * textures: one texture number for each strip between two edges.
 * The ground beside the shape stays level with the rim for `shoulder`
 * metres, then eases back to the natural ground over `blend` metres.
 * A straight shape runs straight from point to point.
 * @typedef {{ edges: number[][], textures: number[], straight: boolean, shoulder: number, blend: number }} ShapeStyle
 */
/**
 * width stretches the cross-section sideways, depth stretches its heights; 1 = as drawn.
 * @typedef {{ x: number, z: number, y: number, width: number, depth: number }} ShapePoint
 */
/**
 * first and last work as in a curve. id is shared by all pieces of one shape; order says which piece comes first.
 * along: metres from the shape's start, whole texture repeats left out.
 * @typedef {{ id: number, order: number, style: number, closed: boolean, along: number, points: ShapePoint[],
 *   first: number, last: number }} ShapeLine
 */
/** One area of a biome. Each ring is a list of handles; see drawing.js in tools. A ring inside another one is a hole.
 * @typedef {{ biome: number, rings: { x: number, z: number }[][] }} BiomeArea */
/** @typedef {{ curves: Curve[], shapes: ShapeLine[], biomes: BiomeArea[] }} RegionData */

// ============================================================================
// NUMBERS
// ============================================================================

/** @typedef {import('./bitPacker.js').NumberCoder} NumberCoder */

/** Every kind of number in the file. The packer learns each kind apart. Only the order matters, and it may not change. */
export const FIELD = Object.fromEntries([
  'plain', 'biome', 'ringSize', 'across', 'edgeHeight', 'texture', 'directory',
  'count', 'head', 'size', 'levelHeight', 'height', 'ringX', 'ringZ', 'startX', 'startZ',
  'firstX', 'firstZ', 'firstIsNorth', 'turnFree', 'turnLevel', 'strideFree', 'strideLevel',
  'shapeInfo', 'x', 'z', 'y', 'width', 'depth',
].map((name, number) => [name, number]));

/** Packs or unpacks a list. @template T @param {NumberCoder} coder @param {T[] | undefined} list @param {(item: T | undefined, i: number) => T} codeItem */
export function codeList(coder, list, codeItem) {
  const count = coder.codeNumber(list?.length ?? 0, FIELD.count);
  return Array.from({ length: count }, (_, i) => codeItem(list?.[i], i));
}

/** A short text. field: what kind of number its letters are. @param {import('./bitPacker.js').NumberCoder} coder @param {string | undefined} text @param {number} field */
export function codeText(coder, text, field) {
  let last = 0;
  return String.fromCharCode(...codeList(coder, text === undefined ? undefined : Array.from(text, (letter) => letter.charCodeAt(0)), (letter) => (last = coder.codeNumber(letter ?? 0, field, last))));
}

const toSteps = (/** @type {number} */ value, /** @type {number} */ step) => Math.round(value / step);
const limit = (/** @type {number} */ value, /** @type {number} */ most) => Math.max(-most, Math.min(most, value));

// ============================================================================
// HEADER
// Styles, and where each region sits in the file.
// ============================================================================

/** @param {NumberCoder} coder @param {ShapeStyle} [style] @returns {ShapeStyle} */
function codeStyle(coder, style) {
  const { codeNumber } = coder;
  let [across, height] = [0, 0];
  const edges = codeList(coder, style?.edges, (edge) => {
    across += codeNumber(toSteps(edge?.[0] ?? 0, ACROSS_STEP) - across, FIELD.across);
    height += codeNumber(toSteps(edge?.[1] ?? 0, EDGE_HEIGHT_STEP) - height, FIELD.edgeHeight);
    return [across * ACROSS_STEP, height * EDGE_HEIGHT_STEP];
  });
  return {
    edges,
    textures: edges.slice(1).map((_, i) => codeNumber(style?.textures[i] ?? 0, FIELD.texture)),
    straight: codeNumber(Number(style?.straight ?? false), FIELD.plain) === 1,
    shoulder: codeNumber(style?.shoulder ?? 0, FIELD.plain),
    blend: codeNumber(style?.blend ?? 0, FIELD.plain),
  };
}

/** size: bytes the packed region takes. @typedef {{ x: number, z: number, size: number }} RegionPlace */
/** @typedef {{ spill: number, styles: ShapeStyle[], places: RegionPlace[] }} Header */

/** @param {NumberCoder} coder @param {Header} [header] @returns {Header} */
export function codeHeader(coder, header) {
  let [x, z] = [0, 0];
  return {
    spill: coder.codeNumber(header?.spill ?? 0, FIELD.plain),
    styles: codeList(coder, header?.styles, (style) => codeStyle(coder, style)),
    places: codeList(coder, header?.places, (place) => {
      x += coder.codeNumber((place?.x ?? 0) - x, FIELD.directory, 1);
      z += coder.codeNumber((place?.z ?? 0) - z, FIELD.directory, 2);
      return { x, z, size: coder.codeNumber(place?.size ?? 0, FIELD.directory, 3) };
    }),
  };
}

// ============================================================================
// REGIONS
// The curves, shapes and biomes of one square of land. Positions are measured from its north-west corner.
// ============================================================================

/** A curve as stored: x and z in steps of its grid, y in CURVE_HEIGHT_STEPs.
 * @typedef {{ head: number, xs: number[], zs: number[], ys: number[] }} CurveEntry */

const hasFlag = (/** @type {number} */ head, /** @type {number} */ flag) => Math.floor(head / flag) % 2 === 1;
export const gridOf = (/** @type {number} */ head) => GRIDS[Math.floor(head / CURVE_FLAGS.grid)];

/** @param {NumberCoder} coder @param {CurveEntry[]} [entries] @returns {CurveEntry[]} */
function codeCurves(coder, entries) {
  const { codeNumber } = coder;
  // What the curve before was like. The next one is often similar.
  let last = { head: 0, height: 0, x: 0, z: 0 };
  return codeList(coder, entries, (entry) => {
    const head = last.head + codeNumber((entry?.head ?? 0) - last.head, FIELD.head, last.head);
    const isLevel = hasFlag(head, CURVE_FLAGS.level);
    const grid = gridOf(head);
    const size = codeNumber(entry?.xs.length ?? 0, FIELD.size, Number(isLevel), head % 8);

    const ys = [last.height + codeNumber((entry?.ys[0] ?? 0) - last.height, FIELD.levelHeight, Number(isLevel))];
    for (let i = 1; i < size; i++) {
      const climb = i > 1 ? limit(ys[i - 1] - ys[i - 2], 6) : 9;
      ys.push(ys[i - 1] + (isLevel ? 0 : codeNumber((entry?.ys[i] ?? 0) - ys[i - 1], FIELD.height, climb)));
    }

    const startX = toSteps(last.x, grid);
    const startZ = toSteps(last.z, grid);
    const xs = [startX + codeNumber((entry?.xs[0] ?? 0) - startX, FIELD.startX)];
    const zs = [startZ + codeNumber((entry?.zs[0] ?? 0) - startZ, FIELD.startZ)];
    codeSteps(coder, xs, zs, size, isLevel, grid, entry);
    last = { head, height: ys[0], x: xs[0] * grid, z: zs[0] * grid };
    return { head, xs, zs, ys };
  });
}

const USUAL_STEP = 320; // metres between points, as the tracer spaces them. Only a first guess

/**
 * Points along a line are evenly spaced and rarely turn sharply. So the shorter part of each step (east-west or north-south)
 * is stored as a change from the step before; the longer part then almost follows from the usual distance.
 * @param {NumberCoder} coder @param {number[]} xs @param {number[]} zs they hold the first point; the others are added
 * @param {number} size @param {boolean} isLevel @param {number} grid @param {{ xs: number[], zs: number[] }} [entry]
 */
export function codeSteps({ codeNumber }, xs, zs, size, isLevel, grid, entry) {
  let lengthSq = (USUAL_STEP / grid) ** 2; // average so far
  let steps = 0;
  let bend = 0;
  let [beforeX, beforeZ] = [0, 0];
  const otherPart = (/** @type {number} */ part) => Math.round(Math.sqrt(Math.max(0, lengthSq - part * part)));
  for (let i = 1; i < size; i++) {
    const wantedX = (entry?.xs[i] ?? 0) - xs[i - 1];
    const wantedZ = (entry?.zs[i] ?? 0) - zs[i - 1];
    let [x, z] = [0, 0];
    if (i === 1) {
      x = codeNumber(wantedX, FIELD.firstX);
      const isNorth = codeNumber(Number(wantedZ < 0), FIELD.firstIsNorth);
      z = otherPart(x) + codeNumber(Math.abs(wantedZ) - otherPart(x), FIELD.firstZ, Math.min(6, Math.abs(x) >> 2));
      if (isNorth) z = -z;
    } else {
      const isAcross = Math.abs(beforeX) >= Math.abs(beforeZ); // mostly east-west
      const [shortBefore, longBefore] = isAcross ? [beforeZ, beforeX] : [beforeX, beforeZ];
      const [wantedShort, wantedLong] = isAcross ? [wantedZ, wantedX] : [wantedX, wantedZ];
      // Measured so that turning right always has the same sign, whichever way the line runs.
      const forward = longBefore < 0 ? -1 : 1;
      const side = isAcross ? forward : -forward;
      const slant = Math.round((shortBefore * side * 6) / Math.sqrt(beforeX * beforeX + beforeZ * beforeZ + 0.01));
      const short = shortBefore + side * codeNumber((wantedShort - shortBefore) * side, isLevel ? FIELD.turnLevel : FIELD.turnFree, limit(Math.round(bend / 60), 3), slant);
      const long = forward * (otherPart(short) + codeNumber(wantedLong * forward - otherPart(short), isLevel ? FIELD.strideLevel : FIELD.strideFree, Math.min(8, Math.abs(short) >> 1), Math.min(steps, 4)));
      [x, z] = isAcross ? [long, short] : [short, long];
      bend = beforeX * z - beforeZ * x;
    }
    xs.push(xs[i - 1] + x);
    zs.push(zs[i - 1] + z);
    lengthSq = steps ? (lengthSq * steps + x * x + z * z) / (steps + 1) : x * x + z * z;
    steps++;
    [beforeX, beforeZ] = [x, z];
  }
}

/** A shape as stored: like ShapeLine, but each point is a list of whole steps, one for each of SHAPE_COLUMNS.
 * ends: 1 if closed, + 2 x points borrowed before, + 8 x points borrowed after.
 * @typedef {{ info: number[], points: number[][] }} ShapeEntry info: id, order, style, ends, along */

/** @param {NumberCoder} coder @param {ShapeEntry[]} [entries] @returns {ShapeEntry[]} */
const codeShapes = (coder, entries) => codeList(coder, entries, (entry) => {
  const info = [0, 1, 2, 3, 4].map((i) => coder.codeNumber(entry?.info[i] ?? 0, FIELD.shapeInfo, i));
  /** @type {number[][]} */
  const points = [];
  codeList(coder, entry?.points, (point) => {
    const before = points.at(-1);
    const beforeThat = points.at(-2);
    const next = SHAPE_COLUMNS.map(([name], column) => {
      // Shapes run on much as they did, so guess the same step again.
      const guess = before ? before[column] + (beforeThat ? before[column] - beforeThat[column] : 0) : 0;
      return guess + coder.codeNumber((point?.[column] ?? 0) - guess, FIELD[name]);
    });
    points.push(next);
    return next;
  });
  return { info, points };
});

/** Areas as stored: x and z in steps of BIOME_GRID. @typedef {{ biome: number, rings: { xs: number[], zs: number[] }[] }} BiomeEntry */

/** @param {NumberCoder} coder @param {BiomeEntry[]} [entries] @returns {BiomeEntry[]} */
function codeBiomes(coder, entries) {
  const { codeNumber } = coder;
  let [biome, x, z] = [0, 0, 0];
  return codeList(coder, entries, (entry) => {
    biome += codeNumber((entry?.biome ?? 0) - biome, FIELD.biome);
    const rings = codeList(coder, entry?.rings, (ring) => {
      const size = codeNumber(ring?.xs.length ?? 0, FIELD.ringSize);
      const xs = [x + codeNumber((ring?.xs[0] ?? 0) - x, FIELD.ringX)];
      const zs = [z + codeNumber((ring?.zs[0] ?? 0) - z, FIELD.ringZ)];
      codeSteps(coder, xs, zs, size, false, BIOME_GRID, ring);
      [x, z] = [xs[0], zs[0]];
      return { xs, zs };
    });
    return { biome, rings };
  });
}

/** @typedef {{ curves: CurveEntry[], shapes: ShapeEntry[], biomes: BiomeEntry[] }} RegionEntry */

/** @param {NumberCoder} coder @param {RegionEntry} [region] @returns {RegionEntry} */
export const codeRegion = (coder, region) => ({ curves: codeCurves(coder, region?.curves), shapes: codeShapes(coder, region?.shapes), biomes: codeBiomes(coder, region?.biomes) });

/** From stored numbers to metres. @param {CurveEntry} entry @param {number} cornerX @param {number} cornerZ @returns {Curve} */
function openCurve({ head, xs, zs, ys }, cornerX, cornerZ) {
  const size = xs.length;
  const grid = gridOf(head);
  const closed = hasFlag(head, CURVE_FLAGS.closed);
  const straight = hasFlag(head, CURVE_FLAGS.straight);
  return {
    first: Number(hasFlag(head, CURVE_FLAGS.leadIn)),
    last: closed ? size : size - 1 - Number(hasFlag(head, CURVE_FLAGS.leadOut)),
    points: xs.map((x, i) => ({ x: cornerX + x * grid, z: cornerZ + zs[i] * grid, y: ys[i] * CURVE_HEIGHT_STEP, links: linkTo(i, size, closed), straight })),
  };
}

/** @param {ShapeEntry} entry @param {number} cornerX @param {number} cornerZ @returns {ShapeLine} */
function openShape({ info: [id, order, style, ends, along], points }, cornerX, cornerZ) {
  const closed = ends % 2 === 1;
  return {
    id, order, style, closed, along: along * ALONG_STEP,
    points: points.map((steps) => {
      const [x, z, y, width, depth] = steps.map((value, column) => value * SHAPE_COLUMNS[column][1]);
      return { x: cornerX + x, z: cornerZ + z, y, width, depth };
    }),
    first: Math.floor(ends / 2) % 4,
    last: closed ? points.length : points.length - 1 - Math.floor(ends / 8),
  };
}

/** The points before and after number `i` on a line. @param {number} i @param {number} count @param {boolean} closed */
export const linkTo = (i, count, closed) =>
  [i - 1, i + 1].map((n) => (closed ? (n + count) % count : n)).filter((n) => n >= 0 && n < count && n !== i);

// ============================================================================
// OPENING
// ============================================================================

/** @typedef {Awaited<ReturnType<typeof openTerrain>>} TerrainFile */

/** Reads the header of terrain.bin. Regions stay packed until they are asked for. @param {Uint8Array} file */
export async function openTerrain(file) {
  if (MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a terrain file');
  let position = MAGIC.length + 2;
  const headerSize = file[position - 2] + file[position - 1] * 256;
  const { spill, styles, places } = codeHeader(createNumberCoder(file.subarray(position, (position += headerSize))));
  const directory = new Map(places.map((place) => {
    const start = position;
    position += place.size;
    return [`${place.x},${place.z}`, { ...place, start }];
  }));
  if (position !== file.length) throw new Error('Terrain file is damaged: its length is wrong');

  return {
    styles,
    /** How far, in metres, anything reaches outside the region that stores it. */
    spill,
    regions: [...directory.values()],

    /** Unpacks one region; null where nothing is stored. @param {number} regionX @param {number} regionZ @returns {Promise<RegionData | null>} */
    async readRegion(regionX, regionZ) {
      const entry = directory.get(`${regionX},${regionZ}`);
      if (!entry) return null;
      const { curves, shapes, biomes } = codeRegion(createNumberCoder(file.subarray(entry.start, entry.start + entry.size)));
      const [cornerX, cornerZ] = [regionX * REGION_SIZE, regionZ * REGION_SIZE];
      return {
        curves: curves.map((curve) => openCurve(curve, cornerX, cornerZ)),
        shapes: shapes.map((shape) => openShape(shape, cornerX, cornerZ)),
        biomes: biomes.map(({ biome, rings }) => ({ biome, rings: rings.map(({ xs, zs }) => xs.map((x, i) => ({ x: cornerX + x * BIOME_GRID, z: cornerZ + zs[i] * BIOME_GRID }))) })),
      };
    },
  };
}
