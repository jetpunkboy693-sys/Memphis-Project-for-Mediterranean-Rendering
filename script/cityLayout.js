// City layout: turns the plan of a city into everything that stands in it: streets, plots, alleys, gardens, planters, streetlights and traffic lights.
// Grid streets have blocks between them, divided into a grid of cells; every house is mapped to some of those cells. Winding streets have strips of cells along both sides.
// No three.js here: the background worker uses it to level the land under a city and to plant its trees, and cities.js to draw it.
// All places are in the city's own metres: from its middle, before it is turned.
import { pick } from './blocks.js';
import { CITY, GROUND_SORTS, HOUSE } from './config.js';
import { BLOCK } from './cityDecompresser.js';
import { bendLine, clearEnds, findNearest, greenHeight, joinRoads, spotOnEdge } from './roads.js';
import { clamp, createRandom, lerp, smooth } from './shorthands.js';

/** @typedef {import('./cityDecompresser.js').City} City */
/** @typedef {import('./blocks.js').Rect} Rect */
/** A thing that is turned: its front looks to +z before that. @typedef {{ x: number, z: number, turn: number }} Stand */
/** cells: how many cells of the grid it takes, along the street and away from it. special: number of a special building, or -1. corner: 1 or -1 where its right or left side looks at a street too. isStation: the store of a gas station. dock: metres that it may build out over water behind it. reach: metres from its front to the sidewalk, where a street bends away from it. seed: for everything about its house. @typedef {Stand & { width: number, depth: number, cells: number[], special: number, reach: number, seed: number, corner?: number, dock?: number, isStation?: boolean }} Lot */
/** @typedef {Stand & { width: number, depth: number, seed: number }} Garden */
/** market: for a boulevard with a market, the number of its avenue. sort: 'path' = a green path between two houses, 'boulevard' = for people, behind the houses of a grid block, 'gap' = a narrow alley between two houses, with bins and boxes. It runs along its own z, with its entrance at +z.
 * sides: x of the plots on its left and right at its far end, and then the same at its entrance. reach: metres from its entrance to the sidewalk. @typedef {Stand & { width: number, depth: number, sort: 'path' | 'boulevard' | 'gap', sides: number[], reach: number, seed: number, market?: number }} Alley */
/** Somewhere to play. sort: see grounds.js. @typedef {Stand & { width: number, depth: number, sort: 'tennis' | 'seker' | 'pool' | 'station', seed: number }} Ground */
/** It lies along its own x. plants: 16-bit numbers of its tree and its two bushes. @typedef {Stand & { plants: number[], random: number }} Planter */
/** phase: 0 or 1; streets that cross have different ones. @typedef {Stand & { phase: number }} Signal */
/** Two lantern posts of a boulevard, which stand on both sides of its middle along their own z. @typedef {Stand} Lanterns */
/** A parking bay. Its front is the street. @typedef {Stand & { width: number, depth: number }} Bay */
/** A tree or bush that stands by itself. @typedef {{ x: number, z: number, id: number, size: number, random: number }} Greenery */
/** Something from landmarks.bin, or an office tower, on ground of its own. tower: its number in buildings.bin, or -1. width, depth: of the ground. @typedef {Stand & { number: number, tower: number, width: number, depth: number, seed: number, area: number[], isPaved: boolean, ponds: import('./cityDecompresser.js').Pond[], groves: import('./cityDecompresser.js').Grove[], clear: number[][], trees: import('./cityDecompresser.js').Tree[] }} Place */
/** blocks: the paved ground between grid streets. @typedef {{ network: import('./roads.js').Network, blocks: Rect[], lots: Lot[], gardens: Garden[], grounds: Ground[], places: Place[], alleys: Alley[], planters: Planter[], lights: Stand[], signals: Signal[], lanterns: Lanterns[], bays: Bay[], greenery: Greenery[], radius: number, bounds: Rect,
 *   depthOfGround: (x: number, z: number) => number, depthAt: (x: number, z: number, isCover?: boolean) => number, groundAt: (x: number, z: number) => number | null }} Layout */

/** @type {WeakMap<City, Layout>} */
const known = new WeakMap();

/** @param {City} city @returns {Layout} */
export function layOutCity(city) {
  let layout = known.get(city);
  if (!layout) known.set(city, (layout = createLayout(city)));
  return layout;
}

/** From a thing's own metres to the city's. @param {Stand} stand @param {number} x @param {number} z */
export function placeAt({ x: atX, z: atZ, turn }, x, z) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { x: atX + c * x + s * z, z: atZ - s * x + c * z };
}
/** And back. @param {Stand} stand @param {number} x @param {number} z */
export function placeFrom({ x: atX, z: atZ, turn }, x, z) {
  const [c, s, offX, offZ] = [Math.cos(turn), Math.sin(turn), x - atX, z - atZ];
  return { x: c * offX - s * offZ, z: s * offX + c * offZ };
}
/** World metres to the city's own. @param {City} city @param {number} x @param {number} z */
export const toCity = (city, x, z) => placeFrom(city, x, z);
/** And back, as three.js turns things. @param {City} city @param {number} x @param {number} z */
export const fromCity = (city, x, z) => placeAt(city, x, z);

/** Do two turned boxes overlap? @param {Stand & { width: number, depth: number }} a @param {Stand & { width: number, depth: number }} b @param {number} gap metres that must stay between them */
export function collide(a, b, gap) {
  const corners = [a, b].map((box) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => placeAt(box, (x * (box.width + gap)) / 2, (z * (box.depth + gap)) / 2)));
  for (const { turn } of [a, b]) for (const angle of [turn, turn + Math.PI / 2]) {
    const [x, z] = [Math.cos(angle), -Math.sin(angle)];
    const [[lowA, highA], [lowB, highB]] = corners.map((list) => {
      const along = list.map((corner) => corner.x * x + corner.z * z);
      return [Math.min(...along), Math.max(...along)];
    });
    if (highA <= lowB || highB <= lowA) return false;
  }
  return true;
}

