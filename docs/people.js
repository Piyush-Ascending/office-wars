'use strict';
/* Office Wars people: how a character is posed, dressed and drawn. */

/* two-bone reach: joint, clamped end point and the axis the limb bends around */
function ik(S, T, l1, l2, pole) {
  const v = vSub(T, S), d = clamp(vLen(v), .05, l1 + l2 - .002), dir = vNorm(v), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const pp = vNorm(vAdd(pole, dir, -vDot(pole, dir))); return [vAdd(vAdd(S, dir, a), pp, h), vAdd(S, dir, d), vNorm(vCross(pp, dir))];
}
const bendLimb = (A, E, B, N, c2, thick) => setMat(newMat(), A[0], A[1], A[2], c2[0], E[0], E[1], E[2], c2[1], B[0], B[1], B[2], c2[2], N[0], N[1], N[2], 2 + 2 * thick);
function aim(A, B, hint) { const y = vNorm(vSub(B, A)), x = vNorm(vCross(y, hint)), z = vCross(x, y); return setMat(newMat(), x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, B[0], B[1], B[2], 1); }
const ARM1 = .26, ARM2 = .27, LEG1 = .385, LEG2 = .375;
const LONG = { saree: 1 }, HEM = { kurta: 1, salwar: 1 };

/* metres covered by one full left-right cycle; feet stay planted because the cycle is driven by distance */
const strideLen = v => .52 + .37 * clamp(v, 0, 6);
/* one foot over a cycle: [forward, up, toe pitch]. u = 0 is heel strike, u < d is on the ground */
function gait(u, d, A, lift, toe) {
  u -= Math.floor(u);
  if (u < d) { const s = u / d, o = smooth((s - .52) / .48); return [lerp(A, -A, s), o * toe, -.34 * (1 - smooth(s / .2)) + o * .8]; }
  const s = (u - d) / (1 - d); return [lerp(-A, A, smooth(s)) + Math.sin(s * Math.PI) * .03, lerp(toe, 0, smooth(s * 1.3)) + Math.sin(Math.PI * Math.pow(s, .85)) * lift, lerp(.8, -.34, smooth(s * 1.15))];
}

/* ---------- faces ---------- */
/* eye opening, brow tilt (minus = inner end down = angry), brow height, mouth */
const FACE = { flat: [1, 0, 0, 'mFlat'], smile: [.92, .06, .004, 'mSmile'], laugh: [.22, .14, .016, 'mOpen'], angry: [.72, -.42, -.012, 'mFrown'], rage: [1.05, -.55, -.014, 'mGrit'], shock: [1.34, .12, .03, 'mO'], sad: [.8, .42, .006, 'mFrown'], sleepy: [.34, .06, -.002, 'mFlat'], asleep: [.08, .06, -.002, 'mFlat'], smug: [.7, -.08, .006, 'mSmirk'], pain: [.12, -.36, -.008, 'mGrit'], frown: [.86, -.10, -.004, 'mFrown'], scared: [1.25, .4, .02, 'mGrit'] };
const BYACT = { angry: 'rage', windup: 'rage', punch: 'rage', kick: 'rage', fight: 'angry', cheer: 'laugh', dance: 'laugh', laugh: 'laugh', clap: 'smile', wave: 'smile', panic: 'scared', fall: 'shock', sleep: 'asleep', facepalm: 'sad', shrug: 'frown', relax: 'smile', drink: 'smile', eat: 'smile', namaste: 'smile', stretch: 'sleepy', phone: 'smile', search: 'sad', point: 'laugh', cry: 'pain' };
const faceOf = c => (c.moodT > S.time && c.mood) || (c.ko ? 'pain' : null) || BYACT[c.act] || (c.flinch > .3 ? 'pain' : null) || (c.grudge >= 1 && c.lookUntil > S.time ? 'angry' : null) || c.rest || 'flat';
function setMood(c, m, s = 2.5) { c.mood = m; c.moodT = S.time + s; }
const LIPS = { mFlat: 'wFlat', mSmile: 'wSmile', mFrown: 'wFrown', mSmirk: 'wSmirk' };
function drawFace(c, H, time) {
  const f = FACE[faceOf(c)] || FACE.flat, k = c.fk = c.fk || { e: f[0], t: f[1], y: f[2] }; k.e = lerp(k.e, f[0], .22); k.t = lerp(k.t, f[1], .22); k.y = lerp(k.y, f[2], .22); const blink = (time * .31 + c.seed) % 1 < .028 ? .1 : 1, open = Math.max(.07, k.e * blink), gx = clamp((c.glance || 0), -1, 1) * .009;
  const g = c.g, bc = c.hair === HAIR[4] ? '#8b8884' : c.hair; for (const s of [-1, 1]) { R.put(MESH.eye, mMul(H, mTrans(s * .072, .205, .1505), mScale(g ? 1.08 : 1, open, 1))); if (g) R.put(MESH.lash, mMul(H, mTrans(s * .072, .203 + .029 * open, .1515), mScale(s, 1, 1))); R.put(MESH.pupil, mMul(H, mTrans(s * .072 + gx, .203, .1565), mScale(1, Math.min(1, open * 1.05), 1))); R.put(g ? MESH.browW : MESH.brow, mMul(H, mTrans(s * .073, (g ? .259 : .252) + k.y + (open - 1) * .012, g ? .1555 : .158), g ? mMul2(mRotZ(-s * k.t), mScale(s, 1, 1)) : mRotZ(-s * k.t)), bc); }
  const talk = c.bub && c.bub.until > S.time + .4 && Math.sin(time * 15 + c.seed) > -.1; const mo = talk ? (Math.sin(time * 6.3 + c.seed) > .2 ? 'mOpen' : 'mO') : f[3], lip = g && c.lip, soft = lip && LIPS[mo]; if (lip && !soft) R.put(MESH.lipO, mMul(H, mTrans(0, .093, .1525), mScale(mo === 'mO' ? .62 : .98, (mo === 'mGrit' ? .66 : 1) * (talk ? .74 : 1), 1)), lip); R.put(MESH[soft || mo], mMul(H, mTrans(0, c.beard || c.hairStyle === 4 ? .092 : .093, c.beard || c.hairStyle === 4 ? .185 : .1535), mScale(1, talk ? .72 : 1, 1)), lip || '#ffffff');
}

