// Compiles hand-made terrain (assets/terrain/source/*.json) into packed .mpt files.
// Run with: npm run points
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { TEXTURE_NAMES } from '../script/config.js';
import { packTerrain, unpackTerrain } from '../script/proceduralGenerator.js';

const terrainDir = new URL('../assets/terrain/', import.meta.url);
const sourceDir = new URL('source/', terrainDir);

const readColor = (/** @type {string} */ hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * A shape names its style. Its points are [x, z, height, width, depth]; width and depth may be left out.
 * @param {{ styles?: Record<string, any>, shapes?: any[] }} source
 */
function expandShapes({ styles = {}, shapes = [] }) {
  const names = Object.keys(styles);
  const numberOf = (/** @type {string[]} */ list, /** @type {string} */ name) => {
    if (!list.includes(name)) throw new Error(`Unknown style or texture: ${name}`);
    return list.indexOf(name);
  };
  return {
    styles: Object.values(styles).map((style) => ({
      ...style,
      color: readColor(style.color),
      textures: style.textures.map((/** @type {string} */ name) => numberOf(TEXTURE_NAMES, name)),
    })),
    shapes: shapes.map((shape) => ({
      style: numberOf(names, shape.style),
      closed: Boolean(shape.closed),
      points: shape.points.map((/** @type {number[]} */ [x, z, y, width = 1, depth = 1]) => ({ x, z, y, width, depth })),
    })),
  };
}

/**
 * A chain is a named run of points; each point touches the one before and the one after.
 * @param {{ chains: { color: string, roughness: number, closed?: boolean, points: number[][] }[] }} source
 */
function expandChains(source) {
  /** @type {import('../script/proceduralGenerator.js').TerrainPoint[]} */
  const points = [];
  for (const chain of source.chains) {
    const first = points.length;
    const count = chain.points.length;
    const color = readColor(chain.color);
    chain.points.forEach(([x, z, y], i) => {
      const links = [i - 1, i + 1]
        .map((n) => (chain.closed ? (n + count) % count : n))
        .filter((n) => n >= 0 && n < count)
        .map((n) => first + n);
      points.push({ x, z, y, color, roughness: chain.roughness, links });
    });
  }
  return points;
}

for (const name of (await readdir(sourceDir)).filter((file) => file.endsWith('.json'))) {
  const text = await readFile(new URL(name, sourceDir), 'utf8');
  const source = JSON.parse(text);
  const terrain = { points: expandChains(source), ...expandShapes(source) };
  const packed = await packTerrain(terrain);
  const check = await unpackTerrain(packed);
  if (check.points.length !== terrain.points.length || check.shapes.length !== terrain.shapes.length) {
    throw new Error(`${name} did not unpack cleanly`);
  }
  await writeFile(new URL(name.replace('.json', '.mpt'), terrainDir), packed);
  console.log(`${name}: ${terrain.points.length} points, ${terrain.shapes.length} shapes, ${text.length} bytes -> ${packed.length} bytes`);
}