// ============================================================================
// GRID STREETS
// ============================================================================

/** Lines of all streets of a grid, and the blocks between them. Their widths follow from the seed. @param {import('./cityDecompresser.js').Grid} grid @param {number} between metres from the middle of a street to a block @param {() => number} random */
function spreadGrid({ x, z, columns, rows, plan }, between, random) {
  const { across: [fewest, most], row: deep, alley } = CITY.grid;
  const wide = Array.from({ length: columns }, () => fewest + Math.floor(random() * (most - fewest + 1)));
  const depth = (deep * 2 + alley) * CITY.cell;
  const xs = [0];
  for (const cells of wide) xs.push(xs[xs.length - 1] + cells * CITY.cell + between * 2);
  const zs = Array.from({ length: rows + 1 }, (_, i) => z + (i - rows / 2) * (depth + between * 2));
  const shift = x - xs[columns] / 2;
  xs.forEach((value, i) => (xs[i] = value + shift));
  const isUsed = (/** @type {number} */ column, /** @type {number} */ row) => column >= 0 && row >= 0 && column < columns && row < rows && plan[row * columns + column] !== BLOCK.empty;
  /** @type {import('./roads.js').Line[]} */
  const lines = [];
  // A street runs wherever there is a block on one of its sides. Each piece is made once.
  for (let row = 0; row <= rows; row++) for (let column = 0; column < columns; column++) if (isUsed(column, row) || isUsed(column, row - 1)) lines.push({ isBend: false, points: [{ x: xs[column], z: zs[row] }, { x: xs[column + 1], z: zs[row] }] });
  for (let column = 0; column <= columns; column++) for (let row = 0; row < rows; row++) if (isUsed(column, row) || isUsed(column - 1, row)) lines.push({ isBend: false, points: [{ x: xs[column], z: zs[row] }, { x: xs[column], z: zs[row + 1] }] });
  const blocks = plan.flatMap((kind, i) => {
    const [column, row] = [i % columns, Math.floor(i / columns)];
    return kind === BLOCK.empty ? [] : [{ kind, cells: wide[column], x0: xs[column] + between, x1: xs[column + 1] - between, z0: zs[row] + between, z1: zs[row + 1] - between }];
  });
  return { lines, blocks };
}

/** Shares out the cells of one row of a block: numbers of cells for houses, and 1 for a narrow way between two of them. @param {number} cells @param {() => number} random */
function shareOutCells(cells, random) {
  /** @type {number[]} */
  const parts = [];
  for (let left = cells; left > 0;) {
    const fits = CITY.grid.houses.filter((wide) => wide === left || left - wide === 1 || left - wide >= 3);
    const wide = left >= 3 && fits.length ? pick(fits, random) : 1;
    parts.push(wide);
    left -= wide;
  }
  // The narrow way goes anywhere between the houses.
  const narrow = parts.indexOf(1);
  if (narrow >= 0) parts.splice(1 + Math.floor(random() * Math.max(1, parts.length - 2)), 0, ...parts.splice(narrow, 1));
  return parts;
}

// ============================================================================
// LAYOUT
// ============================================================================

