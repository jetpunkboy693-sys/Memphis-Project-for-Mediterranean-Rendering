// City layout: turns the plan of a city into everything that stands in it: streets, plots, alleys, gardens, planters, streetlights and traffic lights.
// Grid streets have blocks between them, divided into a grid of cells; every house is mapped to some of those cells. Winding streets have strips of cells along both sides.
// No three.js here: the background worker uses it to level the land under a city and to plant its trees, and cities.js to draw it.
// All places are in the city's own metres: from its middle, before it is turned.
import { pick } from './blocks.js';
import { CITY, HOUSE, PLANTS } from './config.js';
import { BLOCK } from './cityDecompresser.js';
import { bendLine, clearEnds, findNearest, greenHeight, joinRoads, spotOnEdge } from './roads.js';
import { nameStreet } from './names.js';
import { clamp, createRandom, lerp, smooth } from './shorthands.js';

/** @typedef {import('./cityDecompresser.js').City} City */
/** @typedef {import('./blocks.js').Rect} Rect */
/** A thing that is turned: its front looks to +z before that. @typedef {{ x: number, z: number, turn: number }} Stand */
/** cells: how many cells of the grid it takes, along the street and away from it. special: number of a special building, or -1. reach: metres from its front to the sidewalk, where a street bends away from it. seed: for everything about its house. @typedef {Stand & { width: number, depth: number, cells: number[], special: number, reach: number, seed: number }} Lot */
/** @typedef {Stand & { width: number, depth: number, seed: number }} Garden */
/** sort: 'path' = a green path between two houses, 'boulevard' = for people, behind the houses of a grid block, 'gap' = a narrow alley between two houses, with bins and boxes. It runs along its own z, with its entrance at +z.
 * sides: x of the plots on its left and right at its far end, and then the same at its entrance. reach: metres from its entrance to the sidewalk. isMarket: a boulevard with stalls. @typedef {Stand & { width: number, depth: number, sort: 'path' | 'boulevard' | 'gap', isMarket?: boolean, sides: number[], reach: number, seed: number }} Alley */
/** It lies along its own x. plants: 16-bit numbers of its tree and its two bushes. @typedef {Stand & { plants: number[], random: number }} Planter */
/** phase: 0 or 1; streets that cross have different ones. @typedef {Stand & { phase: number }} Signal */
/** Two lantern posts of a boulevard, which stand on both sides of its middle along their own z. @typedef {Stand} Lanterns */
/** Where a post could stand with the names of two streets. turn: along the first one. other: how much further the second one is turned. @typedef {Stand & { names: string[], other: number }} Corner */
/** A parking bay. Its front is the street. @typedef {Stand & { width: number, depth: number }} Bay */
/** A tree or bush that stands by itself. @typedef {{ x: number, z: number, id: number, size: number, random: number }} Greenery */
/** Something from landmarks.bin, on paved ground of its own. width, depth: of that ground. isScattered: chance put it on this plot, and nobody else. isFlipped: mirrored from left to right. layout: which of its two layouts of furniture it has. isOpen: a court or pool between lawns. reach: as for a lot. @typedef {Stand & { number: number, width: number, depth: number, seed: number, area: number[], trees: import('./cityDecompresser.js').Tree[], isScattered: boolean, isFlipped: boolean, layout: number, isOpen: boolean, reach: number }} Place */
/** blocks: the paved ground between grid streets. @typedef {{ network: import('./roads.js').Network, blocks: Rect[], lots: Lot[], gardens: Garden[], places: Place[], alleys: Alley[], planters: Planter[], lights: Stand[], signals: Signal[], lanterns: Lanterns[], bays: Bay[], greenery: Greenery[], streets: Map<string, string>, corners: Corner[], radius: number, bounds: Rect,
 *   depthOfGround: (x: number, z: number) => number, depthAt: (x: number, z: number) => number, groundAt: (x: number, z: number) => number | null, greenAt: (x: number, z: number) => number | null }} Layout */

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

