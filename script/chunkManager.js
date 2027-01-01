// Chunk manager: keeps the land around the player loaded, at the right detail, in the right place.
import * as THREE from 'three';
import { CHUNK, DETAIL_FADE, DETAIL_LEVELS, DETAIL_MARGIN, PLAYER_VIEW } from './config.js';
import { buildPartIndex, buildTileIndex, grassLeft, readPartGround, readTileGround, TILE_LAYOUTS, TILE_SIZE } from './proceduralGenerator.js';
import { createGroundMaterial, createShapeMaterial, createWaterMaterial, FADE, fadeProgress, floodRise, originChunk } from './renderer.js';
import { distToSquare, gridKey } from './shorthands.js';

// ============================================================================
// DETAIL
// Chooses a detail level from the player's distance. Used by ground tiles and shape parts.
// ============================================================================

/**
 * Finer detail switches in at once; coarser detail waits for an extra margin, to stop flickering.
 * @param {number} distance @param {number} current -1 when nothing is chosen yet
 */
export function pickDetail(distance, current) {
  const ideal = DETAIL_LEVELS.findIndex((level) => distance <= level.maxDistance);
  if (current >= 0 && ideal > current && distance <= DETAIL_LEVELS[current].maxDistance + DETAIL_MARGIN) return current;
  return ideal;
}

// ============================================================================
// MESHES
// Graphics-memory helpers shared by ground tiles and shape parts.
// ============================================================================

/**
 * @param {Record<string, [Float32Array | Int16Array | Uint16Array | Uint8Array, number]>} attributes name -> [numbers, how many per vertex].
 * Whole numbers are read as shares of their largest value
 * @param {number[]} centre @param {number} radius a ball around it all; three.js skips it when outside the view
 */
function createLandMesh(attributes, centre, radius) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, [numbers, size]] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(numbers, size, !(numbers instanceof Float32Array)));
  }
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...centre), radius);
  return new THREE.Mesh(geometry);
}

/** Frees graphics memory, but not the triangle list that other meshes share. @param {THREE.Mesh} mesh */
function freeLandMesh({ geometry, userData }) {
  geometry.setIndex(null);
  if (userData.sharesPoints) geometry.attributes = {}; // its points belong to a mesh that is still there
  geometry.dispose();
}

/** The three materials of one detail level: for land that stays, comes and goes. @typedef {Record<keyof typeof FADE, THREE.MeshLambertMaterial>} LandLook */

/** @param {(role: number) => THREE.MeshLambertMaterial} create @returns {LandLook[]} one per detail level, so the debug panel can colour them */
const createLooks = (create) => DETAIL_LEVELS.map(() => ({ steady: create(FADE.steady), entering: create(FADE.entering), leaving: create(FADE.leaving) }));

/**
 * Swaps land for other land by dithering. Everything that changes at the same moment fades together, and nothing else may
 * change until that is done. So the old land and the new land are each free of gaps, and so is the mix.
 */
function createFader() {
  /** @type {Map<THREE.Mesh, LandLook>} */
  const entering = new Map();
  /** Old land that is still showing. @type {THREE.Mesh[]} */
  const leaving = [];

  /** @param {THREE.Mesh} mesh @param {LandLook} look */
  function takeOut(mesh, look) {
    mesh.material = look.leaving;
    leaving.push(mesh);
  }

  function finish() {
    entering.forEach((look, mesh) => (mesh.material = look.steady));
    entering.clear();
    for (const mesh of leaving.splice(0)) {
      mesh.removeFromParent();
      freeLandMesh(mesh);
    }
  }

  return {
    /** Moves the fade on. Returns true when land may change again. @param {number} seconds */
    update(seconds) {
      if (entering.size || leaving.length) {
        fadeProgress.value += seconds / DETAIL_FADE;
        if (fadeProgress.value < 1) return false;
        finish();
      }
      fadeProgress.value = 0;
      return true;
    },

    /** Lets a whole mesh fade away, and then frees it. @param {THREE.Mesh} mesh @param {LandLook} look */
    takeOut,

    /** Gives a mesh its triangles. If it had others, those fade away. @param {THREE.Mesh} mesh @param {THREE.BufferAttribute} list
     * @param {LandLook} look @param {LandLook} [oldLook] */
    setTriangles(mesh, list, look, oldLook = look) {
      const { geometry } = mesh;
      if (geometry.index === list) return;
      if (look.steady.wireframe) {
        freeLandMesh(mesh); // three.js would keep drawing the old wires
        geometry.setIndex(list);
        mesh.material = look.steady;
        return;
      }
      if (geometry.index) {
        const old = new THREE.Mesh(new THREE.BufferGeometry());
        Object.assign(old.geometry, { attributes: { ...geometry.attributes }, boundingSphere: geometry.boundingSphere });
        old.geometry.setIndex(geometry.index);
        old.userData.sharesPoints = true;
        mesh.parent?.add(old);
        takeOut(old, oldLook);
      }
      geometry.setIndex(list);
      mesh.material = look.entering;
      entering.set(mesh, look);
    },
  };
}

