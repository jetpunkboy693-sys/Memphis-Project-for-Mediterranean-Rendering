// Sculptures: statues, the Sphinx and coffins, made the way a stonecutter would: a row of parallel faces, each a bit bigger, smaller or further over than the one before, with flat stone between them.
// So a head is one outline of a headcloth, inset again and again towards the front until the face comes out of it. Nothing but those outlines and insets is stored (landmarks.bin); the triangles are worked out here.
// All copies of one sculpture are drawn together.
import * as THREE from 'three';
import { createSculptureMaterial, SCULPTURE_FINE } from './cityMaterial.js';

/** One row of faces. axis: 0 = they stand one behind the other along x, 1 = y, 2 = z. faces: where each is on that axis, its middle and half its size the other two ways, and how many metres its rim is inset.
 * isPair: there is another one at -x. isFine: left out from further away. @typedef {{ outline: number, axis: number, color: number, pattern: number, extra: number, isPair: boolean, isFine: boolean, faces: number[][] }} Row */
/** solids: boxes that people bump into and that throw its shadow. @typedef {{ rows: Row[], solids: number[][] }} Sculpture */
/** One copy. x, y, z: its foot. yaw: how it is turned. @typedef {{ number: number, x: number, y: number, z: number, size: number, yaw: number, level: number }} Model */

/** Outlines, from -1 to 1 both ways, counter-clockwise. Those seen from the side look to +1. The order is the number in landmarks.bin: only ever add to the end. */
export const OUTLINES = {
  box: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
  bevel: [[-0.6, -1], [0.6, -1], [1, -0.6], [1, 0.6], [0.6, 1], [-0.6, 1], [-1, 0.6], [-1, -0.6]],
  round: [[-0.38, -0.92], [0.38, -0.92], [0.92, -0.38], [0.92, 0.38], [0.38, 0.92], [-0.38, 0.92], [-0.92, 0.38], [-0.92, -0.38]],
  /** A face from the front: a broad forehead, cheeks, and a chin. */
  face: [[-0.34, -1], [0.34, -1], [0.78, -0.56], [1, 0.1], [0.94, 0.72], [0.6, 1], [-0.6, 1], [-0.94, 0.72], [-1, 0.1], [-0.78, -0.56]],
  /** The royal headcloth from the front: round above, wide wings beside the jaw. */
  nemes: [[-0.72, -1], [0.72, -1], [1, -0.78], [0.86, -0.2], [0.68, 0.38], [0.5, 0.78], [0.22, 1], [-0.22, 1], [-0.5, 0.78], [-0.68, 0.38], [-0.86, -0.2], [-1, -0.78]],
  /** A lying lion from the side, without its legs and head. */
  lion: [[-1, -1], [0.94, -1], [1, -0.3], [0.86, 0.5], [0.66, 1], [0.34, 0.86], [0.05, 0.42], [-0.45, 0.36], [-0.72, 0.5], [-0.92, 0.3], [-1, -0.2]],
  /** Its hind leg, folded. */
  haunch: [[-0.96, -1], [1, -1], [0.92, -0.5], [0.42, -0.1], [0.3, 0.5], [-0.1, 0.95], [-0.56, 1], [-0.9, 0.5], [-1, -0.2]],
  /** A tip at the front, for noses and beaks. */
  wedge: [[-1, -1], [1, -1], [0.3, 1], [-0.3, 1]],
  /** A falcon from the side: tail, breast, and shoulders. */
  bird: [[-1, -1], [-0.55, -0.9], [0.3, -0.8], [0.9, -0.1], [1, 0.45], [0.72, 1], [0.1, 1], [-0.35, 0.5], [-0.66, -0.3]],
  /** A spread wing from the front. */
  wing: [[-1, 0.5], [-0.6, -0.1], [0, -0.7], [0.5, -1], [1, -0.9], [1, 1], [0.2, 1], [-0.7, 0.9]],
  /** A dog's head from the side. */
  jackal: [[-1, -0.7], [-0.3, -1], [0.2, -0.5], [1, -0.55], [1, -0.15], [0.25, 0.4], [-0.1, 1], [-0.8, 0.7]],
  /** A coffin in the shape of somebody, from the front: feet, hips, shoulders and head. */
  coffin: [[-0.42, -1], [0.42, -1], [0.5, -0.86], [0.66, -0.3], [1, 0.3], [0.98, 0.46], [0.6, 0.6], [0.58, 0.86], [0.3, 1], [-0.3, 1], [-0.58, 0.86], [-0.6, 0.6], [-0.98, 0.46], [-1, 0.3], [-0.66, -0.3], [-0.5, -0.86]],
  // --- For figures with as few faces as on the PS1 ---
  /** A face: cheeks, temples and a narrow chin. */
  plainFace: [[-0.42, -1], [0.42, -1], [1, 0.05], [0.9, 1], [-0.9, 1], [-1, 0.05]],
  plainNemes: [[-0.9, -1], [0.9, -1], [0.66, 0.5], [0.3, 1], [-0.3, 1], [-0.66, 0.5]],
  /** A lying lion from the side: belly, chest, shoulders, back and rump. */
  plainLion: [[-1, -1], [1, -1], [0.72, 1], [0.2, 0.42], [-0.72, 0.46], [-1, -0.1]],
  plainHaunch: [[-1, -1], [1, -1], [0.3, 0.55], [-0.45, 1], [-1, 0.1]],
  ridge: [[-1, -1], [1, -1], [0, 1]],
};
export const OUTLINE_NAMES = /** @type {(keyof typeof OUTLINES)[]} */ (Object.keys(OUTLINES));
const SHAPES = Object.values(OUTLINES);

