// Character maker: turns a short list of attributes into a person. For the player, and later for NPCs and a character screen.
// It takes the parts made in Blender (player.model), chooses which ones to wear, reshapes them to the build and gender,
// leaves out skin that clothes hide, and paints the rest. The skeleton changes along, so all people share the same animations.
import { clamp, lerp } from './shorthands.js';

/**
 * Everything that makes a person look the way they do.
 * build: -1 = thin, 0 = average, 1 = heavy. height: metres. skin, hairColor, clothColor and accent: numbers from the lists below.
 * hair and clothes: part names, see listStyles. The rest are extras.
 * @typedef {{ gender: 'male' | 'female', build: number, height: number, skin: number, hair: string, hairColor: number, clothes: string,
 *   clothColor: number, accent: number, collar: boolean, bracelets: boolean, beard: boolean }} Look
 */
/** A person, ready to draw. joints: 3 numbers per bone. points: 3 per point. owners: the bone of each point. triangles: 3 points and a colour.
 * size: how much bigger than the model. @typedef {{ joints: number[], points: number[], owners: number[], colors: number[][], triangles: number[][], size: number }} Character */

const MODEL_HEIGHT = 1.9;
export const HEIGHTS = { lowest: 1.45, highest: 2.05 };

export const SKINS = [[212, 158, 112], [190, 130, 86], [165, 104, 63], [138, 84, 50], [108, 66, 42], [80, 50, 36]];
export const HAIR_COLORS = [[43, 33, 29], [74, 48, 34], [112, 66, 38], [146, 138, 128]];
export const CLOTH_COLORS = [[236, 230, 214], [206, 178, 128], [176, 116, 78], [122, 138, 104], [96, 124, 142], [150, 78, 62]];
export const ACCENTS = [[42, 98, 150], [160, 66, 48], [70, 124, 92], [212, 160, 60], [112, 78, 122]];

const SHADE = 0.88; // brightness of the parts that are drawn darker

/** Names of all hairstyles or clothes in the model. @param {import('./playerModel.js').Model} model @param {'hair' | 'clothes'} kind */
export const listStyles = (model, kind) =>
  [...(kind === 'hair' ? ['none'] : []), ...Object.keys(model.parts).filter((name) => name.startsWith(`${kind}.`) && name.split('.').length === 2).map((name) => name.slice(kind.length + 1))];

/** A random but believable person. The same random numbers give the same one. @param {import('./playerModel.js').Model} model @param {() => number} random 0-1 @returns {Look} */
export function randomLook(model, random) {
  const pick = (/** @type {any[]} */ list) => list[Math.floor(random() * list.length)];
  const number = (/** @type {any[]} */ list) => Math.floor(random() * list.length);
  const gender = random() < 0.5 ? 'male' : 'female';
  const isFemale = gender === 'female';
  const middling = () => random() + random() - 1; // near 0 more often than near -1 or 1
  const styles = listStyles(model, 'clothes');
  return {
    gender,
    build: middling(),
    height: clamp((isFemale ? 1.63 : 1.74) + middling() * 0.17, HEIGHTS.lowest, HEIGHTS.highest),
    skin: number(SKINS),
    hair: pick(listStyles(model, 'hair').filter((name) => !isFemale || (name !== 'none' && name !== 'headcloth'))),
    hairColor: random() < 0.75 ? 0 : number(HAIR_COLORS),
    clothes: pick(styles.filter((name) => isFemale || name !== 'dress')),
    clothColor: random() < 0.55 ? 0 : number(CLOTH_COLORS), // mostly white linen
    accent: number(ACCENTS),
    collar: random() < 0.2,
    bracelets: random() < 0.35,
    beard: !isFemale && random() < 0.3,
  };
}

// ============================================================================
// SHAPE
// ============================================================================

/** How wide and deep the trunk gets, by height above the ground: [height, female, build] shares added to 1.
 * @type {{ wide: number[][], deep: number[][] }} */
