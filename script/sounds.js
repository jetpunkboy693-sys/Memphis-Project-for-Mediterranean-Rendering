// Sounds: wind, river, shifting sand and footsteps. There are no recordings: everything is worked out when the game starts, the way it
// happens in nature. Water is thousands of tiny bubbles, each ringing for a moment. Steps are many grains that rub and crack.
// Nothing here is a single steady tone, because that is what makes generated sounds beep.
import { SOUNDS } from './config.js';
import { clamp, createRandom, lerp } from './shorthands.js';

export const SAMPLE_RATE = SOUNDS.rate;

// ============================================================================
// MAKING SOUND
// Works on plain lists of numbers, so tests and tools can run it too.
// ============================================================================

/** @typedef {() => number} Random */
const toCount = (/** @type {number} */ seconds) => Math.round(seconds * SAMPLE_RATE);

/** Noise with all pitches from `low` to `high` hertz, with soft ends. @param {number} count @param {number} low @param {number} high @param {Random} random */
function makeNoise(count, low, high, random) {
  const out = new Float32Array(count);
  const share = (/** @type {number} */ pitch) => 1 - Math.exp((-2 * Math.PI * pitch) / SAMPLE_RATE);
  const [slow, fast] = [share(low), share(high)];
  let [a, b, c, d] = [0, 0, 0, 0];
  for (let i = -2000; i < count; i++) { // starts early, so the filters have settled
    a += (random() * 2 - 1 - a) * fast;
    b += (a - b) * fast;
    c += (b - c) * slow;
    d += (b - c - d) * slow;
    if (i >= 0) out[i] = b - c - d;
  }
  return level(out, 0.2);
}

/** Makes a sound as loud as asked, on average. @param {Float32Array} sound @param {number} loudness */
function level(sound, loudness) {
  const now = Math.sqrt(sound.reduce((sum, value) => sum + value * value, 0) / sound.length) || 1;
  return sound.map((value) => (value * loudness) / now);
}

/** One bubble that rises and rings, added to a sound. Small ones ring higher and shorter. @param {Float32Array} sound @param {number} start @param {number} pitch hertz @param {number} loudness
 * @param {boolean} [wraps] carry on at the beginning, for loops */
function addBubble(sound, start, pitch, loudness, wraps = false) {
  const fade = 0.13 * pitch + 0.0072 * pitch ** 1.5; // how water damps a bubble of this size
  const count = Math.min(toCount(5 / fade), sound.length);
  let turn = 0;
  for (let i = 0; i < count; i++) {
    const seconds = i / SAMPLE_RATE;
    turn += (2 * Math.PI * pitch * (1 + 0.1 * fade * seconds)) / SAMPLE_RATE;
    const at = start + i;
    if (at >= sound.length && !wraps) return;
    sound[at % sound.length] += Math.sin(turn) * Math.exp(-fade * seconds) * loudness * Math.min(1, i / 12);
  }
}
/** @param {Float32Array} sound @param {number} count @param {number} low @param {number} high hertz @param {(random: Random) => number} when a share of the sound's length @param {Random} random @param {boolean} [wraps] */
function addBubbles(sound, count, low, high, when, random, wraps) {
  for (let i = 0; i < count; i++) {
    const pitch = low * (high / low) ** random();
    addBubble(sound, Math.floor(when(random) * sound.length), pitch, random() ** 3 * Math.sqrt(low / pitch), wraps); // a few are loud, most are not
  }
}

/** Grains that crack at random moments: 0 between them. @param {number} count @param {number} perSecond @param {Random} random */
function makeGrains(count, perSecond, random) {
  const out = new Float32Array(count);
  const fade = Math.exp(-333 / SAMPLE_RATE); // each crack is over after a few milliseconds
  let ring = 0;
  for (let i = 0; i < count; i++) {
    if (random() < perSecond / SAMPLE_RATE) ring += random() ** 2;
    out[i] = ring;
    ring *= fade;
  }
  return out;
}

/** A slow, uneven swell between 0 and 1 that ends as it began. @param {number} count @param {number} waves @param {Random} random */
function makeSwell(count, waves, random) {
  const turns = Array.from({ length: 4 }, (_, i) => ({ pace: Math.round(waves * (i + 1) * lerp(0.7, 1.3, random())) || 1, start: random() * 7, size: 1 / (i + 1) }));
  return Float32Array.from({ length: count }, (_, i) => clamp(0.5 + turns.reduce((sum, { pace, start, size }) => sum + Math.sin((i / count) * Math.PI * 2 * pace + start) * size, 0) * 0.28, 0, 1));
}

