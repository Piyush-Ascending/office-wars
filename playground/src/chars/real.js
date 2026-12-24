/* The twelve people. Models come from tools/chars (python3 build.py, then node pack.mjs) as one packed file. */
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { BONES, CAST } from './rig.js';
import { material, makeMaterial, charLook, syncLook, setAtlas } from './material.js';
import { Face, FLUSH } from './face.js';
import data from '../../assets/chars/chars.bin';
import atlas from '../../assets/chars/atlas.webp';
export { charLook };
export const FAR = 7.5; // metres (at a normal lens) where the cheap version takes over
let head = null, base = 0; const geos = {}, propGeos = {};
const SPHERE = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 1.35);
const read = ([o, len, n, stride], kind) => { const out = new Uint8Array(n * stride), src = data.subarray(base + o, base + o + len); kind === 'i' ? MeshoptDecoder.decodeIndexBuffer(out, n, stride, src) : MeshoptDecoder.decodeVertexBuffer(out, n, stride, src); return out; };
function geometry(e, skinned) {
  const n = e.n, q = new Int16Array(read(e.s.pos).buffer), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = q[i * 4 + k] / 32767 * 2;
  const at = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(new Int8Array(read(e.s.nor).buffer), 4, true), tint: new THREE.BufferAttribute(read(e.s.col), 4, true), kind: new THREE.BufferAttribute(read(e.s.mat), 4, true), auv: new THREE.BufferAttribute(new Uint16Array(read(e.s.uv).buffer), 2, true) };
  if (skinned) { at.skinIndex = new THREE.BufferAttribute(read(e.s.ji), 4); at.skinWeight = new THREE.BufferAttribute(read(e.s.jw), 4, true); }
  return e.i.map(s => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); let I = new Uint32Array(read(s, 'i').buffer); if (n < 65536) I = Uint16Array.from(I); g.setIndex(new THREE.BufferAttribute(I, 1)); if (skinned) { g.boundingSphere = SPHERE.clone(); g.boundingBox = new THREE.Box3(new THREE.Vector3(-.6, 0, -.6), new THREE.Vector3(.6, 1.7, .6)); } else g.computeBoundingSphere(); return g; });
}
export async function loadCharacters(progress = () => {}) {
  if (head) return progress(1);
  await MeshoptDecoder.ready; const l = new DataView(data.buffer, data.byteOffset).getUint32(0, true); head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + l))); base = 4 + l;
  const img = new Image(); img.src = atlas; await img.decode(); const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; t.needsUpdate = true; setAtlas(t);
  for (const k in head.props) propGeos[k] = geometry(head.props[k], false)[0];
  const ids = Object.keys(head.chars); for (const [i, id] of ids.entries()) { geos[id] = geometry(head.chars[id], true); progress((i + 1) / ids.length); if (i % 3 === 2) await new Promise(r => setTimeout(r)); }
}
export const has = id => !!geos[id];
const V = new THREE.Vector3(), tops = {}, NONE = [0, 0];
export function createCharacter(id) {
  const info = CAST.find(c => c.id === id), e = head.chars[id], object = new THREE.Group(), bones = {}, rest = {}, list = []; object.name = id;
  const add = (n, p, x, y, z) => { const b = bones[n] = new THREE.Bone(); b.name = n; rest[n] = new THREE.Vector3(x, y, z); b.position.copy(rest[n]); if (p) { b.position.sub(rest[p]); bones[p].add(b); } else object.add(b); list.push(b); };
  for (const b of BONES) add(...b); for (const x of e.extras) add(x.name, x.parent, ...x.pos);
  const inv = list.map(b => new THREE.Matrix4().makeTranslation(-rest[b.name].x, -rest[b.name].y, -rest[b.name].z)), skeleton = new THREE.Skeleton(list, inv), mat = makeMaterial(), flush = mat.userData.flush, mesh = new THREE.SkinnedMesh(geos[id][0], mat); mesh.name = id; mesh.userData.shade = geos[id].at(-1); /* its shadow is cast by the cheap version */ mesh.castShadow = mesh.receiveShadow = true; mesh.bind(skeleton, new THREE.Matrix4()); mesh.boundingSphere = SPHERE.clone(); object.add(mesh);
  const props = {}; if (e.size) object.userData.size = e.size; for (const k of ['mug', 'phone', 'tablet']) { const kind = e.props?.[k] || k, a = head.props[kind].at, m = props[k] = new THREE.Mesh(propGeos[kind], material); /* one draws from a paper cup, one carries a folder */ m.name = k; m.position.fromArray(a.pos); m.quaternion.fromArray(a.quat); m.castShadow = true; m.visible = false; bones[a.bone].add(m); }
  if (!tops[id]) { const P = geos[id][0].attributes.position; let t = 0; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > t && Math.abs(P.getX(i)) < .3) t = y; } tops[id] = t; }
  const face = { blink: 0, talk: 0, mood: 'flat', lookX: 0, lookY: 0 }, F = new Face(bones.head, e); let want = 0, forced = null, far = 0, idle = 0;
  mesh.onBeforeRender = (r, s, cam) => { if (cam.isPerspectiveCamera) { const d = V.setFromMatrixPosition(mesh.matrixWorld).distanceTo(cam.position) * Math.tan(cam.fov * .00873) / .577; want = d > FAR * (want ? .92 : 1) ? 1 : 0; } };
  object.scale.setScalar(info.h);
  const extras = e.extras.map(x => ({ name: x.name, parent: x.parent, bone: bones[x.name], kind: x.kind, stiff: x.stiff, damp: x.damp, limit: x.limit }));
  return { id, info: { ...info, size: e.size }, object, bones, rest, extras, props, face, mesh, signature: e.signature || null,
    /* highest point of head and hair above the floor, before scaling; the colour of the skin: x cheeks, y anger */
    top: tops[id], flush,
    /* k 0..1: dissolves somebody who stands in front of the camera; at 1 nothing is drawn */
    fade(k) { if (k === flush.z) return; flush.z = k; const on = k < .5, all = k < 1; mesh.visible = all; F.mesh.visible = on; for (const q in props) props[q].layers.mask = on ? 1 : 0; },
    /* n: 0 full, 1 cheap, null automatic by distance */
    setLod(n) { forced = n; }, updateFace(dt = 1 / 60) { syncLook(); const l = Math.min(forced ?? want, geos[id].length - 1); if (mesh.geometry !== geos[id][l]) mesh.geometry = geos[id][l]; const [p, a] = FLUSH[face.mood] || NONE, P = Math.max(p, face.blush || 0), A = Math.max(a, face.anger || 0); flush.x += (P - flush.x) * (1 - Math.exp(-dt * (P > flush.x ? 5 : 1.6))); flush.y += Math.max(-dt * .45, Math.min(dt * 1.5, (A - flush.y) * (1 - Math.exp(-dt * 9)))); if (flush.y < .004) flush.y = 0;
      /* from afar the face still follows the mood, only less often */
      far += dt; if (!l || ++idle > 4) { F.update(Math.min(far, .1), face); far = idle = 0; } }, dispose() { object.removeFromParent(); skeleton.dispose(); F.dispose(); mat.dispose(); } };
}
