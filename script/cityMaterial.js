// City material: how the graphics card draws everything in a city. No pictures anywhere: bricks, painted bands, woven cloth and bread are all worked out per pixel,
// from the place on the block and a few sums. Every pattern fades once it gets smaller than a pixel of the screen, which stops shimmering.
import * as THREE from 'three';
import { PATTERN, PROFILES } from './blocks.js';
import { CITY, HOUSE, INTERIOR, LIGHT, STONE, TOWER, YARD } from './config.js';
import { casterUniforms, LAMP_CODE, ROOM_SHADOW_CODE } from './light.js';
import { BLOTS_FRAGMENT, makeSolid, SHADOW_FRAGMENT, toGlsl, windTime } from './renderer.js';
import { PAVING } from './roads.js';
import { CUBE_CODE } from './shapes.js';
import { FIRST_GLYPH, GLYPH_COUNT, LOGO, logoPicture } from './logos.js';
import { INKS, signText } from './signs.js';
import { toLinear } from './shorthands.js';

const colorOf = (/** @type {number[]} */ color) => `vec3(${toLinear(color).map(toGlsl)})`;

/** Doors that are not shut: x, y and z of each in the city's own metres, and how far it stands open, 0-1. */
export const openDoors = { value: Array.from({ length: CITY.doors.most }, () => new THREE.Vector4()) };

/** The picture that the screen of the theatre shows; see theatre.js. */
export const movieScreen = { value: /** @type {THREE.Texture} */ (new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)) };
movieScreen.value.needsUpdate = true;

// ============================================================================
// PATTERNS
// ============================================================================

/** Patterns that blocks and streets share. spot: metres along a surface. blur: how many metres of it one pixel of the screen covers. */
const SHARED_PATTERNS = `float speck(vec2 spot, uint kind) { return float(scramble(uvec2(ivec2(floor(spot))), kind) & 255u) / 255.0; }
// Shows a pattern from nearby and leaves it out from far away.
float fadeOut(float blur, float size) { return 1.0 - smoothstep(size * 0.35, size * 1.1, blur); }
// Everything has at least a little grain.
vec3 addGrain(vec3 color, vec2 spot, float blur) {
  float grain = speck(spot * 24.0, 520u);
  return color * mix(1.0, grain > 0.86 ? 1.07 : grain < 0.16 ? 0.91 : 1.0, fadeOut(blur, 0.05));
}
vec3 addAsphalt(vec3 color, vec2 spot, float blur) {
  float grain = speck(spot * 12.0, 501u);
  color *= mix(1.0, grain > 0.9 ? 1.5 : grain < 0.16 ? 0.74 : 1.0, fadeOut(blur, 0.14));
  return color * mix(1.0, speck(spot * 1.5, 502u) > 0.86 ? 1.16 : 1.0, fadeOut(blur, 1.1));
}
// Stone slabs with joints, and some chipped corners, as in cairostreets.png.
vec3 addSlabs(vec3 color, vec2 spot, float blur, float size) {
  vec2 slab = spot / size;
  slab.x += mod(floor(slab.y), 2.0) * 0.5;
  vec2 edge = abs(fract(slab) - 0.5);
  float own = speck(slab, 504u);
  float joint = max(edge.x, edge.y) > 0.46 ? 0.77 : 1.0;
  if (own > 0.7 && edge.x + edge.y > 0.82) joint = 0.85;
  return color * mix(0.95, joint, fadeOut(blur, size * 0.28)) * (0.96 + 0.08 * own);
}
// Grass and earth: square tufts of a few sizes.
vec3 addTufts(vec3 color, vec2 spot, float blur, float power) {
  float small = speck(spot * 9.0, 511u);
  float big = speck(spot * 2.2, 512u);
  color *= mix(1.0, small > 0.8 ? 1.0 + power : small < 0.24 ? 1.0 - power : 1.0, fadeOut(blur, 0.13));
  return color * mix(1.0, big > 0.78 ? 1.0 + power * 0.6 : big < 0.2 ? 1.0 - power * 0.6 : 1.0, fadeOut(blur, 0.6));
}`;

