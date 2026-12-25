/* Puts a car together from its curves, cut-outs and extras. Each car in cars.js only says what is its own. */
import { Skin, pod, poly, clamp, lerp, TAU } from './kit.js';
import { Matrix4 } from 'three';
import { shell, gap, thin } from './cars-shell.js';
import { wheel, steering, cabin, mirror, handle } from './cars-parts.js';

const NET = [{ ns: 25, rows: [1, 2, 1, 2, 2, 1], nf: 4, nx: 3 }, { ns: 12, rows: [1, 1, 1, 1], nf: 2, nx: 2, of: [1, 2, 4] }, { ns: 9, rows: [1, 1, 1], nf: 1, nx: 1, of: [1, 4] }], INNER = [{ ns: 11, rows: [1, 2, 1], nf: 2, nx: 2, of: [3, 4] }, { ns: 6, rows: [1, 1, 1], nf: 2, nx: 1, of: [3, 4] }], TOL = [.005, .02, .06];
/* rounds the corners of an outline to about r metres; a corner may carry its own as a third number */
export const corners = (pts, r = .02) => pts.flatMap((p, i) => { const n = pts.length, a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], R = p[2] ?? r; if (!R) return [[p[0], p[1]]]; const to = q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(R / (l || 1), .48); return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; }, A = to(a), B = to(b); return [0, .3, .7, 1].map(t => [0, 1].map(k => (1 - t) * (1 - t) * A[k] + 2 * t * (1 - t) * p[k] + t * t * B[k])); });
/* an outline on a corner of the car, seen from 45 degrees: points ['f'|'r', x, y] on the nose or tail, or ['s', z, y] on the flank */
export function zone(S, end, pts, r = .015) { const k = Math.SQRT1_2, o = pts.map(([a, b, c]) => { const p = S.on(a, b, c); return [(p[0] - end * p[2]) * k, c]; }), out = corners(o, r); return p => p[2] * end < .4 ? 9 : poly((p[0] - end * p[2]) * k, p[1], out); }
/* front or tail view, side view */
export const face = (end, pts, r = .02, z0 = .5) => { const o = corners(pts, r); return p => p[2] * end < z0 ? 9 : poly(p[0], p[1], o); };
export const flank = (pts, r = .02, x0 = .42) => { const o = corners(pts, r); return p => Math.max(poly(p[2], p[1], o), x0 - p[0]); };
/* both halves of an outline that crosses the middle: give its +x points from top to bottom */
export const sym = pts => [...pts, ...pts.slice().reverse().map(([x, y]) => [-x, y])];

/* something thin following the surface: pts as for S.on, depth below it */
export function run(p, S, pts, depth, r, m, o) { return p.tube(pts.map(([k, a, b, d = depth]) => S.on(k, a, b, d)), r, m, { sides: 5, seg: (pts.length - 1) * (p.q ? 4 : 3), ...o }); }
/* +z turned to look along the surface's normal at a point */
export function aim(p, a, fn, d = 0) { const n = a.n, yaw = Math.atan2(n[0], n[2]), pit = Math.asin(clamp(n[1], -1, 1)); return p.at([a[0] - n[0] * d, a[1] - n[1] * d, a[2] - n[2] * d, 0, yaw, 0], () => p.at([0, 0, 0, -pit, 0, 0], () => fn(p))); }
/* a lamp unit looking along +z: bowl, glass ball, bright ring */
export function beam(p, r, m = 'head', ring = 'chrome') { if (p.q) return p.lathe([[r * .85, .012], [0, .016]], m, [0, 0, 0], { axis: 'z', seg: 14 }); p.lathe([[r, .016], [r * .62, -.012]], 'reflector', [0, 0, 0], { axis: 'z', seg: 14 }); p.lathe([[r * 1.12, -.01], [r, .016]], ring, [0, 0, 0], { axis: 'z', seg: 14 }); return p.lathe([[r * .66, -.006], [r * .42, .01], [0, .016]], m, [0, 0, 0], { axis: 'z', seg: 12 }); }

