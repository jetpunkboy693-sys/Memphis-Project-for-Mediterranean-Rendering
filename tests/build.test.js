// Build tests: packing, shader trimming, dropping unused code. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { deflateSync, inflateSync } from 'node:zlib';
import { createNumberCoder, packBytes, unpackBytes } from '../script/bitPacker.js';
import { dropUnused, packFiles, pruneShader, slimPng, trimShaders } from '../tools/shrinkBuild.js';

const three = await readFile(new URL('../node_modules/three/build/three.module.js', import.meta.url), 'utf8');

test('trimming keeps only the shaders in use, with all their pieces', () => {
  const { code, kept } = trimShaders(three, 'new THREE.MeshLambertMaterial()');
  assert.ok(kept.has('meshlambert_frag') && kept.has('fog_vertex') && kept.has('colorspace_pars_fragment') && !kept.has('meshphysical_frag'));
  assert.ok(three.length - code.length > 100000, 'unused shader text should be gone');
  assert.match(code, /#error meshphysical_frag was left out/);
  assert.match(code, /defined\(USE_ENVMAP\).*#error Left out by/, 'a switch that was left out should explain itself');
});

test('using a new material brings its shader back', () => {
  assert.ok(trimShaders(three, 'castShadow = true').kept.has('depth_vert'));
  assert.ok(trimShaders(three, "import { GLTFLoader } from 'three/addons'").kept.has('meshphysical_frag'));
});

test('switches that can never be on take their shader parts with them', () => {
  const off = new Set(['USE_A', 'NUM_B']);
  const prune = (/** @type {string} */ text) => pruneShader(text, off).split('\n').filter(Boolean);
  assert.deepEqual(prune('#ifdef USE_A\n a;\n#else\n b; // note\n#endif'), ['b;']);
  assert.deepEqual(prune('#ifndef USE_A\na;\n#ifdef C\nc;\n#endif\n#endif'), ['a;', '#ifdef C', 'c;', '#endif']);
  assert.deepEqual(prune('#if defined( USE_A ) || defined( C )\na;\n#endif'), ['#if defined( USE_A ) || defined( C )', 'a;', '#endif']);
  assert.deepEqual(prune('#if defined( USE_A ) && defined( C )\na;\n#endif'), []);
  assert.deepEqual(prune('#if ( NUM_B > 0 )\na;\n#endif\n#if NUM_C > 0\nc;\n#endif'), ['#if NUM_C > 0', 'c;', '#endif']);
  assert.deepEqual(prune('#ifdef USE_A\na;\n#elif defined( C )\nc;\n#else\nd;\n#endif'), ['#if defined( C )', 'c;', '#else', 'd;', '#endif']);
  assert.deepEqual(prune('#ifdef C\nc;\n#elif defined( USE_A )\na;\n#else\nd;\n#endif'), ['#ifdef C', 'c;', '#else', 'd;', '#endif']);
  assert.deepEqual(prune('a;\n#endif'), ['a;', '#endif'], 'half a switch is left alone');
});

test('only code that nothing mentions is dropped', () => {
  const { code } = dropUnused(`
    class Tool { constructor() { this.go = function () { return this.inner(); }; this.idle = function () {}; } inner() { return 1; } never() { return this.alsoNever(); } alsoNever() {} viaText() { return 2; } get size() { return 3; } }
    function helper() { return new Tool(); }
    function unused() { return helper().never(); }
    const quiet = { a: 1 };
    Tool.prototype.kind = 'tool';
    const tool = helper();
    globalThis.result = [tool.go(), tool['viaText'](), tool.size, tool.kind];
  `);
  for (const gone of ['never', 'alsoNever', 'unused', 'idle', 'quiet']) assert.ok(!code.includes(gone), `${gone} should be gone`);
  new Function(code)();
  assert.deepEqual(/** @type {any} */ (globalThis).result, [1, 2, 3, 'tool']);
  assert.throws(() => dropUnused("const a = {}; a['get' + b]();"), /glued together/);
});

test('packing loses nothing', () => {
  const text = new TextEncoder().encode('const land = river + road; const river = 2, road = 3; '.repeat(40));
  const noise = Uint8Array.from({ length: 3000 }, (_, i) => (Math.imul(i + 7, 0x5bd1e995) >>> 13) & 255);
  for (const bytes of [new Uint8Array(0), Uint8Array.of(0), Uint8Array.of(255, 255, 0, 0, 0), text, noise]) {
    assert.deepEqual(unpackBytes(packBytes(bytes), bytes.length), bytes);
  }
  assert.ok(packBytes(text).length < 120, 'repeated text should nearly vanish');

  const numbers = [0, 0, 1, -1, 5, -300, 2 ** 31 - 2, -(2 ** 31) + 2, ...Array.from({ length: 500 }, (_, i) => (i * 37) % 23 - 11)];
  const writer = createNumberCoder();
  numbers.forEach((number, i) => writer.codeNumber(number, i % 3, i % 5, i % 2));
  const reader = createNumberCoder(writer.finish());
  assert.deepEqual(numbers.map((_, i) => reader.codeNumber(0, i % 3, i % 5, i % 2)), numbers);
  assert.throws(() => writer.codeNumber(0.5, 0), /whole number/);
});

test('packed files stay readable in every browser', () => {
  // These bytes were packed once and may never change: they prove that the guesses come out the same everywhere.
  const packed = packBytes(new TextEncoder().encode('Memphis, Saqqara, Giza. Memphis, Saqqara, Giza.'));
  assert.equal(Buffer.from(packed).toString('hex'), 'a52bfe5394069204d86b05de4f874d6d8d77b42049278d');
});

test('pictures lose their notes but keep every pixel', () => {
  /** A 4 x 2 grey picture with a note in it. The checksums don't matter here. */
  const chunk = (/** @type {string} */ name, /** @type {number[] | Uint8Array} */ data) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    return Buffer.concat([size, Buffer.from(name), Buffer.from(data), Buffer.alloc(4)]);
  };
  const pixels = deflateSync(Buffer.from([0, 10, 20, 30, 40, 0, 50, 60, 70, 80]));
  const file = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', [0, 0, 0, 4, 0, 0, 0, 2, 8, 0, 0, 0, 0]),
    chunk('tEXt', Buffer.from('painted by me')), chunk('IDAT', pixels), chunk('IEND', []),
  ]);
  const slim = Buffer.from(slimPng(file));
  assert.deepEqual([...slim.toString('latin1').matchAll(/IHDR|PLTE|IDAT|IEND|tEXt/g)].map(String), ['IHDR', 'IDAT', 'IEND']);
  const readPixels = (/** @type {Buffer} */ png) => {
    const at = png.indexOf('IDAT');
    return inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)));
  };
  assert.deepEqual(readPixels(slim), readPixels(file));
});

test('game.bin holds every file', () => {
  const files = [{ name: 'main.js', bytes: Buffer.from('let a = 1;') }, { name: '0.bin', bytes: Buffer.from([1, 2, 3]) }];
  const packed = Buffer.from(packFiles(files));
  const unpacked = Buffer.from(unpackBytes(packed.subarray(8 + 3), packed.readUInt32BE(0))).toString();
  assert.equal(unpacked, 'main.js 10 0.bin 3\nlet a = 1;');
  assert.deepEqual([...packed.subarray(8, 11)], [1, 2, 3]);
});
