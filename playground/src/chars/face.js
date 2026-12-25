/* Eyes, brows and mouth: one small mesh laid on the face, reshaped only when something changes. */
import * as THREE from 'three';
import { HEAD } from './rig.js';
import { faceMaterial } from './material.js';
const E = 22, R = 3, B = 8, M = 13, G = 5, L = 16, EW = .0195, EH = .050; // eye outline, eye rings, brow columns, mouth columns, teeth in a row, sunglass outline
/* open: eye height, top/low: lids cut in 0..1, bend: + arches up (laughing), slant: lids fall outwards(+)/inwards(-), wide: eye size, hs: size of the light in the eye;
   brow: 0 hidden 1 shown, by: brow height, ba: angle (+ = inner end up), bc: arch, bt: thickness, bs: one brow up, the other down;
   mw half width, mo open, mc curve, ms one-sided, mx sideways, my height, box: corners square, teeth: upper row, grit: both rows clenched, tongue; shades 0..1 sunglasses slide down; ex, ey: where the eyes go */
const D = { open: 1, top: 0, low: 0, bend: 0, slant: 0, wide: 1, hs: 1, brow: 0, by: 0, ba: 0, bc: .3, bt: 1, bs: 0, mw: 0, mo: 0, mc: 0, ms: 0, mx: 0, my: 0, box: 0, teeth: 0, grit: 0, tongue: 0, shades: 0, ex: 0, ey: 0 };
export const MOODS = {
  flat: {}, smile: { low: .10, mw: .042, mc: .024, by: .006 },
  laugh: { open: .34, bend: 1.25, brow: 1, by: .012, bc: .9, bt: 1.2, mw: .058, mo: .056, mc: .024, teeth: 1, tongue: 1, my: .010 },
  excited: { open: 1.06, wide: 1.10, hs: 1.7, brow: 1, by: .013, bc: 1.1, bt: 1.35, mw: .060, mo: .062, mc: .024, teeth: 1, tongue: 1, my: .012 },
  angry: { top: .20, slant: -1, brow: 1, by: -.020, ba: -.50, bc: 0, bt: 2, mw: .050, mo: .036, mc: -.010, box: 1, grit: 1, my: .000 },
  furious: { wide: 1.08, top: .20, slant: -1.3, hs: .6, brow: 1, by: -.020, ba: -.68, bc: 0, bt: 2.5, mw: .066, mo: .050, mc: -.012, box: 1, grit: 1, my: -.004 },
  annoyed: { top: .30, slant: -.5, brow: 1, by: -.020, ba: -.30, bc: 0, bt: 1.8, bs: .003, mw: .026, mc: -.012, ms: .5, mx: .006 },
  shock: { open: 1.12, wide: 1.2, hs: 1.3, brow: 1, by: .026, ba: .10, bc: 1, bt: 1.35, mw: .021, mo: .046, my: .004 },
  sad: { open: .94, top: .10, slant: 1, hs: 1.4, brow: 1, by: .004, ba: .50, bc: .2, bt: 1.6, mw: .028, mc: -.018, ey: -.3 },
  sleepy: { top: .56, brow: 1, by: .000, ba: .14, bc: .5, bt: 1.2, mw: .013, mo: .010, my: -.003 },
  smug: { top: .36, low: .05, brow: 1, by: .002, ba: -.16, bs: .009, bt: 1.6, mw: .034, mc: .013, ms: .95, mx: .008 },
  thinking: { top: .06, brow: 1, by: .006, ba: -.04, bs: .014, bt: 1.6, bc: .6, mw: .024, mc: .006, ms: 2.2, mx: .014, ex: .75, ey: .8 },
  blush: { open: .32, bend: 1.05, brow: 1, by: .010, ba: .34, bc: .5, bt: 1.3, mw: .026, mc: .016 },
  /* eyes squeezed shut, brows pressed down, teeth clenched */
  hurt: { open: .20, wide: 1.18, bend: -.85, slant: -1, hs: 0, brow: 1, by: -.030, ba: -.52, bc: 0, bt: 2.2, mw: .058, mo: .044, mc: -.014, box: 1, grit: 1, my: .000 },
  dazed: { top: .34, slant: .5, hs: .6, brow: 1, by: .010, ba: .30, bs: .010, bc: .4, bt: 1.4, mw: .026, mo: .020, mx: .008, ms: .8, my: -.002, tongue: 1, ex: .5, ey: -.4 },
  cool: { shades: 1, brow: 1, by: .026, bs: .006, bt: 1.7, mw: .040, mc: .016, ms: .75, mx: .006 },
};
/* how the skin joins in: [pink cheeks, red rising through the head] */
export const FLUSH = { smile: [.22, 0], laugh: [.50, 0], excited: [.50, 0], blush: [1, 0], smug: [.15, 0], annoyed: [0, .22], angry: [0, .55], furious: [0, 1], shock: [0, 0], hurt: [.35, .40], dazed: [.30, .10] };
const KEYS = Object.keys(D), DARK = [.110, .013, .017];
export class Face {
  constructor(head, info) {
    this.z = info.faceZ; this.eyes = info.eyes !== false; this.rest = { ...D, ...(info.mouth || {}) }; this.cur = { ...this.rest }; this.info = info; this.next = 1 + Math.random() * 3; this.shut = 0;
    const eye = 2 * (E * R + 1), hi = 2 * 9, brow = 2 * B * 2, mouth = M * 2, teeth = M * 2, grit = G * 2 * 4, shades = 2 * (L * 2 + 1) + 4 + 8 + 8, n = eye + hi + brow + mouth * 2 + teeth + grit + shades, I = [], col = new Float32Array(n * 3), c = new THREE.Color(); this.n = n;
    const paint = (a, b, hex) => { c.set(hex); for (let i = a; i < b; i++) c.toArray(col, i * 3); }; let o = 0; this.at = {};
    this.at.eye = o; for (let s = 0; s < 2; s++) { const b = o + s * (E * R + 1), m = b + E * R; for (let r = 0; r < R; r++) for (let i = 0; i < E; i++) { const j = (i + 1) % E; if (r < R - 1) I.push(b + r * E + i, b + r * E + j, b + (r + 1) * E + j, b + r * E + i, b + (r + 1) * E + j, b + (r + 1) * E + i); else I.push(b + r * E + i, b + r * E + j, m); } } paint(o, o += eye, '#120e13');
    this.at.hi = o; for (let s = 0; s < 2; s++) for (let i = 0; i < 8; i++) I.push(o + s * 9 + 8, o + s * 9 + i, o + s * 9 + (i + 1) % 8); paint(o, o += hi, '#efe9f8');
    const strip = (k) => { for (let i = 0; i < k - 1; i++) { const a = o + i * 2; I.push(a, a + 3, a + 1, a, a + 2, a + 3); } }, quad = () => { I.push(o, o + 1, o + 2, o, o + 2, o + 3); o += 4; };
    this.at.brow = o; strip(B); o += B * 2; strip(B); o += B * 2; paint(this.at.brow, o, info.brow || '#2a2028'); this.at.mouth = o; strip(M); paint(o, o += M * 2, info.lip || '#6a302b'); this.lip = c.toArray();
    this.at.tongue = o; strip(M); paint(o, o += M * 2, '#e2495c'); this.at.teeth = o; strip(M); paint(o, o += M * 2, '#fff7f2'); this.at.grit = o; for (let i = 0; i < G * 2; i++) quad(); paint(this.at.grit, o, '#fff7f2');
    this.at.shades = o; for (let s = 0; s < 2; s++) { const b = o; for (let i = 0; i < L; i++) { const j = (i + 1) % L; I.push(b + i, b + j, b + L + j, b + i, b + L + j, b + L + i, b + L + i, b + L + j, b + L * 2); } o += L * 2 + 1; } quad(); quad(); quad(); paint(this.at.shades, o, '#0f0c12'); this.at.glint = o; quad(); quad(); paint(this.at.glint, o, '#6b5f8e');
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.nn = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nn, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .25, .2), .3);
    this.col = col; this.mesh = new THREE.Mesh(g, faceMaterial); this.mesh.name = 'face'; this.mesh.receiveShadow = false; head.add(this.mesh); this.build(0, 0);
  }
  /* face depth at x, y in head space */
  depth(x, y) { const u = Math.max(0, Math.min(18.999, (x + .19) / .38 * 19)), v = Math.max(0, Math.min(18.999, (y - .06) / .38 * 19)), i = u | 0, j = v | 0, a = u - i, b = v - j, z = this.z, k = j * 20 + i; return ((z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + 20] * (1 - a) + z[k + 21] * a) * b) * 1e-4; }
  put(i, x, y, off, dx, dy) { const z = this.depth(x, y), h = .006, nx = (this.depth(x - h, y) - this.depth(x + h, y)) / (2 * h), ny = (this.depth(x, y - h) - this.depth(x, y + h)) / (2 * h), l = 1 / Math.hypot(nx, ny, 1); i *= 3; this.p[i] = x + nx * l * off; this.p[i + 1] = y + ny * l * off; this.p[i + 2] = z + l * off; const ax = nx * l + dx, ay = ny * l + dy, m = 1 / Math.hypot(ax, ay, l); this.nn[i] = ax * m; this.nn[i + 1] = ay * m; this.nn[i + 2] = l * m; }
  hide(a, n, x, y) { for (let i = 0; i < n; i++) this.put(a + i, x, y, -.02, 0, 0); }
  build(lx, ly) {
    const c = this.cur, eyY = HEAD.eyeY - 1 + ly * .010, w0 = EW * c.wide;
    for (let s = 0; s < 2; s++) {
      const sd = s ? -1 : 1, cx = sd * HEAD.eyeX + lx * .012, b = this.at.eye + s * (E * R + 1), h = EH * Math.max(.03, c.open) * c.wide, w = w0 * (1 + (1 - Math.min(1, c.open)) * .55), thin = .0042;
      const lid = (x, y) => { const u = x / w, sl = c.slant * sd * u * .22, top = h * (1 - 2 * c.top - sl * (c.top > 0 ? 1 : 0)), low = -h * (1 - 2 * c.low); let v = Math.min(Math.max(y, low), Math.max(top, low + thin * 2)); return v + c.bend * .014 * (1 - 1.6 * u * u); };
      const br = this.at.brow + s * B * 2, bw = .033 * Math.max(0, c.brow), by = eyY + EH * c.wide + .020 + c.by + sd * c.bs + (this.eyes ? 0 : .012), up = c.brow > .05 ? .0045 : -.02; for (let i = 0; i < B; i++) { const u = i / (B - 1) * 2 - 1, x = u * bw, out = u * sd, y = by - out * bw * c.ba + c.bc * .010 * (1 - u * u), t = .0070 * c.bt * (1 - .26 * out) * Math.max(0, c.brow) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 6) + .02); this.put(br + i * 2, cx + x, y - t, up, 0, -.6); this.put(br + i * 2 + 1, cx + x, y + t, up, 0, .6); }
      if (!this.eyes || c.shades > .75) { this.hide(b, E * R + 1, cx, eyY); this.hide(this.at.hi + s * 9, 9, cx, eyY); continue; }
      for (let r = 0; r < R; r++) { const k = [1, .86, .5][r], off = [-.001, .0045, .0075][r]; for (let i = 0; i < E; i++) { const a = i / E * 6.28318, ca = Math.cos(a), sa = Math.sin(a), x = Math.sign(ca) * Math.abs(ca) ** .92 * w, y = Math.sign(sa) * Math.abs(sa) ** .72 * h, f = [1.1, .7, .3][r]; this.put(b + r * E + i, cx + x * k, eyY + lid(x, y) * (r ? k : 1), off * Math.min(1, .35 + h / EH), ca * f, sa * f * .6); } }
      this.put(b + E * R, cx, eyY + lid(0, 0) * .9, .0082 * Math.min(1, .35 + h / EH), 0, 0);
      const vis = c.open > .7 && c.top < .3 ? Math.min(1.8, c.hs) : 0, hx = cx - w * .22 + lx * .002, hy = eyY + h * (c.top > .1 ? .22 : .50); for (let i = 0; i < 9; i++) { const a = i / 8 * 6.28318, q = i < 8 ? 1 : 0; this.put(this.at.hi + s * 9 + i, hx + Math.cos(a) * .0036 * q * vis, hy + Math.sin(a) * .0074 * q * vis, vis ? .0098 : -.02, 0, .2); }
    }
    /* mouth: one curve for its upper and one for its lower edge; teeth and tongue sit between them */
    const my = .128 + c.my, mw = Math.max(c.mw, 0), mo = Math.max(0, c.mo), on = mw > .003, pw = 2 + 6 * Math.max(0, c.box), mid = c.mx + lx * .006, flatTop = c.box > .5 ? .5 : .28 * (1 - Math.min(1, Math.max(0, c.mc) * 60));
    const bow = u => c.mc * (u * u - .5) + c.ms * c.mc * u * .8, edge = u => Math.sqrt(Math.max(0, 1 - Math.abs(u) ** pw)), up = u => my + bow(u) + mo * flatTop * edge(u), dn = u => my + bow(u) - mo * (c.box > .5 ? .5 : 1) * edge(u);
    { const k = Math.min(1, mo / .012), col = this.col, a = this.at.mouth * 3; for (let i = 0; i < M * 6; i += 3) for (let j = 0; j < 3; j++) col[a + i + j] = this.lip[j] + (DARK[j] - this.lip[j]) * k; if (k !== this.dark) { this.dark = k; this.geo.attributes.color.needsUpdate = true; } }
    for (let i = 0; i < M; i++) {
      const u = i / (M - 1) * 2 - 1, x = mid + u * mw, t = .0044 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 5) + .02), U = up(u), N = dn(u), deep = mo * .055, o = on ? .0024 + deep : -.02; this.put(this.at.mouth + i * 2, x, N - t, o, 0, 0); this.put(this.at.mouth + i * 2 + 1, x, U + t, o, 0, 0);
      const v = c.teeth > .3 && c.grit < .5 && mo > .012, tt = v && Math.abs(u) < .93 ? .0036 + deep : -.02; this.put(this.at.teeth + i * 2, mid + u * mw * .94, U - Math.min((U - N) * .45, .0115), tt, 0, 0); this.put(this.at.teeth + i * 2 + 1, mid + u * mw * .94, U - .0004, tt, 0, 0);
      const q = u * .68, g = c.tongue > .3 && mo > .015 ? .0031 + deep : -.02, low = dn(q), h = (up(q) - low) * .46 * Math.sqrt(Math.max(0, 1 - u * u)); this.put(this.at.tongue + i * 2, mid + q * mw, low + .0006, g, 0, 0); this.put(this.at.tongue + i * 2 + 1, mid + q * mw, low + .0006 + h, g, 0, .4);
    }
    if (on && c.grit > .5 && mo > .008) for (let i = 0; i < G; i++) { const z = .0038 + mo * .055, a = -.93 + i * 1.86 / G + .025, b = a + 1.86 / G - .05; for (let r = 0; r < 2; r++) { const o = this.at.grit + (i * 2 + r) * 4, at = (u, k) => { const U = up(u) - .0008, N = dn(u) + .0008; return N + (U - N) * (r ? .55 + .45 * k : .45 * k); }; this.put(o, mid + a * mw, at(a, 0), z, 0, 0); this.put(o + 1, mid + b * mw, at(b, 0), z, 0, 0); this.put(o + 2, mid + b * mw, at(b, 1), z, 0, 0); this.put(o + 3, mid + a * mw, at(a, 1), z, 0, 0); } }
    else this.hide(this.at.grit, G * 8, 0, my);
    this.glasses(c, eyY);
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  /* sunglasses that drop into place */
  glasses(c, eyY) {
    const a = this.at.shades, n = this.n - a; if (c.shades < .04 || !this.eyes) { if (this.worn !== 0) { this.worn = 0; this.hide(a, n, 0, .24); } return; } this.worn = 1;
    const k = Math.min(1.1, c.shades), y0 = eyY - .002 + (1 - k) * .13, off = .036, W = .064, H = .044, set = (i, x, y, z, dx, dy) => this.put(i, Math.max(-.185, Math.min(.185, x)), y, z, dx, dy);
    for (let s = 0; s < 2; s++) { const sd = s ? -1 : 1, b = a + s * (L * 2 + 1), cx = sd * .079; for (let i = 0; i < L; i++) { const t = i / L * 6.28318, ca = Math.cos(t), sa = Math.sin(t), x = Math.sign(ca) * Math.abs(ca) ** .55 * W, y = Math.sign(sa) * Math.abs(sa) ** .6 * H * (sa < 0 ? 1 - .10 * ca * sd * -1 : 1) + (sa > 0 ? .004 * ca * sd : 0); set(b + i, cx + x, y0 + y, off - .006, ca, sa); set(b + L + i, cx + x * .92, y0 + y * .9, off, ca * .25, sa * .25); } set(b + L * 2, cx, y0, off + .003, 0, 0); }
    let o = a + 2 * (L * 2 + 1); for (const [x0, x1, y, h] of [[-.024, .024, .014, .006], [.128, .185, .016, .006], [-.185, -.128, .016, .006]]) { set(o, x0, y0 + y - h, off - .001, 0, -.4); set(o + 1, x1, y0 + y - h, off - .001, 0, -.4); set(o + 2, x1, y0 + y + h, off - .001, 0, .6); set(o + 3, x0, y0 + y + h, off - .001, 0, .6); o += 4; }
    for (let s = 0; s < 2; s++) { const x = (s ? -1 : 1) * .079 - .020; set(o, x - .017, y0 - .012, off + .0042, 0, .3); set(o + 1, x - .005, y0 - .012, off + .0042, 0, .3); set(o + 2, x + .014, y0 + .022, off + .0042, 0, .3); set(o + 3, x + .002, y0 + .022, off + .0042, 0, .3); o += 4; }
  }
  update(dt, f) {
    /* blinking by itself: every few seconds, sometimes twice; and a quick one whenever the mood changes */
    const want = MOODS[f.mood] || MOODS.flat; this.next -= dt; if (this.next < 0) { this.shut = 1; this.next = Math.random() < .18 ? .22 : 1.8 + Math.random() * 4; if (f.mood === 'sleepy') this.next *= .7; } if (want !== this.want) { if (this.want && want !== MOODS.shock) this.shut = Math.max(this.shut, .8); this.want = want; }
    this.shut = Math.max(0, this.shut - dt / .16); const auto = Math.sin(Math.min(1, this.shut) * Math.PI), bl = Math.max(f.blink || 0, auto > .02 ? auto : 0), k = 1 - Math.exp(-dt * 16), T = this.tgt ||= {}, V = this.vel ||= {}, c = this.cur;
    /* every part of the face is a quick spring that shoots a little past its goal */
    let same = this.rests === want; if (!same) { same = true; const n = Math.min(4, Math.ceil(dt / .012)), h = Math.min(dt, .05) / n; for (const q of KEYS) { const v = want[q] ?? this.rest[q]; let x = T[q] ?? v, u = V[q] || 0; if (x !== v) { for (let i = 0; i < n; i++) { u += ((v - x) * 620 - u * 31) * h; x += u * h; } if (Math.abs(x - v) < 1e-4 && Math.abs(u) < 1e-3) { x = v; u = 0; } } if (x !== v) same = false; T[q] = x; V[q] = u; c[q] = x; } this.rests = same ? want : null; same = false; } else if (this.bent) for (const q of KEYS) c[q] = T[q];
    /* speaking: f.mouth = { open, wide, round } 0..1 each when a voice drives it, else f.talk 0..1. The clenched teeth open up for words */
    const w = f.mouth, t = Math.max(0, Math.min(1, w ? w.open : f.talk || 0)); this.bent = t > .02 || bl > .01; if (t > .02) { c.grit = 0; c.box *= .4; c.mw = Math.max(c.mw * .85, .019) + .007 * t; c.mo = Math.max(c.mo * .35, .005) + .028 * t; if (w) c.mw = Math.max(.010, c.mw + .012 * (w.wide || 0) - .013 * (w.round || 0)); c.ms *= .5; c.tongue = c.teeth = 1; if (c.mc < .003 && c.mc > -.003) c.mc = .003; }
    if (bl > .01) { const o = c.open * (1 - bl) + .06 * bl; c.open = o; c.top *= 1 - bl; c.low *= 1 - bl; }
    const lx = this.lx = (this.lx || 0) + (Math.max(-1, Math.min(1, (f.lookX || 0) + c.ex)) - (this.lx || 0)) * k, ly = this.ly = (this.ly || 0) + (Math.max(-1, Math.min(1, (f.lookY || 0) + c.ey)) - (this.ly || 0)) * k;
    /* nothing moved: nothing to do */
    const now = !same || this.bent || this.bentBefore, a = Math.round(lx * 150), b = Math.round(ly * 150); this.bentBefore = this.bent; if (now || a !== this.la || b !== this.lb) { this.la = a; this.lb = b; this.build(lx, ly); }
  }
  dispose() { this.geo.dispose(); }
}
