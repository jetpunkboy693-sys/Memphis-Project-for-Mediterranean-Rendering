// Every tunable number in one place. Distances are metres (1 three.js unit = 1 m).

// The PS1's usual resolution. Like on a TV, each pixel is drawn wider than it is high: up to 4:3, which makes the picture 16:9.
export const SCREEN = { width: 320, height: 240, widestPixel: 4 / 3 };

export const CHUNK = {
  size: 2048,
  loadRadius: 3, // 3 = a 7 x 7 area
  fullRadius: 1, // chunks this near get every detail level (3 x 3); the ones around them only the last one, which is quick to build
  tilesPerSide: 4, // each chunk is culled, and picks its detail, in 4 x 4 tiles
  vertexSpacing: 6.4, // finest grid, only drawn where a shape lies on the ground
  swapMargin: 16, // how far past an edge the player goes before (0 0 0) moves
};

// Finest first. stride = how many grid steps one triangle covers.
// A tile uses the first level whose maxDistance covers it. The first level is only for ground with a shape on it.
export const DETAIL_LEVELS = [
  { name: 'high', stride: 1, maxDistance: 320 },
  { name: 'mid', stride: 2, maxDistance: 640 },
  { name: 'low', stride: 4, maxDistance: 1800 }, // must end before the 3 x 3 full chunks do
  { name: 'far', stride: 16, maxDistance: Infinity },
];
export const DETAIL_MARGIN = 32; // extra distance before detail drops, stops flickering
export const DETAIL_FADE = 0.4; // seconds in which old and new detail are dithered into each other

// The land's facets: flat triangles, two grid steps wide. Their corners are moved up to this many metres, so no rows show.
// Keep it below half a grid step, or facets could turn inside out.
// relief: metres that corners rise and sink on rough ground, so that gentle slopes show their facets too.
// Ground with less roughness than fullFrom gets less of it, so fields stay calm.
export const FACETS = { shift: 2.8, relief: 2.6, reliefScale: 30, fullFrom: 0.12 };

export const TERRAIN = {
  curveStep: 48, // length of the straight pieces a curve is cut into
  fieldSpacing: 16, // grid used to spread the ground between curves
  fieldBlock: 1024, // spacing of the solved blocks
  baseDistance: 3000, // ground returns to open land about this far from any curve
  maxRoughHeight: 70, // bump height in metres at roughness = 1
  roughScale: 640, // width of the largest bumps
  roughOctaves: 4,
  // Patches of lighter and darker ground, so flat land is not one single colour.
  patches: [{ scale: 420, amount: 0.05 }, { scale: 70, amount: 0.04 }],
  baseHeight: 90, // of the ground far from every curve
};

// Biomes: what the land looks like. Their outlines are drawn by hand, in assets/terrain/source/biomes.svg: nothing is guessed from heights.
// Order = number stored in terrain files. Only ever add to the end. The first one lies wherever nothing is drawn. In the drawing, a layer has the biome's name.
// color is 0-255 RGB. The rest is optional: roughness (soft bumps), rockiness (crags and bare rock), strata (rock layers), grooves (streaks down steep rock),
// dunes and grass go from 0 to 1. profile is a name from PROFILES.
/** @typedef {{ name: string, color: number[], roughness?: number, profile?: string, rockiness?: number, strata?: number, grooves?: number, dunes?: number, grass?: number }} Biome */
/** @type {Biome[]} */
export const BIOMES = [
  { name: 'desert', color: [207, 174, 124], roughness: 0.2, rockiness: 0.2, strata: 0.2, grooves: 0.3, dunes: 1 },
  { name: 'sand', color: [219, 192, 144], roughness: 0.12, dunes: 0.5 },
  { name: 'plain', color: [214, 183, 135], roughness: 0.04, dunes: 0.35 },
  { name: 'scarp', color: [196, 157, 110], roughness: 0.12, rockiness: 0.65, strata: 0.7, grooves: 0.6 },
  { name: 'cliff', color: [181, 140, 98], roughness: 0.05, rockiness: 0.8, strata: 0.9, grooves: 0.9, profile: 'cliffs' },
  { name: 'fields', color: [127, 150, 83], roughness: 0.015, grass: 1 },
  { name: 'mound', color: [147, 149, 92], roughness: 0.03, grass: 1 }, // old towns: low hills in the fields, a bit drier
];
export const BIOME_BLEND = 96; // metres to each side of an outline over which two biomes fade into each other

// How a biome's land climbs. Without one it slopes evenly. stepHeight: the land is cut into steps this high.
// flatness: 0 = the steps don't show, 1 = perfectly flat treads.
/** @type {{ name: string, stepHeight: number, flatness: number }[]} */
export const PROFILES = [
  { name: 'stepped', stepHeight: 8, flatness: 0.95 },
  { name: 'cliffs', stepHeight: 32, flatness: 0.8 },
];
export const STEP_RISER = 0.3; // how much of a step's width its steep part takes

// Rockiness: sharp crags, and bare rock where the ground is steep.
export const ROCK = {
  maxHeight: 14, // metres, at rockiness = 1
  scale: 110, // width of the largest crags
  color: [188, 148, 108],
  bareFrom: 0.03, // steepness where rock starts to show: 0 = level, 1 = a wall
  bareTo: 0.16,
};

// Dunes: soft hills of sand, laid over the land once everything else about it is done.
// Nothing about them is stored: where each hill lies, and its size and shape, follow from the seed. Another seed gives other dunes.
export const DUNE_SEED = 7;
export const DUNES = {
  // One hill per square of `spacing` metres, up to `height` metres high at dunes = 1. Small ones lie on and between the big ones.
  hills: [{ spacing: 210, height: 23 }, { spacing: 95, height: 4.5 }],
  sink: 0.3, // share of the height that lies below the old ground, so the land as a whole stays level
  chance: 0.6, // share of the squares that have a hill
  fieldScale: 1050, // size of the areas with dunes, which have open ground between them
  fieldShare: 0.1, // how rare those areas are: -1 = dunes everywhere, 1 = nowhere
  highest: [125, 165], // height of the land, in metres, from where dunes get lower and where there are none
  color: [226, 188, 132],
  shade: 0.8, // how much darker the side away from the sun gets, and how much lighter the other
};

