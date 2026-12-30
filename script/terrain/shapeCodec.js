// Shape codec: packs shapes. A shape is a line of points plus a style, and many shapes can share a style.
import { readColumn, writeColumn, writeUint } from './byteStream.js';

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
export function writeShapes(bytes, styles, shapes) {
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

/** @param {ReturnType<typeof import('./byteStream.js').createReader>} reader */
export function readShapes(reader) {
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
