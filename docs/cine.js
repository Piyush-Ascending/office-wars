'use strict';
/* Office Wars cinema: when something big happens, time slows, the camera cuts to who did it and who got it, and the people nearby react. */
O.cine = true; S.slow = 1;
const eyeBlocked = q => q[1] < .15 || q[1] > CEIL - .15 || W.boxes.some(b => (b.door ? b.door.open < .5 : (b.cam || b.desk) && !b.off) && q[0] > b.x0 - .1 && q[0] < b.x1 + .1 && q[2] > b.z0 - .1 && q[2] < b.z1 + .1 && q[1] < b.y1 + .08 && q[1] > b.y0 - .08);
/* the roomiest camera spot around a point */
function vantage(t, yaws, d, h) {
  let best = null, bd = -1; for (const y of yaws) { let far = 0; for (let k = .3; k <= d; k += .15) { const q = [t[0] + Math.sin(y) * k, lerp(t[1], h, k / d), t[2] + Math.cos(y) * k]; if (eyeBlocked(q)) break; far = k; } const q = [t[0] + Math.sin(y) * far, lerp(t[1], h, far / d), t[2] + Math.cos(y) * far], L = Math.max(.01, Math.hypot(q[0] - t[0], q[2] - t[2])), ux = (q[0] - t[0]) / L, uz = (q[2] - t[2]) / L; let near = 0; for (const n of [...npcs, P]) { const a = (n.x - t[0]) * ux + (n.z - t[2]) * uz; if (a > .75 && a < L + .4 && Math.abs((n.x - t[0]) * uz - (n.z - t[2]) * ux) < .42) near++; } const v = far - near * .8 + Math.random() * .05; if (v > bd) { bd = v; best = q; } }
  return best;
}
/* o: a (who did it), b (who gets it), text, dur, slow, kind: two | solo | wide | orbit | tense */
function cine(o) {
  if (!O.cine || S.phase !== 'play' || (S.panel && S.panel !== 'letter') || (S.cine && S.cine.kind !== 'tense') || (S.time < (S.cineCool || 0) && !o.force)) { if (o.text) boom(o.text); return false; } if (!o.force && dist(o.b, P) > 15) return false;
  const a = o.a, b = o.b, m = [(a.x + b.x) / 2, 1.15, (a.z + b.z) / 2], ax = a === b ? b.yaw : toward(a, b); S.cine = { dur: 2.4, slow: .32, kind: 'two', ...o, t: 0, cut: 0 }; const c = S.cine, bh = (b.sit > .5 ? 1.32 : 1.55) * (b.h || 1);
  if (c.kind === 'wide') c.e1 = vantage([c.at[0], 1.6, c.at[2]], [.5, 1, 2, 3, 4, 5, 6], 6, 2.6); else if (c.kind === 'orbit') { } else if (c.kind === 'tense') { c.e1 = vantage([b.seat.x, .8, b.seat.z], [b.seat.yaw + 1.4, b.seat.yaw - 1.4, b.seat.yaw + 2.2, b.seat.yaw - 2.2], 1.9, .75); } else if (a !== b && dist(a, b) > 3.6) { /* far apart: first the doer, then the one who saw it */ c.apart = true; const ah = (a.sit > .5 ? 1.3 : 1.5) * (a.h || 1); c.e1 = vantage([a.x, ah, a.z], [a.yaw + .5, a.yaw - .5, a.yaw + 1.1, a.yaw - 1.1, a.yaw], 1.9, ah + .05); c.e2 = vantage([b.x, bh, b.z], [toward(b, a) + .3, toward(b, a) - .3, b.yaw + .4, b.yaw - .4], 1.35, bh + .02); } else { const wd = a === b ? 1.9 : Math.max(2.1, dist(a, b) * .9 + 1.5); c.e1 = vantage(m, [ax + 1.57, ax - 1.57, ax + 1.1, ax - 1.1, ax + 2, ax - 2], wd, 1.55); c.e2 = vantage([b.x, bh, b.z], [b.yaw + .35, b.yaw - .35, b.yaw + .8, b.yaw - .8, b.yaw], 1.15, bh + .02); }
  S.cineCool = S.time + (c.cool ?? 11); if (c.kind !== 'tense') S.slow = c.slow; document.body.classList.add('cine'); if (c.text && c.kind !== 'tense') boom(c.text); keys.clear(); return true;
}
function endCine() { S.cine = null; S.slow = 1; document.body.classList.remove('cine'); Snd.slow?.(1); cam.px = undefined; }
/* runs on real time, so slow motion slows the world and not the camera */
function cineCamera(dt) {
  const c = S.cine; if (!c) return null; c.t += dt; const k = clamp(c.t / c.dur, 0, 1), b = c.b, a = c.a; if (c.t > .55 && c.kind !== 'tense') S.slow = damp(S.slow, 1, 3, dt); if (k >= 1) { endCine(); return null; }
  const head = n => [n.x, (n.eye ? n.eye[1] : 1.4) - .02, n.z], look = (e, t, f) => { c.tgt = t; return { eye: e, dir: vNorm(vSub(t, e)), fov: f }; }, sh = S.shake > .01 ? S.shake * .05 : 0;
  if (c.kind === 'wide') return look(vAdd(c.e1, [0, c.t * .06, 0]), [c.at[0], .9, c.at[2]], 1.15 - k * .12); if (c.kind === 'orbit') { const y = c.t * .55 + .6, t = [b.x, b.y + 1.0, b.z], q = [t[0] + Math.sin(y) * 3.2, Math.min(CEIL - .3, b.y + 1.7), t[2] + Math.cos(y) * 3.2]; return look(q, t, 1.05); }
  if (c.kind === 'tense') { const t = vLerp([b.seat.x, .62, b.seat.z], [b.x, 1.05, b.z], .45); return look(vLerp(c.e1, t, k * .16), t, .92 - k * .2); }
  const cut = a === b ? .0 : c.stay || .5; if (k < cut) { const t = c.apart ? head(a) : vLerp(head(a), head(b), .55); t[1] -= c.apart ? .12 : .22; const q = vLerp(c.e1, t, k * (c.stay ? .1 : .22)); return look([q[0] + Math.sin(c.t * 60) * sh, q[1], q[2]], t, .98 - k * .16); }
  if (c.crowd && k > (c.stay || .58)) { const t = c.crowd; return look(vLerp(c.e2, t, -.08), [t[0], 1.15, t[2]], .95 - k * .1); } const t = head(b), q = vLerp(c.e2, t, (k - cut) * .2); t[1] -= .05; return look(q, t, .74);
}
function boom(t) { const e = $('boom'); e.textContent = t; e.className = ''; void e.offsetWidth; e.style.setProperty('--r', (Math.random() < .5 ? -1 : 1) * rand(3, 9) + 'deg'); e.className = 'on'; }

