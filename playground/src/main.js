/* The playground: puts the view, the world, the people, the movement, the vehicles and the interface together. */
import * as THREE from 'three';
import { createView } from './render/index.js';
import { createWorld } from './world/index.js';
import { loadCharacters, createCharacter } from './chars/index.js';
import { CAST } from './chars/rig.js';
import { createAnimator, createPlayer, createCamera, createNpc, poseRider, poseDriver, leave, warmRide, startFall } from './move/index.js';
import { createRide } from '../ride/game.js';
import { createTraffic } from '../traffic/index.js';
import { createUI } from './ui/index.js';
import { TALK } from './talk.js';
import { createMoods } from './moods.js';
import { createComic } from './fx/comic.js';
import * as audio from './audio.js'; import { snd } from './ui/sound.js';

const canvas = document.getElementById('c'), still = location.search.includes('still'), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('owpg.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('owpg.' + k, JSON.stringify(v)); } catch { } } };
const S = { mode: 'menu', t: 0, me: null, near: null, talk: null, paused: false };
let traffic, ride, view, world, ui, me, player, camera, moods, npcs = [], raf = 0, then = 0, comic, bam = null;
const kmh = () => Math.round(Drive.kmh);

function become(id) {
  const old = S.me; if (id === old) return; S.me = id; store.set('me', id); if (me) moods.drop(me.char); me?.char.dispose();
  const char = createCharacter(id); view.scene.add(char.object); me = { char, anim: createAnimator(char) }; moods.of(char); ui.setCharacter(id); warmRide(char, view);
  /* whoever you play leaves the room; the one you played before comes back */
  for (const n of npcs) n.char.object.visible = n.spot.id !== id;
}
const on = {
  start() { S.mode = 'walk'; ui.setMode('walk'); camera.behind(player.motion, true); },
  become,
  /* the main button: whatever the prompt offers */
  act() {
    const n = S.near; if (S.mode === 'talk') return on.next(); if (S.mode !== 'walk' || !n) return;
    if (player.motion.seat) { player.motion.seat = null; S.near = null; return; }
    if (n.kind === 'person') talk(n.npc); else if (n.kind === 'vehicle') board(n.v); else if (n.kind === 'seat') { Object.assign(player.motion, { x: n.seat.x, y: n.seat.y, z: n.seat.z, yaw: n.seat.yaw, speed: 0, seat: n.seat }); }
  },
  emote(name) { if (S.mode !== 'walk') return; if (name === 'dance' || name === 'clap') { S.dance = S.t + (name === 'dance' ? 7 : 2.4); player.motion.action = name; } else me.anim.play(name); audio.gesture(name, null, audio.sexOf(S.me)); moods.mine(me.char, name, player.motion, npcs); },
  /* a face from the wheel; the camera comes round so that you can see it */
  express(name) { if (S.mode !== 'walk') return; document.getElementById('ui').classList.add('did-look', 'did-walk'); moods.mine(me.char, name, player.motion, npcs, true); camera.face(3.4); },
  next() { step(); }, choose(i) { step(i); }, leave() { endTalk(); },
  exitVehicle() { Drive.exit(); }, horn() { Drive.horn(); honk(); }, view() { Drive.cam.mode ^= 1; }, rescue() { Drive.rescue(); },
  look(dx, dy) { if (S.mode === 'walk' || S.mode === 'menu') camera.look(dx, dy); },
  zoom(k) { camera.zoom?.(k); },
  teleport(name) { const p = world.places?.[name]; if (p && S.mode === 'walk') { player.teleport({ ...p, seat: null, speed: 0 }); camera.state.yaw = p.yaw; camera.snap?.(); } },
  setTime(t) { world.setTime(t); store.set('time', t); }, setLook(k, v) { view.look.set(k, v); }, setQuality(q) { view.setQuality(q); store.set('picture', q); },
  pause(p) { S.paused = p; Drive.paused = p; },
  sound(vol) { Drive.vol = vol; store.set('vol', vol); },
};

/* ---------- talking ---------- */
function talk(npc) { const lines = TALK[npc.spot.id]; if (!lines) return; S.mode = 'talk'; S.talk = { npc, node: lines.start, part: 'start', all: lines, i: 0 }; player.motion.speed = 0; npc.talkTo(player.motion); camera.talk?.(player.motion, npc.motion); ui.setMode('talk'); say(); }
function say() {
  const { npc, node, i } = S.talk, l = node.say[i], mine = l.me, who = mine ? S.me : npc.spot.id, info = CAST.find(c => c.id === who), last = i === node.say.length - 1;
  moods.line((mine ? me : npc).char, l.mood || 'flat', l.act); if (l.act) (mine ? me.anim : npc).play?.(l.act);
  audio.gesture(l.act, null, audio.sexOf(who)); hush(); S.talk.voice = audio.say(who, `${npc.spot.id}.${S.talk.part}.${i}`);
  S.talk.speaker = mine ? me.char : npc.char; S.talk.until = S.t + Math.min(4, .6 + l.text.length * .045);
  ui.dialog({ id: who, name: info.name, tag: info.tag, text: l.text, choices: last && node.choices ? node.choices.map(c => c.text) : null, last: last && !node.choices });
}
/* the mouth follows a recorded voice, or moves by itself for as long as the line takes to say */
const hush = () => { S.talk?.voice?.stop(); if (S.talk) { S.talk.voice = null; S.talk.npc.char.face.mouth = me.char.face.mouth = null; } };
function speak() { const T = S.talk, f = T.speaker.face, v = T.voice; if (v) { f.mouth = v.mouth(); f.talk = v.level(); } else f.talk = S.t < T.until ? .5 + .5 * Math.sin(S.t * 17) * Math.sin(S.t * 7.3) : 0; }
function step(pick) {
  const T = S.talk; if (!T) return; hush(); T.npc.char.face.talk = me.char.face.talk = 0;
  if (T.i < T.node.say.length - 1) { T.i++; return say(); }
  if (T.node.choices) { if (pick === undefined) return; const c = T.node.choices[pick]; if (!c) return; if (c.toast) ui.toast(c.toast); if (!c.go) return endTalk(); T.node = T.all[c.go]; T.part = c.go; T.i = 0; return say(); }
  endTalk();
}
function endTalk() { if (!S.talk) return; hush(); const n = S.talk.npc; n.char.face.talk = me.char.face.talk = 0; moods.line(n.char, null); moods.line(me.char, null); n.endTalk(); camera.endTalk?.(); S.talk = null; S.mode = 'walk'; ui.closeDialog(); ui.setMode('walk'); }

/* ---------- vehicles ---------- */
function board(v) { if (v.lie > 0) return Drive.pickUp(v); player.motion.speed = 0; Drive.enter(v); S.mode = 'drive'; ui.setMode('drive', { kind: v.kind, name: v.spec.name }); ui.prompt(null); }
Drive.onExit = spot => { leave(me.char); player.teleport({ ...spot, speed: 0, seat: null }); camera.state.yaw = spot.yaw; camera.snap?.(); me.char.object.visible = true; S.mode = 'walk'; ui.setMode('walk'); };
Drive.onEvent = (k, d) => {
  if (k === 'crash' && d.hard > 4.5 && d.v === Drive.active) bam = d; /* a bump that throws nobody off gets its word here, a real crash in ride/ */
  if (k === 'thrown') { bam = null; S.mode = 'fall'; ui.prompt(null); ui.setMode('walk'); document.documentElement.classList.add('ow-fall'); ride.thrown(d, spot => { document.documentElement.classList.remove('ow-fall'); Drive.onExit(spot); camera.state.yaw = ride.yaw; }); }
  if (/^(burnout|drift|wheelie)$/.test(k)) setTimeout(() => { const n = document.getElementById('dvn'); if (n) n.className = ''; }); /* the score card already says it */
  if (k === 'burnout') ui.toast(`Burnout ${d.seconds.toFixed(1)} s`, 'score');
  if (k === 'drift') ui.toast(`Drift ${d.metres} m`, 'score'); if (k === 'wheelie') ui.toast(`Wheelie ${d.metres} m`, 'score'); };
/* the horn button and the H key belong to the vehicles' own controls: listen in, so that people hear it */
const honk = () => { if (S.mode === 'drive' && Drive.active) moods.honk(Drive.active, npcs); };
addEventListener('pointerdown', e => { if (e.target.closest?.('#dv .horn')) honk(); }, true); window.onHorn = honk; /* legacy/shim.js */

/* ---------- what is within reach ---------- */
function reach() {
  const m = player.motion; if (m.seat) return { kind: 'stand', label: 'Stand up' };
  let best = null, bd = 9; const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), take = (o, x, z, r, y = m.y) => { const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (d > r || Math.abs(y - m.y) > 1.5) return; const s = d - (dx * fx + dz * fz) / (d || 1) * .5; if (s < bd) { bd = s; best = o; } };
  for (const n of npcs) if (n.char.object.visible) take({ kind: 'person', npc: n, label: 'Talk', to: n.char.info.name }, n.motion.x, n.motion.z, 1.9, n.motion.y);
  for (const s of world.seats || []) if (!npcs.some(n => n.char.object.visible && Math.hypot(n.motion.x - s.x, n.motion.z - s.z) < .4)) take({ kind: 'seat', seat: s, label: 'Sit' }, s.x, s.z, 1);
  if (!best) { const v = Drive.near(m.x, m.y, m.z); if (v) best = { kind: 'vehicle', v, label: v.lie > 0 ? 'Pick up' : v.kind === 'car' ? 'Drive' : 'Ride', to: v.spec.name }; }
  return best;
}

