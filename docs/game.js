'use strict';
/* Office Wars core: state, people, items, sitting, input, movement, camera and drawing.
   life.js has tasks, clock, events and the map. kaand.js has talking, warnings, stealing, fights and secrets. menu.js has menus and saving. */
const $ = id => document.getElementById(id), touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const O = { gaali: 'full', sens: 1, invert: false, follow: true, vol: .7, bg: 'office', music: .6, shake: !calm, gfx: 'auto', fps: false, big: false, binds: {} };
const ME = { name: 'Bunty', shirt: '#d8152f', hair: 3, skin: 1 };
const S = { phase: 'title', t: 0, time: 0, lift: 0, panel: null, back: null, shake: 0, later: [], day: 1, clock: 600, you: 0, them: 0, wl: -1, tickets: 0, happy: 0, ti: 0, dark: 0, alarm: 0, lamp: 1, seed: 1, pocket: [], log: [], combo: 0, comboT: 0, best: 0, frame: 0 };
const FROZEN = new Set(['pause', 'opts', 'me', 'help', 'map', 'letter', 'inq', 'diary', 'pocket']);
const later = (s, f) => S.later.push({ at: S.time + s, f });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/* ---------- people ---------- */
const npcs = []; let P, mySeat, boss, neha, kabir, dev, raju, guard, didi, trilok, ops = [];
const base = o => ({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, u: rand(0, 1), sit: 0, act: null, actT: 0, seed: rand(0, 50), look: { yaw: 0, pitch: 0 }, hand: { L: { k: 0, p: [0, 0, 0] }, R: { k: 0, p: [0, 0, 0] } }, slide: 0, roll: 0, flinch: 0, kx: 0, kz: 0, ...o });
/* rel: how this person treats you. style: how they take revenge */
function addNpc(name, rel, seat, look, o = {}) {
  const n = base({ name, rel, seat, q: [], grudge: 0, x: seat.x, z: seat.z, yaw: seat.yaw, sit: o.stands ? 0 : 1, act: o.stands ? null : 'type', nudge: 0, style: 'chill', pace: look.age > 45 ? .8 : 1, quirk: null, fear: 0, ...look, ...o }); if (o.stands) n.home = [seat.x, seat.z, seat.yaw]; seat.npc = n; npcs.push(n); return n;
}
const TEAMS = { trilok: [2, 4], jagrit: [1], tejasvi: [0], gappu: [3], deka: [5, 8], balwan: [6, 9], naina: [7, 10] };
const post = (p, yaw) => ({ x: p[0], z: p[2], yaw, stand: [p[0], 0, p[2]], bench: -1 });
function populate(seed) {
  npcs.length = 0; for (const s of W.seats) s.npc = null; S.seed = seed; const r = mulberry(seed), bag = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, M = bag(NM.map(n => n === ME.name ? 'Golu' : n)), F = bag(NF.map(n => n === ME.name ? 'Golu' : n)), quirks = TALK.quirks; let qi = Math.floor(r() * 20);
  mySeat = W.seats.find(s => s.bench === 4 && s.side < 0 && s.i === 4); mySeat.mine = true; if (!P) P = base({ vx: 0, vz: 0, vy: 0, mode: 'walk', held: null, seed: 0, ground: true, outfit: 'hoodie', h: 1, wd: 1, pants: '#15171a', shoe: '#ecebe4', headset: false, lanyard: '#2f6ea5' }); dress();
  const styles = ['prankster', 'snitch', 'grump', 'chatty', 'chill', 'grump', 'prankster'], hire = (s, rel, o = {}) => { const g = r() < .46 ? 1 : 0, age = rel === 'trainee' ? 19 + Math.floor(r() * 4) : r() < .16 ? 44 + Math.floor(r() * 14) : 20 + Math.floor(r() * 19); let q = quirks[qi++ % quirks.length]; return addNpc((g ? F : M).pop() || 'Bunny', rel, s, makeLook(r, g, age), { quirk: q, city: TOWN[Math.floor(r() * TOWN.length)], style: styles[Math.floor(r() * styles.length)], wish: r(), ...(q.id === 'gym' ? { muscle: 1.35 } : {}), ...o }); };
  for (const [id, b] of Object.entries(TEAMS)) { const s = W.seats.find(s => s.bench === b[b.length - 1] && s.side > 0 && s.i === 0), [name, g, age, look] = LEADS[id]; const n = addNpc(name, 'tl', s, { ...makeLook(mulberry(id.length * 7), g, age, look), lanyard: '#d8152f', headset: false }, { id, alias: ALIAS[id], style: 'tl' }); if (id === 'trilok') trilok = n; }
  /* Tejasvi took over a seat that used to be hired for: draw that person anyway, so saved games keep everybody else */
  for (const s of W.seats) { const dv = s.npc?.id === 'tejasvi' && s.npc; if (s.vac || s === mySeat || (s.npc && !dv) || s.bench < 0) continue; const tl = Object.keys(TEAMS).find(k => TEAMS[k].includes(s.bench)); hire(s, s.bench > 10 ? 'wingA' : tl === 'trilok' ? 'team' : 'floor', { tl }); if (dv) { npcs.pop(); s.npc = dv; } }
  neha = mySeat.L.npc; kabir = mySeat.R.npc; dev = mySeat.F.npc; neha.style = 'chatty'; kabir.style = 'prankster'; dev.style = 'snitch'; W.tr1.slice(0, 6).forEach(s => hire(s, 'trainee', { act: 'think' }));
  const fix = (n, g, age, o) => makeLook(mulberry(n * 131), g, age, { headset: false, belly: 0, hat: null, beard: 0, mouche: 0, glasses: null, tie: null, bindi: 0, ...o });
  boss = addNpc('Mr. Rao', 'boss', W.boss, fix(1, 0, 52, { outfit: 'suit', shirt: '#2a2f3d', pants: '#2a2f3d', tie: '#7d2f35', hairStyle: 8, hair: HAIR[4], mouche: 1, skin: SKIN[2], wd: 1.18, belly: 1.2, h: .98, boots: 1, shoe: '#15120f', sleeveS: false, lanyard: '#c9a227' }), { style: 'boss' });
  ops = [addNpc('Mr. Kulkarni', 'ops', W.ops[0], fix(2, 0, 47, { outfit: 'shirt', shirt: '#a9bfd3', pants: '#39424b', tie: '#2f4058', hairStyle: 0, glasses: '#1c1c1e', wd: .86, h: 1.08, boots: 1, shoe: '#2a2420', sleeveS: false, lanyard: '#c9a227' }), { style: 'boss' }), addNpc('Ms. D\'Souza', 'ops', W.ops[1], fix(3, 1, 39, { outfit: 'suit', shirt: '#7d2f35', pants: '#2b2024', tie: '#d8cdb8', hairStyle: 2, wd: 1, h: .98, boots: 1, shoe: '#1c1c1e', sleeveS: false, lanyard: '#c9a227' }), { style: 'boss' })];
  guard = addNpc('Chaudhary ji', 'guard', post(W.at.guard, 0), fix(4, 0, 50, { outfit: 'shirt', shirt: '#33476b', pants: '#1c2433', hat: 'cap', hatCol: '#1c2433', mouche: 1, hair: HAIR[4], skin: SKIN[3], wd: 1.2, belly: 1.15, h: 1.05, boots: 1, shoe: '#15120f', sleeveS: true, lanyard: null }), { stands: true, style: 'boss', idle: 'guard' }); addNpc('Tomar', 'guard', W.cctv, fix(5, 0, 27, { outfit: 'shirt', shirt: '#33476b', pants: '#1c2433', hat: 'cap', hatCol: '#1c2433', wd: .88, h: 1.02, boots: 1, shoe: '#15120f', sleeveS: true, lanyard: null }), { style: 'chill' });
  addNpc('Asha', 'desk', W.recep, fix(6, 1, 28, { outfit: 'salwar', shirt: '#1f7a7a', shirt2: '#e0ae2f', pants: '#ecebe4', hairStyle: 6, bindi: 1, wd: .95 }), { style: 'chatty' }); addNpc('Mrs. Fernandes', 'trainer', post(W.at.teach, Math.PI / 2), fix(7, 1, 49, { outfit: 'saree', shirt: '#d8cdb8', shirt2: '#5d3a80', hairStyle: 2, hair: HAIR[4], glasses: '#7a3b2e', wd: 1.15, h: .92, sleeveS: true }), { stands: true, style: 'grump', idle: 'talk' });
  raju = addNpc('Raju', 'chai', post(pt(-15.6, 49.4), Math.PI), fix(8, 0, 31, { outfit: 'tee', shirt: '#d9702b', pants: '#4a5560', hairStyle: 9, mouche: 1, skin: SKIN[2], wd: .92, sleeveS: true, lanyard: null }), { stands: true, style: 'chill' }); addNpc('Pandey ji', 'cook', post(pt(-9.8, 51.45), Math.PI), fix(9, 0, 55, { outfit: 'vest', shirt: '#ecebe4', pants: '#5b5f5f', hat: 'cap', hatCol: '#ecebe4', mouche: 1, hair: HAIR[4], wd: 1.35, belly: 1.6, h: .94, sleeveS: true, lanyard: null }), { stands: true, style: 'chill' });
  didi = addNpc('Kamla didi', 'clean', post(pt(-1.2, 34.5), 0), fix(10, 1, 54, { outfit: 'saree', shirt: '#7d2f35', shirt2: '#2d6b45', hairStyle: 2, hair: HAIR[4], bindi: 1, skin: SKIN[3], wd: 1.05, h: .88, sleeveS: true, lanyard: null }), { stands: true, style: 'chill', idle: 'mop' }); addNpc('Pappu', 'pappu', W.pappu, fix(11, 0, 44, { outfit: 'shirt', shirt: '#c98a1b', pants: '#6b5d49', hairStyle: 9, beard: 1, hair: HAIR[4], skin: SKIN[2], sleeveS: true, wd: .9 }), { style: 'chill', act: 'sleep' });
  npcs.forEach((n, i) => n.i = i);
}
const dress = () => { Object.assign(P, { name: ME.name, shirt: ME.shirt, sleeve: ME.shirt, hairStyle: ME.hair, skin: SKIN[ME.skin], hair: HAIR[0] }); };
const byRel = (...r) => npcs.filter(n => r.includes(n.rel)), floorFolk = () => npcs.filter(n => (n.rel === 'team' || n.rel === 'floor') && n.sit === 1 && !n.q.length && n !== talk && !n.ko);

/* gaali: full, beeped or replaced by the mild word */
const fmt = t => String(t).replace(/%N/g, ME.name).replace(/\{([^|}]*)\|?([^}]*)\}/g, (_, a, b) => O.gaali === 'full' ? a : O.gaali === 'beep' ? a.trim().split(' ').map(w => w[0] + '***').join(' ') : b || 'yaar');
function say(n, text, dur = 2.8, far = false) { if (Array.isArray(text)) text = pick(text); if (O.gaali === 'beep' && text.includes('{') && dist(n, P) < 8) Snd.beep(); n.bub = { text: fmt(voiced(n, text)), born: S.time, until: S.time + Math.max(dur + text.length * .012, 1.5 + text.length * .05), far }; const m = n.moodT > S.time ? n.mood : n.act; if (text && dist(n, P) < (far ? 18 : 10)) Snd.voice?.(m === 'angry' || m === 'rage' || text.includes('!') && n.grudge > .8 ? 'angry' : 'talk', n.top || [n.x, 1.5, n.z], { female: !!n.g, pitch: vp(n), len: clamp(text.length / 40, .5, 1.6) }); }

