// Shape network: turns a shape's few points into a smooth line of stations, then cuts it into parts.
// A station is one cross-section of the shape. Neighbouring parts share a station, so they always join.
import { SHAPE, TEXTURE_SIZE } from '../config.js';
import { lerp, toLinear } from '../shorthands.js';
import { sampleLink } from './curveNetwork.js';

/** @typedef {import('./shapeCodec.js').ShapeStyle} ShapeStyle */
/**
 * rightX, rightZ point to the right of travel. slope is metres climbed per metre. along is metres from the start.
 * @typedef {{ x: number, z: number, y: number, width: number, depth: number,
 *   rightX: number, rightZ: number, slope: number, along: number }} Station
 */
/** @typedef {{ stations: Station[], isStart: boolean, isEnd: boolean, x: number, z: number, radius: number }} ShapePart */
/** radius covers the middle line only. reach is how far from it the shape can touch the ground.
 * @typedef {{ style: ShapeStyle, parts: ShapePart[], reach: number }} Shape */

/** @param {import('./pointCodec.js').TerrainData} terrain @returns {Shape[]} */
export function buildShapes({ styles, shapes }) {
  return shapes.map((line) => {
    const style = styles[line.style];
    const stations = placeStations(line);
    const parts = [];
    for (let first = 0; first < stations.length - 1; first += SHAPE.partSteps) {
      parts.push(makePart(stations.slice(first, first + SHAPE.partSteps + 1), {
        isStart: !line.closed && first === 0,
        isEnd: !line.closed && first + SHAPE.partSteps === stations.length - 1,
      }));
    }
    const widest = Math.max(...stations.map((station) => station.width));
    const rim = Math.max(...style.edges.map(([across]) => Math.abs(across)));
    return { style, parts, reach: rim * widest + style.shoulder + style.blend };
  });
}

/** @param {import('./shapeCodec.js').ShapeLine} line @returns {Station[]} */
function placeStations({ points, closed }) {
  const count = points.length;
  const linked = points.map((point, i) => ({
    ...point,
    links: [i - 1, i + 1].map((n) => (closed ? (n + count) % count : n)).filter((n) => n >= 0 && n < count),
  }));

  // Every link gets a whole number of parts, so part borders always fall on a station.
  /** @type {Station[]} */
  const stations = [];
  for (let from = 0; from < (closed ? count : count - 1); from++) {
    const to = (from + 1) % count;
    const steps = Math.max(1, Math.round(measureLink(linked, from, to) / (SHAPE.stepLength * SHAPE.partSteps))) * SHAPE.partSteps;
    for (let step = stations.length ? 1 : 0; step <= steps; step++) {
      const t = step / steps;
      const [x, z, y] = sampleLink(linked, from, to, t);
      const width = lerp(points[from].width, points[to].width, t);
      const depth = lerp(points[from].depth, points[to].depth, t);
      stations.push({ x, z, y, width, depth, rightX: 0, rightZ: 0, slope: 0, along: 0 });
    }
  }

  // Direction of travel, from the stations before and after.
  const last = stations.length - 1;
  stations.forEach((station, i) => {
    const before = stations[i > 0 ? i - 1 : closed ? last - 1 : 0];
    const after = stations[i < last ? i + 1 : closed ? 1 : last];
    const travelX = after.x - before.x;
    const travelZ = after.z - before.z;
    const length = Math.hypot(travelX, travelZ);
    station.rightX = -travelZ / length;
    station.rightZ = travelX / length;
    station.slope = (after.y - before.y) / length;
    if (i > 0) station.along = stations[i - 1].along + Math.hypot(station.x - stations[i - 1].x, station.z - stations[i - 1].z);
  });

  // A loop stretches its texture slightly to fit a whole number of repeats, so the ends match.
  if (closed) {
    const total = stations[last].along;
    const stretch = (Math.max(1, Math.round(total / TEXTURE_SIZE.metres)) * TEXTURE_SIZE.metres) / total;
    stations.forEach((station) => (station.along *= stretch));
  }
  return stations;
}

/** @param {import('./curveNetwork.js').LinkedSpot[]} points @param {number} from @param {number} to */
function measureLink(points, from, to) {
  let length = 0;
  let [lastX, lastZ] = sampleLink(points, from, to, 0);
  for (let step = 1; step <= 16; step++) {
    const [x, z] = sampleLink(points, from, to, step / 16);
    length += Math.hypot(x - lastX, z - lastZ);
    [lastX, lastZ] = [x, z];
  }
  return length;
}

/** @param {Station[]} stations @param {{ isStart: boolean, isEnd: boolean }} ends @returns {ShapePart} */
function makePart(stations, ends) {
  const { x, z } = stations[SHAPE.partSteps / 2];
  const radius = Math.max(...stations.map((station) => Math.hypot(station.x - x, station.z - z)));
  return { stations, ...ends, x, z, radius };
}

/** Both rims of every shape, as curve pieces. They teach the land around a shape to meet it.
 * @param {Shape[]} shapes @returns {import('./curveNetwork.js').CurvePiece[]} */
export function traceRims(shapes) {
  const stride = 4;
  return shapes.flatMap(({ style, parts }) => {
    const color = toLinear(style.color);
    const { roughness } = style;
    return [style.edges[0], style.edges[style.edges.length - 1]].flatMap(([across, height]) =>
      parts.flatMap(({ stations }) => {
        const rim = stations.filter((_, i) => i % stride === 0).map((station) => ({
          x: station.x + station.rightX * across * station.width,
          z: station.z + station.rightZ * across * station.width,
          y: station.y + height * station.depth,
        }));
        return rim.slice(1).map((end, i) => ({
          ax: rim[i].x, az: rim[i].z, ay: rim[i].y,
          bx: end.x, bz: end.z, by: end.y,
          length: Math.hypot(end.x - rim[i].x, end.z - rim[i].z),
          color,
          roughness,
        }));
      }));
  });
}
