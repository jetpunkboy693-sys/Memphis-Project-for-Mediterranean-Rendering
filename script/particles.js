// Particles: small bits that fly up around the player: drops of water when wading, and dust when running over sand.
// Each one is the shared cube. A bit only knows where it started and how fast; the graphics card works out where it is now.
import * as THREE from 'three';
import { PARTICLES, PLUNGE } from './config.js';
import { DITHER_CODE, makeSolid, toGlsl } from './renderer.js';
import { CUBE, CUBE_CODE } from './shapes.js';
import { lerp, toLinear } from './shorthands.js';

/** @typedef {typeof PARTICLES.splash} ParticleKind */

/** @param {THREE.Scene} scene @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin */
export function createParticles(scene, origin) {
  const { most } = PARTICLES;
  const list = (/** @type {number} */ size) => new THREE.InstancedBufferAttribute(new Float32Array(most * size), size);
  const lists = { start: list(4), speed: list(4), look: list(4), tint: list(4) };
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(CUBE.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(CUBE.normals, 3));
  for (const [name, attribute] of Object.entries(lists)) geometry.setAttribute(name, attribute);
  geometry.instanceCount = most;
  const clock = { value: 0 };

  const material = makeSolid(new THREE.MeshLambertMaterial(), 'particle', {
    uniforms: { clock },
    vertex: {
      common: `${CUBE_CODE}
uniform float clock;
attribute vec4 start; // where it began, and when
attribute vec4 speed; // and how much it falls
attribute vec4 look; // size, how much it grows, seconds it lasts, lowest height it reaches
attribute vec4 tint;
flat varying vec3 vTint;
flat varying float vShow;`,
      beginnormal_vertex: `float age = clock - start.w;
float life = age / look.z;
// Air slows it down, all the more the lighter it is.
float slowed = tint.a > 0.0 ? (1.0 - exp(-age * tint.a)) / tint.a : age;
vec3 middle = start.xyz + speed.xyz * slowed - vec3(0.0, 0.5 * speed.w * age * age, 0.0);
bool isGone = age < 0.0 || life >= 1.0 || middle.y < look.w;
vec3 corner = position;
faceCube(cameraPosition - middle, corner, objectNormal);
objectNormal = vec3(0.0, 1.0, 0.0); // bits this small have no dark side`,
      begin_vertex: `transformed = middle + corner * (isGone ? 0.0 : look.x * (1.0 + look.y * life));
vTint = tint.rgb;
vShow = 1.0 - life * life;`,
    },
    fragment: { common: `${DITHER_CODE}\nflat varying vec3 vTint;\nflat varying float vShow;`, color_fragment: 'if (ditherAt() >= vShow) discard;\ndiffuseColor.rgb *= vTint;' },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // it is always around the player
  mesh.visible = false;
  scene.add(mesh);

  let next = 0; // the oldest one makes room for a new one
  let quietFrom = 0; // when the last one is gone
  lists.start.array.fill(-1e6);
  origin.register((shiftX, shiftZ) => {
    for (let i = 0; i < most; i++) lists.start.setXYZ(i, lists.start.getX(i) - shiftX, lists.start.getY(i), lists.start.getZ(i) - shiftZ);
    lists.start.needsUpdate = true;
  });

  /** Throws up some bits at a spot. @param {ParticleKind} kind @param {{ x: number, y: number, z: number }} spot @param {{ x: number, z: number }} push metres per second they are carried along with @param {number} count */
  function burst({ size, up, out, fall, grow, drag, seconds, colors, spread, sinks }, spot, push, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const away = Math.random() ** 0.5;
      const [outX, outZ] = [Math.cos(angle) * away, Math.sin(angle) * away];
      const lasts = lerp(seconds[0], seconds[1], Math.random());
      const color = toLinear(colors[Math.floor(Math.random() * colors.length)]);
      lists.start.setXYZW(next, spot.x + outX * spread, spot.y, spot.z + outZ * spread, clock.value);
      lists.speed.setXYZW(next, outX * out + push.x, lerp(up[0], up[1], Math.random()), outZ * out + push.z, fall);
      lists.look.setXYZW(next, lerp(size[0], size[1], Math.random() ** 2), grow, lasts, sinks ? spot.y - 0.03 : -1e6);
      lists.tint.setXYZW(next, color[0], color[1], color[2], drag);
      quietFrom = Math.max(quietFrom, clock.value + lasts);
      next = (next + 1) % most;
    }
    for (const attribute of Object.values(lists)) attribute.needsUpdate = true;
  }

  let walked = 0; // metres since the last bits
  return {
    /** Water that flies up where somebody falls into it. @param {{ x: number, y: number, z: number }} spot its surface @param {number} speed metres per second */
    plunge(spot, speed) {
      const count = Math.min(PLUNGE.most, Math.ceil(speed * PLUNGE.each));
      const { splash } = PARTICLES;
      burst({ ...splash, spread: 0.5, size: [0.025, 0.085], up: [1.5, 2.2 + speed * 0.55], out: 1.9, seconds: [0.6, 1.3] }, spot, { x: 0, z: 0 }, count);
    },
    burst,
    /** @param {ReturnType<typeof import('./player.js').createPlayer>} player @param {'water' | 'mud' | 'grass' | 'sand' | 'street' | null} ground what is underfoot
     * @param {number} seconds since the last frame */
    update(player, ground, seconds) {
      clock.value += seconds;
      mesh.visible = clock.value < quietFrom;
      const speed = player.physics ? Math.hypot(player.velocity.x, player.velocity.z) : player.pace;
      const kind = ground === 'water' ? PARTICLES.splash : ground === 'sand' ? PARTICLES.dust : null;
      const under = player.getUnder();
      if (!kind || !under || speed < kind.from) return;
      walked += speed * seconds;
      if (walked < kind.every) return;
      walked = 0;
      // Deep water only ripples: legs that are all under it throw up less.
      const strength = Math.min(1, speed / kind.full) * (ground === 'water' ? Math.max(0.35, 1 - under.depth * 0.6) : 1);
      const [aheadX, aheadZ] = [-Math.sin(player.yaw), -Math.cos(player.yaw)];
      const spot = { x: player.position.x + aheadX * kind.ahead, y: under.feet - under.above + Math.max(0, under.depth) + 0.02, z: player.position.z + aheadZ * kind.ahead };
      const carried = speed * kind.carried;
      burst(kind, spot, { x: aheadX * carried, z: aheadZ * carried }, Math.ceil(kind.count * strength));
    },
  };
}