/* ---------- things you can carry ---------- */
const items = [], TINT = ['#d9702b', '#2f6ea5', '#ecebe4', '#e0ae2f', '#4c8a55', '#39424b'];
const NAME = { mug: 'mug', stapler: 'stapler', duck: 'rubber duck', plantlet: 'plant', coffee: 'coffee', report: 'printout', ball: 'paper ball', chai: 'chai', cake: 'cake', kettle: 'kettle', tiffin: 'tiffin', charger: 'charger', specs: 'chashma', keys: 'scooty keychain', trophy: 'golden trophy', fart: 'fart bag', screw: 'screwdriver', chips: 'chips', pen: 'pen', packet: 'samosa packet', phone: 'phone', mop: 'mop' };
const SMALL = new Set(['mug', 'stapler', 'duck', 'tiffin', 'charger', 'specs', 'keys', 'fart', 'phone', 'trophy', 'ball', 'screw', 'chips', 'packet', 'pen']);
const addItem = o => { const it = { y: 0, yaw: rand(-.5, .5), tint: '#ffffff', by: null, fly: null, owner: null, ...o }; items.push(it); return it; };
const deskSpot = (s, side = 1) => seatPt(s, side * .42, DESK_Y, .5);
let myMug;
function stock() {
  items.length = 0; const r = mulberry(S.seed + 5), kinds = ['mug', 'mug', 'duck', 'stapler', 'tiffin', 'charger', 'specs', 'keys', 'tiffin', 'plantlet'];
  for (const n of npcs) { if (!(n.seat.bench >= 0) || (r() < .22 && n !== kabir && n !== neha)) continue; const [x, y, z] = deskSpot(n.seat, n === kabir ? 1 : -1); n.thing = addItem({ type: n === kabir ? 'duck' : kinds[Math.floor(r() * 10)], x, y, z, yaw: n.seat.yaw, tint: TINT[Math.floor(r() * 6)], owner: n }); n.thing.home = [x, y, z]; }
  const [x, y, z] = deskSpot(mySeat, 1); myMug = addItem({ type: 'mug', x, y, z, tint: COL.red, owner: P }); const t = W.at.trophy; if (!S.gotTrophy) addItem({ type: 'trophy', x: t[0], y: t[1], z: t[2], yaw: Math.PI, prize: true }); addItem({ type: 'screw', x: W.at.tools[0], y: DESK_Y, z: W.at.tools[2] }); raju.carry = addItem({ type: 'kettle', by: raju, owner: raju }); didi.carry = addItem({ type: 'mop', by: didi, owner: didi });
}
function release(it, x, y, z) { it.by = null; it.x = x; it.y = y; it.z = z; it.fly = null; }
function grab(it) { if (P.held) return; it.by = P; it.fly = null; P.held = it; Snd.pop(); }
function putDown() {
  const it = P.held; if (!it || S.panel || P.reach) return; let x, z;
  if (P.sit > .5) [x, , z] = seatPt(P.seat, -.4, 0, .55); else { x = P.x + Math.sin(P.yaw) * .55; z = P.z + Math.cos(P.yaw) * .55; }
  const y = surfaceUnder(x, P.y + 1.15, z); reach([x, y + .06, z], () => { P.held = null; release(it, x, y, z); it.yaw = P.yaw; Snd.play?.(it.type === 'mug' || it.type === 'coffee' ? 'mug' : 'putdown', [x, y, z]); if (it === myMug && P.seat === mySeat) toast('Mug is back home.'); });
}
function launch(from, to, by, it) {
  it = it || addItem({ type: 'ball' }); it.by = null; [it.x, it.y, it.z] = from; const d = vSub(to, from), t = Math.max(.25, vLen(d) / 9.5);
  it.fly = { v: [d[0] / t, d[1] / t + 4.9 * t, d[2] / t], by, live: true, t: 0 }; Snd.play?.('whoosh', by === P ? null : from);
  const balls = items.filter(i => i.type === 'ball' && !i.by && !i.fly); if (balls.length > 24) items.splice(items.indexOf(balls[0]), 1);
}
function camDir() { const c = Math.cos(cam.pitch); return [Math.sin(cam.yaw) * c, Math.sin(cam.pitch), Math.cos(cam.yaw) * c]; }
function throwIt() {
  if (S.panel || P.reach || S.phase !== 'play' || (P.mode !== 'walk' && P.mode !== 'sit') || S.time < (P.nextThrow || 0)) return; P.nextThrow = S.time + .6;
  const d = camDir(); let best = null, ba = .3;
  for (const n of npcs) { if (!n.chest) continue; const v = vSub(n.chest, cam.eye), l = vLen(v); if (l > 13) continue; const a = Math.acos(clamp(vDot(v, d) / l, -1, 1)); if (a < ba) { ba = a; best = n; } }
  if (P.sit < .5) P.yaw = cam.yaw; P.act = 'throw'; P.actT = 0; P.throwAt = S.time + .16;
  P.throwing = () => { const it = P.held; P.held = null; if (it && (it.type === 'coffee' || it.type === 'report')) toast(it.type === 'coffee' ? 'Coffee gone. RIP.' : 'That was the printout, genius.'); if (it?.type === 'mug' && it === myMug) toast('Apna hi mug? Legend.'); const from = P.sit > .5 ? vAdd(cam.eye, d, .3) : P.handPos; launch(from, best ? vAdd(best.chest, [0, .22, 0]) : vAdd(vAdd(cam.eye, d, 9), [0, .4, 0]), P, it); };
}
/* two-handed push */
function shove() {
  if (S.fight) { punch(); return; } if (S.panel || S.phase !== 'play' || P.mode !== 'walk' || P.reach || S.time < (P.nextShove || 0)) return; P.nextShove = S.time + .8; let n = null, bd = 1.5;
  for (const o of npcs) { const d = dist(o, P); if (d < bd && Math.abs(angDiff(cam.yaw, toward(P, o))) < 1.3) { bd = d; n = o; } }
  const y = n ? toward(P, n) : cam.yaw; P.yaw = y; P.push = .3; Snd.whoosh();
  reach([P.x + Math.sin(y) * .75, P.y + 1.15, P.z + Math.cos(y) * .75], () => { if (!n || dist(n, P) > 1.7) return; Snd.play?.('shove', n.chest); setMood(n, 'shock', 1.5); n.flinch = 1; n.lookUntil = S.time + 4; if (n.sit < .5) { n.kx = Math.sin(y) * 5; n.kz = Math.cos(y) * 5; n.pause = S.time + .7; } else { n.seat.spin = 1; n.seat.bounce = .9; } say(n, n.rel === 'team' ? SAY.shove : n.rel === 'boss' || n.rel === 'ops' ? 'MUJHE dhakka diya?!' : TALK.tl[n.id]?.on?.push || TALK.floor.offended, 3); emit('push'); mischief(n, 'push'); n.pushes = (n.pushes || 0) + 1; if (n.rel === 'team' && n.pushes >= 2 && n.sit < .5) { n.pushes = 0; later(.7, () => startFight(n)); } }, { side: 'B', dur: .45 });
}

