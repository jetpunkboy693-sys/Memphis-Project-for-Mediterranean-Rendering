// Blurbs: what stands on the boards beside exhibits, and on the paper that the Treasury sells. The words are only Latin filler for now; real ones come later.
import { pick } from './blocks.js';
import { createRandom } from './shorthands.js';

/** What the boards are about. The order is the number in landmarks.bin: only ever add to the end. */
export const TITLES = /** @type {const} */ (['Kings of Aegypt', 'Golden mask', 'Coffins of gold', 'Jars for eternity', 'Queen with the blue crown', 'Cat of Bastet', 'The blue hippo', 'Anubis', 'Falcon of Edfu', 'Crook and flail', 'Winged beetle', 'The war chariot', 'Ship of Khufu', 'Writing on walls',
  'The hall of giants', 'The Great Sphinx', 'Scribes and papyri', 'Vases of the harbour', 'Key of life', 'The Apis bull', 'Lions of the gate', 'Horus and Seth']);

const WORDS = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo '
  + 'consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum').split(' ');

/** A few sentences that are the same every time. @param {number} number of the title */
export function writeBlurb(number) {
  const random = createRandom(number * 977 + 5);
  const sentence = (/** @type {number} */ count) => {
    const words = Array.from({ length: count }, () => pick(WORDS, random)).join(' ');
    return `${words[0].toUpperCase()}${words.slice(1)}.`;
  };
  return { title: TITLES[number], text: ['Lorem ipsum dolor sit amet, consectetur adipiscing elit.', ...Array.from({ length: 4 }, () => sentence(7 + Math.floor(random() * 6)))].join(' ') };
}

/** A treasury bill. @param {number} number how many were bought before it */
export const writeBill = (number) => ({ title: 'Treasury bill', text: `No. ${String(number).padStart(4, '0')} - The state of Aegypt owes the owner of this paper 100 deben of copper, to be paid in 26 weeks at 3.4%. Sealed in Memphis by the Overseer of the Treasury.` });