// Grass. Near the camera it is made of tapered blades, further off of single wide triangles, and beyond that of a pattern
// of blades drawn on the ground. No change happens at one distance: every blade comes and goes at its own, somewhere in these ranges,
// and is dithered while it does. from, to: metres in which blades appear and disappear. density: per square metre where grass is thickest.
export const GRASS = {
  near: { from: [0, 0], to: [6, 27], parts: 2, density: 15, width: 0.07, height: 0.55 },
  mid: { from: [4, 22], to: [32, 68], parts: 1, density: 1.9, width: 0.3, height: 0.6 },
  fade: 3, // metres over which a single blade is dithered in or out
  widen: [6, 45], // wide blades start out thin, and reach their full width between these distances
  pattern: [26, 66], // distance at which the drawn, waving grass starts to show, and shows in full
  frames: 8, // pictures per second of that drawn grass, like an old animated texture
  groundShade: 0.64, // brightness of the ground between the blades, so they stand out
  brightness: 1.2, // of the blades themselves
  // Shadows of the blades. Each fine blade has its own; further off only the wide ones have a rougher one, and past `reach` metres there are none.
  shadow: { light: 0.6, reach: 40 }, // light: brightness of the ground in one
  highestEye: 70, // seen from higher up, blades are smaller than a pixel, so there are none
  patchScale: 240, // size of the patches of thicker and thinner grass
  thinnest: 0.6, // how thick it still is in the thinnest ones: there are no bare spots
};

// Where the green land ends and the desert begins. Metres.
export const GREEN = {
  reach: 200, // how far from the border the ground can still tell where it is
  fade: 130, // how far sand bleeds into the green land: grass and plants get thinner all the way
  bleed: [{ size: 32, share: 0.35 }, { size: 8, share: 0.4 }, { size: 2, share: 0.25 }], // it does so in square patches of these sizes, which must divide the chunk size
  contrast: 2.1, // more makes the patches differ more, so single ones lie deeper in the fields
  soft: [-6, 12], // each patch changes from sand to green over this
  ragged: [{ scale: 230, amount: 60 }, { scale: 60, amount: 22 }], // and the border itself winds by this much
  colors: { field: [127, 150, 83], desert: [219, 192, 144] }, // of the ground on both sides
};

// Rocks: cubes of all sizes, spread evenly over all land, also between the grass, near the camera only. Colours are 0-255.
export const ROCKS = {
  radius: 34, // metres; further off they are smaller than a pixel
  density: 0.22, // per square metre
  onBanks: 1.3, // the same, on the wet banks of a river
  size: [0.03, 0.17], // half the width of the smallest and the biggest, in metres
  grey: [126, 138, 126], // each one lies between these two. A little greenish, or they look pink next to the grass
  brown: [138, 130, 90],
  most: 5200,
};

export const WIND = { direction: [0.8, 0.6], sway: 0.16 }; // sway: metres that a tip of grass moves

// Plants. Every kind is a list of attributes: plants.js makes a trunk and leaves from them, flora.js grows them where plants.bin says. Colours are 0-255.
// room: metres around one that others stay out of. solid: metres around its middle that nobody can walk through.
// simpleFrom: distance at which a plant of few triangles takes over. hiddenFrom: distance at which it is no longer drawn.
// size, slim: every single plant lies somewhere in these ranges. slim: below 1 is wide, above 1 is narrow.
// trunk: height, radius (at the foot and the top) and lean in metres. rows: rings of old leaves per metre; stripe: how clearly they show, 0-1.
//   forks: branches, that start at forkAt (a share of the height) and end `reach` metres away from the middle.
// crown: how the leaves grow on every branch; see CROWNS in plants.js. leaf: [how fat one is, 0-1, how many per metre].
// shadow: what its shadow is worked out from: palm, tree or shrub.
// id: 16 bits, which stand for this plant in plants.bin and cities.bin, so they may never change. The first 4 say what it is: 1 palm, 2 tree, 3 shrub, 4 reed, 5 floating.
//   The other 12 are its number among those.
// above: metres above the water at which it can live. Where it grows is drawn by hand: see assets/plants/source.
export const FLORA_SEED = 3;
/** @typedef {{ height: number, radius: number[], lean?: number, rows?: number, stripe?: number, forks?: number, forkAt?: number, reach?: number, sides?: number, color: number[] }} Trunk */
/** @typedef {{ kind: 'fronds' | 'fans' | 'cards' | 'reeds' | 'pads', count: number, long: number, wide: number, radius?: number, flat?: number, rise?: number, leaf: number[],
 *   color: number[], bloom?: { color: number[], share: number, size: number } }} Crown */
/** @typedef {{ name: string, id: number, room: number, solid: number, simpleFrom: number, hiddenFrom: number, size: number[], slim: number[], floats?: boolean, trunk?: Trunk, crown: Crown,
 *   shadow?: 'palm' | 'tree' | 'shrub', above: number[] }} Plant */
