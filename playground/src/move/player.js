/* The person you steer. The stick decides where to go relative to the camera; the body has weight, but answers within a tenth of a second. */
import { solidsOf, shape } from './solids.js';
import { setFloor } from './animator.js';
import { clamp, wrap, smooth, Spring, lerp } from './math.js';
export const SPEED = { stroll: 1.05, jog: 2.5, run: 4.5 };
const R = .22, TALL = 1.5, GRAV = 11.5, JUMP = 3.35, STEP = .3;

export function createPlayer(world) {
  const S = solidsOf(world); setFloor((x, z, y) => S.floor(x, z, y));
  const m = { x: world.spawn.x, y: world.spawn.y, z: world.spawn.z, yaw: world.spawn.yaw, speed: 0, turn: 0, lean: 0, air: false, vy: 0, crouch: 0, action: null, seat: null, look: null }, p = { x: 0, z: 0, nx: 0, nz: 0, hit: false }, others = [], pool = [], spin = new Spring(13, .95);
  let vx = 0, vz = 0, was = null, hold = 0, wish = 0, ready = 0, held = false, stuck = 0, off = 0, safeX = m.x, safeZ = m.z, safeY = m.y;
  const body = i => pool[i] || (pool[i] = { x: 0, z: 0, hx: 0, hz: 0, c: 1, s: 0, y0: 0, y1: 0 }), round = [];
  /* people and vehicles near enough to bump into */
  function around(npcs) {
    others.length = 0; let k = 0, r = 0; const V = globalThis.Drive?.vehicles; if (V) for (const v of V) if (Math.abs(v.x - m.x) < 2 + v.spec.long && Math.abs(v.z - m.z) < 2 + v.spec.long) { const q = body(k++); q.x = v.x; q.z = v.z; q.hx = v.spec.side; q.hz = v.spec.long; q.c = Math.cos(v.yaw); q.s = Math.sin(v.yaw); q.y0 = v.y; q.y1 = v.y + (v.spec.height || 1.2); others.push(q); }
    if (npcs) for (const n of npcs) { const o = n.motion; if (!o || o === m || n.char && !n.char.object.visible || Math.abs(o.x - m.x) > 1.5 || Math.abs(o.z - m.z) > 1.5) continue; const q = round[r] || (round[r] = { seg: 1, ax: 0, az: 0, bx: 0, bz: 0, r: .2, y0: 0, y1: 0 }); r++; const g = o.seat; q.ax = o.x; q.az = o.z; q.bx = o.x + (g ? Math.sin(o.yaw) * .25 : 0); q.bz = o.z + (g ? Math.cos(o.yaw) * .25 : 0); q.y0 = o.y; q.y1 = o.y + 1.5; others.push(q); }
  }
  /* the nearest place to stand, trying the wanted side first */
  function spot(x, z, y, yaw, from = .34) { for (let r = from; r < 2.2; r += .16) for (let i = 0; i < 12; i++) { const a = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .52, u = x + Math.sin(a) * r, v = z + Math.cos(a) * r; if (S.free(u, v, R + .01, y, TALL)) { let ok = true; for (const q of others) { p.x = u; p.z = v; const keep = S.near; if (blocked(q, u, v)) { ok = false; break; } } if (ok) { p.x = u; p.z = v; return true; } } } return false; }
  const blocked = (q, x, z) => { if (q.seg) return Math.hypot(x - q.ax, z - q.az) < q.r + R; const dx = x - q.x, dz = z - q.z, a = Math.abs(dx * q.c - dz * q.s), b = Math.abs(dx * q.s + dz * q.c); return a < q.hx + R && b < q.hz + R; };
  function move(dt) {
    const len = Math.hypot(vx, vz) * dt, n = clamp(Math.ceil(len / .08), 1, 12); let left = 0;
    for (let i = 0; i < n; i++) {
      const x0 = m.x, z0 = m.z; p.x = x0 + vx * dt / n; p.z = z0 + vz * dt / n; p.hit = false; left = S.push(p, R, m.y, TALL, others, m.air ? .06 : STEP);
      const g = S.floor(p.x, p.z, m.y, m.air ? .06 : STEP); /* a kerb is a step, anything higher or nothing at all is a wall */
      if (!m.air && (g === null || g > m.y + STEP + .02) || m.air && g !== null && g > m.y + STEP) { const a = S.floor(p.x, z0, m.y), b = S.floor(x0, p.z, m.y), ok = f => f !== null && f <= m.y + STEP + .02; if (ok(a)) p.z = z0; else if (ok(b)) p.x = x0; else { p.x = x0; p.z = z0; } p.hit = true; p.nx = p.nz = 0; }
      m.x = p.x; m.z = p.z;
      if (p.hit && (p.nx || p.nz)) { const into = vx * p.nx + vz * p.nz; if (into < 0) { vx -= p.nx * into; vz -= p.nz * into; } }
      if (!m.air) { const f = S.floor(m.x, m.z, m.y); if (f !== null) { if (f < m.y - .34) { m.air = true; m.vy = 0; } else m.y = f; } }
    }
    return left;
  }
  const api = {
    motion: m, solids: S, get velocity() { return [vx, vz]; },
    update(dt, input, camYaw = 0, npcs) {
      dt = Math.min(dt, .1); around(npcs);
      if (m.seat) { was = m.seat; vx = vz = 0; m.speed = m.turn = 0; m.air = false; m.crouch = 0; spin.set(0); held = !!input.jump; return; }
      if (was) { const s = was; was = null; if (Math.hypot(m.x - s.x, m.z - s.z) < .5) { m.y = s.y; if (spot(s.x, s.z, s.y, s.yaw)) { m.x = p.x; m.z = p.z; } } hold = .42; }
      let l = Math.hypot(input.x, input.y); if (hold > 0) { hold -= dt; l = 0; }
      const k = clamp((l - .08) / .9, 0, 1), want = k <= 0 ? 0 : input.run ? lerp(SPEED.jog, SPEED.run, k) : k < .5 ? lerp(.45, SPEED.stroll, k * 2) : lerp(SPEED.stroll, SPEED.jog, smooth(.5, 1, k)), dir = camYaw + Math.atan2(-input.x, input.y);
      const now = Math.hypot(vx, vz); let tx = 0, tz = 0; if (want) { /* a sharp turn slows the feet before it sends them the other way */ const bend = Math.max(0, Math.cos(wrap(dir - m.yaw))), w = want * lerp(.55, 1, smooth(0, .7, bend)); tx = Math.sin(dir) * w; tz = Math.cos(dir) * w; }
      const grip = m.air ? 3 : want ? 13 : 12, ax = tx - vx, az = tz - vz, al = Math.hypot(ax, az); if (al > 1e-5) { const step = Math.min(al, Math.max(al * (1 - Math.exp(-dt * (m.air ? 1.2 : 8.5))), Math.min(al, .35 * grip * dt)), grip * dt * (1 + now * .12)); vx += ax / al * step; vz += az / al * step; } if (!want && Math.hypot(vx, vz) < .03) vx = vz = 0;
      if (want && !m.air) { const a = wrap(dir - m.yaw), max = lerp(9.5, 6.2, smooth(1.2, 4.4, now)); spin.x = m.turn; spin.to(clamp(a * 9, -max, max), dt, 22); let s = spin.x * dt; if (Math.abs(s) > Math.abs(a)) s = a; m.yaw = wrap(m.yaw + s); m.turn = s / dt; } else { m.turn = m.turn * Math.exp(-dt * 14); m.yaw = wrap(m.yaw + m.turn * dt); }
      /* jump: a short dip first */
      if (input.jump && !held) wish = .14; held = !!input.jump; wish -= dt; if (wish > 0 && !m.air && ready <= 0) { ready = .085; wish = 0; } if (ready > 0) { ready -= dt; m.crouch = 1; if (ready <= 0) { m.air = true; m.vy = JUMP; m.crouch = 0; } } else m.crouch = 0;
      const ox = m.x, oz = m.z, left = move(dt);
      if (m.air) { const y0 = m.y; m.y += m.vy * dt - GRAV * dt * dt / 2; m.vy -= GRAV * dt; const g = S.floor(m.x, m.z, Math.max(y0, m.y), .06); if (g !== null && m.vy <= 0 && m.y <= g) { m.y = g; m.air = false; m.vy = 0; } if (g === null || m.y < safeY - 60) { m.x = safeX; m.y = safeY; m.z = safeZ; m.air = false; m.vy = 0; vx = vz = 0; } }
      m.speed = Math.hypot(m.x - ox, m.z - oz) / dt; if (m.speed > 6) m.speed = Math.hypot(vx, vz);
      if (left > .03) { stuck += dt; if (stuck > .35) { if (spot(m.x, m.z, m.y, dir, .1)) { m.x = p.x; m.z = p.z; } else { m.x = safeX; m.y = safeY; m.z = safeZ; } stuck = 0; } } else { stuck = 0; if (!m.air) { safeX = m.x; safeY = m.y; safeZ = m.z; } }
    },
    teleport(s) { was = null; Object.assign(m, { seat: null, ...s }); vx = vz = 0; m.speed = m.turn = m.vy = m.crouch = 0; m.air = false; hold = ready = wish = 0; spin.set(0); others.length = 0; const g = S.floor(m.x, m.z, m.y + .2); if (g !== null && Math.abs(g - m.y) < 1) m.y = g; if (!S.free(m.x, m.z, R - .02, m.y, TALL) && spot(m.x, m.z, m.y, m.yaw, .1)) { m.x = p.x; m.z = p.z; } safeX = m.x; safeY = m.y; safeZ = m.z; },
  };
  return api;
}