const BLOCK_PATTERNS = `${SHARED_PATTERNS}
varying vec3 vInside;
flat varying vec3 vHalf;
flat varying vec3 vTint;
flat varying vec2 vPattern;
flat varying float vFront;
uniform float windTime;
uniform sampler2D signText;
uniform sampler2D logoPicture;
uniform sampler2D movie;
const vec3 INKS[${Object.keys(INKS).length}] = vec3[](${Object.values(INKS).map(colorOf)});
// The dot of a sign's text at a spot: 1 = a letter, 0 = the board, and how clearly it still shows. Read from the front, whichever way the board looks.
vec2 readSign(vec2 spot, vec2 size, float blur) {
  float wide = floor(fract(vPattern.y) * 512.0 + 0.5);
  float dot1 = min(size.y * 2.0 / 11.0, size.x * 2.0 / (wide + 5.0));
  ivec2 at = ivec2(floor(vec2(spot.x / dot1 + wide * 0.5, 3.5 - spot.y / dot1)));
  bool isIn = at.x >= 0 && at.x < int(wide) && at.y >= 0 && at.y < 8;
  int line = int(mod(floor(vPattern.y), 256.0));
  return vec2(isIn && texelFetch(signText, ivec2(at.x, line * 8 + at.y), 0).r > 0.5 ? 1.0 : 0.0, fadeOut(blur, dot1 * 3.0));
}
// The window of an office tower at a spot. xy: which one, counted from the middle. z: 1 = glass, 0 = the frame around it. extra: 0 = single windows, 1 = upright strips, 2 = bands around the building.
vec3 readFacade(vec2 spot) {
  vec2 cell = spot / vec2(${toGlsl(TOWER.window[0])}, ${toGlsl(TOWER.window[1])});
  vec2 inside = abs(fract(cell) - 0.5);
  float glass = vPattern.y < 0.5 ? float(inside.x < 0.34 && inside.y < 0.3) : vPattern.y < 1.5 ? float(inside.x < 0.3 && inside.y < 0.44) : float(inside.x < 0.47 && inside.y < 0.27);
  return vec3(floor(cell), glass);
}
bool isLitOffice(vec2 cell) { return speck(cell + vec2(vHalf.x * 7.0, vHalf.z * 3.0), 530u) < ${toGlsl(TOWER.lit)}; }
// The picture of an arcade machine that nobody plays: blocks that march, and a ball.
vec3 drawScreen(vec2 up) {
  float game = floor(vPattern.y);
  ivec2 at = ivec2(floor((up * 0.5 + 0.5) * vec2(20.0, 15.0)));
  float time = floor(windTime * 4.0);
  vec3 color = vec3(0.01, 0.015, 0.04);
  if (game < 0.5) { // two bats and a ball
    vec2 ball = abs(mod(vec2(time * 1.3, time * 0.9), vec2(34.0, 26.0)) - vec2(17.0, 13.0)) + vec2(1.0);
    if (at == ivec2(ball) || (at.x == 1 && abs(at.y - int(ball.y)) < 3) || (at.x == 18 && abs(at.y - 7) < 3)) color = vec3(1.0, 0.85, 0.3);
  } else if (game < 1.5) { // beetles
    ivec2 own = at - ivec2(int(mod(time, 6.0)), 0);
    if (at.y > 6 && at.y < 13 && own.x > 0 && own.x < 14 && own.x % 3 != 0 && at.y % 2 == 0) color = vec3(0.2, 1.0, 0.5);
    if (at.y == 1 && abs(at.x - int(mod(time * 0.7, 18.0))) < 2) color = vec3(1.0, 0.4, 0.3);
  } else { // a crocodile that grows
    float way = mod(time, 40.0) - float(at.x);
    if (at.y == 4 + int(mod(float(at.x), 8.0) / 4.0) * 4 && way > 0.0 && way < 9.0) color = vec3(0.4, 1.0, 0.3);
    if (at == ivec2(15, 11)) color = vec3(1.0, 0.3, 0.5);
  }
  return color * (fract(up.y * 15.0) < 0.3 ? 0.55 : 1.0);
}
const vec3 GOLD = ${colorOf(HOUSE.gold)};
const vec3 LINEN = ${colorOf(INTERIOR.linen)};
vec3 addPattern(vec3 color) {
  int pattern = int(vPattern.x + 0.5);
  bool isFlat = vFacing.y > 0.6;
  bool facesEast = vFacing.x > vFacing.z;
  vec2 spot = isFlat ? vPlace.xz : facesEast ? vPlace.zy : vPlace.xy;
  float blur = max(fwidth(spot.x), fwidth(spot.y));
  if (pattern == ${PATTERN.glow} || pattern == ${PATTERN.glass} || pattern == ${PATTERN.signal}) return color;
  if (pattern == ${PATTERN.sign}) {
    vec2 size = facesEast ? vHalf.zy : vHalf.xy;
    vec2 at = facesEast ? vec2(-vFront * vInside.z, vInside.y) : vec2(vFront * vInside.x, vInside.y);
    vec3 ink = INKS[int(vPattern.y / 256.0)];
    if (isFlat || min(vHalf.x, vHalf.z) == (facesEast ? vHalf.z : vHalf.x)) return color * 0.8; // its thin edges
    vec2 found = readSign(at, size, blur);
    vec2 edge = size - abs(at);
    if (min(edge.x, edge.y) < min(0.05, size.y * 0.12)) return mix(color, ink, 0.55);
    return mix(mix(color, ink, 0.3), mix(color, ink, found.x), found.y);
  }
  if (pattern == ${PATTERN.logo}) {
    // A picture on the front. Where it has none, the block itself shows.
    vec2 size = facesEast ? vHalf.zy : vHalf.xy;
    if (isFlat || min(vHalf.x, vHalf.z) == (facesEast ? vHalf.z : vHalf.x)) return color * 0.8;
    vec2 at = (facesEast ? vec2(-vFront * vInside.z, vInside.y) : vec2(vFront * vInside.x, vInside.y)) / min(size.x, size.y) * 0.5 + 0.5;
    if (min(at.x, at.y) < 0.0 || max(at.x, at.y) >= 1.0) return color;
    ivec2 dot1 = ivec2(at.x * ${toGlsl(LOGO)}, (1.0 - at.y) * ${toGlsl(LOGO)});
    vec4 found = texelFetch(logoPicture, ivec2(dot1.x, int(vPattern.y + 0.5) * ${LOGO} + min(dot1.y, ${LOGO - 1})), 0);
    return mix(color, pow(found.rgb, vec3(2.2)), found.a);
  }
  if (pattern == ${PATTERN.stripes}) {
    // Level stripes, as on headcloths and collars: gold and blue, or two shades of one colour. extra: how high one is.
    bool isSecond = fract(vInside.y / (vPattern.y * 2.0)) < 0.5;
    vec3 second = color.r > color.b * 4.0 && color.g > 0.3 ? vec3(0.012, 0.04, 0.2) : color * 0.45;
    return mix(mix(color, second, 0.5), isSecond ? second : color, fadeOut(blur, vPattern.y * 1.6));
  }
  if (pattern == ${PATTERN.glyphs}) {
    // Rows of hieroglyphs. extra: metres that one takes; 10 more = painted in blue, red and gold instead of carved.
    if (isFlat) return addGrain(color, spot, blur);
    bool isPainted = vPattern.y > 9.5;
    float size = isPainted ? vPattern.y - 10.0 : vPattern.y;
    vec2 at = facesEast ? vec2(-vFront * vInside.z, vInside.y) : vec2(vFront * vInside.x, vInside.y);
    vec2 cell = vec2(at.x / size, (at.y + vHalf.y) / size);
    vec2 number = floor(cell);
    vec2 inside = fract(cell);
    float shows = fadeOut(blur, size * 0.16);
    vec3 far = color * (isPainted ? 0.9 : 0.93);
    if (inside.y < 0.045) return mix(far, isPainted ? GOLD * 0.9 : color * 0.72, shows); // a line between two rows
    int glyph = ${FIRST_GLYPH} + int(speck(number + vec2(vHalf.x * 3.0, vHalf.z * 5.0), 540u) * ${toGlsl(GLYPH_COUNT - 0.01)});
    ivec2 dot1 = ivec2(clamp((inside - vec2(0.08, 0.1)) / 0.86, 0.0, 0.999) * ${toGlsl(LOGO)});
    float cut = texelFetch(logoPicture, ivec2(dot1.x, glyph * ${LOGO} + ${LOGO - 1} - dot1.y), 0).a;
    float above = texelFetch(logoPicture, ivec2(max(dot1.x - 1, 0), glyph * ${LOGO} + max(${LOGO - 2} - dot1.y, 0)), 0).a;
    float tone = speck(number, 541u);
    vec3 paint = tone < 0.45 ? vec3(0.03, 0.09, 0.3) : tone < 0.72 ? vec3(0.34, 0.05, 0.03) : GOLD * 0.7;
    // A carved sign is dark below its upper edge, and light where the sun meets its lower one.
    vec3 carved = cut > 0.5 ? color * (above > 0.5 ? 0.74 : 0.52) : color * (above > 0.5 ? 1.1 : 1.0);
    return addGrain(mix(far, isPainted ? mix(color, paint, cut) : carved, shows), spot, blur);
  }
  if (pattern == ${PATTERN.courses}) {
    // Layers of big stones, as on the pyramids. extra: height of one layer.
    float high = max(vPattern.y, 0.3);
    float row = floor(spot.y / high);
    vec2 stone = vec2(spot.x / (high * 1.7) + speck(vec2(row, 3.0), 532u) * 3.0, spot.y / high);
    float joint = fract(stone.x) < 0.06 || fract(stone.y) < 0.14 ? 0.72 : 0.94 + 0.12 * speck(stone, 533u);
    // Layers of different stone, and places where wind and sand have worked, show from far away too.
    float layer = 0.9 + 0.17 * speck(vec2(floor(spot.y / (high * 3.0)), 1.0), 534u);
    float worn = speck(vec2(spot.x / (high * 9.0) + speck(vec2(floor(spot.y / (high * 2.0)), 5.0), 537u), spot.y / (high * 2.0)), 538u);
    layer *= worn > 0.86 ? 0.88 : worn < 0.12 ? 1.07 : 1.0;
    return addGrain(color * mix(1.0, layer, fadeOut(blur, high * 5.0)) * mix(0.97, joint, fadeOut(blur, high * 0.5)), spot, blur);
  }
  if (pattern == ${PATTERN.facade}) {
    if (isFlat) return addGrain(addSlabs(color, spot, blur, 2.0), spot, blur);
    vec3 window = readFacade(spot);
    vec3 pane = ${colorOf(TOWER.glass)} * (0.7 + 0.5 * speck(window.xy, 531u));
    return mix(mix(color, ${colorOf(TOWER.glass)}, 0.45), window.z > 0.5 ? pane : color, fadeOut(blur, ${toGlsl(TOWER.window[0] * 0.5)}));
  }
  if (pattern == ${PATTERN.screen} || pattern == ${PATTERN.movie}) return color;
  if (pattern == ${PATTERN.ticker}) {
    // A band of light that prices run along. It reads a line of signs.js over and over.
    if (isFlat) return color;
    float high = vHalf.y * 2.0;
    float dot1 = high / 11.0;
    float wide = floor(fract(vPattern.y) * 512.0 + 0.5) + 6.0;
    float along = (facesEast ? -vFront * vPlace.z : vFront * vPlace.x) / dot1 + floor(windTime * 9.0);
    ivec2 at = ivec2(int(mod(floor(along), wide)), int(floor(4.0 - vInside.y / dot1)));
    bool isOn = at.x < 256 && at.y >= 0 && at.y < 8 && texelFetch(signText, ivec2(min(at.x, 255), int(mod(floor(vPattern.y), 256.0)) * 8 + at.y), 0).r > 0.5;
    return mix(color + INKS[int(vPattern.y / 256.0)] * 0.3, isOn ? INKS[int(vPattern.y / 256.0)] : color, fadeOut(blur, dot1 * 3.0));
  }
  if (pattern == ${PATTERN.marble}) {
    // Polished limestone: big slabs, with a few pale veins.
    vec2 slab = vec2(spot.x / 1.6 + mod(floor(spot.y / 0.8), 2.0) * 0.5, spot.y / 0.8);
    float joint = fract(slab.x) < 0.025 || fract(slab.y) < 0.045 ? 0.88 : 0.98 + 0.05 * speck(slab, 535u);
    float vein = speck(vec2(floor(spot.x * 8.0) + floor(spot.y * 5.0), floor(spot.y * 2.0)), 536u);
    return color * mix(1.0, joint, fadeOut(blur, 0.35)) * mix(1.0, vein > 0.94 ? 1.06 : 1.0, fadeOut(blur, 0.2));
  }
  if (pattern == ${PATTERN.net}) return color;
  if (pattern == ${PATTERN.scales}) {
    vec2 scale = spot / vec2(0.07, 0.05);
    scale.x += mod(floor(scale.y), 2.0) * 0.5;
    return color * mix(1.0, fract(scale.x) < 0.2 || fract(scale.y) < 0.25 ? 0.78 : 1.1, fadeOut(blur, 0.04));
  }
  if (pattern == ${PATTERN.wall}) {
    // Mud bricks that show faintly through the plaster, in some places a bit more.
    if (isFlat) return addGrain(color, spot, blur);
    float row = floor(spot.y / 0.16);
    vec2 brick = vec2(spot.x / 0.4 + mod(row, 2.0) * 0.5, spot.y / 0.16);
    float bare = speck(spot / vec2(1.3, 0.8), 508u);
    float power = bare > 0.72 ? 1.0 : bare > 0.4 ? 0.55 : 0.3;
    float joint = fract(brick.x) < 0.09 || fract(brick.y) < 0.17 ? -0.085 : 0.05 * (speck(brick, 507u) - 0.5);
    return addGrain(color * (1.0 + joint * power * fadeOut(blur, 0.17)), spot, blur);
  }
  if (pattern == ${PATTERN.bricks}) {
    float row = floor(spot.y / 0.13);
    vec2 brick = vec2(spot.x / 0.32 + mod(row, 2.0) * 0.5, spot.y / 0.13);
    float joint = fract(brick.x) < 0.1 || fract(brick.y) < 0.18 ? 1.18 : 0.9 + 0.16 * speck(brick, 507u);
    return addGrain(color * mix(1.0, joint, fadeOut(blur, 0.15)), spot, blur);
  }
  if (pattern == ${PATTERN.bands}) {
    // Gold lines around a blue band with a row of golden diamonds.
    float up = vInside.y / vHalf.y;
    float edge = abs(up);
    vec3 flatColor = mix(color, GOLD, 0.45);
    if (isFlat) return GOLD;
    vec2 cell = vec2(abs(fract(spot.x / 0.42) - 0.5) * 2.0, edge / 0.5);
    float pixel = floor((cell.x + cell.y) * 5.0) / 5.0;
    vec3 shown = edge > 0.8 || (edge > 0.52 && edge < 0.64) ? GOLD : edge <= 0.52 && pixel < 0.8 ? (pixel < 0.35 ? LINEN : GOLD) : color;
    return addGrain(mix(flatColor, shown, fadeOut(blur, 0.24)), spot, blur);
  }
  if (pattern == ${PATTERN.tiles}) return addGrain(addSlabs(color, spot, blur, 0.5), spot, blur);
  if (pattern == ${PATTERN.paving}) return addGrain(addSlabs(color, spot, blur, 0.8), spot, blur);
  if (pattern == ${PATTERN.earth}) return addTufts(color, spot, blur, 0.07);
  if (pattern == ${PATTERN.lawn}) return addTufts(color, spot, blur, 0.16);
  if (pattern == ${PATTERN.leaves}) return addTufts(color, spot * 2.4, blur * 2.4, 0.26);
  if (pattern == ${PATTERN.cloth}) {
    // Broad stripes, from one short side to the other. 9 = none.
    float weave = mix(0.98, speck(spot * 20.0, 506u) > 0.7 ? 0.92 : 1.0, fadeOut(blur, 0.06));
    if (vPattern.y > 8.0) return color * weave;
    bool runsEast = vPattern.y > 1.5 ? false : vPattern.y > 0.5 || vHalf.x > vHalf.z;
    return (fract((runsEast ? vPlace.x : vPlace.z) / 0.5) < 0.5 ? color : LINEN) * weave;
  }
  if (pattern == ${PATTERN.laundry}) {
    float weave = mix(0.98, speck(spot * 20.0, 506u) > 0.7 ? 0.92 : 1.0, fadeOut(blur, 0.06));
    return color * weave * (fract(spot.y * 1.2 + 0.3) < 0.1 ? 0.86 : 1.0);
  }
  if (pattern == ${PATTERN.rug}) {
    // Borders, and diamonds in the middle.
    vec2 edge = isFlat ? vHalf.xz - abs(vInside.xz) : vHalf.xy - abs(vInside.xy);
    if (!isFlat && facesEast) edge = vHalf.zy - abs(vInside.zy);
    float rim = min(edge.x, edge.y);
    vec2 across = isFlat ? vInside.xz : facesEast ? vInside.zy : vInside.xy;
    vec2 cell = abs(fract(across / 0.44 + 0.5) - 0.5) * 2.0;
    float pixel = floor((cell.x + cell.y) * 5.0) / 5.0;
    vec3 shown = rim < 0.05 ? color * 0.72 : rim < 0.11 ? LINEN : rim < 0.16 ? GOLD * 0.85 : pixel < 0.35 ? LINEN : pixel < 0.75 ? color * 0.66 : color;
    return addGrain(mix(color * 0.95 + LINEN * 0.08, shown, fadeOut(blur, 0.2)), spot, blur);
  }
  if (pattern == ${PATTERN.door}) {
    // Boards, two sunken panels and a knob.
    bool isEast = vHalf.z > vHalf.x;
    vec2 size = vec2(isEast ? vHalf.z : vHalf.x, vHalf.y);
    vec2 up = vec2(isEast ? vInside.z : vInside.x, vInside.y) / size;
    float panel = max(abs(up.x) / 0.68, abs(abs(up.y + 0.04) - 0.46) / 0.36);
    float board = fract((up.x + 1.0) * size.x * 5.0) < 0.1 ? 0.86 : 1.0;
    vec2 knob = abs(vec2(abs(up.x) - 0.82, up.y + 0.06)) * size;
    if (vPattern.y * up.x <= 0.0 && max(knob.x, knob.y) < 0.045) return GOLD;
    if (abs(up.y) > 0.9 || abs(abs(up.y + 0.04) - 0.02) < 0.012) return GOLD * 0.8;
    return addGrain(color * (panel < 0.86 ? 0.84 * board : panel < 1.0 ? 0.66 : board), spot, blur);
  }
  if (pattern == ${PATTERN.wood}) {
    bool runsEast = vHalf.x > vHalf.z;
    float across = isFlat ? (runsEast ? vPlace.z : vPlace.x) : vHalf.y > max(vHalf.x, vHalf.z) ? spot.x : spot.y;
    float along = isFlat ? (runsEast ? vPlace.x : vPlace.z) : vHalf.y > max(vHalf.x, vHalf.z) ? spot.y : spot.x;
    float board = floor(across * 7.0);
    float grain = speck(vec2(along * 3.0 + board * 3.7, across * 28.0), 505u);
    float joint = fract(across * 7.0) < 0.08 ? 0.84 : 1.0;
    return color * mix(0.97, joint * (grain > 0.76 ? 0.87 : grain < 0.14 ? 1.1 : 1.0), fadeOut(blur, 0.12));
  }
  if (pattern == ${PATTERN.reed}) {
    float stick = fract(spot.x / 0.07);
    float tie = abs(fract(spot.y / 0.45) - 0.5) < 0.05 ? 0.72 : 1.0;
    return color * mix(0.92, (stick < 0.22 ? 0.72 : stick > 0.7 ? 1.08 : 1.0) * tie, fadeOut(blur, 0.07));
  }
  if (pattern == ${PATTERN.bread}) {
    // The same dots as on the ground, only small and brown.
    float dot1 = speck(spot * 46.0, 514u);
    float dot2 = speck(spot * 22.0, 515u);
    return color * mix(0.95, dot2 > 0.84 ? 0.58 : dot1 > 0.82 ? 0.72 : dot1 < 0.12 ? 1.12 : 1.0, fadeOut(blur, 0.04));
  }
  if (pattern == ${PATTERN.water}) {
    float ripple = speck(spot * 7.0 + floor(windTime * 3.0) * vec2(1.0, 0.0), 516u);
    return color * (ripple > 0.8 ? 1.3 : ripple < 0.2 ? 0.88 : 1.0);
  }
  if (pattern == ${PATTERN.metal}) {
    float shine = fract((floor(spot.x * 24.0) + floor(spot.y * 24.0)) / 24.0 * 1.3);
    return color * (shine < 0.16 ? 1.35 : speck(spot * 24.0, 517u) > 0.85 ? 0.88 : 1.0);
  }
  if (pattern == ${PATTERN.window}) {
    // A dark pane with a cross and a glint in its upper corner.
    vec2 size = facesEast ? vHalf.zy : vHalf.xy;
    vec2 inside = facesEast ? vInside.zy : vInside.xy;
    vec2 corner = vec2(size.x + inside.x, size.y - inside.y);
    if (abs(corner.x + corner.y - 0.42) < 0.07 && corner.x > 0.1 && corner.y > 0.1) return vec3(0.75);
    return color * (corner.y > size.y ? 1.0 : 0.8);
  }
  return addGrain(color, spot, blur);
}`;

