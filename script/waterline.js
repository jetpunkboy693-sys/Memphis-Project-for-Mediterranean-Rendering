// Waterline: the edge of any water, which gently washes up the shore and draws back again. Nothing is stored: small waves follow from the place and the time.
// It is meant for every shore: rivers now, and lakes and the sea later. A material that knows how high its ground lies above the water calls addWaterline.
import { CHUNK, WATERLINE } from './config.js';
import { toLinear } from './shorthands.js';

const glsl = (/** @type {number} */ value) => value.toFixed(4);
const TURN = (Math.PI * 2) / CHUNK.size;

/** washAt: how far up the water has washed at a place, in metres of height, from 0 to WATERLINE.height. Its waves fit a chunk a whole number of times, so they run on across borders.
 * addWaterline: colours ground that lies `above` metres over the still water. It needs windTime, vPlace, vChunk and scramble (see renderer.js). */
export const WATERLINE_CODE = `float washAt(vec2 place, float time) {
  vec2 turns = place * ${TURN.toFixed(8)};
  // Three slow waves that never line up, so no two washes reach equally far.
  float wash = 0.45 * sin(dot(turns, vec2(${WATERLINE.waves[0].map(glsl)})) - time * ${glsl(WATERLINE.speed)})
    + 0.33 * sin(dot(turns, vec2(${WATERLINE.waves[1].map(glsl)})) - time * ${glsl(WATERLINE.speed * 0.63)})
    + 0.22 * sin(dot(turns, vec2(${WATERLINE.waves[2].map(glsl)})) + time * ${glsl(WATERLINE.speed * 1.37)});
  return ${glsl(WATERLINE.height)} * (0.5 + 0.5 * wash);
}
vec3 addWaterline(vec3 color, float above) {
  if (above <= 0.0 || above > ${glsl(WATERLINE.height * 1.25)}) return color;
  vec2 square = floor(vPlace.xz / ${glsl(WATERLINE.block)});
  float random = float(scramble(uvec2(ivec2(square) + vChunk * ${Math.round(CHUNK.size / WATERLINE.block)}), 310u) & 255u) / 255.0;
  float time = floor(windTime * ${glsl(WATERLINE.frames)}) / ${glsl(WATERLINE.frames)};
  float left = washAt((square + 0.5) * ${glsl(WATERLINE.block)}, time) - above + (random - 0.5) * ${glsl(WATERLINE.height * 0.12)}; // metres of water over the ground
  if (left <= 0.0) return color;
  vec3 wet = mix(color, vec3(${toLinear(WATERLINE.color).map(glsl)}), ${glsl(WATERLINE.cover)});
  // Broken foam right at the edge.
  return left < ${glsl(WATERLINE.height * WATERLINE.foam)} && random > 0.35 ? mix(wet, vec3(${toLinear(WATERLINE.foamColor).map(glsl)}), ${glsl(WATERLINE.foamCover)}) : wet;
}`;
