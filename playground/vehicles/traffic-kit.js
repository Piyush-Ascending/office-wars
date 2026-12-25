/* What the street vehicles share on top of kit.js: soft boxes that can be cut into bodies, wheels, seated people, mirrors, lamps. */
import { Skin, Part, poly, line, clamp, lerp, smooth, soften, TAU } from './kit.js';
import { sign } from './signs.js';
const { abs, max, min, sin, cos, hypot, PI } = Math;
/* rounds the corners of an outline with true arcs; the skin under it needs enough points to follow */
export const round = (pts, r, n = 3) => pts.flatMap((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = hypot(...u), lv = hypot(...v), A = [p[0] + u[0] / lu * r, p[1] + u[1] / lu * r], B = [p[0] + v[0] / lv * r, p[1] + v[1] / lv * r]; return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, q = 1 - t; return [q * q * A[0] + 2 * q * t * p[0] + t * t * B[0], q * q * A[1] + 2 * q * t * p[1] + t * t * B[1]]; }); });
export { soften, poly, line, clamp, lerp, smooth, sign, abs, max, min };

/* a rounded rectangle, clockwise seen from +z; c points a corner, ny and nx extra points along the sides */
function rect(w, y0, y1, r, c, ny, nx) {
  const o = [], h = (y1 - y0) / 2; r = max(1e-4, min(r, w - 1e-4, h - 1e-4)); const X = w - r, corner = (x, y, a) => { for (let i = 0; i <= c; i++) { const t = a - i / c * PI / 2; o.push([x + cos(t) * r, y + sin(t) * r]); } }, run = (a, b, n) => { for (let i = 1; i <= n; i++) o.push([lerp(a[0], b[0], i / (n + 1)), lerp(a[1], b[1], i / (n + 1))]); };
  corner(X, y1 - r, PI / 2); run([w, y1 - r], [w, y0 + r], ny); corner(X, y0 + r, 0); run([X, y0], [-X, y0], nx); corner(-X, y0 + r, -PI / 2); run([-w, y0 + r], [-w, y1 - r], ny); corner(-X, y1 - r, PI); run([-X, y1], [X, y1], nx); return o;
}
/* a soft box as a Skin: half width w, from y0 to y1 and z0 to z1. r rounds the long edges, back and nose the edges of the two ends (0 leaves that end open).
   c, e: steps round the long and the end edges. f(p) -> [x, y, z] bends the whole thing before its shading is worked out */
