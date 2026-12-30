// Byte stream: reads and writes whole numbers so that small values take only 1 byte.

/** @param {number[]} bytes @param {number} value */
export function writeUint(bytes, value) {
  while (value >= 0x80) {
    bytes.push((value % 0x80) | 0x80);
    value = Math.floor(value / 0x80);
  }
  bytes.push(value);
}

/** @param {number[]} bytes @param {number} value */
export const writeInt = (bytes, value) => writeUint(bytes, value < 0 ? -value * 2 - 1 : value * 2);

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
  return { readByte, readUint, readInt };
}

/** Writes a list of numbers as differences from the one before, which stay small.
 * @param {number[]} bytes @param {number[]} values @param {number} step precision */
export function writeColumn(bytes, values, step) {
  let previous = 0;
  for (const value of values) {
    const rounded = Math.round(value / step);
    writeInt(bytes, rounded - previous);
    previous = rounded;
  }
}

/** @param {ReturnType<typeof createReader>} reader @param {number} count @param {number} step */
export function readColumn(reader, count, step) {
  let value = 0;
  return Array.from({ length: count }, () => (value += reader.readInt()) * step);
}