/**
 * Builds each triangle list once, then shares it.
 * @template {any[]} Args @param {(...args: Args) => Uint16Array} build
 */
function shareTriangles(build) {
  /** @type {Map<string, THREE.BufferAttribute>} */
  const lists = new Map();
  return (/** @type {Args} */ ...args) => {
    const key = args.join(':');
    let list = lists.get(key);
    if (!list) lists.set(key, (list = new THREE.BufferAttribute(build(...args), 1)));
    return list;
  };
}

// ============================================================================
// GROUND TILES
// Draws the loaded ground, picks each tile's detail level and matches its borders to its neighbours.
// ============================================================================

/** Tile x and z count across the whole world, not within the chunk.
 * @typedef {{ x: number, z: number, level: number, drawnLevel: number, finest: number, keepDetail: boolean, lowest: number, highest: number, mesh: ReturnType<typeof createLandMesh> }} Tile */

/** One triangle of the ground. corners: its three points, the first being its own corner. own: the point that holds its colour.
 * number: which one it is on its tile. @typedef {{ tile: Tile, corners: number[], own: number, number: number }} Facet */

const NEIGHBOURS = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // north, south, west, east
const getTileTriangles = shareTriangles(buildTileIndex);

/** Middle of a tile, in metres from the middle of tile 0's chunk. @param {number} step */
const tileCentre = (step) => (step + 0.5) * TILE_SIZE - CHUNK.size / 2;