/** @param {City} city @returns {Layout} */
function createLayout({ road, sidewalk, seed, trees, shrubs, grids, bends, sites, house, dock }) {
  const [half, cell] = [road / 2, CITY.cell];
  const between = half + sidewalk;
  const random = createRandom(seed * 7919 + 5);
  const seedOf = (/** @type {number} */ number) => Math.imul(seed + 1, 0x27d4eb2d) ^ Math.imul(number + 1, 0x165667b1);
  const spread = grids.map((grid) => spreadGrid(grid, between, random));
  const network = joinRoads([...spread.flatMap(({ lines }) => lines), ...bends.map(({ handles }) => ({ isBend: true, points: bendLine(handles, CITY.winding.step) }))], half, sidewalk, random);
  const { findRoad } = network;

  /** @type {Lot[]} */
  const lots = [];
  /** @type {Garden[]} */
  const gardens = [];
  /** @type {Ground[]} */
  const grounds = [];
  /** @type {Alley[]} */
  const alleys = [];
  const blocks = spread.flatMap((grid) => grid.blocks);
  /** @type {Place[]} */
  const places = sites.map((site, i) => ({ ...site, tower: -1, width: site.area[1] - site.area[0], depth: site.area[3] - site.area[2], seed: seedOf(9000 + i) }));

  /** Metres from the front of a plot or an alley to the sidewalk, over all of its width: in a bend they stand a bit back. @param {Stand & { depth: number }} stand @param {number} wide */
  const reachStreet = (stand, wide) => Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => {
    let more = 0;
    for (; more < 6; more += 0.1) {
      const spot = placeAt(stand, x * wide, stand.depth / 2 + more);
      if (findRoad(spot.x, spot.z).away < between - 0.05) break;
    }
    return more;
  }));

  // --- Which rows of plots have a gas station ---
  const stationAt = createRandom(seed * 53 + 3);
  const candidates = blocks.flatMap(({ kind, cells }, block) => (kind === BLOCK.procedural && cells >= CITY.station.store + CITY.station.forecourt + 2 ? [-1, 1].map((looks) => `${block},${looks}`) : []));
  const stations = new Set(candidates.map((key) => ({ key, at: stationAt() })).sort((a, b) => a.at - b.at).slice(0, Math.ceil((blocks.length * 2 * CITY.mix.stations) / 100)).map(({ key }) => key));

  // --- Blocks between grid streets: two rows of houses, back to back, with an alley between them ---
  for (const [block, { kind, cells, x0, x1, z0, z1 }] of blocks.entries()) {
    const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    if (kind === BLOCK.garden) {
      gardens.push({ ...middle, turn: 0, width: x1 - x0, depth: z1 - z0, seed: seedOf(1000 + gardens.length) });
      continue;
    }
    if (kind >= BLOCK.tower) {
      const [width, depth] = [x1 - x0, z1 - z0];
      places.push({ ...middle, turn: 0, number: 0, tower: kind - BLOCK.tower, width, depth, seed: seedOf(9000 + places.length), area: [-width / 2, width / 2, -depth / 2, depth / 2], isPaved: true, ponds: [], groves: [], clear: [], trees: [] });
      continue;
    }
    const deep = CITY.grid.row * cell;
    alleys.push({ ...middle, turn: Math.PI / 2, width: CITY.grid.alley * cell, depth: x1 - x0, sort: 'boulevard', sides: [], reach: 0, seed: seedOf(2000 + alleys.length) });
    for (const looks of [-1, 1]) {
      const z = looks > 0 ? z1 - deep / 2 : z0 + deep / 2;
      const turn = looks > 0 ? 0 : Math.PI;
      /** Does a roundabout take the corner? @param {number} x */
      const isCut = (x) => findRoad(x, looks > 0 ? z1 : z0).away < between - 0.2;
      const [first, last] = [Number(isCut(x0)), cells - Number(isCut(x1))];
      for (const at of [0, cells - 1]) if (at < first || at >= last) gardens.push({ x: x0 + (at + 0.5) * cell, z: z - looks * 2, turn, width: cell, depth: deep - 4, seed: seedOf(1000 + gardens.length) });
      // A special building stands in the middle of the row that looks south.
      const special = kind >= BLOCK.special && looks > 0 ? kind - BLOCK.special : -1;
      // Here and there, somewhere to play takes half a row instead.
      const isStation = stations.has(`${block},${looks}`) && last - first >= CITY.station.store + CITY.station.forecourt;
      const isGround = !isStation && special < 0 && last - first >= CITY.grounds.cells + 3 && random() < CITY.grounds.chance;
      const own = special >= 0 ? 5 : isGround ? CITY.grounds.cells : isStation ? CITY.station.store + CITY.station.forecourt : 0;
      const side = isGround ? (random() < 0.5 ? 0 : last - first - own) : Math.floor((last - first - own) / 2);
      const parts = own ? [...shareOutCells(side, random), -own, ...shareOutCells(last - first - own - side, random)] : shareOutCells(last - first, random);
      let at = first;
      let wasHouse = false;
      for (const part of parts) {
        const wide = Math.abs(part);
        const x = x0 + (at + wide / 2) * cell;
        if (isStation && part < 0) {
          // The store takes the first cells, and the pumps stand beside it.
          const { store, forecourt } = CITY.station;
          lots.push({ x: x0 + (at + store / 2) * cell, z, turn, width: store * cell, depth: deep, cells: [store, CITY.grid.row], special: -1, reach: 0, seed: seedOf(lots.length), corner: looks, isStation });
          grounds.push({ x: x0 + (at + store + forecourt / 2) * cell, z, turn, width: forecourt * cell, depth: deep, sort: 'station', seed: seedOf(7000 + grounds.length) });
          wasHouse = false;
          at += wide;
          continue;
        }
        if (wide === 1) alleys.push({ x, z, turn, width: cell, depth: deep, sort: 'path', sides: [-cell / 2, cell / 2, -cell / 2, cell / 2], reach: 0, seed: seedOf(2000 + alleys.length) });
        else if (isGround && part < 0) grounds.push({ x, z, turn, width: wide * cell, depth: deep, sort: GROUND_SORTS[(grounds.filter(({ sort }) => sort !== 'station').length + seed) % GROUND_SORTS.length], seed: seedOf(7000 + grounds.length) });
        else if (wide === 2) gardens.push({ x, z, turn, width: cell * 2, depth: deep, seed: seedOf(1000 + gardens.length) });
        else {
          // Between two houses next to each other there is a narrow alley.
          if (wasHouse) {
            const middle = placeAt({ x: x0 + at * cell, z, turn }, 0, deep / 2 - HOUSE.setback - CITY.gap.depth / 2);
            const half = HOUSE.margin;
            alleys.push({ ...middle, turn, width: half * 2, depth: CITY.gap.depth, sort: 'gap', sides: [-half, half, -half, half], reach: 0, seed: seedOf(5000 + alleys.length) });
          }
          lots.push({ x, z, turn, width: wide * cell, depth: deep, cells: [wide, CITY.grid.row], special: part < 0 ? special : -1, reach: 0, seed: seedOf(lots.length), corner: (at === 0 ? -1 : at + wide === cells ? 1 : 0) * looks });
        }
        wasHouse = wide > 2 && !(isGround && part < 0);
        at += wide;
      }
    }
  }

  // --- A few boulevards are markets ---
  const boulevards = alleys.filter(({ sort }) => sort === 'boulevard');
  const marketAt = createRandom(seed * 31 + 9);
  for (let left = Math.round(boulevards.length * CITY.market.share); left > 0; left--) {
    const own = pick(boulevards.filter(({ market }) => !market), marketAt);
    own.market = CITY.market.first + boulevards.indexOf(own);
  }

  // Every second pair lights the ground; the others only glow, which is enough so close together.
  const lanterns = alleys.flatMap((alley) => (alley.sort === 'boulevard' ? listLanterns(alley).filter((_, i) => i % 2 === 0).map((z) => ({ ...placeAt(alley, 0, z), turn: alley.turn + Math.PI / 2 })) : []));

  // --- Plots along winding streets. Each finds its place by itself: turned like the street there, and clear of everything else ---
  const obstacles = blocks.map(({ x0, x1, z0, z1 }) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, turn: 0, width: x1 - x0, depth: z1 - z0 }));
  for (const own of places) obstacles.push({ ...placeAt(own, (own.area[0] + own.area[1]) / 2, (own.area[2] + own.area[3]) / 2), turn: own.turn, width: own.width, depth: own.depth });
  const { houses, depths, gap: [narrowest, widest] } = CITY.winding;
  const built = network.edges.filter(({ isBend }) => isBend);
  if (house >= 0) for (const edge of built) for (const side of [-1, 1]) {
    const [clearStart, clearEnd] = clearEnds(edge);
    /** @type {Lot | null} */
    let before = null;
    let along = clearStart + 1;
    while (along < edge.length - clearEnd - 9) {
      const [wide, deep] = [pick(houses, random), pick(depths, random)];
      const [width, depth] = [wide * cell, deep * cell];
      const fits = (/** @type {number} */ push) => {
        const { x, z, wayX, wayZ } = spotOnEdge(edge, along + width / 2, side * (between + push + depth / 2));
        // Its front looks at the street.
        const lot = { x, z, turn: Math.atan2(wayZ * side, -wayX * side), width, depth, cells: [wide, deep], special: -1, reach: 0, seed: seedOf(lots.length), dock: dock && side > 0 ? dock - between - push - depth : 0 };
        for (let i = 0; i <= 6; i++) for (const [atX, atZ] of [[i / 6 - 0.5, 0.5], [i / 6 - 0.5, -0.5], [-0.5, i / 6 - 0.5], [0.5, i / 6 - 0.5]]) {
          const spot = placeAt(lot, atX * width, atZ * depth);
          if (findRoad(spot.x, spot.z).away < between - 0.15) return null;
        }
        return [...lots, ...obstacles].some((other) => Math.hypot(other.x - x, other.z - z) < (other.width + other.depth + width + depth) / 2 && collide(lot, other, 0.8)) ? null : lot;
      };
      const lot = along + width > edge.length - clearEnd + 2 ? null : fits(0.05) ?? fits(0.7) ?? fits(1.5);
      if (!lot) {
        along += 1.5;
        continue;
      }
      lot.reach = reachStreet(lot, width);
      lots.push(lot);
      // What is left between two neighbours becomes a small alley.
      if (before) {
        const [a, b] = [before, lot].map((own, i) => placeAt(own, ((i ? -1 : 1) * -side * own.width) / 2, own.depth / 2 - 2));
        const open = Math.hypot(a.x - b.x, a.z - b.z);
        if (open > 1.3 && open < 9) {
          const turn = averageTurn(before.turn, lot.turn);
          const stand = { ...placeAt({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, turn }, 0, -3), turn };
          const length = 10;
          // The two plots are turned a little differently, so the alley gets wider or narrower towards its end.
          const [one, two] = [before, lot].map((own, i) => {
            const [near, far] = [own.depth / 2, own.depth / 2 - length].map((z) => {
              const spot = placeAt(own, ((i ? -1 : 1) * -side * own.width) / 2, z);
              return placeFrom(stand, spot.x, spot.z);
            });
            return [-length / 2, length / 2].map((z) => lerp(near.x, far.x, (z - near.z) / (far.z - near.z)));
          });
          const [left, right] = one[1] < two[1] ? [one, two] : [two, one];
          const reach = reachStreet({ ...stand, depth: length }, 1.6);
          alleys.push({ ...stand, width: open, depth: length, sort: 'path', sides: [left[0], right[0], left[1], right[1]], reach, seed: seedOf(2000 + alleys.length) });
        }
      }
      before = lot;
      along += width + lerp(narrowest, widest, random());
    }
  }

  // --- Along every street: planters at even distances on both sidewalks, and streetlights between them ---
  /** @type {Planter[]} */
  const planters = [];
  /** @type {Stand[]} */
  const lights = [];
  /** @type {Signal[]} */
  const signals = [];
  const { planter } = CITY;
  /** Something at the side of a street. Its front looks at the street. @param {import('./roads.js').Edge} edge @param {number} along @param {number} side metres to the right @returns {Stand} */
  const standBeside = (edge, along, side) => {
    const { x, z, wayX, wayZ } = spotOnEdge(edge, along, side);
    return { x, z, turn: Math.atan2(wayZ * Math.sign(side), -wayX * Math.sign(side)) };
  };
  /** What takes room along the kerb of each side of a street: from and to, in metres from its start. @type {Map<import('./roads.js').Edge, Record<number, number[][]>>} */
  const taken = new Map(network.edges.map((edge) => [edge, { [-1]: [], 1: [] }]));
  /** @param {import('./roads.js').Edge} edge @param {number} side @param {number} along @param {number} reach metres to both sides */
  const take = (edge, side, along, reach) => taken.get(edge)?.[side].push([along - reach, along + reach]);
  for (const edge of network.edges) {
    if (edge.island) continue;
    const [start, end] = clearEnds(edge).map((clear) => (clear || half) + planter.fromCorner);
    const room = edge.length - start - end;
    const count = Math.floor(room / planter.every) + 1;
    for (let i = 0; room > 0 && i < count; i++) {
      const along = start + room / 2 + (i - (count - 1) / 2) * planter.every;
      for (const side of [-1, 1]) {
        const beside = half + planter.fromKerb + planter.wide / 2;
        const shrub = shrubs.length ? pick(shrubs, random) : 0;
        if (trees.length && shrubs.length && findRoad(spotOnEdge(edge, along, side * beside).x, spotOnEdge(edge, along, side * beside).z, edge).away > between) {
          take(edge, side, along, planter.long / 2);
          // Cars have to get to the pumps.
          const spot = spotOnEdge(edge, along, side * beside);
          const isInTheWay = grounds.some((ground) => {
            const own = placeFrom(ground, spot.x, spot.z);
            return ground.sort === 'station' && Math.abs(own.x) < ground.width / 2 + 0.5 && own.z > 0 && own.z < ground.depth / 2 + 5;
          });
          // And nothing hides the middle of a landmark from those who come to it.
          const isInFront = places.some((place) => {
            const own = placeFrom(place, spot.x, spot.z);
            return place.tower < 0 && Math.abs(own.x) < CITY.openFront[0] && own.z > 0 && own.z < place.area[3] + CITY.openFront[1];
          });
          if (!isInTheWay && !isInFront) planters.push({ ...standBeside(edge, along, side * beside), plants: [pick(trees, random), shrub, shrub], random: random() });
        }
        // Lights stand on the edge between street and sidewalk, in turn on the left and on the right.
        if (i < count - 1 && (i % 2 === 0) === side > 0) {
          take(edge, side, along + planter.every / 2, 0.3);
          lights.push(standBeside(edge, along + planter.every / 2, side * (half + 0.24)));
        }
      }
    }
  }

  // --- Where streets meet: a light at every corner, and traffic lights where nobody goes around an island ---
  for (const node of network.nodes) {
    if (node.arms.length < 3) continue;
    const isRing = node.arms.some(({ edge }) => edge.island);
    const ways = node.arms.map(({ edge, isStart, clear }) => {
      const { wayX, wayZ } = spotOnEdge(edge, isStart ? clear : edge.length - clear);
      return { x: isStart ? wayX : -wayX, z: isStart ? wayZ : -wayZ }; // away from the crossing
    });
    node.arms.forEach(({ edge, isStart, clear }, i) => {
      // At the line where cars wait, so that people can cross in front of it.
      const back = clear + CITY.crosswalk.stop;
      if (edge.island || back > edge.length / 2) return;
      const along = isStart ? back : edge.length - back;
      // Who comes towards the crossing drives on the right, so the signal stands there and looks back at them. The streetlight stands across.
      const right = isStart ? -1 : 1;
      const from = spotOnEdge(edge, along, right * (half + 0.34));
      if (!isRing) {
        const phase = Math.abs(ways[i].x * ways[0].x + ways[i].z * ways[0].z) > 0.7 ? 0 : 1;
        signals.push({ x: from.x, z: from.z, turn: Math.atan2(ways[i].x, ways[i].z), phase });
      }
      lights.push(standBeside(edge, along, -right * (half + 0.24)));
    });
  }

  // --- Parking: wherever the kerb is free for long enough, between planters, lights, crossings and alleys, a bay is cut into the sidewalk ---
  const { parking, crosswalk } = CITY;
  for (const alley of alleys) for (const end of alley.sort === 'boulevard' ? [1, -1] : alley.sort === 'path' ? [1] : []) {
    // Nobody may park in front of an alley.
    const mouth = placeAt(alley, 0, (end * alley.depth) / 2);
    const { edge } = findRoad(mouth.x, mouth.z);
    if (!edge) continue;
    const { along, away } = findNearest(edge.points, mouth);
    const { x, z, wayX, wayZ } = spotOnEdge(edge, along);
    if (away < between + 3) take(edge, (mouth.z - z) * wayX - (mouth.x - x) * wayZ > 0 ? 1 : -1, along, alley.width / 2);
  }
  /** @type {Bay[]} */
  const bays = [];
  for (const edge of network.edges) {
    if (edge.island) continue;
    const [start, end] = clearEnds(edge).map((clear) => (clear || half) + crosswalk.stop + 0.8);
    for (const side of [-1, 1]) {
      const full = [...(taken.get(edge)?.[side] ?? []), [-99, start], [edge.length - end, edge.length + 99]].sort((a, b) => a[0] - b[0]);
      let free = -99;
      for (const [from, to] of full) {
        const room = from - free - parking.apart * 2;
        const spaces = Math.min(parking.most, Math.floor(room / parking.long));
        const isLucky = spaces > 0 && random() < parking.chance;
        if (isLucky) {
          const [middle, long] = [(free + from) / 2, spaces * parking.long];
          edge.bays.push({ side, from: middle - long / 2, to: middle + long / 2 });
          bays.push({ ...standBeside(edge, middle, side * (half + parking.deep / 2)), width: long, depth: parking.deep });
        }
        free = Math.max(free, to);
      }
    }
  }

  // --- The green ground beside winding streets, with trees between the houses ---
  const { ground } = CITY.winding;
  const depthOfGreen = (/** @type {number} */ x, /** @type {number} */ z) => between + ground - findRoad(x, z, null, true).away;
  /** The same, with the blocks of the grid. Their sidewalks cut it off. @param {number} x @param {number} z */
  const depthOfGround = (x, z) => (blocks.some(({ x0, x1, z0, z1 }) => x > x0 - 4 && x < x1 + 4 && z > z0 - 4 && z < z1 + 4) ? 9 : depthOfGreen(x, z));
  /** @type {Greenery[]} */
  const greenery = [];
  for (const edge of built) for (const side of [-1, 1]) for (let along = 6; along < edge.length - 6; along += 6.5) {
    const spot = spotOnEdge(edge, along + random() * 3, side * (between + lerp(2.2, ground - 3, random())));
    const isTree = random() < 0.4;
    const [id, size, own] = [trees.length && shrubs.length ? pick(isTree ? trees : shrubs, random) : 0, isTree ? lerp(0.7, 1, random()) : lerp(0.7, 1.1, random()), random()];
    if (!id || findRoad(spot.x, spot.z).away < between + 1.2 || depthOfGreen(spot.x, spot.z) < 3) continue;
    // Landmarks bring trees of their own.
    const isOnSquare = places.some((place) => {
      const at = placeFrom(place, spot.x, spot.z);
      return place.area[0] < at.x && at.x < place.area[1] && place.area[2] < at.z && at.z < place.area[3];
    });
    if (isOnSquare) continue;
    const box = { ...spot, turn: 0, width: isTree ? 2.4 : 1, depth: isTree ? 2.4 : 1 };
    if ([...lots, ...obstacles, ...alleys].some((other) => Math.hypot(other.x - box.x, other.z - box.z) < 20 && collide(box, other, 0.2))) continue;
    if (greenery.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < (isTree ? 5 : 2))) continue;
    greenery.push({ x: spot.x, z: spot.z, id, size, random: own });
  }

  // --- Bushes along both sides of every pretty alley, and a tree where there is room for one. streetThings.js puts flowers between them ---
  for (const alley of alleys) {
    if (alley.sort === 'gap' || !trees.length || !shrubs.length) continue;
    const own = createRandom(alley.seed ^ 0x6b43);
    if (alley.sort === 'boulevard') {
      // Trees in the beds on both sides, in turn.
      listBeds(alley).forEach(({ side, z }, i) => {
        const put = (/** @type {number} */ atZ, /** @type {boolean} */ isBig) => greenery.push({ ...placeAt(alley, side * 1.66, atZ), id: pick(isBig ? trees : shrubs, own), size: isBig ? lerp(0.45, 0.58, own()) : lerp(0.45, 0.65, own()), random: own() });
        put(z, i % 2 === 0);
        for (const end of i % 2 ? [-0.9, 0.9] : [-1.2, 1.2]) put(z + end, false);
      });
      continue;
    }
    const way = alleyWay(alley);
    const hasTree = Math.min(alley.sides[1] - alley.sides[0], alley.sides[3] - alley.sides[2]) > 3.6;
    const treeSide = own() < 0.5 ? -1 : 1;
    for (const side of [-1, 1]) for (let z = -alley.depth / 2 + 1; z < alley.depth / 2 - 1.6; z += 1.9) {
      const at = z + own() * 0.5;
      const edge = alleySide(alley, side, at);
      const isTree = hasTree && side === treeSide && z < -alley.depth / 2 + 1.5;
      const x = isTree ? side * (way / 2 + 0.6) : edge - side * 0.05;
      if (side * x < way / 2 + 0.3) continue;
      const put = (/** @type {number} */ atX, /** @type {boolean} */ isBig) => greenery.push({ ...placeAt(alley, atX, at), id: pick(isBig ? trees : shrubs, own), size: isBig ? lerp(0.5, 0.65, own()) : lerp(0.5, 0.8, own()), random: own() });
      put(x, isTree);
      // In a wide alley there is room for more between the path and the edge, and for a second tree across from the first.
      const free = edge - way / 2;
      if (!isTree && free > 1.3) put(side * (way / 2 + lerp(0.55, free - 0.6, own())), free > 1.7 && side !== treeSide && Math.abs(z) < 1.2);
    }
  }

  // --- How far it all reaches ---
  const spots = network.edges.flatMap(({ points }) => points);
  const corners = places.flatMap((own) => [0, 1].flatMap((i) => [2, 3].map((n) => placeAt(own, own.area[i], own.area[n]))));
  /** Metres from a spot to the edge of a place's ground; below 0 outside. @param {Place} own @param {number} x @param {number} z */
  const depthIn = (own, x, z) => {
    const spot = placeFrom(own, x, z);
    return Math.min(spot.x - own.area[0], own.area[1] - spot.x, spot.z - own.area[2], own.area[3] - spot.z);
  };
  const bounds = { x0: Math.min(0, ...spots.map(({ x }) => x)), x1: Math.max(0, ...spots.map(({ x }) => x)), z0: Math.min(0, ...spots.map(({ z }) => z)), z1: Math.max(0, ...spots.map(({ z }) => z)) };
  const radius = Math.max(spots.length ? Math.max(...spots.map(({ x, z }) => Math.hypot(x, z))) + between + ground : 0, ...corners.map(({ x, z }) => Math.hypot(x, z) + 1));
  // Far from a street only a rough distance is needed, so a few spots stand for each one.
  const marks = network.edges.flatMap((edge) => Array.from({ length: Math.ceil(edge.length / 12) + 1 }, (_, i) => ({ ...spotOnEdge(edge, (edge.length * i) / Math.ceil(edge.length / 12)), isBend: edge.isBend })));

  return {
    network, blocks, lots, gardens, grounds, places, alleys, planters, lights, signals, lanterns, bays, greenery, radius, bounds, depthOfGround,
    depthAt(x, z, isCover = false) {
      let best = -Infinity;
      for (const own of places) if (own.isPaved || !isCover) best = Math.max(best, depthIn(own, x, z));
      for (const { x0, x1, z0, z1 } of blocks) best = Math.max(best, Math.min(x - x0, x1 - x, z - z0, z1 - z) + between);
      const { away, edge } = findRoad(x, z);
      if (edge) return Math.max(best, between - away, depthOfGreen(x, z));
      for (const mark of marks) best = Math.max(best, between + (mark.isBend ? ground : 0) - Math.hypot(x - mark.x, z - mark.z));
      return best;
    },
    groundAt(x, z) {
      const { away } = findRoad(x, z);
      if (network.islands.some((island) => Math.hypot(x - island.x, z - island.z) < CITY.roundabout.radius - half)) return CITY.kerb;
      if (away < half) return 0;
      if (away < half + parking.deep && bays.some((bay) => {
        if (Math.abs(bay.x - x) + Math.abs(bay.z - z) > 14) return false;
        const own = placeFrom(bay, x, z);
        return Math.abs(own.x) < bay.width / 2 && Math.abs(own.z) < bay.depth / 2 + 0.3;
      })) return 0;
      if (away < between || blocks.some(({ x0, x1, z0, z1 }) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) return CITY.kerb;
      if (places.some((own) => own.isPaved && depthIn(own, x, z) > 0)) return CITY.kerb;
      const green = depthOfGreen(x, z);
      return green > 0 ? greenHeight(green) : null;
    },
  };
}

