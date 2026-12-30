// Terrain compresser: packs every file in assets/terrain/source/ into assets/terrain/terrain.bin.
// Run with: npm run points. The format is described in References/terrainInfo.md.
// script/terrainDecompresser.js reads the result. Always change the two together.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';
import { PROFILES, TEXTURE_NAMES, TEXTURE_SIZE } from '../script/config.js';
import { buildCurves, buildShape, traceRims } from '../script/proceduralGenerator.js';
import { gridKey } from '../script/shorthands.js';
import {
  ACROSS_STEP, ALONG_STEP, CURVE_FLAGS, EDGE_HEIGHT_STEP, GRIDS, HEIGHT_STEP, LOOK_EXTRAS, MAGIC, openTerrain, REGION_SIZE, SHAPE_COLUMNS,
} from '../script/terrainDecompresser.js';

/** @typedef {import('../script/terrainDecompresser.js').Look} Look */
/** @typedef {import('../script/terrainDecompresser.js').ShapeStyle} ShapeStyle */
/** @typedef {import('../script/terrainDecompresser.js').ShapePoint} ShapePoint */
/** @typedef {Look & { x: number, z: number, y: number }} SourcePoint */
/** grid: how many metres x and z are rounded to. @typedef {{ points: SourcePoint[], closed?: boolean, grid?: number }} SourceCurve */
/** @typedef {{ style: number, closed: boolean, points: ShapePoint[] }} SourceShape */
/** @typedef {{ curves: SourceCurve[], styles: ShapeStyle[], shapes: SourceShape[] }} SourceTerrain */

// ============================================================================
// BYTES
// ============================================================================

/** @param {number[]} bytes @param {number} value */
function writeUint(bytes, value) {
  if (!Number.isInteger(value) || value < 0) throw new Error(`Cannot store ${value} as a whole number`);
  while (value >= 0x80) {
    bytes.push((value % 0x80) | 0x80);
    value = Math.floor(value / 0x80);
  }
  bytes.push(value);
}

/** @param {number[]} bytes @param {number} value */
const writeInt = (bytes, value) => writeUint(bytes, value < 0 ? -value * 2 - 1 : value * 2);

/** Writes a list as differences from the number before, which stay small.
 * @param {number[]} bytes @param {number[]} values @param {number} step precision */
function writeColumn(bytes, values, step) {
  let previous = 0;
  for (const value of values) {
    const rounded = Math.round(value / step);
    writeInt(bytes, rounded - previous);
    previous = rounded;
  }
}

/** @param {number[]} bytes @param {number} value 0-1 */
function writeShare(bytes, value) {
  if (!(value >= 0 && value <= 1)) throw new Error(`${value} should be between 0 and 1`);
  bytes.push(Math.round(value * 255));
}

const deflate = (/** @type {number[]} */ bytes) => deflateRawSync(Uint8Array.from(bytes), { level: 9, memLevel: 9 });

// ============================================================================
// LOOKS AND STYLES
// ============================================================================

const COLOR_TOLERANCE = 10;
const SHARE_TOLERANCE = 0.03;

/** Points that look nearly the same share one look. Returns its number. @param {Look[]} looks @param {Look} point */
function shareLook(looks, point) {
  const isClose = (/** @type {number} */ a = 0, /** @type {number} */ b = 0) => Math.abs(a - b) <= SHARE_TOLERANCE;
  const found = looks.findIndex((look) =>
    isClose(look.roughness, point.roughness) && LOOK_EXTRAS.every(({ name }) => isClose(look[name], point[name])) &&
    look.color.every((channel, i) => Math.abs(channel - point.color[i]) <= COLOR_TOLERANCE));
  if (found >= 0) return found;
  const { color, roughness, profile, rockiness, strata } = point;
  looks.push({ color, roughness, profile, rockiness, strata });
  return looks.length - 1;
}

/** @param {number[]} bytes @param {Look} look */
function writeLook(bytes, look) {
  const { color, roughness, profile = 0 } = look;
  if (!PROFILES[profile]) throw new Error(`There is no profile ${profile}`);
  if (color.length !== 3 || color.some((channel) => !(channel >= 0 && channel <= 255))) throw new Error(`Bad colour: ${color}`);
  const extras = LOOK_EXTRAS.filter(({ name }) => look[name]); // 0 is the default, so it is not stored
  bytes.push(extras.reduce((sum, extra) => sum + 2 ** LOOK_EXTRAS.indexOf(extra), 0), ...color.map(Math.round));
  writeShare(bytes, roughness);
  for (const { name, scale } of extras) {
    const value = look[name] ?? 0;
    if (scale === 1) bytes.push(value);
    else writeShare(bytes, value);
  }
}