/** @type {Plant[]} */
export const PLANTS = [
  { name: 'date palm', id: 0b0001_000000000001, room: 2.2, solid: 0.32, simpleFrom: 60, hiddenFrom: 1900, size: [0.7, 1.25], slim: [0.9, 1.2],
    trunk: { height: 9, radius: [0.3, 0.19], lean: 0.8, rows: 3.2, stripe: 1, color: [168, 134, 98] },
    crown: { kind: 'fronds', count: 19, long: 3.6, wide: 0.62, rise: 1.25, leaf: [0.62, 7], color: [122, 150, 78], bloom: { color: [176, 104, 52], share: 0.16, size: 0.19 } },
    shadow: 'palm', above: [1, 99] },
  { name: 'doum palm', id: 0b0001_000000000010, room: 2.6, solid: 0.3, simpleFrom: 60, hiddenFrom: 1700, size: [0.75, 1.2], slim: [0.9, 1.15],
    trunk: { height: 7.5, radius: [0.27, 0.13], lean: 0.3, rows: 5, stripe: 0.45, forks: 4, forkAt: 0.42, reach: 1.9, color: [138, 114, 92] },
    crown: { kind: 'fans', count: 9, long: 1.35, wide: 1.1, rise: 0.9, leaf: [0.7, 9], color: [126, 150, 96], bloom: { color: [150, 92, 50], share: 0.25, size: 0.13 } },
    shadow: 'tree', above: [1.5, 99] },
  { name: 'Nile acacia', id: 0b0010_000000000001, room: 3.2, solid: 0.3, simpleFrom: 60, hiddenFrom: 1500, size: [0.7, 1.3], slim: [0.75, 1.05],
    trunk: { height: 6, radius: [0.26, 0.07], lean: 0.5, rows: 1.5, stripe: 0.25, forks: 6, forkAt: 0.35, reach: 2.6, color: [98, 76, 60] },
    crown: { kind: 'cards', count: 15, long: 1.35, wide: 0.6, radius: 1.35, flat: 0.45, rise: 0.25, leaf: [0.5, 11], color: [118, 142, 78], bloom: { color: [226, 184, 62], share: 0.3, size: 0.08 } },
    shadow: 'tree', above: [0.8, 99] },
  { name: 'sycamore fig', id: 0b0010_000000000010, room: 5.5, solid: 0.62, simpleFrom: 70, hiddenFrom: 1700, size: [0.8, 1.3], slim: [0.8, 1],
    trunk: { height: 7.5, radius: [0.6, 0.16], lean: 0.2, rows: 0.8, stripe: 0.15, forks: 7, forkAt: 0.28, reach: 3.2, color: [178, 152, 116] },
    crown: { kind: 'cards', count: 17, long: 1.7, wide: 0.95, radius: 1.95, flat: 0.75, rise: 0.1, leaf: [0.95, 3.6], color: [94, 128, 66], bloom: { color: [196, 116, 76], share: 0.3, size: 0.1 } },
    shadow: 'tree', above: [1.5, 99] },
  { name: 'olive', id: 0b0010_000000000011, room: 3, solid: 0.34, simpleFrom: 55, hiddenFrom: 1200, size: [0.75, 1.2], slim: [0.85, 1.1], // rare
    trunk: { height: 3.7, radius: [0.34, 0.09], lean: 0.5, rows: 1.2, stripe: 0.4, forks: 5, forkAt: 0.3, reach: 1.3, color: [132, 118, 100] },
    crown: { kind: 'cards', count: 15, long: 1.05, wide: 0.42, radius: 1.05, flat: 0.8, rise: 0.35, leaf: [0.55, 7], color: [142, 156, 118], bloom: { color: [74, 72, 56], share: 0.25, size: 0.05 } },
    shadow: 'tree', above: [2, 99] },
  { name: 'Egyptian willow', id: 0b0010_000000000100, room: 3, solid: 0.32, simpleFrom: 60, hiddenFrom: 1400, size: [0.75, 1.25], slim: [0.85, 1.1],
    trunk: { height: 6, radius: [0.32, 0.08], lean: 0.6, rows: 1.2, stripe: 0.3, forks: 5, forkAt: 0.4, reach: 1.7, color: [118, 100, 78] },
    crown: { kind: 'cards', count: 17, long: 2.3, wide: 0.45, radius: 1.35, flat: 0.6, rise: -1.5, leaf: [0.42, 6], color: [138, 162, 88] },
    shadow: 'tree', above: [0.35, 3.6] },
  { name: 'tamarisk', id: 0b0011_000000000001, room: 2, solid: 0.42, simpleFrom: 55, hiddenFrom: 800, size: [0.7, 1.3], slim: [0.85, 1.2],
    trunk: { height: 1.5, radius: [0.16, 0.05], forks: 5, forkAt: 0.12, reach: 0.7, sides: 3, color: [122, 94, 72] },
    crown: { kind: 'cards', count: 15, long: 1.75, wide: 0.4, radius: 0.75, flat: 0.8, rise: 1.6, leaf: [0.5, 12], color: [134, 152, 106], bloom: { color: [196, 150, 146], share: 0.35, size: 0.1 } },
    shadow: 'shrub', above: [0.5, 99] },
  { name: 'henna', id: 0b0011_000000000010, room: 1.1, solid: 0, simpleFrom: 45, hiddenFrom: 420, size: [0.7, 1.25], slim: [0.8, 1.1],
    trunk: { height: 0.8, radius: [0.07, 0.03], forks: 3, forkAt: 0.1, reach: 0.4, sides: 3, color: [140, 116, 90] },
    crown: { kind: 'cards', count: 12, long: 1, wide: 0.32, radius: 0.55, flat: 0.9, rise: 0.9, leaf: [0.7, 6.5], color: [112, 144, 70], bloom: { color: [232, 214, 176], share: 0.5, size: 0.11 } },
    shadow: 'shrub', above: [1.2, 99] },
  { name: 'white broom', id: 0b0011_000000000011, room: 1.4, solid: 0, simpleFrom: 45, hiddenFrom: 500, size: [0.7, 1.4], slim: [0.75, 1.05], // the one that likes the desert
    trunk: { height: 0.5, radius: [0.09, 0.03], forks: 4, forkAt: 0.1, reach: 0.35, sides: 3, color: [150, 130, 102] },
    crown: { kind: 'cards', count: 9, long: 1.6, wide: 0.22, radius: 0.4, flat: 0.8, rise: 1.9, leaf: [0.22, 5], color: [150, 160, 116], bloom: { color: [240, 234, 222], share: 0.8, size: 0.1 } },
    shadow: 'shrub', above: [3, 999] },
  { name: 'bush', id: 0b0011_000000000100, room: 0.8, solid: 0, simpleFrom: 40, hiddenFrom: 320, size: [0.6, 1.3], slim: [0.7, 1.1],
    crown: { kind: 'cards', count: 26, long: 0.85, wide: 0.26, radius: 0.45, flat: 0.5, rise: 1.1, leaf: [0.6, 8], color: [116, 138, 78], bloom: { color: [214, 200, 110], share: 0.12, size: 0.06 } },
    shadow: 'shrub', above: [0.5, 99] },
  { name: 'papyrus', id: 0b0100_000000000001, room: 0.75, solid: 0, simpleFrom: 45, hiddenFrom: 600, size: [0.75, 1.25], slim: [0.9, 1.2],
    crown: { kind: 'reeds', count: 12, long: 2.9, wide: 0.27, radius: 0.8, leaf: [0.24, 14], color: [104, 136, 70] },
    shadow: 'shrub', above: [-1.1, 0.35] },
  { name: 'Egyptian lotus', id: 0b0101_000000000001, room: 0.9, solid: 0, simpleFrom: 40, hiddenFrom: 380, size: [0.7, 1.3], slim: [1, 1], floats: true,
    crown: { kind: 'pads', count: 8, long: 0.36, wide: 0.36, radius: 1.15, leaf: [0, 0], color: [92, 138, 76], bloom: { color: [236, 238, 246], share: 0.3, size: 0.24 } },
    above: [-2.4, -0.45] },
];
export const PLANT_SWAY = { bend: 0.55, tremble: 0.06 }; // metres that the tips move in a gust, and how much they tremble by themselves

