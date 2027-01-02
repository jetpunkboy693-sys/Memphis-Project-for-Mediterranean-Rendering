// The shell of every store: one big room behind a front of glass, a door to the stock that customers cannot open, and a flat roof with machines on it.
// Nobody lives here, so there are no stairs, no terrace and no washing. What makes each store its own is in stores.js.
import { LAYOUT } from '../../script/landmarkDecompresser.js';
import { logoOf } from '../../script/logos.js';

/** @typedef {import('./kit.js').Color} Color */
/** @typedef {import('./kit.js').Building} Building */
/** x0, x1, z0, z1: the big room, and its floor, ceiling and number. front: z of the outer face of the front. half: x of the outer side walls. roof: how high the flat roof lies. @typedef {{ x0: number, x1: number, z0: number, z1: number, base: number, top: number, room: number, front: number, half: number, back: number, roof: number }} Shell */
/** wide, deep: of the plot. high: of the room. stock: how deep the room behind is, or 0. front: openings as in kit.js: kind, middle, width, low, high. sides: the same for the right side. lining: colour and pattern of the walls inside. sign: what stands over the front; {braces} take the name of a store. merlons: the crenellations on its roof; chains have none.
 * @typedef {{ name: string, store: import('../../script/names.js').Store, logo?: number, wide: number, deep: number, yard?: number, high?: number, parapet?: number, wall: Color, wallPattern?: 'wall' | 'plain' | 'bricks' | 'marble' | 'tiles' | 'metal' | 'wood', trim: Color, floor: Color, floorPattern?: 'tiles' | 'wood' | 'marble' | 'plain', lining: Color, liningPattern?: 'tiles' | 'plain' | 'wood' | 'bricks', stock?: number, light?: 'panels' | 'shade' | 'chandelier', ceiling?: Color,
 *   front: any[], sides?: any[], sign?: { text: string, ink: import('../../script/signs.js').Ink, board: Color, wide: number, high?: number } | null, isBare?: boolean, merlons?: 'stepped' | 'rounded' | 'plain' | null, trees?: import('./kit.js').Source['trees'], more?: (building: Building, shell: Shell) => void }} Shop */

const BASE = 0.3;

