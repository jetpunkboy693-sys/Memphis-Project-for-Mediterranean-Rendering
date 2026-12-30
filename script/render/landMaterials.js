// Land materials: how the ground and the shapes are drawn.
import * as THREE from 'three';
import { SHAPE } from '../config.js';
import { makeSolid } from './solidTriangles.js';

/**
 * Ground: one colour per triangle. Under a shape, the ground is pushed to the very back of the scene:
 * the shape always shows, and if it misses a pixel, that pixel is ground instead of a gap.
 */
export const createGroundMaterial = () =>
  makeSolid(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground', {
    vertex: {
      common: 'attribute float inside;\nvarying float vInside;',
      begin_vertex: 'vInside = inside;',
    },
    fragment: {
      common: 'varying float vInside;',
      clipping_planes_fragment: `gl_FragDepth = vInside > ${SHAPE.rimOverlap.toFixed(2)} ? 0.99999 : gl_FragCoord.z;`,
    },
  });

/** Shapes: textured strips that follow the shape's own direction. @param {THREE.DataArrayTexture} textures */
export const createShapeMaterial = (textures) =>
  makeSolid(new THREE.MeshLambertMaterial(), 'shape', {
    solid: ['normal'], // fog stays smooth: shape triangles can be wide enough for steps to show
    uniforms: { surfaceTextures: { value: textures } },
    vertex: {
      common: 'attribute vec3 surface;\nvarying vec2 vSurface;\nflat varying float vTexture;',
      begin_vertex: 'vSurface = surface.xy;\nvTexture = surface.z;',
      // Same place on screen, slightly nearer, so rough distant ground never pokes through.
      project_vertex: `gl_Position = projectionMatrix * vec4(mvPosition.xyz * ${(1 - SHAPE.depthPull).toFixed(4)}, 1.0);`,
    },
    fragment: {
      common: 'uniform sampler2DArray surfaceTextures;\nvarying vec2 vSurface;\nflat varying float vTexture;',
      map_fragment: `diffuseColor.rgb *= texture(surfaceTextures, vec3(vSurface, vTexture), -${SHAPE.textureSharpness.toFixed(2)}).rgb;`,
    },
  });
