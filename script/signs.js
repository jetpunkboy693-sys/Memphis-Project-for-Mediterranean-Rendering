// Signs: writes on buildings. A sign is one block: its text lies as dots in a small picture that the graphics card looks up (PATTERN.sign in cityMaterial.js),
// so a long name costs as little as a brick. Each text is written into the picture once, when the first building with it is built.
import * as THREE from 'three';
import { HIGH, WIDE, writeText } from './font.js';

const [LONGEST, MOST] = [256, 192]; // dots in one line, and lines that fit
/** Colours of the letters. The order is part of the number that a block carries, and of landmarks.bin: only ever add to the end. */
export const INKS = { cream: [255, 244, 214], dark: [44, 34, 28], gold: [236, 190, 92], red: [206, 52, 44], neon: [120, 246, 226] };
/** @typedef {keyof typeof INKS} Ink */

const dots = new Uint8Array(LONGEST * HIGH * MOST);
const picture = new THREE.DataTexture(dots, LONGEST, HIGH * MOST, THREE.RedFormat);
/** For the graphics card. */
export const signText = { value: picture };
/** @type {Map<string, number>} */
const lines = new Map();
let next = 0;

/** The `extra` number of a sign block: which line it shows, in which ink, and how many dots wide it is. @param {string} text @param {Ink} [ink] */
export function signOf(text, ink = 'cream') {
  const wide = Math.min(LONGEST, text.length * (WIDE + 1) - 1);
  let line = lines.get(text);
  if (line === undefined) {
    line = next;
    next = (next + 1) % MOST; // with too many texts, the oldest line is written over
    for (const [other, number] of lines) if (number === line) lines.delete(other);
    lines.set(text, line);
    dots.fill(0, line * LONGEST * HIGH, (line + 1) * LONGEST * HIGH);
    const start = line * LONGEST * HIGH;
    writeText(text, (x, y) => x < LONGEST && (dots[start + y * LONGEST + x] = 255));
    picture.needsUpdate = true;
  }
  return line + Object.keys(INKS).indexOf(ink) * 256 + wide / 512;
}
