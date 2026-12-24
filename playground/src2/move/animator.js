/* The living body: walks, runs, turns, sits, gestures and settles. Feet are planned in the world: a planted foot stays exactly where it landed,
   a moving foot travels to where the body will need it. Everything above follows from the feet, the speed and the pose of the moment. */
import { Vector3, Quaternion } from 'three';
import { Body, HIPS, HROT, SPINE, CHEST, HEAD, ARM0, FOOT0, FOOT, SIZE } from './body.js';
import { ARM, ARMS } from './arms.js';
import { ACTIONS, SHOTS, arm, spine } from './actions.js';
import { Extras } from './extras.js';
import { personaOf } from './persona.js';
import { offBike } from './rider.js';
import { FORM, DY, EYE } from '../chars/rig.js';
import { Spring, TAU, clamp, lerp, smooth, ease, fract, wrap, damp, curve, wander, euler, bump } from './math.js';

let floorOf = null;
/* the ground under a point; set by createPlayer or createNpc, flat when nobody did */
export const setFloor = f => { floorOf = f; };
const UP = new Vector3(0, 1, 0), v0 = new Vector3(), v1 = new Vector3(), qw = new Quaternion(), qh = new Quaternion(), wp = new Vector3(), NAMES = { mug: ['mug', 'cup', 'coffee'], phone: ['phone'], tablet: ['tablet', 'folder', 'clutch', 'pad'] };
/* speed on a 1.58 m body -> steps per second / 2, share of the cycle on the ground, height of the moving foot */
const CADENCE = [0, .85, .5, 1.02, .9, 1.32, 1.6, 1.62, 2.4, 1.92, 4.4, 2.55], GROUND = [0, .68, .9, .62, 1.5, .5, 2.4, .37, 4.4, .27], CLEAR = [0, .028, .9, .036, 1.6, .06, 2.4, .075, 4.4, .115];
/* K: how much longer the legs are than the ones the numbers were found on */
const K = FORM.leg, LEG = .3965 * K, ANKLE = .075, BALL = .097 * FORM.foot, HEEL = .055 * FORM.foot, REST = .5 + DY;

export class Animator {
  constructor(char, look = {}) {
    this.char = char; this.per = { ...personaOf(char.id), ...look }; this.body = new Body(char); this.extras = new Extras(char, this.body); this.scale = char.object.scale.y || 1; this.t = Math.random() * 60; this.seed = Math.random() * 9;
    const info = char.info || {}, size = char.size || info.size || info; if (char.signature) this.per.hold = char.signature; this.shape = { belly: size.belly ?? this.per.belly, waist: size.waist ?? size.torso ?? this.per.waist }; this.body.wide = this.shape.waist; this.body.deep = Math.max(.14, this.shape.belly - .03);
    this.T = new Float64Array(SIZE); this.last = new Float64Array(SIZE); this.off = new Float64Array(SIZE); this.vel = new Float64Array(SIZE); this.O = new Float64Array(SIZE); this.rate = new Float64Array(SIZE).fill(9);
    this.feet = [1, -1].map((s, i) => ({ s, i, x: 0, y: 0, z: 0, yaw: 0, tilt: 0, swing: false, u: 0, p0: 0, dur: .3, fx: 0, fy: 0, fz: 0, fyaw: 0, tx: 0, ty: 0, tz: 0, tyaw: 0, up: 0, up0: 0, pitch: 0, pitch0: 0, land: 0, since: 0, toe: 0, ax: 0, ay: 0, az: 0, ayaw: 0 }));
    this.vis = { x: 0, y: 0, z: 0, yaw: 0 }; this.root = [new Spring(9), new Spring(16), new Spring(9), new Spring(9)];
    this.lean = new Spring(7, .62); this.side = new Spring(8, .7); this.bank = new Spring(8, .8); this.sq = new Spring(13, .62); this.shift = new Spring(5, .85); this.drop = new Spring(12); this.gait = new Spring(9); this.speed = new Spring(16); this.gx = new Spring(20); this.gz = new Spring(20); this.arms = new Spring(7);
    this.ly = new Spring(8, .92); this.lp = new Spring(8, .92); this.ex = new Spring(20); this.ey = new Spring(20); this.lw = new Spring(6); this.turnS = new Spring(10); this.chat = new Spring(5);
    this.phase = 0; this.stag = .012; this.duty = .62; this.at = 0; this.lead = 0; this.sink = 0; this.mode = 'stand'; this.vx = this.vz = this.lvx = this.lvz = 0; this.first = true; this.shot = null; this.idle = null; this.idleT = 0; this.act = null; this.sit = { on: false, k: 0, u: 0, seat: null, wait: 0, x: 0, y: 0, z: 0, yaw: 0 };
    this.beatsL = this.beat(); this.beatsR = this.beat(); this.eyes = this.eyesX = 0; this.sway = 1; this.step = 0; this.hop = 0; this.tip = 0; this.cross = 0; this.face = null; this.desk = .75; this.air = 0; this.airT = 0; this.glT = 1 + Math.random() * 3; this.gy = this.gp = 0; this.wasFree = 0; this.lod = 0; this.onStep = null; this.measure = null;
    /* things in the hands */
    this.held = {}; for (const kind in NAMES) for (const n of NAMES[kind]) { const o = char.props?.[n]; if (!o || this.held[kind]) continue; let q = o, i = 0; while (q && q !== char.object) { if (q === char.bones.handL) break; if (q === char.bones.handR) { i = 1; break; } q = q.parent; } this.held[kind] = { o, i }; }
    this.main = this.per.hold ? this.held[this.per.hold]?.i ?? 0 : 0; this.carry = this.main;
  }
  beat() { return { t: 0, d: 1, a: [.24, .7, .2, 0], b: [.24, .7, .2, 0], c: [.24, .7, .2, 0] }; }