export function soft({ w, y0, y1, z0, z1, r = .08, back = .06, nose = .06, c = 3, e = 3, ny = 3, nx = 2, nz = 2, caps = 3, f, tag = 'paint' }) {
  const rows = [], m = min(w, (y1 - y0) / 2) - .002, shut = z => { const h = (y1 - y0) / 2, k = rows[rows.length - 1] || rect(w - m, y0 + m, y1 - m, r - m, c, ny, nx); rows.push(k.map(p => w < h ? [0, p[1], z] : [p[0], y0 + h, z])); }, ring = (d, z) => rows.push(rect(w - d, y0 + d, y1 - d, r - d, c, ny, nx).map(p => [p[0], p[1], z]));
  if (back) { shut(z0); for (let i = 0; i < caps; i++) ring(lerp(m, back, i / caps), z0); for (let i = 0; i < e; i++) { const a = i / e * PI / 2; ring(back * (1 - sin(a)), z0 + back * (1 - cos(a))); } }
  for (let i = 0; i <= nz; i++) ring(0, lerp(z0 + back, z1 - nose, i / nz));
  if (nose) { for (let i = e - 1; i >= 0; i--) { const a = i / e * PI / 2; ring(nose * (1 - sin(a)), z1 - nose * (1 - cos(a))); } for (let i = caps - 1; i >= 0; i--) ring(lerp(m, nose, i / caps), z1); shut(z1); }
  const s = Skin.grid(rows, { closed: true, tag }); return f ? s.push(p => { const q = f(p); return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; }) : s;
}
/* cutters that look at the nose, the tail, the roof or the flanks of a Skin; side: 0 both, 1 left, -1 right */
/* cuts a convex outline exactly, however large the triangles are: u, v pick the plane, on(n) says which triangles look the right way */
function carve(s, pts, tag, from, u, v, on) {
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) pts = [...pts].reverse(); const ok = from && new Set([].concat(from)), I = s.I, T = s.T, mid = new Map(); s.I = []; s.T = [];
  const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), x0 = min(...X), x1 = max(...X), y0 = min(...Y), y1 = max(...Y);
  I.forEach((t, i) => {
    const was = T[i], A = t.map(k => s.P[k]), n = [0, 1, 2].map(k => s.N[t[0]][k] + s.N[t[1]][k] + s.N[t[2]][k]); if (ok && !ok.has(was) || !on(n.map(c => c / 3)) || A.every(p => p[u] <= x0) || A.every(p => p[u] >= x1) || A.every(p => p[v] <= y0) || A.every(p => p[v] >= y1)) return s.tri(...t, was);
    let cell = [...t]; const out = (c, k) => { for (let j = 1; j < c.length - 1; j++) s.tri(c[0], c[j], c[j + 1], k); };
    for (let e = 0; e < pts.length && cell.length > 2; e++) {
      const a = pts[e], b = pts[(e + 1) % pts.length], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, D = cell.map(k => { const d = ((b[0] - a[0]) * (s.P[k][v] - a[1]) - (b[1] - a[1]) * (s.P[k][u] - a[0])) / l; return abs(d) < 1e-5 ? 0 : d; }); if (D.every(d => d >= 0)) continue; if (D.every(d => d <= 0)) { out(cell, was); cell = []; break; }
      const inn = [], off = []; cell.forEach((k, j) => { const j2 = (j + 1) % cell.length, k2 = cell[j2]; if (D[j] >= 0) inn.push(k); if (D[j] <= 0) off.push(k); if (D[j] * D[j2] < 0) { const key = k < k2 ? k + '_' + k2 : k2 + '_' + k; let m = mid.get(key + e); if (m === undefined) { const q = D[j] / (D[j] - D[j2]), nn = s.N[k].map((c, w) => lerp(c, s.N[k2][w], q)), L = hypot(...nn) || 1; m = s.P.length; s.P.push(s.P[k].map((c, w) => lerp(c, s.P[k2][w], q))); s.N.push(nn.map(c => c / L)); mid.set(key + e, m); } inn.push(m); off.push(m); } }); out(off, was); cell = inn;
    }
    if (cell.length > 2) out(cell, tag);
  }); return s;
}
const convex = pts => { let sg = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], c = pts[(i + 2) % pts.length], k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (abs(k) < 1e-9) continue; if (sg && Math.sign(k) !== sg) return false; sg = Math.sign(k); } return true; };
const face = dir => (s, pts, tag, from) => pts.some(p => p[0] < -.12) && convex(pts) ? carve(s, pts, tag, from, 0, 1, n => n[2] * dir > .35) : s.cut((p, n) => max(poly(abs(p[0]), p[1], pts), .35 - n[2] * dir), tag, from);
/* front and back: outlines [x, y]; one that starts at x = -.1 stands for both halves. Flanks: outlines [z, y] */
export const onFront = face(1), onBack = face(-1);
export function onSide(s, pts, tag, from, side = 0) { for (const e of side ? [side] : [1, -1]) if (convex(pts)) carve(s, pts, tag, from, 2, 1, n => n[0] * e > .35); else s.cut((p, n) => max(poly(p[2], p[1], pts), .35 - n[0] * e), tag, from); return s; }
export const seam = (s, pts, tag = 'gap', from, w = .004, side = 0) => s.cut((p, n) => max(line(p[2], p[1], pts) - w, .35 - (side ? n[0] * side : abs(n[0]))), tag, from);
export const hoop = (z, y, r, n = 18) => Array.from({ length: n }, (_, i) => [z + cos(i / n * TAU) * r, y + sin(i / n * TAU) * r]), bar = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
/* the inside of a shell: the same skin a little smaller, seen from within; map as for Part.skin */
export function lining(p, s, map, d = .03) { const n = new Skin(); n.P = s.P.map((v, i) => v.map((a, k) => a - s.N[i][k] * d)); n.N = s.N.map(v => v.map(a => -a)); n.I = s.I.map(t => [t[0], t[2], t[1]]); n.T = s.T; return p.skin(n, map); }
/* wheel houses: sides tagged L and R by cut() sink towards the middle */
export function arches(p, s, z, y, r, depth, from) { for (const e of [1, -1]) { const t = 'arch' + e; onSide(s, hoop(z, y, r, p.q > 1 ? 10 : 22), t, from, e); p.hollow(s, t, depth, 'under', 'under', { dir: [-e, 0, 0] }); } }
/* the outermost point of a Skin along +z at (x, y), or along +x at (z, y): where to put a lamp or a badge */
export function reach(s, u, v, axis = 2, sign = 1) { const [a, b] = axis === 2 ? [0, 1] : [2, 1]; let best = -Infinity; for (const [i, j, k] of s.I) { const A = s.P[i], B = s.P[j], C = s.P[k], d = (B[a] - A[a]) * (C[b] - A[b]) - (C[a] - A[a]) * (B[b] - A[b]); if (abs(d) < 1e-9) continue; const p = ((u - A[a]) * (C[b] - A[b]) - (C[a] - A[a]) * (v - A[b])) / d, q = ((B[a] - A[a]) * (v - A[b]) - (u - A[a]) * (B[b] - A[b])) / d; if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue; best = max(best, sign * (A[axis] + p * (B[axis] - A[axis]) + q * (C[axis] - A[axis]))); } return sign * best; }

