/* The skeleton worked out in character space (metres on the unscaled body, y up, facing +z), then written into the bones.
   Used by the walking animator and by the rider on two wheels. */
import { Vector3, Quaternion } from 'three';
import { clamp, euler, frame, reach, lerp, D, P } from './math.js';
import { ARM } from './arms.js';
import { DY } from '../chars/rig.js';

/* where each number of a pose lives: hips x y z, hips / spine / chest / head as pitch yaw roll, two arms, two feet */
export const HIPS = 0, HROT = 3, SPINE = 6, CHEST = 9, HEAD = 12, ARM0 = 15, FOOT0 = ARM0 + ARM * 2, FOOT = 8, SIZE = FOOT0 + FOOT * 2;
/* foot: how free (0 = on the ground, placed by the walk), ankle x y z, pitch, turn out, toe bend, knee out */

const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), v5 = new Vector3(), v6 = new Vector3(), v7 = new Vector3(), pole = new Vector3(), mid = new Vector3(), end = new Vector3(), aim = new Vector3();
const q0 = new Quaternion(), q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), BACK = new Vector3(0, 0, -1), FRONT = new Vector3(0, 0, 1);
/* the direction square to a bone in the plane of the last reach, on the side of the joint (1) or away from it (-1) */
const hinge = (v, out, k) => { const d = v.dot(D), p = v.dot(P); return out.copy(P).multiplyScalar(d * k).addScaledVector(D, -p * k); };
/* the hand turns against the forearm at a wrist's pace */
const wrist = (S, fore, hand, dt) => { q3.copy(fore).conjugate().multiply(hand); if (!dt) { S.wrist.copy(q3); return; } const a = S.wrist.angleTo(q3); S.wrist.slerp(q3, a < 1e-4 ? 1 : Math.min(1 - Math.exp(-dt * 24), 12 * dt / a)); hand.copy(fore).multiply(S.wrist); };
/* the side a joint bends to may swing round only so fast, so knees and elbows never flip. `was` lives in the parent's frame */
const steady = (was, pq, from, to, pole, dt, rate) => {
  v4.subVectors(to, from).normalize(); v5.copy(pole).addScaledVector(v4, -pole.dot(v4)); const l = v5.length(); if (l < 1e-4) { v5.copy(was).applyQuaternion(pq); v5.addScaledVector(v4, -v5.dot(v4)); } v5.normalize();
  if (dt && was.lengthSq() > .5) { v6.copy(was).applyQuaternion(pq); v6.addScaledVector(v4, -v6.dot(v4)); if (v6.lengthSq() > .01) { v6.normalize(); const c = clamp(v6.dot(v5), -1, 1), a = Math.acos(c), most = rate * dt * clamp(l * 1.6, .15, 1); if (a > most) { v7.crossVectors(v4, v6); const d = v5.dot(v7) < 0 ? -most : most; v5.copy(v6).multiplyScalar(Math.cos(d)).addScaledVector(v7, Math.sin(d)); } } }
  pole.copy(v5); was.copy(v5).applyQuaternion(q3.copy(pq).conjugate());
};
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', toeL: 'footL', thighR: 'hips', shinR: 'thighR', footR: 'shinR', toeR: 'footR' };

