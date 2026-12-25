/* The modelling kit behind every vehicle. Shapes are added to a Part, which sorts them into a few materials, so one part draws in as few calls as possible.
   Metres, y up, +z forward, +x is the vehicle's own left. */
import * as THREE from 'three';
import { sheet } from './signs.js';
const { Vector3, Matrix4, Euler, Quaternion } = THREE;
export const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* name: [bucket, colour, roughness, metalness]. Buckets: paint (the vehicle's own colour, clear-coated), trim (everything solid), glass (see-through), lamp (glows), print (small pictures) */
export const SURF = {
  paint: ['paint', '#ffffff', 0, 0], paintDark: ['paint', '#8a8a8a', 0, 0],
  gloss: ['trim', '#08090a', .1, 0], satin: ['trim', '#1a1c1f', .38, 0], plastic: ['trim', '#1c1e20', .62, 0], cladding: ['trim', '#26282b', .72, 0], gap: ['trim', '#050506', .9, 0], under: ['trim', '#0c0d0e', .95, 0],
  rubber: ['trim', '#151617', .84, 0], seat: ['trim', '#17181a', .68, 0], leather: ['trim', '#2b211b', .55, 0], fabric: ['trim', '#33363b', .9, 0], beige: ['trim', '#a89a85', .8, 0], dash: ['trim', '#1f2124', .7, 0],
  chrome: ['trim', '#e4e8ea', .07, 1], alloy: ['trim', '#bfc5ca', .28, .85], silver: ['trim', '#a9b0b5', .38, .7], steel: ['trim', '#878e93', .34, .9], disc: ['trim', '#b4babd', .26, 1], dark: ['trim', '#34383c', .42, .75], gun: ['trim', '#4a4f55', .4, .8], gold: ['trim', '#c39a4a', .3, .9], black: ['trim', '#101113', .45, .2], mirror: ['trim', '#cfdbe4', .03, 1], reflector: ['trim', '#dfe5e8', .12, 1], redplastic: ['trim', '#7d0d10', .2, 0], white: ['trim', '#eceeee', .4, 0],
  glass: ['glass', '#0d1512', .55], lens: ['glass', '#dfe9f0', .16], smoke: ['glass', '#0a0c10', .72],
  head: ['lamp', '#fff6e2', 0], tail: ['lamp', '#ff1a12', 1], brake: ['lamp', '#ff1f14', 2], blink: ['lamp', '#ff8a1a', 3], glow: ['lamp', '#19e0ff', 4], day: ['lamp', '#eef6ff', 5],
  sign: ['sign', '#ffffff', .45, 0], /* writing from signs.js; the last number is how much it shines by itself */
};
const lin = new THREE.Color(), rgb = hex => { lin.set(hex); return [lin.r, lin.g, lin.b]; };
/* m is a name from SURF, or [name, '#colour'], or [name, '#colour', roughness, metalness] */
function surf(m) { const [n, c, r, k] = Array.isArray(m) ? m : [m], s = SURF[n]; if (!s) throw new Error('No such material: ' + n); return { bucket: s[0], rgb: rgb(c || s[1]), a: r ?? s[2], b: k ?? s[3] ?? 0 }; }

/* a surface that can still be cut and pushed about: shared points, smooth normals, a tag on every triangle */
export class Skin {
  constructor() { this.P = []; this.N = []; this.I = []; this.T = []; }
  static grid(rows, { closed = false, tag = 'paint' } = {}) { /* rows[i][j] = [x, y, z]; the outside is where row direction x column direction points */
    const s = new Skin(), n = rows.length, m = rows[0].length; for (const r of rows) for (const p of r) s.P.push(p.slice());
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < (closed ? m : m - 1); j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; s.tri(a, c, d, tag); s.tri(a, d, b, tag); } s.weld(); return s.normals();
  }
  tri(a, b, c, t) { if (a === b || b === c || a === c) return; this.I.push([a, b, c]); this.T.push(t); }
  weld(e = 1e-5) { const map = new Map(), to = [], P = []; this.P.forEach((p, i) => { const k = p.map(v => Math.round(v / e)).join(); let j = map.get(k); if (j === undefined) { j = P.length; P.push(p); map.set(k, j); } to[i] = j; }); this.P = P; const I = this.I, T = this.T; this.I = []; this.T = []; I.forEach((t, i) => this.tri(to[t[0]], to[t[1]], to[t[2]], T[i])); return this; }
  flip() { for (const t of this.I) [t[1], t[2]] = [t[2], t[1]]; return this.normals(); }
  normals() {
    const N = this.P.map(() => [0, 0, 0]); for (const [a, b, c] of this.I) { const A = this.P[a], B = this.P[b], C = this.P[c], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q][k] += n[k]; }
    this.N = N.map(n => { const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }); return this;
  }
  /* a half skin with its edge on x = 0 becomes whole; call normals() is included, so the seam is smooth */
  mirror() { const n = this.P.length, I = this.I.slice(), T = this.T.slice(); for (let i = 0; i < n; i++) { const p = this.P[i]; this.P.push(Math.abs(p[0]) < 1e-4 ? p.slice() : [-p[0], p[1], p[2]]); } I.forEach((t, i) => this.tri(t[0] + n, t[2] + n, t[1] + n, T[i])); this.weld(); return this.normals(); }
  /* move every point by f(p, n) -> [dx, dy, dz], or a number: that far along its normal */
  push(f) { this.P = this.P.map((p, i) => { const d = f(p, this.N[i]); return typeof d === 'number' ? p.map((v, k) => v + this.N[i][k] * d) : [p[0] + d[0], p[1] + d[1], p[2] + d[2]]; }); return this.normals(); }
  /* the heart of it: f(p, n) is a signed distance. Triangles are split exactly along f = 0, and the part with f < 0 gets the new tag. from: only cut into these tags.
     The shading does not change, so panels cut out of a smooth body stay smooth. */
  cut(f, tag, from) {
    const F = this.P.map((p, i) => { const d = f(p, this.N[i]); return Math.abs(d) < 1e-4 ? -1e-4 : d; }), mid = new Map(), I = this.I, T = this.T; this.I = []; this.T = []; const ok = from && new Set([].concat(from));
    const cross = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; let m = mid.get(k); if (m === undefined) { const t = F[a] / (F[a] - F[b]), n = this.N[a].map((v, q) => lerp(v, this.N[b][q], t)), l = Math.hypot(...n) || 1; m = this.P.length; this.P.push(this.P[a].map((v, q) => lerp(v, this.P[b][q], t))); this.N.push(n.map(v => v / l)); mid.set(k, m); } return m; };
    I.forEach((t, i) => {
      const was = T[i]; if (ok && !ok.has(was)) return this.tri(...t, was); const s = t.map(v => F[v] < 0), n = s.filter(Boolean).length; if (n === 0) return this.tri(...t, was); if (n === 3) return this.tri(...t, tag);
      const lone = n === 1 ? s.indexOf(true) : s.indexOf(false), a = t[lone], b = t[(lone + 1) % 3], c = t[(lone + 2) % 3], p = cross(a, b), q = cross(a, c), ta = n === 1 ? tag : was, tb = n === 1 ? was : tag; this.tri(a, p, q, ta); this.tri(p, b, c, tb); this.tri(p, c, q, tb);
    });
    return this;
  }
  drop(tag) { const k = this.T.map(t => t !== tag); this.I = this.I.filter((_, i) => k[i]); this.T = this.T.filter((_, i) => k[i]); return this; }
  /* the edges round a tagged area, as [a, b] in the area's own winding */
  rim(tag) { const e = new Map(); this.I.forEach((t, i) => { if (this.T[i] === tag) for (let k = 0; k < 3; k++) e.set(t[k] + '_' + t[(k + 1) % 3], [t[k], t[(k + 1) % 3]]); }); return [...e.values()].filter(([a, b]) => !e.has(b + '_' + a)); }
}

