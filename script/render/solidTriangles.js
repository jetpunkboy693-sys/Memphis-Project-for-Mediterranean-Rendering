// Solid triangles: gives every triangle one colour, one slope and one fog amount, for crisp edges.
// The values come from the triangle's last corner, never from screen pixels. (three.js's own
// flatShading does use screen pixels, and leaves black dots on hill edges.)
import * as THREE from 'three';

const BLENDED_VALUES = /varying (vec[34]|float) (vColor|vNormal|vFogDepth);/g;

/** Shader pieces that hand colour, slope and fog from corners to pixels. */
const SHARED_PIECES = ['color', 'normal', 'fog'];

/** @template {THREE.Material} T @param {T} material @returns {T} */
export function makeSolid(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = stopBlending(shader.vertexShader, 'vertex');
    shader.fragmentShader = stopBlending(shader.fragmentShader, 'fragment');
  };
  return material;
}

/** @param {string} source @param {'vertex' | 'fragment'} stage */
function stopBlending(source, stage) {
  for (const piece of SHARED_PIECES) {
    const name = /** @type {keyof typeof THREE.ShaderChunk} */ (`${piece}_pars_${stage}`);
    source = source.replace(`#include <${name}>`, THREE.ShaderChunk[name].replace(BLENDED_VALUES, 'flat varying $1 $2;'));
  }
  return source;
}
