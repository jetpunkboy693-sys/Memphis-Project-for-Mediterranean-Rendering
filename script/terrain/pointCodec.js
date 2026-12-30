// Point codec: packs terrain points into a tiny binary file, and unpacks them again.
// Points with similar attributes share one group, so colour and roughness are stored once.
// Everything else is stored as small differences from the previous point, then deflated.

/**
 * @typedef {{ x: number, z: number, y: number, color: number[], roughness: number, links: number[] }} TerrainPoint
 * x, z, y are metres; color is 0-255 RGB; roughness is 0-1;
 * links holds the indexes of the (up to) 2 other points this one touches.
 */

const MAGIC = [0x4d, 0x50, 0x54, 0x31]; // "MPT1"
const HEIGHT_STEP = 0.25; // metres; x and z are kept to 1 m
const COLOR_TOLERANCE = 10;
const ROUGH_TOLERANCE = 0.03;

// --- Variable-length numbers: small values take 1 byte -----------------------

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

/** @param {TerrainPoint[]} points @returns {Promise<Uint8Array>} */
export async function packPoints(points) {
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

  const columns = [
    (/** @type {TerrainPoint} */ point) => Math.round(point.x),
    (/** @type {TerrainPoint} */ point) => Math.round(point.z),
    (/** @type {TerrainPoint} */ point) => Math.round(point.y / HEIGHT_STEP),
  ];
  for (const readColumn of columns) {
    let previous = 0;
    for (const oldIndex of order) {
      const value = readColumn(points[oldIndex]);
      writeInt(bytes, value - previous);
      previous = value;
    }
  }

  const packed = await pipeBytes(Uint8Array.from(bytes), new CompressionStream('deflate-raw'));
  return Uint8Array.from([...MAGIC, ...packed]);
}

/** @param {Uint8Array} file @returns {Promise<TerrainPoint[]>} */
export async function unpackPoints(file) {
  if (MAGIC.some((byte, i) => file[i] !== byte)) throw new Error('Not a terrain point file');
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
    let value = 0;
    for (const point of points) {
      value += reader.readInt();
      point[axis] = value * step;
    }
  }
  return points;
}
