/* Puts sky, track, plaza and cabin together, and keeps light, reflections and time of day in step. */
import * as THREE from 'three'; import { makeNoise } from './noise.js'; import { createSky, TIMES } from './sky.js'; import { createOutside } from './outside.js'; import { createCabin } from './cabin.js'; import * as D from './data.js'; import { charLook } from '../chars/index.js';
const breathe = () => new Promise(r => setTimeout(r));
export async function createWorld(view, progress = () => { }) {
  { const m = window.R?.matPuff, f = m?.onBeforeCompile; if (f) { m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a*=1.5*pow(saturate(dot(normal,normalize(vViewPosition))),1.7);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'puff'; m.needsUpdate = true; } } const { scene, T, E, put } = view, noise = makeNoise(256); progress(.1); await breathe(); const sky = createSky(noise); scene.add(sky.mesh); scene.fog = new THREE.Fog('#888', 60, 500); scene.background = null; const skyOnly = new THREE.Scene(), dome = new THREE.Mesh(sky.mesh.geometry, sky.mesh.material); dome.frustumCulled = false; skyOnly.add(dome);
  const out = createOutside(noise, sky); scene.add(out.group); progress(.45); await breathe(); const cabin = await createCabin(noise); scene.add(cabin.group); progress(.8); await breathe();
  const solids = [...D.solids, ...cabin.solids], tall = solids.filter(s => s.x0 !== undefined && s.y1 - s.y0 > 2 && s.y1 < 9 && Math.min(s.x1 - s.x0, s.z1 - s.z0) >= .19 && s.y0 >= -5), roof = { x0: -9.5, y0: 3.0, z0: 45.9, x1: 7.5, y1: 4.2, z1: 57.5 }, slabs = [{ x0: D.PARK[0], y0: -.75, z0: D.PARK[1], x1: D.PARK[2], y1: -.1, z1: D.PARK[3] }]; tall.push(roof, ...slabs);
  const inside = (x, z) => x > -9.1 && x < 7.1 && z > 46 && z < 57.1, c = new THREE.Color(), rgb = h => { c.set(h); return [c.r, c.g, c.b]; }; const edge = new THREE.Color(); view.onLook = k => { charLook?.rimColor?.copy(edge).multiplyScalar(k); }; let time = 'dusk', dirty = 2; const at = new THREE.Vector3(-1, 1.45, 51.5), high = new THREE.Vector3(0, 2, 20);
  function setTime(name) {
    const t = TIMES[name]; if (!t) return; time = world.time = name; sky.set(t); T.ex = t.ex; T.fogN = t.fogN; T.fogF = t.fogF; T.rim = t.rim; T.hiT = t.hiT; T.loT = t.loT; scene.fog.color.set(t.hor).lerp(c.set(t.mid), .5); scene.environmentIntensity = t.env;
    E.dir.set(...t.dir).normalize(); E.col.set(t.sun); E.power = t.power; E.room = t.room; put('sky', ...t.sky, t.lamp); put('lampCol', 1, 1, 1, 0); edge.set(t.rimC); put('mode', E.keyed, t.room ? 0 : 1, t.inSky, 0); put('misc', ...t.fill, 0); put('sunDir', E.dir.x, E.dir.y, E.dir.z, 0); const s = rgb(t.sun); put('sunCol', s[0] * t.power, s[1] * t.power, s[2] * t.power, 0);
    put('roomKey', ...t.key, 0); put('roomTop', ...t.top3, 0); put('roomLow', ...t.low3, 0); put('accA', -7.5, 2.1, 56.3, 0); put('accAc', 1.5, .25, 1.2, t.pool); put('accB', -1, 1.2, 56, 0); put('accBc', .8, .5, .12, 0); put('accC', -1, 1.6, 45.6, 0); put('accCc', ...t.sky.map(v => v * 1.6), 0);
    const g = t.night ? 1 : .55; for (const m of [cabin.inMat, cabin.outMat, out.mat]) m.userData.glow.value = g; cabin.outMat.userData.glow.value = t.night ? 1 : .22; out.mat.userData.glow.value = .15 + .85 * t.night; cabin.scrU.k.value = t.night ? 1.5 : 1.15; out.pool.material.uniforms.k.value = t.pool; out.pool.visible = t.pool > .05;
    out.sites.night(t.night); if (window.R) window.R.env.night = t.night; view.applyLook(); dirty = 1;
  }
  function reflections() { sky.u.env.value = 1; view.capture(skyOnly, high, view.skyRT); sky.u.env.value = 0; const hide = scene.children.filter(o => o !== cabin.group && o !== sky.mesh && o !== out.group && !o.isLight); hide.push(cabin.glass); view.capture(scene, at, view.roomRT, hide); }
  const near = out.heads.map(h => ({ h, d: 0 })), HD = new THREE.Vector3();
  function update(dt, motion, camera) {
    sky.u.time.value += dt; cabin.scrU.time.value += dt;
    /* the four closest lamps light people and vehicles */
    const f = view.focus, x = motion?.x ?? f.x, z = motion?.z ?? f.z; for (const n of near) n.d = Math.hypot(n.h[0] - x, n.h[2] - z) - n.h[3] * .5; near.sort((a, b) => a.d - b.d); for (let i = 0; i < 4; i++) { const { h, d } = near[i], k = Math.max(0, Math.min(1, (near[4].d - d) / 3)); put('l' + i, h[0], h[1], h[2], h[3] < 8 ? k * .75 : k * h[3] * .14); }
    const v = window.Drive?.active, on = TIMES[time].night >= 1 || (v && v.y < -1); if (v && on) { HD.set(Math.sin(v.yaw), -.09, Math.cos(v.yaw)).normalize(); const L = v.spec.long * .8; put('headPos', v.x + HD.x * L, v.y + .75, v.z + HD.z * L, v.kind === 'car' ? 20 : 15); put('headDir', HD.x, HD.y, HD.z, 0); } else put('headPos', 0, 0, 0, 0);
    /* the room casts its shadow only while the sun does the work */
    cabin.block.castShadow = !view.keyed; if (window.R) for (const m of window.R.meshes) if (m.im && m.casts) m.im.castShadow = !view.keyed; cabin.outside.castShadow = !view.keyed; const cx = camera?.position; if (cx) { out.sites.update(cx); const far = Math.hypot(cx.x + 1, cx.z - 48); cabin.leaves.visible = far < 70 && cx.y > -1.5; cabin.inside.visible = cabin.group.visible = far < 260 && cx.y > -1.5; }
  }
  /* how much of the way from a to b is free (0..1), for the camera */
  function cameraBlock(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; let best = 1; for (const s of tall) { let t0 = 0, t1 = 1, hit = true; for (const [o, d, l, h] of [[a.x, dx, s.x0, s.x1], [a.y, dy, s.y0, s.y1], [a.z, dz, s.z0, s.z1]]) { if (Math.abs(d) < 1e-6) { if (o < l || o > h) { hit = false; break; } } else { let p = (l - o) / d, q = (h - o) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) { hit = false; break; } } } if (hit && t0 > 0 && t0 < best) best = t0; } return best;
  }
  const world = { spawn: D.spawn, ground: D.ground, surface: D.surface, solids, roads: D.roads, parking: D.parking, vehicles: D.vehicles, spots: D.spots, seats: D.seats, places: D.places, inside, update, cameraBlock, setTime, time, parts: { sky, out, cabin }, refresh() { dirty = 1; } };
  view.tick.push(() => { if (dirty) { reflections(); dirty--; } });        /* also while the game is paused, so the look panel shows the change at once */
  view.onRestore = () => { dirty = 2; }; setTime('dusk'); dirty = 2; progress(1); return world;
}
