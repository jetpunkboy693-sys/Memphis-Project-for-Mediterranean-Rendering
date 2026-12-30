// Debug panel: live numbers and switches for testing the engine.
import * as THREE from 'three';
import GUI from 'lil-gui';
import { DETAIL_LEVELS } from './config.js';
import { buildCurves } from './terrain/curveNetwork.js';
import { unpackPoints } from './terrain/pointCodec.js';

const DETAIL_TINTS = [0x66ff66, 0xffdd55, 0xff6666];

/** @param {{ scene: THREE.Scene, renderer: THREE.WebGLRenderer, chunkManager: any, origin: any, player: any, terrainFile: Uint8Array }} game */
export async function createDebugPanel({ scene, renderer, chunkManager, origin, player, terrainFile }) {
  const gui = new GUI({ title: 'Engine debug' });
  const stats = { fps: '', position: '', chunk: '', triangles: '', 'high / mid / low': '' };
  for (const name of Object.keys(stats)) gui.add(stats, /** @type {any} */ (name)).disable().listen();

  // --- Curves and points overlay ---
  const points = await unpackPoints(terrainFile);
  const pieces = buildCurves(points);
  const overlay = new THREE.Group();
  const start = origin.toWorld({ x: 0, z: 0 });
  const makeLayer = (/** @type {number[]} */ spots) =>
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  overlay.add(
    new THREE.LineSegments(
      makeLayer(pieces.flatMap((p) => [p.ax - start.x, p.ay, p.az - start.z, p.bx - start.x, p.by, p.bz - start.z])),
      new THREE.LineBasicMaterial({ color: 0x00ffff, depthTest: false, fog: false }),
    ),
    new THREE.Points(
      makeLayer(points.flatMap((p) => [p.x - start.x, p.y, p.z - start.z])),
      new THREE.PointsMaterial({ color: 0xff00ff, size: 4, sizeAttenuation: false, depthTest: false, fog: false }),
    ),
  );
  overlay.visible = false;
  overlay.children.forEach((child) => (child.renderOrder = 1));
  origin.trackObject(overlay);
  scene.add(overlay);

  // --- Switches ---
  const switches = {
    walking: false,
    curves: false,
    wireframe: false,
    detailColors: false,
    jumpFarAway: () => player.teleport(1950, -1950), // about 4,000 km out on both axes
    jumpHome: () => player.teleport(0, 0),
  };
  gui.add(player, 'walking').name('walk (F)').listen();
  gui.add(switches, 'curves').name('show curves + points').onChange((/** @type {boolean} */ on) => (overlay.visible = on));
  gui.add(switches, 'wireframe').onChange(chunkManager.setWireframe);
  gui.add(switches, 'detailColors').name('colour by detail').onChange((/** @type {boolean} */ on) =>
    chunkManager.materials.forEach((/** @type {THREE.MeshLambertMaterial} */ material, /** @type {number} */ level) =>
      material.color.set(on ? DETAIL_TINTS[level] : 0xffffff)));
  gui.add(switches, 'jumpFarAway').name('jump 4,000 km away');
  gui.add(switches, 'jumpHome').name('jump home');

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
      stats['high / mid / low'] = DETAIL_LEVELS.map((_, i) => levels.filter((level) => level === i).length).join(' / ');
      frames = 0;
      elapsed = 0;
    },
  };
}