export class Part {
  constructor(q = 0) { this.q = q; this.b = {}; this.stack = [new Matrix4()]; this.M = this.stack[0]; this.neg = false; }
  bucket(n) { return this.b[n] ||= { p: [], n: [], c: [], s: [], u: [], i: [], k: 0 }; }
  /* ---- placing: at([x,y,z, rx,ry,rz, scale], () => {...}); turns in x, then y, then z order as three's Euler XYZ */
  at(t, fn) { const m = t.isMatrix4 ? t : new Matrix4().compose(new Vector3(t[0], t[1], t[2]), new Quaternion().setFromEuler(new Euler(t[3] || 0, t[4] || 0, t[5] || 0)), typeof t[6] === 'object' ? new Vector3(...t[6]) : new Vector3().setScalar(t[6] ?? 1)), was = this.M, neg = this.neg; this.M = was.clone().multiply(m); if (m.determinant() < 0) this.neg = !neg; fn(this); this.M = was; this.neg = neg; return this; }
  /* the same thing on both sides; fn gets +1 then -1, but always builds for the +x side */
  both(fn) { fn(1); this.at([0, 0, 0, 0, 0, 0, [-1, 1, 1]], () => fn(-1)); return this; }
  /* ---- raw geometry in */
  add(P, N, I, m, uv) {
    const s = surf(m), b = this.bucket(s.bucket), v = new Vector3(), nm = new THREE.Matrix3().getNormalMatrix(this.M), base = b.k, n = P.length / 3;
    for (let i = 0; i < n; i++) { v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(this.M); b.p.push(v.x, v.y, v.z); v.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); b.c.push(...s.rgb); b.s.push(s.a, s.b); b.u.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0); }
    for (let i = 0; i < I.length; i += 3) this.neg ? b.i.push(base + I[i], base + I[i + 2], base + I[i + 1]) : b.i.push(base + I[i], base + I[i + 1], base + I[i + 2]); b.k += n; return this;
  }
  geo(g, m, uv) { const i = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, k) => k); return this.add(g.attributes.position.array, g.attributes.normal.array, i, m, uv ? g.attributes.uv.array : null); }
  /* a Skin: map says which material each tag becomes; a tag that is not in map is left out */
  skin(s, map, { lift = 0 } = {}) {
    const by = {}; s.I.forEach((t, i) => { if (map[s.T[i]]) (by[s.T[i]] ||= []).push(t); });
    for (const tag in by) { const to = new Map(), P = [], N = [], I = []; for (const t of by[tag]) for (const v of t) { let k = to.get(v); if (k === undefined) { k = to.size; to.set(v, k); const p = s.P[v], n = s.N[v]; P.push(p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift); N.push(...n); } I.push(k); } this.add(P, N, I, map[tag]); } return this;
  }
  /* turns a tagged area of a skin into a hollow: walls straight down along dir (or against each point's normal) and a floor. Put a lens over it with skin(s, {tag:'lens'}) */
  hollow(s, tag, depth, floor, wall = floor, { dir, shrink = 1 } = {}) {
    const mid = [0, 0, 0]; let n = 0; const seen = new Set(); s.I.forEach((t, i) => { if (s.T[i] === tag) for (const v of t) if (!seen.has(v)) { seen.add(v); s.P[v].forEach((c, k) => mid[k] += c); n++; } }); if (!n) return this; mid.forEach((v, k) => mid[k] = v / n);
    const down = v => { const p = s.P[v], d = dir || s.N[v].map(c => -c); return p.map((c, k) => mid[k] + (c - mid[k]) * shrink + d[k] * depth); };
    const P = [], N = [], I = [], to = new Map(); s.I.forEach((t, i) => { if (s.T[i] === tag) for (const v of t) { let k = to.get(v); if (k === undefined) { k = to.size; to.set(v, k); P.push(...down(v)); N.push(...s.N[v]); } I.push(k); } }); if (floor) this.add(P, N, I, floor);
    if (wall) this.walls(s, tag, down, wall); return this;
  }
  /* a strip from the edge of a tagged area to where to(v) puts each edge point: arch lips, reveals, returns */
  walls(s, tag, to, m) { const P = [], N = [], I = [], A = new Vector3(), B = new Vector3(), C = new Vector3(); for (const [a, b] of s.rim(tag)) { const q = [s.P[a], s.P[b], to(b), to(a)], k = P.length / 3; A.fromArray(q[1]).sub(C.fromArray(q[0])); B.fromArray(q[3]).sub(C); C.crossVectors(B, A).normalize(); for (const p of q) { P.push(...p); N.push(C.x, C.y, C.z); } I.push(k, k + 2, k + 1, k, k + 3, k + 2); } return this.add(P, N, I, m); }
  /* ---- solids */
  box(w, h, d, m, t = [0, 0, 0], r = 0) { return this.at(t, () => this.geo(r > 0 && this.q < 2 ? roundBox(w, h, d, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4), this.q ? 1 : 2) : new THREE.BoxGeometry(w, h, d), m)); }
  /* turned on a lathe: profile [[radius, along], ...] (give a point twice for a crisp edge); axis 'x' | 'y' | 'z'. Go from low to high "along" on the outside */
  lathe(profile, m, t = [0, 0, 0], { axis = 'y', seg = 20, from = 0, arc = TAU } = {}) {
    seg = Math.max(5, Math.round(seg / [1, 1.8, 3][this.q])); const n = profile.length, P = [], N = [], I = [], nr = profile.map((p, j) => { const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6, A = profile[j - 1] && near(profile[j - 1], p) ? profile[j - 1] : p, B = profile[j + 1] && near(profile[j + 1], p) ? profile[j + 1] : p, dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    for (let i = 0; i <= seg; i++) { const a = from + i / seg * arc, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < n; j++) { const [r, y] = profile[j], [u, v] = nr[j]; P.push(c * r, y, s * r); N.push(c * u, v, s * u); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; if (profile[j][0] === profile[j + 1][0] && profile[j][1] === profile[j + 1][1]) continue; I.push(a, a + 1, b + 1, a, b + 1, b); }
    return this.at(t, () => this.at(axis === 'x' ? [0, 0, 0, 0, 0, -Math.PI / 2] : axis === 'z' ? [0, 0, 0, Math.PI / 2, 0, 0] : [0, 0, 0], () => this.add(P, N, I, m)));
  }
  /* a plain closed cylinder of length h, centred, along the axis */
  cyl(r, h, m, t, o) { const e = Math.min(r, h) * .12; return this.lathe(this.q ? [[0, -h / 2], [r, -h / 2], [r, -h / 2], [r, h / 2], [r, h / 2], [0, h / 2]] : [[0, -h / 2], [r - e, -h / 2], [r - e, -h / 2], [r, -h / 2 + e], [r, -h / 2 + e], [r, h / 2 - e], [r, h / 2 - e], [r - e, h / 2], [r - e, h / 2], [0, h / 2]], m, t, o); }
  ball(r, m, t = [0, 0, 0], seg = 12) { const n = Math.max(4, seg >> this.q); return this.at(t, () => this.geo(new THREE.SphereGeometry(r, n, Math.max(3, n >> 1)), m)); }
  /* a tube through points, smooth unless sharp; r may be a number or f(0..1); flat squashes it sideways to its path */
  tube(pts, r, m, { sides = 8, seg = 0, sharp = false, closed = false, cap = true, flat = 1 } = {}) {
    const V = pts.map(p => new Vector3(...p)); sides = Math.max(3, Math.round(sides / [1, 1.6, 2.4][this.q])); let L;
    if (sharp || V.length === 2) L = V; else { const c = new THREE.CatmullRomCurve3(V, closed, 'centripetal'); L = c.getPoints(Math.max(2, Math.round((seg || (V.length - 1) * 5) / [1, 2, 3.5][this.q]))); if (closed) L.pop(); }
    const n = L.length, P = [], N = [], I = [], T = new Vector3(), U = new Vector3(), W = new Vector3(), was = new Vector3(), qt = new Quaternion();
    for (let i = 0; i < n; i++) {
      const a = L[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = L[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; T.subVectors(b, a).normalize(); if (!i) { U.set(0, 1, 0); if (Math.abs(T.y) > .9) U.set(1, 0, 0); U.addScaledVector(T, -U.dot(T)).normalize(); } else { qt.setFromUnitVectors(was, T); U.applyQuaternion(qt).addScaledVector(T, -U.dot(T)).normalize(); } was.copy(T); W.crossVectors(T, U);
      const R = typeof r === 'function' ? r(i / (closed ? n : n - 1)) : r; for (let j = 0; j < sides; j++) { const t = j / sides * TAU, c = Math.cos(t), s = Math.sin(t); P.push(L[i].x + (U.x * c + W.x * s * flat) * R, L[i].y + (U.y * c + W.y * s * flat) * R, L[i].z + (U.z * c + W.z * s * flat) * R); N.push(U.x * c + W.x * s, U.y * c + W.y * s, U.z * c + W.z * s); }
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = (i + 1) % n * sides + j, d = (i + 1) % n * sides + (j + 1) % sides; I.push(a, b, d, a, d, c); }
    if (!closed && cap) for (const e of [0, n - 1]) { const k = P.length / 3, d = e ? 1 : -1, t = e ? T : new Vector3().subVectors(L[0], L[1]).normalize(); for (let j = 0; j < sides; j++) { P.push(...P.slice((e * sides + j) * 3, (e * sides + j) * 3 + 3)); N.push(t.x, t.y, t.z); } for (let j = 1; j < sides - 1; j++) d > 0 ? I.push(k, k + j, k + j + 1) : I.push(k, k + j + 1, k + j); }
    return this.add(P, N, I, m);
  }
  rod(a, b, r, m, sides = 8) { return this.tube([a, b], r, m, { sides }); }
  /* a flat plate cut to an outline of [a, b] points in the xy plane, centred on z = 0; bevel rounds its edge; holes: more outlines */
  plate(pts, thick, m, t = [0, 0, 0], { bevel = 0, holes = [], curve = 4 } = {}) {
    const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); const b = this.q ? 0 : Math.min(bevel, thick / 2 - 1e-4);
    const g = new THREE.ExtrudeGeometry(sh, { depth: thick - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: curve }); g.translate(0, 0, -thick / 2 + b); return this.at(t, () => this.geo(g, m));
  }
  /* the same, lying in the zy plane: pts are [z, y], thick runs across the vehicle, x is its middle */
  side(pts, x, thick, m, o) { return this.at([x, 0, 0, 0, -Math.PI / 2, 0], () => this.plate(pts, thick, m, [0, 0, 0], o)); }
  /* a coil spring from a to b */
  spring(a, b, R, r, turns, m) { if (this.q > 1) return this.rod(a, b, R * .8, m); const A = new Vector3(...a), D = new Vector3(...b).sub(A), T = D.clone().normalize(), U = new Vector3(1, 0, 0); U.addScaledVector(T, -U.dot(T)).normalize(); const W = new Vector3().crossVectors(T, U), n = turns * (this.q ? 6 : 10), pts = []; for (let i = 0; i <= n; i++) { const t = i / n * turns * TAU, p = A.clone().addScaledVector(D, i / n).addScaledVector(U, Math.cos(t) * R).addScaledVector(W, Math.sin(t) * R); pts.push([p.x, p.y, p.z]); } return this.tube(pts, r, m, { sides: 5, sharp: true }); }
  bolt(r, h, m, t, axis = 'x') { return this.q ? this : this.lathe([[0, 0], [r, 0], [r, 0], [r, h], [r, h], [0, h]], m, t, { axis, seg: 6 }); }
  /* a small flat picture from the atlas facing +z: 'plate' | 'dial' | 'screen' | 'hazard'. Turn it with t */
  print(cell, w, h, t) { if (this.q > 1) return this.box(w, h, .002, cell === 'plate' ? 'white' : 'gloss', t); const c = CELL[cell], g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, lerp(c[0], c[2], uv.getX(i)), lerp(c[3], c[1], uv.getY(i))); return this.at(t, () => { const s = SURF; s.print ||= ['print', '#ffffff', .4, 0]; this.geo(g, 'print', true); }); }
  get tris() { let n = 0; for (const k in this.b) n += this.b[k].i.length / 3; return n; }
  build() { const out = {}; for (const k in this.b) { const b = this.b[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); if (k === 'print' || k === 'sign') g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); if (k !== 'print') g.setAttribute('aSurf', new THREE.Float32BufferAttribute(b.s, 2)); g.setIndex(b.i); g.computeBoundingSphere(); out[k] = g; } return out; }
}

