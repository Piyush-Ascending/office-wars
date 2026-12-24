/* On a two-wheeler. They sit forward and lean until both hands are on the grips. */
import { Vector3, Quaternion, Matrix4 } from 'three';
import { Body, HIPS, HROT, SPINE, CHEST, HEAD, ARM0, SIZE } from './body.js';
import { ARM } from './arms.js';
import { Extras } from './extras.js';
import { personaOf } from './persona.js';
import { FORM, DY } from '../chars/rig.js';
import { Spring, clamp, lerp, smooth, euler, damp, wander } from './math.js';
const known = new WeakMap(), M = new Matrix4(), I = new Matrix4(), g = [new Vector3(), new Vector3()], hand = new Vector3(), pos = new Vector3(), rot = new Quaternion(), one = new Vector3(), hq = new Quaternion(), wq = new Quaternion(), wp = new Vector3(), v0 = new Vector3(), v1 = new Vector3();

class Rider {
  constructor(char) { this.char = char; this.per = personaOf(char.id); this.body = new Body(char); for (const S of this.body.side) S.level = 1; const s = char.size || char.info?.size || {}; this.body.wide = s.waist ?? this.per.waist; this.belly = s.belly ?? this.per.belly; this.body.deep = Math.max(.14, this.belly - .03); this.extras = new Extras(char, this.body); this.O = new Float64Array(SIZE); this.lean = .5; this.turn = new Spring(7, .9); this.nod = new Spring(6, .8); this.stop = new Spring(5, .95, 1); this.tuck = new Spring(4); this.g = new Spring(9, .6); this.t = 0; this.last = -1; }
  pose({ v, body, bars, noHead, steer = 0, dt = 1 / 60 }) {
    const B = this.body, O = this.O, o = this.char.object, sc = o.scale.y || 1, spec = v.spec, per = this.per; dt = clamp(dt || 0, 1e-4, .1); this.t += dt; O.fill(0);
    M.fromArray(body); M.decompose(pos, rot, one); o.position.copy(pos); o.quaternion.copy(rot); I.copy(M).invert().multiply(M2.fromArray(bars));
    const spd = Math.abs(v.vf || 0), slow = this.stop.to(spd < .9 && !v.air ? 1 : 0, dt), tk = this.tuck.to(smooth(11, 27, spd) * (.35 + (spec.tuck || 0)), dt), st = this.turn.to(clamp(steer, -1, 1), dt), ac = this.g.to(clamp((v.accel || 0) * .012, -.1, .1), dt), floor = !!spec.floor, lean = clamp(v.lean || 0, -.8, .8);
    for (let i = 0; i < 2; i++) g[i].set((i ? -1 : 1) * spec.grips[0], spec.grips[1], spec.grips[2]).applyMatrix4(I).multiplyScalar(1 / sc);
    /* the hand's middle is a little beyond the wrist: palm on top of the grip, knuckles forward */
    const sx = 0, sy = spec.seat[0] / sc + .035, sz = spec.seat[1] / sc, down = slow > .02 ? slow : 0; for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, a = ARM0 + i * ARM; O[a + 3] = s * .75; O[a + 4] = -.45 - tk * .3; O[a + 5] = -.3; O[a + 6] = -.06 * s; O[a + 7] = -.30; O[a + 8] = .95; O[a + 9] = 0; O[a + 10] = -.9; O[a + 11] = -.42; O[a + 12] = 1; O[a + 14] = .012; }
    /* find the forward lean that brings both shoulders within reach, first by bending, then by sliding up to the tank */
    const reachOf = (slide, bend) => { O[HIPS] = sx + st * .012 - (lean > .02 || lean < -.02 ? lean * .06 : 0) + down * .085; O[HIPS + 1] = sy - .5 - DY - down * .045; O[HIPS + 2] = sz + slide; O[HROT] = bend * .42; O[HROT + 1] = -st * .05; O[HROT + 2] = -down * .20; O[SPINE] = bend * .36 + per.slouch * .2; O[SPINE + 2] = down * .12; O[CHEST] = bend * .30 - ac * .5; O[CHEST + 1] = -st * .10; O[CHEST + 2] = down * .06; B.trunk(O); let far = 0; for (let i = 0; i < 2; i++) { const S = B.side[i], r = B.rest[S.arm]; B.carry(v0, 'chest', r.x, r.y, r.z + .012); this.wrist(i, v1); far = Math.max(far, v0.distanceTo(v1)); } return far; };
    const top = .366 * FORM.arm, min = .12 + tk * .75, most = lerp(.62, .95, clamp(tk, 0, 1)); let slide = floor ? .10 : .12, bend = min; for (let k = 0; k < 9 && reachOf(slide, most) > top; k++) slide += .035; if (reachOf(slide, min) > top) { let a = min, b = most; for (let k = 0; k < 10; k++) { const c = (a + b) / 2; if (reachOf(slide, c) > top) a = c; else b = c; } bend = b; }
    this.lean = this.last < 0 ? bend : damp(this.lean, bend, 12, dt); if (bend > this.lean) this.lean = Math.min(bend, this.lean + dt * 3); this.last = 1; const real = Math.max(bend, this.lean); reachOf(slide, real);
    /* head: level with the road, looking where the bike goes */
    const pit = clamp((v.lift || 0) * .6, 0, .4), yaw = clamp(-st * .42 - (v.delta || 0) * .25, -.6, .6); wq.copy(rot); euler(hq, .06 + tk * .10 + pit + wander(this.t * 1.3, 2) * .012, yaw, clamp(-lean * .72, -.45, .45)); B.top(hq);
    /* legs: balls of the feet on the pegs or flat on the board; one goes out for balance when the bike stands */
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, foot = i ? 0 : down * smooth(.35, 1, down); let x, y, z, p, yw = s * .12, k = .25; if (floor) { x = s * .085; y = .29 / sc + .075; z = .13 / sc; p = 0; k = 0; } else { x = s * .175; y = .345 / sc + .085; z = -.165 / sc; p = .55; }
      B.hipJoint(v0, i); if (foot > 0) { /* the ground beside the machine, seen from the leaning body; on tiptoe when the leg is a little short */
        const len = .392 * FORM.leg, gx = Math.max(.20, v0.x + .04), gz = v0.z + .05; v1.set(0, 1, 0).applyQuaternion(rot); const up = Math.max(.5, v1.y); let gy = (((v.y || 0) - pos.y) / sc + .075 - gx * v1.x - gz * v1.z) / up; const flat = Math.hypot(gx - v0.x, gz - v0.z), low = v0.y - Math.sqrt(Math.max(.01, len * len - flat * flat)), tip = clamp(Math.asin(clamp((low - gy) / .097, 0, .9)), 0, 1.1); gy = Math.max(gy, low); x = lerp(x, gx, foot); y = lerp(y, gy, foot); z = lerp(z, gz, foot); p = lerp(p, tip, foot); yw = lerp(yw, .3, foot); k *= 1 - foot; }
      /* short legs: the foot stays on the line to its peg, as far as it goes */
      B.leg(i, x, y, z, p, yw, -p * lerp(.5, .95, foot), k);
    }
    for (let i = 0; i < 2; i++) { this.wrist(i, v1); this.far = B.arm(i, O, v1); } B.write(); const h = this.char.bones.head; if (h) { h.visible = !noHead; if (noHead) h.scale.setScalar(.001); else h.scale.fromArray(FORM.head); }
    this.extras.update(dt, rot, pos, sc); this.err = Math.max(B.p.handL.distanceTo(this.wrist(0, v1)), B.p.handR.distanceTo(this.wrist(1, v0)));
    const F = this.char.face; if (F) { F.lookX = clamp(-st * .8, -1, 1); F.lookY = 0; }
  }
  wrist(i, out) { return out.copy(g[i]).add(hand.set(0, .042, -.052)); }
}
const M2 = new Matrix4();
export function poseRider(char, o) { let r = known.get(char); if (!r) known.set(char, r = new Rider(char)); r.pose(o); return r; }
/* the head comes back when the ride is over; the animator calls this */
export function offBike(char) { const h = char.bones.head; if (h && (h.scale.x < .1 || !h.visible)) { h.visible = true; h.scale.fromArray(FORM.head); } }