/** @param {Shop} shop @returns {import('./kit.js').Source} */
export function createShop({ name, store, logo = 0, wide, deep, yard = 2.8, high = 3.3, parapet = 1, wall: color, wallPattern = 'wall', trim, floor, floorPattern = 'tiles', lining, liningPattern = 'plain', stock = 2.6, light = 'panels', ceiling = 'steel', front: openings, sides = [], sign: board, isBare = false, merlons = 'stepped', trees = [], more }) {
  const [half, front, back] = [wide / 2 - 0.5, deep / 2 - yard, -deep / 2 + 0.5];
  const roof = BASE + high + 0.3;
  const top = roof + parapet;
  return {
    name, area: [-wide / 2, wide / 2, -deep / 2, deep / 2], top: top + 4, reach: [34, 150], bodies: [[-half, half, roof, back, front]], trees,
    build(building) {
      const { box, sign, room, wall, use, spot } = building;
      const thick = 0.32;
      const middle = stock ? back + thick + stock : back + thick;
      box([-wide / 2, wide / 2, 0, 0.17, -deep / 2, deep / 2], 'paving', { pattern: 'paving', level: 2 });
      box([-half + 0.05, half - 0.05, 0.1, BASE - 0.02, back + 0.05, front - 0.05], trim, { level: 1 });
      const main = room([-half + thick, half - thick, middle + 0.2, front - thick], BASE, BASE + high, { floor, pattern: floorPattern, lamp: light === 'shade' ? high - 0.9 : high - 0.25, ceiling, light });
      const style = { thick, color, pattern: wallPattern };
      wall('x', front, 1, [-half, half, BASE, top], main, -1, openings, style);
      wall('z', half, 1, [back, front, BASE, top], main, -1, sides, style);
      wall('z', -half, -1, [back, front, BASE, top], main, -1, [], style);
      wall('x', back, -1, [-half, half, BASE, top], main, -1, [], style);
      const o = { room: main };
      // Walls and skirting inside. The right side stays free if it has windows.
      box([-half + thick, half - thick, BASE, BASE + high, middle + 0.02, middle + 0.2], lining, { pattern: liningPattern, solid: true, ...o });
      box([-half + thick, -half + thick + 0.03, BASE, BASE + high, middle + 0.2, front - thick], lining, { pattern: liningPattern, ...o });
      if (!sides.length) box([half - thick - 0.03, half - thick, BASE, BASE + high, middle + 0.2, front - thick], lining, { pattern: liningPattern, ...o });
      if (stock) { // the door to the stock
        const x = half - thick - 0.9;
        box([x - 0.55, x + 0.55, BASE, BASE + 2.2, middle + 0.18, middle + 0.24], trim, o);
        box([x - 0.45, x + 0.45, BASE, BASE + 2.1, middle + 0.22, middle + 0.27], 'grey', { pattern: 'metal', ...o });
        box([x - 0.16, x + 0.16, BASE + 1.45, BASE + 1.8, middle + 0.26, middle + 0.28], 'night', o);
        sign([x - 0.5, x + 0.5, BASE + 2.24, BASE + 2.5, middle + 0.2, middle + 0.25], 'Staff only', 'cream', { ink: 'dark', ...o });
        spot('locked', x, BASE + 1.3, middle + 0.3);
      }
      // --- The roof: flat, behind a low wall, with machines instead of people ---
      box([-half + 0.3, half - 0.3, roof - 0.06, roof, back + 0.3, front - 0.3], isBare ? color : 'stoneDark', { pattern: isBare ? 'plain' : 'earth', level: 2 });
      box([-half - 0.06, half + 0.06, top, top + 0.12, front - 0.36, front + 0.06], trim, { level: 2 });
      box([-half - 0.06, half + 0.06, top, top + 0.12, back - 0.06, back + 0.36], trim, { level: 1 });
      for (const side of [-1, 1]) box([side * half - (side < 0 ? 0.06 : 0.36), side * half + (side < 0 ? 0.36 : 0.06), top, top + 0.12, back, front], trim, { level: 1 });
      if (merlons && !isBare) addMerlons(building, [-half, half, back, front], top + 0.12, color, wallPattern, merlons);
      if (!isBare) {
        use('aircon', -half * 0.4, roof, back + 2.6, 1.15);
        use('vent', half * 0.45, roof, back + 1.8, 1);
        use('vent', half * 0.45 - 0.7, roof, back + 2.3, 0.75);
      }
      // --- The front ---
      if (board) {
        const { text, ink, board: own, wide: long, high: tall = 0.86 } = board;
        const y = BASE + high - 0.12;
        box([-long / 2 - 0.08, long / 2 + 0.08, y - 0.08, y + tall + 0.08, front, front + 0.1], trim, { level: 2 });
        sign([-long / 2, long / 2, y, y + tall, front + 0.08, front + 0.18], text, own, { ink });
      }
      more?.(building, { x0: -half + thick, x1: half - thick, z0: middle + 0.2, z1: front - thick, base: BASE, top: BASE + high, room: main, front, half, back, roof });
      if (!isBare) { // its picture on a board that sticks out, to be seen along the street
        const x = half - 0.3;
        box([x - 0.03, x + 0.03, BASE + 2.95, BASE + 3, front, front + 0.95], 'dark', { pattern: 'metal' });
        box([x - 0.04, x + 0.04, BASE + 2.05, BASE + 2.9, front + 0.1, front + 0.95], trim, { pattern: 'logo', extra: logoOf(store, logo), level: 1 });
      }
    },
  };
}

