/* Small tiling textures made at start, so they cost nothing to download. */
import * as THREE from 'three';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export { rng };
/* value noise that tiles: size n, first grid g, octaves o */
export function field(n, g, o, seed, gain = .5) {
  const out = new Float32Array(n * n), r = rng(seed); let amp = 1, sum = 0;
  for (let k = 0; k < o; k++, g *= 2, amp *= gain) {
    const v = new Float32Array(g * g).map(() => r()); sum += amp;
    for (let y = 0; y < n; y++) { const fy = y / n * g, j = Math.floor(fy), ty = fy - j, sy = ty * ty * (3 - 2 * ty), a = (j % g) * g, b = ((j + 1) % g) * g;
      for (let x = 0; x < n; x++) { const fx = x / n * g, i = Math.floor(fx), tx = fx - i, sx = tx * tx * (3 - 2 * tx), p = i % g, q = (i + 1) % g; out[y * n + x] += amp * ((v[a + p] * (1 - sx) + v[a + q] * sx) * (1 - sy) + (v[b + p] * (1 - sx) + v[b + q] * sx) * sy); } }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
/* r: soft clouds, g: medium grain, b: fine grain, a: fine relief height */
export function makeNoise(n = 256) {
  const a = field(n, 4, 5, 3), b = field(n, 16, 4, 11), c = field(n, 64, 2, 23, .7), d = field(n, 8, 4, 31, .65), px = new Uint8Array(n * n * 4), st = f => { let lo = 1, hi = 0; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return v => (v - lo) / (hi - lo) * 255; }, f = [a, b, c, d].map(st);
  for (let i = 0; i < n * n; i++) { px[i * 4] = f[0](a[i]); px[i * 4 + 1] = f[1](b[i]); px[i * 4 + 2] = f[2](c[i]); px[i * 4 + 3] = f[3](d[i]); }
  const t = new THREE.DataTexture(px, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
