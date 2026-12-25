/* Where everything is: the test track people already know, plus the plaza and the cabin. Metres, y up. */
import { rng } from './noise.js'; import * as SITE from './sites-data.js';
const TAU = Math.PI * 2;
export const HX = 150, HZ = 88, RAD = 42, HALF = 4.6, DEEP = -3.4, GRASS = -.05;
export const YARD = [-62, -34, 40, 34], RAMP = { x0: 74, x1: 80.6, z0: -46, z1: -18 }, PARK = [62, -18, 116, 30], JUMP = { x0: -20, x1: -14, z0: -8, z1: 0, h: .95 };
export const PLAZA = [-20, 34, 18, 58.6], CABIN = [-9.3, 46, 7.3, 57.3], LINKS = [[-6, -88, 2, -34], [73, -88, 81.6, -46], [-154, -5, -62, 4]];
export const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
export const side = (x, z) => { const a = Math.abs(x) - HX + RAD, b = Math.abs(z) - HZ + RAD; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - RAD; };
export const paved = (x, z) => Math.abs(side(x, z)) < HALF || inR(YARD, x, z) || LINKS.some(l => inR(l, x, z)) || SITE.AREAS.some(l => inR(l, x, z));
export function ground(x, z, y) {
  if (x > RAMP.x0 && x < RAMP.x1 && z >= RAMP.z0 && z <= RAMP.z1) return DEEP * (z - RAMP.z0) / (RAMP.z1 - RAMP.z0);
  if (inR(PARK, x, z) && y < -1) return DEEP;
  if (x > JUMP.x0 && x < JUMP.x1 && z > JUMP.z0 && z < JUMP.z1) return JUMP.h * (z - JUMP.z0) / (JUMP.z1 - JUMP.z0);
  const own = SITE.height(x, z); if (own) return own; return paved(x, z) || inR(PLAZA, x, z) ? 0 : GRASS;
}
export const surface = (x, z, y) => y < -1 ? 'tile' : paved(x, z) || (x > RAMP.x0 && x < RAMP.x1 && z >= RAMP.z0 && z <= RAMP.z1) ? 'road' : inR(PLAZA, x, z) || SITE.PATHS.some(p => inR(p, x, z)) ? 'tile' : 'grass';
/* a finely cut outline keeps the road smooth; points come at even steps along the curve */
export function outline(off, n = 260) {
  const o = [], q = 1600; for (let i = 0; i <= q; i++) { const t = i / q * TAU, s = Math.sin(t), c = Math.cos(t); let lo = 0, hi = 300; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; side(s * m, c * m) < off ? lo = m : hi = m; } o.push([s * lo, c * lo]); }
  const L = [0]; for (let i = 1; i <= q; i++) L.push(L[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); const r = []; let j = 0; for (let i = 0; i <= n; i++) { const w = L[q] * i / n; while (j < q - 1 && L[j + 1] < w) j++; const t = (w - L[j]) / (L[j + 1] - L[j] || 1); r.push([o[j][0] + (o[j + 1][0] - o[j][0]) * t, o[j][1] + (o[j + 1][1] - o[j][1]) * t]); } r.len = L[q]; return r;
}
const loop = outline(0, 96).map(p => [p[0], 0, p[1]]);
export const roads = [{ name: 'Loop', width: HALF * 2, oneway: false, pts: loop }, { name: 'Yard road', width: 8, oneway: false, pts: [[-2, 0, -88], [-2, 0, -34]] }, { name: 'Ramp', width: 6.6, oneway: false, pts: [[77.3, 0, -88], [77.3, 0, -46], [77.3, DEEP, -18], [77.3, DEEP, 10]] }];
export const solids = [], parking = [];
const B = (x0, y0, z0, x1, y1, z1) => solids.push({ x0, y0, z0, x1, y1, z1 });
export const PARKWALLS = [[RAMP.x0 - .3, DEEP, RAMP.z0, RAMP.x0, .9, RAMP.z1], [RAMP.x1, DEEP, RAMP.z0, RAMP.x1 + .3, .9, RAMP.z1], [RAMP.x0 - .3, -.75, RAMP.z1 - .3, RAMP.x1 + .3, .9, RAMP.z1],
  [PARK[0] - .3, DEEP, PARK[1] - .3, RAMP.x0, -.1, PARK[1]], [RAMP.x1, DEEP, PARK[1] - .3, PARK[2] + .3, -.1, PARK[1]], [PARK[0] - .3, DEEP, PARK[3], PARK[2] + .3, -.1, PARK[3] + .3], [PARK[0] - .3, DEEP, PARK[1], PARK[0], -.1, PARK[3]], [PARK[2], DEEP, PARK[1], PARK[2] + .3, -.1, PARK[3]]];