/* ---------- only the people around it saw it, so only they laugh ---------- */
const JOKES = ['Slow motion mein dikhao phir se!', 'Breakfast mein kya khaya tha?', 'Insurance claim kar le bhai.', 'Yeh toh appraisal mein likhna padega.', 'Reel banani thi yaar!', 'HR ko bolo iski bhi leave laga de.', 'Ek aur baar! Camera ready hai.', 'Aaj ka paisa vasool.', 'Isko employee of the month do!', 'Mere pet mein dard ho gaya haste haste.'];
function laughAround(c, r = 4.8, max = 9, lines = JOKES) {
  const z = zoneAt(c.x, c.z), l = npcs.filter(n => n !== c && !n.ko && n.rel !== 'boss' && n.rel !== 'ops' && n.act !== 'sleep' && zoneAt(n.x, n.z) === z && Math.hypot(n.x - c.x, n.z - c.z) < r && (!n.q.length || n.q[0].t === 'wait') && !(n.rel === 'tl' && n.id !== 'balwan' && n.id !== 'gappu')).sort((a, b) => dist(a, c) - dist(b, c)).slice(0, max);
  l.forEach((n, i) => later(.25 + i * .12 + Math.random() * .3, () => { n.act = 'laugh'; n.actEnd = S.time + rand(2.4, 4.4); setMood(n, 'laugh', 4.5); n.eyeOn = c; n.eyeUntil = S.time + 4; Snd.voice?.(Math.random() < .3 ? 'giggle' : 'laugh', n.top, { female: !!n.g, pitch: vp(n) }); if (i < 3 && Math.random() < .75) later(rand(.4, 1.6), () => say(n, lines, 3, true)); })); return l;
}
const vp = n => n.vp || (n.vp = (n.age > 45 ? .84 : .92) + ((n.i || 0) * 37 % 100) / 100 * .34);
const centreOf = l => l.length ? [l.reduce((a, n) => a + n.x, 0) / l.length, 1.2, l.reduce((a, n) => a + n.z, 0) / l.length] : null;