// ============================================================================
// BLOCKS
// ============================================================================

/** Shader code for both shapes: turns a corner from the block's own metres to the city's. place: its middle in the city, and the pattern. build: half its size, and an extra number for the pattern.
 * look: its colour as one number, how it is turned, and two numbers that differ by shape. */
const BLOCK_COMMON = `uniform vec4 openDoors[${CITY.doors.most}];
uniform float windTime;
attribute vec4 place;
attribute vec4 build;
attribute vec4 look;
varying vec3 vPlace;
varying vec3 vAway;
varying vec3 vInside;
flat varying vec3 vFacing;
flat varying ivec2 vChunk;
flat varying vec3 vHalf;
flat varying vec3 vTint;
flat varying vec2 vPattern;
flat varying float vFront;
vec2 turnOut(vec2 spot) { return vec2(cos(look.y) * spot.x + sin(look.y) * spot.y, cos(look.y) * spot.y - sin(look.y) * spot.x); }
vec2 turnIn(vec2 spot) { return vec2(cos(look.y) * spot.x - sin(look.y) * spot.y, cos(look.y) * spot.y + sin(look.y) * spot.x); }`;
/** Needs `inside`: the corner, from the middle of the block; and `moved`: how far it is pushed away from there. */
const BLOCK_END = `vInside = inside;
vec2 ownPlace = turnIn(place.xz);
vPlace = vec3(ownPlace.x, place.y, ownPlace.y) + inside;
transformed = place.xyz + vec3(0.0, moved.y, 0.0);
transformed.xz += turnOut(moved.xz);
vAway = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
vChunk = ivec2(0);
vHalf = build.xyz;
vTint = pow(vec3(mod(floor(look.x / 65536.0), 256.0), mod(floor(look.x / 256.0), 256.0), mod(look.x, 256.0)) / 255.0, vec3(2.2));
vPattern = vec2(place.w, build.w);
vFront = front;`;
// Slightly nearer than it is, so that distant rough ground never pokes through a street.
const PULL = `gl_Position = projectionMatrix * vec4(mvPosition.xyz * ${toGlsl(1 - CITY.depthPull)}, 1.0);`;

