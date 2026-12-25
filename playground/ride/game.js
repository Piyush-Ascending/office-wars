/* What a playground needs to have vehicles: drawing them, sitting in them, falling off them, and the air and bits that fly about. Shared by both playgrounds.
   ride = createRide({ Drive, view, world, person, pose: { poseRider, poseDriver, leave, startFall }, dt })
     person() -> the player's character, dt() -> length of this frame (0 when paused), sex() -> 'm' or 'f' for the voice, fx -> comic words and faces (may be missing)
   ride.camera(dt, camera)  sets the camera while driving or falling; ride.draw(night) once a frame before the picture; ride.fall is set while somebody is off their feet */
import * as THREE from 'three';
import { createFleet } from '../vehicles/index.js';
import { makeSound } from './sound.js';
import { shape, inside } from './points.js';
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const { Vector3, Matrix4, Quaternion, Euler } = THREE, V = new Vector3(), M = new Matrix4(), Q = new Quaternion(), E = new Euler(), ONE = new Vector3(), Q2 = new Quaternion(), FRONT = new Vector3(0, 0, 1), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const feel = { streaks: 1, tilt: 1 };

export function createRide({ Drive, view, world, person, pose, dt, fx, sex }) {
  const scene = view.scene, fleet = createFleet(Drive, scene), air = streaks(scene), bits = pieces(scene), haze = smoke(scene, Drive), ride = { fleet, fall: null }, eye = new Vector3(), at = new Vector3(); let yaw = 0, fresh = true; Drive.sound = makeSound(Drive); Drive.softSmoke = true;
  Drive.drawRider = (v, rider, body, bars, noHead) => { const d = dt(); v.kind === 'car' ? pose.poseDriver(person(), { v, body, steer: bars, noHead, dt: d }) : pose.poseRider(person(), { v, body, bars, noHead, steer: v.steer, dt: d }); };
  const look = (cam, e, d, fov, roll) => { cam.position.set(e[0], e[1], e[2]); cam.up.set(0, 1, 0); cam.lookAt(e[0] + d[0], e[1] + d[1], e[2] + d[2]); if (roll) cam.rotateZ(roll * feel.tilt); cam.fov = fov * 180 / Math.PI; cam.updateProjectionMatrix(); };
  ride.camera = (d, cam) => {
    const f = ride.fall, v = Drive.active;
    if (f) {
      if (fresh) { eye.copy(cam.position); at.set(...f.focus); yaw = Math.atan2(f.focus[0] - eye.x, f.focus[2] - eye.z); fresh = false; }
      /* swings round to the side, where the open arms show, then further to the front, where the face is; comes to rest where the walking camera takes over */
      const p = f.focus, up = f.phase === 'up' ? 1 : 0, to = f.heading + f.side * (f.phase === 'fly' ? 1.15 : 2.15), rate = f.phase === 'fly' ? 5.5 : 2.8; yaw += angle(to - yaw) * (1 - Math.exp(-rate * d)); const long = (f.phase === 'fly' ? 4.3 : 3.5) * (cam.aspect < 1 ? 1.45 : 1); let far = long; for (let q = 1; q <= long; q += .3) if (f.shapes.some(s => s.y1 > f.touch[1] + .25 + q * .12 && s.y0 < p[1] + 1 && inside(s, p[0] - Math.sin(yaw) * q, p[2] - Math.cos(yaw) * q, .2))) { far = Math.max(1.6, q - .3); break; }
      V.set(p[0] - Math.sin(yaw) * far, Math.max(p[1] * .55 + .75, f.touch[1] + .95) + up * .5, p[2] - Math.cos(yaw) * far); const g = world.ground(V.x, V.z, V.y); if (Number.isFinite(g)) V.y = Math.max(V.y, g + .5);
      eye.x = damp(eye.x, V.x, 6.5, d); eye.y = damp(eye.y, V.y, 5, d); eye.z = damp(eye.z, V.z, 6.5, d); at.x = damp(at.x, p[0], 15, d); at.y = damp(at.y, p[1] + .25, 9, d); at.z = damp(at.z, p[2], 15, d); const sh = Drive.shake * .1, t = Drive.time;
      look(cam, [eye.x + Math.sin(t * 71) * sh, eye.y + Math.sin(t * 83) * sh, eye.z], [at.x - eye.x, at.y - eye.y, at.z - eye.z], damp(cam.fov * Math.PI / 180, 1.0, 3, d), 0); ride.yaw = yaw; air.update(d, cam, null); bits.update(d, world); return true;
    }
    fresh = true; bits.update(d, world); if (!v) { air.update(d, cam, null); return false; }
    const c = Drive.camera(d); look(cam, c.eye, c.dir, c.fov, c.roll); air.update(d, cam, v); return true;
  };
  /* somebody came off: done(spot) is called when they stand on their own feet again */
  ride.thrown = ({ v, hard, vel, pose: p }, done) => {
    const char = person(), kind = v.kind; ride.done = done; if (kind === 'car') { const s = v.spec, m = M.fromArray(p.body); for (let i = 0; i < 46; i++) { V.set((Math.random() - .5) * s.side * 1.3, s.driver.eye[1] + (Math.random() - .5) * .35, s.driver.eye[2] + .75 + Math.random() * .2).applyMatrix4(m); bits.add(V, vel, .8 + Math.random() * .5, 'glass'); } } else for (let i = 0; i < 16; i++) { V.set((Math.random() - .5) * .5, .3 + Math.random() * .5, .5).applyMatrix4(M.fromArray(p.body)); bits.add(V, vel, .5, i % 3 ? 'spark' : 'part'); }
    ride.fall = pose.startFall(char, { v, kind, vel, hard, body: p.body, bars: p.front || p.steer, ground: world.ground, solids: world.solids });
    const f = ride.fall, S = Drive.sound, who = sex?.() || 'm', face = (mood, secs, sign) => { if (fx?.face) fx.face(mood, secs, sign); else if (char.face) char.face.mood = mood; }, pick = a => a[Math.floor(Math.random() * a.length)]; f.shapes = (world.solids || []).filter(q => !q.off).map(shape).filter(q => q.seg || Math.hypot(q.x - v.x, q.z - v.z) < 14 + Math.max(q.hx, q.hz));
    /* the camera goes to the side with more room */
    const free = s => { let n = 0; for (let q = 1; q < 5; q += .5) { const a = f.heading + s * 1.15, x = f.touch[0] - Math.sin(a) * q, z = f.touch[2] - Math.cos(a) * q; if (f.shapes.some(b => b.y1 > f.touch[1] + .6 && inside(b, x, z, .25))) break; n++; } return n; }; const a = free(1), b = free(-1); f.side = a === b ? (Math.sin(f.heading - Drive.cam.yaw) > 0 ? -1 : 1) : a > b ? 1 : -1;
    const nose = [v.x + Math.sin(v.yaw) * v.spec.long, v.y + .9, v.z + Math.cos(v.yaw) * v.spec.long]; fx?.comic?.(pick(kind === 'car' ? ['CRASH!', 'BAM!'] : ['BAM!', 'POW!', 'CRASH!']), nose, { size: kind === 'car' ? 1.3 : 1.1, kind: 'burst' }); S.pow(); face('shock', 1.3, '!'); const line = S.shout(who); let told = false, last = null, puff = 0; S.fly();
    f.onHit = (what, power) => S.hit(what, power);
    f.onCue = (what, k) => {
      const c = f.focus, gy = world.ground(c[0], c[2], c[1] + .3) || 0, h = [Math.sin(f.heading), Math.cos(f.heading)];
      if (what === 'land') { S.land(); S.skid(); S.ouch(who); Drive.shake = Math.max(Drive.shake, .35); fx?.comic?.(pick(['THUD!', 'POW!', 'WHAM!']), [c[0] - h[0] * 1.1, gy + 1.5, c[2] - h[1] * 1.1], { size: .9, kind: 'burst', secs: .8 }); face('hurt', 1.7, null); for (let i = 0; i < 14; i++) { const q = i * .449, s = 1.2 + Math.random(); Drive.dust(c[0] + Math.sin(q) * .3, gy + .05, c[2] + Math.cos(q) * .3, Math.sin(q) * s + h[0], Math.cos(q) * s + h[1], .14 + Math.random() * .08, .55); } last = [c[0] + h[0] * .1, gy, c[2] + h[1] * .1]; }
      else if (what === 'skid') { const at = [c[0] + h[0] * .1, gy, c[2] + h[1] * .1]; if (last && Math.hypot(at[0] - last[0], at[2] - last[2]) > .05) { for (const [q, w] of [[-.10, .13], [.07, .17]]) Drive.smear([last[0] + h[1] * q, last[1], last[2] - h[0] * q], [at[0] + h[1] * q, at[1], at[2] - h[0] * q], w * (1 - k * .7), '#615e66'); last = at; } if ((puff += dt()) > .035) { puff = 0; const s = Math.random() < .5 ? -1 : 1; Drive.dust(c[0] + h[0] * .35 + h[1] * s * .2, gy + .04, c[2] + h[1] * .35 - h[0] * s * .2, h[1] * s * 1.1 + h[0] * .8, -h[0] * s * 1.1 + h[1] * .8, .11 + Math.random() * .07, .5 * (1 - k)); } if (!told && k > .25) { told = true; fx?.comic?.('SKRRT!', [c[0] - h[0] * 1.5, gy + .45, c[2] - h[1] * 1.5], { size: .6, kind: 'cloud', secs: .7 }); } }
      else if (what === 'up') face('dazed', 2.0); else if (what === 'stand') { S.grumble(who); face(pick(['angry', 'annoyed']), 2.2); }
    };
    if (line) fx?.comic?.(line, [f.touch[0] * .4 + v.x * .6, v.y + 2.3, f.touch[2] * .4 + v.z * .6], { size: .8, kind: 'shout', secs: 1.0 });
  };
  ride.update = d => { const f = ride.fall; if (!f) return; if (f.update(d) === false) { const spot = f.spot; ride.fall = null; pose.leave(person()); ride.done(spot); } };
  ride.draw = night => { fleet.update(view.camera.position, night); haze.update(view.camera); };
  return ride;
}

