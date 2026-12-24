/* Takes out the triangles nobody can see. Points are merged into a neighbour as long as the surface moves less than `far` metres and the shading turns less than `turn` (a cosine; `paint` is the same for paintwork, 1 leaves it alone);
   loose pieces smaller than `tiny` go too. Works on a finished Part, bucket by bucket, so the modelling code can stay simple. */
const { abs, max, min, hypot } = Math;
export function thin(part, far, turn, tiny = 0, paint = turn) { for (const k in part.b) if (k !== 'print' && k !== 'lamp' && !(k === 'paint' && paint >= 1)) bucket(part.b[k], k === 'paint' ? far * .6 : far, k === 'paint' ? Math.max(turn, paint) : turn, tiny); return part; }
function bucket(b, far, turn, tiny) {
  /* join points that are the same in every respect */
  const n = b.k, P = Float64Array.from(b.p), N = Float32Array.from(b.n), C = b.c, S = b.s, to = new Int32Array(n), size = 1 << Math.ceil(Math.log2(n * 2 + 2)), slot = new Int32Array(size).fill(-1), near = (a, c) => { const x = a * 3, y = c * 3; for (let k = 0; k < 3; k++) if (abs(P[x + k] - P[y + k]) > 3e-5 || abs(N[x + k] - N[y + k]) > .05 || abs(C[x + k] - C[y + k]) > .002) return false; return abs(S[a * 2] - S[c * 2]) < .01 && abs(S[a * 2 + 1] - S[c * 2 + 1]) < .01; };
  for (let i = 0; i < n; i++) { const a = i * 3; let h = (Math.imul(Math.round(P[a] * 2e4), 73856093) ^ Math.imul(Math.round(P[a + 1] * 2e4), 19349663) ^ Math.imul(Math.round(P[a + 2] * 2e4), 83492791)) & (size - 1), j; while ((j = slot[h]) >= 0 && !near(i, j)) h = h + 1 & (size - 1); if (j < 0) slot[h] = j = i; to[i] = j; }
  /* triangles, the ones round each point, and their planes */
  const src = b.i, m = src.length / 3 | 0, T = new Int32Array(m * 3), on = new Uint8Array(m), Q = new Float32Array(m * 3), F = new Array(n); let fx = 0, fy = 0, fz = 0, fl = 0;
  const face = (a, d, e) => { a *= 3; d *= 3; e *= 3; const ux = P[d] - P[a], uy = P[d + 1] - P[a + 1], uz = P[d + 2] - P[a + 2], vx = P[e] - P[a], vy = P[e + 1] - P[a + 1], vz = P[e + 2] - P[a + 2]; fx = uy * vz - uz * vy; fy = uz * vx - ux * vz; fz = ux * vy - uy * vx; fl = Math.sqrt(fx * fx + fy * fy + fz * fz); return fl; }, keep = i => { Q[i * 3] = fx / fl; Q[i * 3 + 1] = fy / fl; Q[i * 3 + 2] = fz / fl; };
  for (let i = 0; i < m; i++) { const a = to[src[i * 3]], d = to[src[i * 3 + 1]], e = to[src[i * 3 + 2]]; if (a === d || d === e || a === e || face(a, d, e) < 1e-10) continue; on[i] = 1; keep(i); T[i * 3] = a; T[i * 3 + 1] = d; T[i * 3 + 2] = e; (F[a] ||= []).push(i); (F[d] ||= []).push(i); (F[e] ||= []).push(i); }
  if (tiny) { /* loose pieces */
    const up = Int32Array.from({ length: n }, (_, i) => i), at = new Map(), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, r = v => Math.round(v * 5e3) + 16384; for (let i = 0; i < n; i++) if (F[i]) { const k = (r(P[i * 3]) * 32768 + r(P[i * 3 + 1])) * 32768 + r(P[i * 3 + 2]), j = at.get(k); if (j === undefined) at.set(k, i); else up[root(i)] = root(j); } for (let i = 0; i < m; i++) if (on[i]) { up[root(T[i * 3])] = root(T[i * 3 + 1]); up[root(T[i * 3 + 1])] = root(T[i * 3 + 2]); }
    const box = new Map(); for (let i = 0; i < n; i++) if (F[i]) { const k = root(i); let q = box.get(k); if (!q) box.set(k, q = [9, 9, 9, -9, -9, -9]); for (let a = 0; a < 3; a++) { q[a] = min(q[a], P[i * 3 + a]); q[a + 3] = max(q[a + 3], P[i * 3 + a]); } } for (let i = 0; i < m; i++) if (on[i]) { const q = box.get(root(T[i * 3])); if (hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]) < tiny) on[i] = 0; }
  }
  const E = new Float32Array(n), nb = new Int32Array(64), nc = new Uint8Array(64), flip = max(.4, turn - .15); let to1 = -1, cost1 = 0;
  /* the cheapest neighbour to merge v into, left in to1 and cost1 */
  const best = v => {
    to1 = -1; let fan = F[v]; if (!fan) return false; let k = 0; for (let i = 0; i < fan.length; i++) if (on[fan[i]]) fan[k++] = fan[i]; fan.length = k; if (!k || k > 40) return false; let c = 0; for (const i of fan) for (let a = i * 3; a < i * 3 + 3; a++) { const u = T[a]; if (u === v) continue; let j = 0; while (j < c && nb[j] !== u) j++; if (j === c) { nb[c] = u; nc[c++] = 1; } else nc[j]++; }
    let edge = 0, r1 = -1, r2 = -1; for (let j = 0; j < c; j++) { if (nc[j] > 2) return false; if (nc[j] === 1) { edge++; r1 < 0 ? r1 = nb[j] : r2 = nb[j]; } } if (edge && edge !== 2) return false; const d = v * 3;
    for (let j = 0; j < c; j++) {
      if (edge && nc[j] !== 1) continue; const u = nb[j], a = u * 3; if (N[a] * N[d] + N[a + 1] * N[d + 1] + N[a + 2] * N[d + 2] < turn) continue; let cost = 0; const px = P[a] - P[d], py = P[a + 1] - P[d + 1], pz = P[a + 2] - P[d + 2];
      if (edge) { const g = (u === r1 ? r2 : r1) * 3, x = P[g] - P[a], y = P[g + 1] - P[a + 1], z = P[g + 2] - P[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; if (px * x + py * y + pz * z > 0) continue; const s = py * z - pz * y, p = pz * x - px * z, q = px * y - py * x; cost = Math.sqrt(s * s + p * p + q * q) / l * 3; } /* outlines show more than bulges */
      for (const i of fan) { const e = abs(px * Q[i * 3] + py * Q[i * 3 + 1] + pz * Q[i * 3 + 2]); if (e > cost) cost = e; } cost += E[v]; if (cost > far || (to1 >= 0 && cost >= cost1)) continue;
      let ok = true; for (const i of fan) { const x = T[i * 3], y = T[i * 3 + 1], z = T[i * 3 + 2]; if (x === u || y === u || z === u) continue; if (face(x === v ? u : x, y === v ? u : y, z === v ? u : z) < 1e-9 || (fx * Q[i * 3] + fy * Q[i * 3 + 1] + fz * Q[i * 3 + 2]) / fl < flip) { ok = false; break; } } if (ok) { to1 = u; cost1 = cost; }
    } return to1 >= 0;
  };
  let todo = []; for (let i = 0; i < n; i++) if (F[i]) todo.push(i); const hot = new Int32Array(n).fill(-1), next = new Int32Array(n).fill(-1), mark = new Int32Array(n).fill(-1); let stamp = 0;
  for (let pass = 0; pass < 6 && todo.length; pass++) {
    const list = []; for (const v of todo) if (best(v)) list.push({ e: cost1, v, u: to1 }); if (!list.length) break; list.sort((a, d) => a.e - d.e); const more = [], again = v => { if (next[v] !== pass) { next[v] = pass; more.push(v); } };
    for (const { e, v, u } of list) {
      if (hot[v] === pass || hot[u] === pass) { again(v); continue; } stamp += 2; let both = 0, ring = 0; for (const i of F[v]) if (on[i]) { const a = i * 3; if (T[a] === u || T[a + 1] === u || T[a + 2] === u) both++; for (let k = a; k < a + 3; k++) mark[T[k]] = stamp; } for (const i of F[u]) if (on[i]) for (let k = i * 3; k < i * 3 + 3; k++) { const w = T[k]; if (w !== u && w !== v && mark[w] === stamp) { mark[w] = stamp + 1; ring++; } } if (ring !== both) continue; /* stays a surface */
      for (const i of F[v]) { if (!on[i]) continue; const a = i * 3; for (let k = a; k < a + 3; k++) { const w = T[k]; hot[w] = pass; if (w !== v) again(w); } if (T[a] === u || T[a + 1] === u || T[a + 2] === u) { on[i] = 0; continue; } for (let k = a; k < a + 3; k++) if (T[k] === v) T[k] = u; face(T[a], T[a + 1], T[a + 2]); keep(i); F[u].push(i); } F[v] = undefined; E[u] = max(E[u], e);
    } todo = more.filter(v => F[v]);
  }
  /* pack what is left */
  const id = new Int32Array(n).fill(-1), out = { p: [], n: [], c: [], s: [], u: [], i: [] }; let k = 0; for (let i = 0; i < m; i++) if (on[i]) for (let a = i * 3; a < i * 3 + 3; a++) { const v = T[a], q = v * 3; if (id[v] < 0) { id[v] = k++; out.p.push(P[q], P[q + 1], P[q + 2]); out.n.push(N[q], N[q + 1], N[q + 2]); out.c.push(C[q], C[q + 1], C[q + 2]); out.s.push(S[v * 2], S[v * 2 + 1]); out.u.push(0, 0); } out.i.push(id[v]); } Object.assign(b, out); b.k = k;
}
