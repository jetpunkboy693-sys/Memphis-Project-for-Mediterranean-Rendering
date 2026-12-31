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
  curveStep: 96, // length of the straight pieces a curve is cut into
  fieldSpacing: 32, // grid used to spread the ground between curves
  fieldBlock: 2048, // spacing of the solved blocks
  baseDistance: 6000, // ground returns to open land about this far from any curve
  maxRoughHeight: 140, // bump height in metres at roughness = 1
  roughScale: 1280, // width of the largest bumps
  roughOctaves: 4,
  // Patches of lighter and darker ground, so flat land is not one single colour.
  patches: [{ scale: 840, amount: 0.05 }, { scale: 140, amount: 0.04 }],
  // Ground used far from every curve.
  base: { height: 180, color: [214, 184, 136], roughness: 0.2, dunes: 0.8 },
};

// How a curve and the land beside it run. The order is the number stored in terrain files: only ever add to the end.
// straight: lines run straight from point to point. stepHeight: the land is cut into steps this high.
// flatness: 0 = the steps don't show, 1 = perfectly flat treads.
/** @type {{ name: string, straight?: boolean, stepHeight?: number, flatness?: number }[]} */
export const PROFILES = [
  { name: 'smooth' },
  { name: 'straight', straight: true },
  { name: 'stepped', stepHeight: 16, flatness: 0.95 },
  { name: 'cliffs', stepHeight: 64, flatness: 0.8 },
];
export const STEP_RISER = 0.3; // how much of a step's width its steep part takes

// Rockiness: sharp crags, and bare rock where the ground is steep.
export const ROCK = {
  maxHeight: 28, // metres, at rockiness = 1
  scale: 220, // width of the largest crags
  color: [188, 148, 108],
  bareFrom: 0.03, // steepness where rock starts to show: 0 = level, 1 = a wall
  bareTo: 0.16,
};