/** @param {LandLook[]} looks one per detail level @param {ReturnType<typeof createFader>} fader */
function createGroundTiles(looks, fader) {
  /** @type {Map<string, Tile>} */
  const tiles = new Map();
  let bordersChanged = false;

  /** @param {Tile} tile */
  function matchNeighbours(tile) {
    const { stride } = DETAIL_LEVELS[tile.level];
    const edges = NEIGHBOURS.map(([stepX, stepZ]) => {
      const neighbour = tiles.get(gridKey(tile.x + stepX, tile.z + stepZ));
      return neighbour ? Math.max(stride, DETAIL_LEVELS[neighbour.level].stride) : stride;
    });
    fader.setTriangles(tile.mesh, getTileTriangles(stride, edges, tile.finest), looks[tile.level], looks[tile.drawnLevel]);
    tile.drawnLevel = tile.level;
  }

  return {
    tiles,

    /** @param {import('./proceduralGenerator.js').TileShape[]} shapes one chunk's tiles, row by row
     * @param {{ x: number, z: number }} chunk @param {import('three').Group} group */
    add(shapes, chunk, group) {
      bordersChanged = true;
      return shapes.map(({ positions, normals, colors, marks, inside, wet, dry, finest, keepDetail, lowest, highest }, i) => {
        const column = i % CHUNK.tilesPerSide;
        const row = Math.floor(i / CHUNK.tilesPerSide);
        const mesh = createLandMesh(
          // Without `inside` the graphics card reads 0, which means "not under a shape".
          { position: [positions, 3], normal: [normals, 3], color: [colors, 3], marks: [marks, 4], ...(inside && { inside: [inside, 1] }), ...(wet && { wet: [wet, 1] }), ...(dry && { dry: [dry, 1] }) },
          [tileCentre(column), (lowest + highest) / 2, tileCentre(row)],
          Math.hypot(TILE_SIZE, TILE_SIZE, highest - lowest) / 2,
        );
        const tile = { x: chunk.x * CHUNK.tilesPerSide + column, z: chunk.z * CHUNK.tilesPerSide + row, level: -1, drawnLevel: 0, finest, keepDetail, lowest, highest, mesh };
        tiles.set(gridKey(tile.x, tile.z), tile);
        group.add(mesh);
        return tile;
      });
    },

    /** @param {Tile[]} old */
    remove(old) {
      bordersChanged = true;
      for (const tile of old) {
        fader.takeOut(tile.mesh, looks[tile.level]);
        tiles.delete(gridKey(tile.x, tile.z));
      }
    },

    /** @param {{ x: number, z: number }} player world position @param {number} height the player's own */
    updateDetail(player, height) {
      for (const tile of tiles.values()) {
        const distance = Math.hypot(
          distToSquare(player.x, player.z, tileCentre(tile.x), tileCentre(tile.z), TILE_SIZE / 2),
          Math.max(0, height - tile.highest, tile.lowest - height), // from high up, everything is far away
        );
        // The last level never lies beside the finest ones: that would stretch border triangles until they flip.
        const wanted = Math.max(tile.finest, pickDetail(distance, tile.level));
        const level = tile.keepDetail && wanted < DETAIL_LEVELS.length - 1 ? 0 : wanted;
        if (level === tile.level) continue;
        tile.level = level;
        bordersChanged = true;
      }
      if (bordersChanged) tiles.forEach(matchNeighbours);
      bordersChanged = false;
    },

    /** Third person: always draws the tiles right around the player, also behind them, so a quick turn shows no holes.
     * @param {{ x: number, z: number }} player world position @param {boolean} isBehind is the camera behind the player? */
    keepAround(player, isBehind) {
      for (const tile of tiles.values()) {
        const distance = distToSquare(player.x, player.z, tileCentre(tile.x), tileCentre(tile.z), TILE_SIZE / 2);
        tile.mesh.frustumCulled = !(isBehind && distance < PLAYER_VIEW.keepAround);
      }
    },

    /** The ground triangle at a spot, and how much grass grows there, or null while that tile loads. @param {{ x: number, z: number }} spot world position */
    getGround({ x, z }) {
      const cornerX = x + CHUNK.size / 2;
      const cornerZ = z + CHUNK.size / 2;
      const tileX = Math.floor(cornerX / TILE_SIZE);
      const tileZ = Math.floor(cornerZ / TILE_SIZE);
      const tile = tiles.get(gridKey(tileX, tileZ));
      if (!tile) return null;
      const { position, marks, dry } = tile.mesh.geometry.attributes;
      const ground = readTileGround(position.array, tile.finest, cornerX - tileX * TILE_SIZE, cornerZ - tileZ * TILE_SIZE);
      return { ...ground, grass: (marks.array[ground.spot * 4 + 3] / 255) * grassLeft(dry?.array[ground.spot] ?? 0) };
    },

    /** Goes through the finest triangles around a spot. Tiles that only have the last detail level are left out.
     * @param {{ x: number, z: number }} spot world position @param {number} reach metres @param {(facet: Facet) => void} visit */
    visitFacets({ x, z }, reach, visit) {
      const [cornerX, cornerZ] = [x + CHUNK.size / 2, z + CHUNK.size / 2];
      const toTile = (/** @type {number} */ place) => Math.floor(place / TILE_SIZE);
      for (let tileZ = toTile(cornerZ - reach); tileZ <= toTile(cornerZ + reach); tileZ++) {
        for (let tileX = toTile(cornerX - reach); tileX <= toTile(cornerX + reach); tileX++) {
          const tile = tiles.get(gridKey(tileX, tileZ));
          if (!tile || tile.finest === DETAIL_LEVELS.length - 1) continue;
          const { step, side, starts } = TILE_LAYOUTS[tile.finest];
          const size = step * CHUNK.vertexSpacing;
          const [middleX, middleZ] = [(cornerX - tileX * TILE_SIZE) / size - 0.5, (cornerZ - tileZ * TILE_SIZE) / size - 0.5];
          const range = reach / size + 0.7;
          for (let row = Math.max(0, Math.ceil(middleZ - range)); row <= Math.min(side - 2, middleZ + range); row++) {
            for (let column = Math.max(0, Math.ceil(middleX - range)); column <= Math.min(side - 2, middleX + range); column++) {
              if (Math.hypot(column - middleX, row - middleZ) > range) continue;
              const [a, number] = [row * side + column, (row * (side - 1) + column) * 2];
              const own = starts[DETAIL_LEVELS[tile.finest].stride] + number;
              visit({ tile, corners: [a, a + 1, a + side], own, number });
              visit({ tile, corners: [a + side + 1, a + side, a + 1], own: own + 1, number: number + 1 });
            }
          }
        }
      }
    },

    /** Makes three.js rebuild its wires. */
    refresh() {
      tiles.forEach(({ mesh }) => freeLandMesh(mesh));
      bordersChanged = true;
    },
  };
}