const TRUNK = {
  wide: [[0.6, 0.04, 0.12], [0.95, 0.1, 0.2], [1.12, -0.09, 0.34], [1.31, -0.13, 0.2], [1.45, -0.15, 0.08], [1.57, -0.12, 0.12]],
  deep: [[0.6, 0.02, 0.12], [0.95, 0.08, 0.24], [1.12, -0.06, 0.45], [1.31, -0.04, 0.26], [1.45, -0.08, 0.1], [1.57, -0.12, 0.12]],
};

/** @param {number[][]} table @param {number} height @param {number} female 0 or 1 @param {number} build */
function readTrunk(table, height, female, build) {
  let i = 0;
  while (i < table.length - 2 && height > table[i + 1][0]) i++;
  const [low, high] = [table[i], table[i + 1]];
  const t = clamp((height - low[0]) / (high[0] - low[0]), 0, 1);
  return 1 + lerp(low[1], high[1], t) * female + lerp(low[2], high[2], t) * build;
}

/** Makes the functions that move the model's points and joints. Everything here is in the model's own metres.
 * @param {import('./playerModel.js').Model} model @param {Look} look */
function createShaper({ names, parents, joints }, { gender, build, height }) {
  const female = Number(gender === 'female');
  const size = height / MODEL_HEIGHT;
  // Heads differ less than bodies do, so short people have a relatively big one.
  const head = 1 / Math.sqrt(size);
  const girth = { arm: 1 - 0.12 * female + 0.3 * build, leg: 1 + 0.02 * female + 0.26 * build };
  const wide = (/** @type {number} */ y) => readTrunk(TRUNK.wide, y, female, build);
  const deep = (/** @type {number} */ y) => readTrunk(TRUNK.deep, y, female, build);

  const kinds = names.map((name) => (/Arm/.test(name) ? 'arm' : /thigh|shin|foot/.test(name) ? 'leg' : name === 'head' ? 'head' : 'trunk'));
  const joint = (/** @type {number} */ bone) => joints.slice(bone * 3, bone * 3 + 3);
  const headJoint = joint(names.indexOf('head'));
  /** Limbs hang from the trunk, so they move in or out with it. @type {number[]} */
  const shifts = names.map(() => 0);
  names.forEach((_, bone) => {
    const [x, y] = joint(bone);
    if (kinds[bone] !== 'arm' && kinds[bone] !== 'leg') return;
    shifts[bone] = kinds[parents[bone]] === kinds[bone] ? shifts[parents[bone]] : x * (wide(y) - 1);
  });

  /** The middle line of a limb at some height. @param {number} bone @param {number} y */
  function findAxis(bone, y) {
    while (kinds[parents[bone]] === kinds[bone] && y > joint(bone)[1]) bone = parents[bone];
    const next = parents.findIndex((parent, i) => parent === bone && kinds[i] === kinds[bone]);
    const from = joint(bone);
    if (next < 0) return [from[0], from[2]];
    const to = joint(next);
    const t = clamp((y - from[1]) / (to[1] - from[1]), 0, 1);
    return [lerp(from[0], to[0], t), lerp(from[2], to[2], t)];
  }

  return {
    size,
    kinds,
    /** @param {number} bone */
    moveJoint(bone) {
      const [x, y, z] = joint(bone);
      return [x + shifts[bone], y, z];
    },
    /** @param {number[]} point @param {number} bone @param {boolean} isFitted does it follow the legs, like skin and trousers, or hang around them, like a skirt? */
    movePoint([x, y, z], bone, isFitted) {
      const kind = kinds[bone];
      if (kind === 'head') return [headJoint[0] + (x - headJoint[0]) * head * (1 - 0.05 * female), headJoint[1] + (y - headJoint[1]) * head, headJoint[2] + (z - headJoint[2]) * head];
      if (kind === 'arm' || (kind === 'leg' && isFitted)) {
        if (y < 0.1) return [x + shifts[bone], y, z]; // feet
        const [axisX, axisZ] = findAxis(bone, y);
        return [axisX + shifts[bone] + (x - axisX) * girth[kind], y, axisZ + (z - axisZ) * girth[kind]];
      }
      // The game looks along -z, so negative z is the front: a belly for the heavy, a bust for women.
      const front = z < 0 ? 1 : 0;
      const belly = Math.max(0, build) * 0.06 * Math.max(0, 1 - Math.abs(y - 1.14) / 0.2);
      const bust = female * 0.034 * Math.max(0, 1 - Math.abs(y - 1.32) / 0.13);
      return [x * wide(y), y, z * deep(y) - front * (belly + bust)];
    },
  };
}