  /* ---------- helpers the poses use ---------- */
  holding(i) { const k = this.show; return !!k && this.held[k] ? this.held[k].i === i : !!k && this.carry === i; }
  free(i) { return !this.holding(i); }
  spare() { return this.shot ? this.shot.i : this.holding(1) ? 0 : 1; }
  /* small talking gestures: every beat the hand opens somewhere new */
  gesture(i, w) {
    if (!this.free(i)) { if (!this.seated || this.show) arm(this, this.show === 'mug' ? 'mug' : this.show === 'phone' ? 'phone' : 'tuck', i); return true; }
    const b = i ? this.beatsR : this.beatsL, s = i ? -1 : 1, o = ARM0 + i * ARM, T = this.T; b.t += this.dt; if (b.t > b.d) { b.t = 0; b.d = .55 + Math.random() * 1.1; const quiet = Math.random() < .3; for (let k = 0; k < 4; k++) { b.a[k] = b.c[k]; } b.b[0] = quiet ? .15 : .16 + Math.random() * .14; b.b[1] = quiet ? .69 : .74 + Math.random() * .16 * w; b.b[2] = quiet ? this.shape.belly + .06 : .22 + Math.random() * .09; b.b[3] = quiet ? 0 : Math.random(); }
    const k = ease(b.t / .42); for (let j = 0; j < 4; j++) b.c[j] = lerp(b.a[j], b.b[j], k); const c = b.c, open = c[3];
    T[o] = c[0] * s; T[o + 1] = c[1]; T[o + 2] = Math.max(c[2], this.shape.belly + .04); T[o + 3] = .7 * s; T[o + 4] = -.7; T[o + 5] = -.35; T[o + 6] = lerp(-.5, .1, open) * s; T[o + 7] = .15 + .3 * open; T[o + 8] = .85; T[o + 9] = lerp(-.3, -.5, open) * s; T[o + 10] = lerp(-.7, .75, open); T[o + 11] = .1; T[o + 12] = .75; T[o + 13] = .004; T[o + 14] = .006; T[o + 15] = T[o + 16] = 0; return true;
  }

  play(name) { const S = SHOTS[name]; if (!S) return false; if (this.sit.on && name === 'cheer' && this.sit.seat?.kind === 'recline') name = 'laugh'; const i = this.holding(1) || (!this.holding(0) && this.idle?.[1] === 'hang' && this.idle?.[2] !== 'hang') ? 0 : 1; this.shot = { name, u: 0, d: S[0], f: S[1], i }; this.cut(11, 0, FOOT0); return true; }
  get busy() { return !!this.shot; }
  /* from here on the pose jumps to something else: keep the difference and let it die away */
  cut(w = 9, from = 0, to = SIZE) { this.cuts = this.cuts || []; this.cuts.push(w, from, to); }
  snap() { this.first = true; }

  /* ---------- each frame ---------- */
  update(dt, m, lod = m.lod || 0) {
    dt = clamp(dt, 1e-4, .1); this.dt = dt; this.t += dt; const t = this.t, per = this.per, sc = this.scale = this.char.object.scale.y || 1; this.lod = lod; this.end = m; this.seat(dt, m);
    /* how the body really moves, measured, so walls and pushes count */
    const V = this.vis; let mx = V.x - this.px, mz = V.z - this.pz, dy = V.y - this.py, dyaw = wrap(V.yaw - this.pyaw); const jump = this.first || Math.hypot(mx, mz) > .35 + 9 * dt || Math.abs(dy) > 1.2 + 25 * dt;
    if (jump) { mx = mz = dy = dyaw = 0; this.settle(m); }
    this.px = V.x; this.pz = V.z; this.py = V.y; this.pyaw = V.yaw; const blend = 1 - Math.exp(-dt * 30); this.vx = lerp(this.vx, mx / dt, blend); this.vz = lerp(this.vz, mz / dt, blend); const gx = this.gx.to(this.vx, dt), gz = this.gz.to(this.vz, dt), spd = this.speed.x = Math.hypot(gx, gz) / sc, turn = this.turnS.to(clamp(dyaw / dt, -9, 9), dt);
    const sy = Math.sin(V.yaw), cy = Math.cos(V.yaw); this.sy = sy; this.cy = cy; const fwd = (this.vx * sy + this.vz * cy) / sc, lat = (this.vx * cy - this.vz * sy) / sc;
    this.lvx = damp(this.lvx, fwd, 5.5, dt); this.lvz = damp(this.lvz, lat, 5.5, dt);
    if (!m.air && !jump && Math.abs(dy) > .025 + Math.hypot(mx, mz) * .5) this.lowY = (this.lowY || 0) - dy; this.lowY = damp(this.lowY || 0, 0, 13, dt); if (m.air) this.lowY = 0;
    /* in the air and back */
    if (m.air) { if (!this.air) { this.air = 1; this.airT = 0; this.cut(16, FOOT0, SIZE); this.cut(10, ARM0, FOOT0); } this.airT += dt; this.vy = dy / dt; } else if (this.air) { this.air = 0; const hit = clamp(-(this.vy || 0), 0, 9); this.sq.v -= .2 + hit * .24; for (const f of this.feet) this.plant(f, true); this.cut(18, FOOT0, SIZE); this.cut(8, ARM0, FOOT0); }
    this.walk(dt, spd, turn, m); this.pose(dt, m, spd, turn, fwd, lat); this.ease(dt); this.solve(dt, m, spd, turn); if (lod < 2) { if (this.stillX) { this.stillX = false; this.extras.reset(); } this.extras.update(dt, qw, wp, sc); } else if (!this.stillX) { this.stillX = true; this.extras.still(); }
    this.first = false; this.char.updateFace?.(dt);
  }
  /* everything at rest where it stands: after a teleport or at birth */
  settle(m) {
    const V = this.vis; this.vx = this.vz = this.lvx = this.lvz = 0; this.speed.set(0); this.gx.set(0); this.gz.set(0); this.turnS.set(0); this.mode = 'stand'; this.gait.set(0); this.lowY = 0; for (const s of [this.lean, this.side, this.bank, this.sq, this.shift, this.drop]) s.set(0); this.sy = Math.sin(V.yaw); this.cy = Math.cos(V.yaw);
    for (const f of this.feet) { this.home(f); f.x = f.tx; f.z = f.tz; f.y = this.floor(f.x, f.z); f.yaw = f.tyaw; f.swing = false; f.up = f.pitch = f.toe = f.land = f.tilt = 0; f.since = 9; } this.off.fill(0); this.vel.fill(0); this.cuts = null; this.first = true; this.extras.reset(); this.air = 0;
  }
  floor(x, z) { const y = this.vis.y; if (!floorOf) return y; const g = floorOf(x, z, y); return Number.isFinite(g) && Math.abs(g - y) < .42 ? g : y; }

