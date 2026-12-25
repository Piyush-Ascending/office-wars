/* a plain studio to look at one vehicle in: window.V.shoot(model, colour, views, q, size) -> jpeg */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Vehicle, shapes, MODELS } from '../index.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 100); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .9; r.shadowMap.enabled = true; document.body.append(r.domElement);
scene.background = new THREE.Color('#8a919c'); scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .75;
const sun = new THREE.DirectionalLight('#fff4e2', 2.6); sun.position.set(4, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sun.shadow.normalBias = .02; const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#6b7079', roughness: .9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(sun, floor);
/* view: name, or [yaw, pitch, distance, [target x, y, z], fov]; yaw 0 looks at the nose */
const VIEW = { front: [0, .06], side: [Math.PI / 2, .04], rear: [Math.PI, .08], top: [Math.PI / 2, 1.5], q: [.75, .22], back: [2.45, .24], other: [-.8, .2] };
Drive.setWorld({ ground: () => 0, surface: () => 'road', solids: [] });
window.V = { MODELS, Drive, scene, THREE,
  tris(model) { return [0, 1, 2].map(q => { const s = shapes(model, q); let n = 0, d = 0; for (const k in s) if (s[k].geo) { const c = k === 'wheel' ? 4 : 1; n += s[k].tris * c; d += Object.keys(s[k].geo).length * c; } return { q, tris: n, calls: d }; }); },
  shoot(model, hex = '#c41e25', views = ['front', 'side', 'rear', 'top', 'q', 'back'], q = 0, [w, h, cols] = [480, 320, 2], state = {}) {
    const v = Drive.add(model, 0, 0, 0, hex); Object.assign(v, state); Drive.active = state.on === false ? null : v; const o = new Vehicle(model, hex); scene.add(o.object); o.level(q); o.show(Drive.pose(v), { head: 5, tail: 1.6, brake: state.brakeNow ? 5 : .1, blink: .1, glow: 2.6, day: 3 });
    const big = document.createElement('canvas'), rows = Math.ceil(views.length / cols); big.width = w * cols; big.height = h * rows; const g = big.getContext('2d'); r.setSize(w, h, false); cam.aspect = w / h;
    views.forEach((n, i) => { const s = v.spec, [yaw, pitch, dist, at, fov] = Array.isArray(n) ? n : VIEW[n]; cam.fov = fov || 20; cam.updateProjectionMatrix(); const a = new THREE.Vector3(...(at || [0, s.height * .5, 0])), len = /front|rear/.test(n) ? s.side * 2.5 : s.long * 2.12, d = dist || Math.max(len / cam.aspect, s.height * 1.25) / 2 / Math.tan(cam.fov * Math.PI / 360) + (/front|rear/.test(n) ? s.long : s.side); cam.position.set(a.x + Math.sin(yaw) * Math.cos(pitch) * d, a.y + Math.sin(pitch) * d, a.z + Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(a); r.render(scene, cam); g.drawImage(r.domElement, i % cols * w, Math.floor(i / cols) * h); });
    scene.remove(o.object); o.dispose(); Drive.vehicles.length = 0; return big.toDataURL('image/jpeg', .9);
  } };
