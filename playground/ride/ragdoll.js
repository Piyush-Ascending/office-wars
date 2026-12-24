/* A light ragdoll: sixteen points of mass on the lengths of one person's own bones, small fixed steps, no skeleton maths in here.
   Every correction inside the body pushes both ways, so a person in the air tumbles on by themselves; only air, ground, walls and `guide` act from outside. World metres, y up. */
export const HL = 0, HR = 1, W = 2, SL = 3, SR = 4, HD = 5, EL = 6, ER = 7, AL = 8, AR = 9, KL = 10, KR = 11, FL = 12, FR = 13, TL = 14, TR = 15, N = 16;
const MASS = [8, 8, 13, 8, 8, 5, 2.2, 2.2, 1.6, 1.6, 5, 5, 2.6, 2.6, 1, 1], SLIP = [.40, .40, .40, .40, .40, .22, .34, .34, .30, .30, .36, .36, .34, .34, .30, .30], BOUNCE = [.26, .26, .2, .26, .26, .24, 0, 0, 0, 0, .1, .1, 0, 0, 0, 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* the solids near a crash, as upright shapes that a circle can be pushed out of */
export function shape(b) {
  if (b.ax !== undefined) return { seg: 1, ax: b.ax, az: b.az, bx: b.bx, bz: b.bz, r: b.r || .1, y0: b.y0 ?? 0, y1: b.y1 ?? 3 };
  if (b.hx !== undefined) return { x: b.x, z: b.z, hx: b.hx, hz: b.hz, c: Math.cos(b.yaw || 0), s: Math.sin(b.yaw || 0), y0: b.y0 ?? 0, y1: b.y1 ?? 3 };
  return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, hx: (b.x1 - b.x0) / 2, hz: (b.z1 - b.z0) / 2, c: 1, s: 0, y0: b.y0 ?? 0, y1: b.y1 ?? 3 };
}
export const far = (q, x, z) => { if (q.seg) { const ux = q.bx - q.ax, uz = q.bz - q.az, t = clamp(((x - q.ax) * ux + (z - q.az) * uz) / (ux * ux + uz * uz || 1), 0, 1); return Math.hypot(x - q.ax - ux * t, z - q.az - uz * t) - q.r; } const dx = x - q.x, dz = z - q.z; return Math.hypot(Math.max(0, Math.abs(dx * q.c - dz * q.s) - q.hx), Math.max(0, Math.abs(dx * q.s + dz * q.c) - q.hz)); };
const O = { d: 0, x: 0, z: 0 };
export function inside(q, x, z, r) {
  if (q.seg) { const ux = q.bx - q.ax, uz = q.bz - q.az, t = clamp(((x - q.ax) * ux + (z - q.az) * uz) / (ux * ux + uz * uz || 1), 0, 1), dx = x - q.ax - ux * t, dz = z - q.az - uz * t, d = Math.hypot(dx, dz); O.d = q.r + r - d; if (O.d <= 0) return null; if (d > 1e-5) { O.x = dx / d; O.z = dz / d; } else { const l = Math.hypot(ux, uz) || 1; O.x = uz / l; O.z = -ux / l; } return O; }
  const dx = x - q.x, dz = z - q.z, a = dx * q.c - dz * q.s, b = dx * q.s + dz * q.c, px = Math.abs(a) - q.hx, pz = Math.abs(b) - q.hz; if (px >= r || pz >= r) return null; let nx = 0, nz = 0;
  if (px > 0 && pz > 0) { const d = Math.hypot(px, pz); if (d >= r) return null; O.d = r - d; nx = px / d * Math.sign(a); nz = pz / d * Math.sign(b); } else if (px > pz) { O.d = r - px; nx = Math.sign(a) || 1; } else { O.d = r - pz; nz = Math.sign(b) || 1; }
  O.x = nx * q.c + nz * q.s; O.z = -nx * q.s + nz * q.c; return O;
}