  /* where the character is drawn: the plain motion, or on its way into and out of a seat */
  seat(dt, m) {
    const S = this.sit, V = this.vis, s = m.seat, sc = this.scale;
    if (s && !S.on) {
      const near = !this.first && Math.hypot(s.x - V.x, s.z - V.z) < 2.4 && Math.abs(s.y - V.y) < .8; Object.assign(S, { on: true, seat: s, u: 0, x: V.x, y: V.y, z: V.z, yaw: V.yaw }); S.from = 'walk'; const f = this.front(s); S.wait = near ? .22 + Math.hypot(f[0] - V.x, f[1] - V.z) * .55 + Math.abs(wrap(s.yaw - V.yaw)) * .16 : 0; S.long = S.wait || 1; S.k = near ? 0 : 1; this.cut(8, 0, FOOT0);
    } else if (!s && S.on) { S.on = false; S.out = true; this.cut(8, 0, FOOT0); }
    if (S.on) {
      if (s) S.seat = s; const q = S.seat, f = this.front(q); if (S.wait > 0) { S.wait -= dt; const e = ease(1 - S.wait / S.long); V.x = lerp(S.x, f[0], e); V.z = lerp(S.z, f[1], e); V.y = lerp(S.y, q.y, e); V.yaw = S.yaw + wrap(q.yaw - S.yaw) * ease(Math.min(1, (1 - S.wait / S.long) * 1.25)); return; }
      if (S.k < 1) S.k = Math.min(1, S.k + dt / (q.kind === 'recline' ? 1 : .72)); const e = ease(S.k); V.x = lerp(f[0], q.x, e); V.z = lerp(f[1], q.z, e); V.y = q.y; V.yaw = q.yaw;
    } else if (S.out) { S.k = Math.max(0, S.k - dt / .55); const q = S.seat, e = ease(S.k); V.x = lerp(m.x, q.x, e); V.z = lerp(m.z, q.z, e); V.y = lerp(m.y, q.y, e); V.yaw = m.yaw + wrap(q.yaw - m.yaw) * e; if (S.k <= 0) S.out = false; if (Math.hypot(m.x - q.x, m.z - q.z) > 2.4) { S.out = false; S.k = 0; this.first = true; V.x = m.x; V.y = m.y; V.z = m.z; V.yaw = m.yaw; } }
    else { V.x = m.x; V.y = m.y; V.z = m.z; V.yaw = m.yaw; S.k = 0; }
  }
  front(s) { const f = this.fr || (this.fr = [0, 0]), d = .33 * this.scale; f[0] = s.x + Math.sin(s.yaw) * d; f[1] = s.z + Math.cos(s.yaw) * d; return f; }