const CUBE_VERTEX = {
  common: `${CUBE_CODE}\n${BLOCK_COMMON}`,
  beginnormal_vertex: `vec3 corner = position;
vec3 eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix) - place.xyz;
eye.xz = turnIn(eye.xz);
// A door turns around its hinges. build.w: its sign says on which side they are; 1 or 2 which way around it opens.
mat2 swing = mat2(1.0);
vec2 hinge = vec2(0.0);
if (int(place.w + 0.5) == ${PATTERN.door} && build.w != 0.0) {
  float open = 0.0;
  for (int i = 0; i < ${CITY.doors.most}; i++) if (distance(openDoors[i].xyz, place.xyz) < 0.05) open = smoothstep(0.0, 1.0, openDoors[i].w);
  float angle = (abs(build.w) < 1.5 ? 1.0 : -1.0) * open * 1.5;
  swing = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  hinge = sign(build.w) * (build.x > build.z ? vec2(build.x, 0.0) : vec2(0.0, build.z));
  eye.xz = (eye.xz - hinge) * swing + hinge;
}
faceCube(eye, corner, objectNormal);
vFacing = abs(objectNormal);
float front = objectNormal.x + objectNormal.z;
if (abs(objectNormal.y) < 0.5) objectNormal = normalize(objectNormal - vec3(0.0, look.z / (build.y * 2.0), 0.0));
objectNormal.xz = turnOut(swing * objectNormal.xz);`,
  begin_vertex: `vec3 inside = corner * build.xyz;
inside.xz += sign(corner.xz) * look.z * (corner.y * 0.5 + 0.5); // flare
inside.y -= look.w * 0.5 * (build.w > 1.5 ? corner.x : corner.z); // lean
vec3 moved = vec3(hinge.x, inside.y, hinge.y);
moved.xz += swing * (inside.xz - hinge);
if (int(place.w + 0.5) == ${PATTERN.laundry}) {
  // Washing: the further below the line, the further the wind takes it. build.w: metres from the line to the middle of this part.
  float below = build.w - inside.y;
  float own = place.x * 1.7 + place.z * 2.3;
  float gust = 0.55 + 0.45 * sin(windTime * 0.9 + own * 0.13);
  float wave = gust * (0.34 + 0.3 * sin(windTime * 2.3 + own) + 0.1 * sin(windTime * 5.1 + own * 2.0 + corner.x + corner.z));
  vec2 push = (build.x < build.z ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) * wave * below * (0.35 + 0.5 * below);
  moved.xz += push;
  moved.y += dot(push, push) * 0.35;
}
${BLOCK_END}`,
  project_vertex: PULL,
};

