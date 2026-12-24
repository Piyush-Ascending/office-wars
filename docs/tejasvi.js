'use strict';
/* Office Wars: Tejasvi crosses the floor now and then. Whoever she passes suddenly works very hard or very badly, and she sees all of it. */
const STRUT = { on: false, at: 0, day: '', seen: new Set(), bubT: 0, spotT: 0, last: null, pens: [] };
const tejasvi = () => npcs.find(n => n.id === 'tejasvi');
/* the ways to lose your cool: what the body does, then the line from TALK.tl.tejasvi.fluster */
const FLUSTER = {
  straight: n => { n.act = 'type'; n.stoop = -.05; later(4, () => n.stoop = n.stoop0); }, type: n => { n.act = 'type'; }, call: n => { n.act = 'call'; },
  spin: n => { n.seat.spin = 1; n.seat.bounce = .7; n.act = 'facepalm'; Snd.play?.('chair', [n.x, .5, n.z]); },
  pen: n => { n.act = 'facepalm'; dropPen(n); },
};
function dropPen(n) {
  if (STRUT.pens.length > 3) { const o = STRUT.pens.shift(), i = items.indexOf(o); if (i >= 0 && !o.by) items.splice(i, 1); }
  const h = n.handPos || [n.x, 1, n.z], s = n.seat.stand, it = addItem({ type: 'pen', x: lerp(h[0], s[0], .5), y: .8, z: lerp(h[2], s[2], .5) }); it.fly = { t: 0, live: false, by: n, v: [(s[0] - n.x) * .9 + rand(-.3, .3), 1.2, (s[2] - n.z) * .9 + rand(-.3, .3)] }; STRUT.pens.push(it);
}
function fluster(n, d) {
  const T = TALK.tl.tejasvi, k = pick(['straight', 'straight', 'type', 'type', 'pen', 'pen', 'call', 'spin']); n.stoop0 = n.stoop0 ?? (n.stoop || 0); FLUSTER[k](n); n.actEnd = S.time + rand(3, 4.5); n.eyeOn = d; n.eyeUntil = S.time + (k === 'type' ? .8 : 2); setMood(n, pick(['scared', 'shock', 'smile']), 2.4);
  if (S.time > STRUT.bubT) { STRUT.bubT = S.time + rand(1.6, 2.6); say(n, T.fluster[k], 2.6); } STRUT.last = n;
}
/* once every few office hours, never during a drill, a fight or a scolding */
function startStrut() {
  const d = tejasvi(); if (!d || d.q.length || d.sit < 1 || d === talk || d.ko || S.fight || S.alarm > S.time || S.dark > S.time) return false;
  Object.assign(STRUT, { on: true, seen: new Set([d]), bubT: 0, spotT: S.time + 5, last: null }); setMood(d, 'smug', 60);
  const e = pick([1, -1]) * 5.7, way = [[0, 19], [e, 19], [e, 14.8], [e, 10.1], [0, 10.1], [-e, 10.1], [-e, 14.8], [-e, 19]].map(p => ({ t: 'goto', x: p[0], z: p[1], slow: 1.45 }));
  d.q = [{ t: 'wait', s: .2 }, way[0], { t: 'do', f: () => say(d, TALK.tl.tejasvi.walk, 3.2, dist(d, P) < 14) }, ...way.slice(1, 5), { t: 'wait', s: 1.6 }, ...way.slice(5), { t: 'sit' }]; return true;
}
function strut(dt) {
  const key = S.seed + '/' + S.day, T = STRUT, d = tejasvi(); if (!d) return; if (T.day !== key) { T.day = key; T.on = false; T.pens = []; T.at = S.time + rand(45, 85); }
  if (!T.on) { if (S.time > T.at) T.at = S.time + (startStrut() ? rand(150, 230) : 8); return; }
  if (!d.q.length || d.sit === 1 && d.q[0].t === 'sit' || S.alarm > S.time) { T.on = false; return; } if (d.sit > .1) return;
  for (const n of floorFolk()) if (!T.seen.has(n) && dist(n, d) < 2.7) { T.seen.add(n); if (Math.random() < .8) fluster(n, d); }
  if (dist(P, d) < 2.6 && !T.seen.has(P)) { T.seen.add(P); T.spotT = S.time + 4; const it = P.held?.stolen ? P.held : S.pocket.find(i => i.stolen && i.owner !== P), L = TALK.tl.tejasvi; d.eyeOn = P; d.eyeUntil = S.time + 2.4; say(d, it ? pick(L.spotLoot).replace(/%X/g, NAME[it.type]) : L.spotYou, 3.4, true); return; }
  if (S.time > T.spotT && T.last) { const n = T.last; T.last = null; T.spotT = S.time + rand(5, 8); if (dist(n, d) < 4.5) { d.eyeOn = n; d.eyeUntil = S.time + 1.8; say(d, pick(TALK.tl.tejasvi.spot).replace(/%O/g, n.name), 3); } }
}
