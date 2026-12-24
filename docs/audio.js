'use strict';
/* Office Wars ears: connects the sound engine (sound.js) to what happens in the game. Old short names still work. */
{ const map = { pop: 'click', good: 'good', bad: 'bad', whoosh: 'whoosh', hit: 'punch', key: 'key', chair: 'chair', ding: 'ding', thud: 'thud', splat: 'splat', beep: 'beepcensor' }; for (const k in map) if (typeof Snd[k] !== 'function') Snd[k] = () => Snd.play(map[k], null); }
/* phones keep sound locked until a finger leaves the screen, and lock it again after a call, so every tap may wake it */
for (const e of ['touchend', 'pointerup', 'mousedown', 'click', 'keydown']) addEventListener(e, () => Snd.start(), { capture: true, passive: true });
const surfaceOf = c => c.y > .3 ? 'desk' : ['B', 'A', 'cab', 'ops', 'tr1', 'tr2', 'secret'].includes(zoneAt(c.x, c.z)) ? 'carpet' : 'tile';
const BED = { B: 'B', A: 'A', caf: 'caf', lobby: 'lobby', lift: 'lobby', north: 'lobby', wash: 'wash', secret: 'secret' }, BEAT = Math.PI / 7.2;
let crowdT = 0, bedZone = '', slowWas = 1, danceOn = false, danceEnd = 0, danceFrom = 0, tenseT = 0, liftWas = 0, squeak = 0;
/* you hear from near your character's head, turned the way the camera looks; cut scenes are heard from the camera */
function earAt() { return S.phase !== 'play' && S.phase !== 'intro' || S.cine || S.film ? cam.eye : vLerp(cam.eye, [P.x, P.y + (P.sit > .5 ? 1.25 : 1.55), P.z], .6); }
/* every frame: where your ears are, which room you are in and who is busy near you */
function hear(dt) {
  const ear = earAt(), live = S.phase === 'play' || S.phase === 'intro', frozen = FROZEN.has(S.panel), z = live ? zoneAt(P.x, P.z) : zoneAt(ear[0], ear[2]), b = BED[z] || 'small';
  Snd.listen(ear, cam.dir); Snd.tick(dt); if (b !== bedZone) { bedZone = b; Snd.zone(b); }
  /* slow motion lowers the pitch and dulls the highs, but less than the picture slows, so hits keep their punch */
  const sl = S.phase === 'play' && !frozen ? .45 + .55 * clamp(S.slow, 0, 1) : 1; if (Math.abs(sl - slowWas) > .02 || sl === 1 && slowWas !== 1) { slowWas = sl; Snd.slow(sl); }
  /* the beat starts so that its kick lands when the dancers dip, waits while the game is paused, then goes on where it was */
  const dn = S.phase === 'play' && !frozen && S.dance > S.time; if (dn !== danceOn) { danceOn = dn; if (dn && S.dance !== danceEnd) { danceEnd = S.dance; danceFrom = S.time - ((S.time / BEAT - .5) % 1 + 1) % 1 * BEAT; } Snd.dance(dn, dn ? S.time - danceFrom : 0); }
  /* a trap that never went off must not leave the heartbeat running */
  if (Snd.state.tense) { if (S.phase !== 'play' || (tenseT += dt) > 6) Snd.tension(false); } else tenseT = 0;
  if (live && (S.lift > .02 && liftWas <= .02 || S.lift < .98 && liftWas >= .98) && Math.hypot(P.x - 8.4, P.z - 30.5) < 9) Snd.play('liftdoor', [8.36, 1.2, 30.5]); liftWas = live ? S.lift : 0;
  if (rat && live && !frozen && (squeak -= dt) < 0) { squeak = rand(.8, 3) * (rat.wild ? .5 : 1); if (dist(rat, P) < 9) Snd.play('rat', [rat.x, .1, rat.z]); }
  if ((crowdT -= dt) > 0) return; crowdT = .5; if (frozen) return; Snd.crowd(npcs.filter(n => n.act === 'type' || n.act === 'call' || n.act === 'mouse' || n.act === 'write').map(n => [n, Math.hypot(n.x - ear[0], n.z - ear[2])]).filter(x => x[1] < 16).sort((a, b) => a[1] - b[1]).slice(0, 24).map(([n]) => [n.x, 1.1, n.z, n.act === 'call' ? 'call' : 'type']));
}
