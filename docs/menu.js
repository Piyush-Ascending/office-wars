'use strict';
/* Office Wars menus: title, character, options, key mapping, pause, saving, shift start and end, and the main loop. */
const store = { get(k) { try { return JSON.parse(localStorage.getItem('officewars.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('officewars.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
Object.assign(O, store.get('opts') || {}); Object.assign(ME, store.get('me') || {}); O.binds = O.binds || {};

/* ---------- saving ---------- */
/* small things that belong to the same day: spoken warnings, scoldings, friends made and what you already used up */
const KEEP = ['verbal', 'tl', 'friends', 'didi', 'chais', 'bags', 'best', 'gift', 'sugg', 'pardon', 'seenA', 'ghostGone', 'food2', 'distract'], people = k => Object.fromEntries(npcs.filter(n => n[k] >= 1).map(n => [n.name, n[k]]));
function save() { if (S.phase !== 'play') return false; return store.set('save', { v: 3, seed: S.seed, wl: S.wl, phone: S.phone, bag: S.bag, card: !!S.card, clean: S.clean || 0, gotTrophy: !!S.gotTrophy, reels: S.reels || 0, day: S.day, clock: S.clock, you: S.you, them: S.them, tickets: S.tickets, happy: S.happy, ti: S.ti, wins: S.wins || 0, tasks: tasks.map(t => [t.id, t.n, t.k, t.done]), pos: P.seat ? [P.seat.stand[0], P.seat.stand[2], P.seat.yaw] : [P.x, P.z, P.yaw], more: Object.fromEntries(KEEP.map(k => [k, S[k]])), log: S.log.slice(-30), grudge: people('grudge'), love: people('love') }); }
const nextDay = kind => ({ v: 3, seed: S.seed, wl: kind === 'fired' || kind === 'theft' ? -1 : Math.max(-1, S.wl - 1), phone: 'hand', card: !!S.card, clean: S.clean || 0, gotTrophy: !!S.gotTrophy, reels: 0, day: S.day + 1, clock: 600, you: 0, them: 0, tickets: 0, happy: 0, ti: S.ti, wins: S.wins || 0 });
function resetFloor() {
  endShow(); S.clear = 0;   document.body.classList.remove('cine');   S.later.length = 0; Object.assign(S, { shake: 0, dark: 0, alarm: 0, alarmCool: 0, paCool: 0, food: 0, fridge: 0, lunch: 0, lamp: 1, deskCool: 0, lock: false, pend: null, back: null, tk: 0, combo: 0, comboT: 0, best: 0, tl: 0, letterCool: 0, cctvOff: 0, searching: 0, flush: 0, mirror: 0, kick: 0, sugg: false, locker: false, bags: 0, chais: 0, didi: 0, friends: 0, pardon: false, ghostGone: false, verbal: 0, food2: 0, gift: false, dancing: false, cineCool: 0, slow: 1, cine: null, seenA: false, dance: 0, net: 0, client: 0, nap: 0, evT: null }); S.pocket = []; S.log = []; resetKaand(); planDay(); nextRoam = S.time + 4; warT = S.time + 12; talk = null;
  for (const n of npcs) { Object.assign(n, { q: [], grudge: 0, plotting: false, pc: null, note: null, carry: null, cream: 0, bub: null, x: n.seat.x, z: n.seat.z, yaw: n.seat.yaw, sit: n.stands ? 0 : 1, act: n.stands ? null : n.rel === 'pappu' ? 'sleep' : pick(['type', 'type', 'call', 'think']), ko: 0, tumble: 0, drop: 0, love: 0, pushes: 0, fear: 0, actEnd: 0, speed: 0, kx: 0, kz: 0, bank: 0, push: 0, pause: 0, nudge: 0, messed: false, goal: null, nextWalk: 0, menu: null, cool: 0, lookUntil: 0, bump: 0, flinch: 0, robbed: false, shoveT: -9 }); n.hand.L.k = n.hand.R.k = 0; }
  Object.assign(P, { y: 0, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, speed: 0, sit: 0, mode: 'walk', seat: null, held: null, reach: null, fly: null, tumble: 0, drop: 0, air: 0, act: null, actEnd: 0, throwAt: 0, jumpAt: 0, crouch: 0, bank: 0, push: 0, slide: 0, roll: 0, boost: 0, nextThrow: 0, nextShove: 0, ground: true, flinch: 0 }); P.hand.L.k = P.hand.R.k = 0; P.look.yaw = P.look.pitch = 0; cam.fp = 0; cam.want = null; cam.px = undefined; stock(); chats = newChats(); who = neha.name; app = 'tickets';
}
/* d: saved data, or null for a new game */
function startShift(d) {
  Snd.start(); S.back = null; if (S.panel) { S.panel = null; delete document.body.dataset.panel; } const d0 = { day: 1, clock: 600, you: 0, them: 0, wl: -1, tickets: 0, happy: 0, ti: 0, wins: 0, phone: 'hand', card: false, clean: 0, gotTrophy: false, reels: 0, seed: 1 + Math.floor(Math.random() * 1e9) }, src = d || d0; for (const k in d0) S[k] = src[k] ?? d0[k];
  /* a new game hires a completely new workforce; a saved game brings the same people back */
  tasks = []; populate(S.seed); Bag.set(d?.tasks ? d.bag || 'rack' : 'on'); Bag.t = undefined; tasks = d?.tasks ? d.tasks.filter(t => DEF[t[0]]).map(t => mk(...t)) : []; S.phase = 'boot'; resetFloor(); if (!d?.tasks) tasks = plan(S.day); chats = newChats(); if (S.phone === 'hid') S.pocket.push(addItem({ type: 'phone', owner: P, gone: true }));
  if (d?.tasks) { for (const n of npcs) { n.grudge = d.grudge?.[n.name] || 0; n.love = d.love?.[n.name] || 0; } for (const k of KEEP) if (d.more?.[k] != null) S[k] = d.more[k]; S.log = d.log || []; } if (!d) S.bigHead = false; if (tasks.some(t => t.id === 'chat' && t.done)) chats[neha.name].unread = false; hud(); if (!d) { Intro.play(); return; } lockMouse();
  if (d?.pos) { P.x = d.pos[0]; P.z = d.pos[1]; moveCircle(P, .3); P.yaw = cam.yaw = d.pos[2]; cam.pitch = -.12; setPhase('play'); S.lift = 0; toast('Wapas aa gaye? ' + DAYS[(S.day - 1) % 6] + ', ' + clockText(S.clock) + '.', 4); }
  else { S.t = 0; P.x = 7.4; P.z = 30.5; P.yaw = cam.yaw = Math.PI / 2; cam.pitch = -.12; S.lift = 0; setPhase('intro'); later(.2, () => Snd.ding()); }
}
const setPhase = p => { S.phase = p; document.body.dataset.phase = p; };
/* the day ends one of nine ways; the newspaper remembers what you did */
function news() { const seen = new Set(), out = []; for (const [k, n] of shuffle(S.log)) { const key = { bump: 'push', poke: 'push', gaali: 'quiet', search: 'steal', away: 'letter', phone: 'letter', snack: 'food' }[k] || k, l = TALK.news[key]; if (!l || seen.has(key) || out.length > 3) continue; seen.add(key); out.push(fmt(pick(l).replace(/%O/g, n || 'ek karmchari'))); } if (!out.length) out.push(fmt(pick(TALK.news.quiet).replace(/%O/g, 'ek karmchari'))); return out; }
function finish(kind) {
  if (S.phase === 'end') return; if (S.fight) endFight(); const n = tasks.filter(t => t.done).length, won = S.you > S.them, e = TALK.endings.find(x => x.id === kind); if (kind === 'clockout' && won) S.wins = (S.wins || 0) + 1; if (kind === 'promoted') S.clean = 0; const d = diary(), fresh = !d.e.includes(kind); if (fresh) { d.e.push(kind); store.set('diary', d); }
  setPhase('end'); S.back = null; S.panel = null; openPanel('end'); store.set('save', nextDay(kind)); $('eh').textContent = e.title; $('ep').textContent = kind === 'clockout' && S.clock < 1020 ? e.early : e.text; $('en').textContent = (fresh ? 'New ending! ' : '') + d.e.length + ' of ' + TALK.endings.length + ' endings, ' + d.s.length + ' of ' + TALK.secrets.length + ' secrets';
  $('ew').replaceChildren(...news().map(t => el('li', '', t))); $('es').replaceChildren(...[['Kaand score', S.you], ['Paybacks', S.them], ['Best combo', 'x' + Math.max(1, S.best)], ['Tasks', n + '/' + tasks.length], ['Letter', S.wl < 0 ? 'None' : 'WL' + S.wl]].map(([a, b]) => { const d = el('div'); d.append(el('b', '', b), el('span', '', a)); return d; })); kind === 'fired' || kind === 'theft' || kind === 'lockedin' ? Snd.bad() : Snd.good();
}
function toTitle() { save(); Bag.set(null); S.back = null; S.panel = null; delete document.body.dataset.panel; if (document.pointerLockElement) document.exitPointerLock(); S.clock = 600; resetFloor(); setPhase('title'); titleMenu(); }
function openPause() { if (S.phase !== 'play') return; save(); openPanel('pause'); $('pinfo').textContent = DAYS[(S.day - 1) % 6] + ', day ' + S.day + ', ' + clockText(S.clock); }

/* ---------- title ---------- */
function titleMenu() {
  const s = store.get('save'); $('cont').hidden = !s; if (s && s.v !== 3) { store.set('save', null); return titleMenu(); } if (s) $('cinfo').textContent = 'Day ' + s.day + ', ' + clockText(s.clock); $('meline').textContent = ME.name; $('go').className = s ? '' : 'red'; $('cont').className = s ? 'red' : ''; $('go').firstChild.textContent = 'New game'; S.sure = false; dress();
}
$('cont').onclick = () => { const s = store.get('save'); if (s) startShift(s); };
$('go').onclick = () => { if (store.get('save') && !S.sure) { S.sure = true; $('go').firstChild.textContent = 'Erase save and start new?'; setTimeout(() => { if (S.phase === 'title') titleMenu(); }, 4000); return; } startShift(null); };
$('mCh').onclick = () => { Snd.start(); openPanel('me'); drawMe(); }; $('mOp').onclick = () => { Snd.start(); openPanel('opts'); drawOpts(); }; $('mHow').onclick = () => openPanel('help'); $('mDi').onclick = openDiary;
const from = (id, f) => () => { S.back = 'pause'; openPanel(id); f?.(); };
$('pR').onclick = closePanel; $('pO').onclick = from('opts', drawOpts); $('pH').onclick = from('help'); $('pD').onclick = () => { S.back = 'pause'; openDiary(); }; $('pM').onclick = from('map', openMap); $('pQ').onclick = toTitle; $('again').onclick = () => startShift(store.get('save')); $('quit').onclick = () => { Bag.set(null); S.back = null; S.panel = null; delete document.body.dataset.panel; S.clock = 600; resetFloor(); setPhase('title'); titleMenu(); };
document.querySelectorAll('.close').forEach(b => b.onclick = closePanel); $('tab-tickets').onclick = () => { app = 'tickets'; drawApp(); }; $('tab-chat').onclick = () => { app = 'chat'; drawApp(); }; press($('radar'), () => { if (S.phase === 'play' && !S.panel) openMap(); }); press(document.querySelector('#tasks summary'), () => { $('tasks').open = !$('tasks').open; hudAt = 0; });

/* ---------- character ---------- */
function drawMe() {
  const sw = (id, list, key, val, label) => $(id).replaceChildren(...list.map((c, i) => { const b = el('button', 'sw', typeof c === 'string' && c[0] !== '#' ? c : ''); if (c[0] === '#') b.style.background = c; const v = val(c, i); b.setAttribute('aria-pressed', ME[key] === v); b.setAttribute('aria-label', label + ' ' + (i + 1)); b.onclick = () => { ME[key] = v; store.set('me', ME); dress(); drawMe(); Snd.key(); }; return b; }));
  $('nm').value = ME.name; sw('mShirt', [COL.red, COL.blue, COL.orange, COL.yellow, COL.green, '#3b4a59', '#f3f6f8'], 'shirt', c => c, 'Shirt'); sw('mSkin', SKIN, 'skin', (c, i) => i, 'Skin'); sw('mHair', ['Short', 'Long', 'Bun', 'Quiff', 'Beard'], 'hair', (c, i) => i, 'Hair');
}
$('nm').oninput = e => { ME.name = e.target.value.replace(/[{}|%<>]/g, '').slice(0, 14).trim() || 'Bunty'; store.set('me', ME); dress(); $('meline').textContent = ME.name; };

/* ---------- options and key mapping ---------- */
const OPT = [
  ['Game', [['gaali', 'Gaali', [['full', 'Full'], ['beep', 'Beep'], ['off', 'Off']]]]],
  ['Camera', [['sens', 'Look speed', [.3, 2.5, .1]], ['invert', 'Invert up and down'], ['follow', 'Camera follows when you walk'], ['cine', 'Cinematic moments'], ['shake', 'Screen shake']]],
  ['Sound', [['vol', 'Volume', [0, 1, .05]], ['bg', 'Background', [['office', 'Office'], ['track', 'Music'], ['xmas', 'Christmas'], ['off', 'Off']]], ['music', 'Background volume', [0, 1, .05]]]],
  ['Graphics', [['gfx', 'Quality', [['auto', 'Auto'], ['low', 'Fast'], ['high', 'Sharp']]], ['fps', 'Show frame rate'], ['big', 'Bigger buttons'], ...(canFull ? [['full', 'Full screen']] : [])]],
];
function drawOpts() {
  const v = $('oview'); v.replaceChildren(); const set = (k, x) => { O[k] = x; applyOpts(); };
  for (const [title, rows] of OPT) { v.append(el('h3', '', title)); for (const [k, label, kind] of rows) { const r = el('div', 'row2'), l = el('label', '', label); l.htmlFor = 'o-' + k; r.append(l); if (!kind) { const b = el('button', 'tog', O[k] ? 'On' : 'Off'); b.id = 'o-' + k; b.setAttribute('aria-pressed', !!O[k]); b.onclick = () => { set(k, !O[k]); b.textContent = O[k] ? 'On' : 'Off'; b.setAttribute('aria-pressed', O[k]); }; r.append(b); } else if (Array.isArray(kind[0])) { const g = el('div', 'seg'); g.id = 'o-' + k; kind.forEach(([val, t]) => { const b = el('button', '', t); b.setAttribute('aria-pressed', O[k] === val); b.onclick = () => { set(k, val); [...g.children].forEach(c => c.setAttribute('aria-pressed', c === b)); if (k === 'gaali' && val === 'beep') Snd.beep(); }; g.append(b); }); r.append(g); } else { const i = el('input'); i.type = 'range'; i.id = 'o-' + k; [i.min, i.max, i.step] = kind; i.value = O[k]; i.oninput = () => { set(k, +i.value); if (k === 'vol') Snd.pop(); }; r.append(i); } v.append(r); } }
  if (!touch) { v.append(el('h3', '', 'Controls')); const p = el('p', 'sm', 'Click a key, then press the new one. The mouse or the arrow keys always look around.'); v.append(p); for (const a in ACTIONS) { const r = el('div', 'row2'), b = el('button', 'key', S.rebind === a ? 'Press a key' : keyName(bind(a))); r.append(el('span', '', ACTIONS[a][0]), b); b.setAttribute('aria-label', 'Change key for ' + ACTIONS[a][0]); b.id = 'k-' + a; b.onclick = () => { S.rebind = a; b.textContent = 'Press a key'; }; v.append(r); } const z = el('button', '', 'Reset keys'); z.onclick = () => { O.binds = {}; applyOpts(); drawOpts(); }; v.append(z); }
}
function rebound(code) { const a = S.rebind; S.rebind = null; if (code !== 'Escape' && !/^(Arrow|Meta|Enter)/.test(code)) { const old = bind(a), other = Object.keys(ACTIONS).find(k => k !== a && bind(k) === code); if (other) O.binds[other] = old; O.binds[a] = code; applyOpts(); } const y = $('oview').scrollTop; drawOpts(); $('oview').scrollTop = y; }
const maxScale = Math.min(devicePixelRatio || 1, 2);
function applyOpts() { store.set('opts', O); Snd.set?.({ vol: O.vol, mode: O.bg, music: O.music }); document.body.classList.toggle('big', O.big); $('fps').hidden = !O.fps; if (R.gfx !== O.gfx || !R.pc) R.setGfx(O.gfx, maxScale, touch, R.pc ? 0 : store.get('q') || 0); document.querySelectorAll('[data-k]').forEach(e => e.textContent = keyName(bind(e.dataset.k))); $('hint').textContent = [keyName(bind('fwd')) + keyName(bind('left')) + keyName(bind('back')) + keyName(bind('right')) + ' walk', keyName(bind('run')) + ' sprint', 'mouse or arrows look', keyName(bind('pause')) + ' menu'].join(', '); }

/* ---------- main loop ---------- */
const hold = (id, f, now) => press($(id), f, now);
hold('act', interact); hold('act2', interact2); hold('bT', throwIt); hold('bD', putDown); hold('bJ', jump, () => true); hold('bP', shove, () => S.fight); hold('bC', pocketKey); hold('bN', naach); hold('bL', () => tapNeighbour('L')); hold('bR', () => tapNeighbour('R')); hold('bM', openPause);
addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) { ptr.clear(); save(); if (S.phase === 'play' && !S.panel) openPause(); } });
if (touch) document.body.classList.add('touch');
function tick(dt) {
  if (FROZEN.has(S.panel) && S.phase === 'play') return; S.time += dt; S.t += dt; for (let i = S.later.length - 1; i >= 0; i--) if (S.later[i] && S.later[i].at <= S.time) S.later.splice(i, 1)[0].f();
  if (S.phase === 'title') { const port = innerHeight > innerWidth; P.x = -.75; P.z = port ? 10.2 : 9.5; P.yaw = Math.PI / 2 + (port ? 0 : -.2); if (S.time > (S.waveT || 3)) { S.waveT = S.time + 9; P.act = 'wave'; P.actEnd = S.time + 1.8; } if (P.actEnd && S.time > P.actEnd) { P.act = null; P.actEnd = 0; } P.look.yaw = Math.sin(S.time * .6) * .15; }
  else P.look.yaw = 0;
  if (S.phase === 'intro') { Intro.arrive(dt); if (S.t > 3.7) { setPhase('play'); hud(); toast(S.day === 1 ? touch ? 'Left thumb walks. Push further to sprint. Right thumb looks.' : 'Click once, then move the mouse to look around. ' + $('hint').textContent.split(', ').slice(0, 2).join(', ') + '.' : 'Naya din, naya kaand. Day ' + S.day + '.', 6); } }
  else if (S.phase === 'play') { updatePlayer(dt); updateLife(dt); const near = Math.hypot(P.x - 8.4, P.z - 30.5) < 2.2; S.lift = clamp(S.lift + (near && (P.x < 8.6 || current()?.id === 'out' || S.clock >= 1080) ? dt : -dt) * 1.2, 0, 1); }
  if (S.phase === 'title') showTick(dt); doors(dt); S.frame++;
  if (S.phase !== 'end') { for (const n of npcs) { if (n.star) { n.y = SHOTS[show.i].y || 0; continue; } n.x = clamp(n.x, -17.7, 17.7); n.z = clamp(n.z, .3, 51.7); const idle = !n.q.length && n.sit === 1 && !n.ko && n !== talk && dist(n, P) > 13; if (!idle) updateNpc(n, dt); else if ((S.frame + n.i) % 8 === 0) updateNpc(n, Math.min(dt * 8, .2)); } if (S.phase === 'play') roam(); updateItems(dt); }
}
function draw(dt) { daylight(dt); updateCamera(dt); drawScene(); const f = S.phase === 'title' ? [cam.eye[0] + cam.dir[0] * 6, 0, cam.eye[2] + cam.dir[2] * 6] : [P.x + cam.dir[0] * 7, 0, P.z + cam.dir[2] * 7]; R.frame(cam.eye, cam.dir, cam.fov, f); overlay(); $('dark').style.opacity = S.nap > S.time ? .96 : 0; if (S.phase === 'play' && !S.panel) radar(dt); }
let last = 0, frames = 0, sum = 0;
function loop(now) {
  const raw = (now - last) / 1000; last = now; const dt = clamp(raw, .001, .05); S.realDt = dt; if (Intro.on) Intro.frame(dt); else { tick(dt * (S.phase === 'play' ? S.slow : 1)); draw(dt); hear(dt); }
  /* keep it smooth: lower the resolution a little when the device struggles */
  if (raw < .2) { sum += raw; if (++frames === 45) { const a = sum / 45; if (O.fps) $('fps').textContent = Math.round(1 / a) + ' fps'; frames = 0; sum = 0; } } if (!document.hidden && R.pace(raw)) store.set('q', R.q);
  if (!window.__stop) requestAnimationFrame(loop);
}
(async () => {
  try {
    R.SM = touch ? 1280 : 2048; R.halfShadow = touch; R.scale = maxScale; if (!R.init(cv)) throw Error('no webgl2'); buildMeshes(); Bag.mesh(); buildWorld(); populate(store.get('save')?.seed || 1 + Math.floor(Math.random() * 1e9)); mapShapes(); tasks = plan(1); resetFloor(); applyOpts(); hud(); $('go').disabled = false; titleMenu();
    requestAnimationFrame(t => { last = t; loop(t); });
    Promise.all(['800', '700', '600'].map(w => document.fonts.load(w + ' 60px "Barlow Condensed"'))).then(() => { Atlas.repaint(); R.paintSigns(Atlas.cv); }).catch(() => { });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); save(); location.reload(); });
  } catch (e) { console.error(e); $('go').textContent = 'Cannot start 3D'; $('sub').textContent = 'This browser does not support the 3D graphics this game needs. Try a current version of Chrome, Safari or Firefox.'; }
})();