// Strata: rock layers, bottom to top, then repeating. Hard layers (hardness near 1) stand as small cliffs.
// shade makes a layer lighter or darker. Their colours are drawn by the graphics card, so they stay sharp on wide triangles.
export const STRATA = {
  layers: [
    { thickness: 7, hardness: 0.2, shade: 0.92 },
    { thickness: 5, hardness: 0.8, shade: 1.08 },
    { thickness: 4, hardness: 0.1, shade: 0.82 },
    { thickness: 9, hardness: 0.75, shade: 1.05 },
    { thickness: 6, hardness: 0.15, shade: 0.94 },
    { thickness: 3, hardness: 0.7, shade: 1.12 },
    { thickness: 6, hardness: 0.25, shade: 0.87 },
  ],
  drift: 12, // metres the layers rise and sink across the land
  driftScale: 1500,
  seam: { height: 1, shade: 0.8 }, // the dark line at the foot of each layer, in metres
  beds: { height: 2, amount: 0.07 }, // thin beds inside a layer, each a little lighter or darker
};

// Grooves: streaks that run straight down steep rock, as if water had washed it. One entry per size, in metres.
// width must divide the chunk size evenly. amount: share of the rock that has a streak, 0-1. length: how far one runs down.
export const GROOVES = [
  { width: 8, length: 64, amount: 0.4, dark: 0.88, light: 1.06 },
  { width: 2, length: 32, amount: 0.45, dark: 0.82, light: 1.08 },
];

export const SHAPE = {
  partSteps: 16, // a part is this many steps long; must divide evenly by every stride above
  stepLength: 8, // metres per step, so a part is about 128 m
  rimDrop: 0.15, // the ground sits this much lower than a rim, so nobody can look under its edge
  rimOverlap: 0.3, // metres of normal ground left over a shape's rim
  steepRims: 2, // metres; ground beside a shape whose rims differ more than this stays at full detail
  depthPull: 0.003, // draws shapes slightly closer (0.3%), so distant rough ground never pokes through
};

// What shapes can be made of. No pictures: each is one flat colour, and the graphics card draws the blots (see BLOTS).
// Order = number stored in terrain files. Only ever add to the end of this list. stretch: how much wider than high its blots are.
export const SURFACES = [
  { name: 'water', color: [74, 126, 152], stretch: 4 },
  { name: 'mud', color: [150, 116, 84], stretch: 1 },
  { name: 'rock', color: [192, 154, 116], stretch: 1 },
  { name: 'dirt', color: [196, 158, 112], stretch: 1 },
  { name: 'sand', color: [222, 196, 150], stretch: 1 },
];
export const ALONG_REPEAT = 16; // metres; shapes count their length in steps of this, for anything that has to follow them

// The land beside and under a river, in metres above the water.
export const SHORE = {
  dry: 4, // from here up the water changes nothing
  range: 16, // how far below that the ground can be told apart
  edge: 60, // metres in from the sheet's edge over which all of this comes in
  grassFrom: [0.7, 2.2], // grass starts to grow here, and is full there
  // Small hollows and mounds. The river can flood the hollows. They are strongest at bumpsAt, and end bumpsReach above and below it.
  bumps: [{ scale: 34, height: 0.35 }, { scale: 95, height: 0.6 }],
  bumpsAt: 1.8,
  bumpsReach: 3,
  mud: { color: [146, 128, 88], from: 0.5, to: 2.4 }, // what the river leaves behind, up to this many metres above it
};
// The flood: the river slowly rises and falls by this many metres, once in so many seconds.
export const FLOOD = { height: 0.3, seconds: 260 };

