// Shape parts: draws the loaded parts of every shape and picks each one's detail level.
import * as THREE from 'three';
import { DETAIL_LEVELS } from '../config.js';
import { buildPartIndex, readPartHeight } from '../terrain/shapeMesh.js';
import { pickDetail } from './pickDetail.js';

/** @typedef {{ mesh: THREE.Mesh<THREE.BufferGeometry>, strips: number, level: number }} Part */

/** @param {THREE.Material[]} materials one per detail level */
export function createShapeParts(materials) {
  /** @type {Set<Part>} */
  const parts = new Set();
  /** Triangle lists, shared by every part with the same strips and detail. @type {Map<string, THREE.BufferAttribute>} */
  const triangleLists = new Map();

  /** @param {number} strips @param {number} stride */
  function getTriangles(strips, stride) {
    const key = `${strips}:${stride}`;
    let list = triangleLists.get(key);
    if (!list) triangleLists.set(key, (list = new THREE.BufferAttribute(buildPartIndex(strips, stride), 1)));
    return list;
  }

  /** Frees graphics memory, but not the shared triangle list. @param {Part} part */
  function freeGeometry({ mesh }) {
    mesh.geometry.setIndex(null);
    mesh.geometry.dispose();
  }

  return {
    parts,

    /** @param {import('../terrain/shapeMesh.js').PartShape[]} shapes @param {THREE.Group} group @returns {Part[]} */
    add: (shapes, group) => shapes.map(({ positions, normals, surface, strips, centre, radius }) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geometry.setAttribute('surface', new THREE.BufferAttribute(surface, 3));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...centre), radius);
      const part = { mesh: new THREE.Mesh(geometry), strips, level: -1 };
      group.add(part.mesh);
      parts.add(part);
      return part;
    }),

    /** @param {Part[]} old */
    remove(old) {
      for (const part of old) {
        freeGeometry(part);
        parts.delete(part);
      }
    },

    /** @param {{ x: number, z: number }} player local position */
    updateDetail(player) {
      for (const part of parts) {
        const { center, radius } = /** @type {THREE.Sphere} */ (part.mesh.geometry.boundingSphere);
        const { x, z } = /** @type {THREE.Group} */ (part.mesh.parent).position;
        const distance = Math.max(0, Math.hypot(x + center.x - player.x, z + center.z - player.z) - radius);
        const level = pickDetail(distance, part.level);
        if (level === part.level && part.mesh.geometry.index) continue;
        part.level = level;
        if (/** @type {any} */ (materials[level]).wireframe) freeGeometry(part); // three.js would keep the old wires
        part.mesh.geometry.setIndex(getTriangles(part.strips, DETAIL_LEVELS[level].stride));
        part.mesh.material = materials[level];
      }
    },

    /** Height of a shape at a spot, or null when no shape is there. @param {number} x @param {number} z local position */
    getHeight(x, z) {
      for (const { mesh, strips } of parts) {
        const { center, radius } = /** @type {THREE.Sphere} */ (mesh.geometry.boundingSphere);
        const chunk = /** @type {THREE.Group} */ (mesh.parent).position;
        const chunkSpotX = x - chunk.x;
        const chunkSpotZ = z - chunk.z;
        if (Math.hypot(chunkSpotX - center.x, chunkSpotZ - center.z) > radius) continue;
        const triangles = getTriangles(strips, 1).array; // full detail
        const height = readPartHeight(mesh.geometry.attributes.position.array, triangles, chunkSpotX, chunkSpotZ);
        if (height !== null) return height;
      }
      return null;
    },

    /** Makes three.js rebuild its wires. */
    refresh: () => parts.forEach(freeGeometry),
  };
}
