// Chunk worker: builds chunks in the background so the game never stutters.
import { buildChunkShape } from './chunkShape.js';
import { loadTerrain } from './terrainData.js';

/** @type {ReturnType<typeof loadTerrain>} */
let terrainReady;

self.onmessage = async ({ data }) => {
  if (data.type === 'load') {
    terrainReady = loadTerrain(data.file);
    return;
  }
  const { chunkX, chunkZ } = data;
  const { tiles, parts } = buildChunkShape(await terrainReady, chunkX, chunkZ);
  // Hand the arrays over instead of copying them.
  const transfer = [...tiles, ...parts].flatMap((shape) =>
    Object.values(shape).flatMap((value) => (value instanceof Float32Array ? [value.buffer] : [])));
  self.postMessage({ chunkX, chunkZ, tiles, parts }, { transfer });
};