function roundBox(w, h, d, r, seg) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), p = g.attributes.position, n = g.attributes.normal, H = [w / 2 - r, h / 2 - r, d / 2 - r], c = [0, 0, 0], e = [0, 0, 0], k = seg * 2 + 1;
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; for (let a = 0; a < 3; a++) { const s = Math.round((v[a] + .5) * k), low = s <= seg; c[a] = low ? -H[a] : H[a]; const f = low ? (s - seg) / seg : (s - seg - 1) / seg; e[a] = Math.tan(f * Math.PI / 4); } const l = Math.hypot(...e) || 1; p.setXYZ(i, c[0] + e[0] / l * r, c[1] + e[1] / l * r, c[2] + e[2] / l * r); n.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } return g;
}

/* ---- curves and surfaces */
/* smooth curve through [t, a, b, ...] rows sorted by t, without overshoot: at(t) -> [a, b, ...] */
export function track(rows) {
  const n = rows.length, K = rows[0].length - 1, S = rows.map((r, i) => Array.from({ length: K }, (_, k) => { if (!i || i === n - 1) { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(n - 1, i + 1)]; return (b[k + 1] - a[k + 1]) / (b[0] - a[0] || 1); } const a = rows[i - 1], b = rows[i + 1], l = (r[k + 1] - a[k + 1]) / (r[0] - a[0] || 1e-9), q = (b[k + 1] - r[k + 1]) / (b[0] - r[0] || 1e-9); return l * q <= 0 ? 0 : 2 * l * q / (l + q); }));
  return t => { if (t <= rows[0][0]) return rows[0].slice(1); if (t >= rows[n - 1][0]) return rows[n - 1].slice(1); let i = 0; while (t > rows[i + 1][0]) i++; const h = rows[i + 1][0] - rows[i][0], u = (t - rows[i][0]) / h, u2 = u * u, u3 = u2 * u; return Array.from({ length: K }, (_, k) => (2 * u3 - 3 * u2 + 1) * rows[i][k + 1] + (u3 - 2 * u2 + u) * h * S[i][k] + (3 * u2 - 2 * u3) * rows[i + 1][k + 1] + (u3 - u2) * h * S[i + 1][k]); };
}
const bs = (n, res) => { /* clamped uniform cubic B-spline weights: res samples over n control points */
  const kn = []; for (let i = 0; i < n + 4; i++) kn.push(clamp(i - 3, 0, n - 3)); const out = []; for (let s = 0; s < res; s++) { const t = Math.min(s / (res - 1) * (n - 3), n - 3 - 1e-9); let N = kn.slice(0, -1).map((k, i) => t >= k && t < kn[i + 1] ? 1 : 0); for (let d = 1; d <= 3; d++) N = N.slice(0, -1).map((v, i) => { const a = kn[i + d] - kn[i], b = kn[i + d + 1] - kn[i + 1]; return (a ? (t - kn[i]) / a * v : 0) + (b ? (kn[i + d + 1] - t) / b * N[i + 1] : 0); }); out.push(N); } return out;
};
/* a smooth surface pulled towards a net of control points net[i][j] = [x,y,z] (4 or more each way). It touches the net's border and rounds everything inside. Repeat a row or column to sharpen a bend there.
   nu, nv: samples along i and j. even: spreads the samples evenly along the length. Returns rows for Skin.grid */