/** Crenellations all around a roof, as on the houses of Memphis. @param {Building} building @param {number[]} box x0, x1, z0, z1 of the outer faces @param {number} y @param {Color} color @param {NonNullable<Shop['wallPattern']>} pattern @param {'stepped' | 'rounded' | 'plain'} shape */
export function addMerlons({ box, taper }, [x0, x1, z0, z1], y, color, pattern, shape) {
  const deep = 0.24;
  /** Half the width, height of the foot and of the top, and metres that the top is narrower. @type {number[][]} */
  const parts = shape === 'stepped' ? [[0.34, 0, 0.24, 0], [0.18, 0.24, 0.46, 0]] : shape === 'rounded' ? [[0.32, 0, 0.26, 0], [0.32, 0.26, 0.46, 0.14]] : [[0.3, 0, 0.4, 0]];
  for (const isSide of [false, true]) {
    // The sides leave their ends to the front and the back, which have a merlon on every corner.
    const [from, to] = isSide ? [z0, z1] : [x0, x1];
    const count = Math.round((to - from - 0.68) / 0.95);
    const step = (to - from - 0.68) / count;
    const start = from + 0.34 + (isSide ? step : 0);
    for (const at of isSide ? [x0, x1 - deep] : [z0, z1 - deep]) for (const [half, low, high, inset] of parts) {
      const own = isSide ? [at, at + deep, y + low, y + high, start - half, start + half] : [start - half, start + half, y + low, y + high, at, at + deep];
      const options = { pattern, level: 1, rows: [isSide ? [count - 1, 0, 0, step] : [count + 1, step, 0, 0]] };
      if (inset) taper(own, isSide ? 0 : inset, isSide ? inset : 0, color, options);
      else box(own, color, options);
    }
  }
}

/** An awning in stripes over a window. @param {Building} building @param {number} x0 @param {number} x1 @param {number} y @param {number} z the wall @param {Color} color @param {number} [deep] */
export function addAwning({ box }, x0, x1, y, z, color, deep = 1.1) {
  const count = Math.round((x1 - x0) / 0.42);
  const step = (x1 - x0) / count;
  for (let i = 0; i < 4; i++) { // four boards, each lower and further out
    box([x0, x0 + step, y - i * 0.11, y - i * 0.11 + 0.05, z + (i * deep) / 4, z + ((i + 1) * deep) / 4 + 0.02], color, { rows: [[Math.ceil(count / 2), step * 2, 0, 0]], level: 1 });
    box([x0 + step, x0 + step * 2, y - i * 0.11, y - i * 0.11 + 0.05, z + (i * deep) / 4, z + ((i + 1) * deep) / 4 + 0.02], 'cream', { rows: [[Math.floor(count / 2), step * 2, 0, 0]], level: 1 });
  }
  box([x0, x1, y - 0.52, y - 0.32, z + deep, z + deep + 0.03], color, { level: 1 });
}

/** Options for furniture that only stands in one of the two layouts of a store. @param {number} room @param {1 | 2} layout */
export const inLayout = (room, layout) => ({ room: room + LAYOUT * layout });

/** The same words as a building, but everything is turned and then moved: so a counter with all that lies on it can stand somewhere else. @param {Building} building @param {number} atX @param {number} atZ @param {number} turn quarter turns; after 1 its front looks to +x, after 3 to -x */
export function moveTo({ box, round, oval, use }, atX, atZ, turn = 0) {
  const [a, b, c, d] = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]][turn];
  const place = (/** @type {number} */ x, /** @type {number} */ z) => [atX + a * x + b * z, atZ + c * x + d * z];
  const turnBox = (/** @type {number[]} */ [x0, x1, y0, y1, z0, z1]) => {
    const [[p, q], [r, s]] = [place(x0, z0), place(x1, z1)];
    return [Math.min(p, r), Math.max(p, r), y0, y1, Math.min(q, s), Math.max(q, s)];
  };
  const turnOptions = (/** @type {import('./kit.js').Options} */ options = {}) => ({ ...options, ...(options.rows && { rows: options.rows.map(([count, x = 0, y = 0, z = 0]) => [count, a * x + b * z, y, c * x + d * z]) }) });
  return {
    box: /** @type {typeof box} */ ((own, color, options) => box(turnBox(own), color, turnOptions(options))),
    oval: /** @type {typeof oval} */ ((own, profile, color, options) => oval(turnBox(own), profile, color, turnOptions(options))),
    round: /** @type {typeof round} */ ((x, y, z, radius, high, profile, color, options) => { const [p, q] = place(x, z); round(p, y, q, radius, high, profile, color, turnOptions(options)); }),
    use: /** @type {typeof use} */ ((name, x, y, z, size, options) => { const [p, q] = place(x, z); use(name, p, y, q, size, { ...turnOptions(options), turn: ((options?.turn ?? 0) + turn) % 4 }); }),
  };
}