// Places to look at, in world metres. (0, 0) is Memphis, x is east and z is south. The game starts at the first one.
/** @typedef {{ name: string, x: number, z: number, y: number, yaw: number, pitch: number }} Place */
/** @type {Place[]} */
export const PLACES = [
  { name: 'Saqqara, from the fields', x: -2300, z: -2000, y: 62, yaw: 1.1, pitch: -0.06 },
  { name: 'Saqqara plateau', x: -2650, z: -2600, y: 128, yaw: 1.06, pitch: -0.2 },
  { name: 'Memphis', x: 190, z: 170, y: 90, yaw: 0.85, pitch: -0.3 },
  { name: 'Streets of Memphis', x: 35, z: -6, y: 24, yaw: -1.15, pitch: 0 },
  { name: 'Nile', x: 4250, z: 750, y: 75, yaw: -0.5, pitch: -0.25 },
  { name: 'River bank, from the water', x: 4560, z: 400, y: 20, yaw: 0.6, pitch: -0.03 },
  { name: 'Island in the Nile', x: 2850, z: -6650, y: 150, yaw: 0, pitch: -0.3 },
  { name: 'Fork of the Nile, north', x: -1700, z: -13400, y: 200, yaw: -0.2, pitch: -0.3 },
  { name: 'Nile, far south', x: 4300, z: 15500, y: 130, yaw: 0, pitch: -0.25 },
  { name: 'Edge of the desert', x: -2640, z: -2000, y: 32, yaw: 1.2, pitch: 0 },
  { name: 'East bank, desert close to the river', x: 5100, z: 7400, y: 120, yaw: -0.7, pitch: -0.2 },
  { name: 'Desert plain', x: 6800, z: -3200, y: 90, yaw: -0.9, pitch: -0.08 },
  { name: 'Eastern desert', x: 11000, z: 3000, y: 200, yaw: -1.2, pitch: -0.15 },
  { name: 'Giza plateau', x: -10600, z: -14650, y: 173, yaw: 1.17, pitch: -0.2 },
  { name: 'Tallest mountain', x: 5850, z: -9350, y: 318, yaw: -0.84, pitch: -0.12 },
  { name: 'Muqattam cliffs', x: 5900, z: -8500, y: 328, yaw: -0.8, pitch: -0.12 },
  { name: 'Dunes', x: -10750, z: 2300, y: 173, yaw: 0.6, pitch: -0.16 },
  { name: 'Western desert', x: -10650, z: -2250, y: 238, yaw: 0.9, pitch: -0.18 },
  { name: '4,000 km away (test)', x: 4e6, z: -4e6, y: 330, yaw: 0, pitch: -0.12 },
];

// Flat colours with square blots on them, like the pixel art in cairostreets.png.
// Each layer has its own pixel size in metres, so there are blots to see from close by and from far away.
// Every 8 x 8 pixels hold at most one blot, 1 to 3 pixels wide. amount: how many of them do, 0-1.
// Where they lie follows from the place in the world and the seed, so the pattern never repeats, and is the same every time.
export const BLOT_SEED = 1;
export const BLOTS = [
  { pixel: 0.125, amount: 0.75 },
  { pixel: 1, amount: 0.6 },
  { pixel: 8, amount: 0.5 },
];

// Cities: streets, sidewalks and planters. Metres; colours are 0-255. Which houses stand where is in assets/cities/source/cities.json. See cityLayout.js.
export const CITY = {
  kerb: 0.15, // the sidewalk lies this much above the street
  kerbWide: 0.22,
  sink: 0.15, // the ground under a city lies this much below its streets
  shoulder: 6, // the land stays level for this far around it, and then turns back into itself over `blend` metres
  blend: 55,
  depthPull: 0.003, // the same as for shapes: keeps distant ground from poking through
  // reach: metres from which a door can be opened. seconds: that it takes. most: doors that can be open at the same time. shutsAt: metres from the player at which it falls shut.
  doors: { reach: 2.1, seconds: 0.45, most: 8, shutsAt: 30 },
  insideUntil: 20, // furniture is only drawn in houses this near, and only in rooms that show through a window or door
  nearWall: 1.3, // metres from a house at which the camera starts to see things right in front of it (VIEW.close)
  roomsUntil: 34, // houses this near have rooms; up to detailUntil they have windows; further off they are plain shapes
  detailUntil: 260,
  asphalt: [50, 48, 50], sandstone: [232, 200, 132], kerbColor: [206, 142, 78], lineColor: [214, 178, 96], planterColor: [218, 150, 80], soil: [122, 92, 62],
  teeth: { every: 0.75, gap: 0.62, long: 0.32 }, // of the coloured band around a roof
  // Empty plots are small gardens: a big tree in the middle with a seat around it, smaller trees and shrubs in the corners. Metres from the middle.
  garden: { half: 6.2, path: 1.7, treeSize: 1, treeAt: 4.3, shrubAt: [[3.4, 4.9], [5, 3.3], [4.9, 5]] },
  // Room for a tree in the middle and a shrub on each side.
  planter: { long: 3, wide: 1.15, high: 0.32, rim: 0.14, fromKerb: 0.45, fromCorner: 4.5, shrubAt: 1, treeSize: 0.62, shrubSize: 0.62 },
};

// Houses. Every kind is a list of attributes; buildings.js makes the walls, windows and rooms from them. The number in cities.bin follows from the order: only ever add to the end.
// wide, deep: share of the plot. wall, band, trim, shutter, door: colours 0-255. The roof is an open terrace: band is the colour of its floor, and of the toothed cloth that hangs over its edge,
// bandHeight metres long. parapet: height of the low wall around it. stripe: a dashed line under it.
// tall: share of these houses that have a second story. plinth: a dark foot and corners. shop: a wide window with goods. window: width, sill and top. spacing: metres between windows.
/** @typedef {{ name: string, wide: number[], deep: number[], wall: number[], band: number[], trim: number[], bandHeight: number, parapet: number, shutter: number[], door: number[], tall: number, stripe?: number[], plinth?: boolean, shop?: boolean,
 *   window: number[], spacing: number }} Building */
