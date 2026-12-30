// Land mesh: graphics-memory helpers shared by ground tiles and shape parts.
import * as THREE from 'three';

/**
 * @param {Record<string, [Float32Array, number]>} attributes name -> [numbers, how many per vertex]
 * @param {number[]} centre @param {number} radius a ball around it all; three.js skips it when outside the view
 */
export function createLandMesh(attributes, centre, radius) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, [numbers, size]] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(numbers, size));
  }
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...centre), radius);
  return new THREE.Mesh(geometry);
}

/** Frees graphics memory, but not the triangle list that other meshes share. @param {THREE.Mesh} mesh */
export function freeLandMesh({ geometry }) {
  geometry.setIndex(null);
  geometry.dispose();
}

/** Gives a mesh its triangles and material. @param {THREE.Mesh} mesh @param {THREE.BufferAttribute} list @param {THREE.Material} material */
export function setTriangles(mesh, list, material) {
  if (mesh.geometry.index === list) return;
  if (/** @type {any} */ (material).wireframe) freeLandMesh(mesh); // three.js would keep drawing the old wires
  mesh.geometry.setIndex(list);
  mesh.material = material;
}

/**
 * Builds each triangle list once, then shares it.
 * @template {any[]} Args @param {(...args: Args) => Uint16Array} build
 */
export function shareTriangles(build) {
  /** @type {Map<string, THREE.BufferAttribute>} */
  const lists = new Map();
  return (/** @type {Args} */ ...args) => {
    const key = args.join(':');
    let list = lists.get(key);
    if (!list) lists.set(key, (list = new THREE.BufferAttribute(build(...args), 1)));
    return list;
  };
}
