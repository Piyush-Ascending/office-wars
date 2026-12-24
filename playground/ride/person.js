/* What rider and driver share: one person with body, springs, wind and head. */
import { Vector3, Quaternion, Matrix4 } from 'three';
import { makeLimbs } from './limbs.js';
import { Wind, flutter, calm, warm } from './wind.js';
const known = new WeakMap(), V = new Vector3(), Q = new Quaternion();

export function makePerson(kit) {
  const { math, skeleton, Extras, personaOf, DY, head } = kit, { clamp, euler, Spring, wander } = math, { Body, HIPS, HROT, SIZE } = skeleton, limbs = makeLimbs(kit);
  /* hips bone above the surface they sit on, on an unscaled body; the hips bone at rest */
  const SIT = .078, HIP = .5 + DY;
  class Person {
    constructor(char) {
      this.char = char; this.per = personaOf(char.id); this.body = limbs.prepare(new Body(char)); const s = char.size || char.info?.size || {}; this.body.wide = s.waist ?? this.per.waist; this.belly = s.belly ?? this.per.belly; this.body.deep = Math.max(.14, this.belly - .03); this.extras = new Extras(char, this.body); this.wind = new Wind(); this.O = new Float64Array(SIZE);
      this.S = {}; this.pos = new Vector3(); this.rot = new Quaternion(); this.inv = new Quaternion(); this.M = new Matrix4(); this.I = new Matrix4(); this.hq = [new Quaternion(), new Quaternion()]; this.grip = [new Vector3(), new Vector3()]; this.sc = 1; this.t = Math.random() * 40; this.fresh = true; this.err = { hand: 0, foot: 0 }; this.top = 0; this.look = { t: 0, x: 0, y: 0 };
    }
    /* a named spring; the first call sets how fast and how bouncy it is */
    to(name, target, dt, w = 8, z = 1) { let s = this.S[name]; if (!s) s = this.S[name] = new Spring(w, z, target); if (this.fresh) return s.set(target); return s.to(target, dt); }
    kick(name, v) { const s = this.S[name]; if (s) s.v += v; }
    place(m) { const o = this.char.object; this.sc = o.scale.y || 1; this.M.fromArray(m).decompose(this.pos, this.rot, V); this.inv.copy(this.rot).conjugate(); o.position.copy(this.pos); o.quaternion.copy(this.rot); this.I.copy(this.M).invert(); }
    /* hips by their place in the vehicle (metres on the unscaled body) */
    hips(x, y, z, pitch, yaw, roll) { const O = this.O; O[HIPS] = x; O[HIPS + 1] = y - HIP; O[HIPS + 2] = z; O[HROT] = pitch; O[HROT + 1] = yaw; O[HROT + 2] = roll; }
    /* the head keeps its own balance: `level` 0..1 how much it stays upright in the world, turned and nodded by yaw and pitch; it never turns more than `far` against the chest */
    headTo(v, level, yaw, pitch, roll, far = 1.2) {
      const B = this.body, w = HW.copy(this.inv).multiply(euler(HA, 0, v.yaw, 0)).multiply(euler(HB, -(v.slope || 0) * .7, 0, 0)); w.multiply(euler(HB, pitch, yaw, roll)); euler(HA, pitch, yaw, roll); HA.slerp(w, level); const a = B.q.chest.angleTo(HA), k = a > far * .8 ? far * .8 + far * .2 * Math.tanh((a - far * .8) / (far * .2)) : a; HB.copy(B.q.chest).slerp(HA, a > 1e-4 ? k / a : 1); B.top(HB);
    }
    /* now and then the eyes go somewhere else */
    glance(dt, wide) { const L = this.look; if ((L.t -= dt) < 0) { L.t = .9 + Math.random() * 2.6; const on = Math.random() < .55; L.x = on ? (Math.random() * 2 - 1) * wide : 0; L.y = on ? (Math.random() - .4) * .22 : 0; } this.gy = this.to('gy', L.x, dt, 6, .9); this.gp = this.to('gp', L.y, dt, 6, 1); }
    finish(v, dt, noHead, share) {
      const { char, body: B, sc } = this; limbs.write(B); const h = char.bones.head; h.visible = !noHead; if (noHead) h.scale.setScalar(.001); else h.scale.fromArray(head);
      this.wind.update(dt, v.vx || 0, v.vy || 0, v.vz || 0, share); this.extras.update(dt, this.rot, this.pos, sc, this.wind); flutter(char, this.wind, DY); this.fresh = false; char.riding = true;
    }
  }
  const HW = new Quaternion(), HA = new Quaternion(), HB = new Quaternion();
  const of = char => { let r = known.get(char); if (!r) known.set(char, r = new Person(char)); return r; };
  function leave(char) {
    const h = char.bones.head; if (h && (h.scale.x < head[0] * .5 || !h.visible)) { h.visible = true; h.scale.fromArray(head); }
    if (!char.riding) return; char.riding = false; limbs.relax(char.bones); calm(char); const r = known.get(char); if (r) { r.fresh = true; r.extras.still(); } if (char.face) char.face.lookX = char.face.lookY = 0; char.object.rotation.set(0, char.object.rotation.y, 0);
  }
  return { Person, of, leave, limbs, SIT, HIP, warmRide: (char, view) => warm(char, view, DY) };
}
