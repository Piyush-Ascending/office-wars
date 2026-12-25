/* Where the petrol pump, the lorry yard and the bus stops are. data.js joins this to the rest of the world. Metres. */
const PI = Math.PI, inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
export const PUMP = [48, 42, 108, 80.4], DRIVES = [[50, 80.3, 60, 83.6], [96, 80.3, 106, 83.6]], YARD2 = [81.4, -76, 114, -48], CANOPY = [64, 56, 92, 74];
/* bus stops: middle of the bay, which side of the track, the name on it */
export const STOPS = [{ x: 5, z: 88, e: 1, sign: 'stop' }, { x: 30, z: -88, e: -1, sign: 'stop2' }];
const strip = (s, half, a, b) => { const z = [s.z + s.e * a, s.z + s.e * b].sort((p, q) => p - q); return [s.x - half, z[0], s.x + half, z[1]]; };
export const BAYS = STOPS.map(s => strip(s, 22, 4.5, 7.6)), PATHS = STOPS.map(s => strip(s, 13, 7.6, 11.2));
export const AREAS = [PUMP, ...DRIVES, YARD2, ...BAYS];
/* speed breakers: across x (dir 0) or across z (dir 1) */
export const HUMPS = [[50, 82, 60, 0], [96, 82, 106, 0], [82.6, -64, 82.6, 1]].map(([x0, z, x1, d]) => d ? [82, -74, 83.2, -50, 1] : [x0, z - .6, x1, z + .6, 0]);
export function height(x, z) { for (const h of HUMPS) if (inR(h, x, z)) { const t = h[4] ? (x - h[0]) / (h[2] - h[0]) : (z - h[1]) / (h[3] - h[1]); return .075 * Math.sin(t * PI); } for (const p of PATHS) if (inR(p, x, z)) return .14; return 0; }
export const postZ = (x, z) => STOPS.some(s => s.e === Math.sign(z) && Math.abs(x - s.x) < 23) ? z + Math.sign(z) * 4.9 : z;
export const clear = (x, z) => [...AREAS, ...PATHS].some(a => inR([a[0] - 4, a[1] - 4, a[2] + 4, a[3] + 4], x, z));
export const SKIPKERB = [[49.6, 82, 60.4, 85], [95.6, 82, 106.4, 85]], MASTS = [[113, -74.5], [113, -49.5]];
export const ISLANDS = [61, 69].flatMap(z => [69.5, 78, 86.5].map(x => [x, z])), SHOP = [61, 43, 79, 50.5], SHED = [81, 43, 95, 50.5], PYLON = [63, 82];
export const CARTS = [{ kind: 'chaat', x: 15.2, z: 97.4, yaw: PI }, { kind: 'fruit', x: 16.4, z: 47.2, yaw: -PI / 2 }, { kind: 'fruit', x: 19.6, z: -97.4, yaw: 0 }];
export const DUMPS = [[109.6, -53], [109.6, -56.4]];
export const FENCES = [[84.5, -46.9, 0], [87, -46.9, 0], [89.5, -46.9, 0], [70.6, -50, PI / 2], [-8, -80, .5], [4, -80, -.5], [62.2, 78.6, 0], [94, 78.6, 0]], CONES = [[95.2, 60], [95.2, 57], [95.2, 54], [95.2, 51], [84, -78.2], [87, -78.2], [90, -78.2], [27.5, 90.6 + 4.9], [-17.2, 95.4]];
export const BLOCKS = [[97, -77], [100.2, -77], [103.4, -77], [106.6, -77], [109.8, -77]];
export const solids = [], B = (x0, y0, z0, x1, y1, z1) => solids.push({ x0, y0, z0, x1, y1, z1 });
for (const [x, z] of ISLANDS) { B(x - 2.6, 0, z - .65, x + 2.6, .18, z + .65); B(x - .5, 0, z - .32, x + .5, 1.95, z + .32); B(x + 1.45, 0, z - .28, x + 2.05, 6, z + .28); }
B(...[SHOP[0], 0, SHOP[1], SHOP[2], 4.2, SHOP[3]]); B(...[SHED[0], 0, SHED[1], SHED[2], 4, SHED[3]]); B(48, 0, 41.8, 108, 1.4, 42.1); B(47.8, 0, 41.8, 48.1, 1.4, 74); B(107.9, 0, 41.8, 108.2, 1.4, 74); B(PYLON[0] - .3, 0, PYLON[1] - 1.05, PYLON[0] + .3, 7, PYLON[1] + 1.05);
for (const s of STOPS) { const z = s.z + s.e * 10.4; B(s.x - 3.1, 0, z - .08, s.x + 3.1, 2.7, z + .08); B(s.x - 1.7, 0, z - .1 - (s.e > 0 ? .5 : 0), s.x + 1.2, .58, z + .1 + (s.e > 0 ? 0 : .5)); B(s.x + 7.9, 0, s.z + s.e * 8.1 - .05, s.x + 8, 3, s.z + s.e * 8.1 + .05); }
for (const c of CARTS) solids.push({ x: c.x, z: c.z, hx: 1.0, hz: .5, yaw: c.yaw, y0: 0, y1: 1.1 }); for (const [x, z] of DUMPS) B(x - .8, 0, z - 1.3, x + .8, 1.45, z + 1.3); for (const [x, z, a] of FENCES) solids.push({ x, z, hx: 1.0, hz: .08, yaw: a, y0: 0, y1: 1.1 }); for (const [x, z] of BLOCKS) B(x - 1.5, 0, z - .28, x + 1.5, .85, z + .28);
/* the bar over the basement ramp: lorries do not fit */
B(73.4, 0, -47.4, 73.6, 3, -47.2); B(81.0, 0, -47.4, 81.2, 3, -47.2); B(73.4, 2.4, -47.4, 81.2, 2.62, -47.2);
export const places = { pump: { x: 57, y: 0, z: 75, yaw: 2.25 }, 'bus stop': { x: 9.5, y: .14, z: 96.6, yaw: -2.6 }, trucks: { x: 86, y: 0, z: -58, yaw: 1.75 } };
/* standing there to be driven. model, x, z, yaw, colour */
export const vehicles = [['yellowbike', -12.3, 39.9, PI - .32, '#ffb400'], ['purplebike', -13.5, 39.9, PI - .32, '#6a22c9'], ['auto', -15.4, 40.1, PI - .1, '#0f8a4c'], ['erick', -17.6, 40.1, PI - .1, '#1f55e0'],
  ['autoblack', 77.6, 72.0, PI / 2, '#0f8a4c'], ['fueltruck', 100.6, 56, 0, '#f2f3f4'], ['goods', 98, -71.5, -PI / 2, '#eef0f2'], ['garbage', 98, -66.5, -PI / 2, '#eef0f2'], ['water', 98, -61.5, -PI / 2, '#eef0f2']];
