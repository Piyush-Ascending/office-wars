/* On a two-wheeler. Everything is worked out in the machine's own frame, on the unscaled body: hips on the seat, balls of the feet on the pegs, fists round the grips,
   and a trunk that bends just as far as the hands need. On top of that weight: springs that feel gas, brakes, bumps and corners. */
import { Vector3, Quaternion, Matrix4 } from 'three';
import { makePerson } from './person.js';
import { solve } from './limbs.js';

/* Change any of these any time. hang: hips over to the inside (m); knee: inner knee out (m); weight: how far gas and brakes push; stretch: most a leg may grow to reach the ground */
export const rideLook = { hang: 1, knee: 1, weight: 1, buzz: 1, stretch: 2.1 };

export function makeRider(kit) {
  const { math, skeleton, ARM, DY } = kit, { clamp, lerp, smooth, euler, wander, bump, frame } = math, { SPINE, CHEST, ARM0 } = skeleton, P = kit.person = makePerson(kit), { of, leave, limbs, SIT, warmRide } = P;
  const F = new Matrix4(), v0 = new Vector3(), v1 = new Vector3(), n = new Vector3(), c0 = new Vector3(), at = [new Vector3(), new Vector3()], bar = new Vector3(), fin = [new Vector3(), new Vector3()], pal = [new Vector3(), new Vector3()], peg = new Vector3(), gnd = new Vector3(), up = new Vector3();
  const ARMS = kit.form.arm ?? 1, LEG = .4 * (kit.form.leg ?? 1), REACH = .386 * ARMS;

  /* how one sits on each machine, from how sporty it is (SPEC tuck 0..1) */
  function style(s) { const k = s.tuck || 0; return s.floor ? { bend: .06, elbow: .90, hang: .025, knee: .02, kneeX: .125, tuck: 0, out: .55 } : { bend: .10 + .46 * k, elbow: lerp(.90, .84, k), hang: lerp(.035, .115, k), knee: lerp(.06, .20, k), kneeX: .195, tuck: k, out: lerp(.75, .5, k) }; }

  function pose(r, { v, body, bars, noHead, steer = 0, dt = 1 / 60 }) {
    dt = clamp(dt || 0, 1e-4, .1); r.t += dt; r.place(body); const { body: B, O, sc, per } = r, s = v.spec, y = style(s), t = r.t, spd = Math.abs(v.vf || 0), W = rideLook.weight, floor = !!s.floor; O.fill(0);
    /* ---- what the ride does to the body ---- */
    const acc = clamp(v.accel || 0, -13, 13), brake = v.brakeNow && !v.reverse && spd > 1 ? 1 : 0, g = r.to('g', acc, dt, 9, .55) * W, stop = r.to('stop', brake * smooth(1, 6, spd), dt, 8), st = r.to('st', clamp(steer, -1, 1), dt, 8), lean = r.to('lean', clamp(v.lean || 0, -.8, .8), dt, 14), lift = r.to('lift', clamp(v.lift || 0, 0, 1), dt, 12);
    const hang = r.to('hang', Math.sign(v.lean || 0) * smooth(.10, .62, Math.abs(v.lean || 0)) * smooth(4, 10, spd) * (1 - .8 * lift), dt, 6.5, .85), H = Math.abs(hang), sliding = (v.drift || 0) > .25 && Math.abs(v.vs || 0) > 1 && spd > 4, side = sliding ? -Math.sign(v.vs) : 0, slide = r.to('slide', side, dt, 9, .8), D = Math.abs(slide);
    const air = r.to('air', v.air ? 1 : 0, dt, 11), tuck = r.to('tuck', y.tuck * smooth(13, 40, spd) * (1 - stop) * (1 - .55 * H) * (1 - lift) * (v.air ? .5 : 1), dt, 4.5);
    /* bumps: the seat is thrown up or drops away, the hips lag behind it; they never go through it */
    const py = body[13], vy = r.fresh ? 0 : (py - r.py) / dt; if (Math.abs(py - r.py) > .8 || r.fresh) r.vy = 0; else { r.to('rise', .055 * (v.air ? 1 : 0) + .014 * D, dt, 13, .42); r.kick('rise', -clamp((vy - r.vy) * .55, -1.6, 1.6)); r.kick('fold', clamp((vy - r.vy) * .55, -1, 2.2)); r.vy = vy; } r.py = py;
    const raw = r.S.rise?.x || 0; if (!r.S.rise) r.to('rise', 0, dt, 13, .42); if (raw > .16) r.S.rise.x = .16; if (raw < -.02) { r.S.rise.x = -.02; r.S.rise.v *= -.2; } const rise = Math.max(-.012, r.S.rise.x) * (floor ? .45 : 1), fold = clamp(r.to('fold', 0, dt, 12, .55), -.12, .30);
    /* gears: a quick dip of the left toe and a turn of the clutch hand, and the pull stops for a moment */
    if (v.gear !== r.gear) { if (r.gear && spd > 2) { r.shift = 0; r.kick('g', -26 * Math.sign(v.gear - r.gear)); } r.gear = v.gear; } r.shift = (r.shift ?? 9) + dt; const sh = bump(r.shift, 0, .07, .12, .26), gas = r.to('gas', v.gasNow || 0, dt, 12), lever = r.to('lever', v.brakeNow && !v.reverse ? 1 : 0, dt, 14);
    /* the engine and the road in the hands and seat; left out when frames are too long to show it */
    const buzz = rideLook.buzz * (.0006 + .0011 * smooth(4, 30, spd)) * smooth(.045, .022, dt), bz = buzz * (Math.sin(t * 61) + .6 * Math.sin(t * 83 + 1)), by = buzz * Math.sin(t * 71 + 2);
    /* standing still: one foot goes down, both while pushing back */
    const still = spd < .9 && !v.air ? 1 : 0, slow = r.to('slow', still, dt, 5.5), rest = smooth(4, .5, spd); r.glance(dt, .75 * rest + .10); r.walk = ((r.walk || 0) + (v.vf || 0) * dt / .62 + 100) % 1;

    /* ---- hands: from the bars ---- */
    F.fromArray(bars).premultiply(r.I);
    for (let i = 0; i < 2; i++) {
      const e = i ? -1 : 1, G = r.grip[i].set(e * s.grips[0], s.grips[1], s.grips[2]).applyMatrix4(F).multiplyScalar(1 / sc), a = ARM0 + i * ARM, dip = i ? .22 * gas - .10 * lever : .26 * sh; bar.set(1, 0, 0).transformDirection(F);
      /* fingers point forward over the bar and a little down; the palm lies on top. The throttle hand rolls back with the gas */
      const p = .40 + .20 * tuck - dip * .9; v0.set(0, -Math.sin(p), Math.cos(p)); v0.addScaledVector(bar, -v0.dot(bar)).normalize(); v0.addScaledVector(bar, -e * .07).normalize(); fin[i].copy(v0); pal[i].set(0, -Math.cos(p), -Math.sin(p)); pal[i].addScaledVector(v0, -pal[i].dot(v0)).normalize(); limbs.handTurn(B.side[i], r.hq[i], fin[i], pal[i]);
      const inner = Math.max(0, -e * hang), brace = stop * .2 + air * .25; O[a + 3] = e * (y.out + .45 * inner + brace); O[a + 4] = -.62 - .3 * tuck + .15 * brace; O[a + 5] = -.38; O[a + 13] = .012 * stop + .01 * tuck; O[a + 14] = .014 + .012 * tuck;
      limbs.wristAt(B.side[i], at[i], G, r.hq[i]);
    }

    /* ---- where the ground is, in this frame ---- */
    const sl = v.slope || 0; n.set(-Math.sin(sl) * Math.sin(v.yaw), Math.cos(sl), -Math.sin(sl) * Math.cos(v.yaw)).applyQuaternion(r.inv); c0.set(v.x, v.y, v.z).sub(r.pos).applyQuaternion(r.inv).multiplyScalar(1 / sc); const nc = n.dot(c0), groundY = (x, z) => (nc - n.x * x - n.z * z) / n.y;
    const seatY = s.seat[0] / sc + SIT, seatZ = s.seat[1] / sc, short = seatY - .025 - .075 - groundY(.2, seatZ) - LEG * .985, need = smooth(-.03, .17, short) * (1 - .85 * (r.S.rev?.x || 0)), tip = smooth(-.01, .085, short);

    /* ---- trunk ---- */
    const flat = tuck * .80, sit = stop * .16 * y.tuck, min = Math.max(.02, y.bend + flat - sit - g * .010 + fold * .9 + .05 * air + .10 * D - .12 * lift + (per.slouch - .04) * .4), most = Math.max(min + .12, .78 + .55 * tuck), back = .06 * tuck + .055 * lift + clamp(g, 0, 9) * .0032 - stop * .030 - .02 * H;
    const x = -hang * y.hang * rideLook.hang + slide * -.03 + slow * lerp(.018, .115, need) + st * -.006 + bz * .5, yh = seatY - H * .014 * y.tuck - slow * lerp(.006, .070, need) + rise + by, roll = hang * lerp(.05, .16, y.tuck) - slow * lerp(.05, .42, need) - D * slide * .10, yaw = hang * .20 * y.tuck - st * .05;
    const trunk = k => { const b = lerp(min, most, k); r.hips(x, yh, seatZ - back + k * .20, b * lerp(.42, .62, tuck) + rise * .5, yaw, roll); O[SPINE] = b * lerp(.36, .28, tuck) + per.slouch * .3; O[SPINE + 1] = -yaw * .6 - st * .04; O[SPINE + 2] = hang * .07 + slow * lerp(.03, .44, need) - slide * .07 - roll * .1; O[CHEST] = b * lerp(.30, .16, tuck) - g * .004 + fold * .3 + wander(t * 1.4, 4) * .008; O[CHEST + 1] = -yaw * .6 - st * .07 - hang * .07; O[CHEST + 2] = hang * .07 + slow * lerp(.02, .14, need) - slide * .06; B.trunk(O); let far = 0; for (let i = 0; i < 2; i++) { const S = B.side[i], q = B.rest[S.arm], a = ARM0 + i * ARM; B.carry(v0, 'chest', q.x, q.y + O[a + 13], q.z + O[a + 14]); far = Math.max(far, v0.distanceTo(at[i])); } return far; };
    r.bend = solve(trunk, REACH * Math.min(.95, y.elbow + .05 * stop + .06 * lift + .03 * air - .03 * tuck));

    /* ---- head: level, looking through the corner before the machine gets there; back over the shoulder when pushing back ---- */
    const rev = r.to('rev', v.reverse && (v.vf || 0) < -.2 ? 1 : 0, dt, 5), ahead = clamp(-st * .34 - lean * .42 - (v.delta || 0) * .25, -.8, .8); r.headTo(v, .92, ahead + r.gy * rest * (1 - rev) + rev * .95, .05 + .10 * tuck + .10 * fold - .06 * stop + r.gp * rest + wander(t * 1.3, 2) * .010 + by * 3, lean * .16, 1.28);

    /* ---- legs ---- */
    r.err.foot = 0; r.err.gap = 0;
    for (let i = 0; i < 2; i++) {
      const S = B.side[i], e = i ? -1 : 1, down = i ? rev : Math.max(slow, rev), out = clamp(-e * slide, 0, 1), inner = Math.max(0, -e * hang), dn = r.to('down' + i, down, dt, 11), f = smooth(.04, .96, dn), w = clamp(out * 1.1, 0, 1); let pitch, yw = e * lerp(.10, .16, y.tuck) + e * inner * .35, knee = (y.kneeX + .02 * e * 0) / sc + inner * y.knee * rideLook.knee + rise * .25 + .03 * air;
      B.hipJoint(v1, i);
      /* on the peg: heel up on a sporty machine; left toe dips under the gear lever, right one onto the brake */
      if (floor) { pitch = .02 + rise; peg.set(e * s.pegs[0], s.pegs[1] + .004, s.pegs[2] + .06).multiplyScalar(1 / sc); yw = e * .14; } else { pitch = lerp(.10, .42, y.tuck) + (i ? .16 * lever : -.20 * bump(r.shift, 0, .05, .08, .16) + .18 * bump(r.shift, .08, .14, .16, .28)) + rise * 2.2; peg.set(e * s.pegs[0], s.pegs[1] + .016, s.pegs[2]).multiplyScalar(1 / sc); }
      limbs.ankleAt(at[i], peg, pitch, yw); let ax = at[i].x, ay = at[i].y, az = at[i].z, toe = -Math.max(0, pitch) * .55;
      if (f > 0) {
        /* on the ground beside the machine, up on the toes if the leg is short, walking along while it still rolls */
        const u = (r.walk + i * .5) % 1, go = smooth(.12, .5, spd) * (rev > .1 || i === 0 ? 1 : 0), step = u < .6 ? lerp(.12, -.12, u / .6) : lerp(-.12, .12, smooth(.6, 1, u)), clear = u < .6 ? 0 : Math.sin((u - .6) / .4 * Math.PI) * .045, tp = lerp(.02, 1.12, tip), gx = e * Math.max(floor ? .24 : .215, Math.abs(v1.x) + .035), gz = v1.z + lerp(.09, .02, tip) + step * go; gnd.set(gx, 0, gz); gnd.y = groundY(gx, gz) + clear * go;
        limbs.ankleAt(up, gnd, tp, e * .28); const arc = Math.sin(Math.PI * f); ax = lerp(ax, up.x, f) + e * .055 * arc; ay = lerp(ay, up.y, f) + .02 * arc; az = lerp(az, up.z, f); pitch = lerp(pitch, tp, f); yw = lerp(yw, e * .28, f); toe = lerp(toe, -tp * .95, f); knee = lerp(knee, Math.abs(gx) * .92, f);
        if (f > .98) r.err.gap = Math.max(r.err.gap, Math.max(0, v1.distanceTo(up) - LEG * rideLook.stretch));
      }
      if (w > 0) { /* a foot out for balance on the inside of a slide, skimming the ground ahead */
        const q = smooth(0, 1, w), gx = e * (Math.abs(v1.x) + .15), gz = Math.max(v1.z + LEG * .62, s.pegs[2] / sc + .18), low = groundY(gx, gz) + .055, l = LEG * 1.10; v0.set(gx, 0, gz); v0.y = Math.max(low + .075, v1.y - Math.sqrt(Math.max(.02, l * l - (gx - v1.x) ** 2 - (gz - v1.z) ** 2))); ax = lerp(ax, v0.x, q); ay = lerp(ay, v0.y, q); az = lerp(az, v0.z, q); pitch = lerp(pitch, -.12, q); yw = lerp(yw, e * .22, q); toe *= 1 - q; knee = lerp(knee, Math.abs(gx) * .95, q);
      }
      v0.set(ax, ay, az); const miss = limbs.leg(B, i, v0, pitch, yw, toe, knee, r.fresh ? 0 : dt, rideLook.stretch, lerp(.85, .985, Math.max(f, w))); r.err.foot = Math.max(r.err.foot, miss * sc); r.foot = f;
    }
    r.err.hand = 0; for (let i = 0; i < 2; i++) r.err.hand = Math.max(r.err.hand, sc * limbs.hold(B, i, O, ARM0 + i * ARM, r.grip[i], r.hq[i], fin[i], pal[i], r.fresh ? 0 : dt));
    const F2 = r.char.face; if (F2) { F2.lookX = clamp(-st * .5 - lean * .5 + r.gy * rest, -1, 1); F2.lookY = 0; }
    r.finish(v, dt, noHead, 1);
  }
  return { leave, warmRide, poseRider: (char, o) => { const r = of(char); if (r.on !== o.v) { r.on = o.v; r.fresh = true; r.gear = 0; } pose(r, o); return r; } };
}
