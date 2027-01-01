// Prompt: a short line of text over the game, such as "Press E to interact". Black and white, a little see-through, and drawn in the game's own
// pixels with our own letters, so it belongs to the picture. It lies under the scan lines of the TV look.
import { PROMPT, SCREEN } from './config.js';
import { dotsOf, HIGH, WIDE } from './font.js';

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
    dotsOf(letter)?.forEach((dots, column) => {
      for (let row = 0; row < HIGH; row++) if ((dots >> row) & 1) paint.fillRect(left + column, top + row, 1, 1);
    });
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