// look.zw: metres that the top is shorter than the foot, along x and along z.
const TAPER_VERTEX = {
  common: BLOCK_COMMON,
  beginnormal_vertex: `vFacing = abs(normal);
float front = normal.x + normal.z;
objectNormal = normalize(normal + vec3(0.0, abs(normal.x) * look.z + abs(normal.z) * look.w, 0.0) / (build.y * 2.0));
objectNormal.xz = turnOut(objectNormal.xz);`,
  begin_vertex: `vec3 inside = position * build.xyz;
inside.xz -= sign(position.xz) * look.zw * (position.y * 0.5 + 0.5);
vec3 moved = inside;
${BLOCK_END}`,
  project_vertex: PULL,
};

const ROUND_VERTEX = {
  common: `${BLOCK_COMMON}
const float PROFILE[${Object.keys(PROFILES).length * 5}] = float[](${Object.values(PROFILES).flat().map(toGlsl)});
float wideAt(int ring) { return PROFILE[int(look.z + 0.5) * 5 + ring]; }`,
  beginnormal_vertex: `float front = 1.0;
int band = int(normal.y + 0.5);
bool isLid = band == 5;
vec3 facing = vec3(0.0, 1.0, 0.0);
if (!isLid) {
  float slope = (wideAt(band) - wideAt(band + 1)) * build.x / (build.y * 0.5);
  facing = normalize(vec3(normal.x, slope, normal.z));
}
vFacing = isLid ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
objectNormal = facing;
objectNormal.xz = turnOut(facing.xz);`,
  begin_vertex: `int ring = int(position.y + 0.5);
vec3 inside = vec3(position.x * build.x * wideAt(ring), (position.y * 0.5 - 1.0) * build.y, position.z * build.z * wideAt(ring));
vec3 moved = inside;
${BLOCK_END}
// Patterns run around it.
if (!isLid) vPlace.x = atan(normal.z, normal.x) * build.x + place.x;`,
  project_vertex: PULL,
};

// build.w: how many petals it has, and as its fraction which way it looks. look.w: how far it is tilted.
const BLOSSOM_VERTEX = {
  common: `${BLOCK_COMMON}\nconst vec3 POLLEN = ${colorOf(INTERIOR.pollen)};`,
  beginnormal_vertex: `float front = 1.0;
float spin = fract(build.w) * 6.2832;
mat2 spun = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
mat2 tilted = mat2(cos(look.w), sin(look.w), -sin(look.w), cos(look.w));
// Lit from both sides as if it looked up, so that no flower turns dark.
vFacing = vec3(0.0, 1.0, 0.0);
objectNormal = normalize(vec3(0.0, 2.0, 0.0) + vec3(spun * vec2(-sin(look.w), 0.0), 0.0).xzy);
objectNormal.xz = turnOut(objectNormal.xz);`,
  begin_vertex: `bool isMiddle = position.z < -0.5;
float petals = floor(build.w);
vec3 flower;
if (isMiddle) flower = vec3(position.x * 0.3, 0.08, position.y * 0.3);
else {
  // Further petals than it has lie on top of the first ones.
  float angle = mod(position.z, petals) / petals * 6.2832;
  vec2 outwards = vec2(cos(angle), sin(angle));
  vec2 spot = outwards * mix(0.22, 1.0, position.y) + vec2(-outwards.y, outwards.x) * position.x * 2.5 / petals;
  flower = vec3(spot.x, position.y * 0.3, spot.y);
}
flower.xy = tilted * vec2(flower.x, flower.y);
flower.xz = spun * flower.xz;
vec3 inside = flower * build.x;
vec3 moved = inside;
${BLOCK_END}
if (isMiddle) vTint = POLLEN;`,
  project_vertex: PULL,
};
const LAMP_COLOR = colorOf(INTERIOR.lamp);
/** Light on everything in a city: shadows outside, lamps and the shadows of furniture in rooms, streetlights. Rays are only sent where they can change something:
 * rooms are always in the shade, so there only the light from all around counts, never the sun itself; and what looks away from the sun gets no light from it anyway. */
const ADD_LIGHT = `vec3 spotNow = vAway + cameraPosition;
vec3 sideNow = inverseTransformDirection(normal, viewMatrix);
int lamp = dot(vAway, vAway) < ${toGlsl((CITY.insideUntil + 16) ** 2)} ? findLamp(spotNow) : -1;
if (lamp >= 0) {
  vec3 place = toFrame(lampFrames[lamp], spotNow);
  vec3 side = turnTo(lampFrames[lamp], sideNow);
  bool isDark = isShaded(lamp, place, side);
  // Daylight comes in through the openings. Two walls of a corner differ a little, so that the corner shows.
  float sky = mix(skyInside(lamp, snapInside(place, side), side), 1.0, 0.5 * lampPower);
  gl_FragColor.rgb = reflectedLight.indirectDiffuse * (0.95 + 0.1 * abs(side.x)) * sky * (isDark ? ${toGlsl(INTERIOR.shadow.day * INTERIOR.shadow.room)} : ${toGlsl(INTERIOR.shadow.room)});
  gl_FragColor.rgb += reflectedLight.directDiffuse * sunInside(lamp, place, side) * ${toGlsl(INTERIOR.sky.sun)};
  gl_FragColor.rgb += diffuseColor.rgb * lampLight(lamp, place, side) * (isDark ? ${toGlsl(INTERIOR.shadow.night)} : 1.0);
} else {
  if (dot(sideNow, SUN) > 0.0) gl_FragColor.rgb *= shadowAt(spotNow);
  // The sunny ground throws warm light back, most of it at the foot of walls and under awnings.
  float bounce = dayShare * SUN.y * (0.5 - 0.5 * sideNow.y) / (1.0 + max(0.0, spotNow.y - townHeight) * ${toGlsl(1 / LIGHT.bounce.fade)});
  gl_FragColor.rgb += diffuseColor.rgb * directionalLights[0].color * ${colorOf(LIGHT.bounce.color)} * ${toGlsl(LIGHT.bounce.power / Math.PI * 2)} * bounce;
  // Less sky shines on the foot of a wall, and on the ground beside it.
  float up = spotNow.y - townHeight - ${toGlsl(CITY.kerb)};
  if (up < 1.2) gl_FragColor.rgb *= sideNow.y > 0.7 ? (up < 0.3 && dot(vAway, vAway) < 900.0 ? skyBeside(spotNow) : 1.0) : 0.8 + 0.2 * smoothstep(0.0, 1.1, floor(up * 8.0) / 8.0);
  gl_FragColor.rgb += diffuseColor.rgb * (streetLight(spotNow, sideNow) + (dot(vAway, vAway) < 625.0 ? windowLight(spotNow, sideNow) : vec3(0.0)));
}`;

