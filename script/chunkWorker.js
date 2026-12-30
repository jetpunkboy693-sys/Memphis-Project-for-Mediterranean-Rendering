// Chunk worker: runs the procedural generator in the background, so the game never stutters.
// It stays a separate file on purpose: inside the generator, the finished game would hold all of that code twice.
import { buildChunkShape, loadTerrain } from './proceduralGenerator.js';

/** @type {ReturnType<typeof loadTerrain>} */
let terrainReady;

self.onmessage = async ({ data }) => {
  if (data.type === 'load') {
    terrainReady = loadTerrain(data.file);
    return;
  }
  const { chunkX, chunkZ } = data;
  const { tiles, parts } = await buildChunkShape(await terrainReady, chunkX, chunkZ);
  // Hand the arrays over instead of copying them.
  const transfer = [...tiles, ...parts].flatMap((shape) =>
    Object.values(shape).flatMap((value) => (value instanceof Float32Array ? [value.buffer] : [])));
  self.postMessage({ chunkX, chunkZ, tiles, parts }, { transfer });
};