/* ---------- each frame ---------- */
function update(dt) {
  S.dt = dt; if (S.paused) return audio.quiet(); S.t += dt; const cam = view.camera, m = player.motion; traffic.update(dt, m, npcs);
  Drive.update(dt);
  if (S.mode === 'fall') { ride.update(dt); ride.camera(dt, cam); if (ride.fall) { const f = ride.fall.focus; m.x = f[0]; m.y = ride.fall.spot?.y ?? f[1]; m.z = f[2]; } me.char.updateFace(dt); ui.prompt(null); }
  else if (S.mode === 'drive' && Drive.active) {
    const v = Drive.active; ride.camera(dt, cam); m.x = v.x; m.y = v.y; m.z = v.z; m.yaw = v.yaw; me.char.updateFace(dt); ui.drive?.({ kmh: kmh(), drift: v.slideM, wheelie: v.wheelieM });
  } else {
    ride.camera(dt, cam); if (S.mode === 'walk') { if (S.dance && (S.t > S.dance || m.speed > .3 || m.seat)) { S.dance = 0; m.action = null; } if (m.seat && Math.hypot(ui.input.x, ui.input.y) > .4) m.seat = null; player.update(dt, ui.input, camera.state.yaw, npcs); }
    if (S.talk) speak();
    me.anim.update(dt, m); camera.update(dt, m, cam);
    S.near = S.mode === 'walk' ? reach() : null; ui.prompt(S.near);
  }
  /* people too far away to make out are neither moved nor drawn */
  for (const n of npcs) { const away = Math.hypot(n.motion.x - cam.position.x, n.motion.z - cam.position.z) > 75; n.char.object.visible = n.spot.id !== S.me && !away; if (n.char.object.visible) n.update(dt, m, cam); }
  moods.update(dt, m, npcs, { want: S.mode === 'walk' ? Math.hypot(ui.input.x, ui.input.y) : 0, ride: S.mode === 'drive' ? Drive.active : null, menu: S.mode === 'menu' }); moods.of(me.char).m.hide = !me.char.object.visible || S.mode === 'drive' && Drive.cam.mode === 1;
  if (bam) { const v = bam.v, l = v.spec.long ? v.spec.long / 2 : 1; comic.show(bam.hard > 9 ? 'BAM!' : 'POW!', [v.x + Math.sin(v.yaw) * l, v.y + 1.3, v.z + Math.cos(v.yaw) * l], { size: .7, secs: .7 }); moods.feel(me.char, 'shock', 1.2); bam = null; } comic.tick(dt);
  frameUp(dt);
  audio.scene(dt, { camera: cam, me: { motion: m }, others: npcs.filter(n => n.char.object.visible).map(n => ({ id: n.spot.id, motion: n.motion })), inside: world.inside, driving: S.mode === 'drive', time: world.time });
  ui.setPlace(world.inside(m.x, m.z) ? 'cabin' : 'track'); world.update(dt, m, view.camera); view.focus.set(m.x, m.y, m.z); ui.update(dt, { motion: m, yaw: camera.state.yaw, vehicles: Drive.vehicles, npcs });
}
/* slides the picture so that the person stays in the part no panel covers */
const shift = { x: 0, y: 0 };
function frameUp(dt) {
  const c = view.camera, f = S.mode === 'menu' || S.mode === 'talk' ? ui.free() : { x: .5, y: S.mode === 'drive' && Drive.cam.mode !== 1 && innerWidth > innerHeight && innerHeight < 480 ? .42 : .5 }, k = 1 - Math.exp(-6 * dt), w = innerWidth, h = innerHeight;
  shift.x += (.5 - f.x - shift.x) * k; shift.y += (.5 - f.y - shift.y) * k;
  if (Math.abs(shift.x) + Math.abs(shift.y) > .002) c.setViewOffset(w, h, shift.x * w, shift.y * h, w, h); else if (c.view?.enabled) c.clearViewOffset();
}
const eye = [0, 0, 0], dir = new THREE.Vector3();
function draw() { const c = view.camera; c.updateMatrixWorld(); c.getWorldDirection(dir); eye[0] = c.position.x; eye[1] = c.position.y; eye[2] = c.position.z; R.view(eye, [dir.x, dir.y, dir.z], c.fov * Math.PI / 180); Drive.draw(player.motion, eye); ride.draw(R.env.night > .4); R.flush(); moods.marks.draw(c); comic.draw(c); view.render(S.dt || .016); }
function loop(now) { raf = requestAnimationFrame(loop); const raw = (now - then) / 1000; then = now; if (document.hidden) return; update(Math.min(raw, .05)); draw(); }

