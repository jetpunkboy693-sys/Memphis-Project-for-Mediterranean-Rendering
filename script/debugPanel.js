// Debug panel: live numbers and switches for testing the engine.
import * as THREE from 'three';
import GUI from 'lil-gui';
import { ACCENTS, CLOTH_COLORS, HAIR_COLORS, HEIGHTS, listStyles, randomLook, SKINS } from './characterMaker.js';
import { CHUNK, DETAIL_LEVELS, PLACES, PLAYER_LOOK } from './config.js';
import { CULLING } from './culling.js';
import { loadTerrain } from './proceduralGenerator.js';

const DETAIL_TINTS = [0x66ff66, 0xffdd55, 0xff6666, 0x6688ff];

/** @param {{ scene: THREE.Scene, renderer: THREE.WebGLRenderer, atmosphere: any, chunkManager: any, origin: any, player: any, playerCamera: any, terrainFile: Uint8Array }} game */
export async function createDebugPanel({ scene, renderer, atmosphere, chunkManager, origin, player, playerCamera, terrainFile }) {
  const gui = new GUI({ title: 'Engine debug' });
  const stats = { fps: '', position: '', chunk: '', triangles: '', 'tiles per detail': '', 'last chunk built in': '' };
  for (const name of Object.keys(stats)) gui.add(stats, /** @type {any} */ (name)).disable().listen();

  // --- Curves and points overlay ---
  const terrain = await loadTerrain(terrainFile);
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x00ffff, depthTest: false, fog: false }));
  const dots = new THREE.Points(
    new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xff00ff, size: 4, sizeAttenuation: false, depthTest: false, fog: false }));
  const overlay = new THREE.Group().add(lines, dots);
  overlay.visible = false;
  overlay.children.forEach((child) => {
    child.renderOrder = 1;
    child.frustumCulled = false; // it surrounds the player anyway
  });
  scene.add(overlay);

  /** Shows the curves of the loaded chunks. Runs again whenever the world is re-centred. */
  async function drawOverlay() {
    if (!overlay.visible) return;
    const centre = origin.toWorld({ x: 0, z: 0 });
    const reach = CHUNK.size * (CHUNK.fullRadius + 0.5);
    await terrain.prepare(centre.x, centre.z, reach);
    const now = origin.toWorld({ x: 0, z: 0 });
    if (now.x !== centre.x || now.z !== centre.z) return; // the world moved meanwhile, and a newer call is on its way
    const fill = (/** @type {THREE.LineSegments | THREE.Points} */ layer, /** @type {number[]} */ spots) => {
      layer.geometry.dispose();
      layer.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    };
    fill(lines, terrain.findPieces(centre.x, centre.z, reach).flatMap((p) =>
      [p.ax - centre.x, p.ay, p.az - centre.z, p.bx - centre.x, p.by, p.bz - centre.z]));
    fill(dots, terrain.findPoints(centre.x, centre.z, reach).flatMap((p) => [p.x - centre.x, p.y, p.z - centre.z]));
  }
  origin.register(drawOverlay);

  // --- Switches ---
  const switches = {
    walking: false,
    curves: false,
    wireframe: false,
    detailColors: false,
  };
  gui.add(player, 'walking').name('walk (F)').listen();
  gui.add(player, 'physics').name('physics (P)').listen().onChange(player.setPhysics);
  gui.add(atmosphere, 'hour', 0, 24, 0.1).name('time of day').listen();
  gui.add(switches, 'curves').name('show curves + points').onChange((/** @type {boolean} */ on) => {
    overlay.visible = on;
    drawOverlay();
  });
  gui.add(CULLING, 'isOn').name('culling');
  gui.add(switches, 'wireframe').onChange(chunkManager.setWireframe);
  gui.add(switches, 'detailColors').name('colour by detail').onChange((/** @type {boolean} */ on) =>
    chunkManager.materials.forEach((/** @type {THREE.MeshLambertMaterial[]} */ pair, /** @type {number} */ level) =>
      pair.forEach((material) => material.color.set(on ? DETAIL_TINTS[level] : 0xffffff))));
  const CHOOSE = 'choose a place';
  const goTo = { place: CHOOSE };
  const places = gui.add(goTo, 'place', [CHOOSE, ...PLACES.map(({ name }) => name)]).name('go to').onChange((/** @type {string} */ name) => {
    const place = PLACES.find((other) => other.name === name);
    if (!place) return;
    player.walking = false; // the views are from the air
    player.setPhysics(false);
    player.goTo(place);
    places.setValue(CHOOSE); // so the same place can be chosen again
    /** @type {HTMLElement | null} */ (document.activeElement)?.blur(); // or the movement keys would go through the list
  });

  // --- The player's look ---
  const { model, person } = playerCamera;
  const look = { ...PLAYER_LOOK };
  const looks = gui.addFolder('Player look (P, then C)').close();
  const show = () => person.setLook(look);
  const count = (/** @type {any[]} */ list) => list.map((_, i) => i);
  looks.add({ random: () => {
    Object.assign(look, randomLook(model, Math.random));
    looks.controllersRecursive().forEach((controller) => controller.updateDisplay());
    show();
  } }, 'random').name('random person');
  looks.add(look, 'gender', ['male', 'female']);
  looks.add(look, 'build', -1, 1, 0.05);
  looks.add(look, 'height', HEIGHTS.lowest, HEIGHTS.highest, 0.01);
  looks.add(look, 'skin', count(SKINS));
  looks.add(look, 'hair', listStyles(model, 'hair'));
  looks.add(look, 'hairColor', count(HAIR_COLORS)).name('hair colour');
  looks.add(look, 'clothes', listStyles(model, 'clothes'));
  looks.add(look, 'clothColor', count(CLOTH_COLORS)).name('cloth colour');
  looks.add(look, 'accent', count(ACCENTS)).name('accent colour');
  for (const name of /** @type {const} */ (['collar', 'bracelets', 'beard'])) looks.add(look, name);
  looks.onChange(show);

  // --- Live numbers, refreshed twice a second ---
  let frames = 0;
  let elapsed = 0;
  return {
    /** @param {number} seconds */
    update(seconds) {
      frames++;
      elapsed += seconds;
      if (elapsed < 0.5) return;
      const world = origin.toWorld(player.position);
      stats.fps = (frames / elapsed).toFixed(0);
      stats.position = `${world.x.toFixed(0)}, ${player.position.y.toFixed(0)}, ${world.z.toFixed(0)}`;
      stats.chunk = `${origin.chunkX}, ${origin.chunkZ}`;
      stats.triangles = renderer.info.render.triangles.toLocaleString('en-US');
      const levels = [...chunkManager.tiles.values()].map((tile) => tile.level);
      stats['tiles per detail'] = DETAIL_LEVELS.map((_, i) => levels.filter((level) => level === i).length).join(' / ');
      stats['last chunk built in'] = `${chunkManager.getBuildTime().toFixed(0)} ms`;
      frames = 0;
      elapsed = 0;
    },
  };
}
