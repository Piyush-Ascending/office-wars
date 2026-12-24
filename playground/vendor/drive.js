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
   Drive.drawRider = (v, rider, bike, bars, noHead) => ... replaces the rider with another kind of character.
   Getting in:  v = Drive.near(x, y, z);  if (v) Drive.enter(v);   Drive.onExit = spot => put the player at spot. */
const Drive = (() => {
  const G = 9.81, STEP_UP = .35;

  /* ---------- what each vehicle is like: sizes in metres from the real ones, no maker's names or badges on them ---------- */
  const CAR = {
    kind: 'car', cg: .5, drag: .42, roll: 130, grip: 1.05, stiff: 9, steer: .62, steerIn: 3.6, steerBack: 6, counter: .75, slideMax: .66, loose: .56, hop: 0,
    gears: [9, 16, 24, 33, 46], voice: { low: 36, range: 122, thump: .12, whine: 0, eng: 1 }, exit: 1.3,
  };
  const BIKE = {
    kind: 'bike', cg: .62, half: 0, drag: .33, roll: 22, grip: 1.08, stiff: 9, steer: .55, steerIn: 3.4, steerBack: 5, counter: .8, slideMax: .5, loose: .40, hop: 1,
    gears: [8, 14, 21, 28, 38], voice: { low: 26, range: 92, thump: .5, whine: 0, eng: 1 }, camera: { back: 3.9, up: 1.8, look: 1.15 }, exit: .85,
    circles: [[.66, .33], [0, .36], [-.62, .33]], long: 1.03, side: .36, height: 1.2,
  };
  /* wheel, wheelR: tyre radius. track: the middle of a tyre from the centre line. tyre: its width. driver.hip is where the hips go, on the right as in India; wheel.at the middle of the steering wheel, tilt from upright.
     seat: [height of the seat's surface, how far forward the rider sits]. grips are measured from the steering head, [out, up along the fork, forward]. pegs: [out, up, forward] */
  const SPEC = {
    wagon: { ...CAR, name: 'Wagon R', mass: 845, spin: 1150, front: 1.128, rear: 1.307, half: .71, track: .71, tyre: .165, wheel: .293, power: 61e3, push: 3100, top: 45, brake: 7900, grip: 1.0, circles: [[1.02, .80], [0, .81], [-1.02, .80]], long: 1.8275, side: .81, height: 1.675, driver: { hip: [-.35, .64, -.22], wheel: { at: [-.35, .93, .22], tilt: .5, r: .175 }, eye: [-.35, 1.32, -.13] } },
    swift: { ...CAR, name: 'Swift', mass: 920, spin: 1230, front: 1.13, rear: 1.32, half: .765, track: .765, tyre: .185, wheel: .311, power: 61e3, push: 3300, top: 46, brake: 9300, grip: 1.08, circles: [[1.06, .86], [0, .865], [-1.06, .86]], long: 1.93, side: .8675, height: 1.52, driver: { hip: [-.36, .52, -.24], wheel: { at: [-.36, .82, .22], tilt: .42, r: .175 }, eye: [-.36, 1.18, -.15] } },
    brezza: { ...CAR, name: 'Vitara Brezza', mass: 1130, spin: 1650, front: 1.168, rear: 1.332, half: .775, track: .775, tyre: .215, wheel: .332, power: 77e3, push: 4000, top: 46.4, brake: 10800, grip: 1.03, circles: [[1.10, .89], [0, .895], [-1.10, .89]], long: 1.9975, side: .895, height: 1.685, camera: { back: 5.9, up: 2.1, look: 1.15 }, driver: { hip: [-.37, .68, -.22], wheel: { at: [-.37, .98, .24], tilt: .44, r: .18 }, eye: [-.37, 1.34, -.13] } },
    fortuner: { ...CAR, name: 'Fortuner', mass: 2130, spin: 4300, front: 1.408, rear: 1.337, half: .78, track: .78, tyre: .265, wheel: .388, power: 150e3, push: 8600, top: 50, brake: 19500, grip: 1.0, roll: 260, drag: .62, circles: [[1.47, .92], [.5, .9275], [-.5, .9275], [-1.47, .92]], long: 2.3975, side: .9275, height: 1.835, camera: { back: 6.6, up: 2.3, look: 1.3 }, driver: { hip: [-.39, .84, -.02], wheel: { at: [-.39, 1.14, .46], tilt: .42, r: .19 }, eye: [-.39, 1.50, .07] } },
    pulsar: { ...BIKE, name: 'Pulsar 150', mass: 215, spin: 84, front: .66, rear: .66, wheel: .296, wheelR: .306, tyre: .085, tyreR: .10, power: 9.9e3, push: 900, top: 30.6, brake: 1900, hop: .82, voice: { ...BIKE.voice, low: 30, range: 105, thump: .42 }, long: 1.0275, side: .3825, height: 1.06, fork: { y: .86, rake: .47 }, grips: [.31, .198, -.015], seat: [.785, -.20], pegs: [.20, .33, -.14], tuck: .25 },
    r3: { ...BIKE, name: 'YZF-R3', mass: 239, spin: 92, front: .70, rear: .68, wheel: .293, wheelR: .314, tyre: .11, tyreR: .14, power: 28e3, push: 1500, top: 50, brake: 2700, grip: 1.25, stiff: 10, steerIn: 4, steerBack: 6, gears: [16, 24, 32, 41, 52], voice: { ...BIKE.voice, low: 42, range: 190, thump: .22 }, long: 1.045, side: .365, height: 1.14, fork: { y: .84, rake: .436 }, grips: [.30, .148, -.058], seat: [.78, -.24], pegs: [.20, .38, -.30], tuck: .8 },
    h2r: { ...BIKE, name: 'Ninja H2R', mass: 286, spin: 104, front: .74, rear: .71, wheel: .288, wheelR: .339, tyre: .12, tyreR: .19, power: 215e3, push: 3050, top: 95, brake: 3700, grip: 1.45, stiff: 12, steerIn: 4.6, steerBack: 7, drag: .24, hop: 1.15, gears: [33, 48, 62, 76, 97], voice: { low: 55, range: 270, thump: .06, whine: .35, eng: 1.1 }, long: 1.035, side: .385, height: 1.16, fork: { y: .84, rake: .438 }, grips: [.30, .124, -.076], seat: [.83, -.26], pegs: [.20, .40, -.34], tuck: 1 },
    electric: { ...BIKE, name: 'Electric', mass: 185, spin: 76, front: .69, rear: .66, wheel: .288, wheelR: .304, tyre: .09, tyreR: .11, power: 6e3, push: 900, top: 23.6, brake: 1700, hop: .8, gears: null, voice: { low: 0, range: 0, thump: 0, whine: 1, eng: 0 }, long: 1.01, side: .38, height: 1.12, fork: { y: .88, rake: .44 }, grips: [.33, .21, -.046], seat: [.814, -.22], pegs: [.20, .34, -.16], tuck: .12 },
    scooter: { ...BIKE, name: 'Activa', mass: 173, spin: 64, front: .66, rear: .60, wheel: .233, wheelR: .217, tyre: .09, tyreR: .09, power: 5.8e3, push: 640, top: 23.3, brake: 1400, grip: 1.0, hop: .62, gears: null, voice: { low: 34, range: 66, thump: .34, whine: 0, eng: .8 }, circles: [[.56, .32], [0, .33], [-.55, .32]], long: .9165, side: .3485, height: 1.156, fork: { y: .90, rake: .47 }, grips: [.30, .126, -.027], seat: [.764, -.20], pegs: [.10, .30, .12], tuck: 0, floor: true },
  };
  for (const k in SPEC) { const s = SPEC[k], f = s.fork; if (f) { f.len = (f.y - s.wheel) / Math.cos(f.rake); f.z = s.front - f.len * Math.sin(f.rake); } }
  const PLAIN = { car: 'swift', bike: 'pulsar', classic: 'pulsar' };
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
  /* model: a name from SPEC, or just 'car' or 'bike' */
  D.add = (model, x, z, yaw = 0, col = '#c9ced1', y = 0) => {
    model = PLAIN[model] || model; const v = {
      model, kind: SPEC[model].kind, spec: SPEC[model], col, x, z, yaw, y: groundAt(x, z, y) ?? y, vx: 0, vz: 0, vy: 0, w: 0, vf: 0, vs: 0, steer: 0, delta: 0, air: false,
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
      if (up) { const to2 = s.hop * (.44 + .2 * gas) * (1 - .35 * Math.abs(v.steer)) + Math.sin(D.time * 2.3) * .035; v.liftV += ((to2 - v.lift) * 15 - v.liftV * 5.5) * dt; }
      else v.liftV -= (v.lift > 0 ? (7.5 + (brake > .1 ? 14 : 0)) : 0) * dt;
      v.lift += v.liftV * dt; if (v.lift <= 0) { if (v.liftV < -.9) { v.squatV += v.liftV * .35; tell('drop', { v }); } v.lift = 0; v.liftV = Math.max(0, v.liftV); }
    } else spring('sway', 'swayV', clamp(-v.latG * .0085, -.09, .09), 9, .5);

    walls(v);
    fx = Math.sin(v.yaw); fz = Math.cos(v.yaw); v.vf = v.vx * fx + v.vz * fz; v.vs = -v.vx * fz + v.vz * fx;
    v.slip = v.air ? 0 : Math.max(Math.abs(v.vs) * smooth((Math.abs(v.vs) - 1) / 2), slide && gas < .15 ? speed * .8 : 0, brake > .8 && speed > 5 ? 2.2 : 0);
    v.spinF += v.vf * dt / s.wheel; v.spinR += (slide && gas < .15 ? 0 : v.vf + (drifting ? gas * 6 : 0)) * dt / (s.wheelR || s.wheel); v.gasNow = gas; v.brakeNow = brake > .05 || (slide && gas < .15);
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
    const s = Math.abs(v.vf), tops = v.spec.gears;
    /* a scooter's belt drive and an electric motor have no gears: the note follows the speed */
    if (!tops) { v.rpm = damp(v.rpm, clamp(s / v.spec.top, 0, 1) * .62 + (v.gasNow || 0) * .38, 5, dt); return; }
    if (s > tops[v.gear - 1] * .93 && v.gear < 5 && !v.reverse) v.gear++; else if (v.gear > 1 && s < tops[v.gear - 2] * .68) v.gear--;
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
      const m = bodyMat(v), p = bike ? mPoint(m, 0, v.spec.seat[0] + .67, .02) : mPoint(m, 0, ...v.spec.eye), a = v.yaw - cam.lookX, q = v.slope * .8 + (bike ? v.lift * .4 : 0) - .06 + cam.lookY;
      eye = [p[0], p[1] + jy, p[2]]; dir = [Math.sin(a) * Math.cos(q), Math.sin(q), Math.cos(a) * Math.cos(q)];
    } else {
      const a = cam.yaw - cam.lookX, tilt = clamp(.17 + v.slope * -.55 - cam.lookY, -.12, 1.1), want = c.back * (port ? 1.12 : 1) + speed * .028, piv = [v.x, cam.y + c.look + .25, v.z], back = [-Math.sin(a) * Math.cos(tilt), Math.sin(tilt), -Math.cos(a) * Math.cos(tilt)];
      let free = want; const near = []; nearSolids(v.x + back[0] * want / 2, v.z + back[2] * want / 2, want / 2 + .5, q => { if (q.y1 > v.y + .4) near.push(q); });
      for (let d = .9; d <= want; d += .3) { const x = piv[0] + back[0] * d, y = piv[1] + back[1] * d, z = piv[2] + back[2] * d; if (near.some(q => y > q.y0 - .2 && y < q.y1 + .2 && pushOut(q, x, z, .22)) || y < (groundAt(x, z, y) ?? -1e9) + .25) { free = Math.max(.9, d - .35); break; } }
      cam.dist = free < cam.dist ? damp(cam.dist, free, 20, dt) : damp(cam.dist, free, 3, dt); eye = [piv[0] + back[0] * cam.dist + jx, piv[1] + back[1] * cam.dist + jy, piv[2] + back[2] * cam.dist]; dir = vNorm(vSub([v.x, cam.y + c.look, v.z], eye));
    }
    return { eye, dir, fov: cam.fov };
  };

  /* ---------- small shapes of its own: tyre marks and smoke. The vehicles themselves are in vehicles/ ---------- */
  const M = {}; let built = false;
  function build() {
    built = true;
    M.mark = R.mesh(g => g.quad([-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5], '#ffffff', 1), -1, false);
    M.puff = R.mesh(g => { const k = [1, 1, 1], S2 = 8, T2 = 5, b = g.n; for (let j = 0; j <= T2; j++) for (let i = 0; i <= S2; i++) { const a = i / S2 * TAU, e = j / T2 * Math.PI, p = [Math.sin(e) * Math.sin(a), Math.cos(e), Math.sin(e) * Math.cos(a)]; g.vert(...p, p[0] * .5, p[1] * .5 + .6, p[2] * .5, k, 1); } for (let j = 0; j < T2; j++) for (let i = 0; i < S2; i++) { const a = b + j * (S2 + 1) + i, c = a + S2 + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); } }, -1, false);
  }

  function bodyMat(v) {
    let m = mMul(mTrans(v.x, v.y, v.z), mRotY(v.yaw), mRotX(-v.slope), mRotZ(-v.bank)); if (v.kind === 'bike') { m = mMul(m, mRotZ(v.lean)); if (v.lift > 0) m = mMul(m, mTrans(0, 0, -v.spec.rear), mRotX(-v.lift), mTrans(0, 0, v.spec.rear)); }
    return m;
  }
  /* where every part of a vehicle is now, as column-major matrices:
     ground (follows the road), body (moves on its springs), car: steer (the steering wheel), wheelFL FR RL RR; bike: front (turns with the bars), wheelF wheelR */
  D.pose = v => {
    const m0 = bodyMat(v), s = v.spec, on = v === D.active, p = { ground: m0 };
    if (v.kind === 'car') {
      const m = p.body = mMul(m0, mTrans(0, v.heave, 0), mRotX(-v.squat), mRotZ(-v.sway)), w = s.driver.wheel; p.steer = mMul(m, mTrans(...w.at), mRotX(-w.tilt), mRotZ(v.delta * 5));
      for (const [n, z, st, sp, r] of [['wheelF', s.front, -v.delta, v.spinF, s.wheel], ['wheelR', -s.rear, 0, v.spinR, s.wheelR || s.wheel]]) for (const e of [1, -1]) p[n + (e > 0 ? 'L' : 'R')] = mMul(m0, mTrans(e * s.track, r, z), mRotY(st + (e < 0 ? Math.PI : 0)), mRotX(e * sp));
    } else {
      const f = s.fork, m = p.body = mMul(m0, mTrans(0, v.heave * .6, 0), mRotX(-v.squat * .6)); p.front = mMul(m, mTrans(0, f.y, f.z), mRotX(-f.rake), mRotY(on ? -v.delta * .8 : -.35));
      p.wheelF = mMul(p.front, mTrans(0, -f.len, 0), mRotX(v.spinF)); p.wheelR = mMul(m0, mTrans(0, s.wheelR || s.wheel, -s.rear), mRotX(v.spinR));
    }
    return p;
  };
  D.draw = (rider, eye = R.eyeNow) => {
    if (!built) build(); const v = D.active;
    if (v && rider && D.drawRider) { const p = D.pose(v); D.drawRider(v, rider, p.body, v.kind === 'car' ? p.steer : p.front, cam.mode === 1); }
    R.cast = true; for (const q of tracks) if (q.on && (!eye || Math.abs(q.x - eye[0]) + Math.abs(q.z - eye[2]) < 120)) R.put(M.mark, q.m, q.col); for (const p of puffs) if (p.life > 0) { const t = 1 - p.life / p.span, r = p.r * (.5 + t) * Math.sin(Math.min(1, (1 - t) * 1.6) * Math.PI / 2); R.put(M.puff, mMul(mTrans(p.x, p.y, p.z), mScale(r, r * .8, r)), p.col, .35); }
  };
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
        const w = noise(); n.skid = gain(0, n.out); w.connect(filt('bandpass', 1150, 3.5, n.skid)); n.whine = gain(0, n.out); n.hum = [['triangle', 1], ['sine', 2.02]].map(([type, k]) => { const o = ctx.createOscillator(); o.type = type; o.connect(n.whine); o.start(); return [o, k]; }); n.dust = gain(0, n.out); w.connect(filt('lowpass', 420, .5, n.dust)); n.wind = gain(0, n.out); w.connect(filt('bandpass', 520, .4, n.wind)); }
      if (ctx.state === 'suspended') ctx.resume(); } catch { n = null; } };
    const to = (p, v, t = .05) => p.setTargetAtTime(v, ctx.currentTime, t);
    S2.tick = v => { if (!n) return; const live = v && !D.paused; to(n.out.gain, live ? D.vol * .55 : 0, .08); if (!live) return; const q = v.spec.voice, r = v.rpm, f = Math.max(20, q.low + r * q.range), g = v.gasNow || 0; for (const [o, k] of n.osc) to(o.frequency, f * k, .04); to(n.am.frequency, f * .5); to(n.thump.gain, q.thump); for (const [o, k] of n.hum) to(o.frequency, (170 + Math.abs(v.vf) * 34) * k, .05); to(n.whine.gain, q.whine * (clamp(Math.abs(v.vf) / 8, 0, 1) * .035 + g * .05)); to(n.lp.frequency, 260 + r * 1500 + g * 700); to(n.eng.gain, q.eng * (.13 + g * .13 + r * .06)); const sp = Math.hypot(v.vx, v.vz), hard = v.surface === 'road' || v.surface === 'tile', k = clamp((v.slip - 1.2) / 5, 0, 1); to(n.skid.gain, hard ? k * .55 : 0, .04); to(n.dust.gain, v.air ? 0 : hard ? sp * .003 : clamp(sp * .03, 0, .5)); to(n.wind.gain, clamp(sp / 40, 0, 1) ** 2 * .35); };
    const blip = (f, dur, vol, type = 'square') => { if (!n) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + dur - .05); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g).connect(n.out); o.start(t); o.stop(t + dur); };
    S2.horn = () => { S2.start(); const b = D.active && D.active.kind === 'bike'; blip(b ? 520 : 415, .38, .14); blip(b ? 655 : 520, .38, .12); };
    S2.crash = hard => { if (!n) return; const g = ctx.createGain(), f = ctx.createBiquadFilter(), s = noise(), t = ctx.currentTime, v = clamp(hard / 14, .12, .9); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(140, t + .35); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .45); s.connect(f).connect(g).connect(n.out); s.stop(t + .5); };
    return S2;
  })();
  D.say = say; D.horn = () => Sound.horn(); D.advance = advance; D.readGround = readGround; D.mesh = M;
  return D;
})();
if (typeof module !== 'undefined') module.exports = Drive;