/* ---------- mischief and what follows ---------- */
const AUTH = { boss: 1, ops: 1, guard: 1, tl: 1 };
/* somebody in charge who can see you right now */
function witness(except) { if (S.dark > S.time) return null; const z = zoneAt(P.x, P.z); return npcs.filter(n => AUTH[n.rel] && n !== except && !(n.cool > S.time) && !n.ko && dist(n, P) < (n.rel === 'tl' ? 6.5 : 9) && zoneAt(n.x, n.z) === z && Math.abs(angDiff(n.yaw + n.look.yaw, toward(n, P))) < 1.25 && !(n.sit > .9 && n.act === 'sleep')).sort((a, b) => (a.rel === 'tl') - (b.rel === 'tl'))[0]; }
function points(p, n) { if (S.time < S.comboT) S.combo = Math.min(5, S.combo + 1); else S.combo = 1; S.comboT = S.time + 9; S.best = Math.max(S.best, S.combo); S.you += p * S.combo; hud(); if (S.combo > 1) { const c = $('combo'); c.textContent = 'Kaand combo x' + S.combo; c.className = ''; void c.offsetWidth; c.className = 'on'; Snd.play?.('combo', null, { rate: .85 + S.combo * .13 }); } }
const SEV = { poke: 0, gaali: 0, dance: 0, snack: 0, away: 0, desk: 0, bump: 1, chair: 1, hit: 1, lure: 1, fart: 1, food: 1, phone: 1, search: 1, pc: 2, steal: 2, push: 2, cake: 2, alarm: 3, cctv: 3, fight: 3, trophy: 3 };
const WHY = { snack: 'eating contraband food on the floor', hit: 'throwing paper at a colleague', cake: 'facial application of cake', push: 'pushing a colleague', steal: 'removing personal property', pc: 'misuse of an unlocked PC', bump: 'running on the floor', desk: 'walking on furniture', chair: 'occupying a chair that is not yours', gaali: 'colourful language', lure: 'impersonating management', food: 'eating someone else\'s lunch', poke: 'unnecessary poking', fart: 'biological sound effects', fight: 'physical disagreement', alarm: 'raising a false alarm', phone: 'carrying a phone on the floor', search: 'hiding a colleague\'s belongings', away: 'not being at your desk', dance: 'dancing on company time', trophy: 'possession of a stolen trophy', cctv: 'touching the CCTV system' };
function record(kind, n) { S.log.push([kind, n?.name || '']); if (S.log.length > 60) S.log.shift(); }
function mischief(n, kind, pts = 1) {
  if (n.rel === 'clean') { toast('Kamla didi ke saath masti nahi. Everyone saw. -1'); S.you = Math.max(0, S.you - 1); hud(); return; }
  if (S.client > S.time) pts *= 2; points(pts, n); record(kind, n); if (pts) emit('prank'); n.grudge += kind === 'poke' ? .5 : 1; n.lookUntil = S.time + 3;
  const w = witness(n); if (w) { caught(w, kind); }
  if (n.rel === 'team') { const need = { prankster: .9, grump: .9, snitch: 1.4, chatty: 1.6, chill: 2.4 }[n.style] || 1.5; if (n.grudge >= need && !n.plotting) { n.plotting = true; later(rand(4, 9), () => revenge(n)); } }
  else if (n.rel === 'floor') { if (n.grudge >= 1 && !n.plotting) { n.plotting = true; later(rand(2, 5), () => complain(n)); } }
  else if (n.rel === 'tl') later(.8, () => scold(n, kind)); else if (n.rel === 'boss' || n.rel === 'ops' || n.rel === 'guard') later(.9, () => letter(kind, n)); else if (n.rel === 'wingA' || n.rel === 'trainee') later(.6, () => say(n, SHY, 3));
}
const SHY = ['Sir, main toh [naya|nayi] hoon...', 'Yeh sab HR ko batana hota hai kya?', 'Aap kis team se hain?', 'Excuse me?!'];
function caught(w, kind) { if (S.time < (S.letterCool || 0) && w.rel !== 'tl') return; w.cool = S.time + 10; if (!w.stands || w.rel === 'guard') { w.q = w.sit < .5 || w.rel === 'tl' ? [{ t: 'wait', s: 2.6, act: w.sit > .5 ? null : 'angry', face: () => toward(w, P) }, ...(w.stands ? [] : [{ t: 'sit' }])] : []; } w.lookUntil = S.time + 5; setMood(w, 'rage', 5); setMood(P, 'shock', 2.5); Snd.play?.('recordscratch', null); const c = cine({ a: P, b: w, text: 'PAKDA GAYA!', dur: 2.3 }); w.rel === 'tl' ? later(c ? .7 : .4, () => scold(w, kind)) : later(c ? 1.5 : .6, () => letter(kind, w)); }
/* team leads talk to you first. Three times, then it goes upstairs */
function scold(t, kind) { if (S.phase !== 'play') return; S.tl = (S.tl || 0) + 1; t.act = t.sit > .5 ? null : 'angry'; say(t, TALK.tl[t.id].on?.[kind] || TALK.tl[t.id].scold, 3.6, true); Snd.bad(); toast(t.name + (t.alias && t.id === 'trilok' ? ' (Sniffer Dog)' : '') + ' ne daanta. ' + (S.tl < 3 ? 'Scolding ' + S.tl + ' of 3.' : 'Ab baat upar jayegi.'), 4); if (S.tl >= 3) { S.tl = 0; const w = TALK.tl[t.id].on?.warn; if (w) later(2.2, () => say(t, w, 3, true)); later(w ? 4.6 : 3, () => letter(kind, ops[0])); } }
/* people from other teams stay professional: they go to their own TL */
function complain(n) {
  if (S.phase !== 'play') { n.plotting = false; return; } if (n.q.length || n.sit < 1 || S.alarm > S.time) { later(4, () => complain(n)); return; } n.plotting = false; const t = npcs.find(m => m.id === n.tl); if (!t || t.q.length) return; n.grudge = 0; say(n, TALK.floor.offended, 3, true);
  const s = t.seat.stand; n.q = [{ t: 'goto', x: s[0] + .5, z: s[2] }, { t: 'do', f: () => { say(n, [(t.g ? 'Ma\'am' : 'Sir') + ', wo Trilok sir ki team ka %N...', 'Yeh %N mujhe kaam nahi karne deta.', 'Main complaint likhwana chahta hoon.'], 3, true); S.them++; hud(); toast(n.name + ' ne ' + t.name + ' ko bata diya.', 3); } }, { t: 'wait', s: 2.4, act: 'talk', face: () => toward(n, t) }, { t: 'sit' }]; later(9, () => { if (!t.q.length && S.phase === 'play') t.q = [{ t: 'goto', chase: true, near: 1.7, brisk: true, max: 18 }, { t: 'do', f: () => { if (dist(t, P) < 3.5) scold(t, 'push'); } }, { t: 'wait', s: 2.4, act: 'angry', face: () => toward(t, P) }, { t: 'sit' }]; });
}
function revenge(n) {
  n.plotting = false; if (S.phase !== 'play') return; if (n.q.length || n.ko || S.fight || S.alarm > S.time) { n.plotting = true; later(3, () => revenge(n)); return; } if (zoneAt(P.x, P.z) !== zoneAt(n.x, n.z)) { n.grudge = Math.max(0, n.grudge - .5); return; }
  const mugHome = !myMug.by && Math.hypot(myMug.x - mySeat.x, myMug.z - mySeat.z) < 1.6; let how = n.style === 'snitch' ? 'tell' : pick(n.style === 'grump' ? ['punch', 'shove', 'shove'] : n.style === 'prankster' ? ['steal', 'throw', 'shove'] : ['steal', 'shove', 'talk', 'talk']); if (how === 'steal' && !mugHome) how = 'shove';
  if (how === 'tell') { say(n, 'Trilok bhai! %N phir se shuru ho gaya!', 3, true); toast(n.name + ' ne Sniffer Dog ko bata diya. Get back to your desk.', 5); S.them++; hud(); n.grudge = 0; callLead(); return; }
  if (how === 'talk') { n.grudge = Math.max(0, n.grudge - 1); n.q = [{ t: 'goto', chase: true, near: 1.4, max: 16 }, { t: 'do', f: () => { if (dist(n, P) < 2.6) say(n, TALK.team.angry, 4, true); } }, { t: 'wait', s: 2.6, act: 'explain', face: () => toward(n, P) }, { t: 'sit' }]; return; }
  if (how === 'steal') {
    const g = mySeat.stand; n.grudge = 0; n.q = [{ t: 'goto', x: g[0], z: g[2] }, { t: 'do', f: () => { if (myMug.by || Math.hypot(myMug.x - mySeat.x, myMug.z - mySeat.z) > 1.6) { say(n, 'Mug kahan gaya be?'); return; } myMug.by = n; n.carry = myMug; S.them++; hud(); toast(n.name + ' took your mug. Go and get it back.', 5); say(n, SAY.got, 3, true); Snd.bad(); } }, { t: 'sit' }]; return;
  }
  n.grudge = Math.max(0, n.grudge - 1.5); const face = { t: 'wait', s: .45, face: () => toward(n, P) }, back = { t: 'sit' };
  if (how === 'shove' || how === 'punch') { n.q = [{ t: 'goto', chase: true, near: .95, run: true, max: 14 }, { t: 'do', f: () => { if (dist(n, P) > 1.5) say(n, 'Bhaag gaya {darpok|hero}!', 3, true); else if (how === 'punch' && P.mode === 'walk') startFight(n); else shoved(n); } }, { t: 'wait', s: 1.2, act: 'angry', face: () => toward(n, P) }, back]; return; }
  const toss = { t: 'do', f: () => { n.act = 'throw'; n.actT = 0; n.actEnd = S.time + .6; launch(vAdd(n.top, [0, .1, 0]), vAdd(P.chest, [0, .25, 0]), n); say(n, SAY.got, 2.4, true); } };
  n.q = dist(n, P) < 5 ? [face, toss, { t: 'wait', s: .7 }] : [{ t: 'goto', chase: true, near: 4.2, run: true, max: 14 }, face, toss, { t: 'wait', s: .8 }, back];
}
function shoved(n) {
  const y = toward(n, P); n.yaw = y; n.shoveT = S.time; Snd.play?.('shove', n.top); say(n, SAY.gotShove, 2.6, true); S.them++; hud(); S.shake = .8; P.flinch = 1;
  if (P.mode === 'walk') { P.kx = Math.sin(y) * 6.5; P.kz = Math.cos(y) * 6.5; if (Math.random() < .35) eject(y, 2.6); } else if (P.seat) { P.seat.spin = 1; P.seat.bounce = 1; }
}
/* fly, land on your back, get up */
function eject(yaw, power = 3.4) { if (S.panel === 'lap' || S.panel === 'pc' || S.panel === 'talk') closePanel(); P.reach = null; P.hand.L.k = P.hand.R.k = 0; P.slide = P.roll = 0; P.mode = 'fly'; P.seat = null; P.fly = { t: 0, down: 0 }; P.vx = Math.sin(yaw) * power; P.vz = Math.cos(yaw) * power; P.vy = 3.8; P.y = Math.max(P.y, .3); P.yaw = yaw + Math.PI; P.act = 'fall'; P.kx = P.kz = 0; setMood(P, 'shock', 1.2); Snd.play?.('whoosh', null); Snd.voice?.('scream', P.top, { pitch: 1 }); }
/* somebody walks over to see whether you are at your desk */
function inspect(n, bad) { n.q = [{ t: 'goto', chase: true, near: 2.3, brisk: true, max: 30 }, { t: 'do', f: () => { const ok = P.seat === mySeat && P.sit > .5; if (dist(n, P) > 4.5) { say(n, 'Hmm. Hawa hogi.', 3, true); return; } if (ok) { say(n, n.rel === 'tl' ? TALK.tl[n.id].proud : SAY.bossSeat, 3.4, true); toast('Maan gaya. Desk pe tha toh bach gaya.'); } else bad(); } }, { t: 'wait', s: 2.4, face: () => toward(n, P) }, { t: 'sit' }]; }
const callLead = () => inspect(trilok, () => scold(trilok, 'away')), callBoss = () => inspect(boss, () => letter('away', boss));
function lure(list, spot, lines) { list.forEach((n, i) => { const p = spot(i); n.q = [{ t: 'wait', s: rand(.1, 1.8) }, { t: 'goto', x: p[0], z: p[1], run: true }, { t: 'wait', s: rand(3, 5), act: 'think' }, { t: 'do', f: () => { say(n, lines, 3, true); n.grudge += .3; } }, { t: 'wait', s: 1.6, act: 'angry' }, { t: 'sit' }]; }); }
function lureToRao(n) { if (n.q.length || n.sit < 1) return false; say(n, SAY.lure, 3); lure([n], () => pt(-15.4, 15.3).filter((v, i) => i !== 1), SAY.fooled); later(3, () => mischief(n, 'lure')); return true; }
const crowd = (k, ok = () => true) => shuffle(floorFolk().filter(ok)).slice(0, k), nearCrowd = (k, r = 14) => floorFolk().filter(n => dist(n, P) < r).sort((a, b) => dist(a, P) - dist(b, P)).slice(0, k);

/* ---------- messages ---------- */
let toastT;
function toast(s, dur = 3) { if (S.panel && S.panel !== 'talk') { S.pend = [s, dur]; return; } const e = $('toast'); e.textContent = s; e.className = 'on'; hudAt = 0; clearTimeout(toastT); toastT = setTimeout(() => e.className = '', dur * 1000); }

/* ---------- reaching, sitting ---------- */
function reach(p, cb, o = {}) { if (P.reach) return; const v = vSub(p, [P.x, 0, P.z]); P.reach = { p, cb, t: 0, dur: o.dur || .5, side: o.side || 'R', slide: o.slide || 0 }; if (P.sit < .5 && Math.hypot(v[0], v[2]) > .1) P.yaw = Math.atan2(v[0], v[2]); }
function sitOn(seat) { P.mode = 'hop'; P.hop = { t: 0, from: [P.x, P.y, P.z, P.yaw], seat, out: false, dur: .85 }; P.seat = seat; P.speed = P.vx = P.vz = P.bank = 0; Snd.whoosh(); }
function standUp() { if (P.mode !== 'sit') return; P.mode = 'hop'; P.hop = { t: 0, seat: P.seat, out: true, dur: .55 }; Snd.play?.('stand', null); }
function tapNeighbour(side) {
  if (P.mode !== 'sit' || S.panel || P.reach) return; const s = P.seat[side], n = s?.npc, k = side === 'L' ? 1 : -1; if (!s) { toast('Us side koi nahi baithta.'); return; }
  const here = n && n.sit > .9, tgt = here ? vAdd(n.chest, [0, .18, 0]) : seatPt(P.seat, k * 1.1, .8, .5);
  reach(tgt, () => { if (!here) { toast('Nobody there right now. That desk is unguarded.'); return; } Snd.hit(); n.flinch = 1; n.lookUntil = S.time + 3; n.nudge++; if (n.rel !== 'team') { say(n, TALK.floor.offended, 3); mischief(n, 'poke', 1); return; } if (n.nudge % 3 === 0) { say(n, SAY.poke); mischief(n, 'poke', 1); } else say(n, n.nudge % 3 === 1 ? pick(['Haan bol?', 'Kya?', 'Hmm?']) : SAY.poke); }, { side, dur: 1, slide: k });
  cam.want = { yaw: P.seat.yaw + k * 1.2, pitch: -.3, until: S.time + 1.1 };
}

