// House plans: decide what a building is like before a single block is made. This is the core of the building engine, and the same for every style.
// 1. The building is a grid of rooms, and every room cell has a number of stories. Leaving cells out makes an L or a U on the ground; making some lower makes an L that stands up.
// 2. The front door leads into a hall with the stairs. They climb through the halls above it, up to the terrace.
// 3. Every other room hangs on to a room nearer to the hall, by an opening in the wall between them. So every room can be reached.
// 4. Each room gets a purpose that suits its place: kitchens downstairs at the back, bedrooms at the end of the way, nothing to eat or sleep on in the hall.
// Everything follows from the plot and its seed. Places are in the building's own metres, with the front to +z.
import { HOUSE } from './config.js';
import { OUTSIDE } from './culling.js';
import { clamp, createRandom, lerp } from './shorthands.js';
import { pick } from './blocks.js';

/** @typedef {import('./blocks.js').Rect} Rect */
/** @typedef {import('./blocks.js').Opening} Opening */
/** @typedef {import('./blocks.js').Face} Face */
/** @typedef {import('./buildingDecompresser.js').Kind} Kind */
/** @typedef {import('./cityLayout.js').Lot} Lot */
/** @typedef {'hall' | 'landing' | 'shop' | 'kitchen' | 'dining' | 'living' | 'bedroom' | 'children' | 'bath' | 'study' | 'storage'} RoomType */
/** faces: its four walls, seen from inside. hasDining: people eat in this kitchen. kept: where nothing may stand. ways: spots in front of its openings, which must stay connected.
 * @typedef {{ number: number, column: number, row: number, floor: number, type: RoomType, hasDining: boolean, area: Rect, base: number, top: number, faces: (Face & { isOutside: boolean })[], parent: number, children: number, kept: Rect[], ways: { x: number, z: number }[] }} Room */
/** A wall with its outer face. inner, outer: the rooms on both sides, or OUTSIDE. top: where it ends. side: which way it looks. @typedef {Face & { thick: number, low: number, top: number, floor: number, inner: number, outer: number, side: 'front' | 'back' | 'left' | 'right' | 'inside' }} PlanWall */
/** Two flights with a landing between them. zone: all of it. middle: x of the wall between the flights. turn: z where the landing begins. way: 1 = the first flight is the one further to +x. @typedef {{ zone: Rect, middle: number, turn: number, way: number }} Stairs */
/** An open roof. level: on top of how many stories. @typedef {{ level: number, y: number, cells: { column: number, row: number }[] }} Terrace */
/** @typedef {{ random: () => number, kind: Kind, front: number, back: number, half: number, xs: number[], zs: number[], columns: number, rows: number, stories: number, heights: number[], hall: { column: number, row: number },
 *   ground: number, rooms: Room[], walls: PlanWall[], stairs: Stairs, terraces: Terrace[], door: Opening }} Plan */

/** Height of a floor above the streets. @param {number} floor */
export const levelOf = (floor) => HOUSE.ground + floor * (HOUSE.storey + HOUSE.slab);

// ============================================================================
// SHAPES
// Each one changes the grid of heights. The order is the number that buildings.bin stores: only ever add to the end.
// ============================================================================