// ============================================================================
// PUTTING IT TOGETHER
// ============================================================================

/** @param {import('./playerModel.js').Model} model @param {Look} look @returns {Character} */
export function makeCharacter(model, look) {
  const { hair, clothes, collar, bracelets, beard } = look;
  const worn = ['body', `hair.${hair}`, `clothes.${clothes}`, `clothes.${clothes}.legs`, collar && 'extra.collar', bracelets && 'extra.bracelets', beard && 'extra.beard'];
  const parts = worn.flatMap((name) => (name && model.parts[name] ? [{ name, ...model.parts[name] }] : []));
  const shaper = createShaper(model, look);

  /** How far down the sleeves reach. */
  const sleeve = Math.min(...parts.filter(({ name }) => name.startsWith('clothes.')).flatMap(({ points, owners }) =>
    owners.flatMap((bone, i) => (shaper.kinds[bone] === 'arm' ? [points[i * 3 + 1]] : []))));

  /** @type {Character} */
  const person = { joints: model.names.flatMap((_, bone) => shaper.moveJoint(bone)), points: [], owners: [], colors: paint(model, look), triangles: [], size: shaper.size };
  for (const { name, points, owners, triangles } of parts) {
    const isBody = name === 'body';
    const isFitted = isBody || name.endsWith('.legs'); // it follows the limbs; other clothes hang around both legs
    /** New number of each point, or -1 for one that nothing uses. */
    const numbers = owners.map(() => -1);
    const heightOf = (/** @type {number} */ point) => points[point * 3 + 1];
    /** Skin under clothes is never seen, and could poke through while running. @param {number[]} corners */
    const isHidden = (corners) => isBody && (corners.every((point) => shaper.kinds[owners[point]] === 'arm') ? corners.every((point) => heightOf(point) >= sleeve) :
      corners.every((point) => /trunk|leg/.test(shaper.kinds[owners[point]])) && parts.some(({ covers: [low, high] }) => corners.every((point) => heightOf(point) >= low && heightOf(point) <= high)));
    for (const [a, b, c, color] of triangles) {
      const corners = [a, b, c];
      if (isHidden(corners)) continue;
      person.triangles.push([...corners.map((point) => {
        if (numbers[point] < 0) {
          numbers[point] = person.owners.length;
          person.owners.push(owners[point]);
          person.points.push(...shaper.movePoint(points.slice(point * 3, point * 3 + 3), owners[point], isFitted));
        }
        return numbers[point];
      }), color]);
    }
  }
  return person;
}

/** The model's own colours, with this person's in their place. @param {import('./playerModel.js').Model} model @param {Look} look */
function paint({ palette }, { skin, hairColor, clothColor, accent }) {
  const darker = (/** @type {number[]} */ color) => color.map((channel) => channel * SHADE);
  /** @type {Record<string, number[]>} */
  const own = {
    skin: SKINS[skin], skinShade: darker(SKINS[skin]), hair: HAIR_COLORS[hairColor],
    cloth: CLOTH_COLORS[clothColor], clothShade: darker(CLOTH_COLORS[clothColor]), accent: ACCENTS[accent],
  };
  return palette.map(({ name, color }) => own[name] ?? color);
}
