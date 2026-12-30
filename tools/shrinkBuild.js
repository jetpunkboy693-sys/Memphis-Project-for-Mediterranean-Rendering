// Shrink build: makes the finished game as small as possible, without changing what it does.
// Order of work: trim three.js's shaders -> drop unused code -> (Vite shortens the code) -> pack everything into one file.
// It reads our own code to see what is used, so it needs no upkeep. The game while developing is untouched.
import { readFileSync, readdirSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { build, parseAst } from 'vite';
import { packBytes, unpackBytes } from '../script/bitPacker.js';

// ============================================================================
// SHADERS
// Drops shaders of materials the game never uses, and the parts of the others that can never be switched on.
// ============================================================================

/** What to look for in our code, and the three.js shaders it needs. */
const SHADERS_NEEDED = [
  [/MeshBasicMaterial|LineBasicMaterial/, 'meshbasic'],
  [/MeshLambertMaterial/, 'meshlambert'],
  [/MeshPhongMaterial/, 'meshphong'],
  [/MeshStandardMaterial|MeshPhysicalMaterial/, 'meshphysical'],
  [/MeshToonMaterial/, 'meshtoon'],
  [/MeshMatcapMaterial/, 'meshmatcap'],
  [/MeshNormalMaterial/, 'meshnormal'],
  [/LineDashedMaterial/, 'linedashed'],
  [/PointsMaterial/, 'points'],
  [/SpriteMaterial/, 'sprite'],
  [/ShadowMaterial/, 'shadow'],
  [/MeshDepthMaterial|shadowMap|castShadow/, 'depth', 'distance'],
  [/scene\.background = .*[Tt]exture/, 'background', 'backgroundCube', 'cube', 'equirect'],
  // Loaded models bring their own materials.
  [/GLTFLoader/, 'meshbasic', 'meshphysical', 'points'],
];

/** Features of a shader that stay off unless our code asks for them: what to look for in our code, and their switches. */
const SHADER_SWITCHES = [
  [/alphaHash/, 'USE_ALPHAHASH'], [/alphaTest/, 'USE_ALPHATEST'], [/alphaToCoverage/, 'ALPHA_TO_COVERAGE'],
  [/alphaMap/, 'USE_ALPHAMAP'], [/aoMap/, 'USE_AOMAP'], [/lightMap/, 'USE_LIGHTMAP'], [/bumpMap/, 'USE_BUMPMAP'],
  [/normalMap/, 'USE_NORMALMAP', 'USE_NORMALMAP_TANGENTSPACE', 'USE_NORMALMAP_OBJECTSPACE', 'USE_PACKED_NORMALMAP'],
  [/displacementMap/, 'USE_DISPLACEMENTMAP'], [/emissiveMap/, 'USE_EMISSIVEMAP'], [/specularMap/, 'USE_SPECULARMAP'],
  [/envMap|\.environment/, 'USE_ENVMAP'], [/\bmap:|\.map = /, 'USE_MAP'], [/tangent/i, 'USE_TANGENT'], [/anisotropy/, 'USE_ANISOTROPY'],
  [/clearcoat/, 'USE_CLEARCOAT', 'USE_CLEARCOAT_NORMALMAP'], [/retroreflection/, 'USE_RETROREFLECTION'],
  [/BatchedMesh/, 'USE_BATCHING', 'USE_BATCHING_COLOR'], [/InstancedMesh/, 'USE_INSTANCING', 'USE_INSTANCING_COLOR', 'USE_INSTANCING_MORPH'],
  [/Skinned/, 'USE_SKINNING'], [/morph/, 'USE_MORPHTARGETS', 'USE_MORPHNORMALS', 'USE_MORPHCOLORS'],
  [/shadowMap|castShadow/, 'USE_SHADOWMAP'], [/LightProbe/, 'USE_LIGHT_PROBES'], [/FogExp2/, 'FOG_EXP2'], [/flatShading/, 'FLAT_SHADED'],
  [/logarithmicDepthBuffer/, 'USE_LOGARITHMIC_DEPTH_BUFFER'], [/reversedDepthBuffer/, 'USE_REVERSED_DEPTH_BUFFER'],
  [/dithering/, 'DITHERING'], [/premultipliedAlpha/, 'PREMULTIPLIED_ALPHA'], [/toneMapping/, 'TONE_MAPPING'],
  [/VideoTexture/, 'DECODE_VIDEO_TEXTURE', 'DECODE_VIDEO_TEXTURE_EMISSIVE'], [/DoubleSide/, 'DOUBLE_SIDED'], [/BackSide/, 'FLIP_SIDED'],
];
/** The same for things that are counted: with none of them, three.js fills in 0. */
const SHADER_COUNTS = [
  [/SunLight/, 'NUM_SUN_LIGHTS'], [/PointLight/, 'NUM_POINT_LIGHTS'], [/SpotLight/, 'NUM_SPOT_LIGHTS'], [/RectAreaLight/, 'NUM_RECT_AREA_LIGHTS'],
  [/LightProbeGrid/, 'NUM_LIGHT_PROBE_GRIDS'], [/clippingPlanes/, 'NUM_CLIPPING_PLANES'],
];
/** Loaded models can switch on anything. */
const BRINGS_ANYTHING = /GLTFLoader/;
const DEV_ONLY = /debugPanel\.js$/;

/** @param {URL} folder */
function readOurCode(folder) {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.js') && !DEV_ONLY.test(name))
    .map((name) => readFileSync(new URL(name, folder), 'utf8'))
    .join('\n');
}

/** Is a switch test true, false, or unknown (null)? @param {string} test such as `defined( USE_MAP ) && NUM_LIGHTS > 0` @param {Set<string>} off */
function decide(test, off) {
  const tokens = test.match(/defined\s*\(\s*\w+\s*\)|defined\s+\w+|\|\||&&|!(?!=)|[()]|[^\s()&|!]+|!=/g) ?? [];
  let at = 0;
  /** @returns {boolean | null} */
  const readOne = () => {
    const token = tokens[at++];
    if (token === '!') {
      const value = readOne();
      return value === null ? null : !value;
    }
    if (token === '(') {
      const value = readAny();
      at++;
      return value;
    }
    const name = token?.match(/^defined\W+(\w+)/)?.[1];
    if (name) return off.has(name) ? false : null;
    // A comparison such as NUM_LIGHTS > 0. Read to its end.
    const from = at - 1;
    while (at < tokens.length && !/^(\|\||&&|\))$/.test(tokens[at])) at++;
    return off.has(tokens[from]) && tokens.slice(from + 1, at).join('') === '>0' ? false : null;
  };
  const readAll = () => {
    let value = readOne();
    while (tokens[at] === '&&') {
      at++;
      const next = readOne();
      value = value === false || next === false ? false : value && next;
    }
    return value;
  };
  const readAny = () => {
    let value = readAll();
    while (tokens[at] === '||') {
      at++;
      const next = readAll();
      value = value === true || next === true ? true : value === null || next === null ? null : false;
    }
    return value;
  };
  return readAny();
}

