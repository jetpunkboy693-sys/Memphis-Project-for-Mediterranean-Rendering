// Chunk worker: builds chunk shapes in the background so the game never stutters.
import { unpackPoints } from './pointCodec.js';
import { buildCurves } from './curveNetwork.js';
import { createTerrainSampler } from './terrainSampler.js';
import { buildChunkShape } from './chunkShape.js';

/** @type {Promise<ReturnType<typeof createTerrainSampler>>} */
let samplerReady;

self.onmessage = async ({ data }) => {
  if (data.type === 'load') {
    samplerReady = unpackPoints(data.file).then((points) => createTerrainSampler(buildCurves(points)));
    return;
  }
  const { chunkX, chunkZ, level, spacing } = data;
  const shape = buildChunkShape(await samplerReady, chunkX, chunkZ, spacing);
  self.postMessage(
    { chunkX, chunkZ, level, shape },
    { transfer: [shape.positions.buffer, shape.normals.buffer, shape.colors.buffer] },
  );
};