// ============================================================================
// SHAPE PARTS
// Draws the loaded parts of every shape and picks each one's detail level.
// ============================================================================

/** centre and radius describe a ball around the part, from the chunk's middle.
 * @typedef {{ mesh: ReturnType<typeof createLandMesh>, strips: number, steps: number, isWater: boolean, looks: LandLook[], level: number, centre: number[], radius: number }} Part */

const getPartTriangles = shareTriangles(buildPartIndex);

/** @param {LandLook[]} solidLooks one per detail level @param {LandLook[]} waterLooks @param {ReturnType<typeof createFader>} fader */
function createShapeParts(solidLooks, waterLooks, fader) {
  /** @type {Set<Part>} */
  const parts = new Set();

  /** The spot as seen from the part's chunk, and its distance to the part's middle.
   * @param {Part} part @param {{ x: number, z: number }} spot local position */
  function seeFrom({ mesh, centre }, spot) {
    const chunk = /** @type {import('three').Object3D} */ (mesh.parent).position;
    const x = spot.x - chunk.x;
    const z = spot.z - chunk.z;
    return { x, z, distance: Math.hypot(x - centre[0], z - centre[2]) };
  }

  return {
    parts,

    /** @param {import('./proceduralGenerator.js').PartShape[]} shapes @param {import('three').Group} group */
    add: (shapes, group) => shapes.map(({ positions, normals, surface, flow, strips, steps, isWater, centre, radius }) => {
      const mesh = createLandMesh({ position: [positions, 3], normal: [normals, 3], surface: [surface, 1], flow: [flow, 2] }, centre, radius);
      const part = { mesh, strips, steps, isWater, looks: isWater ? waterLooks : solidLooks, level: -1, centre, radius };
      parts.add(part);
      group.add(mesh);
      return part;
    }),

    /** @param {Part[]} old */
    remove(old) {
      for (const part of old) {
        fader.takeOut(part.mesh, part.looks[part.level]);
        parts.delete(part);
      }
    },

    /** @param {{ x: number, y: number, z: number }} player local position */
    updateDetail(player) {
      for (const part of parts) {
        const distance = Math.hypot(seeFrom(part, player).distance, player.y - part.centre[1]);
        const oldLook = part.looks[part.level];
        part.level = pickDetail(Math.max(0, distance - part.radius), part.level);
        fader.setTriangles(part.mesh, getPartTriangles(part.strips, Math.min(part.steps, DETAIL_LEVELS[part.level].stride), part.steps), part.looks[part.level], oldLook);
      }
    },

    /** A shape's triangle at a spot, or null when no shape is there. @param {{ x: number, z: number }} spot local position @param {boolean} [isWater] look for water instead */
    getGround(spot, isWater = false) {
      for (const part of parts) {
        if (part.isWater !== isWater) continue;
        const { x, z, distance } = seeFrom(part, spot);
        if (distance > part.radius) continue;
        const ground = readPartGround(part.mesh.geometry.attributes.position.array, getPartTriangles(part.strips, 1, part.steps).array, x, z);
        if (ground) return { ...ground, grass: 0 };
      }
      return null;
    },

    /** Makes three.js rebuild its wires. */
    refresh: () => parts.forEach(({ mesh }) => freeLandMesh(mesh)),
  };
}

// ============================================================================
// CHUNKS
// Keeps a 7 x 7 area of chunks loaded around the player: the nearest ones in full, the others only for the far view.
// ============================================================================

/** What grows on a chunk; see flora.js. @typedef {ReturnType<typeof import('./flora.js').growPlants>} Plants */
/** built: what is on screen now. arrived: finished by the worker, shown as soon as the fader is free.
 * @typedef {{ x: number, z: number, group: THREE.Group, built: 'nothing' | 'far' | 'full', failed: boolean, plants: Plants | null,
 *   arrived: { isFull: boolean, tiles: import('./proceduralGenerator.js').TileShape[], parts: import('./proceduralGenerator.js').PartShape[], plants: Plants | null } | null,
 *   tiles: Tile[], parts: Part[] }} Chunk */