/** @typedef {{ columns: number, rows: number, flip: boolean, set: (column: number, row: number, change: (height: number) => number) => void }} Sketch flip: mirrored */
/** What the building covers on the ground. Row 0 is at the back. @type {{ name: string, draw: (sketch: Sketch) => void }[]} */
export const GROUND_SHAPES = [
  { name: 'block', draw: () => {} },
  { name: 'corner', draw: ({ columns, flip, set }) => set(flip ? 0 : columns - 1, 0, () => 0) }, // an L, with its garden at the back
  { name: 'forecourt', draw: ({ columns, rows, flip, set }) => set(flip ? 0 : columns - 1, rows - 1, () => 0) }, // an L, with its court at the front
  { name: 'court', draw: ({ columns, rows, flip, set }) => { // a U around a court
    if (columns < 3) return set(flip ? 0 : 1, 0, () => 0);
    for (let row = 0; row < rows - 1; row++) for (let column = 1; column < columns - 1; column++) set(column, row, () => 0);
  } },
  { name: 'tee', draw: ({ columns, flip, set }) => { // a T
    if (columns < 3) return set(flip ? 0 : 1, 0, () => 0);
    set(0, 0, () => 0);
    set(columns - 1, 0, () => 0);
  } },
];
const lower = (/** @type {number} */ height) => height && Math.max(1, height - 1);
/** How it rises. */
export const UPPER_SHAPES = [
  { name: 'level', draw: () => {} },
  { name: 'side', draw: (/** @type {Sketch} */ { columns, rows, flip, set }) => { // an L standing up
    for (let column = 0; column < Math.floor(columns / 2); column++) for (let row = 0; row < rows; row++) set(flip ? column : columns - 1 - column, row, lower);
  } },
  { name: 'rear', draw: (/** @type {Sketch} */ { columns, set }) => { // the back is lower
    for (let column = 0; column < columns; column++) set(column, 0, lower);
  } },
  { name: 'tower', draw: (/** @type {Sketch} */ { columns, rows, flip, set }) => { // one corner at the front is higher than everything else
    for (let column = 0; column < columns; column++) for (let row = 0; row < rows; row++) if (column !== (flip ? 0 : columns - 1) || row !== rows - 1) set(column, row, lower);
  } },
];

/** Cells next to one. @param {number} column @param {number} row */
const beside = (column, row) => [[column, row + 1], [column - 1, row], [column + 1, row], [column, row - 1]];

/** Heights of all cells, and the cell with the front door. @param {Kind} kind @param {number} columns @param {number} rows @param {() => number} random */
function sketchShape(kind, columns, rows, random) {
  let stories = kind.stories[0] + Math.floor(random() * (kind.stories[1] - kind.stories[0] + 1));
  const at = (/** @type {number} */ column, /** @type {number} */ row) => row * columns + column;
  /** @param {number} ground @param {number} upper */
  const draw = (ground, upper) => {
    const heights = new Array(columns * rows).fill(stories);
    /** @type {Omit<Sketch, 'flip'>} */
    const sketch = { columns, rows, set: (column, row, change) => void (heights[at(column, row)] = change(heights[at(column, row)])) };
    UPPER_SHAPES[upper].draw({ ...sketch, flip: random() < 0.5 });
    GROUND_SHAPES[ground].draw({ ...sketch, flip: random() < 0.5 });
    return heights;
  };
  const [ground, upper] = [pick(kind.ground, random), pick(kind.upper, random)];
  let heights = draw(ground, upper);
  // A family needs at least two rooms besides the hall, and the highest part has to reach the street.
  const fits = () => {
    const front = heights.slice(at(0, rows - 1));
    const rooms = heights.reduce((sum, height) => sum + height, 0) - Math.max(...heights) - Number(kind.shop);
    return rooms >= 2 && front.includes(Math.max(...heights));
  };
  if (!fits()) {
    stories = Math.max(2, stories);
    heights = draw(0, upper);
    if (!fits()) heights = draw(0, 0);
  }
  const most = Math.max(...heights);
  const places = Array.from({ length: columns }, (_, column) => column).filter((column) => heights[at(column, rows - 1)] === most);
  const hall = { column: pick(places, random), row: rows - 1 };
  // What cannot be reached from the stairs on some floor ends below it.
  for (let floor = 1; floor < most; floor++) {
    const seen = new Set([at(hall.column, hall.row)]);
    for (const spot of seen) for (const [column, row] of beside(spot % columns, Math.floor(spot / columns))) {
      if (column >= 0 && row >= 0 && column < columns && row < rows && heights[at(column, row)] > floor) seen.add(at(column, row));
    }
    heights = heights.map((height, i) => (height > floor && !seen.has(i) ? floor : height));
  }
  return { heights, hall, stories: most };
}

// ============================================================================
// ROOMS
// ============================================================================

/** Which purposes come first, by how many rooms there are besides halls and the shop. Everything after the fourth is a bonus. @type {RoomType[]} */
const WANTED = ['kitchen', 'bedroom', 'living', 'dining', 'children', 'bath', 'study', 'bedroom', 'storage', 'living', 'children', 'study', 'storage', 'bedroom', 'bath', 'living', 'study'];

