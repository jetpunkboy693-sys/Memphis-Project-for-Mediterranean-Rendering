// Logos: small pictures of 24 x 24 dots that stand on signs, in windows and on walls of stores (PATTERN.logo in cityMaterial.js). Every sort of store has three, taken from what it sells, and each store picks one.
// Pear and 11-7 are chains, so theirs is always the same. A logo is stored as a line of text: shape, middle, half its width and height, and colour.
// Shapes: o = round, r = box, t = triangle with its tip up, v = tip down. Colours are in INK; a dash cuts a hole.
import * as THREE from 'three';
import { STORES } from './names.js';

export const LOGO = 24;
/** @type {Record<string, number[]>} */
const INK = {
  w: [250, 248, 240], k: [38, 32, 34], r: [204, 52, 46], o: [232, 128, 44], y: [244, 196, 70], g: [70, 150, 86], b: [56, 104, 176], n: [140, 84, 46], c: [240, 216, 168], p: [240, 150, 150], t: [70, 168, 164], s: [160, 170, 178], v: [110, 66, 140], l: [206, 148, 80],
};
/** @type {Record<import('./names.js').Store, string[]>} */
const DRAWINGS = {
  bakery: [
    'o12,12,12,12,n o12,13,10,6,l r12,17,8,2,l o12,12,8,4,c r7,11,0,2,l r12,10,0,2,l r17,11,0,2,l', // a loaf
    'o12,12,12,12,c o12,13,9,8,l o12,18,6,7,c o5,16,2,3,n o19,16,2,3,n r8,8,1,2,n r16,8,1,2,n r12,7,1,2,n', // a croissant
    'o12,12,12,12,r r12,15,0,8,y o12,4,1,2,y o9,7,2,1,y o15,7,2,1,y o9,10,2,1,y o15,10,2,1,y o9,13,2,1,y o15,13,2,1,y o8,18,2,1,g', // an ear of wheat
  ],
  convenience: [
    'o12,12,12,12,g r12,15,8,5,y r12,10,9,1,y o12,9,6,6,y o12,9,4,4,g r12,11,9,1,y r8,15,1,4,n r12,15,1,4,n r16,15,1,4,n', // a basket
    'r12,12,12,12,b r12,15,6,7,w t12,8,6,5,w r12,4,4,1,w r12,15,6,2,r', // a carton of milk
    'o12,12,12,12,y r12,15,7,7,w r9,7,1,3,k r15,7,1,3,k r12,4,3,1,k o12,15,3,3,g', // a shopping bag
  ],
  corner: [
    'o12,12,12,12,r o12,13,8,8,o o9,10,2,2,y r12,5,1,2,n o15,4,3,1,g', // an orange
    'r12,12,12,12,k r12,12,9,10,w r12,5,7,1,k r8,13,3,4,s r16,10,3,0,k r16,13,3,0,k r16,16,3,0,k r12,19,7,0,k', // a newspaper
    'o12,12,12,12,g o12,8,8,4,l r12,11,8,1,g r12,13,9,1,r r12,15,8,1,y r12,18,8,2,l', // a sandwich
  ],
  tech: ['o12,16,8,6,w o12,10,4,5,w o20,14,3,3,- r12,3,0,2,w o16,3,3,1,w'], // the bitten pear
  bank: [
    'o12,12,12,12,b o12,18,7,3,y r12,16,7,1,l o12,14,7,3,y r12,12,7,1,l o12,10,7,3,y r12,8,7,1,l o12,7,7,3,y', // a heap of coins
    'o12,12,12,12,y o12,12,10,10,l t12,11,7,6,y r12,18,7,0,y', // a coin with a pyramid
    'o12,12,12,12,n o12,7,4,5,y o12,7,2,3,n r12,16,1,6,y r12,12,6,1,y', // an ankh
  ],
  eleven: ['r12,12,12,12,w r12,1,12,1,o r12,4,12,1,g r12,22,12,2,r r4,13,0.5,5,r r2,10,0.5,0.5,r r8,13,0.5,5,r r12,13,1,0.5,g r18,9,4,1,r r20,12,1,2,r r18,16,1,2,r'],
  butcher: [
    'o12,12,12,12,r o12,13,9,7,w o12,13,8,6,p o11,14,6,4,r r12,11,1,4,w r12,9,4,1,w', // a steak
    'o12,12,12,12,y o10,10,7,7,n o8,8,2,2,l r16,16,2,2,w r18,18,2,2,w o21,18,2,2,w o18,21,2,2,w', // a drumstick
    'o12,12,12,12,g o12,12,7,8,w o4,8,3,2,w o20,8,3,2,w o12,17,6,4,p r9,10,1,1,k r15,10,1,1,k r10,17,0,1,k r14,17,0,1,k r6,4,1,2,c r18,4,1,2,c', // a cow
  ],
  liquor: [
    'o12,12,12,12,n r11,15,6,6,y o18,14,4,4,y o18,14,2,2,n r11,15,6,6,y o8,8,3,3,w o12,7,3,3,w o15,8,3,3,w r8,15,0,4,l r11,15,0,4,l r14,15,0,4,l', // a mug of beer
    'o12,12,12,12,v o12,13,6,8,l r12,4,3,2,l o12,20,3,2,l r12,12,6,1,b r12,15,5,0,y o6,8,2,3,l o18,8,2,3,l o6,8,1,2,v o18,8,1,2,v', // a jar
    'o12,12,12,12,c o8,10,3,3,v o13,9,3,3,v o17,11,3,3,v o10,14,3,3,v o15,15,3,3,v o12,19,3,3,v r13,4,0,2,n o17,4,3,2,g', // grapes
  ],
  arcade: [
    'r12,12,12,12,v r12,19,8,3,k r12,12,1,6,s o12,6,4,4,r o11,5,1,1,w o17,17,2,1,y', // a joystick
    'r12,12,12,12,k r12,11,6,4,t r12,8,3,2,t r6,8,1,1,t r18,8,1,1,t r9,10,1,1,k r15,10,1,1,k r7,17,1,2,t r11,16,1,1,t r14,16,1,1,t r17,17,1,2,t', // a beetle from a game
    'o12,12,12,12,y o12,12,10,10,o r12,12,2,7,y r12,7,3,1,y r12,18,4,1,y', // a token
  ],
  cafe: [
    'o12,12,12,12,g r11,15,5,5,w o11,20,5,2,w o17,14,3,3,w o17,14,1,2,g o11,11,5,1,o r8,6,0,2,w r11,5,0,2,w r14,6,0,2,w', // a glass of tea with steam
    'o12,12,12,12,b o11,14,7,6,y r11,8,3,1,y o11,6,1,1,r t20,14,2,4,y r20,11,2,1,y o4,13,3,4,y o4,13,1,2,b', // a pot
    'o12,12,12,12,c o12,8,4,6,g o7,14,5,4,g o17,14,5,4,g r12,15,0,7,n r12,8,0,4,w r8,14,2,0,w r16,14,2,0,w', // mint
  ],
};
/** Hieroglyphs for carved and painted walls (PATTERN.glyphs). They are drawn the same way, all in one colour, and lie behind the logos. */
const GLYPHS = [
  'o11,9,9,4,k o11,9,7,2,- o11,9,2,2,k r11,3,9,0,k r8,15,0,3,k r14,14,0,2,k o18,16,3,3,k o17,15,2,2,-', // eye
  'o12,6,4,5,k o12,6,2,3,- r12,16,1,6,k r12,12,6,1,k', // ankh
  'o8,5,3,2,k r12,6,2,0,k o12,12,6,4,k r19,14,3,1,k r11,18,0,3,k r14,18,0,3,k r12,21,4,0,k', // bird
  'r3,11,1,0,k r6,13,1,0,k r9,11,1,0,k r12,13,1,0,k r15,11,1,0,k r18,13,1,0,k r21,11,1,0,k r3,15,1,0,k r6,17,1,0,k r9,15,1,0,k r12,17,1,0,k r15,15,1,0,k r18,17,1,0,k r21,15,1,0,k', // water
  'o12,12,8,8,k o12,12,6,6,- o12,12,2,2,k', // sun
  'o12,13,6,7,k o12,5,3,2,k r5,8,3,0,k r19,8,3,0,k r4,13,2,0,k r20,13,2,0,k r5,18,3,0,k r19,18,3,0,k r12,14,0,6,-', // beetle
  'o11,8,3,7,k r12,17,0,5,k r12,22,3,0,k', // reed
  'o5,7,3,2,k r8,9,1,2,k r9,13,4,1,k r14,16,4,1,k r18,18,4,1,k', // snake
  'o12,10,9,8,k r12,6,9,5,- r12,11,9,0,k', // basket
  't12,10,8,7,k r12,18,9,1,k', // hill
  'o12,5,3,3,k r11,12,3,4,k r14,17,5,1,k r16,20,1,2,k r7,11,2,0,k r8,20,4,1,k', // somebody who sits
  'r12,15,2,7,k r12,5,7,0,k r12,8,7,0,k r12,11,7,0,k r12,2,5,0,k r12,22,5,0,k', // pillar
  'v12,7,8,4,k r12,16,0,6,k v5,6,2,4,k v19,6,2,4,k o7,18,3,1,k o17,19,3,1,k', // lotus
  'r12,12,9,9,k r12,12,7,7,- r12,15,0,6,k r8,8,3,0,k', // house
  'r12,13,0,9,k r9,4,3,1,k r6,6,0,1,k r10,22,1,0,k r14,22,1,0,k', // staff
  'o12,12,10,4,k o12,12,8,2,-', // mouth
];
const FIRST = Object.fromEntries(STORES.map((store, i) => [store, STORES.slice(0, i).reduce((sum, other) => sum + DRAWINGS[other].length, 0)]));
/** Where the hieroglyphs begin, and how many there are. */
export const FIRST_GLYPH = Object.values(DRAWINGS).reduce((sum, list) => sum + list.length, 0);
export const GLYPH_COUNT = GLYPHS.length;
const TOTAL = FIRST_GLYPH + GLYPH_COUNT;