/**
 * @param {THREE.Scene} scene
 * @param {ReturnType<typeof import('./worldOrigin.js').createWorldOrigin>} origin
 * @param {{ terrain: Uint8Array, plants: Uint8Array, cities: Uint8Array, artifacts: Uint8Array }} files
 * @param {(message: string) => void} onError called when land cannot be built
 */
export function createChunkManager(scene, origin, files, onError) {
  /** @type {Map<string, Chunk>} */
  const chunks = new Map();
  const groundLooks = createLooks(createGroundMaterial);
  const shapeLooks = createLooks(createShapeMaterial);
  const waterLooks = createLooks(createWaterMaterial);
  const fader = createFader();
  const groundTiles = createGroundTiles(groundLooks, fader);
  const shapeParts = createShapeParts(shapeLooks, waterLooks, fader);

  /** How many chunks away from the player's own. @param {Chunk} chunk */
  const stepsAway = (chunk) => Math.max(Math.abs(chunk.x - origin.chunkX), Math.abs(chunk.z - origin.chunkZ));

  // --- Background worker: builds one chunk at a time ---
  // It only ever holds one job, so after a jump it starts on the new place at once instead of
  // finishing a list of chunks that nobody will see.
  /** The chunk being built. @type {Chunk | null} */
  let job = null;
  let buildTime = 0;
  let version = 0; // goes up whenever other land appears
  let player = { x: 0, y: 0, z: 0 }; // local position, as of the last frame
  const worker = new Worker(new URL('./chunkWorker.js', import.meta.url), { type: 'module' });
  worker.postMessage({ type: 'load', file: files.terrain, plantFile: files.plants, cityFile: files.cities, artifactFile: files.artifacts });
  /** Who waits for a sculpture. @type {((sculpture: import('./sculptor.js').Sculpture) => void) | null} */
  let waiting = null;
  worker.onerror = (event) => onError(`The chunk worker stopped: ${event.message}`);
  worker.onmessage = ({ data }) => {
    if (data.type === 'sculpture') {
      const done = waiting;
      waiting = null;
      return done?.(data.sculpture);
    }
    const chunk = job;
    job = null;
    if (chunk && data.error) {
      chunk.failed = true;
      onError(`Chunk ${data.chunkX}, ${data.chunkZ} could not be built: ${data.error}`);
    } else if (chunk) {
      chunk.arrived = data;
      if (data.isFull) buildTime = data.milliseconds;
    }
    buildNext(); // straight away: waiting for the next frame would leave the worker idle
  };

  /** What a chunk should be built as now, or null when it is fine. Between the two areas it keeps what it has,
   * so walking back and forth over an edge builds nothing. @param {Chunk} chunk */
  function findNeed(chunk) {
    const has = chunk.arrived ? (chunk.arrived.isFull ? 'full' : 'far') : chunk.built;
    const steps = stepsAway(chunk);
    if (chunk.failed) return null;
    if (steps <= CHUNK.fullRadius) return has === 'full' ? null : 'full';
    return has === 'nothing' || (has === 'full' && steps > CHUNK.fullRadius + 1) ? 'far' : null;
  }

  /** Hands the worker the chunk nearest to the player that needs building. */
  function buildNext() {
    if (job) return;
    let next = null;
    let nearest = Infinity;
    for (const chunk of chunks.values()) {
      if (!findNeed(chunk)) continue;
      const { x, z } = chunk.group.position;
      const distance = distToSquare(player.x, player.z, x, z, CHUNK.size / 2);
      if (distance >= nearest) continue;
      nearest = distance;
      next = chunk;
    }
    if (!next) return;
    job = next;
    worker.postMessage({ chunkX: next.x, chunkZ: next.z, isFull: findNeed(next) === 'full' });
  }

  // --- Loading and unloading ---
  // Positions come from chunk numbers, not from adding shifts, so errors never build up.
  const placeChunk = (/** @type {Chunk} */ chunk) =>
    chunk.group.position.set((chunk.x - origin.chunkX) * CHUNK.size, 0, (chunk.z - origin.chunkZ) * CHUNK.size);
  origin.register(() => {
    chunks.forEach(placeChunk);
    originChunk.value.set(origin.chunkX, origin.chunkZ);
  });

  /** @param {number} x @param {number} z */
  function loadChunk(x, z) {
    /** @type {Chunk} */
    const chunk = { x, z, group: new THREE.Group(), built: 'nothing', failed: false, plants: null, arrived: null, tiles: [], parts: [] };
    chunks.set(gridKey(x, z), chunk);
    placeChunk(chunk);
    scene.add(chunk.group);
  }

  /** Takes a chunk's land away. @param {Chunk} chunk */
  function clearChunk(chunk) {
    groundTiles.remove(chunk.tiles);
    shapeParts.remove(chunk.parts);
  }

  /** Puts the worker's results on screen, and drops chunks that are out of reach. */
  function changeChunks() {
    for (const chunk of chunks.values()) {
      if (stepsAway(chunk) > CHUNK.loadRadius) {
        clearChunk(chunk); // the empty group goes with the last of its land
        chunks.delete(gridKey(chunk.x, chunk.z));
        leftGroups.push(chunk.group);
      } else if (chunk.arrived) {
        const { isFull, tiles, parts, plants } = chunk.arrived;
        clearChunk(chunk);
        chunk.arrived = null;
        version++;
        chunk.built = isFull ? 'full' : 'far';
        chunk.tiles = groundTiles.add(tiles, chunk, chunk.group);
        chunk.parts = shapeParts.add(parts, chunk.group);
        chunk.plants = plants;
      }
    }
  }
  /** Groups of dropped chunks, whose land is fading. @type {THREE.Group[]} */
  const leftGroups = [];

  let [lastX, lastZ] = [NaN, NaN];

  /** Adds the chunks around the player when they enter another one. */
  function followPlayer() {
    const { chunkX, chunkZ } = origin;
    if (chunkX === lastX && chunkZ === lastZ) return;
    [lastX, lastZ] = [chunkX, chunkZ];
    for (let z = chunkZ - CHUNK.loadRadius; z <= chunkZ + CHUNK.loadRadius; z++) {
      for (let x = chunkX - CHUNK.loadRadius; x <= chunkX + CHUNK.loadRadius; x++) {
        if (!chunks.has(gridKey(x, z))) loadChunk(x, z);
      }
    }
  }

  /** @param {{ x: number, y: number, z: number }} position the player's, local @param {number} seconds since the last frame
   * @param {boolean} [isBehind] is the camera behind the player? */
  function update(position, seconds, isBehind = false) {
    player = position;
    followPlayer();
    buildNext();
    groundTiles.keepAround(origin.toWorld(player), isBehind);
    if (!fader.update(seconds)) return; // land only changes between two fades
    leftGroups.splice(0).forEach((group) => scene.remove(group));
    changeChunks();
    groundTiles.updateDetail(origin.toWorld(player), player.y);
    shapeParts.updateDetail(player);
  }

  return {
    update,
    chunks,
    tiles: groundTiles.tiles,
    parts: shapeParts.parts,
    /** Milliseconds the worker spent on the last full chunk. */
    getBuildTime: () => buildTime,

    getVersion: () => version,

    /** Lets the worker make the triangles of a sculpture, one at a time; see artifacts.js. @param {number} number @param {number} level @param {(sculpture: import('./sculptor.js').Sculpture) => void} done */
    sculpt(number, level, done) {
      waiting = done;
      worker.postMessage({ type: 'sculpt', number, level });
    },

    /** Goes through the ground triangles around a spot. @param {{ x: number, z: number }} spot local position @param {number} reach @param {(facet: Facet) => void} visit */
    visitFacets: (spot, reach, visit) => groundTiles.visitFacets(origin.toWorld(spot), reach, visit),

    /** The triangle underfoot, or null while that chunk loads. @param {number} x @param {number} z local position */
    getGround: (x, z) => shapeParts.getGround({ x, z }) ?? groundTiles.getGround(origin.toWorld({ x, z })),

    /** How high the river stands at a spot, or null where there is none. The land may still be higher. @param {number} x @param {number} z local position */
    getWater(x, z) {
      const water = shapeParts.getGround({ x, z }, true);
      return water && water.height + floodRise.value;
    },

    /** Ground and shape materials of each detail level. */
    materials: DETAIL_LEVELS.map((_, level) => [...Object.values(groundLooks[level]), ...Object.values(shapeLooks[level]), ...Object.values(waterLooks[level])]),

    /** @param {boolean} on */
    setWireframe(on) {
      [...groundLooks, ...shapeLooks, ...waterLooks].flatMap((look) => Object.values(look)).forEach((material) => (material.wireframe = on));
      groundTiles.refresh();
      shapeParts.refresh();
    },
  };
}
