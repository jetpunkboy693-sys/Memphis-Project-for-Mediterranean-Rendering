// Main: loads the terrain, connects the parts and runs the game loop.
import * as THREE from 'three';
import modelUrl from '../assets/models/player.model?url';
import terrainUrl from '../assets/terrain/terrain.bin?url';
import { createAtmosphere } from './atmosphere.js';
import { LIGHT, PLACES, VIEW } from './config.js';
import { createCrt } from './crt.js';
import { setCasters } from './light.js';
import { createGroundCover } from './grass.js';
import { createPlants } from './plants.js';
import { createPlayer } from './player.js';
import { createPlayerCamera } from './playerCamera.js';
import { createRenderer, windTime } from './renderer.js';
import { createChunkManager } from './chunkManager.js';
import { createScatter } from './scatter.js';
import { createWorldOrigin } from './worldOrigin.js';

const MAX_FRAME_TIME = 0.1; // seconds; stops huge jumps after a pause

async function startGame() {
  // --- Files ---
  const [terrainFile, modelFile] = await Promise.all([terrainUrl, modelUrl].map(async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} did not load (${response.status})`);
    return response.arrayBuffer();
  }));

  // --- Scene ---
  const scene = new THREE.Scene();
  const atmosphere = createAtmosphere(scene);
  const sun = new THREE.DirectionalLight(LIGHT.sun.color, LIGHT.sun.strength);
  sun.position.fromArray(LIGHT.sun.direction); // direction only, so it needs no origin tracking
  scene.add(sun, new THREE.HemisphereLight(LIGHT.sky.color, LIGHT.sky.ground, LIGHT.sky.strength));
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, VIEW.near, VIEW.far); // the renderer sets its shape

  // --- Systems ---
  const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('#game'));
  const crt = createCrt(canvas);
  const renderer = createRenderer(canvas, camera, (_, high) => crt.fit(high));
  const origin = createWorldOrigin();
  const chunkManager = createChunkManager(scene, origin, new Uint8Array(terrainFile), showError);
  const player = createPlayer(canvas, origin, chunkManager.getGround);
  const playerCamera = createPlayerCamera(scene, camera, player, chunkManager.getGround, modelFile);
  const groundCover = createScatter(scene, origin, chunkManager, createGroundCover());
  const plants = createPlants(scene, origin, chunkManager);
  player.goTo(PLACES[0]);
  const debugPanel = import.meta.env.DEV ? await startDebugging() : null; // left out of the finished build

  // --- Loop: move, re-centre the world, stream chunks, draw ---
  let lastTime = performance.now();
  renderer.setAnimationLoop((time) => {
    const seconds = Math.max(0, Math.min((time - lastTime) / 1000, MAX_FRAME_TIME));
    lastTime = time;
    player.update(seconds);
    origin.follow(player.position);
    playerCamera.update(seconds);
    chunkManager.update(player.position, seconds, playerCamera.isBehind());
    windTime.value += seconds;
    groundCover.update(camera.position);
    plants.update(camera.position);
    setCasters([playerCamera.getCasters(), plants.getCasters()]);
    atmosphere.update(origin.toWorld(player.position), camera.position, seconds);
    renderer.render(scene, camera);
    debugPanel?.update(seconds);
  });

  async function startDebugging() {
    const { createDebugPanel } = await import('./debugPanel.js');
    Object.assign(window, { memphis: { scene, camera, player, playerCamera, origin, chunkManager, renderer, groundCover, plants } }); // for browser tests
    return createDebugPanel({ scene, renderer, chunkManager, origin, player, playerCamera, terrainFile: new Uint8Array(terrainFile) });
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