export function patch(net, nu, nv, even = true) {
  const n = net.length, m = net[0].length, fine = even ? 4 : 1, A = bs(n, (nu - 1) * fine + 1), B = bs(m, (nv - 1) * fine + 1), at = (a, b) => { const p = [0, 0, 0]; for (let i = 0; i < n; i++) if (a[i]) for (let j = 0; j < m; j++) if (b[j]) { const w = a[i] * b[j], q = net[i][j]; p[0] += w * q[0]; p[1] += w * q[1]; p[2] += w * q[2]; } return p; };
  if (!even) return A.map(a => B.map(b => at(a, b)));
  const pick = (L, len, k) => { const c = [0]; for (let i = 1; i < L; i++) c.push(c[i - 1] + len(i)); const o = []; let j = 0; for (let i = 0; i < k; i++) { const w = i / (k - 1) * c[L - 1]; while (j < L - 1 && c[j + 1] < w) j++; o.push(i === k - 1 ? L - 1 : i === 0 ? 0 : Math.round(j + (w - c[j]) / ((c[j + 1] - c[j]) || 1))); } return o; }, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const eu = pick(A.length, i => { let d = 0; for (let j = 0; j < B.length; j += Math.max(1, B.length >> 2)) d = Math.max(d, dist(at(A[i], B[j]), at(A[i - 1], B[j]))); return d; }, nu), ev = pick(B.length, j => { let d = 0; for (let i = 0; i < A.length; i += Math.max(1, A.length >> 2)) d = Math.max(d, dist(at(A[i], B[j]), at(A[i], B[j - 1]))); return d; }, nv);
  return eu.map(a => ev.map(b => at(A[a], B[b])));
}
/* a closed rounded body along z, for tanks, seats, tails, fairings and lamps. rows: [z, halfWidth, bottom, top, fullness?, widest?] from back to front; fullness 2 = oval, 4 = boxy; widest 0..1 = height of the widest point (.5 = middle).
   Returns a whole Skin with rounded ends, ready for cut() */