/** @param {number[]} bytes @param {ShapeStyle} style */
function writeStyle(bytes, style) {
  const { edges, textures, shoulder, blend } = style;
  if (textures.length !== edges.length - 1) throw new Error('A style needs one texture between each pair of edges');
  if (edges.some(([across], i) => i > 0 && across <= edges[i - 1][0])) throw new Error('Style edges must go from left to right');
  writeUint(bytes, edges.length);
  writeColumn(bytes, edges.map(([across]) => across), ACROSS_STEP);
  writeColumn(bytes, edges.map(([, height]) => height), EDGE_HEIGHT_STEP);
  textures.forEach((texture) => writeUint(bytes, texture));
  writeLook(bytes, style);
  writeUint(bytes, shoulder);
  writeUint(bytes, blend);
}

// ============================================================================
// CUTTING
// Shares every line out over the regions it passes through.
// ============================================================================

const toRegion = (/** @type {number} */ value) => Math.floor(value / REGION_SIZE);

/**
 * A link belongs to the region its first point lies in. Each piece also keeps up to `extra` points of
 * its neighbours, so it bends exactly as the whole line does.
 * @template {{ x: number, z: number }} P
 * @param {P[]} points @param {boolean} closed @param {number} extra
 */
function cutLine(points, closed, extra) {
  const count = points.length;
  const links = closed ? count : Math.max(1, count - 1); // a lone point still needs a home
  const home = (/** @type {number} */ link) => {
    const { x, z } = points[link % count];
    return { x: toRegion(x), z: toRegion(z), key: gridKey(toRegion(x), toRegion(z)) };
  };
  const isBorder = (/** @type {number} */ link) => home(link).key !== home(link + links - 1).key;
  const borders = Array.from({ length: links }, (_, link) => link).filter((link) => (link > 0 || closed) && isBorder(link));
  if (!borders.length) return [{ region: home(0), closed, points, leadIn: 0, leadOut: 0, start: 0 }];

  const starts = closed ? borders : [0, ...borders];
  return starts.map((start, i) => {
    const end = starts[i + 1] ?? (closed ? starts[0] + count : count - 1); // the last point of this piece
    const leadIn = closed ? extra : Math.min(extra, start);
    const leadOut = closed ? extra : Math.min(extra, count - 1 - end);
    const run = Array.from({ length: leadIn + end - start + 1 + leadOut }, (_, n) => points[(start - leadIn + n + count * extra) % count]);
    return { region: home(start), closed: false, points: run, leadIn, leadOut, start };
  });
}

// ============================================================================
// REGIONS
// ============================================================================

/** @typedef {{ head: number, looks: number[], grid: number, points: SourcePoint[] }} CurveEntry */
/** @typedef {import('../script/terrainDecompresser.js').ShapeLine & { leadOut: number }} ShapeEntry */

/** @param {CurveEntry[]} curves @param {ShapeEntry[]} shapes @param {number} cornerX @param {number} cornerZ */
function writeRegion(curves, shapes, cornerX, cornerZ) {
  /** @type {number[]} */
  const bytes = [];
  writeUint(bytes, curves.length);
  curves.forEach(({ head }) => writeUint(bytes, head));
  curves.forEach(({ points }) => writeUint(bytes, points.length));
  writeColumn(bytes, curves.map(({ looks }) => looks[0]), 1);
  for (const { head, looks } of curves) {
    if (head & CURVE_FLAGS.ownLooks) looks.slice(1).forEach((look, i) => writeInt(bytes, look - looks[i]));
  }
  for (const [axis, corner] of /** @type {['x' | 'z', number][]} */ ([['x', cornerX], ['z', cornerZ]])) {
    let last = 0;
    for (const { points, grid } of curves) {
      for (const point of points) {
        writeInt(bytes, (point[axis] - corner) / grid - Math.round(last / grid));
        last = point[axis] - corner;
      }
    }
  }
  let height = 0;
  for (const { head, points } of curves) {
    for (const { y } of head & CURVE_FLAGS.level ? points.slice(0, 1) : points) {
      writeInt(bytes, y / HEIGHT_STEP - height);
      height = y / HEIGHT_STEP;
    }
  }

  writeUint(bytes, shapes.length);
  for (const { id, order, style, closed, along, points, first, leadOut } of shapes) {
    writeUint(bytes, id);
    writeUint(bytes, order);
    writeUint(bytes, style);
    writeUint(bytes, Number(closed) + first * 2 + leadOut * 8);
    writeUint(bytes, along / ALONG_STEP);
    writeUint(bytes, points.length);
    for (const [name, step] of SHAPE_COLUMNS) {
      const corner = name === 'x' ? cornerX : name === 'z' ? cornerZ : 0;
      writeColumn(bytes, points.map((point) => point[name] - corner), step);
    }
  }
  return deflate(bytes);
}

