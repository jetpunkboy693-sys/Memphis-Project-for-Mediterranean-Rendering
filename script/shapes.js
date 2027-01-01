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
// TAPER
// A box without a bottom: four sides and a lid. Each side is its own, because of a pyramid you can see all four from above.
// ============================================================================

/** Corners from -1 to 1, as for the cube. */
export const TAPER = (() => {
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const normals = [];
  for (const [axis, way] of [[0, 1], [0, -1], [2, 1], [2, -1], [1, 1]]) {
    for (const [u, v] of way > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[1, -1], [-1, -1], [1, 1], [1, 1], [-1, -1], [-1, 1]]) {
      const corner = [0, 0, 0];
      corner[axis] = way;
      corner[(axis + 1) % 3] = u;
      corner[(axis + 2) % 3] = v;
      positions.push(...corner);
      normals.push(...[0, 1, 2].map((i) => (i === axis ? way : 0)));
    }
  }
  return { positions, normals };
})();

// ============================================================================
// ROUND SHAPE
// 8 sides and 4 bands, from the foot to the top, and a lid. How wide it is at each height comes from a profile (PROFILES in blocks.js), which the
// graphics card looks up. So pots, columns, cushions and lamps are all this one shape.
// ============================================================================

/** position: cosine, number of the ring from 0 to 4, sine. normal: the middle of the side it belongs to, as cosine and sine, and which ring is below it; 5 = it is the lid. */
export const ROUND = (() => {
  const [sides, bands] = [8, 4];
  /** @type {number[]} */
  const positions = [];
  /** @type {number[]} */
  const normals = [];
  const turnOf = (/** @type {number} */ side) => ((side + 0.5) / sides) * Math.PI * 2;
  for (let side = 0; side < sides; side++) {
    const [a, b, middle] = [turnOf(side), turnOf(side + 1), turnOf(side + 0.5)];
    const add = (/** @type {number} */ turn, /** @type {number} */ ring, /** @type {number} */ band) => {
      positions.push(Math.cos(turn), ring, Math.sin(turn));
      normals.push(Math.cos(middle), band, Math.sin(middle));
    };
    for (let band = 0; band < bands; band++) for (const [turn, ring] of [[a, band], [b, band + 1], [b, band], [a, band], [a, band + 1], [b, band + 1]]) add(turn, ring, band);
    if (side < sides - 2) for (const corner of [0, side + 2, side + 1]) add(turnOf(corner), bands, 5);
  }
  return { positions, normals };
})();

// ============================================================================
// BLOSSOM
// A flat square with up to 6 triangles around it as petals. The graphics card spreads out as many as a flower has, and bends them up a little.
// Each triangle is there twice, once for each side, because a flower can be seen from below too.
// ============================================================================

/** position: across the petal from -1 to 1, outwards from 0 to 1, and the number of the petal; -1 = the square in the middle, which has its corners in the first two. */
export const BLOSSOM = (() => {
  /** @type {number[]} */
  const positions = [];
  const add = (/** @type {number[][]} */ corners) => positions.push(...corners.flat(), ...[...corners].reverse().flat());
  for (let petal = 0; petal < 6; petal++) add([[-1, 0, petal], [1, 0, petal], [0, 1, petal]]);
  add([[-1, -1, -1], [-1, 1, -1], [1, 1, -1]]);
  add([[-1, -1, -1], [1, 1, -1], [1, -1, -1]]);
  return { positions, normals: positions.map((_, i) => Number(i % 3 === 1)) };
})();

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