/** Moves the corners of an outline inwards, so that every edge lies `by` metres further in. @param {number[][]} corners @param {number} by */
function inset(corners, by) {
  if (!by) return corners;
  const count = corners.length;
  const ways = corners.map(([x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % count];
    const length = Math.hypot(nextX - x, nextY - y) || 1;
    return [-(nextY - y) / length, (nextX - x) / length]; // to the left, which is inside
  });
  return corners.map(([x, y], i) => {
    const [a, b] = [ways[(i + count - 1) % count], ways[i]];
    const share = by / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * share, y + (a[1] + b[1]) * share];
  });
}

/** The triangles of a sculpture, each with its own flat side. @param {Sculpture} sculpture @param {boolean} isFar without its finest parts */
export function buildSculpture({ rows }, isFar = false) {
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const normals = [];
  /** @type {number[]} */
  const paints = [];
  for (const { outline, axis, color, pattern, extra, isPair, isFine, faces } of rows) {
    if (isFar && isFine) continue;
    const rings = faces.map(([at, u, v, halfU, halfV, by = 0]) => inset(SHAPES[outline].map(([x, y]) => [x * halfU, y * halfV]), by).map(([x, y]) => (axis === 2 ? [u + x, v + y, at] : axis === 1 ? [u + x, at, v + y] : [at, v + y, u + x])));
    const lid = THREE.ShapeUtils.triangulateShape(SHAPES[outline].map(([x, y]) => new THREE.Vector2(x, y)), []);
    for (const side of isPair ? [1, -1] : [1]) {
      const isTurned = (axis !== 2) !== (side < 0);
      const add = (/** @type {number[][]} */ corners) => {
        const [a, b, c] = (isTurned ? [corners[0], corners[2], corners[1]] : corners).map(([x, y, z]) => [x * side, y, z]);
        const [p, q] = [b.map((value, i) => value - a[i]), c.map((value, i) => value - a[i])];
        const way = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
        const length = Math.hypot(...way);
        if (length < 1e-7) return;
        for (const corner of [a, b, c]) {
          positions.push(...corner);
          normals.push(...way.map((value) => value / length));
          paints.push(color, pattern, extra * 100, Number(isFine));
        }
      };
      for (let n = 0; n + 1 < rings.length; n++) rings[n].forEach((corner, i) => {
        const next = (i + 1) % rings[n].length;
        add([corner, rings[n][next], rings[n + 1][next]]);
        add([corner, rings[n + 1][next], rings[n + 1][i]]);
      });
      for (const [a, b, c] of lid) {
        const [first, last] = [rings[0], rings[rings.length - 1]];
        add([first[a], first[c], first[b]]);
        add([last[a], last[b], last[c]]);
      }
    }
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), paints: Float32Array.from(paints) };
}

