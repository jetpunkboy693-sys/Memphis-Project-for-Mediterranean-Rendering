// CRT: the look of an old TV. Every second row of game pixels is a dark scan line, and the corners are a little darker.
// It is one still picture of 320 x 240, laid over the game and drawn only once, so it costs next to nothing. V switches it.
import { CRT, SCREEN } from './config.js';
import { clamp, smooth } from './shorthands.js';

/** @param {HTMLCanvasElement} game the picture it lies on */
export function createCrt(game) {
  const { width, height } = SCREEN;
  const overlay = document.createElement('canvas');
  Object.assign(overlay, { width, height });
  overlay.style.cssText = 'grid-area: 1 / 1; pointer-events: none; image-rendering: pixelated;';
  game.style.gridArea = '1 / 1'; // the same place, so both are centred
  game.after(overlay);
  addEventListener('keydown', (event) => {
    if (event.code === 'KeyV' && !event.repeat) overlay.hidden = !overlay.hidden;
  });

  const paint = /** @type {CanvasRenderingContext2D} */ (overlay.getContext('2d'));
  const picture = paint.createImageData(width, height); // black; only how much it covers differs
  const { dark, from, to } = CRT.vignette;
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const away = Math.hypot(((column + 0.5) / width) * 2 - 1, ((row + 0.5) / height) * 2 - 1);
    const corner = dark * smooth(clamp((away - from) / (to - from), 0, 1));
    const light = (1 - corner) * (row % 2 ? 1 - CRT.scanline : 1);
    picture.data[(row * width + column) * 4 + 3] = Math.round((1 - light) * 255);
  }
  paint.putImageData(picture, 0, 0);

  return {
    /** Call this when the game's picture got another size. */
    fit() {
      overlay.style.width = game.style.width;
      overlay.style.height = game.style.height;
    },
  };
}