/** Beds along a boulevard, and the free places between them, where benches or stalls stand. They take turns on both sides, so that there is always one of each. A market has fewer beds and more stalls. @param {Alley} alley @returns {{ side: number, z: number, isBed: boolean }[]} */
const shareOutSides = ({ depth, market }) => {
  const count = Math.floor((depth - 3) / 4);
  return [-1, 1].flatMap((side) => Array.from({ length: count }, (_, i) => ({ side, z: (i - (count - 1) / 2) * 4, isBed: market ? (i + (side > 0 ? 3 : 1)) % 4 === 0 : (i + (side > 0 ? 1 : 0)) % 2 === 0 })));
};
export const listBeds = (/** @type {Alley} */ alley) => shareOutSides(alley).filter(({ isBed }) => isBed);
export const listStalls = (/** @type {Alley} */ alley) => shareOutSides(alley).filter(({ isBed }) => !isBed);
/** z of the lantern posts of a boulevard. @param {Alley} alley */
export const listLanterns = ({ depth }) => {
  const count = Math.max(1, Math.round((depth - 4) / CITY.boulevard.every));
  return Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * (depth - 2));
};

/** x of the plot beside an alley. @param {Alley} alley @param {number} side -1 = left, 1 = right @param {number} z along the alley */
export const alleySide = ({ sides, depth }, side, z) => lerp(sides[side > 0 ? 1 : 0], sides[side > 0 ? 3 : 2], clamp((z + depth / 2) / depth, 0, 1));
/** Width of the path through a pretty alley. @param {Alley} alley */
export const alleyWay = ({ sides, width }) => clamp(Math.min(sides[1] - sides[0], sides[3] - sides[2], width - 0.5), 0.8, 1.6);

