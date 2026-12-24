/* PLACEHOLDER (movement agent replaces this). */
import * as THREE from 'three';
export function createAnimator(char) {
  let t = Math.random() * 9;
  return { update(dt, m) { t += dt * (1 + m.speed * 3); const b = char.bones, s = Math.sin(t * 2.2) * Math.min(1, m.speed / 1.5) * .6; char.object.position.set(m.x, m.y, m.z); char.object.rotation.y = m.yaw; b.thighL.rotation.x = s; b.thighR.rotation.x = -s; b.armL.rotation.x = -s; b.armR.rotation.x = s; char.updateFace(); }, play() {}, get busy() { return false; } };
}
export function createPlayer(world) {
  const p = { x: world.spawn.x, y: world.spawn.y, z: world.spawn.z, yaw: world.spawn.yaw, speed: 0, turn: 0, action: null, seat: null, look: null, air: false, lean: 0 };
  return { motion: p, update(dt, input, camYaw) { const l = Math.min(1, Math.hypot(input.x, input.y)); if (l > .05) { p.yaw = camYaw + Math.atan2(-input.x, input.y); p.speed = l * (input.run ? 4.5 : 1.8); p.x += Math.sin(p.yaw) * p.speed * dt; p.z += Math.cos(p.yaw) * p.speed * dt; } else p.speed = 0; p.y = world.ground(p.x, p.z, p.y) ?? p.y; }, teleport(s) { Object.assign(p, s); } };
}
export function createCamera(world) {
  const c = { yaw: world.spawn.yaw, pitch: .16, dist: 3.4 };
  return { state: c, look(dx, dy) { c.yaw -= dx; c.pitch = Math.max(-.4, Math.min(1.2, c.pitch + dy)); }, update(dt, m, cam) { const f = new THREE.Vector3(m.x, m.y + 1.25, m.z); cam.position.set(f.x - Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, f.y + Math.sin(c.pitch) * c.dist, f.z - Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist); cam.lookAt(f); } };
}
export function createNpc(char, animator, spot, world) { const m = { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, speed: 0, turn: 0, action: spot.action || null, seat: spot.seat || null, look: null }; return { char, motion: m, spot, update(dt) { animator.update(dt, m); }, talkTo() {}, endTalk() {}, react() {} }; }
export function poseRider(char, spec) {}
