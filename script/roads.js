// Roads: joins the streets of a city into one network, whether they are straight or winding, and works out everything that follows from their lines.
// - Streets that cross or touch are cut there, and the pieces (edges) meet in nodes. Some crossings become roundabouts: a round street that the others lead into.
// - Every spot belongs to the nearest street. So where two streets meet, their sidewalks end along the line halfway between them, and corners fit at any angle.
// - paveStreets turns the network into triangles. Lights, planters and houses ask the same network how far away a street is.
// No three.js here: the background worker uses it too. All places are in the city's own metres.
import { CITY } from './config.js';
import { clamp, lerp } from './shorthands.js';

/** @typedef {{ x: number, z: number }} Spot */
/** One end of an edge at a node. isStart: the edge begins here. clear: metres from the node at which the crossing ends, and lines and lights begin. @typedef {{ edge: Edge, isStart: boolean, clear: number }} Arm */
/** @typedef {{ x: number, z: number, arms: Arm[] }} Node */
/** A piece of street between two nodes. lengths: metres from its start to each point. isBend: it was drawn by hand, not made from a grid. isBare: no houses stand along it. street: pieces with the same one are one street, and share a name. bays: where cars can park; side: 1 = on its right, -1 = on its left; from, to: metres from its start. island: the middle of the roundabout that it runs around.
 * @typedef {{ points: Spot[], lengths: number[], length: number, from: Node, to: Node, isBend: boolean, isBare: boolean, street: string, island: Spot | null, bays: { side: number, from: number, to: number }[] }} Edge */
/** @typedef {{ points: Spot[], isBend: boolean, isBare?: boolean, street?: string }} Line */

const MERGE = 2; // metres; nodes closer together than this are one
const SNAP = 14; // metres; the end of a winding street joins another street this near

const apart = (/** @type {Spot} */ a, /** @type {Spot} */ b) => Math.hypot(a.x - b.x, a.z - b.z);
const between = (/** @type {Spot} */ a, /** @type {Spot} */ b, /** @type {number} */ t) => ({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) });

// ============================================================================
// LINES
// ============================================================================

/** Points along a line of quadratic Bezier curves. It runs from its first handle to its last one. @param {Spot[]} handles @param {number} step metres between points, about */
export function bendLine(handles, step) {
  /** @type {Spot[]} */
  const points = [handles[0]];
  const middle = (/** @type {number} */ i) => between(handles[i], handles[i + 1], 0.5);
  for (let i = 1; i < handles.length - 1; i++) {
    const [from, to] = [i === 1 ? handles[0] : middle(i - 1), i === handles.length - 2 ? handles[i + 1] : middle(i)];
    const count = Math.max(2, Math.ceil((apart(from, handles[i]) + apart(handles[i], to)) / step));
    for (let n = 1; n <= count; n++) {
      const t = n / count;
      points.push(between(between(from, handles[i], t), between(handles[i], to, t), t));
    }
  }
  if (handles.length === 2) points.push(handles[1]);
  return points;
}

/** The nearest spot on a line. @param {Spot[]} points @param {Spot} spot */
export function findNearest(points, spot) {
  let best = { away: Infinity, along: 0, x: 0, z: 0 };
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = apart(a, b);
    const t = length ? clamp(((spot.x - a.x) * (b.x - a.x) + (spot.z - a.z) * (b.z - a.z)) / length ** 2, 0, 1) : 0;
    const near = between(a, b, t);
    const away = apart(near, spot);
    if (away < best.away) best = { away, along: walked + length * t, ...near };
    walked += length;
  }
  return best;
}

/** Where two lines cross. @param {Spot[]} one @param {Spot[]} other @returns {Spot[]} */
function findCrossings(one, other) {
  const found = [];
  for (let i = 1; i < one.length; i++) for (let n = 1; n < other.length; n++) {
    const [a, b, c, d] = [one[i - 1], one[i], other[n - 1], other[n]];
    const [ux, uz, vx, vz] = [b.x - a.x, b.z - a.z, d.x - c.x, d.z - c.z];
    const turned = ux * vz - uz * vx;
    if (Math.abs(turned) < 1e-9) continue;
    const t = ((c.x - a.x) * vz - (c.z - a.z) * vx) / turned;
    const s = ((c.x - a.x) * uz - (c.z - a.z) * ux) / turned;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) found.push(between(a, b, t));
  }
  return found;
}

