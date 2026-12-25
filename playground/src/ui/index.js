/* The interface. One idea runs through it: the office access system. Ink panels are the card reader, paper panels are the cards,
   every number is a row of punched slots, and yellow always means "press this". */
import { nimbu } from './nimbu.js';
import css from './style.css'; import kanit from '../../assets/ui/kanit.woff2'; import figtree from '../../assets/ui/figtree.woff2'; import kalam from '../../assets/ui/kalam.woff2'; import faces from '../../assets/ui/faces.webp'; import studio from '../../assets/ui/studio.webp'; import studioMark from '../../assets/ui/studio-mark.webp';
import { I, E } from './icons.js'; import { play, snd } from './sound.js'; import { STATS, CARD, FACE, EMOTES, FACES, TIMES, SHIFT, LOADING, REMARK, words } from './data.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const store = { get(k) { try { return localStorage.getItem('owpg.ui.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('owpg.ui.' + k, v); } catch { } } };
const logo = `<svg class="logo" viewBox="0 0 300 190" role="img" aria-label="Office Wars"><g transform="rotate(-7 150 100) skewX(-4)"><path class="lc" d="M44 44l-5-25 14 10 9-17 9 17 14-10-5 25z"/><g class="lb"><text x="156" y="102">OFFICE</text><text x="164" y="164">WARS</text></g><g class="lf"><text x="156" y="102">OFFICE</text><text x="164" y="164" class="y">WARS</text></g></g>${nimbu(266, 128, .46)}</svg>`;
const slots = (n, of = 10) => `<i class="slots" style="--n:${n};--of:${of}"></i>`;
const TIP = [['touch', 'Left thumb', 'Walk. Push to the edge to run.'], ['touch', 'Right thumb', 'Drag to look. Pinch to zoom.'], ['touch', 'Yellow button', 'Talk, sit, drive. It changes with what is near.'], ['touch', 'Smile button', 'Moves and faces. Tap the middle to turn the wheel over.'], ['touch', 'In a vehicle', 'Hold Gas, then slide the same thumb to Drift or Wheelie.'], ['keys', 'W A S D', 'Walk, or arrow keys. Hold Shift to run.'], ['keys', 'Mouse', 'Drag to look. Wheel to zoom.'], ['keys', 'E', 'Talk, sit, drive, get out.'], ['keys', 'Space', 'Jump. Drift when driving.'], ['keys', '1 to 0', 'Gestures. Minus claps.'], ['keys', 'Q or F', 'The wheel of moves, the wheel of faces.'], ['keys', 'Esc', 'This menu.']];

