/* The twelve people. Models come from tools/chars (python3 build.py, then node pack.mjs) as one packed file. */
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { BONES, CAST, FORM, DY, restOf, reshape } from './rig.js';
import { material, personMaterial, charLook, syncLook, setAtlas } from './material.js';
import { Face, shapeHead } from './face.js';
import data from '../../assets/chars/chars.bin';
import atlas from '../../assets/chars/atlas.webp';
export { charLook };
export const FAR = 5; // metres (at a normal lens) where the cheap version takes over
let head = null, base = 0; const geos = {}, propGeos = {};
const SPHERE = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.4);
const read = ([o, len, n, stride], kind) => { const out = new Uint8Array(n * stride), src = data.subarray(base + o, base + o + len); kind === 'i' ? MeshoptDecoder.decodeIndexBuffer(out, n, stride, src) : MeshoptDecoder.decodeVertexBuffer(out, n, stride, src); return out; };
/* hair and bags keep their shape and ride along; cloth and bellies follow the body under them */
const rides = x => x.kind === 'hair' || x.kind === 'bag';
function geometry(e, skinned, id) {
  const n = e.n, q = new Int16Array(read(e.s.pos).buffer), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = q[i * 4 + k] / 32767 * 2;
  const at = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(new Int8Array(read(e.s.nor).buffer), 4, true), tint: new THREE.BufferAttribute(read(e.s.col), 4, true), kind: new THREE.BufferAttribute(read(e.s.mat), 4, true), auv: new THREE.BufferAttribute(new Uint16Array(read(e.s.uv).buffer), 2, true) };
  if (skinned) { at.skinIndex = new THREE.BufferAttribute(read(e.s.ji), 4); at.skinWeight = new THREE.BufferAttribute(read(e.s.jw), 4, true); }
  if (skinned) reshape(P, at.normal.array, at.skinIndex.array, at.skinWeight.array, [...BONES.map(b => b[0]), ...e.extras.map(x => x.name)], new Set(e.extras.filter(x => rides(x)).map(x => x.name)));
  if (skinned) { const names = [...BONES.map(b => b[0]), ...e.extras.map(x => x.name)], up = Object.fromEntries([...BONES, ...e.extras.map(x => [x.name, x.parent])]), on = names.map(k => { while (k && k !== 'head') k = up[k]; return k ? 1 : 0; }), J = at.skinIndex.array, W = at.skinWeight.array, wt = new Float32Array(n); for (let i = 0; i < n * 4; i++) if (on[J[i]]) wt[i >> 2] += W[i] / 255; shapeHead(id, P, at.normal.array, at.kind.array, wt, 1 + DY); }
  return e.i.map(s => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); let I = new Uint32Array(read(s, 'i').buffer); if (n < 65536) I = Uint16Array.from(I); g.setIndex(new THREE.BufferAttribute(I, 1)); if (skinned) { g.boundingSphere = SPHERE.clone(); g.boundingBox = new THREE.Box3(new THREE.Vector3(-.6, 0, -.6), new THREE.Vector3(.6, 1.9, .6)); } else g.computeBoundingSphere(); return g; });
}
export async function loadCharacters(progress = () => {}) {
  if (head) return progress(1);
  await MeshoptDecoder.ready; const l = new DataView(data.buffer, data.byteOffset).getUint32(0, true); head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + l))); base = 4 + l;
  const img = new Image(); img.src = atlas; await img.decode(); const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; t.needsUpdate = true; setAtlas(t);
  for (const k in head.props) propGeos[k] = geometry(head.props[k], false)[0];
  const ids = Object.keys(head.chars); for (const [i, id] of ids.entries()) { geos[id] = geometry(head.chars[id], true, id); progress((i + 1) / ids.length); if (i % 3 === 2) await new Promise(r => setTimeout(r)); }
}
export const has = id => !!geos[id];
const V = new THREE.Vector3();
export function createCharacter(id) {
  const info = CAST.find(c => c.id === id), e = head.chars[id], object = new THREE.Group(), skin = personMaterial(), bones = {}, rest = {}, list = []; object.name = id;
  const add = (n, p, x, y, z) => { const b = bones[n] = new THREE.Bone(); b.name = n; rest[n] = new THREE.Vector3(x, y, z); b.position.copy(rest[n]); if (p) { b.position.sub(rest[p]); bones[p].add(b); } else object.add(b); list.push(b); };
  for (const [n, p, x, y, z] of BONES) add(n, p, ...restOf(n, x, y, z)); for (const x of e.extras) add(x.name, x.parent, ...restOf(x.name, ...x.pos, rides(x))); bones.head.scale.fromArray(FORM.head);
  const inv = list.map(b => new THREE.Matrix4().makeTranslation(-rest[b.name].x, -rest[b.name].y, -rest[b.name].z)), skeleton = new THREE.Skeleton(list, inv), mesh = new THREE.SkinnedMesh(geos[id][0], skin); mesh.name = id; mesh.castShadow = mesh.receiveShadow = true; mesh.bind(skeleton, new THREE.Matrix4()); mesh.boundingSphere = SPHERE.clone(); object.add(mesh);
  const props = {}; if (e.size) object.userData.size = e.size; for (const k of ['mug', 'phone', 'tablet']) { const kind = e.props?.[k] || k, a = head.props[kind].at, m = props[k] = new THREE.Mesh(propGeos[kind], material); /* one draws from a paper cup, one carries a folder */ m.name = k; m.position.fromArray(a.pos); m.quaternion.fromArray(a.quat); m.position.multiplyScalar(FORM.hand); m.scale.setScalar(FORM.hand); m.castShadow = true; m.visible = false; bones[a.bone].add(m); }
  const face = { blink: 0, talk: 0, mood: 'flat', lookX: 0, lookY: 0, mouth: null, flush: null }, F = new Face(bones.head, e, geos[id], skin); let want = 0, forced = null;
  mesh.onBeforeRender = (r, s, cam) => { if (cam.isPerspectiveCamera) { const d = V.setFromMatrixPosition(mesh.matrixWorld).distanceTo(cam.position) * Math.tan(cam.fov * .00873) / .577; want = d > FAR * (want ? .92 : 1) ? 1 : 0; } };
  object.scale.setScalar(info.h * FORM.tall);
  const extras = e.extras.map(x => ({ name: x.name, parent: x.parent, bone: bones[x.name], kind: x.kind, stiff: x.stiff, damp: x.damp, limit: x.limit }));
  return { id, info: { ...info, size: e.size }, object, bones, rest, extras, props, face, mesh, signature: e.signature || null,
    /* n: 0 full, 1 cheap, null automatic by distance */
    setLod(n) { forced = n; }, updateFace(dt = 1 / 60) { syncLook(); const l = Math.min(forced ?? want, geos[id].length - 1); if (mesh.geometry !== geos[id][l]) mesh.geometry = geos[id][l]; F.update(dt, face, l); }, faceRig: F, dispose() { object.removeFromParent(); skin.dispose(); skeleton.dispose(); F.dispose(); } };
}
