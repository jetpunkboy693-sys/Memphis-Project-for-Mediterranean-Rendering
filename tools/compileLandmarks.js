// Landmark compresser: packs the buildings and sculptures of tools/landmarks/ into assets/landmarks/landmarks.bin. Run with: npm run landmarks.
// The format is described in landmarkInfo.md, in the References folder beside this project.
import { mkdir, writeFile } from 'node:fs/promises';
import { createNumberCoder } from '../script/bitPacker.js';
import { codeLandmarks, LANDMARKS_MAGIC } from '../script/landmarkDecompresser.js';
import { BANK } from './landmarks/bank.js';
import { COURT } from './landmarks/court.js';
import { EXCHANGE } from './landmarks/exchange.js';
import { GROUPS } from './landmarks/groups.js';
import { createBuilding, createKit, createStone, PALETTE } from './landmarks/kit.js';
import { LIBRARY } from './landmarks/library.js';
import { CORNER_PAVING, MALL } from './landmarks/mall.js';
import { MUSEUM } from './landmarks/museum.js';
import { PALACE } from './landmarks/palace.js';
import { PARLIAMENT } from './landmarks/parliament.js';
import { PLACES_TO_PLAY } from './landmarks/play.js';
import { HOMES } from './landmarks/homes.js';
import { SCULPTURES } from './landmarks/sculptures.js';
import { STORES } from './landmarks/stores.js';
import { TRADE } from './landmarks/trade.js';

export const landmarkDir = new URL('../assets/landmarks/', import.meta.url);

/** In the order of their numbers, which cities use: only ever add to the end. @type {import('./landmarks/kit.js').Source[]} */
export const LANDMARKS = [MALL, COURT, PARLIAMENT, PALACE, MUSEUM, BANK, LIBRARY, ...STORES, ...HOMES, ...PLACES_TO_PLAY, CORNER_PAVING, EXCHANGE, TRADE];

/** @returns {import('../script/landmarkDecompresser.js').LandmarkFile} */
export function buildLandmarkFile() {
  const numbers = Object.fromEntries([...Object.keys(GROUPS).map((name, number) => [name, number]), ...Object.keys(SCULPTURES).map((name, number) => [`sculpture:${name}`, number])]);
  return {
    palette: Object.values(PALETTE),
    groups: Object.values(GROUPS).map((build) => {
      const kit = createKit(numbers);
      build(kit);
      return kit.items;
    }),
    landmarks: LANDMARKS.map(({ area: [x0, x1, z0, z1], top, reach = [30, 120], bodies, build }) => {
      const building = createBuilding(numbers);
      build(building);
      const { items, rooms, walls, pits, spots, texts } = building;
      return { width: Math.max(-x0, x1) * 2, depth: Math.max(-z0, z1) * 2, top, reach, rooms, walls, items, bodies, pits, spots, texts };
    }),
    sculptures: Object.values(SCULPTURES).map((carve) => {
      const stone = createStone();
      carve(stone);
      return { rows: stone.rows, solids: stone.solids };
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
  await mkdir(landmarkDir, { recursive: true });
  await writeFile(new URL('landmarks.bin', landmarkDir), packed);
  console.log(`${file.landmarks.length} landmarks of ${file.landmarks.reduce((sum, { items, walls }) => sum + items.length + walls.length, 0)} shapes, ${file.groups.length} groups and ${file.sculptures.length} sculptures -> landmarks.bin: ${packed.length} bytes`);
}
