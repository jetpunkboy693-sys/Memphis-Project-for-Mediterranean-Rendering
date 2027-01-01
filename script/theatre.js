// Theatre: the film in the cellar of the National Museum. Horus and Seth circle each other, feint and step back for half a minute; then Seth sinks to his knees, and Horus nods.
// Both are puppets of ten parts from artifacts.bin. Their small world is drawn into a picture of its own, which the screen in the theatre shows (PATTERN.movie).
import * as THREE from 'three';
import { createPuppetMaterial, movieScreen } from './cityMaterial.js';
import { clamp, lerp, smooth } from './shorthands.js';

/** Numbers of the parts in artifacts.bin; a test compares them with the names there. */
export const PUPPET_PARTS = {
  horus: { torso: 3, head: 4, upperArm: 7, foreArm: 9, thigh: 11, shin: 13, weapon: 15 },
  seth: { torso: 5, head: 6, upperArm: 8, foreArm: 10, thigh: 12, shin: 14, weapon: 16 },
};
const [WIDE, HIGH] = [256, 70]; // dots of the picture, in the shape of the screen
const FIGHT = 30; // seconds
const LONG = 44; // and of the whole film, with its dark end
const DUSK = /** @type {const} */ ([0.16, 0.13, 0.3]); // the sky behind them
const SUN = 2.7;
/** When somebody lunges: seconds, and who. */
const LUNGES = [[4.5, 1], [8.5, -1], [12, 1], [15, 1], [18.5, -1], [22, -1], [25.5, 1], [28.5, 1]];

/** Angles in radians. Arms and legs hang down at 0, and below 0 they swing forward. out: how far an arm is held away from the body.
 * @typedef {{ hip: number, lean: number, twist: number, nod: number, armR: number, outR: number, elbowR: number, armL: number, outL: number, elbowL: number, legR: number, kneeR: number, legL: number, kneeL: number }} Pose */
/** @type {Pose} */
const GUARD = { hip: 0.84, lean: 0.14, twist: 0.25, nod: 0, armR: -0.75, outR: 0.3, elbowR: -1.25, armL: -0.5, outL: 0.35, elbowL: -1.2, legR: -0.38, kneeR: 0.55, legL: 0.25, kneeL: 0.45 };
/** @type {Pose} */
const RAISED = { ...GUARD, lean: 0.05, twist: 0.55, armR: -2.5, elbowR: -0.7, armL: -1.1, legR: 0.1 };
/** @type {Pose} */
const STRIKE = { ...GUARD, hip: 0.76, lean: 0.42, twist: -0.5, armR: -1.15, outR: 0.05, elbowR: -0.25, legR: -0.95, kneeR: 0.95, legL: 0.65, kneeL: 0.25 };
/** @type {Pose} */
const PARRY = { ...GUARD, hip: 0.8, lean: -0.2, twist: 0.1, armR: -1.75, outR: 0.5, elbowR: -0.95, armL: -0.2, legR: -0.15, legL: 0.5, kneeL: 0.7 };
/** @type {Pose} */
const KNEEL = { hip: 0.5, lean: 0.35, twist: 0, nod: 0.65, armR: -0.25, outR: 0.12, elbowR: -0.35, armL: -0.25, outL: 0.12, elbowL: -0.35, legR: 0.05, kneeR: 1.5, legL: 0.05, kneeL: 1.5 };
/** @type {Pose} */
const STAND = { hip: 0.93, lean: 0, twist: 0, nod: 0, armR: -0.1, outR: 0.14, elbowR: -0.2, armL: -0.08, outL: 0.14, elbowL: -0.25, legR: -0.04, kneeR: 0.03, legL: 0.04, kneeL: 0.03 };

/** Between two poses. @param {Pose} a @param {Pose} b @param {number} t @returns {Pose} */
const mix = (a, b, t) => /** @type {Pose} */ (Object.fromEntries(Object.entries(a).map(([name, value]) => [name, lerp(value, b[/** @type {keyof Pose} */ (name)], t)])));
/** Rises and falls again around a moment. @param {number} t @param {number} from @param {number} top @param {number} to */
const swell = (t, from, top, to) => (t < from || t > to ? 0 : smooth(t < top ? (t - from) / (top - from) : (to - t) / (to - top)));