/** Big monuments are lit from below at night. up: metres above the streets. fade: how quickly the light gets less. */
const FLOODLIGHT = `vec3 floodlight(float up, float level, float fade, float power) {
  return ${LAMP_COLOR} * lampPower * power * exp(-max(up, 0.0) * fade) * (0.65 - 0.35 * level);
}`;

const BLOCK_FRAGMENT = {
  common: `${BLOTS_FRAGMENT}
${SHADOW_FRAGMENT}
${LAMP_CODE}
${ROOM_SHADOW_CODE}
uniform float dayShare;
${FLOODLIGHT}
${BLOCK_PATTERNS}`,
  color_fragment: `int kind = int(vPattern.x + 0.5);
if (kind == ${PATTERN.net}) {
  // Meshes: only the threads are there. From far away, a few pixels stand for all of them.
  vec2 thread = vFacing.y > 0.6 ? vPlace.xz : vFacing.x > vFacing.z ? vPlace.zy : vPlace.xy;
  float size = vPattern.y > 0.0 ? vPattern.y : 0.12;
  vec2 hole = fract(thread / size);
  float blur = max(fwidth(thread.x), fwidth(thread.y));
  bool isThread = blur < size * 0.4 ? min(hole.x, hole.y) < 0.2 : mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2.0, 4.0) < 1.0;
  if (!isThread) discard;
}
diffuseColor.rgb *= addPattern(kind == ${PATTERN.wall} || kind == ${PATTERN.earth} || kind == ${PATTERN.paving} || kind == ${PATTERN.courses} ? addAllBlots(vTint, 1.0) : vTint);`,
  // Lamps, traffic lights, and windows seen from outside, shine by themselves.
  opaque_fragment: `if (kind == ${PATTERN.glow}) {
  float lit = vPattern.y > 0.5 ? 1.0 : lampPower; // embers and lamps in rooms shine by day too
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vTint * 1.9, lit);
} else if (kind == ${PATTERN.signal}) {
  // vPattern.y: 0 = red, 1 = yellow, 2 = green, and 3 more for the streets that cross.
  float time = fract(windTime / ${toGlsl(CITY.signals.seconds)} + (vPattern.y > 2.5 ? 0.5 : 0.0));
  int shown = time < ${toGlsl(0.5 - CITY.signals.yellow)} ? 2 : time < 0.5 ? 1 : 0;
  gl_FragColor.rgb = shown == int(mod(vPattern.y + 0.5, 3.0)) ? vTint * 2.2 : gl_FragColor.rgb * 0.3;
} else if (kind == ${PATTERN.window}) {
  gl_FragColor.rgb = mix(gl_FragColor.rgb, ${LAMP_COLOR} * (0.8 + 0.3 * vInside.y / vHalf.y), vPattern.y < ${toGlsl(INTERIOR.lit)} ? 0.9 * lampPower : 0.0);
} else if (kind == ${PATTERN.movie}) {
  gl_FragColor.rgb = texture2D(movie, vec2(vFront * vInside.x / vHalf.x, vInside.y / vHalf.y) * 0.5 + 0.5).rgb * 1.5;
} else if (kind == ${PATTERN.screen}) {
  vec2 up = vFacing.x > vFacing.z ? vec2(-vFront * vInside.z / vHalf.z, vInside.y / vHalf.y) : vec2(vFront * vInside.x / vHalf.x, vInside.y / vHalf.y);
  gl_FragColor.rgb = vPattern.y > 8.5 ? vTint * 1.5 : drawScreen(up) * 1.4; // above 8: a plain lit screen
} else {
  ${ADD_LIGHT}
  if (kind == ${PATTERN.ticker}) gl_FragColor.rgb = diffuseColor.rgb * 1.5;
  else if (kind == ${PATTERN.logo}) gl_FragColor.rgb += diffuseColor.rgb * lampPower * 0.8;
  else if (kind == ${PATTERN.sign}) gl_FragColor.rgb += diffuseColor.rgb * lampPower * (vPattern.y >= ${toGlsl(Object.keys(INKS).indexOf('neon') * 256)} ? 1.3 : 0.7); // lit from in front at night
  else if (kind == ${PATTERN.facade}) {
    if (vFacing.y < 0.6) {
      vec2 spot = vFacing.x > vFacing.z ? vPlace.zy : vPlace.xy;
      float blur = max(fwidth(spot.x), fwidth(spot.y));
      vec3 window = readFacade(spot);
      float shine = mix(${toGlsl(TOWER.lit * 0.2)}, window.z * float(isLitOffice(window.xy)), fadeOut(blur, ${toGlsl(TOWER.window[0] * 0.6)}));
      gl_FragColor.rgb += ${LAMP_COLOR} * lampPower * shine * 0.9 + window.z * dayShare * pow(max(0.0, dot(reflect(normalize(vAway), sideNow), SUN)), 12.0) * vec3(0.7, 0.62, 0.45);
    }
  } else if (kind == ${PATTERN.courses}) {
    gl_FragColor.rgb += diffuseColor.rgb * floodlight(spotNow.y - townHeight, sideNow.y, 0.022, 0.42);
  } else if (kind == ${PATTERN.glyphs} && lamp < 0) {
    gl_FragColor.rgb += diffuseColor.rgb * floodlight(spotNow.y - townHeight, sideNow.y, 0.11, 0.7);
  } else if (kind == ${PATTERN.marble}) {
    // It shines: the sky in it at a low angle, and the sun as a soft, blocky spot.
    vec3 look1 = normalize(vAway);
    float low = pow(1.0 - abs(dot(look1, sideNow)), 3.0);
    vec3 mirrored = reflect(look1, sideNow);
    float sun = lamp >= 0 ? 0.0 : floor(pow(max(0.0, dot(mirrored, SUN)), 18.0) * 6.0) / 6.0;
    if (lamp < 0) gl_FragColor.rgb += diffuseColor.rgb * floodlight(spotNow.y - townHeight, sideNow.y, 0.11, 0.75);
    gl_FragColor.rgb += dayShare * (${colorOf(STONE.shine)} * low * (lamp >= 0 ? 0.1 : 0.22) + vec3(0.5, 0.46, 0.36) * sun);
  }
}`,
};

