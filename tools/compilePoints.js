// Terrain compresser: packs every file in assets/terrain/source/ into assets/terrain/terrain.bin.
// Run with: npm run points. The format is described in terrainInfo.md, in the References folder beside this project.
// The numbers are packed by the same functions that unpack them, in script/terrainDecompresser.js.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { ALONG_REPEAT, PROFILES, SURFACES } from '../script/config.js';
import { buildCurves, buildShape, traceRims } from '../script/proceduralGenerator.js';
import { gridKey } from '../script/shorthands.js';
import { ALONG_STEP, codeHeader, codeRegion, CURVE_FLAGS, CURVE_HEIGHT_STEP, GRIDS, HEIGHT_STEP, LOOK_EXTRAS, MAGIC, openTerrain, REGION_SIZE, SHAPE_COLUMNS } from '../script/terrainDecompresser.js';

/** @typedef {import('../script/terrainDecompresser.js').Look} Look */
/** @typedef {import('../script/terrainDecompresser.js').ShapeStyle} ShapeStyle */
/** @typedef {import('../script/terrainDecompresser.js').ShapePoint} ShapePoint */
/** @typedef {Look & { x: number, z: number, y: number }} SourcePoint */
/** grid: how many metres x and z are rounded to. @typedef {{ points: SourcePoint[], closed?: boolean, grid?: number }} SourceCurve */
/** @typedef {{ style: number, closed: boolean, points: ShapePoint[] }} SourceShape */
/** @typedef {{ curves: SourceCurve[], styles: ShapeStyle[], shapes: SourceShape[] }} SourceTerrain */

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
  const { color, roughness, profile, rockiness, strata, grooves, dunes, grass } = point;
  looks.push({ color, roughness, profile, rockiness, strata, grooves, dunes, grass });
  return looks.length - 1;
}

/** Stops the build on a look that makes no sense. @param {Look} look */
function checkLook({ color, roughness, profile = 0, rockiness = 0, strata = 0, grooves = 0, dunes = 0, grass = 0 }) {
  if (!PROFILES[profile]) throw new Error(`There is no profile ${profile}`);
  if (color.length !== 3 || color.some((channel) => !(channel >= 0 && channel <= 255))) throw new Error(`Bad colour: ${color}`);
  for (const value of [roughness, rockiness, strata, grooves, dunes, grass]) if (!(value >= 0 && value <= 1)) throw new Error(`${value} should be between 0 and 1`);
}