/* ---------- what can I do right now ---------- */
const extraTargets = [];
function targets() {
  const o = [], add = (pos, label, act, r = 1.7, bias = 0) => o.push({ pos, label, act, r, bias }), seated = P.mode === 'sit';
  if ((P.mode !== 'walk' && !seated) || P.reach || S.phase !== 'play') return o;
  const mine = it => it.owner === P ? 'your ' + NAME[it.type] : it.owner ? it.owner.name + '\'s ' + NAME[it.type] : 'the ' + NAME[it.type];
  if (seated && !P.seat.nodesk && !P.seat.guest) { const s = P.seat, own = s === mySeat; add(seatPt(s, 0, 1, .78), own ? 'Use your PC' : s.npc ? (s.npc.pc?.open ? 'Use ' + s.npc.name + '\'s PC (unlocked)' : 'Try ' + s.npc.name + '\'s PC') : 'This PC is dead', s.npc ? () => openPC(s.npc) : own ? openLaptop : () => toast('Yeh PC 2019 se band hai.'), 2, -.3); }
  if (!P.held) for (const it of items) if (!it.by && !it.fly && it.type !== 'kettle' && it.type !== 'mop' && Math.hypot(it.x - P.x, it.z - P.z) < 1.75) add([it.x, it.y + .06, it.z], (it.prize ? 'Steal ' : it.owner && it.owner !== P ? it.owner.sit > .9 ? 'Snatch ' : 'Steal ' : 'Pick up ') + mine(it), () => take(it), 1.75, it.type === 'ball' ? .25 : 0);
  for (const n of npcs) if (n.eye && !n.ko && dist(n, P) < 2.5 && (n.sit > .9 || !n.q.length || n.q[0].t === 'wait')) { const give = P.held?.type === 'coffee' && n === neha; add(n.eye, give ? 'Give ' + neha.name + ' the coffee' : 'Talk to ' + n.name, give ? giveCoffee : () => openTalk(n), seated ? 2.5 : 2, give ? -.5 : .1); }
  for (const f of extraTargets) f(add, seated);
  if (seated) return o;
  for (const s of W.seats) if (Math.hypot(s.x - P.x, s.z - P.z) < 1.6 && (!s.npc || s.npc.sit < .1)) { if (P.held?.type === 'fart' && s !== mySeat) { if (!s.fart) add([s.x, .75, s.z], 'Put the fart bag on ' + (s.npc ? s.npc.name + '\'s' : 'this') + ' chair', () => placeFart(s), 1.6, -.3); } else add([s.x, .75, s.z], s === mySeat ? 'Sit at your desk' : s.npc ? 'Sit in ' + s.npc.name + '\'s chair' : 'Sit down', () => sitOn(s), 1.6, s === mySeat ? -.35 : .1); }
  if (!P.held) {
    add(W.at.coffee, 'Make a coffee', () => reach(W.at.coffee, () => { Snd.play?.('coffee', W.at.coffee); grab(addItem({ type: 'coffee', x: W.at.coffee[0], y: 1, z: W.at.coffee[2] })); if (current()?.id === 'coffee') toast('Coffee ready. ' + neha.name + ' ko de do.'); }, { dur: .9 }), 2);
    if (tasks.some(t => t.id === 'report' && !t.done) && !items.some(i => i.type === 'report')) add(W.at.printer, 'Collect the printout', () => reach(W.at.printer, () => { grab(addItem({ type: 'report', x: W.at.printer[0], y: .7, z: W.at.printer[2] })); toast('Printout mil gaya. Mr. Rao\'s cabin is the first one next to security.'); }), 2, -.2);
  }
  if (P.held?.type === 'report') add(W.at.tray, 'Leave it on the tray', () => { const it = P.held; reach(W.at.tray, () => { P.held = null; release(it, ...W.at.tray); it.yaw = 0; emit('report'); }); }, 2, -.5);
  for (const w of [W.at.water, W.at.water2]) add(w, 'Drink some water', () => { P.act = 'drink'; P.actEnd = S.time + 1.6; [.35, 1].forEach(t => later(t, () => Snd.play?.('sip', null))); toast('Hydrated. Suspiciously responsible.'); }, 1.6, .1);
  if (current()?.id === 'out' || S.clock >= 1080) add([8.3, 1.2, 30.5], 'Clock out', () => { emit('out'); leaveOffice(); }, 2.4, -.4);
  return o;
}
function choose() {
  const d = camDir(), fp = P.mode === 'sit'; let best = null, bs = 1e9, second = null, s2 = 1e9;
  for (const t of targets()) {
    const dx = t.pos[0] - P.x, dz = t.pos[2] - P.z, ds = Math.hypot(dx, dz); if (ds > t.r || Math.abs(t.pos[1] - P.y - 1) > 1.25) continue; let s;
    if (fp) { const v = vSub(t.pos, cam.eye), a = Math.acos(clamp(vDot(v, d) / vLen(v), -1, 1)); if (a > .42) continue; s = a + t.bias * .5; }
    else { const a = Math.min(Math.abs(angDiff(cam.yaw, Math.atan2(dx, dz))), Math.abs(angDiff(P.yaw, Math.atan2(dx, dz))) + .2); if (a > 1.35 && ds > .8) continue; s = ds * .5 + a * .9 + t.bias; }
    if (s < bs) { second = best; s2 = bs; bs = s; best = t; } else if (s < s2) { s2 = s; second = t; }
  }
  S.alt = second && s2 < bs + .7 ? second : null; return best;
}
const interact = () => { if (S.panel || S.cine || S.phase !== 'play') return; const t = choose(); if (t) t.act(); }, interact2 = () => { if (S.panel || S.cine || S.phase !== 'play') return; choose(); if (S.alt) S.alt.act(); };
function take(it) {
  const o = it.owner, watching = o && o !== P && o.sit > .9, lat = vDot(vSub([it.x, 0, it.z], [P.x, 0, P.z]), [Math.cos(P.yaw), 0, -Math.sin(P.yaw)]), sit = P.mode === 'sit';
  reach([it.x, it.y + .05, it.z], () => { if (P.held || it.by) return; grab(it); if (it.prize) { toast('The golden trophy. Best BPO 2019. Ab bhaag.', 4); emit('trophy'); record('trophy'); points(3); it.prize = false; it.hot = true; const w = witness(); if (w) caught(w, 'trophy'); } else if (o && o !== P && !it.stolen) { it.stolen = true; if (watching) { say(o, pick(own(o, 'snatch', SAY.steal)).replace(/\{x\}/g, NAME[it.type]), 3); o.act = 'angry'; o.actEnd = S.time + 1.6; o.lookUntil = S.time + 4; it.seen = true; mischief(o, 'steal'); } else { toast('Kisi ne nahi dekha. Pocket it, or hide it on someone else\'s desk.', 4); points(1, o); record('steal', o); emit('prank'); } emit('steal'); noticeLater(it); } else if (it === myMug) toast('Your mug. Reunited.'); }, { side: sit && lat > .15 ? 'L' : 'R', dur: .5, slide: sit ? clamp(lat, -1, 1) : 0 });
}
function giveCoffee() { const it = P.held; reach(vAdd(neha.chest, [0, 0, 0]), () => { P.held = null; release(it, ...deskSpot(neha.seat, 1)); it.owner = neha; it.stolen = true; neha.grudge = 0; say(neha, 'Tu iss floor ka sabse accha insaan hai, %N.', 3.4); neha.love = (neha.love || 0) + 1; neha.act = 'wave'; neha.actEnd = S.time + 1.6; emit('coffee'); }); }

/* ---------- panels ---------- */
const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
function openPanel(id) { S.wasLock = S.wasLock || document.pointerLockElement === cv; if (S.panel !== id) S.openAt = performance.now(); S.panel = id; $('toast').className = ''; document.body.dataset.panel = id; hudAt = 0; if (document.pointerLockElement) document.exitPointerLock(); keys.clear(); stick.id = null; stick.x = stick.y = 0; }
function closePanel() {
  if (document.activeElement?.blur) document.activeElement.blur(); if (talk) { talk.act = talk.stands ? null : 'type'; talk = null; } if (S.back) { const b = S.back; S.back = null; openPanel(b); return; }
  S.panel = null; delete document.body.dataset.panel; regrip(); hudAt = 0; if (S.pend) { toast(...S.pend); S.pend = null; } if (S.wasLock && S.phase === 'play') lockMouse(); S.wasLock = false;
}
let talk = null;
function ask(title, mood, text, opts) { if (S.panel !== 'talk') openPanel('talk'); $('who').textContent = title; $('mood').textContent = mood; $('line').textContent = fmt(text); $('opts').replaceChildren(...opts.map(([t, f], i) => { const b = el('button', '', fmt(t)); b.dataset.n = i + 1; b.onclick = f; return b; })); }

/* ---------- your laptop ---------- */
let chats, app = 'tickets', who = '';
const newChats = () => { const tm = byRel('team').filter(n => n !== neha && n !== kabir && n !== dev), a = tm[1] || neha, b = tm[2] || kabir, c = tm[3] || dev, lead = () => tasks.some(t => t.id === 'chat' && !t.done); return {
  [neha.name]: { log: [[neha.name, 'Good morning %N! Ek uncle ke saath call pe [phasa|phasi] hoon, printer wale. Pantry se ek coffee la dega please?']], unread: S.day === 1, opts: () => tasks.some(t => t.id === 'chat' && !t.done) ? [['Laata hoon. Black ya milk?', 'Kuch bhi chalega. Jaldi!'], ['Please bol pehle.', 'Pleeease. Ab coffee.'], ['Agla ticket tu [lega|legi] toh.', 'Done deal. Bhaag ab.']] : [['Printer wale uncle ka kya hua?', 'Manual padh ke suna rahe hain. Page 1 se.'], ['Lunch saath mein?', 'Haan, agar zinda [bacha|bachi] toh.']], after: () => emit('chat') },
  [kabir.name]: { log: [[kabir.name, 'suna hai naya red mug laya hai. cute.']], opts: () => [['Rao sir cabin mein bula rahe hain tujhe.', () => lureToRao(kabir) ? 'kya?? jaa raha hoon' : 'haan haan, phir se ullu mat bana'], ['Mera mug chhua toh war hoga.', () => { kabir.grudge += .5; return '"chhua" define kar'; }], ['Truce?', () => { kabir.grudge = 0; return 'truce. abhi ke liye.'; }]] },
  'Sniffer Dog': { log: [['Sniffer Dog', 'Team, phone locker mein. Mujhe smell aa jaati hai.']], opts: () => [['Sir, aaj half day mil sakta hai?', () => pick(TALK.tl.trilok.scold)], ['Sir, target ho jayega.', () => { S.tl = Math.max(0, (S.tl || 0) - 1); return pick(TALK.tl.trilok.proud); }]] },
  [dev.name]: { log: [[dev.name, 'Reminder: main list maintain karta hoon.']], opts: () => [['Main hoon kya list mein?', 'Tu hi list hai.'], ['Shirt mast hai aaj.', () => { dev.grudge = 0; return 'Thank you. Ek entry delete kar di.'; }]] },
  'Wing B': { log: [[a.name, 'Kaagaz kaun phek raha hai baar baar?'], [b.name, 'Yeh group kaun PADH raha hai baar baar?']], opts: () => [['Pantry mein free samosa hai!', () => { if (S.food > S.time) return [a.name, 'Ek hi din mein do baar ullu nahi banenge.']; const l = samosaCall(); return [l[0]?.name || b.name, 'SAMOSAAAA']; }], ['Good morning sabko.', [b.name, 'Kya good hai isme.']], ['Mera stapler kisne liya?', [c.name, '"Liya" ka matlab?']]] },
}; };
function samosaCall() { S.food = S.time + 60; const l = crowd(16, n => n !== neha); lure(l, i => W.spots.pantry[i % W.spots.pantry.length], SAY.food); points(2); record('samosa'); emit('prank'); emit('samosa'); toast('Upar dekh. Aadha floor bhaag raha hai!', 4); return l; }
function openLaptop() { P.act = 'use'; openPanel('lap'); Snd.key(); if (chats[neha.name].unread) { app = 'chat'; who = neha.name; } drawApp(); }
function drawApp() {
  for (const a of ['tickets', 'chat']) $('tab-' + a).setAttribute('aria-pressed', app === a); $('badge').hidden = !chats[neha.name].unread; const v = $('view'); v.replaceChildren();
  if (app === 'tickets') {
    const all = TICKETS.concat(TALK.tickets), t = all[(S.ti * 7 + S.seed) % all.length], box = el('div', 'tk'); box.append(el('p', 'from', t.who + ' likhte hain'), el('h2', '', t.msg)); const list = el('div', 'ans');
    t.a.map((x, i) => [x, i]).sort((a, b) => ((a[1] * 5 + S.ti * 3) % 7) - ((b[1] * 5 + S.ti * 3) % 7)).forEach(([x, i]) => { const b = el('button', '', x); b.onclick = () => { if (S.lock) return; S.lock = true; Snd.key(); b.className = i ? 'no' : 'yes'; S.tickets++; if (!i) { S.happy++; Snd.good(); } else Snd.bad(); $('res').textContent = i ? 'Bhej diya. One star, par dil se.' : 'Bhej diya. Five stars. Ticket solved.'; emit('ticket'); hud(); setTimeout(() => { S.ti++; S.lock = false; if (S.panel === 'lap' && app === 'tickets') drawApp(); }, 1100); }; list.append(b); });
    const r = el('p', 'res', S.tickets ? S.tickets + ' answered, ' + S.happy + ' happy' : 'Reply choose karo. Pyaar se bologe toh stars milenge.'); r.id = 'res'; r.setAttribute('role', 'status'); box.append(list, r); v.append(box);
  } else {
    const c = chats[who], names = el('div', 'names'), th = el('div', 'thread'), log = el('div', 'log'); if (who === neha.name) { c.unread = false; $('badge').hidden = true; }
    for (const n of Object.keys(chats)) { const b = el('button', '', n); b.setAttribute('aria-pressed', n === who); b.onclick = () => { who = n; drawApp(); }; names.append(b); }
    c.log.slice(-14).forEach(([f, x]) => { const m = el('p', f === 'You' ? 'me' : ''); m.append(el('b', '', f), document.createTextNode(fmt(f === 'You' ? gx(neha.g, x) : voiced(npcs.find(n => n.name === f) || trilok, x)))); log.append(m); });
    const rep = el('div', 'rep'); if (!c.wait) c.opts().forEach(([q, a]) => { const b = el('button', '', gx(neha.g, q)); b.onclick = () => { c.log.push(['You', q]); c.wait = true; Snd.key(); drawApp(); setTimeout(() => { let r = typeof a === 'function' ? a() : a; const me = Object.keys(chats).find(k => chats[k] === c) || who; if (!Array.isArray(r)) r = [me, r]; c.log.push(r); c.wait = false; c.after?.(); Snd.pop(); if (S.panel === 'lap' && app === 'chat') drawApp(); }, 800); }; rep.append(b); }); else rep.append(el('p', 'typing', 'Typing…'));
    th.append(log, rep); v.append(names, th); log.scrollTop = 1e6;
  }
}

