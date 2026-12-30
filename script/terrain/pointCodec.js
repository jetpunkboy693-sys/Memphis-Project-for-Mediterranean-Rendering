// Point codec: packs terrain points and shapes into a tiny binary file, and unpacks them again.
// Points with similar attributes share one group, so colour and roughness are stored once.
// Everything else is stored as small differences from the previous point, then deflated.
import { createReader, readColumn, writeColumn, writeInt, writeUint } from './byteStream.js';
import { readShapes, writeShapes } from './shapeCodec.js';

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

/** @typedef {{ points: TerrainPoint[], styles: import('./shapeCodec.js').ShapeStyle[], shapes: import('./shapeCodec.js').ShapeLine[] }} TerrainData */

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
