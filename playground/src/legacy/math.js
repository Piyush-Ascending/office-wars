'use strict';
/* Office Wars engine: a tiny WebGL2 renderer. No libraries.
   Geo builds geometry, Mesh draws many copies of one shape, R draws the frame. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const rgbCache = {};
const rgb = h => rgbCache[h] || (rgbCache[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));

/* ---------- matrices (column-major), taken from a ring so nothing is garbage-collected ---------- */
const matRing = Array.from({ length: 4096 }, () => new Float32Array(16)); let matI = 0;
const newMat = () => matRing[matI++ & 4095];
const setMat = (o, a, b, c, d, e, f, g, h, i, j, k, l, m, n, p, q) => { o[0] = a; o[1] = b; o[2] = c; o[3] = d; o[4] = e; o[5] = f; o[6] = g; o[7] = h; o[8] = i; o[9] = j; o[10] = k; o[11] = l; o[12] = m; o[13] = n; o[14] = p; o[15] = q; return o; };
const mTrans = (x, y, z) => setMat(newMat(), 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1);
const mScale = (x, y, z) => setMat(newMat(), x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1);
const mRotX = a => { const s = Math.sin(a), c = Math.cos(a); return setMat(newMat(), 1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1); };
const mRotY = a => { const s = Math.sin(a), c = Math.cos(a); return setMat(newMat(), c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1); };
const mRotZ = a => { const s = Math.sin(a), c = Math.cos(a); return setMat(newMat(), c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); };
function mMul2(a, b) {
  const o = newMat();
  const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7], a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
  for (let c = 0; c < 16; c += 4) { const x = b[c], y = b[c + 1], z = b[c + 2], w = b[c + 3]; o[c] = a0 * x + a4 * y + a8 * z + a12 * w; o[c + 1] = a1 * x + a5 * y + a9 * z + a13 * w; o[c + 2] = a2 * x + a6 * y + a10 * z + a14 * w; o[c + 3] = a3 * x + a7 * y + a11 * z + a15 * w; }
  return o;
}
const mMul = (a, b, c, d, e, f) => { let m = mMul2(a, b); if (c) m = mMul2(m, c); if (d) m = mMul2(m, d); if (e) m = mMul2(m, e); if (f) m = mMul2(m, f); return m; };
const mPoint = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
function mPersp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return setMat(newMat(), t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0); }
const mOrtho = (s, n, f) => setMat(newMat(), 1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1);
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vAdd = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vLen = a => Math.hypot(a[0], a[1], a[2]);
const vNorm = a => { const l = vLen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vLerp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function mLook(e, dir) {
  const z = vNorm([-dir[0], -dir[1], -dir[2]]), x = vNorm(vCross([0, 1, 0], z)), y = vCross(z, x);
  return setMat(newMat(), x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vDot(x, e), -vDot(y, e), -vDot(z, e), 1);
}

/* ---------- geometry ---------- */
class Geo {
  constructor() { this.v = []; this.c = []; this.i = []; this.n = 0; this.xf = null; }
  vert(x, y, z, nx, ny, nz, col, tint) {
    if (this.xf) {
      const m = this.xf; [x, y, z] = mPoint(m, x, y, z);
      [nx, ny, nz] = vNorm([m[0] * nx + m[4] * ny + m[8] * nz, m[1] * nx + m[5] * ny + m[9] * nz, m[2] * nx + m[6] * ny + m[10] * nz]);
    }
    this.v.push(x, y, z, nx, ny, nz); this.c.push(col[0] * 255, col[1] * 255, col[2] * 255, tint * 255); return this.n++;
  }
  /* corners go counter-clockwise seen from the front */
  quad(a, b, c, d, col, tint = 0) {
    const n = vNorm(vCross(vSub(b, a), vSub(c, a))), k = rgb(col);
    const s = [a, b, c, d].map(p => this.vert(p[0], p[1], p[2], n[0], n[1], n[2], k, tint));
    this.i.push(s[0], s[1], s[2], s[0], s[2], s[3]); return this;
  }
  /* walls, wood, fabric and metal are told apart by colour, so the plan code stays simple */
  box(x0, y0, z0, x1, y1, z1, col, tint = 0) { if (this.mat && !tint) tint = ((this.mat[col] ?? -1) + 1) / 255;
    const q = (a, b, c, d) => this.quad(a, b, c, d, col, tint);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  /* box with rounded corners, centred on cx,cy,cz */
  rbox(cx, cy, cz, w, h, d, r, col, tint = 0, seg = r < .03 ? 0 : 1) { if (this.mat && !tint) tint = ((this.mat[col] ?? -1) + 1) / 255;
    if (!seg || this.low) return this.bevel([cx, cy, cz], [w / 2, h / 2, d / 2], r, rgb(col), tint);
    const half = [w / 2, h / 2, d / 2], inn = half.map(v => Math.max(0, v - r)), k = rgb(col);
    const list = a => { const o = []; for (let s = seg; s >= 0; s--) o.push(-inn[a] - r * Math.tan(s / seg * Math.PI / 4)); for (let s = 0; s <= seg; s++) o.push(inn[a] + r * Math.tan(s / seg * Math.PI / 4)); return o; };
    for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [1, -1]) {
      const A = list(a), B = list(b), base = this.n;
      for (const v of B) for (const u of A) {
        const p = [0, 0, 0]; p[a] = u; p[b] = v; p[c] = s * half[c];
        const q = p.map((x, i) => clamp(x, -inn[i], inn[i])), n = vNorm(vSub(p, q));
        this.vert(cx + q[0] + n[0] * r, cy + q[1] + n[1] * r, cz + q[2] + n[2] * r, n[0], n[1], n[2], k, tint);
      }
      const W = A.length;
      for (let y = 0; y < B.length - 1; y++) for (let x = 0; x < W - 1; x++) {
        const i0 = base + y * W + x, i1 = i0 + 1, i2 = i0 + W, i3 = i2 + 1;
        s > 0 ? this.i.push(i0, i1, i3, i0, i3, i2) : this.i.push(i0, i3, i1, i0, i2, i3);
      }
    }
    return this;
  }
  /* the light version, 44 triangles: one slanted strip per edge, normals flow across it so it still shades round */
  bevel(c, half, r, k, tint) {
    const at = [], inn = half.map(v => Math.max(0, v - r * .78)), id = (a, x, y, z) => at[a * 8 + (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0)];
    for (let a = 0; a < 3; a++) for (let q = 0; q < 8; q++) { const s = [q & 1 ? 1 : -1, q & 2 ? 1 : -1, q & 4 ? 1 : -1], p = s.map((v, i) => c[i] + v * (i === a ? half[i] : inn[i])); at[a * 8 + q] = this.vert(p[0], p[1], p[2], a === 0 ? s[0] : 0, a === 1 ? s[1] : 0, a === 2 ? s[2] : 0, k, tint); }
    const tri = (i, j, l, n) => { const P = v => [this.v[v * 6], this.v[v * 6 + 1], this.v[v * 6 + 2]], N = this.xf ? vAdd(vAdd(P(i), P(j)), P(l)).map((v, x) => v / 3 - mPoint(this.xf, ...c)[x]) : n, A = P(i); vDot(vCross(vSub(P(j), A), vSub(P(l), A)), N) > 0 ? this.i.push(i, j, l) : this.i.push(i, l, j); };
    const g = (a, u, v, x, y, z) => { const o = [0, 0, 0]; o[a] = x; o[u] = y; o[v] = z; return o; };
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const s of [-1, 1]) { const e = (f, y, z) => id(f, ...g(a, u, v, s, y, z)), n = g(a, u, v, s, 0, 0);
      tri(e(a, -1, -1), e(a, 1, -1), e(a, 1, 1), n); tri(e(a, -1, -1), e(a, 1, 1), e(a, -1, 1), n);
      for (const t of [-1, 1]) { const m = g(a, u, v, s, t, 0); tri(e(a, t, -1), e(a, t, 1), e(u, t, 1), m); tri(e(a, t, -1), e(u, t, 1), e(u, t, -1), m); } } }
    for (let q = 0; q < 8; q++) { const s = [q & 1 ? 1 : -1, q & 2 ? 1 : -1, q & 4 ? 1 : -1]; tri(at[q], at[8 + q], at[16 + q], s); }
    return this;
  }
  /* limb: rings of [t along the limb, radius, tint, flatness] */
  tube(rings, seg = 10) {
    const base = this.n;
    rings.forEach(([t, r, tint = 1, ny = 0], j) => { for (let i = 0; i < seg; i++) { const a = i / seg * TAU, l = Math.sqrt(1 - ny * ny); this.vert(Math.sin(a) * r, t, Math.cos(a) * r * 1.06, Math.sin(a) * l, ny, Math.cos(a) * l, [1, 1, 1], tint); if (j) { const q = base + j * seg, k = (i + 1) % seg; this.i.push(q - seg + i, q - seg + k, q + k, q - seg + i, q + k, q + i); } } });
    return this;
  }
  cyl(cx, y0, cz, r0, r1, h, col, tint = 0, seg = 12) {
    const k = rgb(col);
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, b = (i + 1) / seg * TAU, P = (t, r, y) => [cx + Math.sin(t) * r, y, cz + Math.cos(t) * r];
      const p = [P(a, r0, y0), P(b, r0, y0), P(b, r1, y0 + h), P(a, r1, y0 + h)], t = [a, b, b, a];
      const s = p.map((q, j) => this.vert(q[0], q[1], q[2], Math.sin(t[j]), 0, Math.cos(t[j]), k, tint));
      this.i.push(s[0], s[1], s[2], s[0], s[2], s[3]);
      const top = [[cx, y0 + h, cz], p[3], p[2]].map(q => this.vert(q[0], q[1], q[2], 0, 1, 0, k, tint)); this.i.push(...top);
      const bot = [[cx, y0, cz], p[1], p[0]].map(q => this.vert(q[0], q[1], q[2], 0, -1, 0, k, tint)); this.i.push(...bot);
    }
    return this;
  }
}

