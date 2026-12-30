// Surface textures: loads assets/textures/*.png into one stack that every shape shares.
import * as THREE from 'three';
import { TEXTURE_NAMES, TEXTURE_SIZE } from '../config.js';

/** @type {Record<string, string>} */
const textureUrls = import.meta.glob('../../assets/textures/*.png', { eager: true, query: '?url', import: 'default' });

export async function loadSurfaceTextures() {
  const { pixels } = TEXTURE_SIZE;
  const canvas = new OffscreenCanvas(pixels, pixels);
  const context = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d', { willReadFrequently: true }));
  const stack = new Uint8Array(pixels * pixels * 4 * TEXTURE_NAMES.length);

  const images = await Promise.all(TEXTURE_NAMES.map(async (name) => {
    const response = await fetch(textureUrls[`../../assets/textures/${name}.png`]);
    if (!response.ok) throw new Error(`Texture ${name}.png did not load`);
    return createImageBitmap(await response.blob());
  }));
  images.forEach((image, i) => {
    if (image.width !== pixels || image.height !== pixels) {
      throw new Error(`${TEXTURE_NAMES[i]}.png must be ${pixels} x ${pixels} pixels`);
    }
    context.drawImage(image, 0, 0);
    stack.set(context.getImageData(0, 0, pixels, pixels).data, i * pixels * pixels * 4);
  });

  const texture = new THREE.DataArrayTexture(stack, pixels, pixels, TEXTURE_NAMES.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // Crisp pixels up close. Further away it switches to smaller copies, also unblended, which stops shimmering.
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapNearestFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