/** Lets the end of a sound flow into its beginning. @param {Float32Array} sound longer than needed @param {number} count */
function closeLoop(sound, count) {
  const over = sound.length - count;
  return Float32Array.from({ length: count }, (_, i) => (i < over ? sound[i] * Math.sqrt(i / over) + sound[count + i] * Math.sqrt(1 - i / over) : sound[i]));
}

/** Loudness of one part of a step: a soft start and a fading end. @param {number} seconds @param {number} start @param {number} rise @param {number} fall */
const press = (seconds, start, rise, fall) => (seconds < start ? 0 : (1 - Math.exp(-(seconds - start) / rise)) * Math.exp(-(seconds - start) / fall));

/** What a footstep sounds like on each ground. The heel comes first, then the toes push off.
 * @type {Record<string, (random: Random) => Float32Array>} */
const STEPS = {
  grass(random) { // blades that bend and brush along the foot
    const count = toCount(0.36);
    const [brush, stalks, thump, grains] = [makeNoise(count, 280, 2600, random), makeNoise(count, 1500, 6500, random), makeNoise(count, 40, 170, random), makeGrains(count, 420, random)];
    const toes = lerp(0.12, 0.16, random());
    return brush.map((value, i) => {
      const t = i / SAMPLE_RATE;
      const [heel, toe] = [press(t, 0, 0.014, 0.05), press(t, toes, 0.03, 0.06)];
      return value * (heel * 0.7 + toe * 0.9) * (0.35 + grains[i]) + stalks[i] * grains[i] * (heel + toe) * 0.6 + thump[i] * press(t, 0, 0.006, 0.035) * 0.6;
    });
  },
  sand(random) { // dry grains that give way: soft, without cracks
    const count = toCount(0.42);
    const [slide, fine, thump, grains] = [makeNoise(count, 260, 2300, random), makeNoise(count, 1800, 6500, random), makeNoise(count, 35, 140, random), makeGrains(count, 2600, random)];
    const toes = lerp(0.15, 0.19, random());
    return slide.map((value, i) => {
      const t = i / SAMPLE_RATE;
      const [heel, toe] = [press(t, 0, 0.022, 0.055), press(t, toes, 0.04, 0.075)];
      return (value * 0.9 + fine[i] * 0.4) * (heel + toe * 0.75) * (0.55 + 0.35 * grains[i]) + thump[i] * press(t, 0, 0.01, 0.04);
    });
  },
  street(random) { // a hard sole on stone: two short, dry taps
    const count = toCount(0.3);
    const [tap, grit, thump] = [makeNoise(count, 500, 2400, random), makeNoise(count, 2200, 6000, random), makeNoise(count, 70, 260, random)];
    const toes = lerp(0.09, 0.12, random());
    return tap.map((value, i) => {
      const t = i / SAMPLE_RATE;
      const [heel, toe] = [press(t, 0, 0.004, 0.018), press(t, toes, 0.006, 0.022)];
      return value * (heel + toe * 0.6) + grit[i] * (heel * 0.25 + press(t, toes, 0.02, 0.03) * 0.3) + thump[i] * press(t, 0, 0.004, 0.03) * 0.8;
    });
  },
  mud(random) { // a dull slap, then the foot is pulled out and air gets in
    const count = toCount(0.46);
    const [slap, wet, suck] = [makeNoise(count, 60, 420, random), makeNoise(count, 500, 2400, random), makeNoise(count, 250, 1100, random)];
    const pull = lerp(0.2, 0.26, random());
    const bubbles = new Float32Array(count);
    addBubbles(bubbles, 34, 220, 1300, (next) => pull / 0.46 + next() * 0.32, random);
    return slap.map((value, i) => {
      const t = i / SAMPLE_RATE;
      return value * press(t, 0, 0.006, 0.05) * 1.6 + wet[i] * press(t, 0.004, 0.006, 0.03) * 0.6 + suck[i] * press(t, pull, 0.04, 0.045) * 0.9 + bubbles[i] * 0.1;
    });
  },
  water(random) { // a splash, and drops that fall back
    const count = toCount(0.85);
    const [splash, body] = [makeNoise(count, 900, 7000, random), makeNoise(count, 120, 900, random)];
    const [bubbles, grains] = [new Float32Array(count), makeGrains(count, 700, random)];
    addBubbles(bubbles, 260, 320, 3400, (next) => 0.03 + next() ** 2 * 0.8, random);
    return splash.map((value, i) => {
      const t = i / SAMPLE_RATE;
      return value * (press(t, 0, 0.012, 0.075) * 0.8 + press(t, 0.05, 0.05, 0.16) * 0.25 * grains[i]) + body[i] * press(t, 0, 0.01, 0.07) * 1.2 + bubbles[i] * 0.2 * Math.min(1, (0.85 - t) * 6);
    });
  },
};

