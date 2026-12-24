/* Eyes, brows and mouth: one small mesh laid on the face, reshaped only when something changes. */
import * as THREE from 'three';
import { HEAD } from './rig.js';
import { faceMaterial } from './material.js';
const E = 22, R = 3, B = 8, M = 11, EW = .0195, EH = .050; // eye outline, eye rings, brow columns, mouth columns
/* open: eye height, top/low: lids cut in 0..1, bend: + arches up (laughing), slant: lids fall outwards(+)/inwards(-), wide: eye size;
   brow: 0 hidden 1 shown, by: brow height, ba: angle (+ = inner end up); mw half width, mo open, mc curve, ms one-sided, my height, teeth */
const D = { open: 1, top: 0, low: 0, bend: 0, slant: 0, wide: 1, brow: 0, by: 0, ba: 0, bc: .3, mw: 0, mo: 0, mc: 0, ms: 0, my: 0, teeth: 0 };
export const MOODS = {
  flat: {}, smile: { low: .16, mw: .030, mc: .011, brow: 0 }, laugh: { open: .30, bend: 1, mw: .038, mo: .030, mc: .016, teeth: 1, my: -.004 }, angry: { top: .24, slant: -1, brow: 1, by: -.012, ba: -.42, mw: .022, mc: -.007 },
  shock: { open: 1.12, wide: 1.12, brow: 1, by: .016, ba: .05, bc: .8, mw: .013, mo: .034, my: -.008 }, sad: { open: .92, top: .12, slant: .9, brow: 1, by: .004, ba: .40, mw: .021, mc: -.010 },
  sleepy: { open: 1, top: .55, brow: 0, mw: .012, mc: -.002 }, smug: { top: .34, low: .06, brow: 1, by: .004, ba: -.10, mw: .026, mc: .008, ms: .9 },
};
const KEYS = Object.keys(D), tmp = [0, 0, 0];
export class Face {
  constructor(head, info) {
    this.z = info.faceZ; this.eyes = info.eyes !== false; this.rest = { ...D, ...(info.mouth || {}) }; this.cur = { ...this.rest }; this.info = info; this.next = 1 + Math.random() * 3; this.shut = 0; this.last = '';
    const eye = 2 * (E * R + 1), hi = 2 * 9, brow = 2 * B * 2, mouth = M * 2, teeth = M * 2, n = eye + hi + brow + mouth + teeth, I = [], col = new Float32Array(n * 3), c = new THREE.Color(); this.n = n;
    const paint = (a, b, hex) => { c.set(hex); for (let i = a; i < b; i++) c.toArray(col, i * 3); }; let o = 0; this.at = {};
    this.at.eye = o; for (let s = 0; s < 2; s++) { const b = o + s * (E * R + 1), m = b + E * R; for (let r = 0; r < R; r++) for (let i = 0; i < E; i++) { const j = (i + 1) % E; if (r < R - 1) I.push(b + r * E + i, b + r * E + j, b + (r + 1) * E + j, b + r * E + i, b + (r + 1) * E + j, b + (r + 1) * E + i); else I.push(b + r * E + i, b + r * E + j, m); } } paint(o, o += eye, '#120e13');
    this.at.hi = o; for (let s = 0; s < 2; s++) for (let i = 0; i < 8; i++) I.push(o + s * 9 + 8, o + s * 9 + i, o + s * 9 + (i + 1) % 8); paint(o, o += hi, '#d9d2e6');
    const strip = (k) => { for (let i = 0; i < k - 1; i++) { const a = o + i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } };
    this.at.brow = o; strip(B); o += B * 2; strip(B); o += B * 2; paint(this.at.brow, o, info.brow || '#2a2028'); this.at.mouth = o; strip(M); paint(o, o += M * 2, info.lip || '#7c3f38'); this.at.teeth = o; strip(M); paint(o, o += M * 2, '#fff7f2');
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.nn = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nn, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .25, .2), .3);
    this.col = col; this.mesh = new THREE.Mesh(g, faceMaterial); this.mesh.name = 'face'; this.mesh.receiveShadow = false; head.add(this.mesh); this.build(0, 0);
  }
  /* face depth at x, y in head space */
  depth(x, y) { const u = Math.max(0, Math.min(18.999, (x + .19) / .38 * 19)), v = Math.max(0, Math.min(18.999, (y - .06) / .38 * 19)), i = u | 0, j = v | 0, a = u - i, b = v - j, z = this.z, k = j * 20 + i; return ((z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + 20] * (1 - a) + z[k + 21] * a) * b) * 1e-4; }
  put(i, x, y, off, dx, dy) { const z = this.depth(x, y), h = .006, nx = (this.depth(x - h, y) - this.depth(x + h, y)) / (2 * h), ny = (this.depth(x, y - h) - this.depth(x, y + h)) / (2 * h), l = 1 / Math.hypot(nx, ny, 1); i *= 3; this.p[i] = x + nx * l * off; this.p[i + 1] = y + ny * l * off; this.p[i + 2] = z + l * off; const ax = nx * l + dx, ay = ny * l + dy, m = 1 / Math.hypot(ax, ay, l); this.nn[i] = ax * m; this.nn[i + 1] = ay * m; this.nn[i + 2] = l * m; }
  build(lx, ly) {
    const c = this.cur, eyY = HEAD.eyeY - 1 + ly * .010, w0 = EW * c.wide;
    for (let s = 0; s < 2; s++) {
      const sd = s ? -1 : 1, cx = sd * HEAD.eyeX + lx * .012, b = this.at.eye + s * (E * R + 1), h = EH * c.open * c.wide, w = w0 * (1 + (1 - Math.min(1, c.open)) * .55), thin = .0042;
      const lid = (x, y) => { const u = x / w, sl = c.slant * sd * u * .22, top = h * (1 - 2 * c.top - sl * (c.top > 0 ? 1 : 0)), low = -h * (1 - 2 * c.low); let v = Math.min(Math.max(y, low), Math.max(top, low + thin * 2)); return v + c.bend * .014 * (1 - 1.6 * u * u); };
      if (!this.eyes) { for (let i = 0; i <= E * R; i++) this.put(b + i, cx, eyY, -.02, 0, 0); for (let i = 0; i < 9; i++) this.put(this.at.hi + s * 9 + i, cx, eyY, -.02, 0, 0); continue; }
      for (let r = 0; r < R; r++) { const k = [1, .86, .5][r], off = [-.001, .0045, .0075][r]; for (let i = 0; i < E; i++) { const a = i / E * 6.28318, ca = Math.cos(a), sa = Math.sin(a), x = Math.sign(ca) * Math.abs(ca) ** .92 * w, y = Math.sign(sa) * Math.abs(sa) ** .72 * h, f = [1.1, .7, .3][r]; this.put(b + r * E + i, cx + x * k, eyY + lid(x, y) * (r ? (k + (1 - k) * 0) : 1), off * Math.min(1, .35 + h / EH), ca * f, sa * f * .6); } }
      this.put(b + E * R, cx, eyY + lid(0, 0) * .9, .0082 * Math.min(1, .35 + h / EH), 0, 0);
      const vis = c.open > .7 && c.top < .3 ? 1 : 0, hx = cx - w * .22 + lx * .002, hy = eyY + h * .50; for (let i = 0; i < 9; i++) { const a = i / 8 * 6.28318, q = i < 8 ? 1 : 0; this.put(this.at.hi + s * 9 + i, hx + Math.cos(a) * .0034 * q * vis, hy + Math.sin(a) * .0072 * q * vis, vis ? .0098 : -.02, 0, .2); }
      const br = this.at.brow + s * B * 2, bw = .030 * c.brow, by = eyY + EH * c.wide + .020 + c.by; for (let i = 0; i < B; i++) { const u = i / (B - 1) * 2 - 1, x = u * bw, out = u * sd, y = by - out * bw * c.ba * -1 * -1 + c.bc * .010 * (1 - u * u), t = .0056 * c.brow * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 4) + .02); this.put(br + i * 2, cx + x, y - t, c.brow > .05 ? .004 : -.02, 0, -.6); this.put(br + i * 2 + 1, cx + x, y + t, c.brow > .05 ? .004 : -.02, 0, .6); }
    }
    const my = .128 + c.my, mw = Math.max(c.mw, 0), on = mw > .003; for (let i = 0; i < M; i++) {
      const u = i / (M - 1) * 2 - 1, x = u * mw + lx * .006, e = Math.sqrt(Math.max(0, 1 - u * u)), bow = c.mc * (u * u - .5) + c.ms * c.mc * u * .8, t = .0026 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 5) + .02), up = c.mo * .28 * e * (1 - Math.min(1, c.mc * 60)), dn = c.mo * e;
      this.put(this.at.mouth + i * 2, x, my + bow - dn - t, on ? .0022 : -.02, 0, 0); this.put(this.at.mouth + i * 2 + 1, x, my + bow + up + t, on ? .0022 : -.02, 0, 0);
      const tt = c.teeth * Math.min(1, c.mo / .02), v = on && tt > .3 && Math.abs(u) < .9; this.put(this.at.teeth + i * 2, x * .94, my + bow - Math.min(dn * .45, .009), v ? .0034 : -.02, 0, 0); this.put(this.at.teeth + i * 2 + 1, x * .94, my + bow + up - .0004, v ? .0034 : -.02, 0, 0);
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  update(dt, f) {
    /* blinking by itself: every few seconds, sometimes twice */
    this.next -= dt; if (this.next < 0) { this.shut = 1; this.next = Math.random() < .18 ? .22 : 1.8 + Math.random() * 4; if (f.mood === 'sleepy') this.next *= .7; }
    this.shut = Math.max(0, this.shut - dt / .16); const auto = Math.sin(Math.min(1, this.shut) * Math.PI), bl = Math.max(f.blink || 0, auto > .02 ? auto : 0), want = MOODS[f.mood] || MOODS.flat, k = 1 - Math.exp(-dt * 16), T = this.tgt ||= {};
    for (const q of KEYS) { const v = want[q] ?? this.rest[q]; T[q] = (T[q] ?? v) + (v - (T[q] ?? v)) * k; if (Math.abs(T[q] - v) < 1e-4) T[q] = v; this.cur[q] = T[q]; }
    const c = this.cur, t = Math.max(0, Math.min(1, f.talk || 0)); if (t > .02) { c.mw = Math.max(c.mw, .017) + .006 * t; c.mo = Math.max(c.mo * .6, .004 + .022 * t); if (c.mc < .003 && c.mc > -.003) c.mc = .003; }
    if (bl > .01) { const o = c.open * (1 - bl) + .06 * bl; c.open = o; c.top *= 1 - bl; c.low *= 1 - bl; }
    const lx = this.lx = (this.lx || 0) + ((f.lookX || 0) - (this.lx || 0)) * k, ly = this.ly = (this.ly || 0) + ((f.lookY || 0) - (this.ly || 0)) * k;
    let key = ''; for (const q of KEYS) key += Math.round(c[q] * 2000) + ','; key += Math.round(lx * 200) + ',' + Math.round(ly * 200); if (key !== this.last) { this.last = key; this.build(lx, ly); }
  }
  dispose() { this.geo.dispose(); }
}