export function car(q, part, s, c) {
  const S = shell(c), p = part(), front = part(), broken = part(), sk = S.net(NET[q]), W = c.wheel, tag = (f, t, from, tol = TOL[q]) => { S.cut(sk, f, t, from, tol); return cutter; }, cutter = { cut: tag }, xi = s.track - s.tyre / 2 - .1;
  /* openings */
  for (const [z, y, r] of c.arches) tag(v => Math.hypot(v[2] - z, v[1] - y) - r, 'arch', 'paint', TOL[q] * .3); if (!q) for (const [z, y, r, , w] of c.arches) for (const k of [.5, 1.05, 1.6]) sk.cut(v => Math.hypot(v[2] - z, v[1] - y) - r - w * k, 'paint', 'paint'); 
  const { screen, rearGlass, sides, band } = c.glass, sc = face(1, screen, .05, .1), rg = face(-1, rearGlass, .06, c.glass.tail), sg = sides.map(w => flank(w, .035)), bands = [].concat(band.length && typeof band[0][0] === 'number' ? [band] : band).map(b => flank(b, .03)), cow = v => v[2] + c.wrap * v[0] * v[0] - c.glass.cowl, scz = v => Math.max(sc(v), cow(v) + .03);
  tag(v => Math.max(sc(v) - .028, cow(v)), 'black', 'paint').cut(v => rg(v) - (c.glass.rearRim ?? .03), 'black', 'paint'); for (const b of bands) tag(b, 'black', 'paint'); tag(scz, 'glass', 'black').cut(rg, 'glass', 'black'); for (const g of sg) tag(g, 'glass', 'black');
  c.cut?.(cutter, S, q); if (c.clad) tag(c.clad, 'clad', 'paint');
  if (q < 2) for (const [i, [f0, from]] of c.gaps(S).entries()) { const f = i === 2 ? v => Math.max(f0(v), -cow(v)) : f0; /* the bonnet's gap stops at the screen */ if (!q || !from) for (const t of from || ['paint']) gap(S, sk, f, q ? .0045 : .0032, t, TOL[q]); }
  sk.N = sk.P.map(v => S.normal(...v)); const ease = c.ease || 1; thin(sk, [.002 * ease, .009 * ease, .03][q], [1 - .007 * ease, 1 - .05 * ease, .82][q], [.28, .6, 1.1][q]);
  const map = { paint: 'paint', black: 'gloss', clad: 'cladding', gap: 'gap', glass: 'glass', head: 'lens', grille: 0, low: 0, fog: 0, ...c.map, ...(q > 1 && { glass: 'gloss', head: 'day', tail: 'tail', grille: 'gap', low: 'gap', fog: 'gap' }) };
  p.both(() => {
    const whole = Object.assign(Object.create(sk), { rim: t => sk.rim(t).filter(([a, b]) => sk.P[a][0] > 1e-4 || sk.P[b][0] > 1e-4) }); if (q < 2) c.pre(p, whole, S, q); p.skin(sk, { ...map, glass: 0, black: 0 }); const pn = S.pane(sk, v => scz(v) < .002 ? 't' : rg(v) < .002 ? 'r' : 's'); if (q < 2) pn.T = pn.T.map((t, i) => t === 'glass' && pn.I[i].every(v => scz(pn.P[v]) < .02) ? 'front' : t); p.skin(pn, { glass: map.glass, black: 'gloss' });
    /* the windscreen is a part of its own: whole, or with a hole through it and white cracks round the edge */
    if (q < 2 && !front.k) { front.k = 1; front.both(() => front.skin(pn, { front: map.glass })); if (!q) { Object.setPrototypeOf(pn, Skin.prototype); for (const d of [.15, .035, 0]) pn.cut(v => { const a = Math.atan2(v[1] - s.driver.eye[1], v[0] + .02); return Math.hypot(v[0], (v[1] - s.driver.eye[1]) * 1.25) - .40 - d - (.05 + d * .55) * Math.sin(a * 17) - (.03 + d * .3) * Math.sin(a * 31 + 1); }, d === .15 ? 'crack' : d ? 'white' : 'hole', ['front', 'crack', 'white']); broken.both(() => broken.skin(pn, { front: ['glass', '#8fa3a8', .5], crack: ['glass', '#dbe7ea', .8], white: ['glass', '#ffffff', .96] })); } }
    /* wheel wells */
    const edge = { P: sk.P, rim: t => sk.rim(t).filter(([a, b]) => { const A = sk.P[a], B = sk.P[b]; return Math.max(Math.abs(A[1] - S.sill(A[2])), Math.abs(B[1] - S.sill(B[2]))) > .012; }) }; p.walls(edge, 'arch', v => [xi, sk.P[v][1], sk.P[v][2]], 'under');
    for (const [z, y, r] of c.arches) { const o = [], y0 = Math.asin(clamp((S.sill(z) + .005 - y) / r, -1, 1)), n = q > 1 ? 5 : q ? 8 : 12; for (let i = 0; i <= n; i++) { const a = lerp(y0, Math.PI - y0, i / n); o.push([z + Math.cos(a) * (r + .004), y + Math.sin(a) * (r + .004)]); } p.side(o, xi, .004, 'under'); }
    /* underneath */
    const zn = S.on('f', 0, c.chin[0] + .01)[2] - .01, zt = S.on('r', 0, c.chin[1] + .01)[2] + .01, rows = [], n = q ? 10 : 18; for (let i = 0; i <= n; i++) { const z = lerp(zt, zn, i / n), y = Math.max(S.sill(z), z > 0 ? lerp(S.sill(z), c.chin[0], clamp((z - 1.2) / .4, 0, 1)) : lerp(S.sill(z), c.chin[1], clamp((-z - 1.4) / .3, 0, 1))) + .008, x = Math.max(.02, S.on('s', z, y + .004)[0] - .004); rows.push([0, xi / x, 1].map(k => [x * Math.min(1, k), y, z])); }
    const fl = Skin.grid(rows, { tag: 'under' }); if (fl.N[4][1] > 0) fl.flip(); for (const [z, , r] of c.arches) fl.cut(v => Math.max(Math.abs(v[2] - z) - r * .97, xi - .002 - v[0]), 'x'); p.skin(fl, { under: 'under' });
    /* the inside of the shell */
    if (q < 2) {
      if (!q) p.walls(whole, 'glass', v => sk.P[v].map((a, k) => a - sk.N[v][k] * .036), 'gap'); const n = S.net(INNER[q]), I = c.in; for (const f of [scz, rg, ...sg]) S.cut(n, f, 'x', 'paint', q ? .03 : .014); n.cut(v => Math.min(v[1] - I.floor, I.front - v[2]), 'x', 'paint').drop('x').cut(v => S.belt(v[2]) + .01 - v[1], 'roof', 'paint'); thin(n, .006, .95, .5); n.P = n.P.map((v, i) => v.map((a, k) => a - n.N[i][k] * .034)); n.N = n.N.map(v => v.map(a => -a)); for (const t of n.I) [t[1], t[2]] = [t[2], t[1]]; p.skin(n, { paint: I.trim || 'dash', roof: I.lining || 'beige' });
    }
  });
  /* a dark apron under the lower edge of the screen, so nobody looks into the nose from the driver's seat */
  if (q < 2) { const rows = [], x1 = S.W(c.glass.cowl - .1, S.belt(0)) - .05; for (let i = 0; i <= 8; i++) { const x = lerp(-x1, x1, i / 8), a = S.on('t', Math.abs(x), c.glass.cowl - .035 - c.wrap * x * x); rows.push([[x, a[1] - .008, a[2]], [x, a[1] - .3, a[2]]]); } const k = Skin.grid(rows, { tag: 'gap' }); if (k.N[8][2] > 0) k.flip(); p.skin(k, { gap: 'gap' }); }
  cabin(p, s, c, S); if (c.mirror) p.both(() => mirror(p, S, c.mirror.at, c.mirror)); for (const [z, y] of c.handles || []) p.both(() => handle(p, S, z, y, c.handle)); c.extras?.(p, S, q, sk);
  const out = { body: p, wheel: wheel(part(), { r: s.wheel, w: s.tyre, ...W }) }; if (q < 2) { out.steer = steering(part(), s.driver.wheel, c); out.screen = front; if (!q) out.broken = broken; } return out;
}
/* a roof spoiler: [z, half width, underside, top] from the roof backwards */
export function spoiler(p, rows, m = 'paint', crown = .06) { const k = pod(rows.map(r => [...r, 7]), { along: p.q ? 2 : 5, around: p.q > 1 ? 8 : p.q ? 12 : 24 }); k.push(v => [0, -crown * v[0] * v[0], 0]); return p.skin(k, { paint: m }); }
/* bars across the nose or tail, w(y) their half width */
export const bars = (p, S, k, ys, w, depth, r, m, o) => { for (const y of ys) { const x = typeof w === 'function' ? w(y) : w; run(p, S, [-1, -.5, 0, .5, 1].map(i => [k, i * x, y]), depth, r, m, { seg: 4, sharp: true, ...o }); } };
/* a rail along the roof, standing on its two ends */
export function rail(p, S, x, z0, z1, h, m) { if (p.q < 2) p.both(() => run(p, S, [['t', x, z0, .01], ['t', x, z0 - .10, -h], ['t', x, (z0 + z1) / 2, -h], ['t', x, z1 + .10, -h], ['t', x, z1, .01]], 0, .016, m, { sides: 6, seg: 8, flat: 1.2 })); }
/* number plate in a black frame */
export function plate(p, a, w = .46, tilt = 0) { aim(p, a, () => { if (p.q) p.M.multiply(new Matrix4().makeTranslation(0, 0, .009)); p.box(w + .02, .12, .012, 'black', [0, 0, .004, tilt, 0, 0]); p.print('plate', w, .105, [0, 0, p.q > 1 ? .011 : .0115, tilt, 0, 0]); }); }
/* rods in a criss-cross that stay inside an outline on the nose */
export function mesh(p, S, inside, [x0, x1, y0, y1], step, slope, depth, r, m) { if (p.q > 1) return; if (p.q) step *= 1.8; for (const d of [1, -1]) for (let o = x0 - (y1 - y0) / slope; o < x1 + (y1 - y0) / slope; o += step) { const L = []; for (let i = 0; i <= 24; i++) { const y = lerp(y0, y1, i / 24), x = o + (d > 0 ? y - y0 : y1 - y) / slope; if (x >= x0 && x <= x1 && inside([x, y, 2]) < -.002) L.push([x, y]); } if (L.length > 1) { const a = L[0], b = L[L.length - 1], pt = v => { const z = S.on('f', Math.abs(v[0]), v[1]); return [v[0], v[1], z[2] - depth]; }; p.tube([pt(a), pt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), pt(b)], r, m, { sides: 3, sharp: true, cap: false }); } } }
export { gap, TAU };
