/* The face: one mesh laid over the front of the head. A still part, the sculpted skin (nose, eye sockets, cheeks, chin), and a moving part
   (eyes, lids, brows, lips) that is reshaped only when something changes. It uses the people's own material, so skin runs on without a seam. */
import * as THREE from 'three';
import { material } from './material.js';
/* All sizes in head space: metres from the head bone at rest, eyes at y .245, chin near .02. */
const GX = 72, GY = 80, X0 = -.172, X1 = .172, Y0 = .008, Y1 = .368, EY = .243, EX = .080, MY = .100; // sampled skin; eye line, eye distance, mouth line
const C = 13, RI = 18, BC = 9, MC = 15, PX = 27, PY = 32; // columns of lids, points round the iris, brow columns, mouth columns, skin patch
/* one line each: f woman; w, h eye half width and height, tilt outer corner up, lash thickness of the lid line, bt brow half thickness, by brow height, ba brow angle, arch;
   nose size (0: modelled already), nw nose width, lift other relief; mw mouth half width, lip fullness, lipc how far lips differ from skin, age folds beside the nose, top sleepy lids */
const M = { f: 0, w: .0385, h: .0225, tilt: .0010, lash: .0024, bt: .0068, by: .003, ba: 0, arch: .004, nose: 1, nw: 1, lift: 1, mw: .045, lip: 1.02, lipc: .8, age: .15, top: .04, iris: '#3b2417' };
const W = { ...M, f: 1, w: .0400, h: .0250, tilt: .0036, lash: .0034, bt: .0044, by: .004, arch: .0075, nose: .84, nw: .82, mw: .042, lip: 1.36, lipc: 1.2, age: 0, top: 0 };
const PEOPLE = {
  fresher: { ...M, h: .0238, bt: .0062, by: .002, nose: .94, age: 0 }, gamer: { ...M, top: .16, h: .0220, nw: 1.05, bt: .0070 }, achiever: { ...M, w: .0375, bt: .0066, nw: .92, by: .003 },
  fashionista: { ...W, tilt: .0052, lash: .0042, lipc: 1.55, arch: .0095, bt: .0042 }, corporate: { ...W, lipc: 1.3, nose: .9 }, traditional: { ...W, w: .0415, lash: .0040, bt: .0050, iris: '#2f1b12' },
  uncle: { ...M, nose: 0, lift: .5, by: .034, bt: .0088, age: .8, mw: .042, lip: .8 }, lazy: { ...M, top: .24, nw: 1.12, h: .0220, bt: .0072, by: -.001 }, hr: { ...W, by: .009, arch: .0085, bt: .0050, nose: .92, age: .25, lipc: 1.4 },
  survivor: { ...M, top: .13, ba: .06, age: .5, nw: 1.04, bt: .0074 }, intern: { ...W, h: .0254, bt: .0046, nose: .8, lipc: 1.05 }, bro: { ...M, nose: 0, lift: .7, by: .030, bt: .0082, mw: .046, nw: 1.1, age: .3 },
};
/* open: eye height, top/low: lids come down / up 0..1, slant: lids fall outwards(+)/inwards(-), by brow height, ba brow angle (+ = inner end up), bc more arch, bs one brow up;
   mw mouth width factor, mo open, mc corners up, ms one-sided, my height, teeth */
