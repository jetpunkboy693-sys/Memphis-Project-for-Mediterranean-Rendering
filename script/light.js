// Light: the sun and the sky, and the ray tracing that gives shadows on the land and reflections in the water.
// Rays are traced in the shaders, against a short list of simple shapes near the camera: limbs, trunks, palm crowns and shrubs.
// The shadows are drawn in small square blocks on the ground, so they fit the pixel look.
import * as THREE from 'three';
import { LIGHT, SHADOWS, SKY, SUN } from './config.js';
import { toLinear } from './shorthands.js';

const glsl = (/** @type {number} */ value) => value.toFixed(4);
const vec3 = (/** @type {number[]} */ values) => `vec3(${values.map(glsl)})`;

// ============================================================================
// SKY
// ============================================================================

/** Colour of the haze where the player is. atmosphere.js sets it. */
export const haze = { value: new THREE.Color() };

export const SUN_DIRECTION = new THREE.Vector3(...LIGHT.sun.direction).normalize();

/** skyAt: the colour of the sky in a direction, for the sky itself and for its reflection. */
export const SKY_CODE = `const vec3 SUN = ${vec3(SUN_DIRECTION.toArray())};
vec3 skyAt(vec3 direction, vec3 haze) {
  vec3 color = mix(haze, ${vec3(toLinear(SKY.color))}, smoothstep(0.0, ${glsl(SKY.clearFrom)}, direction.y));
  float near = max(0.0, dot(direction, SUN));
  color += ${vec3(toLinear(SUN.glowColor))} * (${glsl(SUN.glow)} * pow(near, 90.0) + ${glsl(SUN.glow * 0.45)} * pow(near, 10.0));
  return color;
}
// The same with the sun in it, as a square. Only for mirrors: the real one is a cube (atmosphere.js).
vec3 skyWithSun(vec3 direction, vec3 haze) {
  vec3 across = normalize(cross(SUN, vec3(0.0, 1.0, 0.0)));
  vec2 off = abs(vec2(dot(direction, across), dot(direction, cross(across, SUN))));
  return max(off.x, off.y) < ${Math.sin((SUN.radius * Math.PI) / 180).toFixed(6)} && dot(direction, SUN) > 0.0 ? ${vec3(toLinear(SUN.color))} : skyAt(direction, haze);
}`;

// ============================================================================
// RAYS
// ============================================================================

/** What a ray can hit. The number goes to the graphics card. */
export const CASTER = { limb: 0, crown: 1, shrub: 2 };

const from = Array.from({ length: SHADOWS.most }, () => new THREE.Vector4());
const to = Array.from({ length: SHADOWS.most }, () => new THREE.Vector4());
/** For each group: the area its shadows can fall on, as lowest x, lowest z, highest x, highest z. */
const areas = Array.from({ length: SHADOWS.groups }, () => new THREE.Vector4());
/** Where each group ends in the list. */
const ends = new Int32Array(SHADOWS.groups);
/** All materials share these. Nothing is ever drawn into a shadow picture: every shadow is worked out from these few numbers. */
export const casterUniforms = {
  casterFrom: { value: from }, casterTo: { value: to }, casterCount: { value: 0 },
  casterAreas: { value: areas }, casterEnds: { value: ends },
};

/** One shape in local metres. A limb runs from a to b. A crown or shrub sits around a, and b holds its turn (x) and half its height (y).
 * @typedef {{ kind: number, a: number[], b: number[], radius: number }} Caster */

const SLOPE = 6; // metres that the ground may lie below the foot of a caster, on which its shadow still counts

/** Gives the shaders the shapes for this frame, the most important first. Each list is a group that stands together. @param {Caster[][]} groups */
export function setCasters(groups) {
  let count = 0;
  let group = 0;
  for (const list of groups) {
    if (!list.length || count === SHADOWS.most || group === SHADOWS.groups) continue;
    const area = [Infinity, Infinity, -Infinity, -Infinity];
    const shown = list.slice(0, SHADOWS.most - count);
    const lowest = Math.min(...shown.map(({ a, b, kind }) => Math.min(a[1], kind === CASTER.limb ? b[1] : a[1]))) - SLOPE;
    for (const { kind, a, b, radius } of shown) {
      from[count].set(a[0], a[1], a[2], radius);
      to[count++].set(b[0], b[1], b[2], kind);
      for (const end of kind === CASTER.limb ? [a, b] : [a]) {
        // From right below the shape to where the sun throws its shadow on the lowest ground.
        const fall = (end[1] + radius - lowest) / SUN_DIRECTION.y;
        for (const far of [0, fall]) {
          const [x, z] = [end[0] - SUN_DIRECTION.x * far, end[2] - SUN_DIRECTION.z * far];
          area[0] = Math.min(area[0], x - radius);
          area[1] = Math.min(area[1], z - radius);
          area[2] = Math.max(area[2], x + radius);
          area[3] = Math.max(area[3], z + radius);
        }
      }
    }
    areas[group].fromArray(area);
    ends[group++] = count;
  }
  for (; group < SHADOWS.groups; group++) ends[group] = count; // empty
  casterUniforms.casterCount.value = count;
}

