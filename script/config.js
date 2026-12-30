// Every tunable number in one place. Distances are metres (1 three.js unit = 1 m).

export const SCREEN = { width: 428, height: 240 };

export const CHUNK = {
  size: 512,
  loadRadius: 1, // 1 = a 3 x 3 area
  tilesPerSide: 4, // each chunk is culled in 4 x 4 pieces
  skirtDepth: 40, // hides cracks between detail levels
  swapMargin: 8, // how far past an edge the player goes before (0 0 0) moves
};

// Finest first. A chunk uses the first level whose maxDistance covers it.
export const DETAIL_LEVELS = [
  { name: 'high', spacing: 8, maxDistance: 96 },
  { name: 'mid', spacing: 16, maxDistance: 320 },
  { name: 'low', spacing: 32, maxDistance: Infinity },
];
export const DETAIL_MARGIN = 24; // extra distance before detail drops, stops flickering

export const TERRAIN = {
  curveStep: 24, // length of the straight pieces a curve is cut into
  fieldSpacing: 8, // grid used to spread the ground between curves
  fieldBlock: 512, // spacing of the solved blocks
  baseDistance: 500, // ground returns to open desert about this far from any curve
  maxRoughHeight: 36, // bump height in metres at roughness = 1
  roughScale: 180, // width of the largest bumps
  roughOctaves: 4,
  colorPatches: 0.28, // how strongly the ground colour varies
  // Ground used far from every curve (open desert).
  base: { height: 12, color: [0.76, 0.62, 0.4], roughness: 0.3 },
};

export const VIEW = {
  fov: 62,
  near: 0.5,
  far: 500, // must stay below chunk size minus swapMargin, or the edge shows
  fogNear: 240,
  skyColor: 0xc9b48a,
};
