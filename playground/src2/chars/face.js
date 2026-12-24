/* The face: a real moving 3D face. One mesh, one draw call, the people's own material, laid over the front of the head (the head's own front is cut away
   behind it, so eyes and mouth have depth). A grid of skin whose rows follow lids and lips, with slits for eyes and mouth; eyeballs, lashes, brows, mouth
   cavity, teeth, tongue; a moustache rides on the skin. Every expression is a sum of muscle shapes (SHAPES), worked out once per person, so a rebuild is
   only additions. Everything is reshaped only when something changes. */
import * as THREE from 'three';
/* All sizes in head space: metres from the head bone at rest, face looks along +z, own left is +x. */
const EY = .243, GX = 72, GY = 80, X0 = -.176, X1 = .176, Y0 = -.012, Y1 = .372;
const H = 17, NC = 2 * H + 1, EI = 4, EO = 14, MO = 8, EN = EO - EI; // half columns of skin; columns of the eye corners and of the mouth corner
/* rows of skin, from under the chin to the hairline */
const R = { rim: 0, chin0: 1, chin: 2, chin2: 3, dip: 4, lowB: 5, lowC: 6, lowF: 7, lowE: 8, lowI: 9, upI: 10, upE: 11, upF: 12, upC: 13, upB: 14, phil: 15, base: 16, nos: 17, under: 18, tip: 19, ala: 20, br1: 21, br2: 22, bag: 23, lidL: 24, eLo: 25, eLi: 26, eUi: 27, eUo: 28, mid: 29, crease: 30, fold: 31, brow0: 32, brow1: 33, fore: 34, top: 35, end: 36 }, NR = 37;
const FAR_R = [0, 1, 2, 4, 6, 8, 9, 10, 11, 13, 15, 17, 19, 21, 23, 25, 28, 30, 32, 34, 36], FAR_C = [0, 2, 4, 6, 8, 10, 12, 14, 17];
/* one line each. f woman. Eyes: w, h half width and height, ex distance, tilt outer corner up, lash thickness, top sleepy lids, iris. Brows: bt half thickness, by height, ba angle (+ inner end up), arch.
   Nose: nose size, nl how far the tip stands out, nw width, tipy tip up or down. Mouth: mw half width, lu, ll upper and lower lip height, lipc how far lips differ from skin, my.
   Bones: ridge brow bone, cheek cheekbone, chin, chw chin width, hollow cheeks; age folds beside the nose, crow's feet, bags. glass: how far spectacles move forward. ride: box of loose things that follow the skin */
const M = { f: 0, ex: .087, w: .0475, h: .0268, tilt: .0010, lash: .0034, top: .06, iris: '#3b2417', bt: .0088, by: .002, ba: 0, arch: .004, nose: 1, nl: 1, nw: 1, tipy: 0, mw: 0.057, lu: .0095, ll: .0135, lipc: .75, my: .096, ridge: 1, cheek: .8, chin: 1.1, chw: 1.1, hollow: .8, age: .12, jaw: 0.14 };
const W = { ...M, f: 1, w: .0475, h: .0285, tilt: .0040, lash: .0048, top: 0, bt: .0058, by: .005, arch: .0085, nose: .82, nl: .84, nw: .82, tipy: .002, mw: 0.052, lu: .0125, ll: .0165, lipc: 1.15, ridge: .5, cheek: 1.05, chin: .85, chw: .8, hollow: .6, age: 0, jaw: 0.20 };
const PEOPLE = {
  fresher: { ...M, h: .0285, w: .0480, bt: .0080, nose: .94, tipy: .002, age: 0, chin: .95, lu: .0100, jaw: 0.16 },
  gamer: { ...M, top: .15, h: .0258, nw: 1.10, nl: .94, bt: .0092, mw: 0.055, age: .15, chin: .9, cheek: .6, jaw: 0.13 },
  achiever: { ...M, w: .0455, h: .0265, bt: .0084, nw: .90, nl: 1.12, tipy: -.002, by: .004, mw: 0.052, lu: .0080, ll: .0115, chw: .95, cheek: 1, jaw: 0.19, glass: .013 },
  fashionista: { ...W, tilt: .0070, lash: .0060, lipc: 1.6, arch: .0115, bt: .0054, lu: .0145, ll: .0185, cheek: 1.4, hollow: 1.1, nw: .76, jaw: 0.22 },
  corporate: { ...W, lipc: 1.35, nose: .9, nl: .95, arch: .0070, chin: 1, mw: 0.055, bt: .0062, h: .0270, jaw: 0.19 },
  traditional: { ...W, w: .0500, h: .0285, lash: .0058, bt: .0068, iris: '#2f1b12', nw: .92, nl: .9, arch: .0080, lu: .0130, ll: .0175, cheek: .9, ride: [.014, .312, .340], jaw: 0.18 },
  uncle: { ...M, eyes: 0, nose: 1.22, nl: 1.12, nw: 1.30, tipy: -.003, by: .030, bt: .0105, age: .9, mw: 0.055, lu: .0075, ll: .0130, my: .086, ridge: 1.2, cheek: 1, chin: 1.05, chw: 1.35, hollow: .1, ride: [.114, .11, .215], glass: .016, jaw: 0.08 },
  lazy: { ...M, top: .26, nw: 1.16, nl: .95, h: .0268, bt: .0092, by: -.001, chw: 1.25, cheek: .7, mw: 0.059, ll: .0150, age: .2, jaw: 0.10 },
  hr: { ...W, by: .009, arch: .0105, bt: .0064, nose: .92, nl: 1.02, nw: .86, age: .28, lipc: 1.45, cheek: 1.2, h: .0265, chin: .95, jaw: 0.18, glass: .014 },
  survivor: { ...M, top: .14, ba: .10, age: .65, nw: 1.02, nl: 1.12, bt: .0094, h: .0262, cheek: 1, hollow: 1.3, chin: 1.2, jaw: 0.16, bags: 1 },
  intern: { ...W, h: .0305, w: .0485, bt: .0062, nose: .78, nl: .80, tipy: .005, lipc: .95, mw: 0.049, cheek: .8, chin: .75, hollow: .2, jaw: 0.18 },
  bro: { ...M, eyes: 0, nose: 1.1, nl: 1, nw: 1.24, by: .026, bt: .0100, mw: 0.063, lu: .0100, ll: .0150, age: .3, ridge: 1.1, chin: 1.35, chw: 1.45, hollow: .2, my: .092, glass: .014, jaw: 0.07 },
};
/* Muscles, about 0..1. sm smile, sA lopsided, jaw open, frown corners down, wide, round, press lips, upl upper lip up, uA lopsided, lol lower lip down, puff cheeks, chin up, cheek raise, bi inner brow up, bo outer brow up, bA one brow,
   kn brows knit, nw nose wrinkles, fl nostrils. Eyes: open, top lid down, low lid up, slant (+ lids fall outwards), gx gy where the eyes wander. Skin: blush, anger */
const D = { sm: .10, sA: 0, jaw: 0, frown: 0, wide: 0, round: 0, press: 0, upl: 0, uA: 0, lol: 0, puff: 0, chin: 0, cheek: 0, bi: 0, bo: 0, bA: 0, kn: 0, nw: 0, fl: 0, open: 1, top: 0, low: 0, slant: 0, gx: 0, gy: 0, blush: 0, anger: 0 };
export const MOODS = {
  flat: {}, smile: { sm: 1, sA: .06, cheek: .62, low: .34, bi: .10, bo: .22 },
  laugh: { sm: 1.05, jaw: 0.65, cheek: 1, low: .80, top: .16, upl: .35, bi: .25, bo: .45, nw: .15 },
  angry: { sm: 0, kn: .95, slant: -1, top: .20, low: .28, frown: .45, press: .40, fl: .7, nw: .22, chin: .3, anger: .58 },
  furious: { sm: 0, kn: 1.2, slant: -1, top: .10, low: .45, open: 1.06, nw: .85, fl: 1.1, jaw: 0.45, wide: .75, upl: .75, lol: .75, frown: .25, bo: .25, anger: 1 },
  shock: { sm: 0, bi: 1.05, bo: 1.05, open: 1.30, jaw: 0.83, round: .42 },
  sad: { sm: 0, bi: 1, kn: .40, frown: 1, chin: .7, top: .20, slant: 1, gy: -.25 },
  sleepy: { top: .56, jaw: .02, bi: .12, bo: .1 }, smug: { sm: .50, sA: .85, top: .30, low: .22, bA: .9, kn: .12, cheek: .25 },
  shy: { sm: .48, sA: .25, press: .22, bi: .55, cheek: .45, low: .25, top: .16, gx: .45, gy: -.40, blush: 1 },
  disgust: { sm: 0, nw: 1.1, upl: .85, uA: .45, frown: .55, kn: .55, low: .55, top: .26, chin: .4, bA: .3 },
  worried: { sm: 0, bi: 1.05, kn: .55, open: 1.08, wide: .45, frown: .42, jaw: 0.13, lol: .25, slant: .4 },
  excited: { sm: 1, jaw: 0.51, open: 1.16, bi: .7, bo: .85, cheek: .7, low: .22, upl: .25, blush: .16 },
  thinking: { sm: .02, kn: .40, bA: .8, press: .30, sA: .3, round: .22, gx: .55, gy: .55, top: .08 },
};
MOODS.blush = MOODS.shy;
/* how quickly each part follows, per second */
const PACE = { sm: 9, sA: 7, jaw: 13, frown: 7, cheek: 7, bi: 11, bo: 12, bA: 9, kn: 10, nw: 9, fl: 8, open: 17, top: 13, low: 9, slant: 13, blush: 4.5, anger: 4.5 };
const KEYS = Object.keys(D), clamp = (v, a, b) => v < a ? a : v > b ? b : v, st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, g1 = (x, a, s) => Math.exp(-(((x - a) / s) ** 2)), g2 = (x, y, a, b, sx, sy) => Math.exp(-(((x - a) / sx) ** 2) - ((y - b) / sy) ** 2), mixn = (a, b, t) => a + (b - a) * t, smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), mul = (c, m) => c.map((v, i) => v * m[i]), WHITE = 2 / 512;