/** hitCaster: the kind of shape a ray hits, or -1. shadowAt: how much light is left at a spot. */
export const RAY_CODE = `uniform vec4 casterFrom[${SHADOWS.most}];
uniform vec4 casterTo[${SHADOWS.most}];
uniform int casterCount;
uniform vec4 casterAreas[${SHADOWS.groups}];
uniform int casterEnds[${SHADOWS.groups}];
int hitCaster(vec3 spot, vec3 ray, bool isShadow, int first, int last) {
  for (int i = first; i < last; i++) {
    vec4 a = casterFrom[i];
    vec4 b = casterTo[i];
    int kind = int(b.w);
    vec3 offset = a.xyz - spot;
    if (kind == ${CASTER.limb}) {
      // Closest distance between the ray and the middle line of the limb.
      vec3 line = b.xyz - a.xyz;
      float along = dot(ray, line);
      float lengthSq = dot(line, line);
      float ahead = dot(ray, offset);
      float t = clamp((along * ahead - dot(line, offset)) / max(lengthSq - along * along, 0.0001), 0.0, 1.0);
      vec3 gap = offset + line * t;
      gap -= ray * max(0.0, dot(ray, gap));
      if (dot(gap, gap) < a.w * a.w) return kind;
    } else if (kind == ${CASTER.crown} && isShadow) {
      // A star of leaves.
      float far = offset.y / ray.y;
      if (far < 0.0) continue;
      vec2 place = ray.xz * far - offset.xz;
      float out01 = length(place) / a.w;
      if (out01 > 1.0) continue;
      float leaf = abs(fract(atan(place.y, place.x) * 1.7507 + b.x) - 0.5) * 2.0;
      if (leaf < 1.15 - out01 * 0.95) return kind;
    } else {
      // A flattened ball.
      vec3 squash = vec3(1.0, a.w / b.y, 1.0);
      vec3 ballRay = normalize(ray * squash);
      vec3 ballOffset = offset * squash;
      float ahead = dot(ballOffset, ballRay);
      if (ahead <= 0.0) continue;
      vec3 off = ballRay * ahead - ballOffset; // from the middle to where the ray comes closest
      if (dot(off, off) >= a.w * a.w) continue;
      if (!isShadow) return kind;
      // Its shadow shows the single sprays: they fan out from the foot, get thinner, and some are shorter.
      vec2 place = vec2(dot(off, normalize(vec3(ballRay.z, 0.0, -ballRay.x))), off.y + a.w) / a.w;
      float fan = atan(place.x, place.y) * 5.5 + b.x;
      float number = floor(fan);
      float tip = 1.25 + 0.7 * fract(sin(number * 12.9 + b.x) * 437.5);
      float out01 = length(place) / tip;
      if (out01 < 1.0 && abs(fract(fan) - 0.5) * 2.0 < 1.05 - 0.75 * out01) return kind;
    }
  }
  return -1;
}
float shadowAt(vec3 spot) {
  if (casterCount == 0 || distance(spot, cameraPosition) > ${glsl(SHADOWS.reach)}) return 1.0;
  spot.xz = (floor(spot.xz / ${glsl(SHADOWS.block)}) + 0.5) * ${glsl(SHADOWS.block)};
  // Most pixels lie outside every area and are done here, without tracing a single ray.
  int first = 0;
  for (int group = 0; group < ${SHADOWS.groups}; group++) {
    int last = casterEnds[group];
    vec4 area = casterAreas[group];
    if (last > first && all(greaterThan(spot.xz, area.xy)) && all(lessThan(spot.xz, area.zw)) && hitCaster(spot, SUN, true, first, last) >= 0) return ${glsl(SHADOWS.light)};
    first = last;
  }
  return 1.0;
}`;

/** What a ray sees when it hits each kind, for reflections. */
export const REFLECTED_COLORS = `const vec3 CASTER_COLORS[3] = vec3[](${[[120, 84, 58], [84, 108, 56], [98, 114, 76]].map((color) => vec3(toLinear(color)))});`;
