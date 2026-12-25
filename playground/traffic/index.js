/* Vehicles that drive round the loop by themselves, on the left as in India: the bus stops at its bays, everybody brakes for people and for you, and goes round what does not move.
   traffic = createTraffic({ Drive, world, honk }); traffic.update(dt, player's motion, npcs) once a frame */
import { outline } from '../src/world/data.js';
import { STOPS } from '../src/world/sites-data.js';
const LANE = 2.3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* one lane: off metres outside the middle of the track; back runs the outline the other way, so that every lane keeps left */
function lane(off, back) {
  const n = 720, P = outline(off, n).slice(0, n); if (back) P.reverse(); let L = 0; const S = [0]; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); S.push(L); } const step = L / n;
  const wrap = s => (s % L + L) % L, at = (s, o) => { s = wrap(s) / step; const i = Math.floor(s) % n, t = s - Math.floor(s), a = P[i], b = P[(i + 1) % n], c = P[(i + n - 1) % n], d = P[(i + 2) % n]; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; const ux = (b[0] - c[0]) * (1 - t) + (d[0] - a[0]) * t, uz = (b[1] - c[1]) * (1 - t) + (d[1] - a[1]) * t, l = Math.hypot(ux, uz) || 1; o.fx = ux / l; o.fz = uz / l; return o; };
  /* where on the lane a point is: s along it, d to its left */
  const find = (x, z, near) => { let b = -1, bd = 1e9; const c = Math.floor(wrap(near) / step); for (let k = -26; k <= 62; k++) { const i = (c + k + n) % n, p = P[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; b = i; } } const p = at(b * step, {}), dx = x - p.x, dz = z - p.z; return { s: b * step + dx * p.fx + dz * p.fz, d: dx * p.fz - dz * p.fx }; };
  return { L, wrap, at, find };
}
export function createTraffic({ Drive, world, honk }) {
  const outer = lane(LANE, true), inner = lane(-LANE, false), cars = [], A = {}, B = {};
  /* model, colour, lane, place 0..1, cruising speed in m/s */
  for (const [model, col, L, at, speed] of [['bus', '#4ca82f', outer, .10, 8.6], ['yellowbike_d', '#ffb400', outer, .33, 10.4], ['auto_d', '#0f8a4c', outer, .56, 8.2], ['erick_d', '#1f55e0', outer, .80, 6.2], ['purplebike_d', '#6a22c9', inner, .12, 10.8], ['autoblack_d', '#0f8a4c', inner, .45, 8.4], ['erick_d', '#c4202c', inner, .78, 6.0]]) {
    const v = Drive.add(model, 0, 0, 0, col); v.ai = true; const c = { v, lane: L, s: at * L.L, sp: speed, speed, d: 0, dTo: 0, wait: 0, hold: 0, horn: 0, tick: cars.length, gap: 1e9, lim: 1e9, pass: null, yaw: 0, stops: [] }; v.doors = model === 'bus' ? 0 : undefined; if (model === 'bus') for (const p of STOPS) { const q = Math.hypot(p.x, p.z), o = outer.at(0, {}); let best = 0, bd = 1e9; for (let s = 0; s < L.L; s += .5) { outer.at(s, o); const e = Math.hypot(o.x - p.x, o.z - (p.z + p.e * LANE)); if (e < bd) { bd = e; best = s; } } c.stops.push(best); } cars.push(c); set(c, 0);
  }
  const ahead = (c, s) => { const L = c.lane.L; let d = (s - c.s) % L; if (d < -L / 2) d += L; if (d > L / 2) d -= L; return d; };
  function set(c, dt) {
    const { v, lane } = c, q = v.spec, base = c.d; lane.at(c.s + q.front, A); lane.at(c.s - q.rear, B); const dF = c.dF ?? base, dR = c.dR ?? base; const ax = A.x + A.fz * dF, az = A.z - A.fx * dF, bx = B.x + B.fz * dR, bz = B.z - B.fx * dR, t = q.rear / (q.front + q.rear);
    v.x = bx + (ax - bx) * t; v.z = bz + (az - bz) * t; const yaw = Math.atan2(ax - bx, az - bz); let w = yaw - c.yaw; w -= Math.round(w / (2 * Math.PI)) * 2 * Math.PI; c.yaw = v.yaw = yaw; v.y = 0; v.vx = Math.sin(yaw) * c.sp; v.vz = Math.cos(yaw) * c.sp; v.vf = c.sp;
    if (dt > 0) { const turn = clamp(w / dt, -1, 1), k = 1 - Math.exp(-6 * dt); c.turn = (c.turn || 0) + (turn - (c.turn || 0)) * k; v.delta = c.sp > .5 ? clamp(-Math.atan((q.front + q.rear) * c.turn / Math.max(c.sp, 2)), -.5, .5) : v.delta * (1 - k); if (v.kind === 'bike') v.lean = clamp(-Math.atan(c.sp * c.turn / 9.81), -.5, .5); v.spinF += c.sp * dt / q.wheel; v.spinR += c.sp * dt / (q.wheelR || q.wheel); v.squat += (clamp(c.acc * .006, -.03, .02) - v.squat) * k; }
  }
  /* the nearest thing in the way, from bumper to bumper, and whether it stands still for good */
  function look(c, m, npcs) {
    const { v } = c, q = v.spec; let gap = 1e9, what = null, clearPass = true; const side = c.pass ? c.dTo : c.d;
    const see = (x, z, y, long, wide, o) => { if (Math.abs(y) > 1.6) return; const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 2600) return; const p = c.lane.find(x, z, c.s), d = ahead(c, p.s), g = d - q.long - long; if (d > 0 && Math.abs(p.d - side) < q.side + wide + .45 && g < gap) { gap = g; what = o; } if (p.d < -.5 && d > -8 && d < 46 && o !== c.block && Math.abs(p.d + 3.5) < 2.6) clearPass = false; };
    for (const o of Drive.vehicles) if (o !== v) { const a = o.yaw - v.yaw, C = Math.abs(Math.cos(a)), D = Math.abs(Math.sin(a)); see(o.x, o.z, o.y, C * o.spec.long + D * o.spec.side, C * o.spec.side + D * o.spec.long, o); }
    if (!Drive.active) see(m.x, m.z, m.y, .3, .35, m); for (const n of npcs) see(n.motion.x, n.motion.z, n.motion.y, .3, .3, n);
    c.gap = gap; c.what = what; c.free = clearPass;
  }
  /* two reeds, lower for the bus, fainter with distance */
  function hoot(v, ctx, vol, camera) {
    if (!ctx || ctx.state !== 'running' || vol < .01) return; const dx = v.x - camera.position.x, dz = v.z - camera.position.z, k = vol * .10 * Math.min(1, 9 / Math.hypot(dx, dz)); if (k < .004) return; const base = v.model === 'bus' ? 230 : v.kind === 'bike' ? 540 : 430, t = ctx.currentTime;
    for (const [at, long] of v.model === 'bus' ? [[0, .5]] : [[0, .12], [.2, .22]]) for (const f of [base, base * 1.26]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(k * .5, t + at + .015); g.gain.setValueAtTime(k * .5, t + at + long); g.gain.linearRampToValueAtTime(0, t + at + long + .04); o.connect(g).connect(ctx.destination); o.start(t + at); o.stop(t + at + long + .06); o.onended = () => g.disconnect(); }
  }
  return { cars, hoot, update(dt, m, npcs = []) {
    if (dt <= 0) return;
    for (const c of cars) {
      if (++c.tick % 3 === 0 || c.gap < 6) look(c, m, npcs); else c.gap -= c.sp * dt * .5; const { v } = c; let want = c.speed, pull = 0;
      /* the bus: into the bay, doors open, out again */
      for (const s of c.stops) { const d = ahead(c, s); if (d > -34 && d < 46) { pull = d > 0 ? 1 - smooth(12, 34, d) : 1 - smooth(-10, -30, d) * 1; if (d > -.4 && c.left !== s) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 1.1 * (d - .05)))); if (d < .35 && c.sp < .25) { c.sp = want = 0; c.hold += dt; v.doors = smooth(.5, 2, c.hold) * (1 - smooth(9, 10.5, c.hold)); if (c.hold > 11) { c.left = s; c.hold = 0; v.doors = 0; } } } } else if (c.left === s && d < -34) c.left = null; }
      /* never closer than 1.4 m; a thing that stands still for a while is driven round when the other side is free */
      const o = c.what, still = o && !o.ai && Math.hypot(o.vx || 0, o.vz || 0) + (o.speed || 0) < .3, room = still ? (o.spec ? 7 : 4) + (v.spec.long > 3 ? 3 : 0) : 1.4; /* far enough away to steer round it */
      const g = c.gap - room; if (g < 40) want = Math.min(want, g <= 0 ? 0 : Math.sqrt(2 * 2.6 * g));
      if (!c.hold && c.sp < .4 && c.gap < room + 1.5) { c.wait += dt; if (c.wait > 1.6 && c.wait > c.horn) { c.horn = c.wait + 3 + Math.random() * 3; honk?.(v); } if (c.wait > 4 && still && c.free && !c.pass) { c.pass = c.block = o; c.dTo = -3.5; c.wait = c.horn = 0; } } else if (c.sp > 1) c.wait = c.horn = 0;
      if (c.pass) { const x = c.pass.x ?? c.pass.motion?.x, z = c.pass.z ?? c.pass.motion?.z, p = c.lane.find(x, z, c.s), d = ahead(c, p.s), long = c.pass.spec?.long || .3; if (d < -(v.spec.long + long + 1.5) || Math.hypot(x - v.x, z - v.z) > 40) { c.pass = c.block = null; c.dTo = 0; } want = Math.min(want, 3.2); }
      const acc = clamp((want - c.sp) * 2.2, -5.5, c.stops.length ? 1.1 : 1.8); c.acc = acc; c.sp = Math.max(0, c.sp + acc * dt); v.brakeNow = acc < -.7 || c.sp < .05; const move = c.sp * dt; c.s = c.lane.wrap(c.s + move);
      const to = c.pass ? c.dTo : pull * 3.35; const e = 1 - Math.exp(-move * .24); c.dF = (c.dF ?? 0) + (to - (c.dF ?? 0)) * e; c.dR = (c.dR ?? 0) + (c.dF - (c.dR ?? 0)) * Math.min(1, move / (v.spec.front + v.spec.rear) * 1.6); c.d = (c.dF + c.dR) / 2; set(c, dt);
    }
  } };
}
