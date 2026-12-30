// Trim shaders: a build step that drops three.js's shaders for materials the game never uses.
// It reads our own code to see which materials are used, so it needs no upkeep.
import { readFileSync, readdirSync } from 'node:fs';

/** What to look for in our code, and the three.js shaders it needs. */
const SHADERS_NEEDED = [
  [/MeshBasicMaterial|LineBasicMaterial/, 'meshbasic'],
  [/MeshLambertMaterial/, 'meshlambert'],
  [/MeshPhongMaterial/, 'meshphong'],
  [/MeshStandardMaterial|MeshPhysicalMaterial/, 'meshphysical'],
  [/MeshToonMaterial/, 'meshtoon'],
  [/MeshMatcapMaterial/, 'meshmatcap'],
  [/MeshNormalMaterial/, 'meshnormal'],
  [/LineDashedMaterial/, 'linedashed'],
  [/PointsMaterial/, 'points'],
  [/SpriteMaterial/, 'sprite'],
  [/ShadowMaterial/, 'shadow'],
  [/MeshDepthMaterial|shadowMap|castShadow/, 'depth', 'distance'],
  [/scene\.background = .*[Tt]exture/, 'background', 'backgroundCube', 'cube', 'equirect'],
  // Loaded models bring their own materials.
  [/GLTFLoader/, 'meshbasic', 'meshphysical', 'points'],
];
const DEV_ONLY = /debugPanel\.js$/;

/** @param {URL} folder */
function readOurCode(folder) {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.js') && !DEV_ONLY.test(name))
    .map((name) => readFileSync(new URL(name, folder), 'utf8'))
    .join('\n');
}

/** @param {string} three three.js's source @param {string} ourCode */
export function trimShaders(three, ourCode) {
  const table = three.match(/const ShaderChunk = \{([^}]*)\}/)?.[1];
  if (!table) throw new Error('trimShaders: three.js has changed; its shader table was not found');
  /** Shader name -> name of the variable that holds it. */
  const holders = new Map([...table.matchAll(/(\w+): ([\w$]+)/g)].map(([, name, holder]) => [name, holder]));
  const readShader = (/** @type {string} */ name) => {
    const holder = holders.get(name)?.replaceAll('$', '\\$');
    const text = holder && three.match(new RegExp(`^(?:var|const) ${holder} = (".*");$`, 'm'))?.[1];
    if (!text) throw new Error(`trimShaders: three.js has changed; shader ${name} was not found`);
    return text;
  };

  // Keep every shader we use, plus the pieces those are made of.
  const kept = new Set();
  const keep = (/** @type {string} */ name) => {
    if (kept.has(name)) return;
    kept.add(name);
    for (const [, piece] of readShader(name).matchAll(/#include <(\w+)>/g)) keep(piece);
  };
  // Pieces that three.js adds to every shader by itself, such as screen colours.
  for (const [, piece] of three.matchAll(/ShaderChunk\[\s*'(\w+)'\s*\]/g)) keep(piece);
  for (const [clue, ...names] of SHADERS_NEEDED) {
    if (!(/** @type {RegExp} */ (clue)).test(ourCode)) continue;
    for (const name of names) ['vert', 'frag'].forEach((part) => keep(`${name}_${part}`));
  }

  // The rest becomes one line that explains itself if it is ever used.
  for (const name of holders.keys()) {
    if (kept.has(name)) continue;
    three = three.replace(readShader(name), () => `"#error ${name} was left out by tools/trimShaders.js"`);
  }
  return { code: three, kept };
}

/** @returns {import('vite').Plugin} */
export const trimShadersPlugin = () => ({
  name: 'trim-shaders',
  apply: 'build',
  transform(code, id) {
    if (!id.endsWith('three/build/three.module.js')) return null;
    return { code: trimShaders(code, readOurCode(new URL('../script/', import.meta.url))).code, map: null };
  },
});