/** Metres from the start to each point. @param {Spot[]} points */
function measure(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + apart(points[i - 1], points[i]));
  return lengths;
}

/** The part of a line between two lengths. @param {Spot[]} points @param {number} from @param {number} to */
function cutLine(points, from, to) {
  const lengths = measure(points);
  const at = (/** @type {number} */ along) => {
    const i = clamp(lengths.findIndex((length) => length >= along - 1e-9), 1, points.length - 1);
    return between(points[i - 1], points[i], clamp((along - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1]), 0, 1));
  };
  return [at(from), ...points.filter((_, i) => lengths[i] > from + 0.3 && lengths[i] < to - 0.3), at(to)];
}

/** A spot on an edge. x, z: on its middle line, or `side` metres to the right of it. turn: for something that looks away from the street on its right side.
 * @param {Edge} edge @param {number} along metres from its start @param {number} [side] */
export function spotOnEdge({ points, lengths }, along, side = 0) {
  let i = 1;
  while (i < points.length - 1 && lengths[i] < along) i++;
  const [a, b] = [points[i - 1], points[i]];
  const length = Math.max(1e-9, lengths[i] - lengths[i - 1]);
  const t = (along - lengths[i - 1]) / length;
  // Around a corner of the line the direction changes smoothly.
  const way = (/** @type {number} */ n) => {
    const [p, q] = [points[Math.max(0, n - 1)], points[Math.min(points.length - 1, n + 1)]];
    const far = Math.max(1e-9, apart(p, q));
    return { x: (q.x - p.x) / far, z: (q.z - p.z) / far };
  };
  const mixed = between(way(i - 1), way(i), clamp(t, 0, 1));
  const size = Math.max(1e-9, Math.hypot(mixed.x, mixed.z));
  const [wayX, wayZ] = [mixed.x / size, mixed.z / size];
  return { x: lerp(a.x, b.x, t) - wayZ * side, z: lerp(a.z, b.z, t) + wayX * side, wayX, wayZ };
}

// ============================================================================
// NETWORK
// ============================================================================

/** Joins lines into a network. @param {Line[]} lines straight ones already end where they meet @param {number} half half the width of a street @param {number} walk width of a sidewalk
 * @param {() => number} random chooses the roundabouts */
