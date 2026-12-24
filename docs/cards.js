/* ---------- main menu: the people of Wing B, one shot at a time ---------- */
/* at: spot in the room, a: side the camera stands on, d: distance (dp when the phone is upright), who: people with offset [right, forward] from the spot and a pose */
/* pose: L and R hands from the hips [side, up, forward], lean, head turn/nod/tilt, legs, things in the hand */
const CROSS = { L: [-.1, .3, .25], R: [.1, .24, .27], el: 1.4 }, HIPS = { L: [.27, .02, .02], R: [-.27, .02, .02], el: 2.2 };
const SHOTS = [
  { at: [0, 10.2], a: 1.5, h: 1.35, d: 2.7, dp: 3.5, name: 'Mr. Rao', tag: 'Manager. Cabin wale.', line: 'Warning letter ka font khud choose karte hain.', who: [
    [() => boss, 0, .35, 0, { L: HIPS.L, R: [-.07, .5, .56], el: 1.5, lean: .1, nod: -.02, mood: 'rage', wob: .012 }], [() => ops[0], .72, -.45, -.25, { ...CROSS, turn: -.12, mood: 'frown' }], [() => ops[1], -.74, -.4, .25, { ...HIPS, tilt: .1, mood: 'smug' }]] },
  { at: [2.4, 14.9], a: 1.9, h: 1.0, d: 3, dp: 3.5, name: 'Sniffer Dog', tag: 'Trilok, tumhara TL', line: 'Phone, chai aur jhooth. Teeno teen row door se soongh leta hai.', who: [
    [() => trilok, .1, -.35, .5, { L: [.2, -.02, .5], R: [-.1, .62, .3], lean: .62, nod: -.12, tilt: -.16, crouch: 1, mood: 'smug', wob: .02 }], [() => kabir, -.72, -.95, -.5, { L: [.09, .1, -.24], R: [-.09, .1, -.24], el: 1.6, turn: .75, mood: 'scared', hold: [['phone', 'R', .02, 0]] }]] },
  { at: [10, 47.2], a: 3.1, h: 1.3, d: 2.5, dp: 3.2, name: 'Gappu', tag: 'TL, snacks department', line: 'Resignation likh raha tha. Phir samosa aa gaya.', who: [
    [() => lead('gappu'), 0, .1, 0, { L: [.42, .62, .24], R: [-.3, .5, .34], lean: -.06, nod: -.08, mood: 'laugh', hold: [['packet', 'L', .06, 0], ['packet', 'R', .05, 0]], wob: .03 }], [() => byId('cook'), -.85, -.5, .35, { ...CROSS, turn: .4, mood: 'frown' }]] },
  { at: [10.3, 30.5], a: 1.3, h: 1.25, d: 2.3, dp: 2.7, name: 'Naina', tag: 'TL, corner office pending', line: 'Lift inke liye rukti hai. Hum seedhiyon se aate hain.', who: [[() => lead('naina'), 0, 0, -.45, { L: [.27, .02, .02], R: [-.36, .66, .26], el: 1.9, turn: .3, tilt: -.1, mood: 'smug', hold: [['coffee', 'R', .05, 0]], step: 1 }]] },
  { at: [-5.6, 12.6], a: .5, h: 1.3, d: 2.75, dp: 3.45, name: 'Tejasvi', tag: 'TL. Behas ka score: 214-0', line: 'Woh paani lene uthi. Teen logon ne type karna seekh liya.', who: [
    [() => lead('tejasvi'), 0, .35, -.3, { L: [.27, .03, .03], R: [-.17, .84, .1], el: 1.7, turn: .22, tilt: -.07, nod: -.03, mood: 'smug', step: 1, wob: .004 }], [() => dev, -.86, -.75, .45, { L: [.1, .2, .3], R: [-.2, .62, .2], el: 1.2, lean: .12, turn: -.2, mood: 'shock', hold: [['report', 'L', .05, 0]], wob: .02 }], [() => kabir, .84, -.8, -.4, { L: [.034, .42, .27], R: [-.034, .42, .27], el: 1.3, turn: .1, nod: .1, mood: 'scared' }]] },
  { at: [9.2, 12.2], a: 1.45, h: 1.5, d: 3.7, dp: 4.3, name: 'Balwan ji', tag: 'TL, dil bada, awaaz usse badi', line: 'Printer kharab? Utha ke hila do. Chair kharab? Same.', who: [[() => lead('balwan'), 0, 0, .15, { L: [.3, .98, .12], R: [-.3, .98, .12], nod: -.1, mood: 'laugh', wide: 1, chair: 1, wob: .02 }]] },
  { at: [13.6, 22.1], a: -1.45, h: 1.35, d: 2.3, dp: 3, name: 'Chaudhary ji', tag: 'Security', line: 'Pehle phone. Phir namaste.', who: [
    [() => guard, .15, .3, 0, { L: [.24, .56, .34], R: [-.36, .4, .5], el: 1, mood: 'angry', hold: [['phone', 'L', .06, 0]], palm: 1 }], [() => dev, -.62, -.55, -.35, { L: [.34, .92, .04], R: [-.34, .92, .04], mood: 'scared', wob: .02 }]] },
  { at: [13, 44.6], a: 2.5, h: 1.3, d: 2.4, dp: 3.1, up: .06, name: 'Raju', tag: 'Chai supply chain', line: 'CEO chhutti pe jaaye toh chalega. Raju jaaye toh Wing B band.', who: [[() => raju, 0, 0, -.3, { L: [.36, .86, .14], R: [-.36, .3, .4], lean: .1, tilt: .12, mood: 'smile', hold: [['tray', 'L', .05, 0], ['kettle', 'R', -.12, 0]], run: 1 }]] },
  { at: [4.4, 32.6], a: .12, h: 1.2, d: 2.6, dp: 2.9, name: 'Kamla didi', tag: 'Asli boss', line: 'Geele floor pe chalne walon ka naam yaad rehta hai.', who: [[() => didi, 0, 0, .3, { L: [.16, .5, .32], R: [-.2, .2, .3], nod: .05, tilt: -.08, mood: 'angry', wide: 1, mop: 1 }]] },
  { at: [1.2, 12.55], a: 2.3, h: 1.75, d: 3.3, dp: 4.4, up: .36, y: .75, name: 'Tumhari row', names: () => [kabir, neha, dev], tag: 'Dost. Kabhi kabhi.', line: 'Kaam se pehle chai. Chai ke baad kaand.', who: [
    [() => kabir, 0, .1, 0, { dance: 1, mood: 'laugh' }], [() => neha, .8, 0, -.2, { L: [.5, .72, .16], R: [-.16, .66, .22], tilt: -.2, nod: .2, mood: 'laugh', wob: .02 }], [() => dev, -.8, 0, .2, { L: [.035, .42, .27], R: [-.035, .42, .27], mood: 'flat', tilt: .06 }]] },
  { at: [-6.6, 10.2], a: -1.4, h: 1.4, d: 2.2, dp: 2.6, name: 'Jagrit', tag: 'TL, 5 AM club', line: 'Club ke founder. Aur akele member.', who: [[() => lead('jagrit'), 0, 0, .35, { L: [.12, .34, .3], R: [-.2, .74, .16], el: 1.6, turn: -.15, nod: .04, mood: 'smug', hold: [['report', 'L', .08, 0]] }]] },
  { at: [-15.6, 33.9], a: 1.35, h: 1.3, d: 2.6, dp: 3.2, name: 'Mrs. Fernandes', tag: 'Trainer', line: '"Empathy" yahan ek slide hai. Slide number 14.', who: [[() => byId('trainer'), 0, 0, -.35, { L: HIPS.L, R: [-.42, .74, .16], el: 1.4, turn: .2, mood: 'frown', stick: 1 }]] },
  { at: [15.55, 16], a: 1.36, h: 1.02, d: 2.15, dp: 2.2, name: 'Deka', tag: 'TL, teen shabd wale', line: 'Cabin bulaya gaya. Aa gaye. So gaye.', who: [
    [() => lead('deka'), 0, 0, 0, { L: [.13, .84, -.16], R: [-.13, .84, -.16], el: 1.2, turn: .8, tilt: .2, nod: .1, mood: 'asleep', feet: 1, seat: () => W.seats.find(s => s.guest && s.x < 16) }], [() => boss, 0, 0, 0, { L: [.2, .28, .36], R: [-.2, .28, .36], el: 1.4, lean: .12, turn: -.2, mood: 'rage', wob: .02, seat: () => W.boss }]] },
];
const lead = id => npcs.find(n => n.id === id), byId = rel => npcs.find(n => n.rel === rel), SHOT = 6.4, still = matchMedia('(prefers-reduced-motion: reduce)');
const show = { i: -1, t: 99, dir: 1, list: [], cast: [], eye: null };
function releaseCast() { for (const n of show.cast) { n.star = false; n.pose = null; n.speed = 0; n.stoop = n.crouch = n.tilt = 0; n.y = 0; n.look.yaw = n.look.pitch = 0; n.rest = n.rest0; n.x = n.seat.x; n.z = n.seat.z; n.yaw = n.seat.yaw; n.sit = n.stands ? 0 : 1; n.act = n.stands ? null : 'type'; } show.cast = []; }
function endShow() { releaseCast(); show.t = 99; show.eye = null; }
function nextShot(k) {
  releaseCast(); if (!show.list.length) { show.list = SHOTS.map((_, i) => i).sort(() => Math.random() - .5); if (show.list[0] === show.i) show.list.push(show.list.shift()); } show.i = k ?? show.list.shift(); show.t = 0; show.dir = -show.dir;
  const c = SHOTS[show.i], port = innerHeight > innerWidth; show.d = port ? c.dp : c.d; const rx = Math.cos(c.a), rz = -Math.sin(c.a), fx = Math.sin(c.a), fz = Math.cos(c.a);
  for (const [f, r, fw, ty, pose] of c.who) { const n = f(); if (!n) continue; if (n.sit > .5) leaving(n); show.cast.push(n); n.rest0 = n.rest; Object.assign(n, { star: true, pose, q: [], sit: pose.seat ? 1 : 0, act: pose.dance ? 'dance' : null, bub: null, stoop: pose.lean || 0, crouch: pose.crouch || 0, tilt: pose.tilt || 0, rest: pose.mood, y: c.y || 0, bx: c.at[0] + rx * r + fx * fw, bz: c.at[1] + rz * r + fz * fw, yaw: c.a + ty, moodT: 0, flinch: 0 }); if (pose.seat) { const q = pose.seat(); n.bx = n.x = q.x; n.bz = n.z = q.z; n.yaw = q.yaw; } n.look.yaw = pose.turn || 0; n.look.pitch = pose.nod || 0; if (n.tape) n.tape.n = 0; }
  const e = $('star'); e.querySelector('small').textContent = c.tag; e.querySelector('b').textContent = c.names ? c.names().map(n => n.name).join(', ') : c.name; e.querySelector('b').className = c.names || c.name.length > 9 ? 'many' : ''; e.querySelector('p').textContent = c.line; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in');
}
function showTick(dt) {
  if (S.panel === 'me') { if (show.eye) endShow(); return; } show.t += dt; if (show.t > SHOT || !show.eye) nextShot(); const w = $('wipe'); if (!still.matches && show.t > SHOT - .32 && !w.on) { w.on = 1; w.className = ''; void w.offsetWidth; w.className = show.dir > 0 ? 'l' : 'r'; setTimeout(() => { w.on = 0; }, 900); }
  const c = SHOTS[show.i], port = innerHeight > innerWidth, q = (show.t / SHOT * 2 - 1) * show.dir * (still.matches ? 0 : 1), rx = Math.cos(c.a), rz = -Math.sin(c.a), d = show.d;
  for (const n of show.cast) { if (!n.pose.seat) { n.x = n.bx + rx * q * .1; n.z = n.bz + rz * q * .1; } }
  /* the camera slides one way, the people drift the other */
  const s = -q * (port ? .22 : .42), z = d * (1.03 - show.t / SHOT * .07), y = (c.y || 0) + c.h; show.eye = [c.at[0] + Math.sin(c.a) * z + rx * s, y + .08, c.at[1] + Math.cos(c.a) * z + rz * s];
  const fov = port ? 1.0 : .78, tv = Math.tan(fov / 2), th = tv * innerWidth / innerHeight, wide = Math.min(1, innerWidth / innerHeight / 1.6), ox = port ? q * .16 : .34 * wide + q * .1, oy = port ? c.up ?? .17 : innerHeight < 460 ? .16 : .04;
  const f = vNorm(vSub([c.at[0], y, c.at[1]], show.eye)), r = vNorm([-f[2], 0, f[0]]), up = vNorm([r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]);
  show.dirv = vNorm(vSub(vSub(f, [r[0] * ox * th, r[1] * ox * th, r[2] * ox * th]), [up[0] * oy * tv, up[1] * oy * tv, up[2] * oy * tv])); show.fov = fov; S.clear = d + .7;
  $('star').style.setProperty('--x', (-q * (port ? 10 : 26)).toFixed(1) + 'px');
}
/* things in their hands */
function drawCast() {
  for (const n of show.cast) { const p = n.pose; if (!p) continue; for (const [m, s, up, fw] of p.hold || []) { const h = s === 'L' ? n.handL : n.handR; if (!h) continue; if (m === 'tray') { const t = mMul(mTrans(h[0], h[1] + .06, h[2]), mRotY(n.yaw)); R.put(MESH.report, mMul(t, mScale(1.7, 1, 1.2)), '#8b9296'); for (const [x, z] of [[-.14, -.05], [0, .06], [.14, -.04], [.02, -.09]]) R.put(MESH.chai, mMul(t, mTrans(x, .02, z))); } else R.put(MESH[m], mMul(mTrans(h[0], h[1] + up, h[2]), mRotY(n.yaw + fw), m === 'phone' || m === 'report' ? mRotX(-1.2) : mTrans(0, 0, 0))); }
    if (p.chair && n.handL) { const x = (n.handL[0] + n.handR[0]) / 2, z = (n.handL[2] + n.handR[2]) / 2; R.put(MESH.chair, mMul(mTrans(x, n.handL[1] + .92, z), mRotY(n.yaw + .5), mRotX(Math.PI - .25), mTrans(0, 0, 0)), '#3e5568'); }
    if (p.mop && n.handL) { const a = n.handR, b = n.handL, d = vNorm(vSub(b, a)), top = vAdd(b, d, .42); R.put(MESH.mop, aim(vAdd(top, d, 1), top, [Math.sin(n.yaw), 0, Math.cos(n.yaw)])); }
    if (p.stick && n.handR) R.put(MESH.ruler || MESH.screw, mMul(mTrans(n.handR[0], n.handR[1], n.handR[2]), mRotY(n.yaw + .3), mRotX(-.5), mScale(1.3, 1.3, 4))); }
}
