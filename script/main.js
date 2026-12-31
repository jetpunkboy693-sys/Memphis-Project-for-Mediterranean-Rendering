// Main: loads the terrain, connects the parts and runs the game loop.
import * as THREE from 'three';
import modelUrl from '../assets/models/player.model?url';
import plantsUrl from '../assets/plants/plants.bin?url';
import terrainUrl from '../assets/terrain/terrain.bin?url';
import { createAtmosphere } from './atmosphere.js';
import { HEAT, PLACES, VIEW } from './config.js';
import { createCrt } from './crt.js';
import { setCasters } from './light.js';
import { createGroundCover } from './grass.js';
import { createParticles } from './particles.js';
import { createPlants } from './plants.js';
import { createPlayer } from './player.js';
import { createPlayerCamera } from './playerCamera.js';
import { createHeat, createRenderer, windTime } from './renderer.js';
import { createChunkManager } from './chunkManager.js';
import { createScatter } from './scatter.js';
import { createSounds } from './sounds.js';
import { createSurroundings } from './surroundings.js';
import { createWorldOrigin } from './worldOrigin.js';

const MAX_FRAME_TIME = 0.1; // seconds; stops huge jumps after a pause

async function startGame() {
  // --- Files ---
  const [terrainFile, modelFile, plantFile] = await Promise.all([terrainUrl, modelUrl, plantsUrl].map(async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} did not load (${response.status})`);
    return response.arrayBuffer();
  }));

  // --- Scene ---
  const scene = new THREE.Scene();
  const atmosphere = createAtmosphere(scene);
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, VIEW.near, VIEW.far); // the renderer sets its shape

  // --- Systems ---
  const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('#game'));
  const crt = createCrt(canvas);
  const renderer = createRenderer(canvas, camera, () => crt.fit());
  const heat = createHeat(renderer);
  const origin = createWorldOrigin();
  const chunkManager = createChunkManager(scene, origin, { terrain: new Uint8Array(terrainFile), plants: new Uint8Array(plantFile) }, showError);
  const plants = createPlants(scene, origin, chunkManager);
  const player = createPlayer(canvas, origin, chunkManager.getGround, chunkManager.getWater, plants.getSolids);
  const playerCamera = createPlayerCamera(scene, camera, player, chunkManager.getGround, modelFile);
  const groundCover = createScatter(scene, origin, chunkManager, createGroundCover());
  const particles = createParticles(scene, origin);
  const surroundings = createSurroundings(player, chunkManager);
  const sounds = createSounds();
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
    setCasters([playerCamera.getCasters()], plants.getCasters());
    atmosphere.update(origin.toWorld(player.position), camera.position, seconds);
    const { hearing, water } = surroundings.update(seconds);
    sounds.update(hearing, seconds);
    particles.update(player, hearing.ground, seconds);
    heat.render(scene, camera, atmosphere.heat * (1 - (1 - HEAT.inWater) * water)); // milder by the river
    debugPanel?.update(seconds);
  });

  async function startDebugging() {
    const { createDebugPanel } = await import('./debugPanel.js');
    Object.assign(window, { memphis: { scene, camera, player, playerCamera, origin, chunkManager, renderer, groundCover, plants, particles, atmosphere, surroundings } }); // for browser tests
    return createDebugPanel({ scene, renderer, atmosphere, chunkManager, origin, player, playerCamera, terrainFile: new Uint8Array(terrainFile) });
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
