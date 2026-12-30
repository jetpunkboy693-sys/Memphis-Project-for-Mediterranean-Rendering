// Every tunable number in one place. Distances are metres (1 three.js unit = 1 m).

export const SCREEN = { width: 428, height: 240 };

export const CHUNK = {
  size: 2048,
  loadRadius: 1, // 1 = a 3 x 3 area
  tilesPerSide: 4, // each chunk is culled, and picks its detail, in 4 x 4 tiles
  vertexSpacing: 8, // finest grid
  swapMargin: 16, // how far past an edge the player goes before (0 0 0) moves
};

// Finest first. stride = how many grid steps one triangle covers.
// A tile uses the first level whose maxDistance covers it.
export const DETAIL_LEVELS = [
  { name: 'high', stride: 1, maxDistance: 320 },
  { name: 'mid', stride: 2, maxDistance: 1024 },
  { name: 'low', stride: 4, maxDistance: Infinity },
];
export const DETAIL_MARGIN = 32; // extra distance before detail drops, stops flickering

export const TERRAIN = {
  curveStep: 48, // length of the straight pieces a curve is cut into
  fieldSpacing: 16, // grid used to spread the ground between curves
  fieldBlock: 1024, // spacing of the solved blocks
  baseDistance: 3000, // ground returns to open land about this far from any curve
  maxRoughHeight: 70, // bump height in metres at roughness = 1
  roughScale: 640, // width of the largest bumps
  roughOctaves: 4,
  // Ground used far from every curve.
  base: { height: 160, color: [0.44, 0.33, 0.2], roughness: 0.5 },
};

export const VIEW = {
  fov: 62,
  near: 0.5,
  far: 2000, // must stay below chunk size minus swapMargin, or the edge shows
  fogNear: 1100,
  skyColor: 0xb9c4cc,
};