/** The direction halfway between two. @param {number} a @param {number} b */
const averageTurn = (a, b) => Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b));

// ============================================================================
// LAND
// ============================================================================

export const POND_LEVEL = -0.38; // metres above the streets of its city; the land lies at -0.15
/** How far a spot lies from the middle of a pond or grove: 1 = on its edge. @param {{ x: number, z: number, halfX: number, halfZ: number }} ellipse @param {number} x @param {number} z */
const shareOf = (ellipse, x, z) => Math.hypot((x - ellipse.x) / ellipse.halfX, (z - ellipse.z) / ellipse.halfZ);

/** How deep the land is dug out for a pond at a spot, in metres. @param {Layout} layout @param {number} x @param {number} z */
export function pondAt({ places }, x, z) {
  let deep = 0;
  for (const own of places) for (const pond of own.ponds) {
    const spot = placeFrom(own, x, z);
    deep = Math.max(deep, pond.deep * smooth(clamp((1.06 - shareOf(pond, spot.x, spot.z)) / 0.45, 0, 1)));
  }
  return deep;
}

/** The wild plants of a place, such as those of the botanical reserve. @param {Place} place */
function growGroves(place) {
  const random = createRandom(place.seed ^ 0x51ab);
  const { ponds, clear, groves } = place;
  return groves.flatMap(({ x, z, halfX, halfZ, every, size, where, plants }) => {
    /** @type {{ x: number, z: number, id: number, size: number, random: number }[]} */
    const grown = [];
    for (let left = (halfX * halfZ * 4 * 1.6) / every ** 2; left > 0; left--) {
      const spot = { x: x + (random() * 2 - 1) * halfX, z: z + (random() * 2 - 1) * halfZ };
      const [id, own, chance] = [pick(plants, random), size * lerp(0.8, 1.15, random()), random()];
      // 0 = in the middle of the nearest pond, 1 = at its shore.
      const wet = Math.min(9, ...ponds.map((pond) => shareOf(pond, spot.x, spot.z)));
      if (shareOf({ x, z, halfX, halfZ }, spot.x, spot.z) > (where ? 1 : 1.35) || (where === 0 ? wet < 1.06 : where === 1 ? wet < 0.8 || wet > 1.02 : wet > 0.72)) continue;
      if (clear.some(([x0, x1, z0, z1]) => spot.x > x0 && spot.x < x1 && spot.z > z0 && spot.z < z1)) continue;
      const [x0, x1, z0, z1] = place.area;
      if (spot.x < x0 + 2 || spot.x > x1 - 2 || spot.z < z0 + 2 || spot.z > z1 - 2 || grown.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < every * 0.75)) continue;
      grown.push({ ...spot, id, size: own, random: chance });
    }
    return grown.map((plant) => ({ ...plant, ...placeAt(place, plant.x, plant.z), up: where === 2 ? POND_LEVEL : where ? POND_LEVEL - 0.25 : -CITY.sink - 0.05 }));
  });
}

