/* What the two-wheelers share: panels, wheels, forks, bars, chains, engines and small fittings. World metres; `inFront` lets the steered part be modelled in world places too. */
import { Vector2, Shape, Path, ShapeGeometry } from 'three';
import { Part, Skin, TAU, clamp, lerp, poly, soften } from './kit.js';
const { cos, sin, hypot, abs, min, max, PI } = Math;
export const lv = (q, ...v) => v[Math.min(q, v.length - 1)];
/* run fn with p set up so that world coordinates (wheels straight) land in the steered part */
export function inFront(p, s, fn) { const f = s.fork, c = cos(f.rake), n = sin(f.rake); return p.at([0, -f.y * c + f.z * n, -f.y * n - f.z * c, f.rake, 0, 0], fn); }
/* the other way round: a point of the steered part in the world */
export const world = (s, [x, u, w]) => { const f = s.fork, c = cos(f.rake), n = sin(f.rake); return [x, f.y + u * c + w * n, f.z - u * n + w * c]; };

/* ---- surfaces */
/* a smooth curve through values at 0, 1, 2 ...; bends sharply at the knots in `sharp` */
function thread(V, sharp) { const n = V.length, g = i => V[i + 1] - V[i], S = (i, side) => { if (!i) return g(0); if (i === n - 1) return g(n - 2); if (sharp.includes(i)) return g(i - 1 + side); const a = g(i - 1), b = g(i); return a * b <= 0 ? 0 : Math.sign(a) * min(abs(a + b) / 2, 2.6 * min(abs(a), abs(b))); }; return t => { const i = clamp(Math.floor(t), 0, n - 2), u = t - i, h = u * u * (3 - 2 * u), a = S(i, 1), b = S(i + 1, 0); return lerp(V[i], V[i + 1], h) + (u ** 3 - 2 * u * u + u) * a + (u ** 3 - u * u) * b; }; }
const spots = (n, k, sharp) => { const o = [0]; for (let i = 0; i < n - 1; i++) { for (let j = 1; j < k; j++) o.push(i + j / k); if (i === n - 2) o.push(i + 1); else if (sharp.includes(i + 1)) o.push(i + 1 - .035, i + 1.035); else o.push(i + 1); } return o; };
/* a surface through a net of points net[i][j] = [x,y,z]; nu, nv samples between two of them; su, sv: rows and columns that are creases */
export function through(net, nu, nv, su = [], sv = []) {
  const across = spots(net[0].length, nv, sv), rows = net.map(r => { const f = [0, 1, 2].map(k => thread(r.map(p => p[k]), sv)); return across.map(t => f.map(g => g(t))); }), down = spots(net.length, nu, su), F = across.map((_, j) => [0, 1, 2].map(k => thread(rows.map(r => r[j][k]), su)));
  return down.map(t => F.map(f => f.map(g => g(t))));
}
/* left half of a body from sections front to back: [z, [x,y,dz?], ...] each from the bottom, round the side, to the top. cap: 1 front, 2 back, 3 both. half: leave it on its own side */
export function hull(sec, nu, nv, { su = [], sv = [], cap = 3, half = false, tag = 'paint' } = {}) {
  const rough = nu * nv === 1; if (rough) su = sv = []; /* the far shape: no creases, plain ends */
  const g = through(sec.map(([z, ...p]) => p.map(a => [a[0], a[1], z + (a[2] || 0)])), nu, nv, su, sv), lid = (r, d) => { const my = (r[0][1] + r[r.length - 1][1]) / 2; return rough ? [r.map(p => [0, p[1], p[2]]), r] : [r.map(p => [0, lerp(p[1], my, .1), p[2]]), r.map(p => [p[0] * .95, lerp(p[1], my, .05), p[2]]), r.map(p => [p[0], p[1], p[2] + d])]; };
  if (cap & 1) g.splice(0, 1, ...lid(g[0], -.004)); if (cap & 2) g.splice(g.length - 1, 1, ...lid(g[g.length - 1], .004).reverse()); const s = Skin.grid(g, { tag }); return half ? s : s.mirror();
}
/* a side panel cut to an outline of [z, y] points; x(z, y) is how far out it lies. The grid runs through the outline's corners, so they stay crisp */
export function panel(out, x, nu, nv, tag = 'paint', rough = false) {
  const lines = (k, n) => { const V = out.map(p => p[k]).sort((a, b) => a - b), a = V[0], b = V[V.length - 1], step = (b - a) / n, o = [a - .002]; if (rough) { for (let i = 0; i <= n; i++) o.push(a + i * step); } else for (const v of V) { const l = o[o.length - 1]; if (v - l < .005 && o.length > 1) continue; const m = Math.floor((v - l) / step * .75); for (let i = 1; i <= m; i++) o.push(l + (v - l) * i / (m + 1)); o.push(v); } o.push(b + .002); return o; };
  const Y = lines(1, nv), g = lines(0, nu).reverse().map(z => Y.map(y => [x(z, y), y, z])); return Skin.grid(g, { tag: '_' }).cut(p => poly(p[2], p[1], out), tag).drop('_');
}
/* cuts out a convex outline exactly, one straight side after another; at(p) gives the flat place [a, b] of a point */
export function patchOut(s, pts, tag, from = 'paint', at = p => [p[2], p[1]]) {
  let area = 0; pts.forEach((p, i) => { const r = pts[(i + 1) % pts.length]; area += p[0] * r[1] - r[0] * p[1]; }); const e = area > 0 ? -1 : 1; let was = from; pts.forEach((p, i) => { const r = pts[(i + 1) % pts.length], x = r[0] - p[0], y = r[1] - p[1], l = hypot(x, y) * e, to = '_c' + i; s.cut(q => { const [a, b] = at(q); return (x * (b - p[1]) - y * (a - p[0])) / l; }, to, was); was = to; });
  s.T = s.T.map(t => t === was ? tag : t.startsWith('_c') ? from : t); return s;
}
/* a panel with thickness; look(skin) may cut it into more tags */
export function plate(p, out, x, nu, nv, map, look) { const s = panel(out, x, nu, nv); if (look) look(s); return shell(p, s, map, .009, 'under', p.q > 1 ? new Skin() : panel(out, x, lv(p.q, 5, 3), lv(p.q, 4, 3), 'paint', true)); }
/* a sculpted side made of bands that meet in hard creases. net: stations front to back of [x, y, z] from bottom to top; bands: [first column, last column, material, look(skin)?] */
export function flow(p, net, nu, nv, bands, t = .009) {
  for (const [a, b, m, look] of bands) { const s = Skin.grid(through(net.map(r => r.slice(a, b + 1)), nu, nv)); if (look && p.q < 2) look(s); p.skin(s, { paint: m, a: 'satin', b: 'gap' }); }
  if (p.q < 2) shell(p, Skin.grid(through(net, nu, 1)), { paint: 'under' }, t, 'under', Skin.grid(through(net, 1, 1)), false);
}
/* a band of half width w along f = 0 (f a signed distance) */
export function stripe(s, f, w, tag, from) { s.cut(p => f(p) - w, '_a', from).cut(p => f(p) + w, '_b', '_a'); s.T = s.T.map(t => t === '_a' ? tag : t === '_b' ? from : t); return s; }
export const copy = s => { const c = new Skin(); c.P = s.P.slice(); c.N = s.N.slice(); c.I = s.I.map(t => t.slice()); c.T = s.T.slice(); return c; };
/* a skin with thickness: outside, inside and the edge between */
export function shell(p, s, map, t = .004, inner = 'under', rough, face = true) {
  if (face) p.skin(s, map); let c = new Skin(), E = new Map(), keep = s.T.map(k => !!map[k]); s.I.forEach((q, i) => { if (keep[i]) { c.I.push([q[0], q[2], q[1]]); c.T.push('i'); for (let k = 0; k < 3; k++) E.set(q[k] + '_' + q[(k + 1) % 3], [q[k], q[(k + 1) % 3]]); } });
  c.P = s.P.map((v, i) => v.map((a, k) => a - s.N[i][k] * t)); c.N = s.N.map(n => n.map(a => -a)); if (rough) p.skin(rough.push((_, n) => n.map(a => -a * t)).flip(), Object.fromEntries(rough.T.map(k => [k, inner]))); else p.skin(c, { i: inner }); if (p.q > 1) return p;
  const P = [], N = [], I = []; for (const [a, b] of E.values()) if (!E.has(b + '_' + a)) { const q = [s.P[a], s.P[b], c.P[b], c.P[a]], u = q[1].map((v, k) => v - q[0][k]), w = s.N[a], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1, k = P.length / 3; for (const v of q) { P.push(...v); N.push(n[0] / l, n[1] / l, n[2] / l); } I.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  return I.length ? p.add(P, N, I, inner === 'under' ? 'satin' : inner) : p;
}
/* a box with bevelled edges along its longest way z: far fewer triangles than the kit's round one */
export const block = (p, w, h, d, m, t = [0, 0, 0], bevel = .16) => p.at(t, () => beam(p, [[0, 0, -d / 2, w, h], [0, 0, d / 2, w, h]], m, { bevel }));
/* a bar with flat faces and bevelled edges: rows [x, y, z, width along side, height] */
export function beam(p, rows, m, { side = [1, 0, 0], bevel = .28, caps = true } = {}) {
  if (p.q > 1 && rows.length > 3) rows = [rows[0], rows[rows.length >> 1], rows[rows.length - 1]];
  const n = rows.length, C = p.q || !bevel ? [[1, -1], [1, 1], [-1, 1], [-1, -1]] : (b => [[1, -b], [1, b], [b, 1], [-b, 1], [-1, b], [-1, -b], [-b, -1], [b, -1]])(1 - bevel * 2), R = [], TT = [];
  for (let i = 0; i < n; i++) { const a = rows[max(0, i - 1)], b = rows[min(n - 1, i + 1)]; let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...T) || 1; T = T.map(v => v / l); const d = side[0] * T[0] + side[1] * T[1] + side[2] * T[2]; let S = side.map((v, k) => v - T[k] * d); l = hypot(...S) || 1; S = S.map(v => v / l); const U = [T[1] * S[2] - T[2] * S[1], T[2] * S[0] - T[0] * S[2], T[0] * S[1] - T[1] * S[0]], [x, y, z, w, h] = rows[i]; TT.push(T); R.push(C.map(([s, u]) => [x + S[0] * s * w / 2 + U[0] * u * h / 2, y + S[1] * s * w / 2 + U[1] * u * h / 2, z + S[2] * s * w / 2 + U[2] * u * h / 2])); }
  const P = [], N = [], I = [], c = C.length; for (let k = 0; k < c; k++) { const o = P.length / 3; for (let i = 0; i < n; i++) { const a = R[i][k], b = R[i][(k + 1) % c], e = b.map((v, j) => v - a[j]), T = TT[i], u = [e[1] * T[2] - e[2] * T[1], e[2] * T[0] - e[0] * T[2], e[0] * T[1] - e[1] * T[0]], l = hypot(...u) || 1; P.push(...a, ...b); N.push(u[0] / l, u[1] / l, u[2] / l, u[0] / l, u[1] / l, u[2] / l); if (i) { const s = o + i * 2; I.push(s - 2, s - 1, s + 1, s - 2, s + 1, s); } } }
  if (caps) for (const e of [0, n - 1]) { const o = P.length / 3, d = e ? 1 : -1; for (const v of R[e]) { P.push(...v); N.push(...TT[e].map(t => t * d)); } for (let k = 1; k < c - 1; k++) e ? I.push(o, o + k, o + k + 1) : I.push(o, o + k + 1, o + k); }
  return p.add(P, N, I, m);
}

