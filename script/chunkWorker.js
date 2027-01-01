// Chunk worker: runs the procedural generator in the background, so the game never stutters.
// It stays a separate file on purpose: inside the generator, the finished game would hold all of that code twice.
import { openCities } from './cityDecompresser.js';
import { openPlants } from './plantDecompresser.js';
import { buildChunkShape, loadTerrain } from './proceduralGenerator.js';

/** @type {ReturnType<typeof loadTerrain>} */
let terrainReady;
/** @type {ReturnType<typeof openPlants>} */
let plantFile;
/** @type {ReturnType<typeof openCities>} */
let cityFile;

self.onmessage = async ({ data }) => {
  if (data.type === 'load') {
    plantFile = openPlants(data.plantFile);
    cityFile = openCities(data.cityFile);
    terrainReady = loadTerrain(data.file);
    terrainReady.catch(() => {}); // reported by the first chunk that needs it
    return;
  }
  const { chunkX, chunkZ, isFull } = data;
  /** @type {Awaited<ReturnType<typeof buildChunkShape>>} */
  let shape;
  const start = performance.now();
  try {
    shape = await buildChunkShape(await terrainReady, chunkX, chunkZ, isFull, plantFile, cityFile);
  } catch (error) {
    // Errors in async code never reach the game's onerror, so send them over ourselves.
    self.postMessage({ chunkX, chunkZ, error: String(error) });
    return;
  }
  const { tiles, parts, plants } = shape;
  // Hand the arrays over instead of copying them.
  const transfer = [...tiles, ...parts, ...(plants ? [plants] : [])].flatMap((shape) =>
    Object.values(shape).flatMap((value) => (ArrayBuffer.isView(value) ? [/** @type {ArrayBuffer} */ (value.buffer)] : [])));
  self.postMessage({ chunkX, chunkZ, isFull, tiles, parts, plants, milliseconds: performance.now() - start }, { transfer });
};