/* ---------- wobble: soft bellies, and ties, cards, cloth and long hair that lag behind the body ----------
   Damped springs driven by how the torso (or head) really moves, in body space. w = speed of the swing, z = damping, the rest are limits. */
const WOB = { near: 8, kick: 1,
  belly: { w: 19, z: .19, up: .06, side: .04, fwd: .035, laugh: 15, hit: 1.1, plop: 1.3 },   /* metres; laugh = shake strength, hit = extra shove when struck, plop = when the bottom meets the chair */
  cloth: { w: 9, z: .17, len: .3, max: .55 },                                      /* tie, lanyard: metres sideways or forward per metre of length */
  hair: { w: 10, z: .16, len: .45, max: .5 }, head: { w: 27, z: .2, hit: 2.6, max: .1 } };
const TAILS = { 1: .6, 6: 1, 7: 1, 10: .6, 11: .8 }, UNDER = { 1: 'capW', 10: 'capW', 11: 'capW', 6: 'capT', 7: 'capT' }, LOOSE = { saree: .16, salwar: .45 };
/* one spring: w[i] is where it is, w[i + 1] how fast; f = push, lo..hi = hard stops with a small bounce. Small fixed steps keep it stable at any frame rate */
function spring(w, i, f, W, Z, lo, hi, dt) {
  const n = Math.ceil(dt * 120), h = dt / n; let x = w[i], v = w[i + 1];
  for (let k = 0; k < n; k++) { v += (f - W * W * x - 2 * Z * W * v) * h; x += v * h; if (x < lo) { x = lo; if (v < 0) v *= -.3; } else if (x > hi) { x = hi; if (v > 0) v *= -.3; } }
  w[i] = x; w[i + 1] = v;
}
const soft = (x, m) => m * Math.tanh(x / m);
/* follow a point of matrix M; leaves the change of speed over the last step, turned into body space, in w[o + 6..8]. False = nothing to do or just reset */
function follow(w, o, M, y, z, dt) {
  const px = M[4] * y + M[8] * z + M[12], py = M[5] * y + M[9] * z + M[13], pz = M[6] * y + M[10] * z + M[14], dx = px - w[o], dy = py - w[o + 1], dz = pz - w[o + 2]; w[o] = px; w[o + 1] = py; w[o + 2] = pz;
  const jump = !(dx * dx + dy * dy + dz * dz < 1); if (jump || w[o + 9] < 2) { if (jump || !w[o + 9]) w[o + 9] = 1; else { w[o + 3] = dx / dt; w[o + 4] = dy / dt; w[o + 5] = dz / dt; w[o + 9] = 2; } return false; }
  const vx = dx / dt, vy = dy / dt, vz = dz / dt, k = 1 / (M[4] * M[4] + M[5] * M[5] + M[6] * M[6]) / dt, ax = (vx - w[o + 3]) * k, ay = (vy - w[o + 4]) * k, az = (vz - w[o + 5]) * k; w[o + 3] = vx; w[o + 4] = vy; w[o + 5] = vz;
  w[o + 6] = M[0] * ax + M[1] * ay + M[2] * az; w[o + 7] = M[4] * ax + M[5] * ay + M[6] * az; w[o + 8] = M[8] * ax + M[9] * ay + M[10] * az; return true;
}
/* c.jig: 0 time, 1 knocked out, 2 step, 3 last flinch, 4.. torso point, 14.. head point (place, speed, change, ready), 24.. belly x y z, 30.. cloth x z, 34 head squash, 36.. hair x z, 40 last sit */
function wobble(c, T) {
  const cx = c.x - cam.eye[0], cz = c.z - cam.eye[2]; if (cx * cx + cz * cz > WOB.near * WOB.near) return null;
  const w = c.jig || (c.jig = new Float64Array(42)), t = S.time, dt = t - w[0]; w[2] = 0; if (dt >= 0 && dt < 1e-4) return w;
  w[0] = t; if (!(dt > 0 && dt < .3)) { w.fill(0, 1); follow(w, 4, T, .2, .12, 1); return w; }
  const st = Math.min(dt, .1), ko = c.ko > 0 ? 1 : 0, fl = c.flinch || 0; w[2] = dt; if (!follow(w, 4, T, .2, .12, dt)) { w.fill(0, 24, 36); w[1] = ko; w[3] = fl; return w; }
  const L = Math.hypot(T[4], T[5], T[6]), gx = -T[1] / L, gy = -T[5] / L, gz = -T[9] / L, hit = fl - w[3] > .3 || ko > w[1]; w[1] = ko; w[3] = fl;
  if (c.belly) {
    const b = WOB.belly, W = b.w, k = WOB.kick, ha = c.act === 'laugh' ? Math.sin((t + c.seed) * 26) * b.laugh * k : 0; if (hit) { w[27] += b.hit * k; w[29] -= b.hit * k; w[25] += (c.kx || .4) > 0 ? .5 : -.5; w[35] += WOB.head.hit * k; } if (c.sit > .96 && w[40] <= .96) w[27] -= b.plop * k; w[40] = c.sit;
    spring(w, 24, 9.8 * gx - w[10] * k, W, b.z, -b.side * 1.6, b.side * 1.6, st); spring(w, 26, 9.8 * (gy + 1) - w[11] * k + ha, W, b.z, -b.up * 1.6, b.up * 1.6, st); spring(w, 28, 9.8 * gz - w[12] * k + ha * .3, W, b.z, -b.fwd * 1.6, b.fwd * 1.6, st); spring(w, 34, 0, WOB.head.w, WOB.head.z, -WOB.head.max, WOB.head.max, st);
  }
  const q = WOB.cloth, g = q.w * q.w * .9, dn = Math.max(.35, -gy); spring(w, 30, g * gx / dn - w[10] / q.len, q.w, q.z, -q.max, q.max, st); spring(w, 32, g * gz / dn - w[12] / q.len, q.w, q.z, c.belly ? -.12 : 0, q.max, st); return w;
}
function wobbleHead(w, H) {
  const dt = w[2]; if (!dt) return; if (!follow(w, 14, H, .1, -.15, dt)) { w.fill(0, 36); return; }
  const q = WOB.hair, L = Math.hypot(H[4], H[5], H[6]), dn = Math.max(.35, H[5] / L), g = q.w * q.w * .9, st = Math.min(dt, .1);
  spring(w, 36, -g * H[1] / L / dn - w[20] / q.len, q.w, q.z, -q.max, q.max, st); spring(w, 38, -g * H[9] / L / dn - w[22] / q.len, q.w, q.z, -q.max, .07, st);
}
/* hang something from height y: the lower a point, the more it moves (sx sideways, sz forward) */
const hang = (y, sx, sz, zs = 1) => setMat(newMat(), 1, 0, 0, 0, -sx, 1, -sz, 0, 0, 0, zs, 0, sx * y, 0, sz * y, 1);

