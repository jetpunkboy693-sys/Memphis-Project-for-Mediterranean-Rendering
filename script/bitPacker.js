// Bit packer: squeezes data by guessing every single bit before it is stored. The better the guess, the less space a bit takes.
// Used for terrain.bin (numbers) and for the finished game (code and pictures). Nothing is lost: unpacking gives back the exact data.
//
// Packing and unpacking run the same code and learn the same way, so they always make the same guesses. That only works if every
// browser gets exactly the same numbers. Plus, minus, times and divide are safe; Math.log and Math.exp are not, so they are not used.

// ============================================================================
// GUESSING
// Several memories each give the chance that the next bit is a 1, for the situation they look at. A mixer weighs them,
// and learns which ones to trust. The result drives an arithmetic coder.
// ============================================================================

/** Chances are mixed on a stretched scale, where 0 = no idea and +-8 = almost certain. */
const STRETCHED = new Float32Array(4096); // chance -> stretched
const CHANCES = new Float32Array(4096); // stretched -> chance
const PER_UNIT = 170.625; // steps of the CHANCES list per stretched unit

for (let i = 0; i < 4096; i++) {
  // Natural logarithm of the odds.
  let odds = (i + 0.5) / (4095.5 - i);
  let halvings = 0;
  for (; odds > 1.5; odds /= 2) halvings++;
  for (; odds < 0.75; odds *= 2) halvings--;
  const t = (odds - 1) / (odds + 1);
  let sum = 0;
  for (let n = 39; n > 0; n -= 2) sum = sum * t * t + 1 / n;
  STRETCHED[i] = 2 * t * sum + halvings * 0.6931471805599453;

  // And the way back: e to the power of -x.
  const x = (2047.5 - i) / PER_UNIT / 32;
  let power = 1;
  for (let n = 18; n > 0; n--) power = 1 + (power * x) / n;
  for (let n = 0; n < 5; n++) power *= power;
  CHANCES[i] = 1 / (1 + power);
}

/** @typedef {ReturnType<typeof createBitCoder>} BitCoder */

/**
 * Put the place each memory should look at in `slots`, then call `code`.
 * @param {object} settings
 * @param {number} settings.memories how many guesses are mixed
 * @param {number} settings.slotBits each memory has 2 to this power places
 * @param {number} settings.mixers how many sets of weights there are to choose from
 * @param {number} settings.trust weight of each memory at the start
 * @param {number} settings.learning how fast the mixer learns
 * @param {number} settings.patience how many bits a place remembers; fewer follows changes sooner
 * @param {number} settings.haste how far the first bit moves a new place: 1 = all the way
 * @param {number} [settings.checks] groups for a last correction of the guess; 0 = none
 * @param {Uint8Array} [input] packed bytes to read; without them, it packs
 */