/* ---- wheels: centred, axle along x */
const ringPts = (r, n, wave = 0, k = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = r + (wave ? cos(a * k) * wave : 0); return [cos(a) * q, sin(a) * q]; });
/* R radius, W width, rr radius of the rim's edge. tread 'road' | 'slick' | 'block' */
export function tyre(p, R, W, rr, tread = 'road') {
  const q = p.q, h = R - rr, rm = rr + h * .42, k = lv(q, 7, 4, 2), at = a => [rm + (R - rm) * sin(a) ** .82, W / 2 * cos(a)], prof = [...Array.from({ length: k + 1 }, (_, i) => at(i / k * PI))]; prof.unshift([rr, W * .36]), prof.push([rr, -W * .36]); if (q > 1) prof.splice(0, 5, [rr, W * .5], [R, W * .28], [R, -W * .28], [rr, -W * .5]);
  p.lathe(prof.reverse(), 'rubber', [0, 0, 0], { axis: 'x', seg: 36 }); if (q || tread === 'slick') return;
  const n = tread === 'block' ? 18 : 13, P = [], N = [], I = [], w = tread === 'block' ? .0045 : .0032; for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const o = P.length / 3; for (let j = 0; j < 4; j++) for (const g of [-w, w]) { const a = PI / 2 + (e ? 1 : -1) * lerp(.22, 1.22, j / 3), [r, x] = at(a), b = (i + e * .5) / n * TAU + j * .085 + g * (j === 0 || j === 3 ? .4 : 1) / R, y = cos(b), z = sin(b), v = r + .0008; P.push(x, v * y, v * z); N.push(cos(a), sin(a) * y, sin(a) * z); } for (let j = 0; j < 3; j++) { const k = o + j * 2; e ? I.push(k, k + 2, k + 3, k, k + 3, k + 1) : I.push(k, k + 3, k + 2, k, k + 1, k + 3); } }
  p.add(P, N, I, 'gap');
}
/* o: { R, W, rr, tread, m rim, m2 spokes, style, n, stripe, hub, disc: [radius, x, petal?], disc2, drum, sprocket: [radius, x] } */
export function wheel(p, o) {
  const { R, W, rr = .218, m = 'black', m2 = m, n = 6, style = 'straight', hub = .032 } = o, q = p.q, hw = W * .36; tyre(p, R, W, rr, o.tread);
  p.lathe(q > 1 ? [[rr + .006, hw], [rr - .02, 0], [rr + .006, -hw]] : q ? [[rr + .003, hw + .002], [rr - .008, hw + .002], [rr - .02, hw * .4], [rr - .02, -hw * .4], [rr - .008, -hw - .002], [rr + .003, -hw - .002]] : [[rr + .003, hw + .002], [rr - .007, hw + .002], [rr - .007, hw + .002], [rr - .02, hw * .45], [rr - .02, -hw * .45], [rr - .007, -hw - .002], [rr - .007, -hw - .002], [rr + .003, -hw - .002]], m, [0, 0, 0], { axis: 'x', seg: 40 });
  if (o.stripe && q < 2) for (const e of [-1, 1]) p.at([0, 0, 0, 0, e < 0 ? PI : 0, 0], () => p.lathe([[rr - .001, hw + .0045], [rr - .007, hw + .0045]], o.stripe, [0, 0, 0], { axis: 'x', seg: 40 }));
  const re = rr - .018, sp = (a0, a1, w0, w1, x0 = 0, x1 = 0, r0 = hub * .8) => beam(p, (q ? [0, 1] : [0, .35, 1]).map(t => { const a = lerp(a0, a1, t), r = lerp(r0, re, t); return [lerp(x0, x1, t), r * cos(a), r * sin(a), lerp(W * .3, W * .2, t), lerp(w0, w1, t)]; }), m2, { caps: false });
  for (let i = 0; i < n; i++) { const a = i / n * TAU + .2, d = TAU / n;
    if (style === 'straight' || (q > 1 && /split|twin/.test(style))) sp(a, a, .03, .018); else if (style === 'swirl') sp(a, a + .28, .04, .017);
    else if (style === 'split') { sp(a - .05, a - d * .24, .02, .013); sp(a + .05, a + d * .24, .02, .013); }
    else if (style === 'twin') { sp(a - .1, a - .085, .013, .011); sp(a + .1, a + .085, .013, .011); }
    else if (style === 'blade') { sp(a, a + .1, .055, .03); }
  }
  const hx = W * .3; p.lathe(q ? [[0, -hx], [hub, -hx], [hub, hx], [0, hx]] : [[.012, -hx - .012], [hub * .8, -hx - .012], [hub * .8, -hx - .012], [hub * .8, -hx], [hub * 1.15, -hx * .6], [hub * 1.15, hx * .6], [hub * .8, hx], [hub * .8, hx + .012], [hub * .8, hx + .012], [.012, hx + .012]], m2, [0, 0, 0], { axis: 'x', seg: 14 });
  for (const d of [o.disc, o.disc2]) if (d) disc(p, ...d); if (q > 1) return;
  if (o.drum) p.lathe([[.02, -hx - .02], [o.drum * .9, -hx - .018], [o.drum, -hx - .008], [o.drum, -hx - .008], [o.drum, hx * .5], [o.drum, hx * .5], [.03, hx * .7]], m2, [0, 0, 0], { axis: 'x', seg: 18 });
  if (o.sprocket) { const [r, x] = o.sprocket, t = lv(q, 24, 0, 0); if (t) { const pts = []; for (let i = 0; i < t; i++) for (const [f, k] of [[0, -.5], [.4, .5], [.6, .5]]) { const a = (i + f) / t * TAU; pts.push([cos(a) * (r + k * .009), sin(a) * (r + k * .009)]); } p.at([x, 0, 0, 0, PI / 2, 0], () => face(p, pts, Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return ringPts(r * .17, 5).map(v => [v[0] + cos(a) * r * .66, v[1] + sin(a) * r * .66]).reverse(); }), 'steel', .002)); if (t) p.cyl(r * .93, .003, 'dark', [x, 0, 0], { axis: 'x', seg: 24 }); } else p.cyl(r, .006, 'steel', [x, 0, 0], { axis: 'x', seg: 20 }); p.cyl(r * .42, abs(x) - hx + .004, m2, [(x + hx) / 2, 0, 0], { axis: 'x', seg: 10 }); }
}
/* a flat shape with holes, seen from +z only */
const face = (p, pts, holes, m, z = 0) => { const V = q => q.map(v => new Vector2(v[0], v[1])), s = new Shape(V(pts)); s.holes = holes.map(h => new Path(V(h))); p.at([0, 0, z], () => p.geo(new ShapeGeometry(s, 1), m)); };
export function disc(p, r, x, inner = .6, m = 'disc') {
  const q = p.q, e = x < 0 ? -1 : 1; if (q > 1) { p.lathe([[r * inner, x - .002], [r, x - .002], [r, x + .002], [r * inner, x + .002]].slice(...(e > 0 ? [2, 4] : [0, 2])), m, [0, 0, 0], { axis: 'x', seg: 36 }); return; }
  const holes = q ? [] : [[.94, 0], [.83, .33], [.72, .66]].flatMap(([k, o]) => Array.from({ length: 12 }, (_, i) => { const a = (i + o) / 12 * TAU; return ringPts(.0046, 4).map(v => [v[0] + cos(a) * r * k * .985, v[1] + sin(a) * r * k * .985]).reverse(); }));
  p.at([x, 0, 0, 0, e * PI / 2, 0], () => { face(p, ringPts(r, q ? 20 : 36), [ringPts(r * inner, q ? 10 : 24).reverse(), ...holes], m, .0022); }); if (!q) p.lathe([[r * inner, e * -.0022], [r, e * -.0022], [r, e * -.0022], [r, e * .0022]][e < 0 ? 'reverse' : 'slice'](), 'dark', [x, 0, 0], { axis: 'x', seg: 36 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3, c = cos(a), s = sin(a); if (q) break; beam(p, [[x - e * .004, c * .03, s * .03, .005, .03], [x - e * .004, c * r * (inner + .06), s * r * (inner + .06), .005, .016]], 'black'); p.bolt(.006, .004, 'steel', [x + (e > 0 ? .0025 : -.0065), c * r * (inner + .05), s * r * (inner + .05)]); }
  p.cyl(.036, .012, 'black', [x - e * .005, 0, 0], { axis: 'x', seg: 10 });
}
/* a brake caliper hugging a disc of radius r at x, round the axle at angle a (0 = up, PI/2 = forward) */
export function caliper(p, r, x, a, m = 'black', c = [0, 0, 0]) {
  const q = p.q; if (q > 1) return; const k = r * .84, pt = (t, w, h, d = 0) => [c[0] + x + d, c[1] + cos(t) * k, c[2] + sin(t) * k, w, h]; beam(p, lv(q, [-.34, -.28, 0, .28, .34], [-.32, 0, .32], [-.32, .32]).map((t, i, A) => pt(a + t, q || (i && i < A.length - 1) ? .05 : .036, q || (i && i < A.length - 1) ? .05 : .034)), m, { bevel: .2 });
  if (!q) for (const t of [-.17, .17]) { p.cyl(.017, .012, m, [c[0] + x + (x < 0 ? -.028 : .028), c[1] + cos(a + t) * k, c[2] + sin(a + t) * k], { axis: 'x', seg: 9 }); }
}
/* a mudguard round a wheel: centre c, from and to are angles from the top, forward positive. f(t) scales its width along the way */
export function guard(p, c, R, W, from, to, m, { f = () => 1, drop = .035, crown = .012, inner = 'under' } = {}) {
  const q = p.q, nu = lv(q, 13, 7, 4), g = []; for (let i = 0; i <= nu; i++) { const t = i / nu, a = lerp(to, from, t), w = W * f(t); g.push((q > 1 ? [[1, -drop], [.6, crown * .6], [0, crown]] : [[1.02, -drop], [.98, -.004], [.72, crown * .55], [0, crown]]).map(([x, d]) => [c[0] + x * w, c[1] + cos(a) * (R + d), c[2] + sin(a) * (R + d)])); }
  const s = Skin.grid(g).mirror(), h = g.filter((_, i) => q > 1 || i % 2 === 0 || i === nu).map(r => [r[0], r[r.length - 2], r[r.length - 1]]); if (m) shell(p, s, { paint: m }, .004, inner, q > 1 ? new Skin() : Skin.grid(h).mirror()); return s;
}

/* ---- steering */
/* o: { x half spacing, r, low: material and radius of the lower legs, up, split 0..1 how far down the upper tube reaches, usd, top how far above the head } in the steered part's own space */
export function forks(p, s, o) {
  const L = s.fork.len, x = o.x, r = o.r || .018, R = o.R || .026, top = o.top ?? .1, mid = -L * (o.split ?? .55), bot = o.bot ?? -.17, low = o.lowM || 'silver', up = o.upM || 'chrome';
  p.both(() => {
    if (o.usd && p.q > 1) { p.rod([x, mid, 0], [x, top, 0], R, up); p.rod([x, -L, 0], [x, mid, 0], r, 'chrome'); } else if (o.usd) { p.lathe([[.0, mid], [R, mid], [R, mid], [R, mid + .03], [R * .94, mid + .034], [R * .94, top - .002], [R * .94, top - .002], [0, top]], up, [x, 0, 0], { seg: 12 }); p.lathe([[r, -L + .03], [r, mid]], 'chrome', [x, 0, 0], { seg: 12 }); beam(p, [[x, -L - .02, 0, .036, .05], [x, -L + .02, 0, .036, .05], [x, -L + .075, 0, .04, .044]], low, { bevel: .2 }); }
    else { p.lathe([[r, mid - .01], [r, top], [r, top], [0, top + .002]], up, [x, 0, 0], { seg: 9 }); p.lathe(p.q ? [[R * .9, -L], [R, mid + .01], [r, mid + .012]] : [[R * .85, -L - .02], [R, mid - .012], [R * 1.1, mid - .01], [R * 1.1, mid + .008], [r, mid + .014]], low, [x, 0, 0], { seg: 10 }); beam(p, [[x, -L - .026, .0, .034, .036], [x, -L + .03, 0, .034, .04]], low, { bevel: .25 }); if (o.boot && !p.q) p.lathe([[r * 1.6, mid + .008], [r * 1.5, mid + .04], [r * 1.05, mid + .05]], 'rubber', [x, 0, 0], { seg: 12 }); }
    if (p.q < 2) p.cyl(.014, .012, 'steel', [x + .02, -L, 0], { axis: 'x', seg: 10 });
  });
  if (!o.covered) for (const [y, h] of [[top - .035, .02], [bot, .03]]) { const w = x + R * 1.2; p.at([0, y, 0, -PI / 2, 0, 0], () => p.plate(soften([[w, -.028], [w, .028], [x * .5, .03], [0, .05], [-x * .5, .03], [-w, .028], [-w, -.028], [0, -.05]], p.q ? 0 : 1), h, o.clamp || 'black', [0, 0, 0], { bevel: .004 })); }
  if (p.q < 2) p.lathe([[0, bot], [.024, bot], [.024, top - .03], [0, top - .02]], 'black', [0, 0, 0], { seg: 10 }); p.rod([-x, -L, 0], [x, -L, 0], .009, 'steel', 8);
}
/* grips, controls, levers for both hands in the steered part's own space; the bar itself is given by path from the clamp (points for the left side) */
export function bars(p, s, { path, r = .011, m = 'black', levers = 1, cap = 'steel' }) {
  const [x, u, w] = s.grips, q = p.q; p.both(e => {
    p.tube([...path, [x - .06, u, w], [x + .058, u, w]], r, m, { sides: 7, seg: path.length * 3 }); const R = .0165, rib = []; if (!q) for (let i = 0; i <= 2; i++) { const t = -.046 + i * .036; rib.push([R + .0012, t], [R + .0012, t + .029], [R - .0014, t + .033]); }
    p.lathe([[.01, -.058], [R + .006, -.056], ...(q ? [[R, -.052], [R, .056]] : rib), [R, .058], [0, .06]], 'rubber', [x, u, w], { axis: 'x', seg: 9 }); if (q < 2) p.lathe([[.0145, .001], [.0145, .014], [.0145, .014], [0, .018]], cap, [x + .058, u, w], { axis: 'x', seg: 8 });
    if (q > 1) return; block(p, .036, .04, .038, 'plastic', [x - .078, u + .001, w + .004], .2); if (!q) { p.box(.012, .009, .008, e > 0 ? ['redplastic', '#c8641a'] : 'redplastic', [x - .074, u + .01, w - .017]); p.box(.016, .008, .006, 'satin', [x - .076, u - .005, w - .017]); }
    if (levers) { block(p, .03, .022, .03, 'black', [x - .11, u, w + .014]); beam(p, lv(q, [[x - .1, u, w + .03, .012, .014], [x - .06, u - .002, w + .048, .01, .014], [x - .02, u - .004, w + .056, .009, .012], [x + .03, u - .006, w + .054, .008, .011], [x + .052, u - .006, w + .06, .012, .012]], [[x - .1, u, w + .03, .012, .014], [x - .04, u, w + .054, .009, .012], [x + .05, u - .005, w + .057, .009, .012]]), 'silver', { side: [0, 0, 1] }); }
    if (e < 0 && q < 2 && levers) { block(p, .042, .026, .03, 'plastic', [x - .115, u + .028, w + .02]); p.box(.044, .005, .032, 'black', [x - .115, u + .043, w + .02]); }
  });
}
/* a mirror on the left: from a to its middle c, facing back */
export function mirror(p, a, c, { w = .066, h = .036, m = 'gloss', stalk = 'black', tilt = .1, turn = -.16, mid } = {}) {
  p.tube([a, mid || [lerp(a[0], c[0], .55), lerp(a[1], c[1], .6), lerp(a[2], c[2], .4) + .01], [c[0] - w * .35, c[1] - h * .2, c[2] + .012]], .0055, stalk, { sides: 5, seg: 6 });
  p.at([...c, tilt, turn, .08], () => { const E = 2.6, n = lv(p.q, 16, 8, 5), rim = (k, z) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = cos(t), s = sin(t); return [Math.sign(c) * abs(c) ** (2 / E) * w * k * (s < 0 ? .93 : 1), Math.sign(s) * abs(s) ** (2 / E) * h * k, z]; }), g = [rim(.001, .034), rim(.5, .029), rim(.85, .015), rim(1, -.004), rim(1, -.008), rim(.95, -.009)]; g.splice(4, 1); if (p.q > 1) g.splice(1, 2); p.skin(Skin.grid(g, { closed: true }), { paint: m }); p.at([0, 0, -.0085, 0, PI, 0], () => p.plate(rim(.955, 0).map(v => [v[0], v[1]]), .001, 'mirror')); });
}
/* an amber indicator on a rubber stalk at a; it points sideways (left) and lights towards way (+1 front, -1 back) */
export function winker(p, a, way = 1, len = .05) { const [x, y, z] = a; if (p.q > 1) return; p.rod([x, y, z], [x + len, y + .004, z], .0065, 'rubber', 6); p.at([x + len + .022, y + .005, z, way < 0 ? 0 : 0, way < 0 ? PI : 0, 0], () => { const n = lv(p.q, 9, 6, 6), rim = (kx, ky, Z) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU; return [cos(t) * .03 * kx, sin(t) * .0165 * ky, Z]; }); p.skin(Skin.grid([rim(.001, .001, -.028), rim(.6, .6, -.022), rim(1, 1, .006)], { closed: true }).flip(), { paint: 'plastic' }); p.skin(Skin.grid([rim(1, 1, .006), rim(.85, .85, .014), rim(.001, .001, .017)], { closed: true }).flip(), { paint: 'blink' }); }); }
/* number plate and its hanger, from the tail a down to the plate's middle b, leaning by tilt */
export function hanger(p, a, b, tilt = -.35, m = 'plastic', w = .19) {
  beam(p, [[a[0], a[1], a[2], .11, .02], [0, lerp(a[1], b[1], .5) + .01, lerp(a[2], b[2], .5) + .01, .07, .014], [0, b[1] + .03, b[2] + .016, .09, .012], [0, b[1] - .05, b[2] + .016 - Math.tan(tilt) * -.0 + .02, .08, .01]], m, { bevel: .1 });
  p.at([b[0], b[1], b[2], -tilt, PI, 0], () => { p.box(w + .008, .098, .006, 'plastic', [0, 0, -.004]); p.print('plate', w, .09, [0, 0, .0012]); }); p.box(.03, .02, .02, 'redplastic', [0, b[1] + .066, b[2] + .012]);
}

