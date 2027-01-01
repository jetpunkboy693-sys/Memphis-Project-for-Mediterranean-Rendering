// Names: what stands on the signs of stores. Each is put together from two short lists by the seed of its plot, so every bakery of a city has a name of its own.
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
