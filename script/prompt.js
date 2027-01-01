// Prompt: a short line of text over the game, such as "Press E to interact". Black and white, a little see-through, and drawn in the game's own
// pixels with our own letters, so it belongs to the picture. It lies under the scan lines of the TV look.
import { PROMPT, SCREEN } from './config.js';

const [WIDE, HIGH] = [5, 8]; // pixels of one letter
/** Every letter is 5 columns of 8 dots, as two hexadecimal digits each. The lowest digit is the top. In the order of LETTERS. */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const DOTS = '7E1111117E7F494949363E414141227F4141413E7F494949417F090909013E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946264949493203017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43'
  + '20545478407F284444383844444428384444287F385454541800087E090218A4A49C787F0804047800447D40002040403D007F1028440000417F40007C047804787C080404783844444438FC1824241818242418FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C44';

/** @param {HTMLCanvasElement} game the picture it lies on */
export function createPrompt(game) {
  const overlay = document.createElement('canvas');
  Object.assign(overlay, { width: SCREEN.width, height: SCREEN.height });
  overlay.style.cssText = `grid-area: 1 / 1; pointer-events: none; image-rendering: pixelated; opacity: ${PROMPT.opacity};`;
  game.after(overlay);
  const paint = /** @type {CanvasRenderingContext2D} */ (overlay.getContext('2d'));
  let shown = '';

  /** @param {string} letter @param {number} left @param {number} top */
  function drawLetter(letter, left, top) {
    const number = LETTERS.indexOf(letter);
    if (number < 0) return;
    for (let column = 0; column < WIDE; column++) {
      const at = (number * WIDE + column) * 2;
      const dots = parseInt(DOTS.slice(at, at + 2), 16);
      for (let row = 0; row < HIGH; row++) if ((dots >> row) & 1) paint.fillRect(left + column, top + row, 1, 1);
    }
  }

  return {
    /** Call this when the game's picture got another size. */
    fit() {
      overlay.style.width = game.style.width;
      overlay.style.height = game.style.height;
    },

    /** Shows a line, or nothing when it is empty. A letter in [brackets] is a key: black on white. @param {string} text */
    show(text) {
      if (text === shown) return;
      shown = text;
      paint.clearRect(0, 0, SCREEN.width, SCREEN.height);
      if (!text) return;
      const letters = [...text.matchAll(/\[(.)\]|(.)/g)].map(([, key, letter]) => ({ letter: key ?? letter, isKey: Boolean(key) }));
      const step = WIDE + 1;
      const width = letters.length * step - 1;
      const [left, top] = [Math.round((SCREEN.width - width) / 2), PROMPT.top];
      paint.fillStyle = '#000';
      paint.fillRect(left - 6, top - 5, width + 12, HIGH + 9);
      letters.forEach(({ letter, isKey }, i) => {
        paint.fillStyle = '#fff';
        if (isKey) {
          paint.fillRect(left + i * step - 2, top - 2, WIDE + 4, HIGH + 3);
          paint.fillStyle = '#000';
        }
        drawLetter(letter, left + i * step, top);
      });
    },
  };
}
