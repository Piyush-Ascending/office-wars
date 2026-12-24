/* Contact sheets: many moments of one or more people in a single picture. window.sheet(cells, opts), see sheet.mjs */
import * as THREE from 'three';
import * as A from '../../src/chars/index.js';
import * as B from '../../src/chars/real.js';
/* the real models as far as they are finished, otherwise the stand-in */
const createCharacter = id => { if (B.has(id)) return B.createCharacter(id); const c = B.has('fresher') && !window.plain ? B.createCharacter('fresher') : A.createCharacter(id); c.id = id; return c; };
import * as move from '../../src/move/index.js';
const c = document.getElementById('c'), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 60); s.background = new THREE.Color('#8f8ca6');
s.add(new THREE.HemisphereLight('#fff', '#667', 2.2)); const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(3, 5, 4); s.add(l); const g = new THREE.GridHelper(40, 160, '#555', '#777'); s.add(g); r.setScissorTest(true);
const seat = new THREE.Mesh(new THREE.BoxGeometry(.5, 1, .45), new THREE.MeshStandardMaterial({ color: '#c97' })); s.add(seat);
window.begin = (w, h, cols, rows) => { r.setSize(w * cols, h * rows, false); window.G = { w, h, cols, rows, n: 0 }; r.setScissor(0, 0, w * cols, h * rows); r.setViewport(0, 0, w * cols, h * rows); r.clear(); };
/* view: 'side' 'front' 'three' 'back' or [yaw, height, distance]; the camera follows (x, y, z) and yaw */
const V = { side: [1.5708, .9, 5], front: [0, 1, 5], three: [.65, 1.2, 5], back: [3.14, 1.1, 5], quarterback: [2.4, 1.3, 5] };
window.cell = (at, view, opts = {}) => { const [a, h, d] = V[view] || view, G = window.G, y = at.yaw + a, i = G.n % G.cols, j = Math.floor(G.n / G.cols); G.n++; cam.aspect = G.w / G.h; cam.position.set(at.x + Math.sin(y) * d, at.y + h, at.z + Math.cos(y) * d); cam.lookAt(at.x, at.y + (opts.aim ?? .8), at.z); cam.fov = opts.fov || 22; cam.updateProjectionMatrix(); const st = opts.seat; seat.visible = !!st; if (st) { seat.scale.y = st.h; seat.position.set(st.x, st.y + st.h / 2, st.z); seat.rotation.y = st.yaw; } r.setViewport(i * G.w, (G.rows - 1 - j) * G.h, G.w, G.h); r.setScissor(i * G.w, (G.rows - 1 - j) * G.h, G.w, G.h); r.render(s, cam); };
Object.assign(window, { THREE, scene: s, createCharacter, move });
window.person = (id, o = {}) => { const char = createCharacter(id), anim = move.createAnimator(char); s.add(char.object); const m = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, turn: 0, action: null, seat: null, look: null, air: false, lean: 0, ...o }; anim.glT = 99; return { char, anim, m, hide() { char.object.visible = false; }, run(dt, n, f) { for (let i = 0; i < n; i++) { f?.(m, dt, i); anim.update(dt, m); } } }; };
Promise.all([A.loadCharacters(), B.loadCharacters().catch(e => console.log('' + e))]).then(() => { window.ready = true; });
