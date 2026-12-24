/* The people in the room: they mind their own business, look up when you come by, and turn round when you talk to them. */
import { solidsOf } from './solids.js';
import { setFloor } from './animator.js';
import { clamp, wrap, damp, Spring } from './math.js';
export function createNpc(char, animator, spot, world) {
  const S = solidsOf(world), sc = char.object.scale.y || 1, m = { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, speed: 0, turn: 0, lean: 0, air: false, action: spot.action || null, seat: spot.seat || null, look: null }, eye = { x: 0, y: 0, z: 0 }, turn = new Spring(9, .95), q = { x: 0, z: 0, nx: 0, nz: 0, hit: false };
  setFloor((x, z, y) => S.floor(x, z, y)); if (m.seat) { m.x = m.seat.x; m.z = m.seat.z; m.yaw = m.seat.yaw; m.y = m.seat.y; }
  const path = spot.path && spot.path.length > 1 ? spot.path : null; let leg = path ? 1 : 0, way = 1, pause = 0, mate = null, back = 0, notice = 0, rest = 2 + Math.random() * 4, greeted = 0, skip = 0, own = 0, waited = 0, gone = 0, heed = 0, awake = 0, turned = false, pace = (animator.per?.pace || .85) * sc;
  const see = p => { eye.x = p.x; eye.y = p.y + (p.seat ? (p.seat.h || .45) + .68 : 1.22); eye.z = p.z; m.look = eye; };
  const face = (yaw, dt, rate = 4.2) => { const a = wrap(yaw - m.yaw); turn.to(Math.abs(a) < .02 ? 0 : clamp(a * 4.5, -rate, rate), dt); let s = turn.x * dt; if (Math.abs(s) > Math.abs(a)) s = a; m.yaw = wrap(m.yaw + s); m.turn = s / dt; return Math.abs(a); };
  const api = {
    char, motion: m, spot, animator,
    update(dt, p, cam) {
      /* somebody right in front of the lens, or between it and you, dissolves out of the picture */
      if (cam) {
        const X = cam.position, ax = m.x - X.x, az = m.z - X.z, l = Math.hypot(ax, az), bx = p.x - X.x, bz = p.z - X.z, w = Math.hypot(bx, bz) || 1, on = (ax * bx + az * bz) / w, by = Math.abs(ax * bz - az * bx) / w, k = gone > .5 ? 1.18 : 1, up = X.y < m.y + 2.3;
        const c = up && p !== m && (l < .75 * k || !mate && on > 0 && (on < 1.25 * k && by < (.30 + on * .52) * k || on < Math.min(w - .12, 5) && by < .37 * k)); gone = clamp(gone + (c ? dt / .16 : -dt / .24), 0, 1); char.fade?.(gone);
      }
      /* far away: fewer, longer steps and no swinging hair */
      const far = cam ? Math.hypot(cam.position.x - m.x, cam.position.z - m.z) : 0, every = mate ? 1 : far > 45 ? 6 : far > 26 ? 3 : far > 14 ? 2 : 1; own += dt; if (++skip < every && far > 14) return; skip = 0; dt = Math.min(own, .1); own = 0;
      const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), level = Math.abs(p.y - m.y) < 1.2, a = Math.abs(wrap(Math.atan2(dx, dz) - m.yaw)); greeted -= dt; rest -= dt; awake -= dt;
      if (mate) {
        see(mate); m.speed = 0; const loud = char.face.talk > .05; m.action = m.seat ? (loud ? 'talk' : m.seat.kind === 'recline' ? null : null) : null; back = 0; if (!m.seat) face(Math.atan2(mate.x - m.x, mate.z - m.z), dt, 4.6); else m.turn = 0;
      } else {
        /* notices you: looks up, sometimes a nod or a wave */
        const busy = spot.action === 'sleep' && awake <= 0; if (heed > 0) { heed -= dt; see(p); notice = 0; rest = 3; } else if (notice > 0) { notice -= dt; see(p); if (notice <= 0 || d > 6 || !level) { notice = 0; m.look = null; rest = 3.5 + Math.random() * 6; } }
        else { m.look = null; if (!busy && level && rest <= 0 && d < (spot.action ? 3 : 4.2) && a < 1.9) { notice = 1.4 + Math.random() * 2.4; if (greeted <= 0 && d < 3.2 && a < 1.3 && !animator.busy) { greeted = 25 + Math.random() * 20; const r = Math.random(); if (r < .45) animator.play('nod'); else if (r < .7 && spot.action !== 'type') animator.play('wave'); } } }
        if (heed > 0 && !m.seat && d < 9) { go(dt, 0); if (turned) face(Math.atan2(dx, dz), dt, 6.5); m.action = turned ? null : spot.action || null; }
        else if (path && !m.seat) stroll(dt, p, d);
        else {
          /* back to the spot it came from, then on with it */
          const hx = spot.x - m.x, hz = spot.z - m.z, h = Math.hypot(hx, hz); if (!m.seat && h > .12) { const k = face(Math.atan2(hx, hz), dt, 5); go(dt, k < .9 ? Math.min(pace, h * 2.4) : 0); m.action = null; back = .3; }
          else { m.speed = 0; if (!m.seat) { const off = face(spot.yaw, dt, 3.6); if (off > .12) back = .25; } else m.turn = 0; back -= dt; m.action = back > 0 || awake > 0 && spot.action === 'sleep' ? null : spot.action || null; }
        }
      }
      animator.update(dt, m, far > 20 ? 2 : 0);
    },
    talkTo(p) { mate = p; notice = 0; turn.set(m.turn); }, endTalk() { mate = null; m.look = null; rest = 4; greeted = 30; back = .7; m.action = null; char.face.talk = 0; },
    /* looks at you for a while (turn: with the whole body); wake: a sleeper opens the eyes; nudge: a push from a shoulder */
    attend(secs, turn) { heed = Math.max(heed, secs); turned = !!turn; }, wake(secs) { awake = secs; }, get asleep() { return spot.action === 'sleep' && awake <= 0 && !mate; },
    nudge(dx, dz) { if (m.seat || mate) return; q.x = m.x + dx; q.z = m.z + dz; S.push(q, .2, m.y, 1.5); const g = S.floor(q.x, q.z, m.y); if (g !== null && Math.abs(g - m.y) < .2) { m.x = q.x; m.z = q.z; } },
    play(name) { return animator.play(name); }, react(name = 'nod') { return animator.play(name); }, get talking() { return !!mate; },
  };
  function go(dt, want) { m.speed = damp(m.speed, want, want > m.speed ? 4 : 7, dt); if (m.speed < .02 && !want) m.speed = 0; q.x = m.x + Math.sin(m.yaw) * m.speed * dt; q.z = m.z + Math.cos(m.yaw) * m.speed * dt; S.push(q, .2, m.y, 1.5); m.x = q.x; m.z = q.z; const g = S.floor(m.x, m.z, m.y); if (g !== null && Math.abs(g - m.y) < .35) m.y = g; }
  function stroll(dt, p, d) {
    const t = path[leg], tx = t[0] - m.x, tz = t[1] - m.z, l = Math.hypot(tx, tz); m.action = null; if (pause > 0) { pause -= dt; go(dt, 0); m.turn *= Math.exp(-8 * dt); m.action = pause > .6 && pause < 90 ? spot.action || null : null; return; }
    if (l < .28) { const ring = path.length > 2 && Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) < 3; if (ring) leg = (leg + 1) % path.length; else { if (leg + way >= path.length || leg + way < 0) { way = -way; pause = 2 + Math.random() * 5; } leg += way; } return; }
    const near = d < 1.1 && Math.abs(wrap(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw)) < 1.1 && Math.abs(p.y - m.y) < 1.2; /* somebody in the way: wait, then go round */ waited = near ? waited + dt : Math.max(0, waited - dt * .3);
    const k = face(Math.atan2(tx, tz) + (near && waited > 2.5 ? .9 : 0), dt, 3.4); go(dt, near && waited < 2.5 ? 0 : k > 1.1 ? 0 : pace * clamp(1.2 - k, .3, 1) * Math.min(1, .35 + l));
  }
  return api;
}