const uniforms = { ...casterUniforms, openDoors, windTime, signText, logoPicture, movie: movieScreen };
const SOLID = { solid: ['normal', 'fog'] };

/** For the shared cube. */
export const createCubeMaterial = () => makeSolid(new THREE.MeshLambertMaterial(), 'city cube', { uniforms, vertex: CUBE_VERTEX, fragment: BLOCK_FRAGMENT, ...SOLID });
/** For the shared round shape. */
export const createRoundMaterial = () => makeSolid(new THREE.MeshLambertMaterial(), 'city round', { uniforms, vertex: ROUND_VERTEX, fragment: BLOCK_FRAGMENT, ...SOLID });
/** For pyramids, gables and everything else that gets narrower towards its top. */
export const createTaperMaterial = () => makeSolid(new THREE.MeshLambertMaterial(), 'city taper', { uniforms, vertex: TAPER_VERTEX, fragment: BLOCK_FRAGMENT, ...SOLID });
// ============================================================================
// ARTIFACTS
// ============================================================================

/** place: where a copy stands in the city, and its size. spin: how it is turned, as a quaternion. paint: number of its colour, its pattern and the pattern's extra number in hundredths. */
const artifactVertex = (/** @type {number} */ colors) => ({
  common: `attribute vec4 place;
attribute vec4 spin;
attribute vec4 paint;
uniform vec3 paints[${colors}];
varying vec3 vPlace;
varying vec3 vAway;
varying vec3 vInside;
flat varying vec3 vFacing;
flat varying ivec2 vChunk;
flat varying vec3 vHalf;
flat varying vec3 vTint;
flat varying vec2 vPattern;
flat varying float vFront;
vec3 turnBy(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`,
  beginnormal_vertex: `vFacing = abs(normal);
vFront = vFacing.x > vFacing.z ? sign(normal.x) : sign(normal.z);
objectNormal = turnBy(spin, normal);`,
  begin_vertex: `vInside = position;
transformed = place.xyz + turnBy(spin, position * place.w);
vPlace = position * place.w;
vAway = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
vChunk = ivec2(0);
vHalf = vec3(2.0);
vTint = paints[int(paint.x + 0.5)];
vPattern = vec2(paint.y, paint.z / 100.0);`,
  project_vertex: PULL,
});
/** Gold and polished stone catch the light of the sky, the sun and the lamp of a room. */
const ARTIFACT_SHINE = `{
  vec3 facing = inverseTransformDirection(normal, viewMatrix);
  vec3 mirrored = reflect(normalize(vAway), facing);
  float gloss = kind == ${PATTERN.metal} ? 1.0 : 0.22;
  float sky = smoothstep(0.1, 0.95, mirrored.y) * 0.34 + pow(max(0.0, mirrored.y), 14.0) * 0.9;
  float brightness = max(0.25 * lampPower, dayShare);
  gl_FragColor.rgb += (diffuseColor.rgb * 0.8 + 0.12) * sky * gloss * brightness;
  if (kind == ${PATTERN.metal}) gl_FragColor.rgb *= 0.82 + 0.3 * smoothstep(-0.5, 0.6, mirrored.y);
  if (!isIndoors) gl_FragColor.rgb += diffuseColor.rgb * floodlight(vAway.y + cameraPosition.y - townHeight, facing.y, 0.1, 0.65);
}`;
/** For the sculptures of artifacts.bin. They are the only things in a city with smooth shading. @param {number[][]} palette */
export const createArtifactMaterial = (palette) => makeSolid(new THREE.MeshLambertMaterial(), 'city artifact', {
  uniforms: { ...uniforms, paints: { value: palette.map((color) => new THREE.Vector3(...toLinear(color))) } }, vertex: artifactVertex(palette.length), solid: ['fog'],
  fragment: { ...BLOCK_FRAGMENT, opaque_fragment: `bool isIndoors = dot(vAway, vAway) < ${toGlsl((CITY.insideUntil + 30) ** 2)} && findLamp(vAway + cameraPosition) >= 0;\n${BLOCK_FRAGMENT.opaque_fragment}\n${ARTIFACT_SHINE}` },
});

/** For the puppets of theatre.js, which stand in a small world of their own, without the lamps and shadows of the city. @param {number[][]} palette */
export const createPuppetMaterial = (palette) => makeSolid(new THREE.MeshLambertMaterial(), 'puppet', {
  uniforms: { paints: { value: palette.map((color) => new THREE.Vector3(...toLinear(color))) } }, solid: ['fog'],
  vertex: {
    common: `attribute vec4 paint;
uniform vec3 paints[${palette.length}];
flat varying vec3 vTint;
flat varying vec2 vPattern;
varying float vUp;`,
    begin_vertex: 'vTint = paints[int(paint.x + 0.5)];\nvPattern = vec2(paint.y, paint.z / 100.0);\nvUp = position.y;',
  },
  fragment: {
    common: 'flat varying vec3 vTint;\nflat varying vec2 vPattern;\nvarying float vUp;',
    color_fragment: `diffuseColor.rgb *= vTint;
if (int(vPattern.x + 0.5) == ${PATTERN.stripes} && fract(vUp / (vPattern.y * 2.0)) < 0.5) diffuseColor.rgb *= 0.4;`,
  },
});

/** For flowers. */
export const createBlossomMaterial = () => makeSolid(new THREE.MeshLambertMaterial(), 'city blossom', { uniforms, vertex: BLOSSOM_VERTEX, fragment: BLOCK_FRAGMENT, ...SOLID });
/** For glass and pools: a thin pane with a pale slanted streak, drawn after everything else, so that it can let it shine through. At night, windows further off fill up with light. */
export const createGlassMaterial = () => makeSolid(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }), 'city glass', {
  uniforms, vertex: CUBE_VERTEX, ...SOLID,
  fragment: {
    common: `varying vec3 vPlace;
varying vec3 vAway;
varying vec3 vInside;
flat varying vec3 vFacing;
flat varying vec3 vHalf;
flat varying vec3 vTint;
flat varying vec2 vPattern;
uniform float lampPower;
uniform float windTime;
uniform float dayShare;
float ripple(vec2 spot) { vec2 at = floor(spot * 5.0) / 5.0; float time = floor(windTime * 6.0) / 6.0; return sin(at.x * 2.1 + time * 1.3) + sin(at.y * 2.7 - time * 1.1) + sin((at.x + at.y) * 1.6 + time * 1.7); }`,
    color_fragment: 'diffuseColor.rgb *= vTint;',
    opaque_fragment: `vec2 pane = vFacing.x > vFacing.z ? vPlace.zy : vPlace.xy;
float streak = fract((floor(pane.x * 16.0) + floor(pane.y * 16.0)) / 16.0 * 0.9) < 0.2 ? 1.0 : 0.0;
float lit = vPattern.y < ${toGlsl(INTERIOR.lit)} ? lampPower * smoothstep(4.0, 11.0, length(vAway)) : 0.0;
gl_FragColor.rgb = mix(gl_FragColor.rgb * (1.0 + 0.25 * streak), ${LAMP_COLOR} * (0.8 + 0.3 * vInside.y / vHalf.y), 0.9 * lit);
gl_FragColor.a = mix(0.28 + 0.18 * streak, 0.9, lit);
if (int(vPattern.x + 0.5) == ${PATTERN.pool}) {
  // Water in a basin: clear, with pale lines of light that wander over it.
  float wave = ripple(vPlace.xz);
  float line = abs(wave) < 0.16 ? 1.0 - 0.85 * smoothstep(0.06, 0.3, max(fwidth(vPlace.x), fwidth(vPlace.z))) : 0.0; // hardly any glitter from far away
  gl_FragColor.rgb = reflectedLight.indirectDiffuse * 1.2 + reflectedLight.directDiffuse * 0.8 + vec3(0.55, 0.62, 0.62) * line * (0.15 + 0.6 * dayShare);
  gl_FragColor.a = 0.52 + 0.2 * line;
}`,
  },
});