async function boot() {
  ui = createUI(document.getElementById('ui'), on); view = createView(canvas); R.attach(THREE, view.scene); moods = createMoods(view.scene); comic = createComic(view.scene);
  let a = 0, b = 0; const tell = () => ui.loading(a * .5 + b * .5);
  [world] = await Promise.all([createWorld(view, k => { a = k; tell(); }), loadCharacters(k => { b = k; tell(); })]);
  Drive.setWorld(world); for (const [k, x, z, yaw, col, y] of world.vehicles) Drive.add(k, x, z, yaw, col, y);
  traffic = createTraffic({ Drive, world, honk: v => traffic.hoot(v, window.Snd?.ctx, snd.vol, view.camera) });
  ride = createRide({ Drive, view, world, person: () => me.char, pose: { poseRider, poseDriver, leave, startFall }, dt: () => S.paused ? 0 : S.dt, sex: () => audio.sexOf(S.me), fx: { comic: (word, at, o) => comic.show(word, at, o?.kind === 'shout' ? { ...o, follow: me.char.bones.head } : o), face: (mood, secs, sign) => moods.feel(me.char, mood, secs, sign) } }); await ride.fleet.prepare(k => tell(.1 * k)); await comic.prepare(view.renderer);
  player = createPlayer(world); camera = createCamera(world);
  npcs = world.spots.map(s => { const c = createCharacter(s.id); view.scene.add(c.object); const n = createNpc(c, createAnimator(c), s, world); n.char = c; n.spot = s; moods.of(c, n); return n; });
  const saved = store.get('me', 'fresher'); become(CAST.some(c => c.id === saved) ? saved : 'fresher');
  world.setTime(store.get('time', world.time ?? 'dusk')); view.setQuality(store.get('picture', 'high')); Drive.vol = store.get('vol', .7);
  update(1 / 60); ui.ready({ cast: CAST, look: view.look, time: store.get('time', world.time ?? 'dusk'), quality: store.get('picture', 'high'), vol: Drive.vol, places: Object.keys(world.places || {}), roads: world.roads, drawn: view.drawn, touch: matchMedia('(pointer: coarse)').matches });
  window.PG = { comic, S, get traffic() { return traffic; }, on, moods, view, world, player, camera, ui, THREE, get me() { return me; }, get npcs() { return npcs; }, step(dt = 1 / 30, n = 1) { for (let i = 0; i < n; i++) update(dt); }, draw, info: () => ({ calls: view.renderer.info.render.calls, tris: view.renderer.info.render.triangles }), ready: true };
  if (!still) requestAnimationFrame(t => { then = t; loop(t); });
}
boot().catch(e => { console.error(e); const p = document.createElement('p'); p.style.cssText = 'position:fixed;inset:auto 20px 20px;font:600 16px system-ui;z-index:99'; p.textContent = 'This browser could not start the 3D view. Try the latest Chrome or Safari.'; document.body.append(p); });