/** @type {Building[]} */
export const BUILDINGS = [
  // The two houses in cairostreets.png come first.
  { name: 'shop', wide: [0.8, 0.9], deep: [0.72, 0.8], wall: [226, 178, 104], band: [222, 150, 88], trim: [158, 84, 40], bandHeight: 0.72, parapet: 0.4, shutter: [122, 66, 36], door: [138, 78, 42], tall: 0.35, plinth: true, shop: true, window: [1, 1.25, 1.95], spacing: 3 },
  { name: 'white house', wide: [0.74, 0.88], deep: [0.68, 0.78], wall: [236, 218, 194], band: [230, 200, 112], trim: [200, 178, 152], bandHeight: 0.7, parapet: 0.4, shutter: [92, 112, 158], door: [84, 102, 148], tall: 0.55, stripe: [104, 104, 156], window: [0.9, 1.25, 1.95], spacing: 2.6 },
  { name: 'mud house', wide: [0.6, 0.76], deep: [0.6, 0.72], wall: [202, 160, 112], band: [184, 138, 92], trim: [134, 96, 62], bandHeight: 0.6, parapet: 0.35, shutter: [112, 80, 54], door: [122, 86, 56], tall: 0.15, window: [0.7, 1.35, 1.9], spacing: 3.4 },
  { name: 'rose house', wide: [0.7, 0.84], deep: [0.66, 0.76], wall: [222, 172, 136], band: [240, 214, 170], trim: [168, 104, 78], bandHeight: 0.68, parapet: 0.4, shutter: [92, 132, 118], door: [150, 74, 58], tall: 0.6, stripe: [176, 92, 62], window: [0.85, 1.25, 2], spacing: 2.4 },
  { name: 'sand store', wide: [0.82, 0.92], deep: [0.7, 0.8], wall: [218, 194, 148], band: [196, 122, 74], trim: [120, 86, 58], bandHeight: 0.7, parapet: 0.4, shutter: [98, 124, 96], door: [104, 76, 52], tall: 0.25, plinth: true, shop: true, window: [1.1, 1.25, 1.95], spacing: 3.2 },
];
export const HOUSE = {
  wall: 0.28, storey: 3.2, roof: 0.22, yard: 0.9, kerb: CITY.kerb, door: [1.25, 2.35], frame: 0.11, // metres
  stairs: { long: 4.7, wide: 1.2, steps: 15, headroom: 2.05, rail: 0.9, aisle: 0.7 },
  dark: [44, 34, 28], glass: [170, 204, 214], wood: [150, 104, 62],
  goods: [[232, 170, 60], [196, 72, 48], [128, 148, 74], [236, 206, 120], [150, 60, 66]],
};
// What makes a house look lived in from outside; see yards.js. Metres, and shares of the houses that have something.
export const YARD = {
  earth: [202, 166, 116], lawn: [134, 154, 88], soil: [112, 82, 56], greens: [[116, 156, 74], [84, 124, 58], [132, 164, 96]], tomato: [206, 70, 48],
  bed: { deep: 1.15, long: [3.2, 6], high: 0.4, spacing: 0.42 }, // raised garden beds
  awning: { chance: 0.55, deep: 0.95, drop: 0.1 }, // cloth over doors; shops always have one over their window
  beams: 0.95, // metres between two beam ends
  worn: 0.45, // chance that a wall has a place where its plaster came off
  terrace: { lounge: 0.6, washing: 0.5, rug: 0.35 },
  tint: 0.05, // how much the walls of two houses of one kind differ
  repainted: 0.45, // share of the houses whose owners chose one of these for their door and shutters
  paints: [[74, 112, 150], [86, 134, 118], [150, 70, 54], [178, 132, 62], [112, 88, 126], [98, 120, 76]],
};

// Rooms. required: what every house must have: how many, and where it goes if there is room: the front or back of the ground floor, somewhere private (upstairs, or else in the back), or spread over all rooms.
// The first in the list chooses its place first.
// To add something, give it a line here and a function in REQUIRED (rooms.js). spots: where cabinets can stand after that: a wall, seen from inside, and how far along it, 0-1. filled: how many of them are used.
export const INTERIOR = {
  // The place right behind the front door: metres to each side of the door, and into the room. Nothing that says awayFromDoor may lie in it.
  entrance: { beside: 0.7, deep: 2.9 },
  required: [
    { name: 'dining', count: [1, 1], likes: 'front', awayFromDoor: true }, // a carpet or a table to eat at
    { name: 'bed', count: [1, 1], likes: 'private', awayFromDoor: true }, // on a raised frame
    { name: 'mattress', count: [1, 2], likes: 'private', awayFromDoor: true, isLow: true }, // isLow: people can step over it, so it may lie in the way to the stairs
    { name: 'kitchen', count: [1, 1], likes: 'back' },
    { name: 'flowers', count: [2, 2], likes: 'any' },
  ],
  // A floor is only used where its colour lies at least floorGap away from that of the walls.
  floors: [
    { color: [166, 92, 62], pattern: /** @type {const} */ ('tiles') }, { color: [122, 82, 54], pattern: /** @type {const} */ ('wood') }, { color: [122, 134, 140], pattern: /** @type {const} */ ('tiles') },
    { color: [150, 104, 68], pattern: /** @type {const} */ ('wood') }, { color: [226, 216, 196], pattern: /** @type {const} */ ('tiles') }, { color: [104, 124, 112], pattern: /** @type {const} */ ('tiles') },
  ],
  floorGap: 75,
  spots: [
    { wall: 'back', share: 0.18 }, { wall: 'back', share: 0.5 }, { wall: 'back', share: 0.82 }, { wall: 'left', share: 0.3 }, { wall: 'right', share: 0.3 },
    { wall: 'left', share: 0.72 }, { wall: 'right', share: 0.72 }, { wall: 'front', share: 0.2 }, { wall: 'front', share: 0.8 },
  ],
  filled: 0.5,
  hangings: 0.6, // chance that a room has a cloth on its wall
  woods: [[156, 108, 66], [128, 84, 52], [176, 132, 84]],
  jars: [[186, 104, 66], [214, 178, 128], [92, 116, 136], [150, 72, 52]],
  cloths: [[168, 54, 48], [58, 92, 142], [196, 140, 58], [92, 118, 76], [134, 74, 110]],
  linen: [228, 214, 184], stone: [196, 182, 158], water: [96, 148, 166], clay: [176, 116, 78], ember: [255, 132, 52], pot: [70, 62, 60],
  leaf: [88, 128, 62], blossoms: [[222, 84, 92], [238, 190, 76], [176, 128, 206], [238, 232, 224]], pollen: [240, 206, 96],
  lamp: [255, 206, 122],
  // Lamps are off by day. power: how bright they make a room. fade: how quickly that gets less with distance. most: lamps that can shine at the same time, the nearest first.
  light: { power: 1.5, fade: 0.07, most: 32 },
  // Shadows of furniture and people, away from the lamp. most: things in one room that throw one. day: brightness that is left in one by day, when light comes from everywhere.
  // night: share of the lamp's light that still gets there. block: they are drawn in squares of this size, in metres.
  shadow: { most: 32, day: 0.56, night: 0.22, block: 0.0625 },
};