const D = { open: 1, top: 0, low: 0, slant: 0, by: .003, ba: 0, bc: 0, bs: 0, mw: 1, mo: 0, mc: .0016, ms: 0, my: 0, teeth: 0 };
export const MOODS = {
  flat: {}, smile: { low: .22, by: .002, mw: 1.16, mc: .0080 }, laugh: { open: .80, low: .50, by: .005, bc: .3, mw: 1.24, mo: .022, mc: .0110, teeth: 1 }, angry: { top: .20, low: .12, slant: -1, by: -.009, ba: -.30, mw: .94, mc: -.0045 },
  shock: { open: 1.26, by: .013, bc: .5, mw: .74, mo: .021, mc: 0, my: -.003 }, sad: { top: .16, slant: .8, by: .002, ba: .34, mw: .94, mc: -.0062 },
  sleepy: { top: .50, by: -.001, mc: .0004 }, smug: { top: .24, low: .14, by: .001, ba: -.05, bs: .009, mw: 1.06, mc: .0055, ms: .85 },
};
const KEYS = Object.keys(D), g2 = (x, y, a, b, sx, sy) => Math.exp(-(((x - a) / sx) ** 2) - ((y - b) / sy) ** 2), st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* how far the skin rises above the plain head, and the soft shade that goes with it */
function relief(p, x, y) {
  const a = Math.abs(x), fade = st(.150, .105, a) * st(.012, .040, y) * st(.318, .285, y), L = p.lift;
  let h = .0052 * L * st(.145, .09, a) * st(.29, .235, y);                                             // the middle of the face stands a little proud
  h -= .0058 * g2(a, y, .046, .252, .022, .020) * L + .0030 * g2(a, y, .100, .262, .030, .016) * L;    // sockets
  h += .0034 * g2(a, y, EX, EY, .030, .019) * L + .0036 * g2(a, y, .076, .286, .044, .011) * L * (p.f ? .45 : 1); // eyeball, brow bone
  h += .0052 * g2(a, y, .104, .178, .034, .024) * L;                                                   // cheekbone
  h += .0045 * g2(a, y, 0, .102, .042, .022) * L - .0036 * g2(a, y, 0, .070, .030, .009) * L + (p.f ? .0050 : .0074) * g2(a, y, 0, .044, .040, .020) * L; // lips stand out, dip, chin
  let s = 1 - .20 * g2(a, y, .040, .256, .017, .020) * L - .12 * g2(a, y, .084, .270, .034, .009) - .16 * g2(a, y, 0, .074, .026, .008) - .06 * g2(a, y, .094, .148, .03, .02);
  if (p.nose) {
    const t = Math.max(0, Math.min(1, (.268 - y) / .100)), run = st(.283, .245, y) * st(.146, .160, y), wd = (.0095 + .0070 * t * t) * p.nw, rise = (.0060 + .0205 * t ** 1.5) * p.nose; h += rise * run * Math.exp(-((a / wd) ** 2) * .8);
    h += .0085 * p.nose * g2(a, y, 0, .166, .0135 * p.nw, .0105) + .0085 * p.nose * g2(a, y, .0195 * p.nw, .1595, .0085, .0085); h -= .0016 * g2(a, y, 0, .136, .005, .010);
    s -= .50 * g2(a, y, .0105 * p.nw, .1470, .0070, .0044) + .22 * g2(a, y, 0, .1430, .020, .0065) + .13 * g2(a, y, .0315 * p.nw, .163, .007, .013) + .10 * g2(a, y, .020, .225, .008, .028);
  }
  if (p.age) { const fx = .034 + (.158 - y) * .42, e = Math.exp(-(((a - fx) / .0065) ** 2)) * st(.100, .118, y) * st(.166, .146, y); h -= .0022 * p.age * e; s -= .20 * p.age * e; }
  s -= (p.age + p.top) * .22 * g2(a, y, .074, .211, .026, .0065); return [h * fade, 1 - (1 - Math.max(.3, s)) * fade];
}
/* skin of this head, looked at from the front: depth, slope, colour, shade, place in the atlas; one small table per person, kept */
const cache = new WeakMap(), Q = 11; // z nx ny r g b a u v rough shade
function table(mesh, ox, oy, oz, k, p) {
  const geo = mesh.geometry; let t = cache.get(geo); if (t) return t; const A = geo.attributes, I = geo.index.array, P = A.position, N = A.normal, T = A.tint, K = A.kind, V = A.auv, n = P.count, F = new Float32Array(GX * GY * Q).fill(-1), sx = (GX - 1) / (X1 - X0), sy = (GY - 1) / (Y1 - Y0), px = new Float32Array(n), py = new Float32Array(n), pz = new Float32Array(n);
  for (let i = 0; i < n; i++) { px[i] = (P.getX(i) * k + ox - X0) * sx; py[i] = (P.getY(i) * k + oy - Y0) * sy; pz[i] = P.getZ(i) * k + oz; }
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f], b = I[f + 1], c = I[f + 2]; if (pz[a] < .03 || K.getZ(a) < .9 || K.getZ(b) < .9 || K.getZ(c) < .9) continue; const d = (py[b] - py[c]) * (px[a] - px[c]) + (px[c] - px[b]) * (py[a] - py[c]); if (Math.abs(d) < 1e-9) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(px[a], px[b], px[c]) - .001)), x1 = Math.min(GX - 1, Math.floor(Math.max(px[a], px[b], px[c]) + .001)), y0 = Math.max(0, Math.ceil(Math.min(py[a], py[b], py[c]) - .001)), y1 = Math.min(GY - 1, Math.floor(Math.max(py[a], py[b], py[c]) + .001));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((py[b] - py[c]) * (x - px[c]) + (px[c] - px[b]) * (y - py[c])) / d, v = ((py[c] - py[a]) * (x - px[c]) + (px[a] - px[c]) * (y - py[c])) / d, w = 1 - u - v; if (u < -.001 || v < -.001 || w < -.001) continue; const z = pz[a] * u + pz[b] * v + pz[c] * w, o = (y * GX + x) * Q; if (z <= F[o]) continue;
      const m = (B, g) => B[g](a) * u + B[g](b) * v + B[g](c) * w, nz = Math.max(.15, m(N, 'getZ')); F[o] = z; F[o + 1] = m(N, 'getX') / nz; F[o + 2] = m(N, 'getY') / nz; F[o + 3] = m(T, 'getX'); F[o + 4] = m(T, 'getY'); F[o + 5] = m(T, 'getZ'); F[o + 6] = m(T, 'getW'); F[o + 7] = m(V, 'getX'); F[o + 8] = m(V, 'getY'); F[o + 9] = m(K, 'getX');
    }
  }
  const seen = new Uint8Array(GX * GY); for (let i = 0; i < seen.length; i++) seen[i] = F[i * Q] > -.5 ? 1 : 0; F.seen = seen;
  /* no skin seen there (chin corners): take over the neighbour */
  for (let pass = 0; pass < 24; pass++) { let left = 0; for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const o = (y * GX + x) * Q; if (F[o] > -.5) continue; left++; for (const [i, j] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= GX || Y >= GY) continue; const q = (Y * GX + X) * Q; if (F[q] > -.5) { for (let e = 0; e < Q; e++) F[o + e] = F[q + e]; F[o] -= .004; break; } } } if (!left) break; }
  for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const o = (y * GX + x) * Q, X = X0 + x / sx, Y = Y0 + y / sy, h = .0015, r = relief(p, X, Y); F[o] += r[0]; F[o + 1] -= (relief(p, X + h, Y)[0] - relief(p, X - h, Y)[0]) / (2 * h); F[o + 2] -= (relief(p, X, Y + h)[0] - relief(p, X, Y - h)[0]) / (2 * h); F[o + 10] = r[1]; }
  cache.set(geo, F); return F;
}
const out = new Float32Array(Q), hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, WHITE = 2 / 512;
export class Face {
  constructor(head, info) {
    let top = head; while (top.parent) top = top.parent; let body = null; top.traverse(o => { if (o.isSkinnedMesh && !body) body = o; });
    const p = this.p = PEOPLE[body.name] || M, inv = body.skeleton.boneInverses[body.skeleton.bones.indexOf(head)], e = inv.elements; this.k = 1 / e[0]; this.o = [e[12], e[13], e[14]]; this.F = table(body, e[12], e[13], e[14], e[0], p);
    this.eyes = info.eyes !== false; const im = info.mouth || {}; this.rest = { ...D, top: p.top, ba: p.ba, mc: D.mc + (im.mc || 0) * .5 }; this.cur = { ...this.rest }; this.next = 1 + Math.random() * 3; this.shut = 0; this.last = '';
    const I = [], at = this.at = {}; let o = 0, turn = 0; const quad = (a, b, c, d) => turn ? I.push(a, d, b, a, c, d) : I.push(a, b, d, a, d, c), grid = (rows, cols) => { for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = o + r * cols + c; quad(a, a + 1, a + cols, a + cols + 1); } o += rows * cols; };
    for (const s of [0, 1]) {
      turn = s; at['white' + s] = o; if (this.eyes) grid(5, C); turn = 0; at['iris' + s] = o; if (this.eyes) { for (let r = 0; r < 4; r++) for (let i = 0; i < RI; i++) { const j = (i + 1) % RI, a = o + 1 + r * RI; if (r === 0) I.push(o, a + i, a + j); else if (r !== 1) quad(a + i, a + j, a - RI + i, a - RI + j); } o += 1 + RI * 4; }
      at['spark' + s] = o; if (this.eyes) { for (let i = 0; i < 8; i++) I.push(o, o + 1 + i, o + 1 + (i + 1) % 8); o += 9; } turn = s; at['lid' + s] = o; if (this.eyes) grid(6, C); at['under' + s] = o; if (this.eyes) grid(3, C); at['brow' + s] = o; grid(4, BC); turn = 0;
    }
    at.hole = o; grid(5, MC); at.teeth = o; grid(3, MC); at.up = o; turn = 1; grid(4, MC); turn = 0; at.dn = o; grid(4, MC); this.nd = o; this.id = I.length; at.skin = o; const inside = i => { const r = i / PX | 0, c = i % PX, u = c / (PX - 1) * 2 - 1, X = Math.round(((.5 * u + .5 * u * u * u) * .152 - X0) / (X1 - X0) * (GX - 1)), Y = Math.round((.014 + r / (PY - 1) * .304 - Y0) / (Y1 - Y0) * (GY - 1)); for (let j = -2; j < 3; j++) for (let k = -2; k < 3; k++) if (!this.F.seen[(Y + j) * GX + X + k] && Y + j >= 0) return false; return true; };
    for (let r = 0; r < PY - 1; r++) for (let c = 0; c < PX - 1; c++) { const a = r * PX + c; if ([a, a + 1, a + PX, a + PX + 1].every(inside)) quad(o + a, o + a + 1, o + a + PX, o + a + PX + 1); } o += PY * PX; const n = o;
    const g = this.geo = new THREE.BufferGeometry(); this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.T = new Uint8Array(n * 4); this.K = new Uint8Array(n * 4); this.V = new Float32Array(n * 2).fill(WHITE);
    const add = (k, a, s, norm, dyn) => { const b = new THREE.BufferAttribute(a, s, norm); if (dyn) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }; add('position', this.P, 3, false, 1); add('normal', this.N, 3, false, 1); add('tint', this.T, 4, true); add('kind', this.K, 4, true); add('auv', this.V, 2, false); g.setIndex(I);
    /* sculpted skin; its rim dips just under the head */
    for (let r = 0; r < PY; r++) for (let c = 0; c < PX; c++) { const u = c / (PX - 1) * 2 - 1, x = (.5 * u + .5 * u * u * u) * .152, y = .014 + r / (PY - 1) * .304, i = at.skin + r * PX + c, edge = !r || !c || r === PY - 1 || c === PX - 1; this.put(i, x, y, edge ? -.0015 : .0007, 0, 0); const q = this.at_(x, y); this.paint(i, [q[3], q[4], q[5]], q[6] * q[10], q[9] * 255, 1); this.V[i * 2] = q[7]; this.V[i * 2 + 1] = q[8]; }
    this.colours(p, info); this.build(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-e[12], .2 * this.k - e[13], .2 * this.k - e[14]), .3 * this.k);
    const m = this.mesh = new THREE.Mesh(g, material); m.name = 'face'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.matrix.copy(inv); head.add(m);
    /* from far away only eyes, brows and lips */
    const v = new THREE.Vector3(); m.onBeforeRender = (r, s, cam) => { const far = cam.isPerspectiveCamera && v.setFromMatrixPosition(m.matrixWorld).distanceTo(cam.position) * Math.tan(cam.fov * .00873) > 6.2; g.setDrawRange(0, far ? this.id : Infinity); };
  }
  at_(x, y) { const u = Math.max(0, Math.min(GX - 1.001, (x - X0) / (X1 - X0) * (GX - 1))), v = Math.max(0, Math.min(GY - 1.001, (y - Y0) / (Y1 - Y0) * (GY - 1))), i = u | 0, j = v | 0, a = u - i, b = v - j, F = this.F, o = (j * GX + i) * Q, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b, R = GX * Q; for (let k = 0; k < Q; k++) out[k] = F[o + k] * w0 + F[o + Q + k] * w1 + F[o + R + k] * w2 + F[o + R + Q + k] * w3; return out; }
  /* a point on the skin at x, y, raised by off; dx, dy tip its shading */
  put(i, x, y, off, dx, dy) { const u = Math.max(0, Math.min(GX - 1.001, (x - X0) / (X1 - X0) * (GX - 1))), v = Math.max(0, Math.min(GY - 1.001, (y - Y0) / (Y1 - Y0) * (GY - 1))), a = u - (u | 0), b = v - (v | 0), F = this.F, o = ((v | 0) * GX + (u | 0)) * Q, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b, R = o + GX * Q, S = R + Q, q = o + Q;
    const z = F[o] * w0 + F[q] * w1 + F[R] * w2 + F[S] * w3, nx = F[o + 1] * w0 + F[q + 1] * w1 + F[R + 1] * w2 + F[S + 1] * w3, ny = F[o + 2] * w0 + F[q + 2] * w1 + F[R + 2] * w2 + F[S + 2] * w3, l = 1 / Math.sqrt(nx * nx + ny * ny + 1), P = this.P, N = this.N, k = this.k, t = this.o; i *= 3;
    P[i] = (x + nx * l * off - t[0]) * k; P[i + 1] = (y + ny * l * off - t[1]) * k; P[i + 2] = (z + l * off - t[2]) * k; const ax = nx * l + dx, ay = ny * l + dy, m = 1 / Math.sqrt(ax * ax + ay * ay + l * l); N[i] = ax * m; N[i + 1] = ay * m; N[i + 2] = l * m; }
  paint(i, c, ao, rough, skin = 0, hair = 0) { const T = this.T, K = this.K; i *= 4; for (let k = 0; k < 3; k++) T[i + k] = Math.max(0, Math.min(255, c[k] * 255)); T[i + 3] = ao * 255; K[i] = rough; K[i + 1] = 0; K[i + 2] = skin * 255; K[i + 3] = hair * 255; }
  colours(p, info) {
    const at = this.at, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), skin = (x, y) => { const q = this.at_(x, y); return [[q[3], q[4], q[5]], q[6] * q[10]]; }, mul = (c, m) => c.map((v, i) => v * m[i]), brow = hex(info.brow || '#2a2028'), iris = hex(p.iris), lash = mix([.10, .065, .06], brow, .2);
    for (const s of [0, 1]) {
      const sd = s ? -1 : 1; if (this.eyes) {
        for (let r = 0; r < 5; r++) for (let c = 0; c < C; c++) { const u = c / (C - 1) * 2 - 1, k = [.86, .97, 1, .74, .46][r] * (1 - .26 * u * u); this.paint(at['white' + s] + r * C + c, mix([.90, .865, .825], [.80, .60, .55], Math.max(0, (-u - .72) * 2.4)), k, 95); }
        const b = at['iris' + s]; this.paint(b, [.03, .02, .02], .9, 62); for (let r = 0; r < 4; r++) for (let i = 0; i < RI; i++) { const dn = .5 - .5 * Math.sin(i / RI * 6.28318), col = [[.03, .02, .02], mix(iris, [.60, .34, .17], .30 + .40 * dn), mix(iris, [.56, .31, .15], .10 + .32 * dn), mul(iris, [.42, .40, .42])][r]; this.paint(b + 1 + r * RI + i, col, .7 + .3 * dn, 62); }
        for (let i = 0; i < 9; i++) this.paint(at['spark' + s] + i, [1, .98, .95], 1, 30);
        for (let c = 0; c < C; c++) { const u = c / (C - 1) * 2 - 1, x = sd * EX + sd * u * p.w; for (let r = 0; r < 6; r++) { const [k, a] = skin(x, EY + .012 + r * .003), i = at['lid' + s] + r * C + c; if (r < 2) this.paint(i, lash, .9, 175); else this.paint(i, r === 4 ? mul(k, [.80, .73, .70]) : r === 2 ? mul(k, [.84, .78, .76]) : k, r === 4 ? a * .86 : a, 135, 1); } for (let r = 0; r < 3; r++) { const [k, a] = skin(x, EY - .016), i = at['under' + s] + r * C + c; this.paint(i, [mix(k, [.80, .52, .46], .4), mul(k, [.74, .62, .58]), k][r], a * (r === 1 ? .9 : 1), 140, 1); } }
      }
      for (let c = 0; c < BC; c++) for (let r = 0; r < 4; r++) { const u = c / (BC - 1), x = sd * (.032 + u * .084), i = at['brow' + s] + r * BC + c, [k, a] = skin(x, .288 + p.by); if (r === 0 || r === 3) this.paint(i, k, a, 140, 1); else this.paint(i, mix(brow, k, c === 0 ? .55 : c === 1 ? .16 : c === BC - 1 ? .35 : .04), 1, 190); }
    }
    for (let c = 0; c < MC; c++) {
      const u = c / (MC - 1) * 2 - 1, x = u * p.mw, [k, a] = skin(x, MY), rosy = p.f ? [.88, .60, .585] : [.86, .665, .63], lip = mix(k, mul(k, rosy), p.lipc), end = u ** 6; for (let r = 0; r < 5; r++) this.paint(at.hole + r * MC + c, [[.42, .17, .16], [.40, .15, .15], [.24, .08, .08], [.15, .05, .05], [.15, .05, .05]][r], .6, 150); for (let r = 0; r < 3; r++) this.paint(at.teeth + r * MC + c, [.86, .82, .76], [.9, .8, .5][r] * (1 - .35 * u * u), 90);
      const L = [k, mix(mul(lip, [.98, .97, .97]), k, end), mix(mul(lip, [.93, .88, .88]), k, end * .6), mul(lip, [.62, .50, .50])], B = [k, mix(lip, k, .15 + end * .8), mix(mul(lip, [1.06, 1.05, 1.05]), k, end * .6), mul(lip, [.66, .55, .54])]; for (let r = 0; r < 4; r++) { const gl = p.f ? 105 : 130; this.paint(at.up + r * MC + c, L[r], a, r ? gl : 140, 1); this.paint(at.dn + r * MC + c, B[r], a, r ? gl : 140, 1); }
    }
  }
  build(lx, ly) {
    const c = this.cur, p = this.p, at = this.at;
    for (let s = 0; s < 2; s++) {
      const sd = s ? -1 : 1, cx = sd * EX, w = p.w, op = Math.max(0, c.open), hb = p.h * .66;
      if (this.eyes) {
        /* lids: u runs from the inner corner (-1) to the outer one (1); shut, the upper one rests near the lower */
        const low = u => { const e = Math.max(0, 1 - u * u); return -hb * e ** .85 * (1 - .62 * c.low) + p.tilt * u; }, up = u => { const e = Math.max(0, 1 - Math.abs(u + .08 * (1 - u * u)) ** 2.15) ** .72, full = p.h * e * Math.max(.55, Math.min(op, 1.3)), cut = Math.min(.95, c.top + c.slant * u * .22 * (c.top > .02 ? 1 : 0)), t = full * (1 - cut * 1.15), L = low(u); return Math.max(L + .0004, p.tilt * u + (L - p.tilt * u) + (t - (L - p.tilt * u)) * Math.min(1, op * 1.0)); };
        const wb = at['white' + s], lb = at['lid' + s], ub = at['under' + s], full = u => p.h * Math.max(0, 1 - Math.abs(u) ** 2.15) ** .72;
        for (let i = 0; i < C; i++) {
          const u = i / (C - 1) * 2 - 1, x = cx + sd * u * w, a = EY + low(u), b = EY + up(u); for (let r = 0; r < 5; r++) { const t = [0, .3, .62, .86, 1][r]; this.put(wb + r * C + i, x, a + (b - a) * t, .0013, sd * u * .35, (t - .5) * .5); }
          const out = st(-1, 1, u), th = p.lash * (.45 + .75 * out) * (1 - .55 * st(.8, 1, u)), wing = u > .9 ? p.f * .0032 : 0, X = x + sd * wing, B = b + (wing ? .0012 : 0), cr = EY + p.tilt * u + full(u) * (1.02 + .10 * (op - 1)) + .0068, cy = Math.max(B + th + .0022, cr - (1 - Math.min(1, op)) * .002 - c.top * .003);
          this.put(lb + i, X, B - th * .55, .0030, 0, -.2); this.put(lb + C + i, X, B + th * .45, .0036, 0, .2); this.put(lb + 2 * C + i, X, B + th * .45 + .0012, .0030, 0, .10); this.put(lb + 3 * C + i, x, B + (cy - B) * .62 + .0004, .0026, 0, .05); this.put(lb + 4 * C + i, x, cy, .0014, 0, -.15); this.put(lb + 5 * C + i, x, cy + .0030, .0009, 0, 0);
          this.put(ub + i, x, a + .0009, .0022, 0, .5); this.put(ub + C + i, x, a - .0011, .0020, 0, .1); this.put(ub + 2 * C + i, x, a - .0042, .0009, 0, 0);
        }
        /* iris and pupil, cut off by the lids */
        const R = .0182 * (p.f ? 1.08 : 1), ix = cx + lx * .0115 - sd * .0008, iy = EY + .0022 + ly * .0062, ib = at['iris' + s], cut = (i, x, y, off) => { let u = (x - cx) * sd / w; u = Math.max(-.97, Math.min(.97, u)); const a = EY + low(u) + .0003, b = EY + up(u) - .0003; this.put(i, cx + sd * u * w, Math.max(a, Math.min(Math.max(a, b), y)), off, (x - ix) * 10, (y - iy) * 10); };
        cut(ib, ix, iy, .0021); for (let r = 0; r < 4; r++) { const k = [.43, .43, .82, 1][r] * R; for (let i = 0; i < RI; i++) { const a = i / RI * 6.28318; cut(ib + 1 + r * RI + i, ix + Math.cos(a) * k, iy + Math.sin(a) * k, .0021); } }
        const sb = at['spark' + s], hx = ix + .0052, hy = iy + .0050, seen = up((hx - cx) * sd / w) + EY > hy + .0016 && op > .5 ? 1 : 0; for (let i = 0; i < 9; i++) { const a = i / 8 * 6.28318, k = i ? .0024 * seen : 0; this.put(sb + i, hx + Math.cos(a) * k, hy + Math.sin(a) * k * 1.1, seen ? .0027 : -.006, 0, .2); }
      }
      const bb = at['brow' + s], by = .2865 + p.by + c.by + (s ? c.bs : 0) - (this.eyes ? (1 - Math.min(1, op)) * .0015 : 0); for (let i = 0; i < BC; i++) {
        const u = i / (BC - 1), x = sd * (.032 + u * .084 - (c.ba < 0 ? c.ba * -.012 * (1 - u) : 0)), y = by + (p.arch + c.bc * .006) * Math.sin(Math.min(1, u * .98) * Math.PI * .82 + .12) * 1.1 - c.ba * .042 * (u - .5) - .006 * u * u, t = p.bt * (.72 + .55 * Math.sin(Math.min(1, u * 1.35) * Math.PI * .62)) * (1 - .78 * u ** 3);
        this.put(bb + i, x, y - t - .0016, .0009, 0, 0); this.put(bb + BC + i, x, y - t * .72, .0030, 0, -.35); this.put(bb + 2 * BC + i, x, y + t * .72, .0030, 0, .4); this.put(bb + 3 * BC + i, x, y + t + .0016, .0009, 0, 0);
      }
    }
    const my = MY + c.my + (p.nose ? 0 : -.004), mw = p.mw * c.mw, HU = .0062 * p.lip, HL = .0080 * p.lip, sm = Math.max(0, c.mo) / .02; for (let i = 0; i < MC; i++) {
      const u = i / (MC - 1) * 2 - 1, x = u * mw + lx * .001, e = Math.max(0, 1 - u * u), line = my + c.mc * (u * u * 1.35 - .35) + c.ms * c.mc * u * .9 - .0009 * Math.exp(-((u / .2) ** 2)), a = line + c.mo * .26 * e ** .6 + .0004, b = line - c.mo * .80 * e ** .6 - .0004 - .0003 * e, hu = HU * (e ** .8 * (1 - .20 * Math.exp(-((u / .13) ** 2))) + .02) * (1 - .15 * Math.min(1, sm)), hl = HL * (e ** .75 + .02);
      for (let r = 0; r < 5; r++) this.put(at.hole + r * MC + i, x, b - .0008 + (a - b + .0016) * r / 4, .0014, 0, 0);
      const tt = c.teeth > .3 && c.mo > .006 && Math.abs(u) < .9, tl = tt ? Math.min((a - b) * .5, .0072) : 0; for (let r = 0; r < 3; r++) this.put(at.teeth + r * MC + i, x * .95, a + .0004 - tl * (1 - r / 2), tt ? .0021 : -.004, 0, 0);
      this.put(at.up + i, x * 1.02, a + hu + .0022, .0009, 0, 0); this.put(at.up + MC + i, x, a + hu, .0020, 0, .05); this.put(at.up + 2 * MC + i, x, a + hu * .42, .0040, 0, -.30); this.put(at.up + 3 * MC + i, x, a, .0024, 0, -.8);
      this.put(at.dn + i, x * 1.01, b - hl - .0026, .0009, 0, 0); this.put(at.dn + MC + i, x * .98, b - hl, .0022, 0, -.30); this.put(at.dn + 2 * MC + i, x, b - hl * .42, .0048, 0, .28); this.put(at.dn + 3 * MC + i, x, b, .0024, 0, .8);
    }
    for (const k of ['position', 'normal']) { const a = this.geo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.nd * 3); a.needsUpdate = true; }
  }
  update(dt, f) {
    /* blinking by itself: every few seconds, sometimes twice */
    this.next -= dt; if (this.next < 0) { this.shut = 1; this.next = Math.random() < .18 ? .22 : 1.8 + Math.random() * 4; if (f.mood === 'sleepy') this.next *= .7; }
    this.shut = Math.max(0, this.shut - dt / .17); const auto = Math.sin(Math.min(1, this.shut) * Math.PI), bl = Math.min(1, Math.max(f.blink || 0, auto > .02 ? auto : 0)), want = MOODS[f.mood] || MOODS.flat, k = 1 - Math.exp(-dt * 14), T = this.tgt ||= {}, R = this.rest;
    for (const q of KEYS) { const v = q in want ? (q === 'top' ? Math.max(want[q], R[q]) : q === 'ba' ? want[q] + R[q] : want[q]) : R[q]; T[q] = (T[q] ?? v) + (v - (T[q] ?? v)) * k; if (Math.abs(T[q] - v) < 1e-5) T[q] = v; this.cur[q] = T[q]; }
    const c = this.cur, t = Math.max(0, Math.min(1, f.talk || 0)); if (t > .02) { c.mw *= 1 - .10 * t; c.mo = Math.max(c.mo * .7, .0015 + .0135 * t); if (t > .35) c.teeth = 1; }
    if (bl > .01) { c.open *= 1 - bl; c.by -= .0012 * bl; }
    const lx = this.lx = (this.lx || 0) + ((f.lookX || 0) - (this.lx || 0)) * k, ly = this.ly = (this.ly || 0) + ((f.lookY || 0) - (this.ly || 0)) * k;
    let key = ''; for (const q of KEYS) key += Math.round(c[q] * 4000) + ','; key += Math.round(lx * 100) + ',' + Math.round(ly * 100); if (key !== this.last) { this.last = key; this.build(lx, ly); }
  }
  dispose() { this.geo.dispose(); }
}
