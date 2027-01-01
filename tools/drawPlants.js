// Plant drawer: makes the first drawing of where plants grow, for land that has been traced. Run with: npm run drawPlants, then: npm run plants.
// It looks at the river's banks and the outlines of the biomes, never at heights. The result is only a start: it is meant to be changed by hand in Inkscape.
// So it stops when there is a drawing already; add --replace to throw that one away.
import { access, readFile, writeFile } from 'node:fs/promises';
import { cutRing } from '../script/biomes.js';
import { createRandom, lerp } from '../script/shorthands.js';
import { plantDir } from './compilePlants.js';
import { readDrawing, spaceEvenly, writeDrawing } from './drawing.js';

/** @typedef {{ x: number, z: number }} Spot */
/** @typedef {{ rings: { points: Spot[], closed: boolean }[], width?: number }} Shape */

const terrainDir = new URL('../assets/terrain/source/', import.meta.url);
const target = new URL('source/plants.svg', plantDir);
if (!process.argv.includes('--replace') && await access(target).then(() => true, () => false)) {
  throw new Error('There is a drawing of plants already. To throw it away and start again: npm run drawPlants -- --replace');
}

const random = createRandom(11);
const between = (/** @type {number} */ low, /** @type {number} */ high) => lerp(low, high, random());
const mixes = JSON.parse(await readFile(new URL('source/plantings.json', plantDir), 'utf8'));
/** @type {Record<string, Shape[]>} */
const layers = Object.fromEntries(Object.keys(mixes).filter((name) => name !== 'note').map((name) => [name, []]));

// --- What is there already ---
const { chains, shapes } = JSON.parse(await readFile(new URL('memphisGiza.json', terrainDir), 'utf8'));
const branches = shapes.map((/** @type {{ points: number[][] }} */ { points }) => points.map(([x, z]) => ({ x, z })));
const [nile] = branches; // the main one
const biomes = readDrawing(await readFile(new URL('biomes.svg', terrainDir), 'utf8'));
/** Outlines of one biome, as short pieces. @param {string} name */
const cutBiome = (name) => biomes.filter(({ layer }) => layer === name).flatMap(({ rings }) => rings).map(({ points }) => {
  /** @type {number[][]} */
  const pieces = [];
  cutRing(points, (...piece) => pieces.push(piece));
  return pieces;
});
/** @param {number[][][]} outlines @param {Spot} spot */
const isInside = (outlines, { x, z }) => outlines.flat().reduce((inside, [ax, az, bx, bz]) => ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !inside : inside), false);
const [fields, sand, plain, mounds] = ['fields', 'sand', 'plain', 'mound'].map(cutBiome);
const xs = fields.flat().map(([x]) => x);
const zs = nile.map((/** @type {Spot} */ { z }) => z);
const area = { north: Math.min(...zs), south: Math.max(...zs), west: Math.min(...xs) - 12000, east: Math.max(...xs) + 12000 };
/** A branch's x at some z. @param {number} z @param {Spot[]} branch */
function riverAt(z, branch) {
  const next = Math.max(1, branch.findIndex((spot) => spot.z <= z));
  const [a, b] = [branch[next - 1], branch[next]];
  return lerp(a.x, b.x, (a.z - z) / (a.z - b.z || 1));
}

// --- Along the river: reeds in the shallows, and thick wood right on the banks ---
/** @param {string} name @param {number} spacing */
const readBank = (name, spacing) => chains.filter((/** @type {any} */ chain) => chain.name === name).map((/** @type {any} */ { points, closed }) => {
  const line = points.map((/** @type {number[]} */ [x, z]) => ({ x, z }));
  if (closed) line.push(line[0]);
  return { closed: Boolean(closed), points: spaceEvenly(line, spacing, Boolean(closed)) };
});
/** The rims of the water, as pieces. */
const shores = readBank('bank', 160).flatMap((/** @type {{ closed: boolean, points: Spot[] }} */ { closed, points }) => points.slice(closed ? 0 : 1).map((spot, i) => [points[(i + points.length - Number(closed)) % points.length], spot]));
/** Is a place clear of both branches? @param {Spot} spot @param {number} room metres to the bank */
const isDry = ({ x, z }, room) => branches.every((/** @type {Spot[]} */ branch, /** @type {number} */ i) => Math.abs(x - riverAt(z, branch)) > (i ? 190 : 380) * 1.15 + room) &&
  shores.every((/** @type {Spot[]} */ [a, b]) => Math.hypot((a.x + b.x) / 2 - x, (a.z + b.z) / 2 - z) > room + 60);
const closeUp = (/** @type {{ closed: boolean, points: Spot[] }} */ { closed, points }) => ({ closed: false, points: closed ? [...points, points[0]] : points });
for (const bank of readBank('shore', 170)) layers.reeds.push({ rings: [closeUp(bank)], width: 44 });
for (const bank of readBank('bank', 200)) layers['river wood'].push({ rings: [closeUp(bank)], width: 84 });
for (const { points } of readBank('shallows', 220)) {
  // Quiet water, here and there.
  for (let at = 0; at + 4 < points.length; at += 4 + Math.floor(random() * 6)) if (random() < 0.45) layers.lotus.push({ rings: [{ closed: false, points: points.slice(at, at + 2 + Math.floor(random() * 3)) }], width: 34 });
}