export function createBitCoder({ memories, slotBits, mixers, trust, learning, patience, haste, checks = 0 }, input) {
  // Each place holds a chance (22 bits, top bit flipped so that 0 means "even") and how many bits it has seen (10 bits).
  const places = new Uint32Array(memories << slotBits);
  const weights = new Float32Array(memories * mixers).fill(trust);
  const guesses = new Float32Array(memories);
  const slots = new Int32Array(memories);
  const steps = Float64Array.from({ length: patience + 1 }, (_, seen) => 1 / (seen + haste));
  const corrections = Uint16Array.from({ length: checks * 33 }, (_, i) => CHANCES[Math.min(4095, (i % 33) * 128)] * 65535);
  /** @type {number[]} */
  const output = [];
  let position = 0;
  let low = 0;
  let high = 0xffffffff;
  let value = 0;
  if (input) while (position < 4) value = ((value << 8) | input[position++]) >>> 0;

  /** Packs a bit, or unpacks the next one. @param {number} bit ignored when unpacking @param {number} mixer which weights to use
   * @param {number} [check] which group corrects the guess @returns {number} the bit */
  function code(bit, mixer, check = 0) {
    const firstWeight = mixer * memories;
    let sum = 0;
    for (let i = 0; i < memories; i++) {
      const guess = STRETCHED[(places[(i << slotBits) + slots[i]] >>> 20) ^ 2048];
      guesses[i] = guess;
      sum += guess * weights[firstWeight + i];
    }
    const step = (sum * PER_UNIT + 2048) | 0;
    const chance = CHANCES[step < 0 ? 0 : step > 4095 ? 4095 : step];
    let share = chance * 65536;
    let corrected = 0;
    if (checks) {
      const place = (sum < -7.99 ? -7.99 : sum > 7.99 ? 7.99 : sum) * 2 + 16;
      const part = place - (place | 0);
      corrected = check * 33 + (place | 0);
      share = (share + 3 * (corrections[corrected] * (1 - part) + corrections[corrected + 1] * part)) / 4;
    }
    share |= 0;
    share = share < 32 ? 32 : share > 65504 ? 65504 : share;

    // The range from low to high is split by that chance; the bit says which part to go on with.
    const middle = (low + Math.floor(((high - low) / 65536) * share)) >>> 0;
    if (input) bit = value <= middle ? 1 : 0;
    if (bit) high = middle;
    else low = (middle + 1) >>> 0;
    while (!((low ^ high) >>> 24)) {
      if (input) value = ((value << 8) | input[position++]) >>> 0;
      else output.push(high >>> 24);
      low = (low << 8) >>> 0;
      high = ((high << 8) | 255) >>> 0;
    }

    const miss = (bit - chance) * learning;
    for (let i = 0; i < memories; i++) {
      weights[firstWeight + i] += miss * guesses[i];
      const at = (i << slotBits) + slots[i];
      const seen = places[at] & 1023;
      const old = (places[at] >>> 10) ^ 0x200000;
      const next = (old + (bit * 0x3fffff - old) * steps[seen]) | 0;
      places[at] = ((next ^ 0x200000) << 10) | (seen < patience ? seen + 1 : seen);
    }
    if (checks) {
      corrections[corrected] += (bit * 65535 - corrections[corrected]) * 0.02;
      corrections[corrected + 1] += (bit * 65535 - corrections[corrected + 1]) * 0.02;
    }
    return bit;
  }

  /** The packed bytes, once everything is in. */
  const finish = () => {
    // Just enough bytes to point inside the last range. Missing bytes are read as 0.
    for (let kept = 1; kept <= 4; kept++) {
      const unit = 2 ** (32 - kept * 8);
      const end = Math.ceil(low / unit) * unit;
      if (end > high) continue;
      for (let i = 0; i < kept; i++) output.push(Math.floor(end / 2 ** (24 - i * 8)) % 256);
      break;
    }
    while (output[output.length - 1] === 0) output.pop();
    return Uint8Array.from(output);
  };
  return { slots, code, finish };
}

/** Scrambles a number, so that similar ones end up far apart. @param {number} value */
const scramble = (value) => {
  value = Math.imul(value ^ (value >>> 15), 0x5bd1e995);
  return value ^ (value >>> 13);
};

// ============================================================================
// NUMBERS
// Whole numbers, usually small: used by terrain.bin.
// ============================================================================

/** @typedef {ReturnType<typeof createNumberCoder>} NumberCoder */

const NUMBER_SLOT_BITS = 14;
const FIELDS = 32; // most kinds of number a file can have

/** @param {Uint8Array} [input] packed bytes to read; without them, it packs */
export function createNumberCoder(input) {
  const { slots, code, finish } = createBitCoder({
    memories: 4, slotBits: NUMBER_SLOT_BITS, mixers: FIELDS * 8, trust: 0.35, learning: 0.04, patience: 30, haste: 1.6,
  }, input);

  /**
   * Packs a whole number, or unpacks the next one.
   * @param {number} number ignored when unpacking @param {number} field what kind of number this is; each kind is learned apart
   * @param {number} [hintA] @param {number} [hintB] small whole numbers that say something about what is coming
   */
  function codeNumber(number, field, hintA = 0, hintB = 0) {
    if (!input && !Number.isInteger(number)) throw new Error(`Cannot store ${number} as a whole number`);
    const codeBit = (/** @type {number | boolean} */ bit, /** @type {number} */ node, /** @type {number} */ mixer) => {
      const place = scramble(field * 0x10000 + node + 1);
      const besideA = scramble(place + hintA * 0x3d4d51cb + 0x1234567);
      slots[0] = place >>> (32 - NUMBER_SLOT_BITS);
      slots[1] = besideA >>> (32 - NUMBER_SLOT_BITS);
      slots[2] = scramble(place + hintB * 0x6c8e9cf5 + 0x7654321) >>> (32 - NUMBER_SLOT_BITS);
      slots[3] = scramble(besideA + hintB * 0x2f0b4c47) >>> (32 - NUMBER_SLOT_BITS);
      return code(Number(bit), field * 8 + mixer);
    };
    // How many binary digits it has, one step at a time; then its sign; then the digits themselves.
    const size = Math.abs(number) + 1;
    let digits = 0;
    while (codeBit(size >= 2 ** (digits + 1), digits, Math.min(digits, 3))) if (++digits > 31) throw new Error('This packed file is damaged');
    const isNegative = digits > 0 && codeBit(number < 0, 40 + Math.min(digits, 3), 4);
    let result = 1;
    for (let left = digits - 1; left >= 0; left--) {
      // The first digits are worth learning; the rest are close to random.
      const isEarly = digits - left <= 3;
      const node = isEarly ? 64 + digits * 8 + result : 512 + digits * 32 + left;
      result = result * 2 + codeBit(Math.floor(size / 2 ** left) % 2, node, isEarly ? 5 : 6);
    }
    return isNegative ? 1 - result : result - 1;
  }
  return { codeNumber, finish };
}

