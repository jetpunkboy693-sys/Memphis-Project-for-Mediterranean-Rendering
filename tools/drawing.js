// Drawing: reads and writes the maps that say where biomes and plants are. They are SVG pictures, so they can be edited in Inkscape.
// One unit is one metre, x is east, y is south, and (0, 0) is Memphis. Every layer holds the shapes of one kind and carries its name.
// Shapes are made of quadratic Bezier curves: each one bends towards a handle and joins the next halfway between two handles.
// So the list of handles is all there is to store.

/** @typedef {{ x: number, z: number }} Spot */
/** One line. Closed ones have an area. points: the handles of its curves. @typedef {{ points: Spot[], closed: boolean }} Ring */
/** Rings of one shape: a ring inside another one is a hole. width: of an open line, in metres. @typedef {{ layer: string, rings: Ring[], width: number }} Drawn */

const middle = (/** @type {Spot} */ a, /** @type {Spot} */ b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });

// ============================================================================
// READING
// ============================================================================

const SPACING = 120; // metres between the handles of a line that was drawn by hand, unless readDrawing is told otherwise
const SAMPLES = 12; // pieces that a hand-drawn curve is cut into

/** Applies the transform of a layer or shape. Inkscape writes these when things are moved as a whole. @param {string} [text] @returns {(spot: Spot) => Spot} */
function readTransform(text) {
  if (!text) return (spot) => spot;
  const steps = [...text.matchAll(/(\w+)\(([^)]*)\)/g)].map(([, name, list]) => {
    const [a, b = 0, c = 0, d = 0, e = 0, f = 0] = list.split(/[\s,]+/).map(Number);
    if (name === 'translate') return (/** @type {Spot} */ { x, z }) => ({ x: x + a, z: z + b });
    if (name === 'scale') return (/** @type {Spot} */ { x, z }) => ({ x: x * a, z: z * (b || a) });
    if (name === 'matrix') return (/** @type {Spot} */ { x, z }) => ({ x: a * x + c * z + e, z: b * x + d * z + f });
    throw new Error(`Drawing: cannot read the transform ${name}. In Inkscape: Path > Object to Path, then Extensions > Apply Transform`);
  });
  return (spot) => steps.reduceRight((moved, step) => step(moved), spot);
}

/** Cuts a path into rings. @param {string} text the d attribute @param {(spot: Spot) => Spot} place @param {number} spacing @returns {Ring[]} */
function readPath(text, place, spacing) {
  const tokens = text.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  /** @type {{ curves: Spot[][], start: Spot, closed: boolean }[]} */
  const lines = [];
  let at = 0;
  let command = '';
  let here = { x: 0, z: 0 };
  let handle = here; // the last one, for S and T
  const line = () => lines[lines.length - 1];
  const number = () => Number(tokens[at++]);
  while (at < tokens.length) {
    if (/[a-z]/i.test(tokens[at])) command = tokens[at++];
    const kind = command.toUpperCase();
    const base = command === kind ? { x: 0, z: 0 } : here;
    const spot = () => ({ x: base.x + number(), z: base.z + number() });
    if (kind === 'Z') {
      line().closed = true;
      here = handle = line().start;
      continue;
    }
    if (kind === 'M') {
      here = handle = spot();
      lines.push({ curves: [], start: here, closed: false });
      command = command === 'M' ? 'L' : 'l'; // more numbers after it are lines
      continue;
    }
    const mirrored = { x: 2 * here.x - handle.x, z: 2 * here.z - handle.z };
    /** @type {Spot[]} */
    let curve;
    if (kind === 'L') curve = [here, spot()];
    else if (kind === 'H') curve = [here, { x: base.x + number(), z: here.z }];
    else if (kind === 'V') curve = [here, { x: here.x, z: base.z + number() }];
    else if (kind === 'Q') curve = [here, spot(), spot()];
    else if (kind === 'T') curve = [here, mirrored, spot()];
    else if (kind === 'C') curve = [here, spot(), spot(), spot()];
    else if (kind === 'S') curve = [here, mirrored, spot(), spot()];
    else throw new Error(`Drawing: a path has the command ${command}, which is not known here. Turn arcs into curves first (Path > Object to Path)`);
    here = curve[curve.length - 1];
    handle = curve.length > 2 ? curve[curve.length - 2] : here;
    line().curves.push(curve);
  }
  return lines.filter(({ curves }) => curves.length).map(({ curves, closed, start }) => {
    const end = curves[curves.length - 1].at(-1) ?? start;
    if (closed && Math.hypot(end.x - start.x, end.z - start.z) > 1) curves.push([end, start]);
    return { points: toHandles(curves.map((curve) => curve.map(place)), closed, spacing), closed };
  });
}