/** Sounds that go on and on. @type {Record<string, (random: Random) => Float32Array>} */
const LOOPS = {
  wind(random) { // the graphics of the wind decide how strong it blows; here is only the air
    const count = toCount(SOUNDS.loop);
    const long = count + toCount(1);
    // A light breeze: soft air without any deep notes, which would sound like a storm. It swells and nearly fades away.
    const [air, high] = [makeNoise(long, 420, 1500, random), makeNoise(long, 1300, 3600, random)];
    const [swell, other] = [makeSwell(count, 2, random), makeSwell(count, 3, random)];
    return level(closeLoop(air.map((value, i) => value + high[i] * 0.3), count).map((value, i) => value * (0.3 + 0.5 * swell[i] + 0.35 * other[i])), 0.12);
  },
  leaves(random) { // grass and leaves that brush against each other
    const count = toCount(SOUNDS.loop * 0.83);
    const long = count + toCount(1);
    const [air, grains] = [makeNoise(long, 1600, 6000, random), makeGrains(long, 900, random)];
    return level(closeLoop(air.map((value, i) => value * (0.3 + grains[i] * 0.7)), count), 0.12);
  },
  river(random) { // slow water that laps at the bank
    const count = toCount(SOUNDS.loop * 1.1);
    const sound = new Float32Array(count);
    const swell = makeSwell(count, 5, random);
    const crowd = (/** @type {Random} */ next) => { // more bubbles while a small wave runs in
      for (;;) {
        const at = next();
        if (next() < 0.15 + swell[Math.floor(at * count)] ** 2) return at;
      }
    };
    addBubbles(sound, Math.round(SOUNDS.loop * 1.1 * 420), 260, 2100, crowd, random, true);
    const flow = closeLoop(makeNoise(count + toCount(1), 130, 720, random), count);
    const bubbles = level(sound, 0.07);
    return level(bubbles.map((value, i) => value + flow[i] * (0.12 + 0.3 * swell[i])), 0.12);
  },
  sand(random) { // grains that run down a dune: a fine hiss that comes and goes
    const count = toCount(SOUNDS.loop * 0.92);
    const long = count + toCount(1);
    const [hiss, grains] = [makeNoise(long, 2600, 8500, random), makeGrains(long, 5000, random)];
    const swell = makeSwell(count, 4, random);
    return level(closeLoop(hiss.map((value, i) => value * (0.5 + 0.25 * grains[i])), count).map((value, i) => value * (0.12 + swell[i] ** 2)), 0.12);
  },
};

/** Rounds every sample to a few steps, like the sound chips of the time. @param {Float32Array} sound */
function crush(sound) {
  const steps = 2 ** (SOUNDS.bits - 1);
  return sound.map((value) => Math.round(value * steps) / steps);
}

/** One sound by name. @param {'step' | 'loop'} kind @param {string} name @param {number} seed another one gives another version */
export function makeSound(kind, name, seed) {
  const random = createRandom(seed * 7919 + name.length * 31 + name.charCodeAt(0));
  if (kind === 'loop') return crush(LOOPS[name](random));
  const sound = level(STEPS[name](random), 0.09);
  const end = toCount(0.03); // no click at the end
  return crush(sound.map((value, i) => clamp(value, -0.95, 0.95) * Math.min(1, (sound.length - i) / end)));
}
export const STEP_NAMES = Object.keys(STEPS);
export const LOOP_NAMES = Object.keys(LOOPS);

// ============================================================================
// PLAYING SOUND
// ============================================================================

/** What the player hears now. strength of each loop from 0 to 1. ground: one of STEPS, or null in the air.
 * @typedef {{ wind: number, leaves: number, river: number, sand: number, ground: string | null, speed: number }} Scene */

