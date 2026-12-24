/* The shell of a car: a smooth solid described by curves (roof line, plan, nose, tail, flanks), wrapped in a net of points that follows its lines.
   Points and shading both come from the solid itself, so highlights stay clean however few triangles there are. */
import { Skin, clamp, lerp, smooth } from './kit.js';

/* straight lines through [t, value], rounded off over +-blur: planes with soft bends, which is how bodywork is drawn. f(t), f.s(t) = slope */
export function curve(rows, blur = .05) {
  if (typeof rows === 'number') { const f = () => rows; f.s = () => 0; return f; }
  const H = .01, n0 = rows.length, a = rows[0][0] - .4, n = Math.ceil((rows[n0 - 1][0] - a + .4) / H) + 1; let v = new Float64Array(n), i = 1;
  for (let k = 0; k < n; k++) { const t = a + k * H; while (i < n0 - 1 && t > rows[i][0]) i++; const p = rows[i - 1], q = rows[i]; v[k] = p[1] + (q[1] - p[1]) * (t - p[0]) / (q[0] - p[0]); }
  const w = Math.max(1, Math.round(blur / H / 1.6)); for (let pass = 0; pass < 3; pass++) { const o = v.slice(); let sum = 0; for (let k = 0; k < 2 * w + 1; k++) sum += v[k]; for (let k = w; k < n - w - 1; k++) { o[k] = sum / (2 * w + 1); sum += v[k + w + 1] - v[k - w]; } v = o; }
  const f = t => { const x = clamp((t - a) / H, 1, n - 2.001), k = x | 0, u = x - k, p = v[k - 1], q = v[k], r = v[k + 1], s = v[k + 2] ?? r; return q + .5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))); };
  f.s = t => (f(t + H) - f(t - H)) / (2 * H); return f;
}
/* the larger of two distances, with the corner between them rounded to radius r */
const round = (a, b, r) => { const x = a + r, y = b + r; return x > 0 && y > 0 ? Math.sqrt(x * x + y * y) - r : Math.max(a, b); };

/* c: { top [[z, y]], crown, wrap, plan [[z, halfWidth]], flank [[y, inset]], belt [[z, y]], cabin [[height over the belt, inset]], nose [[y, z]], noseX [[x, set back]], tail, tailX (the same, measured backwards),
        edge [[z, radius along roof and bonnet]], corner, sill [[z, y]], arches [[z, y, radius, flare, wide]], bump(side, z, y), dent(x, y, z), lift(x, z), rows: heights the net should follow } */