/** Levels the ground under cities, and marks it as covered.
 * @param {City[]} cities @param {Float32Array} heights changed in place @param {import('./proceduralGenerator.js').Grid} grid @param {Float32Array | null} inside changed too: metres under something that hides the ground */
export function levelGround(cities, heights, { side, spacing, startX, startZ, shifts }, inside) {
  for (const city of cities) {
    const layout = layOutCity(city);
    const reach = layout.radius + CITY.shoulder + CITY.blend;
    const [x0, x1] = [city.x - reach, city.x + reach].map((x) => clamp(Math.round((x - startX) / spacing), 0, side - 1));
    const [z0, z1] = [city.z - reach, city.z + reach].map((z) => clamp(Math.round((z - startZ) / spacing), 0, side - 1));
    for (let row = z0; row <= z1; row++) for (let column = x0; column <= x1; column++) {
      const spot = row * side + column;
      const { x, z } = toCity(city, startX + column * spacing + (shifts ? shifts[spot * 2] : 0), startZ + row * spacing + (shifts ? shifts[spot * 2 + 1] : 0));
      const within = layout.depthAt(x, z);
      const pond = layout.places.length ? pondAt(layout, x, z) : 0;
      // Where houses build jetties, the land ends in a steep bank right behind them.
      const away = smooth(clamp(city.dock ? -within / CITY.bank : (-within - CITY.shoulder) / CITY.blend, 0, 1));
      if (away === 1) continue;
      heights[spot] = lerp(city.y - CITY.sink - pond, heights[spot], away);
      if (inside) inside[spot] = Math.max(inside[spot], layout.places.length ? layout.depthAt(x, z, true) : within);
    }
  }
}