/* ---------- input ---------- */
const cam = { yaw: 0, pitch: -.12, eye: [0, 2, 9], dir: [0, 0, 1], fp: 0, fov: 1.05, dist: 3, idle: 0 }, keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
const cv = $('c'), ptr = new Map();
const ACTIONS = { fwd: ['Walk forward', 'KeyW'], back: ['Walk back', 'KeyS'], left: ['Walk left', 'KeyA'], right: ['Walk right', 'KeyD'], run: ['Sprint', 'ShiftLeft'], jump: ['Jump, stand up', 'Space'], use: ['Use, talk, sit', 'KeyE'], alt: ['Second action', 'KeyX'], throw: ['Throw', 'KeyF'], drop: ['Put down', 'KeyG'], push: ['Push, or punch in a fight', 'KeyV'], dance: ['Naach', 'KeyN'], pocket: ['Pocket', 'KeyC'], handL: ['Left hand (seated)', 'KeyQ'], handR: ['Right hand (seated)', 'KeyR'], map: ['Big map', 'KeyM'], tasks: ['Task list', 'KeyT'], pause: ['Pause menu', 'KeyP'] };
const bind = a => O.binds[a] || ACTIONS[a][1], held = a => keys.has(bind(a)) || (a === 'run' && keys.has('ShiftRight'));
const keyName = c => c.replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Shift').replace('ShiftRight', 'Right Shift').replace('ControlLeft', 'Ctrl').replace('Arrow', '');
const lookBy = (dx, dy, k) => { if (S.panel || S.phase !== 'play') return; cam.yaw -= dx * k * O.sens; cam.pitch = clamp(cam.pitch - dy * k * O.sens * (O.invert ? -1 : 1), -1.15, .75); cam.want = null; if (Math.abs(dx) + Math.abs(dy) > .5) cam.idle = 0; };
/* a finger that is down stays known: if a panel opens and closes meanwhile, the walk carries on */
const stickTo = (id, q) => { let dx = (q.x - q.sx) / 52, dy = (q.y - q.sy) / 52; const l = Math.hypot(dx, dy); if (l > 1.25) { dx *= 1.25 / l; dy *= 1.25 / l; } Object.assign(stick, { id, ox: q.sx, oy: q.sy, x: dx, y: -dy }); };
const canStick = (x, y) => P.mode !== 'sit' && stick.id === null && x < innerWidth * .45 && y > innerHeight * .3;
const dragTo = (id, q, x, y, k) => { if (!q.stick) lookBy(x - q.x, y - q.y, k); q.x = x; q.y = y; if (q.stick && !S.panel && (stick.id === null || stick.id === id)) stickTo(id, q); };
const letGo = (id, q) => { ptr.delete(id); if (q.stick && stick.id === id) { stick.id = null; stick.x = stick.y = 0; } };
const regrip = () => { if (stick.id === null) for (const [id, q] of ptr) if (q.stick) return stickTo(id, q); };
cv.addEventListener('pointerdown', e => {
  if (S.phase !== 'play') return; Snd.start(); let skip = false; if (S.cine) { if (S.cine.t > .5) endCine(); skip = true; } else if (S.panel) { if (['end', 'letter', 'inq'].includes(S.panel)) return; closePanel(); if (S.panel) return; skip = true; } if (skip && e.pointerType === 'mouse') return;
  if (document.pointerLockElement === cv) { e.button === 2 ? throwIt() : interact(); return; }
  try { cv.setPointerCapture(e.pointerId); } catch { }
  const q = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), type: e.pointerType, btn: e.button, skip };
  if (e.pointerType !== 'mouse' && canStick(e.clientX, e.clientY)) { q.stick = true; stickTo(e.pointerId, q); }
  ptr.set(e.pointerId, q);
});
cv.addEventListener('pointermove', e => {
  if (document.pointerLockElement === cv) return; const q = ptr.get(e.pointerId); if (!q) return;
  dragTo(e.pointerId, q, e.clientX, e.clientY, e.pointerType === 'mouse' ? .005 : .0062);
});
const lift = e => {
  const q = ptr.get(e.pointerId); if (!q) return; letGo(e.pointerId, q);
  if (q.skip || S.panel || e.type === 'pointercancel' || Math.hypot(q.x - q.sx, q.y - q.sy) > 10 || performance.now() - q.t > 350) return;
  let best = null, bd = 78; for (const t of targets()) { if (Math.hypot(t.pos[0] - P.x, t.pos[2] - P.z) > t.r + .3) continue; const s = R.project(t.pos); if (s.z < .1) continue; const d = Math.hypot(s.x - q.x, s.y - q.y) + t.bias * 40; if (d < bd) { bd = d; best = t; } }
  if (q.btn === 2) throwIt(); else if (best) best.act(); else if (q.type === 'mouse') lockMouse();
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
/* no ghost click: a tap on the game must not also press the panel or button that has just appeared under the finger */
cv.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
/* HUD buttons. Browsers send no click for a second finger, so touches are read directly and the buttons work while the other thumb walks. A drag that starts on a button walks or looks. now: a test that says whether to act on press instead of on release */
function press(b, f, now) {
  let d = null; const mine = (e, g) => { for (const t of e.changedTouches) if (d && t.identifier === d.n) g(t); };
  b.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); if (d) return; Snd.start(); const t = e.changedTouches[0]; d = { n: t.identifier, id: 'b' + t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, now: !!now?.() }; b.classList.add('on'); if (d.now) f(); }, { passive: false });
  b.addEventListener('touchmove', e => mine(e, t => { if (!d.drag && Math.hypot(t.clientX - d.sx, t.clientY - d.sy) > 14) { d.drag = true; b.classList.remove('on'); if (!d.now && canStick(d.sx, d.sy)) d.stick = true; ptr.set(d.id, d); } if (d.drag) dragTo(d.id, d, t.clientX, t.clientY, .0062); }), { passive: true });
  const up = e => mine(e, () => { const q = d; d = null; b.classList.remove('on'); letGo(q.id, q); if (e.cancelable) e.preventDefault(); if (!q.drag && !q.now && e.type === 'touchend') f(); }); b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up);
  b.addEventListener('click', e => { e.preventDefault(); f(); b.blur(); });
}
/* the same for panels that open while a thumb is still down. A letter, inquiry or day end that pops up under a busy thumb ignores presses for a moment */
const downAt = new Map(); document.addEventListener('touchstart', e => { for (const t of e.changedTouches) downAt.set(t.identifier, [t.clientX, t.clientY]); }, { passive: true });
document.addEventListener('touchend', e => { for (const t of e.changedTouches) { const a = downAt.get(t.identifier), b = e.target.closest?.('.pan button'); downAt.delete(t.identifier); if (a && b && !b.disabled && e.touches.length && e.cancelable && Math.hypot(t.clientX - a[0], t.clientY - a[1]) < 12) { e.preventDefault(); if (!tooSoon()) b.click(); } } }, { passive: false });
const tooSoon = () => ['letter', 'inq', 'end'].includes(S.panel) && performance.now() - S.openAt < 400; document.addEventListener('click', e => { if (e.isTrusted && tooSoon()) { e.preventDefault(); e.stopPropagation(); } }, true);
/* turning the phone: old finger positions mean nothing any more, and an open map is drawn again to fit */
let tall = innerHeight > innerWidth; addEventListener('resize', () => { const t = innerHeight > innerWidth; if (t !== tall) { tall = t; ptr.clear(); stick.id = null; stick.x = stick.y = 0; } if (document.readyState !== 'loading') { hudAt = 0; if (S.panel === 'map') drawMap(); } });
/* iPhones ignore the page's zoom limit, and leave the page scrolled after the keyboard closes */
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('focusout', () => scrollTo(0, 0));
function lockMouse() { if (touch) return; const no = () => { S.noLock = true; }; if (!cv.requestPointerLock) return no(); try { cv.requestPointerLock()?.catch?.(no); } catch { no(); } }
document.addEventListener('pointerlockerror', () => { S.noLock = true; });
/* captured mouse, or, where the browser refuses to capture it, plain movement plus turning at the window's edges */
document.addEventListener('mousemove', e => {
  if (touch) return; if (document.pointerLockElement === cv) { lookBy(clamp(e.movementX, -90, 90), clamp(e.movementY, -90, 90), .0023); return; }
  if (S.noLock && !ptr.size && S.mouse && e.target === cv) lookBy(clamp(e.clientX - S.mouse[0], -90, 90), clamp(e.clientY - S.mouse[1], -90, 90), .0032); S.mouse = [e.clientX, e.clientY];
}); document.addEventListener('mouseleave', () => { S.mouse = null; });
document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === cv; if (on && S.panel) { S.wasLock = true; document.exitPointerLock(); return; } if (on) S.noLock = false; document.body.classList.toggle('lock', on); if (!on && S.phase === 'play' && !S.panel) openPause(); });
addEventListener('blur', () => { keys.clear(); if (S.phase === 'play' && !S.panel && !touch && !window.__stop) openPause(); });
addEventListener('keydown', e => {
  if (S.rebind) { e.preventDefault(); rebound(e.code); return; } const k = e.code; if (typing()) { if (k === 'Escape') document.activeElement.blur(); return; }
  if (e.ctrlKey && k !== bind('run') || e.metaKey || e.altKey) return;
  if (S.panel) { if (S.panel !== 'end' && S.panel !== 'letter' && S.panel !== 'inq' && (k === 'Escape' || (S.panel === 'map' && k === bind('map')) || (S.panel === 'pause' && k === bind('pause')) || (S.panel === 'pocket' && k === bind('pocket')))) { closePanel(); e.preventDefault(); } if (S.panel === 'talk' && /^Digit[1-9]$/.test(k)) $('opts').children[+k[5] - 1]?.click(); return; }
  if (S.phase !== 'play') return; if (/^(Arrow|Space|Tab|Quote|Slash)/.test(k)) e.preventDefault(); if (e.repeat) { if (!S.cine) keys.add(k); return; } if (S.cine) { if (S.cine.t > .5 && (k === 'Space' || k === bind('use'))) endCine(); return; } keys.add(k); if (document.activeElement !== document.body) document.activeElement?.blur?.();
  if (k === 'Enter' || k === bind('use')) interact(); if (k === bind('alt')) interact2(); if (k === bind('throw')) throwIt(); if (k === bind('drop')) putDown(); if (k === bind('push')) shove(); if (k === bind('handL')) tapNeighbour('L'); if (k === bind('handR')) tapNeighbour('R'); if (k === bind('jump')) jump(); if (k === bind('map')) openMap(); if (k === bind('dance')) naach(); if (k === bind('pocket')) pocketKey(); if (k === bind('tasks')) $('tasks').open = !$('tasks').open; if (k === 'Escape' || k === bind('pause')) openPause();
});
addEventListener('keyup', e => keys.delete(e.code));
function jump() { if (S.panel || S.phase !== 'play') return; if (S.fight) { dodge(); return; } if (P.mode === 'sit') standUp(); else if (P.mode === 'walk' && P.ground && !P.jumpAt) { P.jumpAt = S.time + .07; } }

