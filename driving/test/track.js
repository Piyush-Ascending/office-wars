'use strict';
/* A made-up test track in the same format as the real area: a loop road, an open yard for drifting,
   a small jump, and a ramp down to underground parking. Metres, y up. */
const Track = (() => {
  const HX = 150, HZ = 88, RAD = 42, HALF = 4.6, DEEP = -3.4, GRASS = -.05;
  const YARD = [-62, -34, 40, 34], RAMP = { x0: 74, x1: 80.6, z0: -46, z1: -18 }, PARK = [62, -18, 116, 30];     /* x0, z0, x1, z1 */
  const JUMP = { x0: -20, x1: -14, z0: -8, z1: 0, h: .95 }, inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
  const side = (x, z) => { const a = Math.abs(x) - HX + RAD, b = Math.abs(z) - HZ + RAD; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - RAD; };
  const LINKS = [[-6, -88, 2, -34], [73, -88, 81.6, -46], [-154, -5, -62, 4]];                                       /* side roads */
  const paved = (x, z) => Math.abs(side(x, z)) < HALF || inR(YARD, x, z) || LINKS.some(l => inR(l, x, z));
  function ground(x, z, y) {
    if (x > RAMP.x0 && x < RAMP.x1 && z >= RAMP.z0 && z <= RAMP.z1) return DEEP * (z - RAMP.z0) / (RAMP.z1 - RAMP.z0);
    if (inR(PARK, x, z) && y < -1) return DEEP;
    if (x > JUMP.x0 && x < JUMP.x1 && z > JUMP.z0 && z < JUMP.z1) return JUMP.h * (z - JUMP.z0) / (JUMP.z1 - JUMP.z0);
    return paved(x, z) ? 0 : GRASS;
  }
  const surface = (x, z, y) => y < -1 ? 'tile' : paved(x, z) || (x > RAMP.x0 && x < RAMP.x1 && z >= RAMP.z0 && z <= RAMP.z1) ? 'road' : 'grass';
  const solids = [], parking = [], loop = [];
  for (let i = 0; i <= 96; i++) { const t = i / 96 * TAU; let lo = 0, hi = 260; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; side(Math.sin(t) * m, Math.cos(t) * m) < 0 ? lo = m : hi = m; } loop.push([Math.sin(t) * lo, 0, Math.cos(t) * lo]); }
  const roads = [{ name: 'Loop', width: HALF * 2, oneway: false, pts: loop }, { name: 'Yard road', width: 8, oneway: false, pts: [[-2, 0, -88], [-2, 0, -34]] }, { name: 'Ramp', width: 6.6, oneway: false, pts: [[77.3, 0, -88], [77.3, 0, -46], [77.3, DEEP, -18], [77.3, DEEP, 10]] }];

  /* a finely cut outline keeps the road smooth */
  function outline(off, n = 220) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n * TAU, s = Math.sin(t), c = Math.cos(t); let lo = 0, hi = 300; for (let k = 0; k < 34; k++) { const m = (lo + hi) / 2; side(s * m, c * m) < off ? lo = m : hi = m; } o.push([s * lo, c * lo]); } return o; }
  function build() {
    const g = new Geo(), far = new Geo(), rnd = mulberry(5), flat = (r, y, col) => g.quad([r[0], y, r[3]], [r[2], y, r[3]], [r[2], y, r[1]], [r[0], y, r[1]], col), B = (x0, y0, z0, x1, y1, z1, col, solid = true) => { g.box(x0, y0, z0, x1, y1, z1, col); if (solid) solids.push({ x0, y0, z0, x1, y1, z1 }); };
    const R0 = RAMP, big = 420; flat([-big, -big, R0.x0, big], GRASS, '#7f9a5b'); flat([R0.x1, -big, big, big], GRASS, '#7f9a5b'); flat([R0.x0, -big, R0.x1, R0.z0], GRASS, '#7f9a5b'); flat([R0.x0, R0.z1, R0.x1, big], GRASS, '#7f9a5b');
    const band = (a, b, y, col, dash) => { const p = outline(a), q = outline(b); for (let i = 0; i < p.length - 1; i++) if (!dash || i % 4 < 2) g.quad([p[i][0], y, p[i][1]], [q[i][0], y, q[i][1]], [q[i + 1][0], y, q[i + 1][1]], [p[i + 1][0], y, p[i + 1][1]], col); };
    band(-HALF, HALF, 0, '#6b6f72'); band(-.07, .07, .02, '#f0efe8', true); band(-HALF + .2, -HALF + .34, .02, '#f0efe8'); band(HALF - .34, HALF - .2, .02, '#f0efe8');
    for (const l of LINKS) flat(l, .004, '#6b6f72'); flat(YARD, .004, '#73777a');
    /* yard: a ring to drift round, bay lines and cones */
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + .55) / 48 * TAU, P = (t, r) => [12 + Math.sin(t) * r, .02, Math.cos(t) * r]; g.quad(P(a, 13), P(a, 13.2), P(b, 13.2), P(b, 13), '#f0efe8'); }
    for (let i = 0; i < 9; i++) flat([-60, -30 + i * 2.6, -54.6, -29.88 + i * 2.6], .02, '#f0efe8');
    g.cyl(12, 0, 0, 1.6, 1.4, .5, '#e4002b', 0, 20); solids.push({ x: 12, z: 0, hx: 1.35, hz: 1.35, yaw: 0, y0: 0, y1: .5 });
    for (const [x, z] of [[-44, 18], [-34, 22], [-24, 18], [-14, 22], [-4, 18]]) { g.cyl(x, 0, z, .17, .03, .55, '#e8641b', 0, 10); g.cyl(x, .22, z, .125, .10, .1, '#f4f2ea', 0, 10); }
    /* the little jump */
    { const { x0, x1, z0, z1, h } = JUMP; g.quad([x0, 0, z0], [x0, h, z1], [x1, h, z1], [x1, 0, z0], '#c9a54a'); g.quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], '#5a5f63'); for (const s of [0, 1]) { const x = s ? x1 : x0, p = [[x, 0, z0], [x, h, z1], [x, 0, z1]], i = (s ? [0, 1, 2] : [0, 2, 1]).map(j => g.vert(...p[j], s ? 1 : -1, 0, 0, rgb('#5a5f63'), 0)); g.i.push(...i); } solids.push({ x0, y0: 0, z0: z1 - .1, x1, y1: h - .02, z1 }); }
    /* ramp and parking */
    g.quad([R0.x0, 0, R0.z0], [R0.x0, DEEP, R0.z1], [R0.x1, DEEP, R0.z1], [R0.x1, 0, R0.z0], '#85898b'); const [px0, pz0, px1, pz1] = PARK, wall = '#c9c6bb';
    B(R0.x0 - .3, DEEP, R0.z0, R0.x0, .9, R0.z1, wall); B(R0.x1, DEEP, R0.z0, R0.x1 + .3, .9, R0.z1, wall); B(R0.x0 - .3, -.75, R0.z1 - .3, R0.x1 + .3, .9, R0.z1, '#e4b81f'); flat(PARK, DEEP, '#a5a7a5');
    g.quad([px0, -.6, pz0], [px1, -.6, pz0], [px1, -.6, pz1], [px0, -.6, pz1], '#dcdad2'); B(px0 - .3, DEEP, pz0 - .3, R0.x0, -.1, pz0, wall); B(R0.x1, DEEP, pz0 - .3, px1 + .3, -.1, pz0, wall); B(px0 - .3, DEEP, pz1, px1 + .3, -.1, pz1 + .3, wall); B(px0 - .3, DEEP, pz0, px0, -.1, pz1, wall); B(px1, DEEP, pz0, px1 + .3, -.1, pz1, wall);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = 69 + i * 10, z = -6 + j * 13; if (x > 74 && x < 81 && j < 1) continue; B(x - .3, DEEP, z - .3, x + .3, -.6, z + .3, '#d8d5ca'); g.box(x - .31, DEEP + .5, z - .31, x + .31, DEEP + .9, z + .31, '#e4b81f'); }
    for (let i = 0; i <= 14; i++) flat([84 + i * 2.6 - 0, 24.6 - 0, 84.12 + i * 2.6, 29.8], DEEP + .02, '#f0efe8'); for (let i = 0; i < 11; i++) parking.push({ x: 85.3 + i * 2.6, y: DEEP, z: 27.2, yaw: Math.PI, kind: 'car' });
    const lights = new Geo(); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) lights.box(66 + i * 10, -.66, -12 + j * 12, 67.8 + i * 10, -.61, -11.8 + j * 12, '#ffffff');
    /* footpath with a kerb along one straight, lamps, trees and blocks around the track */
    for (let i = 0; i < 22; i++) { const x = -105 + i * 10, z = HZ + 7; g.cyl(x, 0, z, .07, .05, 6, '#5a6772', 0, 8); g.box(x - .08, 5.9, z - 1.6, x + .08, 6.0, z, '#5a6772'); solids.push({ x0: x - .1, y0: 0, z0: z - .1, x1: x + .1, y1: 6, z1: z + .1 }); }
    const tree = (x, z, k) => { g.cyl(x, GRASS, z, .16 * k, .11 * k, 2.2 * k, '#6e5238', 0, 7); for (const [dx, y, dz, r] of [[0, 3.1, 0, 1.5], [.8, 2.6, .4, 1], [-.7, 2.7, -.5, 1.05]]) { const q = [1, 1, 1]; const c = ['#4f7a3a', '#5c8a42', '#47702f'][Math.floor(rnd() * 3)]; g.rbox(x + dx * k, y * k, z + dz * k, r * 1.7 * k * q[0], r * 1.5 * k, r * 1.7 * k, r * .7 * k, c); } solids.push({ x0: x - .2, y0: -1, z0: z - .2, x1: x + .2, y1: 3, z1: z + .2 }); };
    for (let i = 0; i < 90; i++) { const x = (rnd() - .5) * 400, z = (rnd() - .5) * 280, d = side(x, z); if (Math.abs(d) < 9 || inR([YARD[0] - 5, YARD[1] - 5, YARD[2] + 5, YARD[3] + 5], x, z) || inR([56, -92, 122, 36], x, z) || LINKS.some(l => inR([l[0] - 4, l[1], l[2] + 4, l[3] + 4], x, z)) || d > 34) continue; tree(x, z, .8 + rnd() * .6); }
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, p = outline(52 + rnd() * 26, 40)[i], w = 9 + rnd() * 9, h = 12 + rnd() * 42; far.box(p[0] - w, 0, p[1] - w, p[0] + w, h, p[1] + w, ['#cfd6da', '#d9d3c6', '#b8c4cc', '#c7b9a8'][i % 4]); void a; }
    /* the edge: a red and white barrier all round */
    const e = outline(24, 120); for (let i = 0; i < 120; i++) { const [ax, az] = e[i], [bx, bz] = e[i + 1], l = Math.hypot(bx - ax, bz - az); solids.push({ ax, az, bx, bz, r: .15, y0: -1, y1: 3 }); g.xf = mMul(mTrans((ax + bx) / 2, 0, (az + bz) / 2), mRotY(Math.atan2(bx - ax, bz - az))); g.box(-.12, .0, -l / 2, .12, .8, l / 2, i % 2 ? '#e4002b' : '#f4f2ea'); g.xf = null; }
    R.addStatic(g); R.addStatic(far, { mode: 2, cast: false }); R.addStatic(lights, { glow: 1, cast: false });
    const c = document.createElement('canvas'); c.width = c.height = 4; R.setSigns(c, []); const q = new Geo(); q.quad([0, -90, 0], [1, -90, 0], [1, -90, -1], [0, -90, -1], '#ffffff'); R.setGlass(q); R.setOcclusion([]);
  }
  return { ground, surface, solids, roads, parking, build };
})();