/** What one of them does at a moment. side: 1 = Horus, -1 = Seth. @param {number} time @param {number} side @returns {Pose} */
export function poseAt(time, side) {
  const step = Math.sin(time * 4.6 + side);
  /** They never stand still: small steps, and weapons that look for a gap. @type {Pose} */
  let pose = { ...GUARD, legR: GUARD.legR + step * 0.16, legL: GUARD.legL - step * 0.16, kneeR: GUARD.kneeR + Math.max(0, -step) * 0.3, kneeL: GUARD.kneeL + Math.max(0, step) * 0.3, hip: GUARD.hip + Math.abs(step) * 0.02, armR: GUARD.armR + Math.sin(time * 1.9 + side * 2) * 0.16, twist: GUARD.twist + Math.sin(time * 1.3 - side) * 0.12 };
  for (const [at, who] of LUNGES) {
    if (who === side) {
      pose = mix(pose, RAISED, swell(time, at - 1, at - 0.35, at + 0.05));
      pose = mix(pose, STRIKE, swell(time, at - 0.2, at + 0.15, at + 1));
    } else pose = mix(pose, PARRY, swell(time, at - 0.5, at + 0.1, at + 1.1));
  }
  if (time < FIGHT) return pose;
  const end = time - FIGHT;
  if (side < 0) { // he staggers, and sinks down
    const sways = mix(pose, { ...STAND, lean: 0.25, nod: 0.3, kneeR: 0.5, legR: -0.25, hip: 0.86 }, smooth(clamp(end / 0.9, 0, 1)));
    return mix(sways, KNEEL, smooth(clamp((end - 0.9) / 1.5, 0, 1)));
  }
  const calm = mix(pose, STAND, smooth(clamp((end - 0.6) / 1.8, 0, 1)));
  return { ...calm, nod: calm.nod + swell(end, 4.2, 4.9, 5.9) * 0.55 };
}

/** The line from Seth to Horus turns slowly, until the fight is over. @param {number} during seconds of the fight */
const lineAt = (during) => during * 0.3 + Math.sin(during * 0.5) * 0.35;

/** Where both stand: they circle around each other, and whoever lunges comes nearer. @param {number} time @param {number} side @returns {{ x: number, z: number, yaw: number }} */
function placeOf(time, side) {
  const during = Math.min(time, FIGHT);
  const turn = lineAt(during);
  let away = 1.05 + Math.sin(during * 0.8) * 0.12;
  for (const [at, who] of LUNGES) away += (who === side ? -0.34 : 0.26) * swell(time, at - 0.3, at + 0.15, at + 1.2);
  away += smooth(clamp((time - FIGHT) / 2, 0, 1)) * 0.25;
  return { x: Math.cos(turn) * away * side, z: Math.sin(turn) * away * side, yaw: Math.atan2(-Math.cos(turn) * side, -Math.sin(turn) * side) };
}

/** Cameras: from which second on, where it stands (angle to the line between the two: 1.57 sees both from the side; distance, height), and how high it looks. */
const SHOTS = [[0, 1.5, 7.5, 1.9, 1.1], [6.5, 1.1, 4.2, 1.3, 1.1], [11, 2, 4.8, 0.5, 1.2], [17, 0.75, 4.4, 2.2, 1], [21, 1.6, 5, 0.9, 1.1], [26, 2.3, 4.4, 1.2, 1.1], [30.3, 1.5, 4.6, 1, 0.95], [34, 2.25, 3.9, 1.2, 1.05], [37.4, 1.4, 6.8, 2.2, 1]];