export function joinRoads(lines, half, walk, random) {
  // --- Loose ends of winding streets reach the nearest street ---
  for (const line of lines) {
    if (!line.isBend) continue;
    for (const isStart of [true, false]) {
      const end = isStart ? line.points[0] : line.points[line.points.length - 1];
      let best = { away: SNAP, x: 0, z: 0 };
      for (const other of lines) {
        if (other === line) continue;
        const near = findNearest(other.points, end);
        const corner = other.isBend ? null : [other.points[0], other.points[other.points.length - 1]].find((spot) => apart(spot, near) < SNAP); // a crossing of the grid
        if (near.away < best.away) best = { away: near.away, x: corner?.x ?? near.x, z: corner?.z ?? near.z };
      }
      if (best.away >= SNAP) continue;
      const kept = line.points.filter((spot) => apart(spot, best) > 6);
      line.points = isStart ? [best, ...kept] : [...kept, best];
    }
  }

  // --- Cut them where they meet ---
  /** @type {Node[]} */
  const nodes = [];
  /** @type {Edge[]} */
  const edges = [];
  const nodeAt = (/** @type {Spot} */ spot) => {
    let node = nodes.find((other) => apart(other, spot) < MERGE);
    if (!node) nodes.push((node = { x: spot.x, z: spot.z, arms: [] }));
    return node;
  };
  /** @param {Spot[]} points @param {Line | Edge} of what it is a piece of @param {Spot | null} island */
  const addEdge = (points, { isBend, isBare = false, street = '' }, island = null) => {
    const [from, to] = [nodeAt(points[0]), nodeAt(points[points.length - 1])];
    const ends = [{ x: from.x, z: from.z }, ...points.slice(1, -1), { x: to.x, z: to.z }];
    const lengths = measure(ends);
    const edge = { points: ends, lengths, length: lengths[lengths.length - 1], from, to, isBend, isBare, street, island, bays: [] };
    if (from === to && edge.length < 20) return;
    from.arms.push({ edge, isStart: true, clear: 0 });
    to.arms.push({ edge, isStart: false, clear: 0 });
    edges.push(edge);
  };
  lines.forEach((line, number) => {
    const total = measure(line.points).at(-1) ?? 0;
    /** @type {number[]} */
    const cuts = [0, total];
    lines.forEach((other, n) => {
      if (n === number || (!line.isBend && !other.isBend)) return;
      const spots = findCrossings(line.points, other.points);
      for (const end of [other.points[0], other.points[other.points.length - 1]]) if (findNearest(line.points, end).away < 0.5) spots.push(end);
      cuts.push(...spots.map((spot) => findNearest(line.points, spot).along));
    });
    cuts.sort((a, b) => a - b);
    const apartEnough = cuts.filter((cut, i) => i === 0 || (cut - cuts[i - 1] > MERGE && (cut === total || total - cut > MERGE)));
    if (apartEnough[apartEnough.length - 1] !== total) apartEnough[apartEnough.length - 1] = total;
    for (let i = 1; i < apartEnough.length; i++) addEdge(cutLine(line.points, apartEnough[i - 1], apartEnough[i]), line);
  });

  // --- Roundabouts ---
  /** @type {Spot[]} */
  const islands = [];
  const { radius, chance } = CITY.roundabout;
  for (const node of [...nodes]) {
    const isLucky = random() < chance; // always asked, so that one crossing does not change the luck of the others
    if (!isLucky || node.arms.length < 3 || islands.some((other) => apart(other, node) < 90) || node.arms.some(({ edge }) => edge.isBare || edge.length < 36 || edge.from === edge.to)) continue;
    const middle = { x: node.x, z: node.z };
    islands.push(middle);
    nodes.splice(nodes.indexOf(node), 1);
    // The streets end at the ring, and the ring runs from one to the next.
    const ends = node.arms.map(({ edge, isStart }) => {
      edges.splice(edges.indexOf(edge), 1);
      const other = isStart ? edge.to : edge.from;
      other.arms = other.arms.filter((arm) => arm.edge !== edge);
      let along = 0;
      while (along < edge.length && apart(spotOnEdge(edge, isStart ? along : edge.length - along), middle) < radius) along += 0.05;
      const points = isStart ? cutLine(edge.points, along, edge.length) : cutLine(edge.points, 0, edge.length - along);
      const meet = isStart ? points[0] : points[points.length - 1];
      return { edge, points, angle: Math.atan2(meet.z - middle.z, meet.x - middle.x) };
    }).sort((a, b) => a.angle - b.angle);
    ends.forEach(({ edge, points }) => addEdge(points, edge));
    ends.forEach(({ angle }, i) => {
      const next = ends[(i + 1) % ends.length].angle + (i === ends.length - 1 ? Math.PI * 2 : 0);
      const count = Math.max(2, Math.ceil((next - angle) / 0.36));
      addEdge(Array.from({ length: count + 1 }, (_, n) => {
        const turn = lerp(angle, next, n / count);
        return { x: middle.x + Math.cos(turn) * radius, z: middle.z + Math.sin(turn) * radius };
      }), { points: [], isBend: false }, middle);
    });
  }

  // --- How far away is a street? Its pieces are kept by square, so that only the ones nearby are measured ---
  const reach = half + walk + CITY.winding.ground + 4;
  const SQUARE = 16;
  /** @type {Map<string, { a: Spot, b: Spot, edge: Edge }[]>} */
  const squares = new Map();
  for (const edge of edges) for (let i = 1; i < edge.points.length; i++) {
    const [a, b] = [edge.points[i - 1], edge.points[i]];
    const [x0, x1] = [Math.min(a.x, b.x) - reach, Math.max(a.x, b.x) + reach].map((x) => Math.floor(x / SQUARE));
    const [z0, z1] = [Math.min(a.z, b.z) - reach, Math.max(a.z, b.z) + reach].map((z) => Math.floor(z / SQUARE));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const list = squares.get(`${x},${z}`);
      if (list) list.push({ a, b, edge });
      else squares.set(`${x},${z}`, [{ a, b, edge }]);
    }
  }
  /** Metres to the middle line of the nearest street, and that street. Infinity when none is within `reach`. @param {number} x @param {number} z @param {Edge | null} [except] not this one @param {boolean} [onlyBends] only winding ones */
  function findRoad(x, z, except = null, onlyBends = false) {
    let [closest, nearest] = [reach ** 2, /** @type {Edge | null} */ (null)];
    for (const { a, b, edge } of squares.get(`${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`) ?? []) {
      if (edge === except || (onlyBends && !edge.isBend)) continue;
      const [ux, uz, offX, offZ] = [b.x - a.x, b.z - a.z, x - a.x, z - a.z];
      const t = clamp((offX * ux + offZ * uz) / (ux * ux + uz * uz || 1), 0, 1);
      const away = (offX - ux * t) ** 2 + (offZ - uz * t) ** 2;
      if (away < closest) [closest, nearest] = [away, edge];
    }
    return { away: nearest ? Math.sqrt(closest) : Infinity, edge: nearest };
  }

  // --- Where does each crossing end? Where both sides of a street are clear of the other ones ---
  for (const node of nodes) for (const arm of node.arms) {
    if (node.arms.length < 3) continue;
    const { edge, isStart } = arm;
    arm.clear = half;
    while (arm.clear < Math.min(18, edge.length / 2)) {
      const sides = [-half, 0, half].map((side) => spotOnEdge(edge, isStart ? arm.clear : edge.length - arm.clear, side));
      if (sides.every(({ x, z }) => findRoad(x, z, edge).away > half + CITY.signals.back)) break;
      arm.clear += 0.5;
    }
  }
  return { nodes, edges, islands, half, walk, reach, findRoad };
}
/** @typedef {ReturnType<typeof joinRoads>} Network */

