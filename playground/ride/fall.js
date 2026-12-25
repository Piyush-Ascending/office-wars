/* Somebody comes off a bike or out of a car: thrown up and forwards with open arms, a long flat dive, down on the front, a short skid on the belly, a moment of pain, then up again. Interface: FALL.md.
   Everything is a row of poses along one clean arc (no loose limbs). A Pose is a set of points and turns in world space; one function (wear) puts it on the bones. */
import { Vector3, Quaternion } from 'three';
import { Points, shape, inside, far, HL, HR, W, SL, SR, HD, EL, AL, KL, FL, TL, N } from './points.js';

/* Change any of these any time. far: metres flown (10 to 12 feet), farFast: more after a very fast crash; high: metres they rise above the seat, highFast: more after a fast one; skid: metres on the belly; lie: seconds they stay down;
   rise: speed of getting up; dust: seconds of shaking it off */
export const fallLook = { far: 3.2, farFast: .6, high: 1.05, highFast: .35, skid: .95, lie: .75, rise: 1.06, dust: 1.05 };

export function makeFall(kit) {
  const { math, form, DY, head: HEAD } = kit, { clamp, lerp, smooth, ease, euler, frame, reach, wrap, damp, bump, D, P } = math, { of, limbs } = kit.person, UP = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1);
  const v = Array.from({ length: 12 }, () => new Vector3()), qa = new Quaternion(), qb = new Quaternion(), qc = new Quaternion(), inv = new Quaternion(), mid = new Vector3(), end = new Vector3();
  const FOOTV = new Vector3(0, -.055, .125 * (form.foot ?? 1)), footRest = frame(new Quaternion(), FOOTV, UP).conjugate();
  const hinge = (d, out, k) => { const a = d.dot(D), p = d.dot(P); return out.copy(P).multiplyScalar(a * k).addScaledVector(D, -p * k); };

  /* pel: middle between the hip joints; ph, ch, hd: turns of pelvis, chest, head; per side: hand, elbow (direction), foot (ankle), knee (direction), turn of the foot, turn of the hand and how much of it counts */
  class Pose {
    constructor() { const V2 = () => [new Vector3(), new Vector3()], Q2 = () => [new Quaternion(), new Quaternion()]; this.pel = new Vector3(); this.ph = new Quaternion(); this.ch = new Quaternion(); this.hd = new Quaternion(); this.hand = V2(); this.elbow = V2(); this.foot = V2(); this.knee = V2(); this.fq = Q2(); this.hq = Q2(); this.hw = [0, 0]; this.free = [0, 0]; }
    copy(o) { return this.mix(o, o, 0, 0); }
    /* the whole pose somewhere else */
    move(x, y, z) { for (const p of [this.pel, ...this.hand, ...this.foot]) p.set(p.x + x, p.y + y, p.z + z); return this; }
    /* arc: how high a foot is lifted on the way */
    mix(a, b, k, arc = 0) {
      this.pel.lerpVectors(a.pel, b.pel, k); this.ph.slerpQuaternions(a.ph, b.ph, k); this.ch.slerpQuaternions(a.ch, b.ch, k); this.hd.slerpQuaternions(a.hd, b.hd, k);
      for (let i = 0; i < 2; i++) { const hop = Math.sin(Math.PI * k); this.hand[i].lerpVectors(a.hand[i], b.hand[i], k); this.hand[i].y += arc * .5 * hop * smooth(.06, .3, a.hand[i].distanceTo(b.hand[i])); this.foot[i].lerpVectors(a.foot[i], b.foot[i], k); this.foot[i].y += arc * hop * smooth(.04, .25, a.foot[i].distanceTo(b.foot[i])); this.elbow[i].lerpVectors(a.elbow[i], b.elbow[i], k); this.knee[i].lerpVectors(a.knee[i], b.knee[i], k); this.fq[i].slerpQuaternions(a.fq[i], b.fq[i], k); this.hq[i].slerpQuaternions(a.hq[i], b.hq[i], k); this.hw[i] = lerp(a.hw[i], b.hw[i], k); } return this;
    }
  }

  return function startFall(char, o) {
    const r = of(char), B = r.body, obj = char.object, sc = r.sc = obj.scale.y || 1, car = o.kind === 'car', spec = o.v.spec, bones = char.bones, face = char.face, per = r.per, C = 1 / sc;
    if (bones.head) { bones.head.visible = true; bones.head.scale.fromArray(HEAD); } char.riding = true; if (obj.rotation.order !== 'YXZ') { const k = obj.quaternion.clone(); obj.rotation.order = 'YXZ'; obj.quaternion.copy(k); } /* so that rotation.y alone is the way they face */
    { const m = o.body, d = Math.hypot(m[12] - r.pos.x, m[13] - r.pos.y, m[14] - r.pos.z); if (r.fresh || !(d < 2.5)) r.place(o.body); } /* from the last picture, not from where the wall has pushed the machine since */
    const p0 = r.pos.clone(), rot0 = r.rot.clone(), world = (out, p) => out.copy(p).multiplyScalar(sc).applyQuaternion(rot0).add(p0), vy0 = o.v.yaw;
    const R = B.rest, S0 = B.side[0], hipY = R.thighL.y, waist = (R.spine.y + R.chest.y) / 2, ballY = .27 * HEAD[1], BALL = .24 * Math.max(...HEAD) + (HEAD[0] < 1 ? .012 : .022);
    const L = { scale: sc, hipW: R.thighL.x * 2 * sc, shoW: R.armL.x * 2 * sc, low: (waist - hipY) * sc, high: (R.armL.y - waist) * sc, arm: S0.la0 * sc, fore: S0.lf0 * sc, thigh: S0.lt0 * sc, shin: S0.ls0 * sc, foot: .115 * (form.foot ?? 1) * sc, neck: (R.neck.y - R.armL.y) * sc, head: (.05 + ballY) * sc, deep: Math.max(.125, B.deep * (form.slim?.[1] ?? 1)) * sc, ball: BALL * sc }, arms = L.arm + L.fore, legs = L.thigh + L.shin, trunk = L.low + L.high, SOLE = .075 * sc;
    const doll = new Points(), { x, px, py, pz, cx, cy, cz } = doll, now = new Pose(), key = new Pose(), work = new Pose();

    /* ---------- the ground, what stands on it, and where there is room to stand ---------- */
    const ground = (a, b, y) => { const g = o.ground(a, b, y); return Number.isFinite(g) ? g : null; }, solids = []; for (const q of o.solids || []) if (!q.off) { const s = shape(q); if (far(s, p0.x, p0.z) < 24) solids.push(s); }
    const cars = [], mine = { own: 1 }, around = globalThis.Drive?.vehicles || [], fill = (q, w) => { const s = w.spec; q.x = w.x; q.z = w.z; q.c = Math.cos(w.yaw); q.s = Math.sin(w.yaw); q.y0 = w.y; if (w.kind === 'car' || !(w.lie0 > .5)) { q.hx = s.side; q.hz = s.long; q.y1 = w.y + (s.height || 1.2); } else { q.hx = .55; q.hz = s.long * .9; const e = (w.lieSide || 1) * -.0; q.x += q.c * e; q.z -= q.s * e; q.y1 = w.y + .5; } return q; };
    for (const w of around) if (w !== o.v && Math.hypot(w.x - p0.x, w.z - p0.z) < 26) cars.push([fill({}, w), w]); fill(mine, o.v); const every = f => { for (const q of solids) if (f(q)) return true; for (const [q] of cars) if (f(q)) return true; return false; };
    const blocked = (a, b, g, rad, y0, y1, own) => every(q => q.y1 > g + y0 && q.y0 < g + y1 && inside(q, a, b, rad)) || own && mine.y1 > g + y0 && !!inside(mine, a, b, rad), room = (a, b, y) => { const g = ground(a, b, y); return g !== null && Math.abs(g - y) < .5 && !blocked(a, b, g, .3, .28, 1.75, true) ? g : null; };
    const wayTo = (ax, az, bx, bz, y) => { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .12); for (let i = 1; i < n; i++) { const t = i / n, a = lerp(ax, bx, t), b = lerp(az, bz, t); if (blocked(a, b, y, .02, .3, 1.2, false)) return false; } return true; };
    /* the nearest place to stand; nothing solid lies between */
    const place = (a, b, y) => { let g = room(a, b, y); if (g !== null) return { x: a, y: g, z: b }; for (let pass = 0; pass < 2; pass++) for (let q = .15; q < 5; q += .17) for (let i = 0; i < 20; i++) { const t = i * TAU / 20 + q, u = a + Math.sin(t) * q, w = b + Math.cos(t) * q; g = room(u, w, y); if (g !== null && (pass || wayTo(a, b, u, w, y))) return { x: u, y: g, z: w }; } return { x: a, y: ground(a, b, y) ?? y, z: b }; };

    /* ---------- the plan: which way they are thrown, and how far, so that they come down on free ground ---------- */
    const sp0 = Math.hypot(o.vel[0], o.vel[2]), hot = smooth(car ? 14 : 6, 30, Math.max(sp0, o.hard || 0)), yaw0 = car || sp0 < 2 ? vy0 : Math.atan2(o.vel[0], o.vel[2]), zero = ground(p0.x, p0.z, p0.y + .3) ?? p0.y, side0 = Math.random() < .5 ? 1 : -1;
    /* a car's bonnet is flown over first */
    const nose = car ? Math.max(.6, spec.long - spec.driver.eye[2] - .1) : 0, FAR = fallLook.far + fallLook.farFast * hot + nose, HIGH = fallLook.high + fallLook.highFast * hot, SKID = fallLook.skid;
    const plan = (() => { let best = null, cost = 1e9; const all = FAR + SKID, y0 = p0.y + 1; for (let j = 0; j < 19; j++) { const a = Math.ceil(j / 2) * (j % 2 ? 1 : -1) * side0 * .19, dx = Math.sin(yaw0 + a), dz = Math.cos(yaw0 + a); let y = zero, d = .45, ok = 0; for (; d < all + 1.0; d += .2) { const px = p0.x + dx * d, pz = p0.z + dz * d, g = ground(px, pz, y), f = d / FAR, hy = f < 1 ? .15 + (1.0 + HIGH * 2.2 * f) * (1 - f * f * f) * .8 : .1; if (g === null || Math.abs(g - y) > .32) break; y = g; if (blocked(px, pz, g, .3, hy - .05, hy + .7, false)) break; if (room(px, pz, y) !== null) ok = d; } const c = Math.abs(a) + (all - Math.min(ok, all)) / all * 3 + (ok < 1.4 ? 3 : 0); if (c < cost - 1e-6) { cost = c; best = { a, d: Math.max(.6, Math.min(ok, all)), dx, dz, all }; } } return best; })();
    const heading = yaw0 + plan.a, skid = Math.min(SKID, plan.d * .25), fly = plan.d - skid;

    /* ---------- the first moment: exactly where they sat, at the speed they had ---------- */
    const hold = B.side.map(S => [S.ka, S.kl]), at = (i, p, dy = 0, dz = 0) => { v[0].copy(p); if (dy || dz) v[0].add(v[1].set(0, dy, dz)); world(v[0], v[0]); x[i * 3] = v[0].x; x[i * 3 + 1] = v[0].y; x[i * 3 + 2] = v[0].z; };
    for (let i = 0; i < 2; i++) { const S = B.side[i]; B.hipJoint(v[2], i); at(HL + i, v[2]); at(SL + i, B.carry(v[2], 'chest', R[S.arm].x, R[S.arm].y, R[S.arm].z)); at(EL + i, B.p[S.fore]); at(AL + i, B.p[S.hand]); at(KL + i, B.p[S.shin]); at(FL + i, B.p[S.foot]); v[2].copy(FOOTV).applyQuaternion(B.q[S.foot]).add(B.p[S.foot]); at(TL + i, v[2]); }
    { qa.copy(B.q.hips).slerp(B.q.chest, .5); v[2].subVectors(R.spine, R.hips).applyQuaternion(B.q.hips).add(B.p.hips); v[3].set(0, waist - R.spine.y, 0).applyQuaternion(B.q.spine).add(v[2]); at(W, v[3]); v[2].set(0, ballY, 0).applyQuaternion(B.q.head).add(B.p.head); at(HD, v[2]); }
    const was = {}; for (const k of ['hips', 'spine', 'chest', 'neck', 'head', 'handL', 'handR', 'footL', 'footR', 'toeL', 'toeR']) was[k] = rot0.clone().multiply(B.q[k]); const wasHip = world(new Vector3(), B.p.hips), fwd0 = B.side.map(S => [S.up, S.fwd || 0]), off = {}; let offPel = null, firm = 1;
    /* ---------- where they sat -> pose ---------- */
    const vec = (out, a) => out.set(a[0], a[1], a[2]), pt = (out, i) => out.set(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]);
    function read(o2) {
      doll.frames(); o2.pel.set((x[0] + x[3]) / 2, (x[1] + x[4]) / 2, (x[2] + x[5]) / 2); frame(o2.ph, vec(v[0], py), vec(v[1], pz)); frame(o2.ch, vec(v[0], cy), vec(v[1], cz));
      const n = v[2].set((x[9] + x[12]) / 2 + cy[0] * L.neck, (x[10] + x[13]) / 2 + cy[1] * L.neck, (x[11] + x[14]) / 2 + cy[2] * L.neck); pt(v[3], HD).sub(n); frame(o2.hd, v[3], vec(v[1], cz));
      for (let i = 0; i < 2; i++) {
        const S = B.side[i], a = pt(v[4], SL + i), e = pt(v[5], EL + i), h = pt(o2.hand[i], AL + i); bow(o2.elbow[i], a, e, h, v[6].set(cx[0] * S.s * .5 - cy[0] * .4 - cz[0] * .6, cx[1] * S.s * .5 - cy[1] * .4 - cz[1] * .6, cx[2] * S.s * .5 - cy[2] * .4 - cz[2] * .6), .035 * sc);
        const b = pt(v[4], HL + i), k = pt(v[5], KL + i), f2 = pt(o2.foot[i], FL + i); bow(o2.knee[i], b, k, f2, vec(v[6], pz), .035 * sc); frame(o2.fq[i], pt(v[7], TL + i).sub(f2), v[8].subVectors(k, f2)).multiply(footRest);
        o2.hw[i] = 0; o2.hq[i].copy(o2.ch);
      } return o2;
    }
    /* which way a joint points off the line between its neighbours; `lean` when it is nearly straight */
    function bow(out2, a, m, e, lean, soft) { v[9].subVectors(e, a).normalize(); out2.subVectors(m, a); out2.addScaledVector(v[9], -out2.dot(v[9])); const w = clamp(1 - out2.length() / soft, 0, 1); v[10].copy(lean).addScaledVector(v[9], -lean.dot(v[9])).normalize(); return out2.normalize().multiplyScalar(1 - w).addScaledVector(v[10], w + 1e-3).normalize(); }

    /* ---------- pose -> bones ---------- */
    const poleWas = [[new Vector3(), new Vector3()], [new Vector3(), new Vector3()]], Oq = new Quaternion(), Op = new Vector3(); let yaw = vy0;
    const inC = (out2, w) => out2.copy(w).sub(Op).applyQuaternion(inv).multiplyScalar(C);
    /* a joint's side never flips from one frame to the next */
    const calm = (w, pole, from, to, dt) => { v[9].subVectors(to, from).normalize(); pole.addScaledVector(v[9], -pole.dot(v[9])).normalize(); if (w.lengthSq() > .5 && dt) { v[10].copy(w).addScaledVector(v[9], -w.dot(v[9])); if (v[10].lengthSq() > .02) { v[10].normalize(); const a = Math.acos(clamp(v[10].dot(pole), -1, 1)), most = 14 * dt; if (a > most) { v[11].crossVectors(v[9], v[10]); const d = pole.dot(v[11]) < 0 ? -most : most; pole.copy(v[10]).multiplyScalar(Math.cos(d)).addScaledVector(v[11], Math.sin(d)); } } } w.copy(pole); };
    function wear(p, dt, level) {
      const { q, p: b } = B, put = (k, par) => b[k].subVectors(R[k], R[par]).applyQuaternion(q[par]).add(b[par]), fix = k => { const e = off[k]; if (!e) return; qa.copy(inv).multiply(qb.identity().slerp(e, firm)).multiply(qc.copy(Oq).multiply(q[k])); q[k].copy(qa); };
      if (!offPel) offPel = new Vector3();
      wear.lv = level; Op.set(p.pel.x, level, p.pel.z); Oq.setFromAxisAngle(UP, yaw); inv.copy(Oq).conjugate(); { const E = r.extras; if (wear.at) { /* what hangs keeps its place in the world when the origin jumps */ v[0].subVectors(wear.at, Op); if (v[0].lengthSq() > .05 || wear.first) for (const e of E.list) { e.p.add(v[0]); e.was.add(v[0]); } wear.first = 0; wear.at = null; } }
      q.hips.copy(inv).multiply(p.ph); q.chest.copy(inv).multiply(p.ch); const calc = f.first; if (calc) { off.hips = delta(was.hips, q.hips); off.chest = delta(was.chest, q.chest); } fix('hips'); fix('chest'); q.spine.copy(q.hips).slerp(q.chest, .5); if (calc) off.spine = delta(was.spine, q.spine); fix('spine');
      inC(v[0], p.pel); b.hips.set(0, R.hips.y - hipY, 0).applyQuaternion(q.hips).add(v[0]); if (calc) offPel.copy(wasHip).sub(Op).applyQuaternion(inv).multiplyScalar(C).sub(b.hips); b.hips.addScaledVector(offPel, firm);
      put('spine', 'hips'); put('chest', 'spine'); put('neck', 'chest'); q.head.copy(inv).multiply(p.hd); q.neck.copy(q.chest).slerp(q.head, .5); if (calc) { off.head = delta(was.head, q.head); off.neck = delta(was.neck, q.neck); } fix('neck'); fix('head'); put('head', 'neck');
      for (let i = 0; i < 2; i++) {
        const S = B.side[i]; S.up = fwd0[i][0] * firm; S.fwd = fwd0[i][1] * firm; S.la = S.la0 * S.ka; S.lf = S.lf0 * S.ka; S.lt = S.lt0 * S.kl; S.ls = S.ls0 * S.kl;
        /* arm */
        B.carry(b[S.arm], 'chest', R[S.arm].x, R[S.arm].y + S.up, R[S.arm].z + S.fwd); inC(v[0], p.hand[i]); const pole = v[1].copy(p.elbow[i]).applyQuaternion(inv); calm(poleWas[0][i], pole, b[S.arm], v[0], calc ? 0 : dt); reach(b[S.arm], v[0], S.la, S.lf, pole, mid, end, .012); b[S.fore].copy(mid); b[S.hand].copy(end);
        v[2].subVectors(mid, b[S.arm]); v[3].subVectors(end, mid); hinge(v[2], v[4], -1); frame(q[S.arm], v[2], v[4]).multiply(S.ra); hinge(v[3], v[4], -1); frame(q[S.fore], v[3], v[4]).multiply(S.rf);
        q[S.hand].copy(q[S.fore]); if (p.hw[i] > .001) { qa.copy(inv).multiply(p.hq[i]); const a = q[S.fore].angleTo(qa); q[S.hand].slerp(qa, p.hw[i] * (a > 1.45 ? 1.45 / a : 1)); } if (calc) off[S.hand] = delta(was[S.hand], q[S.hand]); fix(S.hand); /* wrists turn at a wrist's pace */
        qa.copy(q[S.fore]).conjugate().multiply(q[S.hand]); if (calc) S.wrist.copy(qa); else { const a = S.wrist.angleTo(qa); S.wrist.slerp(qa, a < 1e-4 ? 1 : Math.min(1, 24 * dt / a)); q[S.hand].copy(q[S.fore]).multiply(S.wrist); }
        v[3].normalize(); qb.copy(q[S.fore]).conjugate().premultiply(q[S.hand]); if (qb.w < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w); q[S.fore].premultiply(qa.setFromAxisAngle(v[3], 2 * Math.atan2(qb.x * v[3].x + qb.y * v[3].y + qb.z * v[3].z, qb.w) * .45));
        /* leg */
        B.hipJoint(b[S.thigh], i); ground2(p, i, v[0]); inC(v[0], v[0]); const kn = v[1].copy(p.knee[i]).applyQuaternion(inv); calm(poleWas[1][i], kn, b[S.thigh], v[0], calc ? 0 : dt); reach(b[S.thigh], v[0], S.lt, S.ls, kn, mid, end, .006); b[S.shin].copy(mid); b[S.foot].copy(end);
        v[2].subVectors(mid, b[S.thigh]); v[3].subVectors(end, mid); hinge(v[2], v[4], 1); frame(q[S.thigh], v[2], v[4]).multiply(S.rt); hinge(v[3], v[4], 1); frame(q[S.shin], v[3], v[4]).multiply(S.rs); q[S.foot].copy(inv).multiply(p.fq[i]); if (calc) { off[S.foot] = delta(was[S.foot], q[S.foot]); off[S.toe] = delta(was[S.toe], q[S.foot]); if (firm > .9) bendy[i] = 0; } fix(S.foot); q[S.toe].copy(q[S.foot]).multiply(qa.setFromAxisAngle(v[5].set(1, 0, 0), -bendy[i])); fix(S.toe);
      }
      f.first = false; r.pos.copy(Op); r.rot.copy(Oq); obj.position.copy(Op); obj.quaternion.copy(Oq); air.vx = damp(air.vx, wear.vx || 0, 12, dt); air.vy = damp(air.vy, 0, 12, dt); air.vz = damp(air.vz, wear.vz || 0, 12, dt); r.finish(air, dt, false, 1);
    }
    /* the ankle goes up as far as the sole needs, and the toes bend when the foot stands on its ball */
    const FS = form.foot ?? 1, HEELP = new Vector3(0, -.075, -.055 * FS), BALLP = new Vector3(0, -.070, .097 * FS), TIP = new Vector3(0, -.035, .075 * FS), INST = new Vector3(0, .01, .10 * FS), bendy = [0, 0];
    function ground2(p, i, out2) {
      out2.copy(p.foot[i]); const g = wear.lv + .004, low = a => v[5].copy(a).applyQuaternion(p.fq[i]).y * sc, ball = low(BALLP); v[6].set(0, 0, 1).applyQuaternion(p.fq[i]); v[7].set(0, 1, 0).applyQuaternion(p.fq[i]); const down = -v[6].y, near = out2.y + ball - g, a = v[7].y > -.2 ? clamp(Math.atan2(down, Math.max(.05, v[7].y)), 0, 1.25) * smooth(.10 * sc, .02 * sc, near) : 0; bendy[i] = a;
      const c = Math.cos(a), s = Math.sin(a), tip = v[8].set(0, TIP.y * c + TIP.z * s + BALLP.y + .035, BALLP.z + TIP.z * c - TIP.y * s); let need = Math.min(low(HEELP), ball, low(tip), low(INST) - .02 * sc); need = g - (out2.y + need); if (need > 0) out2.y += need;
    }
    const delta = (a, b) => a.clone().multiply(qa.copy(Oq).multiply(b).conjugate()), air = { vx: o.vel[0], vy: o.vel[1] || 0, vz: o.vel[2] };

    /* ---------- getting up ---------- */
    let row = null, step = 0, stepT = 0, stand = null; const quat = (yw, pitch, turn = 0, tilt = 0) => euler(new Quaternion(), pitch, yw + turn, tilt);
    function rows() {
      const g = level, hx = now.pel.x, hz = now.pel.z, ys = heading; const here = (a, b) => ground(a, b, g) ?? g, s = Math.sin(ys), c = Math.cos(ys), Lg = legs, K = L.thigh + .075 * sc, A = arms, Tk = trunk, hipHigh = (R.hips.y + DY) * sc;
      /* a place given from where the hips lay: x to the left, y above the ground, z forwards */
      const pos = (out2, X, Y, Z) => { out2.set(hx + c * X + s * Z, 0, hz - s * X + c * Z); out2.y = here(out2.x, out2.z) + Y; return out2; }, dirW = (out2, X, Y, Z) => out2.set(c * X + s * Z, Y, -s * X + c * Z).normalize();
      const mk = (time, k) => { const p = new Pose(); p.time = time / fallLook.rise; p.arc = k.arc ?? .05; pos(p.pel, k.x || 0, k.y, k.z); p.ph.copy(quat(ys, k.pp, k.py || 0, k.pr || 0)); p.ch.copy(quat(ys, k.cp, k.cy || 0, k.cr || 0)); p.hd.copy(quat(ys, k.hp, k.hy || 0, k.hr || 0)); for (let i = 0; i < 2; i++) { const sd = i ? -1 : 1, h = k.hands[i], q = k.feet[i]; pos(p.hand[i], h[0] * sd, h[1], h[2]); dirW(p.elbow[i], h[3] * sd, h[4], h[5]); p.hw[i] = h[6] || 0; limbs.handTurn(B.side[i], p.hq[i], dirW(v[0], -.15 * sd, 0, 1), v[1].set(0, -1, 0)); pos(p.foot[i], q[0] * sd, q[1], q[2]); dirW(p.knee[i], q[3] * sd, q[4], q[5]); p.fq[i].copy(quat(ys, q[6] || 0, (q[7] || 0) * sd)); } return p; };
      /* k: the side that kneels; the other foot goes in front */
      const kn = side0 > 0 ? 0 : 1, both = (a, b) => kn ? [a, b] : [b, a], palm = .055 * sc, fw = .10 * sc, zs = Tk * .92, list = [];
      const kneel = z => { const front = z + L.thigh * 1.02, foot = [fw * 1.15, SOLE, front, .25, .5, 1, 0, .12], shin = [fw, .10 * sc, z - L.shin * .96, .1, -.25, 1, 1.15, 0]; return { front, foot, shin }; };
      let z0; {
        const drop = K - A * .93, up = Math.PI / 2 - Math.asin(clamp(-drop / Tk, -.3, .5));
        list.push(mk(.52, { y: L.deep * .95, z: 0, pp: 1.42, cp: .98, hp: .35, arc: .02, hands: [0, 1].map(() => [.25 * sc, palm, zs * .98, .8, .5, -.5, 1]), feet: [0, 1].map(() => [fw, .06 * sc, -Lg * .965, .05, -1, .3, 1.35]) }));
        list.push(mk(.46, { y: K, z: -.02 * sc, pp: up - .02, cp: up + .06, hp: .75, arc: .03, hands: [0, 1].map(() => [.22 * sc, palm, zs * .98, .8, .1, -.7, 1]), feet: [0, 1].map(() => [fw, .06 * sc, -L.shin * .95, .08, -.5, 1, 1.25]) })); z0 = .06 * sc;
      }
      const q = kneel(z0), zf = q.front - .02 * sc;
      list.push(mk(.50, { y: K + .01 * sc, z: z0 + .02, pp: .22, cp: .42, hp: .30, hr: .1 * side0, arc: .07, hands: both([fw * 1.2, K + .11 * sc, q.front - .01, .8, .1, -.6, 0], [fw * 1.7, K * 1.0, z0 + L.thigh * .45, .8, 0, -.8, 0]), feet: both(q.foot, q.shin) }));
      list.push(mk(.44, { y: hipHigh * .80 - .03 * sc, z: lerp(z0, zf, .66), pp: .50, cp: .78, hp: .42, arc: .03, hands: both([fw * 1.3, K * 1.12, zf + .02, .8, .1, -.7, 0], [fw * 1.3, K * 1.12, zf - L.thigh * .25, .8, .1, -.7, 0]), feet: both(q.foot, [fw * 1.1, SOLE + .03 * sc, z0 + L.thigh * .15, .12, 0, 1, .5, .1]) }));
      stand = { x: hx + s * zf, z: hz + c * zf, yaw: ys, h: hipHigh }; row = list; key.copy(now); step = 0; stepT = 0; f.phase = phase = 'up'; feet = null;
    }
    /* upright: small steps round to the vehicle and onto free ground, a shake of the head, dust off, arms down */
    let feet = null, upT = 0, sway = 0; const target = new Pose();
    function upright(dt) {
      const S = stand, spot = f.spot; upT += dt; const goal = spot.yaw, dyaw = wrap(goal - S.yaw), d = Math.hypot(spot.x - S.x, spot.z - S.z), go = smooth(.12, .4, upT); if (dyaw) { const a = Math.sign(dyaw) * Math.min(Math.abs(dyaw), dt * go * Math.min(4.2, .5 + Math.abs(dyaw) * 5)); S.yaw = wrap(S.yaw + a); } if (d > 1e-4) { const m = Math.min(d, dt * go * Math.min(1.15, .1 + d * 5)); S.x += (spot.x - S.x) / d * m; S.z += (spot.z - S.z) / d * m; }
      const s = Math.sin(S.yaw), c = Math.cos(S.yaw), g = ground(S.x, S.z, spot.y + .1) ?? spot.y, put = (out2, X, Y, Z) => out2.set(S.x + c * X + s * Z, g + Y, S.z - s * X + c * Z);
      if (!feet) feet = [0, 1].map(i => { const w = now.foot[i]; return { x: w.x, z: w.z, y: w.y - SOLE, yaw: S.yaw, u: 1, fx: 0, fz: 0, fy: 0, fyaw: 0 }; });
      let busy = feet.some(q => q.u < 1); for (let i = 0; i < 2; i++) {
        const q = feet[i], sd = i ? -1 : 1, X = per.wide * sd * sc, Z = .012 * sd * sc, hx = S.x + c * X + s * Z, hz = S.z - s * X + c * Z, hy = S.yaw + per.out * sd; if (q.u >= 1 && !busy && (Math.hypot(hx - q.x, hz - q.z) > .025 || Math.abs(wrap(hy - q.yaw)) > .12) && (feet[1 - i].u >= 1) && (i === 0 || Math.hypot(hx - q.x, hz - q.z) >= 0)) { const o2 = feet[1 - i], e2 = Math.hypot(S.x + c * -X + s * -Z - o2.x, S.z + s * X - c * Z - o2.z) + Math.abs(wrap(S.yaw - per.out * sd - o2.yaw)) * .15, e1 = Math.hypot(hx - q.x, hz - q.z) + Math.abs(wrap(hy - q.yaw)) * .15; if (e1 >= e2) { q.u = 0; q.fx = q.x; q.fz = q.z; q.fy = q.y; q.fyaw = q.yaw; busy = true; } }
        if (q.u < 1) { q.u = Math.min(1, q.u + dt / .23); const e = ease(q.u), more = clamp(wrap(goal - S.yaw), -.6, .6) * (1 - q.u); q.x = lerp(q.fx, hx, e); q.z = lerp(q.fz, hz, e); q.yaw = q.fyaw + wrap(hy + more - q.fyaw) * e; const fl = ground(q.x, q.z, g + .1) ?? g; q.y = lerp(q.fy, fl, e) + .045 * sc * Math.sin(Math.PI * q.u); if (q.u >= 1) f.onHit?.('step', .4); }
        target.foot[i].set(q.x, q.y + SOLE, q.z); target.knee[i].set(Math.sin(q.yaw + .1 * sd), 0, Math.cos(q.yaw + .1 * sd)); target.fq[i].copy(quat(q.yaw, .16 * Math.sin(Math.PI * q.u)));
      }
      sway = damp(sway, feet[0].u < 1 ? -.03 : feet[1].u < 1 ? .03 : 0, 9, dt); const D2 = fallLook.dust, w = bump(upT, .05, .3, D2 - .45, D2 - .05), shake = bump(upT, .0, .12, .42, .62) * Math.sin(upT * 13) * .26, pat = Math.sin(upT * 17), lean = w * .20, rise = smooth(0, .35, upT);
      put(target.pel, sway * sc, 0, -.03 * sc * w); target.pel.y = g + (hipY + DY) * sc - lerp(.05, .012, rise) * sc - .02 * sc * w; target.ph.copy(quat(S.yaw, .02 + lean * .6, 0, sway * 1.5)); target.ch.copy(quat(S.yaw, per.slouch + lean * 1.5, w * .10 * Math.sin(upT * 8.5), -sway)); target.hd.copy(quat(S.yaw, per.slouch * .4 + per.chin + w * .32, shake, 0));
      for (let i = 0; i < 2; i++) { const sd = i ? -1 : 1, b = i ? -pat : pat, out3 = Math.max(.226, B.wide + .058); /* hands: brushing the front of the clothes, then down */ put(v[0], lerp(out3, .105, w) * sd * sc, lerp(R.armL.y + DY - .362 * (form.arm ?? 1), (hipY + DY) + .10 + .045 * b, w) * sc, lerp(.05, L.deep * C + .075 + .015 * b, w) * sc); target.hand[i].copy(v[0]); target.elbow[i].set(c * .35 * sd * (1 + w) - s, -.15, -s * .35 * sd * (1 + w) - c); target.hw[i] = 0; target.hq[i].copy(target.hd); }
      return upT > D2 && Math.abs(wrap(goal - S.yaw)) < .02 && Math.hypot(spot.x - S.x, spot.z - S.z) < .01 && feet.every(q => q.u >= 1) || upT > D2 + 2.6;
    }

    /* the pose the walking animator will show next, so that it takes over without a jump: needs the animator (char.animator, or the playground's own) */
    const anim = () => char.animator || (globalThis.PG?.me?.char === char ? globalThis.PG.me.anim : null), snap = new Map(); let hand = 0;
    function handOver(dt) {
      const a = anim(); if (!a?.update) { hand = 1; return; } const k0 = hand; hand = Math.min(1, hand + dt / .38); const mine2 = snap; for (const k in B.q) { const b = bones[k]; if (!b) continue; let e = mine2.get(k); if (!e) mine2.set(k, e = { q: new Quaternion(), p: new Vector3() }); e.q.copy(b.quaternion); e.p.copy(b.position); }
      const extra = r.extras.list.map(e => [e.bone.quaternion.clone(), e.bone.position.clone(), e.bone.scale.clone()]), mat = char.mesh?.material, op = obj.position.clone(), oq = obj.quaternion.clone(), S = stand; char.riding = false;
      if (!k0) a.snap?.(); try { a.update(dt, { x: S.x, y: op.y, z: S.z, yaw: S.yaw, speed: 0, turn: 0, lean: 0, air: false, vy: 0, crouch: 0, action: null, seat: null, look: null, h: 1 }); } finally { char.riding = true; if (char.mesh) char.mesh.material = mat; }
      const w = smooth(0, 1, hand); /* our root sits under the hips, theirs under the feet */ v[0].copy(op).sub(obj.position).applyQuaternion(qa.copy(obj.quaternion).conjugate()).multiplyScalar(C); qb.copy(obj.quaternion).conjugate().multiply(oq); for (const k in B.q) { const b = bones[k], e = mine2.get(k); if (!b) continue; if (k === 'hips') { e.p.applyQuaternion(qb).add(v[0]); e.q.premultiply(qb); } b.quaternion.copy(e.q.slerp(b.quaternion, w)); b.position.lerpVectors(e.p, b.position, w); } r.extras.list.forEach((e, i) => { e.bone.quaternion.copy(extra[i][0].slerp(e.bone.quaternion, w)); e.bone.position.lerpVectors(extra[i][1], e.bone.position, w); });
    }

    /* ---------- the dive ---------- */
    const dirH = [Math.sin(heading), Math.cos(heading)], sideH = [Math.cos(heading), -Math.sin(heading)], palmY = .055 * sc, at2 = (out2, base, X, Y, Z) => out2.set(base.x + sideH[0] * X + dirH[0] * Z, Y, base.z + sideH[1] * X + dirH[1] * Z), toW = (out2, X, Y, Z) => out2.set(sideH[0] * X + dirH[0] * Z, Y, sideH[1] * X + dirH[1] * Z).normalize();
    read(now); const first = new Pose().copy(now), from = now.pel.clone(), flat = L.deep * .95;
    /* a car: first straight out through the opening of the windscreen, in a blink */
    const gate = car ? (() => { const w = o.v, e = spec.driver.eye, z = e[2] + 1.0, dz = z - ((from.x - w.x) * Math.sin(w.yaw) + (from.z - w.z) * Math.cos(w.yaw)); return { x: from.x + Math.sin(w.yaw) * dz, y: w.y + e[1] - .19 + L.deep + .05, z: from.z + Math.cos(w.yaw) * dz, time: .15 }; })() : { x: from.x, y: from.y, z: from.z, time: 0 };
    const left = Math.max(.4, fly - Math.hypot(gate.x - from.x, gate.z - from.z)), endX = gate.x + dirH[0] * left, endZ = gate.z + dirH[1] * left, endY = (ground(endX, endZ, zero + .3) ?? zero) + flat, G = 9.81, tu = Math.sqrt(2 * HIGH / G), td = Math.sqrt(2 * Math.max(.3, gate.y + HIGH - endY) / G), FLY = tu + td, vEnd = .8 * left / FLY, SLIDE = Math.max(.3, 2 * skid / vEnd);
    const footTo = (p, i, toe) => { v[8].copy(p.pel).sub(p.foot[i]); if (Math.abs(v[8].dot(toe)) > .95 * v[8].length()) v[8].y += .4; frame(p.fq[i], toe, v[8]).multiply(footRest); };
    /* in the air: flat out, chest up, arms wide open like wings, legs trailing. Held; only a little sway */
    function dive(p, t2, u) {
      const near = smooth(.80, 1, u), roll = .05 * Math.sin(t2 * 5 + side0), pp = lerp(1.34, 1.50, near), cp = lerp(1.12, 1.30, near); p.ph.copy(quat(heading, pp, 0, roll)); p.ch.copy(quat(heading, cp, 0, roll * 1.4)); p.hd.copy(quat(heading, lerp(.42, .62, near), .05 * Math.sin(t2 * 6), roll));
      const up = v[0].set(0, L.low, 0).applyQuaternion(p.ph).add(p.pel); for (let i = 0; i < 2; i++) {
        const sd = i ? -1 : 1, w = Math.sin(t2 * 6.5 + i * 1.3) * .05, sh = v[1].set(L.shoW / 2 * sd, L.high, 0).applyQuaternion(p.ch).add(up); v[2].set(sd * lerp(.94, .62, near), lerp(.30, .74, near) + w, lerp(-.20, .22, near) + w).normalize().multiplyScalar(arms * .965).applyQuaternion(p.ch); p.hand[i].copy(sh).add(v[2]); p.elbow[i].set(sd * .3, -.35, -.8).applyQuaternion(p.ch); p.hw[i] = 0; p.hq[i].copy(p.ch);
        v[3].set(L.hipW / 2 * sd, 0, 0).applyQuaternion(p.ph).add(p.pel); v[2].set(sd * .20, -1, -.14 - .10 * sd * side0 + w).normalize().multiplyScalar(legs * .955).applyQuaternion(p.ph); p.foot[i].copy(v[3]).add(v[2]); p.knee[i].set(sd * .12, 0, 1).applyQuaternion(p.ph); v[4].set(sd * .1, -.9, .35).applyQuaternion(p.ph).normalize(); footTo(p, i, v[4]);
      } return p;
    }
    /* on the front. a: seconds since the ground was touched. The shins whip up and fall, the chin stays off the road */
    const shoulder = flat + .02 * sc, plant = Math.acos(clamp((L.ball + .012 - shoulder) / L.head, -1, 1)); let thump = [0, 0];
    function prone(p, a, rest) {
      const hit = Math.exp(-a * 9), slip = 1 - smooth(SLIDE * .7, SLIDE + .1, a), g = level; p.pel.y = g + flat + .13 * sc * Math.abs(Math.sin(Math.min(1, a / .23) * Math.PI)) + .03 * sc * Math.sin(clamp((a - .23) / .16, 0, 1) * Math.PI);
      p.ph.copy(quat(heading, 1.50 - .10 * hit, 0, .05 * side0 * slip)); p.ch.copy(quat(heading, lerp(1.46, 1.20, slip * (1 - hit)), 0, .07 * side0 * slip)); p.hd.copy(quat(heading, lerp(plant, .34, slip) , .12 * side0 * (1 - slip) , 0)); const whip = 1.25 * Math.sin(clamp(a / .75, 0, 1) * Math.PI) * (1 - .25 * clamp(a, 0, 1));
      for (let i = 0; i < 2; i++) { const sd = i ? -1 : 1, bang = rest && i === (side0 > 0 ? 0 : 1) ? Math.max(0, Math.sin((a - SLIDE - .22) * 15)) * (a - SLIDE > .22 && a - SLIDE < .22 + .84 * fallLook.lie ? 1 : 0) : 0; if (!bang && thump[i]) f.onHit?.('step', .9); thump[i] = bang > .1 ? 1 : 0;
        at2(p.hand[i], p.pel, sd * (L.shoW / 2 + arms * lerp(.46, .34, slip)), g + palmY + .17 * sc * bang, trunk * .93 + arms * lerp(.40, .74, slip)); toW(p.elbow[i], sd * .85, .55, -.35); limbs.handTurn(B.side[i], p.hq[i], toW(v[0], .1 * sd, 0, 1), v[1].set(0, -1, 0)); p.hw[i] = 1;
        const k = whip * (i === (side0 > 0 ? 0 : 1) ? 1 : .72), kz = -L.thigh * .97; at2(p.foot[i], p.pel, sd * (L.hipW / 2 + .06 * sc), g + .07 * sc + Math.sin(k) * L.shin, kz - Math.cos(k) * L.shin * .98); toW(p.knee[i], sd * .12, -1, .25); toW(v[4], sd * .15, Math.cos(k) * -.35 + Math.sin(k) * .9, -.75 * Math.cos(k) - .1); footTo(p, i, v[4]); }
      return p;
    }

    /* ---------- each frame ---------- */
    let level = zero, done = false, landAt = 0, t = 0, T = 0, phase = 'fly'; const f = { phase, focus: [from.x, from.y, from.z], spot: { x: p0.x, y: zero, z: p0.z, yaw: vy0 }, onHit: null, onCue: null, first: true, plan, heading, FLY, touch: [endX, endY - flat, endZ] };
    const facing = s => { const w = o.v, dx = w.x - s.x, dz = w.z - s.z; return Math.hypot(dx, dz) > .4 ? Math.atan2(dx, dz) : wrap(yaw0 + Math.PI); };
    const seek = () => { f.spot = place(now.pel.x, now.pel.z, level); f.spot.yaw = facing(f.spot); };
    wear.at = p0; wear.first = 1; seek(); wear(now, 1e-4, zero); /* finds the small difference to the pose of the ride; it melts away in the first moment */
    f.update = dt => {
      if (done) return false; dt = clamp(dt || 0, 0, .1); if (dt < 1e-5) return true; T += dt; const loosen = Math.exp(-dt * 11); firm = firm < .002 ? 0 : firm * loosen; B.side.forEach(S => { S.ka = 1 + (S.ka - 1) * loosen; S.kl = 1 + (S.kl - 1) * loosen; if (S.ka < 1.002) S.ka = 1; if (S.kl < 1.002) S.kl = 1; });
      fill(mine, o.v); for (const [q, w] of cars) fill(q, w); let going = true;
      if (phase !== 'up') {
        t += dt; const x0 = now.pel.x, z0 = now.pel.z, t1 = t - gate.time, lv = ground(now.pel.x, now.pel.z, level + .3); if (lv !== null) level = damp(level, lv, 25, dt);
        if (t1 < FLY) {
          const u = clamp(t1 / FLY, 0, 1); if (t1 < 0) { const e = t / gate.time; work.pel.set(lerp(from.x, gate.x, e), lerp(from.y, gate.y, Math.sqrt(e)), lerp(from.z, gate.z, e)); } else { const e = u * (1.2 - .2 * u), s = t1 - tu; work.pel.set(lerp(gate.x, endX, e), gate.y + HIGH - G / 2 * s * s, lerp(gate.z, endZ, e)); }
          dive(work, t, u); const k = smooth(0, car ? .17 : .30, t); if (k < 1) { key.copy(first).move(work.pel.x - from.x, work.pel.y - from.y, work.pel.z - from.z); now.mix(key, work, k); } else now.copy(work);
        } else {
          if (!landAt) { landAt = gate.time + FLY; level = endY - flat; f.onHit?.('body', 1); f.onCue?.('land'); phase = 'slide'; }
          const a = t - landAt, e = clamp(a / SLIDE, 0, 1), d = skid * (1 - (1 - e) * (1 - e)); work.pel.set(endX + dirH[0] * d, 0, endZ + dirH[1] * d); prone(work, a, phase === 'lie'); const k = smooth(0, .10, a); if (k < 1) { dive(key, t, 1); key.move(0, 0, 0); now.mix(key, work, k); now.pel.y = work.pel.y; } else now.copy(work);
          if (e < 1) f.onCue?.('skid', e); else if (phase === 'slide') { phase = 'lie'; f.onCue?.('rest'); }
          if (a > SLIDE + fallLook.lie) { seek(); rows(); f.onCue?.('up'); }
        }
        f.phase = phase; wear.vx = (now.pel.x - x0) / dt; wear.vz = (now.pel.z - z0) / dt; yaw = vy0; wear(now, dt, level);
      } else {
        wear.vx = wear.vz = 0;
        if (row) {
          const k = row[step]; stepT += dt; const u = clamp(stepT / k.time, 0, 1); work.mix(key, k, lerp(ease(u), smooth(0, 1, u), .5), k.arc * sc); now.copy(work); if (u >= 1) { if (step >= 1) f.onHit?.('step', .35); if (step === row.length - 1) f.onCue?.('stand'); key.copy(k); step++; stepT = 0; if (step >= row.length) { row = null; key.copy(now); } }
        } else { const ok = upright(dt), u = smooth(0, .42, upT); now.mix(key, target, u); for (let i = 0; i < 2; i++) now.foot[i].copy(target.foot[i]); if (ok) going = false; }
        /* nothing below the ground */
        const lv = ground(now.pel.x, now.pel.z, f.spot.y + .1) ?? f.spot.y; now.pel.y = Math.max(now.pel.y, lv + L.deep * .85); for (let i = 0; i < 2; i++) now.hand[i].y = Math.max(now.hand[i].y, lv + .05 * sc); wear(now, dt, lv);
        if (!row && upT > fallLook.dust - .1 && !going || hand > 0) { handOver(dt); going = hand < 1; }
      }
      f.focus[0] = now.pel.x; f.focus[1] = now.pel.y + (phase === 'up' ? .15 : 0); f.focus[2] = now.pel.z;
      if (!going) { done = true; f.spot = { x: stand.x, y: f.spot.y, z: stand.z, yaw: stand.yaw }; for (const S of B.side) { S.ka = S.kl = 1; S.la = S.la0; S.lf = S.lf0; S.lt = S.lt0; S.ls = S.ls0; S.fwd = S.up = 0; } } return going;
    };
    char.fall = f; return f;
  };
}
const TAU = Math.PI * 2;