export function pod(rows, { along = 16, around = 20, x = 0, tag = 'paint', ends = true } = {}) {
  rows = [...rows].sort((a, b) => a[0] - b[0]).map(r => [r[0], r[1], r[2], r[3], r[4] ?? 2.4, r[5] ?? .5]); const at = track(rows), z0 = rows[0][0], z1 = rows[rows.length - 1][0], out = [];
  const ring = (z, k) => { const [w, lo, hi, e, wide] = at(z), mid = lerp(lo, hi, wide), o = []; for (let j = 0; j < around; j++) { const a = j / around * TAU, c = Math.cos(a), s = Math.sin(a), y = Math.sign(s) * Math.abs(s) ** (2 / e), q = Math.sign(c) * Math.abs(c) ** (2 / e); o.push([x + q * w * k, mid + y * (s > 0 ? hi - mid : mid - lo) * k, z]); } return o; };
  if (ends) out.push(ring(z0, .001)); for (let i = 0; i <= along; i++) out.push(ring(lerp(z0, z1, .5 - Math.cos(i / along * Math.PI) / 2), 1)); if (ends) out.push(ring(z1, .001)); return Skin.grid(out, { closed: true, tag }).flip();
}

/* ---- signed distances for cut(), all in a flat plane you choose by picking two coordinates, e.g. p => poly(p[2], p[1], pts) */
/* to a closed outline; r rounds its corners */
export function poly(x, y, pts, r = 0) { let d = Infinity, s = 1; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = wx - ex * t, dy = wy - ey * t; d = Math.min(d, dx * dx + dy * dy); if ((y >= a[1]) !== (y >= b[1]) && ((x - a[0]) * (b[1] - a[1]) < (b[0] - a[0]) * (y - a[1])) === (b[1] > a[1])) s = -s; } return s * Math.sqrt(d) - r; }
/* to a line through points (for panel gaps: line(...) - .003) */
export function line(x, y, pts) { let d = Infinity; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)); } return d; }
/* rounds an outline by cutting its corners a few times: use it on window shapes before poly() */
export function soften(pts, times = 2) { for (let k = 0; k < times; k++) pts = pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length]; return [[lerp(p[0], q[0], .22), lerp(p[1], q[1], .22)], [lerp(p[0], q[0], .78), lerp(p[1], q[1], .78)]]; }); return pts; }

