// Shapes: the few models that everything small is made of. They are worked out here instead of being stored.
// One cube serves for rocks, the sun and whatever comes later: each use only gives it a size, a turn and a colour.

// ============================================================================
// CUBE
// Of a cube you can see three sides at most, so this model has only three: 6 triangles instead of 12.
// The graphics card turns each side towards the camera (faceCube).
// ============================================================================

/** The sides that look along x, y and z, reaching from -1 to 1. */
export const CUBE = (() => {
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const normals = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const corner = [0, 0, 0];
      corner[axis] = 1;
      corner[(axis + 1) % 3] = u;
      corner[(axis + 2) % 3] = v;
      positions.push(...corner);
      normals.push(...[0, 1, 2].map((i) => Number(i === axis)));
    }
  }
  return { positions, normals };
})();

/** faceCube: turns a side half around if the camera is behind it. eye: the camera, seen from the middle of the cube and turned like it. */
export const CUBE_CODE = `void faceCube(vec3 eye, inout vec3 corner, inout vec3 side) {
  if (dot(eye, side) >= 0.0) return;
  corner *= 1.0 - 2.0 * (side + side.zxy); // half a turn around an axis in the side keeps its front in front
  side = -side;
}`;

// ============================================================================
// BLADE
// ============================================================================

/** A pointed strip that gets narrower towards its tip, standing on the ground. More parts give a rounder outline: 1 part is a single triangle,
 * and every further one adds two. @param {number} parts @param {number} width @param {number} height */
export function buildBlade(parts, width, height) {
  const widthAt = (/** @type {number} */ up) => (width / 2) * (1 - up ** 1.8);
  /** @type {number[]} */
  const positions = [];
  for (let part = 0; part < parts; part++) {
    const [low, high] = [part / parts, (part + 1) / parts];
    const [wide, narrow] = [widthAt(low), widthAt(high)];
    positions.push(-wide, low * height, 0, wide, low * height, 0, narrow, high * height, 0);
    if (narrow > 0) positions.push(-wide, low * height, 0, narrow, high * height, 0, -narrow, high * height, 0);
  }
  return { positions, normals: positions.map((_, i) => Number(i % 3 === 1)) }; // lit like the ground it stands on
}