/** How much of both ends of an edge belongs to crossings. @param {Edge} edge */
export const clearEnds = (edge) => [edge.from.arms.find((arm) => arm.edge === edge && arm.isStart)?.clear ?? 0, edge.to.arms.find((arm) => arm.edge === edge && !arm.isStart)?.clear ?? 0];

// ============================================================================
// PAVING
// ============================================================================

/** What a triangle of the streets shows; see cityMaterial.js. */
export const PAVING = { asphalt: 0, sidewalk: 1, kerb: 2, ground: 3, parking: 4 };
const NUMBERS = 8; // x, y, z, kind, metres along the street, metres to the right of its middle (on sidewalks and in parking bays: from the kerb; on green ground: from the sidewalk), and metres past the crossing at its start and at its end (in parking bays: past the ends of the bay)

/** One corner: its NUMBERS, and how much nearer its own street is than any other one. @typedef {{ numbers: number[], own: number }} Corner */

/** All streets, sidewalks, kerbs and green ground of a city as triangles. @param {Network} network @param {(x: number, z: number) => number} depthOfGround metres that a spot lies inside the green ground beside winding streets and in the blocks of a grid; below 0 is outside
 * @param {{ x0: number, x1: number, z0: number, z1: number }} area that could have green ground @param {(x: number, z: number) => number} [awayFromPits] metres to the nearest basin of a building, which cuts a hole into the green ground */