// ============================================================================
// STREETS
// ============================================================================

/** For the triangles of roads.js. road: metres along the street, metres to the right of its middle, and metres past the crossing at both ends. */
export const createStreetMaterial = () => makeSolid(new THREE.MeshLambertMaterial(), 'city street', {
  uniforms, ...SOLID,
  vertex: {
    common: `attribute vec4 road;
attribute float kind;
varying vec3 vPlace;
varying vec3 vAway;
varying vec4 vRoad;
flat varying vec3 vFacing;
flat varying ivec2 vChunk;
flat varying float vKind;`,
    begin_vertex: `vPlace = position;
vFacing = abs(normal);
vAway = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
vChunk = ivec2(0);
vRoad = road;
vKind = kind;`,
    project_vertex: PULL,
  },
  fragment: {
    common: `${BLOTS_FRAGMENT}
${SHADOW_FRAGMENT}
${LAMP_CODE}
${ROOM_SHADOW_CODE}
uniform float dayShare;
${SHARED_PATTERNS}
varying vec4 vRoad;
flat varying float vKind;
vec3 drawStreet() {
  int kind = int(vKind + 0.5);
  float beside = abs(vRoad.y);
  vec2 spot = vPlace.xz;
  float blur = max(fwidth(spot.x), fwidth(spot.y));
  if (kind == ${PAVING.asphalt}) {
    vec3 color = addAsphalt(addAllBlots(${colorOf(CITY.asphalt)}, 1.0), spot, blur);
    // A broken line down the middle. At a crossing, stripes for people, and a line across where cars wait. All of it is a bit worn.
    float free = min(vRoad.z, vRoad.w);
    bool isMiddle = beside < 0.075 && fract(vRoad.x / 3.0) < 0.5 && free > ${toGlsl(CITY.crosswalk.stop + 0.9)};
    bool isStop = (abs(vRoad.w - ${toGlsl(CITY.crosswalk.stop + 0.16)}) < 0.16 && vRoad.y > 0.25) || (abs(vRoad.z - ${toGlsl(CITY.crosswalk.stop + 0.16)}) < 0.16 && vRoad.y < -0.25);
    bool isStripe = free > ${toGlsl(CITY.crosswalk.from)} && free < ${toGlsl(CITY.crosswalk.to)} && fract(vRoad.y / 0.95 + 0.25) < 0.5;
    bool isWhole = speck(spot * 8.0, 503u) > 0.14;
    if (isMiddle && isWhole) color = mix(color, ${colorOf(CITY.lineColor)}, fadeOut(blur, 0.5));
    if ((isStop || isStripe) && isWhole) color = mix(color, ${colorOf(CITY.crosswalk.color)}, fadeOut(blur, 1.1));
    return color;
  }
  if (kind == ${PAVING.parking}) {
    // Lighter asphalt, a line around each space, and a P that can be read from the street.
    vec3 color = addAsphalt(addAllBlots(${colorOf(CITY.parking.color)}, 1.0), spot, blur);
    float along = mod(vRoad.z, ${toGlsl(CITY.parking.long)}) - ${toGlsl(CITY.parking.long / 2)};
    bool isLine = abs(along) > ${toGlsl(CITY.parking.long / 2 - 0.06)} || min(vRoad.z, vRoad.w) < 0.12 || beside > ${toGlsl(CITY.parking.deep - 0.12)};
    ivec2 dots = ivec2(floor(vec2(-sign(vRoad.y) * along / 0.2 + 2.5, 3.5 - (beside - ${toGlsl(CITY.parking.deep / 2)}) / 0.2)));
    const int LETTER[7] = int[](30, 17, 17, 30, 16, 16, 16);
    bool isLetter = dots.x >= 0 && dots.x < 5 && dots.y >= 0 && dots.y < 7 && (LETTER[clamp(dots.y, 0, 6)] >> (4 - dots.x) & 1) == 1;
    if (isLetter || (isLine && speck(spot * 8.0, 503u) > 0.1)) color = mix(color, ${colorOf(CITY.crosswalk.color)}, fadeOut(blur, 0.4));
    return color;
  }
  if (kind == ${PAVING.sidewalk}) {
    // Slabs that follow the street, and a rim of darker stone along the kerb.
    vec3 color = addAllBlots(${colorOf(CITY.sandstone)}, 1.0);
    if (beside < ${toGlsl(CITY.kerbWide)}) return addGrain(${colorOf(CITY.kerbColor)} * (fract(vRoad.x / 1.2) < 0.05 ? 0.8 : 1.0), spot, blur);
    // Studs in front of a crosswalk, that can be felt with the feet.
    float free = min(vRoad.z, vRoad.w);
    if (beside < 0.95 && free > ${toGlsl(CITY.crosswalk.from)} && free < ${toGlsl(CITY.crosswalk.to)}) {
      vec2 stud = abs(fract(vec2(vRoad.x, beside) / 0.18) - 0.5);
      return addGrain(${colorOf(CITY.crosswalk.studs)} * mix(0.97, max(stud.x, stud.y) < 0.27 ? 1.12 : 0.88, fadeOut(blur, 0.09)), spot, blur);
    }
    return addGrain(addSlabs(color, vec2(vRoad.x, beside - ${toGlsl(CITY.kerbWide)}), blur, 1.09), spot, blur);
  }
  if (kind == ${PAVING.kerb}) return addGrain(${colorOf(CITY.kerbColor)} * 0.86, vec2(vRoad.x, vPlace.y), blur);
  // Green ground: grass, with some trodden earth close to the street.
  float green = clamp((beside - 2.0) / 13.0, 0.0, 1.0);
  float chance = speck(spot / 2.0, 518u) * 0.5 + speck(spot / 0.5, 519u) * 0.3 + speck(spot / 8.0, 521u) * 0.2;
  bool isGrass = chance < 0.68 + green * 0.5;
  return addTufts(addAllBlots(isGrass ? ${colorOf(YARD.lawn)} : ${colorOf(YARD.earth)}, 1.0), spot, blur, isGrass ? 0.14 : 0.07);
}`,
    color_fragment: 'diffuseColor.rgb *= drawStreet();',
    opaque_fragment: ADD_LIGHT,
  },
});
