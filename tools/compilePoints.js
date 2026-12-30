// Compiles hand-made terrain (assets/terrain/source/*.json) into packed .mpt files.
// Run with: npm run points
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { packPoints, unpackPoints } from '../script/terrain/pointCodec.js';

const terrainDir = new URL('../assets/terrain/', import.meta.url);
const sourceDir = new URL('source/', terrainDir);

/**
 * A chain is a named run of points; each point touches the one before and the one after.
 * @param {{ chains: { color: string, roughness: number, closed?: boolean, points: number[][] }[] }} source
 */
function expandChains(source) {
  /** @type {import('../script/terrain/pointCodec.js').TerrainPoint[]} */
  const points = [];
  for (const chain of source.chains) {
    const first = points.length;
    const count = chain.points.length;
    const color = [1, 3, 5].map((i) => parseInt(chain.color.slice(i, i + 2), 16));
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
  const points = expandChains(JSON.parse(text));
  const packed = await packPoints(points);
  if ((await unpackPoints(packed)).length !== points.length) throw new Error(`${name} did not unpack cleanly`);
  await writeFile(new URL(name.replace('.json', '.mpt'), terrainDir), packed);
  console.log(`${name}: ${points.length} points, ${text.length} bytes -> ${packed.length} bytes`);
}