/** Lines of all streets of a grid, and the blocks between them. Their widths follow from the seed. @param {import('./cityDecompresser.js').Grid} grid @param {number} between metres from the middle of a street to a block @param {() => number} random @param {number} number of the grid */
function spreadGrid({ x, z, columns, rows, plan }, between, random, number) {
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
  for (let row = 0; row <= rows; row++) for (let column = 0; column < columns; column++) if (isUsed(column, row) || isUsed(column, row - 1)) lines.push({ isBend: false, street: `cross ${number} ${row}`, points: [{ x: xs[column], z: zs[row] }, { x: xs[column + 1], z: zs[row] }] });
  for (let column = 0; column <= columns; column++) for (let row = 0; row < rows; row++) if (isUsed(column, row) || isUsed(column - 1, row)) lines.push({ isBend: false, street: `long ${number} ${column}`, points: [{ x: xs[column], z: zs[row] }, { x: xs[column], z: zs[row + 1] }] });
  const blocks = plan.flatMap((kind, i) => {
    const [column, row] = [i % columns, Math.floor(i / columns)];
    return kind === BLOCK.empty ? [] : [{ kind, cells: wide[column], x0: xs[column] + between, x1: xs[column + 1] - between, z0: zs[row] + between, z1: zs[row + 1] - between }];
  });
  return { lines, blocks };
}

/** wide: in cells. own: what stands there, if it is no house. @typedef {{ wide: number, own?: import('./cityDecompresser.js').Choice }} Part */
/** Shares out the cells of one row of a block: for houses, for other buildings, and 1 for a narrow way between two of them. @param {number} cells @param {() => number} random @param {(fits: (width: number) => boolean) => import('./cityDecompresser.js').Choice | undefined} choose another building than a house, or none */
function shareOutCells(cells, random, choose) {
  /** @type {Part[]} */
  const parts = [];
  for (let left = cells; left > 0;) {
    const isGood = (/** @type {number} */ wide) => wide === left || left - wide === 1 || left - wide >= 3;
    const own = choose((width) => isGood(Math.ceil(width / CITY.cell)));
    const fits = CITY.grid.houses.filter(isGood);
    const wide = own ? Math.ceil((own.area[1] - own.area[0]) / CITY.cell) : left >= 3 && fits.length ? pick(fits, random) : 1;
    parts.push({ wide, own });
    left -= wide;
  }
  // The narrow way goes anywhere between the houses.
  const narrow = parts.findIndex(({ wide }) => wide === 1);
  if (narrow >= 0) parts.splice(1 + Math.floor(random() * Math.max(1, parts.length - 2)), 0, ...parts.splice(narrow, 1));
  return parts;
}

// ============================================================================
// LAYOUT
// ============================================================================

