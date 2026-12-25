/* Somebody comes off a bike or out of a car: thrown, tumbles, slides, lies there, gets up, shakes it off. Interface: FALL.md.
   The fall itself is a ragdoll (ragdoll.js) with muscles of its own; getting up is a row of poses that starts from wherever the ragdoll ended.
   Both speak the same language, a Pose of points and turns in world space, and one function (wear) puts that on the bones. */
import { Vector3, Quaternion } from 'three';
import { Ragdoll, shape, inside, far, HL, HR, W, SL, SR, HD, EL, AL, KL, FL, TL, N } from './ragdoll.js';

/* Change any of these any time. throwMin, throwMax: speed (m/s) somebody flies off at after a slow and a very fast crash; lift, liftCar: how fast they go up; spin: how much they tumble;
   limp: 1 = as is, more = less muscle; still: seconds until they lie still; lie: seconds they stay down; rise: speed of getting up; dust: seconds of shaking it off */
export const fallLook = { throwMin: 4.0, throwMax: 8.6, lift: 2.5, liftCar: 2.1, spin: 1, limp: 1, still: 2.35, lie: .42, rise: 1.06, dust: 1.05 };

export function makeFall(kit) {
  const { math, form, DY, head: HEAD } = kit, { clamp, lerp, smooth, ease, euler, frame, reach, wrap, damp, bump, D, P } = math, { of, limbs } = kit.person, UP = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1);
  const v = Array.from({ length: 12 }, () => new Vector3()), qa = new Quaternion(), qb = new Quaternion(), qc = new Quaternion(), inv = new Quaternion(), mid = new Vector3(), end = new Vector3();
  const FOOTV = new Vector3(0, -.055, .125 * (form.foot ?? 1)), footRest = frame(new Quaternion(), FOOTV, UP).conjugate();
  const hinge = (d, out, k) => { const a = d.dot(D), p = d.dot(P); return out.copy(P).multiplyScalar(a * k).addScaledVector(D, -p * k); };

  /* how far skin, clothes, hair and bags stand out from the points of the ragdoll, from the model itself: a few hundred vertices round head, shoulders, waist and hips */
  const skins = new WeakMap();
  function skinOf(char, R, hipY, waist, ballY) {
    let k = skins.get(char); if (k) return k; k = { head: [], sho: [], waist: [], hip: [] }; skins.set(char, k); const g = char.mesh?.geometry, A = g?.getAttribute('position'), I = g?.getAttribute('skinIndex'), G = g?.getAttribute('skinWeight'), names = char.mesh?.skeleton?.bones.map(b => b.name); if (!A || !I || !names) return k;
    const over = {}; for (const e of char.extras || []) { const b = e.bone?.isObject3D ? e.bone : char.bones[e.name] || char.bones[e.bone]; if (b) over[b.name] = [e.kind, e.parent?.name || (typeof e.parent === 'string' ? e.parent : b.parent?.name)]; }
    const step = Math.max(1, Math.floor(A.count / 2600)), onHead = n => { for (let i = 0; i < 6 && n; i++) { if (n === 'head') return true; n = over[n]?.[1]; } return false; };
    for (let i = 0; i < A.count; i += step) { const n = names[I.getX(i)], w = G.getX(i), X = A.getX(i), Y = A.getY(i) , Z = A.getZ(i); if (w < .5 * (G.normalized ? 1 : w > 1 ? 255 : 1)) continue; if (n === 'head' || onHead(n) && over[n]?.[1] === 'head') { k.head.push(X * HEAD[0], (Y - R.head.y - DY) * HEAD[1] - ballY, Z * HEAD[2]); continue; } if (/^(arm|fore|hand|thigh|shin|foot|toe|neck)/.test(n) || onHead(n) || over[n]?.[0] === 'cloth') continue; const y = Y - DY; if (y > R.armL.y - .16 && y < R.armL.y + .04) k.sho.push(X, y - R.armL.y, Z); if (Math.abs(y - waist) < .10) k.waist.push(X, y - waist, Z); if (Math.abs(y - hipY) < .09) k.hip.push(X, y - hipY, Z); }
    return k;
  }
  /* how far a cloud of points reaches in a direction */
  const reachOf = (a, x, y, z) => { let m = 0; for (let i = 0; i < a.length; i += 3) { const d = a[i] * x + a[i + 1] * y + a[i + 2] * z; if (d > m) m = d; } return m; };

  /* pel: middle between the hip joints; ph, ch, hd: turns of pelvis, chest, head; per side: hand, elbow (direction), foot (ankle), knee (direction), turn of the foot, turn of the hand and how much of it counts */
  class Pose {
    constructor() { const V2 = () => [new Vector3(), new Vector3()], Q2 = () => [new Quaternion(), new Quaternion()]; this.pel = new Vector3(); this.ph = new Quaternion(); this.ch = new Quaternion(); this.hd = new Quaternion(); this.hand = V2(); this.elbow = V2(); this.foot = V2(); this.knee = V2(); this.fq = Q2(); this.hq = Q2(); this.hw = [0, 0]; this.free = [0, 0]; }
    copy(o) { return this.mix(o, o, 0, 0); }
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
    const doll = new Ragdoll(L), x = doll.x, V = doll.v, now = new Pose(), key = new Pose(), work = new Pose();

    const skin = skinOf(char, R, hipY, waist, ballY), r0 = doll.r.slice(), hq = new Quaternion();
    function measure() { doll.frames(); const { px, py, pz, cx, cy, cz } = doll, set = (i, v2) => { const to = clamp(v2, r0[i] * .45, r0[i] + .13 * sc); doll.r[i] += (to - doll.r[i]) * .35; }; let X = -cx[1], Y = -cy[1], Z = -cz[1], h = reachOf(skin.sho, X, Y, Z) * sc; set(SL, h - X * L.shoW / 2); set(SR, h + X * L.shoW / 2); set(W, reachOf(skin.waist, X, Y, Z) * sc); X = -px[1]; Y = -py[1]; Z = -pz[1]; h = reachOf(skin.hip, X, Y, Z) * sc; set(HL, h - X * L.hipW / 2); set(HR, h + X * L.hipW / 2); hq.copy(now.hd).conjugate(); v[0].set(0, -1, 0).applyQuaternion(hq); set(HD, Math.min(reachOf(skin.head, v[0].x, v[0].y, v[0].z) * sc, L.ball + .07 * sc)); }

    /* ---------- the ground, what stands on it, and where there is room to stand ---------- */
    const ground = (a, b, y) => { const g = o.ground(a, b, y); return Number.isFinite(g) ? g : null; }, solids = []; for (const q of o.solids || []) if (!q.off) { const s = shape(q); if (far(s, p0.x, p0.z) < 24) solids.push(s); }
    const cars = [], mine = { own: 1 }, around = globalThis.Drive?.vehicles || [], fill = (q, w) => { const s = w.spec; q.x = w.x; q.z = w.z; q.c = Math.cos(w.yaw); q.s = Math.sin(w.yaw); q.y0 = w.y; if (w.kind === 'car' || !(w.lie0 > .5)) { q.hx = s.side; q.hz = s.long; q.y1 = w.y + (s.height || 1.2); } else { q.hx = .55; q.hz = s.long * .9; const e = (w.lieSide || 1) * -.0; q.x += q.c * e; q.z -= q.s * e; q.y1 = w.y + .5; } return q; };
    for (const w of around) if (w !== o.v && Math.hypot(w.x - p0.x, w.z - p0.z) < 26) cars.push([fill({}, w), w]); fill(mine, o.v); const every = f => { for (const q of solids) if (f(q)) return true; for (const [q] of cars) if (f(q)) return true; return false; };
    const blocked = (a, b, g, rad, y0, y1, own) => every(q => q.y1 > g + y0 && q.y0 < g + y1 && inside(q, a, b, rad)) || own && mine.y1 > g + y0 && !!inside(mine, a, b, rad), room = (a, b, y) => { const g = ground(a, b, y); return g !== null && Math.abs(g - y) < .5 && !blocked(a, b, g, .3, .28, 1.75, true) ? g : null; };
    const wayTo = (ax, az, bx, bz, y) => { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .12); for (let i = 1; i < n; i++) { const t = i / n, a = lerp(ax, bx, t), b = lerp(az, bz, t); if (blocked(a, b, y, .02, .3, 1.2, false)) return false; } return true; };
    /* the nearest place to stand; nothing solid lies between */
    const place = (a, b, y) => { let g = room(a, b, y); if (g !== null) return { x: a, y: g, z: b }; for (let pass = 0; pass < 2; pass++) for (let q = .15; q < 5; q += .17) for (let i = 0; i < 20; i++) { const t = i * TAU / 20 + q, u = a + Math.sin(t) * q, w = b + Math.cos(t) * q; g = room(u, w, y); if (g !== null && (pass || wayTo(a, b, u, w, y))) return { x: u, y: g, z: w }; } return { x: a, y: ground(a, b, y) ?? y, z: b }; };

    /* ---------- the plan: which way they are thrown, and how far, so that they come down on free ground ---------- */
    const sp0 = Math.hypot(o.vel[0], o.vel[2]), hot = smooth(car ? 14 : 6, 36, Math.max(sp0, o.hard || 0)), yaw0 = car || sp0 < 2 ? vy0 : Math.atan2(o.vel[0], o.vel[2]), zero = ground(p0.x, p0.z, p0.y + .3) ?? p0.y, SP = lerp(fallLook.throwMin + (car ? 1.7 : 0), fallLook.throwMax, hot), side0 = Math.random() < .5 ? 1 : -1;
    const plan = (() => { let best = null, cost = 1e9; const T = SP * .72, D0 = T + SP * SP * .085; for (let j = 0; j < 19; j++) { const a = Math.ceil(j / 2) * (j % 2 ? 1 : -1) * side0 * .19, dx = Math.sin(yaw0 + a), dz = Math.cos(yaw0 + a); let y = zero, d = .45, ok = 0; for (; d < D0 + .8; d += .22) { const px = p0.x + dx * d, pz = p0.z + dz * d, g = ground(px, pz, y), f = d / T, hy = f < 1 ? lerp(car ? 1.05 : .95, .1, f * f) + (f < .5 ? .1 : 0) : .1; if (g === null || Math.abs(g - y) > .32) break; y = g; if (blocked(px, pz, g, .3, hy - .05, hy + .7, false)) break; if (room(px, pz, y) !== null) ok = d; } const c = Math.abs(a) * 1.0 + (D0 - Math.min(ok, D0)) / D0 * 3 + (ok < 1.4 ? 3 : 0); if (c < cost - 1e-6) { cost = c; best = { a, d: Math.max(.6, ok), dx, dz, full: D0 }; } } return best; })();
    const fwd = [Math.sin(yaw0), Math.cos(yaw0)], tight = clamp(plan.d / plan.full, .35, 1), speed = SP * Math.sqrt(tight), turnBy = Math.abs(plan.a) > .05;

    /* ---------- the first moment: exactly where they sat, at the speed they had ---------- */
    const hold = B.side.map(S => [S.ka, S.kl]), at = (i, p, dy = 0, dz = 0) => { v[0].copy(p); if (dy || dz) v[0].add(v[1].set(0, dy, dz)); world(v[0], v[0]); x[i * 3] = v[0].x; x[i * 3 + 1] = v[0].y; x[i * 3 + 2] = v[0].z; };
    for (let i = 0; i < 2; i++) { const S = B.side[i]; B.hipJoint(v[2], i); at(HL + i, v[2]); at(SL + i, B.carry(v[2], 'chest', R[S.arm].x, R[S.arm].y, R[S.arm].z)); at(EL + i, B.p[S.fore]); at(AL + i, B.p[S.hand]); at(KL + i, B.p[S.shin]); at(FL + i, B.p[S.foot]); v[2].copy(FOOTV).applyQuaternion(B.q[S.foot]).add(B.p[S.foot]); at(TL + i, v[2]); doll.stretch[i] = S.ka; doll.stretch[2 + i] = S.kl; }
    { qa.copy(B.q.hips).slerp(B.q.chest, .5); v[2].subVectors(R.spine, R.hips).applyQuaternion(B.q.hips).add(B.p.hips); v[3].set(0, waist - R.spine.y, 0).applyQuaternion(B.q.spine).add(v[2]); at(W, v[3]); v[2].set(0, ballY, 0).applyQuaternion(B.q.head).add(B.p.head); at(HD, v[2]); }
    const was = {}; for (const k of ['hips', 'spine', 'chest', 'neck', 'head', 'handL', 'handR', 'footL', 'footR', 'toeL', 'toeR']) was[k] = rot0.clone().multiply(B.q[k]); const wasHip = world(new Vector3(), B.p.hips), fwd0 = B.side.map(S => [S.up, S.fwd || 0]), off = {}; let offPel = null, firm = 1;
    const com = [0, 0, 0]; { let m = 0; for (let i = 0; i < 5; i++) { for (let k = 0; k < 3; k++) com[k] += x[i * 3 + k]; m++; } for (let k = 0; k < 3; k++) com[k] /= m; }
    /* thrown forwards, a little up, and over: the upper body goes first */
    const spin = (car ? 4.6 : lerp(3.0, 4.6, hot) * (Math.random() < .3 ? .55 : 1)) * fallLook.spin, twist = (Math.random() - .5) * (car ? 1.2 : 2.6) * fallLook.spin + clamp(o.v.lean || 0, -.8, .8) * 2, roll = (Math.random() - .5) * 2.2 * fallLook.spin + clamp(o.v.lean || 0, -.8, .8) * 2.4, lift = (car ? fallLook.liftCar : fallLook.lift) * lerp(.85, 1.1, hot);
    const go = Math.max(sp0, speed); for (let i = 0; i < N; i++) { const a = i * 3, X = x[a] - com[0], Y = x[a + 1] - com[1], Z = x[a + 2] - com[2], w = [fwd[1] * spin + fwd[0] * roll, twist, -fwd[0] * spin + fwd[1] * roll]; V[a] = fwd[0] * go + (w[1] * Z - w[2] * Y); V[a + 1] = (car ? .5 : lift) + (w[2] * X - w[0] * Z); V[a + 2] = fwd[1] * go + (w[0] * Y - w[1] * X); }

    /* ---------- a car: out through the opening of the screen, over the bonnet ---------- */
    const eyeAt = spec.driver?.eye, sill = car ? eyeAt[1] - .19 : 0, cowl = car ? eyeAt[2] + 1.08 : 0, top = car ? eyeAt[2] + .47 : 0; let out = !car, clear = 0;
    function screen(h) {
      const w = o.v, c = Math.cos(w.yaw), s = Math.sin(w.yaw); let all = true;
      for (let i = 0; i < N; i++) {
        const a = i * 3, dx = x[a] - w.x, dz = x[a + 2] - w.z, X = dx * c - dz * s, Z = dx * s + dz * c, rr = doll.r[i] * .55, front = spec.long - .1; if (Z < cowl + .1) all = false; if (Z > front || Math.abs(X) > spec.side + .05 || Z < top - .3) { if (!(Z < top - .3)) continue; }
        /* the lowest and the highest way through at this place */
        const lo = w.y + (Z > cowl ? lerp(sill - .02, sill - .17, (Z - cowl) / Math.max(.2, front - cowl)) : lerp(sill - .30, sill, smooth(top - .15, cowl, Z))) + rr, hi = w.y + spec.height - .07 - rr; if (Z > top - .15) { if (x[a + 1] < lo) { const u = Math.min(lo - x[a + 1], 9 * h); x[a + 1] += u; if (V[a + 1] < 0) V[a + 1] *= .5; if (Z > cowl) { V[a] *= 1 - 1.2 * h; V[a + 2] *= 1 - 1.2 * h; } } }
        if (Z < top + .06 && x[a + 1] > hi) { x[a + 1] = hi; if (V[a + 1] > 0) V[a + 1] = 0; } const wide = spec.side - .20 - rr * .5; if (Z < cowl + .15 && Math.abs(X) > wide) { const u = (Math.abs(X) - wide) * Math.sign(X) * .3; x[a] -= u * c; x[a + 2] += u * s; }
      }
      if (all) out = true;
    }

    /* ---------- what they do about it ---------- */
    let t = 0, T = 0, landed = -1, phase = 'fly', style = car || Math.random() < .55 ? 'reach' : 'flail', lieAt = 0, wantFace = 0, slow = 0; const hands = [Math.random() * 6, Math.random() * 6], cx = doll.cx, cy = doll.cy, cz = doll.cz, px = doll.px, py = doll.py, pz = doll.pz, CH = [SL, SR, W], PE = [HL, HR, W];
    const toChest = (i, X, Y, Z, k) => { const s = i % 2 ? -1 : 1, a = (SL + i % 2) * 3; doll.pull(i, x[a] + cx[0] * X * s + cy[0] * Y + cz[0] * Z, x[a + 1] + cx[1] * X * s + cy[1] * Y + cz[1] * Z, x[a + 2] + cx[2] * X * s + cy[2] * Y + cz[2] * Z, k, CH); };
    const legTo = (i, up, bend, k, wide = .10) => { const s = i ? -1 : 1, a = (HL + i) * 3, lt = L.thigh, f = Math.sin(up), u = -Math.cos(up), g = up - bend, f2 = f * lt + Math.sin(g) * L.shin, u2 = u * lt - Math.cos(g) * L.shin, w = wide * s, K = (j, W2, U, F, kk) => doll.pull(j, x[a] + px[0] * W2 + py[0] * U + pz[0] * F, x[a + 1] + px[1] * W2 + py[1] * U + pz[1] * F, x[a + 2] + px[2] * W2 + py[2] * U + pz[2] * F, kk, PE); K(KL + i, w * lt, u * lt, f * lt, k); K(FL + i, w * legs, u2, f2, k); };
    function muscles() {
      const m = 1 / fallLook.limp, hy = (x[1] + x[4]) / 2 - doll.under(HL), vy = (V[1] + V[4]) / 2, fall = (vy + Math.sqrt(Math.max(0, vy * vy + 19.6 * Math.max(0, hy - L.deep)))) / 9.81, vh = Math.hypot(V[W * 3], V[W * 3 + 2]), prone = -cz[1], A = arms;
      if (car && !out) { /* dives out: arms ahead of the head, legs drawn up out of the footwell and trailing */
        doll.bend = -.05; doll.stiff = .05; doll.nod = -.2; for (let i = 0; i < 2; i++) { toChest(AL + i, .02, A * .78, A * .42, .10); legTo(i, -.05, .25, .05, .05); } return;
      }
      if (landed < 0) {
        const soon = smooth(.30, .10, fall) * smooth(.12, .3, t); doll.nod = lerp(.05, prone > .3 ? -.35 : .5, soon); doll.stiff = .035 * m; doll.bend = lerp(style === 'reach' ? -.05 : .25, prone > .3 ? -.1 : .75, soon);
        for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, w = t * 13 + i * 2.6 + hands[0]; /* arms: reach out or row through the air; then brace, or cover the head */
          let X = .10, Y = style === 'reach' ? .62 : .30 + .45 * Math.sin(w), Z = style === 'reach' ? .62 : .35 + .5 * Math.cos(w); X = lerp(X, style === 'reach' ? .18 : .45, smooth(0, .2, t)); const cover = prone > .1 ? [.16, .22, .78] : [-.02, .62, .55]; X = lerp(X, cover[0], soon); Y = lerp(Y, cover[1], soon); Z = lerp(Z, cover[2], soon); toChest(AL + i, X * A, Y * A, Z * A, .055 * m * smooth(0, .12, t));
          const kick = Math.sin(t * 11 + i * Math.PI + hands[1]); legTo(i, lerp(.55 + .6 * kick, prone > .1 ? -.1 : 1.5, soon), lerp(1.0 + .45 * kick, prone > .1 ? .35 : 1.9, soon), .035 * m * smooth(.05, .22, t), .10 + (s > 0 ? .02 : 0)); }
        return;
      }
      const since = t - landed, tumble = smooth(1.2, 3.2, vh), over = clamp(1 - Math.abs(cz[1]), 0, 1), weak = m * smooth(fallLook.still + .1, fallLook.still - .9, t);
      if (prone > .55) { /* on the belly: arms ahead, steering and braking, shins kicked up, chin off the ground */
        doll.bend = lerp(.05, -.24, tumble); doll.nod = -.45 * lerp(.6, 1, tumble); doll.stiff = .05 * weak + .012; for (let i = 0; i < 2; i++) { const w = Math.sin(t * 9 + i * 2.1); toChest(AL + i, A * (.42 + .10 * w), A * (.52 - .16 * w * tumble), A * .10, .045 * weak + .003); legTo(i, -.15, lerp(.25, .95 + .35 * Math.sin(t * 10 + i * 2.4), tumble * smooth(0, .25, since)), .035 * weak + .002, .16); }
      } else if (tumble > .15 && over > .25 || since < .3) { /* rolling: a loose ball, arms round the head */
        doll.bend = .72; doll.nod = .5; doll.stiff = .06 * weak + .01; for (let i = 0; i < 2; i++) { toChest(AL + i, .02 * A, .46 * A, .72 * A, .05 * weak + .003); legTo(i, 1.45 - i * .35, 1.75 - i * .4, .04 * weak + .002); }
      } else { /* coming to rest on the back or side: legs flop open, one knee up */
        doll.bend = .08; doll.nod = .12; doll.stiff = .03 * weak + .01; for (let i = 0; i < 2; i++) { toChest(AL + i, A * .62, A * (-.35 + .5 * i), A * .05, .022 * weak + .002); legTo(i, i ? .75 : .12, i ? 1.35 : .25, .022 * weak + .002, .2); }
      }
      /* nobody comes to rest on their side: they settle onto belly or back */
      if (t > fallLook.still - .9) { if (!wantFace) wantFace = cz[1] > -.15 ? 1 : -1; const e = 1 - cz[1] * wantFace; if (e > .08) { const u = (cx[1] * wantFace > 0 ? 1 : -1) * .0022 * sc * smooth(.05, .5, e) * smooth(fallLook.still - .9, fallLook.still - .4, t); for (const i of [SL, HL]) for (let k = 0; k < 3; k++) { x[i * 3 + k] -= cz[k] * u; x[i * 3 + 3 + k] += cz[k] * u; } } }
    }
    /* from outside: the air takes the extra speed, and a gentle hand turns the flight towards free ground */
    function push(_, h) {
      let vx = 0, vz = 0, X = 0, Z = 0; for (let i = 0; i < 5; i++) { vx += V[i * 3] / 5; vz += V[i * 3 + 2] / 5; X += x[i * 3] / 5; Z += x[i * 3 + 2] / 5; } const sp = Math.hypot(vx, vz); let ax = 0, az = 0;
      if ((landed < 0 || t < .7) && sp > speed) { const k = car ? 30 : 22; ax -= vx / sp * (sp - speed) * k; az -= vz / sp * (sp - speed) * k; }
      if (car && !out) { const w = o.v, f = [Math.sin(w.yaw), Math.cos(w.yaw)], z = (X - w.x) * f[0] + (Z - w.z) * f[1], y = (x[1] + x[4]) / 2, want = w.y + sill + L.deep * .8, vy = (V[1] + V[4]) / 2, need = clamp((want - y) / Math.max(.03, (cowl - z) / Math.max(4, sp)), -2, 7); for (let i = 0; i < N; i++) V[i * 3 + 1] += (need - vy) * (i === HL || i === HR || i >= KL ? 22 : 7) * h; clear = z; }
      if (car && out && phase === 'fly' && !push.done) { push.done = 1; for (let i = 0; i < N; i++) V[i * 3 + 1] += (lift - (V[1] + V[4]) / 2) * .8; }
      const rx = X - com[0], rz = Z - com[2], along = rx * plan.dx + rz * plan.dz, lat = rx * plan.dz - rz * plan.dx, latV = vx * plan.dz - vz * plan.dx, go = !car || out || clear > cowl - .15;
      if (go && (turnBy || Math.abs(lat) > .8) && sp > .3) { const f = clamp(-lat * 22 - latV * 9, -38, 38) * (landed < 0 ? 1 : .4); ax += plan.dz * f; az -= plan.dx * f; if (landed < 0) { const s = clamp((speed * .9 - (vx * plan.dx + vz * plan.dz)) * 9, 0, 32); ax += plan.dx * s; az += plan.dz * s; } }
      if (along > plan.d - .3 && landed >= 0) { const s = vx * plan.dx + vz * plan.dz; if (s > 0) { ax -= plan.dx * s * 9; az -= plan.dz * s * 9; } }
      doll.grip = doll.high ? .25 : 1; if (doll.high && f.spot) { const dx = f.spot.x - X, dz = f.spot.z - Z, l = Math.hypot(dx, dz) || 1; ax += dx / l * 14; az += dz / l * 14; } doll.high = 0;
      for (let i = 0; i < N; i++) { V[i * 3] += ax * h; V[i * 3 + 2] += az * h; }
      /* flesh is not a chain: limbs lose speed against the part they hang on, and the ground takes the swing out of a tumble */
      const pre = V, ease1 = 1 - Math.exp(-h * 9), ease2 = landed >= 0 ? 1 - Math.exp(-h * 2.6) : 0; for (const [i, j] of TIES) for (let k = 0; k < 3; k++) { const a = i * 3 + k, d = (pre[a] - pre[j * 3 + k]) * ease1; V[a] -= d; } if (ease2) { let Y = 0; for (let i = 0; i < 5; i++) Y += V[i * 3 + 1] / 5; vx += ax * h; vz += az * h; for (let i = 0; i < N; i++) { V[i * 3] += (vx - V[i * 3]) * ease2; V[i * 3 + 2] += (vz - V[i * 3 + 2]) * ease2; V[i * 3 + 1] += (Y - V[i * 3 + 1]) * ease2; if (V[i * 3 + 1] > 1.6) V[i * 3 + 1] -= (V[i * 3 + 1] - 1.6) * 20 * h; } }
      /* the last of the movement dies away */
      if (landed >= 0) { const k = 9 * smooth(fallLook.still - .55, fallLook.still + .1, t) + .5, e = Math.exp(-k * h); for (let i = 0; i < N; i++) { V[i * 3] *= e; V[i * 3 + 2] *= e; if (doll.touch[i] < .3 || k > 5) V[i * 3 + 1] *= Math.exp(-k * .5 * h); } }
    }

    /* ---------- ragdoll -> pose ---------- */
    const vec = (out, a) => out.set(a[0], a[1], a[2]), pt = (out, i) => out.set(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]);
    function read(o2) {
      doll.frames(); o2.pel.set((x[0] + x[3]) / 2, (x[1] + x[4]) / 2, (x[2] + x[5]) / 2); frame(o2.ph, vec(v[0], py), vec(v[1], pz)); frame(o2.ch, vec(v[0], cy), vec(v[1], cz));
      const n = v[2].set((x[9] + x[12]) / 2 + cy[0] * L.neck, (x[10] + x[13]) / 2 + cy[1] * L.neck, (x[11] + x[14]) / 2 + cy[2] * L.neck); pt(v[3], HD).sub(n); frame(o2.hd, v[3], vec(v[1], cz));
      for (let i = 0; i < 2; i++) {
        const S = B.side[i], a = pt(v[4], SL + i), e = pt(v[5], EL + i), h = pt(o2.hand[i], AL + i); bow(o2.elbow[i], a, e, h, v[6].set(cx[0] * S.s * .5 - cy[0] * .4 - cz[0] * .6, cx[1] * S.s * .5 - cy[1] * .4 - cz[1] * .6, cx[2] * S.s * .5 - cy[2] * .4 - cz[2] * .6), .035 * sc);
        const b = pt(v[4], HL + i), k = pt(v[5], KL + i), f2 = pt(o2.foot[i], FL + i); bow(o2.knee[i], b, k, f2, vec(v[6], pz), .035 * sc); frame(o2.fq[i], pt(v[7], TL + i).sub(f2), v[8].subVectors(k, f2)).multiply(footRest);
        /* a hand that would go into the ground lies flat on it */
        const g = doll.under(AL + i) + .03 * sc, d = v[7].subVectors(h, e).normalize(), len = .105 * (form.hand ?? 1) * sc, low = h.y - g + d.y * len; o2.hw[i] = smooth(.02 * sc, -.02 * sc, low); if (low < .02 * sc) { const y = clamp((g - h.y) / len, -.9, .5), l = Math.hypot(d.x, d.z) || 1e-3, c = Math.sqrt(1 - y * y); if (l < .05) { d.x += v[6].x * .1; d.z += v[6].z * .1; } const l2 = Math.hypot(d.x, d.z) || 1; d.set(d.x / l2 * c, y, d.z / l2 * c); limbs.handTurn(S, o2.hq[i], d, v[8].set(0, -1, 0)); }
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
      out2.copy(p.foot[i]); const g = (phase === 'up' ? wear.lv : doll.under(FL + i)) + .004, low = a => v[5].copy(a).applyQuaternion(p.fq[i]).y * sc, ball = low(BALLP); v[6].set(0, 0, 1).applyQuaternion(p.fq[i]); v[7].set(0, 1, 0).applyQuaternion(p.fq[i]); const down = -v[6].y, near = out2.y + ball - g, a = v[7].y > -.2 ? clamp(Math.atan2(down, Math.max(.05, v[7].y)), 0, 1.25) * smooth(.10 * sc, .02 * sc, near) : 0; bendy[i] = a;
      const c = Math.cos(a), s = Math.sin(a), tip = v[8].set(0, TIP.y * c + TIP.z * s + BALLP.y + .035, BALLP.z + TIP.z * c - TIP.y * s); let need = Math.min(low(HEELP), ball, low(tip), low(INST) - .02 * sc); need = g - (out2.y + need); if (need > 0) out2.y += need;
    }
    const delta = (a, b) => a.clone().multiply(qa.copy(Oq).multiply(b).conjugate()), air = { vx: o.vel[0], vy: o.vel[1] || 0, vz: o.vel[2] };

    /* ---------- getting up ---------- */
    let row = null, step = 0, stepT = 0, stand = null; const quat = (yw, pitch, turn = 0, tilt = 0) => euler(new Quaternion(), pitch, yw + turn, tilt);
    function rows() {
      const back = cz[1] > 0, g = f.spot ? f.spot.y : zero, hx = now.pel.x, hz = now.pel.z; let dx = (x[9] + x[12]) / 2 - hx, dz = (x[11] + x[14]) / 2 - hz; if (Math.hypot(dx, dz) < .05) { dx = py[0]; dz = py[2]; } let ys = Math.atan2(dx, dz) + (back ? Math.PI : 0); const here = (a, b) => ground(a, b, g) ?? g, s = Math.sin(ys), c = Math.cos(ys), Lg = legs, K = L.thigh + .075 * sc, A = arms, Tk = trunk, hipHigh = (R.hips.y + DY) * sc;
      /* a place given from where the hips lay: x to the left, y above the ground, z forwards */
      const pos = (out2, X, Y, Z) => { out2.set(hx + c * X + s * Z, 0, hz - s * X + c * Z); out2.y = here(out2.x, out2.z) + Y; return out2; }, dirW = (out2, X, Y, Z) => out2.set(c * X + s * Z, Y, -s * X + c * Z).normalize();
      const mk = (time, k) => { const p = new Pose(); p.time = time / fallLook.rise; p.arc = k.arc ?? .05; pos(p.pel, k.x || 0, k.y, k.z); p.ph.copy(quat(ys, k.pp, k.py || 0, k.pr || 0)); p.ch.copy(quat(ys, k.cp, k.cy || 0, k.cr || 0)); p.hd.copy(quat(ys, k.hp, k.hy || 0, k.hr || 0)); for (let i = 0; i < 2; i++) { const sd = i ? -1 : 1, h = k.hands[i], q = k.feet[i]; pos(p.hand[i], h[0] * sd, h[1], h[2]); dirW(p.elbow[i], h[3] * sd, h[4], h[5]); p.hw[i] = h[6] || 0; limbs.handTurn(B.side[i], p.hq[i], dirW(v[0], -.15 * sd, 0, 1), v[1].set(0, -1, 0)); pos(p.foot[i], q[0] * sd, q[1], q[2]); dirW(p.knee[i], q[3] * sd, q[4], q[5]); p.fq[i].copy(quat(ys, q[6] || 0, (q[7] || 0) * sd)); } return p; };
      /* k: the side that kneels; the other foot goes in front */
      const kn = side0 > 0 ? 0 : 1, both = (a, b) => kn ? [a, b] : [b, a], palm = .055 * sc, fw = .10 * sc, zs = Tk * .92, list = [];
      const kneel = z => { const front = z + L.thigh * 1.02, foot = [fw * 1.15, SOLE, front, .25, .5, 1, 0, .12], shin = [fw, .10 * sc, z - L.shin * .96, .1, -.25, 1, 1.15, 0]; return { front, foot, shin }; };
      let z0;
      if (!back) {
        const drop = K - A * .93, up = Math.PI / 2 - Math.asin(clamp(-drop / Tk, -.3, .5));
        list.push(mk(.52, { y: L.deep * .95, z: 0, pp: 1.42, cp: .98, hp: .35, arc: .02, hands: [0, 1].map(() => [.25 * sc, palm, zs * .98, .8, .5, -.5, 1]), feet: [0, 1].map(() => [fw, .06 * sc, -Lg * .965, .05, -1, .3, 1.35]) }));
        list.push(mk(.46, { y: K, z: -.02 * sc, pp: up - .02, cp: up + .06, hp: .75, arc: .03, hands: [0, 1].map(() => [.22 * sc, palm, zs * .98, .8, .1, -.7, 1]), feet: [0, 1].map(() => [fw, .06 * sc, -L.shin * .95, .08, -.5, 1, 1.25]) })); z0 = .06 * sc;
      } else {
        list.push(mk(.55, { y: L.deep * .98, z: 0, pp: -.18, cp: .32, hp: .30, arc: .04, hands: [0, 1].map(() => [.27 * sc, palm, -A * .42, .6, .1, -1, .8]), feet: [[fw * 1.3, SOLE, Lg * .60, .22, 1, .6, 0, .1], [fw * 1.3, SOLE, Lg * .66, .22, 1, .6, 0, .1]] }));
        z0 = Lg * .60 - L.thigh * 1.02; const q = kneel(z0), lean = kn ? 1 : -1; /* over one side: hand on the floor, hips up, the shin folds under */
        list.push(mk(.50, { y: K * .74, z: z0 * .62, x: -lean * .05 * sc, pp: .30, pr: lean * .30, cp: .62, cr: lean * .22, hp: .35, hr: lean * .1, arc: .05, hands: both([fw * 1.4, K + .06 * sc, q.front - .02, .8, .1, -.6, 0], [.34 * sc, palm, z0 * .3, .8, .3, -.6, 1]), feet: both(q.foot, [fw * .6, .08 * sc, z0 * .62 - L.shin * .30, .5, -.1, 1, .9, .3]) }));
      }
      const q = kneel(z0), zf = q.front - .02 * sc;
      list.push(mk(back ? .42 : .50, { y: K + .01 * sc, z: z0 + .02, pp: .22, cp: .42, hp: .30, hr: .1 * side0, arc: .07, hands: both([fw * 1.2, K + .11 * sc, q.front - .01, .8, .1, -.6, 0], [fw * 1.7, K * 1.0, z0 + L.thigh * .45, .8, 0, -.8, 0]), feet: both(q.foot, q.shin) }));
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
      sway = damp(sway, feet[0].u < 1 ? -.03 : feet[1].u < 1 ? .03 : 0, 9, dt); const D2 = fallLook.dust, w = bump(upT, .05, .3, D2 - .45, D2 - .05), shake = bump(upT, .0, .12, .42, .62) * Math.sin(upT * 21) * .34, pat = Math.sin(upT * 17), lean = w * .20, rise = smooth(0, .35, upT);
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

    /* ---------- each frame ---------- */
    let spotAt = null, done = false; const f = { phase: 'fly', focus: [com[0], com[1], com[2]], spot: { x: p0.x, y: zero, z: p0.z, yaw: vy0 }, onHit: null, first: true, doll, plan };
    const facing = s => { const w = o.v, dx = w.x - s.x, dz = w.z - s.z; return Math.hypot(dx, dz) > .4 ? Math.atan2(dx, dz) : wrap(yaw0 + Math.PI); };
    const seek = force => { const X = (x[0] + x[3]) / 2, Z = (x[2] + x[5]) / 2; if (!force && spotAt && Math.hypot(X - spotAt[0], Z - spotAt[1]) < .3) { if (phase !== 'up') f.spot.yaw = facing(f.spot); return; } spotAt = [X, Z]; f.spot = place(X, Z, doll.floorY ?? zero); f.spot.yaw = facing(f.spot); };
    let hitWait = 0; doll.nod = 0; doll.onHit = (n, i) => { if (landed < 0 && out && i <= HD) { landed = t; } if (n > 1 && hitWait <= 0) { hitWait = .11; f.onHit?.('body', clamp(n / 7, .1, 1)); } }; doll.floorY = zero; doll.look(ground); wear.at = p0; wear.first = 1; const walls = [], seen = q => { for (let i = 0; i < N; i++) if (inside(q, x[i * 3], x[i * 3 + 2], doll.r[i]) && x[i * 3 + 1] - doll.r[i] < q.y1) return true; return false; };
    let left = false; seek(true); read(now); wear(now, 1e-4, zero); /* finds the small difference between ragdoll and the pose of the ride; it melts away in the first moment */
    f.update = dt => {
      if (done) return false; dt = clamp(dt || 0, 0, .1); if (dt < 1e-5) return true; T += dt; hitWait -= dt; const loosen = Math.exp(-dt * 13); firm = firm < .002 ? 0 : firm * loosen; B.side.forEach((S, i) => { S.ka = 1 + (S.ka - 1) * loosen; S.kl = 1 + (S.kl - 1) * loosen; if (S.ka < 1.002) S.ka = 1; if (S.kl < 1.002) S.kl = 1; doll.stretch[i] = S.ka; doll.stretch[2 + i] = S.kl; });
      fill(mine, o.v); for (const [q, w] of cars) fill(q, w); let going = true;
      if (phase !== 'up') {
        walls.length = 0; const X = x[W * 3], Z = x[W * 3 + 2]; for (const q of solids) if (far(q, X, Z) < 2.4) walls.push(q); for (const [q] of cars) if (far(q, X, Z) < 2.4) walls.push(q); if (!left && (!car || out) && (!seen(mine) || t > 1.3)) left = true; if (left) walls.push(mine); /* the wall the car stands against does not stop somebody who is still inside */ doll.walls = car && !out ? [] : walls;
        const n = Math.max(1, Math.ceil(dt * 240 - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) { if (i % 4 === 0) { doll.look(ground); if (skin.head.length) measure(); } if (car && !out) { screen(h); if (t > .6) out = true; } doll.rise = car && !out ? 7 : landed >= 0 ? 1.7 : 3.4; doll.step(h, muscles, push); t += h; if (landed < 0 && t > 1.5) landed = t; }
        seek(false); const vv = Math.hypot(V[W * 3], V[W * 3 + 1], V[W * 3 + 2]); slow = vv < .25 ? slow + dt : 0; if (landed >= 0 && phase === 'fly' && t > landed + .05) phase = 'slide'; const airborne = x[W * 3 + 1] - doll.under(W) > .75; if (phase === 'slide' && (t > fallLook.still && !airborne || t > 1.2 && slow > .25 || t > 3)) { phase = 'lie'; lieAt = t; } f.phase = phase;
        read(now); wear.vx = V[W * 3]; wear.vz = V[W * 3 + 2]; yaw = vy0; wear(now, dt, doll.floorY); if (phase === 'lie' && t > lieAt + fallLook.lie) { seek(true); rows(); }
      } else {
        wear.vx = wear.vz = 0;
        if (row) {
          const k = row[step]; stepT += dt; const u = clamp(stepT / k.time, 0, 1); work.mix(key, k, lerp(ease(u), smooth(0, 1, u), .5), k.arc * sc); now.copy(work); if (u >= 1) { if (step >= 1) f.onHit?.('step', .35); key.copy(k); step++; stepT = 0; if (step >= row.length) { row = null; key.copy(now); } }
        } else { const ok = upright(dt), u = smooth(0, .42, upT); now.mix(key, target, u); for (let i = 0; i < 2; i++) now.foot[i].copy(target.foot[i]); if (ok) going = false; }
        /* nothing below the ground */
        const lv = ground(now.pel.x, now.pel.z, f.spot.y + .1) ?? f.spot.y; now.pel.y = Math.max(now.pel.y, lv + L.deep * .85); for (let i = 0; i < 2; i++) now.hand[i].y = Math.max(now.hand[i].y, lv + .05 * sc); wear(now, dt, lv);
        if (!row && upT > fallLook.dust - .1 && !going || hand > 0) { handOver(dt); going = hand < 1; }
      }
      { const a = phase === 'up'; f.focus[0] = a ? now.pel.x : x[W * 3]; f.focus[1] = a ? now.pel.y + .15 : x[W * 3 + 1]; f.focus[2] = a ? now.pel.z : x[W * 3 + 2]; }
      if (face) { face.mood = phase === 'fly' || phase === 'slide' ? 'shock' : phase === 'lie' ? 'worried' : row ? 'worried' : 'flat'; face.lookX = face.lookY = 0; }
      if (!going) { done = true; f.spot = { x: stand.x, y: f.spot.y, z: stand.z, yaw: stand.yaw }; for (const S of B.side) { S.ka = S.kl = 1; S.la = S.la0; S.lf = S.lf0; S.lt = S.lt0; S.ls = S.ls0; S.fwd = S.up = 0; } } return going;
    };
    char.fall = f; return f;
  };
}
const TAU = Math.PI * 2, TIES = [[EL, SL], [EL + 1, SR], [AL, EL], [AL + 1, EL + 1], [KL, HL], [KL + 1, HR], [FL, KL], [FL + 1, KL + 1], [TL, FL], [TL + 1, FL + 1], [HD, W]];