export class Body {
  constructor(char) {
    this.char = char; this.bones = char.bones; const R = this.rest = {}; for (const k in char.rest) { R[k] = char.rest[k].clone(); R[k].y -= DY; } /* pose space: the trunk where the poses were written, the floor at -DY */ this.q = {}; this.p = {}; this.links = Object.entries(PARENT);
    for (const k in R) if (char.bones[k]) { this.q[k] = new Quaternion(); this.p[k] = R[k].clone(); }
    const inv = (dir, ref) => frame(new Quaternion(), dir, ref).conjugate(), dir = (a, b) => R[b].clone().sub(R[a]);
    /* rest turns of every limb bone: along the bone, with the joint bending towards +z */
    this.side = [1, -1].map((s, i) => { const L = 'LR'[i], n = k => k + L; return { s, arm: n('arm'), fore: n('fore'), hand: n('hand'), thigh: n('thigh'), shin: n('shin'), foot: n('foot'), toe: n('toe'),
      la: dir(n('arm'), n('fore')).length(), lf: dir(n('fore'), n('hand')).length(), lt: dir(n('thigh'), n('shin')).length(), ls: dir(n('shin'), n('foot')).length(),
      ra: inv(dir(n('arm'), n('fore')), FRONT), rf: inv(dir(n('fore'), n('hand')), FRONT), rt: inv(dir(n('thigh'), n('shin')), FRONT), rs: inv(dir(n('shin'), n('foot')), FRONT),
      rh: inv(dir(n('fore'), n('hand')), v0.set(-.8 * s, -.6, 0)), wrist: new Quaternion(), elbow: new Vector3(), knee: new Vector3(), up: 0 }; });
    this.lift = { x: 0, y: 0, z: 0 }; this.wide = .165; this.deep = .15;
  }
  /* hips to head from the pose; the head's turn is worked out by the caller in q.head before `finish` */
  trunk(O) {
    const { q, p, rest: R } = this, put = (k, par) => { p[k].subVectors(R[k], R[par]).applyQuaternion(q[par]).add(p[par]); };
    p.hips.set(R.hips.x + O[HIPS], R.hips.y + DY + O[HIPS + 1], R.hips.z + O[HIPS + 2]); euler(q.hips, O[HROT], O[HROT + 1], O[HROT + 2]);
    put('spine', 'hips'); q.spine.copy(q.hips).multiply(euler(q0, O[SPINE], O[SPINE + 1], O[SPINE + 2]));
    put('chest', 'spine'); q.chest.copy(q.spine).multiply(euler(q0, O[CHEST], O[CHEST + 1], O[CHEST + 2])); put('neck', 'chest');
  }
  /* head turned to `hq` (in character space); the neck takes half of it */
  top(hq) { const { q, p, rest: R } = this; q.head.copy(hq); q.neck.copy(q.chest).slerp(hq, .5); p.head.subVectors(R.head, R.neck).applyQuaternion(q.neck).add(p.neck); }
  /* a point given in rest coordinates, carried by a bone */
  carry(out, bone, x, y, z) { return out.set(x, y, z).sub(this.rest[bone]).applyQuaternion(this.q[bone]).add(this.p[bone]); }
  /* a point in character space back in a bone's rest coordinates */
  local(out, bone, v) { return out.copy(v).sub(this.p[bone]).applyQuaternion(q0.copy(this.q[bone]).conjugate()).add(this.rest[bone]); }