/** @param {City} city @returns {Layout} */
function createLayout({ road, sidewalk, seed, trees, shrubs, grids, bends, sites, mix }) {
  const [half, cell] = [road / 2, CITY.cell];
  const between = half + sidewalk;
  const random = createRandom(seed * 7919 + 5);
  const seedOf = (/** @type {number} */ number) => Math.imul(seed + 1, 0x27d4eb2d) ^ Math.imul(number + 1, 0x165667b1);
  const spread = grids.map((grid, i) => spreadGrid(grid, between, random, i));
  const network = joinRoads([...spread.flatMap(({ lines }) => lines), ...bends.map(({ handles, isBare }, i) => ({ isBend: true, isBare, street: `${isBare ? 'grand' : 'winding'} ${i}`, points: bendLine(handles, CITY.winding.step) }))], half, sidewalk, random);
  const { findRoad } = network;

  /** @type {Lot[]} */
  const lots = [];
  /** @type {Garden[]} */
  const gardens = [];
  /** @type {Alley[]} */
  const alleys = [];
  /** @type {Greenery[]} */
  const greenery = [];
  const blocks = spread.flatMap((grid) => grid.blocks);
  /** @type {Place[]} */
  const places = sites.map((site, i) => ({ ...site, width: site.area[1] - site.area[0], depth: site.area[3] - site.area[2], seed: seedOf(9000 + i), isScattered: false, isFlipped: false, layout: 1, isOpen: false, reach: 0 }));
  /** Metres from a spot to the edge of a place's ground; below 0 outside. @param {Place} own @param {number} x @param {number} z */
  const depthIn = (own, x, z) => {
    const spot = placeFrom(own, x, z);
    return Math.min(spot.x - own.area[0], own.area[1] - spot.x, spot.z - own.area[2], own.area[3] - spot.z);
  };

  /** Is that the paving between the front of a place and the sidewalk, where a street bends away from it? @param {Place} own @param {number} x @param {number} z */
  const isBefore = (own, x, z) => {
    if (!own.reach) return false;
    const spot = placeFrom(own, x, z);
    return spot.x > own.area[0] && spot.x < own.area[1] && spot.z > own.area[3] - 0.1 && spot.z < own.area[3] + own.reach + 0.3;
  };

  /** Metres from the front of a plot or an alley to the sidewalk, over all of its width: in a bend they stand a bit back. @param {Stand & { depth: number }} stand @param {number} wide */
  const reachStreet = (stand, wide) => Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => {
    let more = 0;
    for (; more < 6; more += 0.1) {
      const spot = placeAt(stand, x * wide, stand.depth / 2 + more);
      if (findRoad(spot.x, spot.z).away < between - 0.05) break;
    }
    return more;
  }));

  // --- Which building stands on a plot? Chance decides, by the weights in the city file. What is there often already comes less often, and what is missing more often, so that every city has some of each kind ---
  const luck = createRandom(seed * 104729 + 11);
  /** @type {Map<number, number>} */
  const used = new Map();
  /** @param {(choice: import('./cityDecompresser.js').Choice) => boolean} fits */
  const draw = (fits) => {
    const list = mix.choices.filter(fits).map((choice) => ({ choice, weight: used.has(choice.number) ? choice.weight ** 2 / (choice.weight + (used.get(choice.number) ?? 0)) : choice.weight * 3 }));
    let at = luck() * list.reduce((sum, { weight }) => sum + weight, 0);
    const found = list.find(({ weight }) => (at -= weight) < 0)?.choice;
    if (found) used.set(found.number, (used.get(found.number) ?? 0) + 1);
    return found;
  };
  const widthOf = (/** @type {{ area: number[] }} */ { area }) => area[1] - area[0];
  /** Sets a building on a plot, with its front at the front of it. @param {import('./cityDecompresser.js').Choice} own @param {Stand} plot @param {number} width @param {number} depth */
  const settleOn = ({ number, area, trees: ownTrees, isOpen }, plot, width, depth) => {
    const front = area[3];
    const own = seedOf(9000 + places.length);
    // Copies take turns, so that the first four of each kind all differ.
    const copy = (used.get(number) ?? 1) - 1 + number;
    const [isFlipped, layout] = [Math.floor(copy / 2) % 2 === 1, 1 + (copy % 2)];
    places.push({ ...placeAt(plot, 0, depth / 2 - front), turn: plot.turn, number, isFlipped, layout, trees: isFlipped ? ownTrees.map((tree) => ({ ...tree, x: -tree.x, stepX: -tree.stepX })) : ownTrees, width, depth, area: [-width / 2, width / 2, front - depth, front], seed: own, isScattered: true, isOpen, reach: 0 });
    return places[places.length - 1];
  };

  // --- Blocks between grid streets: two rows of houses, back to back, with an alley between them ---
  for (const { kind, cells, x0, x1, z0, z1 } of blocks) {
    const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    if (kind === BLOCK.garden) {
      gardens.push({ ...middle, turn: 0, width: x1 - x0, depth: z1 - z0, seed: seedOf(1000 + gardens.length) });
      continue;
    }
    if (kind === BLOCK.play) {
      // As many courts, pools and markets side by side as fit, each another one. They share the block, and the lawn around them.
      /** @type {import('./cityDecompresser.js').Choice[]} */
      const chosen = [];
      // Where a roundabout takes a corner, a strip with a small garden keeps them away from it.
      let [left, right] = [x0, x1];
      for (const side of [-1, 1]) {
        const [north, south] = [z0, z1].map((z) => Number(findRoad(side < 0 ? x0 : x1, z).away < between - 0.2));
        if (!north && !south) continue;
        gardens.push({ x: side < 0 ? x0 + cell / 2 : x1 - cell / 2, z: middle.z + (north - south) * 2, turn: 0, width: cell, depth: z1 - z0 - (north + south) * 4, seed: seedOf(1000 + gardens.length) });
        if (side < 0) left += cell;
        else right -= cell;
      }
      for (let free = right - left; ; free -= widthOf(chosen[chosen.length - 1])) {
        const own = draw((choice) => choice.isOpen && !chosen.includes(choice) && widthOf(choice) <= free);
        if (!own) break;
        chosen.push(own);
      }
      const [wide, depth] = [chosen.reduce((sum, own) => sum + widthOf(own), 0), z1 - z0];
      let from = left;
      for (const own of chosen) {
        const width = (widthOf(own) / wide) * (right - left);
        settleOn(own, { x: from + width / 2, z: middle.z, turn: 0 }, width, depth);
        // Shade at the back, where the lawn is.
        if (trees.length && depth - (own.area[3] - own.area[2]) > 5) for (const share of [0.25, 0.75]) greenery.push({ x: from + width * share, z: z0 + 2.8, id: pick(trees, luck), size: lerp(0.6, 0.8, luck()), random: luck() });
        from += width;
      }
      continue;
    }
    const deep = CITY.grid.row * cell;
    const boulevard = seedOf(2000 + alleys.length);
    alleys.push({ ...middle, turn: Math.PI / 2, width: CITY.grid.alley * cell, depth: x1 - x0, sort: 'boulevard', isMarket: luck() < CITY.boulevard.markets, sides: [], reach: 0, seed: boulevard });
    const choose = (/** @type {(width: number) => boolean} */ fits) => (luck() < mix.shares[0] ? draw((choice) => !choice.isOpen && fits(widthOf(choice))) : undefined);
    for (const looks of [-1, 1]) {
      const z = looks > 0 ? z1 - deep / 2 : z0 + deep / 2;
      const turn = looks > 0 ? 0 : Math.PI;
      /** Does a roundabout take the corner? @param {number} x */
      const isCut = (x) => findRoad(x, looks > 0 ? z1 : z0).away < between - 0.2;
      const [first, last] = [Number(isCut(x0)), cells - Number(isCut(x1))];
      for (const at of [0, cells - 1]) if (at < first || at >= last) gardens.push({ x: x0 + (at + 0.5) * cell, z: z - looks * 2, turn, width: cell, depth: deep - 4, seed: seedOf(1000 + gardens.length) });
      // A special building stands in the middle of the row that looks south.
      const special = kind >= BLOCK.special && looks > 0 ? kind - BLOCK.special : -1;
      const own = special >= 0 ? 5 : 0;
      const side = Math.floor((last - first - own) / 2);
      const parts = own ? [...shareOutCells(side, random, choose), { wide: -own }, ...shareOutCells(last - first - own - side, random, choose)] : shareOutCells(last - first, random, choose);
      let at = first;
      let wasHouse = false; // or something else whose walls stand at the edge of its plot
      for (const { wide: part, own: building } of parts) {
        const wide = Math.abs(part);
        const isHouse = wide > 2 && (!building || building.isFull);
        const x = x0 + (at + wide / 2) * cell;
        if (wide === 1) alleys.push({ x, z, turn, width: cell, depth: deep, sort: 'path', sides: [-cell / 2, cell / 2, -cell / 2, cell / 2], reach: 0, seed: seedOf(2000 + alleys.length) });
        else if (wide === 2) gardens.push({ x, z, turn, width: cell * 2, depth: deep, seed: seedOf(1000 + gardens.length) });
        else {
          // Between two houses next to each other there is a narrow alley.
          if (wasHouse && isHouse) {
            const middle = placeAt({ x: x0 + at * cell, z, turn }, 0, deep / 2 - HOUSE.setback - CITY.gap.depth / 2);
            const half = HOUSE.margin;
            alleys.push({ ...middle, turn, width: half * 2, depth: CITY.gap.depth, sort: 'gap', sides: [-half, half, -half, half], reach: 0, seed: seedOf(5000 + alleys.length) });
          }
          if (building) {
            settleOn(building, { x, z, turn }, wide * cell, deep);
            // Behind a store there is room for bins and boxes.
            const room = deep - (building.area[3] - building.area[2]);
            if (building.isFull && room > 2.2) alleys.push({ ...placeAt({ x, z, turn }, 0, -deep / 2 + room - 0.3), turn: turn + Math.PI / 2, width: 1.5, depth: Math.min(CITY.gap.depth, widthOf(building) - 2), sort: 'gap', sides: [-0.75, 0.75, -0.75, 0.75], reach: 0, seed: seedOf(5000 + alleys.length) });
          } else lots.push({ x, z, turn, width: wide * cell, depth: deep, cells: [wide, CITY.grid.row], special: part < 0 ? special : -1, reach: 0, seed: seedOf(lots.length) });
        }
        wasHouse = isHouse;
        at += wide;
      }
    }
  }

  // Every second pair lights the ground; the others only glow, which is enough so close together.
  const lanterns = alleys.flatMap((alley) => (alley.sort === 'boulevard' ? listLanterns(alley).filter((_, i) => i % 2 === 0).map((z) => ({ ...placeAt(alley, 0, z), turn: alley.turn + Math.PI / 2 })) : []));

  // --- Plots along winding streets. Each finds its place by itself: turned like the street there, and clear of everything else ---
  const obstacles = blocks.map(({ x0, x1, z0, z1 }) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, turn: 0, width: x1 - x0, depth: z1 - z0 }));
  for (const own of places) obstacles.push({ ...placeAt(own, (own.area[0] + own.area[1]) / 2, (own.area[2] + own.area[3]) / 2), turn: own.turn, width: own.width, depth: own.depth });
  const { houses, depths, gap: [narrowest, widest] } = CITY.winding;
  const built = network.edges.filter(({ isBend }) => isBend);
  for (const edge of built) for (const side of edge.isBare ? [] : [-1, 1]) {
    const [clearStart, clearEnd] = clearEnds(edge);
    /** @type {Lot | null} */
    let before = null;
    let along = clearStart + 1;
    while (along < edge.length - clearEnd - 9) {
      const own = luck() < mix.shares[1] ? draw((choice) => !choice.isOpen && widthOf(choice) <= CITY.winding.widest) : undefined;
      const [wide, deep] = own ? [widthOf(own) / cell, (own.area[3] - own.area[2]) / cell] : [pick(houses, random), pick(depths, random)];
      const [width, depth] = [wide * cell, deep * cell];
      const fits = (/** @type {number} */ push) => {
        const { x, z, wayX, wayZ } = spotOnEdge(edge, along + width / 2, side * (between + push + depth / 2));
        // Its front looks at the street.
        const lot = { x, z, turn: Math.atan2(wayZ * side, -wayX * side), width, depth, cells: [wide, deep], special: -1, reach: 0, seed: seedOf(lots.length) };
        for (let i = 0; i <= 6; i++) for (const [atX, atZ] of [[i / 6 - 0.5, 0.5], [i / 6 - 0.5, -0.5], [-0.5, i / 6 - 0.5], [0.5, i / 6 - 0.5]]) {
          const spot = placeAt(lot, atX * width, atZ * depth);
          if (findRoad(spot.x, spot.z).away < between - 0.15) return null;
        }
        return [...lots, ...obstacles].some((other) => Math.hypot(other.x - x, other.z - z) < (other.width + other.depth + width + depth) / 2 && collide(lot, other, 0.8)) ? null : lot;
      };
      const lot = along + width > edge.length - clearEnd + 2 ? null : fits(0.05) ?? fits(0.7) ?? fits(1.5);
      if (!lot) {
        if (own) used.set(own.number, (used.get(own.number) ?? 1) - 1);
        along += 1.5;
        continue;
      }
      lot.reach = reachStreet(lot, width);
      if (own) {
        settleOn(own, lot, width, depth).reach = lot.reach;
        obstacles.push({ x: lot.x, z: lot.z, turn: lot.turn, width, depth });
      } else lots.push(lot);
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
          const plants = { plants: [pick(trees, random), shrub, shrub], random: random() };
          // Nothing hides the middle of a landmark from those who come to it.
          const spot = spotOnEdge(edge, along, side * beside);
          const isInFront = places.some((place) => {
            const own = placeFrom(place, spot.x, spot.z);
            if (place.isScattered) return Math.abs(own.x) < 2.6 && own.z > 0 && own.z < place.area[3] + 6; // only the door stays free
            return Math.abs(own.x) < Math.min(CITY.openFront[0], place.width * 0.4) && own.z > 0 && own.z < place.area[3] + CITY.openFront[1];
          });
          if (!isInFront) planters.push({ ...standBeside(edge, along, side * beside), ...plants });
        }
        // Lights stand on the edge between street and sidewalk, in turn on the left and on the right.
        if (i < count - 1 && (i % 2 === 0) === side > 0) {
          take(edge, side, along + planter.every / 2, 0.3);
          const light = standBeside(edge, along + planter.every / 2, side * (half + 0.24));
          // None right in front of a landmark's entrance.
          if (!places.some((place) => place.width > 40 && Math.abs(placeFrom(place, light.x, light.z).x) < 5)) lights.push(light);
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
          const bay = { ...standBeside(edge, middle, side * (half + parking.deep / 2)), width: long, depth: parking.deep };
          // On the inner side of a bend there is less room than along the middle of the street.
          if (!planters.some((own) => Math.hypot(own.x - bay.x, own.z - bay.z) < 14 && collide(bay, { ...own, width: planter.long, depth: planter.wide + 1 }, 0.1))) {
            edge.bays.push({ side, from: middle - long / 2, to: middle + long / 2 });
            bays.push(bay);
          }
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
  for (const edge of built) for (const side of [-1, 1]) for (let along = 6; along < edge.length - 6; along += 6.5) {
    const spot = spotOnEdge(edge, along + random() * 3, side * (between + lerp(2.2, ground - 3, random())));
    const isTree = random() < 0.4;
    const [id, size, own] = [trees.length && shrubs.length ? pick(isTree ? trees : shrubs, random) : 0, isTree ? lerp(0.7, 1, random()) : lerp(0.7, 1.1, random()), random()];
    if (!id || findRoad(spot.x, spot.z).away < between + 1.2 || depthOfGreen(spot.x, spot.z) < 3) continue;
    if (places.some((place) => depthIn(place, spot.x, spot.z) > -1)) continue; // landmarks bring trees of their own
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
        const put = (/** @type {number} */ atZ, /** @type {boolean} */ isBig) => {
          const id = pick(isBig ? trees : shrubs, own);
          greenery.push({ ...placeAt(alley, side * (alley.width / 2 - (isBig ? 1.15 : 0.95)), atZ), id, size: isBig ? Math.min(lerp(0.5, 0.64, own()), 1.9 / crownOf(id)) : lerp(0.45, 0.65, own()), random: own() });
        };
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

  // --- Names of all streets, and the corners where a post could show two of them. cities.js puts one up where many big buildings stand close together ---
  const namer = createRandom(seed * 15485863 + 3);
  /** @type {Set<string>} */
  const named = new Set();
  const streets = new Map([...new Set(network.edges.map(({ street }) => street))].filter(Boolean).sort().map((street) => [street, nameStreet(/** @type {import('./names.js').StreetSort} */ (street.split(' ')[0]), namer, named)]));
  /** @type {Corner[]} */
  const corners = network.nodes.flatMap((node) => {
    const ways = node.arms.filter(({ edge }) => !edge.island).map(({ edge, isStart }) => {
      const { wayX, wayZ } = spotOnEdge(edge, isStart ? 0 : edge.length);
      return { name: streets.get(edge.street) ?? '', x: isStart ? wayX : -wayX, z: isStart ? wayZ : -wayZ };
    });
    // Between two streets that meet at about a right angle, on the sidewalk.
    for (const a of ways) for (const b of ways) {
      const sine = a.x * b.z - a.z * b.x;
      if (a.name === b.name || sine < 0.8 || node.arms.some(({ edge }) => edge.island)) continue;
      const away = (half + 0.75) / sine;
      return [{ x: node.x + (a.x + b.x) * away, z: node.z + (a.z + b.z) * away, turn: Math.atan2(-a.z, a.x), names: [a.name, b.name], other: Math.atan2(-b.z, b.x) - Math.atan2(-a.z, a.x) }];
    }
    return [];
  });

  // --- How far it all reaches ---
  const spots = network.edges.flatMap(({ points }) => points);
  const bounds = { x0: Math.min(0, ...spots.map(({ x }) => x)), x1: Math.max(0, ...spots.map(({ x }) => x)), z0: Math.min(0, ...spots.map(({ z }) => z)), z1: Math.max(0, ...spots.map(({ z }) => z)) };
  const ends = places.flatMap((own) => [0, 1].flatMap((i) => [2, 3].map((n) => placeAt(own, own.area[i], own.area[n]))));
  const radius = Math.max(Math.max(0, ...spots.map(({ x, z }) => Math.hypot(x, z))) + between + ground, ...ends.map(({ x, z }) => Math.hypot(x, z) + 1));
  // Far from a street only a rough distance is needed, so a few spots stand for each one.
  const marks = network.edges.flatMap((edge) => Array.from({ length: Math.ceil(edge.length / 12) + 1 }, (_, i) => ({ ...spotOnEdge(edge, (edge.length * i) / Math.ceil(edge.length / 12)), isBend: edge.isBend })));

  return {
    network, blocks, lots, gardens, places, alleys, planters, lights, signals, lanterns, bays, greenery, streets, corners, radius, bounds, depthOfGround,
    depthAt(x, z) {
      let best = -Infinity;
      for (const own of places) best = Math.max(best, depthIn(own, x, z));
      for (const { x0, x1, z0, z1 } of blocks) best = Math.max(best, Math.min(x - x0, x1 - x, z - z0, z1 - z) + between);
      const { away, edge } = findRoad(x, z);
      if (edge) return Math.max(best, between - away, depthOfGreen(x, z));
      for (const mark of marks) best = Math.max(best, between + (mark.isBend ? ground : 0) - Math.hypot(x - mark.x, z - mark.z));
      return best;
    },
    /** Height of the grass beside winding streets, or null where there is none: on plots, paths and squares. */
    greenAt(x, z) {
      const green = depthOfGround(x, z);
      if (green < 0.8 || places.some((own) => Math.abs(own.x - x) + Math.abs(own.z - z) < 500 && depthIn(own, x, z) > -0.2 - own.reach) || blocks.some((own) => x > own.x0 && x < own.x1 && z > own.z0 && z < own.z1) || findRoad(x, z).away < between + 0.45) return null; // blades lean over, so they stay a bit away from every sidewalk
      const isTaken = [...lots, ...alleys].some((own) => {
        if (Math.abs(own.x - x) + Math.abs(own.z - z) > 34) return false;
        const spot = placeFrom(own, x, z);
        return Math.abs(spot.x) < own.width / 2 + 0.15 && Math.abs(spot.z) < own.depth / 2 + own.reach + 0.15;
      });
      return isTaken ? null : greenHeight(green);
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
      if (away < between || blocks.some(({ x0, x1, z0, z1 }) => x >= x0 && x <= x1 && z >= z0 && z <= z1) || places.some((own) => depthIn(own, x, z) > -0.02 || isBefore(own, x, z))) return CITY.kerb;
      const green = depthOfGreen(x, z);
      return green > 0 ? greenHeight(green) : null;
    },
  };
}

/** Metres from the trunk of a full-grown plant to the tips of its leaves, about. @param {number} id */
function crownOf(id) {
  const { trunk, crown: { kind, long, radius = 0 } } = PLANTS.find((plant) => plant.id === id) ?? PLANTS[0];
  return (trunk?.reach ?? 0) + radius + long * (kind === 'fronds' ? 0.85 : 0.4);
}

/** Beds along a boulevard, and the free places between them where stalls can stand later. They take turns on both sides, so that there is always one of each. @param {Alley} alley @returns {{ side: number, z: number, isBed: boolean }[]} */
const shareOutSides = ({ depth }) => {
  const count = Math.floor((depth - 3) / 4);
  return [-1, 1].flatMap((side) => Array.from({ length: count }, (_, i) => ({ side, z: (i - (count - 1) / 2) * 4, isBed: (i + (side > 0 ? 1 : 0)) % 2 === 0 })));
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
      const away = smooth(clamp((-within - CITY.shoulder) / CITY.blend, 0, 1));
      if (away === 1) continue;
      heights[spot] = lerp(city.y - CITY.sink, heights[spot], away);
      if (inside) inside[spot] = Math.max(inside[spot], within);
    }
  }
}

