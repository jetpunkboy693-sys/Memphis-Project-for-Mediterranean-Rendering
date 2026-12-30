// Build tests: shader trimming. Run with: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { trimShaders } from '../tools/trimShaders.js';

const three = await readFile(new URL('../node_modules/three/build/three.module.js', import.meta.url), 'utf8');

test('trimming keeps only the shaders in use, with all their pieces', () => {
  const { code, kept } = trimShaders(three, 'new THREE.MeshLambertMaterial()');
  assert.ok(kept.has('meshlambert_frag') && kept.has('fog_vertex') && kept.has('colorspace_pars_fragment') && !kept.has('meshphysical_frag'));
  assert.ok(three.length - code.length > 60000, 'unused shader text should be gone');
  assert.match(code, /#error meshphysical_frag was left out/);
});

test('using a new material brings its shader back', () => {
  assert.ok(trimShaders(three, 'castShadow = true').kept.has('depth_vert'));
  assert.ok(trimShaders(three, "import { GLTFLoader } from 'three/addons'").kept.has('meshphysical_frag'));
});