for (const w of PARKWALLS) B(...w);
export const PILLARS = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = 69 + i * 10, z = -6 + j * 13; if (x > 74 && x < 81 && j < 1) continue; PILLARS.push([x, z]); B(x - .3, DEEP, z - .3, x + .3, -.6, z + .3); }
for (let i = 0; i < 11; i++) parking.push({ x: 85.3 + i * 2.6, y: DEEP, z: 27.2, yaw: Math.PI, kind: 'car' });
solids.push({ x: 12, z: 0, hx: 1.35, hz: 1.35, yaw: 0, y0: 0, y1: .5 }); { const { x0, x1, z1, h } = JUMP; solids.push({ x0, y0: 0, z0: z1 - .1, x1, y1: h - .02, z1 }); }
/* lamps: the long straight, masts at the yard's corners */
export const POSTS = []; for (let i = 0; i < 22; i++) { const x = -105 + i * 10, z = SITE.postZ(x, HZ + 7); POSTS.push([x, z]); B(x - .1, 0, z - .1, x + .1, 6, z + .1); }
for (let i = 0; i < 11; i++) { const x = -105 + i * 20, z = SITE.postZ(x, -HZ - 7); POSTS.push([x, z]); B(x - .1, 0, z - .1, x + .1, 6, z + .1); }
export const MASTS = [[-63.5, -35.5], [41.5, -35.5], [41.5, 32], [-63.5, 32], [-12, -35.5], [-40, 35.5], [30, 35.5], ...SITE.MASTS]; for (const [x, z] of MASTS) B(x - .16, 0, z - .16, x + .16, 8, z + .16);
/* trees: the same scatter as before, minus the plaza, plus a few flowering ones chosen by hand */
export const TREES = []; { const r = rng(5);
  for (let i = 0; i < 150; i++) { const x = (r() - .5) * 400, z = (r() - .5) * 290, d = side(x, z), k = .85 + r() * .65, c = r(); if (Math.abs(d) < 9 || inR([-68, -40, 46, 40], x, z) || inR([-26, 32, 24, 66], x, z) || inR([56, -92, 122, 36], x, z) || SITE.clear(x, z) || LINKS.some(l => inR([l[0] - 4, l[1], l[2] + 4, l[3] + 4], x, z)) || d > 34 || Math.abs(z - HZ - 7) < 3) continue; TREES.push([x, z, k, c > .86 ? 2 : c > .5 ? 1 : 0]); }
  TREES.push([-23.5, 38, 1.05, 2], [-23, 50, 1.3, 0], [21.5, 41, 1.15, 1], [22, 52, 1.1, 2], [-13.5, 61.5, 1.35, 1], [-3, 63, 1.2, 2], [5, 62, 1.45, 0], [13, 61.5, 1.2, 1], [-20, 62, 1.1, 0], [28, 60, 1.3, 0], [-31, 58, 1.2, 1], [-28, 44, 1.2, 1], [27, 45, 1.25, 0], [34, 52, 1.1, 2], [-38, 50, 1.3, 0]);
  for (const [x, z, k] of TREES) B(x - .2, -1, z - .2, x + .2, 3 * k, z + .2); }
