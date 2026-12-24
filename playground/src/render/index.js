/* PLACEHOLDER (world agent replaces this). */
import * as THREE from 'three';
export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .08, 900); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; scene.background = new THREE.Color('#8fb4ea');
  const sun = new THREE.DirectionalLight('#fff', 3); sun.position.set(20, 40, 20); scene.add(sun, new THREE.HemisphereLight('#cde', '#776', 1.5));
  const resize = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
  return { renderer, scene, camera, look: { list: [], get: () => 0, set() {} }, setQuality() {}, focus: new THREE.Vector3(), render() { renderer.render(scene, camera); } };
}