/** Where no wild plants may grow: on the ground of pyramids and parks, and around jetties. @param {City[]} cities @returns {(x: number, z: number) => boolean} for a spot of the world */
export function keepClear(cities) {
  const layouts = cities.map((city) => ({ city, ...layOutCity(city) })).filter(({ city, places }) => city.dock || places.some(({ isPaved }) => !isPaved));
  return (x, z) => layouts.some(({ city, places, lots, radius }) => {
    if (Math.hypot(x - city.x, z - city.z) > radius + city.dock) return false;
    const spot = toCity(city, x, z);
    return places.some((place) => {
      const own = placeFrom(place, spot.x, spot.z);
      const [x0, x1, z0, z1] = place.area;
      return own.x > x0 && own.x < x1 && own.z > z0 && own.z < z1;
    }) || lots.some((lot) => {
      if (!lot.dock) return false;
      const own = placeFrom(lot, spot.x, spot.z);
      return Math.abs(own.x) < 4 && own.z < 0 && own.z > -lot.depth / 2 - lot.dock - 2;
    });
  });
}

/** Where all trees and bushes of a city stand, in the world: in planters, in gardens, on roundabouts and between the houses. @param {City} city @returns {{ x: number, y: number, z: number, id: number, size: number, random: number }[]} */
export function listCityPlants(city) {
  const { planters, gardens, greenery, places, network: { islands } } = layOutCity(city);
  const { planter, garden } = CITY;
  /** @param {{ x: number, z: number }} spot @param {number} up @param {number} id @param {number} size @param {number} random */
  const plant = ({ x, z }, up, id, size, random) => ({ ...fromCity(city, x, z), y: city.y + up, id, size, random: random % 1 });
  const list = planters.flatMap((own) => own.plants.map((id, i) => plant(placeAt(own, [0, -1, 1][i] * planter.bushAt, 0), CITY.kerb, id, i ? planter.bushSize : planter.treeSize, own.random + i * 0.31)));
  for (const place of places) list.push(...growGroves(place).map(({ x, z, up, id, size, random }) => plant({ x, z }, up, id, size, random)));
  for (const place of places) for (const [i, { x, z, up, id, size, count, stepX, stepZ, isPair }] of place.trees.entries()) for (let n = 0; n < count; n++) for (const side of isPair ? [1, -1] : [1]) {
    const chance = (Math.sin(i * 12.9 + n * 78.2 + side * 3.7) * 43758.5) % 1;
    list.push(plant(placeAt(place, side * (x + n * stepX), z + n * stepZ), up, id, size * (1 + chance * 0.12), Math.abs(chance)));
  }
  list.push(...greenery.map(({ x, z, id, size, random }) => plant({ x, z }, 0.1, id, size, random)));
  if (!city.trees.length || !city.shrubs.length) return list;
  const random = createRandom(city.seed ^ 0x13579);
  for (const island of islands) list.push(plant(island, 0.4, pick(city.trees, random), 0.85, random()));
  for (const own of gardens) {
    const [halfX, halfZ] = [own.width / 2 - garden.edge, own.depth / 2 - garden.edge];
    if (own.width <= 8) { // the corner of a block, or a gap in a row
      list.push(plant(own, CITY.kerb, pick(city.trees, random), 0.7, random()));
      continue;
    }
    list.push(plant(own, CITY.kerb + 0.4, pick(city.trees, random), garden.treeSize, random()));
    for (const sideX of [-1, 1]) for (const sideZ of [-1, 1]) {
      const spot = (/** @type {number} */ x, /** @type {number} */ z) => placeAt(own, sideX * halfX * x, sideZ * halfZ * z);
      list.push(plant(spot(0.72, 0.7), CITY.kerb + 0.1, pick(city.trees, random), 0.8, random()));
      for (const [x, z] of [[0.3, 0.84], [0.5, 0.88], [0.9, 0.4], [0.88, 0.9]]) list.push(plant(spot(x, z), CITY.kerb + 0.1, pick(city.shrubs, random), 0.8, random()));
    }
  }
  return list;
}