/** How well a room suits a purpose. @param {RoomType} type @param {Room} room @param {Room[]} rooms */
function rate(type, room, rooms) {
  const [isDown, isBack, isLeaf] = [Number(room.floor === 0), Number(room.row === 0), Number(room.children === 0)];
  const parent = rooms[room.parent]?.type;
  const isFirst = Number(parent === 'hall');
  if (type === 'kitchen') return isDown * 20 + isBack * 3 + isLeaf;
  if (type === 'dining') return isDown * 8 + Number(parent === 'kitchen' || rooms.some((other) => other.parent === room.number && other.type === 'kitchen')) * 5 + (1 - isLeaf) * 2;
  if (type === 'living') return isDown * 5 + isFirst * 3 + (1 - isLeaf) * 3;
  if (type === 'bath') return isLeaf * 5 + isBack;
  return (1 - isDown) * 6 + isLeaf * 4 + isBack * 2 - isFirst * isDown * 2; // somewhere to sleep or be alone
}

/** Gives every room its purpose. @param {Room[]} rooms @param {Kind} kind */
function shareOutRooms(rooms, kind) {
  const hall = rooms[0];
  if (kind.shop) {
    const shop = rooms.filter(({ floor, row, column, type }) => floor === 0 && row === hall.row && column !== hall.column && type === 'storage').sort((a, b) => Math.abs(a.column - hall.column) - Math.abs(b.column - hall.column))[0];
    if (shop) shop.type = 'shop';
  }
  const left = rooms.filter(({ type }) => type === 'storage');
  const wanted = WANTED.slice(0, left.length);
  for (const type of wanted) {
    const best = left.reduce((found, room) => (rate(type, room, rooms) > rate(type, found, rooms) ? room : found));
    best.type = type;
    left.splice(left.indexOf(best), 1);
  }
  if (!wanted.includes('dining')) for (const room of rooms) room.hasDining = room.type === 'kitchen';
}

// ============================================================================
// PLAN
// ============================================================================

/** Lines between the rooms: evenly spaced, and then moved a little. @param {number} from @param {number} to @param {number} count @param {number} last least size of the last part @param {() => number} random */
function spaceLines(from, to, count, last, random) {
  const lines = Array.from({ length: count + 1 }, (_, i) => lerp(from, to, i / count) + (i && i < count ? (random() - 0.5) * 0.4 : 0));
  const limit = to - last;
  if (count > 1 && lines[count - 1] > limit) for (let i = 1; i < count; i++) lines[i] = lerp(from, limit, i / (count - 1));
  return lines;
}