/** M switches the sound off and on. */
export function createSounds() {
  /** @type {AudioContext | null} */
  let audio = null;
  /** @type {GainNode} */
  let master;
  /** @type {Record<string, { gain: GainNode, filter: BiquadFilterNode }>} */
  const loops = {};
  /** @type {Record<string, AudioBuffer[]>} */
  const steps = {};
  let isMuted = false;
  let walked = 0;
  let foot = 1;
  let lastStep = -1;

  /** @param {Float32Array} sound */
  function toBuffer(sound) {
    const buffer = /** @type {AudioContext} */ (audio).createBuffer(1, sound.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(sound);
    return buffer;
  }

  /** Browsers only allow sound after a click or a key. Everything is made then, one sound at a time, so the game does not stop for it. */
  async function start() {
    if (audio) return;
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = isMuted ? 0 : SOUNDS.volume;
    master.connect(audio.destination);
    const pause = () => new Promise((resolve) => setTimeout(resolve, 30));
    for (const name of STEP_NAMES) {
      steps[name] = [];
      for (let version = 0; version < SOUNDS.versions; version++) steps[name].push(toBuffer(makeSound('step', name, version)));
      await pause();
    }
    for (const name of LOOP_NAMES) {
      const source = audio.createBufferSource();
      source.buffer = toBuffer(makeSound('loop', name, 1));
      source.loop = true;
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.3; // no peak, or the wind would whistle
      filter.frequency.value = 9000;
      const gain = audio.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(master);
      source.start();
      loops[name] = { gain, filter };
      await pause();
    }
  }
  addEventListener('pointerdown', start);
  addEventListener('keydown', (event) => {
    start();
    if (event.code !== 'KeyM' || event.repeat || !audio) return;
    isMuted = !isMuted;
    master.gain.setTargetAtTime(isMuted ? 0 : SOUNDS.volume, audio.currentTime, 0.05);
  });

  /** @param {string} ground @param {number} speed */
  function playStep(ground, speed) {
    const versions = steps[ground];
    if (!audio || !versions?.length) return;
    let version = Math.floor(Math.random() * versions.length);
    if (version === lastStep) version = (version + 1) % versions.length; // never the same one twice
    lastStep = version;
    const source = audio.createBufferSource();
    source.buffer = versions[version];
    // Three things change a little with every step, so no two sound alike: pitch, brightness and loudness.
    source.playbackRate.value = (1 + (Math.random() * 2 - 1) * SOUNDS.pitch) * (speed > 4 ? 1.1 : 1) * (foot > 0 ? 1.03 : 0.97);
    const tone = audio.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.3;
    tone.frequency.value = lerp(1800, 5500, Math.random());
    const gain = audio.createGain();
    gain.gain.value = SOUNDS.steps * lerp(0.6, 1, Math.random()) * clamp(0.6 + speed * 0.09, 0, 1.25);
    const side = audio.createStereoPanner();
    side.pan.value = (foot = -foot) * 0.16;
    source.connect(tone).connect(gain).connect(side).connect(master);
    source.start();
  }

  /** Somebody falls into water: three steps through it at once, deep and loud. @param {number} speed metres per second */
  function plunge(speed) {
    for (let i = 0; i < 3; i++) setTimeout(() => playStep('water', 4 + speed), i * 55);
  }

  return {
    plunge,
    /** @param {Scene} scene @param {number} seconds since the last frame */
    update({ ground, speed, ...strengths }, seconds) {
      if (!audio) return;
      for (const [name, strength] of Object.entries(strengths)) {
        const loop = loops[name];
        if (!loop) continue; // still being made
        loop.gain.gain.setTargetAtTime(strength * SOUNDS[/** @type {'wind'} */ (name)], audio.currentTime, name === 'wind' ? 0.8 : 0.25); // a breeze comes and goes slowly
        if (name === 'wind') loop.filter.frequency.setTargetAtTime(lerp(900, 2600, strength), audio.currentTime, 0.9); // gusts sound a little brighter
      }
      if (!ground || speed < 0.4) {
        walked = SOUNDS.stride[0] * 0.6; // the first step comes soon
        return;
      }
      walked += speed * seconds;
      const stride = SOUNDS.stride[speed > 4 ? 1 : 0];
      if (walked < stride) return;
      walked %= stride;
      playStep(ground, speed);
    },
  };
}
