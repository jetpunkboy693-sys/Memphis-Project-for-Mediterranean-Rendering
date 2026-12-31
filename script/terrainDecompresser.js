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

export const MAGIC = [0x4d, 0x50, 0x54, 0x38]; // "MPT8"
export const REGION_SIZE = 16384; // metres; must stay a multiple of every grid below
export const GRIDS = [1, 2, 4, 8, 16]; // metres; how exactly a curve's x and z are stored
export const CURVE_HEIGHT_STEP = 0.5; // metres
export const HEIGHT_STEP = 0.25; // metres, for shapes
export const ALONG_STEP = 1 / 16; // metres; where a cut shape's texture carries on

export const ACROSS_STEP = 0.25; // metres, across a shape's cross-section
export const EDGE_HEIGHT_STEP = 0.1;
/** Precision of each stored column of shape points. @type {[keyof ShapePoint, number][]} */
export const SHAPE_COLUMNS = [['x', 1], ['z', 1], ['y', HEIGHT_STEP], ['width', 0.05], ['depth', 0.05]];

/** A curve's head number: these flags, then the grid number. */
export const CURVE_FLAGS = { closed: 1, leadIn: 2, leadOut: 4, level: 8, ownLooks: 16, grid: 32 };

/** Optional parts of a look. A look stores one bit for each, then only the ones it has. Only ever add to the end.
 * @type {{ name: 'profile' | 'rockiness' | 'strata' | 'grooves' | 'dunes' | 'grass', scale: number }[]} */
export const LOOK_EXTRAS = [{ name: 'profile', scale: 1 }, { name: 'rockiness', scale: 255 }, { name: 'strata', scale: 255 }, { name: 'grooves', scale: 255 }, { name: 'dunes', scale: 255 }, { name: 'grass', scale: 255 }];

/**
 * How the land near a point looks. Many points share one look, so it is stored once.
 * color is 0-255 RGB. The rest is optional: roughness (soft bumps), rockiness (crags and bare rock),
 * strata (rock layers), grooves (streaks down steep rock), dunes and grass go from 0 to 1. profile is a number from PROFILES in config.js: smooth, stepped and so on.
 * @typedef {{ color: number[], roughness: number, profile?: number, rockiness?: number, strata?: number, grooves?: number, dunes?: number, grass?: number }} Look
 */
/**
 * x, z, y are metres. links holds the (up to) 2 other points of the same line that this one touches.
 * @typedef {Look & { x: number, z: number, y: number, links: number[] }} TerrainPoint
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
 * The look describes the ground beside the shape. It stays level with the rim for `shoulder`
 * metres, then eases back to the natural ground over `blend` metres.
 * A straight profile also makes the shape itself run straight from point to point.
 * @typedef {Look & { edges: number[][], textures: number[], shoulder: number, blend: number }} ShapeStyle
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
/** @typedef {{ curves: Curve[], shapes: ShapeLine[] }} RegionData */

// ============================================================================
// NUMBERS
// ============================================================================

/** @typedef {import('./bitPacker.js').NumberCoder} NumberCoder */

/** Every kind of number in the file. The packer learns each kind apart. Only the order matters, and it may not change. */
const FIELD = Object.fromEntries([
  'plain', 'color', 'share', 'across', 'edgeHeight', 'texture', 'directory',
  'count', 'head', 'size', 'levelHeight', 'height', 'look', 'nextLook', 'startX', 'startZ',
  'firstX', 'firstZ', 'firstIsNorth', 'turnFree', 'turnLevel', 'strideFree', 'strideLevel',
  'shapeInfo', 'x', 'z', 'y', 'width', 'depth',
].map((name, number) => [name, number]));

/** Packs or unpacks a list. @template T @param {NumberCoder} coder @param {T[] | undefined} list @param {(item: T | undefined, i: number) => T} codeItem */
function codeList(coder, list, codeItem) {
  const count = coder.codeNumber(list?.length ?? 0, FIELD.count);
  return Array.from({ length: count }, (_, i) => codeItem(list?.[i], i));
}

