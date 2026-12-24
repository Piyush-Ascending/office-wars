/* Hair, cloth, bags and bellies: damped springs hung on the moving bones. Implicit steps, so they stay calm at any frame length. */
import { Vector3, Quaternion } from 'three';
import { clamp } from './math.js';
import { FORM } from '../chars/rig.js';
const A = new Vector3(), B = new Vector3(), C = new Vector3(), q0 = new Quaternion(), q1 = new Quaternion(), KIND = { hair: [150, 13, .5, .14], cloth: [90, 9, .6, .16], bag: [110, 8, .45, .2], belly: [260, 15, .1, .1] };

export class Extras {
  constructor(char, body) {
    this.body = body; this.char = char; this.list = []; this.by = {}; this.fresh = true;
    for (const e of char.extras || []) {
      const bone = e.bone?.isObject3D ? e.bone : char.bones[e.bone] || char.bones[e.name], K = KIND[e.kind]; if (!bone || !K) continue;
      const par = e.parent?.name || (typeof e.parent === 'string' ? e.parent : bone.parent?.name);
      /* stiff and damp are read as 0..1 around each kind's own feel; larger numbers as the real spring constants */
      const k = e.stiff == null ? K[0] : e.stiff <= 1 ? K[0] * (.4 + 1.2 * e.stiff) : e.stiff, c = e.damp == null ? K[1] : e.damp <= 1 ? K[1] * (.4 + 1.2 * e.damp) : e.damp;
      const it = { name: e.name || bone.name, bone, par, kind: e.kind, k: clamp(k, 20, 900), c: clamp(c, 2, 60), limit: e.limit ?? K[2], len: K[3], home: bone.position.clone(), turn: bone.quaternion.clone(), size: bone.scale.clone(), p: new Vector3(), v: new Vector3(), at: new Vector3(), q: new Quaternion(), goal: new Vector3(), was: new Vector3() };
      /* whatever hangs on the head shrinks with it */
      it.off = it.home.clone(); if (par === 'head' || this.by[par]?.small) { it.small = true; it.off.multiply(A.fromArray(FORM.head)); }
      this.list.push(it); this.by[it.name] = it;
    }
  }
  reset() { this.fresh = true; }
  still() { for (const e of this.list) { e.bone.quaternion.copy(e.turn); e.bone.position.copy(e.home); e.bone.scale.copy(e.size); } this.fresh = true; }
  /* turn and position of the character in the world, its scale, and what moves it */
  update(dt, wq, wp, scale) {
    if (!this.list.length) return; const { q, p } = this.body, n = clamp(Math.ceil(dt * 90), 1, 6), h = dt / n;
    for (const e of this.list) {
      const up = this.by[e.par], pq = up ? up.q : q[e.par], pp = up ? up.at : p[e.par]; if (!pq) continue;
      e.at.copy(e.off).applyQuaternion(pq).add(pp); q1.copy(pq).multiply(e.turn);
      /* the free end, hanging below the bone (a belly: in front of it) */
      A.set(0, e.kind === 'belly' ? 0 : -e.len, e.kind === 'belly' ? e.len : 0).applyQuaternion(q1).add(e.at).multiplyScalar(scale).applyQuaternion(wq).add(wp); if (e.kind !== 'belly') A.y -= 5 / e.k; e.goal.copy(A);
      if (this.fresh || A.distanceToSquared(e.was) > 1) { e.p.copy(A); e.v.set(0, 0, 0); e.was.copy(A); }
      B.subVectors(A, e.was).multiplyScalar(1 / Math.max(dt, 1e-4));
      const air = e.kind === 'belly' ? 0 : .22, den = 1 / (1 + h * e.c + h * h * e.k);
      for (let i = 1; i <= n; i++) { C.lerpVectors(e.was, A, i / n); C.sub(e.p); e.v.addScaledVector(C, h * e.k).addScaledVector(B, h * e.c * (1 - air)).multiplyScalar(den); e.p.addScaledVector(e.v, h); }
      e.was.copy(A);
      /* back in the bone's own frame */
      C.copy(e.p).sub(wp).applyQuaternion(q0.copy(wq).conjugate()).multiplyScalar(1 / scale);
      if (e.kind === 'belly') {
        C.sub(e.at).applyQuaternion(q0.copy(q1).conjugate()); const lx = clamp(C.x, -.03, .03), ly = clamp(C.y, -.03, .03), lz = clamp(C.z - e.len, -.02, .02), k = Math.min(1, e.limit * 10);
        e.bone.position.set(e.home.x + lx * k * .6, e.home.y + ly * k, e.home.z + lz * k * .5); const s = ly * k * 1.4; e.bone.scale.set(e.size.x * (1 + s * .5), e.size.y * (1 - s), e.size.z * (1 + s * .5)); e.q.copy(q1);
      } else {
        C.sub(e.at).applyQuaternion(q0.copy(q1).conjugate()).normalize(); B.set(0, -1, 0); q0.setFromUnitVectors(B, C); let a = 2 * Math.acos(clamp(q0.w, -1, 1));
        if (a > 1e-4) { const lim = e.limit * Math.tanh(a / e.limit); const s = Math.sin(lim / 2) / Math.sin(a / 2); q0.set(q0.x * s, q0.y * s, q0.z * s, Math.cos(lim / 2)); }
        e.bone.quaternion.copy(e.turn).multiply(q0); e.q.copy(q1).multiply(q0);
      }
    }
    this.fresh = false;
  }
}
