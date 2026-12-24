/* The playground: puts the view, the world, the people, the movement, the vehicles and the interface together. */
import * as THREE from 'three';
import { createView } from './render/index.js';
import { createWorld } from './world/index.js';
import { loadCharacters, createCharacter } from './chars/index.js';
import { CAST, EYE } from './chars/rig.js';
import { createAnimator, createPlayer, createCamera, createNpc, poseRider, poseDriver, leave, warmRide, startFall } from './move/index.js';
import { createRide } from '../ride/game.js';
import { createUI } from './ui/index.js';
import { TALK } from './talk.js';
import * as audio from './audio.js';

const canvas = document.getElementById('c'), still = location.search.includes('still'), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('owpg2.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('owpg2.' + k, JSON.stringify(v)); } catch { } } };
const S = { mode: 'menu', t: 0, me: null, near: null, talk: null, paused: false };
let ride, view, world, ui, me, player, camera, npcs = [], raf = 0, then = 0;
const kmh = () => Math.round(Drive.kmh);

const person = id => { const c = createCharacter(id); for (const k in c.props) c.props[k].castShadow = false; return c; };
function become(id) {
  const old = S.me; if (id === old) return; S.me = id; store.set('me', id); me?.char.dispose();
  const char = person(id); view.scene.add(char.object); me = { char, anim: createAnimator(char) }; player.motion.h = char.info.h || 1; me.anim.update(1 / 60, player.motion); ui.setCharacter(id); warmRide(char, view);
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
  /* a gesture, or only a face: 'face:blush' */
  emote(name) {
    if (S.mode !== 'walk') return; const only = name.startsWith('face:'), k = only ? name.slice(5) : name; feel(only ? k : FEEL[k], only ? 4.5 : k === 'dance' ? 7 : 2.4); if (!only) { if (k === 'dance') { if (!player.motion.seat) { player.motion.action = 'dance'; S.dance = 7; } } else me.anim.play(k); audio.gesture(k, null, audio.sexOf(S.me)); }
    const m = player.motion; for (const n of npcs) if (n.char.object.visible) { const x = n.motion.x - m.x, z = n.motion.z - m.z, d = Math.hypot(x, z); if (d < 4.5 && (d < 1.6 || (x * Math.sin(m.yaw) + z * Math.cos(m.yaw)) / d > .2)) n.hear(k); }
  },
  next() { step(); }, choose(i) { step(i); }, leave() { endTalk(); },
  exitVehicle() { Drive.exit(); }, horn() { Drive.horn(); }, view() { Drive.cam.mode ^= 1; }, rescue() { Drive.rescue(); },
  look(dx, dy) { if (S.mode === 'walk' || S.mode === 'menu') camera.look(dx, dy); },
  zoom(k) { camera.zoom?.(k); },
  teleport(name) { const p = world.places?.[name]; if (p && S.mode === 'walk') { player.teleport({ ...p, seat: null, speed: 0 }); camera.state.yaw = p.yaw; camera.snap?.(); } },
  setTime(t) { world.setTime(t); store.set('time', t); }, setLook(k, v) { view.look.set(k, v); }, setQuality(q) { view.setQuality(q); store.set('quality', q); },
  pause(p) { S.paused = p; Drive.paused = p; },
  sound(vol) { Drive.vol = vol; store.set('vol', vol); },
};

/* ---------- the player's own face ---------- */
const FEEL = { wave: 'smile', laugh: 'laugh', nod: 'smile', shrug: 'worried', facepalm: 'worried', cheer: 'excited', namaste: 'smile', think: 'thinking', dance: 'excited', clap: 'smile', point: 'flat' };
function feel(mood, t) { S.mood = mood || 'flat'; S.moodT = t; }

/* ---------- talking ---------- */
function talk(npc) { const lines = TALK[npc.spot.id]; if (!lines) return; S.mode = 'talk'; S.talk = { npc, node: lines.start, part: 'start', all: lines, i: 0 }; player.motion.speed = 0; player.motion.action = null; S.dance = 0; npc.talkTo(player.motion); camera.talk?.(player.motion, npc.motion); ui.setMode('talk'); say(); }
function say() {
  const { npc, node, i } = S.talk, l = node.say[i], mine = l.me, who = mine ? S.me : npc.spot.id, info = CAST.find(c => c.id === who), last = i === node.say.length - 1;
  if (mine) me.char.face.mood = l.mood || 'flat'; else npc.say(l.mood); if (l.act) (mine ? me.anim : npc).play?.(l.act);
  camera.speak?.(mine ? 'a' : 'b'); S.talk.speaker = mine ? me.char : npc.char; S.talk.until = S.t + Math.min(4, .6 + l.text.length * .045);
  /* a recorded voice, when there is one: speaker, 'person.part.line' */
  hush(); S.talk.voice = audio.say(who, `${npc.spot.id}.${S.talk.part}.${i}`); audio.gesture(l.act, null, audio.sexOf(who));
  ui.dialog({ id: who, name: info.name, tag: info.tag, text: l.text, choices: last && node.choices ? node.choices.map(c => c.text) : null, last: last && !node.choices });
}
const hush = () => { const v = S.talk?.voice; if (v) { S.talk.voice = null; try { v.stop?.(); } catch { } } if (me) me.char.face.mouth = null; if (S.talk) S.talk.npc.char.face.mouth = null; };
/* the mouth follows the voice, or moves by itself for as long as the line takes to say */
function speak() {
  const T = S.talk, f = T.speaker.face, v = T.voice; if (v) { f.mouth = v.mouth?.() || null; f.talk = Math.max(0, Math.min(1, v.level?.() || 0)); return; }
  f.talk = S.t < T.until ? .5 + .5 * Math.sin(S.t * 17) * Math.sin(S.t * 7.3) : 0;
}
/* both stand at a comfortable distance and look at each other */
function stance(dt) {
  const m = player.motion, o = S.talk.npc.motion, dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(Math.sin(Math.atan2(dx, dz) - m.yaw), Math.cos(Math.atan2(dx, dz) - m.yaw)); let v = 0; (S.eyeTo ||= { x: 0, y: 0, z: 0 }); S.eyeTo.x = o.x; S.eyeTo.z = o.z; S.eyeTo.y = o.y + (o.seat ? (o.seat.h || .45) + .68 : EYE * (o.h || 1) - .02); m.look = S.eyeTo;
  if (m.seat) return; const s = Math.sign(a) * Math.min(Math.abs(a), dt * Math.min(5, .6 + Math.abs(a) * 5)); m.yaw += s; m.turn = s / (dt || 1);
  if (d < 1.12) { v = Math.min(.8, (1.15 - d) * 4); const x = m.x - dx / d * v * dt, z = m.z - dz / d * v * dt; if (player.solids.free(x, z, .23, m.y, 1.6)) { m.x = x; m.z = z; } else v = 0; } m.speed = v;
}
function step(pick) {
  const T = S.talk; if (!T) return; hush(); T.npc.char.face.talk = me.char.face.talk = 0;
  if (T.i < T.node.say.length - 1) { T.i++; return say(); }
  if (T.node.choices) { if (pick === undefined) return; const c = T.node.choices[pick]; if (!c) return; if (c.toast) ui.toast(c.toast); if (!c.go) return endTalk(); T.node = T.all[c.go]; T.part = c.go; T.i = 0; return say(); }
  endTalk();
}
function endTalk() { if (!S.talk) return; hush(); const n = S.talk.npc; n.char.face.talk = me.char.face.talk = 0; me.char.face.mood = 'flat'; player.motion.look = null; player.motion.speed = 0; me.char.object.visible = true; n.endTalk(); camera.endTalk?.(); S.talk = null; S.mode = 'walk'; ui.closeDialog(); ui.setMode('walk'); }

/* ---------- vehicles ---------- */
function board(v) { if (v.lie > 0) return Drive.pickUp(v); player.motion.speed = 0; Drive.enter(v); S.mode = 'drive'; ui.setMode('drive', { kind: v.kind, name: v.spec.name }); ui.prompt(null); }
Drive.onExit = spot => { leave(me.char); player.teleport({ ...spot, speed: 0, seat: null }); camera.state.yaw = spot.yaw; camera.snap?.(); me.char.object.visible = true; S.mode = 'walk'; ui.setMode('walk'); };
Drive.onEvent = (k, d) => {
  if (k === 'thrown') { S.mode = 'fall'; ui.prompt(null); ui.setMode('walk'); ride.thrown(d, spot => { Drive.onExit(spot); camera.state.yaw = ride.yaw; }); }
  if (k === 'burnout') ui.toast(`Burnout ${d.seconds.toFixed(1)} s`, 'score');
  if (k === 'drift') ui.toast(`Drift ${d.metres} m`, 'score'); if (k === 'wheelie') ui.toast(`Wheelie ${d.metres} m`, 'score'); };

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
  S.dt = dt; if (S.paused) return audio.quiet(); S.t += dt; const cam = view.camera, m = player.motion;
  Drive.update(dt);
  if (S.mode === 'fall') { ride.update(dt); ride.camera(dt, cam); if (ride.fall) { const f = ride.fall.focus; m.x = f[0]; m.y = ride.fall.spot?.y ?? f[1]; m.z = f[2]; } me.char.updateFace(dt); ui.prompt(null); }
  else if (S.mode === 'drive' && Drive.active) {
    const v = Drive.active; ride.camera(dt, cam); m.x = v.x; m.y = v.y; m.z = v.z; m.yaw = v.yaw; me.char.updateFace(dt); ui.drive?.({ kmh: kmh(), drift: v.slideM, wheelie: v.wheelieM });
  } else {
    ride.camera(dt, cam); if (S.mode === 'walk') { if (m.seat && Math.hypot(ui.input.x, ui.input.y) > .4) m.seat = null; player.update(dt, ui.input, camera.state.yaw, npcs); }
    if (S.talk) { stance(dt); speak(); } else { S.moodT = (S.moodT || 0) - dt; me.char.face.mood = S.moodT > 0 ? S.mood : 'flat'; if (S.dance > 0) { S.dance -= dt; if (S.dance <= 0 || m.speed > .3 || m.air) { S.dance = 0; m.action = null; } } }
    me.anim.update(dt, m); camera.update(dt, m, cam);
    if (S.talk) { (S.lens ||= { k: 1, dist: 2 }).dist = camera.state.focus || 2; view.portrait = S.lens; } else view.portrait = null;
    S.near = S.mode === 'walk' ? reach() : null; ui.prompt(S.near);
  }
  /* people too far away to make out are neither moved nor drawn */
  m.rush = S.mode === 'drive' && Drive.active ? Math.hypot(Drive.active.vx || 0, Drive.active.vz || 0) : 0;
  for (const n of npcs) { const away = Math.hypot(n.motion.x - cam.position.x, n.motion.z - cam.position.z) > 75; n.char.object.visible = n.spot.id !== S.me && !away; if (n.char.object.visible) { n.update(dt, m, cam); /* a phone or a mug in the hand is not worth a draw from across the room */ if (Math.hypot(n.motion.x - cam.position.x, n.motion.z - cam.position.z) > 13) for (const k in n.char.props) n.char.props[k].visible = false; } }
  /* in a talk nobody but the speaker stands right at the lens */
  if (S.talk) { const near = c => Math.hypot(c.object.position.x - cam.position.x, c.object.position.z - cam.position.z) < 1.25; for (const n of npcs) if (n.char !== S.talk.speaker && n.char.object.visible && near(n.char)) n.char.object.visible = false; me.char.object.visible = me.char === S.talk.speaker || !near(me.char); }
  frameUp(dt);
  audio.scene(dt, { camera: cam, me: { motion: m }, others: npcs.filter(n => n.char.object.visible).map(n => ({ id: n.spot.id, motion: n.motion })), inside: world.inside, driving: S.mode === 'drive', time: world.time });
  ui.setPlace(world.inside(m.x, m.z) ? 'cabin' : 'track'); world.update(dt, m, view.camera); view.focus.set(m.x, m.y, m.z); ui.update(dt, { motion: m, yaw: camera.state.yaw, vehicles: Drive.vehicles, npcs });
}
/* slides the picture so that the person stays in the part no panel covers */
const shift = { x: 0, y: 0 };
function frameUp(dt) {
  const c = view.camera, f = S.mode === 'menu' || S.mode === 'talk' ? ui.free() : { x: .5, y: .5 }, k = 1 - Math.exp(-6 * dt), w = innerWidth, h = innerHeight;
  shift.x += (.5 - f.x - shift.x) * k; shift.y += (.5 - f.y - shift.y) * k;
  if (Math.abs(shift.x) + Math.abs(shift.y) > .002) c.setViewOffset(w, h, shift.x * w, shift.y * h, w, h); else if (c.view?.enabled) c.clearViewOffset();
}
const eye = [0, 0, 0], dir = new THREE.Vector3();
function draw() { const c = view.camera; c.updateMatrixWorld(); c.getWorldDirection(dir); eye[0] = c.position.x; eye[1] = c.position.y; eye[2] = c.position.z; R.view(eye, [dir.x, dir.y, dir.z], c.fov * Math.PI / 180); Drive.draw(player.motion, eye); ride.draw(R.env.night > .4); R.flush(); view.render(S.dt || .016); }
function loop(now) { raf = requestAnimationFrame(loop); const raw = (now - then) / 1000; then = now; if (document.hidden) return; update(Math.min(raw, .05)); draw(); view.pace?.(raw); }