/** Removes the parts of a shader that need a switch which is always off, plus comments and indents.
 * @param {string} shader @param {Set<string>} off */
export function pruneShader(shader, off) {
  const lines = shader.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((line) => line.replace(/\/\/.*/, '').trim()).filter(Boolean);
  /** One entry per open #if. settled: a branch that is always taken came first. written: the #if itself was kept.
   * @type {{ show: boolean, settled: boolean, written: boolean }[]} */
  const open = [];
  const isShown = () => open.every(({ show }) => show);
  const kept = [];
  for (const line of lines) {
    const [, word, test = ''] = line.match(/^#\s*(ifdef|ifndef|if|elif|else|endif)\b\s*(.*)$/) ?? [];
    if (!word) {
      if (isShown()) kept.push(line);
      continue;
    }
    const last = open[open.length - 1];
    if (word === 'endif') {
      if (!last) return lines.join('\n'); // it closes something from another piece; leave this one alone
      open.pop();
      if (last.written && isShown()) kept.push(line);
      continue;
    }
    if (word === 'else' || word === 'elif') {
      if (!last) return lines.join('\n');
      const answer = last.settled ? false : word === 'else' ? true : decide(test, off);
      last.show = true; // look at the levels above only
      const shown = isShown();
      last.show = answer !== false;
      if (shown && last.show) {
        if (last.written) kept.push(answer ? '#else' : line);
        else if (!answer) {
          kept.push(`#if ${test}`);
          last.written = true;
        }
      }
      if (answer) last.settled = true;
      continue;
    }
    const answer = word === 'if' ? decide(test, off) : off.has(test.trim()) ? word === 'ifndef' : null;
    if (answer === null && isShown()) kept.push(line);
    open.push({ show: answer !== false, settled: answer === true, written: answer === null });
  }
  if (open.length) return lines.join('\n');
  // Spaces only matter between words, and on # lines.
  return kept.map((line) => (line.startsWith('#') ? line : line.replace(/\s*([(){};,=*<>?:[\]])\s*/g, '$1'))).join('\n');
}

/** @param {string} three three.js's source @param {string} ourCode */
export function trimShaders(three, ourCode) {
  const table = three.match(/const ShaderChunk = \{([^}]*)\}/)?.[1];
  if (!table) throw new Error('trimShaders: three.js has changed; its shader table was not found');
  /** Shader name -> name of the variable that holds it. */
  const holders = new Map([...table.matchAll(/(\w+): ([\w$]+)/g)].map(([, name, holder]) => [name, holder]));
  const readShader = (/** @type {string} */ name) => {
    const holder = holders.get(name)?.replaceAll('$', '\\$');
    const text = holder && three.match(new RegExp(`^(?:var|const) ${holder} = (".*");$`, 'm'))?.[1];
    if (!text) throw new Error(`trimShaders: three.js has changed; shader ${name} was not found`);
    return text;
  };

  const findOff = (/** @type {(RegExp | string)[][]} */ list) => (BRINGS_ANYTHING.test(ourCode) ? [] : list.flatMap(([clue, ...names]) =>
    ((/** @type {RegExp} */ (clue)).test(ourCode) ? [] : /** @type {string[]} */ (names))));
  const switches = findOff(SHADER_SWITCHES);
  const counts = findOff(SHADER_COUNTS);
  const off = new Set([...switches, ...counts]);

  // Keep every shader we use, plus the pieces those are made of.
  const kept = new Set();
  const keep = (/** @type {string} */ name) => {
    if (kept.has(name)) return;
    kept.add(name);
    for (const [, piece] of readShader(name).matchAll(/#include <(\w+)>/g)) keep(piece);
  };
  // Pieces that three.js adds to shaders by itself, such as screen colours.
  for (const [, piece] of three.matchAll(/ShaderChunk\[\s*'(\w+)'\s*\]/g)) {
    if (piece !== 'tonemapping_pars_fragment' || !off.has('TONE_MAPPING')) keep(piece);
  }
  for (const [clue, ...names] of SHADERS_NEEDED) {
    if (!(/** @type {RegExp} */ (clue)).test(ourCode)) continue;
    for (const name of names) ['vert', 'frag'].forEach((part) => keep(`${name}_${part}`));
  }

  // Whatever is left out explains itself if it is ever used. Every shader starts with the piece called common.
  const guard = off.size ? `#if ${[...switches.map((name) => `defined(${name})`), ...counts.map((name) => `${name}>0`)].join('||')}\n#error Left out by tools/shrinkBuild.js\n#endif\n` : '';
  for (const name of holders.keys()) {
    const text = readShader(name);
    const shader = kept.has(name)
      ? (name === 'common' ? guard : '') + pruneShader(JSON.parse(text), off)
      : `#error ${name} was left out by tools/shrinkBuild.js`;
    three = three.replace(text, () => JSON.stringify(shader));
  }
  return { code: three, kept, off };
}

// ============================================================================
// UNUSED CODE
// A bundler drops functions nobody calls, but keeps every method of a class it needs. This goes further: it follows
// every name from the code that runs, and drops functions, classes and methods whose name never comes up.
// A name counts as used however it is written: a.name, a['name'], { name }, or 'name' as a whole string.
// Names glued together from pieces, such as a['get' + x], would be missed, so the build stops if it finds one.
// ============================================================================

/** @typedef {any} Node */

/** Methods that JavaScript itself calls. */
const CALLED_BY_LANGUAGE = new Set(['constructor', 'toString', 'valueOf', 'then', 'next', 'return', 'handleEvent', 'connectedCallback']);

/** @param {string} code of a whole bundle */
export function dropUnused(code) {
  /** Parts that nothing has mentioned yet, by name. '$name' is a variable, '.name' a property.
   * @type {Map<string, { cut: Node, inside: Node[] }[]>} */
  const waiting = new Map();
  const used = new Set();
  /** @type {Node[]} */
  const queue = [];

  const use = (/** @type {string} */ name) => {
    if (used.has(name)) return;
    used.add(name);
    for (const { inside } of waiting.get(name) ?? []) queue.push(...inside);
    waiting.delete(name);
  };
  /** Keeps a part only once its name comes up. @param {string} name @param {Node} cut @param {Node[]} inside */
  const wait = (name, cut, inside) => {
    if (used.has(name)) queue.push(...inside);
    else waiting.set(name, [...(waiting.get(name) ?? []), { cut, inside }]);
  };
  const isFunction = (/** @type {Node} */ node) => node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression';
  const nameOf = (/** @type {Node} */ key) => String(key.name ?? key.value);

  /** Can this value be dropped, because making it does nothing else? @param {Node} node @returns {boolean} */
  const isQuiet = (node) => {
    if (!node || node.type === 'Literal' || node.type === 'Identifier' || isFunction(node)) return true;
    if (node.type === 'ObjectExpression') return node.properties.every((/** @type {Node} */ p) => p.type === 'Property' && !p.computed && isQuiet(p.value));
    if (node.type === 'ArrayExpression') return node.elements.every((/** @type {Node} */ e) => e && e.type !== 'SpreadElement' && isQuiet(e));
    if (node.type === 'UnaryExpression') return isQuiet(node.argument);
    if (node.type === 'BinaryExpression') return isQuiet(node.left) && isQuiet(node.right);
    if (node.type === 'ClassExpression') return isQuiet(node.superClass) && node.body.body.every((/** @type {Node} */ m) => m.type === 'MethodDefinition' || (m.type === 'PropertyDefinition' && (!m.static || isQuiet(m.value))));
    // Library authors mark harmless calls themselves.
    return (node.type === 'NewExpression' || node.type === 'CallExpression') && /__PURE__\s*\*\/\s*$/.test(code.slice(Math.max(0, node.start - 24), node.start));
  };

  /** @param {Node} node @param {boolean} [isTop] straight in the file, not inside anything */
  function visit(node, isTop) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((part) => visit(part, isTop));
    if (typeof node.type !== 'string') return;
    if (node.type === 'Identifier') return use(`$${node.name}`);
    if (node.type === 'Literal') return typeof node.value === 'string' ? use(`.${node.value}`) : undefined;
    if (node.type === 'MemberExpression') {
      visit(node.object);
      if (!node.computed) return use(`.${nameOf(node.property)}`);
      const { type, operator, left, right, quasis = [] } = node.property;
      const pieces = type === 'BinaryExpression' && operator === '+' ? [left.value, right.value] : quasis.map((/** @type {Node} */ { value }) => value.cooked);
      const text = pieces.filter((/** @type {unknown} */ piece) => typeof piece === 'string').join('');
      if (/^[\w$]*[A-Za-z][\w$]*$/.test(text)) { // anything with a dot or slash in it is no function's name
        throw new Error(`dropUnused: a name is glued together here, so it cannot be followed: ${code.slice(node.start, node.end)}`);
      }
      return visit(node.property);
    }
    if (node.type === 'CallExpression' && nameOf(node.callee.property ?? node.callee) === 'stringify') {
      // JSON.stringify calls toJSON on what it is given. three.js only copies our own plain notes (userData) this way.
      if (nameOf(node.arguments[0].property ?? node.arguments[0]) !== 'userData') use('.toJSON');
    }
    if (node.type === 'Property') {
      if (node.computed) visit(node.key);
      else use(`.${nameOf(node.key)}`);
      return visit(node.value);
    }
    if (node.type === 'PropertyDefinition') {
      if (node.computed) visit(node.key);
      return visit(node.value);
    }
    if (node.type === 'MethodDefinition') {
      if (node.computed) visit(node.key);
      if (node.computed || node.key.type === 'PrivateIdentifier' || CALLED_BY_LANGUAGE.has(nameOf(node.key))) return visit(node.value);
      return wait(`.${nameOf(node.key)}`, node, [node.value]);
    }
    if (node.type === 'FunctionDeclaration') return wait(`$${node.id.name}`, node, [node.params, node.body]);
    if (node.type === 'ClassDeclaration') return wait(`$${node.id.name}`, node, [node.superClass, node.body]);
    if (node.type === 'VariableDeclaration' && isTop && node.declarations.length === 1) {
      const [{ id, init }] = node.declarations;
      if (id.type === 'Identifier' && isQuiet(init)) return wait(`$${id.name}`, node, [init]);
    }
    if (node.type === 'ExpressionStatement' && node.expression.type === 'AssignmentExpression' && node.expression.operator === '=') {
      const { left, right } = node.expression;
      // this.name = function
      if (left.type === 'MemberExpression' && !left.computed && left.object.type === 'ThisExpression' && isFunction(right)) return wait(`.${nameOf(left.property)}`, node, [right]);
      // SomeClass.prototype.name = value
      let owner = left;
      while (owner.type === 'MemberExpression' && !owner.computed) owner = owner.object;
      if (isTop && owner !== left && owner.type === 'Identifier' && isQuiet(right)) return wait(`$${owner.name}`, node, [left, right]);
    }
    for (const key in node) if (key !== 'type') visit(node[key], false);
  }

  visit(parseAst(code).body, true);
  while (queue.length) visit(queue.pop());

  const cuts = [...waiting.values()].flat().map(({ cut }) => cut).sort((a, b) => a.start - b.start);
  let kept = '';
  let at = 0;
  for (const { type, start, end } of cuts) {
    if (start < at) continue; // inside something that is already gone
    kept += code.slice(at, start) + (type === 'MethodDefinition' ? '' : ';');
    at = end;
  }
  return { code: kept + code.slice(at), dropped: cuts.length };
}

// ============================================================================
// PACKING
// Puts every file of the finished game into game.bin, and a small loader into index.html.
// ============================================================================

const PNG_KEPT = ['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']; // the picture itself; the rest is notes from the paint program

/** Takes the notes out of a PNG. Its pixels stay the same, but are left unpacked: game.bin packs them better.
 * @param {Uint8Array} file */
export function slimPng(file) {
  const png = Buffer.from(file);
  const chunks = [];
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at);
    const name = png.toString('latin1', at + 4, at + 8);
    if (PNG_KEPT.includes(name)) chunks.push({ name, data: png.subarray(at + 8, at + 8 + size) });
    at += size + 12;
  }
  const pixels = deflateSync(inflateSync(Buffer.concat(chunks.filter(({ name }) => name === 'IDAT').map(({ data }) => data))), { level: 0 });
  const rest = chunks.filter(({ name }) => name !== 'IDAT');
  const parts = [...rest.slice(0, -1), { name: 'IDAT', data: pixels }, rest[rest.length - 1]].map(({ name, data }) => {
    const chunk = Buffer.alloc(data.length + 12);
    chunk.writeUInt32BE(data.length);
    chunk.write(name, 4, 'latin1');
    chunk.set(data, 8);
    chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
    return chunk;
  });
  return Buffer.concat([png.subarray(0, 8), ...parts]);
}

