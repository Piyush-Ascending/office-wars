/* The nimbu mirchi over the entrance: thread, seven green chillies, a lemon. Hangs from its own origin and swings a little.
   nimbu = createNimbu(material of the outside); nimbu.update(time) */
import * as THREE from 'three';
import { Pile } from './mesh.js';
const GREEN = ['#3cb832', '#55c93a', '#2fa632'], CAP = '#8fbf3a', V = (x, y, z) => new THREE.Vector3(x, y, z);
/* a tube along a curve whose thickness follows thick(0..1) */
function horn(points, thick, along = 14, round = 9) { const c = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(c, along, 1, round, false), p = g.attributes.position, q = new THREE.Vector3(); for (let i = 0; i <= along; i++) { const m = c.getPointAt(i / along), r = thick(i / along); for (let j = 0; j <= round; j++) { const k = i * (round + 1) + j; q.fromBufferAttribute(p, k).sub(m).multiplyScalar(r).add(m); p.setXYZ(k, q.x, q.y, q.z); } } g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= along; i++) { const a = i * (round + 1), b = a + round; q.fromBufferAttribute(n, a).add(V(n.getX(b), n.getY(b), n.getZ(b))).normalize(); n.setXYZ(a, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z); } return g; }
export function createNimbu(mat, [x, y, z], size = 1) {
  const P = new Pile(), gloss = { rough: .24, glow: .32 }, M = new THREE.Matrix4(), pod = horn([V(-.012, 0, 0), V(.05, .012, 0), V(.12, -.012, 0), V(.165, -.085, 0)], t => .027 * Math.sqrt(Math.min(1, t * 9 + .35)) * Math.pow(Math.max(0, 1 - t * .985), .55) + .001), cap = horn([V(-.022, .002, 0), V(-.008, .003, 0), V(.012, .004, 0)], t => .012 + .0165 * Math.sin(Math.min(1, t * 1.2) * 1.5708), 5), stem = horn([V(-.018, .002, 0), V(-.04, .018, 0), V(-.05, .05, 0)], t => .0052 + .002 * t, 6, 6);
  P.cyl(0, -.70, 0, .0045, .0045, 0, '#17131a', { rough: .9 }, 6); P.geo(new THREE.SphereGeometry(.012, 8, 6), '#17131a', { rough: .9 }, M.makeTranslation(0, -.10, 0));
  for (let i = 0; i < 7; i++) { M.compose(V(0, -.16 - i * .058, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler([.10, -.16, .05, .2, -.08, .14, -.12][i], (i % 2 ? Math.PI : 0) + [.35, -.3, -.5, .45, .15, -.2, .5][i], [.06, -.05, .10, .02, -.08, .08, 0][i])), V(1, 1, 1).multiplyScalar([1, .95, 1.06, .97, 1.04, .94, 1][i])); P.geo(pod, GREEN[i % 3], gloss, M); P.geo(cap, CAP, { rough: .5, glow: .32 }, M); P.geo(stem, CAP, { rough: .5, glow: .32 }, M); }
  /* the lemon: a ball with a nose at both ends */
  const lemon = new THREE.SphereGeometry(1, 18, 14), a = lemon.attributes.position; for (let i = 0; i < a.count; i++) { const t = a.getY(i), nose = Math.pow(Math.abs(t), 26) * .24, r = 1; a.setXYZ(i, a.getX(i) * r * .080, (t + Math.sign(t) * nose) * .082, a.getZ(i) * r * .080); } lemon.computeVertexNormals(); P.geo(lemon, '#ffc814', { rough: .32, glow: .30 }, M.makeTranslation(0, -.70, 0));
  const mesh = new THREE.Mesh(P.done(), mat); mesh.name = 'nimbu mirchi'; mesh.castShadow = true; mesh.receiveShadow = true; mesh.position.set(x, y, z); mesh.scale.setScalar(size);
  return { mesh, update(t) { mesh.rotation.set(Math.sin(t * 1.3 + 1) * .035, Math.sin(t * .47) * .35, Math.sin(t * 1.7) * .055 + Math.sin(t * .61) * .025); } };
}
