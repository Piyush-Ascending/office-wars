/* The solid things of the world sorted into 4 m squares: pushing a round body out of them, and looking along a line for the camera. */
import { clamp } from './math.js';
const CELL = 4, id = (i, j) => (i + 4096) * 8192 + j + 4096, known = new WeakMap(), STEP = .3;
export function shape(b) {
  if (b.ax !== undefined) { const r = b.r || .1; return { seg: 1, ax: b.ax, az: b.az, bx: b.bx, bz: b.bz, r, y0: b.y0 ?? 0, y1: b.y1 ?? 3, x0: Math.min(b.ax, b.bx) - r, z0: Math.min(b.az, b.bz) - r, x1: Math.max(b.ax, b.bx) + r, z1: Math.max(b.az, b.bz) + r, seen: 0 }; }
  if (b.hx !== undefined) { const c = Math.cos(b.yaw || 0), s = Math.sin(b.yaw || 0), ex = Math.abs(c) * b.hx + Math.abs(s) * b.hz, ez = Math.abs(s) * b.hx + Math.abs(c) * b.hz; return { x: b.x, z: b.z, hx: b.hx, hz: b.hz, c, s, y0: b.y0 ?? 0, y1: b.y1 ?? 3, x0: b.x - ex, z0: b.z - ez, x1: b.x + ex, z1: b.z + ez, seen: 0 }; }
  return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, hx: (b.x1 - b.x0) / 2, hz: (b.z1 - b.z0) / 2, c: 1, s: 0, y0: b.y0 ?? 0, y1: b.y1 ?? 3, x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, seen: 0 };
}
const out = { x: 0, z: 0, d: 0 };
/* how far a circle is inside a shape, and which way is out */
function inside(q, x, z, r) {
  if (q.seg) { const ux = q.bx - q.ax, uz = q.bz - q.az, t = clamp(((x - q.ax) * ux + (z - q.az) * uz) / (ux * ux + uz * uz || 1), 0, 1), dx = x - q.ax - ux * t, dz = z - q.az - uz * t, d = Math.hypot(dx, dz), pen = q.r + r - d; if (pen <= 0) return 0; if (d > 1e-5) { out.x = dx / d; out.z = dz / d; } else { const l = Math.hypot(ux, uz) || 1; out.x = uz / l; out.z = -ux / l; } return out.d = pen; }
  const dx = x - q.x, dz = z - q.z, a = dx * q.c - dz * q.s, b = dx * q.s + dz * q.c, px = Math.abs(a) - q.hx, pz = Math.abs(b) - q.hz; if (px >= r || pz >= r) return 0; let nx, nz, pen;
  if (px > 0 && pz > 0) { const d = Math.hypot(px, pz); pen = r - d; if (pen <= 0) return 0; nx = px / d * Math.sign(a); nz = pz / d * Math.sign(b); } else if (px > pz) { pen = r - px; nx = Math.sign(a) || 1; nz = 0; } else { pen = r - pz; nx = 0; nz = Math.sign(b) || 1; }
  out.x = nx * q.c + nz * q.s; out.z = -nx * q.s + nz * q.c; return out.d = pen;
}
export class Solids {
  constructor(world) { this.world = world; this.grid = new Map(); this.stamp = 1; this.list = null; this.hits = []; this.build(); }
  build() { const all = this.list = this.world.solids || []; this.n = all.length; this.grid.clear(); for (const b of all) { const q = shape(b); for (let i = Math.floor(q.x0 / CELL); i <= Math.floor(q.x1 / CELL); i++) for (let j = Math.floor(q.z0 / CELL); j <= Math.floor(q.z1 / CELL); j++) { const k = id(i, j); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(q); } } }
  near(x0, z0, x1, z1) {
    if (this.list !== this.world.solids && this.world.solids || this.n !== this.list.length) this.build(); const o = this.hits, s = ++this.stamp; let n = 0;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const c = this.grid.get(id(i, j)); if (c) for (let k = 0; k < c.length; k++) { const q = c[k]; if (q.seen !== s) { q.seen = s; if (q.x1 >= x0 && q.x0 <= x1 && q.z1 >= z0 && q.z0 <= z1) o[n++] = q; } } } this.count = n; return n;
  }
  /* the floor: the world's own ground, or the top of something low enough to step on */
  floor(x, z, y, step = STEP) { let g = this.world.ground(x, z, y); if (!Number.isFinite(g)) g = -Infinity; const n = this.near(x - .02, z - .02, x + .02, z + .02); for (let i = 0; i < n; i++) { const q = this.hits[i]; if (q.y1 > g && q.y1 <= y + step + .02 && inside(q, x, z, .02)) g = q.y1; } return g === -Infinity ? null : g; }
  /* moves p {x, z} out of everything between knee and head height; returns how much is still overlapping */
  push(p, r, y, h, others, step = STEP) {
    let left = 0; const n = this.near(p.x - r - .3, p.z - r - .3, p.x + r + .3, p.z + r + .3), extra = others ? others.length : 0;
    for (let k = 0; k < 5; k++) { left = 0; for (let i = 0; i < n + extra; i++) { const q = i < n ? this.hits[i] : others[i - n]; if (!q || q.y1 <= y + step || q.y0 >= y + h) continue; const d = inside(q, p.x, p.z, r); if (d > 0) { p.x += out.x * (d + .0005); p.z += out.z * (d + .0005); p.nx = out.x; p.nz = out.z; p.hit = true; left = Math.max(left, d); } } if (left < .001) break; }
    return left;
  }
  free(x, z, r, y, h) { const n = this.near(x - r, z - r, x + r, z + r); for (let i = 0; i < n; i++) { const q = this.hits[i]; if (q.y1 > y + STEP && q.y0 < y + h && inside(q, x, z, r) > .002) return false; } const g = this.world.ground(x, z, y); return Number.isFinite(g) && Math.abs(g - y) <= STEP; }
  /* how far along a -> b (0..1) before something thick gets in the way, with a margin around it */
  ray(ax, ay, az, bx, by, bz, wide = .16) {
    const m = wide, n = this.near(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m); let best = 1;
    for (let i = 0, tight = 0; i < n; i++) {
      const q = this.hits[i], m = tight ? .03 : wide; let ox, oz, dx, dz, hx, hz;
      if (q.seg) { const ux = q.bx - q.ax, uz = q.bz - q.az, l = Math.hypot(ux, uz) || 1, c = uz / l, s = ux / l, x = ax - (q.ax + q.bx) / 2, z = az - (q.az + q.bz) / 2, X = bx - ax, Z = bz - az; ox = x * c - z * s; oz = x * s + z * c; dx = X * c - Z * s; dz = X * s + Z * c; hx = q.r + m; hz = l / 2 + q.r + m; }
      else { const x = ax - q.x, z = az - q.z, X = bx - ax, Z = bz - az; ox = x * q.c - z * q.s; oz = x * q.s + z * q.c; dx = X * q.c - Z * q.s; dz = X * q.s + Z * q.c; hx = q.hx + m; hz = q.hz + m; }
      /* already leaning against it: look again with a thinner margin */
      if (!tight && Math.abs(ox) < hx && Math.abs(oz) < hz && ay > q.y0 - m && ay < q.y1 + m) { tight = 1; i--; continue; } tight = 0;
      let t0 = 0, t1 = best; const cut = (o, d, a, b) => { if (Math.abs(d) < 1e-7) return o > a && o < b; let u = (a - o) / d, v = (b - o) / d; if (u > v) { const w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; return t0 <= t1; };
      if (cut(ox, dx, -hx, hx) && cut(oz, dz, -hz, hz) && cut(ay, by - ay, q.y0 - m, q.y1 + m) && t0 > 0 && t0 < best) best = t0;
    }
    return best;
  }
}
export const solidsOf = world => { let s = known.get(world); if (!s) known.set(world, s = new Solids(world)); return s; };
