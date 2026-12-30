// Terrain data: unpacks a terrain file and prepares everything needed to build chunks from it.
import { buildCurves } from './curveNetwork.js';
import { unpackTerrain } from './pointCodec.js';
import { buildShapes, traceRims } from './shapeNetwork.js';
import { createTerrainSampler } from './terrainSampler.js';

/** @typedef {Awaited<ReturnType<typeof loadTerrain>>} Terrain */

/** @param {Uint8Array} file */
export async function loadTerrain(file) {
  const data = await unpackTerrain(file);
  const shapes = buildShapes(data);
  const pieces = [...buildCurves(data.points), ...traceRims(shapes)];
  return { points: data.points, pieces, shapes, sampler: createTerrainSampler(pieces) };
}