// ============================================================================
// BYTES
// Text and pictures: used by the finished game. Guesses from the last few letters, from the word so far, and from
// what followed the last time the same six letters came by.
// ============================================================================

const RECENT = [0, 1, 2, 3, 4, 6]; // how many of the letters before each memory looks at
const BYTE_SLOT_BITS = 21;
const MATCH_BITS = 18;

/** Packs bytes, or unpacks them. @param {number} length how many there are @param {Uint8Array | null} source @param {Uint8Array} [input] packed bytes */
function codeBytes(length, source, input) {
  const memories = RECENT.length + 3;
  const { slots, code, finish } = createBitCoder({
    memories, slotBits: BYTE_SLOT_BITS, mixers: 256 * 3, trust: 0.2, learning: 0.006, patience: 12, haste: 1.3, checks: 65536,
  }, input);
  const bytes = new Uint8Array(length);
  const situations = new Int32Array(memories - 1);
  const bases = new Int32Array(memories - 1);
  const lastSeen = new Int32Array(1 << MATCH_BITS);
  let matchAt = 0;
  let matchLength = 0;
  let word = 0;
  let wordBefore = 0;

  for (let at = 0; at < length; at++) {
    let hash = 0;
    let read = 0;
    let memory = 0;
    for (const count of RECENT) {
      for (; read < count; read++) hash = scramble(hash * 257 + (bytes[at - 1 - read] ?? 0) + 1);
      situations[memory] = scramble(hash + memory);
      memory++;
    }
    situations[memory++] = scramble(word + 0x1234567);
    situations[memory++] = scramble(word + Math.imul(wordBefore, 0x6c8e9cf5));

    const expected = matchLength ? bytes[matchAt] | 256 : 0;
    const before = at ? bytes[at - 1] * 256 : 0;
    let soFar = 1; // the bits of this byte up to now, after a leading 1
    let half = 1; // the same for this half of the byte
    for (let bit = 7; bit >= 0; bit--) {
      if (bit === 7 || bit === 3) {
        // Places for one half of a byte lie side by side, which is much faster to read.
        for (let i = 0; i < bases.length; i++) bases[i] = (scramble(situations[i] + Math.imul(soFar, 0x9e3779b1)) >>> (32 - BYTE_SLOT_BITS)) & -16;
        half = 1;
      }
      for (let i = 0; i < bases.length; i++) slots[i] = bases[i] + half;
      const isMatching = matchLength > 0 && expected >> (bit + 1) === soFar;
      slots[memory] = isMatching ? Math.min(matchLength, 32) * 2 + ((expected >> bit) & 1) : 0;
      const mixer = (isMatching ? (matchLength > 15 ? 512 : 256) : 0) + soFar;
      const found = code(source ? (source[at] >> bit) & 1 : 0, mixer, before + soFar);
      soFar = soFar * 2 + found;
      half = half * 2 + found;
    }

    const byte = soFar & 255;
    bytes[at] = byte;
    if (matchLength && bytes[matchAt] === byte) {
      matchLength++;
      matchAt++;
    } else matchLength = 0;
    const isLetter = (byte > 47 && byte < 58) || (byte > 64 && byte < 91) || (byte > 96 && byte < 123) || byte === 36 || byte === 95;
    if (isLetter) word = Math.imul(word + byte + 1, 0x2c9277b5);
    else {
      wordBefore = Math.imul(wordBefore + word, 0x2f0b4c47) + byte;
      word = 0;
    }
    if (at < 5) continue;
    let recent = 0;
    for (let i = 0; i < 6; i++) recent = scramble(recent * 257 + bytes[at - i] + 1);
    recent >>>= 32 - MATCH_BITS;
    if (!matchLength && lastSeen[recent]) {
      matchAt = lastSeen[recent];
      matchLength = 1;
    }
    lastSeen[recent] = at + 1;
  }
  return input ? bytes : finish();
}

/** @param {Uint8Array} bytes */
export const packBytes = (bytes) => codeBytes(bytes.length, bytes);

/** @param {Uint8Array} packed @param {number} length of the original */
export const unpackBytes = (packed, length) => codeBytes(length, null, packed);