export function shell(c) {
  const top = curve(c.top, c.topBlur ?? .07), slope = curve(c.top.flatMap((r, i) => i ? [[(r[0] + c.top[i - 1][0]) / 2, 1 / Math.hypot(1, (r[1] - c.top[i - 1][1]) / (r[0] - c.top[i - 1][0]))]] : []), .06), plan = curve(c.plan, .16), flank = curve(c.flank, .025), belt = curve(c.belt, .06), cabin = curve(c.cabin, .025), green = curve(c.green || 0, .15), nose = curve(c.nose, c.noseBlur ?? .03), noseX = curve(c.noseX, .09), tail = curve(c.tail, c.tailBlur ?? .03), tailX = curve(c.tailX, .08), edge = curve(c.edge, .12), sill = curve(c.sill, .06);
  const W = (z, y) => { const h = y - belt(z); let w = plan(z) - flank(y) - cabin(h) - (h > 0 ? green(z) * smooth(0, .3, h) : 0); for (const [az, ay, r, flare, wide] of c.arches) { const e = Math.hypot(z - az, y - ay) - r; if (e < wide * 1.6) w += flare * (1 - smooth(wide * .45, wide * 1.6, e)); } return c.bump ? w + c.bump(z, y, w) : w; };
  const g = (x, y, z) => {
    const t = z + c.wrap * x * x, a = (y - top(t) + c.crown * x * x - (c.lift ? c.lift(x, z) : 0)) * slope(t), b = x - W(z, y), f = z > 0 ? (z - nose(y) + noseX(x) - (c.dent ? c.dent(x, y) : 0)) / Math.sqrt(1 + .7 * noseX.s(x) ** 2) : (-z - tail(y) + tailX(x) - (c.dentR ? c.dentR(x, y) : 0)) / Math.sqrt(1 + .7 * tailX.s(x) ** 2);
    return round(round(a, f, z > 0 ? c.lip ?? .05 : c.lipR ?? .05), b, edge(z));
  };
  const e = .003, normal = (x, y, z) => { const a = g(x + e, y - e, z - e), b = g(x - e, y - e, z + e), d = g(x - e, y + e, z - e), h = g(x + e, y + e, z + e), n = [a - b - d + h, -a - b + d + h, -a + b - d + h], l = Math.hypot(...n) || 1; if (x < 1e-4) n[0] = 0; return [n[0] / l, n[1] / l, n[2] / l]; };
  /* from a point inside, along [dx, dy, dz], to the surface */
  const hit = (x, y, z, dx, dy, dz, far) => { let a = 0, b = far, A = g(x, y, z), B = g(x + dx * b, y + dy * b, z + dz * b), side = 0; if (A > 0) return 0; if (B < 0) return far; for (let i = 0; i < 24; i++) { const t = i % 5 === 4 ? (a + b) / 2 : (a * B - b * A) / (B - A), G = g(x + dx * t, y + dy * t, z + dz * t); if (Math.abs(G) < 1e-5 || b - a < 1e-5) return t; if (G < 0) { a = t; A = G; if (side < 0) B /= 2; side = -1; } else { b = t; B = G; if (side > 0) A /= 2; side = 1; } } return (a + b) / 2; };
  /* points on the surface: s [z, y] flank, f [x, y] nose, r [x, y] tail, t [x, z] top; d: how far inside it */
  const on = (k, X, b, d = 0) => { const a = k === 's' ? X : Math.abs(X), p = k === 's' ? [hit(0, b, a, 1, 0, 0, 1.3), b, a] : k === 'f' ? [a, b, .9 + hit(a, b, .9, 0, 0, 1, 2)] : k === 'r' ? [a, b, -.9 - hit(a, b, -.9, 0, 0, -1, 2)] : [a, .6 + hit(a, .6, b, 0, 1, 0, 1.6), b], n = normal(...p); if (k !== 's' && X < 0) { p[0] = -p[0]; n[0] = -n[0]; } return Object.assign([p[0] - n[0] * d, p[1] - n[1] * d, p[2] - n[2] * d], { n }); };

  /* the net: ns sections along the car; per section rows[k] points between the guide lines, nf round the shoulder, nx across the top */
  function net({ ns, rows, nf, nx, of }) {
    const s = new Skin(), put = p => { s.P.push(p); s.N.push(normal(...p)); return s.P.length - 1; }, sec = [], G = (of ? of.map(i => c.rows[i]) : c.rows).map(r => curve(r, .05));
    const quad = (a, b, d, e) => { for (const t of [[a, b, d], [a, d, e]]) { const [A, B, C] = t.map(i => s.P[i]), n = s.N[t[0]], m = s.N[t[2]], u = B.map((v, k) => v - A[k]), v = C.map((w, k) => w - A[k]), k = (u[1] * v[2] - u[2] * v[1]) * (n[0] + m[0]) + (u[2] * v[0] - u[0] * v[2]) * (n[1] + m[1]) + (u[0] * v[1] - u[1] * v[0]) * (n[2] + m[2]); k >= 0 ? s.tri(...t, 'paint') : s.tri(t[0], t[2], t[1], 'paint'); } };
    for (let i = 0; i <= ns; i++) {
      const u = i / ns, z = lerp(c.ends[0], c.ends[1], u - .38 * Math.sin(u * Math.PI * 2) / (Math.PI * 2)), r = edge(z) * .95, y0 = sill(z), high = y => hit(y, y0 + .1, z, 0, 1, 0, 2) + y0 + .1, X = y => hit(0, y, z, 1, 0, 0, 1.3); let U = high(.4) - r * 1.2, x = X(U); U = high(Math.max(.05, x - r)) - r; x = X(U); const cx = Math.max(.05, x - r), o = [];
      const gs = [y0, ...G.map(f => f(z)), U]; for (let k = gs.length - 2; k > 0; k--) gs[k] = Math.min(gs[k], gs[k + 1] - .012 - .04 * smooth(0, .3, U - gs[k])); for (let k = 1; k < gs.length; k++) gs[k] = Math.max(gs[k], gs[k - 1] + .006); gs[gs.length - 1] = U;
      for (let k = 0; k < gs.length - 1; k++) for (let j = 0; j < rows[k]; j++) { const y = lerp(gs[k], gs[k + 1], j / rows[k]); o.push(put([X(y), y, z])); } o.push(put([x, U, z]));
      for (let j = 1; j <= nf; j++) { const a = j / nf * Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a), t = hit(cx, U, z, dx, dy, 0, .5); o.push(put([cx + dx * t, U + dy * t, z])); }
      for (let j = 1; j <= nx; j++) { const q = j === nx ? 0 : cx * (1 - j / nx); o.push(put([q, high(q), z])); } sec.push(o); if (i) for (let j = 0; j < o.length - 1; j++) quad(sec[i - 1][j], o[j], o[j + 1], sec[i - 1][j + 1]);
    }
    const ny = rows.reduce((a, b) => a + b, 0), m = ny + (nf >> 1), A = sec[0].length - 1 - m;
    for (const dir of [1, -1]) { const S = dir > 0 ? sec[ns] : sec[0], z = s.P[S[0]][2], chin = dir > 0 ? c.chin[0] : c.chin[1], P = i => s.P[S[i]], y0 = P(0)[1], ym = P(m)[1], yc = P(S.length - 1)[1], left = b => lerp(chin, yc, (P(b)[1] - y0) / (ym - y0)); let was = null;
      for (let a = 0; a <= A; a++) { const o = [], u = a / A, T = P(m + A - a); for (let b = 0; b <= m; b++) { if (a === A) { o.push(S[b]); continue; } if (b === m) { o.push(S[m + A - a]); continue; } const v = (left(b) - chin) / (yc - chin), R = P(b), M = P(m), by = lerp(chin, y0, u * u), x = u * R[0] + v * T[0] - u * v * M[0] + (1 - v) * (u * P(0)[0]) - (1 - v) * u * P(0)[0], y = (1 - u) * left(b) + u * R[1] + v * T[1] + (1 - v) * by - (1 - u) * v * yc - u * v * M[1] - (1 - v) * lerp(chin, y0, u); o.push(put([x, y, z + dir * hit(x, y, z, 0, 0, dir, 1)])); } if (was) for (let b = 0; b < m; b++) quad(was[b], o[b], o[b + 1], was[b + 1]); was = o; } }
    return s;
  }
  /* cuts an outline into a net, first splitting triangles where the outline bends too much for them; new points lie on the true surface */
  const cut = (s, f, tag, from = 'paint', tol = .004) => {
    const small = tol < .008 ? .05 : tol <= .02 ? .09 : .3;
    const F = []; for (let pass = 0; pass < 3; pass++) {
      for (let i = F.length; i < s.P.length; i++) F.push(f(s.P[i], s.N[i])); const mid = new Map(), need = (a, b) => { if (Math.min(Math.abs(F[a]), Math.abs(F[b])) > .5) return -1; const k = a < b ? a * 65536 + b : b * 65536 + a; let m = mid.get(k); if (m !== undefined) return m; m = -1; const p = s.P[a], q = s.P[b], l = Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2), fa = F[a], fb = F[b]; if (l > small && Math.min(Math.abs(fa), Math.abs(fb)) < l * .75) { const v = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], h = f(v, s.N[a]), off = Math.abs(h - (fa + fb) / 2); if (off > tol && (h * fa < 0 || h * fb < 0 || fa * fb < 0 || l > .2 && [.25, .75].some(k => f(p.map((c, i) => lerp(c, q[i], k)), s.N[a]) * fa < 0))) { const n = normal(...v), d = g(...v), w = v.map((c, i) => c - n[i] * d); m = s.P.push(v[0] ? w : [0, w[1], w[2]]) - 1; s.N.push(n); } } mid.set(k, m); return m; };
      const was = s.P.length; s.I.forEach((t, i) => { if (s.T[i] === from) { need(t[0], t[1]); need(t[1], t[2]); need(t[2], t[0]); } }); if (s.P.length === was) break;
      const J = s.I, U = s.T; s.I = []; s.T = []; J.forEach((t, i) => { const m = t.map((a, k) => { const b = t[(k + 1) % 3]; return mid.get(a < b ? a * 65536 + b : b * 65536 + a) ?? -1; }), n = m.filter(v => v >= 0).length, tg = U[i]; if (!n) return s.tri(...t, tg); const k = n === 1 ? m.findIndex(v => v >= 0) : n === 2 ? (m.findIndex(v => v < 0) + 1) % 3 : 0, a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], ab = m[k], bc = m[(k + 1) % 3], ca = m[(k + 2) % 3]; if (n === 1) { s.tri(a, ab, c, tg); s.tri(ab, b, c, tg); } else if (n === 2) { s.tri(ab, b, bc, tg); s.tri(a, ab, bc, tg); s.tri(a, bc, c, tg); } else { s.tri(a, ab, ca, tg); s.tri(ab, b, bc, tg); s.tri(ca, bc, c, tg); s.tri(ab, bc, ca, tg); } });
    }
    s.cut(f, tag, from); return s;
  };
  /* calmer normals for the panes: those of the whole pane, without the bends round its edge */
  const pane = (s, kind) => { const o = { P: s.P, I: s.I, T: s.T, N: s.N.slice() }, done = new Set(); s.I.forEach((t, i) => { const b = s.T[i] === 'black'; if (b || s.T[i] === 'glass') for (const v of t) if (!done.has(v) && !(b && (s.N[v][0] < .7 || s.P[v][2] > .1 || s.P[v][2] < -1.3))) { done.add(v); const [x, y, z] = s.P[v], n = s.N[v]; let m; const q = (f, a, d) => (f(a + d) - f(a - d)) / (2 * d); const k = b ? 's' : kind(s.P[v]); if (k === 's') { const Y = clamp(y, belt(z) + .12, belt(z) + .3), Z = lerp(z, -.3, .3); m = [1, -q(u => W(Z, u), Y, .05), -q(u => W(u, Y), Z, .3)]; } else if (k === 'r') m = [q(tailX, x, .1), -q(tail, clamp(y, belt(-1.5) + .12, belt(-1.5) + .3), .06), -1]; else { const k = q(top, clamp(z + c.wrap * x * x, c.glass.mid - .12, c.glass.mid + .12), .1); m = [2 * x * (c.crown - k * c.wrap), 1, -k]; } const l = Math.hypot(...m); o.N[v] = m.map(a => a / l); } }); return o; };
  return { g, cut, normal, pane, on, net, W, belt, sill, plan, top };
}
/* a thin gap round a closed outline f: a signed distance, so the gap is cut exactly however wide the net is */
export const gap = (S, s, f, w = .003, from = 'paint', tol) => { S.cut(s, p => f(p) - w, '?', from, tol).cut(p => f(p) + w, from, '?'); s.T = s.T.map(t => t === '?' ? 'gap' : t); return s; };
/* takes out points that the shape, its shading and the edges of the cut-outs can do without. tol: how far the surface may move; bend: smallest cosine between the normals of merged points; reach: longest edge it may make */
export function thin(s, tol, bend, reach) {
  const P = s.P, N = s.N, I = s.I, T = s.T, at = P.map(() => []); I.forEach((t, i) => t.forEach(v => at[v].push(i)));
  const others = v => { const m = new Map(); for (const i of at[v]) { const t = I[i], k = t.indexOf(v), a = t[(k + 1) % 3], b = t[(k + 2) % 3]; (m.get(a) || m.set(a, []).get(a)).push(T[i]); (m.get(b) || m.set(b, []).get(b)).push(T[i]); } return m; }, d2 = (a, b) => { const p = P[a], q = P[b]; return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; };
  for (let pass = 0; pass < 3; pass++) { let done = 0;
    for (let v = 0; v < P.length; v++) {
      if (!at[v].length) continue; const near = others(v), edge = []; for (const [u, t] of near) if (t.length !== 2 || t[0] !== t[1]) edge.push(u); if (edge.length && edge.length !== 2) continue; const p = P[v], n = N[v];
      if (edge.length) { const [a, b] = edge, A = P[a], B = P[b], l = Math.sqrt(d2(a, b)); if (l < 1e-6 || near.get(a).length !== near.get(b).length) continue; const u = [0, 1, 2].map(k => (B[k] - A[k]) / l), w = p.map((c, k) => c - A[k]), h = u[0] * w[0] + u[1] * w[1] + u[2] * w[2]; if (h < 0 || h > l || Math.hypot(...w.map((c, k) => c - u[k] * h)) > tol * .4) continue; }
      const cand = (edge.length ? edge : [...near.keys()]).sort((a, b) => d2(v, a) - d2(v, b));
      for (const u of cand) {
        if (N[u][0] * n[0] + N[u][1] * n[1] + N[u][2] * n[2] < bend) continue; const Q = P[u], keep = at[v].filter(i => !I[i].includes(u)); let ok = keep.length > 0, gap = 1; const un = others(u); let common = 0; for (const k of near.keys()) if (un.has(k)) common++; if (common !== at[v].length - keep.length) continue;
        for (const i of keep) { const t = I[i], k = t.indexOf(v), a = t[(k + 1) % 3], b = t[(k + 2) % 3], A = P[a], B = P[b], ax = A[0] - Q[0], ay = A[1] - Q[1], az = A[2] - Q[2], bx = B[0] - Q[0], by = B[1] - Q[1], bz = B[2] - Q[2], cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, l = Math.hypot(cx, cy, cz), la = ax * ax + ay * ay + az * az, lb = bx * bx + by * by + bz * bz; if (la > reach * reach || lb > reach * reach || l < 1e-7 || l < .02 * Math.max(la, lb)) { ok = false; break; } const m = N[a], q = N[b], w = N[u]; if (cx * (m[0] + q[0] + w[0]) + cy * (m[1] + q[1] + w[1]) + cz * (m[2] + q[2] + w[2]) < 2.2 * l) { ok = false; break; } gap = Math.min(gap, Math.abs((p[0] - Q[0]) * cx + (p[1] - Q[1]) * cy + (p[2] - Q[2]) * cz) / l); }
        if (!ok || gap > tol) continue; for (const i of at[v]) { if (I[i].includes(u)) { for (const w of I[i]) if (w !== v) at[w] = at[w].filter(j => j !== i); I[i] = null; } else { I[i][I[i].indexOf(v)] = u; at[u].push(i); } } at[v] = []; done++; break;
      }
    } if (done < 8) break; }
  s.T = T.filter((_, i) => I[i]); s.I = I.filter(Boolean); return s;
}