// Dunes: soft hills of sand, laid over the land once everything else about it is done.
// Nothing about them is stored: where each hill lies, and its size and shape, follow from the seed. Another seed gives other dunes.
export const DUNE_SEED = 7;
export const DUNES = {
  // One hill per square of `spacing` metres, up to `height` metres high at dunes = 1. Small ones lie on and between the big ones.
  hills: [{ spacing: 420, height: 46 }, { spacing: 190, height: 9 }],
  sink: 0.3, // share of the height that lies below the old ground, so the land as a whole stays level
  chance: 0.6, // share of the squares that have a hill
  fieldScale: 2100, // size of the areas with dunes, which have open ground between them
  fieldShare: 0.1, // how rare those areas are: -1 = dunes everywhere, 1 = nowhere
  highest: [250, 330], // height of the land, in metres, from where dunes get lower and where there are none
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

// Rocks: cubes of all sizes, spread evenly over all land, also between the grass, near the camera only. Colours are 0-255.
export const ROCKS = {
  radius: 34, // metres; further off they are smaller than a pixel
  density: 0.22, // per square metre
  size: [0.03, 0.17], // half the width of the smallest and the biggest, in metres
  grey: [126, 138, 126], // each one lies between these two. A little greenish, or they look pink next to the grass
  brown: [138, 130, 90],
  most: 2400,
};

export const WIND = { direction: [0.8, 0.6], sway: 0.16 }; // sway: metres that a tip of grass moves

// Plants. room: metres around one that other plants stay out of. simpleFrom: distance at which a plant of few triangles takes over.
// hiddenFrom: distance at which it is only a pixel or two, and no longer drawn. Colours are 0-255.
export const PLANTS = {
  sway: 0.55, // metres that the tips move in a gust, and how much they tremble by themselves
  tremble: 0.06,
  ribs: 5, // per metre of leaf
  scales: 3.2, // rows per metre of palm trunk
  palm: { room: 2.6, simpleFrom: 90, hiddenFrom: 1300, colors: { trunk: [168, 134, 98], leaf: [122, 150, 78], date: [176, 104, 52] } },
  tamarisk: { room: 2.4, simpleFrom: 60, hiddenFrom: 600, height: 3.6, spread: 2, stems: 4, sprays: 84, thickness: 0.17, colors: { stem: [122, 94, 72], leaf: [134, 152, 106], bloom: [190, 152, 140] } },
  bush: { room: 0.9, simpleFrom: 40, hiddenFrom: 260, height: 1.1, spread: 0.85, stems: 2, sprays: 30, thickness: 0.085, colors: { stem: [122, 94, 72], leaf: [116, 138, 78], bloom: [138, 154, 90] } },
};

// Where plants stand, in world metres. The seed decides the place of each one.
/** @typedef {{ name: string, x: number, z: number, radius: number, seed: number, palms: number, tamarisks: number, bushes: number }} Grove */
/** @type {Grove[]} */
export const GROVES = [
  { name: 'Nile bank', x: 1990, z: 2150, radius: 48, seed: 11, palms: 16, tamarisks: 11, bushes: 34 },
];

// Strata: rock layers, bottom to top, then repeating. Hard layers (hardness near 1) stand as small cliffs.
// shade makes a layer lighter or darker. Their colours are drawn by the graphics card, so they stay sharp on wide triangles.
export const STRATA = {
  layers: [
    { thickness: 14, hardness: 0.2, shade: 0.92 },
    { thickness: 10, hardness: 0.8, shade: 1.08 },
    { thickness: 8, hardness: 0.1, shade: 0.82 },
    { thickness: 18, hardness: 0.75, shade: 1.05 },
    { thickness: 12, hardness: 0.15, shade: 0.94 },
    { thickness: 6, hardness: 0.7, shade: 1.12 },
    { thickness: 12, hardness: 0.25, shade: 0.87 },
  ],
  drift: 24, // metres the layers rise and sink across the land
  driftScale: 3000,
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

// Places to look at, in world metres. (0, 0) is Memphis, x is east and z is south. The game starts at the first one.
/** @typedef {{ name: string, x: number, z: number, y: number, yaw: number, pitch: number }} Place */
/** @type {Place[]} */
export const PLACES = [
  { name: 'Saqqara, from the fields', x: -4600, z: -4000, y: 95, yaw: 1.1, pitch: -0.06 },
  { name: 'Saqqara plateau', x: -5300, z: -5200, y: 240, yaw: 1.06, pitch: -0.2 },
  { name: 'Memphis', x: 500, z: 400, y: 220, yaw: 1.1, pitch: -0.3 },
  { name: 'Nile', x: 1500, z: 2200, y: 150, yaw: -0.2, pitch: -0.3 },
  { name: 'Palm grove', x: 2062, z: 2236, y: 48, yaw: 0.72, pitch: 0 },
  { name: 'Western branch of the Nile', x: -1400, z: -2000, y: 110, yaw: 0.2, pitch: -0.25 },
  { name: 'Giza plateau', x: -21200, z: -29300, y: 330, yaw: 1.17, pitch: -0.2 },
  { name: 'Tallest mountain', x: 11700, z: -18700, y: 620, yaw: -0.84, pitch: -0.12 },
  { name: 'Muqattam cliffs', x: 11800, z: -17000, y: 640, yaw: -0.8, pitch: -0.12 },
  { name: 'Dunes', x: -21500, z: 4600, y: 330, yaw: 0.6, pitch: -0.16 },
  { name: 'Western desert', x: -21300, z: -4500, y: 460, yaw: 0.9, pitch: -0.18 },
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

export const LIGHT = {
  sun: { color: 0xfff1d6, strength: 2.9, direction: [-0.7, 0.85, 0.3] },
  // Light from all around: from the sky, and thrown back by the bright ground.
  sky: { color: 0xe4f4ff, ground: 0xf0dcc0, strength: 1.5 },
};

// The second player mode (P). Metres, seconds and degrees.
export const PHYSICS = {
  gravity: 20, // twice the real one, or jumps feel floaty
  jumpSpeed: 7, // reaches about 1.2 m and lands after 0.7 s
  steepestWalk: 45, // polygons steeper than this cannot be climbed, and the player slides down them
  slideFriction: 0.35,
  fastestSlide: 30,
  fastestFall: 90,
  grip: 12, // how quickly the player gets up to speed on the ground, and in the air
  airControl: 3,
  stepDown: 0.6, // a drop bigger than this is a fall
  step: 1 / 60,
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

// The sun: the same cube as the rocks, but huge, far away and glowing. It stands where LIGHT.sun says.
// radius: degrees, bigger than the real one. sides: brightness of its three sides. spin: turns per second. Colours are 0-255.
export const SUN = { radius: 2.1, distance: 5600, sides: [1, 0.93, 0.85], spin: 0.01, color: [255, 246, 206], glowColor: [255, 206, 128], glow: 0.26 };

// Ray-traced shadows of people and plants.
export const SHADOWS = {
  most: 48, // shapes that can cast one at the same time
  groups: 4, // of shapes that stand together, such as one person or a grove. Pixels outside a group's area skip it
  reach: 130, // metres from the camera
  block: 0.125, // they are drawn in squares of this size
  light: 0.66, // how bright the ground in a shadow still is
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
  reflection: 0.4, // share of the light that is mirrored at a low angle
};

// Old TV look (V): a dark line under every row of game pixels. 0 = none, 1 = black. soften: how dark the row next to it gets, as a share of that.
export const SCANLINES = { dark: 0.42, soften: 0.3 };

export const VIEW = {
  fov: 62,
  near: 0.5,
  far: 6000, // must stay below chunk size x loadRadius minus swapMargin, or the edge shows
};

// Haze. Colours are 0-255. Every region can have its own: inside its radius the haze has that colour, and over the next
// `blend` metres it turns back into the base colour. near: metres where haze starts. It always ends at VIEW.far.
// Example region: { name: 'delta', x: 0, z: -90000, radius: 20000, blend: 8000, color: [150, 170, 160], near: 1500 }
/** @typedef {{ name: string, x: number, z: number, radius: number, blend: number, color: number[], near: number }} FogRegion */
export const FOG = {
  base: { color: [186, 150, 110], near: 1600 },
  /** @type {FogRegion[]} */
  regions: [],
};
// The sky is haze at the horizon and turns into its own colour at this height: 0 = the horizon, 1 = straight up.
export const SKY = { color: [169, 202, 216], clearFrom: 0.3 };
