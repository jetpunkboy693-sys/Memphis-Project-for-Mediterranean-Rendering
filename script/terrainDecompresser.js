// Terrain decompresser: turns terrain.bin into usable terrain info on the fly.
// The file is cut into square regions. Only the header is read at the start; a region is unpacked
// the first time somebody asks for it. The format is described in References/terrainInfo.md.
// The matching compresser is tools/compilePoints.js. It is not part of the finished game.

// ============================================================================
// FORMAT
// Numbers shared with the compresser. Change them only together with terrainInfo.md.
// ============================================================================

export const MAGIC = [0x4d, 0x50, 0x54, 0x33]; // "MPT3"
export const REGION_SIZE = 4096; // metres; must stay a multiple of every grid below
export const GRIDS = [1, 2, 4, 8]; // metres; how exactly a curve's x and z are stored
export const HEIGHT_STEP = 0.25; // metres
export const ALONG_STEP = 1 / 16; // metres; where a cut shape's texture carries on

export const ACROSS_STEP = 0.25; // metres, across a shape's cross-section
export const EDGE_HEIGHT_STEP = 0.1;
/** Precision of each stored column of shape points. @type {[keyof ShapePoint, number][]} */
export const SHAPE_COLUMNS = [['x', 1], ['z', 1], ['y', HEIGHT_STEP], ['width', 0.05], ['depth', 0.05]];

/** A curve's head number: these flags, then the grid number. */
export const CURVE_FLAGS = { closed: 1, leadIn: 2, leadOut: 4, level: 8, ownLooks: 16, grid: 32 };

/** Optional parts of a look. A look stores one bit for each, then only the ones it has. Only ever add to the end.
 * @type {{ name: 'profile' | 'rockiness' | 'strata', scale: number }[]} */
export const LOOK_EXTRAS = [{ name: 'profile', scale: 1 }, { name: 'rockiness', scale: 255 }, { name: 'strata', scale: 255 }];

/**
 * How the land near a point looks. Many points share one look, so it is stored once.
 * color is 0-255 RGB. The rest is optional: roughness (soft bumps), rockiness (crags and bare rock) and
 * strata (rock layers) go from 0 to 1. profile is a number from PROFILES in config.js: smooth, stepped and so on.
 * @typedef {{ color: number[], roughness: number, profile?: number, rockiness?: number, strata?: number }} Look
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
// BYTES
// Reads whole numbers, where small values take only 1 byte.
// ============================================================================

/** @param {Uint8Array} bytes */
export function createReader(bytes) {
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
  return { readByte, readUint, readInt, getPosition: () => position };
}

/** @typedef {ReturnType<typeof createReader>} Reader */

/** Reads a list stored as differences from the number before.
 * @param {Reader} reader @param {number} count @param {number} step precision */
function readColumn(reader, count, step) {
  let value = 0;
  return Array.from({ length: count }, () => (value += reader.readInt()) * step);
}

