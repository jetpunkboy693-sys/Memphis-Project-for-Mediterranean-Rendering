// Artifact compresser: packs the sculptures of tools/artifacts/ into assets/artifacts/artifacts.bin. Run with: npm run artifacts.
// The format is described in artifactInfo.md, in the References folder beside this project.
import { writeFile } from 'node:fs/promises';
import { ARTIFACTS_MAGIC, codeArtifacts } from '../script/artifactDecompresser.js';
import { createNumberCoder } from '../script/bitPacker.js';
import { BEASTS } from './artifacts/beasts.js';
import { createClay, PAINTS } from './artifacts/clay.js';
import { FIGURES } from './artifacts/figures.js';
import { TREASURES } from './artifacts/treasures.js';

export const artifactDir = new URL('../assets/artifacts/', import.meta.url);
const SOURCES = { ...FIGURES, ...BEASTS, ...TREASURES };
/** Statues are low-poly: how many triangles each may have from nearby. What is missing here stays smooth. @type {Record<string, number>} */
const FACETS = {
  seatedKing: 960, standingKing: 920, guard: 840, sphinx: 900, lion: 620, cat: 360, falcon: 380, jackal: 420, hippo: 380, bull: 520, horse: 520, queen: 620,
  horusTorso: 220, horusHead: 340, sethTorso: 220, sethHead: 300,
};
/** In the order of their numbers. */
export const ARTIFACT_NAMES = Object.keys(SOURCES);

/** @returns {import('../script/artifactDecompresser.js').ArtifactFile} */
export const buildArtifactFile = () => ({
  palette: Object.values(PAINTS),
  artifacts: Object.entries(SOURCES).map(([name, sculptIt]) => {
    const kit = createClay();
    sculptIt(kit);
    return { clays: kit.clays, solids: kit.solids, facets: FACETS[name] ?? 0 };
  }),
});

/** @param {import('../script/artifactDecompresser.js').ArtifactFile} file */
export function packArtifacts(file) {
  const coder = createNumberCoder();
  codeArtifacts(coder, file);
  return new Uint8Array(Buffer.concat([Uint8Array.from(ARTIFACTS_MAGIC), coder.finish()]));
}

if (import.meta.filename === process.argv[1]) {
  const file = buildArtifactFile();
  const packed = packArtifacts(file);
  await writeFile(new URL('artifacts.bin', artifactDir), packed);
  console.log(`${file.artifacts.length} artifacts of ${file.artifacts.reduce((sum, { clays }) => sum + clays.reduce((own, { lumps }) => own + lumps.length, 0), 0)} lumps -> artifacts.bin: ${packed.length} bytes`);
}
