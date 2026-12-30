// CRT filter: PS1-style 15-bit colour with dithering, scan lines and a blocky vignette.
// Runs at the game's 428 x 240 resolution, so every step lands on a real game pixel.
uniform float scanStrength;
uniform float vignetteStrength;

const float COLOR_STEPS = 31.0; // 5 bits per channel
const float VIGNETTE_BLOCK = 8.0; // pixels per vignette square

// Repeating 4 x 4 pattern from -0.5 to 0.5
float ditherPattern(vec2 pixel) {
  vec2 cell = mod(pixel, 4.0);
  vec2 fine = mod(cell, 2.0);
  vec2 coarse = floor(cell / 2.0);
  float fineStep = mod(3.0 * fine.x + 2.0 * fine.y, 4.0);
  float coarseStep = mod(3.0 * coarse.x + 2.0 * coarse.y, 4.0);
  return (4.0 * fineStep + coarseStep + 0.5) / 16.0 - 0.5;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 pixel = floor(uv * resolution);

  // Reduce colours in display space, where the steps look even.
  vec3 color = pow(clamp(inputColor.rgb, 0.0, 1.0), vec3(1.0 / 2.2));
  color = floor(color * COLOR_STEPS + ditherPattern(pixel) + 0.5) / COLOR_STEPS;

  color *= 1.0 - scanStrength * mod(pixel.y, 2.0);

  vec2 block = (floor(pixel / VIGNETTE_BLOCK) + 0.5) * VIGNETTE_BLOCK / resolution;
  float edge = smoothstep(0.45, 0.95, length((block - 0.5) * vec2(1.25, 1.1)) * 1.2);
  color *= 1.0 - vignetteStrength * floor(edge * 6.0) / 6.0;

  outputColor = vec4(pow(color, vec3(2.2)), inputColor.a);
}
