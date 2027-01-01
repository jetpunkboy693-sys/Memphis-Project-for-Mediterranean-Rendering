// Arcade games: three small, badly made games for the machines in the arcades, on a picture tube that is long past its best.
// A game draws into 128 x 96 dots. The tube then bends the picture, tears its colours apart, lets old pictures glow on, and covers everything with dark lines and noise. Hard to read, on purpose.
import { ARCADE, SCREEN } from './config.js';
import { writeText } from './font.js';
import { clamp } from './shorthands.js';

const [WIDE, HIGH] = [128, 96];
/** Draws a filled box. @typedef {(x: number, y: number, wide: number, high: number, color: number[]) => void} Paint */
/** What a game sees of the player: -1, 0 or 1 each way, and whether the button was pressed just now. @typedef {{ x: number, y: number, fire: boolean }} Stick */
/** update gives back false when the game is lost. @typedef {{ score: number, update: (stick: Stick) => boolean, draw: (paint: Paint) => void }} Game */

const [WHITE, GOLD, RED, GREEN, BLUE, SAND] = [[255, 255, 235], [255, 200, 70], [255, 80, 70], [90, 255, 110], [90, 150, 255], [220, 170, 100]];

// ============================================================================
// GAMES
// Each runs in steps of 1/30 second.
// ============================================================================

/** Two bats and a sun for a ball. The other side is Apep, the snake, who is not very clever. @returns {Game} */
function createPong() {
  const ball = { x: 64, y: 48, wayX: 1.7, wayY: 0.8 };
  let [own, other] = [48, 48];
  let lives = 3;
  const game = {
    score: 0,
    /** @param {Stick} stick */
    update({ y }) {
      own = clamp(own + y * 2.6, 18, 86);
      other = clamp(other + clamp(ball.y - other, -1.35, 1.35), 18, 86);
      ball.x += ball.wayX;
      ball.y += ball.wayY;
      if (ball.y < 13 || ball.y > 92) ball.wayY = Math.abs(ball.wayY) * (ball.y < 13 ? 1 : -1);
      if (ball.x < 9 && ball.x > 4 && Math.abs(ball.y - own) < 10 && ball.wayX < 0) Object.assign(ball, { wayX: Math.min(4, -ball.wayX * 1.06), wayY: (ball.y - own) * 0.22 });
      if (ball.x > 119 && ball.x < 124 && Math.abs(ball.y - other) < 10 && ball.wayX > 0) Object.assign(ball, { wayX: -ball.wayX, wayY: (ball.y - other) * 0.25 });
      if (ball.x > 0 && ball.x < WIDE) return true;
      if (ball.x > 0) game.score++;
      else lives--;
      Object.assign(ball, { x: 64, y: 48, wayX: ball.x > 0 ? -1.7 : 1.7, wayY: 0.9 });
      return lives > 0;
    },
    /** @param {Paint} paint */
    draw(paint) {
      for (let y = 12; y < HIGH; y += 8) paint(63, y, 2, 4, [70, 70, 90]);
      paint(4, own - 8, 4, 16, BLUE);
      paint(120, other - 8, 4, 16, RED);
      paint(ball.x - 2, ball.y - 2, 4, 4, GOLD);
      for (let i = 0; i < lives; i++) paint(54 + i * 8, 2, 5, 5, BLUE);
    },
  };
  return game;
}

/** Beetles that march down. They forgot to let them shoot back. @returns {Game} */
function createScarabs() {
  /** @type {{ x: number, y: number }[]} */
  let beetles = [];
  /** @type {{ x: number, y: number }[]} */
  const shots = [];
  let [own, way, step, wave, time] = [64, 1, 0.25, 0, 0];
  const game = {
    score: 0,
    /** @param {Stick} stick */
    update({ x, fire }) {
      time++;
      if (!beetles.length) {
        beetles = Array.from({ length: 18 }, (_, i) => ({ x: 14 + (i % 6) * 15, y: 16 + Math.floor(i / 6) * 11 }));
        step = 0.3 + wave++ * 0.16;
      }
      own = clamp(own + x * 2.2, 5, WIDE - 6);
      if (fire && shots.length < 3) shots.push({ x: own, y: 84 });
      for (const shot of shots) shot.y -= 3.2;
      for (const beetle of beetles) beetle.x += way * step;
      if (beetles.some((beetle) => beetle.x < 6 || beetle.x > WIDE - 7)) {
        way = -way;
        step *= 1.04;
        for (const beetle of beetles) Object.assign(beetle, { y: beetle.y + 4, x: beetle.x + way });
      }
      for (const shot of [...shots]) {
        const hit = beetles.find((beetle) => Math.abs(beetle.x - shot.x) < 6 && Math.abs(beetle.y - shot.y) < 5);
        if (hit) {
          beetles.splice(beetles.indexOf(hit), 1);
          game.score += 10;
        }
        if (hit || shot.y < 8) shots.splice(shots.indexOf(shot), 1);
      }
      return beetles.every(({ y }) => y < 80);
    },
    /** @param {Paint} paint */
    draw(paint) {
      for (const { x, y } of beetles) {
        paint(x - 4, y - 2, 8, 5, GREEN);
        paint(x - 2, y - 4, 4, 2, [60, 200, 90]);
        for (const side of [-5, 4]) paint(x + side, y + (Math.floor(time / 8) % 2 ? -2 : 1), 1, 3, GREEN);
      }
      for (const { x, y } of shots) paint(x - 0.5, y, 1, 4, WHITE);
      paint(own - 5, 88, 10, 4, GOLD); // a pyramid that shoots
      paint(own - 3, 86, 6, 2, GOLD);
      paint(own - 1, 84, 2, 2, GOLD);
    },
  };
  return game;
}

