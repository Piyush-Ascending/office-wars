/* Shapes for the outside, all written into one mesh: position, normal, colour + roughness, metal + pattern + glow. */
import * as THREE from 'three';
const V = new THREE.Vector3(), M3 = new THREE.Matrix3();
export class Pile {
  constructor() { this.p = []; this.n = []; this.c = []; this.q = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, col, o) { const h = parseInt(col.slice(1), 16); this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(h >> 16, h >> 8 & 255, h & 255, (o?.rough ?? .7) * 255); this.q.push((o?.metal ?? 0) * 255, (o?.pat ?? 0) * 20, (o?.glow ?? 0) * 25, 0); return this.count - 1; }
  geo(g, col, o, m) { const a = g.attributes, b = this.count, k = m && M3.getNormalMatrix(m); for (let i = 0; i < a.position.count; i++) { V.fromBufferAttribute(a.position, i); if (m) V.applyMatrix4(m); const p = [V.x, V.y, V.z]; V.fromBufferAttribute(a.normal, i); if (m) V.applyMatrix3(k).normalize(); this.vert(p, [V.x, V.y, V.z], col, o); } if (g.index) for (const i of g.index.array) this.i.push(b + i); else for (let i = 0; i < a.position.count; i++) this.i.push(b + i); return this; }
  cyl(x, y0, z, r0, r1, y1, col, o, seg = 10) { return this.geo(new THREE.CylinderGeometry(r1, r0, y1 - y0, seg), col, o, new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z)); }
  quad(a, b, c, d, n, col, o) { const v = [a, b, c, d].map(p => this.vert(p, n, col, o)); this.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); return this; }
  flat(x0, z0, x1, z1, y, col, o) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], col, o); }
  /* box with cut edges whose normals make them look round */
  box(x0, y0, z0, x1, y1, z1, col, o, m, r = .02) {
    const h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; r = Math.min(r, ...h.map(v => v * .9)); const k = {}, k3 = m && M3.getNormalMatrix(m), P = [];
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const b = (a + 1) % 3, d = (a + 2) % 3, q = []; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const t = [0, 0, 0], n = [0, 0, 0], g = [0, 0, 0]; t[a] = s * h[a] + c[a]; t[b] = u * (h[b] - r) + c[b]; t[d] = v * (h[d] - r) + c[d]; n[a] = s; g[a] = s; g[b] = u; g[d] = v; V.set(...t); if (m) V.applyMatrix4(m); const pp = [V.x, V.y, V.z]; V.set(...n); if (m) V.applyMatrix3(k3).normalize(); const id = this.vert(pp, [V.x, V.y, V.z], col, o); k[a + ':' + g] = id; P[id] = t; q.push(id); } if (s < 0) q.reverse(); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    const tri = (i, j, l) => { const [a, b, d] = [P[i], P[j], P[l]], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; let w = 0; for (let t = 0; t < 3; t++) w += n[t] * (a[t] + b[t] + d[t] - 3 * c[t]); this.i.push(i, ...(w > 0 ? [j, l] : [l, j])); };
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const u of [1, -1]) for (const v of [1, -1]) { const K = (f, s) => { const g = [0, 0, 0]; g[a] = s; g[b] = u; g[d] = v; return k[f + ':' + g]; }, p = K(b, -1), q = K(b, 1), w = K(d, 1), e = K(d, -1); tri(p, q, w); tri(p, w, e); } }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) tri(k['0:' + [x, y, z]], k['1:' + [x, y, z]], k['2:' + [x, y, z]]); return this;
  }
  done() { const g = new THREE.BufferGeometry(), A = (n, a, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); A('position', new Float32Array(this.p), 3); A('normal', new Float32Array(this.n), 3); A('c4', new Uint8Array(this.c), 4, true); A('q4', new Uint8Array(this.q), 4, false); g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g; }
}