const roundTo = (/** @type {number} */ value, /** @type {number} */ step) => Math.round(value / step) * step;

// ============================================================================
// PACKING
// ============================================================================

/** @param {SourceTerrain} terrain @returns {Promise<Uint8Array>} */
export async function packTerrain({ curves, styles, shapes }) {
  /** @type {Look[]} */
  const looks = [];
  /** @type {Map<string, { x: number, z: number, curves: CurveEntry[], shapes: ShapeEntry[] }>} */
  const regions = new Map();
  const getRegion = (/** @type {{ x: number, z: number, key: string }} */ { x, z, key }) => {
    let region = regions.get(key);
    if (!region) regions.set(key, (region = { x, z, curves: [], shapes: [] }));
    return region;
  };

  for (const { points, closed = false, grid = 1 } of curves) {
    if (!GRIDS.includes(grid)) throw new Error(`A grid must be one of ${GRIDS.join(', ')}`);
    if (points.length < (closed ? 3 : 1)) throw new Error('A curve needs more points');
    // Round first and cut second, so both halves of a cut curve hold exactly the same numbers.
    const rounded = points.map((point) => ({
      ...point, x: roundTo(point.x, grid), z: roundTo(point.z, grid), y: roundTo(point.y, HEIGHT_STEP),
    }));
    for (const piece of cutLine(rounded, closed, 1)) {
      const numbers = piece.points.map((point) => shareLook(looks, point));
      const head = Number(piece.closed) * CURVE_FLAGS.closed + piece.leadIn * CURVE_FLAGS.leadIn + piece.leadOut * CURVE_FLAGS.leadOut +
        Number(piece.points.every(({ y }) => y === piece.points[0].y)) * CURVE_FLAGS.level +
        Number(numbers.some((number) => number !== numbers[0])) * CURVE_FLAGS.ownLooks + GRIDS.indexOf(grid) * CURVE_FLAGS.grid;
      getRegion(piece.region).curves.push({ head, looks: numbers, grid, points: piece.points });
    }
  }

  shapes.forEach(({ style, closed, points }, id) => {
    if (points.length < (closed ? 3 : 2)) throw new Error('A shape needs more points');
    const rounded = points.map((point) => ({ ...point, x: Math.round(point.x), z: Math.round(point.z), y: roundTo(point.y, HEIGHT_STEP) }));
    // Loops stay whole: their texture is stretched to fit all the way round.
    const pieces = closed ? [{ ...cutLine(rounded.slice(0, 1), false, 0)[0], closed, points: rounded }] : cutLine(rounded, false, 2);
    let along = 0;
    for (const { region, points: run, leadIn, leadOut, start } of pieces) {
      const line = { id, order: start, style, closed, along, points: run, first: leadIn, last: closed ? run.length : run.length - 1 - leadOut };
      getRegion(region).shapes.push({ ...line, leadOut });
      const { stations } = /** @type {any} */ (buildShape(line, styles).parts.at(-1));
      along = roundTo(stations.at(-1).along % TEXTURE_SIZE.metres, ALONG_STEP) % TEXTURE_SIZE.metres;
    }
  });

  const sorted = [...regions.values()].sort((a, b) => a.z - b.z || a.x - b.x);
  const bodies = sorted.map((region) => writeRegion(region.curves, region.shapes, region.x * REGION_SIZE, region.z * REGION_SIZE));

  const assemble = (/** @type {number} */ spill) => {
    /** @type {number[]} */
    const header = [];
    writeUint(header, spill);
    writeUint(header, looks.length);
    looks.forEach((look) => writeLook(header, look));
    writeUint(header, styles.length);
    styles.forEach((style) => writeStyle(header, style));
    writeUint(header, sorted.length);
    sorted.forEach(({ x, z }, i) => {
      writeInt(header, x - (sorted[i - 1]?.x ?? 0));
      writeInt(header, z - (sorted[i - 1]?.z ?? 0));
      writeUint(header, bodies[i].length);
    });
    const packedHeader = deflate(header);
    /** @type {number[]} */
    const size = [];
    writeUint(size, packedHeader.length);
    return new Uint8Array(Buffer.concat([Uint8Array.from([...MAGIC, ...size]), packedHeader, ...bodies]));
  };
  return assemble(await measureSpill(assemble(0)));
}

/** How far the curves and shapes of any region reach past its border. Bends and wide shapes stick out.
 * @param {Uint8Array} file */
