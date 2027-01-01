// Terrain compresser: packs every file in assets/terrain/source/ into assets/terrain/terrain.bin: heights and shapes from JSON files, biomes from biomes.svg.
// Run with: npm run points. The format is described in terrainInfo.md, in the References folder beside this project.
// The numbers are packed by the same functions that unpack them, in script/terrainDecompresser.js.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { ALONG_REPEAT, BIOMES, SURFACES } from '../script/config.js';
import { buildCurves, buildShape, traceRims } from '../script/proceduralGenerator.js';
import { gridKey } from '../script/shorthands.js';
import { ALONG_STEP, BIOME_GRID, BIOME_MARGIN, codeHeader, codeRegion, CURVE_FLAGS, CURVE_HEIGHT_STEP, GRIDS, HEIGHT_STEP, MAGIC, openTerrain, REGION_SIZE, SHAPE_COLUMNS } from '../script/terrainDecompresser.js';
import { readDrawing } from './drawing.js';

/** @typedef {import('../script/terrainDecompresser.js').ShapeStyle} ShapeStyle */
/** @typedef {import('../script/terrainDecompresser.js').ShapePoint} ShapePoint */
/** @typedef {{ x: number, z: number, y: number }} SourcePoint */
/** grid: how many metres x and z are rounded to. @typedef {{ points: SourcePoint[], closed?: boolean, straight?: boolean, grid?: number }} SourceCurve */
/** @typedef {{ style: number, closed: boolean, points: ShapePoint[] }} SourceShape */
/** @typedef {import('../script/terrainDecompresser.js').BiomeArea} BiomeArea */
/** @typedef {{ curves: SourceCurve[], styles: ShapeStyle[], shapes: SourceShape[], biomes?: BiomeArea[] }} SourceTerrain */

