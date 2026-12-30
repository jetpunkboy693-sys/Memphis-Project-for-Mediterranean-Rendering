// Chunk worker: builds chunks in the background so the game never stutters.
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
  const { chunkX, chunkZ } = data;
  const tiles = buildChunkShape(await samplerReady, chunkX, chunkZ);
  self.postMessage(
    { chunkX, chunkZ, tiles },
    { transfer: tiles.flatMap(({ positions, normals, colors }) => [positions.buffer, normals.buffer, colors.buffer]) },
  );
};