/* L: lengths { hipW, shoW, low, high, arm, fore, thigh, shin, foot, neck, head, deep, ball }, already in world metres */
export class Ragdoll {
  constructor(L) {
    this.L = L; this.x = new Float64Array(N * 3); this.v = new Float64Array(N * 3); this.was = new Float64Array(N * 3); this.g = new Float64Array(N); this.gx = new Float64Array(N); this.gz = new Float64Array(N); this.seen = new Float64Array(N); this.into = new Float64Array(N); this.up = new Uint8Array(N); this.touch = new Float64Array(N).fill(9);
    /* pelvis and chest: left, up, front */
    this.px = [1, 0, 0]; this.py = [0, 1, 0]; this.pz = [0, 0, 1]; this.cx = [1, 0, 0]; this.cy = [0, 1, 0]; this.cz = [0, 0, 1]; this.slope = [0, 0];
    const s = L.scale; this.r = [L.deep * .92, L.deep * .92, L.deep * .8, L.deep * .80, L.deep * .80, L.ball, .045 * s, .045 * s, .05 * s, .05 * s, .074 * s, .074 * s, .06 * s, .06 * s, .022 * s, .022 * s];
    this.walls = []; this.onHit = null; this.bend = .2; this.stiff = .05; this.stretch = [1, 1, 1, 1]; this.grip = 1; this.loose = 1;
  }
  mid(a, b, o) { const x = this.x; for (let k = 0; k < 3; k++) o[k] = (x[a * 3 + k] + x[b * 3 + k]) / 2; return o; }
  frames() {
    const x = this.x, h = this.mid(HL, HR, H), s = this.mid(SL, SR, S); axes(this.px, this.py, this.pz, x[W * 3] - h[0], x[W * 3 + 1] - h[1], x[W * 3 + 2] - h[2], x, HL, HR); axes(this.cx, this.cy, this.cz, s[0] - x[W * 3], s[1] - x[W * 3 + 1], s[2] - x[W * 3 + 2], x, SL, SR);
  }
  keep(i, j, min, max, k) { const x = this.x, a = i * 3, b = j * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, t = d < min ? min : d > max ? max : d; if (t === d) return; const e = (d - t) / d * k / (MASS[i] + MASS[j]), u = e * MASS[j], w = e * MASS[i]; x[a] += dx * u; x[a + 1] += dy * u; x[a + 2] += dz * u; x[b] -= dx * w; x[b + 1] -= dy * w; x[b + 2] -= dz * w; }
  /* moves point i a share k of the way to a place; `from` (three points at most) gives way in return */
  pull(i, tx, ty, tz, k, from) { const x = this.x, a = i * 3; let M = 0; for (const j of from) M += MASS[j]; const m = MASS[i] / (M + MASS[i]), u = k * (1 - m), w = k * m, dx = tx - x[a], dy = ty - x[a + 1], dz = tz - x[a + 2]; x[a] += dx * u; x[a + 1] += dy * u; x[a + 2] += dz * u; for (const j of from) { const b = j * 3; x[b] -= dx * w; x[b + 1] -= dy * w; x[b + 2] -= dz * w; } }
  /* the middle joint of a limb stays on its own side of the line between its ends */
  hinge(a, m, e, q, least) {
    const x = this.x; let ux = x[e * 3] - x[a * 3], uy = x[e * 3 + 1] - x[a * 3 + 1], uz = x[e * 3 + 2] - x[a * 3 + 2]; const l = Math.hypot(ux, uy, uz) || 1e-6; ux /= l; uy /= l; uz /= l; const d = q[0] * ux + q[1] * uy + q[2] * uz; let qx = q[0] - ux * d, qy = q[1] - uy * d, qz = q[2] - uz * d; const n = Math.hypot(qx, qy, qz); if (n < .05) return; qx /= n; qy /= n; qz /= n;
    const ox = x[m * 3] - x[a * 3], oy = x[m * 3 + 1] - x[a * 3 + 1], oz = x[m * 3 + 2] - x[a * 3 + 2], o = ox * qx + oy * qy + oz * qz; if (o >= least) return; const f = (least - o) * .4 * Math.min(1, n * 2), t = 1 / (1 / MASS[m] + .5 / MASS[a] + .5 / MASS[e]), A = f * t / MASS[m], B = f * t / MASS[a] * .5, C = f * t / MASS[e] * .5;
    x[m * 3] += qx * A; x[m * 3 + 1] += qy * A; x[m * 3 + 2] += qz * A; x[a * 3] -= qx * B; x[a * 3 + 1] -= qy * B; x[a * 3 + 2] -= qz * B; x[e * 3] -= qx * C; x[e * 3 + 1] -= qy * C; x[e * 3 + 2] -= qz * C;
  }
  joints(muscle) {
    const { x, L, px, py, pz, cx, cy, cz } = this, st = this.stretch; this.frames();
    /* trunk: two stiff triangles that meet at the waist */
    this.keep(HL, HR, L.hipW, L.hipW, 1); this.keep(SL, SR, L.shoW, L.shoW, 1); const a = Math.hypot(L.low, L.hipW / 2), b = Math.hypot(L.high, L.shoW / 2); this.keep(HL, W, a, a, 1); this.keep(HR, W, a, a, 1); this.keep(SL, W, b, b, 1); this.keep(SR, W, b, b, 1);
    const f = dot(cy, pz), u = dot(cy, py), l = dot(cy, px), w = Math.atan2(f, u), to = clamp(w + (this.bend - w) * (muscle ? this.stiff : 0), -.32, .95), lt = clamp(l, -.38, .38) * (muscle ? 1 - this.stiff * .6 : 1);
    if (Math.abs(to - w) > 1e-4 || Math.abs(lt - l) > 1e-4) { const c = Math.sqrt(1 - lt * lt), kf = Math.sin(to) * c, ku = Math.cos(to) * c; for (let k = 0; k < 3; k++) { const d = (pz[k] * kf + py[k] * ku + px[k] * lt - cy[k]) * L.high * .22; for (const i of [HL, HR, SL, SR]) x[i * 3 + k] += d * .29; x[W * 3 + k] -= d * .29 * 32 / 13; } }
    /* twist between hips and shoulders */
    const n0 = Math.hypot((L.shoW + L.hipW) / 2, L.low + L.high); this.keep(HL, SR, n0 * .80, n0 * 1.05, .5); this.keep(HR, SL, n0 * .80, n0 * 1.05, .5); const tw = dot(cx, pz); if (Math.abs(tw) > .5) { const d = (tw - Math.sign(tw) * .5) * L.shoW * .2; for (let k = 0; k < 3; k++) { x[SL * 3 + k] -= pz[k] * d; x[SR * 3 + k] += pz[k] * d; x[HL * 3 + k] += pz[k] * d; x[HR * 3 + k] -= pz[k] * d; } }
    /* neck: a stiff cone */
    { const s = this.mid(SL, SR, S), nx = s[0] + cy[0] * L.neck, ny = s[1] + cy[1] * L.neck, nz = s[2] + cy[2] * L.neck, d = [x[15] - nx, x[16] - ny, x[17] - nz], m = Math.hypot(...d) || 1, F = dot(d, cz) / m, U = dot(d, cy) / m, X = clamp(dot(d, cx) / m, -.42, .42), A = Math.atan2(F, U), g = clamp(A + (this.nod - A) * (muscle ? .06 : 0), -.55, .62), c = Math.sqrt(1 - X * X) * L.head, Y = Math.cos(g) * c, Z = Math.sin(g) * c, B = X * L.head; this.pull(HD, nx + cy[0] * Y + cz[0] * Z + cx[0] * B, ny + cy[1] * Y + cz[1] * Z + cx[1] * B, nz + cy[2] * Y + cz[2] * Z + cx[2] * B, .8, UPPER); }
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, la = L.arm * st[i], lf = L.fore * st[i], lt = L.thigh * st[2 + i], ls = L.shin * st[2 + i], A = SL + i, E = EL + i, D = AL + i, P = HL + i, K = KL + i, F = FL + i, T = TL + i;
      for (let k = 0; k < 3; k++) q[k] = cx[k] * s * .5 - cy[k] * .45 - cz[k] * .6; this.hinge(A, E, D, q, .008); this.keep(A, D, (la + lf) * .34, (la + lf) * .985, 1); this.keep(A, E, la, la, 1); this.keep(E, D, lf, lf, 1);
      /* hip joint: how far a thigh swings forward, back, out and across */
      const a = P * 3, b = K * 3, tx = (x[b] - x[a]) / lt, ty = (x[b + 1] - x[a + 1]) / lt, tz = (x[b + 2] - x[a + 2]) / lt, X = (tx * px[0] + ty * px[1] + tz * px[2]) * s, Y = tx * py[0] + ty * py[1] + tz * py[2], Z = tx * pz[0] + ty * pz[1] + tz * pz[2], Q = Math.atan2(Z, -Y), X1 = clamp(X, -.10, .62), Q1 = Q < -1.9 ? 2.15 : clamp(Q, -.38, 2.15);
      if (X1 !== X || Q1 !== Q) { const c = Math.sqrt(1 - X1 * X1), Y1 = -Math.cos(Q1) * c, Z1 = Math.sin(Q1) * c; this.pull(K, x[a] + (px[0] * X1 * s + py[0] * Y1 + pz[0] * Z1) * lt, x[a + 1] + (px[1] * X1 * s + py[1] * Y1 + pz[1] * Z1) * lt, x[a + 2] + (px[2] * X1 * s + py[2] * Y1 + pz[2] * Z1) * lt, .35, LOWER); }
      const c = F * 3, kf = Math.max(0, ((x[c] - x[a]) * pz[0] + (x[c + 1] - x[a + 1]) * pz[1] + (x[c + 2] - x[a + 2]) * pz[2]) / (lt + ls)) * 2.2; for (let k = 0; k < 3; k++) q[k] = pz[k] + py[k] * kf + px[k] * s * .15; this.hinge(P, K, F, q, .01); this.keep(P, F, (lt + ls) * .40, (lt + ls) * .985, 1); this.keep(P, K, lt, lt, 1); this.keep(K, F, ls, ls, 1);
      /* foot: held loosely at its angle by the ankle */
      let ux = (x[c] - x[b]) / ls, uy = (x[c + 1] - x[b + 1]) / ls, uz = (x[c + 2] - x[b + 2]) / ls; const d = q[0] * ux + q[1] * uy + q[2] * uz; let vx = q[0] - ux * d, vy = q[1] - uy * d, vz = q[2] - uz * d; const n = Math.hypot(vx, vy, vz) || 1, e = L.foot / n; if (n > .1) this.pull(T, x[c] + ux * .06 * L.scale + vx * e, x[c + 1] + uy * .06 * L.scale + vy * e, x[c + 2] + uz * .06 * L.scale + vz * e, .18, [F]); const fl = Math.hypot(L.foot, .06 * L.scale); this.keep(F, T, fl, fl, 1); this.keep(K, T, 0, (ls + fl) * .97, 1);
      /* arms stay outside the ribs and off the head */
      this.clear(E, L.deep + .02 * L.scale, .4); this.clear(D, L.deep + .035 * L.scale, .4); this.keep(HD, D, L.ball + .035 * L.scale, 9, .6); this.keep(HD, E, L.ball + .02 * L.scale, 9, .4); this.keep(HD, K, L.ball + .03 * L.scale, 9, .4);
    }
    this.keep(KL, KR, .125 * L.scale, 9, .6); this.keep(FL, FR, .11 * L.scale, 9, .6); this.keep(AL, AR, .10 * L.scale, 9, .6);
  }
  clear(i, r, k) { const x = this.x, h = this.mid(HL, HR, H), s = this.mid(SL, SR, S), a = i * 3, ux = s[0] - h[0], uy = s[1] - h[1], uz = s[2] - h[2], t = clamp(((x[a] - h[0]) * ux + (x[a + 1] - h[1]) * uy + (x[a + 2] - h[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1), -.1, .86), X = h[0] + ux * t, Y = h[1] + uy * t, Z = h[2] + uz * t, dx = x[a] - X, dy = x[a + 1] - Y, dz = x[a + 2] - Z, d = Math.hypot(dx, dy, dz) || 1e-6; if (d < r) this.pull(i, X + dx / d * r, Y + dy / d * r, Z + dz / d * r, k, [W, HL, HR]); }

  /* one step of h seconds. muscles(this) may pull points about; push(this, h) may change speeds */
  step(h, muscles, push) {
    const { x, v, was } = this; for (let i = 0; i < N; i++) v[i * 3 + 1] -= 9.81 * h; if (push) push(this, h);
    let hx = 0, hz = 0; for (let i = 0; i < 5; i++) { hx += v[i * 3] / 5; hz += v[i * 3 + 2] / 5; } const before = Math.max(2.5, Math.hypot(hx, hz)); /* nothing makes a body faster than it already is */
    for (let i = 0; i < N * 3; i++) { v[i] = clamp(v[i], -60, 60); was[i] = x[i]; x[i] += v[i] * h; } for (let i = 0; i < N; i++) { this.touch[i] += h; this.into[i] = 0; }
    this.frames(); if (muscles) muscles(this); for (let k = 0; k < 7; k++) { this.joints(k === 0); this.contact(k === 6); }
    for (let i = 0; i < N * 3; i++) v[i] = (x[i] - was[i]) / h;
    /* no contact may fling somebody off faster than a body can take it */
    let X = 0, Y = 0, Z = 0; for (let i = 0; i < 5; i++) { X += v[i * 3] / 5; Y += v[i * 3 + 1] / 5; Z += v[i * 3 + 2] / 5; } const y = Math.min(Y, this.rise ?? 3.2), most = 8.5, hs = Math.min(1, before / (Math.hypot(X, Z) || 1)); for (let i = 0; i < N; i++) { const a = i * 3, dx = v[a] - X, dy = v[a + 1] - Y, dz = v[a + 2] - Z, d = Math.hypot(dx, dy, dz), k = d > most ? most / d : 1; v[a] = X * hs + dx * k; v[a + 1] = y + dy * k; v[a + 2] = Z * hs + dz * k; }
    for (let i = 0; i < N; i++) if (this.into[i]) { const n = this.into[i], fresh = this.touch[i] > .09; this.touch[i] = 0; if (fresh && n > .9) { if (BOUNCE[i] && n > 1.2) v[i * 3 + 1] = Math.max(v[i * 3 + 1], Math.min(2.2, n * BOUNCE[i])); if (this.onHit && i <= HD) this.onHit(n, i); } }
  }
  /* ground and walls. The ground under a point is a small tilted plane, looked up a few times a second (look) */
  look(floor) { const x = this.x, h = this.mid(HL, HR, H), y = this.floorY ?? h[1]; const c = floor(h[0], h[2], y); if (c === null) return; this.floorY = c; const e = .35, a = floor(h[0] + e, h[2], c), b = floor(h[0] - e, h[2], c), d = floor(h[0], h[2] + e, c), f = floor(h[0], h[2] - e, c), k = (p, m) => p === null || m === null || Math.abs(p - m) > .5 || Math.abs((p - c) - (c - m)) > .06 ? 0 : (p - m) / (2 * e); this.slope[0] = k(a, b); this.slope[1] = k(d, f); for (let i = 0; i < N; i++) { const g = floor(x[i * 3], x[i * 3 + 2], c); this.g[i] = g === null || Math.abs(g - c) > 1.3 ? c + (x[i * 3] - h[0]) * this.slope[0] + (x[i * 3 + 2] - h[2]) * this.slope[1] : g; this.gx[i] = x[i * 3]; this.gz[i] = x[i * 3 + 2]; } }
  under(i) { const x = this.x, a = i * 3; return this.g[i] + (x[a] - this.gx[i]) * this.slope[0] + (x[a + 2] - this.gz[i]) * this.slope[1]; }
  contact(last) {
    const { x, was, r, v } = this;
    for (let i = 0; i < N; i++) {
      const a = i * 3; let top = this.under(i) + r[i];
      for (const q of this.walls) {
        if (q.off || x[a + 1] - r[i] > q.y1 || x[a + 1] + r[i] * .6 < q.y0) continue; const o = inside(q, x[a], x[a + 2], r[i]); if (!o) continue;
        if (q.y1 - (was[a + 1] - r[i]) < .10) { top = Math.max(top, q.y1 + r[i]); this.high = 1; continue; } /* lands on top of it */
        const vn = v[a] * o.x + v[a + 2] * o.z, out = Math.min(o.d, .01); /* deep inside something: eased out, not shot out */ x[a] += o.x * out; x[a + 2] += o.z * out; if (vn < -1.2) { const n = -vn; if (i <= HD && this.onHit && this.touch[i] > .09) { this.onHit(n * .8, i); this.touch[i] = 0; } const b = n * .22 * .004; was[a] -= o.x * b; was[a + 2] -= o.z * b; } if (last) { was[a + 1] += (x[a + 1] - was[a + 1]) * .25; }
      }
      const p = top - x[a + 1]; if (p <= 0) continue; if (!this.into[i]) this.into[i] = Math.max(.01, -v[a + 1]); x[a + 1] = top;
      const dx = x[a] - was[a], dz = x[a + 2] - was[a + 2], d = Math.hypot(dx, dz); if (d > 1e-7) { const f = Math.min(1, SLIP[i] * this.grip * p * 1.5 / d); x[a] -= dx * f; x[a + 2] -= dz * f; }
    }
  }
}
const H = [0, 0, 0], S = [0, 0, 0], q = [0, 0, 0], UPPER = [SL, SR, W], LOWER = [HL, HR, W], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function axes(X, Y, Z, a, b, c, x, l, r) { let n = Math.hypot(a, b, c) || 1; Y[0] = a / n; Y[1] = b / n; Y[2] = c / n; let d = x[l * 3] - x[r * 3], e = x[l * 3 + 1] - x[r * 3 + 1], f = x[l * 3 + 2] - x[r * 3 + 2]; const k = d * Y[0] + e * Y[1] + f * Y[2]; d -= k * Y[0]; e -= k * Y[1]; f -= k * Y[2]; n = Math.hypot(d, e, f) || 1; X[0] = d / n; X[1] = e / n; X[2] = f / n; Z[0] = X[1] * Y[2] - X[2] * Y[1]; Z[1] = X[2] * Y[0] - X[0] * Y[2]; Z[2] = X[0] * Y[1] - X[1] * Y[0]; }