/* tyre smoke and dust: puffs that face the camera but are shaded like balls, so the sun lights one side and the sky the other. One draw call. Positions come from Drive.puffs */
function smoke(scene, Drive) {
  const N = Drive.puffs.length, size = 128, c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  /* a cauliflower: one big ball with smaller ones round its rim. Only its alpha is used */
  const ball = (X, Y, r, hard) => { const g = x.createRadialGradient(X, Y, r * hard, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, size, size); }; ball(64, 64, 46, .45); for (let i = 0; i < 9; i++) { const a = i * .698 + Math.sin(i * 5) * .2, d = 34 + 5 * Math.sin(i * 3.1); ball(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 17 + 5 * Math.sin(i * 7.3), .35); }
  const map = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(2, 2), alpha = new THREE.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aSoft', alpha);
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1, envMapIntensity: 2.3 }); mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSoft;varying float vSoft;varying vec3 vAx;varying vec3 vAy;varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoft=aSoft;vP=position.xy;{mat3 q=mat3(modelViewMatrix)*mat3(instanceMatrix);vAx=normalize(q[0]);vAy=normalize(q[1]);}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSoft;varying vec3 vAx;varying vec3 vAy;varying vec2 vP;').replace('#include <map_fragment>', 'float puff=texture2D(map,vMapUv).a;diffuseColor.a=puff*vSoft;')
      /* lumps: the ball's own roundness plus a few folds */
      .replace('#include <normal_fragment_maps>', 'vec2 pp=vP*1.15+.16*vec2(sin(vP.y*9.+vP.x*4.),cos(vP.x*8.-vP.y*5.));normal=normalize(pp.x*vAx+pp.y*vAy+sqrt(max(.12,1.-dot(pp,pp)))*cross(vAx,vAy)+.35*(viewMatrix*vec4(0.,1.,0.,0.)).xyz);')
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.3,.6,.1))),.35)*.92+.015;\n#include <opaque_fragment>');
  };
  const m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; m.renderOrder = 4; m.count = 0; m.visible = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); const col = new THREE.Color(), order = [];
  return { update(cam) {
    order.length = 0; for (const p of Drive.puffs) if (p.life > 0) { p.far = (p.x - cam.position.x) ** 2 + (p.y - cam.position.y) ** 2 + (p.z - cam.position.z) ** 2; order.push(p); } m.visible = order.length > 0; m.count = order.length; if (!m.visible) return; order.sort((a, b) => b.far - a.far);
    order.forEach((p, i) => { p.turn ??= Math.random() * 6; const t = 1 - p.life / p.span, r = p.r * (1 + (p.grow || 3.4) * (1 - (1 - t) ** 2)); Q.copy(cam.quaternion); Q2.setFromAxisAngle(FRONT, p.turn + t * .7); Q.multiply(Q2); V.set(p.x, p.y + r * .55, p.z); m.setMatrixAt(i, M.compose(V, Q, ONE.setScalar(r))); m.setColorAt(i, col.set(p.col)); alpha.array[i] = Math.min(1, t * 12) * (1 - t ** 2.2) * (p.thick || .6) * clamp((Math.sqrt(p.far) - r * .7) / 1.4, 0, 1); });
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = alpha.needsUpdate = true;
  } };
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
