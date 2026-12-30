// Solid triangles: gives every triangle one colour, one slope and one fog amount, for crisp edges.
// The values come from the triangle's last corner, never from screen pixels. (three.js's own
// flatShading does use screen pixels, and leaves black dots on hill edges.)
import * as THREE from 'three';

const BLENDED_VALUES = /varying (vec[34]|float) (vColor|vNormal|vFogDepth);/g;

/** Shader pieces that hand colour, slope and fog from corners to pixels. */
const SHARED_PIECES = ['color', 'normal', 'fog'];

/** Extra code placed after one of three.js's shader pieces, by piece name. @typedef {Record<string, string>} ExtraCode */

/**
 * @template {THREE.Material} T
 * @param {T} material
 * @param {string} name materials with the same name share one shader
 * @param {{ vertex?: ExtraCode, fragment?: ExtraCode, uniforms?: Record<string, THREE.IUniform>, solid?: string[] }} [extra]
 *   solid: which values to keep solid; all of them unless told otherwise
 * @returns {T}
 */
export function makeSolid(material, name, { vertex = {}, fragment = {}, uniforms = {}, solid = SHARED_PIECES } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = stopBlending(addCode(shader.vertexShader, vertex), 'vertex', solid);
    shader.fragmentShader = stopBlending(addCode(shader.fragmentShader, fragment), 'fragment', solid);
  };
  material.customProgramCacheKey = () => name;
  return material;
}

/** @param {string} source @param {ExtraCode} extra */
function addCode(source, extra) {
  for (const [piece, code] of Object.entries(extra)) {
    const marker = `#include <${piece}>`;
    if (!source.includes(marker)) throw new Error(`three.js has no shader piece called ${piece}`);
    source = source.replace(marker, `${marker}\n${code}`);
  }
  return source;
}

/** @param {string} source @param {'vertex' | 'fragment'} stage @param {string[]} solid */
function stopBlending(source, stage, solid) {
  for (const piece of solid) {
    const name = /** @type {keyof typeof THREE.ShaderChunk} */ (`${piece}_pars_${stage}`);
    source = source.replace(`#include <${name}>`, THREE.ShaderChunk[name].replace(BLENDED_VALUES, 'flat varying $1 $2;'));
  }
  return source;
}
