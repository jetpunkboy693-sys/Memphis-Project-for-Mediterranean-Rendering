// Main: loads the terrain, connects the parts and runs the game loop.
import * as THREE from 'three';
import artifactsUrl from '../assets/artifacts/artifacts.bin?url';
import buildingsUrl from '../assets/buildings/buildings.bin?url';
import modelUrl from '../assets/models/player.model?url';
import citiesUrl from '../assets/cities/cities.bin?url';
import landmarksUrl from '../assets/landmarks/landmarks.bin?url';
import plantsUrl from '../assets/plants/plants.bin?url';
import terrainUrl from '../assets/terrain/terrain.bin?url';
import { createArcade } from './arcadeGames.js';
import { createArtifacts } from './artifacts.js';
import { createAtmosphere } from './atmosphere.js';
import { HEAT, PLACES, PLUNGE, PROMPT, VIEW } from './config.js';
import { createCities } from './cities.js';
import { createCrt } from './crt.js';
import { createWedge, CULLING } from './culling.js';
import { setCasters } from './light.js';
import { createGroundCover } from './grass.js';
import { createParticles } from './particles.js';
import { createPlants } from './plants.js';
import { createPlayer, EYE_HEIGHT } from './player.js';
import { createPlayerCamera } from './playerCamera.js';
import { createHeat, createRenderer, windTime } from './renderer.js';
import { createChunkManager } from './chunkManager.js';
import { createPrompt } from './prompt.js';
import { createScatter } from './scatter.js';
import { createSounds } from './sounds.js';
import { writeBill, writeBlurb } from './blurbs.js';
import { createTheatre } from './theatre.js';
import { createSurroundings } from './surroundings.js';
import { createWorldOrigin } from './worldOrigin.js';

const MAX_FRAME_TIME = 0.1; // seconds; stops huge jumps after a pause