const toSteps = (/** @type {number} */ value, /** @type {number} */ step) => Math.round(value / step);
const limit = (/** @type {number} */ value, /** @type {number} */ most) => Math.max(-most, Math.min(most, value));

// ============================================================================
// HEADER
// Looks, styles, and where each region sits in the file.
// ============================================================================

/** @param {NumberCoder} coder @param {Look} [look] @returns {Look} */
function codeLook({ codeNumber }, look) {
  const extras = codeNumber(LOOK_EXTRAS.reduce((sum, { name }, i) => sum + (look?.[name] ? 2 ** i : 0), 0), FIELD.plain);
  const color = [0, 1, 2].map((i) => codeNumber(Math.round(look?.color[i] ?? 0), FIELD.color, i));
  /** @type {Look} */
  const coded = { color, roughness: codeNumber(toSteps(look?.roughness ?? 0, 1 / 255), FIELD.share) / 255 };
  LOOK_EXTRAS.forEach(({ name, scale }, i) => {
    if ((extras >> i) & 1) coded[name] = codeNumber(Math.round((look?.[name] ?? 0) * scale), FIELD.share, i + 1) / scale;
  });
  return coded;
}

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
    ...codeLook(coder, style),
    shoulder: codeNumber(style?.shoulder ?? 0, FIELD.plain),
    blend: codeNumber(style?.blend ?? 0, FIELD.plain),
  };
}

/** size: bytes the packed region takes. @typedef {{ x: number, z: number, size: number }} RegionPlace */
/** @typedef {{ spill: number, looks: Look[], styles: ShapeStyle[], places: RegionPlace[] }} Header */