/** @param {ShapeStyle} style */
function checkStyle(style) {
  const { edges, textures } = style;
  if (textures.length !== edges.length - 1) throw new Error('A style needs one texture between each pair of edges');
  if (edges.some(([across], i) => i > 0 && across <= edges[i - 1][0])) throw new Error('Style edges must go from left to right');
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

/** Cuts an area to a square, side by side. The cut runs BIOME_MARGIN outside the region, and no handle reaches that far, so inside the region
 * its outline stays exactly as it was drawn. Corners of the cut are stored twice, which keeps them sharp.
 * @param {{ x: number, z: number }[]} ring @param {number} west @param {number} north @param {number} size */
export function cutArea(ring, west, north, size) {
  const sides = [
    { axis: /** @type {const} */ ('x'), edge: west, sign: 1 }, { axis: /** @type {const} */ ('x'), edge: west + size, sign: -1 },
    { axis: /** @type {const} */ ('z'), edge: north, sign: 1 }, { axis: /** @type {const} */ ('z'), edge: north + size, sign: -1 },
  ];
  /** @type {{ x: number, z: number, isCut?: boolean }[]} */
  let left = ring;
  for (const { axis, edge, sign } of sides) {
    const isIn = (/** @type {{ x: number, z: number }} */ spot) => (spot[axis] - edge) * sign >= 0;
    left = left.flatMap((spot, i) => {
      const before = left[(i + left.length - 1) % left.length];
      const own = isIn(spot) ? [spot] : [];
      if (isIn(spot) === isIn(before)) return own;
      const t = (edge - before[axis]) / (spot[axis] - before[axis]);
      return [{ x: before.x + (spot.x - before.x) * t, z: before.z + (spot.z - before.z) * t, isCut: true }, ...own];
    });
  }
  return left.flatMap(({ x, z, isCut }) => (isCut ? [{ x, z }, { x, z }] : [{ x, z }]));
}

// ============================================================================
// REGIONS
// From metres to the whole numbers that are stored.
// ============================================================================

/** @typedef {{ head: number, grid: number, points: SourcePoint[] }} CurvePart */
/** @typedef {import('../script/terrainDecompresser.js').ShapeLine & { leadOut: number }} ShapePart */
/** @typedef {{ x: number, z: number, curves: CurvePart[], shapes: ShapePart[], biomes: BiomeArea[] }} Region */

/** @param {Region} region @returns {Uint8Array} */
function packRegion({ x, z, curves, shapes, biomes }) {
  const [cornerX, cornerZ] = [x * REGION_SIZE, z * REGION_SIZE];
  const coder = createNumberCoder();
  codeRegion(coder, {
    curves: curves.map(({ head, grid, points }) => ({
      head,
      xs: points.map((point) => (point.x - cornerX) / grid),
      zs: points.map((point) => (point.z - cornerZ) / grid),
      ys: points.map((point) => point.y / CURVE_HEIGHT_STEP),
    })),
    shapes: shapes.map(({ id, order, style, closed, along, points, first, leadOut }) => ({
      info: [id, order, style, Number(closed) + first * 2 + leadOut * 8, along / ALONG_STEP],
      points: points.map((point) => SHAPE_COLUMNS.map(([name, step]) =>
        Math.round((point[name] - (name === 'x' ? cornerX : name === 'z' ? cornerZ : 0)) / step))),
    })),
    biomes: biomes.map(({ biome, rings }) => ({
      biome,
      rings: rings.map((ring) => ({ xs: ring.map((spot) => Math.round((spot.x - cornerX) / BIOME_GRID)), zs: ring.map((spot) => Math.round((spot.z - cornerZ) / BIOME_GRID)) })),
    })),
  });
  return coder.finish();
}

const roundTo = (/** @type {number} */ value, /** @type {number} */ step) => Math.round(value / step) * step;

// ============================================================================
// PACKING
// ============================================================================

/** @param {SourceTerrain} terrain @returns {Promise<Uint8Array>} */
export async function packTerrain({ curves, styles, shapes, biomes = [] }) {
  /** @type {Map<string, Region>} */
  const regions = new Map();
  const getRegion = (/** @type {{ x: number, z: number, key: string }} */ { x, z, key }) => {
    let region = regions.get(key);
    if (!region) regions.set(key, (region = { x, z, curves: [], shapes: [], biomes: [] }));
    return region;
  };

  for (const { points, closed = false, straight = false, grid = 1 } of curves) {
    if (!GRIDS.includes(grid)) throw new Error(`A grid must be one of ${GRIDS.join(', ')}`);
    if (points.length < (closed ? 3 : 1)) throw new Error('A curve needs more points');
    // Round first and cut second, so both halves of a cut curve hold exactly the same numbers.
    const rounded = points.map((point) => ({
      ...point, x: roundTo(point.x, grid), z: roundTo(point.z, grid), y: roundTo(point.y, CURVE_HEIGHT_STEP),
    }));
    for (const piece of cutLine(rounded, closed, 1)) {
      const head = Number(piece.closed) * CURVE_FLAGS.closed + piece.leadIn * CURVE_FLAGS.leadIn + piece.leadOut * CURVE_FLAGS.leadOut +
        Number(piece.points.every(({ y }) => y === piece.points[0].y)) * CURVE_FLAGS.level +
        Number(straight) * CURVE_FLAGS.straight + GRIDS.indexOf(grid) * CURVE_FLAGS.grid;
      getRegion(piece.region).curves.push({ head, grid, points: piece.points });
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

  // An area is given to every region it touches, cut to size. The order says what lies on top, so it stays the same.
  for (const { biome, rings } of biomes) {
    if (!BIOMES[biome]) throw new Error(`There is no biome ${biome}`);
    const spots = rings.flat();
    const span = (/** @type {'x' | 'z'} */ axis) => [Math.min(...spots.map((spot) => spot[axis])), Math.max(...spots.map((spot) => spot[axis]))].map(toRegion);
    const [[west, east], [north, south]] = [span('x'), span('z')];
    for (let z = north; z <= south; z++) for (let x = west; x <= east; x++) {
      const cut = rings.map((ring) => cutArea(ring, x * REGION_SIZE - BIOME_MARGIN, z * REGION_SIZE - BIOME_MARGIN, REGION_SIZE + BIOME_MARGIN * 2)).filter((ring) => ring.length > 2);
      if (cut.length) getRegion({ x, z, key: gridKey(x, z) }).biomes.push({ biome, rings: cut });
    }
  }

  const sorted = [...regions.values()].sort((a, b) => a.z - b.z || a.x - b.x);
  const bodies = sorted.map(packRegion);
  styles.forEach(checkStyle);

  const assemble = (/** @type {number} */ spill) => {
    const coder = createNumberCoder();
    codeHeader(coder, { spill, styles, places: sorted.map(({ x, z }, i) => ({ x, z, size: bodies[i].length })) });
    const header = coder.finish();
    if (header.length > 0xffff) throw new Error('Too many styles or regions for the header');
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

/** @param {string[]} list @param {string} name */
function numberOf(list, name) {
  if (!list.includes(name)) throw new Error(`Unknown style or texture: ${name}`);
  return list.indexOf(name);
}

/**
 * Joins source files into one terrain.
 * A chain is a run of points; each point touches the one before and the one after. Its points are [x, z, height]. What the land looks like is not
 * in here: that is drawn in biomes.svg. "closed": true makes it a ring, and "straight": true keeps it from bending.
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
  return {
    curves: sources.flatMap(({ chains = [], scale = 1 }) => chains.map((/** @type {any} */ chain) => ({
      closed: Boolean(chain.closed),
      straight: Boolean(chain.straight),
      grid: (chain.grid ?? 1) * scale,
      points: chain.points.map((/** @type {number[]} */ [x, z, y]) => ({ x: x * scale, z: z * scale, y: y * scale })),
    }))),
    styles: Object.values(styles).map((style) => ({
      ...style,
      straight: Boolean(style.straight),
      textures: style.textures.map((/** @type {string} */ name) => numberOf(SURFACES.map((surface) => surface.name), name)),
    })),
    shapes: sources.flatMap(({ shapes = [], scale = 1 }) => shapes.map((/** @type {any} */ shape) => ({
      style: numberOf(styleNames, shape.style),
      closed: Boolean(shape.closed),
      points: shape.points.map((/** @type {number[]} */ [x, z, y, width = 1, depth = 1]) => ({ x: x * scale, z: z * scale, y: y * scale, width, depth })),
    }))),
  };
}

