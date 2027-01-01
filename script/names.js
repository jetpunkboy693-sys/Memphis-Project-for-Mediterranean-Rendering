// Names: what stands on the signs. Every shop gets a name that is put together from short lists, so that no two streets look the same.
import { pick } from './blocks.js';

/** What a shop can sell. The order is the number in buildings.bin: only ever add to the end. */
export const STORES = /** @type {const} */ (['bakery', 'convenience', 'corner', 'tech', 'bank', 'eleven', 'butcher', 'liquor', 'arcade', 'cafe']);
/** @typedef {typeof STORES[number]} Store */

const OWNERS = ['Ahmose', 'Nefer', 'Hapi', 'Merit', 'Sennu', 'Tiye', 'Pepi', 'Khufu', 'Isis', 'Ramses', 'Bes', 'Sobek', 'Teti', 'Menna', 'Anu', 'Hori'];
const PLACES = ['Nile', 'Memphis', 'Ptah', 'Lotus', 'Papyrus', 'White Wall', 'Delta', 'Scarab', 'Sunrise', 'Two Lands', 'Ibis', 'Reed'];

/** first: what a name can start with. last: what it can end with. Every pair makes sense. @type {Record<Store, { first: string[], last: string[] }>} */
const PARTS = {
  bakery: { first: [...OWNERS.map((name) => `${name}'s`), 'Golden', 'Emmer', 'Hot', 'Sunrise'], last: ['Bakery', 'Breads', 'Oven', 'Loaves', 'Bread & Honey'] },
  convenience: { first: [...PLACES, 'Quick', 'Daily', 'Everyday'], last: ['Mini Market', 'Convenience', 'Express', 'Mart', 'Stop'] },
  corner: { first: ['Deli', 'Snack', 'Lotus', 'Ibis', 'Scarab', 'Cat', 'Fig', 'Date'], last: ['Corner', 'Corner Store', 'on the Corner'] },
  tech: { first: ['iPear'], last: ['', 'Store'] },
  bank: { first: [...PLACES, 'Grain & Gold', 'Scribe'], last: ['Savings Bank', 'Bank', 'Credit Union', 'Trust'] },
  eleven: { first: ['11-7'], last: [''] },
  butcher: { first: [...OWNERS.map((name) => `${name}'s`), 'Apis', 'Prime', 'Happy Cow'], last: ['Butcher', 'Meats', 'Steaks', 'Drumsticks', 'Cuts'] },
  liquor: { first: [...OWNERS.map((name) => `${name}'s`), 'Hathor', 'Old Jar', 'Red Nile', 'Barley'], last: ['Liquor', 'Beer & Wine', 'Brews', 'Beer House', 'Spirits'] },
  cafe: { first: [...OWNERS.map((name) => `${name}'s`), 'Mint', 'Hibiscus', 'Two Spoons', 'Blue Lotus', 'Papyrus'], last: ['Cafe', 'Tea House', 'Teas', 'Tea Garden'] },
  arcade: { first: ['Pixel', 'Senet', 'Scarab', 'Lucky Cat', 'Sphinx', 'Neon Nile'], last: ['Arcade', 'Games', 'Game Palace'] },
};

/** @param {Store} store @param {() => number} random */
export const nameStore = (store, random) => `${pick(PARTS[store].first, random)} ${pick(PARTS[store].last, random)}`.trim();

/** 1st, 2nd, 3rd ... @param {number} number */
export const ordinal = (number) => `${number}${Math.floor(number / 10) % 10 === 1 ? 'th' : ['th', 'st', 'nd', 'rd'][number % 10] ?? 'th'}`;
/** Streets get real names later; until then they have numbers. @param {number} number */
export const nameMarket = (number) => `${ordinal(number)} Avenue Market!`;