/** @param {Lot} lot @param {Kind} kind @returns {Plan} */
export function planHouse({ width, depth, seed }, kind) {
  const random = createRandom(seed);
  const { wall: thick, inner, storey, slab, stairs: { long, wide } } = HOUSE;
  const half = width / 2 - HOUSE.margin;
  const front = depth / 2 - HOUSE.setback;
  const deep = clamp((depth - HOUSE.setback) * lerp(kind.deep[0], kind.deep[1], random()), HOUSE.room * 2 + 0.6, depth - HOUSE.setback - HOUSE.margin);
  const back = front - deep;
  const columns = clamp(Math.floor((half * 2) / HOUSE.room), 2, 4);
  const rows = clamp(Math.floor(deep / HOUSE.room), 2, 3);
  const xs = spaceLines(-half, half, columns, 0, random);
  const zs = spaceLines(back, front, rows, HOUSE.hallDeep, random);
  const { heights, hall, stories } = sketchShape(kind, columns, rows, random);
  const heightAt = (/** @type {number} */ column, /** @type {number} */ row) => (column < 0 || row < 0 || column >= columns || row >= rows ? 0 : heights[row * columns + column]);

  // --- Rooms. The hall is number 0, and every parent comes before its children ---
  /** @type {Room[]} */
  const rooms = [];
  /** @type {Map<string, number>} */
  const numbers = new Map();
  for (let floor = 0; floor < stories; floor++) {
    const queue = [{ ...hall, parent: floor ? /** @type {number} */ (numbers.get(`${hall.column},${hall.row},${floor - 1}`)) : -1 }];
    for (const { column, row, parent } of queue) {
      const key = `${column},${row},${floor}`;
      if (numbers.has(key)) continue;
      const isHall = column === hall.column && row === hall.row;
      const edge = (/** @type {number} */ nextColumn, /** @type {number} */ nextRow) => (heightAt(nextColumn, nextRow) > floor ? inner / 2 : thick);
      const number = rooms.length;
      numbers.set(key, number);
      if (!isHall) rooms[parent].children++;
      rooms.push({
        number, column, row, floor, parent, children: 0, type: isHall ? (floor ? 'landing' : 'hall') : 'storage', hasDining: false, base: levelOf(floor), top: levelOf(floor) + storey, faces: [], kept: [], ways: [],
        area: { x0: xs[column] + edge(column - 1, row), x1: xs[column + 1] - edge(column + 1, row), z0: zs[row] + edge(column, row - 1), z1: zs[row + 1] - edge(column, row + 1) },
      });
      for (const [nextColumn, nextRow] of beside(column, row)) if (heightAt(nextColumn, nextRow) > floor) queue.push({ column: nextColumn, row: nextRow, parent: number });
    }
  }
  const roomAt = (/** @type {number} */ column, /** @type {number} */ row, /** @type {number} */ floor) => (heightAt(column, row) > floor ? /** @type {number} */ (numbers.get(`${column},${row},${floor}`)) : OUTSIDE);
  shareOutRooms(rooms, kind);

  // --- Stairs: in a corner at the back of the hall, against a wall to the outside if there is one. They end near the middle of the hall ---
  const { area } = rooms[0];
  const isOpen = (/** @type {number} */ side) => heightAt(hall.column + side, hall.row) > 0;
  const way = isOpen(1) === isOpen(-1) ? (random() < 0.5 ? 1 : -1) : isOpen(1) ? -1 : 1;
  const zone = { x0: way > 0 ? area.x1 - wide * 2 - 0.1 : area.x0, x1: way > 0 ? area.x1 : area.x0 + wide * 2 + 0.1, z0: area.z0, z1: area.z0 + long + HOUSE.stairs.landing };
  /** @type {Stairs} */
  const stairs = { zone, middle: (zone.x0 + zone.x1) / 2, turn: zone.z0 + HOUSE.stairs.landing, way };
  /** What is left of the hall beside the stairs. */
  const freeSide = way > 0 ? { from: area.x0, to: zone.x0 } : { from: zone.x1, to: area.x1 };

  // --- Walls ---
  /** @type {PlanWall[]} */
  const walls = [];
  const isHallCell = (/** @type {number} */ number) => rooms[number]?.column === hall.column && rooms[number]?.row === hall.row;
  /** @param {'x' | 'z'} along @param {number} line @param {number} from @param {number} to @param {number} floor @param {number} first the room on the lower side @param {number} second */
  const addPlanWall = (along, line, from, to, floor, first, second) => {
    if (first === OUTSIDE && second === OUTSIDE) return;
    const low = levelOf(floor);
    const common = { along, from, to, low, top: low + storey + slab, floor, openings: /** @type {Opening[]} */ ([]) };
    if (first !== OUTSIDE && second !== OUTSIDE) walls.push({ ...common, at: line + inner / 2, sign: 1, thick: inner, inner: first, outer: second, side: 'inside' });
    else if (first !== OUTSIDE) walls.push({ ...common, at: line, sign: 1, thick, inner: first, outer: OUTSIDE, side: along === 'x' ? 'front' : 'right' });
    else walls.push({ ...common, at: line, sign: -1, thick, inner: second, outer: OUTSIDE, side: along === 'x' ? 'back' : 'left' });
  };
  for (let floor = 0; floor < stories; floor++) {
    for (let row = 0; row <= rows; row++) for (let column = 0; column < columns; column++) addPlanWall('x', zs[row], xs[column], xs[column + 1], floor, roomAt(column, row - 1, floor), roomAt(column, row, floor));
    for (let column = 0; column <= columns; column++) for (let row = 0; row < rows; row++) addPlanWall('z', xs[column], zs[row], zs[row + 1], floor, roomAt(column - 1, row, floor), roomAt(column, row, floor));
  }

  // --- Openings ---
  /** The part of a wall that a room can use: as long as the room, and not behind the stairs. @param {PlanWall} wall @param {number} number */
  const freePart = (wall, number) => {
    const { x0, x1, z0, z1 } = rooms[number].area;
    const part = wall.along === 'x' ? { from: x0, to: x1 } : { from: z0, to: z1 };
    if (!isHallCell(number)) return part;
    if (wall.along === 'x') return wall.side === 'front' || wall.at > zone.z1 ? part : freeSide;
    return (wall.at > (x0 + x1) / 2) === way > 0 ? { from: zone.z1, to: z1 } : part;
  };
  const put = (/** @type {PlanWall} */ wall, /** @type {number} */ middle, /** @type {number} */ wideness, /** @type {number} */ low, /** @type {number} */ high, /** @type {Opening['kind']} */ sort) => {
    const opening = { from: middle - wideness / 2, to: middle + wideness / 2, low, high, kind: sort };
    wall.openings.push(opening);
    return opening;
  };
  // The ways between the rooms.
  for (const room of rooms) {
    if (room.parent < 0 || isHallCell(room.number)) continue;
    const wall = /** @type {PlanWall} */ (walls.find(({ inner: a, outer: b }) => (a === room.number && b === room.parent) || (b === room.number && a === room.parent)));
    const [mine, other] = [freePart(wall, room.number), freePart(wall, room.parent)];
    const [from, to] = [Math.max(mine.from, other.from), Math.min(mine.to, other.to)];
    const spare = Math.max(0, (to - from - HOUSE.passage[0]) / 2 - 0.12);
    put(wall, (from + to) / 2 + (random() * 2 - 1) * spare, HOUSE.passage[0], 0, HOUSE.passage[1], 'passage');
  }
  // The front door, beside the stairs and never in front of them.
  const facade = /** @type {PlanWall} */ (walls.find(({ inner: a, side, floor }) => a === 0 && side === 'front' && floor === 0));
  const door = put(facade, clamp((freeSide.from + freeSide.to) / 2, area.x0 + 0.75, area.x1 - 0.75), HOUSE.door[0], 0, HOUSE.door[1], 'door');

  // --- Terraces: every roof is one. The highest is reached by the stairs, the others by a door from a room beside them ---
  /** @type {Terrace[]} */
  const terraces = [];
  const done = new Set();
  heights.forEach((level, spot) => {
    if (!level || done.has(spot)) return;
    const cells = new Set([spot]);
    for (const own of cells) for (const [column, row] of beside(own % columns, Math.floor(own / columns))) if (heightAt(column, row) === level) cells.add(row * columns + column);
    cells.forEach((own) => done.add(own));
    const list = [...cells].map((own) => ({ column: own % columns, row: Math.floor(own / columns) }));
    terraces.push({ level, y: levelOf(level), cells: list });
    if (level === stories && cells.has(hall.row * columns + hall.column)) return;
    const doors = list.flatMap(({ column, row }) => beside(column, row).flatMap(([nextColumn, nextRow]) => {
      const number = roomAt(nextColumn, nextRow, level);
      if (number === OUTSIDE) return [];
      const edge = nextColumn === column ? { along: 'x', line: zs[Math.max(row, nextRow)] } : { along: 'z', line: xs[Math.max(column, nextColumn)] };
      const wall = walls.find((other) => other.floor === level && other.inner === number && other.along === edge.along && Math.abs(other.at - edge.line) < 1e-6);
      return wall ? [{ wall, number }] : [];
    }));
    // Through a hall if possible, so that nobody has to walk through a bedroom.
    doors.sort((a, b) => Number(isHallCell(b.number)) - Number(isHallCell(a.number)));
    if (!doors.length) return;
    const { wall, number } = doors[0];
    const { from, to } = freePart(wall, number);
    put(wall, (from + to) / 2, HOUSE.terraceDoor[0], 0, HOUSE.terraceDoor[1], 'door');
  });

  // --- Windows: to the street always, to the other sides often. None behind the stairs, and none into a house next door on the same wall as a door ---
  const [wideness, sill, top] = kind.window;
  for (const wall of walls) {
    if (wall.outer !== OUTSIDE) continue;
    const room = rooms[wall.inner];
    const { from, to } = freePart(wall, wall.inner);
    const taken = wall.openings.slice();
    if (room.type === 'shop' && wall.side === 'front') {
      put(wall, (from + to) / 2, Math.min(3, to - from - 0.9), HOUSE.shopWindow[0], HOUSE.shopWindow[1], 'shop');
      continue;
    }
    if (isHallCell(wall.inner) && to - from < 2) continue;
    if (wall.side !== 'front' && random() > HOUSE.sideWindows) continue;
    const isBath = room.type === 'bath';
    const count = isBath ? 1 : Math.max(1, Math.floor((to - from) / kind.spacing));
    for (let i = 0; i < count; i++) {
      const middle = lerp(from, to, (i + 0.5) / count);
      const size = isBath ? 0.6 : wideness;
      if (middle - size / 2 < from + 0.2 || middle + size / 2 > to - 0.2) continue;
      if (taken.some((other) => other.from < middle + size / 2 + 0.55 && other.to > middle - size / 2 - 0.55)) continue;
      put(wall, middle, size, isBath ? 1.5 : sill, isBath ? 2 : top, 'window');
    }
  }

  // --- What every room has to know to be furnished ---
  for (const room of rooms) {
    const { x0, x1, z0, z1 } = room.area;
    /** @param {'x' | 'z'} along @param {number} at @param {number} sign @param {number} from @param {number} to */
    const look = (along, at, sign, from, to) => {
      const wall = /** @type {PlanWall} */ (walls.find((other) => other.along === along && (other.inner === room.number || other.outer === room.number) &&
        Math.min(Math.abs(other.at - at), Math.abs(other.at - other.sign * other.thick - at)) < 1e-6));
      room.faces.push({ along, at, sign, from, to, openings: wall.openings, isOutside: wall.outer === OUTSIDE });
      for (const { from: a, to: b, kind: sort } of wall.openings) {
        if (sort !== 'door' && sort !== 'passage') continue;
        // Room for a door to swing, and a spot that people walk through.
        const reach = sort === 'door' ? HOUSE.door[0] + 0.1 : 0.8;
        const [low, high] = [Math.min(at, at + sign * reach), Math.max(at, at + sign * reach)];
        room.kept.push(along === 'x' ? { x0: a - 0.08, x1: b + 0.08, z0: low, z1: high } : { x0: low, x1: high, z0: a - 0.08, z1: b + 0.08 });
        const middle = (a + b) / 2;
        room.ways.push(along === 'x' ? { x: middle, z: at + sign * 0.45 } : { x: at + sign * 0.45, z: middle });
      }
    };
    look('x', z0, 1, x0, x1);
    look('x', z1, -1, x0, x1);
    look('z', x0, 1, z0, z1);
    look('z', x1, -1, z0, z1);
    if (!isHallCell(room.number)) continue;
    // The stairs, and the floor where people step on and off.
    room.kept.push({ ...zone, z1: Math.min(z1, zone.z1 + 0.95) });
    room.ways.push({ x: (zone.x0 + stairs.middle) / 2, z: zone.z1 + 0.45 }, { x: (zone.x1 + stairs.middle) / 2, z: zone.z1 + 0.45 });
  }
  return { random, kind, front, back, half, xs, zs, columns, rows, stories, heights, hall, ground: HOUSE.ground, rooms, walls, stairs, terraces, door };
}

/** Joins cells of equal height into as few boxes as possible. @param {Plan} plan @returns {{ rect: Rect, height: number }[]} the biggest first */
export function joinCells({ columns, rows, heights, xs, zs }) {
  const done = new Set();
  /** @type {{ rect: Rect, height: number }[]} */
  const boxes = [];
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const height = heights[row * columns + column];
    if (!height || done.has(row * columns + column)) continue;
    const isSame = (/** @type {number} */ c, /** @type {number} */ r) => heights[r * columns + c] === height && !done.has(r * columns + c);
    let [right, far] = [column, row];
    while (right + 1 < columns && isSame(right + 1, row)) right++;
    while (far + 1 < rows && Array.from({ length: right - column + 1 }, (_, i) => isSame(column + i, far + 1)).every(Boolean)) far++;
    for (let r = row; r <= far; r++) for (let c = column; c <= right; c++) done.add(r * columns + c);
    boxes.push({ rect: { x0: xs[column], x1: xs[right + 1], z0: zs[row], z1: zs[far + 1] }, height });
  }
  const size = (/** @type {typeof boxes[0]} */ { rect, height }) => (rect.x1 - rect.x0) * (rect.z1 - rect.z0) * height;
  return boxes.sort((a, b) => size(b) - size(a));
}
