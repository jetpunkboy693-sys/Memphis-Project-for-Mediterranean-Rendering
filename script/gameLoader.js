// Game loader: the only code in the finished game's index.html. It unpacks game.bin and starts the game.
// It is not used while developing. tools/shrinkBuild.js builds it and makes game.bin.
import { unpackBytes } from './bitPacker.js';

const TYPES = { js: 'text/javascript', png: 'image/png' };

async function loadGame() {
  const response = await fetch('game.bin');
  if (!response.ok) throw new Error(`game.bin did not load (${response.status})`);
  // game.bin: two sizes of 4 bytes each, then the files that cannot be packed any further, then the packed ones.
  // Unpacked, those start with one line that lists all files: name, size, name, size...
  const file = new Uint8Array(await response.arrayBuffer());
  const sizes = new DataView(file.buffer);
  const [unpackedSize, asIsSize] = [sizes.getUint32(0), sizes.getUint32(4)];
  const bytes = new Uint8Array(unpackedSize + asIsSize);
  bytes.set(unpackBytes(file.subarray(8 + asIsSize), unpackedSize));
  bytes.set(file.subarray(8, 8 + asIsSize), unpackedSize);
  let position = bytes.indexOf(10) + 1;
  const list = new TextDecoder().decode(bytes.subarray(0, position - 1)).split(' ');
  /** @type {Record<string, string>} */
  const files = {};
  for (let i = 0; i < list.length; i += 2) {
    const [name, size] = [list[i], Number(list[i + 1])];
    const type = TYPES[/** @type {keyof typeof TYPES} */ (name.split('.')[1])];
    files[name] = URL.createObjectURL(new Blob([/** @type {any} */ (bytes.subarray(position, (position += size)))], { type }));
  }
  Object.assign(globalThis, { packedFiles: files }); // the game's own code finds its files here
  await import(/* @vite-ignore */ files['main.js']);
}

loadGame().catch((error) => {
  const message = document.querySelector('#message');
  if (message) message.textContent = `The game could not start: ${error.message}`;
});