/* ---------- a rigged chair: tick, tick, tick... ---------- */
function brace(n, s) {
  if (!(s.fart || s.loose) || n.braced) return; n.braced = true; if (dist(n, P) > 13 || zoneAt(n.x, n.z) !== zoneAt(P.x, P.z) || S.panel || S.fight) return; Snd.tension?.(true); later(5, () => { n.braced = false; Snd.tension?.(false); }); [0, .42, .78, 1.08, 1.32, 1.5].forEach(t => later(t, () => Snd.play?.('ticktock', [s.x, .6, s.z]))); cine({ a: P, b: n, kind: 'tense', dur: 3.4, force: true, cool: 0 }); n.act = 'stretch'; n.hold = S.time + 1.5;
}
function chairBreaks(s, n) {
  s.loose = false; s.broken = S.time + 40; Snd.tension?.(false); Snd.play?.('chairbreak', [s.x, .5, s.z]); S.shake = 1; if (n === P) { toast('Apni hi rigged chair pe baith gaya. Karma.', 4); eject(s.yaw + Math.PI, 1.2); laughAround(P); return; } const st = s.stand; n.sit = 0; n.x = lerp(s.x, st[0], .5); n.z = lerp(s.z, st[2], .5); ko(n); n.ko = 3; setMood(n, 'shock', 3.5); if (S.cine) endCine(); const l = laughAround(n); cine({ a: n, b: n, text: 'DHADAAM!', dur: 3.2, crowd: centreOf(l), force: true }); later(2.6, () => say(n, n.rel === 'team' ? ['Meri kamar! {Bhosdike|Arre}, chair tod di kisne?!', 'Kisne kiya yeh?! Saamne aa!'] : ['Yeh kya mazaak hai?!', 'Main facilities ko mail kar raha hoon.'], 4, true));
  points({ boss: 6, ops: 5, tl: 4 }[n.rel] || 3, n); record('rig', n); emit('rig'); emit('prank'); if (n.rel === 'floor') { n.grudge += 1; later(5, () => complain(n)); } else if (AUTH[n.rel]) later(5, () => n.rel === 'tl' ? callLead() : callBoss()); else n.grudge += .6;
}

/* ---------- food from outside is not allowed on the floor. Everybody does it ---------- */
const FOOD = new Set(['chips', 'packet']);
function eatIt() { const it = P.held; if (!it || P.act === 'eat') return; P.act = 'eat'; P.actEnd = S.time + 3.4; [.3, 1.1, 2, 2.8].forEach(t => later(t, () => Snd.play?.('crunch', null))); later(3.4, () => { if (P.held !== it) return; P.held = null; const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); P.boost = S.time + 25; emit('snack'); if (!['B', 'cab', 'ops', 'tr1'].includes(zoneAt(P.x, P.z))) { toast('Maza aa gaya.', 2); return; } points(2); const w = witness() || npcs.find(n => n.rel === 'tl' && dist(n, P) < 6 && n.sit > .5); if (w && Math.random() < .7) { say(w, w.id === 'gappu' ? 'Akele akele? Next time do packet.' : ['Kuch kha raha hai tu? Khushbu aa rahi hai.', 'Yeh crunch ki awaaz kahan se aayi?'], 3.5, true); if (w.id !== 'gappu') later(1.4, () => caught(w, 'snack')); } else { toast('Nobody important noticed. +2', 3); const n = nearCrowd(3, 3).find(n => n.rel === 'team'); if (n) say(n, ['Akele akele kha gaya?!', 'Ek chip bhi nahi di, {kamine|yaar}!', 'Mujhe bhi de deta thoda.'], 3); } }); }
extraTargets.push((add, seated) => {
  const h = P.held; if (h && FOOD.has(h.type)) add([P.x + Math.sin(cam.yaw) * .5, 1, P.z + Math.cos(cam.yaw) * .5], 'Eat the ' + NAME[h.type], eatIt, 2, .3); if (seated) return; if (!h) { add(W.at.vending, 'Buy chips', () => reach(W.at.vending, () => { Snd.play?.('vending', W.at.vending); grab(addItem({ type: 'chips' })); toast('Chips. Not allowed in Wing B, so pocket them.', 4); }), 1.6, 0); add(W.at.samosa, 'Pack samosas to go', () => reach(W.at.samosa, () => { grab(addItem({ type: 'packet' })); toast('Two samosas, packed. Bahar ka khaana floor pe mana hai.', 4); }), 1.6, .2); add(W.at.gifts, 'Open a Secret Santa gift', () => reach(W.at.gifts, () => { if (S.gift) { toast('Ek hi gift milta hai. Santa ka budget bhi cut hua hai.'); return; } S.gift = true; const t = pick(['chips', 'fart', 'screw', 'duck', 'packet']); grab(addItem({ type: t })); Snd.play?.('secret', null); toast('Secret Santa gave you: ' + NAME[t] + '. Merry Christmas!', 4); }), 1.7, 0); }
  if (h?.type === 'screw') for (const s of W.seats) if (!s.loose && s !== mySeat && Math.hypot(s.x - P.x, s.z - P.z) < 1.6 && (!s.npc || s.npc.sit < .1)) add([s.x, .5, s.z], 'Loosen the screws on ' + (s.npc ? s.npc.name + '\'s' : 'this') + ' chair', () => reach([s.x, .4, s.z], () => { s.loose = true; P.crouch = 1; Snd.play?.('chair', [s.x, .4, s.z]); h.uses = (h.uses || 0) + 1; toast('Dheela. Ab bas baithne do.', 3); if (h.uses >= 4) { P.held = null; items.splice(items.indexOf(h), 1); toast('Screwdriver toot gaya. Four chairs is a career.', 3); } const w = witness(); if (w) caught(w, 'chair'); }, { dur: 1.1 }), 1.6, -.4);
});
