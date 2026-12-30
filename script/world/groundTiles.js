// Ground tiles: draws the loaded ground, picks each tile's detail level and matches its borders to its neighbours.
import { CHUNK, DETAIL_LEVELS } from '../config.js';
import { distToSquare, gridKey } from '../shorthands.js';
import { buildTileIndex, readTileHeight, TILE_SIZE } from '../terrain/chunkShape.js';
import { createLandMesh, freeLandMesh, setTriangles, shareTriangles } from './landMesh.js';
import { pickDetail } from './pickDetail.js';

/** Tile x and z count across the whole world, not within the chunk.
 * @typedef {{ x: number, z: number, level: number, keepDetail: boolean, mesh: ReturnType<typeof createLandMesh> }} Tile */

const NEIGHBOURS = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // north, south, west, east
const getTriangles = shareTriangles(buildTileIndex);

/** Middle of a tile, in metres from the middle of tile 0's chunk. @param {number} step */
const tileCentre = (step) => (step + 0.5) * TILE_SIZE - CHUNK.size / 2;

/** @param {import('three').Material[]} materials one per detail level */
export function createGroundTiles(materials) {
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
    setTriangles(tile.mesh, getTriangles(stride, edges), materials[tile.level]);
  }

  return {
    tiles,

    /** @param {import('../terrain/chunkShape.js').TileShape[]} shapes one chunk's tiles, row by row
     * @param {{ x: number, z: number }} chunk @param {import('three').Group} group */
    add(shapes, chunk, group) {
      bordersChanged = true;
      return shapes.map(({ positions, normals, colors, inside, keepDetail, lowest, highest }, i) => {
        const column = i % CHUNK.tilesPerSide;
        const row = Math.floor(i / CHUNK.tilesPerSide);
        const mesh = createLandMesh(
          { position: [positions, 3], normal: [normals, 3], color: [colors, 3], inside: [inside, 1] },
          [tileCentre(column), (lowest + highest) / 2, tileCentre(row)],
          Math.hypot(TILE_SIZE, TILE_SIZE, highest - lowest) / 2,
        );
        const tile = { x: chunk.x * CHUNK.tilesPerSide + column, z: chunk.z * CHUNK.tilesPerSide + row, level: -1, keepDetail, mesh };
        tiles.set(gridKey(tile.x, tile.z), tile);
        group.add(mesh);
        return tile;
      });
    },

    /** @param {Tile[]} old */
    remove(old) {
      bordersChanged = true;
      for (const tile of old) {
        freeLandMesh(tile.mesh);
        tiles.delete(gridKey(tile.x, tile.z));
      }
    },

    /** @param {{ x: number, z: number }} player world position */
    updateDetail(player) {
      for (const tile of tiles.values()) {
        const distance = distToSquare(player.x, player.z, tileCentre(tile.x), tileCentre(tile.z), TILE_SIZE / 2);
        const level = tile.keepDetail ? 0 : pickDetail(distance, tile.level);
        if (level === tile.level) continue;
        tile.level = level;
        bordersChanged = true;
      }
      if (bordersChanged) tiles.forEach(matchNeighbours);
      bordersChanged = false;
    },

    /** Height of the ground, or null while that tile loads. @param {{ x: number, z: number }} spot world position */
    getHeight({ x, z }) {
      const cornerX = x + CHUNK.size / 2;
      const cornerZ = z + CHUNK.size / 2;
      const tileX = Math.floor(cornerX / TILE_SIZE);
      const tileZ = Math.floor(cornerZ / TILE_SIZE);
      const tile = tiles.get(gridKey(tileX, tileZ));
      if (!tile) return null;
      const { array } = tile.mesh.geometry.attributes.position;
      return readTileHeight(array, cornerX - tileX * TILE_SIZE, cornerZ - tileZ * TILE_SIZE);
    },

    /** Makes three.js rebuild its wires. */
    refresh() {
      tiles.forEach(({ mesh }) => freeLandMesh(mesh));
      bordersChanged = true;
    },
  };
}
