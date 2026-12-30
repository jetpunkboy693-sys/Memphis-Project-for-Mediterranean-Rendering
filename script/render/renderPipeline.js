// Render pipeline: draws at 428 x 240, then scales up in whole pixels.
import * as THREE from 'three';
import { SCREEN } from '../config.js';

// Measure fog by true distance. The default only measures straight ahead,
// which lets the edge of the loaded area show in the corners of the screen.
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = length(mvPosition.xyz);
#endif`;

// Place vertices in the world first, then in the view. Chunk offsets are whole metres, so two
// chunks that share a border get exactly the same numbers and no pixel can slip between them.
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace(
  'modelViewMatrix * mvPosition',
  'viewMatrix * (modelMatrix * mvPosition)',
);

/** @param {HTMLCanvasElement} canvas */
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(SCREEN.width, SCREEN.height, false);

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
  return renderer;
}