/** The areas in a drawing of biomes. @param {string} svg @returns {BiomeArea[]} */
export const readBiomes = (svg) => readDrawing(svg).map(({ layer, rings }) => {
  const biome = BIOMES.findIndex(({ name }) => name === layer);
  if (biome < 0) throw new Error(`biomes.svg has a layer called "${layer}", but BIOMES in script/config.js has no such biome`);
  if (rings.some(({ closed }) => !closed)) throw new Error(`biomes.svg: a shape in the layer "${layer}" is not closed`);
  return { biome, rings: rings.map(({ points }) => points) };
});

/** @param {URL} url @returns {Promise<any>} */
export const readSource = async (url) => JSON.parse(await readFile(url, 'utf8'));

const terrainDir = new URL('../assets/terrain/', import.meta.url);

/** Everything in assets/terrain/source/. */
export async function readAllSources() {
  const sourceDir = new URL('source/', terrainDir);
  const names = (await readdir(sourceDir)).filter((file) => file.endsWith('.json')).sort();
  const biomes = readBiomes(await readFile(new URL('biomes.svg', sourceDir), 'utf8'));
  return { names, terrain: { ...joinSources(await Promise.all(names.map((name) => readSource(new URL(name, sourceDir))))), biomes } };
}

async function compileAll() {
  const { names, terrain } = await readAllSources();
  const packed = await packTerrain(terrain);
  await writeFile(new URL('terrain.bin', terrainDir), packed);

  const { regions, spill } = await openTerrain(packed);
  const points = terrain.curves.reduce((sum, curve) => sum + curve.points.length, 0);
  console.log(`${names.join(' + ')}: ${terrain.curves.length} curves, ${points} points, ${terrain.shapes.length} shapes, ${terrain.biomes.length} biome areas`);
  console.log(`-> terrain.bin: ${packed.length} bytes, ${regions.length} regions, spill ${spill} m`);
}

if (import.meta.filename === process.argv[1]) await compileAll();
