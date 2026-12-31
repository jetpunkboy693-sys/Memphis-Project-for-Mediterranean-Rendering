// CRT: scan lines, as on an old TV. Under every row of game pixels lies a dark line.
// It is a still picture laid over the game and only drawn when the window changes, so it costs next to nothing. V switches it.
import { SCANLINES, SCREEN } from './config.js';

/** @param {HTMLCanvasElement} game the picture it lies on */
export function createCrt(game) {
  const overlay = document.createElement('canvas');
  overlay.style.cssText = 'grid-area: 1 / 1; pointer-events: none; image-rendering: pixelated;';
  game.style.gridArea = '1 / 1'; // the same place, so both are centred
  game.after(overlay);
  addEventListener('keydown', (event) => {
    if (event.code === 'KeyV' && !event.repeat) overlay.hidden = !overlay.hidden;
  });

  return {
    /** @param {number} high height of one game pixel, in screen pixels */
    fit(high) {
      overlay.style.width = game.style.width;
      overlay.style.height = game.style.height;
      // One column is enough: the browser stretches it over the whole width.
      overlay.width = 1;
      overlay.height = high < 2 ? 1 : SCREEN.height * high; // no room for lines in a tiny window
      if (high < 2) return;
      const paint = /** @type {CanvasRenderingContext2D} */ (overlay.getContext('2d'));
      const thick = Math.max(1, Math.round(high / 3));
      const { dark, soften } = SCANLINES;
      for (let row = 1; row <= SCREEN.height; row++) {
        paint.fillStyle = `rgba(0, 0, 0, ${dark})`;
        paint.fillRect(0, row * high - thick, 1, thick);
        if (high < 4) continue; // room for a softer edge on both sides
        paint.fillStyle = `rgba(0, 0, 0, ${dark * soften})`;
        paint.fillRect(0, row * high - thick - 1, 1, 1);
        paint.fillRect(0, (row - 1) * high, 1, 1);
      }
    },
  };
}
