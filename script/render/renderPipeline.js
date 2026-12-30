// Render pipeline: draws at 428 x 240, adds light bloom, then scales up in whole pixels.
import * as THREE from 'three';
import { BloomEffect, EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import { SCREEN } from '../config.js';

// Measure fog by true distance. The default only measures straight ahead,
// which lets the edge of the loaded area show in the corners of the screen.
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = length(mvPosition.xyz);
#endif`;

/** @param {HTMLCanvasElement} canvas @param {THREE.Scene} scene @param {THREE.Camera} camera */
export function createRenderPipeline(canvas, scene, camera) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.info.autoReset = false; // count the whole frame, not only the last pass

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.setSize(SCREEN.width, SCREEN.height, false);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new BloomEffect({ intensity: 0.35, luminanceThreshold: 0.6, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 4 });
  composer.addPass(new EffectPass(camera, bloom));

  // Only whole-number scaling, so every game pixel is the same size on screen.
  function fitWindow() {
    const pixelRatio = devicePixelRatio || 1;
    const fit = Math.min((innerWidth * pixelRatio) / SCREEN.width, (innerHeight * pixelRatio) / SCREEN.height);
    const scale = fit >= 1 ? Math.floor(fit) : fit;
    canvas.style.width = `${(SCREEN.width * scale) / pixelRatio}px`;
    canvas.style.height = `${(SCREEN.height * scale) / pixelRatio}px`;
  }
  addEventListener('resize', fitWindow);
  fitWindow();

  return {
    renderer,
    /** @param {number} seconds */
    render(seconds) {
      renderer.info.reset();
      composer.render(seconds);
    },
  };
}