/* ---- the shared materials */
const CELL = { plate: [0, 0, .5, .25], dial: [0, .25, .5, .75], screen: [.5, .25, 1, .75], hazard: [.5, 0, 1, .25] };
function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#08090b'; g.fillRect(0, 0, 512, 512); const T = (t, x, y, f, col = '#fff') => { g.font = f; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#15171a'; g.lineWidth = 5; g.strokeRect(8, 8, 240, 112); T('HR 26', 128, 40, '800 46px system-ui', '#15171a'); T('OW 2614', 128, 88, '800 50px system-ui', '#15171a');
  const gauge = (x, y, r, a) => { g.strokeStyle = '#cfd8df'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); for (let i = 0; i <= 10; i++) { const t = 2.4 + i / 10 * 4.6; g.strokeStyle = i > 7 ? '#ff4030' : '#fff'; g.beginPath(); g.moveTo(x + Math.cos(t) * r * .92, y + Math.sin(t) * r * .92); g.lineTo(x + Math.cos(t) * r * .74, y + Math.sin(t) * r * .74); g.stroke(); } g.strokeStyle = '#ff5a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8); g.stroke(); };
  gauge(70, 256, 60, 3); gauge(188, 256, 60, 3.4); T('km/h', 188, 288, '700 15px system-ui'); T('rpm', 70, 288, '700 15px system-ui');
  g.fillStyle = '#071820'; g.fillRect(262, 134, 244, 244); T('00', 384, 235, '800 96px system-ui', '#eafcff'); T('km/h', 384, 300, '700 22px system-ui', '#7fd6e6'); g.fillStyle = '#19e0ff'; g.fillRect(286, 160, 150, 14); g.fillStyle = '#ff5030'; g.fillRect(436, 160, 46, 14);
  for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#e4002b' : '#f3f3ee'; g.fillRect(256 + i * 26, 0, 26, 128); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let shared = null; const shine = { value: 1 };