async function startGame() {
  // --- Files ---
  const [terrainFile, modelFile, plantFile, cityFile, buildingFile, landmarkFile, artifactFile] = await Promise.all([terrainUrl, modelUrl, plantsUrl, citiesUrl, buildingsUrl, landmarksUrl, artifactsUrl].map(async (url) => {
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
  const prompt = createPrompt(canvas);
  const arcade = createArcade(canvas);
  const renderer = createRenderer(canvas, camera, () => {
    crt.fit();
    prompt.fit();
    arcade.fit();
  });
  const heat = createHeat(renderer);
  const origin = createWorldOrigin();
  const chunkManager = createChunkManager(scene, origin, { terrain: new Uint8Array(terrainFile), plants: new Uint8Array(plantFile), cities: new Uint8Array(cityFile), artifacts: new Uint8Array(artifactFile) }, showError);
  const artifacts = createArtifacts(new Uint8Array(artifactFile), chunkManager.sculpt);
  const plants = createPlants(scene, origin, chunkManager);
  const cities = createCities(scene, origin, { cities: new Uint8Array(cityFile), buildings: new Uint8Array(buildingFile), landmarks: new Uint8Array(landmarkFile) }, artifacts);
  /** What is underfoot: a street or floor, or else the land. @param {number} x @param {number} z local position @param {number} [feet] floors above these do not count */
  const getGround = (x, z, feet) => cities.getGround(x, z, feet) ?? chunkManager.getGround(x, z);
  /** The same for water: pools, and then the river. @param {number} x @param {number} z local position */
  const getWater = (x, z) => cities.getWater(x, z) ?? chunkManager.getWater(x, z);
  const player = createPlayer(canvas, origin, getGround, getWater, (x, z) => [...plants.getSolids(x, z), ...cities.getSolids(x, z)]);
  const playerCamera = createPlayerCamera(scene, camera, player, getGround, cities.isBlocked, modelFile);
  const groundCover = createScatter(scene, origin, chunkManager, createGroundCover(), cities.isBare);
  const particles = createParticles(scene, origin);
  /** The door the player could open or shut now. Only on foot: in the air, E means up. */
  const findDoor = () => (player.walking || player.physics ? cities.findDoor(player.position, player.yaw) : null);
  /** The arcade machine in front of them, by its number, or -1. */
  const findMachine = () => (player.walking || player.physics ? cities.findMachine(player.position, player.yaw) : -1);
  addEventListener('keydown', (event) => {
    if (event.code !== 'KeyE' || event.repeat || arcade.isOpen()) return;
    if (prompt.isReading()) return prompt.read(null);
    const [door, machine] = [findDoor(), findMachine()];
    if (door?.door.isLocked) return;
    if (door) cities.useDoor(door);
    else if (machine >= 0) arcade.open(machine);
    else {
      const spot = findSpot();
      if (spot?.kind === 'read') prompt.read(writeBlurb(spot.text));
      else if (spot?.kind === 'bill') prompt.read(writeBill(++billsSold));
      else if (spot?.kind === 'film') theatre.start();
    }
  });
  /** What else there is to press E at: boards, counters, the theatre, locked gates. */
  const findSpot = () => (player.walking || player.physics ? cities.findSpot(player.position, player.yaw) : null);
  let billsSold = 0;
  const theatre = createTheatre(artifacts, renderer);
  const surroundings = createSurroundings(player, chunkManager);
  const sounds = createSounds();
  player.goTo(PLACES[0]);
  const debugPanel = import.meta.env.DEV ? await startDebugging() : null; // left out of the finished build

  // --- Loop: move, re-centre the world, stream chunks, draw ---
  let lastTime = performance.now();
  renderer.setAnimationLoop((time) => {
    const seconds = Math.max(0, Math.min((time - lastTime) / 1000, MAX_FRAME_TIME));
    lastTime = time;
    player.isBusy = arcade.isOpen();
    arcade.update(seconds);
    player.update(seconds);
    origin.follow(player.position);
    playerCamera.update(seconds);
    chunkManager.update(player.position, seconds, playerCamera.isBehind());
    windTime.value += seconds;
    setNear(cities.isNearWall(camera.position) || isNearTrunk() ? VIEW.close : VIEW.near);
    camera.updateMatrixWorld(); // or what can be seen would be a frame late
    const wedge = createWedge(camera.rotation.y, camera.rotation.x);
    groundCover.update(camera.position, wedge);
    plants.update(camera.position, wedge);
    const seesOutside = cities.update(camera, player.position, seconds);
    prompt.show(choosePrompt());
    splashIn(seconds);
    theatre.update(seconds, cities.isInCellar(camera.position));
    setCasters([playerCamera.getCasters()], plants.getCasters());
    atmosphere.update(origin.toWorld(player.position), camera.position, seconds);
    const { hearing, water } = surroundings.update(seconds);
    sounds.update(hearing, seconds);
    particles.update(player, hearing.ground, seconds);
    const hidden = seesOutside ? [] : hideOutdoors();
    heat.render(scene, camera, atmosphere.heat * (1 - (1 - HEAT.inWater) * water)); // milder by the river
    for (const object of hidden) object.visible = true;
    debugPanel?.update(seconds);
  });

  /** The line of text for what the player could do now. */
  function choosePrompt() {
    if (arcade.isOpen()) return '';
    const door = findDoor();
    if (door) return door.door.isLocked ? PROMPT.locked : PROMPT.door;
    if (findMachine() >= 0) return PROMPT.game;
    const spot = findSpot();
    if (prompt.isReading() && !spot) prompt.read(null); // they walked away from it
    return spot ? PROMPT[spot.kind] : '';
  }

  let lastFeet = Infinity;
  /** Water flies up when somebody jumps or falls into it. @param {number} seconds since the last frame */
  function splashIn(seconds) {
    const { x, z } = player.position;
    const feet = player.position.y - EYE_HEIGHT;
    const water = getWater(x, z);
    const speed = (lastFeet - feet) / Math.max(seconds, 0.001);
    if (player.physics && water !== null && lastFeet > water && feet <= water && speed > PLUNGE.from && speed < 90) {
      particles.plunge({ x, y: water + 0.03, z }, speed);
      sounds.plunge(speed);
    }
    lastFeet = feet;
  }

  /** Is the camera right beside a trunk? */
  const isNearTrunk = () => plants.getSolids(camera.position.x, camera.position.z).some((solid) => 'radius' in solid && Math.hypot(solid.x - camera.position.x, solid.z - camera.position.z) < solid.radius + 0.8);

  /** @param {number} near metres from the camera at which it starts to see */
  function setNear(near) {
    if (camera.near === near) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  }

  /** In a closed room, nothing but the city and the people has to be drawn: no land, no plants, no sky. Gives back what it hid. */
  function hideOutdoors() {
    const indoors = new Set([playerCamera.person.mesh, ...[...cities.shown.values()].map(({ mesh }) => mesh)]);
    const outdoors = scene.children.filter((object) => object.visible && !(object instanceof THREE.Light) && !indoors.has(/** @type {any} */ (object)));
    for (const object of outdoors) object.visible = false;
    return outdoors;
  }

  async function startDebugging() {
    const { createDebugPanel } = await import('./debugPanel.js');
    const { floodRise } = await import('./renderer.js');
    Object.assign(window, { memphis: { CULLING, windTime, floodRise, scene, camera, player, playerCamera, origin, chunkManager, arcade, artifacts, theatre, prompt, renderer, groundCover, plants, cities, particles, atmosphere, surroundings } }); // for browser tests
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
