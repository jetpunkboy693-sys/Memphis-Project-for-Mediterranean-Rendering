// Artifacts: draws the sculptures of artifacts.bin. Each is turned into triangles in the background when somebody gets near, in one of four levels: its smallest triangles are always about as big as a pixel of the game.
// All copies of one sculpture are drawn together.
import * as THREE from 'three';
import { openArtifacts } from './artifactDecompresser.js';
import { createArtifactMaterial } from './cityMaterial.js';

/** One copy. x, y, z: its foot, in the metres of whatever it stands in. yaw: how it is turned. @typedef {{ number: number, x: number, y: number, z: number, size: number, yaw: number }} Model */
/** @typedef {import('./sculptor.js').Sculpture} Sculpture */

const LEVELS = 4;
const PIXEL = 0.0056; // metres that one pixel of the game covers, for every metre of distance
const MOST = 70; // sculptures that are kept; then those that were not seen for the longest time go

/** @param {Uint8Array} file @param {(number: number, level: number, done: (sculpture: Sculpture) => void) => void} ask lets the background worker sculpt */
export function createArtifacts(file, ask) {
  const { palette, artifacts } = openArtifacts(file);
  const material = createArtifactMaterial(palette);
  /** The finest detail of each, in metres. */
  const cells = artifacts.map(({ clays }) => Math.min(...clays.map(({ cell }) => cell)));
  /** @type {Map<string, { geometry: THREE.BufferGeometry, seen: number }>} */
  const ready = new Map();
  /** @type {Set<string>} */
  const wanted = new Set();
  let isBusy = false;
  let clock = 0;

  /** The best that there is of a sculpture now. Asks for the right one if it is missing. @param {number} number @param {number} level */
  function find(number, level) {
    const key = `${number}:${level}`;
    const own = ready.get(key);
    if (own) {
      own.seen = clock;
      return { key, geometry: own.geometry };
    }
    if (!isBusy && !wanted.has(key)) {
      isBusy = true;
      wanted.add(key);
      ask(number, level, ({ positions, normals, paints }) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
        geometry.setAttribute('paint', new THREE.BufferAttribute(paints, 4));
        ready.set(key, { geometry, seen: clock });
        wanted.delete(key);
        isBusy = false;
        if (ready.size <= MOST) return;
        const [oldest] = [...ready].sort((a, b) => a[1].seen - b[1].seen)[0];
        ready.get(oldest)?.geometry.dispose();
        ready.delete(oldest);
      });
    }
    for (const other of [level + 1, level + 2, level + 3, level - 1, level - 2, level - 3]) {
      const found = ready.get(`${number}:${other}`);
      if (found) {
        found.seen = clock;
        return { key: `${number}:${other}`, geometry: found.geometry };
      }
    }
    return null;
  }

  /** The level for a distance. @param {number} number @param {number} size @param {number} distance */
  const levelFor = (number, size, distance) => Math.max(artifacts[number].facets ? 1 : 0, // a low-poly one has no finer level
     Math.min(LEVELS - 1, Math.floor(Math.log2(Math.max(0.01, (distance * PIXEL) / (cells[number] * size))) + 0.4)));

  return {
    artifacts, palette, find, levelFor,
    /** Something that stands in the metres of its parent and shows copies. */
    createField() {
      const group = new THREE.Group();
      /** @type {Map<string, { mesh: THREE.Mesh, place: THREE.InstancedBufferAttribute, spin: THREE.InstancedBufferAttribute }>} */
      const meshes = new Map();
      return {
        group,
        /** @param {{ model: Model, distance: number }[]} shown */
        fill(shown) {
          clock++;
          /** @type {Map<string, { geometry: THREE.BufferGeometry, models: Model[] }>} */
          const lists = new Map();
          for (const { model, distance } of [...shown].sort((a, b) => a.distance - b.distance)) {
            const found = find(model.number, levelFor(model.number, model.size, distance));
            if (!found) continue;
            const list = lists.get(found.key);
            if (list) list.models.push(model);
            else lists.set(found.key, { geometry: found.geometry, models: [model] });
          }
          for (const [key, { mesh }] of meshes) if (!lists.has(key)) {
            group.remove(mesh);
            mesh.geometry.dispose();
            meshes.delete(key);
          }
          for (const [key, { geometry, models }] of lists) {
            let own = meshes.get(key);
            if (!own || own.place.count < models.length) {
              if (own) {
                group.remove(own.mesh);
                own.mesh.geometry.dispose();
              }
              const shape = new THREE.InstancedBufferGeometry();
              for (const name of ['position', 'normal', 'paint']) shape.setAttribute(name, geometry.getAttribute(name));
              const [place, spin] = [0, 1].map(() => new THREE.InstancedBufferAttribute(new Float32Array((models.length + 2) * 4), 4));
              shape.setAttribute('place', place);
              shape.setAttribute('spin', spin);
              const mesh = new THREE.Mesh(shape, material);
              mesh.frustumCulled = false;
              mesh.renderOrder = -3;
              group.add(mesh);
              meshes.set(key, (own = { mesh, place, spin }));
            }
            models.forEach(({ x, y, z, size, yaw }, i) => {
              own.place.setXYZW(i, x, y, z, size);
              own.spin.setXYZW(i, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
            });
            own.place.needsUpdate = own.spin.needsUpdate = true;
            /** @type {THREE.InstancedBufferGeometry} */ (own.mesh.geometry).instanceCount = models.length;
          }
        },
        free() {
          for (const { mesh } of meshes.values()) mesh.geometry.dispose();
          meshes.clear();
          group.clear();
        },
      };
    },
    /** How many sculptures are ready, for tests and the debug panel. */
    countReady: () => ready.size,
  };
}
/** @typedef {ReturnType<typeof createArtifacts>} Artifacts */