/* a wheel: axle along x, its good side towards +x. twin: two tyres side by side */
export function wheel(p, { R, W, rim = R * .6, m = 'silver', dish = .03, hub = R * .2, bolts = 0, holes = 0, twin = false, seg = 28 }) {
  const q = p.q, tyre = x => p.lathe(q > 1 ? [[rim, x - W / 2], [R, x - W / 2], [R, x + W / 2], [rim, x + W / 2]] : [[rim * .8, x - W / 2], [R - .22 * W, x - W / 2], [R - .03 * W, x - W * .42], [R, x - W * .3], [R, x + W * .3], [R - .03 * W, x + W * .42], [R - .22 * W, x + W / 2], [rim, x + W / 2 - .004], [rim, x + W / 2 - .02]], 'rubber', [0, 0, 0], { axis: 'x', seg });
  tyre(0); if (twin) tyre(-W * 1.12); const x = W / 2; p.lathe(q > 1 ? [[rim, x], [0, x - dish]] : [[rim * 1.02, x - .006], [rim * 1.02, x + .004], [rim * .93, x + .004], [rim * .9, x - .008], [rim * .82, x - dish], [hub * 1.5, x - dish * .5], [hub * 1.5, x - dish * .5], [hub, x - dish * .4], [hub, x - dish * .4], [hub * .9, x + dish * .3], [hub * .9, x + dish * .3], [0, x + dish * .36]], m, [0, 0, 0], { axis: 'x', seg });
  if (q < 2) for (let i = 0; i < holes; i++) { const a = i / holes * TAU, r = rim * .64; p.at([x - dish * .72, cos(a) * r, sin(a) * r], () => p.cyl(rim * .1, .012, 'gap', [0, 0, 0], { axis: 'x', seg: 8 })); } if (!q) for (let i = 0; i < bolts; i++) { const a = (i + .5) / bolts * TAU; p.bolt(rim * .055, .018, 'steel', [x - dish * .45, cos(a) * hub * 1.28, sin(a) * hub * 1.28]); }
}
/* a mudguard over a wheel, axle along x: from and to are angles from straight up, forward is plus */
export function guard(p, at, r, w, from, to, m, thick = .012) { const c = r * .06, k = thick; p.lathe([[r, -w], [r + c, -w * .8], [r + c * 1.6, 0], [r + c, w * .8], [r, w], [r - k, w], [r + c - k, w * .8], [r + c * 1.6 - k, 0], [r + c - k, -w * .8], [r - k, -w]], m, at, { axis: 'x', seg: 14, from: PI - to, arc: to - from }); }
/* round lamp looking along +z: bowl, bulb and clear front */
export function lamp(p, x, y, z, r, { bulb = 'head', rim = 'chrome', pitch = 0, yaw = 0, deep = .5 } = {}) {
  p.at([x, y, z, pitch, yaw, 0], () => { if (p.q > 1) return p.cyl(r, .03, bulb, [0, 0, 0], { axis: 'z', seg: 14 }); p.lathe([[r * .9, -r * deep], [r * 1.12, -r * .1], [r * 1.12, .006], [r, .012]], rim, [0, 0, 0], { axis: 'z', seg: 20 }); p.lathe([[r, .008], [r * .8, -r * .2], [r * .3, -r * .42], [0, -r * .44]], 'reflector', [0, 0, 0], { axis: 'z', seg: 18 }); p.ball(r * .52, bulb, [0, 0, -r * .16], 12); p.lathe([[r, .008], [r * .72, .022], [0, .032]], 'lens', [0, 0, 0], { axis: 'z', seg: 18 }); });
}
export function mirror(p, from, to, w, h, m = 'black') { p.tube([from, [lerp(from[0], to[0], .7), lerp(from[1], to[1], .35), lerp(from[2], to[2], .6)], to], .008, 'black', { sides: 5 }); p.at([to[0], to[1], to[2], 0, .12, 0], () => { p.box(w, h, .045, m, [0, 0, .01], .018); if (p.q < 2) p.box(w * .84, h * .86, .004, 'mirror', [0, 0, -.0145]); }); }
/* a number plate that faces forward, or backward */
export function plate(p, cell, y, z, back, w = .26, h = .15, x = 0) { p.box(w + .02, h + .02, .012, 'black', [x, y, z]); sign(p, cell, w, h, [x, y, z + (back ? -.0085 : .0085), 0, back ? PI : 0, 0], .15); }

