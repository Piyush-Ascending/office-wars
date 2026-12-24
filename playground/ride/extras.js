/* Hair, cloth, bags and bellies: damped springs hung on the moving bones. Implicit steps, so they stay calm at any frame length. */
import { Vector3, Quaternion } from 'three';
import { windLook } from './wind.js';
const A = new Vector3(), B = new Vector3(), C = new Vector3(), S = new Vector3(), q0 = new Quaternion(), q1 = new Quaternion(), KIND = { hair: [150, 13, .5, .14], cloth: [90, 9, .6, .16], bag: [110, 8, .45, .2], belly: [260, 15, .1, .1] }, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/* in the wind: how far each kind streams back, how much it whips about */
const BLOW = { hair: [1.5, .34], cloth: [1.9, .42], bag: [.28, .07] };

/* headSize: the head's scale; whatever hangs on the head shrinks with it */
export const makeExtras = headSize => class Extras {
  constructor(char, body) {
    this.body = body; this.char = char; this.list = []; this.by = {}; this.fresh = true; this.windy = false;
    for (const e of char.extras || []) {
      const bone = e.bone?.isObject3D ? e.bone : char.bones[e.bone] || char.bones[e.name], K = KIND[e.kind]; if (!bone || !K) continue;
      const par = e.parent?.name || (typeof e.parent === 'string' ? e.parent : bone.parent?.name);
      /* stiff and damp are read as 0..1 around each kind's own feel; larger numbers as the real spring constants */
      const k = e.stiff == null ? K[0] : e.stiff <= 1 ? K[0] * (.4 + 1.2 * e.stiff) : e.stiff, c = e.damp == null ? K[1] : e.damp <= 1 ? K[1] * (.4 + 1.2 * e.damp) : e.damp;
      const it = { name: e.name || bone.name, bone, par, kind: e.kind, k: clamp(k, 20, 900), c: clamp(c, 2, 60), limit: e.limit ?? K[2], len: K[3], home: bone.position.clone(), turn: bone.quaternion.clone(), size: bone.scale.clone(), p: new Vector3(), v: new Vector3(), at: new Vector3(), q: new Quaternion(), goal: new Vector3(), was: new Vector3() };
      it.off = it.home.clone(); if (par === 'head' || this.by[par]?.small) { it.small = true; it.off.multiply(A.fromArray(headSize)); }
      it.deep = this.by[par] ? this.by[par].deep + 1 : 0; it.front = par === 'chest' && it.home.z > .02; it.side = it.home.x < -.01 ? -1 : 1; this.list.push(it); this.by[it.name] = it;
    }
  }
  reset() { this.fresh = true; }
  still() { for (const e of this.list) { e.bone.quaternion.copy(e.turn); e.bone.position.copy(e.home); e.bone.scale.copy(e.size); } this.fresh = true; }
  /* turn and position of the character in the world, its scale, and what moves it. wind (see wind.js, may be left out): riding. Then only the air moves things, not the journey */
  update(dt, wq, wp, scale, wind = null) {
    if (!this.list.length) return; const { q, p } = this.body, n = clamp(Math.ceil(dt * 90), 1, 6), h = dt / n; if (this.windy !== !!wind) { this.windy = !!wind; this.fresh = true; }
    for (const e of this.list) {
      const up = this.by[e.par], pq = up ? up.q : q[e.par], pp = up ? up.at : p[e.par]; if (!pq) continue;
      e.at.copy(e.off).applyQuaternion(pq).add(pp); q1.copy(pq).multiply(e.turn); const blow = wind && BLOW[e.kind], s = blow ? wind.s : 0, hard = 1 + 2.2 * s, k = e.k * hard, c = e.c * Math.sqrt(hard);
      /* the free end, hanging below the bone (a belly: in front of it) */
      A.set(0, e.kind === 'belly' ? 0 : -e.len, e.kind === 'belly' ? e.len : 0).applyQuaternion(q1);
      if (blow) { /* streaming with the air, whipping from side to side, each further link a little later */
        A.multiplyScalar(1 / e.len).applyQuaternion(wq); const f = wind.phase * (e.kind === 'bag' ? .55 : 1) - e.deep * 1.25 + e.side * .9, w = blow[1] * s * (1 + .35 * e.deep) * windLook.hair; S.set(-wind.dir.z, 0, wind.dir.x);
        A.addScaledVector(wind.dir, blow[0] * s * windLook.hair).addScaledVector(S, w * (Math.sin(f) + .4 * Math.sin(f * 1.63 + 1))); A.y += w * (Math.sin(f * 1.31 + 2) * .8 + .5); A.normalize().multiplyScalar(e.len * scale).add(B.copy(e.at).multiplyScalar(scale).applyQuaternion(wq));
      } else { A.add(e.at).multiplyScalar(scale).applyQuaternion(wq); if (!wind) A.add(wp); }
      if (e.kind !== 'belly') A.y -= 5 / k; e.goal.copy(A);
      if (this.fresh || A.distanceToSquared(e.was) > 1) { e.p.copy(A); e.v.set(0, 0, 0); e.was.copy(A); }
      B.subVectors(A, e.was).multiplyScalar(1 / Math.max(dt, 1e-4));
      const air = e.kind === 'belly' ? 0 : .22, den = 1 / (1 + h * c + h * h * k);
      for (let i = 1; i <= n; i++) { C.lerpVectors(e.was, A, i / n); C.sub(e.p); e.v.addScaledVector(C, h * k).addScaledVector(B, h * c * (1 - air)).multiplyScalar(den); e.p.addScaledVector(e.v, h); }
      e.was.copy(A);
      /* back in the bone's own frame */
      C.copy(e.p); if (!wind) C.sub(wp); C.applyQuaternion(q0.copy(wq).conjugate()).multiplyScalar(1 / scale);
      if (e.kind === 'belly') {
        C.sub(e.at).applyQuaternion(q0.copy(q1).conjugate()); const lx = clamp(C.x, -.03, .03), ly = clamp(C.y, -.03, .03), lz = clamp(C.z - e.len, -.02, .02), k = Math.min(1, e.limit * 10);
        e.bone.position.set(e.home.x + lx * k * .6, e.home.y + ly * k, e.home.z + lz * k * .5); const s = ly * k * 1.4; e.bone.scale.set(e.size.x * (1 + s * .5), e.size.y * (1 - s), e.size.z * (1 + s * .5)); e.q.copy(q1);
      } else {
        C.sub(e.at).applyQuaternion(q0.copy(q1).conjugate()).normalize();
        /* a tie or a pass is blown against the chest: it slips round to its side and lifts off a little instead of going through */
        if (s > 0 && e.front && C.z < .05) { const d = .05 - C.z; C.x += e.side * d * .55; C.z = .05 + s * .10 * (1 + Math.sin(wind.phase * .9)); C.normalize(); }
        B.set(0, -1, 0); q0.setFromUnitVectors(B, C); let a = 2 * Math.acos(clamp(q0.w, -1, 1));
        if (a > 1e-4) { const top = e.limit * (1 + 1.5 * s) + (e.kind === 'bag' ? 0 : .12 * s), lim = top * Math.tanh(a / top); const g = Math.sin(lim / 2) / Math.sin(a / 2); q0.set(q0.x * g, q0.y * g, q0.z * g, Math.cos(lim / 2)); }
        e.bone.quaternion.copy(e.turn).multiply(q0); e.q.copy(q1).multiply(q0);
      }
    }
    this.fresh = false;
  }
};