/** A crocodile that gets longer with every fish. @returns {Game} */
function createCroc() {
  const [columns, rows, cell] = [21, 14, 6];
  const body = [[8, 7], [7, 7], [6, 7]];
  let [way, next, wait] = [[1, 0], [1, 0], 0];
  let fish = [15, 7];
  const game = {
    score: 0,
    /** @param {Stick} stick */
    update({ x, y }) {
      if (x && !way[0]) next = [x, 0];
      else if (y && !way[1]) next = [0, y];
      if (++wait < Math.max(3, 6 - body.length / 10)) return true;
      wait = 0;
      way = next;
      const head = [body[0][0] + way[0], body[0][1] + way[1]];
      if (head[0] < 0 || head[1] < 0 || head[0] >= columns || head[1] >= rows || body.some(([a, b]) => a === head[0] && b === head[1])) return false;
      body.unshift(head);
      if (head[0] === fish[0] && head[1] === fish[1]) {
        game.score += 5;
        fish = [Math.floor(Math.random() * columns), Math.floor(Math.random() * rows)]; // now and then under the crocodile itself. Nobody fixed it
      } else body.pop();
      return true;
    },
    /** @param {Paint} paint */
    draw(paint) {
      paint(0, 10, WIDE, HIGH - 10, [14, 30, 64]);
      paint(1 + fish[0] * cell, 12 + fish[1] * cell, 4, 3, RED);
      body.forEach(([a, b], i) => paint(1 + a * cell, 11 + b * cell, cell - (i ? 1 : 0), cell - (i ? 1 : 0), i ? (i % 2 ? GREEN : [50, 180, 70]) : [190, 255, 120]));
    },
  };
  return game;
}

/** In the order of the machines in stores.js. */
const GAMES = [
  { name: 'RA PONG', help: 'W S move', start: createPong },
  { name: 'SCARABS', help: 'A D, Space', start: createScarabs },
  { name: 'CROC', help: 'W A S D', start: createCroc },
];

// ============================================================================
// THE MACHINE
// ============================================================================

