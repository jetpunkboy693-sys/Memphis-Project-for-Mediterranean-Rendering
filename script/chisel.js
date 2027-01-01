// Chisel: makes a smooth sculpture low-poly. It takes triangles away one by one, always where that changes the shape the least, until few enough are left.
// Flat parts end up as a few large facets, while noses, beards and the edges between two colours keep their corners. ("Quadric edge collapse".)

/** spots: 3 numbers per corner. triangles: 3 corners each. paints: one number per triangle; where two different ones meet, the edge is kept. weights: how much each triangle counts; faces more than backs. @typedef {{ spots: number[], triangles: number[], paints: number[], weights: number[] }} Shape */

const EDGE_OF_COLOR = 6; // how much more an edge between two colours counts than the shape itself
const STEEPEST = 0.15; // a triangle may not turn further than this (cosine) when a corner next to it moves

/** @param {Shape} shape @param {number} most triangles that may be left @returns {Omit<Shape, 'weights'>} */
export function chisel({ spots, triangles, paints, weights }, most) {
  const at = Float64Array.from(spots);
  const ring = Int32Array.from(triangles);
  const count = spots.length / 3;
  const isGone = new Uint8Array(paints.length);
  const versions = new Int32Array(count);
  /** The triangles around every corner. @type {Set<number>[]} */
  const around = Array.from({ length: count }, () => new Set());
  for (let i = 0; i < ring.length; i++) around[ring[i]].add((i / 3) | 0);

  // --- Every corner remembers the planes that it lies on, as one sum of 10 numbers. Moving away from them costs the square of the distance ---
  const planes = new Float64Array(count * 10);
  /** @param {number} corner @param {number} a @param {number} b @param {number} c @param {number} d @param {number} weight */
  const addPlane = (corner, a, b, c, d, weight) => {
    const own = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let i = 0; i < 10; i++) planes[corner * 10 + i] += own[i] * weight;
  };
  /** The way a triangle faces, as long as twice its area. @param {number} p @param {number} q @param {number} r */
  const facing = (p, q, r) => {
    const [ux, uy, uz] = [at[q * 3] - at[p * 3], at[q * 3 + 1] - at[p * 3 + 1], at[q * 3 + 2] - at[p * 3 + 2]];
    const [vx, vy, vz] = [at[r * 3] - at[p * 3], at[r * 3 + 1] - at[p * 3 + 1], at[r * 3 + 2] - at[p * 3 + 2]];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  for (let i = 0; i < paints.length; i++) {
    const own = [ring[i * 3], ring[i * 3 + 1], ring[i * 3 + 2]];
    const way = facing(own[0], own[1], own[2]);
    const size = Math.hypot(...way);
    if (size < 1e-12) continue;
    const [a, b, c] = way.map((value) => value / size);
    const d = -(a * at[own[0] * 3] + b * at[own[0] * 3 + 1] + c * at[own[0] * 3 + 2]);
    for (const corner of own) addPlane(corner, a, b, c, d, size * weights[i]);
    // Where another colour begins, a second plane stands upright on the edge.
    for (let n = 0; n < 3; n++) {
      const [p, q] = [own[n], own[(n + 1) % 3]];
      let isEdge = false;
      for (const other of around[p]) if (other !== i && around[q].has(other) && paints[other] !== paints[i]) isEdge = true;
      if (!isEdge) continue;
      const [ex, ey, ez] = [0, 1, 2].map((axis) => at[q * 3 + axis] - at[p * 3 + axis]);
      const [nx, ny, nz] = [ey * c - ez * b, ez * a - ex * c, ex * b - ey * a];
      const long = Math.hypot(nx, ny, nz) || 1;
      const off = -(nx * at[p * 3] + ny * at[p * 3 + 1] + nz * at[p * 3 + 2]) / long;
      for (const corner of [p, q]) addPlane(corner, nx / long, ny / long, nz / long, off, long * long * EDGE_OF_COLOR * weights[i]);
    }
  }

  // --- Which edge costs the least? A heap keeps them in order; what changed since then is skipped ---
  /** cost, two corners, their versions, and where they would meet @typedef {[number, number, number, number, number, number, number, number]} Move */
  /** @type {Move[]} */
  const heap = [];
  const push = (/** @type {Move} */ move) => {
    let i = heap.push(move) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= move[0]) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = move;
  };
  const pop = () => {
    const first = heap[0];
    const last = /** @type {Move} */ (heap.pop());
    if (!heap.length) return first;
    let i = 0;
    for (;;) {
      let next = i * 2 + 1;
      if (next >= heap.length) break;
      if (next + 1 < heap.length && heap[next + 1][0] < heap[next][0]) next++;
      if (heap[next][0] >= last[0]) break;
      heap[i] = heap[next];
      i = next;
    }
    heap[i] = last;
    return first;
  };
  const sum = new Float64Array(10);
  const costAt = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) =>
    sum[0] * x * x + 2 * sum[1] * x * y + 2 * sum[2] * x * z + 2 * sum[3] * x + sum[4] * y * y + 2 * sum[5] * y * z + 2 * sum[6] * y + sum[7] * z * z + 2 * sum[8] * z + sum[9];
  const consider = (/** @type {number} */ p, /** @type {number} */ q) => {
    for (let i = 0; i < 10; i++) sum[i] = planes[p * 10 + i] + planes[q * 10 + i];
    const [a, b] = [p, q].map((corner) => [at[corner * 3], at[corner * 3 + 1], at[corner * 3 + 2]]);
    const middle = a.map((value, i) => (value + b[i]) / 2);
    const choices = [a, b, middle];
    // The best spot of all is where the planes meet, if they do so nearby.
    const [m, n, o, r, s, t] = [sum[0], sum[1], sum[2], sum[4], sum[5], sum[7]];
    const whole = m * (r * t - s * s) - n * (n * t - s * o) + o * (n * s - r * o);
    if (Math.abs(whole) > 1e-14) {
      const [x, y, z] = [-sum[3], -sum[6], -sum[8]];
      const best = [(x * (r * t - s * s) - n * (y * t - s * z) + o * (y * s - r * z)) / whole, (m * (y * t - s * z) - x * (n * t - s * o) + o * (n * z - y * o)) / whole, (m * (r * z - y * s) - n * (n * z - y * o) + x * (n * s - r * o)) / whole];
      if (Math.hypot(...best.map((value, i) => value - middle[i])) < Math.hypot(...a.map((value, i) => value - b[i]))) choices.push(best);
    }
    let [least, spot] = [Infinity, middle];
    for (const choice of choices) {
      const cost = costAt(choice[0], choice[1], choice[2]);
      if (cost < least) [least, spot] = [cost, choice];
    }
    // Long edges last, so that flat parts are not cut into splinters.
    push([Math.max(0, least) + 1e-9 * Math.hypot(...a.map((value, i) => value - b[i])), p, q, versions[p], versions[q], spot[0], spot[1], spot[2]]);
  };
  const neighbours = (/** @type {number} */ corner) => {
    const found = new Set();
    for (const triangle of around[corner]) for (let n = 0; n < 3; n++) found.add(ring[triangle * 3 + n]);
    found.delete(corner);
    return found;
  };
  for (let corner = 0; corner < count; corner++) for (const other of neighbours(corner)) if (other > corner) consider(corner, other);

  // --- Take them away ---
  let left = paints.length;
  while (left > most && heap.length) {
    const [, p, q, versionP, versionQ, x, y, z] = pop();
    if (versions[p] !== versionP || versions[q] !== versionQ) continue;
    const near = neighbours(q);
    let shared = 0;
    for (const corner of neighbours(p)) if (near.has(corner)) shared++;
    if (shared > 2) continue; // that would pinch it
    let isBad = false;
    for (const [corner, other] of [[p, q], [q, p]]) for (const triangle of around[corner]) {
      const own = [0, 1, 2].map((n) => ring[triangle * 3 + n]);
      if (isBad || own.includes(other)) continue;
      const before = facing(own[0], own[1], own[2]);
      const kept = [at[corner * 3], at[corner * 3 + 1], at[corner * 3 + 2]];
      at.set([x, y, z], corner * 3);
      const after = facing(own[0], own[1], own[2]);
      at.set(kept, corner * 3);
      isBad = before[0] * after[0] + before[1] * after[1] + before[2] * after[2] < STEEPEST * Math.hypot(...before) * Math.hypot(...after);
    }
    if (isBad) continue;
    at.set([x, y, z], p * 3);
    for (let i = 0; i < 10; i++) planes[p * 10 + i] += planes[q * 10 + i];
    for (const triangle of around[q]) {
      if (around[p].has(triangle)) {
        isGone[triangle] = 1;
        left--;
        for (let n = 0; n < 3; n++) if (ring[triangle * 3 + n] !== q) around[ring[triangle * 3 + n]].delete(triangle);
        continue;
      }
      for (let n = 0; n < 3; n++) if (ring[triangle * 3 + n] === q) ring[triangle * 3 + n] = p;
      around[p].add(triangle);
    }
    around[q].clear();
    versions[p]++;
    versions[q] = -1;
    for (const other of neighbours(p)) consider(p, other);
  }
  const kept = paints.map((_, i) => i).filter((i) => !isGone[i]);
  return { spots: Array.from(at), triangles: kept.flatMap((i) => [ring[i * 3], ring[i * 3 + 1], ring[i * 3 + 2]]), paints: kept.map((i) => paints[i]) };
}
