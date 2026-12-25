/* The joints of a person as points in the world, read off the pose of the ride, and the shapes of what stands around a crash. World metres, y up. */
export const HL = 0, HR = 1, W = 2, SL = 3, SR = 4, HD = 5, EL = 6, ER = 7, AL = 8, AR = 9, KL = 10, KR = 11, FL = 12, FR = 13, TL = 14, TR = 15, N = 16;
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

export class Points {
  /* p, c: left, up, front of the pelvis and the chest */
  constructor() { this.x = new Float64Array(N * 3); this.px = [1, 0, 0]; this.py = [0, 1, 0]; this.pz = [0, 0, 1]; this.cx = [1, 0, 0]; this.cy = [0, 1, 0]; this.cz = [0, 0, 1]; }
  mid(a, b, o) { const x = this.x; for (let k = 0; k < 3; k++) o[k] = (x[a * 3 + k] + x[b * 3 + k]) / 2; return o; }
  frames() {
    const x = this.x, h = this.mid(HL, HR, H), s = this.mid(SL, SR, S); axes(this.px, this.py, this.pz, x[W * 3] - h[0], x[W * 3 + 1] - h[1], x[W * 3 + 2] - h[2], x, HL, HR); axes(this.cx, this.cy, this.cz, s[0] - x[W * 3], s[1] - x[W * 3 + 1], s[2] - x[W * 3 + 2], x, SL, SR);
  }
}
const H = [0, 0, 0], S = [0, 0, 0];
function axes(X, Y, Z, a, b, c, x, l, r) { let n = Math.hypot(a, b, c) || 1; Y[0] = a / n; Y[1] = b / n; Y[2] = c / n; let d = x[l * 3] - x[r * 3], e = x[l * 3 + 1] - x[r * 3 + 1], f = x[l * 3 + 2] - x[r * 3 + 2]; const k = d * Y[0] + e * Y[1] + f * Y[2]; d -= k * Y[0]; e -= k * Y[1]; f -= k * Y[2]; n = Math.hypot(d, e, f) || 1; X[0] = d / n; X[1] = e / n; X[2] = f / n; Z[0] = X[1] * Y[2] - X[2] * Y[1]; Z[1] = X[2] * Y[0] - X[0] * Y[2]; Z[2] = X[0] * Y[1] - X[1] * Y[0]; }