export function paveStreets({ nodes, edges, half, walk, findRoad }, depthOfGround, area, awayFromPits = () => 99) {
  /** @type {number[]} */
  const out = [];
  /** Keeps the part of a shape that its own street is nearest to, and cuts it into triangles. @param {Corner[]} corners */
  const addClipped = (corners) => {
    /** @type {number[][]} */
    const kept = [];
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % corners.length];
      if (corner.own >= 0) kept.push(corner.numbers);
      if (corner.own >= 0 !== next.own >= 0) {
        const t = corner.own / (corner.own - next.own);
        kept.push(corner.numbers.map((value, n) => (n === 3 ? value : lerp(value, next.numbers[n], t))));
      }
    });
    for (let i = 2; i < kept.length; i++) out.push(...kept[0], ...kept[i - 1], ...kept[i]);
  };
  const { kerb } = CITY;
  const FOOT = -0.45; // the outer side of a sidewalk reaches down into the land

  for (const edge of edges) {
    const [clearStart, clearEnd] = clearEnds(edge);
    // Only real crossings have stripes and lines, and only if there is room for both ends.
    const hasRoom = !edge.island && edge.length - clearStart - clearEnd > CITY.crosswalk.stop * 2 + 3;
    const [markStart, markEnd] = [edge.from, edge.to].map((node) => hasRoom && node.arms.length > 2);
    // Short steps near crossings, where there is something to cut; straight streets need none in between.
    /** @type {number[]} */
    const stops = [];
    for (let i = 1; i < edge.points.length; i++) {
      const [from, to] = [edge.lengths[i - 1], edge.lengths[i]];
      let at = from;
      while (at < to - 0.01) {
        stops.push(at);
        const near = Math.min(at, edge.length - at);
        at = Math.min(to, near < 16 ? at + 2 : Math.max(at + 2, Math.min(to, edge.length - 16)));
      }
    }
    stops.push(edge.length, ...edge.bays.flatMap(({ from, to }) => [from, to]));
    stops.sort((a, b) => a - b);
    const innerSide = edge.island ? Math.sign((edge.island.x - edge.points[0].x) * -spotOnEdge(edge, 0).wayZ + (edge.island.z - edge.points[0].z) * spotOnEdge(edge, 0).wayX) : 0;
    /** @param {number} along @param {number} side @param {number} y @param {number} kind @param {number} [inset] metres that the kerb lies further back @returns {Corner} */
    const corner = (along, side, y, kind, inset = 0) => {
      const { x, z } = spotOnEdge(edge, along, side);
      const limit = findRoad(x, z, edge).away;
      return { numbers: [x, y, z, kind, along, kind === PAVING.sidewalk || kind === PAVING.parking ? Math.sign(side) * (Math.abs(side) - half - inset) : side, edge.island ? -9 : markStart ? along - clearStart : 99, edge.island ? -9 : markEnd ? edge.length - clearEnd - along : 99], own: Math.min(limit, 99) - Math.abs(side) + 0.04 }; // a few centimetres of overlap, so that no gap shows
    };
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1], stops[i]];
      if (b - a < 0.01) continue;
      const strip = (/** @type {number} */ left, /** @type {number} */ right, /** @type {number} */ y, /** @type {number} */ kind, inset = 0) => addClipped([corner(a, left, y, kind, inset), corner(a, right, y, kind, inset), corner(b, right, y, kind, inset), corner(b, left, y, kind, inset)]);
      strip(-half, 0, 0, PAVING.asphalt);
      strip(0, half, 0, PAVING.asphalt);
      for (const side of [-1, 1]) {
        if (side === innerSide) continue; // the island has its own kerb
        const [near, far] = [side * half, side * (half + walk)];
        const bay = edge.bays.find((own) => own.side === side && a > own.from - 0.005 && b < own.to + 0.005);
        const inset = bay ? CITY.parking.deep : 0;
        const edgeOf = side * (half + inset); // where the kerb runs
        const between = side * (half + (walk + inset) / 2);
        for (const [from, to] of [[edgeOf, between], [between, far]]) strip(Math.min(from, to), Math.max(from, to), kerb, PAVING.sidewalk, inset);
        if (bay) {
          const own = (/** @type {number} */ along, /** @type {number} */ at) => {
            const found = corner(along, at, 0, PAVING.parking);
            [found.numbers[6], found.numbers[7]] = [along - bay.from, bay.to - along];
            return found;
          };
          const [left, right] = [Math.min(near, edgeOf), Math.max(near, edgeOf)];
          addClipped([own(a, left), own(a, right), own(b, right), own(b, left)]);
          // The kerb at both ends of the bay.
          for (const [end, facing] of [[bay.from, 1], [bay.to, -1]]) {
            if (Math.abs((facing > 0 ? a : b) - end) > 0.01) continue;
            const corners = [corner(end, left, 0, PAVING.kerb), corner(end, right, 0, PAVING.kerb), corner(end, right, kerb, PAVING.kerb), corner(end, left, kerb, PAVING.kerb)];
            addClipped(facing > 0 ? corners.reverse() : corners);
          }
        }
        // The front of the kerb, and the outer side of the sidewalk.
        const upright = (/** @type {number} */ at, /** @type {number} */ low, /** @type {number} */ high, /** @type {number} */ facing) => {
          const corners = [corner(a, at, low, PAVING.kerb), corner(b, at, low, PAVING.kerb), corner(b, at, high, PAVING.kerb), corner(a, at, high, PAVING.kerb)];
          addClipped(facing > 0 ? corners : corners.reverse());
        };
        upright(edgeOf, 0, kerb, -side);
        upright(far, FOOT, kerb, side);
      }
    }
  }

  // --- Round ends and outer corners: wherever there is a gap of more than half a turn between two streets ---
  for (const node of nodes) {
    const ways = node.arms.map(({ edge, isStart }) => {
      const { wayX, wayZ } = spotOnEdge(edge, isStart ? 0 : edge.length);
      return Math.atan2(isStart ? wayZ : -wayZ, isStart ? wayX : -wayX);
    }).sort((a, b) => a - b);
    ways.forEach((way, i) => {
      const gap = (i === ways.length - 1 ? ways[0] + Math.PI * 2 : ways[i + 1]) - way;
      if (gap < Math.PI + 0.02) return;
      const [from, to] = [way + Math.PI / 2, way + gap - Math.PI / 2];
      const count = Math.max(1, Math.ceil((to - from) / 0.35));
      const at = (/** @type {number} */ n, /** @type {number} */ radius, /** @type {number} */ y, /** @type {number} */ kind) => {
        const turn = lerp(from, to, n / count);
        const [x, z] = [node.x + Math.cos(turn) * radius, node.z + Math.sin(turn) * radius];
        return { numbers: [x, y, z, kind, turn * 5, kind === PAVING.sidewalk ? radius - half : radius, -9, -9], own: 1 };
      };
      for (let n = 0; n < count; n++) {
        addClipped([at(n, 0, 0, PAVING.asphalt), at(n + 1, half, 0, PAVING.asphalt), at(n, half, 0, PAVING.asphalt)]);
        addClipped([at(n, half, kerb, PAVING.sidewalk), at(n + 1, half, kerb, PAVING.sidewalk), at(n + 1, half + walk, kerb, PAVING.sidewalk), at(n, half + walk, kerb, PAVING.sidewalk)]);
        addClipped([at(n, half, 0, PAVING.kerb), at(n, half, kerb, PAVING.kerb), at(n + 1, half, kerb, PAVING.kerb), at(n + 1, half, 0, PAVING.kerb)].reverse());
        addClipped([at(n, half + walk, FOOT, PAVING.kerb), at(n + 1, half + walk, FOOT, PAVING.kerb), at(n + 1, half + walk, kerb, PAVING.kerb), at(n, half + walk, kerb, PAVING.kerb)].reverse());
      }
    });
  }

  // --- Green ground beside winding streets. It slopes down to the land at its edge ---
  const GRID = 4;
  for (let z = Math.floor(area.z0 / GRID) * GRID; z < area.z1; z += GRID) for (let x = Math.floor(area.x0 / GRID) * GRID; x < area.x1; x += GRID) {
    const spots = [[x, z], [x, z + GRID], [x + GRID, z + GRID], [x + GRID, z]].map(([atX, atZ]) => ({ x: atX, z: atZ, depth: depthOfGround(atX, atZ) }));
    if (spots.every(({ depth }) => depth <= 0)) continue;
    const corners = spots.map(({ x: atX, z: atZ, depth }) => {
      const { away } = findRoad(atX, atZ);
      return { numbers: [atX, greenHeight(depth), atZ, PAVING.ground, atX, Math.min(away, 99) - half - walk, -9, -9], own: Math.min(Math.min(away, 99) - (half + walk - 0.4), awayFromPits(atX, atZ) - 1.5) };
    });
    addClipped(corners);
  }
  return new Float32Array(out);
}
export const PAVING_NUMBERS = NUMBERS;

/** Height of the green ground beside winding streets. @param {number} depth metres inside it */
export const greenHeight = (depth) => lerp(-0.4, CITY.kerb - 0.02, clamp(depth / 3.5, 0, 1));