/** Draws a logo: red, green, blue and how solid, for each dot, from the top. @param {string} drawing */
function drawLogo(drawing) {
  const dots = new Uint8Array(LOGO * LOGO * 4);
  for (const part of drawing.split(' ')) {
    const [shape, color] = [part[0], part[part.length - 1]];
    const [x, y, wide, high] = part.slice(1, -2).split(',').map(Number);
    for (let row = 0; row < LOGO; row++) for (let column = 0; column < LOGO; column++) {
      const [offX, offY] = [(column + 0.5 - x) / (wide + 0.5), (row + 0.5 - y) / (high + 0.5)];
      const isIn = shape === 'o' ? Math.hypot(offX, offY) <= 1 : Math.abs(offX) <= (shape === 't' ? (offY + 1) / 2 : shape === 'v' ? (1 - offY) / 2 : 1) && Math.abs(offY) <= 1;
      if (isIn) dots.set(color === '-' ? [0, 0, 0, 0] : [...INK[color], 255], (row * LOGO + column) * 4);
    }
  }
  return dots;
}

const dots = new Uint8Array(LOGO * LOGO * TOTAL * 4);
/** For the graphics card: all logos below each other. */
export const logoPicture = { value: new THREE.DataTexture(dots, LOGO, LOGO * TOTAL) };
[...STORES.flatMap((own) => DRAWINGS[own]), ...GLYPHS].forEach((drawing, i) => dots.set(drawLogo(drawing), i * LOGO * LOGO * 4));
logoPicture.value.needsUpdate = true;

/** The number of a logo, for `extra` of a block. @param {import('./names.js').Store} store @param {number} choice any whole number */
export const logoOf = (store, choice) => FIRST[store] + (choice % DRAWINGS[store].length);
