/* The people in the room: they mind their own business, look up when you come by, and turn round when you talk to them. */
import { solidsOf } from './solids.js';
import { setFloor } from './animator.js';
import { EYE } from '../chars/rig.js';
import { clamp, wrap, damp, Spring } from './math.js';
/* what a face does while its owner is busy; new names the face does not know yet are shown as flat */
const REST = { type: ['flat', 'thinking', 'flat', 'worried'], phone: ['smile', 'flat', 'laugh', 'smug'], drink: ['smile', 'flat', 'smug'], cross: ['flat', 'thinking', 'smug'], call: ['smile', 'worried', 'thinking', 'flat'], sleep: ['sleepy'], '': ['flat', 'smile', 'thinking'] };
const OWN = { survivor: ['sleepy', 'worried', 'flat'], fresher: ['smile', 'excited', 'worried'], gamer: ['flat', 'excited', 'thinking', 'flat'], achiever: ['thinking', 'smile', 'flat'], traditional: ['smile', 'flat', 'thinking'] };
/* being looked at for long: most turn shy, some enjoy it */
const VAIN = { uncle: 'smug', bro: 'smug', fashionista: 'smug', hr: 'thinking' }, room = [];
/* what they do when the player makes a gesture close by: [mood, seconds, answer] */
const ECHO = { wave: ['smile', 2.6, 'wave'], namaste: ['smile', 2.6, 'namaste'], laugh: ['laugh', 2.4], dance: ['laugh', 3.2, 'clap'], cheer: ['excited', 2.4, 'clap'], clap: ['smile', 2.2], facepalm: ['worried', 2], point: ['disgust', 1.8], blush: ['smile', 2.2], smile: ['smile', 2.4], angry: ['worried', 2.4], sad: ['worried', 2.6], shock: ['shock', 1.2], smug: ['disgust', 1.6], excited: ['smile', 2.2] };
export function createNpc(char, animator, spot, world) {
  const S = solidsOf(world), sc = char.object.scale.y || 1, m = { h: char.info?.h || 1, x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, speed: 0, turn: 0, lean: 0, air: false, action: spot.action || null, seat: spot.seat || null, look: null }, eye = { x: 0, y: 0, z: 0 }, turn = new Spring(9, .95), q = { x: 0, z: 0, nx: 0, nz: 0, hit: false };
  setFloor((x, z, y) => S.floor(x, z, y)); if (m.seat) { m.x = m.seat.x; m.z = m.seat.z; m.yaw = m.seat.yaw; m.y = m.seat.y; }
  const path = spot.path && spot.path.length > 1 ? spot.path : null; let leg = path ? 1 : 0, way = 1, pause = 0, mate = null, back = 0, notice = 0, rest = 2 + Math.random() * 4, greeted = 0, skip = 0, own = 0, waited = 0, gone = false, pace = (animator.per?.pace || .85) * sc;
  const see = p => { eye.x = p.x; eye.y = p.y + (p.seat ? (p.seat.h || .45) + .68 : EYE * (p.h || 1) - .02); eye.z = p.z; m.look = eye; };
  const face = (yaw, dt, rate = 4.2) => { const a = wrap(yaw - m.yaw); turn.to(Math.abs(a) < .02 ? 0 : clamp(a * 4.5, -rate, rate), dt); let s = turn.x * dt; if (Math.abs(s) > Math.abs(a)) s = a; m.yaw = wrap(m.yaw + s); m.turn = s / dt; return Math.abs(a); };
  /* ---------- feelings: a short reaction first, then the line being said, then the face at rest ---------- */
  let mood = 'flat', moodT = 0, then = null, temper = 0, irk = 0, last = 9, gaze = 0, shy = 0, pass = 0, line = null, restMood = 'flat', restT = 0, chat = 3 + Math.random() * 9, mateT = 0, pal = null; const mine = OWN[spot.id] || REST[spot.action || ''] || REST[''];
  const express = (k, t, next, nt) => { mood = k; moodT = t; then = next ? [next, nt] : null; };
  function bumped(p) {
    temper = Math.min(4, temper + (p.speed > 2.8 ? 1.5 : 1)); const n = Math.ceil(temper - .25), asleep = spot.action === 'sleep'; animator.sq.v -= .35; animator.lean.v += clamp((p.speed || 1) * .28, .3, 1) * (Math.abs(wrap(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw)) < 1.6 ? -1 : 1); gaze = 0;
    if (n <= 1) { asleep ? express('shock', .9, 'disgust', 2) : express('disgust', 2.4); irk = 1.7; } else if (n === 2) { express('angry', 3.6); irk = 3; if (!animator.busy) animator.play('shrug'); } else { express('furious', 5.5, 'angry', 3); irk = 4.6; animator.play(spot.action === 'call' ? 'facepalm' : 'point'); }
    api.onBump?.(n);
  }
  function feel(dt, p, d, level, a) {
    moodT -= dt; if (moodT <= 0 && then) { mood = then[0]; moodT = then[1]; then = null; } temper = Math.max(0, temper - dt / 20); irk -= dt; pass -= dt; shy -= dt; if ((restT -= dt) < 0) { restT = 4 + Math.random() * 8; restMood = mine[Math.random() * mine.length | 0]; }
    const rush = p.rush || 0, asleep = spot.action === 'sleep'; if (p !== m && !mate && level) {
      if (!rush && !p.seat && d < .47 && last >= .47 && p.speed > .3) bumped(p);
      else if (pass <= 0 && (rush > 5 ? d < 3.4 : p.speed > 3.4 && d < 1.2)) { pass = 5; if (rush) temper = Math.min(4, temper + .6); if (!asleep) { express('shock', .9, temper > 1.4 ? 'angry' : 'disgust', 2); notice = 2.4; } }
      const seen = !rush && !p.seat && !asleep && d < 2.3 && a < 1.5 && p.speed < .1 && Math.abs(wrap(Math.atan2(m.x - p.x, m.z - p.z) - p.yaw)) < .32; const g = gaze; gaze = seen ? gaze + dt : Math.max(0, gaze - dt * 2);
      if (g < 4 && gaze >= 4 && shy <= 0) { shy = 25; notice = 1.1; express(VAIN[spot.id] || 'blush', 3.4); } else if (g < 11 && gaze >= 11) express('worried', 3); else if (g < 18 && gaze >= 18) { express('angry', 3); irk = 2; }
    }
    last = d;
    /* a word with whoever is near */
    mateT -= dt; if (mateT <= 0) pal = null; if ((chat -= dt) < 0) { chat = 7 + Math.random() * 12; if (!mate && !asleep && moodT <= 0) for (const o of room) if (o !== api && o.char.object.visible && o.spot.action !== 'sleep' && !o.talking && Math.hypot(o.motion.x - m.x, o.motion.z - m.z) < 2.7) { const k = Math.random() < .45 ? 'laugh' : 'smile'; api.join(o, k); o.join(api, k); break; } }
    char.face.mood = moodT > 0 ? mood : mate ? line && line !== 'flat' ? line : temper > 1.6 ? 'angry' : 'flat' : restMood;
  }
  const api = {
    char, motion: m, spot, animator,
    update(dt, p, cam) {
      if (cam) { const X = cam.position, ax = m.x - X.x, az = m.z - X.z, l = Math.hypot(ax, az), bx = p.x - X.x, bz = p.z - X.z, w = Math.hypot(bx, bz) || 1, on = (ax * bx + az * bz) / w, by = Math.abs(ax * bz - az * bx) / w, k = gone ? 1.2 : 1, c = X.y < m.y + 2.1 && (l < .6 * k || !mate && p !== m && on > 0 && on < 1.3 * k && on < w - .2 && by < .42 * k); if (c !== gone) { gone = c; for (const o of char.object.children) o.visible = !c; } } /* a head right in front of the lens, or between it and you, steps out of the picture */
      /* far away: fewer, longer steps and no swinging hair */
      const far = cam ? Math.hypot(cam.position.x - m.x, cam.position.z - m.z) : 0, every = mate ? 1 : far > 45 ? 6 : far > 26 ? 3 : far > 14 ? 2 : 1; own += dt; if (++skip < every && far > 14) return; skip = 0; dt = Math.min(own, .1); own = 0;
      const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), level = Math.abs(p.y - m.y) < 1.2, a = Math.abs(wrap(Math.atan2(dx, dz) - m.yaw)); greeted -= dt; rest -= dt; feel(dt, p, d, level, a);
      if (mate) {
        see(mate); m.speed = 0; const loud = char.face.talk > .05; m.action = m.seat ? (loud ? 'talk' : m.seat.kind === 'recline' ? null : null) : null; back = 0; if (!m.seat) face(Math.atan2(mate.x - m.x, mate.z - m.z), dt, 4.6); else m.turn = 0;
      } else {
        /* notices you: looks up, sometimes a nod or a wave */
        const busy = spot.action === 'sleep'; if (notice > 0) { notice -= dt; see(p); if (notice <= 0 || d > 6 || !level) { notice = 0; m.look = null; rest = 3.5 + Math.random() * 6; } }
        else { m.look = null; if (pal) see(pal.motion); if (!busy && level && rest <= 0 && d < (spot.action ? 3 : 4.2) && a < 1.9) { notice = 1.4 + Math.random() * 2.4; if (greeted <= 0 && d < 3.2 && a < 1.3 && !animator.busy) { greeted = 25 + Math.random() * 20; if (temper > 1) express('disgust', 1.6); else { express('smile', 2.6); const r = Math.random(); if (r < .45) animator.play('nod'); else if (r < .7 && spot.action !== 'type') animator.play('wave'); } } } }
        if (irk > 0 && level && d < 5) { see(p); m.speed = 0; if (!m.seat) { face(Math.atan2(dx, dz), dt, 5); m.action = temper > 1.2 ? 'hips' : null; back = .6; } else m.turn = 0; }
        else if (path && !m.seat) stroll(dt, p, d);
        else {
          /* back to the spot it came from, then on with it */
          const hx = spot.x - m.x, hz = spot.z - m.z, h = Math.hypot(hx, hz); if (!m.seat && h > .12) { const k = face(Math.atan2(hx, hz), dt, 5); go(dt, k < .9 ? Math.min(pace, h * 2.4) : 0); m.action = null; back = .3; }
          else { m.speed = 0; if (!m.seat) { const off = face(spot.yaw, dt, 3.6); if (off > .12) back = .25; } else m.turn = 0; back -= dt; m.action = back > 0 ? null : spot.action || null; }
        }
      }
      animator.update(dt, m, far > 20 ? 2 : 0);
    },
    talkTo(p) { mate = p; line = null; gaze = irk = 0; pal = null; if (spot.action === 'type' || spot.action === 'call') express('disgust', .9); else if (spot.action === 'sleep') express('shock', .7, 'sleepy', 1); else moodT = 0; notice = 0; turn.set(m.turn); }, endTalk() { mate = null; line = null; m.look = null; rest = 4; greeted = 30; back = .7; m.action = null; char.face.talk = 0; },
    say(k) { line = k || 'flat'; }, express, onBump: null, get temper() { return temper; },
    /* smiles or laughs along with a neighbour */
    join(o, k) { pal = o; mateT = 2.2 + Math.random(); if (moodT <= 0) express(k, mateT); if (k === 'laugh' && !animator.busy && !m.action && !m.seat && Math.random() < .4) animator.play('laugh'); },
    /* the player did something in front of them */
    hear(name) { const e = ECHO[name]; if (!e || mate || spot.action === 'sleep') return; if (temper > 1.4) return express('angry', 1.8); express(e[0], e[1]); notice = e[1]; if (e[2] && !animator.busy && spot.action !== 'type' && spot.action !== 'call' && Math.random() < .75) animator.play(e[2]); },
    play(name) { return animator.play(name); }, react(name = 'nod') { return animator.play(name); }, get talking() { return !!mate; },
  };
  function go(dt, want) { m.speed = damp(m.speed, want, want > m.speed ? 4 : 7, dt); if (m.speed < .02 && !want) m.speed = 0; q.x = m.x + Math.sin(m.yaw) * m.speed * dt; q.z = m.z + Math.cos(m.yaw) * m.speed * dt; S.push(q, .2, m.y, 1.5); m.x = q.x; m.z = q.z; const g = S.floor(m.x, m.z, m.y); if (g !== null && Math.abs(g - m.y) < .35) m.y = g; }
  function stroll(dt, p, d) {
    const t = path[leg], tx = t[0] - m.x, tz = t[1] - m.z, l = Math.hypot(tx, tz); m.action = null; if (pause > 0) { pause -= dt; go(dt, 0); m.turn *= Math.exp(-8 * dt); m.action = pause > .6 && pause < 90 ? spot.action || null : null; return; }
    if (l < .28) { const ring = path.length > 2 && Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) < 3; if (ring) leg = (leg + 1) % path.length; else { if (leg + way >= path.length || leg + way < 0) { way = -way; pause = 2 + Math.random() * 5; } leg += way; } return; }
    const near = d < 1.1 && Math.abs(wrap(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw)) < 1.1 && Math.abs(p.y - m.y) < 1.2; /* somebody in the way: wait, then go round */ waited = near ? waited + dt : Math.max(0, waited - dt * .3);
    const k = face(Math.atan2(tx, tz) + (near && waited > 2.5 ? .9 : 0), dt, 3.4); go(dt, near && waited < 2.5 ? 0 : k > 1.1 ? 0 : pace * clamp(1.2 - k, .3, 1) * Math.min(1, .35 + l));
  }
  room.push(api); return api;
}