/** Where all trees and bushes of a city stand, in the world: in planters, in gardens, on roundabouts and between the houses. @param {City} city @returns {{ x: number, y: number, z: number, id: number, size: number, random: number }[]} */
export function listCityPlants(city) {
  const { planters, gardens, greenery, places, network: { islands } } = layOutCity(city);
  const { planter, garden } = CITY;
  /** @param {{ x: number, z: number }} spot @param {number} up @param {number} id @param {number} size @param {number} random */
  const plant = ({ x, z }, up, id, size, random) => ({ ...fromCity(city, x, z), y: city.y + up, id, size, random: random % 1 });
  const list = planters.flatMap((own) => own.plants.map((id, i) => plant(placeAt(own, [0, -1, 1][i] * planter.bushAt, 0), CITY.kerb, id, i ? planter.bushSize : planter.treeSize, own.random + i * 0.31)));
  for (const place of places) for (const [i, { x, z, up, id, size, count, stepX, stepZ, isPair }] of place.trees.entries()) for (let n = 0; n < count; n++) for (const side of isPair ? [1, -1] : [1]) {
    const chance = Math.abs((Math.sin(i * 12.9 + n * 78.2 + side * 3.7) * 43758.5) % 1);
    list.push(plant(placeAt(place, side * (x + n * stepX), z + n * stepZ), up, id, size * (1 + chance * 0.1), chance));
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