  /* ---------- feet ---------- */
  /* where a foot wants to stand */
  home(f, lead = 0) {
    const V = this.vis, sc = this.scale, id = this.idle?.[3], one = id?.side || 0, w = (this.per.wide * (one ? .93 : 1)) * f.s + (this.step || 0), z = one ? (one === f.s ? -.012 : .045) : this.stag * f.s, yaw = V.yaw + lead, s = Math.sin(yaw), c = Math.cos(yaw);
    f.tx = V.x + (c * w + s * z) * sc; f.tz = V.z + (-s * w + c * z) * sc; f.tyaw = yaw + f.s * (this.per.out + (one && one !== f.s ? .12 : 0));
  }
  raise(f, p0 = 0) { f.swing = true; f.u = 0; f.p0 = p0; f.fx = f.x; f.fz = f.z; f.fy = f.y; f.fyaw = f.yaw; f.up0 = f.up; f.pitch0 = f.pitch; f.toe0 = f.toe; f.dy = null; f.ty = f.y; }
  /* the turn a foot has to make, followed without a jump when it passes half a circle */
  round(f) { const d = f.tyaw - f.fyaw; return f.dy = f.dy === null ? wrap(d) : f.dy + wrap(d - f.dy); }
  /* foot down; when `hang`, straight below where it is now */
  plant(f, hang) { if (hang) { const s = this.sy, c = this.cy, sc = this.scale; f.x = this.vis.x + (c * f.ax + s * f.az) * sc; f.z = this.vis.z + (-s * f.ax + c * f.az) * sc; f.yaw = this.vis.yaw + f.ayaw; f.pitch = 0; } f.swing = false; f.y = this.floor(f.x, f.z); f.up = 0; f.land = f.pitch; f.since = 0; if (!hang && this.onStep) this.onStep(f.x, f.y, f.z, this.speed.x); }
  walk(dt, spd, turn, m) {
    const sc = this.scale, V = this.vis, [A, B] = this.feet, per = this.per;
    if (this.air || this.wasFree) { this.mode = 'stand'; this.gait.to(this.air ? .3 : 0, dt); return; }
    const cad = curve(CADENCE, spd) / lerp(per.stride, per.run, smooth(1.6, 3, spd)) / lerp(1.27, 1.42, smooth(.9, 3.6, spd)), duty = curve(GROUND, spd), len = spd / cad; this.duty = duty; this.len = len; this.cad = cad;
    const go = this.mode === 'gait' ? spd > .1 : spd > .17;
    if (go && this.mode === 'stand') {
      this.mode = 'gait'; let f = A.swing ? A : B.swing ? B : null;
      if (f) { this.phase = duty + (1 - duty) * f.u - (f.i ? .5 : 0); f.p0 = duty; } else { const nx = this.vx, nz = this.vz, a = (A.x - B.x) * nx + (A.z - B.z) * nz; f = Math.abs(a) < .004 ? (turn >= 0 ? B : A) : a < 0 ? A : B; this.phase = duty + .002 - (f.i ? .5 : 0); } this.phase = fract(this.phase); A.p = fract(this.phase); B.p = fract(this.phase + .5);
    } else if (!go && this.mode === 'gait') { this.mode = 'stand'; for (const f of this.feet) if (f.swing) { this.raise(f); f.dur = .24; } }
    this.gait.to(this.mode === 'gait' ? smooth(.05, .75, spd) : 0, dt); const n = Math.hypot(this.gx.x, this.gz.x) || 1, dx = this.gx.x / n, dz = this.gz.x / n;
    if (this.mode === 'gait') {
      this.phase = fract(this.phase + cad * dt); const run = smooth(1.5, 2.6, spd);
      for (const f of this.feet) {
        const was = f.p ?? 0, p = f.p = fract(this.phase + (f.i ? .5 : 0)); f.since += dt;
        if (f.swing && (p < was - .5 || p < f.p0 - .02)) { this.aim(f, 0, dx, dz, spd, turn, duty, len, cad, run); f.x = f.tx; f.z = f.tz; f.yaw = f.tyaw; f.pitch = f.strike; this.plant(f); }
        if (!f.swing && (p >= duty || f.over > .0015 || Math.hypot(f.x - V.x, f.z - V.z) / sc > .325 * K - spd * dt && (f.x - V.x) * this.vx + (f.z - V.z) * this.vz < 0 || -((f.x - V.x) * dx + (f.z - V.z) * dz) / sc > .31 * K - spd * dt || Math.abs(wrap(f.yaw - V.yaw)) > 1.1) && p < .9 && f.since > .05) this.raise(f, p);
        if (f.swing) {
          const u = f.u = clamp((p - f.p0) / (1 - f.p0), 0, 1), rem = (1 - p) / cad; this.aim(f, rem, dx, dz, spd, turn, duty, len, cad, run); const e = lerp(ease(u), smooth(0, 1, u), .5); f.x = lerp(f.fx, f.tx, e); f.z = lerp(f.fz, f.tz, e); f.ty = damp(f.ty, this.floor(f.x, f.z), 26, dt); f.y = lerp(f.fy, f.ty, smooth(.1, .7, u)); f.yaw = f.fyaw + this.round(f) * smooth(0, .9, u);
          const step = Math.max(0, f.ty - f.fy) * .8, h = curve(CLEAR, spd) * lerp(1, 1.35, run) * (.9 + .1 * per.bounce), kick = lerp(Math.sin(Math.PI * Math.pow(u, .8)), Math.sin(Math.PI * Math.pow(u, .62)), run); f.up = f.up0 * (1 - smooth(0, .5, u)) + (h + step) * kick * smooth(0, .12, u) * (1 - Math.pow(u, 6) * .5);
          f.pitch = lerp(lerp(f.pitch0, .25 * run, smooth(0, .75, u)) + run * .45 * Math.sin(Math.PI * Math.min(1, u * 1.5)) * (u < .667 ? 1 : 0), f.strike, smooth(.45, .97, u)); f.toe = f.toe0 * (1 - smooth(0, .4, u));
        } else { const k = clamp(p / duty, 0, 1); f.pitch = f.land * (1 - smooth(0, lerp(.2, .1, run), k)) + lerp(.62, .8, run) * smooth(lerp(.62, .5, run), 1.02, k) * smooth(.1, .9, spd); }
      }
    } else {
      for (const f of this.feet) {
        f.since += dt; if (f.swing) {
          f.u = Math.min(1, f.u + dt / f.dur); const u = f.u, e = ease(u); this.home(f, clamp(turn, -5, 5) * f.dur * (1 - u) * .8 + clamp(turn, -5, 5) * .05); const lx = this.vx * f.dur * (1 - u), lz = this.vz * f.dur * (1 - u); f.x = lerp(f.fx, f.tx + lx, e); f.z = lerp(f.fz, f.tz + lz, e); f.ty = damp(f.ty, this.floor(f.x, f.z), 26, dt); f.y = lerp(f.fy, f.ty, smooth(.1, .8, u)); f.yaw = f.fyaw + this.round(f) * e; f.up = f.up0 * (1 - smooth(0, .5, u)) + (.026 + Math.max(0, f.ty - f.fy) * .7) * Math.sin(Math.PI * u) ; f.pitch = f.pitch0 * (1 - smooth(0, .6, u)) + .16 * Math.sin(Math.PI * u); f.toe = (f.toe0 || 0) * (1 - u);
          if (u >= 1) { f.pitch = 0; this.plant(f); }
        } else { f.pitch = damp(f.pitch, 0, 14, dt); f.land = 0; }
      }
      /* one foot at a time goes home when it is far enough away from it */
      if (!A.swing && !B.swing && !(this.sit.k > 0)) { let best = null, be = 1; for (const f of this.feet) { this.home(f); const d = Math.hypot(f.tx - f.x, f.tz - f.z) / sc / .055 + Math.abs(wrap(f.tyaw - f.yaw)) / .42 + (f.since < .1 ? -.5 : 0); if (d > be) { be = d; best = f; } } if (best) { this.raise(best); best.dur = clamp(.33 - Math.abs(turn) * .025 - (be > 5 ? .05 : 0), .19, .33) / Math.sqrt(per.tempo); } }
    }
  }
  /* where the moving foot will land, `rem` seconds from now */
  aim(f, rem, dx, dz, spd, turn, duty, len, cad, run) {
    const V = this.vis, sc = this.scale, hold = duty / cad, w = lerp(this.per.wide * .86, .062, run) + .012 * (this.per.sway - 1), yaw = V.yaw + clamp(turn * (rem + hold * .35), -1.1, 1.1), a = Math.atan2(dx, dz) + clamp(turn * (rem + hold * .3), -.9, .9), ahead = spd * rem + duty * len * lerp(.42, .38, run), s = Math.sin(yaw), c = Math.cos(yaw);
    f.tx = V.x + (Math.sin(a) * ahead + c * w * f.s) * sc; f.tz = V.z + (Math.cos(a) * ahead - s * w * f.s) * sc; f.tyaw = yaw + f.s * this.per.out * lerp(.7, .25, run);
    const along = dx * this.sy + dz * this.cy; f.strike = lerp(-.34, -.03, run) * smooth(.25, .9, spd) * clamp(along, 0, 1);
  }