/* ---------- moving ---------- */
function updatePlayer(dt) {
  const p = P; p.flinch = damp(p.flinch, 0, 6, dt); p.squash = damp(p.squash || 0, 0, 12, dt); p.push = damp(p.push || 0, 0, 7, dt); p.crouch = damp(p.crouch || 0, p.jumpAt ? 1 : 0, 26, dt); cam.idle += dt;
  if (p.throwAt) { p.actT = clamp(1 - (p.throwAt - S.time) / .16, 0, 1); if (S.time >= p.throwAt) { p.throwing(); p.throwAt = 0; p.actEnd = S.time + .18; } } else if (p.actEnd && S.time > p.actEnd) { p.act = null; p.actEnd = 0; }
  if (p.reach) { const r = p.reach; r.t += dt; const q = r.t / r.dur, k = Math.sin(clamp(q, 0, 1) * Math.PI); for (const s of r.side === 'B' ? ['L', 'R'] : [r.side]) { const o = r.side === 'B' ? (s === 'L' ? .14 : -.14) : 0; p.hand[s].p = [r.p[0] + Math.cos(p.yaw) * o, r.p[1], r.p[2] - Math.sin(p.yaw) * o]; p.hand[s].k = clamp(k * 1.5, 0, 1); } p.slide = r.slide * .2 * smooth(k * 1.2); p.roll = r.slide * .24 * smooth(k * 1.2); if (q >= .5 && !r.fired) { r.fired = true; r.cb(); } if (q >= 1 && p.reach === r) { p.hand.L.k = p.hand.R.k = 0; p.slide = p.roll = 0; p.reach = null; } }
  if (keys.has('ArrowLeft')) lookBy(-260 * dt, 0, .009); if (keys.has('ArrowRight')) lookBy(260 * dt, 0, .009); if (keys.has('ArrowUp')) lookBy(0, -160 * dt, .009); if (keys.has('ArrowDown')) lookBy(0, 160 * dt, .009);
  if (S.noLock && S.mouse && !touch && !ptr.size) { const e = S.mouse[0] / innerWidth; if (e < .05) lookBy(-230 * dt, 0, .009); else if (e > .95) lookBy(230 * dt, 0, .009); }
  if (p.mode === 'hop') return hop(dt); if (p.mode === 'fly') return flying(dt);
  if (p.mode === 'sit') {
    cam.fp = 1; p.speed = 0; p.x = p.seat.x; p.z = p.seat.z; const o = clamp(angDiff(p.seat.yaw, cam.yaw), -2.3, 2.3); cam.yaw = p.seat.yaw + o; p.yaw = p.seat.yaw + (S.panel ? 0 : clamp(o * .3, -.4, .4)); if (!S.panel && held('back')) standUp(); return;
  }
  cam.fp = damp(cam.fp, 0, 9, dt); let mx = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), my = (held('fwd') ? 1 : 0) - (held('back') ? 1 : 0), run = held('run');
  if (stick.id !== null) { mx = stick.x; my = stick.y; run = Math.hypot(mx, my) > 1.05; } if (S.panel || S.cine || S.phase !== 'play') mx = my = 0; let l = Math.hypot(mx, my); if (l < .12) l = 0;
  const boost = (S.time < (p.boost || 0) ? 1.18 : 1) * (S.fight ? .55 : 1), want = l ? Math.min(1, l) * (run ? 5.3 : 2.15) * boost : 0; p.running = run && l; let turn = 0;
  if (l) {
    const a = cam.yaw - Math.atan2(mx, my), off = angDiff(p.yaw, a), rate = (p.ground ? 11 : 4) * lerp(1.1, .75, clamp(p.speed / 5, 0, 1)); turn = off * (1 - Math.exp(-rate * dt)); p.yaw += turn;
    /* sharp turns cost speed, so the body carves instead of snapping */
    const v = want * clamp(1.25 - Math.abs(off) * .42, .3, 1), k = p.ground ? (v > p.speed ? 6.5 : 9) : 2; p.vx = damp(p.vx, Math.sin(p.yaw) * v, k, dt); p.vz = damp(p.vz, Math.cos(p.yaw) * v, k, dt);
    if (O.follow && cam.idle > 1 && my > -.4) { const d = angDiff(cam.yaw, p.yaw); cam.yaw += d * (1 - Math.exp(-(.35 + .12 * p.speed) * dt)); }
  } else { const k = p.ground ? 10 : 1; p.vx = damp(p.vx, 0, k, dt); p.vz = damp(p.vz, 0, k, dt); }
  const before = p.speed; p.speed = Math.hypot(p.vx, p.vz); if (p.speed < .04) p.speed = 0; p.bank = damp(p.bank || 0, clamp(turn / dt * .035 * p.speed * .5, -.2, .2), 9, dt); p.push = clamp(p.push + clamp((p.speed - before) / dt * .0016, -.02, .012), -.14, .3);
  p.kx = damp(p.kx, 0, 5, dt); p.kz = damp(p.kz, 0, 5, dt); const ox = p.x, oz = p.z; p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt;
  for (const n of npcs) if (n.sit < .5 && !n.ko && Math.abs(p.x - n.x) < .5) { const dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz); if (d < .48 && d > .001) { p.x = n.x + dx / d * .48; p.z = n.z + dz / d * .48; if (p.speed > 3.6 && !(n.bump > S.time)) { n.bump = S.time + 3; n.flinch = 1; n.kx = p.vx * .7; n.kz = p.vz * .7; n.pause = S.time + .5; Snd.hit(); say(n, n.rel === 'team' ? SAY.bump : TALK.floor.offended); mischief(n, 'bump'); p.vx *= .3; p.vz *= .3; } } }
  if (p.jumpAt && S.time >= p.jumpAt) { p.jumpAt = 0; if (p.ground) { p.vy = 4.7; p.ground = false; p.y += .01; Snd.play?.('jump', null); } }
  p.vy -= 13 * dt; p.y += p.vy * dt; const top = moveCircle(p, .27); if (p.y <= top) { if (p.vy < -3) { p.squash = .12; p.crouch = .8; Snd.play?.('land', null); } p.y = p.y < top - .02 && p.ground ? damp(p.y, top, 18, dt) : top; p.vy = 0; p.ground = true; } else if (p.y > top + .05) p.ground = false; else if (p.ground) p.y = top;
  p.air = damp(p.air || 0, p.ground ? 0 : 1, p.ground ? 16 : 10, dt); if (S.dance > S.time && p.speed > .5) { S.dance = 0; p.act = null; }
  const moved = Math.hypot(p.x - ox, p.z - oz), half = Math.floor(p.u * 2); if (p.speed < .05 && moved < .001) p.u = damp(p.u, Math.round(p.u * 2) / 2, 6, dt); else p.u += Math.min(moved, p.speed * dt * 1.1 + .001) / strideLen(p.speed); if (p.ground && p.speed > .4 && Math.floor(p.u * 2) !== half) Snd.step?.(surfaceOf(p), p.speed, null, 1);
  if (p.y > .6 && p.ground && W.boxes.some(b => b.desk && Math.abs(b.y1 - p.y) < .05 && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) && !(S.deskCool > S.time)) { S.deskCool = S.time + 14; const n = npcs.filter(n => n.sit > .9 && dist(n, p) < 5).sort((a, b) => dist(a, p) - dist(b, p))[0]; if (n) { say(n, n.rel !== 'team' ? TALK.floor.offended : ['Joote! Meri desk pe JOOTE!', 'Neeche utar be, {bandar|hero}!', 'Yeh desk hai, playground nahi!']); mischief(n, 'desk'); emit('desk'); toast('Desk parkour. +1', 2); } }
}
function hop(dt) {
  const p = P, h = p.hop, s = h.seat; h.t += dt / h.dur; const u = clamp(h.t, 0, 1);
  if (!h.out) {
    const q = clamp((u - .12) / .68, 0, 1), a = smooth(q); p.x = lerp(h.from[0], s.x, a); p.z = lerp(h.from[2], s.z, a); p.y = lerp(h.from[1], 0, a) + Math.sin(q * Math.PI) * .68; p.crouch = u < .14 ? u * 7 : damp(p.crouch, 0, 20, dt); p.air = Math.sin(q * Math.PI);
    p.yaw = h.from[3] + angDiff(h.from[3], s.yaw) * smooth(u / .6); p.sit = smooth((u - .4) / .38); if (u > .78 && !h.land) { h.land = true; s.bounce = 1; s.spin = 1; p.squash = .16; Snd.play?.('sit', null); }
    cam.yaw += angDiff(cam.yaw, s.yaw) * (1 - Math.exp(-7 * dt)); cam.pitch = damp(cam.pitch, -.3, 9, dt); cam.fp = smooth((u - .5) / .5);
    if (u >= 1) { p.mode = 'sit'; p.air = 0; p.y = 0; p.act = null; emit(s === mySeat ? 'sit' : 'chair'); if (s.fart) popFart(s, P); else if (s.loose) chairBreaks(s, P); else if (s === mySeat) { if (chats[neha.name].unread) toast('New message on your PC.', 4); } else if (s === boss.seat) { toast('Rao sir ki kursi. Power feel ho rahi hai?', 4); king('boss'); } else if (s.tag === 'cctv') { king('cctv'); toast('Security ki chair. Sab dikhta hai yahan se.', 4); } else if (s.tag === 'reception') { king('reception'); toast('Reception mode: smile please.', 3); } else if (s.guest) toast('Rao sir ke saamne wali chair. Yahan se log rote hue jaate hain.', 4); else if (s.nodesk) toast('Training room. Neend aa rahi hai?', 3); else if (s.npc) toast(s.npc.pc?.open ? s.npc.name + ' left the PC unlocked. Mauka hai!' : s.npc.name + ' ki chair. PC is locked.', 4); }
  } else {
    const a = smooth(u), t = s.stand; p.x = lerp(s.x, t[0], a); p.z = lerp(s.z, t[2], a); p.y = Math.sin(u * Math.PI) * .3; p.sit = 1 - smooth(u * 1.6); cam.fp = 1 - smooth(u * 1.3); cam.pitch = damp(cam.pitch, -.12, 5, dt); if (u >= 1) { p.mode = 'walk'; p.seat = null; p.y = 0; p.ground = true; }
  }
}
function flying(dt) {
  const p = P, f = p.fly; f.t += dt; cam.fp = damp(cam.fp, 0, 12, dt); cam.pitch = damp(cam.pitch, -.32, 4, dt); p.sit = damp(p.sit, 0, 10, dt); p.speed = 0; p.air = damp(p.air || 0, f.down ? 0 : .8, 8, dt);
  if (!f.down) { p.vy -= 12 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; const top = moveCircle(p, .27); p.tumble = damp(p.tumble || 0, -1.55, 5, dt); p.drop = damp(p.drop || 0, .3, 4, dt); if (p.y <= top) { p.y = top; f.down = f.t; S.shake = 1; Snd.play?.('thud', null); } }
  else { const q = f.t - f.down; p.vx = damp(p.vx, 0, 6, dt); p.vz = damp(p.vz, 0, 6, dt); p.x += p.vx * dt; p.z += p.vz * dt; moveCircle(p, .27); if (q < .75) { p.tumble = damp(p.tumble, -1.56, 14, dt); p.drop = damp(p.drop, .6, 16, dt); } else { p.act = null; p.crouch = 1; p.tumble = damp(p.tumble, 0, 8, dt); p.drop = damp(p.drop, 0, 8, dt); } if (q > 1.4) { p.tumble = p.drop = p.air = 0; p.sit = 0; p.vy = 0; p.ground = true; p.mode = 'walk'; } }
}
function updateNpc(n, dt) {
  if (n.ko) return koStep(n, dt);
  n.flinch = damp(n.flinch, 0, 5, dt); const c = n.q[0], s = n.seat; if (n.act === 'throw') n.actT = clamp(n.actT + dt * 5, 0, 1); if (n.cream && S.time > n.cream) n.cream = 0;
  const sh = S.time - (n.shoveT ?? -9); if (sh < .5) { const k = Math.sin(sh / .5 * Math.PI); for (const h of ['L', 'R']) { const o = h === 'L' ? .15 : -.15; n.hand[h].p = [n.x + Math.sin(n.yaw) * .75 + Math.cos(n.yaw) * o, 1.12, n.z + Math.cos(n.yaw) * .75 - Math.sin(n.yaw) * o]; n.hand[h].k = clamp(k * 1.6, 0, 1); } n.push = k * .25; } else if (n.hand.L.k) n.hand.L.k = n.hand.R.k = n.push = 0;
  if (n.actEnd && S.time > n.actEnd && (!c || c.t !== 'wait')) { n.actEnd = 0; n.act = null; } const face = (y, k = 8) => n.yaw += angDiff(n.yaw, y) * (1 - Math.exp(-k * dt));
  if (Math.abs(n.kx) + Math.abs(n.kz) > .05 && n.sit < .5) { n.x += n.kx * dt; n.z += n.kz * dt; n.kx = damp(n.kx, 0, 6, dt); n.kz = damp(n.kz, 0, 6, dt); moveCircle(n, .24); if (c?.path) c.path = null; } if (n.pause > S.time) { n.speed = damp(n.speed, 0, 10, dt); return lookAround(n, dt); }
  if (!c) {
    n.speed = damp(n.speed, 0, 9, dt);
    if (n.stands) { if (Math.hypot(n.x - n.home[0], n.z - n.home[1]) > .5) n.q.push({ t: 'goto', x: n.home[0], z: n.home[1] }); else face(n === talk ? toward(n, P) : n.home[2]); n.act = n === talk ? 'talk' : n.idle || (n.actEnd ? n.act : null); }
    else if (n.sit < 1) { n.q.push({ t: 'sit' }); }
    else { if (!n.act || S.time > (n.ambient || 0)) { n.ambient = S.time + rand(5, 16); if (!n.actEnd) n.act = n.rel === 'pappu' ? 'sleep' : n.seat.nodesk ? pick(['think', null, 'relax', 'sleep']) : n.quirk?.id === 'sleepy' && Math.random() < .6 ? 'sleep' : n.munch && Math.random() < .35 ? 'eat' : pick(n.headset ? ['type', 'type', 'type', 'mouse', 'mouse', 'call', 'call', 'think', 'scratch', 'write', 'stretch', 'relax'] : ['type', 'mouse', 'write', 'think', 'mouse']); if (Math.random() < .3 && dist(n, P) < 5 && !n.bub && n.sit === 1) { if (n.act === 'eat') n.munching = S.time + 14; if (n.act === 'call') say(n, Math.random() < .5 ? SAY.call : TALK.calls, 2.6); else if (n.quirk && Math.random() < .3) say(n, n.quirk.small, 3); } } if (n === talk) { n.act = 'talk'; n.actEnd = 0; face(toward(n, P), 6); } else face(s.yaw); }
  } else if (c.t === 'goto') {
    if (n.sit > 0) { if (n.sit === 1) leaving(n); if (n.act !== 'dance') n.act = null; n.sit = Math.max(0, n.sit - dt / .5); const a = smooth(1 - n.sit); n.x = lerp(s.x, s.stand[0], a); n.z = lerp(s.z, s.stand[2], a); face(s.yaw); }
    else {
      c.life = (c.life || 0) + dt; if (c.chase && (!c.path || S.time > c.re)) { c.x = P.x; c.z = P.z; c.path = null; c.re = S.time + 1.1; } if (!c.path) { c.path = findPath(n.x, n.z, c.x, c.z, c.chase); c.k = 0; }
      if (c.act) n.act = c.act; const goal = c.path[c.k], d = goal ? Math.hypot(goal[0] - n.x, goal[1] - n.z) : 0, near = c.chase && dist(n, P) < c.near;
      if (!goal || near || c.life > (c.max || 95)) n.q.shift(); else if (d < .14 || (d < .4 && c.k < c.path.length - 1)) c.k++; else {
        const want = (c.run ? 3.7 : c.brisk ? 2.6 : c.slow || 1.55) * (n.pace || 1) * (n.outfit === 'saree' ? .85 : 1), y = Math.atan2(goal[0] - n.x, goal[1] - n.z), off = angDiff(n.yaw, y), last = c.k === c.path.length - 1; face(y, 7); n.bank = damp(n.bank || 0, clamp(off * .12, -.1, .1), 6, dt); n.speed = damp(n.speed, want * clamp(1.35 - Math.abs(off), .15, 1) * (last ? clamp(d / .5, .35, 1) : 1), 5, dt);
        const st = Math.min(d, n.speed * dt); n.x += Math.sin(y) * st; n.z += Math.cos(y) * st; const hf = Math.floor(n.u * 2); n.u += st / strideLen(n.speed) * (n.outfit === 'saree' ? 1.5 : 1); if (Math.floor(n.u * 2) !== hf && dist(n, P) < 11) Snd.step?.(surfaceOf(n), n.speed, [n.x, .05, n.z], .8);
      }
    }
  } else if (c.t === 'wait') { n.speed = damp(n.speed, 0, 9, dt); c.left = (c.left ?? c.s) - dt; if (c.act) n.act = c.act; if (n.sit < .5 || c.face) if (c.face != null) face(typeof c.face === 'function' ? c.face() : c.face); if (c.left <= 0 || c.until?.()) { n.q.shift(); if (n.act === c.act) n.act = null; } }
  else if (c.t === 'do') { n.q.shift(); c.f(); }
  else if (c.t === 'sit') {
    if (n.stands) { n.q.shift(); return; } if (n.sit >= 1) { n.q.shift(); n.act = 'type'; returned(n); return; }
    if (n.sit === 0 && !(P.seat === s && c.T) && Math.hypot(n.x - s.stand[0], n.z - s.stand[2]) > .3) { n.q.unshift({ t: 'goto', x: s.stand[0], z: s.stand[2], slow: 1.8 }); return; }
    if (P.seat === s && n.sit === 0) { chairFight(n, c, dt); return lookAround(n, dt); } if (n.sit === 0) { brace(n, s); if (n.hold > S.time) { n.speed = 0; face(s.yaw); return lookAround(n, dt); } }
    if (c.stage) { c.stage = 0; if (P.mode !== 'fly') say(n, SAY.chairOk); } n.speed = damp(n.speed, 0, 9, dt); n.sit = Math.min(1, n.sit + dt / .55); const a = smooth(n.sit); n.x = lerp(s.stand[0], s.x, a); n.z = lerp(s.stand[2], s.z, a); face(s.yaw, 10); if (n.sit >= 1) { s.bounce = .6; n.braced = false; if (s.fart) popFart(s, n); else if (s.loose) { chairBreaks(s, n); return; } }
  }
  lookAround(n, dt);
}
/* eyes follow you when you are close or in trouble */
function lookAround(n, dt) {
  if (n.eyeUntil > S.time && n.eyeOn) { const rl = clamp(angDiff(n.yaw, toward(n, n.eyeOn)), -1.3, 1.3); n.look.yaw = damp(n.look.yaw, rl, 8, dt); n.look.pitch = damp(n.look.pitch, .05, 7, dt); return; } const d = dist(n, P); if (d > 16) { n.look.yaw = damp(n.look.yaw, 0, 3, dt); return; } const rel = angDiff(n.yaw, toward(n, P)), watch = S.time < (n.lookUntil || 0) || (d < 2.1 && P.speed > .1 && n.act !== 'type');
  const ty = watch && Math.abs(rel) < 1.9 ? clamp(rel, -1.25, 1.25) : n.act === 'type' ? 0 : Math.sin((S.time + n.seed) * .5) * .35, tp = watch ? (P.sit > .5 ? 0 : n.sit * -.18) : n.act === 'type' ? .3 : n.act === 'relax' ? -.25 : .04;
  n.look.yaw = damp(n.look.yaw, ty, 7, dt); n.look.pitch = damp(n.look.pitch, tp, 7, dt); if (n.q[0]?.t !== 'goto') n.bank = damp(n.bank || 0, 0, 6, dt);
}
function hitBy(it, n) {
  const f = it.fly; f.live = false; const cake = it.type === 'cake'; f.v = [f.v[0] * -.25, 1.2, f.v[2] * -.25]; Snd.play?.(cake ? 'splat' : 'paperhit', n.chest); n.flinch = 1; if (cake && n !== P) { n.cream = S.time + 45; items.splice(items.indexOf(it), 1); }
  if (n === P) { S.them++; hud(); S.shake = .5; toast(f.by.name + ' ne badla le liya.', 3); return; } say(n, cake ? SAY.caked : n.rel === 'team' || (f.by !== P && n.rel !== 'tl') ? SAY.hit : own(n, 'whack', TALK.floor.offended), 2.8, cake); n.lookUntil = S.time + 4;
  if (cake && f.by === P) { setMood(n, 'shock', 1.6); later(1.6, () => setMood(n, 'rage', 4)); laughAround(n, 6, 7); cine({ a: n, b: n, text: 'SPLAT!', dur: 2.6, force: true, slow: .3 }); if (S.cine && S.cine.b === n) S.cine.e2 = [n.x + Math.sin(n.yaw + .4) * 1.55, (n.eye ? n.eye[1] : 1.45) + .03, n.z + Math.cos(n.yaw + .4) * 1.55]; } if (f.by !== P) { if (Math.random() < .55 && n.sit > .9 && f.by.sit > .9) later(rand(1, 2.4), () => { if (n.sit > .9 && f.by.sit > .9 && !n.q.length) { n.act = 'throw'; n.actT = 0; n.actEnd = S.time + .6; launch(vAdd(n.top, [0, .1, 0]), vAdd(f.by.chest, [0, .22, 0]), n); } }); return; }
  if (n.id === 'trilok' && it.type === 'ball') { fetchBall(it); return; }
  if (n.sit > .9 && !n.q.length) { n.act = 'angry'; n.actEnd = S.time + 1.2; } if (cake) emit('cake'); S.balls = (S.balls || 0) + 1; mischief(n, cake ? 'cake' : 'hit', cake ? 3 : 1);
}
function updateItems(dt) {
  for (const it of [...items]) {
    if (it.gone) continue; if (it.by) { const h = it.by.handPos; if (h) { it.x = h[0]; it.y = it.type === 'mop' ? .02 : h[1] - .04; it.z = h[2]; it.yaw = it.by.yaw; } continue; } const f = it.fly; if (!f) continue;
    f.t += dt; f.v[1] -= 9.8 * dt; const py = it.y; it.x += f.v[0] * dt; it.y += f.v[1] * dt; it.z += f.v[2] * dt; it.spin = (it.spin || 0) + dt * 9;
    if (f.live) for (const n of [...npcs, P]) if (n !== f.by && n.chest && !n.ko && Math.abs(n.x - it.x) < .8 && Math.abs(n.z - it.z) < .8 && Math.hypot(n.chest[0] - it.x, (n.chest[1] + .18 - it.y) * .7, n.chest[2] - it.z) < .36) { hitBy(it, n); break; }
    for (const b of W.boxes) if (b.y1 > 1.8 && !b.off && it.x > b.x0 - .03 && it.x < b.x1 + .03 && it.z > b.z0 - .03 && it.z < b.z1 + .03 && it.y < b.y1) { it.x -= f.v[0] * dt * 1.5; it.z -= f.v[2] * dt * 1.5; f.v[0] *= -.35; f.v[2] *= -.35; f.live = false; break; } it.x = clamp(it.x, -17.8, 17.8); it.z = clamp(it.z, .2, 51.8);
    const top = surfaceUnder(it.x, Math.max(py, it.y), it.z), r = it.type === 'ball' ? .035 : 0; if (it.y < top + r) { it.y = top + r; if (Math.abs(f.v[1]) < .9 || f.t > 6) { it.fly = null; it.spin = 0; } else { f.v[1] *= -.35; f.v[0] *= .55; f.v[2] *= .55; f.live = false; Snd.play?.('paperhit', [it.x, it.y, it.z], { gain: .3 }); } }
  }
}

