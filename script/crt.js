// CRT: makes the picture look like it is on an old TV: scan lines, a faint mask between the pixels and darker, blocky corners.
// It is a still picture laid over the game and only drawn when the window changes, so it costs next to nothing. V switches it.
import { CRT, SCREEN } from './config.js';
import { clamp, smooth } from './shorthands.js';

const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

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
    /** @param {number} wide @param {number} high size of one game pixel, in screen pixels */
    fit(wide, high) {
      overlay.style.width = game.style.width;
      overlay.style.height = game.style.height;
      const isTiny = wide < 2 || high < 2; // no room for lines
      const [cellX, cellY] = isTiny ? [1, 1] : [wide, high];
      overlay.width = SCREEN.width * cellX;
      overlay.height = SCREEN.height * cellY;
      const paint = /** @type {CanvasRenderingContext2D} */ (overlay.getContext('2d'));

      // --- Darker corners, in blocks of a few game pixels, dithered from one step to the next ---
      const { block, steps } = CRT;
      for (let row = 0; row < SCREEN.height / block; row++) for (let column = 0; column < SCREEN.width / block; column++) {
        const x = ((column + 0.5) * block) / SCREEN.width * 2 - 1;
        const y = ((row + 0.5) * block) / SCREEN.height * 2 - 1;
        const edge = smooth(clamp((Math.hypot(x, y) - CRT.cornersFrom) / (Math.SQRT2 - CRT.cornersFrom), 0, 1));
        const step = Math.floor(edge * steps + (DITHER[(row % 4) * 4 + (column % 4)] + 0.5) / 16) / steps;
        paint.fillStyle = `rgba(20, 10, 4, ${step * CRT.corners})`;
        if (step) paint.fillRect(column * block * cellX, row * block * cellY, block * cellX, block * cellY);
      }
      if (isTiny) return;

      // --- One dark line under each row of game pixels, and a fainter one beside each column ---
      paint.fillStyle = `rgba(0, 0, 0, ${CRT.lines})`;
      const thick = Math.max(1, Math.round(high / 4));
      for (let row = 1; row <= SCREEN.height; row++) paint.fillRect(0, row * high - thick, overlay.width, thick);
      paint.fillStyle = `rgba(0, 0, 0, ${CRT.mask})`;
      for (let column = 1; column <= SCREEN.width; column++) paint.fillRect(column * wide - 1, 0, 1, overlay.height);
    },
  };
}