// Day and night. The sun rises in the east at 6 and sets in the west at 18; the moon stands opposite it.
// Each time of day has its own light. sunHeight: from -1 to 1, how high the sun stands when that light is at its fullest; it fades in between.
// The day itself uses LIGHT, SKY and FOG. Nights are blue, never black.
export const DAY = {
  minutes: 24, // that a whole day and night take
  start: 9, // o'clock when the game begins
  south: 0.45, // how far the sun leans to the south
  full: 0.32, // sunHeight from where it is simply day
  dusk: { sunHeight: 0.04, sky: [158, 140, 152], haze: [212, 138, 92], sun: [255, 178, 112], sunStrength: 2.1, around: [255, 214, 190], aroundStrength: 1.15 },
  night: { sunHeight: -0.18, sky: [24, 36, 70], haze: [42, 52, 84], sun: [160, 186, 236], sunStrength: 1.1, around: [128, 152, 208], aroundStrength: 1.05 },
  lowestShadow: 0.24, // shadows are never longer than with the light at this height
  stars: 0.004, // share of the sky's squares with one
};

// Shimmering air over hot land, far away. strongest: game pixels that the picture is moved. from, full: metres.
export const HEAT = { strongest: 1.5, from: 60, full: 900, inWater: 0.2 };

export const LIGHT = {
  sun: { color: [255, 241, 214], strength: 2.9, direction: [-0.7, 0.85, 0.3] }, // direction: only for the shade painted on dunes; the real one follows DAY
  // Light from all around: from the sky, and thrown back by the bright ground.
  sky: { color: [228, 244, 255], ground: [240, 220, 192], strength: 1.5 },
};

// The second player mode (P). Metres, seconds and degrees.
export const PHYSICS = {
  gravity: 20, // twice the real one, or jumps feel floaty
  jumpRest: 0.1, // seconds on the ground before the next jump, also while the key is held
  jumpSpeed: 7, // reaches about 1.2 m and lands after 0.7 s
  steepestWalk: 45, // polygons steeper than this cannot be climbed, and the player slides down them
  slideFriction: 0.35,
  fastestSlide: 30,
  fastestFall: 90,
  grip: 12, // how quickly the player gets up to speed on the ground, and in the air
  airControl: 3,
  stepDown: 0.6, // a drop bigger than this is a fall
  step: 1 / 60,
  body: 0.28, // metres around the player that trunks and walls stay out of
  tall: 1.95, // metres; what hangs higher is over the player's head
  stepUp: 0.2, // metres; what is lower is simply stepped on
  swimAt: 1.25, // metres of water in which the player starts to float
  wading: 0.5, // share of the speed that is left in water that deep
};

// Sounds. Loudness of each from 0 to 1; sounds.js makes them.
export const SOUNDS = {
  volume: 0.9, wind: 0.2, leaves: 0.2, river: 0.55, sand: 0.22, steps: 0.24,
  loop: 9, // seconds until a sound starts over, about. Each has its own length, so they never repeat together
  versions: 3, // of every footstep. Each one played also gets its own pitch, brightness and loudness, which costs nothing
  pitch: 0.13, // how much higher or lower a footstep can sound, as a share
  // As rough as sound chips of the time: fewer samples per second, and each rounded to so many bits.
  rate: 11025,
  bits: 7,
  stride: [0.875, 1.8], // metres per step, walking and running: the same as in the animations
};

// How the player looks. characterMaker.js explains each attribute, and lists the colours.
/** @type {import('./characterMaker.js').Look} */
export const PLAYER_LOOK = {
  gender: 'male', build: 0, height: 1.9, skin: 2, hair: 'wig', hairColor: 0,
  clothes: 'shirt', clothColor: 0, accent: 0, collar: false, bracelets: true, beard: false,
};

// Third person (C, in the second player mode). Metres.
export const PLAYER_VIEW = {
  distance: 5, // from the player to the camera behind them
  rise: 0.6,
  clearance: 0.4, // the camera stays this far above the ground
  keepAround: 64, // land this close to the player is always drawn, also where the camera does not look yet
};

// The line of text for what the player can do. top: pixels from the top of the 240. opacity: a little see-through.
export const PROMPT = { top: 176, opacity: 0.72, door: 'Press [E] to interact' };

// The sun: the same cube as the rocks, but huge, far away and glowing. It stands where LIGHT.sun says.
// radius: degrees, bigger than the real one. sides: brightness of its three sides. spin: turns per second. Colours are 0-255.
export const SUN = { radius: 2.1, distance: 5600, sides: [1, 0.93, 0.85], spin: 0.01, color: [255, 246, 206], glowColor: [255, 206, 128], glow: 0.26 };

