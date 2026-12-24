'use strict';
/* Office Wars driving: a car and a bike, with drifting on both and wheelies on the bike.
   Needs engine.js. Riders are drawn with drawChar from people.js when it is there.

   The world it drives in is any object with (all in metres, y up, forward = sin yaw, cos yaw):
     ground(x, z, y)   height of the highest surface at or below y + 0.6 (not a number = nothing there)
     surface(x, z, y)  'road' | 'tile' | 'grass' | 'dirt'
     solids            {x0,y0,z0,x1,y1,z1} | {x,z,hx,hz,yaw,y0,y1} | {ax,az,bx,bz,r,y0,y1}
     roads             [{ name, width, oneway, pts: [[x,y,z], ...] }]
     parking           [{ x, y, z, yaw, kind: 'car' | 'bike' }]

   Each frame:  Drive.update(dt);  view = Drive.camera(dt);  Drive.draw(rider);  then the usual R.frame.
   Getting in:  v = Drive.near(x, y, z);  if (v) Drive.enter(v);   Drive.onExit = spot => put the player at spot. */
const Drive = (() => {
  const G = 9.81, STEP_UP = .35;

  /* ---------- what each vehicle is like ---------- */
  const SPEC = {
    car: {
      name: 'Car', mass: 1150, spin: 1500, front: 1.24, rear: 1.22, cg: .5, half: .74, wheel: .31,
      power: 82e3, push: 5600, top: 40, drag: .42, roll: 140, brake: 10500, grip: 1.05, stiff: 9,
      steer: .62, steerIn: 3.6, steerBack: 6, counter: .75, slideMax: .66, loose: .56,
      circles: [[1.12, .86], [0, .87], [-1.12, .86]], long: 2.0, side: .87, height: 1.5,
      camera: { back: 5.7, up: 2.05, look: 1.1 }, exit: 1.35,
    },
    bike: {
      name: 'Bike', mass: 235, spin: 95, front: .70, rear: .66, cg: .62, half: 0, wheel: .32,
      power: 25e3, push: 1650, top: 34, drag: .33, roll: 22, brake: 2150, grip: 1.08, stiff: 9,
      steer: .55, steerIn: 3.4, steerBack: 5, counter: .8, slideMax: .5, loose: .40,
      circles: [[.66, .33], [0, .36], [-.62, .33]], long: 1.05, side: .36, height: 1.2,
      camera: { back: 3.9, up: 1.8, look: 1.15 }, exit: .85,
    },
  };
  const GRIP = { road: 1, tile: .95, grass: .62, dirt: .68 };

  const vehicles = [], input = { steer: 0, gas: 0, brake: 0, slide: false, wheelie: false };
  const D = {
    SPEC, vehicles, input, world: null, active: null, onExit: null, onEvent: null, paused: false, vol: .7, shakeOn: true,
    get kmh() { return D.active ? Math.abs(D.active.vf) * 3.6 : 0; },
  };
  const tell = (kind, data) => D.onEvent && D.onEvent(kind, data);

  /* ---------- solids, sorted into 8 m squares ---------- */
  const CELL = 8, key = (i, j) => i * 73856093 ^ j * 19349663;
  let grid = new Map();
  function solidShape(b) {
    if (b.ax !== undefined) return { seg: true, ax: b.ax, az: b.az, bx: b.bx, bz: b.bz, r: b.r || .1, y0: b.y0, y1: b.y1, box: [Math.min(b.ax, b.bx) - b.r, Math.min(b.az, b.bz) - b.r, Math.max(b.ax, b.bx) + b.r, Math.max(b.az, b.bz) + b.r] };
    if (b.hx !== undefined) {
      const c = Math.cos(b.yaw || 0), s = Math.sin(b.yaw || 0), ex = Math.abs(c) * b.hx + Math.abs(s) * b.hz, ez = Math.abs(s) * b.hx + Math.abs(c) * b.hz;
      return { x: b.x, z: b.z, hx: b.hx, hz: b.hz, c, s, y0: b.y0, y1: b.y1, box: [b.x - ex, b.z - ez, b.x + ex, b.z + ez] };
    }
    return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, hx: (b.x1 - b.x0) / 2, hz: (b.z1 - b.z0) / 2, c: 1, s: 0, y0: b.y0, y1: b.y1, src: b, box: [b.x0, b.z0, b.x1, b.z1] };
  }
  D.setWorld = w => {
    D.world = w; grid = new Map();
    for (const b of w.solids || []) {
      const q = solidShape(b); q.src = b;
      for (let i = Math.floor(q.box[0] / CELL); i <= Math.floor(q.box[2] / CELL); i++) for (let j = Math.floor(q.box[1] / CELL); j <= Math.floor(q.box[3] / CELL); j++) {
        const k = key(i, j), l = grid.get(k); l ? l.push(q) : grid.set(k, [q]);
      }
    }
  };
  let stamp = 0;
  /* calls f(shape) once for every solid near a point */
  function nearSolids(x, z, r, f) {
    stamp++;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
      const l = grid.get(key(i, j)); if (l) for (const q of l) if (q.stamp !== stamp && !q.src.off) { q.stamp = stamp; f(q); }
    }
  }
  /* how far a circle is inside a shape: [depth, nx, nz] pointing out of the shape, or null */
  function pushOut(q, x, z, r) {
    if (q.seg) {
      const dx = q.bx - q.ax, dz = q.bz - q.az, t = clamp(((x - q.ax) * dx + (z - q.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const px = x - q.ax - dx * t, pz = z - q.az - dz * t, d = Math.hypot(px, pz), depth = r + q.r - d;
      return depth > 0 ? d > 1e-6 ? [depth, px / d, pz / d] : [depth, 1, 0] : null;
    }
    const rx = x - q.x, rz = z - q.z, lx = rx * q.c - rz * q.s, lz = rx * q.s + rz * q.c, cx = clamp(lx, -q.hx, q.hx), cz = clamp(lz, -q.hz, q.hz);
    let nx = lx - cx, nz = lz - cz, d = Math.hypot(nx, nz), depth;
    if (d > 1e-6) { depth = r - d; if (depth <= 0) return null; nx /= d; nz /= d; }
    else { const ox = q.hx - Math.abs(lx), oz = q.hz - Math.abs(lz); if (ox < oz) { nx = Math.sign(lx) || 1; nz = 0; depth = ox + r; } else { nx = 0; nz = Math.sign(lz) || 1; depth = oz + r; } }
    return [depth, nx * q.c + nz * q.s, -nx * q.s + nz * q.c];
  }
  const groundAt = (x, z, y) => { const h = D.world.ground(x, z, y); return Number.isFinite(h) ? h : null; };

  /* ---------- vehicles ---------- */
  D.add = (kind, x, z, yaw = 0, col = '#c9ced1', y = 0) => {
    const v = {
      kind, spec: SPEC[kind], col, x, z, yaw, y: groundAt(x, z, y) ?? y, vx: 0, vz: 0, vy: 0, w: 0, vf: 0, vs: 0, steer: 0, delta: 0, air: false,
      pitch: 0, roll: 0, slope: 0, bank: 0, heave: 0, heaveV: 0, squat: 0, squatV: 0, sway: 0, swayV: 0, lean: 0, leanV: 0, lift: 0, liftV: 0,
      slip: 0, slideT: 0, slideM: 0, wheelieT: 0, wheelieM: 0, spinF: 0, spinR: 0, rpm: 0, gear: 1, accel: 0, reverse: false, surface: 'road', hs: [0, 0, 0, 0], hit: 0,
    };
    vehicles.push(v); return v;
  };
  D.near = (x, y, z, reach = 1.5) => {
    let best = null, bd = reach;
    for (const v of vehicles) {
      const f = [Math.sin(v.yaw), Math.cos(v.yaw)], dx = x - v.x, dz = z - v.z, a = Math.abs(dx * f[0] + dz * f[1]), b = Math.abs(dx * f[1] - dz * f[0]);
      const d = Math.hypot(Math.max(0, a - v.spec.long), Math.max(0, b - v.spec.side)); if (d < bd && Math.abs(y - v.y) < 1.6) { bd = d; best = v; }
    }
    return best;
  };

  /* wheels as [forward, right]: front left, front right, rear left, rear right. A bike has its two in line. */
  const wheelSpots = s => [[s.front, -s.half], [s.front, s.half], [-s.rear, -s.half], [-s.rear, s.half]];
  for (const k in SPEC) SPEC[k].wheels = wheelSpots(SPEC[k]);

  /* feels the ground under each wheel; true when a wheel met something too high to climb */
  function readGround(v) {
    const s = v.spec, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), h = v.hs, two = s.half > 0; let wall = false;
    for (let i = 0; i < 4; i++) {
      if (!two && i % 2) { h[i] = h[i - 1]; continue; }
      const [a, b] = s.wheels[i], g = groundAt(v.x + fx * a - fz * b, v.z + fz * a + fx * b, v.y + v.slope * a);
      if (g === null || (!v.air && g > h[i] + STEP_UP)) { wall = true; continue; } h[i] = g;
    }
    return wall;
  }

  /* one short moment of driving: tyres, engine, brakes, air and walls */
  function advance(v, dt, inp, fresh) {
    const s = v.spec, bike = v.kind === 'bike', L = s.front + s.rear, ox = v.x, oz = v.z;
    let fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = -fz, rz = fx;              /* forward and right */
    let vf = v.vx * fx + v.vz * fz, vs = v.vx * rx + v.vz * rz; const speed = Math.hypot(vf, vs);
    const mu = s.grip * v.grip, slide = inp.slide && !v.air && speed > 1.5, angle = speed > 2 ? Math.atan2(vs, Math.abs(vf)) : 0;
    /* a slide lives on as long as you hold Drift, or keep steering into it with the gas on */
    const drifting = speed > 4 && vf > 0 && (slide || (Math.abs(angle) > .16 && v.steer * angle < -.03 && inp.gas > .3));
    const k = bike && v.lift > .06 ? 0 : smooth((speed - 1.5) / 3.5);           /* 0 at walking pace, 1 when the tyres do the work */
    v.drift = damp(v.drift || 0, drifting ? 1 : 0, drifting ? 9 : 3.5, dt);

    /* steering: the wheel moves at a human speed, and turns less the faster you go */
    const want = inp.steer, rate = Math.abs(want) < Math.abs(v.steer) || want * v.steer < 0 ? s.steerBack : s.steerIn;
    v.steer += clamp(want - v.steer, -rate * dt, rate * dt);
    const limit = Math.min(s.steer, Math.atan(L * mu * G * 1.05 / Math.max(vf * vf, 9)) + .075 + .22 * v.drift);
    const counter = vf > 3 ? clamp(angle, -.7, .7) * s.counter * v.drift : 0;
    v.delta = clamp(v.steer * limit + counter, -s.steer - .15, s.steer + .15);

    /* pedals. The brake pedal reverses once the vehicle has stopped */
    let gas = inp.gas, brake = inp.brake;
    if (v.reverse) { if (gas > .05 && vf > -.6) v.reverse = false; else { const g = gas; gas = brake; brake = g; } }
    else if (brake > .05 && gas < .05 && vf < .4 && !slide) { v.reverse = true; gas = brake; brake = 0; }
    if (!gas && !brake && Math.abs(vf) < .3) v.reverse = false;

    let Fx = 0, brk = 0, Ffwd = 0, Fside = 0, turn = 0; const load = v.air ? 0 : s.mass * G;
    if (!v.air) {
      const top = v.reverse ? (bike ? 1.6 : 8) : s.top, room = clamp((top - Math.abs(vf)) / (top * .12), 0, 1);
      Fx = gas * Math.min(s.push * (v.reverse ? .6 : 1), s.power / Math.max(Math.abs(vf), 1)) * room * (1 - .5 * v.drift) * (v.reverse ? -1 : 1);
      brk = brake * s.brake * v.grip;
      const shift = clamp(v.accel * s.cg / (L * G), -.32, .32), lifted = v.lift > .06;
      const Nf = lifted ? 0 : load * (s.rear / L - shift), Nr = load - Nf, Df = mu * Nf, Dr0 = mu * Nr;
      const cap = Dr0 * (drifting ? .97 : .82); Fx = clamp(Fx, -cap, cap);
      /* a slide loosens the back; the gas keeps it going, letting go of it brings the grip back */
      const loose = slide ? (gas > .15 ? s.loose : .42) : 1 - v.drift * gas * .26;
      const Dr = Math.sqrt(Math.max(Dr0 * Dr0 - Fx * Fx, Dr0 * Dr0 * .2)) * loose;
      const dir = vf < 0 ? -1 : 1, av = Math.max(Math.abs(vf), .8);
      const tyre = (a, d) => -k * d * Math.sin(1.45 * Math.atan(s.stiff * a));
      const Ff = tyre(Math.atan2(vs + s.front * v.w, av) - v.delta * dir, Df), Fr = tyre(Math.atan2(vs - s.rear * v.w, av), Dr);
      if (slide && gas < .15) brk += Dr0 * .55;
      Ffwd = Fx - Ff * Math.sin(v.delta) * (vf > 0 ? .55 : 0); Fside = Ff * Math.cos(v.delta) + Fr;
      turn = (s.front * Ff * Math.cos(v.delta) - s.rear * Fr) / s.spin;
      /* slopes, rolling and brakes: these only ever slow the wheels down to a stop */
      const down = -s.mass * G * Math.sin(v.slope); Ffwd += down;
      const hold = brk + s.roll + (gas < .05 && Math.abs(vf) < 1.2 ? s.mass * 2.4 : gas < .05 ? s.mass * .55 : 0) + (v.surface === 'grass' || v.surface === 'dirt' ? s.mass * .5 : 0);
      const stop = Math.abs(vf + Ffwd / s.mass * dt) * s.mass / dt; Ffwd -= Math.sign(vf + Ffwd / s.mass * dt) * Math.min(hold, stop, load * mu + s.roll);
    }
    Ffwd -= s.drag * vf * Math.abs(vf);
    const af = Ffwd / s.mass, as = Fside / s.mass; v.accel = damp(v.accel, v.air ? 0 : af, 9, dt); v.latG = damp(v.latG || 0, v.air ? 0 : as, 12, dt);
    v.vx += (fx * af + rx * as) * dt; v.vz += (fz * af + rz * as) * dt; v.w += turn * dt;

    if (!v.air) {
      /* tyres are a poor model at walking pace: there the vehicle simply follows its front wheel */
      if (k < 1) {
        vf = v.vx * fx + v.vz * fz; vs = v.vx * rx + v.vz * rz;
        const w = bike && v.lift > .06 && speed > 3 ? clamp(v.steer * G * .7 / speed, -1.2, 1.2) : vf * Math.tan(v.delta) / L, e = (1 - Math.exp(-18 * dt)) * (1 - k);
        v.w += (w - v.w) * e; vs -= vs * e; v.vx = fx * vf + rx * vs; v.vz = fz * vf + rz * vs;
      }
      /* a helping hand: calm spinning, and never let a slide swing all the way round */
      const over = Math.abs(angle) - s.slideMax * .8; if (over > 0 && vf > 0 && angle * v.w < 0) v.w *= Math.exp(-over * 26 * dt);
      v.w *= Math.exp(-(.9 + 1.5 * v.drift) * dt);
      /* a long slide should not feel like braking */
      if (v.drift > .4 && gas > .3 && speed > 4) { const add = Math.abs(as) * Math.sin(Math.min(Math.abs(angle), .8)) * .5 * gas * dt / speed; v.vx += v.vx * add; v.vz += v.vz * add; }
    }
    v.yaw -= v.w * dt; v.x += v.vx * dt; v.z += v.vz * dt;

    /* up, down and in the air */
    if (fresh) {
      const wall = readGround(v), h = v.hs;
      if (wall) { bump(v, ox - v.x || -v.vx, oz - v.z || -v.vz); v.x = ox; v.z = oz; }
      const f = (h[0] + h[1]) / 2, r = (h[2] + h[3]) / 2; v.target = s.half ? Math.max((f * s.rear + r * s.front) / L, Math.min(f, r)) : (f * s.rear + r * s.front) / L;
      v.tSlope = Math.atan2(f - r, L); v.tBank = s.half ? Math.atan2((h[0] + h[2] - h[1] - h[3]) / 2, s.half * 2) : 0;
    }
    vf = v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw); v.vy -= G * dt; const next = v.y + v.vy * dt;
    if (next > v.target + (v.air ? 0 : v.vy > 1.3 ? .03 : .14)) { v.air = true; v.airT = (v.airT || 0) + dt; v.y = next; }
    else {
      if (v.air) { v.heaveV += v.vy * .75; if (v.vy < -2.5) tell('land', { v, hard: -v.vy }); if (v.airT > .3) D.shake = Math.min(.5, -v.vy * .05); v.air = false; }
      v.airT = 0; const step = v.target - v.y; v.heave -= step - clamp(step, -.004, .004); v.y = v.target; v.vy = clamp(vf * Math.sin(v.tSlope), -7, 7);
    }
    if (!v.air) { v.slope = damp(v.slope, v.tSlope, 16, dt); v.bank = damp(v.bank, v.tBank, 16, dt); } else v.slope = damp(v.slope, clamp(Math.atan2(v.vy, Math.abs(vf) + 4), -.35, .35), 1.5, dt);

    /* springs: nose dips under brakes, body rolls out of a corner, a kerb is soaked up */
    const spring = (p, q, to, w, z) => { v[q] += ((to - v[p]) * w * w - 2 * z * w * v[q]) * dt; v[p] += v[q] * dt; };
    v.heave = clamp(v.heave, -.16, .16); spring('heave', 'heaveV', 0, 13, .42); spring('squat', 'squatV', clamp(v.accel * (bike ? .007 : .006), -.07, .05), 10, .55);
    if (bike) {
      /* the lean that balances the corner; at a standstill the bike stands up straight */
      const to = v.air ? v.lean : clamp(Math.atan(v.latG / G), -.76, .76) * smooth(speed / 3) + (v.drift > .2 ? -clamp(angle, -.6, .6) * .22 * v.drift : 0); spring('lean', 'leanV', to, 9.5, .85);
      /* wheelie: the button pulls the front up and balances it, letting go sets it down */
      const up = inp.wheelie && vf > 2.2 && brake < .1 && !v.reverse && Math.abs(angle) < .35;
      if (up) { const to2 = (.44 + .2 * gas) * (1 - .35 * Math.abs(v.steer)) + Math.sin(D.time * 2.3) * .035; v.liftV += ((to2 - v.lift) * 15 - v.liftV * 5.5) * dt; }
      else v.liftV -= (v.lift > 0 ? (7.5 + (brake > .1 ? 14 : 0)) : 0) * dt;
      v.lift += v.liftV * dt; if (v.lift <= 0) { if (v.liftV < -.9) { v.squatV += v.liftV * .35; tell('drop', { v }); } v.lift = 0; v.liftV = Math.max(0, v.liftV); }
    } else spring('sway', 'swayV', clamp(-v.latG * .0085, -.09, .09), 9, .5);

    walls(v);
    fx = Math.sin(v.yaw); fz = Math.cos(v.yaw); v.vf = v.vx * fx + v.vz * fz; v.vs = -v.vx * fz + v.vz * fx;
    v.slip = v.air ? 0 : Math.max(Math.abs(v.vs) * smooth((Math.abs(v.vs) - 1) / 2), slide && gas < .15 ? speed * .8 : 0, brake > .8 && speed > 5 ? 2.2 : 0);
    v.spinF += v.vf * dt / s.wheel; v.spinR += (slide && gas < .15 ? 0 : v.vf + (drifting ? gas * 6 : 0)) * dt / s.wheel; v.gasNow = gas; v.brakeNow = brake > .05 || (slide && gas < .15);
  }

  /* a hit from a wall the ground made (a high step, or the edge of the world) */
  function bump(v, nx, nz) {
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const vn = v.vx * nx + v.vz * nz; if (vn >= 0) return;
    v.vx -= nx * vn * 1.2; v.vz -= nz * vn * 1.2; v.w *= .5; crash(v, -vn);
  }
  function crash(v, hard) { if (hard < 1.5) return; v.hit = Math.max(v.hit, hard); D.shake = Math.max(D.shake, clamp(hard * .05, 0, .8)); if (!(v.hitAt > D.time)) { v.hitAt = D.time + .25; tell('crash', { v, hard }); Sound.crash(hard); } }
  function walls(v) {
    const s = v.spec, reach = s.long + 1, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), touch = q => {
      if (q.y1 <= v.y + STEP_UP || q.y0 >= v.y + s.height) return;
      for (const [a, r] of s.circles) {
        const ax = fx * a, az = fz * a, o = pushOut(q, v.x + ax, v.z + az, r); if (!o) continue; const [d, nx, nz] = o; v.x += nx * d; v.z += nz * d;
        /* arm from the middle to the point of contact; clockwise spin seen from above moves a point (ax, az) by (-az, ax) * w */
        const px = ax - nx * r, pz = az - nz * r, cx = v.vx - pz * v.w, cz = v.vz + px * v.w, vn = cx * nx + cz * nz; if (vn >= 0) continue;
        const arm = px * nz - pz * nx, j = -vn * 1.12 / (1 / s.mass + arm * arm / s.spin), tx = -nz, tz = nx, vt = cx * tx + cz * tz, jt = -Math.sign(vt) * Math.min(Math.abs(j) * .16, Math.abs(vt) * s.mass * .3);
        const ix = nx * j + tx * jt, iz = nz * j + tz * jt; v.vx += ix / s.mass; v.vz += iz / s.mass; v.w = clamp(v.w + (px * iz - pz * ix) / s.spin * .6, -3, 3); crash(v, -vn);
      }
    };
    nearSolids(v.x, v.z, reach, touch);
    for (const o of vehicles) if (o !== v && Math.abs(o.x - v.x) + Math.abs(o.z - v.z) < 7) touch({ x: o.x, z: o.z, hx: o.spec.side, hz: o.spec.long, c: Math.cos(o.yaw), s: Math.sin(o.yaw), y0: o.y, y1: o.y + o.spec.height });
  }

  /* ---------- each frame ---------- */
  D.time = 0; D.shake = 0;
  D.update = dt => {
    dt = Math.min(dt, .1); D.time += dt; D.shake = damp(D.shake, 0, 6, dt); const v = D.active; readInput(dt);
    if (v && !D.paused && dt > 0) {
      v.surface = D.world.surface ? D.world.surface(v.x, v.z, v.y) || 'road' : 'road'; v.grip = GRIP[v.surface] || 1;
      const n = Math.max(1, Math.ceil(dt * 240)); for (let i = 0; i < n; i++) advance(v, dt / n, input, i % 2 === 0);
      if ([v.x, v.y, v.z, v.vx, v.vz, v.w].every(Number.isFinite)) { v.lastX = v.x; v.lastZ = v.z; } else D.rescue();
      tricks(v, dt); gears(v, dt); marks(v, dt);
    }
    for (const p of puffs) if (p.life > 0) { p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += (.5 + p.r) * dt; }
    Sound.tick(v, dt); if (hud) paintHud();
  };
  /* counts how long a slide or a wheelie lasts, and says so when it ends well */
  function tricks(v, dt) {
    const speed = Math.hypot(v.vx, v.vz), sliding = !v.air && speed > 5 && v.vf > 0 && Math.abs(Math.atan2(v.vs, v.vf)) > .2;
    if (sliding) { v.slideM += speed * dt; v.slideT = .5; } else if (v.slideT > 0 && (v.slideT -= dt) <= 0) { if (v.slideM > 12) { tell('drift', { v, metres: Math.round(v.slideM) }); say('Drift ' + Math.round(v.slideM) + ' m'); } v.slideM = 0; }
    if (v.lift > .2) { v.wheelieT += dt; v.wheelieM += speed * dt; } else if (v.wheelieT) { if (v.wheelieT > 1 && v.lift < .05) { tell('wheelie', { v, metres: Math.round(v.wheelieM), seconds: v.wheelieT }); say('Wheelie ' + Math.round(v.wheelieM) + ' m'); } if (v.lift < .05) v.wheelieT = v.wheelieM = 0; }
    if (v.hit) { v.slideM = 0; v.hit = 0; }
  }
  function gears(v, dt) {
    const s = Math.abs(v.vf), tops = v.kind === 'car' ? [9, 16, 24, 33, 46] : [8, 14, 21, 28, 38]; if (s > tops[v.gear - 1] * .93 && v.gear < 5 && !v.reverse) v.gear++; else if (v.gear > 1 && s < tops[v.gear - 2] * .68) v.gear--;
    v.rpm = damp(v.rpm, clamp(s / tops[v.gear - 1] + (v.drift || 0) * (v.gasNow || 0) * .22, 0, 1) * .82 + .16 * (v.gasNow || 0), 9, dt);
  }

  D.enter = v => {
    D.active = v; v.gear = 1; Object.assign(input, { steer: 0, gas: 0, brake: 0, slide: false, wheelie: false }); cam.yaw = v.yaw; cam.fresh = true; cam.lookX = cam.lookY = 0; readGround(v); v.target = v.y;
    v.grip = 1; showHud(true); Sound.start(); return v;
  };
  /* steps out on the driver's side (right, as in India), or wherever there is room */
  D.exit = () => {
    const v = D.active; if (!v) return null; if (Math.hypot(v.vx, v.vz) > 3) { say('Slow down first'); return null; }
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), e = v.spec.exit, L = v.spec.long + .5; let spot = null;
    for (const [a, b] of [[.1, e], [.1, -e], [-L, 0], [L, 0]]) {
      const x = v.x + fx * a - fz * b, z = v.z + fz * a + fx * b, y = groundAt(x, z, v.y + .2); let free = y !== null && Math.abs(y - v.y) < .7;
      if (free) nearSolids(x, z, 1, q => { if (q.y1 > y + .3 && q.y0 < y + 1.7 && pushOut(q, x, z, .3)) free = false; });
      if (free) { spot = { x, y, z, yaw: v.yaw }; break; }
    }
    if (!spot) { say('No room to get out here'); return null; }
    v.vx = v.vz = v.w = v.vf = v.vs = v.steer = v.delta = v.lift = v.liftV = v.lean = v.leanV = v.slip = v.accel = v.latG = v.drift = 0; v.brakeNow = false; D.active = null; showHud(false); Sound.tick(null, 0); if (D.onExit) D.onExit(spot, v); return spot;
  };
  /* back onto the nearest road, facing along it, on the left */
  D.rescue = () => {
    const v = D.active; if (!v) return; let best = null, bd = Infinity;
    for (const r of D.world.roads || []) for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[2] - a[2], l2 = dx * dx + dz * dz || 1, t = clamp((((v.lastX ?? v.x) - a[0]) * dx + ((v.lastZ ?? v.z) - a[2]) * dz) / l2, 0, 1), x = a[0] + dx * t, z = a[2] + dz * t;
      const d = Math.hypot(x - (v.lastX ?? v.x), z - (v.lastZ ?? v.z)) + Math.abs(lerp(a[1], b[1], t) - (Number.isFinite(v.y) ? v.y : 0)) * 6; if (d < bd) { bd = d; best = { x, z, y: lerp(a[1], b[1], t), yaw: Math.atan2(dx, dz), r }; }
    }
    if (!best) return; const back = !best.r.oneway && Math.cos(best.yaw - v.yaw) < 0; if (back) best.yaw += Math.PI; const off = best.r.oneway ? 0 : best.r.width / 4;
    Object.assign(v, { x: best.x + Math.cos(best.yaw) * off, z: best.z - Math.sin(best.yaw) * off, yaw: best.yaw, vx: 0, vz: 0, vy: 0, w: 0, vf: 0, vs: 0, steer: 0, delta: 0, slope: 0, bank: 0, heave: 0, heaveV: 0, squat: 0, squatV: 0, sway: 0, swayV: 0, lean: 0, leanV: 0, lift: 0, liftV: 0, accel: 0, latG: 0, drift: 0, slip: 0, rpm: 0, gear: 1, air: false, reverse: false });
    v.y = groundAt(v.x, v.z, best.y + .2) ?? best.y; v.hs.fill(v.y); v.target = v.y; v.tSlope = v.tBank = 0; cam.fresh = true;
  };

  /* ---------- camera ---------- */
  const cam = { yaw: 0, dist: 5, fov: 1.05, lookX: 0, lookY: 0, idle: 9, mode: 0, fresh: true, y: 0 }; D.cam = cam;
  D.camera = dt => {
    const v = D.active; if (!v) return null; const c = v.spec.camera, port = innerHeight > innerWidth, speed = Math.hypot(v.vx, v.vz), bike = v.kind === 'bike'; cam.idle += dt;
    if (cam.idle > 1.6 && speed > 2) { cam.lookX = damp(cam.lookX, 0, 3, dt); cam.lookY = damp(cam.lookY, 0, 3, dt); }
    /* the camera looks where you are going, not where the nose points, so a slide shows the side of the car */
    const go = v.vf > 3 ? clamp(Math.atan2(v.vs, v.vf), -.8, .8) * .62 : 0, to = v.yaw - go; if (cam.fresh) { cam.yaw = to; cam.y = v.y; cam.dist = c.back; }
    cam.yaw += angDiff(cam.yaw, to) * (1 - Math.exp(-(3.2 + speed * .12) * dt)); cam.y = damp(cam.y, v.y, 10, dt); if (Math.abs(cam.y - v.y) > 1.5) cam.y = v.y;
    const wantFov = (port ? 1.24 : 1.0) + clamp(speed / 40, 0, 1) * .26; cam.fov = cam.fresh ? wantFov : damp(cam.fov, wantFov, 3, dt); cam.fresh = false;
    const sh = D.shakeOn ? D.shake * .12 + (speed > 24 ? (speed - 24) * .0006 : 0) : 0, jx = Math.sin(D.time * 71) * sh, jy = Math.sin(D.time * 83) * sh; let eye, dir;
    if (cam.mode === 1) {
      const m = bodyMat(v), p = bike ? mPoint(m, 0, 1.52, -.05) : mPoint(m, 0, 1.12, .95), a = v.yaw - cam.lookX, q = v.slope * .8 + (bike ? v.lift * .4 : 0) - .06 + cam.lookY;
      eye = [p[0], p[1] + jy, p[2]]; dir = [Math.sin(a) * Math.cos(q), Math.sin(q), Math.cos(a) * Math.cos(q)];
    } else {
      const a = cam.yaw - cam.lookX, tilt = clamp(.17 + v.slope * -.55 - cam.lookY, -.12, 1.1), want = c.back * (port ? 1.12 : 1) + speed * .028, piv = [v.x, cam.y + c.look + .25, v.z], back = [-Math.sin(a) * Math.cos(tilt), Math.sin(tilt), -Math.cos(a) * Math.cos(tilt)];
      let free = want; const near = []; nearSolids(v.x + back[0] * want / 2, v.z + back[2] * want / 2, want / 2 + .5, q => { if (q.y1 > v.y + .4) near.push(q); });
      for (let d = .9; d <= want; d += .3) { const x = piv[0] + back[0] * d, y = piv[1] + back[1] * d, z = piv[2] + back[2] * d; if (near.some(q => y > q.y0 - .2 && y < q.y1 + .2 && pushOut(q, x, z, .22)) || y < (groundAt(x, z, y) ?? -1e9) + .25) { free = Math.max(.9, d - .35); break; } }
      cam.dist = free < cam.dist ? damp(cam.dist, free, 20, dt) : damp(cam.dist, free, 3, dt); eye = [piv[0] + back[0] * cam.dist + jx, piv[1] + back[1] * cam.dist + jy, piv[2] + back[2] * cam.dist]; dir = vNorm(vSub([v.x, cam.y + c.look, v.z], eye));
    }
    return { eye, dir, fov: cam.fov };
  };

  /* ---------- the shapes ---------- */
  const M = {}; let built = false;
  /* a skin over a row of cross sections, with smooth shading across gentle bends and crisp edges elsewhere */
  function loft(g, rows, colour) {
    const R2 = rows.length - 1, C = rows[0].length - 1, N = [];
    for (let i = 0; i < R2; i++) { N.push([]); for (let j = 0; j < C; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j], n = vCross(vSub(b, d), vSub(c, a)); N[i].push(vLen(n) > 1e-7 ? vNorm(n) : null); } }
    const at = (i, j, n) => { const s = [0, 0, 0]; for (const a of [i - 1, i]) for (const b of [j - 1, j]) { const m = N[a]?.[b]; if (m && vDot(m, n) > .8) { s[0] += m[0]; s[1] += m[1]; s[2] += m[2]; } } return vLen(s) ? vNorm(s) : n; };
    for (let i = 0; i < R2; i++) for (let j = 0; j < C; j++) {
      const n = N[i][j], col = colour(i, j); if (!n || !col) continue; const [hex, tint] = col, k = rgb(hex);
      for (const s of [1, -1]) { const id = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => { const p = rows[a][b], m = at(a, b, n); return g.vert(p[0] * s, p[1], p[2], m[0] * s, m[1], m[2], k, tint); }); s > 0 ? g.i.push(id[0], id[1], id[2], id[0], id[2], id[3]) : g.i.push(id[0], id[2], id[1], id[0], id[3], id[2]); }
    }
  }
  const PAINT = ['#ffffff', 1], BLACK = ['#17191b', 0], GLASS = ['#1f2a31', 0], SCREEN = ['#2c3a43', 0], TRIM = ['#0f1113', 0];
  const AX = [1.24, -1.22];
  function carBody(g) {
    /* z, half width, height of the waist, width at the glass, roof edge width and height, middle of the roof, underside */
    const K = [[-2.0, .74, .90, .70, .62, .93, .94, .40], [-1.93, .82, .97, .76, .66, 1.0, 1.02, .33], [-1.60, .868, 1.0, .80, .60, 1.45, 1.49, .27], [-.4, .875, .985, .815, .625, 1.53, 1.57, .25], [.28, .875, .97, .81, .61, 1.49, 1.53, .25],
      [1.02, .872, .95, .80, .74, .975, 1.0, .25], [1.62, .855, .88, .75, .66, .905, .925, .27], [1.9, .80, .76, .70, .60, .785, .80, .31], [2.0, .72, .66, .62, .52, .68, .69, .36]];
    const zs = new Set(K.map(k => k[0])); for (const c of AX) for (let i = 0; i <= 12; i++) zs.add(+(c + Math.cos(i / 12 * Math.PI) * .39).toFixed(3)); for (const z of [-1.24, -1.14, -.40, -.31, -.9, -.02]) zs.add(z);
    const Z = [...zs].sort((a, b) => a - b), rows = Z.map(z => {
      let i = 0; while (i < K.length - 2 && z > K[i + 1][0]) i++; const t = clamp((z - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1), [, w, waist, gw, rw, ry, top, un] = K[i].map((v, j) => lerp(v, K[i + 1][j], t));
      let low = un; for (const c of AX) { const d = .39 * .39 - (z - c) ** 2; if (d >= 0) low = Math.max(low, .315 + Math.sqrt(d)); }
      return [[.58, low, z], [w - .015, low, z], [w, lerp(low, waist, .3), z], [w, lerp(low, waist, .72), z], [w * .972, waist, z], [gw, waist + .02, z], [rw, ry, z], [rw * .62, lerp(ry, top, .8), z], [0, top, z]];
    });
    const mid = i => (Z[i] + Z[i + 1]) / 2;
    loft(g, rows, (i, j) => {
      const z = mid(i); if (j === 0) return BLACK; if (j === 1) return ['#202326', 0]; if (j < 5) return PAINT;
      if (j === 5) return z > -1.62 && z < 1.02 ? (z > -1.25 && z < -1.13) || (z > -.41 && z < -.30) ? TRIM : GLASS : PAINT;
      if (z > .28 && z < 1.02) return SCREEN; if (z < -1.60 && z > -1.93) return SCREEN; return PAINT;
    });
    for (const [r, s] of [[rows[0], -1], [rows[rows.length - 1], 1]]) for (let j = 0; j < r.length - 1; j++) { const a = r[j], b = r[j + 1], m = v => [-v[0], v[1], v[2]], col = j < 2 ? '#202326' : '#ffffff', t = j < 2 ? 0 : 1; s > 0 ? g.quad(m(a), a, b, m(b), col, t) : g.quad(a, m(a), m(b), b, col, t); }
    /* what you see through the wheel arches */
    g.box(-.60, .24, -1.9, .60, .72, 1.85, '#101214'); g.box(-.70, .5, -1.7, .70, .74, 1.7, '#101214');
    /* nose: grille, bumper opening, badge, number plate */
    g.box(-.46, .60, 1.96, .46, .70, 2.015, '#121416'); g.box(-.44, .645, 2.0, .44, .655, 2.022, '#aeb5b9'); g.box(-.52, .38, 1.98, .52, .50, 2.02, '#121416'); g.box(-.25, .50, 2.0, .25, .59, 2.03, '#f1f1ec'); g.box(-.20, .53, 2.02, .20, .56, 2.033, '#33383c');
    /* tail: plate, bumper, wiper, spoiler */
    g.box(-.25, .66, -2.03, .25, .76, -1.98, '#f1f1ec'); g.box(-.20, .69, -2.034, .20, .73, -2.0, '#33383c'); g.box(-.60, .42, -2.03, .60, .52, -1.97, '#202326'); g.box(-.55, 1.46, -1.74, .55, 1.50, -1.5, '#ffffff', 1);
    for (const s of [1, -1]) {
      const B = (x0, y0, z0, x1, y1, z1, c, t) => g.box(Math.min(x0 * s, x1 * s), y0, z0, Math.max(x0 * s, x1 * s), y1, z1, c, t);
      /* door gaps, handles, mirrors, roof rails */
      for (const z of [.62, -.36, -1.02]) B(.86, z < -.9 ? .74 : .34, z, .879, .97, z + .012, '#26292c'); B(.86, .335, -.8, .884, .40, .78, '#202326');
      for (const z of [-.24, -.94]) B(.872, .80, z, .895, .83, z + .17, '#ffffff', 1);
      g.rbox(s * .955, 1.03, .66, .19, .13, .10, .04, '#ffffff', 1); B(.80, .98, .63, .90, 1.01, .69, '#17191b'); B(.90, .975, .605, 1.03, 1.085, .612, '#9fb0ba'); B(.54, 1.53, -1.35, .57, 1.565, .15, '#8d959a');
    }
  }
  function carLamps(g) { for (const s of [1, -1]) { g.box(s > 0 ? .50 : -.74, .66, 1.9, s > 0 ? .74 : -.50, .73, 1.985, '#f7f6e8'); g.box(s > 0 ? .56 : -.68, .42, 1.98, s > 0 ? .68 : -.56, .48, 2.026, '#f2ecd2'); } }
  function carTail(g) { for (const s of [1, -1]) g.box(s > 0 ? .56 : -.77, .78, -2.01, s > 0 ? .77 : -.56, .93, -1.9, '#ffffff', 1); g.box(-.22, 1.455, -1.745, .22, 1.475, -1.735, '#ffffff', 1); }
  /* a round thing whose axle runs across the vehicle */
  const across = (g, x, y, z, r, w, col, seg = 20, tint = 0, r2 = r) => { g.xf = mMul(mTrans(x + w / 2, y, z), mRotZ(Math.PI / 2)); g.cyl(0, 0, 0, r, r2, w, col, tint, seg); g.xf = null; };
  function carWheel(g) {
    across(g, 0, 0, 0, .31, .19, '#1b1c1e', 22); for (const s of [1, -1]) { across(g, s * .092, 0, 0, .215, .012, '#6d757a', 20); across(g, s * .099, 0, 0, .19, .006, '#24272a', 20); across(g, s * .103, 0, 0, .055, .012, '#b9c0c4', 10); }
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) { g.xf = mMul(mRotX(i / 5 * TAU), mTrans(s * .103, .118, 0)); g.box(-.007, -.09, -.026, .007, .09, .026, '#c3cace'); g.xf = null; }
  }
  /* a rod between two points */
  const rod = (g, a, b, r, col, seg = 8, tint = 0) => { const y = vNorm(vSub(b, a)), x = vNorm(vCross(Math.abs(y[1]) > .9 ? [0, 0, 1] : [0, 1, 0], y)), z = vCross(x, y); g.xf = setMat(new Float32Array(16), x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, a[0], a[1], a[2], 1); g.cyl(0, 0, 0, r, r, vLen(vSub(b, a)), col, tint, seg); g.xf = null; };
  function ring(g, r, t, col, seg = 26, ts = 8) {
    const k = rgb(col), base = g.n; for (let i = 0; i <= seg; i++) for (let j = 0; j <= ts; j++) { const a = i / seg * TAU, b = j / ts * TAU, cy = Math.cos(a), cz = Math.sin(a), q = Math.cos(b), n = [Math.sin(b), cy * q, cz * q]; g.vert(n[0] * t, cy * r + n[1] * t, cz * r + n[2] * t, n[0], n[1], n[2], k, 0); }
    for (let i = 0; i < seg; i++) for (let j = 0; j < ts; j++) { const a = base + i * (ts + 1) + j, b = a + ts + 1; g.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  function bikeWheel(g) { ring(g, .272, .05, '#1a1b1d'); ring(g, .225, .014, '#c4cbcf', 22, 5); across(g, 0, 0, 0, .042, .13, '#8b9398', 10); across(g, .05, 0, 0, .12, .006, '#a9b0b4', 16); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, s = i % 2 ? .04 : -.04; rod(g, [s, Math.cos(a) * .03, Math.sin(a) * .03], [0, Math.cos(a + .25) * .225, Math.sin(a + .25) * .225], .0035, '#cfd5d8', 4); } }
  const FORK = { z: .47, y: .88, rake: .46 };
  function arc(g, cz, cy, r, a0, a1, w, col, tint, n = 9) { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n), P = (t, q, x) => [x, cy + Math.cos(t) * q, cz + Math.sin(t) * q], o = r + .008; g.quad(P(a, o, -w), P(b, o, -w), P(b, o, w), P(a, o, w), col, tint); g.quad(P(a, r, w), P(b, r, w), P(b, r, -w), P(a, r, -w), '#17191b'); for (const s of [1, -1]) { const q = [P(a, o, s * w), P(b, o, s * w), P(b, r, s * w), P(a, r, s * w)]; g.quad(...(s > 0 ? q.reverse() : q), col, tint); } } }
  function bikeBody(g) {
    const steel = '#8f979c', dark = '#1d2023', C = (a, b, r, c = dark, s) => rod(g, a, b, r, c, s);
    C([0, .84, .42], [0, .40, .30], .024); C([0, .84, .42], [0, .72, -.05], .022); for (const s of [1, -1]) { C([s * .09, .70, -.10], [s * .11, .60, -.72], .015); C([s * .08, .72, -.05], [s * .09, .34, -.14], .018); C([s * .1, .36, -.14], [s * .085, .32, -.66], .02); C([s * .125, .66, -.52], [s * .12, .34, -.63], .022, '#c2c8cb', 10); C([s * .13, .62, -.53], [s * .125, .42, -.60], .032, '#2a2d30', 8); C([s * .1, .31, .0], [s * .23, .31, .0], .016); }
    /* engine: crankcase, a finned cylinder and the covers */
    g.rbox(0, .37, .08, .22, .24, .38, .06, steel); across(g, .115, .37, .15, .10, .05, '#b7bec2', 18); across(g, -.115, .37, .12, .12, .05, '#b7bec2', 18); for (let i = 0; i < 6; i++) g.box(-.085, .50 + i * .034, .10, .085, .518 + i * .034, .28, i % 2 ? '#6b7277' : steel); g.rbox(0, .72, .19, .15, .06, .16, .02, '#b7bec2');
    /* tank: a rounded teardrop, wide at the front */
    const T = [[-.12, .07, .74, .84], [-.06, .115, .72, .875], [.08, .15, .71, .92], [.24, .155, .715, .935], [.36, .12, .73, .92], [.42, .06, .76, .87]], rows = T.map(([z, w, lo, hi]) => { const r = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, y = (lo + hi) / 2, h = (hi - lo) / 2; r.push([Math.sin(a) ** .8 * w, y - Math.cos(a) * h, z]); } return r; });
    loft(g, rows, (i, j) => j > 2 && j < 5 && i > 0 && i < 4 ? ['#2a2c2f', 0] : PAINT); across(g, 0, .0, 0, .001, .001, dark, 4); g.xf = mTrans(0, .925, .2); g.cyl(0, 0, 0, .035, .03, .018, '#c7cdd0', 0, 12); g.xf = null;
    /* seats, side panel, mudguard, tail */
    g.rbox(0, .795, -.27, .25, .085, .40, .04, '#2b201b', 0, 2); g.rbox(0, .845, -.60, .22, .07, .30, .034, '#2b201b', 0, 2); g.rbox(0, .56, -.22, .20, .18, .22, .05, '#ffffff', 1); arc(g, -.66, .32, .355, -1.75, .55, .075, '#ffffff', 1, 12);
    g.box(-.05, .60, -.995, .05, .66, -.95, '#1d2023'); g.box(-.10, .46, -1.0, .10, .56, -.985, '#f1f1ec'); C([.0, .80, -.75], [0, .60, -.95], .012); for (const s of [1, -1]) { C([s * .12, .66, -.55], [s * .12, .74, -.80], .011, '#c2c8cb'); g.rbox(s * .13, .62, -.90, .06, .04, .05, .018, '#d98324'); }
    /* one long pipe on the right */
    C([-.05, .60, .27], [-.12, .30, .30], .02, '#c9cfd2', 10); C([-.12, .30, .30], [-.14, .27, -.18], .02, '#c9cfd2', 10); C([-.15, .27, -.18], [-.17, .38, -.98], .042, '#d3d8db', 12);
  }
  /* drawn around the steering head: +y runs up the fork */
  function bikeFront(g) {
    const chrome = '#c2c8cb', dark = '#1d2023', len = .62; for (const s of [1, -1]) { rod(g, [s * .085, -len, 0], [s * .085, .05, 0], .019, chrome, 10); rod(g, [s * .085, -len - .02, 0], [s * .085, -len * .5, 0], .028, dark, 10); rod(g, [s * .08, .06, -.01], [s * .22, .15, -.05], .012, chrome, 8); rod(g, [s * .22, .15, -.05], [s * .37, .155, -.13], .012, chrome, 8); rod(g, [s * .27, .153, -.077], [s * .385, .155, -.138], .019, dark, 8); rod(g, [s * .27, .16, -.05], [s * .37, .155, -.075], .006, chrome, 5); rod(g, [s * .25, .15, -.06], [s * .32, .33, -.08], .006, dark, 5); g.xf = mTrans(s * .33, .35, -.08); g.rbox(0, 0, 0, .13, .08, .02, .01, dark); g.box(-.055, -.032, -.013, .055, .032, -.0105, '#a3b4be'); g.xf = null; g.rbox(s * .16, .0, .06, .05, .045, .05, .018, '#d98324'); }
    g.box(-.10, .03, -.03, .10, .06, .03, dark); g.box(-.10, -.12, -.03, .10, -.09, .03, dark); g.xf = mMul(mTrans(0, .0, .05), mRotX(Math.PI / 2 + .3)); g.cyl(0, 0, 0, .075, .098, .11, '#1d2023', 0, 18); g.xf = null; g.xf = mMul(mTrans(0, .10, .03), mRotX(-.5)); g.cyl(0, 0, 0, .05, .05, .04, '#c2c8cb', 0, 14); g.cyl(0, .041, 0, .043, .043, .002, '#f1f1ec', 0, 14); g.xf = null;
    arc(g, 0, -len, .345, -.95, .75, .06, '#ffffff', 1, 9); 
  }
  function bikeLamp(g) { g.xf = mMul(mTrans(0, .0, .05), mRotX(Math.PI / 2 + .3)); g.cyl(0, .112, 0, .088, .078, .012, '#fbf8e6', 0, 18); g.xf = null; }
  function build() {
    built = true; const flat = m => (m.paint = true, m);
    M.car = flat(R.mesh(carBody, -1, g => { g.box(-.86, .3, -1.95, .86, .95, 1.95, '#ffffff'); g.box(-.66, .95, -1.65, .66, 1.52, .6, '#ffffff'); })); M.carLamps = R.mesh(carLamps, -1, false); M.carTail = R.mesh(carTail, -1, false);
    M.carWheel = R.mesh(carWheel, -1, g => across(g, 0, 0, 0, .31, .19, '#ffffff', 10)); M.bike = flat(R.mesh(bikeBody, -1)); M.bikeFront = R.mesh(bikeFront, -1); M.bikeLamp = R.mesh(bikeLamp, -1, false); M.bikeWheel = R.mesh(bikeWheel, -1);
    M.bikeTail = R.mesh(g => g.rbox(0, .70, -.965, .11, .055, .05, .02, '#ffffff', 1), -1, false);
    /* tyre marks and smoke are ordinary shapes too, so any frame that draws R.put shows them */
    M.mark = R.mesh(g => g.quad([-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5], '#ffffff', 1), -1, false);
    M.puff = R.mesh(g => { const k = [1, 1, 1], S2 = 8, T2 = 5, b = g.n; for (let j = 0; j <= T2; j++) for (let i = 0; i <= S2; i++) { const a = i / S2 * TAU, e = j / T2 * Math.PI, p = [Math.sin(e) * Math.sin(a), Math.cos(e), Math.sin(e) * Math.cos(a)]; g.vert(...p, p[0] * .5, p[1] * .5 + .6, p[2] * .5, k, 1); } for (let j = 0; j < T2; j++) for (let i = 0; i < S2; i++) { const a = b + j * (S2 + 1) + i, c = a + S2 + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); } }, -1, false);
    /* levels from chin to crown, each running from the front round to the back; the visor is a band across the front */
    M.helmet = R.mesh(g => { const rows = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, r = Math.max(.001, Math.sin(a) ** .72), y = .20 - Math.cos(a) * .245, row = []; for (let j = 0; j <= 12; j++) { const b = j / 12 * Math.PI; row.push([Math.sin(b) * r * .205, y, Math.cos(b) * r * .235]); } rows.push(row); } loft(g, rows, (i, j) => i > 4 && i < 8 && j < 6 ? ['#22282d', 0] : PAINT); }, -1);
  }

  /* ---------- drawing ---------- */
  function bodyMat(v) {
    let m = mMul(mTrans(v.x, v.y, v.z), mRotY(v.yaw), mRotX(-v.slope), mRotZ(-v.bank)); if (v.kind === 'bike') { m = mMul(m, mRotZ(v.lean)); if (v.lift > 0) m = mMul(m, mTrans(0, 0, -v.spec.rear), mRotX(-v.lift), mTrans(0, 0, v.spec.rear)); }
    return m;
  }
  const hairSet = () => { const s = new Set(); if (typeof MESH !== 'undefined') for (const k in MESH) if (/^(hair|headset|cap|turban|santa)/.test(k)) s.add(MESH[k]); return s; };
  let hair = null;
  const DARK_TAIL = '#7c1219', BRIGHT = '#ff2a22';
  D.draw = (rider, eye = R.eyeNow) => {
    if (!built) build(); const night = R.env && R.env.night > .4;
    for (const v of vehicles) {
      if (v !== D.active && eye && Math.hypot(v.x - eye[0], v.z - eye[2]) > 260) continue; if (R.eyeM && !R.shows(v.x, v.z, v.y + 2, 3.2) && !R.sees(v.x, v.y + .8, v.z, 3)) continue; R.cast = R.inSun(v.x, v.z);
      const m0 = bodyMat(v), on = v === D.active, tail = v.brakeNow && on ? BRIGHT : DARK_TAIL, hood = on && cam.mode === 1;
      if (v.kind === 'car') {
        /* the wheels stay on the ground while the body moves on its springs */
        const m = mMul(m0, mTrans(0, v.heave + .0, 0), mRotX(-v.squat), mRotZ(-v.sway)); R.put(M.car, m, v.col); R.put(M.carLamps, m, '#ffffff', on || night ? .9 : .25); R.put(M.carTail, m, tail, v.brakeNow && on ? .95 : night ? .7 : .15);
        AX.forEach((z, i) => { for (const s of [1, -1]) R.put(M.carWheel, mMul(m0, mTrans(s * .755, .31, z), mRotY(i ? 0 : -v.delta), mRotX(i ? v.spinR : v.spinF)), '#ffffff'); });
      } else {
        const m = mMul(m0, mTrans(0, v.heave * .6, 0), mRotX(-v.squat * .6)), h = mMul(m, mTrans(0, FORK.y, FORK.z), mRotX(-FORK.rake), mRotY(-v.delta * (on ? .8 : 0) + (on ? 0 : -.35))); R.put(M.bike, m, v.col); R.put(M.bikeTail, m, tail, v.brakeNow && on ? .95 : .2); R.put(M.bikeFront, h, v.col); R.put(M.bikeLamp, h, '#ffffff', on || night ? .9 : .25);
        R.put(M.bikeWheel, mMul(h, mTrans(0, -.62, 0), mRotX(v.spinF)), '#ffffff'); R.put(M.bikeWheel, mMul(m0, mTrans(0, .32, -.66), mRotX(v.spinR)), '#ffffff'); if (on && rider && typeof drawChar === 'function') drawRider(v, rider, m, h, hood);
      }
    }
    R.cast = true; for (const q of tracks) if (q.on && (!eye || Math.abs(q.x - eye[0]) + Math.abs(q.z - eye[2]) < 120)) R.put(M.mark, q.m, q.col); for (const p of puffs) if (p.life > 0) { const t = 1 - p.life / p.span, r = p.r * (.5 + t) * Math.sin(Math.min(1, (1 - t) * 1.6) * Math.PI / 2); R.put(M.puff, mMul(mTrans(p.x, p.y, p.z), mScale(r, r * .8, r)), p.col, .35); }
  };
  /* the rider is posed upright at the origin and every piece is then moved with the bike, so leaning and wheelies carry the whole body */
  function drawRider(v, c, m, h, noHead) {
    if (!hair || !hair.size) hair = hairSet(); const inv = mPointInv(m), grip = s => inv(mPoint(h, s * .33, .17, -.11)), keep = {}; for (const k of ['x', 'y', 'z', 'yaw', 'speed', 'sit', 'act', 'pose', 'slide', 'roll', 'bank', 'air', 'crouch', 'push', 'squash', 'flinch', 'hideHead', 'tumble', 'carry', 'look']) keep[k] = c[k]; const hands = c.hand;
    Object.assign(c, { x: 0, y: .285, z: -.27, yaw: 0, speed: 0, sit: 1, act: 'use', pose: { wide: true }, slide: 0, roll: clamp(v.steer, -1, 1) * -.12, bank: 0, air: 0, crouch: 0, push: 0, squash: 0, flinch: 0, tumble: 0, carry: null, hideHead: noHead, look: { yaw: clamp(-v.steer * .45, -.6, .6), pitch: clamp(v.lift * .7, 0, .5) }, hand: { L: { k: 1, p: grip(1) }, R: { k: 1, p: grip(-1) } } });
    const real = R.put, move = (q, w) => [m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12] * w, m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13] * w, m[2] * q[0] + m[6] * q[1] + m[10] * q[2] + m[14] * w];
    R.put = function (mesh, a, col, glow) {
      if (hair.has(mesh)) return; let b;
      if (a[15] > 1.5) { const A = move([a[0], a[1], a[2]], 1), E = move([a[4], a[5], a[6]], 1), B = move([a[8], a[9], a[10]], 1), X = move([a[12], a[13], a[14]], 0); b = setMat(newMat(), ...A, a[3], ...E, a[7], ...B, a[11], ...X, a[15]); } else b = mMul2(m, a);
      real.call(R, mesh, b, col, glow); if (mesh === MESH.head || mesh === MESH.headL || mesh === MESH.headF) real.call(R, M.helmet, b, v.helmet || '#e4002b');
    };
    try { drawChar(c, D.time, false); } finally { delete R.put; if (R.put !== real) R.put = real; }
    for (const k of ['eye', 'chest', 'top', 'handPos']) if (c[k]) c[k] = move(c[k], 1); Object.assign(c, keep); c.hand = hands; c.x = v.x; c.z = v.z; c.y = v.y; c.yaw = v.yaw;
  }
  const mPointInv = m => p => { const d = [p[0] - m[12], p[1] - m[13], p[2] - m[14]]; return [m[0] * d[0] + m[1] * d[1] + m[2] * d[2], m[4] * d[0] + m[5] * d[1] + m[6] * d[2], m[8] * d[0] + m[9] * d[1] + m[10] * d[2]]; };

  /* tyre marks and smoke, from fixed pools */
  const tracks = Array.from({ length: 420 }, () => ({ on: false, x: 0, z: 0, m: new Float32Array(16), col: '#3a3c3e' })), puffs = Array.from({ length: 90 }, () => ({ life: 0 })); let trackI = 0, puffI = 0, puffT = 0; const last = [null, null];
  D.markCol = '#3b3d3f';
  function marks(v, dt) {
    const s = v.spec, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), hard = v.surface === 'road' || v.surface === 'tile', wear = !v.air && v.slip > 1.6; puffT -= dt; const sides = s.half ? [-s.half, s.half] : [0];
    sides.forEach((b, i) => {
      const x = v.x - fx * s.rear - fz * b, z = v.z - fz * s.rear + fx * b, y = v.hs[2 + (i && 1)]; if (!wear || !hard) last[i] = null; else if (!last[i]) last[i] = [x, y, z];
      else { const p = last[i], dx = x - p[0], dz = z - p[2], l = Math.hypot(dx, dz); if (l > .55) { if (l < 3 && Math.abs(y - p[1]) < .4) { const q = tracks[trackI++ % tracks.length]; q.on = true; q.x = x; q.z = z; q.col = D.markCol; q.m.set(mMul(mTrans((x + p[0]) / 2, (y + p[1]) / 2 + .012 + (trackI % 5) * .0012, (z + p[2]) / 2), mRotY(Math.atan2(dx, dz)), mRotX(-Math.atan2(y - p[1], l)), mScale(s.half ? .17 : .09, 1, l + .05))); } last[i] = [x, y, z]; } }
      if (wear && puffT <= 0 && v.slip > (hard ? 2.6 : 1.2)) { const p = puffs[puffI++ % puffs.length]; p.span = p.life = rand(.35, .8); p.x = x + rand(-.3, .3); p.z = z + rand(-.3, .3); p.y = y + rand(.05, .22); p.vx = v.vx * .25 + rand(-.5, .5); p.vz = v.vz * .25 + rand(-.5, .5); p.r = rand(.08, .2) * (s.half ? 1 : .75) * clamp(v.slip / 5, .7, 1.3); p.col = pick(hard ? ['#b9bdbf', '#c6cacb', '#d3d6d7'] : ['#a8946f', '#b79f7d']); }
    });
    if (puffT <= 0) puffT = .018;
  }
  D.clearMarks = () => { for (const t of tracks) t.on = false; for (const p of puffs) p.life = 0; };

  /* ---------- controls ---------- */
  const keys = new Set(), MAP = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'slide', ShiftLeft: 'wheelie', ShiftRight: 'wheelie' };
  const fingers = new Map(); let hud = null, wheelEl, kmhEl, noteEl, btns = {}, noteT = 0;
  function readInput(dt) {
    if (!D.active || D.auto) return; if (D.paused) { input.gas = input.brake = 0; input.slide = input.wheelie = false; return; } const k = n => [...keys].some(c => MAP[c] === n), f = n => { for (const q of fingers.values()) if (q.on === n) return true; return false; };
    let steer = (k('right') ? 1 : 0) - (k('left') ? 1 : 0); for (const q of fingers.values()) if (q.on === 'steer') { const r = clamp((q.x - q.sx) / 72, -1, 1); steer = Math.sign(r) * Math.abs(r) ** 1.35; } input.steer = steer;
    const brake = k('brake') || f('brake'); input.slide = k('slide') || f('slide'); input.wheelie = D.active.kind === 'bike' && (k('wheelie') || f('wheelie'));
    /* on a phone one thumb does it all, so Drift and Wheelie also give gas */
    const gas = k('gas') || f('gas') || ((f('slide') || f('wheelie') || k('wheelie')) && !brake); input.gas = damp(input.gas, gas ? 1 : 0, gas ? 7 : 14, dt); if (!gas && input.gas < .02) input.gas = 0; input.brake = brake ? Math.min(1, input.brake + dt * 5) : 0;
  }
  const CSS = `
#dv{position:fixed;inset:0;z-index:4;touch-action:none;-webkit-user-select:none;user-select:none;font:700 15px/1 Barlow,system-ui,sans-serif;color:#fff;--l:env(safe-area-inset-left,0px);--r:env(safe-area-inset-right,0px);--b:env(safe-area-inset-bottom,0px);--t:env(safe-area-inset-top,0px)}
#dv[hidden]{display:none}#dv button{position:absolute;border:0;border-radius:50%;padding:0;min-height:0;width:64px;height:64px;font:700 14px/1.05 Barlow,system-ui,sans-serif;color:#fff;background:#1b2127b8;box-shadow:0 0 0 2px #ffffff59;touch-action:none;cursor:pointer;display:grid;place-items:center;pointer-events:none}
#dv button.on{background:#fff;color:#1b2127}#dv .gas{width:92px;height:92px;right:calc(18px + var(--r));bottom:calc(20px + var(--b));background:#0a72c2d9;font-size:18px}#dv .brake{width:76px;height:76px;right:calc(122px + var(--r));bottom:calc(16px + var(--b));font-size:15px}
#dv .slide{width:70px;height:70px;right:calc(24px + var(--r));bottom:calc(124px + var(--b));background:#e4002bd9}#dv .wheelie{width:70px;height:70px;right:calc(110px + var(--r));bottom:calc(104px + var(--b));background:#d98a00e6}
#dv .sm{pointer-events:auto;width:auto;min-width:48px;height:44px;border-radius:8px;padding:0 12px;top:calc(12px + var(--t))}#dv .out{right:calc(12px + var(--r))}#dv .view{right:calc(94px + var(--r))}#dv .reset{right:calc(166px + var(--r))}#dv .horn{left:calc(18px + var(--l));bottom:calc(150px + var(--b));top:auto}
#dvs{position:absolute;left:50%;bottom:calc(14px + var(--b));transform:translateX(-50%);text-align:center;text-shadow:0 1px 5px #000a;pointer-events:none}#dvs b{display:block;font:800 46px/.9 "Barlow Condensed",Barlow,system-ui,sans-serif;font-variant-numeric:tabular-nums}
#dvn{position:absolute;left:50%;top:24%;transform:translateX(-50%);background:#e4002b;border-radius:6px;padding:8px 16px;font:800 30px/1 "Barlow Condensed",Barlow,system-ui,sans-serif;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap}#dvn.on{opacity:1}
#dvw{position:absolute;left:calc(26px + var(--l));bottom:calc(34px + var(--b));width:172px;height:64px;border-radius:32px;background:#1b21276b;box-shadow:0 0 0 2px #ffffff59;pointer-events:none}#dvw::before,#dvw::after{content:"";position:absolute;top:22px;border:10px solid transparent}#dvw::before{left:6px;border-right-color:#fffc}#dvw::after{right:6px;border-left-color:#fffc}#dvw i{position:absolute;left:50%;top:50%;width:56px;height:56px;margin:-28px;border-radius:50%;background:#fff}
#dv:not(.th) :is(.gas,.brake,.slide,.wheelie,.horn,#dvw){display:none}#dv:not(.bk) .wheelie{display:none}#dvh{position:absolute;left:calc(12px + var(--l));bottom:calc(14px + var(--b));background:#1b2127b8;border-radius:6px;padding:8px 11px;font-weight:600;font-size:14px;line-height:1.35;max-width:min(420px,38vw)}#dv.th #dvh{display:none}
@media(orientation:portrait){#dv.th #dvs{bottom:auto;top:calc(70px + var(--t))}#dvw{width:150px;left:calc(16px + var(--l))}#dv .gas{right:calc(14px + var(--r))}#dv .brake{right:calc(112px + var(--r));width:70px;height:70px}}`;
  function makeHud() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); hud = document.createElement('div'); hud.id = 'dv'; hud.hidden = true;
    const B = (cls, label, aria) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; b.setAttribute('aria-label', aria || label); hud.append(b); return b; };
    btns = { gas: B('gas', 'Gas'), brake: B('brake', 'Brake', 'Brake, then reverse'), slide: B('slide', 'Drift'), wheelie: B('wheelie', 'Wheelie') };
    for (const [c, l, a, f] of [['sm out', 'Get out', '', () => D.exit()], ['sm view', 'View', 'Change the camera', () => { cam.mode ^= 1; }], ['sm reset', 'Reset', 'Back to the road', () => D.rescue()], ['sm horn', 'Horn', '', () => Sound.horn()]]) { const b = B(c, l, a); b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', e => { e.stopPropagation(); f(); b.blur(); }); }
    const add = (tag, id) => { const e = document.createElement(tag); e.id = id; hud.append(e); return e; }; const sp = add('div', 'dvs'); kmhEl = document.createElement('b'); sp.append(kmhEl, 'km/h'); noteEl = add('div', 'dvn'); noteEl.setAttribute('role', 'status'); wheelEl = add('div', 'dvw').appendChild(document.createElement('i')); D.hint = add('div', 'dvh'); document.body.append(hud);
    /* a thumb may slide from Gas to Drift or Wheelie without lifting */
    const over = q => { let best = null, bd = 1.25; for (const n in btns) { const r = btns[n].getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(q.x - r.left - r.width / 2, q.y - r.top - r.height / 2) / (r.width / 2); if (d < bd) { bd = d; best = n; } } return best; };
    hud.addEventListener('pointerdown', e => { if (D.paused) return; Sound.start(); const q = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, on: null }; const t = e.pointerType !== 'mouse'; if (t) hud.classList.add('th'); try { hud.setPointerCapture(e.pointerId); } catch { } q.on = t && over(q) || (t && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .3 ? 'steer' : 'look'); q.pedal = !!btns[q.on]; fingers.set(e.pointerId, q); e.preventDefault(); });
    hud.addEventListener('pointermove', e => { const q = fingers.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; if (q.pedal) q.on = over(q) || q.on; else if (q.on === 'look') { cam.lookX = clamp(cam.lookX + dx * .006, -3.1, 3.1); cam.lookY = clamp(cam.lookY + dy * -.004, -.8, .25); cam.idle = 0; } });
    const up = e => fingers.delete(e.pointerId); hud.addEventListener('pointerup', up); hud.addEventListener('pointercancel', up); hud.addEventListener('contextmenu', e => e.preventDefault()); hud.addEventListener('touchend', e => { if (e.cancelable && !e.target.closest('.sm')) e.preventDefault(); }, { passive: false });
    if (matchMedia('(pointer: coarse)').matches) hud.classList.add('th');
  }
  function showHud(on) {
    if (typeof document === 'undefined') return; if (!hud) makeHud(); hud.hidden = !on; fingers.clear(); keys.clear(); if (!on) return; const bike = D.active.kind === 'bike'; hud.classList.toggle('bk', bike);
    D.hint.textContent = 'W gas, S brake, A and D steer. Hold Space to drift' + (bike ? ', Shift for a wheelie' : '') + '. C view, H horn, R reset, E get out.';
  }
  const say = t => { if (!noteEl) return; noteEl.textContent = t; noteEl.className = 'on'; noteT = D.time + 1.7; };
  let shown = -1;
  function paintHud() {
    if (hud.hidden) return; const k = Math.round(D.kmh); if (k !== shown) { shown = k; kmhEl.textContent = k; } if (noteT && D.time > noteT) { noteEl.className = ''; noteT = 0; }
    for (const n in btns) btns[n].classList.toggle('on', [...fingers.values()].some(q => q.on === n)); wheelEl.style.transform = `translateX(${(D.active ? input.steer : 0) * 54}px)`;
  }
  if (typeof addEventListener === 'function') {
    addEventListener('keydown', e => {
      if (!D.active || D.paused || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const c = e.code; if (MAP[c]) { keys.add(c); e.preventDefault(); e.stopImmediatePropagation(); if (hud) hud.classList.remove('th'); return; } if (e.repeat) return;
      const f = { KeyC: () => { cam.mode ^= 1; }, KeyH: () => Sound.horn(), KeyR: () => D.rescue(), KeyE: () => D.exit(), Enter: () => D.exit() }[c]; if (f) { f(); e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    addEventListener('keyup', e => keys.delete(e.code), true); addEventListener('blur', () => { keys.clear(); fingers.clear(); });
  }

  /* ---------- sound: an engine, tyres and wind, all made here ---------- */
  const Sound = (() => {
    let ctx = null, n = null; const S2 = {};
    const noise = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
    S2.start = () => { try {
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = (typeof Snd !== 'undefined' && Snd.ctx) || new C(); const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
        n = { out: gain(0, ctx.destination) }; n.eng = gain(0, n.out); n.lp = filt('lowpass', 500, .8, n.eng); n.osc = [['sawtooth', 1, .5], ['square', .5, .35], ['sawtooth', 2.01, .16]].map(([type, k, v]) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = 40 * k; o.connect(gain(v, n.lp)); o.start(); return [o, k]; });
        /* the single cylinder thump of the bike */
        n.thump = gain(0, n.lp); n.am = ctx.createOscillator(); n.am.type = 'sawtooth'; n.am.connect(n.thump.gain); n.am.start(); noise().connect(n.thump);
        const w = noise(); n.skid = gain(0, n.out); w.connect(filt('bandpass', 1150, 3.5, n.skid)); n.dust = gain(0, n.out); w.connect(filt('lowpass', 420, .5, n.dust)); n.wind = gain(0, n.out); w.connect(filt('bandpass', 520, .4, n.wind)); }
      if (ctx.state === 'suspended') ctx.resume(); } catch { n = null; } };
    const to = (p, v, t = .05) => p.setTargetAtTime(v, ctx.currentTime, t);
    S2.tick = v => { if (!n) return; const live = v && !D.paused; to(n.out.gain, live ? D.vol * .55 : 0, .08); if (!live) return; const bike = v.kind === 'bike', r = v.rpm, f = bike ? 26 + r * 92 : 34 + r * 118, g = v.gasNow || 0; for (const [o, k] of n.osc) to(o.frequency, f * k, .04); to(n.am.frequency, f * .5); to(n.thump.gain, bike ? .5 : .12); to(n.lp.frequency, 260 + r * 1500 + g * 700); to(n.eng.gain, .13 + g * .13 + r * .06); const sp = Math.hypot(v.vx, v.vz), hard = v.surface === 'road' || v.surface === 'tile', k = clamp((v.slip - 1.2) / 5, 0, 1); to(n.skid.gain, hard ? k * .55 : 0, .04); to(n.dust.gain, v.air ? 0 : hard ? sp * .003 : clamp(sp * .03, 0, .5)); to(n.wind.gain, clamp(sp / 40, 0, 1) ** 2 * .35); };
    const blip = (f, dur, vol, type = 'square') => { if (!n) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + dur - .05); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g).connect(n.out); o.start(t); o.stop(t + dur); };
    S2.horn = () => { S2.start(); const b = D.active && D.active.kind === 'bike'; blip(b ? 520 : 415, .38, .14); blip(b ? 655 : 520, .38, .12); };
    S2.crash = hard => { if (!n) return; const g = ctx.createGain(), f = ctx.createBiquadFilter(), s = noise(), t = ctx.currentTime, v = clamp(hard / 14, .12, .9); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(140, t + .35); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .45); s.connect(f).connect(g).connect(n.out); s.stop(t + .5); };
    return S2;
  })();
  D.say = say; D.horn = () => Sound.horn(); D.advance = advance; D.readGround = readGround; D.mesh = M;
  return D;
})();
if (typeof module !== 'undefined') module.exports = Drive;