export function createUI(root, on) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), html = document.documentElement;
  document.head.append(el(`<style>@font-face{font-family:OwHead;font-weight:800;font-style:italic;src:url(${kanit})}@font-face{font-family:OwText;font-weight:300 900;src:url(${figtree})}@font-face{font-family:OwNote;font-weight:700;src:url(${kalam})}${css}</style>`));
  root.classList.add('ow'); root.style.setProperty('--faces', `url(${faces})`);
  const T = { mode: 'menu', cast: [], id: 'fresher', look: null, time: 'dusk', quality: 'high', vol: .7, places: [], place: '', touch: matchMedia('(pointer: coarse)').matches, ready: false, sel: null, tab: 'look', open: null, prompt: null, info: null, flipped: false, custom: null, done: -1 };
  const input = { x: 0, y: 0, run: false, jump: false };
  const add = (h, to = root) => { const e = el(h); to.append(e); return e; }, $ = (s, e = root) => e.querySelector(s), show = (e, v) => { if (e.hidden === v) e.hidden = !v; };
  const nameOf = id => T.cast.find(c => c.id === id) || { id, name: words(id), tag: '' };
  const photo = (e, id) => { const own = T.custom?.[id], i = Math.max(0, FACE.indexOf(id)); e.style.backgroundImage = own ? `url(${own})` : ''; e.style.backgroundSize = own ? 'cover' : ''; e.style.backgroundPosition = own ? 'center' : `${(i % 4) / 3 * 100}% ${Math.floor(i / 4) / 2 * 100}%`; };

  /* ---------- parts ---------- */
  /* the studio's opening card, over the loading screen */
  const splash = add(`<div class="studio"><img src="${studio}" alt="Ascending Pixels"><div class="load"><p><b></b><output>0%</output></p><i></i></div></div>`), mark = `<div class="by"><img src="${studioMark}" alt=""><span>Ascending Pixels</span></div>`;
  const still = location.search.includes('still'), opened = performance.now(), endSplash = () => { if (splash.classList.contains('bye')) return; splash.classList.add('bye'); setTimeout(() => splash.remove(), 500); if (still) splash.remove(); };
  splash.addEventListener('click', () => T.ready && endSplash());
  const pad = add(`<div class="pad" hidden></div>`);
  const hud = add(`<div class="hud" hidden>
    <div class="map" aria-hidden="true"><canvas width="184" height="184"></canvas></div>
    <div class="where"><b></b><span></span></div>
    <button class="key menu" aria-label="Menu">${I.menu}<kbd>Esc</kbd></button>
    <div class="stick" aria-hidden="true"><i></i><em>RUN</em></div>
    <div class="note n1" aria-hidden="true"><span>Thumb here<br>to walk</span><svg viewBox="0 0 60 50"><path d="M50 4C54 26 38 40 14 40M24 30L12 40l13 7"/></svg></div>
    <div class="note n2" aria-hidden="true"><svg viewBox="0 0 90 30"><path d="M8 15h74M18 6L7 15l11 9M72 6l11 9-11 9"/></svg><span>Drag here to look</span></div>
    <div class="acts">
      <button class="act" hidden><i class="ic"></i><span><b></b><small></small></span><kbd>E</kbd></button>
      <button class="key emo" aria-label="Gestures" aria-haspopup="true">${I.smile}<kbd>1-0</kbd></button><button class="key run" aria-label="Run" aria-pressed="false">${I.run}</button><button class="key jump" aria-label="Jump">${I.jump}</button>
    </div>
    <p class="keyline"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk <kbd>Shift</kbd> run <kbd>Space</kbd> jump <span>drag to look</span></p></div>`);
  const gauge = add(`<div class="gauge" hidden aria-hidden="true"><svg viewBox="0 0 160 160">${Array.from({ length: 31 }, (_, i) => `<rect x="76.500" y="6" width="7" height="${i % 5 ? 13 : 19}" rx="1.500" transform="rotate(${-120 + i * 8} 80 80)"/>`).join('')}</svg><b>0</b><span>km/h</span><em hidden></em></div>`);
  const pop = add(`<div class="pop" role="status" hidden><b></b><strong></strong><span></span></div>`), toasts = add(`<div class="toasts" role="status"></div>`);
  const talk = add(`<div class="talk" hidden role="dialog" aria-label="Conversation"><section class="memo"><header><i class="face"></i><div><b></b><span></span></div></header><button class="bye">${I.close}Leave</button>
    <p class="say" aria-hidden="true"><span></span><span class="rest"></span></p><p class="sr" aria-live="polite"></p><div class="picks"></div><div class="go" aria-hidden="true"><span></span>${I.arrow}</div></section></div>`);
  /* the wheel has two pages: moves and faces. The hub turns it over */
  const PAGE = [EMOTES, FACES], pt = (r, a) => { const q = (a - 90) * Math.PI / 180; return `${(170 + r * Math.cos(q)).toFixed(1)} ${(170 + r * Math.sin(q)).toFixed(1)}`; };
  const page = (list, n) => { const W = 360 / list.length; return `<div class="pg" data-p="${n}"><svg viewBox="0 0 340 340" aria-hidden="true">${list.map((_, i) => { const a = i * W - W / 2 + .8, b = i * W + W / 2 - .8; return `<path d="M${pt(168, a)}A168 168 0 0 1 ${pt(168, b)}L${pt(88, b - .6)}A88 88 0 0 0 ${pt(88, a + .6)}Z"/>`; }).join('')}</svg>
    ${list.map(([k, l], i) => `<button role="menuitem" data-i="${i}" style="left:${(50 + 38 * Math.sin(i * W * Math.PI / 180)).toFixed(2)}%;top:${(50 - 38 * Math.cos(i * W * Math.PI / 180)).toFixed(2)}%">${E[k]}<span>${l}</span></button>`).join('')}</div>`; };
  const wheel = add(`<div class="wheel" hidden role="menu" aria-label="Moves and faces"><div class="ring">${PAGE.map(page).join('')}<button class="hub"><i class="ic"></i><span></span></button></div></div>`);
  const title = add(`<div class="title"><div class="brand">${logo}<h1>Playground</h1></div>${mark}
    <div class="punch"><button class="go big" hidden>Punch in${I.arrow}</button></div>
    <button class="mine paper" hidden aria-label="Change character"><i class="strap"></i><i class="face"></i><span><b></b><small></small></span><u>Change</u></button></div>`);
  const pick = add(`<div class="pick" hidden role="dialog" aria-label="Choose your character">
    <button class="key back" aria-label="Back">${I.left}</button><h2>Who is clocking in?</h2>
    <button class="key prev" aria-label="Previous character">${I.left}</button><button class="key next" aria-label="Next character">${I.right}</button>
    <div class="note n3" aria-hidden="true"><span></span><svg viewBox="0 0 60 50"><path d="M50 4C54 26 38 40 14 40M24 30L12 40l13 7"/></svg></div>
    <article class="idc paper"><i class="strap"></i><div class="top"><span>Office Wars</span><span class="no"></span></div><i class="face"></i><div class="who"><h3></h3><p></p></div><dl></dl><div class="skill"><b>Special skill</b><span></span></div></article>
    <div class="side"><div class="grid" role="radiogroup" aria-label="Characters"></div><button class="go ok"><span></span>${I.arrow}</button></div></div>`);
  const lab = add(`<div class="lab" hidden role="dialog" aria-label="Menu"><nav role="tablist">${[['look', 'Look lab', I.look], ['go', 'Places', I.pin], ['me', 'My card', I.badge], ['help', 'How to play', I.help]].map(([k, l, i]) => `<button role="tab" data-tab="${k}" aria-label="${l}">${i}<span>${l}</span></button>`).join('')}</nav><section class="panel"><header><h2></h2><button class="key shut" aria-label="Back to the game">${I.close}</button></header><div class="body scroll"></div>${mark}</section></div>`);
  const wipe = add(`<div class="wipe" hidden aria-hidden="true"><div><b></b><span></span></div></div>`);
  const stick = $('.stick', hud), knob = $('i', stick), act = $('.act', hud), actL = $('.act b', hud), actT = $('.act small', hud), actI = $('.act .ic', hud), runB = $('.run', hud), jumpB = $('.jump', hud), emoB = $('.emo', hud);

  /* ---------- general behaviour ---------- */
  const usesKeys = v => { if (root.classList.contains('kb') !== v) root.classList.toggle('kb', v); };
  addEventListener('pointerdown', e => { root.classList.toggle('touch', e.pointerType !== 'mouse'); if (e.pointerType !== 'mouse') usesKeys(false); }, true);
  /* some buttons act as the finger lands, so the click that follows can fall on whatever has just appeared there: drop it */
  let landed = null; document.addEventListener('pointerdown', e => { landed = e.target; }, true);
  document.addEventListener('click', e => { if (e.detail && landed && e.target !== landed && !e.target.contains(landed) && e.target.closest('button') !== landed.closest?.('button')) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (e.cancelable && !e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false }); document.addEventListener('dblclick', e => e.preventDefault()); root.addEventListener('contextmenu', e => { if (!e.target.closest('textarea')) e.preventDefault(); });
  const click = (e, f, s = 'tap') => e.addEventListener('click', ev => { play(s); f(ev); });
  /* game buttons answer on touch down; the keyboard and screen readers reach them through click */
  const press = (b, down, up) => {
    let id = null; const end = e => { if (e && e.pointerId !== id) return; id = null; b.classList.remove('dn'); up?.(e); };
    b.addEventListener('pointerdown', e => { if (id !== null || e.button > 0) return; e.preventDefault(); id = e.pointerId; try { b.setPointerCapture(id); } catch { } b.classList.add('dn'); down(e); });
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end); b.addEventListener('click', e => { if (e.detail === 0) { down(e); up?.(e); } }); drops.push(() => { if (id !== null) end(); });
  };
  const drops = [], keys = new Set(); let sprint = false, sx = 0, sy = 0, sRun = false;
  const mix = () => { let x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (T.mode !== 'walk' || T.open) x = y = 0; input.x = sx || x; input.y = sy || y; input.run = sRun || sprint || keys.has('run'); };
  const setSprint = v => { sprint = v; runB.setAttribute('aria-pressed', v); mix(); };
  const letGo = () => { keys.clear(); for (const d of drops) d(); sx = sy = 0; sRun = false; input.jump = false; mix(); };
  addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => document.hidden && letGo());

  /* ---------- the walking pad: left thumb stick, right thumb look ---------- */
  const looks = new Map(); let sid = null, ox = 0, oy = 0, gap = 0; const R0 = 54;
  const seen = k => { if (!root.classList.contains('did-' + k)) { root.classList.add('did-' + k); store.set('did-' + k, 1); } }; for (const k of ['walk', 'look']) if (store.get('did-' + k)) root.classList.add('did-' + k);
  const stickTo = (x, y) => { let dx = x - ox, dy = y - oy; const d = Math.hypot(dx, dy), k = d > R0 ? R0 / d : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; const m = Math.min(1, Math.max(0, d - 7) / (R0 - 9)); sx = d ? dx / d * m : 0; sy = d ? -dy / d * m : 0; const r = d > (sRun ? 52 : 60); if (r !== sRun) { sRun = r; stick.classList.toggle('fast', r); if (r) play('tick'); } mix(); };
  const stickEnd = () => { sid = null; sx = sy = 0; sRun = false; stick.className = 'stick'; stick.style.left = stick.style.top = ''; knob.style.transform = ''; mix(); };
  drops.push(() => { if (sid !== null) stickEnd(); looks.clear(); });
  const span = () => { const [a, b] = [...looks.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  pad.addEventListener('pointerdown', e => {
    if (e.button > 0) return; e.preventDefault(); document.activeElement?.blur?.(); try { pad.setPointerCapture(e.pointerId); } catch { }
    if (e.pointerType !== 'mouse' && sid === null && T.mode === 'walk' && !T.open && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .28) { sid = e.pointerId; ox = Math.max(74, e.clientX); oy = Math.min(innerHeight - 74, e.clientY); stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.className = 'stick live'; stickTo(e.clientX, e.clientY); seen('walk'); return; }
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (looks.size === 2) gap = span();
  });
  const drag = (id, x, y) => { const q = looks.get(id); if (!q) return; const dx = x - q.x, dy = y - q.y; q.x = x; q.y = y; if (looks.size === 2) { const g = span(); if (gap > 20 && g > 20) on.zoom(gap / g); gap = g; } else if (looks.size === 1 && (dx || dy)) { on.look(dx * .005, dy * .005); seen('look'); } };
  pad.addEventListener('pointermove', e => { if (e.pointerId === sid) stickTo(e.clientX, e.clientY); else drag(e.pointerId, e.clientX, e.clientY); });
  const lift = e => { if (e.pointerId === sid) stickEnd(); looks.delete(e.pointerId); if (looks.size === 2) gap = span(); }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, lift);
  pad.addEventListener('wheel', e => { e.preventDefault(); on.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });
  press(act, () => { if (T.mode !== 'walk') return; play('ok'); on.act(); });
  press(jumpB, e => { input.jump = true; play('move'); if (e.pointerId !== undefined && e.type === 'pointerdown') looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); else setTimeout(() => { input.jump = false; }, 120); }, e => { if (e?.type !== 'click') input.jump = false; if (e) looks.delete(e.pointerId); });
  jumpB.addEventListener('pointermove', e => drag(e.pointerId, e.clientX, e.clientY)); /* the jumping thumb can still turn the view */
  press(runB, () => { setSprint(!sprint); play('tap'); });

  /* ---------- gestures: tap, or hold and slide to one ---------- */
  const pgs = [...wheel.querySelectorAll('.pg')].map(e => ({ e, items: [...e.querySelectorAll('button')], wedges: [...e.querySelectorAll('path')] })), hub = $('.hub', wheel); let hot = -1, slid = false, pg = 0, dwell = 0;
  const heat = i => { if (i === hot) return; const P = pgs[pg]; P.wedges[hot]?.classList.remove('on'); P.items[hot]?.classList.remove('on'); hot = i; P.wedges[i]?.classList.add('on'); P.items[i]?.classList.add('on'); if (i >= 0) play('tick'); };
  const turnPage = n => { heat(-1); pg = n; pgs.forEach((p, i) => show(p.e, i === n)); $('.ic', hub).innerHTML = n ? E.wave : E.smile; $('span', hub).textContent = n ? 'Moves' : 'Faces'; }; turnPage(0);
  /* wedge under the finger; -1 the hub, -2 outside */
  const aim = e => { const r = wheel.firstElementChild.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, d = Math.hypot(dx, dy) / r.width, n = PAGE[pg].length; return d < .24 ? -1 : d > .62 ? -2 : Math.round(((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360) / (360 / n)) % n; };
  const wheelOpen = v => { show(wheel, v); if (!v) heat(-1); }, emote = (i, p = pg) => { wheelOpen(false); const x = PAGE[p][i]; if (x) { play('ok'); p ? on.express(x[0]) : on.emote(x[0]); } };
  press(emoB, e => { slid = false; const v = wheel.hidden; wheelOpen(v); play(v ? 'move' : 'back'); if (v && e.type === 'click') pgs[pg].items[0].focus(); }, e => { if (slid && hot >= 0) emote(hot); else if (slid) wheelOpen(false); });
  emoB.addEventListener('pointermove', e => { if (wheel.hidden || !e.buttons) return; const i = aim(e); if (i >= 0) { slid = true; dwell = 0; } if (slid) heat(i); if (i === -1) { if (!dwell) dwell = performance.now(); else if (performance.now() - dwell > 260) { dwell = Infinity; turnPage(1 - pg); play('move'); } } else dwell = 0; }); /* resting on the hub while sliding turns the page */
  wheel.addEventListener('pointerdown', e => { heat(aim(e)); }); wheel.addEventListener('pointermove', e => heat(aim(e))); wheel.addEventListener('pointerup', e => { const i = aim(e); if (i >= 0) emote(i); else if (i === -1) { turnPage(1 - pg); play('move'); } else { wheelOpen(false); play('back'); } }); wheel.addEventListener('pointercancel', () => heat(-1));
  for (const P of pgs) P.items.forEach((b, i) => { b.addEventListener('focus', () => b.matches(':focus-visible') && heat(i)); b.addEventListener('click', e => { if (e.detail === 0 && !wheel.hidden) emote(i); }); }); hub.addEventListener('click', e => { if (e.detail === 0) { turnPage(1 - pg); play('move'); } });

  /* ---------- conversation ---------- */
  const say = $('.say', talk).children, picks = $('.picks', talk), memo = $('.memo', talk), goT = $('.go span', talk); let line = '', shown = 0, timer = 0, born = 0, hasPicks = false;
  const paint = () => { say[0].textContent = line.slice(0, shown); say[1].textContent = line.slice(shown); };
  const finish = () => { clearInterval(timer); timer = 0; shown = line.length; paint(); memo.classList.add('done'); };
  const forward = () => { if (T.mode !== 'talk' || performance.now() - born < 160) return; if (timer) return finish(); if (hasPicks) return; play('tap'); on.next(); };
  talk.addEventListener('click', e => { if (!e.target.closest('button')) forward(); }); click($('.bye', talk), () => on.leave(), 'back');

  /* ---------- character cards ---------- */
  const grid = $('.grid', pick), idc = $('.idc', pick); let wait = 0;
  const card = id => { const c = nameOf(id), d = CARD[id] || CARD.fresher; photo($('.face', idc), id); $('h3', idc).textContent = c.name; $('.who p', idc).textContent = c.tag; $('.no', idc).textContent = 'No. ' + String(FACE.indexOf(id) + 1).padStart(3, '0'); $('dl', idc).innerHTML = STATS.map((s, i) => `<div><dt>${s}</dt><dd aria-label="${d.s[i]} of 10">${slots(d.s[i])}</dd></div>`).join(''); $('.skill span', idc).textContent = d.skill; $('.n3 span', pick).textContent = c.tag; $('.ok span', pick).textContent = T.mode === 'menu' ? 'Punch in' : 'Use this card'; };
  const choose = (id, now) => { if (id === T.sel) return; T.sel = id; play('move'); for (const b of grid.children) { const v = b.dataset.id === id; b.setAttribute('aria-checked', v); b.tabIndex = v ? 0 : -1; if (v && document.activeElement?.parentNode === grid) b.focus(); } card(id); if (!calm.matches) { idc.classList.remove('swap'); void idc.offsetWidth; idc.classList.add('swap'); } clearTimeout(wait); wait = setTimeout(() => on.become(id), now ? 0 : 90); };
  const turn = d => { const l = T.cast.map(c => c.id); choose(l[(l.indexOf(T.sel) + d + l.length) % l.length]); };
  click($('.prev', pick), () => turn(-1), 'move'); click($('.next', pick), () => turn(1), 'move');
  const face = front => { if (T.flipped === front || T.noFlip) return; T.flipped = front; on.look(Math.PI, 0); };
  const openPick = () => { T.back = T.open; T.was = T.id; T.sel = null; open('pick'); choose(T.id, true); face(true); $('[aria-checked=true]', grid)?.focus({ preventScroll: true }); };
  const shutPick = keep => { clearTimeout(wait); const id = keep ? T.sel : T.was; if (id && id !== T.id) on.become(id); if (T.mode === 'menu') { open(null); if (keep) begin(); } else { if (T.mode === 'walk') face(false); open(null); } };
  click($('.back', pick), () => shutPick(false), 'back'); click($('.ok', pick), () => shutPick(true), 'ok');
  let sw = null; pick.addEventListener('pointerdown', e => { if (!e.target.closest('button,.idc')) sw = { id: e.pointerId, x: e.clientX }; }); pick.addEventListener('pointermove', e => { if (sw?.id === e.pointerId && Math.abs(e.clientX - sw.x) > 44) { turn(e.clientX < sw.x ? 1 : -1); sw = null; } }); for (const k of ['pointerup', 'pointercancel']) pick.addEventListener(k, () => { sw = null; });

  /* ---------- start ---------- */
  const curtain = (big, small, mid) => { $('b', wipe).textContent = big; $('span', wipe).textContent = small; play('punch'); show(wipe, true); wipe.className = 'wipe in'; setTimeout(() => { mid(); wipe.className = 'wipe out'; setTimeout(() => show(wipe, false), 380); }, calm.matches ? 260 : 620); };
  let going = false; const begin = () => { if (going || T.mode !== 'menu' || !T.ready) return; going = true; const d = new Date(), h = d.getHours(), t = `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; curtain('IN ' + t, h < 9 ? 'Early. Suspicious.' : h < 10 ? 'On time. HR is confused.' : h < 18 ? 'Late, as per tradition' : 'After hours. No overtime.', () => { going = false; face(false); on.start(); }); };
  click($('.big', title), begin, 'ok'); click($('.mine', title), openPick);

  /* ---------- menu ---------- */
  const body = $('.body', lab), H = { look: 'Look lab', go: 'Places', me: 'My card', help: 'How to play' };
  const lookText = () => ['Office Wars look', 'time: ' + T.time, 'quality: ' + T.quality, ...(T.look?.list || []).map(l => `${l.key}: ${+(+T.look.get(l.key)).toFixed(3)}`)].join('\n');
  const range = (label, min, max, step, val, f, fmt = v => String(+(+v).toFixed(2))) => { const r = el(`<label class="row"><span>${label}</span><output></output><input type="range" min="${min}" max="${max}" step="${step}"></label>`), i = $('input', r), o = $('output', r), p = () => { i.style.setProperty('--p', (i.value - min) / (max - min)); o.textContent = fmt(i.value); }; i.value = val; p(); i.addEventListener('input', () => { p(); f(+i.value); }); const on1 = v => { lab.classList.toggle('peek', v); r.classList.toggle('held', v); }; i.addEventListener('pointerdown', () => on1(true)); for (const k of ['pointerup', 'pointercancel', 'change', 'blur']) i.addEventListener(k, () => on1(false)); r.sync = v => { i.value = v; p(); }; return r; };
  const seg = (label, list, cur, f) => { const g = el(`<div class="seg" role="radiogroup" aria-label="${label}">${list.map(([k, l]) => `<button role="radio" data-k="${k}">${l}</button>`).join('')}</div>`), set = k => { for (const b of g.children) b.setAttribute('aria-checked', b.dataset.k === k); }; set(cur); for (const b of g.children) click(b, () => { set(b.dataset.k); f(b.dataset.k); }); return g; };
  const head = t => el(`<h3>${t}</h3>`), rows = [];
  const PAGES = {
    look() {
      rows.length = 0; const L = T.look, sync = () => rows.forEach(([k, r]) => r.sync(L.get(k)));
      body.append(head('Time of day'), seg('Time of day', TIMES, T.time, k => { T.time = k; on.setTime(k); where(); setTimeout(sync, 50); }));
      if (L?.presets?.length) body.append(head('Presets'), seg('Presets', L.presets.map(p => [p, words(p)]), L.current || '', k => { L.preset(k); sync(); }));
      if (L?.list?.length) { body.append(head('Fine tuning')); for (const l of L.list) { const r = range(l.label, l.min, l.max, l.step, L.get(l.key), v => on.setLook(l.key, v)); rows.push([l.key, r]); body.append(r); } }
      body.append(head('Picture quality'), seg('Picture quality', [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], T.quality, k => { T.quality = k; on.setQuality(k); }), range('Sound volume', 0, 1, .05, T.vol, v => { T.vol = snd.vol = v; on.sound(v); play('tick'); }, v => Math.round(v * 100) + '%'));
      const b = el(`<button class="plain">${I.copy}Copy these settings</button>`), a = el('<textarea readonly rows="6" hidden aria-label="Look settings"></textarea>'); body.append(b, a);
      click(b, async () => { a.value = lookText(); a.hidden = false; a.rows = a.value.split('\n').length; let ok = false; try { await navigator.clipboard.writeText(a.value); ok = true; } catch { a.focus(); a.select(); try { ok = document.execCommand('copy'); } catch { } } b.lastChild.textContent = ok ? 'Copied. Paste it in a message.' : 'Select the text below and copy it'; a.scrollIntoView({ block: 'nearest' }); }, 'ok');
    },
    go() { const can = T.mode === 'walk'; if (!can) body.append(el('<p class="lead">Get out of the vehicle first, then you can jump to a place.</p>')); const l = el('<div class="list"></div>'); for (const p of T.places) { const b = el(`<button class="plain">${I.pin}<span>${words(p)}</span>${I.arrow}</button>`); b.disabled = !can; click(b, () => { open(null); curtain(words(p), 'Taking the lift', () => on.teleport(p)); }, 'ok'); l.append(b); } body.append(l); if (!T.places.length) body.append(el('<p class="lead">No places are open yet.</p>')); },
    me() { const c = nameOf(T.id), e = el(`<div class="mini paper"><i class="face"></i><div><b>${c.name}</b><span>${c.tag}</span></div></div>`), b = el(`<button class="go">Change character${I.arrow}</button>`); photo($('.face', e), T.id); click(b, openPick); body.append(e, el(`<p class="lead">Whoever you play leaves the room. The others stay where they are.</p>`), b); },
    help() { const t = root.classList.contains('kb') || !T.touch ? 'keys' : 'touch'; body.append(el(`<dl class="tips">${TIP.filter(x => x[0] === t).map(x => `<div><dt>${x[1]}</dt><dd>${x[2]}</dd></div>`).join('')}</dl>`)); },
  };
  const tab = k => { T.tab = k; for (const b of $('nav', lab).children) b.setAttribute('aria-selected', b.dataset.tab === k); $('h2', lab).textContent = H[k]; body.textContent = ''; body.scrollTop = 0; PAGES[k](); };
  for (const b of $('nav', lab).children) click(b, () => tab(b.dataset.tab), 'move');
  click($('.menu', hud), () => { open('lab'); tab(T.tab); }); click($('.shut', lab), () => open(null), 'back');

  /* ---------- what is on screen ---------- */
  function open(what) { T.open = what; letGo(); wheelOpen(false); if (T.mode === 'drive') on.pause(!!what); show(pick, what === 'pick'); show(lab, what === 'lab'); refresh(); if (!what) document.activeElement?.blur?.(); }
  function refresh() {
    const m = T.mode, o = T.open; root.dataset.mode = m; root.dataset.open = o || ''; html.classList.toggle('ow-cover', !!o); show(title, m === 'menu' && !o); show(hud, (m === 'walk' || m === 'drive') && !o); show(pad, m === 'walk' && o !== 'pick' || m === 'menu' && T.ready && !o); show(gauge, m === 'drive' && !o); show(talk, m === 'talk');
  }
  function where() { $('.where b', hud).textContent = T.mode === 'drive' ? T.info?.name || 'Driving' : T.place === 'cabin' ? 'The cabin' : 'Test track'; $('.where span', hud).textContent = SHIFT[T.time] || ''; }

  /* ---------- keyboard ---------- */
  const DIR = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'TEXTAREA') return; const c = e.code; usesKeys(true); const onBtn = document.activeElement?.closest?.('.ow button');
    if (T.open === 'pick') { if (c === 'ArrowLeft' || c === 'ArrowRight') { turn(c === 'ArrowLeft' ? -1 : 1); e.preventDefault(); } else if (c === 'Escape') { play('back'); shutPick(false); } else if (c === 'Enter' && (!onBtn || onBtn.parentNode === grid)) { play('ok'); shutPick(true); e.preventDefault(); } return; }
    if (T.open) { if (c === 'Escape') { play('back'); open(null); } return; }
    if (T.mode === 'menu') { if (c === 'Enter' && !onBtn) begin(); return; }
    if (T.mode === 'talk') { if (c === 'Escape') return on.leave(); if (/^Digit[1-9]$/.test(c) && !e.repeat) return picks.children[+c[5] - 1]?.click(); if ((c === 'ArrowDown' || c === 'ArrowUp') && picks.children.length) { const l = [...picks.children], i = l.indexOf(document.activeElement); l[(i + (c === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + l.length) % l.length].focus(); e.preventDefault(); return; } if ((c === 'Enter' || c === 'Space' || c === 'KeyE') && !onBtn && !e.repeat) { forward(); e.preventDefault(); } return; }
    if (c === 'Escape') { if (!wheel.hidden) return wheelOpen(false); play('tap'); open('lab'); tab(T.tab); $('[aria-selected=true]', lab)?.focus(); return; }
    if (T.mode !== 'walk') return; if (onBtn && (c === 'Enter' || c === 'Space')) return;
    if (DIR[c]) { keys.add(DIR[c]); mix(); seen('walk'); e.preventDefault(); return; } if (e.repeat) return;
    if (c === 'Space') { input.jump = true; e.preventDefault(); } else if (c === 'KeyE' || c === 'Enter') { if (T.prompt) { play('ok'); on.act(); } } else if (/^Digit\d$/.test(c)) emote((+c[5] + 9) % 10, wheel.hidden ? 0 : pg); else if (c === 'Minus' || c === 'Equal') emote(c === 'Minus' ? 10 : 11, wheel.hidden ? 0 : pg); else if (c === 'KeyQ') { if (wheel.hidden) { turnPage(0); wheelOpen(true); } else if (!pg) { turnPage(1); play('move'); } else wheelOpen(false); } else if (c === 'KeyF') { turnPage(1); wheelOpen(true); }
  });
  addEventListener('keyup', e => { if (DIR[e.code]) { const k = DIR[e.code]; keys.delete(k); mix(); } if (e.code === 'Space') input.jump = false; });

  /* ---------- the little map: the roads are drawn once to a picture, every frame only turns that picture and adds the markers ---------- */
  const cv = $('canvas', hud), g = cv.getContext('2d', { alpha: false }), TURN = Math.PI * 2; let base = null, far = 46, cost = 0, skip = 0;
  const mapBase = roads => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const r of roads) for (const q of r.pts) { const x = q[0], z = q[q.length - 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (x1 < x0) return null; x0 -= 12; z0 -= 12; x1 += 12; z1 += 12; const k = Math.min(2, 1400 / Math.max(x1 - x0, z1 - z0)), c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * k); c.height = Math.ceil((z1 - z0) * k);
    const q = c.getContext('2d', { alpha: false }); q.fillStyle = '#17141f'; q.fillRect(0, 0, c.width, c.height); q.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); q.lineCap = q.lineJoin = 'round';
    for (const [col, more] of [['#8d83a6', 1.6], ['#4a4458', 0]]) for (const r of roads) { q.strokeStyle = col; q.lineWidth = (r.width || 6) + more; q.beginPath(); r.pts.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](p[0], p[p.length - 1])); q.stroke(); }
    return { c, x: x0, z: z0, k };
  };
  function drawMap(d, dt) {
    const m = d.motion, driving = T.mode === 'drive', out = T.place !== 'cabin' || driving, goal = out ? 46 : 11; far = calm.matches || Math.abs(goal - far) < .1 ? goal : far + (goal - far) * (1 - Math.exp(-7 * dt));
    const s = 92 / far, cs = Math.cos(d.yaw), sn = Math.sin(d.yaw), tx = 92 + (cs * m.x - sn * m.z) * s, ty = 92 + (sn * m.x + cs * m.z) * s; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#17141f'; g.fillRect(0, 0, 184, 184);
    if (far > 24) { if (base) { g.setTransform(-cs * s, -sn * s, sn * s, -cs * s, tx, ty); g.drawImage(base.c, base.x, base.z, base.c.width / base.k, base.c.height / base.k); } }
    else { g.setTransform(-cs * s, -sn * s, sn * s, -cs * s, tx, ty); g.strokeStyle = '#332d40'; g.lineWidth = 1.5 / s; g.beginPath(); const r = far * 1.1, x0 = Math.ceil((m.x - r) / 3) * 3, z0 = Math.ceil((m.z - r) / 3) * 3; for (let x = x0; x < m.x + r; x += 3) { g.moveTo(x, m.z - r); g.lineTo(x, m.z + r); } for (let z = z0; z < m.z + r; z += 3) { g.moveTo(m.x - r, z); g.lineTo(m.x + r, z); } g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const dot = (x, z, r, box) => { const dx = x - m.x, dz = z - m.z, px = (-cs * dx + sn * dz) * s, py = (-sn * dx - cs * dz) * s; if (px * px + py * py > 6400) return; if (box) g.rect(92 + px - r, 92 + py - r, r * 2, r * 2); else { g.moveTo(92 + px + r, 92 + py); g.arc(92 + px, 92 + py, r, 0, TURN); } };
    g.fillStyle = '#ffc51f'; g.beginPath(); if (d.vehicles) for (const v of d.vehicles) dot(v.x, v.z, 4.5, true); g.fill();
    if (!driving && d.npcs) { g.fillStyle = '#c9b3ff'; g.beginPath(); for (const n of d.npcs) if (n.char.object.visible) dot(n.motion.x, n.motion.z, 5); g.fill(); }
    g.translate(92, 92); g.rotate(d.yaw - m.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#17141f'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.stroke(); g.fill();
  }

  /* ---------- driving ---------- */
  const ticks = [...gauge.querySelectorAll('rect')], kmhE = $('b', gauge), combo = $('em', gauge); let lit = 0, spd = -1, run = ''; let popT = 0, watched = null;
  const watch = () => { const n = document.getElementById('dvn'); if (!n || n === watched) return; watched = n; const f = () => n.classList.toggle('dup', /^(Drift|Wheelie)/.test(n.textContent)); new MutationObserver(f).observe(n, { childList: true, characterData: true, subtree: true }); f(); };
  const score = text => { toasts.textContent = ''; const k = text.match(/^(\w+)\s+(.*)$/), list = REMARK[k?.[1]] || ['Noted in your file']; pop.children[0].textContent = k ? k[1] : text; pop.children[1].textContent = k ? k[2] : ''; pop.children[2].textContent = list[Math.random() * list.length | 0]; show(pop, false); void pop.offsetWidth; show(pop, true); play('score'); clearTimeout(popT); popT = setTimeout(() => show(pop, false), 1900); };

  const ui = {
    input,
    /* main counts the world and the people; the last tenth is the first picture. The bar itself slides on the compositor, so it moves even while the page is busy */
    loading(k) { k = Math.max(0, Math.min(1, k)) * (T.ready ? 1 : .9); if (k <= T.done) return; T.done = k; $('.load output', splash).textContent = Math.round(k * 100) + '%'; $('.load i', splash).style.setProperty('--k', k); $('.load b', splash).textContent = LOADING[Math.min(LOADING.length - 1, Math.floor(k * (LOADING.length - 1) + .001))]; },
    ready(o) {
      T.cast = o.cast || []; T.look = o.look; T.time = o.time || 'dusk'; T.quality = o.quality || 'high'; T.vol = snd.vol = o.vol ?? .7; T.places = o.places || []; T.touch = !!o.touch; T.noFlip = !!o.menuCamera; root.classList.toggle('touch', T.touch); usesKeys(!T.touch); if (o.portraits) T.custom = o.portraits;
      if (o.roads) base = mapBase(o.roads);
      for (const c of T.cast) { const b = el(`<button class="face" role="radio" data-id="${c.id}" aria-label="${c.name}"></button>`); photo(b, c.id); click(b, () => choose(c.id), 'move'); grid.append(b); }
      T.ready = true; /* the card leaves once the first pictures are really on screen, not while the graphics are still being prepared */
      const leave = () => { ui.loading(1); setTimeout(endSplash, Math.max(calm.matches ? 0 : 350, 2200 - (performance.now() - opened))); }; if (still) { ui.loading(1); endSplash(); } else { let n = 4; const t0 = performance.now(), f = () => { if (--n > 0 || o.drawn && !o.drawn() && performance.now() - t0 < 12000) requestAnimationFrame(f); else leave(); }; requestAnimationFrame(f); }
      ui.setCharacter(T.id); face(true); where(); show($('.big', title), true); show($('.mine', title), true); refresh();
    },
    portraits(map) { T.custom = map; ui.setCharacter(T.id); for (const b of grid.children) photo(b, b.dataset.id); },
    setMode(m, info) { T.mode = m; T.info = info || null; letGo(); wheelOpen(false); if (m !== 'walk') setSprint(false); if (m === 'drive') { watch(); lit = 0; spd = -1; for (const t of ticks) t.classList.remove('on'); } if (m === 'talk' && T.open) { T.open = null; show(pick, false); show(lab, false); } where(); refresh(); },
    prompt(p) { const o = T.prompt; if (o === p || o && p && o.label === p.label && o.to === p.to && o.kind === p.kind) return; T.prompt = p; show(act, !!p); if (!p) return; actL.textContent = p.label; actT.textContent = p.to || ''; show(actT, !!p.to); actI.innerHTML = { person: I.talk, seat: I.seat, stand: I.stand, vehicle: p.label === 'Ride' ? I.ride : I.drive }[p.kind] || I.arrow; act.setAttribute('aria-label', p.to ? p.label + ', ' + p.to : p.label); },
    dialog(d) {
      const mine = d.id === T.id, bd = $('header', memo); photo($('.face', memo), d.id); $('b', bd).textContent = d.name; $('span', bd).textContent = mine ? 'You' : d.tag; memo.classList.toggle('me', mine); memo.classList.remove('done'); line = d.text; $('.sr', memo).textContent = `${d.name}: ${d.text}`; shown = 0; born = performance.now(); hasPicks = !!d.choices?.length; goT.textContent = d.last ? 'Done' : 'Next'; show($('.go', memo), !hasPicks);
      picks.textContent = ''; if (hasPicks) d.choices.forEach((c, i) => { const b = el(`<button><i>${i + 1}</i><span></span></button>`); $('span', b).textContent = c; click(b, () => { if (performance.now() - born < 160) return; on.choose(i); }, 'ok'); picks.append(b); });
      clearInterval(timer); timer = 0; T.mode = 'talk'; refresh(); if (calm.matches) return finish(); let n = 0; timer = setInterval(() => { shown += 2; if (++n % 3 === 0) play('tick'); if (shown >= line.length) finish(); else paint(); }, 26); paint();
    },
    closeDialog() { clearInterval(timer); timer = 0; show(talk, false); },
    toast(text, kind) { if (kind === 'score') return score(text); const t = add('<p class="toast"></p>', toasts); t.textContent = text; play('note'); while (toasts.children.length > 2) toasts.firstChild.remove(); setTimeout(() => { t.classList.add('bye'); setTimeout(() => t.remove(), 220); }, 2400 + text.length * 35); },
    setCharacter(id) { T.id = id; const m = $('.mine', title), c = nameOf(id); photo($('.face', m), id); $('b', m).textContent = c.name; $('small', m).textContent = c.tag; },
    setPlace(p) { if (p === T.place) return; T.place = p; where(); }, setTime(t) { T.time = t; where(); },
    drive(d) {
      if (d.kmh !== spd) { spd = d.kmh; kmhE.textContent = spd; const n = Math.min(31, Math.round(spd / (T.info?.kind === 'bike' ? 130 : 150) * 31)); while (lit < n) ticks[lit++].classList.add('on'); while (lit > n) ticks[--lit].classList.remove('on'); }
      const s = d.wheelie > 2 ? 'Wheelie ' + Math.round(d.wheelie) + ' m' : d.drift > 3 ? 'Drift ' + Math.round(d.drift) + ' m' : ''; if (s !== run) { run = s; combo.textContent = s; show(combo, !!s); }
    },
    update(dt, d) {
      if (hud.hidden || !d?.motion || skip-- > 0) return; const t = performance.now(); drawMap(T.mode === 'drive' ? { ...d, yaw: d.motion.yaw } : d, dt);
      cost += (performance.now() - t - cost) * .05; skip = cost > 4 ? 3 : cost > 2 ? 1 : 0; /* every frame, unless this phone needs over 2 ms for it */
    },
    /* centre of the part of the screen no panel covers, 0..1 from the top left: lets the camera keep the character in view */
    free() { const tall = innerHeight > innerWidth, o = T.open || T.mode; return tall ? { x: .5, y: { pick: .3, lab: .27, menu: .47, talk: hasPicks ? .27 : .38 }[o] ?? .5 } : { x: { pick: .47, lab: .34, menu: .56 }[o] ?? .5, y: { talk: hasPicks ? .25 : .33 }[o] ?? .5 }; },
  };
  ui.loading(0); refresh(); if (T.touch) root.classList.add('touch'); return ui;
}
