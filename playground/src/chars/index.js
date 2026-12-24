/* PLACEHOLDER (characters agent replaces this): simple blocks on the shared skeleton, same interface as the real thing. */
import * as THREE from 'three';
import { BONES, HEAD, CAST } from './rig.js';
const TINT = ['#f2ead8', '#26262c', '#f4f4f6', '#ef7fb4', '#eceaf0', '#e8c46a', '#46506a', '#8d8790', '#6b3fa0', '#ece6da', '#f3b5cf', '#5a4a8a'];
export async function loadCharacters(onProgress = () => {}) { onProgress(1); }
export function createCharacter(id) {
  const info = CAST.find(c => c.id === id), object = new THREE.Group(), bones = {}, rest = {};
  for (const [n, p, x, y, z] of BONES) { const b = bones[n] = new THREE.Bone(); b.name = n; rest[n] = new THREE.Vector3(x, y, z); b.position.copy(rest[n]); if (p) { b.position.sub(rest[p]); bones[p].add(b); } else object.add(b); }
  const skin = new THREE.MeshStandardMaterial({ color: '#e9b48c', roughness: .6 }), cloth = new THREE.MeshStandardMaterial({ color: TINT[CAST.indexOf(info)], roughness: .8 }), dark = new THREE.MeshStandardMaterial({ color: '#26222c', roughness: .7 });
  const cap = (a, b, r, m) => { const A = rest[a], B = rest[b], d = B.clone().sub(A), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 4, 10), m); o.position.copy(d).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; bones[a].add(o); };
  cap('hips', 'spine', .15, dark); cap('spine', 'chest', .155, cloth); cap('chest', 'neck', .14, cloth);
  for (const s of 'LR') { cap('arm' + s, 'fore' + s, .06, cloth); cap('fore' + s, 'hand' + s, .052, cloth); cap('thigh' + s, 'shin' + s, .085, dark); cap('shin' + s, 'foot' + s, .075, dark); cap('foot' + s, 'toe' + s, .055, dark); const h = new THREE.Mesh(new THREE.SphereGeometry(.055), skin); bones['hand' + s].add(h); }
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), skin); head.scale.set(...HEAD.radius); head.position.set(0, HEAD.center[1] - 1, 0); head.castShadow = true; bones.head.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, 6.3, 0, 1.5), dark); hair.scale.set(.25, .28, .25); hair.position.set(0, .28, -.02); hair.rotation.x = -.35; bones.head.add(hair);
  const eyes = [1, -1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshStandardMaterial({ color: '#111', roughness: .2 })); e.scale.set(.018, .04, .01); e.position.set(s * HEAD.eyeX, HEAD.eyeY - 1, .218); bones.head.add(e); return e; });
  object.scale.setScalar(info.h);
  return { id, info, object, bones, rest, extras: [], props: {}, face: { blink: 0, talk: 0, mood: 'flat', lookX: 0, lookY: 0 }, updateFace() { for (const e of eyes) e.scale.y = .04 * (1 - .92 * this.face.blink); }, dispose() { object.removeFromParent(); } };
}