/** Browsers and Node both have this built in. @param {Uint8Array} bytes @param {CompressionStream | DecompressionStream} transform */
export async function pipeBytes(bytes, transform) {
  const stream = new Blob([/** @type {any} */ (bytes)]).stream().pipeThrough(/** @type {any} */ (transform));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** @param {Uint8Array} bytes */
const inflate = async (bytes) => createReader(await pipeBytes(bytes, new DecompressionStream('deflate-raw')));

// ============================================================================
// HEADER
// Looks, styles, and where each region sits in the file.
// ============================================================================

/** @param {Reader} reader @returns {Look} */
function readLook(reader) {
  const extras = reader.readByte();
  /** @type {Look} */
  const look = { color: [reader.readByte(), reader.readByte(), reader.readByte()], roughness: reader.readByte() / 255 };
  LOOK_EXTRAS.forEach(({ name, scale }, i) => {
    if ((extras >> i) & 1) look[name] = reader.readByte() / scale;
  });
  return look;
}

/** @param {Reader} reader @returns {ShapeStyle} */
function readStyle(reader) {
  const count = reader.readUint();
  const across = readColumn(reader, count, ACROSS_STEP);
  const heights = readColumn(reader, count, EDGE_HEIGHT_STEP);
  return {
    edges: across.map((value, i) => [value, heights[i]]),
    textures: Array.from({ length: count - 1 }, reader.readUint),
    ...readLook(reader),
    shoulder: reader.readUint(),
    blend: reader.readUint(),
  };
}

// ============================================================================
// REGIONS
// The curves and shapes of one square of land.
// ============================================================================

/** @param {Reader} reader @param {Look[]} looks @param {number} cornerX @param {number} cornerZ @returns {Curve[]} */
function readCurves(reader, looks, cornerX, cornerZ) {
  const count = reader.readUint();
  const list = (/** @type {() => number} */ read) => Array.from({ length: count }, read);
  const heads = list(reader.readUint);
  const sizes = list(reader.readUint);
  let look = 0;
  const firstLooks = list(() => (look += reader.readInt()));

  const curves = heads.map((head, i) => {
    const has = (/** @type {number} */ flag) => Math.floor(head / flag) % 2 === 1;
    const size = sizes[i];
    const closed = has(CURVE_FLAGS.closed);
    const first = Number(has(CURVE_FLAGS.leadIn));
    return {
      size, first, last: closed ? size : size - 1 - Number(has(CURVE_FLAGS.leadOut)),
      closed, level: has(CURVE_FLAGS.level), ownLooks: has(CURVE_FLAGS.ownLooks), grid: GRIDS[Math.floor(head / CURVE_FLAGS.grid)],
      looks: new Array(size).fill(firstLooks[i]),
    };
  });
  for (const { ownLooks, looks: own } of curves) {
    if (ownLooks) for (let i = 1; i < own.length; i++) own[i] = own[i - 1] + reader.readInt();
  }
  // All x together, then all z, then all heights: similar numbers side by side pack smaller.
  const readAxis = () => {
    let value = 0;
    return curves.map(({ size, grid }) => Array.from({ length: size }, () => (value = (Math.round(value / grid) + reader.readInt()) * grid)));
  };
  const xs = readAxis();
  const zs = readAxis();
  let height = 0;
  const ys = curves.map(({ size, level }) => {
    if (level) return new Array(size).fill((height += reader.readInt()) * HEIGHT_STEP);
    return Array.from({ length: size }, () => (height += reader.readInt()) * HEIGHT_STEP);
  });

  return curves.map(({ size, first, last, closed, looks: own }, c) => ({
    first,
    last,
    points: own.map((/** @type {number} */ number, /** @type {number} */ i) => {
      if (!looks[number]) throw new Error('Terrain file names a look that does not exist');
      return { ...looks[number], x: cornerX + xs[c][i], z: cornerZ + zs[c][i], y: ys[c][i], links: linkTo(i, size, closed) };
    }),
  }));
}

/** The points before and after number `i` on a line. @param {number} i @param {number} count @param {boolean} closed */
export const linkTo = (i, count, closed) =>
  [i - 1, i + 1].map((n) => (closed ? (n + count) % count : n)).filter((n) => n >= 0 && n < count && n !== i);

/** @param {Reader} reader @param {number} cornerX @param {number} cornerZ @returns {ShapeLine[]} */
function readShapes(reader, cornerX, cornerZ) {
  return Array.from({ length: reader.readUint() }, () => {
    const id = reader.readUint();
    const order = reader.readUint();
    const style = reader.readUint();
    const ends = reader.readUint(); // closed, then how many points of the neighbours come before and after
    const along = reader.readUint() * ALONG_STEP;
    const points = Array.from({ length: reader.readUint() }, () => ({ x: 0, z: 0, y: 0, width: 1, depth: 1 }));
    for (const [name, step] of SHAPE_COLUMNS) {
      const corner = name === 'x' ? cornerX : name === 'z' ? cornerZ : 0;
      readColumn(reader, points.length, step).forEach((value, i) => (points[i][name] = corner + value));
    }
    const closed = ends % 2 === 1;
    return {
      id, order, style, closed, along, points,
      first: Math.floor(ends / 2) % 4,
      last: closed ? points.length : points.length - 1 - Math.floor(ends / 8),
    };
  });
}

// ============================================================================
// OPENING
// ============================================================================

/** @typedef {Awaited<ReturnType<typeof openTerrain>>} TerrainFile */

/** Reads the header of terrain.bin. Regions stay packed until they are asked for. @param {Uint8Array} file */
export async function openTerrain(file) {
  if (MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a terrain file');
  const start = createReader(file.subarray(MAGIC.length));
  const headerSize = start.readUint();
  const headerStart = MAGIC.length + start.getPosition();
  const reader = await inflate(file.subarray(headerStart, headerStart + headerSize));

  const spill = reader.readUint();
  const looks = Array.from({ length: reader.readUint() }, () => readLook(reader));
  const styles = Array.from({ length: reader.readUint() }, () => readStyle(reader));
  /** @type {Map<string, { x: number, z: number, start: number, size: number }>} */
  const directory = new Map();
  let position = headerStart + headerSize;
  let x = 0;
  let z = 0;
  for (let left = reader.readUint(); left > 0; left--) {
    x += reader.readInt();
    z += reader.readInt();
    const size = reader.readUint();
    directory.set(`${x},${z}`, { x, z, start: position, size });
    position += size;
  }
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
      const body = await inflate(file.subarray(entry.start, entry.start + entry.size));
      const [cornerX, cornerZ] = [regionX * REGION_SIZE, regionZ * REGION_SIZE];
      return { curves: readCurves(body, looks, cornerX, cornerZ), shapes: readShapes(body, cornerX, cornerZ) };
    },
  };
}
