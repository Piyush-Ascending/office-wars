/* Limbs that hold on to a machine: a hand round a bar, a foot on a point, both exact. What the skeleton (body.js) lacks for that, for both playgrounds.
   A limb that is a little too short for a full-size machine is stretched along its bones, evenly and only as much as it needs; nothing pulls free. */
import { Vector3, Quaternion, Matrix4 } from 'three';

export function makeLimbs({ math, form }) {
  const { D, P, reach, frame, euler, clamp } = math, v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), mid = new Vector3(), end = new Vector3(), pole = new Vector3(), q0 = new Quaternion();
  const hinge = (v, out) => { const d = v.dot(D), p = v.dot(P); return out.copy(P).multiplyScalar(d).addScaledVector(D, -p); };
  /* in the hand's rest frame, left side: the middle of a bar held in the fist. In the foot's: the ball of the foot on its sole */
  const h = form.hand ?? 1, f = form.foot ?? 1, PALM = [.6 * .108 * h - .8 * .046 * h, -.8 * .108 * h - .6 * .046 * h, 0], BALL = new Vector3(0, -.075, .098 * f), HEEL = -.05 * f;

  /* gives a Body what is needed here */
  function prepare(B) { for (const S of B.side) { S.level = 1; S.la0 = S.la; S.lf0 = S.lf; S.lt0 = S.lt; S.ls0 = S.ls; S.ka = S.kl = 1; S.palm = new Vector3(PALM[0] * S.s, PALM[1], PALM[2]); } return B; }
  /* turn of a hand whose fingers point along `fingers` and whose palm faces `palm` */
  const handTurn = (S, out, fingers, palm) => frame(out, fingers, palm).multiply(S.rh);
  /* where the wrist is when that hand holds `grip` */
  const wristAt = (S, out, grip, hq) => out.copy(S.palm).applyQuaternion(hq).negate().add(grip);

  /* arm i with the hand turned `hq` round a bar at `grip`. o: where its numbers start in O (elbow direction, shoulder) */
  function hold(B, i, O, o, grip, hq, fingers, palm, dt) {
    const S = B.side[i], r = B.rest[S.arm]; S.fwd = O[o + 14]; wristAt(S, v0, grip, hq); B.carry(v1, 'chest', r.x, r.y + O[o + 13], r.z + O[o + 14]); S.ka = clamp(v0.distanceTo(v1) / ((S.la0 + S.lf0) * .955), 1, 1.6); S.la = S.la0 * S.ka; S.lf = S.lf0 * S.ka;
    O[o + 6] = fingers.x; O[o + 7] = fingers.y; O[o + 8] = fingers.z; O[o + 9] = palm.x; O[o + 10] = palm.y; O[o + 11] = palm.z; O[o + 12] = 1; B.arm(i, O, v2.copy(v0), dt); B.q[S.hand].copy(hq);
    return v1.copy(S.palm).applyQuaternion(hq).add(B.p[S.hand]).distanceTo(grip);
  }
  /* where the ankle is when the ball of a foot, turned like this, stands on `at` */
  const ankleAt = (out, at, pitch, yaw) => out.copy(BALL).applyQuaternion(euler(q0, pitch, yaw, 0)).negate().add(at);
  /* leg i to an ankle position, not straighter than `bent`; the knee is swung round the line from hip to ankle until it is `kneeX` metres out from the middle */
  function leg(B, i, ankle, pitch, yaw, toe, kneeX, dt, most = 1.6, bent = .985) {
    const S = B.side[i], { q, p } = B, s = S.s, a = B.hipJoint(p[S.thigh], i), full = S.lt0 + S.ls0; v0.subVectors(ankle, a); const d = v0.length() || 1e-6; S.kl = clamp(d / (full * bent), 1, most); S.lt = S.lt0 * S.kl; S.ls = S.ls0 * S.kl; v0.multiplyScalar(1 / d);
    e1.set(0, .25, 1).addScaledVector(v0, -(v0.y * .25 + v0.z)).normalize(); e2.crossVectors(v0, e1); if (e2.x * s < 0) e2.negate();
    const l = Math.min(d, (S.lt + S.ls) * .99), c = clamp((S.lt * S.lt + l * l - S.ls * S.ls) / (2 * S.lt * l), -1, 1), hi = S.lt * Math.sqrt(1 - c * c) + 1e-5, A = e1.x * s * hi, C = e2.x * s * hi, R = Math.hypot(A, C) || 1e-6, want = clamp(Math.atan2(C, A) - Math.acos(clamp((kneeX - (a.x + v0.x * c * S.lt) * s) / R, -.93, .93)), -.7, 1.35), t = S.swing = dt && S.swing !== undefined ? S.swing + clamp((want - S.swing) * (1 - Math.exp(-dt * 16)), -9 * dt, 9 * dt) : want;
    pole.copy(e1).multiplyScalar(Math.cos(t)).addScaledVector(e2, Math.sin(t)); reach(a, ankle, S.lt, S.ls, pole, mid, end, .006); p[S.shin].copy(mid); p[S.foot].copy(end);
    v0.subVectors(mid, a); v1.subVectors(end, mid); frame(q[S.thigh], v0, hinge(v0, v2)).multiply(S.rt); frame(q[S.shin], v1, hinge(v1, v2)).multiply(S.rs); euler(q[S.foot], pitch, yaw, 0); q[S.toe].copy(q[S.foot]).multiply(euler(q0, toe, 0, 0)); return end.distanceTo(ankle);
  }

  /* after Body.write: the stretch goes into the bones' own matrices, without shearing what hangs on them */
  const S1 = new Matrix4(), R = new Matrix4(), dir = new Vector3(), ONE = new Vector3(1, 1, 1);
  const along = (out, d, k) => { const { x, y, z } = d; k -= 1; return out.set(1 + k * x * x, k * x * y, k * x * z, 0, k * x * y, 1 + k * y * y, k * y * z, 0, k * x * z, k * y * z, 1 + k * z * z, 0, 0, 0, 0, 1); };
  function pull(bones, a, b, c, k) {
    const A = bones[a], M = bones[b], E = bones[c]; if (k < 1.001) { for (const o of [A, M, E]) o.matrixAutoUpdate = true; return; }
    for (const o of [A, M, E]) { o.matrixAutoUpdate = false; o.matrixWorldNeedsUpdate = true; } dir.copy(M.position).normalize(); A.matrix.compose(A.position, A.quaternion, ONE).multiply(along(S1, dir, k));
    M.matrix.makeTranslation(M.position.x, M.position.y, M.position.z).multiply(along(S1, dir, 1 / k)).multiply(R.makeRotationFromQuaternion(M.quaternion)); dir.copy(E.position).normalize(); M.matrix.multiply(along(S1, dir, k));
    E.matrix.makeTranslation(E.position.x, E.position.y, E.position.z).multiply(along(S1, dir, 1 / k)).multiply(R.makeRotationFromQuaternion(E.quaternion));
  }
  function write(B) { B.write(); for (const S of B.side) { B.bones[S.arm].position.z += S.fwd; /* Body.write leaves this out */ pull(B.bones, S.thigh, S.shin, S.foot, S.kl); pull(B.bones, S.arm, S.fore, S.hand, S.ka); } }
  function relax(bones) { for (const L of 'LR') for (const n of ['thigh', 'shin', 'foot', 'arm', 'fore', 'hand']) bones[n + L].matrixAutoUpdate = true; }
  return { prepare, handTurn, wristAt, hold, ankleAt, leg, write, relax, BALL, HEEL };
}
/* the smallest t in 0..1 for which far(t) <= top; far falls as t grows */
export function solve(far, top) { if (far(0) <= top) return 0; if (far(1) > top) return 1; let a = 0, b = 1; for (let k = 0; k < 14; k++) { const c = (a + b) / 2; if (far(c) > top) a = c; else b = c; } far(b); return b; }