// --- Fields: rows of trees along their edges, groves and orchards, most of them near the river ---
/** An uneven round shape. @param {Spot} middle @param {number} radius @param {number} [handles] @returns {Shape} */
function makeBlob({ x, z }, radius, handles = 7) {
  const turn = random() * Math.PI * 2;
  const long = between(0.65, 1);
  return { rings: [{ closed: true, points: Array.from({ length: handles }, (_, i) => {
    const angle = (i / handles) * Math.PI * 2;
    const [along, across] = [Math.cos(angle) * radius * between(0.85, 1.25), Math.sin(angle) * radius * long * between(0.85, 1.25)];
    return { x: x + along * Math.cos(turn) - across * Math.sin(turn), z: z + along * Math.sin(turn) + across * Math.cos(turn) };
  }) }] };
}
/** @type {(Spot & { radius: number })[]} */
const groves = [];
const isApart = (/** @type {Spot} */ spot, /** @type {number} */ radius) => groves.every((other) => Math.hypot(spot.x - other.x, spot.z - other.z) > radius + other.radius + 40);
for (let i = 0; i < 9000 && groves.length < 500; i++) {
  const z = between(area.north, area.south);
  const away = 160 + 6500 * random() ** 1.9; // close to the river more often than not
  const spot = { x: riverAt(z, branches[random() < 0.6 ? 0 : 1]) + (random() < 0.5 ? -away : away), z };
  const kind = random() < 0.68 ? 'palm grove' : random() < 0.6 ? 'fig orchard' : 'olive orchard';
  const radius = kind === 'palm grove' ? between(35, 120) : between(35, 75);
  if (!isInside(fields, spot) || isInside(mounds, spot) || !isApart(spot, radius) || !isDry(spot, radius) || Math.hypot(spot.x + 110, spot.z) < 520) continue; // and not in Memphis
  groves.push({ ...spot, radius });
  layers[kind].push(makeBlob(spot, radius, kind === 'palm grove' ? 7 : 5));
}
for (let z = area.north + 150; z < area.south; z += between(240, 470)) {
  // Fields run from the river to the desert, so their edges do too.
  const tilt = between(-0.12, 0.12);
  for (const side of [-1, 1]) {
    let away = between(150, 700);
    while (away < 7500) {
      const length = between(200, 800);
      const line = [0, 0.5, 1].map((share) => ({ x: riverAt(z, nile) + side * (away + length * share), z: z + (away + length * share) * tilt }));
      if (random() < 0.72 && line.every((spot) => isInside(fields, spot) && isDry(spot, 50))) layers['field edge'].push({ rings: [{ closed: false, points: line }], width: 9 });
      away += length + between(150, 900);
    }
  }
}

// --- Villages: trees around the old mounds ---
for (const outline of mounds) {
  const middle = outline.reduce((sum, [x, z]) => ({ x: sum.x + x / outline.length, z: sum.z + z / outline.length }), { x: 0, z: 0 });
  const wide = Math.max(...outline.map(([x, z]) => Math.hypot(x - middle.x, z - middle.z)));
  layers['village trees'].push(makeBlob(middle, wide * 1.15 + 60, 8));
}
layers['village trees'].push(makeBlob({ x: 20, z: 20 }, 420, 10)); // Memphis itself

// --- Desert: thin scrub along the edge of the fields, and where water sometimes stands ---
for (const outline of fields) {
  const line = spaceEvenly([...outline.map(([x, z]) => ({ x, z })), { x: outline[0][0], z: outline[0][1] }], 330, true)
    .filter(({ z }) => z > area.north + 200 && z < area.south - 200);
  /** Where the picture ends, the outline does not follow real fields. @type {Spot[][]} */
  const runs = [];
  line.forEach((spot, i) => {
    if (!i || Math.hypot(spot.x - line[i - 1].x, spot.z - line[i - 1].z) > 700) runs.push([]);
    runs[runs.length - 1].push(spot);
  });
  for (const points of runs) if (points.length > 2) layers['desert edge'].push({ rings: [{ closed: false, points }], width: 190 });
}
for (let i = 0; i < 6000 && layers['desert scrub'].length < 190; i++) {
  const spot = { x: between(area.west, area.east), z: between(area.north, area.south) };
  if (isInside(fields, spot) || (random() < 0.8 && !isInside(sand, spot) && !isInside(plain, spot))) continue;
  layers['desert scrub'].push(makeBlob(spot, between(120, 420), 6));
}

await writeFile(target, writeDrawing(
  'Plants: where they grow. Edit it in Inkscape, then run: npm run plants. One unit is a metre; (0, 0) is Memphis. Every layer is one of the plantings in plantings.json. Areas are filled; lines are followed over the width of their stroke.',
  Object.entries(layers).map(([name, list]) => ({ name, color: mixes[name].color, shapes: list })),
  [area.west, area.north, area.east - area.west, area.south - area.north].map(Math.round),
));
console.log(Object.entries(layers).map(([name, list]) => `${name}: ${list.length}`).join(', '));
