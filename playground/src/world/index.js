/* PLACEHOLDER (world agent replaces this). */
import * as THREE from 'three';
export async function createWorld(view, onProgress = () => {}) {
  const s = view.scene; const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 400), new THREE.MeshStandardMaterial({ color: '#6d7480' })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g); onProgress(1);
  return { spawn: { x: 0, y: 0, z: 40, yaw: 0 }, ground: () => 0, surface: () => 'road', solids: [], roads: [{ name: 'Loop', width: 9, oneway: false, pts: [[-100, 0, -88], [100, 0, -88]] }], parking: [],
    vehicles: [['swift', -14, 38, 0, '#d4202c'], ['wagon', -10, 38, 0, '#e8e8ea'], ['pulsar', -6, 38, 0, '#1b1f2a'], ['electric', -4, 38, 0, '#19c2b0'], ['scooter', -2, 38, 0, '#f2b61b']],
    spots: ['gamer', 'achiever', 'fashionista', 'corporate', 'traditional', 'uncle', 'lazy', 'hr', 'survivor', 'intern', 'bro'].map((id, i) => ({ id, x: -8 + i * 1.5, y: 0, z: 46, yaw: Math.PI, action: null })), seats: [], inside: () => false, update() {}, setTime() {} };
}