async function measureSpill(file) {
  const terrain = await openTerrain(file);
  let spill = 0;
  for (const { x, z } of terrain.regions) {
    const middleX = (x + 0.5) * REGION_SIZE;
    const middleZ = (z + 0.5) * REGION_SIZE;
    const include = (/** @type {number} */ atX, /** @type {number} */ atZ, /** @type {number} */ reach) =>
      (spill = Math.max(spill, Math.max(Math.abs(atX - middleX), Math.abs(atZ - middleZ)) + reach - REGION_SIZE / 2));
    const data = /** @type {import('../script/terrainDecompresser.js').RegionData} */ (await terrain.readRegion(x, z));
    const shapes = data.shapes.map((line) => buildShape(line, terrain.styles));
    for (const { ax, az, bx, bz } of [...buildCurves(data.curves), ...traceRims(shapes)]) {
      include(ax, az, 0);
      include(bx, bz, 0);
    }
    for (const { parts, reach } of shapes) for (const part of parts) include(part.x, part.z, part.radius + reach);
  }
  return Math.ceil(spill);
}

// ============================================================================
// SOURCE FILES
// Hand-made or traced terrain, as JSON.
// ============================================================================

const readColor = (/** @type {string} */ hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** @param {string[]} list @param {string} name */
function numberOf(list, name) {
  if (!list.includes(name)) throw new Error(`Unknown style or texture: ${name}`);
  return list.indexOf(name);
}

/**
 * Joins source files into one terrain.
 * A look is { color, roughness, profile, rockiness, strata }; only color is required. A file can name its looks under
 * "looks" and use them by name. A chain can also carry the same values itself.
 * A chain is a named run of points; each point touches the one before and the one after. Its points are
 * [x, z, height], or [x, z, height, look name] where one point looks different.
 * A shape names its style. Its points are [x, z, height, width, depth]; width and depth may be left out.
 * @param {any[]} sources @returns {SourceTerrain}
 */
export function joinSources(sources) {
  const styles = Object.assign({}, ...sources.map((source) => source.styles ?? {}));
  const styleNames = Object.keys(styles);
  const looks = Object.assign({}, ...sources.map((source) => source.looks ?? {}));
  const readLook = (/** @type {any} */ { look, color, roughness = 0, profile = 0, rockiness = 0, strata = 0 }) => {
    if (!look) return { color: readColor(color), roughness, profile, rockiness, strata };
    if (!looks[look]) throw new Error(`Unknown look: ${look}`);
    return readLook(looks[look]);
  };
  return {
    curves: sources.flatMap((source) => (source.chains ?? []).map((/** @type {any} */ chain) => ({
      closed: Boolean(chain.closed),
      grid: chain.grid ?? 1,
      points: chain.points.map((/** @type {[number, number, number, string?]} */ [x, z, y, look]) => ({ x, z, y, ...readLook(look ? { look } : chain) })),
    }))),
    styles: Object.values(styles).map((style) => ({
      ...style,
      ...readLook(style),
      textures: style.textures.map((/** @type {string} */ name) => numberOf(TEXTURE_NAMES, name)),
    })),
    shapes: sources.flatMap((source) => (source.shapes ?? []).map((/** @type {any} */ shape) => ({
      style: numberOf(styleNames, shape.style),
      closed: Boolean(shape.closed),
      points: shape.points.map((/** @type {number[]} */ [x, z, y, width = 1, depth = 1]) => ({ x, z, y, width, depth })),
    }))),
  };
}

/** @param {URL} url @returns {Promise<any>} */
export const readSource = async (url) => JSON.parse(await readFile(url, 'utf8'));

async function compileAll() {
  const terrainDir = new URL('../assets/terrain/', import.meta.url);
  const sourceDir = new URL('source/', terrainDir);
  const names = (await readdir(sourceDir)).filter((file) => file.endsWith('.json')).sort();
  const terrain = joinSources(await Promise.all(names.map((name) => readSource(new URL(name, sourceDir)))));
  const packed = await packTerrain(terrain);
  await writeFile(new URL('terrain.bin', terrainDir), packed);

  const { regions, looks, spill } = await openTerrain(packed);
  const points = terrain.curves.reduce((sum, curve) => sum + curve.points.length, 0);
  console.log(`${names.join(' + ')}: ${terrain.curves.length} curves, ${points} points, ${terrain.shapes.length} shapes, ${looks.length} looks`);
  console.log(`-> terrain.bin: ${packed.length} bytes, ${regions.length} regions, spill ${spill} m`);
}

if (import.meta.filename === process.argv[1]) await compileAll();