/* ---- drive and running gear */
/* chain round two sprockets in the zy plane: a = [z, y, r] front, b = [z, y, r] rear, at x */
export function chain(p, x, a, b, n = 20) {
  const q = p.q, d = hypot(b[0] - a[0], b[1] - a[1]), th = Math.atan2(b[1] - a[1], b[0] - a[0]), ph = Math.asin((b[2] - a[2]) / d), P = [], arc = (c, f, t, k) => { for (let i = 0; i <= k; i++) { const g = lerp(f, t, i / k); P.push([c[0] + cos(g) * c[2], c[1] + sin(g) * c[2]]); } }; /* a at the front: rear lies towards -z */
  if (q > 1) return p.side([[a[0], a[1] - a[2]], [a[0], a[1] + a[2]], [b[0], b[1] + b[2]], [b[0], b[1] - b[2]]], x, .01, 'dark'); arc(b, th - PI / 2 - ph, th + PI / 2 + ph, lv(q, 12, 6, 5)); arc(a, th + PI / 2 + ph, th + PI * 1.5 - ph, lv(q, 7, 5, 3)); P.push(P[0]);
  if (q) return beam(p, P.map(v => [x, v[1], v[0], .012, .012]), 'gun', { caps: false }); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const at = s => { let i = 1; while (i < P.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]); return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t)]; }, rows = [], T = L[P.length - 1];
  for (let i = 0; i < n; i++) for (const [f, h] of [[.08, .014], [.5, .009], [.92, .014]]) { const v = at((i + f) / n * T); rows.push([x, v[1], v[0], .013, h]); } rows.push(rows[0]); beam(p, rows, 'gun', { caps: false, bevel: 0 });
}
/* a round engine cover facing left at [x, y, z] */
export function cover(p, x, y, z, r, d, m = 'silver', { bolts = 6, dish = .7, ring } = {}) { if (p.q > 1 && r < .065) return; if (p.q) return p.lathe(p.q > 1 ? [[r, 0], [r * .8, d], [0, d]] : [[r, 0], [r, d * .5], [r * .9, d * .8], [r * dish, d], [0, d]], m, [x, y, z], { axis: 'x', seg: 22 }); p.lathe([[r, -.01], [r, d * .45], [r * .94, d * .75], [r * dish, d * .8], [r * (dish - .05), d], [0, d]], m, [x, y, z], { axis: 'x', seg: 15 }); if (ring && !p.q) p.lathe([[r * .5, d], [r * .46, d + .004], [r * .38, d + .001]], ring, [x, y, z], { axis: 'x', seg: 18 }); if (!p.q) for (let i = 0; i < bolts; i++) { const a = i / bolts * TAU + .3; p.box(.004, .009, .009, 'steel', [x + d * .77, y + cos(a) * r * .87, z + sin(a) * r * .87, a]); } }
/* a finned block: middle c, size, leaning forward by tilt */
export function fins(p, c, [w, h, d], n, tilt, m = 'silver', gap = 'gun') { p.at([...c, tilt, 0, 0], () => { p.box(w - .024, h, d - .024, gap, [0, 0, 0], 0); n = lv(p.q, n, Math.ceil(n * .6), 3); for (let i = 0; i < n; i++) p.box(w, h / n * (p.q > 1 ? .6 : .42), d, m, [0, -h / 2 + (i + .5) * h / n, 0], 0); }); }
/* left foot: peg, heel plate, gear lever; the right foot gets a brake pedal. m: metal */
export function feet(p, s, { m = 'silver', from = [.10, .40, -.2], fore = .16, rear, plate } = {}) {
  const [x, y, z] = s.pegs, q = p.q; p.both(e => {
    beam(p, [[from[0], from[1], from[2], .016, .04], [x - .05, y + .012, z - .012, .014, .03], [x - .045, y - .004, z, .02, .026]], m, { bevel: .2 }); if (q > 1) return p.rod([x - .045, y - .016, z], [x + .045, y - .016, z], .013, 'rubber'); p.lathe([[0, -.045], [.012, -.045], [.014, -.04], ...(q ? [] : [[.014, -.01], [.011, -.007], [.014, 0]]), [.014, .042], [.012, .046], [0, .046]], 'rubber', [x, y - .016, z], { axis: 'x', seg: 8 });
    const pz = z + fore, py = y - (e > 0 ? .012 : .02); p.tube([[x - .06, y - .02, z + .01], [x - .055, py - .012, lerp(z, pz, .5)], [x - .05, py, pz]], .006, m, { sides: 5, seg: 4, flat: 1.6 }); if (e > 0) p.cyl(.0085, .042, 'rubber', [x - .026, py, pz], { axis: 'x', seg: 8 }); else p.box(.04, .01, .034, m, [x - .034, py, pz]);
    if (plate) { p.skin(panel(plate, () => x - .068, 2, 2), { paint: m }); }
  });
}
export function stand(bike, a, b) { if (bike.q) return; const p = bike.stand ||= new Part(0); /* a part of its own: it folds away when riding */ p.tube([a, [lerp(a[0], b[0], .6), lerp(a[1], b[1], .62), lerp(a[2], b[2], .5)], b], .008, 'black', { sides: 6, seg: 5 }); p.box(.03, .006, .045, 'black', [b[0], b[1], b[2] - .008]); }
/* a shock with a spring from a (top) to b */
export function shock(p, a, b, { spring = 'white', R = .026, turns = 6, can } = {}) { const at = t => a.map((v, k) => lerp(v, b[k], t)); if (p.q > 1) return p.rod(a, b, R * .8, spring); p.rod(a, at(.3), R * .72, 'black', 7); p.rod(at(.2), b, .009, 'chrome', 5); if (!p.q) p.rod(at(.8), at(.86), R * 1.1, 'black', 8), p.rod(at(.1), at(.15), R * 1.1, 'black', 8); { const A = at(.15), B = at(.8), n = Math.round(turns * lv(p.q, 6, 4, 4)); p.tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, g = t * turns * TAU; return [lerp(A[0], B[0], t) + cos(g) * R, lerp(A[1], B[1], t), lerp(A[2], B[2], t) + sin(g) * R]; }), .0056, spring, { sides: 4, sharp: true, cap: false }); } if (!p.q) for (const c of [a, b]) p.cyl(.014, .026, 'black', c, { axis: 'x', seg: 6 }); if (can) p.rod(at(-.02), at(.22).map((v, k) => v + can[k]), .015, 'gold', 6); }
/* a muffler along points with a hollow end; rows of radius f(t) */
export function muffler(p, pts, r, m, { end = 'dark', flat = 1, tip = .6 } = {}) {
  p.tube(pts, t => r * (t < .12 ? .55 + t * 3.75 : t > .94 ? 1 - (t - .94) * 1.6 : 1), m, { sides: 13, seg: 8, flat, cap: false }); const n = pts.length, a = pts[n - 1], b = pts[n - 2], T = a.map((v, k) => v - b[k]), l = hypot(...T), d = T.map(v => v / l), o = t => a.map((v, k) => v + d[k] * t);
  p.tube([o(-.002), o(.0005)], r * .905, end, { sides: 16, flat }); p.tube([o(-.01), o(.02)], r * tip, m, { sides: 12, flat, cap: false }); p.tube([o(0), o(.017)], r * tip * .86, 'gap', { sides: 12, flat });
}
/* twin clocks or a screen in a housing, facing up and back at c */
export function clocks(p, c, w, h, tilt, kind = 'dial', m = 'plastic') { p.at([...c, 0, PI, 0], () => p.at([0, 0, 0, -tilt, 0, 0], () => { block(p, w, h, .036, m, [0, 0, -.019]); p.print(kind, w * .88, h * .84, [0, 0, .0012]); })); }