async function boot() {
  ui = createUI(document.getElementById('ui'), on); view = createView(canvas); R.attach(THREE, view.scene);
  let a = 0, b = 0; const tell = (more = 0) => ui.loading(a * .38 + b * .38 + more);
  [world] = await Promise.all([createWorld(view, k => { a = k; tell(); }), loadCharacters(k => { b = k; tell(); })]);
  Drive.setWorld(world); for (const [k, x, z, yaw, col, y] of world.vehicles) Drive.add(k, x, z, yaw, col, y);
  ride = createRide({ Drive, view, world, person: () => me.char, pose: { poseRider, poseDriver, leave, startFall }, dt: () => S.paused ? 0 : S.dt }); await ride.fleet.prepare(k => tell(.1 * k));
  player = createPlayer(world); camera = createCamera(world);
  let done = 0; for (const s of world.spots) { const c = person(s.id); view.scene.add(c.object); const n = createNpc(c, createAnimator(c), s, world); n.char = c; n.spot = s; n.onBump = k => { if (k < 2 || S.t < (S.said || 0)) return; S.said = S.t + 5; const L = k === 2 ? ['Is there a problem?', 'Careful, please.', 'There is a whole corridor.'] : ['Watch where you walk.', 'That is enough.', 'This is going in an email.']; ui.toast(`${c.info.name}: ${L[Math.random() * L.length | 0]}`, 'mood'); }; npcs.push(n); if (++done % 2 === 0) { tell(.2 * done / world.spots.length); await new Promise(r => setTimeout(r)); } }
  const saved = store.get('me', 'fresher'); become(CAST.some(c => c.id === saved) ? saved : 'fresher');
  world.setTime(store.get('time', world.time ?? 'dusk')); view.setQuality(store.get('quality', 'auto')); Drive.vol = store.get('vol', .7);
  update(1 / 60); ui.ready({ cast: CAST, look: view.look, time: store.get('time', world.time ?? 'dusk'), quality: store.get('quality', 'auto'), vol: Drive.vol, places: Object.keys(world.places || {}), roads: world.roads, touch: matchMedia('(pointer: coarse)').matches });
  window.PG = { S, on, view, world, player, camera, ui, THREE, get me() { return me; }, get npcs() { return npcs; }, step(dt = 1 / 30, n = 1) { for (let i = 0; i < n; i++) update(dt); }, draw, info: () => ({ calls: view.renderer.info.render.calls, tris: view.renderer.info.render.triangles }), ready: true };
  if (!still) requestAnimationFrame(t => { then = t; loop(t); });
}
boot().catch(e => { console.error(e); const p = document.createElement('p'); p.style.cssText = 'position:fixed;inset:auto 20px 20px;font:600 16px system-ui;z-index:99'; p.textContent = 'This browser could not start the 3D view. Try the latest Chrome or Safari.'; document.body.append(p); });
