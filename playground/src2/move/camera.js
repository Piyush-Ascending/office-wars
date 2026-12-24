/* Third person camera: a little low, over one shoulder, with a soft lag. Never inside a wall. */
import { Vector3, Quaternion, Matrix4 } from 'three';
import { solidsOf } from './solids.js';
import { EYE } from '../chars/rig.js';
import { Spring, clamp, lerp, wrap, smooth, ease, damp, wander } from './math.js';
const at = new Vector3(), eye = new Vector3(), head = new Vector3(), up = new Vector3(0, 1, 0), m4 = new Matrix4(), q0 = new Quaternion(), q1 = new Quaternion(), e1 = new Vector3(), from = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 };

/* where the eyes of somebody standing or sitting are */
const tallOf = m => m.y + (m.seat ? (m.seat.h || .45) + (m.seat.kind === 'recline' ? .61 : .7) : EYE * (m.h || 1));

export function createCamera(world) {
  const S = solidsOf(world), calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, X = new Spring(13), Y = new Spring(8), Z = new Spring(13), yaw = new Spring(26), pitch = new Spring(26), dist = new Spring(10), kick = new Spring(4), near = new Spring(3.2), T = { on: false, k: 0, a: null, b: null, side: 1, pick: true };
  const c = { yaw: world.spawn.yaw, pitch: .1, dist: 3.5, focus: 3.5, shoulder: .26 }; let t = 0, quiet = 9, fresh = true, free = 1, base = 50;
  /* 0..1 of the way from the head to the wanted place */
  function clear(a, b, floor) {
    let k = S.ray(a.x, a.y, a.z, b.x, b.y, b.z, .17); from.x = a.x; from.y = a.y; from.z = a.z; to.x = b.x; to.y = b.y; to.z = b.z;
    let w = world.cameraBlock?.(from, to); if (w && typeof w === 'object') w = w.t ?? w.k ?? 1; if (typeof w === 'number' && w >= 0 && w < k) k = w;
    const V = globalThis.Drive?.vehicles; if (V) for (const v of V) if (v.kind === 'car' && Math.abs(v.x - a.x) < 7 && Math.abs(v.z - a.z) < 7) { const s = Math.sin(v.yaw), g = Math.cos(v.yaw); for (let i = 1; i <= 12; i++) { const u = i / 12; if (u >= k) break; const x = lerp(a.x, b.x, u) - v.x, z = lerp(a.z, b.z, u) - v.z, y = lerp(a.y, b.y, u) - v.y; if (Math.abs(x * g - z * s) < v.spec.side + .15 && Math.abs(x * s + z * g) < v.spec.long + .15 && y > 0 && y < (v.spec.height || 1.5) + .12) { k = (i - 1) / 12; break; } } }
    if (b.y < floor + .22) k = Math.min(k, (a.y - floor - .22) / Math.max(.01, a.y - b.y)); if (world.inside?.(a.x, a.z) && b.y > floor + 3) k = Math.min(k, Math.max(.1, (floor + 3 - a.y) / (b.y - a.y))); return clamp(k, 0, 1);
  }
  const api = {
    state: c,
    look(dx, dy) { c.yaw = wrap(c.yaw - dx); c.pitch = clamp(c.pitch + dy, -.32, 1.1); quiet = 0; },
    zoom(k) { if (Number.isFinite(k)) c.dist = clamp(k > .2 && k < 5 ? c.dist * k : c.dist + k, 1.6, 7); },
    snap() { fresh = true; },
    /* straight behind somebody, gently unless `now` */
    behind(m, now) { if (m) c.yaw = m.yaw; c.pitch = .1; quiet = 9; if (now) fresh = true; },
    talk(a, b) { T.on = true; T.a = a; T.b = b; T.who = 'b'; T.t = 0; T.pick = true; }, /* 'a' the player, 'b' the other one */ speak(w) { if (w !== T.who) { T.who = w; T.t = 0; if (T.k > .6) { T.k = 1; T.cut = true; } } }, endTalk() { T.on = false; quiet = 0; },
    update(dt, m, cam) {
      dt = Math.min(dt, .1); t += dt; quiet += dt; const tall = smooth(.62, 1.5, 1 / Math.max(.2, cam.aspect)), run = smooth(2.6, 4.6, m.speed || 0), sat = m.seat ? 1 : 0;
      /* drifts round behind the walker when nobody is steering it */
      if (quiet > 1.5 && m.speed > .5 && !T.on) { const k = smooth(1.5, 3, quiet) * Math.min(1, m.speed / 2.2); c.yaw = wrap(c.yaw + Math.sin(wrap(m.yaw - c.yaw)) * 1.25 * k * dt); c.pitch = damp(c.pitch, .1, .5 * k, dt); }
      const hy = m.y + (sat ? Math.max(.95, (m.seat.h || .45) + .62) : EYE * (m.h || 1) - .03); if (fresh) { X.set(m.x); Y.set(hy); Z.set(m.z); yaw.set(c.yaw); pitch.set(c.pitch); dist.set(c.dist); free = 1; T.k = T.on ? 1 : 0; }
      if (Math.hypot(m.x - X.x, m.z - Z.x) > 5) { X.set(m.x); Y.set(hy); Z.set(m.z); }
      X.to(m.x, dt); Z.to(m.z, dt); Y.to(hy, dt, m.air ? 4.5 : 8); yaw.x = c.yaw + wrap(yaw.x - c.yaw); yaw.to(c.yaw, dt); pitch.to(c.pitch, dt); dist.to(c.dist * (1 - .13 * tall) * (sat ? .86 : 1), dt); kick.to(run, dt);
      const sy = Math.sin(yaw.x), cy = Math.cos(yaw.x), cp = Math.cos(pitch.x), sp = Math.sin(pitch.x), d = dist.x, sh = c.shoulder * (1 - .6 * tall) * Math.min(1, d / 3);
      head.set(X.x, Y.x + .06, Z.x); at.set(X.x - cy * sh, Y.x + .10 * tall, Z.x + sy * sh); { const k = clear(head, at, m.y); if (k < 1) at.lerpVectors(head, at, k * .8); }
      eye.set(at.x - sy * cp * d, at.y + sp * d + .04, at.z - cy * cp * d); const k = clear(at, eye, m.y); free = k < free ? k : damp(free, k, 2.6, dt); if (fresh) free = k; free = Math.min(free, k); eye.lerpVectors(at, eye, Math.max(free, .015));
      /* no room behind: rise and look over the head */
      const low = 1 - smooth(.35, 1.25, free * d); if (low > 0) { eye.y += low * .62; at.set(lerp(at.x, at.x + sy * 1.2, low), at.y + low * .12, lerp(at.z, at.z + cy * 1.2, low)); }
      if (!calm) { const w = .0045 + .004 * run; eye.x += wander(t * .9, 1) * w; eye.y += wander(t * 1.1, 2) * w; }
      cam.up.copy(up); m4.lookAt(eye, at, up); q0.setFromRotationMatrix(m4); let fov = lerp(48, 62, tall) + (calm ? 0 : kick.x * 6), focus = eye.distanceTo(head);
      /* talking: close on whoever speaks, from beside the listener; the other one's line is a cut to the opposite view, always on the same side of the two */
      T.k = clamp(T.k + (T.on ? dt / .8 : -dt / .7), 0, 1);
      if (T.k > 0 && T.a) {
        const A = T.who === 'a', p = A ? T.a : T.b, o = A ? T.b : T.a, hp = tallOf(p), lie = p.seat?.kind === 'recline'; let dx = o.x - p.x, dz = o.z - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const s = (T.side || 1) * (A ? -1 : 1);
        T.t += dt; const far = lerp(1.42, 1.75, tall) - .10 * smooth(0, 6, T.t), off = .62, put = q => e1.set(p.x + dx * far - dz * off * q, hp + (lie ? .16 : .03), p.z + dz * far + dx * off * q); head.set(p.x, hp, p.z);
        if (T.pick) { T.pick = false; const r = clear(head, put(s), p.y), q = clear(head, put(-s), p.y), near = -(eye.x - p.x) * dz + (eye.z - p.z) * dx; T.side = (Math.abs(r - q) > .12 ? (r > q ? s : -s) : near > 0 ? 1 : -1) * (A ? -1 : 1); return api.update(0, m, cam); }
        put(s); const r = clear(head, e1, p.y); if (r < 1) e1.lerpVectors(head, e1, Math.max(.42, r)); head.set(p.x + dx * .10, hp, p.z + dz * .10); m4.lookAt(e1, head, up); q1.setFromRotationMatrix(m4); const e = ease(T.k); eye.lerp(e1, e); q0.slerp(q1, e); fov = lerp(fov, lerp(36, 46, tall), e); focus = lerp(focus, Math.hypot(p.x - eye.x, p.z - eye.z), e);
      }
      cam.position.copy(eye); cam.quaternion.copy(q0); if (!calm) { q1.set(wander(t * .7, 5) * .0011, wander(t * .6, 8) * .0013, wander(t * .5, 3) * .0008, 1).normalize(); cam.quaternion.multiply(q1); }
      if (T.cut) { base = fov; T.cut = false; } base = damp(base, fov, fresh ? 99 : 9, dt); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } c.focus = c.focusDistance = focus; fresh = false;
    },
  };
  return api;
}