/* ---------- camera ---------- */
/* how far below the speaker to aim, so that the face sits in the space above the talk panel */
const faceUp = () => Math.atan((1 - $('talk').offsetTop * 1.1 / innerHeight) * Math.tan(cam.fov / 2));
function updateCamera(dt) {
  const port = innerHeight > innerWidth, wide = innerWidth > innerHeight * 1.2; let eye, dir;
  if (S.phase === 'title' && S.panel !== 'me' && show.eye) { eye = show.eye; dir = show.dirv; cam.fov = show.fov; } else if (S.phase === 'title') { const a = Math.sin(S.time * .25) * .05; eye = pt(-1.9, 10.2, 1.45); dir = vNorm(port ? [-1, -.26, a] : [-1, -.02, .1 + a]); cam.fov = port ? 1.15 : .92; }
  else {
    if (cam.want) { if (S.time > cam.want.until) cam.want = null; else { cam.yaw += angDiff(cam.yaw, cam.want.yaw) * (1 - Math.exp(-9 * dt)); cam.pitch = damp(cam.pitch, cam.want.pitch, 9, dt); } }
    if ((S.panel === 'lap' || S.panel === 'pc') && P.mode === 'sit') { cam.yaw += angDiff(cam.yaw, P.seat.yaw) * (1 - Math.exp(-6 * dt)); cam.pitch = damp(cam.pitch, -.42, 6, dt); }
    const chat = S.panel === 'talk' && talk; if (chat) { const v = vSub(talk.eye, P.sit > .5 ? P.eye : [P.x, 1.5, P.z]); if (P.sit > .5) { cam.yaw += angDiff(cam.yaw, Math.atan2(v[0], v[2]) - (wide ? .38 : 0)) * (1 - Math.exp(-5 * dt)); cam.pitch = damp(cam.pitch, wide ? -.1 : Math.atan2(v[1], Math.hypot(v[0], v[2])) - faceUp(), 5, dt); } else P.yaw += angDiff(P.yaw, Math.atan2(v[0], v[2])) * (1 - Math.exp(-9 * dt)); }
    dir = camDir(); cam.py = damp(cam.py ?? P.y, P.y, 11, dt); const far0 = Math.hypot((cam.px ?? P.x) - P.x, (cam.pz ?? P.z) - P.z) > 3; cam.px = far0 ? P.x : damp(cam.px ?? P.x, P.x, 16, dt); cam.pz = far0 ? P.z : damp(cam.pz ?? P.z, P.z, 16, dt);
    const rt = [-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)], piv = vAdd([cam.px, cam.py + lerp(1.52, 1.2, P.sit) - (P.drop || 0), cam.pz], rt, port ? .22 : .42);
    const far = (port ? 3.3 : 2.9) + (P.running ? .4 : 0); const hard = W.boxes.filter(b => (b.door ? b.door.open < .5 : (b.cam || b.desk) && !b.off) && b.x1 > piv[0] - 3.9 && b.x0 < piv[0] + 3.9 && b.z1 > piv[2] - 3.9 && b.z0 < piv[2] + 3.9); let free = far; for (let d = .2; d <= far; d += .1) { const q = vAdd(piv, dir, -d); if (q[1] < .14 || q[1] > CEIL - .22 || (P.x > 8.6 && q[0] < 8.6 && q[0] > 6 && Math.abs(q[2] - 30.5) < 1) || hard.some(b => q[0] > b.x0 - .14 && q[0] < b.x1 + .14 && q[2] > b.z0 - .14 && q[2] < b.z1 + .14 && q[1] < b.y1 + .1 && q[1] > b.y0 - .1)) { free = Math.max(.25, d - .1); break; } }
    cam.dist = free < cam.dist ? damp(cam.dist, free, 22, dt) : damp(cam.dist, free, 4, dt); const tp = vAdd(piv, dir, -cam.dist); eye = cam.fp > .001 && P.eye ? vLerp(tp, P.eye, cam.fp) : tp;
    /* conversations while standing: a closer shot beside the two of you */
    S.tk = damp(S.tk || 0, chat && P.sit < .5 ? 1 : 0, 6, dt); if (chat && P.sit < .5) { const a = toward(talk, P) + .62, e = [talk.x + Math.sin(a) * 1.75, talk.eye[1] + .22, talk.z + Math.cos(a) * 1.75], v = vSub(talk.eye, e), y = Math.atan2(v[0], v[2]) - (wide ? .36 : 0), p = wide ? -.2 : Math.atan2(-.22, 1.75) - faceUp(); S.tv = { e, d: [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)] }; }
    if (S.tk > .01 && S.tv) { const k = smooth(S.tk); eye = vLerp(eye, S.tv.e, k); dir = vNorm(vLerp(dir, S.tv.d, k)); }
    if (S.phase === 'intro') { const k = smooth((S.t - 2.1) / 1.5), e0 = [14, 1.55, 32]; eye = vLerp(e0, eye, k); dir = vNorm(vLerp(vNorm(vSub([P.x, 1.25, P.z], e0)), dir, k)); if (k > .02 && k < .98) { const m = Math.sin(k * Math.PI); eye = vAdd(eye, [0, .25, 2.1], m); dir = vNorm(vSub([P.x + k * 2, 1.3, P.z], eye)); } }
    cam.fov = damp(cam.fov, (port ? 1.22 : 1.05) + (P.speed > 3.5 && !calm ? .12 : 0) + cam.fp * .1, 5, dt); if (S.shake > .01) { S.shake = damp(S.shake, 0, 5, dt); if (O.shake) eye = vAdd(eye, [Math.sin(S.time * 70), Math.sin(S.time * 83), 0], S.shake * .06); }
  }
  const cv2 = S.phase === 'play' ? cineCamera(S.realDt || dt) : null; if (cv2) { eye = cv2.eye; dir = cv2.dir; cam.fov = port ? 2 * Math.atan(Math.tan(cv2.fov / 2) * 1.55) : cv2.fov; } if (S.film) { const f = S.film(); if (f) { eye = f.eye; dir = f.dir; cam.fov = f.fov; } }
  cam.eye = eye; cam.dir = dir;
}

