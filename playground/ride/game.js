/* What a playground needs to have vehicles: drawing them, sitting in them, falling off them, and the air and bits that fly about. Shared by both playgrounds.
   ride = createRide({ Drive, view, world, person, pose: { poseRider, poseDriver, leave, startFall }, dt })
     person() -> the player's character, dt() -> length of this frame (0 when paused)
   ride.camera(dt, camera)  sets the camera while driving or falling; ride.draw(night) once a frame before the picture; ride.fall is set while somebody is off their feet */
import * as THREE from 'three';
import { createFleet } from '../vehicles/index.js';
const { Vector3, Matrix4, Quaternion, Euler } = THREE, V = new Vector3(), M = new Matrix4(), Q = new Quaternion(), E = new Euler(), ONE = new Vector3(), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const feel = { streaks: 1, tilt: 1 };

export function createRide({ Drive, view, world, person, pose, dt }) {
  const scene = view.scene, fleet = createFleet(Drive, scene), air = streaks(scene), bits = pieces(scene), ride = { fleet, fall: null }, eye = new Vector3(), at = new Vector3(); let yaw = 0, fresh = true;
  Drive.drawRider = (v, rider, body, bars, noHead) => { const d = dt(); v.kind === 'car' ? pose.poseDriver(person(), { v, body, steer: bars, noHead, dt: d }) : pose.poseRider(person(), { v, body, bars, noHead, steer: v.steer, dt: d }); };
  const look = (cam, e, d, fov, roll) => { cam.position.set(e[0], e[1], e[2]); cam.up.set(0, 1, 0); cam.lookAt(e[0] + d[0], e[1] + d[1], e[2] + d[2]); if (roll) cam.rotateZ(roll * feel.tilt); cam.fov = fov * 180 / Math.PI; cam.updateProjectionMatrix(); };
  ride.camera = (d, cam) => {
    const f = ride.fall, v = Drive.active;
    if (f) {
      if (fresh) { eye.copy(cam.position); at.set(...f.focus); yaw = Math.atan2(f.focus[0] - eye.x, f.focus[2] - eye.z); fresh = false; }
      /* watches from behind and a little to the side, slowly walking round; comes to rest where the walking camera takes over */
      const p = f.focus, up = f.phase === 'up' ? 1 : 0; yaw += d * .10; V.set(p[0] - Math.sin(yaw) * 4.3, p[1] + 1.5 + up * .3, p[2] - Math.cos(yaw) * 4.3); const g = world.ground(V.x, V.z, V.y); if (Number.isFinite(g)) V.y = Math.max(V.y, g + .5);
      eye.x = damp(eye.x, V.x, 3.2, d); eye.y = damp(eye.y, V.y, 3.2, d); eye.z = damp(eye.z, V.z, 3.2, d); at.x = damp(at.x, p[0], 9, d); at.y = damp(at.y, p[1] + .25, 9, d); at.z = damp(at.z, p[2], 9, d); const sh = Drive.shake * .1, t = Drive.time;
      look(cam, [eye.x + Math.sin(t * 71) * sh, eye.y + Math.sin(t * 83) * sh, eye.z], [at.x - eye.x, at.y - eye.y, at.z - eye.z], damp(cam.fov * Math.PI / 180, 1.0, 3, d), 0); ride.yaw = yaw; air.update(d, cam, null); bits.update(d, world); return true;
    }
    fresh = true; bits.update(d, world); if (!v) { air.update(d, cam, null); return false; }
    const c = Drive.camera(d); look(cam, c.eye, c.dir, c.fov, c.roll); air.update(d, cam, v); return true;
  };
  /* somebody came off: done(spot) is called when they stand on their own feet again */
  ride.thrown = ({ v, hard, vel, pose: p }, done) => {
    const char = person(), kind = v.kind; ride.done = done; if (kind === 'car') { const s = v.spec, m = M.fromArray(p.body); for (let i = 0; i < 46; i++) { V.set((Math.random() - .5) * s.side * 1.3, s.driver.eye[1] + (Math.random() - .5) * .35, s.driver.eye[2] + .75 + Math.random() * .2).applyMatrix4(m); bits.add(V, vel, .8 + Math.random() * .5, 'glass'); } } else for (let i = 0; i < 16; i++) { V.set((Math.random() - .5) * .5, .3 + Math.random() * .5, .5).applyMatrix4(M.fromArray(p.body)); bits.add(V, vel, .5, i % 3 ? 'spark' : 'part'); }
    ride.fall = pose.startFall(char, { v, kind, vel, hard, body: p.body, bars: p.front || p.steer, ground: world.ground, solids: world.solids });
  };
  ride.update = d => { const f = ride.fall; if (!f) return; if (f.update(d) === false) { const spot = f.spot; ride.fall = null; pose.leave(person()); ride.done(spot); } };
  ride.draw = night => fleet.update(view.camera.position, night);
  return ride;
}