/** @param {ShapeStyle} style */
function checkStyle(style) {
  const { edges, textures } = style;
  if (textures.length !== edges.length - 1) throw new Error('A style needs one texture between each pair of edges');
  if (edges.some(([across], i) => i > 0 && across <= edges[i - 1][0])) throw new Error('Style edges must go from left to right');
  checkLook(style);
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
// From metres to the whole numbers that are stored.
// ============================================================================

/** @typedef {{ head: number, looks: number[], grid: number, points: SourcePoint[] }} CurvePart */
/** @typedef {import('../script/terrainDecompresser.js').ShapeLine & { leadOut: number }} ShapePart */
/** @typedef {{ x: number, z: number, curves: CurvePart[], shapes: ShapePart[] }} Region */

/** @param {Region} region @returns {Uint8Array} */
function packRegion({ x, z, curves, shapes }) {
  const [cornerX, cornerZ] = [x * REGION_SIZE, z * REGION_SIZE];
  const coder = createNumberCoder();
  codeRegion(coder, {
    curves: curves.map(({ head, looks, grid, points }) => ({
      head,
      looks,
      xs: points.map((point) => (point.x - cornerX) / grid),
      zs: points.map((point) => (point.z - cornerZ) / grid),
      ys: points.map((point) => point.y / CURVE_HEIGHT_STEP),
    })),
    shapes: shapes.map(({ id, order, style, closed, along, points, first, leadOut }) => ({
      info: [id, order, style, Number(closed) + first * 2 + leadOut * 8, along / ALONG_STEP],
      points: points.map((point) => SHAPE_COLUMNS.map(([name, step]) =>
        Math.round((point[name] - (name === 'x' ? cornerX : name === 'z' ? cornerZ : 0)) / step))),
    })),
  });
  return coder.finish();
}

const roundTo = (/** @type {number} */ value, /** @type {number} */ step) => Math.round(value / step) * step;

// ============================================================================
// PACKING
// ============================================================================

/** @param {SourceTerrain} terrain @returns {Promise<Uint8Array>} */
export async function packTerrain({ curves, styles, shapes }) {
  /** @type {Look[]} */
  const looks = [];
  /** @type {Map<string, Region>} */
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
      ...point, x: roundTo(point.x, grid), z: roundTo(point.z, grid), y: roundTo(point.y, CURVE_HEIGHT_STEP),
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
    // Loops stay whole: their length is stretched to fit all the way round.
    const pieces = closed ? [{ ...cutLine(rounded.slice(0, 1), false, 0)[0], closed, points: rounded }] : cutLine(rounded, false, 2);
    let along = 0;
    for (const { region, points: run, leadIn, leadOut, start } of pieces) {
      const line = { id, order: start, style, closed, along, points: run, first: leadIn, last: closed ? run.length : run.length - 1 - leadOut };
      getRegion(region).shapes.push({ ...line, leadOut });
      const { stations } = /** @type {any} */ (buildShape(line, styles).parts.at(-1));
      along = roundTo(stations.at(-1).along % ALONG_REPEAT, ALONG_STEP) % ALONG_REPEAT;
    }
  });

  const sorted = [...regions.values()].sort((a, b) => a.z - b.z || a.x - b.x);
  const bodies = sorted.map(packRegion);
  looks.forEach(checkLook);
  styles.forEach(checkStyle);

  const assemble = (/** @type {number} */ spill) => {
    const coder = createNumberCoder();
    codeHeader(coder, { spill, looks, styles, places: sorted.map(({ x, z }, i) => ({ x, z, size: bodies[i].length })) });
    const header = coder.finish();
    if (header.length > 0xffff) throw new Error('Too many looks, styles or regions for the header');
    return new Uint8Array(Buffer.concat([Uint8Array.from([...MAGIC, header.length % 256, header.length >> 8]), header, ...bodies]));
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
 * A look is { color, roughness, profile, rockiness, strata, grooves, dunes, grass }; only color is required. A file can name its looks under
 * "looks" and use them by name. A chain can also carry the same values itself.
 * A chain is a named run of points; each point touches the one before and the one after. Its points are
 * [x, z, height], or [x, z, height, look name] where one point looks different.
 * A shape names its style. Its points are [x, z, height, width, depth]; width and depth may be left out.
 * A file can have a "scale": everything in it (places, heights, styles) is made that many times bigger.
 * @param {any[]} sources @returns {SourceTerrain}
 */
export function joinSources(sources) {
  const styles = Object.assign({}, ...sources.map(({ styles: own = {}, scale = 1 }) => Object.fromEntries(Object.entries(own).map(([name, style]) => [name, {
    ...style,
    edges: style.edges.map((/** @type {number[]} */ edge) => edge.map((value) => value * scale)),
    shoulder: style.shoulder * scale,
    blend: style.blend * scale,
  }]))));
  const styleNames = Object.keys(styles);
  const looks = Object.assign({}, ...sources.map((source) => source.looks ?? {}));
  const readLook = (/** @type {any} */ { look, color, roughness = 0, profile = 0, rockiness = 0, strata = 0, grooves = 0, dunes = 0, grass = 0 }) => {
    if (!look) return { color: readColor(color), roughness, profile, rockiness, strata, grooves, dunes, grass };
    if (!looks[look]) throw new Error(`Unknown look: ${look}`);
    return readLook(looks[look]);
  };
  return {
    curves: sources.flatMap(({ chains = [], scale = 1 }) => chains.map((/** @type {any} */ chain) => ({
      closed: Boolean(chain.closed),
      grid: (chain.grid ?? 1) * scale,
      points: chain.points.map((/** @type {[number, number, number, string?]} */ [x, z, y, look]) => ({ x: x * scale, z: z * scale, y: y * scale, ...readLook(look ? { look } : chain) })),
    }))),
    styles: Object.values(styles).map((style) => ({
      ...style,
      ...readLook(style),
      textures: style.textures.map((/** @type {string} */ name) => numberOf(SURFACES.map((surface) => surface.name), name)),
    })),
    shapes: sources.flatMap(({ shapes = [], scale = 1 }) => shapes.map((/** @type {any} */ shape) => ({
      style: numberOf(styleNames, shape.style),
      closed: Boolean(shape.closed),
      points: shape.points.map((/** @type {number[]} */ [x, z, y, width = 1, depth = 1]) => ({ x: x * scale, z: z * scale, y: y * scale, width, depth })),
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