// Ray-traced shadows of people and plants.
export const SHADOWS = {
  most: 48, // shapes that can cast one at the same time
  groups: 4, // of shapes that stand together, such as one person or some trees. Pixels outside a group's area skip it
  reach: 130, // metres from the camera
  plants: 64, // that can cast one at the same time, the nearest first. Their rays are tested against the plants' own triangles
  leaves: 0.45, // size of the leaves in a shadow: below 1 is bigger than the real ones, so they still show in the squares
  block: 0.0625, // they are drawn in squares of this size
  light: 0.66, // how bright the ground in a shadow still is
  blocks: 20, // houses that can cast one at the same time, the nearest first
};

// Flowing water. Ripples drift along the river, in a few pictures per second.
export const WATER = {
  speed: 1.6, // metres per second
  frames: 8,
  block: 0.25, // metres; the smallest squares it is drawn in. They grow with distance
  blockPixels: [8, 3], // squares are at least this many game pixels wide and high
  shades: 5, // steps of steepness: fewer look more like pixel art
  ripples: [{ size: 4, height: 0.75 }, { size: 2, height: 0.4 }], // metres wide, and how steep
  tint: { color: [92, 150, 190], share: 0.8 }, // the mirrored sky is tinted with this, or the brown haze makes ripples look like mud
  clear: [0.4, 0.88], // how much of the bed the water hides, seen from above and at a low angle
  deep: { color: [38, 84, 96], fade: 0.3 }, // what the bed turns into with every metre of depth
  damp: [0.62, 0.57, 0.5], // how much darker wet ground is: red, green and blue
  reflection: 0.4, // share of the light that is mirrored at a low angle
};

// The edge of the water: it washes a little way up the shore and draws back, all the time. See waterline.js; use it for every new kind of water.
export const WATERLINE = {
  height: 0.16, // metres it climbs at most. On a gentle bank that is a few metres of ground
  speed: 0.75, // how quickly the waves come and go
  waves: [[211, 97], [-83, 173], [59, -241]], // how often each one fits into a chunk, east and south. Whole numbers only
  block: 0.25, // metres; it is drawn in squares of this size, like the water
  frames: 8, // pictures per second
  color: [86, 132, 148],
  cover: 0.42, // how much of the ground the thin water hides
  foam: 0.2, // share of the height that is foam
  foamColor: [206, 220, 218],
  foamCover: 0.45,
};

// Bits that fly up around the player, all of them the shared cube. Metres and seconds.
// from, full: speed at which they start, and are at their most. every: metres between two bursts of `count` bits. ahead: how far in front of the player they start, so that they can be seen.
// up, out: speed. carried: share of the player's speed they take along. fall: gravity. drag: how quickly the air stops them. grow: how much bigger they get. sinks: gone once back in the water.
const bits = { spread: 0.25, sinks: false };
export const PARTICLES = {
  most: 420, // at the same time
  splash: { ...bits, from: 0.4, full: 3, every: 0.42, count: 16, ahead: 0.35, size: [0.018, 0.05], up: [1.2, 3.1], out: 1.1, carried: 0.55, fall: 9.8, drag: 0, grow: 0, seconds: [0.5, 0.8], colors: [[186, 214, 224], [130, 172, 190], [224, 236, 238]], sinks: true },
  dust: { ...bits, from: 4.5, full: 7.5, every: 0.45, count: 22, ahead: 0.1, size: [0.012, 0.035], up: [0.4, 1.7], out: 1.1, carried: 0.3, fall: 0.3, drag: 2.4, grow: 1.6, seconds: [0.5, 1.3], colors: [[226, 200, 154], [210, 180, 132], [236, 214, 174]] },
};

// Old TV look (V), drawn in game pixels. scanline: how dark every second row of game pixels is. 0 = not at all, 1 = black.
// vignette: how dark the corners get. from, to: where that starts and is complete; 0 = the middle of the picture, 1 = the middle of a side.
export const CRT = { scanline: 0.13, vignette: { dark: 0.3, from: 0.6, to: 1.5 } };

export const VIEW = {
  fov: 62,
  near: 0.5,
  close: 0.08, // instead of near, right beside a wall: or the camera would look through it. Not used everywhere, because distant things flicker with it
  far: 6000, // must stay below chunk size x loadRadius minus swapMargin, or the edge shows
};

// Haze. Colours are 0-255. Every region can have its own: inside its radius the haze has that colour, and over the next
// `blend` metres it turns back into the base colour. near: metres where haze starts. It always ends at VIEW.far.
// Example region: { name: 'delta', x: 0, z: -90000, radius: 20000, blend: 8000, color: [150, 170, 160], near: 1500 }
// A long region can have a path instead of one place: points of [x, z, radius], and the haze fills everything along the line.
/** @typedef {{ name: string, x?: number, z?: number, radius?: number, path?: number[][], blend: number, color: number[], near: number }} FogRegion */
export const FOG = {
  steps: 5, // haze gets thicker in this many clear steps, as in old games
  skySteps: 7, // the same for the sky, from the horizon up
  base: { color: [186, 150, 110], near: 1600 },
  /** @type {FogRegion[]} */
  regions: [
    // Moist air over the green valley. The points follow its middle, from the survey.
    { name: 'floodplain', blend: 1400, color: [142, 178, 204], near: 1600, path: [
      [-5200, -18000, 5000], [-4300, -12600, 5300], [-1770, -8000, 5400], [915, -3400, 3600], [1700, 1250, 3900], [1500, 5900, 3900],
      [1750, 10500, 4400], [1450, 15100, 4200], [2250, 19700, 4800], [1800, 26500, 4700],
    ] },
  ],
};
// The sky is haze at the horizon and turns into its own colour at this height: 0 = the horizon, 1 = straight up.
export const SKY = { color: [169, 202, 216], clearFrom: 0.3 };