/* ---------- drawing ---------- */
/* nobody stands between the lens and the person it is filming */
function inWay(n, cd) { const t = S.cine.tgt; if (!t) return false; const dx = t[0] - cam.eye[0], dz = t[2] - cam.eye[2], l = Math.hypot(dx, dz) || 1; if (cd > l - .3) return false; return Math.abs((n.x - cam.eye[0]) * dz - (n.z - cam.eye[2]) * dx) / l < .5; }
function drawScene() { S.frames2 = (S.frames2 || 0) + 1;
  R.view(cam.eye, cam.dir, cam.fov); const vis = c => R.shows(c.x, c.z, 2.2, 1.35) || dist(c, P) < 2.5, near = 5 * R.lod, mid = 10 * R.lod;
  const south = cam.eye[2] < 22 && !W.doors.some(d => d.z === 25 && d.open > .02), north = cam.eye[2] > 27.5 && !W.doors.some(d => d.z === 25 && d.open > .02); R.hide = south ? 2 : north ? 1 : 0; const hid = z => R.hide === 2 ? z > 25 : R.hide === 1 ? z < 25 : false;
  for (const n of npcs) { const cd = Math.hypot(n.x - cam.eye[0], n.z - cam.eye[2]); if (!n.eye || (!hid(n.z) && vis(n) && cd < 38 && (cd > (S.cine ? (inWay(n, cd) ? 99 : 1.3) : S.clear || (S.phase === 'title' ? 1.9 : .95)) || n === talk || (S.cine && (n === S.cine.a || n === S.cine.b)) || S.star === n || n.star))) { const cine = n.star || S.star === n || (S.cine && (n === S.cine.a || n === S.cine.b)), tier = cine ? 0 : (cd > near) + (cd > mid), calm2 = !cine && cd > 5.5 && n.sit === 1 && !n.q.length && !n.ko, wait = calm2 ? cd > 14 ? 8 : 4 : !cine && cd > 14 && !n.ko ? 2 : 1, t = n.tape || (n.tape = { n: 0, mesh: [], buf: new Float32Array(800) }); n.shown = 1; R.cast = R.inSun(n.x, n.z); if (wait > 1 && t.n && t.far === tier && (S.frames2 + n.i) % wait) R.replay(t); else { t.n = 0; t.far = tier; R.tape = wait > 1 ? t : null; drawChar(n, S.time, tier > 0, tier < 2); R.tape = null; } R.cast = true; } else if (n.shown || !n.eye || n.eye[0] !== n.x || n.eye[2] !== n.z) { n.shown = 0; n.chest = [n.x, 1, n.z]; n.eye = [n.x, 1.35, n.z]; n.top = [n.x, 1.8, n.z]; n.handPos = [n.x, .9, n.z]; } }
  P.hideHead = cam.fp > .55 && !S.cine && !S.film; P.carry = P.held; const fpHold = P.held && cam.fp > .5;
  if (fpHold) { const d = camDir(), rt = [-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)]; if (!P.reach && P.act !== 'throw') { P.hand.R.p = vAdd(vAdd(vAdd(P.eye || cam.eye, d, .5), rt, .2), [0, -.2, 0]); P.hand.R.k = 1; P.carrying = true; } } else if (P.carrying && !P.reach) { P.hand.R.k = 0; P.carrying = false; }
  if (P.throwAt) P.hand.R.k = 0; if (S.phase !== 'title' || S.panel === 'me') drawChar(P, S.time, false); else drawCast();
  for (const s of W.seats) { if (hid(s.z)) continue; const sd = Math.hypot(s.x - cam.eye[0], s.z - cam.eye[2]); if (sd > 2 && !R.shows(s.x, s.z, 1.1, .75)) continue; s.bounce = Math.max(0, (s.bounce || 0) - .02); s.spin = Math.max(0, (s.spin || 0) - .015); const sat = P.seat === s && P.mode === 'sit', ang = s.yaw + Math.sin(s.spin * 14) * .2 * s.spin + (sat ? angDiff(s.yaw, P.yaw) : s.npc && s.npc.sit > .95 ? angDiff(s.yaw, s.npc.yaw) : 0), still = !s.bounce && P.seat !== s && !s.loose && !(s.broken > S.time), c = still && s.mAt === ang ? s.m : mMul(mTrans(...seatPt(s, P.seat === s ? P.slide : 0, 0, 0)), mRotY(ang), mScale(1, 1 - Math.sin(s.bounce * 12) * .09 * s.bounce, 1)); if (!still) s.mAt = null; else if (s.mAt !== ang) { (s.m = s.m || new Float32Array(16)).set(c); s.mAt = ang; } R.cast = R.inSun(s.x, s.z); if (s.broken > S.time) c.set(mMul(c, mTrans(0, .12, -.1), mRotX(-1.1), mRotZ(.35))); else if (s.loose) c.set(mMul(c, mRotZ(.05))); R.put(sd > 4.2 * R.lod ? MESH.chairL : MESH.chair, c, s === mySeat ? COL.red : s.npc?.rel === 'tl' ? '#1c1c1e' : s.col); R.cast = true; if (s.fart && sd < 14) R.put(MESH.fart, mTrans(s.x, .5, s.z)); if (s.npc?.note) R.put(MESH.note, mMul(mTrans(...seatPt(s, -.17, 1.06, .77)), mRotY(s.yaw))); }
  for (const it of items) { if (it.gone || hid(it.z) || Math.hypot(it.x - cam.eye[0], it.z - cam.eye[2]) > 15 || !R.sees(it.x, it.y, it.z, .7)) continue; let m = mMul(mTrans(it.x, it.y, it.z), mRotY(it.yaw)); if (it.spin) m = mMul(m, mRotX(it.spin)); R.put(MESH[it.type], m, it.tint); }
  const l = smooth(S.lift) * .7; for (const s of [-1, 1]) if (R.hide !== 2) R.put(MESH.door, mMul(mTrans(8.36, 0, 30.5 + s * (.36 + l)), mRotY(Math.PI / 2), mScale(.72, 1, 1)), '#b6bdc1');
  for (const d of W.doors) { if (hid(d.z) && d.z !== 25) continue; const k = d.w > 1.2 ? 2 : 1, w = d.w / k; for (let i = 0; i < k; i++) { const e = i ? 1 : -1, a = smooth(d.open) * 1.45 * -e; R.put(MESH[d.type === 'g' ? 'gdoor' : 'wdoor'], mMul(mTrans(d.x, 0, d.z), mRotY(d.axis === 'h' ? 0 : Math.PI / 2), mTrans(e * d.w / 2, 0, 0), mRotY(a), mTrans(-e * w / 2, 0, 0), mScale(w, 1, 1)), d.type === 'g' ? '#a9b0b4' : d.lock ? '#7d2f35' : '#a98a66'); } }
  if (!W.secret.off && R.hide !== 2) R.put(MESH.door, mMul(mTrans(3.55, 0, 28.6), mScale(1.1, .97, 1.4)), '#e2dccb'); extraDraw(hid);
  const t = S.phase === 'play' && current(); if (t && P.mode !== 'sit') { const p = t.where(); if (p) R.put(MESH.gem, mMul(mTrans(p[0], p[1] + .28 + Math.sin(S.time * 3) * .05, p[2]), mRotY(S.time * 2)), COL.red, .75); }
}
