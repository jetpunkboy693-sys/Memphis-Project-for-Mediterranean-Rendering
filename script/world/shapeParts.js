// Shape parts: draws the loaded parts of every shape and picks each one's detail level.
import { DETAIL_LEVELS } from '../config.js';
import { buildPartIndex, readPartHeight } from '../terrain/shapeMesh.js';
import { createLandMesh, freeLandMesh, setTriangles, shareTriangles } from './landMesh.js';
import { pickDetail } from './pickDetail.js';

/** centre and radius describe a ball around the part, from the chunk's middle.
 * @typedef {{ mesh: ReturnType<typeof createLandMesh>, strips: number, level: number, centre: number[], radius: number }} Part */

const getTriangles = shareTriangles(buildPartIndex);

/** @param {import('three').Material[]} materials one per detail level */
export function createShapeParts(materials) {
  /** @type {Set<Part>} */
  const parts = new Set();

  /** The spot as seen from the part's chunk, and its distance to the part's middle.
   * @param {Part} part @param {{ x: number, z: number }} spot local position */
  function seeFrom({ mesh, centre }, spot) {
    const chunk = /** @type {import('three').Object3D} */ (mesh.parent).position;
    const x = spot.x - chunk.x;
    const z = spot.z - chunk.z;
    return { x, z, distance: Math.hypot(x - centre[0], z - centre[2]) };
  }

  return {
    parts,

    /** @param {import('../terrain/shapeMesh.js').PartShape[]} shapes @param {import('three').Group} group */
    add: (shapes, group) => shapes.map(({ positions, normals, surface, strips, centre, radius }) => {
      const mesh = createLandMesh({ position: [positions, 3], normal: [normals, 3], surface: [surface, 3] }, centre, radius);
      const part = { mesh, strips, level: -1, centre, radius };
      parts.add(part);
      group.add(mesh);
      return part;
    }),

    /** @param {Part[]} old */
    remove(old) {
      for (const part of old) {
        freeLandMesh(part.mesh);
        parts.delete(part);
      }
    },

    /** @param {{ x: number, z: number }} player local position */
    updateDetail(player) {
      for (const part of parts) {
        part.level = pickDetail(Math.max(0, seeFrom(part, player).distance - part.radius), part.level);
        setTriangles(part.mesh, getTriangles(part.strips, DETAIL_LEVELS[part.level].stride), materials[part.level]);
      }
    },

    /** Height of a shape at a spot, or null when no shape is there. @param {{ x: number, z: number }} spot local position */
    getHeight(spot) {
      for (const part of parts) {
        const { x, z, distance } = seeFrom(part, spot);
        if (distance > part.radius) continue;
        const height = readPartHeight(part.mesh.geometry.attributes.position.array, getTriangles(part.strips, 1).array, x, z);
        if (height !== null) return height;
      }
      return null;
    },

    /** Makes three.js rebuild its wires. */
    refresh: () => parts.forEach(({ mesh }) => freeLandMesh(mesh)),
  };
}