/** Packs files into game.bin, as script/gameLoader.js reads it. @param {{ name: string, bytes: Uint8Array }[]} files @returns {Uint8Array} */
export function packFiles(files) {
  const isPacked = (/** @type {{ name: string }} */ { name }) => name.endsWith('.bin'); // terrain.bin gets bigger if it is packed twice
  const asIs = files.filter(isPacked);
  const others = files.filter((file) => !isPacked(file));
  const list = Buffer.from(`${[...others, ...asIs].map(({ name, bytes }) => `${name} ${bytes.length}`).join(' ')}\n`);
  const all = Buffer.concat([list, ...others.map(({ bytes }) => bytes)]);
  const packed = packBytes(all);
  if (!all.equals(unpackBytes(packed, all.length))) throw new Error('packFiles: game.bin does not unpack to the same bytes');
  const sizes = Buffer.alloc(8);
  sizes.writeUInt32BE(all.length);
  sizes.writeUInt32BE(asIs.reduce((sum, { bytes }) => sum + bytes.length, 0), 4);
  return Buffer.concat([sizes, ...asIs.map(({ bytes }) => bytes), packed]);
}

/** @returns {Promise<string>} the loader as one short script */
async function buildLoader() {
  const entry = new URL('../script/gameLoader.js', import.meta.url).pathname;
  const result = /** @type {any} */ (await build({
    configFile: false, logLevel: 'silent', publicDir: false,
    build: { write: false, target: 'es2023', modulePreload: false, rolldownOptions: { input: decodeURIComponent(entry) } },
  }));
  return result.output[0].code.trim();
}

