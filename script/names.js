// Names: what stands on the signs of stores and streets. Each is put together from two short lists by a seed, so every bakery of a city has a name of its own, and so has every street.
import { pick } from './blocks.js';

/** The sorts of stores. The order is the order of their logos: only ever add to the end. */
export const STORES = /** @type {const} */ (['bakery', 'convenience', 'corner', 'tech', 'bank', 'eleven', 'butcher', 'liquor', 'arcade', 'cafe']);
/** @typedef {typeof STORES[number]} Store */

const OWNERS = ['Ahmose', 'Nefer', 'Hapi', 'Merit', 'Sennu', 'Tiye', 'Pepi', 'Khufu', 'Ramses', 'Bes', 'Sobek', 'Teti', 'Menna', 'Anu', 'Hori'].map((name) => `${name}'s`);
const PLACES = ['Nile', 'Memphis', 'Ptah', 'Lotus', 'Papyrus', 'White Wall', 'Delta', 'Scarab', 'Two Lands', 'Ibis'];

/** What a name can start and end with. Every pair makes sense. @type {Record<Store, [string[], string[]]>} */
const PARTS = {
  bakery: [[...OWNERS, 'Golden', 'Emmer', 'Sunrise'], ['Bakery', 'Breads', 'Oven', 'Loaves']],
  convenience: [[...PLACES, 'Quick', 'Daily'], ['Mini Market', 'Express', 'Mart', 'Stop']],
  corner: [['Deli', 'Snack', 'Lotus', 'Scarab', 'Cat', 'Fig', 'Date'], ['Corner']],
  tech: [['iPear'], ['']],
  bank: [[...PLACES, 'Grain & Gold'], ['Savings Bank', 'Local Bank', 'Credit Union']],
  eleven: [['11-7'], ['']],
  butcher: [[...OWNERS, 'Apis', 'Prime'], ['Butcher', 'Meats', 'Steaks', 'Cuts']],
  liquor: [[...OWNERS, 'Hathor', 'Old Jar', 'Barley'], ['Liquor', 'Beer & Wine', 'Brews']],
  arcade: [['Pixel', 'Senet', 'Scarab', 'Sphinx', 'Neon Nile'], ['Arcade']],
  cafe: [[...OWNERS, 'Mint', 'Hibiscus', 'Blue Lotus'], ['Cafe', 'Tea House']],
};

/** @param {Store} store @param {() => number} random */
export const nameStore = (store, random) => `${pick(PARTS[store][0], random)} ${pick(PARTS[store][1], random)}`.trim();

/** A text from landmarks.bin. In {braces} stands the sort of a store, and its name takes that place. @param {string} text @param {() => number} random */
export const fillIn = (text, random) => text.replace(/\{(\w+)\}/, (_, store) => nameStore(/** @type {Store} */ (store), random));

/** What streets are named after: gods and kings, plants, animals, and what was once sold or made there. */
const STREET_NAMES = ['Ramses', 'Ptah', 'Hathor', 'Lotus', 'Ibis', 'Papyrus', 'Scarab', 'Falcon', 'Cedar', 'Imhotep', 'Khufu', 'Sekhmet', 'Horus', 'Osiris', 'Isis', 'Amun', 'Reed', 'Fig Tree', 'Acacia', 'Palm', 'Granite', 'Linen', 'Potter', 'Scribe', 'Heron', 'Ferry', 'Anubis', 'Sesame', 'Lapis', 'Copper', 'Jasper', 'Tiye', 'Seti', 'Menna', 'Barley', 'Honey'];
/** What they are called, by how they look: wide ones past great buildings, those of a grid from north to south and from west to east, and winding ones. */
const STREET_SORTS = { grand: ['Avenue', 'Parade'], long: ['Avenue'], cross: ['Street'], winding: ['Lane', 'Road', 'Row', 'Walk'] };
/** @typedef {keyof typeof STREET_SORTS} StreetSort */
/** @param {StreetSort} sort @param {() => number} random @param {Set<string>} taken names that the city already has; the new one is added */
export function nameStreet(sort, random, taken) {
  const free = STREET_NAMES.filter((name) => !taken.has(name));
  const name = pick(free.length ? free : STREET_NAMES, random);
  taken.add(name);
  return `${name} ${pick(STREET_SORTS[sort], random)}`;
}
