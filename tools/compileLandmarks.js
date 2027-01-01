// Landmark compresser: packs the special buildings of tools/landmarks/ into assets/landmarks/landmarks.bin. Run with: npm run landmarks.
// The format is described in landmarkInfo.md, in the References folder beside this project.
import { writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { codeLandmarks, LANDMARKS_MAGIC } from '../script/landmarkDecompresser.js';
import { ARTIFACT_NAMES } from './compileArtifacts.js';
import { EXCHANGE } from './landmarks/exchange.js';
import { GROUPS } from './landmarks/groups.js';
import { createBuilding, createKit, PALETTE } from './landmarks/kit.js';
import { MALL, MINISTRIES } from './landmarks/mall.js';
import { MUSEUM } from './landmarks/museum.js';
import { PALACE } from './landmarks/palace.js';
import { PARLIAMENT } from './landmarks/parliament.js';
import { PYRAMIDS } from './landmarks/pyramids.js';
import { RESERVE } from './landmarks/reserve.js';
import { TREASURY } from './landmarks/treasury.js';

export const landmarkDir = new URL('../assets/landmarks/', import.meta.url);

/** In the order of their numbers, which cities use: only ever add to the end. @type {import('./landmarks/kit.js').Source[]} */
export const LANDMARKS = [PARLIAMENT, TREASURY, PALACE, MUSEUM, RESERVE, ...PYRAMIDS, EXCHANGE, MALL, ...MINISTRIES];

/** @returns {import('../script/landmarkDecompresser.js').LandmarkFile} */
export function buildLandmarkFile() {
  const numbers = Object.fromEntries([...Object.keys(GROUPS).map((name, number) => [name, number]), ...ARTIFACT_NAMES.map((name, number) => [`artifact:${name}`, number])]);
  return {
    palette: Object.values(PALETTE),
    groups: Object.values(GROUPS).map((build) => {
      const kit = createKit(numbers);
      build(kit);
      return kit.items;
    }),
    landmarks: LANDMARKS.map(({ area: [x0, x1, z0, z1], top, reach = [30, 120], bodies, slopes = [], build }) => {
      const building = createBuilding(numbers);
      build(building);
      const { items, rooms, walls, pits, spots } = building;
      return { width: Math.max(-x0, x1) * 2, depth: Math.max(-z0, z1) * 2, top, reach, rooms, walls, items, bodies, slopes, pits, spots };
    }),
  };
}

/** @param {import('../script/landmarkDecompresser.js').LandmarkFile} file */
export function packLandmarks(file) {
  const coder = createNumberCoder();
  codeLandmarks(coder, file);
  return new Uint8Array(Buffer.concat([Uint8Array.from(LANDMARKS_MAGIC), coder.finish()]));
}

if (import.meta.filename === process.argv[1]) {
  const file = buildLandmarkFile();
  const packed = packLandmarks(file);
  await writeFile(new URL('landmarks.bin', landmarkDir), packed);
  console.log(`${file.landmarks.length} landmarks of ${file.landmarks.reduce((sum, { items, walls }) => sum + items.length + walls.length, 0)} shapes, and ${file.groups.length} groups -> landmarks.bin: ${packed.length} bytes`);
}