/** Replaces the files of a finished build by game.bin. @param {Record<string, any>} bundle */
async function packBundle(bundle) {
  const outputs = Object.values(bundle).filter(({ fileName }) => fileName !== 'index.html');
  const main = outputs.find(({ isEntry }) => isEntry);
  const others = outputs.filter((output) => output !== main);
  // Code first, then what does not look like code. Short names, because the originals carry a checksum.
  const names = new Map([[main.fileName, 'main.js'], ...others.map(({ fileName }, i) => /** @type {[string, string]} */ ([fileName, `${i}.${fileName.split('.').pop()}`]))]);
  const readName = (/** @type {string} */ name) => names.get(others.concat(main).find(({ fileName }) => fileName.endsWith(name))?.fileName);
  /** Asks the loader's list for a file instead of the server. @param {string} code */
  const relink = (code) => code.replace(/new URL\((["'`])([^"'`]+)\1,\s*import\.meta\.url\)\.href/g, (_, quote, name) => {
    if (!readName(name)) throw new Error(`packBundle: ${name} is not in the build`);
    return `packedFiles[\`${readName(name)}\`]`;
  });
  const files = [main, ...others.sort((a, b) => Number(b.fileName.endsWith('.js')) - Number(a.fileName.endsWith('.js')))].map((output) => {
    const { fileName } = output;
    const name = /** @type {string} */ (names.get(fileName));
    const content = output.code ?? output.source;
    if (name.endsWith('.js')) return { name, bytes: Buffer.from(relink(typeof content === 'string' ? content : Buffer.from(content).toString()).trim()) };
    return { name, bytes: name.endsWith('.png') ? slimPng(content) : content };
  });
  for (const { fileName } of outputs) delete bundle[fileName];
  const page = bundle['index.html'];
  const loader = await buildLoader();
  page.source = String(page.source)
    .replace(/\s*<script type="module"[^>]*><\/script>/, '')
    .replace(/\s*<\/body>/, () => `<script type="module">${loader.replaceAll('</script', '<\\/script')}</script></body>`)
    .replace(/\n\s*/g, '\n');
  return packFiles(files);
}

// ============================================================================
// VITE
// ============================================================================

/** @returns {import('vite').Plugin} */
export const shrinkBuildPlugin = () => ({
  name: 'shrink-build',
  apply: 'build',
  transform(code, id) {
    if (!id.endsWith('three/build/three.module.js')) return null;
    return { code: trimShaders(code, readOurCode(new URL('../script/', import.meta.url))).code, map: null };
  },
  renderChunk: (code) => ({ code: dropUnused(code).code, map: null }),
  generateBundle: {
    order: 'post',
    async handler(_, bundle) {
      this.emitFile({ type: 'asset', fileName: 'game.bin', source: await packBundle(bundle) });
    },
  },
});