  /* ---------- the pose of the moment ---------- */
  pose(dt, m, spd, turn, fwd, lat) {
    const T = this.T, t = this.t, per = this.per, S = this.sit, g = this.gait.x, seated = this.seated = S.on ? S.k > .35 : S.k > .45; T.fill(0); this.eyes = this.eyesX = 0; this.sway = 1; this.hop = 0; this.tip = 0; this.cross = 0; this.face = null; this.step = 0; const sc = this.scale; this.recline = seated && S.seat.kind === 'recline';
    /* which pose */
    const f = this.char.face, talking = this.chat.to(f && f.talk > .06 ? 1 : 0, dt) > .3; let act = m.action && ACTIONS[m.action] ? m.action : null; if (S.wait > 0 && S.on) act = null; if (talking && (!act || act === 'cross' || act === 'hips' || act === 'type')) act = 'talk';
    const moving = spd > .35; if (moving && (act === 'type' || act === 'lean' || act === 'sleep' || act === 'dance')) act = null; if (this.air) act = null;
    this.at += dt; if (act !== this.act) { this.act = act; this.at = 0; this.cut(act === 'sleep' || this.wasAct === 'sleep' ? 4 : 8, 0, FOOT0); this.wasAct = act; }
    this.show = act === 'phone' || act === 'call' ? 'phone' : act === 'drink' ? 'mug' : seated && act !== 'talk' ? null : per.hold; this.carry = this.held[this.show]?.i ?? (act === 'call' ? 1 : this.main); if (act === 'dance' || act === 'clap' || act === 'cross' || act === 'hips' || act === 'sleep' || act === 'type') this.show = null; const shot = this.shot; if (shot && (shot.name === 'namaste' || shot.name === 'cheer')) this.show = this.show && this.held[this.show] && shot.name === 'cheer' ? this.show : null;
    for (const k in this.held) this.held[k].o.visible = k === this.show;
    /* a new idle now and then */
    this.idleT -= dt; if (!this.idle || (this.idleT < 0 && !act && !moving && !shot)) { const list = per.idles; let sum = 0, first = !this.idle; for (const i of list) sum += i[0]; let r = Math.random() * sum, k = 0; while (k < list.length - 1 && (r -= list[k][0]) > 0) k++; if (first) k = 0; if (this.idle !== list[k]) { this.idle = list[k]; this.cut(5, 0, FOOT0); } this.idleT = 7 + Math.random() * 11; }
    /* trunk at ease */
    const br = Math.sin(t * TAU * per.breath), still = 1 - g; T[SPINE] = per.slouch * lerp(.6, .45, g) - br * .006; T[CHEST] = per.slouch * .45 + per.chest - br * .014; T[HEAD] = per.chin;
    const u1 = ARM0, u2 = ARM0 + ARM;
    /* arms: idle pose standing, swing while walking, whatever has been told to stay stays */
    const sw = this.main ? 1 : 0, A1 = this.idle[1 + sw], A2 = this.idle[2 - sw];
    if (seated) this.seatArms(); else { arm(this, A1, 0); arm(this, A2, 1); }
    const go = this.arms.to(!seated && (this.mode === 'gait' && spd > .3) ? 1 : 0, dt); if (go > .001) for (let i = 0; i < 2; i++) { let keep = per.walk[i ^ sw]; if (keep && this.held[per.hold] === undefined && (keep === 'mug' || keep === 'tuck') && !this.pretend) keep = null; this.swing(i, spd, go * (keep ? lerp(.0, 1, smooth(1.7, 2.6, spd)) : 1), keep, go); }
    this.legsAt = 0; for (let i = 0; i < 2; i++) { const o = ARM0 + i * ARM; T[o + 13] += br * .0035; }
    if (act) { this.desk = ((S.seat?.desk ?? m.desk ?? (seated ? S.seat.h + .27 : .72)) / sc) - (S.seat && seated ? 0 : 0); ACTIONS[act](this); }
    /* weight on one leg, changing sides now and then; stepping puts it over the standing foot */
    const [A, B] = this.feet, one = this.idle[3]?.side, slow = Math.sin(t * .21 * per.tempo + this.seed) + .5 * Math.sin(t * .13 + this.seed * 2); let side = (one && !act ? one : clamp(slow * 2.2, -1, 1)) * per.weight * this.sway; if (A.swing) side = -.042; else if (B.swing) side = .042; this.shift.to(seated || this.air ? 0 : side * still, dt); const sh = this.shift.x; T[HIPS] += sh; T[HROT + 2] += sh * 1.9; T[SPINE + 2] -= sh * 1.5; T[CHEST + 2] -= sh * 1.0; T[HIPS + 1] -= Math.abs(sh) * .16 + .006; T[HIPS + 2] -= .006;
    if (!seated && !this.air) this.stride(g, spd, T, per);
    if (this.air) this.fly(T, per);
    /* leaning into it: speeding up tips forward, braking tips back and settles */
    const ln = this.lean.to(clamp((fwd - this.lvx) * .20, -.26, .24) * (seated ? 0 : 1), dt) + smooth(1, 4.4, spd) * .15 + clamp(m.crouch || 0, 0, 1) * .2, sd = this.side.to(clamp((lat - this.lvz) * .13, -.16, .16) * (seated ? 0 : 1), dt), bk = this.bank.to(clamp(Math.atan(spd * turn / 9.81) * .8, -.3, .3) + (Number(m.lean) || 0), dt);
    T[HROT] += ln * .5; T[SPINE] += ln * .3; T[CHEST] += ln * .25; T[HIPS + 2] += ln * .10; T[HROT + 2] -= (bk + sd) * .6; T[SPINE + 2] -= (bk + sd) * .25; T[CHEST + 2] -= (bk + sd) * .2; T[HIPS] += (bk + sd) * .30; T[HIPS + 1] -= Math.abs(bk) * .05; T[HEAD] += Math.max(0, ln) * .15;
    T[SPINE + 1] += clamp(turn * .03, -.14, .14); T[HEAD + 1] += clamp(turn * .055, -.32, .32) * still + clamp(turn * .07, -.35, .35) * g;
    if (S.k > 0 || S.on) this.sitPose(T, per, seated);
    /* one-shots over the top */
    if (shot) { shot.u += dt; if (shot.u >= shot.d) { this.shot = null; this.cut(7.5, 0, FOOT0); } else shot.f(this, shot.u, shot.d); }
    this.sq.to(-(m.crouch || 0) * .10, dt); T[HIPS + 1] += clamp(this.sq.x, -.15, .03);
    if (this.hop) T[HIPS + 1] += this.hop;
  }
  /* pelvis and trunk over the walking feet; the phase is the left foot's, 0 = heel down */
  stride(g, spd, T, per) {
    const a = this.phase * TAU, run = smooth(1.5, 2.7, spd), c = Math.cos(a), s = Math.sin(a), mid = this.duty * TAU, bob = Math.cos(2 * a - mid), k = g * smooth(0, .8, spd), amt = lerp(lerp(.6, 1, smooth(.3, 1.1, spd)), .9, run);
    T[HIPS + 1] += k * lerp(1, per.bounce, .6) * bob * lerp(.0105, -.024, run) - k * lerp(.021, .036, run) - k * smooth(2.4, 4.4, spd) * .012; T[HIPS] += k * s * lerp(.020, .010, run) * per.sway;
    const tw = k * c * lerp(.13, .2, run) * per.twist * amt; T[HROT + 1] -= tw; T[SPINE + 1] += tw * .75; T[CHEST + 1] += tw * lerp(.75, 1.0, run);
    const roll = k * s * lerp(.055, .03, run) * per.sway; T[HROT + 2] += roll; T[SPINE + 2] -= roll * .7; T[CHEST + 2] -= roll * .55; if (per.sway > 1.3) T[CHEST + 2] -= k * s * .03 * per.sway;
    T[HROT] += k * lerp(.02, .05, run) + k * Math.cos(2 * a - mid + .6) * lerp(.008, .018, run); T[SPINE] += k * Math.cos(2 * a - mid + .1) * lerp(-.01, .03, run); T[HEAD] += k * Math.cos(2 * a - mid - .5) * lerp(.012, .022, run); T[HEAD + 2] += k * s * .018 * per.sway;
  }
  /* a swinging arm, as shoulder and elbow angles turned into a hand position */
  swing(i, spd, w, keep, go) {
    const T = this.T, per = this.per, o = ARM0 + i * ARM, s = i ? -1 : 1, run = smooth(1.5, 2.7, spd), a = this.phase * TAU - .35 - run * .1, ph = -Math.cos(a) * s, late = -Math.cos(a - .55) * s, b = this.shape;
    if (keep && w < .999) { arm(this, keep, i); T[o + 1] += this.gait.x * Math.cos(a * 2) * .005; }
    if (w <= .001) return;
    const amp = lerp(.34 * smooth(.2, 1.1, spd) + .06, .72 + .22 * smooth(2.6, 4.4, spd), run) * per.swing, sh = ph * amp - lerp(.02, .06, run) + lerp(0, .12, run) * -1 * 0, el = lerp(per.elbow * .8 + .12 + .16 * Math.max(0, late), 1.45 + .32 * late, run), out = lerp(.215, .27, run) + (b.waist - .165) * 2.2;
    /* forward swing is +z; arms cross slightly inwards in front */
    const so = Math.sin(out), co = Math.cos(out), l1 = .2 * FORM.arm, l2 = .183 * FORM.arm, ux = so * l1, uy = -co * Math.cos(sh) * l1, uz = Math.sin(sh) * co * l1, f = sh + el, inn = lerp(.10, .02, run) * 1 - Math.max(0, ph) * lerp(.18, .5, run), fx = inn * l2, fy = -Math.cos(f) * l2, fz = Math.sin(f) * l2;
    const x = (.175 + ux + fx) * s, y = .915 + uy + fy, z = uz + fz, pz = -Math.cos(sh) - .0, py = -Math.sin(sh) * 1;
    const set = (j, v) => { T[o + j] = lerp(T[o + j], v, w); }; set(0, x); set(1, y); set(2, z); set(3, s * lerp(.12, .30, run)); set(4, py * .9); set(5, pz); set(6, 0); set(7, -1); set(8, .2); set(9, -s); set(10, 0); set(11, 0); set(12, 0); set(13, run * .008); set(14, ph * .006); set(15, 0); set(16, 0);
  }
  /* jumping: gather the legs, open the arms, reach for the ground */
  fly(T, per) {
    const v = this.vy || 0, up = smooth(-1, 2.5, v), a = smooth(0, .12, this.airT); for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, o = ARM0 + i * ARM, k = lerp(.06, .0, up); T[o] = s * lerp(.36, .30, up); T[o + 1] = lerp(.93, .72, up); T[o + 2] = lerp(.06, .16, up) * (i ? 1 : .6); T[o + 3] = s * .7; T[o + 4] = -.4; T[o + 5] = -.8; T[o + 12] = 0; T[o + 13] = k * .25; T[o + 15] = T[o + 16] = 0; }
    const go = smooth(.6, 2.2, this.speed.x), tuck = .15 * a * bump(v, -2.6, .6, 1.6, 3.4) + .03; for (let i = 0; i < 2; i++) { const o = FOOT0 + i * FOOT, s = i ? -1 : 1, lead = (this.lead === i ? 1 : -1) * go; T[o] = 1; T[o + 1] = s * .088; T[o + 2] = ANKLE + tuck * (1 + lead * .25) + (lead < 0 ? .045 * go : 0); T[o + 3] = .01 + lead * .13; T[o + 4] = lerp(.12, .55, up) + (lead < 0 ? .35 * go : -.1 * go); T[o + 5] = s * per.out * .6; T[o + 6] = 0; }
    T[SPINE] += .05; T[HIPS + 1] -= .01; T[HEAD] += v < 0 ? .10 : -.04;
  }
  seatArms() { const k = this.sit.seat.kind; if (k === 'recline') { arm(this, 'belly', 0); arm(this, 'belly', 1); } else { arm(this, 'lap', 0); arm(this, 'lap', 1); } }
  sitPose(T, per, seated) {
    const S = this.sit, q = S.seat, sc = this.scale, k = S.wait > 0 && S.on ? 0 : S.k, e = ease(k), kind = q.kind || 'chair', lie = kind === 'recline', soft = kind === 'sofa'; const h = q.h / sc + (soft ? .062 : .082), d = Math.sin(Math.PI * clamp(k, 0, 1));
    T[HIPS + 1] = lerp(T[HIPS + 1], h - REST, e); T[HIPS] *= 1 - e; T[HIPS + 2] = lerp(T[HIPS + 2], lie ? 0 : .045, e) - d * .02;
    /* nose over toes on the way down and up */
    T[HROT] += d * .34; T[SPINE] += d * .22; T[HEAD] += d * .06; const back = lie ? -.62 : soft ? -.17 : kind === 'stool' ? -.01 : -.05; T[HROT] += back * e; T[SPINE] += (lie ? -.10 : soft ? .05 : .02) * e; T[CHEST] += (lie ? .05 : .03) * e; T[HEAD] += (lie ? -.12 : 0) * e;
    /* legs: planted when the floor is in reach, otherwise they hang and swing a little */
    const y = REST + T[HIPS + 1] - .025, free = seated && k > .5; if (free) for (let i = 0; i < 2; i++) {
      const o = FOOT0 + i * FOOT, s = i ? -1 : 1, t = this.t; T[o] = 1;
      if (lie) { T[o + 1] = i ? -.012 : .03; T[o + 2] = y + (i ? .075 : -.02); T[o + 3] = (i ? .368 : .385) + DY * .97; T[o + 4] = -1.12 + Math.sin(t * 1.7) * .05 * (i ? 1 : 0); T[o + 5] = i ? .28 : -.10; T[o + 7] = i ? .1 : 0; }
      else { const low = y - .315 - .2 * (K - 1), hang = smooth(.0, .06, low - ANKLE), sw = Math.sin(t * 1.5 * per.tempo + (i ? 1.9 : 0)) * (.5 + .5 * Math.sin(t * .23 + this.seed)); T[o + 1] = s * lerp(.115, .092, hang); T[o + 2] = Math.max(ANKLE, low) + hang * Math.abs(sw) * .012; T[o + 3] = lerp(.275, .25, hang) + .12 * (K - 1) + hang * sw * .04 + (i ? .02 : -.01); T[o + 4] = hang * (.30 + sw * .12); T[o + 5] = s * (per.out + .05); }
    }
  }

  /* eases every number across a change of pose */
  ease(dt) {
    const { T, last, off, vel, O, rate } = this, free = T[FOOT0]; if (free !== this.wasFree) { if (free) { for (const f of this.feet) this.note(f, last); this.cut(this.air ? 16 : 9, FOOT0, SIZE); } else { if (!this.air) this.stand(); this.cut(11, FOOT0, SIZE); } this.wasFree = free; }
    if (!free) for (const f of this.feet) this.note(f, T);
    if (this.first) { off.fill(0); vel.fill(0); this.cuts = null; }
    if (this.cuts) { const c = this.cuts; for (let j = 0; j < c.length; j += 3) for (let i = c[j + 1]; i < c[j + 2]; i++) { if (last[i] !== T[i]) { off[i] += last[i] - T[i]; last[i] = T[i]; } rate[i] = c[j]; } this.cuts = null; }
    for (let i = 0; i < SIZE; i++) { const w = rate[i], a = off[i], b = vel[i] + w * a, e = Math.exp(-w * dt); off[i] = (a + b * dt) * e; vel[i] = (b - w * (a + b * dt)) * e; O[i] = T[i] + off[i]; last[i] = T[i]; }
  }
  /* up from a seat: the feet go where the body is about to stand */
  stand() { const V = this.vis, S = this.sit, E = this.end, x = V.x, z = V.z, a = V.yaw; if (S.out && E) { V.x = E.x; V.z = E.z; V.yaw = E.yaw; } for (const f of this.feet) { this.home(f); f.x = f.tx; f.z = f.tz; f.yaw = f.tyaw; f.pitch = f.up = 0; this.plant(f); } V.x = x; V.z = z; V.yaw = a; }
  /* a planned foot in character space, as numbers of the pose */
  note(f, out) { const V = this.vis, sc = this.scale, o = FOOT0 + f.i * FOOT, dx = (f.x - V.x) / sc, dz = (f.z - V.z) / sc, s = this.sy, c = this.cy; out[o] = 0; out[o + 1] = dx * c - dz * s; out[o + 3] = dx * s + dz * c; out[o + 2] = (f.y - V.y - (this.lowY || 0)) / sc + ANKLE + f.up; out[o + 4] = f.pitch; out[o + 5] = wrap(f.yaw - V.yaw); out[o + 6] = f.toe; out[o + 7] = 0; }

  /* ---------- bones ---------- */
  solve(dt, m, spd, turn) {
    const { O, body: B, per, char } = this, V = this.vis, sc = this.scale, o = char.object; o.position.set(V.x, V.y + (this.lowY || 0), V.z); o.quaternion.setFromAxisAngle(UP, V.yaw); qw.copy(o.quaternion); wp.copy(o.position);
    /* the hips never stand higher than the lower foot allows */
    let low = 0; if (!this.wasFree) { for (const f of this.feet) if (!f.swing) low = Math.min(low, O[FOOT0 + f.i * FOOT + 2] - ANKLE); } this.drop.to(clamp(low * .8, -.22, 0), dt); O[HIPS + 1] += this.drop.x;
    /* a leg reaching forward, or stretched far behind, pulls the hips down with it */
    if (!this.wasFree && !this.air) { let cap = 1; for (const f of this.feet) { const i = FOOT0 + f.i * FOOT, w = f.swing ? Math.max(1 - smooth(0, .3, f.u), smooth(.45, .95, f.u)) : 1, dz = O[i + 3] - O[HIPS + 2], back = dz < 0 ? Math.max(0, -dz - .20 * K) : dz, dx = O[i + 1] - O[HIPS] - f.s * .095, r = back * back + dx * dx, y = O[i + 2] - f.up * .5 + Math.sqrt(Math.max(.05, LEG * LEG - r)) + .022 - REST; if (w > 0) cap = Math.min(cap, lerp(.06, y, w)); } const a = O[HIPS + 1], b = cap, k = .012, h = clamp(.5 + .5 * (b - a) / k, 0, 1); const need = Math.max(0, a - lerp(b, a, h) + k * h * (1 - h)) * (1 - ease(this.sit.k)); this.sink = damp(this.sink, need, need > this.sink ? 45 : 14, dt); } else this.sink = damp(this.sink, 0, 14, dt); O[HIPS + 1] -= this.sink; if (this.wasFree === 0 && O[HIPS + 1] > .0) O[HIPS + 1] = Math.min(O[HIPS + 1], .03);
    this.gaze(dt, m, spd); B.trunk(O); euler(qh, O[HEAD] + this.lp.x * .72, O[HEAD + 1] + this.ly.x * .74, O[HEAD + 2]);
    if (this.recline || (this.seated && this.sit.k < 1)) qh.premultiply(qw2.copy(B.q.chest).slerp(ID, .45)); B.top(qh);
    for (let i = 0; i < 2; i++) this.foot(i, dt); for (let i = 0; i < 2; i++) { B.arm(i, O, null, this.first ? 0 : dt); } this.grip(dt); B.write(); offBike(char);
  }
  /* the foot rolls over its heel and its ball; the heel comes up as much as the leg needs */
  foot(i, dt) {
    const O = this.O, B = this.body, f = this.feet[i], o = FOOT0 + i * FOOT, yaw = O[o + 5], x = O[o + 1], y = O[o + 2], z = O[o + 3]; let pitch = O[o + 4]; B.hipJoint(v0, i);
    const hop = this.hop ? this.hop : 0, free = this.wasFree, sy = Math.sin(yaw), cy = Math.cos(yaw);
    if (!free) {
      const at = p => { const s = Math.sin(p), c = Math.cos(p); let fz, fy; if (p >= 0) { fz = BALL - BALL * c + .045 * s; fy = -.045 + .045 * c + BALL * s; } else { fz = -HEEL + ANKLE * s + HEEL * c; fy = -ANKLE + ANKLE * c - HEEL * s; } v1.set(x + sy * fz, y + fy + hop, z + cy * fz); return v1.distanceTo(v0); };
      let need = pitch; if (at(pitch) > LEG && !f.swing) { let a = pitch, b = lerp(1.2, Math.max(0, pitch), smooth(-.03, .03, z - v0.z)); for (let k = 0; k < 9; k++) { const c = (a + b) / 2; if (at(c) > LEG) a = c; else b = c; } need = b; at(b); }
      pitch = need; if (!f.swing) f.pitch = Math.max(f.pitch, need); const loose = clamp(O[o], 0, 1); if (loose > .002) { v1.x = lerp(v1.x, x, loose); v1.y = lerp(v1.y, y, loose); v1.z = lerp(v1.z, z, loose); pitch = lerp(pitch, O[o + 4], loose); } const flat = f.swing ? f.toe : -clamp(pitch, 0, .95); if (!f.swing) f.toe = flat; f.over = v1.distanceTo(v0) - LEG;
      /* a folded leg keeps some room between heel and seat */
      { const d = v1.distanceTo(v0), m = .215 * K, w = .5 * (d + m + Math.sqrt((d - m) * (d - m) + .0016)); if (f.swing && d > .01 && d < .3 * K) v1.sub(v0).multiplyScalar(lerp(w / d, 1, smooth(.26 * K, .3 * K, d))).add(v0); } B.leg(i, v1.x, v1.y, v1.z, pitch, yaw, flat, 0, this.first ? 0 : dt);
    } else B.leg(i, x, y, z, pitch, yaw, O[o + 6], O[o + 7], this.first ? 0 : dt);
    const a = B.p[B.side[i].foot]; f.ax = a.x; f.ay = a.y; f.az = a.z; f.ayaw = yaw;
    if (!free && f.swing) this.lead = i;
  }
  /* a cup stays level whatever the arm does, and tips towards the mouth for a sip */
  grip(dt) {
    const h = this.show === 'mug' ? this.held.mug : null; this.level = damp(this.level || 0, h ? 1 : 0, 9, dt); if (!this.held.mug || this.level < .01) return; const { o, i } = this.held.mug, B = this.body, q = B.q[i ? 'handR' : 'handL']; this.tipS = damp(this.tipS || 0, this.tip, 8, dt);
    v0.copy(UP).applyQuaternion(o.quaternion).applyQuaternion(q); v1.set(0, Math.cos(this.tipS), Math.sin(this.tipS)); qh.setFromUnitVectors(v0, v1); q.premultiply(qw2.copy(ID).slerp(qh, this.level * .92));
  }
  /* eyes first, then the head, then the chest */
  gaze(dt, m, spd) {
    const V = this.vis, sc = this.scale, O = this.O, L = m.look, still = 1 - smooth(.3, 1.2, spd); let yaw = 0, pitch = 0, on = 0;
    if (L && this.act !== 'sleep') { const dx = (L.x - V.x) / sc, dz = (L.z - V.z) / sc, a = dx * this.cy - dz * this.sy, b = dx * this.sy + dz * this.cy, hy = EYE / FORM.tall + O[HIPS + 1], hz = O[HIPS + 2] + Math.sin(O[HROT]) * .6, d = Math.hypot(a, b - hz); yaw = Math.atan2(a, b - hz); pitch = -Math.atan2((L.y - V.y) / sc - hy, Math.max(.35, d)); const lim = this.looking ? 2.2 : 1.8; on = d > .12 && Math.abs(yaw) < lim ? 1 : 0; this.looking = !!on; }
    if (!on) { this.looking = false; this.glT -= dt; if (this.glT < 0) { const back = this.gy !== 0 && Math.random() < .55; this.gy = back ? 0 : (Math.random() - .5) * 1.3; this.gp = back ? 0 : (Math.random() - .4) * .22; this.glT = (back ? 2.2 + Math.random() * 4 : .8 + Math.random() * 1.7) / this.per.glance; } const k = this.act === 'type' || this.act === 'phone' || this.act === 'sleep' || this.shot ? .0 : this.act ? .35 : lerp(.25, 1, still); yaw = this.gy * k; pitch = this.gp * k; }
    yaw = clamp(yaw, -1.25, 1.25); pitch = clamp(pitch, -.45, .5); this.ly.to(yaw, dt); this.lp.to(pitch, dt); O[CHEST + 1] += this.ly.x * .16; O[SPINE + 1] += this.ly.x * .07; O[HEAD + 1] = clamp(O[HEAD + 1], -.6, .6); O[HEAD] = clamp(O[HEAD], -.45, .55);
    const F = this.char.face; if (F) { const nap = this.act === 'sleep'; if (nap || this.nap) { F.blink = nap ? damp(F.blink, 1, 3, dt) : 0; this.nap = nap; } const n = this.lod ? 0 : wander(this.t * 2.1, this.seed) * .06; F.lookX = clamp(this.ex.to(clamp((yaw - this.ly.x * .97) * 1.8 + this.eyesX, -1, 1), dt) + n, -1, 1); F.lookY = clamp(this.ey.to(clamp(-(pitch - this.lp.x * .85) * 1.8 + this.eyes, -1, 1), dt), -1, 1); }
  }
}
const qw2 = new Quaternion(), ID = new Quaternion();
export const createAnimator = char => new Animator(char);