/* two bones between a and b that bend towards k */
function joint(a, b, l1, l2, k) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = min(hypot(...d), (l1 + l2) * .995), u = d.map(v => v / (hypot(...d) || 1)), t = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(max(0, l1 * l1 - t * t)), s = k[0] * u[0] + k[1] * u[1] + k[2] * u[2], n = k.map((v, i) => v - u[i] * s), q = hypot(...n) || 1; return [a[0] + u[0] * t + n[0] / q * h, a[1] + u[1] * t + n[1] / q * h, a[2] + u[2] * t + n[2] / q * h]; }
/* a grown-up in the game's own proportions, sitting or standing. hip: the middle of the hips; lean: forward, in radians; hands, feet: [left, right] in the same frame.
   hat: 'helmet' | 'cap' | null; look: helmet or cap colour; badge: a sign on the back; hair, beard, glasses */
export function person(p, { hip, lean = .1, yaw = 0, hands, feet, shirt = '#ffffff', pants = '#22242a', shoes = '#eceeee', skin = '#c98a5e', hair = '#1a1512', hat = null, look = shirt, beard = null, glasses = false, badge = null, vest = null, knees = [.25, .6, 1], long = false, size = 1 } = {}) {
  const q = p.q, S = ['fabric', shirt], T = ['fabric', pants], K = ['plastic', skin, .62], seg = [14, 9, 6][q];
  p.at([hip[0], hip[1], hip[2], 0, yaw, 0, size], () => {
    if (size !== 1) { hands = hands.map(h => h.map(v => v / size)); feet = feet.map(h => h.map(v => v / size)); } const c = cos(lean), s = sin(lean), up = (x, y, z) => [x, y * c - z * s, y * s + z * c], mk = (rows, m) => { const R = rows.map(([y, w, d, z = 0]) => Array.from({ length: seg }, (_, i) => { const a = -i / seg * TAU, x = cos(a), k = sin(a); return up(Math.sign(x) * abs(x) ** .8 * w, y, z + Math.sign(k) * abs(k) ** .8 * d); })); p.skin(Skin.grid(R, { closed: true }).flip(), { paint: m }); };
    mk([[-.10, .001, .001], [-.10, .13, .11], [-.02, .165, .135], [.10, .16, .13], [.24, .165, .125], [.36, .175, .11], [.415, .13, .085], [.44, .055, .05]], S); if (vest) mk([[.02, .17, .143], [.10, .167, .138], [.24, .172, .133], [.37, .176, .116]], ['fabric', vest]);
    for (const e of [0, 1]) {
      const g = e ? -1 : 1, sh = up(g * .165, .355, 0), H = hands[e], el = joint(sh, H, .235, .225, [g * .55, -.8, -.35]), hp = [g * .085, -.03, .02], F = feet[e], kn = joint(hp, [F[0], F[1] + .06, F[2] - .02], .36, .36, [g * knees[0], knees[1], knees[2]]);
      const cuff = .62; p.tube([sh, [lerp(sh[0], el[0], cuff), lerp(sh[1], el[1], cuff), lerp(sh[2], el[2], cuff)]], t => .062 - .006 * t, S, { sides: 8 }); if (long) p.tube([sh, el, H], t => .052 - .014 * t, S, { sides: 7, seg: 6 }); else p.tube([sh, el, H], t => .046 - .012 * t, K, { sides: 7, seg: 6 }); p.ball(.044, K, H, 9);
      p.tube([hp, kn, [F[0], F[1] + .07, F[2] - .02]], t => .085 - .03 * t, T, { sides: 8, seg: 7 }); p.box(.095, .085, .22, ['white', shoes, .6], [F[0], F[1] + .04, F[2] + .035], .035);
    }
    const [, hy, hz] = up(0, .64, .02), R = .175; p.at([0, hy, hz, lean * .35, 0, 0], () => {
      p.rod([0, -.24, -.01], [0, -.1, 0], .055, K, 8); p.at([0, 0, 0, 0, 0, 0, [1, 1.06, .98]], () => p.ball(R, K, [0, 0, 0], [22, 13, 8][q]));
      if (q < 2) { for (const g of [1, -1]) { p.at([g * .066, .0, R * .905, 0, g * .36, 0, [.75, 1.25, .4]], () => p.ball(.022, 'gloss', [0, 0, 0], 8)); if (hat !== 'helmet') p.ball(.034, K, [g * R * .98, -.01, 0], 8); p.box(.05, .012, .012, ['plastic', hair], [g * .066, .052, R * .925], .004); } p.ball(.02, K, [0, -.035, R * .97], 8); if (glasses) { for (const g of [1, -1]) p.tube(Array.from({ length: 10 }, (_, i) => [g * .068 + cos(i * .628) * .044, sin(i * .628) * .038, R * .98]), .005, 'gloss', { sides: 4, closed: true }); } }
      if (beard === 'full') p.skin(shellOf(R * 1.05, q, (x, y, z) => y < -.045 - max(0, z) * .28 && z > -.03), { paint: ['plastic', hair, .8] }); else if (beard && q < 2) p.tube([[-.055, -.082, R * .87], [0, -.062, R * .985], [.055, -.082, R * .87]], t => .016 - .012 * abs(t - .5) * 1.6, ['plastic', hair, .8], { sides: 6, seg: 8 });
      if (hat !== 'helmet') p.skin(shellOf(R * 1.09, q, (x, y, z) => y > .06 + z * .35 || z < -.03 && y > -.09), { paint: ['plastic', hair, .75] });
      if (hat === 'cap') { p.skin(shellOf(R * 1.14, q, (x, y) => y > .055), { paint: ['fabric', look] }); p.at([0, .06, R * .95, .18, 0, 0, [1, .12, .75]], () => p.ball(.135, ['fabric', look], [0, 0, 0], 14)); }
      if (hat === 'helmet') { const m = ['plastic', look, .16], open = (x, y, z) => z > 0 && y > -.10 && y < .075 && abs(x) < .165; if (q > 1) { p.ball(.225, m, [0, .02, -.01], 12); p.box(.27, .13, .1, 'gloss', [0, 0, .17]); return; }
        const sk = soft({ w: .205, y0: -.20, y1: .245, z0: -.225, z1: .215, r: .19, back: .17, nose: .15, c: q ? 3 : 6, e: q ? 3 : 6, ny: 0, nx: 0, nz: 1, caps: 2 }); onFront(sk, [[-.1, -.075], [.115, -.075], [.158, -.03], [.158, .035], [.12, .085], [-.1, .085]], 'eye'); p.skin(sk, { paint: m }); p.at([0, 0, 0], () => { sk.cut((v, n) => 1, 'none'); p.walls(sk, 'eye', v => sk.P[v].map((a, k) => a - (k === 2 ? .05 : 0)), 'gap'); }); p.at([0, .125, .205, -.45, 0, 0], () => p.box(.30, .012, .09, 'gloss', [0, 0, 0], .005)); for (const g of [1, -1]) p.cyl(.03, .02, 'gloss', [g * .205, .035, .02], { axis: 'x', seg: 12 }); }
    });
    if (badge && q < 2) p.at([0, 0, 0, lean, 0, 0], () => sign(p, badge, .22, .083, [0, .27, -.131, 0, PI, 0]));
  });
}
/* part of a ball: only where keep(x, y, z) says so */
function shellOf(r, q, keep) { const n = [22, 13, 8][q], m = n >> 1, rows = []; for (let i = 0; i <= m; i++) { const a = i / m * PI; rows.push(Array.from({ length: n }, (_, j) => { const b = j / n * TAU; return [cos(b) * sin(a) * r, cos(a) * r * 1.05, sin(b) * sin(a) * r]; })); } const s = Skin.grid(rows, { closed: true }), mid = t => [0, 1, 2].map(k => (s.P[t[0]][k] + s.P[t[1]][k] + s.P[t[2]][k]) / 3), on = s.I.map(t => keep(...mid(t))); s.I = s.I.filter((_, i) => on[i]); s.T = s.T.filter((_, i) => on[i]); const v = s.I[0], c = mid(v), n0 = s.N[v[0]]; return n0[0] * c[0] + n0[1] * c[1] + n0[2] * c[2] < 0 ? s.flip() : s; }
/* far away the wheels are simply part of the body: fewer things to draw. spots: [x, y, z, make] */
export function rolling(q, part, b, spots) { const o = {}; for (const [n, x, y, z, make] of spots) { if (q > 1) b.at([x, y, z, 0, x < 0 ? PI : 0, 0], () => make(b)); else { const w = part(); make(w); o[n] = w; } } return o; }
