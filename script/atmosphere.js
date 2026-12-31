// Atmosphere: the haze and the sky. The haze can have another colour in every region; see FOG in config.js.
import * as THREE from 'three';
import { FOG, SUN, VIEW } from './config.js';
import { haze, SKY_CODE, SUN_DIRECTION } from './light.js';
import { CUBE, CUBE_CODE } from './shapes.js';
import { clamp, lerp, smooth, toLinear } from './shorthands.js';

/** The haze at a place. Where regions overlap, the last one in the list lies on top.
 * @param {number} x @param {number} z world position @param {typeof FOG} [fog] @returns {{ color: number[], near: number }} */
export function mixFog(x, z, { base, regions } = FOG) {
  let { color, near } = base;
  for (const region of regions) {
    const outside = Math.hypot(x - region.x, z - region.z) - region.radius;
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

  // --- Sky: a box around the camera. It is haze up to the horizon, so land fades into it without an edge ---
  const sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    uniforms: { haze },
    vertexShader: `varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww;
}`,
    fragmentShader: `uniform vec3 haze;
${SKY_CODE}
varying vec3 vDirection;
void main() {
  gl_FragColor = vec4(min(skyAt(normalize(vDirection), haze), vec3(1.0)), 1.0);
  #include <colorspace_fragment>
}`,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
  }));
  sky.frustumCulled = false; // it is drawn around the camera, wherever that is
  sky.renderOrder = -1;
  scene.add(sky);

  // --- Sun: the cube that rocks are made of, far away and glowing. Hills can hide it ---
  const sun = new THREE.Mesh(
    new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(CUBE.positions, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(CUBE.normals, 3)),
    new THREE.ShaderMaterial({
      vertexShader: `${CUBE_CODE}
flat varying vec3 vLight;
void main() {
  vec3 corner = position;
  vec3 side = normal;
  vLight = vec3(${toLinear(SUN.color).map((value) => value.toFixed(4))}) * dot(side, vec3(${SUN.sides.map((value) => value.toFixed(4))}));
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

  return {
    sun,
    /** @param {{ x: number, z: number }} place the player's world position @param {THREE.Vector3} eye the camera, local @param {number} seconds since the last frame */
    update({ x, z }, eye, seconds) {
      sun.position.copy(eye).addScaledVector(SUN_DIRECTION, SUN.distance);
      sun.rotation.y += seconds * SUN.spin * Math.PI * 2;
      const { color, near } = mixFog(x, z);
      setColor(fog.color, color);
      fog.near = near;
    },
  };
}
