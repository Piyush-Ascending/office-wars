/* In a car: seated so that the eyes are where a driver's are and the head stays under the roof, both hands on the wheel, feet at the pedals, and a body that corners, brakes and gear changes push about. */
import { Vector3, Quaternion, Matrix4 } from 'three';
import { solve } from './limbs.js';
export const driveLook = { sway: 1, roof: .06 };

export function makeDriver(kit) {
  const { math, skeleton, ARM, DY, eye } = kit, { clamp, lerp, smooth, euler, wander, bump, wrap, damp } = math, { SPINE, CHEST, ARM0 } = skeleton, { of, limbs } = kit.person;
  const F = new Matrix4(), v0 = new Vector3(), v1 = new Vector3(), hub = new Vector3(), ax = new Vector3(), across = new Vector3(), over = new Vector3(), wx = new Vector3(), rad = new Vector3(), at = [new Vector3(), new Vector3()], f = [new Vector3(), new Vector3()], pl = [new Vector3(), new Vector3()], lever = new Vector3(), hq2 = new Quaternion();
  const REACH = .386 * (kit.form.arm ?? 1), LEG = .4 * (kit.form.leg ?? 1), HOME = .22, tops = new WeakMap();
  /* top of hair or hat above the head bone, from the model itself */
  const topOf = char => { let t = tops.get(char); if (t === undefined) { const P = char.mesh?.geometry.getAttribute('position'); let y = 0; if (P) for (let i = 0; i < P.count; i++) y = Math.max(y, P.getY(i)); t = (y ? y - char.rest.head.y : .58) * kit.head[1]; tops.set(char, t); } return t; };

  function pose(r, { v, body, steer, noHead, dt = 1 / 60 }) {
    dt = clamp(dt || 0, 1e-4, .1); r.t += dt; r.place(body); const { body: B, O, sc, per } = r, s = v.spec, d = s.driver, t = r.t, spd = Math.abs(v.vf || 0), W = driveLook.sway; O.fill(0);
    const g = r.to('g', clamp(v.accel || 0, -13, 13), dt, 8, .45) * W, lat = r.to('lat', clamp(v.latG || 0, -12, 12), dt, 7, .5) * W, st = r.to('st', clamp(v.steer || 0, -1, 1), dt, 8), bob = r.to('bob', 0, dt, 12, .4), rev = r.to('rev', v.reverse ? 1 : 0, dt, 5), gas = r.to('gas', v.gasNow || 0, dt, 12), brk = r.to('lever', v.brakeNow && !v.reverse ? 1 : 0, dt, 12);
    const py = body[13], vy = r.fresh ? 0 : (py - r.py) / dt; if (!r.fresh && Math.abs(py - r.py) < .8) r.kick('bob', -clamp((vy - r.vy) * .25, -.5, .5)); r.py = py; r.vy = vy; const up = clamp(r.S.bob.x, -.02, .02);
    if (v.gear !== r.gear) { if (r.gear && spd > 2 && r.shift > .7) { r.shift = 0; r.kick('g', -20); } r.gear = v.gear; } r.shift = (r.shift ?? 9) + dt; const clutch = bump(r.shift, .02, .14, .30, .46); r.glance(dt, .5 * smooth(5, 1, spd) + .22);

    /* ---- the wheel in the body's frame: middle, across, over the top, and how far it has been turned since the last frame ---- */
    F.fromArray(steer).premultiply(r.I); hub.setFromMatrixPosition(F).multiplyScalar(1 / sc); ax.set(0, 0, 1).transformDirection(F); if (ax.z < 0) ax.negate(); over.crossVectors(ax, across.set(1, 0, 0)).normalize(); across.crossVectors(over, ax); wx.set(1, 0, 0).transformDirection(F); const a = Math.atan2(wx.dot(over), wx.dot(across)), turned = r.fresh ? 0 : wrap(a - r.wheel); r.wheel = a; if (r.fresh || !r.held) r.held = [HOME, HOME];
    const R = d.wheel.r / sc, calm = r.to('calm', Math.abs(turned) / dt < .5 ? 1 : 0, dt, 5), gear = Math.max(bump(r.shift, 0, .16, .34, .56) * smooth(.75, .45, Math.abs(st)), smooth(.2, .9, rev)); lever.set(d.hip[0] < 0 ? -.015 : .015, d.hip[1] + .13, d.wheel.at[2] + .06).multiplyScalar(1 / sc); if (bump(r.shift, .14, .2, .3, .36)) lever.z += .02 * bump(r.shift, .16, .24, .3, .4);
    const near = d.hip[0] < 0 ? 0 : 1; /* the hand on the side of the gear lever */
    for (let i = 0; i < 2; i++) {
      const e = i ? -1 : 1, S = B.side[i], o = ARM0 + i * ARM; let h = r.held[i] + turned * e; /* 0: at the side of the wheel, up is more */
      /* a hand goes with the wheel as far as an arm does so without a knot, then the rim runs through it; when the wheel rests it goes home */
      const lo = -.62, hi = 1.22, was = h; h = clamp(h, lo, hi); h = damp(h, HOME, 2.6 * calm, dt); r.held[i] = h; const slip = r.to('slip' + i, Math.min(1, Math.abs(was - h) * .04 / dt), dt, 14), c = Math.cos(h) * e, q = Math.sin(h);
      rad.copy(across).multiplyScalar(c).addScaledVector(over, q); const G = r.grip[i].copy(hub).addScaledVector(rad, R); f[i].copy(ax).multiplyScalar(.80).addScaledVector(rad, .60); pl[i].copy(ax).multiplyScalar(.60).addScaledVector(rad, -.80); limbs.handTurn(S, r.hq[i], f[i], pl[i]);
      if (i === near && gear > 0) { const arc = Math.sin(Math.PI * gear); G.lerp(lever, gear); G.z -= .05 * arc; v0.set(-e * .25, -.55, .80).normalize(); v1.set(0, -.82, -.57); limbs.handTurn(S, hq2, v0, v1); r.hq[i].slerp(hq2, gear); f[i].lerp(v0, gear).normalize(); pl[i].lerp(v1, gear).normalize(); }
      r.rim = slip; O[o + 3] = e * .55; O[o + 4] = -.80; O[o + 5] = -.25; O[o + 13] = .012 * Math.max(0, q); O[o + 14] = .012; limbs.wristAt(S, at[i], G, r.hq[i]);
    }

    /* ---- trunk: seat height from the eyes and the roof, found once for each car ---- */
    const hx = d.hip[0] / sc, hz = d.hip[2] / sc, roll = clamp(-lat * .016, -.17, .17), nod = clamp(-g * .011, -.10, .16); if (r.fresh || r.seat === undefined) { r.hips(hx, 1, hz, -.12, 0, 0); O[SPINE] = .02; O[CHEST] = .06; B.trunk(O); r.headTo(v, 0, 0, 0, 0); const h = B.p.head.y - 1; r.seat = Math.min(d.eye[1] / sc - h - eye * kit.head[1], (s.height - driveLook.roof) / sc - .012 - h - topOf(r.char)); r.roof = (s.height - driveLook.roof) / sc - topOf(r.char); }
    const sx = clamp(-lat * .0022, -.02, .02), trunk = k => { r.hips(hx + sx, r.seat + up, hz + .16 * k - clamp(g, 0, 8) * .001, lerp(-.12, .02, k) + nod * .3, st * -.03 + rev * .10, roll * .35); O[SPINE] = lerp(.02, .26, k) + nod * .4; O[SPINE + 1] = -st * .04 + rev * .14; O[SPINE + 2] = roll * .5; O[CHEST] = .04 + .20 * k + nod * .5 + per.slouch * .3 + wander(t * 1.4, 3) * .008; O[CHEST + 1] = -st * .05 + rev * .16; O[CHEST + 2] = roll * .4; B.trunk(O); let far = 0; for (let i = 0; i < 2; i++) if (i !== near || gear < .5) { const S = B.side[i], q = B.rest[S.arm], o = ARM0 + i * ARM; B.carry(v0, 'chest', q.x, q.y + O[o + 13], q.z + O[o + 14]); far = Math.max(far, v0.distanceTo(v1.copy(at[i]))); } return far; };
    r.reach = r.to('reach', solve(trunk, REACH * .93), dt, 14); trunk(r.reach);
    /* the lever comes to a short arm */
    if (gear > 0) { const S = B.side[near], q = B.rest[S.arm], G = r.grip[near]; limbs.wristAt(S, v0, G, r.hq[near]).sub(B.carry(v1, 'chest', q.x, q.y, q.z)); const l = v0.length(), most = REACH * .945; if (l > most) G.addScaledVector(v0, most / l - 1); }
    /* into the corner, over the left shoulder when backing out */
    const ahead = clamp(-st * .42 - (v.delta || 0) * .2, -.7, .7); r.headTo(v, .55, ahead + r.gy * (1 - rev) + rev * (d.hip[0] < 0 ? 1.35 : -1.35), .02 + nod * .6 + r.gp * .5, lat * .010, 1.45); B.p.head.y = Math.min(B.p.head.y, r.roof);

    /* ---- feet: gas and brake under the right one, clutch under the left ---- */
    r.err.foot = 0; for (let i = 0; i < 2; i++) { const S = B.side[i], e = i ? -1 : 1; B.hipJoint(v1, i); const press = i ? Math.max(gas, brk) : clutch, px = v1.x + (i ? -.02 + .075 * brk : .015), y = (d.hip[1] - .28) / sc + .10, z = (d.wheel.at[2] + .34) / sc + .03 * press; v0.set(px, y, z).sub(v1); const l = v0.length(), most = LEG * .96; if (l > most) v0.multiplyScalar(most / l); v0.add(v1); const pitch = -.75 + .32 * press; limbs.leg(B, i, v0, pitch, e * .10, 0, v1.x * e + .04, r.fresh ? 0 : dt, 1); }
    r.err.hand = 0; for (let i = 0; i < 2; i++) r.err.hand = Math.max(r.err.hand, sc * limbs.hold(B, i, O, ARM0 + i * ARM, r.grip[i], r.hq[i], f[i], pl[i], r.fresh ? 0 : dt)); r.top = (B.p.head.y + topOf(r.char)) * sc;
    const F2 = r.char.face; if (F2) { F2.lookX = clamp(-st * .6 + r.gy, -1, 1); F2.lookY = 0; } r.finish(v, dt, noHead, .10);
  }
  return (char, o) => { const r = of(char); if (r.on !== o.v) { r.on = o.v; r.fresh = true; r.gear = 0; r.seat = undefined; } pose(r, o); return r; };
}