const ROUGH = 5; // rows of faces that are left from far away
/** A sculpture a few pixels high: a box for each of its biggest parts. @param {Sculpture} sculpture @returns {Sculpture} */
export function roughen({ rows, solids }) {
  const parts = rows.filter(({ isFine }) => !isFine).map((row) => {
    const at = row.faces.map(([value]) => value);
    const ends = [1, 2].map((i) => [Math.min(...row.faces.map((face) => face[i] - face[i + 2])), Math.max(...row.faces.map((face) => face[i] + face[i + 2]))]);
    const [[u0, u1], [v0, v1]] = ends;
    // A little slimmer than the biggest of its faces, because most are smaller.
    const half = [(u1 - u0) * 0.44, (v1 - v0) * 0.46];
    const faces = [Math.min(...at), Math.max(...at)].map((value) => [value, (u0 + u1) / 2, (v0 + v1) / 2, ...half, 0]);
    return { size: (faces[1][0] - faces[0][0]) * half[0] * half[1] * (row.isPair ? 2 : 1), row: { ...row, outline: OUTLINE_NAMES.indexOf('box'), faces: at[0] > at[at.length - 1] ? faces.reverse() : faces } };
  });
  return { rows: parts.sort((a, b) => b.size - a.size).slice(0, ROUGH).map(({ row }) => row), solids };
}

/** @param {{ palette: number[][], sculptures: Sculpture[] }} file */
export function createSculptures({ palette, sculptures }) {
  const material = createSculptureMaterial(palette);
  /** @type {Map<string, THREE.BufferGeometry>} */
  const ready = new Map();
  const find = (/** @type {number} */ number, /** @type {number} */ level) => {
    const key = `${number}:${level}`;
    let geometry = ready.get(key);
    if (geometry) return geometry;
    const { positions, normals, paints } = buildSculpture(level > 1 ? roughen(sculptures[number]) : sculptures[number], level > 0);
    geometry = new THREE.BufferGeometry();
    for (const [name, values, size] of /** @type {const} */ ([['position', positions, 3], ['normal', normals, 3], ['paint', paints, 4]])) geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
    ready.set(key, geometry);
    return geometry;
  };
  return {
    /** 1 = without the finest parts, which the graphics card has dithered away by then. 2 = a few boxes. @param {number} number @param {number} size @param {number} distance */
    levelFor: (number, size, distance) => Number(distance > SCULPTURE_FINE[0] + size * SCULPTURE_FINE[1] + 4) + Number(distance > 30 + size * 95),
    /** Something that stands in the metres of its parent and shows copies. */
    createField() {
      const group = new THREE.Group();
      /** @type {Map<string, { mesh: THREE.Mesh, place: THREE.InstancedBufferAttribute, spin: THREE.InstancedBufferAttribute }>} */
      const meshes = new Map();
      return {
        group,
        /** @param {Model[]} shown */
        fill(shown) {
          /** @type {Map<string, Model[]>} */
          const lists = new Map();
          for (const model of shown) {
            const key = `${model.number}:${model.level}`;
            const list = lists.get(key);
            if (list) list.push(model);
            else lists.set(key, [model]);
          }
          for (const [key, { mesh }] of meshes) mesh.visible = lists.has(key);
          for (const [key, models] of lists) {
            let own = meshes.get(key);
            if (!own || own.place.count < models.length) {
              if (own) {
                group.remove(own.mesh);
                own.mesh.geometry.dispose();
              }
              const shape = new THREE.InstancedBufferGeometry();
              const geometry = find(models[0].number, models[0].level);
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
  };
}