/** The handles of a line. A line that this file wrote gives back its own; any other one is measured out and drawn again. @param {Spot[][]} curves @param {boolean} closed @param {number} spacing */
function toHandles(curves, closed, spacing) {
  const joins = curves.length - Number(!closed);
  const isOurs = curves.length > 1 && curves.every((curve) => curve.length === 3) && curves.slice(0, joins).every((curve, i) => {
    const next = curves[(i + 1) % curves.length];
    const between = middle(curve[1], next[1]);
    return Math.hypot(between.x - curve[2].x, between.z - curve[2].z) < 1.5;
  });
  if (isOurs) return curves.map((curve) => curve[1]);

  const spots = [curves[0][0]];
  for (const curve of curves) {
    const count = curve.length === 2 ? 1 : SAMPLES;
    for (let i = 1; i <= count; i++) {
      let row = curve;
      while (row.length > 1) row = row.slice(1).map((spot, n) => ({ x: row[n].x + ((spot.x - row[n].x) * i) / count, z: row[n].z + ((spot.z - row[n].z) * i) / count }));
      spots.push(row[0]);
    }
  }
  const even = spaceEvenly(spots, spacing, closed);
  // Handles lie a bit outside the line they bend, so that the curve passes where it was drawn.
  return even.map((spot, i) => {
    if (!closed && (i === 0 || i === even.length - 1)) return spot;
    const [before, after] = [even[(i + even.length - 1) % even.length], even[(i + 1) % even.length]];
    return { x: spot.x + (2 * spot.x - before.x - after.x) / 6, z: spot.z + (2 * spot.z - before.z - after.z) / 6 };
  });
}

/** Spots at even distances along a line. @param {Spot[]} spots a closed one ends where it starts @param {number} spacing @param {boolean} closed */
export function spaceEvenly(spots, spacing, closed) {
  const lengths = spots.slice(1).map((spot, i) => Math.hypot(spot.x - spots[i].x, spot.z - spots[i].z));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const steps = Math.max(closed ? 4 : 1, Math.round(total / spacing));
  const out = [spots[0]];
  let walked = 0;
  lengths.forEach((length, i) => {
    while (out.length <= steps && walked + length >= (out.length * total) / steps - 1e-6) {
      const t = length ? ((out.length * total) / steps - walked) / length : 0;
      out.push({ x: spots[i].x + (spots[i + 1].x - spots[i].x) * t, z: spots[i].z + (spots[i + 1].z - spots[i].z) * t });
    }
    walked += length;
  });
  if (closed) out.pop();
  return out;
}

/** @param {string} svg @param {number} [spacing] metres between the handles of hand-drawn lines @returns {Drawn[]} in the order they are painted */
export function readDrawing(svg, spacing = SPACING) {
  /** @type {Drawn[]} */
  const drawn = [];
  /** Open layers. @type {{ name: string, width: number, place: (spot: Spot) => Spot }[]} */
  const layers = [{ name: '', width: 0, place: (spot) => spot }];
  for (const [, end, tag, body, single] of svg.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([\w:]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g)) {
    if (tag !== 'g' && tag !== 'path') continue;
    if (end) {
      if (tag === 'g') layers.pop();
      continue;
    }
    const attributes = Object.fromEntries([...body.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, a, b]) => [name, a ?? b]));
    const outer = layers[layers.length - 1];
    const own = readTransform(attributes.transform);
    const width = Number(attributes['stroke-width'] ?? attributes.style?.match(/stroke-width:\s*([\d.]+)/)?.[1] ?? outer.width);
    const place = (/** @type {Spot} */ spot) => outer.place(own(spot));
    if (tag === 'g') {
      if (!single) layers.push({ name: outer.name || attributes['inkscape:label'] || attributes.id || '', width, place });
    } else if (attributes.d) drawn.push({ layer: outer.name, rings: readPath(attributes.d, place, spacing), width });
  }
  return drawn;
}

// ============================================================================
// WRITING
// ============================================================================

const round = (/** @type {number} */ value) => Math.round(value * 10) / 10;

/** @param {Ring} ring */
function writeRing({ points, closed }) {
  const at = (/** @type {Spot} */ { x, z }) => `${round(x)},${round(z)}`;
  const count = points.length;
  if (closed) return `M${at(middle(points[count - 1], points[0]))}${points.map((spot, i) => `Q${at(spot)} ${at(middle(spot, points[(i + 1) % count]))}`).join('')}Z`;
  return `M${at(points[0])}${points.map((spot, i) => `Q${at(spot)} ${at(i < count - 1 ? middle(spot, points[i + 1]) : spot)}`).join('')}`;
}

/** @param {string} note @param {{ name: string, color: string, shapes: { rings: Ring[], width?: number }[] }[]} layers @param {number[]} area west, north, width, height */
export function writeDrawing(note, layers, area) {
  const groups = layers.map(({ name, color, shapes }) => `<g inkscape:groupmode="layer" inkscape:label="${name}" id="${name.replaceAll(' ', '-')}">
${shapes.map(({ rings, width }) => {
    const paint = rings[0].closed ? `fill="${color}" fill-rule="evenodd"` : `fill="none" stroke="${color}" stroke-width="${width}"`;
    return `<path ${paint} d="${rings.map(writeRing).join('')}"/>`;
  }).join('\n')}
</g>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${note} -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="${area.join(' ')}" width="${area[2] / 20}" height="${area[3] / 20}">
${groups.join('\n')}
</svg>
`;
}
