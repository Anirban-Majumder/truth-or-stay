import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';

// Placeholder: an empty grid that proves rendering and physics load. Replace it with the game.
await RAPIER.init();

// Uses WebGPU and falls back to WebGL 2. scripts/shot.ts passes ?webgl.
const renderer = new THREE.WebGPURenderer({
  antialias: true,
  forceWebGL: new URLSearchParams(location.search).has('webgl'),
});
await renderer.init();
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.add(new THREE.GridHelper(10, 10));
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 100);
camera.position.set(0, 1.6, 7);

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
  document.documentElement.dataset.ready = ''; // scripts/shot.ts waits for this
});