/** @param {NumberCoder} coder @param {Header} [header] @returns {Header} */
export function codeHeader(coder, header) {
  let [x, z] = [0, 0];
  return {
    spill: coder.codeNumber(header?.spill ?? 0, FIELD.plain),
    looks: codeList(coder, header?.looks, (look) => codeLook(coder, look)),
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
// The curves and shapes of one square of land. Positions are measured from its north-west corner.
// ============================================================================

/** A curve as stored: x and z in steps of its grid, y in CURVE_HEIGHT_STEPs, looks by number.
 * @typedef {{ head: number, looks: number[], xs: number[], zs: number[], ys: number[] }} CurveEntry */

const hasFlag = (/** @type {number} */ head, /** @type {number} */ flag) => Math.floor(head / flag) % 2 === 1;
export const gridOf = (/** @type {number} */ head) => GRIDS[Math.floor(head / CURVE_FLAGS.grid)];

/** @param {NumberCoder} coder @param {CurveEntry[]} [entries] @returns {CurveEntry[]} */
function codeCurves(coder, entries) {
  const { codeNumber } = coder;
  // What the curve before was like. The next one is often similar.
  let last = { head: 0, look: 0, height: 0, x: 0, z: 0 };
  return codeList(coder, entries, (entry) => {
    const head = last.head + codeNumber((entry?.head ?? 0) - last.head, FIELD.head, last.head);
    const isLevel = hasFlag(head, CURVE_FLAGS.level);
    const grid = gridOf(head);
    const size = codeNumber(entry?.looks.length ?? 0, FIELD.size, Number(isLevel), head % 8);

    const ys = [last.height + codeNumber((entry?.ys[0] ?? 0) - last.height, FIELD.levelHeight, Number(isLevel))];
    for (let i = 1; i < size; i++) {
      const climb = i > 1 ? limit(ys[i - 1] - ys[i - 2], 6) : 9;
      ys.push(ys[i - 1] + (isLevel ? 0 : codeNumber((entry?.ys[i] ?? 0) - ys[i - 1], FIELD.height, climb)));
    }

    const looks = [last.look + codeNumber((entry?.looks[0] ?? 0) - last.look, FIELD.look, last.look)];
    for (let i = 1; i < size; i++) {
      const change = hasFlag(head, CURVE_FLAGS.ownLooks) ? codeNumber((entry?.looks[i] ?? 0) - looks[i - 1], FIELD.nextLook, looks[i - 1], looks[Math.max(0, i - 2)]) : 0;
      looks.push(looks[i - 1] + change);
    }

    const startX = toSteps(last.x, grid);
    const startZ = toSteps(last.z, grid);
    const xs = [startX + codeNumber((entry?.xs[0] ?? 0) - startX, FIELD.startX)];
    const zs = [startZ + codeNumber((entry?.zs[0] ?? 0) - startZ, FIELD.startZ)];
    codeSteps(coder, xs, zs, size, isLevel, grid, entry);
    last = { head, look: looks[0], height: ys[0], x: xs[0] * grid, z: zs[0] * grid };
    return { head, looks, xs, zs, ys };
  });
}

const USUAL_STEP = 320; // metres between points, as the tracer spaces them. Only a first guess

/**
 * Points along a line are evenly spaced and rarely turn sharply. So the shorter part of each step (east-west or north-south)
 * is stored as a change from the step before; the longer part then almost follows from the usual distance.
 * @param {NumberCoder} coder @param {number[]} xs @param {number[]} zs they hold the first point; the others are added
 * @param {number} size @param {boolean} isLevel @param {number} grid @param {CurveEntry} [entry]
 */
function codeSteps({ codeNumber }, xs, zs, size, isLevel, grid, entry) {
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

/** @typedef {{ curves: CurveEntry[], shapes: ShapeEntry[] }} RegionEntry */

/** @param {NumberCoder} coder @param {RegionEntry} [region] @returns {RegionEntry} */
export const codeRegion = (coder, region) => ({ curves: codeCurves(coder, region?.curves), shapes: codeShapes(coder, region?.shapes) });

/** From stored numbers to metres. @param {CurveEntry} entry @param {Look[]} looks @param {number} cornerX @param {number} cornerZ @returns {Curve} */
function openCurve({ head, looks: numbers, xs, zs, ys }, looks, cornerX, cornerZ) {
  const size = xs.length;
  const grid = gridOf(head);
  const closed = hasFlag(head, CURVE_FLAGS.closed);
  return {
    first: Number(hasFlag(head, CURVE_FLAGS.leadIn)),
    last: closed ? size : size - 1 - Number(hasFlag(head, CURVE_FLAGS.leadOut)),
    points: numbers.map((number, i) => {
      if (!looks[number]) throw new Error('Terrain file names a look that does not exist');
      return { ...looks[number], x: cornerX + xs[i] * grid, z: cornerZ + zs[i] * grid, y: ys[i] * CURVE_HEIGHT_STEP, links: linkTo(i, size, closed) };
    }),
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
  const { spill, looks, styles, places } = codeHeader(createNumberCoder(file.subarray(position, (position += headerSize))));
  const directory = new Map(places.map((place) => {
    const start = position;
    position += place.size;
    return [`${place.x},${place.z}`, { ...place, start }];
  }));
  if (position !== file.length) throw new Error('Terrain file is damaged: its length is wrong');

  return {
    looks,
    styles,
    /** How far, in metres, anything reaches outside the region that stores it. */
    spill,
    regions: [...directory.values()],

    /** Unpacks one region; null where nothing is stored. @param {number} regionX @param {number} regionZ @returns {Promise<RegionData | null>} */
    async readRegion(regionX, regionZ) {
      const entry = directory.get(`${regionX},${regionZ}`);
      if (!entry) return null;
      const { curves, shapes } = codeRegion(createNumberCoder(file.subarray(entry.start, entry.start + entry.size)));
      const [cornerX, cornerZ] = [regionX * REGION_SIZE, regionZ * REGION_SIZE];
      return { curves: curves.map((curve) => openCurve(curve, looks, cornerX, cornerZ)), shapes: shapes.map((shape) => openShape(shape, cornerX, cornerZ)) };
    },
  };
}