/* heads are packed as wide balls: narrower towards the jaw, a longer chin; spectacles a little forward. P, N: all points of the body, wt: how much each hangs on the head, hy: height of the head bone */
export function shapeHead(id, P, N, K, wt, hy) {
  const p = PEOPLE[id] || M, T = p.jaw, s = y => 1 - T * st(.235, .055, y) * st(-.17, -.02, y) - .03 * st(.10, .30, y) * st(.42, .30, y);
  for (let i = 0; i < wt.length; i++) {
    const w = wt[i]; if (w < .01) continue; const a = i * 3, b = i * 4, x = P[a], y = P[a + 1] - hy, z = P[a + 2], k = s(y), dk = (s(y + .004) - s(y - .004)) / .008; P[a] = x * mixn(1, k, w); P[a + 1] -= .016 * w * st(.12, .02, y) * st(-.05, -.005, y) * st(-.04, .12, z);
    if (p.glass && K[b + 2] < 99 && K[b + 3] < 99 && y > .16 && y < .32 && z > 0) P[a + 2] += p.glass * st(.0, .20, z) * w;
    const nx = N[b] / k, ny = N[b + 1] - N[b] * x * dk / k, nz = N[b + 2], l = 127 / (Math.hypot(nx, ny, nz) || 1); N[b] = nx * l; N[b + 1] = ny * l; N[b + 2] = nz * l;
  }
}
/* the head's plain skin seen from the front: depth, colour, shade, place in the atlas; a small table per person */
const cache = new WeakMap(), Q = 12, out = new Float32Array(Q); // z r g b a u v rough z(smooth) nx ny nz
function table(geo, o3, p) {
  let F = cache.get(geo); if (F) return F; const A = geo.attributes, I = geo.index.array, P = A.position, T = A.tint, K = A.kind, V = A.auv, B9 = A.normal, n = P.count, sx = (GX - 1) / (X1 - X0), sy = (GY - 1) / (Y1 - Y0), px = new Float32Array(n), py = new Float32Array(n), pz = new Float32Array(n); F = new Float32Array(GX * GY * Q).fill(-1);
  for (let i = 0; i < n; i++) { px[i] = (P.getX(i) + o3[0] - X0) * sx; py[i] = (P.getY(i) + o3[1] - Y0) * sy; pz[i] = P.getZ(i) + o3[2]; }
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f], b = I[f + 1], c = I[f + 2]; if (pz[a] < .03 || K.getZ(a) < .9 || K.getZ(b) < .9 || K.getZ(c) < .9) continue; const d = (py[b] - py[c]) * (px[a] - px[c]) + (px[c] - px[b]) * (py[a] - py[c]); if (Math.abs(d) < 1e-9) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(px[a], px[b], px[c]) - .001)), x1 = Math.min(GX - 1, Math.floor(Math.max(px[a], px[b], px[c]) + .001)), y0 = Math.max(0, Math.ceil(Math.min(py[a], py[b], py[c]) - .001)), y1 = Math.min(GY - 1, Math.floor(Math.max(py[a], py[b], py[c]) + .001));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((py[b] - py[c]) * (x - px[c]) + (px[c] - px[b]) * (y - py[c])) / d, v = ((py[c] - py[a]) * (x - px[c]) + (px[a] - px[c]) * (y - py[c])) / d, w = 1 - u - v; if (u < -.001 || v < -.001 || w < -.001) continue; const z = pz[a] * u + pz[b] * v + pz[c] * w, o = (y * GX + x) * Q; if (z <= F[o]) continue;
      const m = (B, g) => B[g](a) * u + B[g](b) * v + B[g](c) * w; F[o] = z; F[o + 1] = m(T, 'getX'); F[o + 2] = m(T, 'getY'); F[o + 3] = m(T, 'getZ'); F[o + 4] = m(T, 'getW'); F[o + 5] = m(V, 'getX'); F[o + 6] = m(V, 'getY'); F[o + 7] = m(K, 'getX'); F[o + 9] = m(B9, 'getX'); F[o + 10] = m(B9, 'getY'); F[o + 11] = m(B9, 'getZ');
    }
  }
  /* how far out the skin goes in each row, and how far down */
  const edge = F.edge = new Float32Array(GY); for (let y = 0; y < GY; y++) { let x = GX >> 1; while (x < GX - 1 && F[(y * GX + x + 1) * Q] > .075) x++; edge[y] = X0 + x / sx; } let lo = 0; while (F[(lo * GX + (GX >> 1)) * Q] < .10 && lo < 30) lo++; F.lo = Y0 + lo / sy;
  for (let pass = 0; pass < 60; pass++) { let left = 0; for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const o = (y * GX + x) * Q; if (F[o] > -.5) continue; left++; for (const [i, j] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= GX || Y >= GY) continue; const q = (Y * GX + X) * Q; if (F[q] > -.5) { for (let e = 0; e < Q; e++) F[o + e] = F[q + e]; F[o] -= .004; break; } } } if (!left) break; }
  /* take a modelled nose off again, then calm the big triangles */
  const Z = new Float32Array(GX * GY), S = new Float32Array(GX * GY); for (let i = 0; i < Z.length; i++) Z[i] = F[i * Q];
  if (!p.eyes && p.eyes !== undefined) { const hole = []; for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const X = X0 + x / sx, Y = Y0 + y / sy; if ((X / .064) ** 2 + ((Y - .214) / .062) ** 2 < 1) hole.push(y * GX + x); } for (let k = 0; k < 260; k++) for (const i of hole) Z[i] = (Z[i - 1] + Z[i + 1] + Z[i - GX] + Z[i + GX]) / 4; }
  for (let k = 0; k < 3; k++) { S.set(Z); for (let y = 1; y < GY - 1; y++) for (let x = 1; x < GX - 1; x++) { const i = y * GX + x; Z[i] = S[i] * .4 + (S[i - 1] + S[i + 1] + S[i - GX] + S[i + GX]) * .15; } }
  for (let i = 0; i < Z.length; i++) F[i * Q + 8] = Z[i]; cache.set(geo, F); return F;
}
function sample(F, x, y) { const u = clamp((x - X0) / (X1 - X0) * (GX - 1), 0, GX - 1.001), v = clamp((y - Y0) / (Y1 - Y0) * (GY - 1), 0, GY - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = (j * GX + i) * Q, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b, L = GX * Q; for (let k = 0; k < Q; k++) out[k] = F[o + k] * w0 + F[o + Q + k] * w1 + F[o + L + k] * w2 + F[o + L + Q + k] * w3; return out; }
/* how far the skin stands out from the plain head, and the soft shade that goes with it */
function relief(p, x, y) {
  const a = Math.abs(x), my = p.my, f = p.f; let h = .004, s = 1;
  h -= .0125 * g2(a, y, .044, .262, .017, .019) + .0050 * g2(a, y, .112, .268, .034, .014) + .004 * g2(a, y, .075, .212, .036, .012);                     // sockets
  h += p.ridge * (.0115 * g2(a, y, .066, .297, .046, .0125) + .006 * g2(a, y, .018, .290, .02, .016)); h += .004 * g2(a, y, 0, .335, .09, .03);         // brow bone, forehead
  h += p.cheek * .0100 * g2(a, y, .112, .184, .036, .024) - p.hollow * .0085 * g2(a, y, .104, .112, .030, .030);                                       // cheekbone, hollow under it
  h += .0100 * g2(a, y, 0, my + .004, .054, .034) - .0095 * g2(a, y, 0, my - p.ll - .014, .034, .0075) + p.chin * (.0150 * g2(a, y, 0, .040, .036 * p.chw, .019) + .0085 * g2(a, y, 0, .034, .078 * p.chw, .024)); // muzzle, dip under the lip, chin
  h += .006 * g2(a, y, .118, .070, .030, .034) * (f ? .5 : 1.1); h -= .0035 * g2(a, y, p.mw + .010, my - .002, .010, .012); s -= .16 * g2(a, y, p.mw + .007, my - .002, .007, .009);
  h -= .0040 * g2(a, y, 0, my + p.lu + .018, .0052, .012); h += .0022 * g2(a, y, .0105, my + p.lu + .016, .004, .012);                                  // groove under the nose
  s -= .30 * g2(a, y, .044, .258, .014, .018) + .14 * g2(a, y, .090, .272, .036, .008) + .22 * g2(a, y, 0, my - p.ll - .012, .026, .0065) + .08 * g2(a, y, .100, .120, .03, .03);
  /* nose: bridge, tip, wings, nostrils */
  const ty = .1695 + p.tipy, t = clamp((.276 - y) / (.276 - ty), 0, 1), run = st(.290, .250, y) * st(ty - .0225, ty - .009, y), rise = (.0100 + .0385 * p.nl * t ** 1.35) * p.nose, wd = (.0106 + .0072 * t) * mixn(1, p.nw, .7), bump = p.f ? 0 : .003 * p.nose * g1(y, .228, .014);
  h += (rise + bump) * run * (.62 * g1(a, 0, wd) + .38 * g1(a, 0, wd * 2.3)); h += .0100 * p.nose * g2(a, y, 0, ty, .0165 * p.nw, .0125) * st(ty - .023, ty - .009, y); const wx = .0272 * p.nw;
  h += .0150 * p.nose * g2(a, y, wx, ty - .0075, .0092, .0110) * st(ty - .0245, ty - .0135, y); h -= .0110 * g2(a, y, .0136 * p.nw, ty - .0195, .0058, .0048); h += .003 * g2(a, y, 0, ty - .019, .004, .008);
  s -= .62 * g2(a, y, .0138 * p.nw, ty - .0205, .0066, .0050) + .42 * g2(a, y, 0, ty - .0250, .024, .0065) + .30 * g2(a, y, wx + .0105, ty - .008, .0050, .012) + .20 * g2(a, y, .0215, .226, .0075, .030) + .12 * g2(a, y, .0215, .190, .006, .016); s += .05 * g2(a, y, 0, ty + .004, .007, .03);
  if (p.age) { const fx = wx + .012 + (ty - .006 - y) * .46, e = g1(a, fx, .0062) * st(my - .012, my + .010, y) * st(ty + .003, ty - .012, y); h -= .0038 * p.age * e; s -= .24 * p.age * e; s -= .14 * p.age * (g2(a, y, .148, .246, .012, .003) + g2(a, y, .147, .256, .012, .003)); }
  s -= ((p.bags || 0) * .24 + p.top * .30 + p.age * .1) * g2(a, y, .078, .211, .030, .0065); return [h, clamp(s, .22, 1.06)];
}
/* eyelid outline, u -1 inner corner .. 1 outer corner */
const upE = u => Math.max(0, 1 - Math.abs(u + .10 * (1 - u * u)) ** 2.1) ** .70, loE = u => Math.max(0, 1 - Math.abs(u - .06 * (1 - u * u)) ** 2) ** .80;

/* what each muscle does to a point: moves it by v4[0], v4[1], out of the skin by v4[2], darkens by v4[3]. lines: young skin folds less */
const lines = p => .45 + .7 * Math.min(.8, p.age), v4 = [0, 0, 0, 0], set = (a, b, c, d) => { v4[0] = a; v4[1] = b; v4[2] = c; v4[3] = d; };
const SHAPES = {
  jaw(p, a, y, r) { const u = Math.min(1, a / p.mw), lip = (1 - u * u) ** .6, low = r <= R.lowI, ch = -.003 * g2(a, y, .100, .115, .03, .035), cs = .10 * g2(a, y, .092, .118, .016, .03) + .08 * g2(a, y, .06, .07, .02, .02); if (low) { const k = st(p.my - p.ll, .045, y), w = mixn(lip, g1(a, 0, .115), k); set(-.10 * a * g2(a, y, .06, p.my, .05, .04), -.040 * w * (r === 0 ? 0 : r === 1 ? .70 : 1), -.010 * w * k * st(.03, .06, y) + .006 * w * st(.05, .025, y) + ch, cs); } else set(-.10 * a * g2(a, y, .06, p.my, .05, .04), .0035 * lip * st(p.my + .05, p.my, y), ch, cs); },
  sm(p, a, y, r) {
    const u = Math.min(1, a / p.mw), f = st(p.mw + .070, p.mw, a), v = g1(y, p.my, y > p.my ? .055 : .034), c = u * u, wx = .0272 * p.nw + .012, fx = wx + (.166 - y) * .52, fold = lines(p) * g1(a, fx, .0068) * st(p.my - .006, p.my + .016, y) * st(.176, .160, y);
    set((.0155 * u * f + .005 * g2(a, y, .1, .15, .03, .03)) * v, (.0190 * c - .0035 * (1 - c)) * f * v + .006 * g2(a, y, .108, .168, .036, .024), -.0045 * c * f * v + .0135 * g2(a, y, .102, .170, .030, .022) - .0060 * fold, .36 * fold + .30 * g2(a, y, p.mw + .012, p.my + .001, .008, .010) - .06 * g2(a, y, .105, .178, .022, .014)); },
  frown(p, a, y, r) { const u = Math.min(1, a / p.mw), f = st(p.mw + .050, p.mw, a), v = g1(y, p.my, .036); set(.002 * u * f * v, (-.0150 * u ** 3 + .0025 * (1 - u * u)) * f * v, .003 * g2(a, y, p.mw + .012, p.my - .022, .015, .014), .30 * g2(a, y, p.mw + .010, p.my - .013, .006, .013)); },
  wide(p, a, y, r) { const u = Math.min(1, a / p.mw), f = st(p.mw + .060, p.mw, a), v = g1(y, p.my, .034), lip = r >= R.lowB && r <= R.upB; set(.0130 * u * f * v, -.003 * u * u * f * v - (lip ? .16 * (y - p.my) : 0), -.004 * u * f * v, .22 * g2(a, y, p.mw + .017, p.my, .005, .018)); },
  round(p, a, y, r) { const u = Math.min(1, a / p.mw), f = st(p.mw + .055, p.mw * .8, a), v = g1(y, p.my, .034), lip = r >= R.lowB && r <= R.upB; set(-.38 * Math.min(a, p.mw) * f * v, (lip ? .22 * (y - p.my) : 0) + (r <= R.lowI ? -.0052 : .0052) * (1 - u * u) ** .6 * v, .0145 * g2(a, y, 0, p.my, p.mw * .95, .024), .08 * g2(a, y, .05, p.my, .016, .02)); },
  press(p, a, y, r) { const u = Math.min(1, a / p.mw), lip = r >= R.lowC && r <= R.upC && a <= p.mw * 1.2; set(0, lip ? -.52 * (y - p.my) : 0, lip ? -.0060 * (1 - u * u) : .003 * g2(a, y, 0, p.my + .026, .04, .010) + .003 * g2(a, y, 0, p.my - .03, .04, .009), .10 * g2(a, y, p.mw + .006, p.my, .008, .01)); },
  upl(p, a, y, r) { const u = Math.min(1, a / p.mw), f = st(p.mw + .040, p.mw * .8, a); if (r <= R.lowI) return set(0, 0, 0, 0); const wx = .0272 * p.nw + .014, fold = lines(p) * g1(a, wx + (.166 - y) * .30, .006) * st(p.my + .004, p.my + .022, y) * st(.184, .166, y); set(0, .0115 * f * (.45 + .55 * g1(u, .55, .4)) * (1 - u ** 6) * st(p.my + .062, p.my + .01, y), .003 * f * g1(y, p.my + .02, .02) - .004 * fold, .34 * fold); },
  lol(p, a, y, r) { const u = Math.min(1, a / p.mw); if (r > R.lowI) return set(0, 0, 0, 0); set(.003 * u * (1 - u ** 4) * g1(y, p.my, .03), -.0105 * (1 - u ** 4) * g1(y, p.my - .008, .024), 0, .10 * g2(a, y, 0, p.my - .034, .03, .006)); },
  puff(p, a, y) { set(.004 * g2(a, y, .1, .11, .04, .03), 0, .0170 * g2(a, y, .096, .112, .034, .034), 0); },
  chin(p, a, y, r) { const u = Math.min(1, a / p.mw); set(0, .0060 * g2(a, y, 0, .055, .05, .026) + (r <= R.lowI ? .0030 : .0040) * (1 - u * u) * g1(y, p.my, .016), .0045 * g2(a, y, 0, .050, .032, .015) + (r >= R.lowC && r <= R.lowF ? .004 * (1 - u * u) : 0), .20 * g2(a, y, 0, .066, .034, .0055) + .10 * g2(a, y, .012, .046, .006, .006)); },
  cheek(p, a, y) { set(0, .0095 * g2(a, y, .098, .186, .040, .020), .0095 * g2(a, y, .100, .192, .034, .016), .24 * lines(p) * g2(a, y, .086, .2115, .036, .0045) + .22 * lines(p) * (g2(a, y, .149, .240, .012, .0032) + g2(a, y, .149, .253, .012, .0032)) - .05 * g2(a, y, .1, .188, .025, .01)); },
  bi(p, a, y) { set(0, .0160 * g2(a, y, .034, .298, .036, .026), .002 * g2(a, y, .04, .305, .03, .012), .16 * st(.075, .03, a) * (g1(y, .3215, .0034) + g1(y, .333, .003))); },
  bo(p, a, y) { set(0, .0150 * g2(a, y, .100, .300, .044, .026), .002 * g2(a, y, .1, .305, .035, .012), .12 * st(.03, .06, a) * g1(y, .327, .0034)); },
  kn(p, a, y) { set(-.0110 * g2(a, y, .040, .292, .026, .022), -.0135 * g2(a, y, .034, .294, .036, .024) - .003 * g2(a, y, .09, .295, .04, .02), .0065 * g2(a, y, .024, .287, .013, .016) - .0040 * g2(a, y, .0115, .294, .0045, .016), .52 * g2(a, y, .0115, .292, .0050, .017) + .20 * g2(a, y, .040, .270, .02, .009) + .20 * g2(a, y, 0, .271, .012, .004)); },
  nw(p, a, y) { const wx = .0272 * p.nw; set(-.002 * g2(a, y, .03, .25, .02, .03), .0070 * g2(a, y, wx, .162, .018, .018) + .006 * g2(a, y, .06, .19, .035, .02), .0035 * g2(a, y, .03, .195, .012, .02) + .003 * g1(y, .226, .005) * g1(a, .012, .012), .20 * st(.034, .010, a) * (g1(y, .234, .0042) + g1(y, .250, .0042) + .6 * g1(y, .217, .004)) + .24 * g2(a, y, .036, .186, .005, .013)); },
  fl(p, a, y) { const wx = .0272 * p.nw; set(.0062 * g2(a, y, wx, .160, .011, .013), .0018 * g2(a, y, wx, .160, .011, .010), .0030 * g2(a, y, wx, .161, .010, .010), .10 * g2(a, y, .0142 * p.nw, .150, .007, .005)); },
};
const CH = Object.keys(SHAPES), TWO = { sm: 'sA', bo: 'bA', upl: 'uA' };
const rigs = new WeakMap(), VI = (r, c) => r * NC + c;
/* everything about a person that never changes: points at rest, muscle shapes, colours, triangles; shared by all copies of that person */
function rig(body, far, o3, p, info) {
  const geo = body.geometry; let g = rigs.get(geo); if (g) return g; const F = table(geo, o3, p), eyes = p.eyes !== 0, n0 = NR * NC; g = { F, eyes };
  const edgeAt = y => { const v = clamp((y - Y0) / (Y1 - Y0) * (GY - 1), 0, GY - 1.001), i = v | 0; return mixn(F.edge[i], F.edge[i + 1], v - i); }, z0 = (x, y) => sample(F, x, y)[8];
  /* eyeball: an egg set into the socket, turned a little outwards */
  const w = p.w, ex = p.ex, sl = (z0(ex + w, EY) - z0(ex - w, EY)) / (2 * w) * .80, zc = z0(ex, EY) + .0065, A = w * 1.27, B = .046, DP = .033; const ball = g.ball = (a, y) => { const dx = a - ex, dy = y - EY; return zc + sl * dx + DP * (Math.sqrt(Math.max(.03, 1 - (dx / A) ** 2 - (dy / B) ** 2)) - 1); }; g.sl = sl; g.A = A; g.B = B; g.DP = DP;
  const bot = Math.max(F.lo, .0), skinz = (x, y) => { const a = Math.abs(x); let z = z0(x, y) + relief(p, x, y)[0] * st(Math.min(.158, edgeAt(y) * .93), Math.min(.118, edgeAt(y) * .66), a) * st(bot + .002, bot + .026, y) * st(.338, .312, y); if (eyes) { const q = ((a - ex) / A) ** 2 + ((y - EY) / B) ** 2; z = smax(z, ball(a, y) + .0040 - Math.max(0, q - .80) * .10, .007); } return z; }; g.skinz = skinz;
  /* columns: three ways to spread them, for the rows of the mouth, the nose and the eyes */
  const eX = [], nX = [], mX = []; for (let j = 0; j <= H; j++) {
    const i0 = ex - w; eX.push(j < EI ? [0, .0115, .0215, .0310][j] * i0 / .0415 : j <= EO ? ex + w * mixn((j - EI) / EN * 2 - 1, -Math.cos((j - EI) / EN * Math.PI), .45) : ex + w + [0, .0085, .0185, .034][j - EO]); nX.push(j <= 5 ? [0, .0068, .0140, .0222, .0310, .0395][j] * (j < 5 ? p.nw : (1 + p.nw) / 2) : .0395 * (1 + p.nw) / 2 + (j - 5) * .0105);
    mX.push(j <= MO ? p.mw * mixn(j / MO, Math.sin(j / MO * Math.PI / 2), .45) : p.mw + (j - MO) * .0055 + (j - MO) ** 2 * .00095); }
  /* rows */
  const my = p.my, ty = .1695 + p.tipy, Yb = new Float32Array(NR), lay = r => r <= R.upB ? [1, 0] : r >= R.lidL ? [0, 1] : r <= R.base ? [[.55, 0], [.15, 0]][r - R.phil] : r <= R.ala ? [0, 0] : [0, [.30, .65, .9][r - R.br1]];
  Yb.set([bot - .004, bot + .009, .036, .052, my - p.ll - .013]); Yb[R.phil] = (my + p.lu + ty - .024) / 2 + .002; Yb[R.base] = ty - .0245; Yb[R.nos] = ty - .0200; Yb[R.under] = ty - .0130; Yb[R.tip] = ty - .001; Yb[R.ala] = ty + .0110; Yb[R.br1] = .194; Yb[R.br2] = .206; Yb[R.brow0] = .287; Yb[R.brow1] = .302; Yb[R.fore] = .318; Yb[R.top] = .332; Yb[R.end] = .344; Yb[R.chin] = Math.max(Yb[R.chin], bot + .026);
  const X = g.X = new Float32Array(n0), Y = g.Y = new Float32Array(n0), P0 = g.P0 = new Float32Array(n0 * 3), S0 = g.S0 = new Float32Array(n0); g.sw = new Float32Array(n0); g.nb = new Float32Array(n0); g.eyeU = new Float32Array(H + 1);
  for (let c = 0; c < NC; c++) {
    const j = Math.abs(c - H), sd = c < H ? -1 : 1, um = clamp(mX[j] / p.mw, 0, 1), ue = g.eyeU[j] = clamp((eX[j] - ex) / w, -1, 1), em = Math.max(0, 1 - um * um), line = my - .0012 * g1(um, 0, .22) - .0010 * um * um, hu = p.lu * (em ** .80 * (1 - .22 * g1(um, 0, .15) + .08 * g1(um, .30, .15))) + .0022, hl = p.ll * em ** .72 + .0022;
    const ee = EY + p.tilt * ue, off = Math.max(0, Math.abs((eX[j] - ex) / w) - 1), hi = eyes ? p.h * upE(ue) : 0, lo = eyes ? p.h * .64 * loE(ue) : 0, cr = p.h * 1.02 * upE(ue * .96) ** .8 + .0075;
    for (let r = 0; r < NR; r++) {
      let y = Yb[r]; if (r >= R.lowB && r <= R.upB) y = line + [-hl - .0042, -hl, -hl * .48, em > 0 ? .0006 : -.0009, em > 0 ? .0009 : -.0003, em > 0 ? -.0009 : .0003, em > 0 ? -.0006 : .0009, hu * .48, hu, hu + .0038][r - R.lowB]; if (r >= R.bag && r <= R.fold) y = ee + [-lo - .0165, -lo - .0065, -lo - .0009, -lo - .0003, hi + .0003, hi + .0009, mixn(hi, cr, .55), cr, cr + .0058][r - R.bag];
      const [m, e] = lay(r), xo = Math.min(.166, edgeAt(Math.max(y, bot + .012)) * .95), raw = mX[j] * m + eX[j] * e + nX[j] * (1 - m - e); let x = raw; const jk = 9, base = jk > j ? 0 : (j - jk) / (H - jk); /* the last columns reach for the side of the face */
      const at9 = (mX[jk] * m + eX[EO] * e + nX[jk] * (1 - m - e)), j9 = e > .6 ? EO : jk, a9 = e > .6 ? eX[EO] * e + nX[EO] * (1 - e) : at9; if (j > j9) { const t = (j - j9) / (H - j9); x = mixn(a9, xo, t * (.65 + .35 * t)); } if (x > xo) x = xo * (.90 + .10 * j / H);
      const i = VI(r, c), inner = r === R.lowI || r === R.upI, innerE = r === R.eLi || r === R.eUi, rim = r === 0 || r === NR - 1 || j === H; X[i] = sd * x; Y[i] = y; let z = skinz(sd * x, y), sh = relief(p, sd * x, y)[1];
      if (r >= R.lowB && r <= R.upB) { const lx = p.lipc > 1 ? 1 : .8, k = [0, .0050, .0112, .0072, -.0100, -.0100, .0062, .0098, .0046, 0][r - R.lowB] * lx * (inner ? (j < MO ? 1 : 0) : (em ** .5)); z += k + (inner && j < MO ? 0 : -.0025 * um ** 6 * g1(Math.max(0, mX[j] - p.mw), 0, .014)); if (j <= MO) sh = Math.min(1, sh + .1); }
      if (r >= R.lidL && r <= R.crease && eyes && j >= EI && j <= EO) { if (r === R.crease) { z -= .0030 * (1 - ue ** 8); sh *= .74; } else if (innerE) z = ball(x, y) + (j > EI && j < EO ? .0002 : .002); else z = Math.max(z, ball(x, y) + .0040); if (r === R.mid) sh *= .93; if (r === R.lidL) sh *= .95; }
      if (r === R.fold) { z += .0012; } const nb = r === 1 ? .9 : r === NR - 2 || j === H - 1 ? .75 : r === 2 || r === NR - 3 || j === H - 2 ? .3 : 0; g.nb[i] = rim ? 1 : nb; z += rim ? -.0050 : r === 1 ? .0022 : r === NR - 2 || j === H - 1 ? .0006 : .0014; P0[i * 3] = sd * x; P0[i * 3 + 1] = y; P0[i * 3 + 2] = z; S0[i] = mixn(sh, 1, g.nb[i]); g.sw[i] = st(-.016, .016, sd * x);
    }
  }
  /* muscle shapes; the skin keeps to the round of the head when it is moved */
  const eyeHold = [.72, .35, 0, 0, 0, 0, .12, .30, .62]; g.shapes = {}; for (const k of CH) {
    const idx = [], val = []; for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
      const i = VI(r, c), j = Math.abs(c - H), x = X[i], a = Math.abs(x), y = Y[i]; if (r === NR - 1 || j === H || (r === 0)) continue; SHAPES[k](p, a, y, r); let q = 1; if (eyes && r >= R.bag && r <= R.fold && j >= EI - 1 && j <= EO + 1) q = j < EI || j > EO ? .5 + .5 * eyeHold[r - R.bag] : eyeHold[r - R.bag]; const rimF = st(H, H - 3, j) * .5 + .5;
      let dx = Math.sign(x) * v4[0] * q * rimF, dy = v4[1] * q * rimF, dz = v4[2] * q * rimF; const sh = v4[3]; if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) + Math.abs(sh) < 2e-4) continue; dz += (z0(x + dx, y + dy) - z0(x, y)) * .8; idx.push(i); val.push(dx, dy, dz, sh); } g.shapes[k] = { idx: Uint16Array.from(idx), val: Float32Array.from(val) }; }
  /* triangles */
  const I = [], IF = [], at = g.at = {}; const hole = (r, c) => { const a = Math.abs(c - H), b = Math.abs(c + 1 - H); return r === R.lowI ? a <= MO && b <= MO : r === R.eLi && eyes ? Math.min(a, b) >= EI && Math.max(a, b) <= EO : false; };
  const q4 = (L, a, b, c, d, turn) => turn ? L.push(a, d, b, a, c, d) : L.push(a, b, d, a, d, c); for (let r = 0; r < NR - 1; r++) for (let c = 0; c < NC - 1; c++) if (!hole(r, c)) q4(I, VI(r, c), VI(r, c + 1), VI(r + 1, c), VI(r + 1, c + 1));
  const fc = [...FAR_C.slice(1).reverse().map(j => H - j), ...FAR_C.map(j => H + j)]; for (let k = 0; k < FAR_R.length - 1; k++) for (let i = 0; i < fc.length - 1; i++) { const r = FAR_R[k], s = FAR_R[k + 1], h = r === R.lowI ? R.lowI : r === R.eLo ? R.eLi : -1; if (h < 0 || !hole(h, fc[i])) q4(IF, VI(r, fc[i]), VI(r, fc[i + 1]), VI(s, fc[i]), VI(s, fc[i + 1])); }
  let o = n0; const grid = (name, rows, cols, turn, farToo, step = 2) => { at[name] = o; for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) q4(I, o + r * cols + c, o + r * cols + c + 1, o + (r + 1) * cols + c, o + (r + 1) * cols + c + 1, turn); if (farToo) for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c += step) q4(IF, o + r * cols + c, o + r * cols + c + step, o + (r + 1) * cols + c, o + (r + 1) * cols + c + step, turn); o += rows * cols; };
  for (const s of [0, 1]) {
    if (eyes) { grid('white' + s, 4, EN + 1, s, 1); at['iris' + s] = o; for (let r = 0; r < 4; r++) for (let i = 0; i < 16; i++) { const j = (i + 1) % 16, a = o + 1 + r * 16; if (r === 0) { I.push(o, a + i, a + j); if (i % 2 === 0) IF.push(o, a + i, a + (i + 2) % 16); } else if (r > 1) { q4(I, a + i, a + j, a - 16 + i, a - 16 + j); if (i % 2 === 0) q4(IF, a + i, a + (i + 2) % 16, a - 16 + i, a - 16 + (i + 2) % 16); } } o += 65; at['spark' + s] = o; for (let i = 0; i < 8; i++) I.push(o, o + 1 + i, o + 1 + (i + 1) % 8); IF.push(o, o + 1, o + 3, o, o + 3, o + 5, o, o + 5, o + 7, o, o + 7, o + 1); o += 9; grid('lash' + s, 3, EN + 1, s, 1); }
    grid('brow' + s, 4, 10, s, 1, 3); }
  grid('cave', 4, 2 * MO + 1, 0, 1); grid('teeth', 2, 13, 0, 1); grid('teethL', 2, 13, 0, 0); grid('tongue', 3, 7, 0, 0);
  /* loose things on the skin (moustache, forehead mark) */
  const a0 = geo.attributes, inBox = i => { const z = a0.position.getZ(i) + o3[2], x = a0.position.getX(i) + o3[0], y = a0.position.getY(i) + o3[1]; return z > .19 && Math.abs(x) < p.ride[0] && y > p.ride[1] && y < p.ride[2] && a0.kind.getZ(i) < .5; }, map = new Map(); g.ride = [];
  const pull = (I0, L) => { for (let f = 0; f < I0.length; f += 3) { const t = [I0[f], I0[f + 1], I0[f + 2]]; if (!t.every(inBox)) continue; for (const i of t) { if (!map.has(i)) { map.set(i, o + g.ride.length); g.ride.push(i); } L.push(map.get(i)); } } }; at.ride = o; if (p.ride) { pull(geo.index.array, I); if (far) pull(far.index.array, IF); } o += g.ride.length;
  g.n = o; g.near = I.length; g.index = new Uint16Array([...I, ...IF]); g.count = IF.length; g.T = new Uint8Array(o * 4); g.K = new Uint8Array(o * 4); g.V = new Float32Array(o * 2).fill(WHITE);
  /* points that hang on the skin: cell and weights at rest */
  g.hang = []; const find = (x, y) => { let best = 0, bd = 9; for (let i = 0; i < n0; i++) { const d = (X[i] - x) ** 2 + (Y[i] - y) ** 2; if (d < bd && i % NC && i % NC < NC - 1) { bd = d; best = i; } } const near = []; for (let r = -1; r < 2; r++) for (let c = -1; c < 2; c++) { const i = best + r * NC + c; if (i >= 0 && i < n0) near.push([i, 1 / ((X[i] - x) ** 2 + (Y[i] - y) ** 2 + 2e-6)]); } near.sort((a, b) => b[1] - a[1]); near.length = 4; const s = near.reduce((q, e) => q + e[1], 0); return near.map(e => [e[0], e[1] / s]); };
  const hang = (i, x, y, z, nx, ny, nz, gain = 1) => { g.hang.push({ i, w: find(x, y), x, y, z, nx, ny, nz, gain }); };
  const browY = u => (.2955 + p.by) + p.arch * Math.sin(Math.min(1, u * .98) * Math.PI * .80 + .15) * 1.15 - p.ba * .05 * (u - .5) - .0065 * u * u; for (const s of [0, 1]) for (let c = 0; c < 10; c++) { const u = c / 9, sd = s ? -1 : 1, x = sd * (.0255 + u * .0955), y = browY(u), t = p.bt * (.66 + .60 * Math.sin(Math.min(1, u * 1.35 + .05) * Math.PI * .62)) * (1 - .80 * u ** 3), sx = -(skinz(x + .003, y) - skinz(x - .003, y)) / .006; for (let r = 0; r < 4; r++) { const yy = y + [-t - .0012, -t * .62, t * .62, t + .0010][r] + (u < .12 ? [.002, .001, -.001, -.002][r] : 0), zz = skinz(x, yy) + [-.0005, .0062, .0056, -.0005][r] * (p.f ? .75 : 1) * (1 - .5 * u ** 3) * (c ? 1 : .45); const l = Math.hypot(sx, [-.75, -.35, .45, .8][r], 1); hang(at['brow' + s] + r * 10 + c, x, yy, zz, sx / l, [-.75, -.35, .45, .8][r] / l, 1 / l, 1.12); } }
  g.ride.forEach((i, k) => { const x = a0.position.getX(i) + o3[0], y = a0.position.getY(i) + o3[1], z = a0.position.getZ(i) + o3[2]; hang(at.ride + k, x, y, z + Math.max(0, skinz(x, y) - z0(x, y)) * .85 + .001, a0.normal.getX(i), a0.normal.getY(i), a0.normal.getZ(i)); for (let e = 0; e < 4; e++) { g.T[(at.ride + k) * 4 + e] = a0.tint.array[i * 4 + e]; g.K[(at.ride + k) * 4 + e] = a0.kind.array[i * 4 + e]; } g.V[(at.ride + k) * 2] = a0.auv.getX(i); g.V[(at.ride + k) * 2 + 1] = a0.auv.getY(i); });
  { const m = g.hang.length, B = g.hB = { i: new Uint16Array(m), c: new Uint16Array(m * 4), w: new Float32Array(m * 4), p: new Float32Array(m * 3), n: new Float32Array(m * 3), g: new Float32Array(m) }; g.hang.forEach((h, k) => { B.i[k] = h.i; B.g[k] = h.gain; for (let e = 0; e < 4; e++) { B.c[k * 4 + e] = h.w[e][0]; B.w[k * 4 + e] = h.w[e][1]; } B.p.set([h.x, h.y, h.z], k * 3); B.n.set([h.nx, h.ny, h.nz], k * 3); }); g.hang = null; }
  colours(g, p, info);
  /* the head's own front goes: every skin triangle well inside the patch */
  const loose = i => { const x = Math.abs(a0.position.getX(i) + o3[0]), y = a0.position.getY(i) + o3[1]; return a0.kind.getZ(i) > .9 && a0.position.getZ(i) + o3[2] > .09 && y > bot + .012 && y < .34 && x < Math.min(.166, edgeAt(y) * .95) - .003; }, core = t => { const m = k => Math.abs((a0.position.array[t[0] * 3 + k] + a0.position.array[t[1] * 3 + k] + a0.position.array[t[2] * 3 + k]) / 3 + o3[k]); return m(0) < .15 && m(1) > .04 && m(1) < .30; };
  const inside = (x, y, z) => z > .125 && y > bot + .018 + 1.6 * x * x && y < .322 && Math.abs(x) < Math.min(.166, edgeAt(y) * .95) - .012 - .020 * st(.16, .08, y); for (const G of [geo, far]) { if (!G || G.userData.cut) continue; const J = G.index.array, keep = [], ok = i => a0.kind.getZ(i) > .9 && inside(a0.position.getX(i) + o3[0], a0.position.getY(i) + o3[1], a0.position.getZ(i) + o3[2]); for (let f = 0; f < J.length; f += 3) { const t = [J[f], J[f + 1], J[f + 2]]; if (t.every(ok) || (p.ride && t.every(inBox)) || (G === far && t.every(loose) && core(t))) continue; keep.push(...t); } G.setIndex(new THREE.BufferAttribute(new J.constructor(keep), 1)); G.userData.cut = true; }
  rigs.set(geo, g); return g;
}
function colours(g, p, info) {
  const { T, K, V, F, at, X, Y, S0 } = g, paint = (i, c, ao, rough, skin = 0, hair = 0) => { i *= 4; for (let k = 0; k < 3; k++) T[i + k] = clamp(c[k] * 255, 0, 255); T[i + 3] = clamp(ao, 0, 1) * 255; K[i] = rough; K[i + 1] = 0; K[i + 2] = skin * 255; K[i + 3] = hair * 255; }, brow = hex(info.brow || '#2a2028'), iris = hex(p.iris), lash = mix([.085, .055, .05], brow, .2);
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    const i = VI(r, c), j = Math.abs(c - H), q = sample(F, X[i], Y[i]), k = [q[1], q[2], q[3]]; let col = k, rough = q[7] * 255, a = mixn(q[4] > .2 ? mixn(q[4], 1, .55) : 1, q[4], g.nb[i]); V[i * 2] = q[5]; V[i * 2 + 1] = q[6];
    if (r >= R.lowC && r <= R.upC) { const u = clamp(j / MO, 0, 1), rosy = p.f ? [.86, .56, .55] : [.86, .655, .62], lip = mix(k, mul(k, rosy), p.lipc), e = r - R.lowC, t = j > MO ? 0 : (1 - u ** 5) * [.62, 1, 1, 1, 1, 1, .97, .78][e]; col = mix(k, mul(lip, [[1, 1, 1], [1.05, 1.03, 1.03], [.90, .84, .83], [.60, .44, .44], [.55, .40, .40], [.84, .77, .76], [.93, .88, .88], [.98, .96, .96]][e]), t); if (j <= MO) rough = p.f ? 96 : 122; }
    if (g.eyes && j >= EI && j <= EO && r >= R.eLo && r <= R.crease) { const e = r - R.eLo; col = [mix(k, mul(k, [.95, .72, .68]), .7), mul(k, [.86, .58, .54]), mul(k, [.35, .25, .24]), mul(k, [.55, .43, .41]), mul(k, p.f ? [.88, .76, .74] : [.93, .87, .85]), mul(k, p.f ? [.82, .70, .68] : [.88, .80, .77])][e]; rough = e < 2 ? 100 : 138; }
    paint(i, col, a, rough, 1);
  }
  g.hN = new Float32Array(NR * NC * 3); for (let i = 0; i < NR * NC; i++) { const q = sample(F, X[i], Y[i]), l = Math.hypot(q[9], q[10], q[11]) || 1; g.hN.set([q[9] / l, q[10] / l, q[11] / l], i * 3); } g.skinA = new Float32Array(NR * NC); for (let i = 0; i < g.skinA.length; i++) g.skinA[i] = T[i * 4 + 3];
  for (const s of [0, 1]) {
    if (g.eyes) {
      for (let r = 0; r < 4; r++) for (let c = 0; c <= EN; c++) { const u = c / EN * 2 - 1, k = [.96, 1, .84, .46][r] * (1 - .30 * u ** 4); paint(at['white' + s] + r * (EN + 1) + c, mix([.93, .90, .865], [.84, .58, .53], Math.max(0, (-u - .70) * 3)), k, 58); }
      const b = at['iris' + s]; paint(b, [.02, .015, .015], .95, 34); for (let r = 0; r < 4; r++) for (let i = 0; i < 16; i++) { const dn = .5 - .5 * Math.sin(i / 16 * 6.28318); paint(b + 1 + r * 16 + i, [[.02, .015, .015], mix(iris, [.62, .36, .18], .32 + .42 * dn), mix(iris, [.60, .34, .17], .14 + .40 * dn), mul(iris, [.34, .32, .34])][r], .74 + .26 * dn, 34); } for (let i = 0; i < 9; i++) paint(at['spark' + s] + i, [1, .985, .96], 1, 30);
      for (let r = 0; r < 3; r++) for (let c = 0; c <= EN; c++) paint(at['lash' + s] + r * (EN + 1) + c, lash, .9, 170);
    }
    for (let c = 0; c < 10; c++) for (let r = 0; r < 4; r++) { const u = c / 9, q = sample(F, (s ? -1 : 1) * (.0255 + u * .0955), .30), k = [q[1], q[2], q[3]]; paint(at['brow' + s] + r * 10 + c, mix(mul(brow, r === 2 ? [1.15, 1.15, 1.15] : [1, 1, 1]), k, c === 0 ? .55 : c === 1 ? .10 : c === 9 ? .30 : r === 0 || r === 3 ? .16 : 0), 1, 190, c === 0 ? .5 : 0); }
  }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 17; c++) paint(at.cave + r * 17 + c, [[.40, .14, .14], [.25, .075, .075], [.18, .05, .05], [.30, .09, .09]][r], .55, 150);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 13; c++) { const u = c / 6 - 1; paint(at.teeth + r * 13 + c, [.90, .87, .81], (r ? .68 : 1) * (1 - .5 * u * u), 70); paint(at.teethL + r * 13 + c, [.86, .82, .76], (r ? .92 : .5) * (1 - .55 * u * u), 80); } for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) paint(at.tongue + r * 7 + c, [.66, .28, .27], [.75, .9, .45][r], 90);
}
/* mouth shapes for speech: open, wide, round, lips pressed, lower lip in */
const SOUNDS = [[.62, .20, 0, 0, 0], [.34, .72, 0, 0, 0], [.38, 0, .85, 0, 0], [.20, 0, 1, 0, 0], [.46, .45, 0, 0, 0], [.02, .05, 0, .55, 0], [.10, .30, 0, 0, -.35], [.26, .35, .10, 0, .2], [.52, 0, .45, 0, 0], [.18, .55, 0, 0, .3]], TK = ['jaw', 'wide', 'round', 'press', 'lol'];
export class Face {
  /* head: the head bone, info: from the pack, geos: the body in full and cheap (their front of the head is cut out), mat: this person's own material */
  constructor(head, info, geos, mat) {
    let top = head; while (top.parent) top = top.parent; let body = null; top.traverse(o => { if (o.isSkinnedMesh && !body) body = o; });
    const p = this.p = PEOPLE[body.name] || M, inv = body.skeleton.boneInverses[body.skeleton.bones.indexOf(head)], e = inv.elements, o3 = this.o = [e[12], e[13], e[14]], G = this.G = rig(body, geos?.[1], o3, p, info); this.eyes = G.eyes; this.mat = mat;
    this.rest = { ...D, top: p.top, low: 0, blush: 0, anger: 0 }; this.cur = { ...this.rest }; this.T = { ...this.rest }; this.next = 1 + Math.random() * 3; this.shut = 0; this.last = new Float32Array(KEYS.length + 3).fill(99); this.lx = this.ly = this.dx = this.dy = 0; this.dart = 1; this.micro = { t: 2, k: 'bo', v: 0 }; this.say = { t: 0, a: 0, s: [0, 0, 0, 0, 0], c: [0, 0, 0, 0, 0], tilt: 0, accent: 0 }; this.idle = 0; this.wait = 0; this.far = 0; this.builds = 0;
    const n = G.n, g = this.geo = new THREE.BufferGeometry(); this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.tint = G.T.slice(); this.E = new Float32Array(NR * NC * 4); const add = (k, a, s, norm, dyn) => { const b = new THREE.BufferAttribute(a, s, norm); if (dyn) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }; add('position', this.P, 3, false, 1); add('normal', this.N, 3, false, 1); add('tint', this.tint, 4, true, 1); add('kind', G.K, 4, true); add('auv', G.V, 2, false); g.setIndex(new THREE.BufferAttribute(G.index, 1)); g.setDrawRange(0, G.near);
    const at = G.at; for (let s = 0; s < 2; s++) { const sd = s ? -1 : 1; if (!G.eyes) continue; for (let i = 0; i < 9; i++) this.flat(at['spark' + s] + i, 0, 0, 1); for (let i = 0; i <= EN; i++) for (let r = 0; r < 3; r++) this.flat(at['lash' + s] + r * (EN + 1) + i, sd * .3, [-.5, .1, .8][r], .8); }
    for (let c = 0; c < 17; c++) for (let r = 0; r < 4; r++) this.flat(at.cave + r * 17 + c, 0, 0, 1); for (let c = 0; c < 13; c++) { const u = c / 6 - 1; for (let r = 0; r < 2; r++) { this.flat(at.teeth + r * 13 + c, u * .8, -.1, 1); this.flat(at.teethL + r * 13 + c, u * .8, .1, 1); } } for (let c = 0; c < 7; c++) for (let r = 0; r < 3; r++) this.flat(at.tongue + r * 7 + c, (c / 3 - 1) * .5, .6, .7);
    this.build(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-e[12], .17 - e[13], .16 - e[14]), .27);
    const m = this.mesh = new THREE.Mesh(g, mat); m.name = 'face'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.matrix.copy(inv); head.add(m); m.onBeforeRender = () => { this.idle = 0; };
  }
  flat(i, x, y, z) { const l = 1 / Math.hypot(x, y, z), N = this.N; i *= 3; N[i] = x * l; N[i + 1] = y * l; N[i + 2] = z * l; }
  set(i, x, y, z) { const P = this.P, t = this.o; i *= 3; P[i] = x - t[0]; P[i + 1] = y - t[1]; P[i + 2] = z - t[2]; }
  onBall(i, sd, a, y, off) { const G = this.G, N = this.N, dx = a - this.p.ex, dy = y - EY, q = Math.sqrt(Math.max(.03, 1 - (dx / G.A) ** 2 - (dy / G.B) ** 2)); this.set(i, sd * a, y, G.ball(a, y) + off); const nx = G.DP * dx / (G.A * G.A * q) - G.sl * .5, ny = G.DP * dy / (G.B * G.B * q), l = 1 / Math.sqrt(nx * nx + ny * ny + 1); i *= 3; N[i] = sd * nx * l; N[i + 1] = ny * l; N[i + 2] = l; }
  build(lx, ly) {
    const c = this.cur, p = this.p, G = this.G, at = G.at, E = this.E, P0 = G.P0, S0 = G.S0, sw = G.sw, T = this.tint, P = this.P, N = this.N, t = this.o, n0 = NR * NC; this.builds++; E.fill(0);
    for (const k of CH) {
      let v = c[k], L = v, Rr = v; if (k === 'sm') { L = v * (1 + c.sA); Rr = v * (1 - c.sA); } else if (k === 'bo') { L = v + Math.max(0, c.bA); Rr = v + Math.max(0, -c.bA) - .25 * Math.max(0, c.bA); } else if (k === 'upl') { L = v * (1 - c.uA); Rr = v * (1 + c.uA); } if (Math.abs(L) + Math.abs(Rr) < .004) continue;
      const { idx, val } = G.shapes[k], d = L - Rr; for (let i = 0, q = 0; i < idx.length; i++, q += 4) { const o = idx[i], w = d === 0 ? L : Rr + d * sw[o], e = o * 4; E[e] += val[q] * w; E[e + 1] += val[q + 1] * w; E[e + 2] += val[q + 2] * w; E[e + 3] += val[q + 3] * w; }
    }
    for (let i = 0, a = 0, e = 0; i < n0; i++, a += 3, e += 4) { P[a] = P0[a] + E[e]; P[a + 1] = P0[a + 1] + E[e + 1]; P[a + 2] = P0[a + 2] + E[e + 2]; const s = S0[i] - E[e + 3]; T[e + 3] = G.skinA[i] * (s < .2 ? .2 : s > 1 ? 1 : s); }
    /* eyes */
    if (G.eyes) for (let s = 0; s < 2; s++) {
      const sd = s ? -1 : 1, wb = at['white' + s], hb = at['lash' + s], op = clamp(c.open, 0, 1.35), W1 = EN + 1; let topMid = 0;
      for (let i = 0; i <= EN; i++) {
        const u = G.eyeU[EI + i], cc = H + sd * (EI + i), end = i === 0 || i === EN, ei = VI(R.eLo, cc) * 3, x = P0[ei] * sd, base = EY + p.tilt * u, lowOpen = base - p.h * .64 * loE(u) * (op > 1 ? 1 + (op - 1) * .5 : 1), full = base + p.h * upE(u) * (op > 1 ? op : 1), shut = clamp(Math.max(1 - Math.min(1, op), c.top + c.slant * u * .30 * (1 - .4 * Math.abs(u))), 0, 1), meet = lowOpen + (base - lowOpen) * .30, a = lowOpen + (base + .002 - lowOpen) * clamp(c.low * .52 + shut ** 3 * .25, 0, .85), b = Math.max(a + .0003, full + (Math.min(meet, base) - full) * shut); if (i === EN >> 1) topMid = b;
        const put = (r, y, z) => { const o = VI(r, cc) * 3; P[o] = sd * x + E[VI(r, cc) * 4] * .3; P[o + 1] = y; P[o + 2] = z; }; if (!end) { put(R.eLi, a, G.ball(x, a) + .0002); put(R.eUi, b, G.ball(x, b) + .0002); put(R.eLo, a - .0010, Math.max(G.ball(x, a) + .0036, P0[ei + 2] - .003)); put(R.eUo, b + .0010, G.ball(x, b) + .0046); }
        const cr = VI(R.crease, cc) * 3, md = VI(R.mid, cc) * 3; P[cr + 1] -= .0045 * shut * (end ? 0 : 1); P[cr + 2] += .0030 * shut * (end ? 0 : 1); if (!end) { const y = b + (P[cr + 1] - b) * .55; P[md + 1] = y; P[md + 2] = Math.max(G.ball(x, y) + .0046, P[cr + 2] - .002); const lb = VI(R.lidL, cc) * 3; P[lb + 1] = Math.min(P[lb + 1] + (a - lowOpen) * .6, a - .0028); P[lb + 2] = Math.max(P[lb + 2], G.ball(x, P[lb + 1]) + .004) + c.low * .0022 * (1 - u * u); }
        for (let r = 0; r < 4; r++) this.onBall(wb + r * W1 + i, sd, x, a - .003 + (b - a + .006) * [0, .40, .78, 1][r], 0);
        const ou = st(-1, 1, u), th = p.lash * (.50 + .80 * ou) * (1 - .5 * st(.85, 1, u)), fl = u > .75 ? p.f * .0065 * (u - .75) * 4 : 0, bz = G.ball(x, b); this.set(hb + i, sd * (x + fl), b - .0006 + fl * .3, bz + .0052); this.set(hb + W1 + i, sd * (x + fl * 1.1), b + th * .55 + fl * .45, bz + .0075 + p.f * .0016 * (1 - u * u)); this.set(hb + 2 * W1 + i, sd * (x + fl), b + th + fl * .5, bz + .0042);
      }
      /* iris on the ball; lids cover it by depth. Lids shade it */
      const RI = .0205 * (p.f ? 1.10 : 1) * (p.h > .0285 ? 1.05 : 1), ia = p.ex + sd * lx * .0140 - .0020, iy = EY + .0030 + ly * .0080, ib = at['iris' + s], dot = (i, a, y, ao) => { this.onBall(i, sd, a, y, .0007); T[i * 4 + 3] = 255 * ao * (.42 + .58 * st(0, .011, topMid - y)); }; dot(ib, ia, iy, .95); const pu = c.open > 1.1 ? .36 : .44; for (let r = 0; r < 4; r++) { const k = [pu, pu, .80, 1][r] * RI; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28318; dot(ib + 1 + r * 16 + i, ia + Math.cos(a) * k * sd, iy + Math.sin(a) * k, .74 + .26 * (.5 - .5 * Math.sin(a))); } }
      const sb = at['spark' + s], hx = ia + sd * .0068, hy = Math.min(iy + .0068, topMid - .0044), seen = topMid - iy > .004 ? 1 : 0; for (let i = 0; i < 9; i++) { const a = i / 8 * 6.28318, k = i ? .0030 * seen : 0; this.onBall(sb + i, sd, hx + Math.cos(a) * k * sd, hy + Math.sin(a) * k * 1.15, seen ? .0013 : -.004); }
    }
    /* mouth cavity, teeth, tongue */
    const lo = VI(R.lowI, H - MO), up = VI(R.upI, H - MO), my = p.my, cm = at.cave, lz = P0[VI(R.lowI, H) * 3 + 2], drop = .040 * c.jaw + .007 * c.lol; for (let i = 0; i < 17; i++) { const a = (lo + i) * 3, b = (up + i) * 3, u = i / 8 - 1, e = 1 - u * u, y0 = P[a + 1], y1 = P[b + 1], zz = Math.min(P[a + 2], P[b + 2]) - .030 * e ** .5; this.set(cm + i, P[a], y0 - .001, P[a + 2]); this.set(cm + 17 + i, P[a] * .92, y0 - .006 * e, zz); this.set(cm + 34 + i, P[b] * .92, y1 + .003 * e, zz); this.set(cm + 51 + i, P[b], y1 + .001, P[b + 2]); }
    const tw = p.mw * .90 * (1 + .16 * c.wide + .14 * c.sm - .22 * c.round), tz = lz - .0010, lm = VI(R.lowI, H) * 3, zl = Math.min(0, P[lm + 2] - lz), yl = Math.min(my - .0066 - drop * .55, P[lm + 1] + .0034 + .0035 * c.lol), yb = my - .0075 + .005 * Math.max(0, c.sm); for (let i = 0; i < 13; i++) { const u = i / 6 - 1, x = u * tw, z = tz - 3.6 * x * x - .0045; this.set(at.teeth + i, x, yb + .004 * u * u * c.sm + (Math.abs(i - 6) === 3 ? -.0008 : 0), z); this.set(at.teeth + 13 + i, x, yb + .020, z - .003); this.set(at.teethL + i, x * .90, yl - .013, z + zl - .011); this.set(at.teethL + 13 + i, x * .90, yl, z + zl - .003); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const u = i / 3 - 1; this.set(at.tongue + r * 7 + i, u * tw * .62, yl - .008 + [.000, .0080, .0125][r] * (1 - .6 * u * u) + .003 * c.wide, tz + zl - [.0095, .015, .030][r] - 1.5 * (u * tw * .6) ** 2); }
    const nb = G.nb, hN = G.hN; /* slopes from neighbours; edges of slits look to their own side */
    for (let r = 0, i = 0; r < NR; r++) for (let q = 0; q < NC; q++, i++) {
      const j = q < H ? H - q : q - H, sm = j < MO, se = G.eyes && j > EI && j < EO; let a = r ? i - NC : i, b = r < NR - 1 ? i + NC : i; if ((r === R.lowI && sm) || (r === R.eLi && se)) b = i; else if ((r === R.upI && sm) || (r === R.eUi && se)) a = i; const l = q ? i - 1 : i, m = q < NC - 1 ? i + 1 : i; a *= 3; b *= 3; const L = l * 3, Q3 = m * 3;
      const ux = P[Q3] - P[L], uy = P[Q3 + 1] - P[L + 1], uz = P[Q3 + 2] - P[L + 2], vx = P[b] - P[a], vy = P[b + 1] - P[a + 1], vz = P[b + 2] - P[a + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const d = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-20), o = i * 3, w = nb[i]; if (w) { const v = 1 - w; N[o] = nx * d * v + hN[o] * w; N[o + 1] = ny * d * v + hN[o + 1] * w; N[o + 2] = nz * d * v + hN[o + 2] * w; } else { N[o] = nx * d; N[o + 1] = ny * d; N[o + 2] = nz * d; }
    }
    for (let i = 0, a = 0; i < n0; i++, a += 3) { P[a] -= t[0]; P[a + 1] -= t[1]; P[a + 2] -= t[2]; }
    /* brows and loose things ride on the skin */
    const B = G.hB; for (let k = 0; k < B.i.length; k++) { let x = 0, y = 0, z = 0; for (let e = 0, q = k * 4; e < 4; e++, q++) { const w = B.w[q], f = B.c[q] * 4; x += E[f] * w; y += E[f + 1] * w; z += E[f + 2] * w; } const h = B.g[k], o = B.i[k] * 3, q = k * 3; P[o] = B.p[q] + x * h - t[0]; P[o + 1] = B.p[q + 1] + y * h - t[1]; P[o + 2] = B.p[q + 2] + z * 1.0 + (h > 1 ? .0008 : 0) - t[2]; if (this.builds < 2) { N[o] = B.n[q]; N[o + 1] = B.n[q + 1]; N[o + 2] = B.n[q + 2]; } }
    const A = this.geo.attributes; A.position.needsUpdate = A.normal.needsUpdate = A.tint.needsUpdate = true;
  }
  /* f: { mood, talk, mouth, blink, lookX, lookY, flush }. lod 0 near, 1 far (coarse triangles, few rebuilds) */
  update(dt, f, lod = 0) {
    const T = this.T, c = this.cur, re = this.rest, want = MOODS[f.mood] || MOODS.flat, S = this.say; dt = Math.min(dt, .1);
    if (lod !== this.far) { this.far = lod; this.geo.setDrawRange(lod ? this.G.near : 0, lod ? this.G.count : this.G.near); this.last[0] = 99; }
    for (const q of KEYS) { const v = q in want ? (q === 'top' ? Math.max(want[q], re[q] * (want.open > 1 ? 0 : 1)) : want[q]) : re[q], k = 1 - Math.exp(-dt * (PACE[q] || 9)); T[q] += (v - T[q]) * k; if (Math.abs(T[q] - v) < 2e-4) T[q] = v; c[q] = T[q]; }
    /* small signs of life: a brow, a corner of the mouth, the lids */
    const mi = this.micro; mi.t -= dt; if (mi.t < 0) { mi.t = 1.6 + Math.random() * 3.4; mi.k = ['bo', 'bi', 'sm', 'press', 'low', 'kn', 'sA', 'bA'][Math.random() * 8 | 0]; mi.on = .5 + Math.random() * .9; mi.amp = (.07 + Math.random() * .10) * (mi.k === 'kn' ? .7 : 1); } mi.on -= dt; mi.v += ((mi.on > 0 ? mi.amp : 0) - mi.v) * (1 - Math.exp(-dt * 7)); if (mi.v > .004) c[mi.k] += mi.v;
    /* speech */
    const t = clamp(f.talk || 0, 0, 1), m = f.mouth; S.a = t > S.a ? t : Math.max(t, S.a - dt * 3.2); if (m) { S.s[0] = clamp(m.open || 0, 0, 1); S.s[1] = clamp(m.wide || 0, 0, 1); S.s[2] = clamp(m.round || 0, 0, 1); S.s[3] = S.s[4] = 0; for (let i = 0; i < 5; i++) S.c[i] = S.s[i]; c.jaw = S.c[0]; c.wide = S.c[1]; c.round = S.c[2]; c.press = 0; c.lol = .3 * c.jaw; c.sm = Math.min(c.sm, .45); c.upl = Math.min(c.upl, .2) + .12 * c.wide; c.chin = 0; }
    else {
      if (S.a > .04) { S.t -= dt; if (S.t < 0) { S.t = .075 + Math.random() * .085; const q = SOUNDS[Math.random() * SOUNDS.length | 0], a = .55 + .45 * S.a + (Math.random() - .5) * .25; for (let i = 0; i < 5; i++) S.s[i] = q[i] * (i ? .8 + .2 * a : a); S.tilt = (Math.random() - .5) * .35; if (Math.random() < .10) S.accent = 1; } } else S.s.fill(0);
      const k = 1 - Math.exp(-dt * 21), on = Math.min(1, S.a * 5); for (let i = 0; i < 5; i++) { S.c[i] += (S.s[i] * on - S.c[i]) * k; if (Math.abs(S.c[i]) < .002) S.c[i] = 0; } if (on > .02 || S.c[0]) { const h = 1 - .55 * on; c.jaw = c.jaw * h + S.c[0] * (1 - .3 * c.jaw); c.wide = c.wide * h + S.c[1]; c.round = c.round * h + S.c[2]; c.press = c.press * (1 - on) + S.c[3]; c.lol += S.c[4]; c.sm *= 1 - .30 * on; c.frown *= 1 - .3 * on; c.sA += S.tilt * on * .5; c.upl += .15 * S.c[1]; }
    }
    S.accent = Math.max(0, S.accent - dt * 2.2); if (S.accent > .01) { const e = Math.sin(S.accent * Math.PI) * .38; c.bo += e; c.bi += e * .8; }
    /* blinking: every few seconds, sometimes twice; skin round the eye takes part */
    this.next -= dt; if (this.next < 0) { this.shut = 1; this.next = Math.random() < .18 ? .24 : 1.8 + Math.random() * 4; if (f.mood === 'sleepy') this.next *= .7; if (c.open > 1.1) this.next *= 1.6; } this.shut = Math.max(0, this.shut - dt / .19); const q = 1 - this.shut, auto = this.shut > 0 ? q < .38 ? st(0, .38, q) : 1 - st(.42, 1, q) : 0, bl = clamp(Math.max(f.blink || 0, auto), 0, 1); if (bl > .01) { c.open = Math.min(c.open, 1.3) * (1 - bl); c.low = Math.max(c.low, .25 * bl); c.cheek += .12 * bl; c.bo -= .10 * bl; c.bi -= .06 * bl; }
    /* eyes jump from point to point instead of gliding */
    this.dart -= dt; if (this.dart < 0) { this.dart = .5 + Math.random() * 1.9; const w = Math.random() < .3 ? 0 : 1; this.dx = (Math.random() - .5) * .30 * w; this.dy = (Math.random() - .5) * .18 * w; } const e = 1 - Math.exp(-dt * 26); this.lx += (clamp((f.lookX || 0) + this.dx + c.gx, -1, 1) - this.lx) * e; this.ly += (clamp((f.lookY || 0) + this.dy + c.gy, -1, 1) - this.ly) * e; c.top = clamp(c.top - .10 * Math.min(0, this.ly) * 1.6, 0, 1); /* the lid follows a look down */
    /* colour of the skin */
    const u = this.mat?.userData.flush?.value; if (u) { const h = f.flush, b = h ? clamp(h.blush || 0, 0, 1) : c.blush, a = h ? clamp(h.anger || 0, 0, 1) : c.anger, k = h ? 1 - Math.exp(-dt * 5) : 1; u.x += (b - u.x) * k; u.y += (a - u.y) * k; }
    /* out of sight or far away: no rebuild, or a few a second */
    this.idle++; this.wait -= dt; if (this.idle > 90 || (lod && this.wait > 0)) return; const L = this.last, step = lod ? .05 : .006; let ch = Math.abs(L[KEYS.length] - this.lx) > step * 1.5 || Math.abs(L[KEYS.length + 1] - this.ly) > step * 1.5; for (let i = 0; i < KEYS.length - 2 && !ch; i++) if (Math.abs(L[i] - c[KEYS[i]]) > step) ch = true; if (!ch) return; for (let i = 0; i < KEYS.length; i++) L[i] = c[KEYS[i]]; L[KEYS.length] = this.lx; L[KEYS.length + 1] = this.ly; this.wait = .16; this.build(this.lx, this.ly);
  }
  dispose() { this.geo.dispose(); }
}
