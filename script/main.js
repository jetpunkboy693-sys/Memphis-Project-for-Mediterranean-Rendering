// Main: loads the terrain, connects the parts and runs the game loop.
import * as THREE from 'three';
import terrainUrl from '../assets/terrain/terrain.bin?url';
import { LIGHT, PLACES, VIEW } from './config.js';
import { createPlayer } from './player.js';
import { createRenderer, loadSurfaceTextures } from './renderer.js';
import { createChunkManager } from './chunkManager.js';
import { createWorldOrigin } from './worldOrigin.js';

const MAX_FRAME_TIME = 0.1; // seconds; stops huge jumps after a pause

async function startGame() {
  // --- Terrain data and textures ---
  const response = await fetch(terrainUrl);
  if (!response.ok) throw new Error(`Terrain file did not load (${response.status})`);
  const terrainFile = new Uint8Array(await response.arrayBuffer());
  const textures = await loadSurfaceTextures();

  // --- Scene ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(VIEW.skyColor);
  scene.fog = new THREE.Fog(VIEW.skyColor, VIEW.fogNear, VIEW.far);
  const sun = new THREE.DirectionalLight(LIGHT.sun.color, LIGHT.sun.strength);
  sun.position.fromArray(LIGHT.sun.direction); // direction only, so it needs no origin tracking
  scene.add(sun, new THREE.HemisphereLight(LIGHT.sky.color, LIGHT.sky.ground, LIGHT.sky.strength));
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, VIEW.near, VIEW.far); // the renderer sets its shape

  // --- Systems ---
  const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('#game'));
  const renderer = createRenderer(canvas, camera);
  const origin = createWorldOrigin();
  const chunkManager = createChunkManager(scene, origin, terrainFile, textures, showError);
  const player = createPlayer(camera, canvas, origin, chunkManager.getGroundHeight);
  player.goTo(PLACES[0]);
  const debugPanel = import.meta.env.DEV ? await startDebugging() : null; // left out of the finished build

  // --- Loop: move, re-centre the world, stream chunks, draw ---
  let lastTime = performance.now();
  renderer.setAnimationLoop((time) => {
    const seconds = Math.max(0, Math.min((time - lastTime) / 1000, MAX_FRAME_TIME));
    lastTime = time;
    player.update(seconds);
    origin.follow(player.position);
    chunkManager.update(player.position);
    renderer.render(scene, camera);
    debugPanel?.update(seconds);
  });

  async function startDebugging() {
    const { createDebugPanel } = await import('./debugPanel.js');
    Object.assign(window, { memphis: { scene, camera, player, origin, chunkManager, renderer } }); // for browser tests
    return createDebugPanel({ scene, renderer, chunkManager, origin, player, terrainFile });
  }
}

/** @param {string} text */
function showError(text) {
  console.error(text);
  const message = document.querySelector('#message');
  if (message) message.textContent = text;
}

startGame().catch((error) => {
  console.error(error);
  showError(`The game could not start: ${error.message}`);
});