const DUSK = {};
/* far = cheap version for people in the distance */
function drawChar(c, time, far = false, face = !far) {
  const M = n => (far && MESH[n + 'L']) || MESH[n], hh = c.h || 1, wd = c.wd || 1, k = c.sit, u = c.u, go = clamp(c.speed / 1.1, 0, 1) * (1 - k), mv = smooth(go), run = smooth((c.speed - 2.5) / 2.2) * (1 - k), air = c.air || 0, gnd = 1 - air, tt = time + c.seed, wave = Math.cos(u * TAU), dance = c.act === 'dance' ? 1 : 0, bt = time * 7.2;
  const F = mMul(mTrans(c.x, c.y, c.z), mRotY(c.yaw + (dance ? Math.sin(bt * .25) * .5 : 0)));
  if (c.tumble) F.set(mMul(F, mTrans(0, .75 - (c.drop || 0), 0), mRotX(c.tumble), mTrans(0, -.75, 0)));
  F.set(mMul(F, mScale(hh * (1 + (c.squash || 0) * .5), hh * (1 - (c.squash || 0)), hh * (1 + (c.squash || 0) * .5))));
  /* hips: rise over the standing leg when walking, spring when running, sway over the loaded foot */
  const bob = lerp(.017 * Math.cos((u - .29) * 2 * TAU), -.042 * Math.cos((u - .16) * 2 * TAU), run) * mv * gnd - dance * Math.abs(Math.sin(bt)) * .07, idle = (1 - mv) * (1 - k);
  const hipY = lerp(.826 - .024 * mv - .035 * run + bob - (c.crouch || 0) * .16, .57 / hh, k), hipX = (c.slide || 0) / hh + (lerp(.024, .012, run) * Math.cos((u - .29) * TAU) * mv + Math.sin(tt * .55) * .016 * idle + dance * Math.sin(bt) * .06) * gnd;
  const hipYaw = -lerp(.13, .2, run) * wave * mv * gnd, hipRoll = lerp(.05, .03, run) * Math.sin((u - .04) * TAU) * mv * gnd + dance * Math.sin(bt) * .12, nod = c.act === 'call' ? Math.sin(tt * 2.3) * .05 : c.act === 'sleep' ? .75 + Math.sin(tt * .9) * .04 : c.act === 'laugh' ? -.18 + Math.sin(tt * 13) * .08 : c.act === 'phone' ? .4 : c.act === 'facepalm' ? .3 : dance * Math.sin(bt * 2) * .12;
  const lean = lerp(.035 * mv + .19 * run + (c.push || 0) + (c.stoop || 0) - air * .06 + (c.crouch || 0) * .3 + (c.act === 'laugh' ? .3 + Math.sin(tt * 13) * .07 : c.act === 'facepalm' ? .16 : c.act === 'stretch' ? -.12 : 0) + (c.act === 'windup' ? -.22 : c.act === 'punch' ? .28 : c.act === 'kick' ? -.32 : c.act === 'search' ? .35 + Math.sin(tt * 3) * .1 : 0), (c.act === 'type' || c.act === 'use') ? .13 : c.act === 'relax' || c.act === 'stretch' ? -.14 : c.act === 'sleep' ? .42 : c.act === 'laugh' ? .24 + Math.sin(tt * 13) * .06 : c.act === 'write' ? .2 : .05, k) + (c.flinch || 0) * .35, breathe = Math.sin(tt * 1.7) * .006, roll = (c.roll || 0) + (c.bank || 0);
  const H0 = mMul(F, mTrans(hipX, hipY, 0), mRotZ(hipRoll - roll * .4), mRotY(hipYaw)), wide = mMul(H0, mScale(wd, 1, lerp(1, wd, .8))); R.put(M('pelvis'), wide, LONG[c.outfit] ? c.shirt2 : HEM[c.outfit] ? c.shirt : c.pants);
  const T = mMul(F, mTrans(hipX, hipY + .03 + breathe, 0), mRotZ(-roll - hipRoll * .6), mRotX(lean), mRotY(-hipYaw * 1.25 + Math.sin(tt * .37) * .03 * idle)), TW = mMul(T, mScale(wd, 1, lerp(1, wd, .75)));
  const tz = lerp(1, wd, .75), w = wobble(c, T); let bs = 0, clx = 0, clz = 0, vx = 0;
  R.put(M('torso'), TW, c.shirt); if (w) { clx = w[30]; clz = w[32]; }
  if (c.belly) {
    /* the front moves, the back stays on the body; what is lost in height comes back in width */
    let bx = 0, by = 0, bz = 0; if (w) { const b = WOB.belly, m = clamp(c.belly - .5, .6, 1) * (1 - k * .25); bx = soft(w[24], b.side) * m; by = soft(w[26], b.up) * m; bz = soft(w[28], b.fwd) * m; }
    const sy = 1 + by * 2.4, sz = 1 + bz * 2.6, sx = 1 / (sy * sz), tilt = by / .19, front = .19 * c.belly * sz; bs = (front + .012 - .131 * tz) / .3 + Math.min(0, by) * 1.5; clx = clx * .6 + bx * 2; vx = bx * 2;
    R.put(M('belly'), mMul2(T, setMat(newMat(), wd * .96 * sx, 0, 0, 0, 0, sy, 0, 0, bx / .19, tilt, c.belly * sz, 0, 0, .14 * (1 - sy), 0, 1)), c.shirt);
  }
  const hs = Math.max(0, bs, clz + bs * .85), TL = mMul2(T, hang(.5, clx, hs, tz));
  /* cloth over the shoulder has a front and a back, so it sways sideways and flares */
  const CL = w && LOOSE[c.outfit] ? mMul(T, hang(.5, clx * LOOSE[c.outfit], 0), mScale(wd, 1, tz * (1 + Math.min(.22, Math.abs(clz) * .5)))) : TW;
  if (c.bag && MESH.pack) R.put(MESH.pack, TW, c.bag);
  if (!far) { if (c.lanyard) R.put(MESH.lany, TL, c.lanyard); if (c.outfit === 'hoodie') R.put(MESH.hood, TW, c.shirt); if (c.outfit === 'shirt' || c.outfit === 'vest') R.put(MESH.collar, TW, c.outfit === 'vest' ? '#eef0ee' : c.shirt); if (c.tie && c.outfit !== 'suit') R.put(MESH.tie, mMul2(TL, mScale(wd, 1, 1)), c.tie); }
  if (c.outfit === 'suit') R.put(c.belly ? MESH.vfrontB : MESH.vfront, c.belly ? mMul(T, hang(.5, vx, Math.max(0, bs), tz), mScale(wd, 1, 1)) : TW, c.tie || '#7d2f35'); if (c.stole) { if (!far) R.put(MESH.neckline, TW); R.put(MESH.stole, w ? mMul(T, hang(.5, clx * .3, Math.max(0, clz) * .35), mScale(wd, 1, tz)) : TW, c.shirt2); } if (c.outfit === 'saree') R.put(MESH.pallu, CL, c.shirt2); if (c.outfit === 'salwar') R.put(MESH.dupatta, CL, c.shirt2);
  if (LONG[c.outfit]) R.put(MESH[k > .5 ? 'gownSit' : 'gown'], wide, c.shirt2); else if (HEM[c.outfit]) { const hm = mv > .01 ? mMul2(wide, mScale(1 + .06 * mv, 1, 1 + (c.stole ? .34 : .32) * mv)) : wide; R.put(MESH[k > .5 ? 'hemSit' : 'hem'], hm, c.shirt); if (c.stole && k <= .5) R.put(MESH.zari, hm); }
  c.eye = mPoint(T, 0, .77, .13); c.chest = mPoint(T, 0, .29, 0); c.top = mPoint(T, 0, 1.09, 0);
  if (!c.hideHead) {
    const big = (c.bigHead || S.bigHead ? 1.75 : 1) * (c.child || 1), H = mMul(T, mTrans(0, .55 + Math.abs(wave) * .004 * mv, 0), mRotY(c.look.yaw + hipYaw * 1.1), mRotX(c.look.pitch - lean * .75 + nod), mRotZ((c.tilt || 0) + roll * .5 + dance * Math.sin(bt) * .15), mScale(big, big, big));
    let hx = 0, hz = 0; if (w) { if (c.belly && w[34]) { const q = w[34]; H.set(mMul2(H, mScale(1 + q * .6, 1 - q, 1 + q * .6))); } if (TAILS[c.hairStyle] || c.santa) { wobbleHead(w, H); hx = w[36]; hz = w[38]; } }
    R.put(far && face ? MESH[c.g ? 'headFW' : 'headF'] : M(c.g ? 'headW' : 'head'), H, c.skin); if (face) drawFace(c, H, time); if (c.santa && !c.hat) R.put(MESH.santa, w ? mMul2(H, hang(.37, clamp(hx, -.3, .3), clamp(hz, -.3, .3) * .7)) : H); if (c.hat === 'turban') { R.put(M('turban'), H, c.hatCol); R.put(M('hair0'), H, c.hair); } else if (c.hat === 'hijab') R.put(M('hijab'), H, c.hatCol); else if (c.hat === 'cap') { R.put(M('hair0'), H, c.hair); R.put(MESH.cap, H, c.hatCol); } else if (!far && TAILS[c.hairStyle]) { const q = TAILS[c.hairStyle]; R.put(MESH[UNDER[c.hairStyle]], H, c.hair); R.put(MESH['hair' + c.hairStyle], hx || hz ? mMul2(H, hang(.3, hx * q, hz * q)) : H, c.hair); } else R.put(M('hair' + (c.hairStyle === 4 ? 0 : c.hairStyle)), H, c.hair);
    if (c.beard || c.hairStyle === 4) R.put(M('beard'), H, c.hair); if (!far) { if (c.mouche) R.put(MESH.mouche, H, c.hair); if (c.glasses) R.put(MESH.glasses, H, c.glasses); if (c.bindi) R.put(MESH.bindi, H); if (c.lines) R.put(MESH.lines, H, DUSK[c.skin] || (DUSK[c.skin] = '#' + rgb(c.skin).map(v => Math.round(v * 190).toString(16).padStart(2, '0')).join(''))); if (c.shades) R.put(MESH.shades, H); if (c.ear && c.hat !== 'hijab') R.put(MESH[c.ear], H); } if (c.headset) R.put(M('headset'), H); if (c.cream) R.put(MESH.cream, H);
  }
  const fw = vNorm([F[8], F[9], F[10]]), side = vNorm([F[0], F[1], F[2]]), up = vNorm([F[4], F[5], F[6]]), pc = rgb(c.pants), d = lerp(.6, .36, run), stp = LONG[c.outfit] ? .55 : HEM[c.outfit] ? c.stole ? .6 : .8 : 1, A = Math.min(.44, strideLen(c.speed) * d / 2) * lerp(1, .94, run) * mv * gnd * stp, thick = .82 + (wd - .82) * .75, l1 = LEG1 * hh, l2 = LEG2 * hh, a1 = ARM1 * hh, a2 = ARM2 * hh;
  for (const s of [1, -1]) {
    /* legs */
    const g = gait(u + (s > 0 ? 0 : .5), d, A, lerp(.055, .2, run) * mv * gnd * stp, lerp(.095, .15, run) * mv * gnd), hip = mPoint(H0, s * .095 * wd, -.03, 0), kick = dance * Math.max(0, Math.sin(bt * .5 + (s > 0 ? 0 : Math.PI)));
    const fx = lerp(s * lerp(.1, .06, run) * wd + dance * s * .05, s * .13, k) + (c.slide || 0) * .4, fy = lerp(.058 + g[1] + air * (s > 0 ? .27 : .1) + kick * .16, .058, k), fz = lerp(g[0] + idle * s * .025 + air * (s > 0 ? .2 : -.2) + kick * .16, .36, k);
    const boot = c.act === 'kick' && s < 0 ? 1 : 0, po = c.pose, [kn, an, ax] = ik(hip, po && po.feet ? mPoint(F, s * .09 + .05, s > 0 ? .94 : .86, .98) : po && po.run && s < 0 ? mPoint(F, -.1, .34, -.42) : po && po.wide ? mPoint(F, s * .24, .058, s * .06) : po && po.step ? mPoint(F, s * .05, .058, s * .16) : boot ? mPoint(F, -.06, .82, .72) : mPoint(F, fx, fy, fz), l1, l2, vAdd(vAdd(fw, up, .12), side, s * .1));
    if (!LONG[c.outfit]) R.put(M('leg'), bendLimb(hip, kn, an, ax, pc, thick * (c.outfit === 'salwar' ? 1.18 : 1) * hh), c.pants);
    const sm = mTrans(0, 0, 0); sm.set(F); sm[12] = an[0]; sm[13] = an[1]; sm[14] = an[2]; R.put(M(c.boots ? 'boot' : 'shoe'), mMul(sm, mRotY(s * .1), mRotX((g[2] * mv * gnd + air * (s > 0 ? .25 : .8)) * (1 - k))), c.shoe);
    /* arms swing from the shoulder, opposite the leg on the same side */
    const by = c.act, sx = .222 * lerp(1, wd, .85), sh = mPoint(T, s * sx, .455, 0), sw = -s * wave * mv; let h;
    if (k > .5) {
      if (by === 'type' || by === 'use') h = mPoint(F, s * .11 + Math.sin(tt * 9 + s) * .012, (.785 + Math.max(0, Math.sin(tt * 13 + s * 1.7)) * .022) / hh, .5 / hh);
      else if (by === 'call' && s > 0) h = mPoint(T, .2, .72, .1);
      else if (by === 'think' && s < 0) h = mPoint(T, -.05, .54, .22);
      else if (by === 'talk') h = mPoint(T, s * .17, .2 + (s < 0 ? Math.max(0, Math.sin(tt * 3.1)) * .16 : 0), .3);
      else if (by === 'relax') h = mPoint(T, s * .13, .84, -.16);
      else if (by === 'mouse') h = s < 0 ? mPoint(F, -.3 + Math.sin(tt * 1.9) * .03, .775 / hh, (.5 + Math.cos(tt * 1.3) * .03) / hh) : mPoint(F, .14, .785 / hh, .5 / hh);
      else if (by === 'write') h = s < 0 ? mPoint(F, -.12 + Math.sin(tt * 5) * .04, .78 / hh, (.46 + Math.sin(tt * 11) * .012) / hh) : mPoint(F, .2, .775 / hh, .42 / hh);
      else if (by === 'sleep') h = mPoint(F, s * .1, .8 / hh, .42 / hh);
      else h = mPoint(F, s * .2, .785 / hh, .44 / hh);
    } else {
      const th = sw * lerp(.44, .8, run) + lerp(.02, -.2, run) + Math.sin(tt * 1.1 + s) * .02 * idle, bend = lerp(.22 + Math.max(0, sw) * .28, 1.62 + sw * .3, run), out = lerp(.12 + (wd - 1) * .35, .17, run) + air * .75;
      const up1 = th + air * .5, lo = th + bend + air * .4; h = mPoint(T, s * (sx + (ARM1 + ARM2) * Math.sin(out) * lerp(1, .55, run)), .455 - Math.cos(up1) * ARM1 * Math.cos(out) - Math.cos(lo) * ARM2 * Math.cos(out), Math.sin(up1) * ARM1 + Math.sin(lo) * ARM2);
      if (by === 'drink' && s < 0) h = mPoint(T, -.08, .5 + Math.sin(tt * 1.5) * .06, .25);
      if (by === 'talk' && s < 0) h = mPoint(T, -.2, .2 + Math.sin(tt * 3.1) * .07, .34);
      if (by === 'guard') h = mPoint(T, s * .12, .02, .2); if (by === 'mop') h = mPoint(T, s * .1, .15 + s * .08, .32 + Math.sin(tt * 3) * .1); if (by === 'search') h = mPoint(T, s * .15, .1 + Math.sin(tt * 6 + s) * .1, .4);
      if (by === 'windup' || by === 'fight' || by === 'punch' || by === 'kick') h = mPoint(T, s * .15, .42, .26); if (by === 'windup' && s < 0) h = mPoint(T, -.32, .4, -.18); if (by === 'punch' && s < 0) h = mPoint(T, -.04, .5, .55);
    }
    /* gestures that work sitting or standing */
    if (by === 'laugh') h = s < 0 ? mPoint(T, -.06, .1, .2) : k > .5 ? mPoint(F, .16, (.72 + Math.abs(Math.sin(tt * 6.5)) * .2) / hh, .36) : mPoint(T, .1, .1 + Math.abs(Math.sin(tt * 6.5)) * .16, .3); if (by === 'facepalm' && s < 0) h = mPoint(T, -.03, .72, .26); if (by === 'shrug') h = mPoint(T, s * .42, .36 + Math.abs(Math.sin(tt * 2)) * .06, .24); if (by === 'clap') h = mPoint(T, s * (.05 + Math.abs(Math.sin(tt * 9)) * .13), .42, .34); if (by === 'namaste') h = mPoint(T, s * .035, .42, .27); if (by === 'cry') h = mPoint(T, s * .07, .7, .24);
    if (by === 'eat' && s < 0) h = mPoint(T, -.05, lerp(.24, .62, smooth(.5 + .5 * Math.sin(tt * 3))), .3); if (by === 'eat' && s > 0) h = mPoint(T, .1, .2, .3); if (by === 'phone') h = mPoint(T, s * .05 - .02, .3 + (s < 0 ? Math.max(0, Math.sin(tt * 7)) * .02 : 0), .3); if (by === 'stretch') h = mPoint(T, s * (.24 + Math.sin(tt * 1.2) * .05), .98, .02); if (by === 'scratch' && s < 0) h = mPoint(T, -.16 + Math.sin(tt * 14) * .015, .86, .06); if (by === 'point' && s < 0 && c.pointAt) h = vAdd(sh, vNorm(vSub([c.pointAt.x, 1.1, c.pointAt.z], sh)), .52);
    if (by === 'explain') h = mPoint(T, s * (.2 + Math.sin(tt * 2.1 + s) * .05), .26 + Math.max(0, Math.sin(tt * 4.2 + s * .8)) * .16, .34); if (by === 'reach' && s < 0) h = mPoint(T, -.12, .5, .5);
    if (by === 'wave' && s < 0) h = mPoint(T, -.36 + Math.sin(tt * 11) * .08, .9, .12); if (by === 'cheer') h = mPoint(T, s * .3, .92 + Math.sin(tt * 10 + s) * .06, .1); if (by === 'angry') h = mPoint(T, s * .36, .7 + Math.sin(tt * 16 + s) * .05, .2);
    if (dance) h = mPoint(T, s * (.32 + Math.sin(bt) * .08), .82 + Math.sin(bt + (s > 0 ? 0 : 1.6)) * .16, .14); if (by === 'panic') h = mPoint(T, s * .3, .86 + Math.sin(tt * 19 + s * 2) * .08, .12); if (by === 'fall') h = mPoint(T, s * .5, .55 + Math.sin(tt * 14 + s) * .12, .15);
    if (by === 'throw' && s < 0) h = mPoint(T, -.3, .8 - (c.actT || 0) * .5, -.15 + (c.actT || 0) * .9); if (c.carry && s < 0 && by !== 'drink') h = mPoint(T, -.2, .24, .34);
    const o = c.hand && c.hand[s > 0 ? 'L' : 'R']; if (o && o.k > 0) h = vLerp(h, o.p, smooth(o.k));
    const ps = c.pose && !dance ? c.pose[s > 0 ? 'L' : 'R'] : null; if (ps) { const w = c.pose.wob || .005; h = mPoint(T, ps[0] + Math.sin(tt * 2.3 + s) * w, ps[1] + Math.sin(tt * 1.9 + s * 2) * w, ps[2]); }
    const [el, wr, an2] = ik(sh, h, a1, a2, vAdd(vAdd(vAdd([0, 0, 0], up, -1), side, s * (ps && c.pose.el || .4)), fw, -.75)), short = c.sleeve === c.skin;
    R.put(M(short ? 'armS' : 'armL'), bendLimb(sh, el, wr, an2, rgb(short ? c.skin : c.shirt), thick * hh * (c.muscle || 1)), c.shirt);
    const hm = aim(el, wr, Math.abs(vDot(vNorm(vSub(wr, el)), fw)) > .9 ? up : fw); R.put(M('hand'), hm, c.skin); if (s < 0) c.handPos = mPoint(hm, 0, .06, 0); if (c.pose) c[s > 0 ? 'handL' : 'handR'] = mPoint(hm, 0, .07, 0);
  }
}