/* wind you can see: thin streaks of air standing in the world, drawn as long as you pass them in a blink */
function streaks(scene) {
  const N = 110, box = [11, 4.2, 17], pos = new Float32Array(N * 6), col = new Float32Array(N * 8), p = Array.from({ length: N }, () => [(Math.random() - .5) * 2 * box[0], Math.random() * box[1], (Math.random() - .5) * 2 * box[2], .4 + Math.random() * .6]), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  const line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false })); line.frustumCulled = false; line.visible = false; line.renderOrder = 5; scene.add(line); let power = 0;
  return { update(dt, cam, v) {
    const sp = v ? Math.hypot(v.vx, v.vz) : 0; power = damp(power, clamp((sp - 9) / 30, 0, 1), 4, dt); line.visible = power > .02 && feel.streaks > 0; if (!line.visible) return; const vx = v ? v.vx : 0, vy = v ? v.vy * .5 : 0, vz = v ? v.vz : 0, c = cam.position, y0 = v ? v.y : c.y - 1.5, wrap = (a, o, r) => a - Math.floor((a - o + r) / (2 * r)) * 2 * r, long = .018 + .022 * power, inside = v && v.kind === 'car' && Math.hypot(c.x - v.x, c.z - v.z) < 1.6;
    for (let i = 0; i < N; i++) { const q = p[i]; q[0] = wrap(q[0], c.x, box[0]); q[2] = wrap(q[2], c.z, box[2]); const y = y0 + .15 + q[1], k = i * 6, j = i * 8, dx = q[0] - c.x, dz = q[2] - c.z, near = Math.hypot(dx, y - c.y, dz), a = inside && near < 2.2 ? 0 : power * q[3] * .34 * clamp((near - .8) / 1.5, 0, 1) * clamp((box[2] - near) / 6, 0, 1) * feel.streaks; pos[k] = q[0]; pos[k + 1] = y; pos[k + 2] = q[2]; pos[k + 3] = q[0] + vx * long; pos[k + 4] = y + vy * long; pos[k + 5] = q[2] + vz * long; col[j] = col[j + 1] = col[j + 2] = col[j + 4] = col[j + 5] = col[j + 6] = 1; col[j + 3] = 0; col[j + 7] = a; }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  } };
}


/* bits of glass, sparks and broken plastic */
function pieces(scene) {
  const N = 90, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .5, -.3, 0, .05, .6, 0], 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .08, metalness: .1 }), N); m.frustumCulled = false; m.count = N; m.visible = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m);
  const L = Array.from({ length: N }, () => ({ life: 0, p: new Vector3(), v: new Vector3(), r: new Vector3(), w: new Vector3(), s: .04 })), C = { glass: new THREE.Color('#cfe6ea'), spark: new THREE.Color(9, 5, 1.6), part: new THREE.Color('#1b1d20') }; let n = 0;
  return {
    add(p, vel, spread, kind) { const o = L[n]; o.life = kind === 'spark' ? .35 + Math.random() * .4 : 7 + Math.random() * 3; o.p.copy(p); o.v.set(vel[0] * (.35 + Math.random() * .5) + (Math.random() - .5) * 5 * spread, 1 + Math.random() * 3.2 * spread, vel[2] * (.35 + Math.random() * .5) + (Math.random() - .5) * 5 * spread); o.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); o.s = kind === 'spark' ? .018 : kind === 'part' ? .06 + Math.random() * .07 : .025 + Math.random() * .05; m.setColorAt(n, C[kind]); m.instanceColor.needsUpdate = true; n = (n + 1) % N; m.visible = true; },
    update(dt, world) { if (!m.visible) return; let any = false; for (let i = 0; i < N; i++) { const o = L[i]; if (o.life > 0) { any = true; o.life -= dt; o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); const g = world.ground(o.p.x, o.p.z, o.p.y) || 0; if (o.p.y < g + .012) { o.p.y = g + .012; o.v.set(o.v.x * .55, Math.abs(o.v.y) > .8 ? -o.v.y * .3 : 0, o.v.z * .55); o.w.multiplyScalar(.5); if (o.v.y === 0) { o.r.x = Math.PI / 2; } } o.r.addScaledVector(o.w, dt); } const s = o.life > 0 ? o.s * Math.min(1, o.life * 2) : 0; M.compose(o.p, Q.setFromEuler(E.set(o.r.x, o.r.y, o.r.z)), ONE.setScalar(s)); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; if (!any) m.visible = false; },
  };
}
