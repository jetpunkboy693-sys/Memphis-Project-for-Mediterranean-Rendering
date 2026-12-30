// Main: loads the terrain, connects the parts and runs the game loop.
import * as THREE from 'three';
import terrainUrl from '../assets/terrain/prototypeArea.mpt?url';
import { SCREEN, VIEW } from './config.js';
import { createDebugPanel } from './debugPanel.js';
import { createPlayer } from './player.js';
import { createRenderPipeline } from './render/renderPipeline.js';
import { buildCurves } from './terrain/curveNetwork.js';
import { unpackPoints } from './terrain/pointCodec.js';
import { createChunkManager } from './world/chunkManager.js';
import { createWorldOrigin } from './world/worldOrigin.js';

const MAX_FRAME_TIME = 0.1; // seconds; stops huge jumps after a pause

async function startGame() {
  // --- Terrain data ---
  const response = await fetch(terrainUrl);
  if (!response.ok) throw new Error(`Terrain file did not load (${response.status})`);
  const terrainFile = new Uint8Array(await response.arrayBuffer());
  const points = await unpackPoints(terrainFile);
  const pieces = buildCurves(points);

  // --- Scene ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(VIEW.skyColor);
  scene.fog = new THREE.Fog(VIEW.skyColor, VIEW.fogNear, VIEW.far);
  const sun = new THREE.DirectionalLight(0xffe2b0, 3.2);
  sun.position.set(-0.7, 0.75, 0.35); // direction only, so it needs no origin tracking
  scene.add(sun, new THREE.HemisphereLight(0xbfd0e8, 0x7a5a3a, 1.1));
  const camera = new THREE.PerspectiveCamera(VIEW.fov, SCREEN.width / SCREEN.height, VIEW.near, VIEW.far);
  camera.position.set(0, 60, 200);

  // --- Systems ---
  const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('#game'));
  const pipeline = createRenderPipeline(canvas, scene, camera);
  const origin = createWorldOrigin();
  const chunkManager = createChunkManager(scene, origin, terrainFile);
  const player = createPlayer(camera, canvas, origin, chunkManager.getGroundHeight);
  const debugPanel = createDebugPanel({ scene, pipeline, chunkManager, origin, player, points, pieces });

  // --- Loop: move, re-centre the world, stream chunks, draw ---
  let lastTime = performance.now();
  pipeline.renderer.setAnimationLoop((time) => {
    const seconds = Math.max(0, Math.min((time - lastTime) / 1000, MAX_FRAME_TIME));
    lastTime = time;
    player.update(seconds);
    origin.follow(player.position);
    chunkManager.update(player.position);
    pipeline.render(seconds);
    debugPanel.update(seconds);
  });

  // Lets browser tests look inside; removed from the finished build.
  if (import.meta.env.DEV) Object.assign(window, { memphis: { scene, camera, player, origin, chunkManager, pipeline } });
}

startGame().catch((error) => {
  console.error(error);
  const message = document.querySelector('#message');
  if (message) message.textContent = `The game could not start: ${error.message}`;
});