export function materials() {
  if (shared) return shared; const SF = 'attribute vec2 aSurf;varying vec2 vSurf;', use = (m, key, f) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SF).replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=aSurf;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSurf;'); f(s); }; m.customProgramCacheKey = () => 'veh-' + key; return m; };
  const trim = use(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), 'trim', s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(vSurf.x,.04);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;'); });
  /* glass keeps its reflections at full strength however clear it is */
  const glass = use(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .04, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.4 }), 'glass', s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'vec3 shine=reflectedLight.directSpecular+reflectedLight.indirectSpecular;float veil=clamp(vSurf.x+max(shine.r,max(shine.g,shine.b)),0.,1.);outgoingLight=(diffuseColor.rgb*.25*vSurf.x+shine)/max(veil,.001);gl_FragColor=vec4(outgoingLight,veil);'); });
  const print = new THREE.MeshStandardMaterial({ map: atlas(), roughness: .35, emissive: '#ffffff', emissiveIntensity: .12 }); print.emissiveMap = print.map;
  let pictures = null; const sign = () => pictures ||= Object.assign(use(new THREE.MeshStandardMaterial({ map: sheet(), vertexColors: true, roughness: 1, alphaTest: .42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'sign', s => { s.uniforms.uNight = shine; s.fragmentShader = s.fragmentShader.replace('varying vec2 vSurf;', 'varying vec2 vSurf;uniform float uNight;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(vSurf.x,.04);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vSurf.y*uNight;'); }), { night: shine });
  /* paint and lamps differ from one vehicle to the next, so each vehicle makes its own from these (they share one program) */
  const paint = hex => new THREE.MeshPhysicalMaterial({ vertexColors: true, color: hex, roughness: .36, metalness: .28, clearcoat: 1, clearcoatRoughness: .035 });
  const lamp = () => { const power = { value: [0, 0, 0, 0, 0, 0] }, m = use(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, metalness: 0 }), 'lamp', s => { s.uniforms.uPower = power; s.fragmentShader = s.fragmentShader.replace('varying vec2 vSurf;', 'varying vec2 vSurf;uniform float uPower[6];').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*uPower[int(vSurf.x+.5)];'); }); m.power = power.value; return m; };
  return shared = { trim, glass, print, paint, lamp, sign };
}