/** @param {import('./artifacts.js').Artifacts} artifacts @param {THREE.WebGLRenderer} renderer */
export function createTheatre(artifacts, renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(...DUSK);
  scene.fog = new THREE.Fog(new THREE.Color(...DUSK), 10, 42);
  const camera = new THREE.PerspectiveCamera(30, WIDE / HIGH, 0.1, 80);
  const target = new THREE.WebGLRenderTarget(WIDE, HIGH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  movieScreen.value = target.texture;
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.78, 0.5), SUN);
  sun.position.set(-4, 5, 3);
  const sky = new THREE.HemisphereLight(new THREE.Color(0.9, 0.6, 0.45), new THREE.Color(0.5, 0.3, 0.16), 1.5);
  scene.add(sun, sky);

  // --- The set: sand, two pyramids, broken columns, and a low sun ---
  const paint = (/** @type {number} */ red, /** @type {number} */ green, /** @type {number} */ blue) => new THREE.MeshLambertMaterial({ color: new THREE.Color(red, green, blue) });
  /** @param {THREE.BufferGeometry} shape @param {THREE.Material} material @param {number} x @param {number} y @param {number} z */
  const put = (shape, material, x, y, z) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };
  const ground = put( // many small squares, because fog is measured at their corners
    new THREE.PlaneGeometry(120, 120, 48, 48), paint(0.34, 0.2, 0.09), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  const stone = paint(0.4, 0.25, 0.14);
  for (const [x, z, size] of [[-16, -22, 9], [-3, -30, 12], [22, 15, 10], [5, 27, 8], [-25, 10, 9]]) put(new THREE.CylinderGeometry(0, size, size * 1.05, 4), stone, x, size * 0.5, z).rotation.y = x;
  for (let i = 0; i < 9; i++) put(new THREE.CylinderGeometry(0.34, 0.4, 2 + (i * 7 % 4), 8), stone, Math.cos(i * 0.7) * 6.4, 1, Math.sin(i * 0.7) * 6.4);
  put(new THREE.CircleGeometry(3, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.72, 0.32), fog: false }), -14, 5, -36);

  // --- The puppets. Every part hangs on the one before it ---
  const material = createPuppetMaterial(artifacts.palette);
  /** @type {{ holder: THREE.Group, number: number, isReady: boolean }[]} */
  const parts = [];
  /** @param {THREE.Object3D} parent @param {number} number @param {number} x @param {number} y @param {number} [z] */
  const hang = (parent, number, x, y, z = 0) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.order = 'YXZ';
    parent.add(holder);
    parts.push({ holder, number, isReady: false });
    return holder;
  };
  const puppets = [PUPPET_PARTS.horus, PUPPET_PARTS.seth].map((own, i) => {
    const torso = hang(scene, own.torso, 0, 0.9);
    const head = hang(torso, own.head, 0, 0.76, 0.01);
    const arms = [-1, 1].map((side) => {
      const upper = hang(torso, own.upperArm, side * 0.245, 0.5);
      return { side, upper, fore: hang(upper, own.foreArm, 0, -0.29) };
    });
    const weapon = hang(arms[0].fore, own.weapon, 0, -0.3, 0.02);
    weapon.rotation.x = i ? 1.35 : 1.15; // it points forward out of the fist
    const legs = [-1, 1].map((side) => {
      const thigh = hang(scene, own.thigh, 0, 0);
      return { side, thigh, shin: hang(thigh, own.shin, 0, -0.42, 0.01) };
    });
    return { side: i ? -1 : 1, torso, head, arms, legs };
  });

  let time = 0;
  let isRunning = false;
  const hip = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  /** Moves everything to one moment of the film. */
  function act() {
    for (const { side, torso, head, arms, legs } of puppets) {
      const pose = poseAt(time, side);
      const { x, z, yaw } = placeOf(time, side);
      torso.position.set(x, pose.hip, z);
      torso.rotation.set(pose.lean, yaw + pose.twist * 0.6, 0);
      head.rotation.set(pose.nod - pose.lean * 0.7, -pose.twist * 0.6, 0);
      for (const { side: hand, upper, fore } of arms) {
        const isRight = hand < 0;
        upper.rotation.set(isRight ? pose.armR : pose.armL, 0, hand * (isRight ? pose.outR : pose.outL));
        fore.rotation.set(isRight ? pose.elbowR : pose.elbowL, 0, 0);
      }
      for (const { side: foot, thigh, shin } of legs) {
        hip.set(foot * 0.1, pose.hip, 0).applyAxisAngle(UP, yaw);
        thigh.position.set(x + hip.x, pose.hip, z + hip.z);
        thigh.rotation.set(foot < 0 ? pose.legR : pose.legL, yaw, 0);
        shin.rotation.set(foot < 0 ? pose.kneeR : pose.kneeL, 0, 0);
      }
    }
    const shot = SHOTS.findLast(([from]) => time >= from) ?? SHOTS[0];
    const turn = lineAt(Math.min(time, FIGHT)) + shot[1] + (time - shot[0]) * 0.03;
    camera.position.set(Math.cos(turn) * shot[2], shot[3], Math.sin(turn) * shot[2]);
    camera.lookAt(0, shot[4], 0);
    const light = smooth(clamp(time / 1.5, 0, 1)) * (1 - smooth(clamp((time - 38.5) / 2.5, 0, 1)));
    sun.intensity = SUN * light;
    sky.intensity = 1.5 * light;
    const back = /** @type {THREE.Color} */ (scene.background).setRGB(DUSK[0] * light, DUSK[1] * light, DUSK[2] * light);
    scene.fog?.color.copy(back);
  }

  return {
    isRunning: () => isRunning,
    /** Starts the film from its beginning. */
    start() {
      time = 0;
      isRunning = true;
    },
    stop() {
      isRunning = false;
    },
    /** Draws the next picture, if anybody is there to see it. @param {number} seconds since the last frame @param {boolean} isWatched */
    update(seconds, isWatched) {
      if (!isWatched) {
        isRunning = false;
        return;
      }
      for (const part of parts) {
        if (part.isReady) continue;
        const found = artifacts.find(part.number, 1);
        if (!found) break; // they are sculpted one after another
        part.holder.add(new THREE.Mesh(found.geometry, material));
        part.isReady = true;
      }
      if (!parts.every(({ isReady }) => isReady)) return;
      if (!isRunning) this.start();
      time = (time + seconds) % LONG;
      act();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    },
    /** For tests and the debug panel: jumps to a moment. @param {number} to */
    seek(to) {
      time = to;
    },
  };
}