  /* one arm: reach, keep out of the trunk, turn the wrist. `exact`: put the hand on this point in character space instead */
  arm(i, O, exact, dt = 0) {
    const S = this.side[i], o = ARM0 + i * ARM, { q, p, rest: R } = this, s = S.s, hips = clamp(O[o + 15], 0, 1), floor = clamp(O[o + 16], 0, 1), cq = q.chest;
    S.up = O[o + 13]; v3.copy(R[S.arm]); v3.y += S.up; v3.z += O[o + 14]; this.carry(p[S.arm], 'chest', v3.x, v3.y, v3.z);
    let x = O[o], y = O[o + 1], z = O[o + 2];
    if (!exact) {
      /* a hand on its way round the body goes round it, not through it */
      if (y > .44 && y < 1.02) { const k = (1 - hips) * (1 - floor), a = this.wide + .045, b = (z > 0 ? this.deep + .045 : .175), l = Math.hypot(x / a, z / b); if (l < 1 && l > .02) { const m = lerp(1, 1 / l, k); x *= m; z *= m; } }
      this.carry(aim, 'chest', x, y, z); if (hips > .001) aim.lerp(this.carry(v0, 'hips', x, y, z), hips); if (floor > .001) aim.lerp(v0.set(x, y, z), floor);
    } else aim.copy(exact);
    pole.set(O[o + 3], O[o + 4], O[o + 5]).applyQuaternion(cq);
    steady(S.elbow, cq, p[S.arm], aim, pole, dt, 9); const far = reach(p[S.arm], aim, S.la, S.lf, pole, mid, end, .035);
    /* the elbow clears the ribs too */
    this.local(v1, 'chest', mid); if (v1.y < .93 && v1.z > -.2) { const a = this.wide + .05, b = Math.max(.17, this.deep) + .02, l = Math.hypot(v1.x / a, v1.z / b); if (l < 1) { pole.normalize(); v1.set(s, 0, 0).applyQuaternion(cq); pole.addScaledVector(v1, (1 - l) * 3.2); reach(p[S.arm], aim, S.la, S.lf, pole, mid, end, .035); } }
    p[S.fore].copy(mid); p[S.hand].copy(end);
    v0.subVectors(mid, p[S.arm]); v1.subVectors(end, mid);
    /* both bones turn in the plane of the reach, so the elbow is a clean hinge */
    hinge(v0, v2, -1); frame(q[S.arm], v0, v2).multiply(S.ra); hinge(v1, v2, -1); frame(q[S.fore], v1, v2).multiply(S.rf);
    /* wrist */
    q[S.hand].copy(q[S.fore]); const k = clamp(O[o + 12], 0, 1);
    if (k > .001) {
      v0.set(O[o + 6], O[o + 7], O[o + 8]); v1.set(O[o + 9], O[o + 10], O[o + 11]); frame(q1, v0, v1).multiply(S.rh); q2.copy(cq).slerp(q0.identity(), Math.max(floor, S.level || 0));       q1.premultiply(q2);
      const a = q[S.fore].angleTo(q1), max = 1.35; q[S.hand].slerp(q1, k * (a > max ? max / a : 1));
      wrist(S, q[S.fore], q[S.hand], dt);
      /* a share of the wrist's twist goes into the forearm, as in a real arm */
      v3.subVectors(p[S.hand], p[S.fore]).normalize(); q2.copy(q[S.fore]).conjugate().premultiply(q[S.hand]); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); const tw = 2 * Math.atan2(q2.x * v3.x + q2.y * v3.y + q2.z * v3.z, q2.w); q[S.fore].premultiply(q0.setFromAxisAngle(v3, tw * .45));
    }
    else if (dt) wrist(S, q[S.fore], q[S.hand], dt);
    return far;
  }
  hipJoint(out, i) { const S = this.side[i], r = this.rest[S.thigh]; return this.carry(out, 'hips', r.x, r.y, r.z); }
  /* one leg: ankle at (x, y, z), foot pitched and turned, knee pointing where hips and toes agree */
  leg(i, x, y, z, pitch, yaw, toe, kneeOut = 0, dt = 0) {
    const S = this.side[i], { q, p, rest: R } = this; this.hipJoint(p[S.thigh], i); aim.set(x, y, z);
    v1.set(Math.sin(yaw), 0, Math.cos(yaw)); v0.copy(FRONT).applyQuaternion(q.hips); if (v0.dot(v1) < -.2) v1.copy(v0); pole.copy(v0).add(v1); pole.x += S.s * (.12 + kneeOut);
    v1.subVectors(aim, p[S.thigh]).normalize(); const ahead = v1.dot(v0); if (ahead > 0) pole.y += ahead * 2.2;      /* the more a leg points forward, the more its knee points up */
    steady(S.knee, q.hips, p[S.thigh], aim, pole, dt, 12); reach(p[S.thigh], aim, S.lt, S.ls, pole, mid, end, .006); p[S.shin].copy(mid); p[S.foot].copy(end);
    v0.subVectors(mid, p[S.thigh]); v1.subVectors(end, mid); hinge(v0, v2, 1); frame(q[S.thigh], v0, v2).multiply(S.rt); hinge(v1, v2, 1); frame(q[S.shin], v1, v2).multiply(S.rs);
    euler(q[S.foot], pitch, yaw, 0); q[S.toe].copy(q[S.foot]).multiply(euler(q0, toe, 0, 0));
  }
  /* into the bones; b.hips keeps its rest offset, limbs only turn */
  write() {
    const { q, p, bones: b, rest: R } = this; b.hips.position.copy(p.hips); b.hips.quaternion.copy(q.hips);
    for (let i = 0; i < this.links.length; i++) { const k = this.links[i][0], par = this.links[i][1]; if (b[k]) b[k].quaternion.copy(q[par]).conjugate().multiply(q[k]); }
    for (const S of this.side) { b[S.arm].position.subVectors(R[S.arm], R.chest); b[S.arm].position.y += S.up; }
  }
}