/** @param {HTMLCanvasElement} canvas the picture of the game world, which it covers */
export function createArcade(canvas) {
  const glass = document.createElement('canvas');
  Object.assign(glass, { width: SCREEN.width, height: SCREEN.height });
  glass.style.cssText = 'grid-area: 1 / 1; pointer-events: none; image-rendering: pixelated; display: none;';
  canvas.after(glass);
  const paper = /** @type {CanvasRenderingContext2D} */ (glass.getContext('2d'));
  const shown = paper.createImageData(SCREEN.width, SCREEN.height);
  const dots = new Float32Array(WIDE * HIGH * 3); // what the game draws
  const glow = new Float32Array(WIDE * HIGH * 3); // what the tube still shows of it
  const best = GAMES.map(() => 0);

  /** Which dot each pixel of the screen shows, bent outwards like the glass of a tube; -1 = the case around it. */
  const bent = Int32Array.from({ length: SCREEN.width * SCREEN.height }, (_, i) => {
    const [x, y] = [((i % SCREEN.width) + 0.5) / SCREEN.width * 2 - 1, (Math.floor(i / SCREEN.width) + 0.5) / SCREEN.height * 2 - 1].map((value) => value * ARCADE.zoom);
    const [atX, atY] = [x * (1 + ARCADE.bend * y * y), y * (1 + ARCADE.bend * 1.3 * x * x)];
    return Math.abs(atX) >= 1 || Math.abs(atY) >= 1 ? -1 : Math.floor((atY * 0.5 + 0.5) * HIGH) * WIDE + Math.floor((atX * 0.5 + 0.5) * WIDE);
  });

  let number = -1; // of the game that runs, or -1
  /** @type {Game | null} */
  let game = null;
  let [time, left, isLost] = [0, 0, false];
  /** @type {Set<string>} */
  const held = new Set();
  let isFired = false;

  /** @type {Paint} */
  const paint = (x, y, wide, high, color) => {
    for (let row = Math.max(0, Math.round(y)); row < Math.min(HIGH, Math.round(y + high)); row++) for (let column = Math.max(0, Math.round(x)); column < Math.min(WIDE, Math.round(x + wide)); column++) dots.set(color, (row * WIDE + column) * 3);
  };
  const write = (/** @type {string} */ text, /** @type {number} */ y, /** @type {number[]} */ color, x = Math.round((WIDE - text.length * 6) / 2)) => writeText(text, (atX, atY) => paint(x + atX, y + atY, 1, 1, color));

  /** Sends the picture through the tube. */
  function shine() {
    for (let i = 0; i < glow.length; i++) glow[i] = Math.max(dots[i], glow[i] * ARCADE.afterglow);
    const { data } = shown;
    const bar = (time * 46) % (SCREEN.height + 60); // a pale band that rolls down
    const shake = Math.random() < 0.06 ? 1 : 0;
    for (let y = 0, i = 0; y < SCREEN.height; y++) {
      const line = (y % 3 === 0 ? ARCADE.lines : 1) * (Math.abs(y - bar) < 18 ? 1.35 : 1);
      for (let x = 0; x < SCREEN.width; x++, i++) {
        const at = bent[i];
        const out = i * 4;
        data[out + 3] = 255;
        if (at < 0) {
          const rim = (x * 3 + y * 5) % 11 ? 20 : 26;
          data[out] = rim;
          data[out + 1] = rim - 2;
          data[out + 2] = rim + 4;
          continue;
        }
        // Red hangs behind, blue runs ahead.
        const noise = Math.random() * ARCADE.noise;
        const edge = 1 - 0.55 * Math.max(Math.abs(x / SCREEN.width - 0.5), Math.abs(y / SCREEN.height - 0.5));
        const from = at + shake;
        data[out] = (glow[Math.max(0, from - 1) * 3] * 0.9 + 14 + noise) * line * edge;
        data[out + 1] = (glow[from * 3 + 1] * 0.95 + 16 + noise) * line * edge;
        data[out + 2] = (glow[Math.min(WIDE * HIGH - 1, from + 1) * 3 + 2] + 24 + noise) * line * edge;
      }
    }
    paper.putImageData(shown, 0, 0);
  }

  function restart() {
    game = GAMES[number].start();
    isLost = false;
    isFired = false;
  }

  addEventListener('keydown', (event) => {
    if (number < 0) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.code === 'KeyE') {
      // This key press ends here, or whoever still stands in front of the machine would start it again at once.
      event.stopImmediatePropagation();
      if (!event.repeat && time > 0.3) arcade.close();
      return;
    }
    if (event.code === 'Space' && !event.repeat) {
      if (!game || isLost) return restart();
      isFired = true;
    }
    held.add(event.code);
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => held.clear());

  const arcade = {
    isOpen: () => number >= 0,
    /** @param {number} machine its number */
    open(machine) {
      number = machine % GAMES.length;
      game = null;
      [time, isLost] = [0, false];
      glow.fill(0);
      held.clear();
      arcade.fit();
      glass.style.display = '';
    },
    close() {
      number = -1;
      game = null;
      glass.style.display = 'none';
    },
    fit() {
      Object.assign(glass.style, { width: canvas.style.width, height: canvas.style.height });
    },
    /** @param {number} seconds since the last frame */
    update(seconds) {
      if (number < 0) return;
      time += seconds;
      left += seconds;
      const isHeld = (/** @type {string[]} */ ...codes) => Number(codes.some((code) => held.has(code)));
      for (; left > 1 / 30; left -= 1 / 30) {
        if (!game || isLost) continue;
        isLost = !game.update({ x: isHeld('KeyD', 'ArrowRight') - isHeld('KeyA', 'ArrowLeft'), y: isHeld('KeyS', 'ArrowDown') - isHeld('KeyW', 'ArrowUp'), fire: isFired });
        isFired = false;
        best[number] = Math.max(best[number], game.score);
      }
      dots.fill(0);
      const { name, help } = GAMES[number];
      const isOn = time % 1 < 0.6;
      if (game) {
        game.draw(paint);
        paint(0, 0, WIDE, 9, [30, 20, 50]);
        write(String(game.score), 1, WHITE, 3);
        write(`Hi ${best[number]}`, 1, GOLD, 88);
        if (isLost) {
          paint(14, 36, 100, 30, [60, 10, 20]);
          write('GAEM OVER', 40, RED);
          if (isOn) write('Space: again', 53, WHITE);
        }
      } else {
        for (let i = 0; i < 7; i++) paint(64 - i * 9, 66 + i * 4, i * 18, 4, i % 2 ? SAND : GOLD);
        write(name, 14, GOLD);
        write(help, 32, WHITE);
        if (isOn) write('Press Space', 46, GREEN);
        write('E: leave', 56, [170, 170, 190]);
      }
      shine();
    },
  };
  return arcade;
}