export const EDGE = outline(24, 120); for (let i = 0; i < 120; i++) { const [ax, az] = EDGE[i], [bx, bz] = EDGE[i + 1]; solids.push({ ax, az, bx, bz, r: .15, y0: -1, y1: 3 }); }
solids.push(...SITE.solids);
/* the cabin's walls; furniture comes from the model file */
for (const w of [[-9.3, 0, 46, -9, 3.4, 57.3], [7, 0, 46, 7.3, 3.4, 57.3], [-9.3, 0, 57, 7.3, 3.4, 57.3]]) B(...w);
const PI = Math.PI, seat = (x, z, yaw, h, kind) => ({ x, y: 0, z, yaw, h, kind });
/* who is where: every one has a reason to be there */
export const spots = [
  { id: 'gamer', x: 4.62, y: 0, z: 51.74, yaw: 0, action: 'type', seat: seat(4.62, 51.74, 0, .44, 'chair') },
  { id: 'achiever', x: 2.9, y: 0, z: 54.28, yaw: PI, action: 'type', seat: seat(2.9, 54.28, PI, .44, 'chair') },
  { id: 'lazy', x: 4.72, y: 0, z: 54.42, yaw: PI - .5, action: 'sleep', seat: seat(4.72, 54.42, PI - .5, .44, 'recline') },
  { id: 'hr', x: .55, y: 0, z: 49.7, yaw: PI + .35, action: 'cross' },
  { id: 'fashionista', x: 6.3, y: 0, z: 48.2, yaw: -PI / 2, action: 'phone', seat: seat(6.3, 48.2, -PI / 2, .40, 'sofa') },
  { id: 'corporate', x: -3.35, y: 0, z: 48.2, yaw: PI - .5, action: 'call' },
  { id: 'traditional', x: -6.35, y: 0, z: 49.16, yaw: PI, action: null, seat: seat(-6.35, 49.16, PI, .44, 'chair') },
  { id: 'uncle', x: -5.35, y: 0, z: 55.5, yaw: PI + .5, action: 'drink' },
  { id: 'survivor', x: -2.2, y: 0, z: 54.6, yaw: PI, action: null, path: [[-2.2, 54.6], [-1.2, 51.6], [-1.5, 47.9], [-2.4, 51.4], [-3.9, 55.4], [-6.3, 55.75]] },
  { id: 'intern', x: 1.1, y: 0, z: 55.2, yaw: PI + .2, action: 'phone' },
  { id: 'bro', x: -4.75, y: 0, z: 39.5, yaw: PI - .55, action: 'cross' },
  { id: 'fresher', x: .75, y: 0, z: 44.3, yaw: PI - .35, action: null },
];
export const seats = [seat(2.9, 51.74, .12, .44, 'chair'), seat(-7.45, 47.14, 0, .44, 'chair'), seat(-6.35, 47.14, 0, .44, 'chair'), seat(-7.45, 49.16, PI, .44, 'chair'), seat(6.3, 47.5, -PI / 2, .40, 'sofa'), seat(6.3, 48.9, -PI / 2, .40, 'sofa'), seat(3.55, 47.45, .9, .38, 'stool'), seat(3.5, 48.95, 1.9, .38, 'stool'),
  ...[.75, 2.35, 3.9, 5.5].map(a => seat(-6.55 + Math.sin(a) * .95, 53.95 + Math.cos(a) * .95, a + PI, .38, 'stool')), seat(-7.5, 44.14, PI, .42, 'sofa'), seat(5.6, 44.14, PI, .42, 'sofa')];
export const spawn = { x: -1.15, y: 0, z: 37.6, yaw: 0 };
export const places = { cabin: { x: -1.2, y: 0, z: 50.2, yaw: 0 }, plaza: { ...spawn }, bikes: { x: -7.2, y: 0, z: 37.6, yaw: 0 }, track: { x: -2, y: 0, z: 26, yaw: PI }, parking: { x: 92, y: DEEP, z: 21, yaw: .5 }, ...SITE.places };
export const vehicles = [['swift', 5.1, 40.1, PI + .16, '#e0212c'], ['wagon', 8.0, 40.1, PI + .16, '#c9ced1'], ['brezza', 10.6, 40.1, PI + .16, '#1f6bff'], ['fortuner', 13.4, 40.0, PI + .16, '#f2f3f4'],
  ['pulsar', -6.2, 39.9, PI - .32, '#1b1d20'], ['r3', -7.4, 39.9, PI - .32, '#1747d1'], ['h2r', -8.6, 39.9, PI - .32, '#2a2d30'], ['electric', -9.8, 39.9, PI - .32, '#eceff1'], ['scooter', -11.0, 39.9, PI - .32, '#2458c9'],
  ['fortuner', 87.9, 27.2, PI, '#7a4a2c', DEEP], ['swift', 93.1, 27.2, PI, '#ff7a1a', DEEP], ['h2r', 97.6, 27.4, PI, '#5fcf2a', DEEP], ['scooter', 99.0, 27.4, PI, '#e8e8ea', DEEP], ...SITE.vehicles];
export const bays = [[5.1, 40.1, .16], [8.0, 40.1, .16], [12.6, 40.1, .16]];
