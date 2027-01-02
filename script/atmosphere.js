// Atmosphere: the haze and the sky. The haze can have another colour in every region; see FOG in config.js.
import * as THREE from 'three';
import { DAY, FLOOD, FOG, SUN, VIEW } from './config.js';
import { haze, lightUniforms, setHour, SKY_CODE } from './light.js';
import { floodRise, windTime } from './renderer.js';
import { CUBE, CUBE_CODE } from './shapes.js';
import { clamp, lerp, smooth } from './shorthands.js';

/** Metres that a place lies outside a region; below 0 is inside. @param {number} x @param {number} z @param {import('./config.js').FogRegion} region */
function distOutside(x, z, { x: middleX = 0, z: middleZ = 0, radius = 0, path = [[middleX, middleZ, radius]] }) {
  let best = Infinity;
  path.forEach(([fromX, fromZ, fromRadius], i) => {
    const [toX, toZ, toRadius] = path[Math.min(i + 1, path.length - 1)];
    const [alongX, alongZ] = [toX - fromX, toZ - fromZ];
    const t = clamp(((x - fromX) * alongX + (z - fromZ) * alongZ) / (alongX ** 2 + alongZ ** 2 || 1), 0, 1);
    best = Math.min(best, Math.hypot(fromX + alongX * t - x, fromZ + alongZ * t - z) - lerp(fromRadius, toRadius, t));
  });
  return best;
}

/** The haze at a place. Where regions overlap, the last one in the list lies on top.
 * @param {number} x @param {number} z world position @param {typeof FOG} [fog] @returns {{ color: number[], near: number }} */
export function mixFog(x, z, { base, regions } = FOG) {
  let { color, near } = base;
  for (const region of regions) {
    const outside = distOutside(x, z, region);
    const share = outside <= 0 ? 1 : 1 - smooth(clamp(outside / region.blend, 0, 1));
    color = color.map((channel, i) => lerp(channel, region.color[i], share));
    near = lerp(near, region.near, share);
  }
  return { color, near };
}

/** @param {THREE.Color} target @param {number[]} color 0-255 */
const setColor = (target, [red, green, blue]) => target.setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace);

/** @param {THREE.Scene} scene */
export function createAtmosphere(scene) {
  const fog = new THREE.Fog(0, FOG.base.near, VIEW.far);
  fog.color = haze.value; // water reflects it too
  scene.fog = fog;

  const sunLight = new THREE.DirectionalLight(); // direction only, so it needs no origin tracking
  const aroundLight = new THREE.HemisphereLight();
  scene.add(sunLight, aroundLight);
  const stars = { value: 0 };

  // --- Sky: a box around the camera. It is haze up to the horizon, so land fades into it without an edge ---
  const sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    uniforms: { haze, stars, ...lightUniforms },
    vertexShader: `varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; // behind everything
  #ifdef USE_REVERSED_DEPTH_BUFFER
    gl_Position.z = 0.0;
  #endif
}`,
    fragmentShader: `uniform vec3 haze;
uniform float stars;
${SKY_CODE}
varying vec3 vDirection;
void main() {
  vec3 direction = normalize(vDirection);
  vec3 color = skyAt(direction, haze);
  if (stars > 0.01 && direction.y > 0.02) {
    // Square stars on the sides of a box, so they stay put when the camera turns.
    vec3 side = abs(direction);
    vec3 box = direction / max(side.x, max(side.y, side.z));
    vec3 square = floor(box * 150.0);
    float random = fract(sin(dot(square, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    if (random < ${DAY.stars.toFixed(4)}) color += vec3(0.75, 0.8, 0.95) * stars * smoothstep(0.02, 0.3, direction.y) * (0.25 + 0.75 * fract(random * 7919.0));
  }
  gl_FragColor = vec4(min(color, vec3(1.0)), 1.0);
  #include <colorspace_fragment>
}`,
    side: THREE.BackSide,
    depthWrite: false,
  }));
  sky.frustumCulled = false; // it is drawn around the camera, wherever that is
  sky.renderOrder = 9; // after everything solid, so that the sky and its clouds are only worked out where they show
  scene.add(sky);

  // --- Sun: the cube that rocks are made of, far away and glowing. Hills can hide it ---
  const sun = new THREE.Mesh(
    new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(CUBE.positions, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(CUBE.normals, 3)),
    new THREE.ShaderMaterial({
      uniforms: lightUniforms,
      vertexShader: `${CUBE_CODE}
uniform vec3 sunTint;
flat varying vec3 vLight;
void main() {
  vec3 corner = position;
  vec3 side = normal;
  vLight = sunTint * dot(side, vec3(${SUN.sides.map((value) => value.toFixed(4))}));
  mat3 turn = mat3(modelMatrix);
  faceCube((cameraPosition - modelMatrix[3].xyz) * turn, corner, side);
  gl_Position = projectionMatrix * viewMatrix * vec4(modelMatrix[3].xyz + turn * corner, 1.0);
}`,
      fragmentShader: 'flat varying vec3 vLight;\nvoid main() {\n  gl_FragColor = vec4(vLight, 1.0);\n  #include <colorspace_fragment>\n}',
    }),
  );
  sun.scale.setScalar(SUN.distance * Math.tan((SUN.radius * Math.PI) / 180) * 0.8); // seen from a corner, a cube is wider than its sides
  sun.frustumCulled = false;
  scene.add(sun); // it stands next to the camera, so it needs no origin tracking

  let hour = DAY.start;

  return {
    sun,
    /** The time of day, from 0 to 24. */
    get hour() { return hour; },
    set hour(value) { hour = ((value % 24) + 24) % 24; },
    /** How hot it is, 0-1. Nights are cool. */
    heat: 0,
    /** @param {{ x: number, z: number }} place the player's world position @param {THREE.Vector3} eye the camera, local @param {number} seconds since the last frame */
    update({ x, z }, eye, seconds) {
      this.hour = hour + (seconds * 24) / (DAY.minutes * 60);
      const light = setHour(hour);
      this.heat = light.day;
      stars.value = light.night;
      lightUniforms.cloudTime.value = windTime.value;
      sunLight.position.set(light.place[0], light.place[1], light.place[2]);
      sunLight.intensity = light.sunStrength;
      setColor(sunLight.color, light.sun);
      setColor(aroundLight.color, light.around);
      setColor(aroundLight.groundColor, light.ground);
      aroundLight.intensity = light.aroundStrength;
      floodRise.value = Math.sin((windTime.value / FLOOD.seconds) * Math.PI * 2) * FLOOD.height;
      sun.position.copy(eye).addScaledVector(sunLight.position, SUN.distance);
      sun.rotation.y += seconds * SUN.spin * Math.PI * 2;
      const { color, near } = mixFog(x, z);
      setColor(fog.color, light.tintHaze(color));
      fog.near = near;
    },
  };
}
