/* All vehicles: builds them from vehicles/*.js, chooses how detailed each one is drawn, and moves them with drive.js. */
import * as THREE from 'three';
import { Part, materials } from './kit.js';
import { CARS } from './cars.js';
import { BIKES } from './bikes.js';
import { TRAFFIC } from './traffic.js';
const MAKE = { ...CARS, ...BIKES, ...TRAFFIC }, built = new Map(), M4 = () => { const m = new THREE.Group(); m.matrixAutoUpdate = false; return m; };
export const MODELS = Object.keys(MAKE);
/* q: 0 close up, 1 near, 2 far. Shapes are made once and shared by every vehicle of that kind */
export function shapes(model, q) { const k = model + q; let s = built.get(k); if (!s) { const parts = MAKE[model](q, () => new Part(q)); s = {}; for (const n in parts) if (parts[n] instanceof Part) s[n] = { geo: parts[n].build(), tris: parts[n].tris }; else s[n] = parts[n]; built.set(k, s); } return s; }

/* From far away a whole vehicle is one solid mesh, plus one for its lamps and one for its writing: wheels stand still, glass is dark and paint has no clear coat, which nobody can see at that distance.
   A car would otherwise take a dozen draw calls however small it is. p is Drive.pose(v), needed once to know where the wheels go */
const farMade = new Map(), farCol = new THREE.Color();
function farShape(model, hex, p) {
  const key = model + hex; let out = farMade.get(key); if (out) return out; const s = shapes(model, 2), inv = new THREE.Matrix4().fromArray(p.body).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3(), N3 = new THREE.Matrix3(); farCol.set(hex);
  const T = {}, to = k => T[k] ||= { position: [], normal: [], color: [], aSurf: [], uv: [] };
  for (const name of ['body', 'front', 'steer', 'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR', 'wheelF', 'wheelR', 'swing', 'stand', 'screen']) {
    const from = s[name] || (/^wheel[FR][LR]$/.test(name) && s.wheel), m = p[name] || (HUNG.has(name) ? p.body : null); if (!from || (!m && name !== 'body')) continue; M.fromArray(m || p.body).premultiply(inv); N3.getNormalMatrix(M);
    for (const b of DRAW) { const G = from.geo[b]; if (!G) continue; const t = to(b === 'lamp' || b === 'sign' ? b : 'solid'), P = G.attributes.position, Q = G.attributes.normal, C = G.attributes.color, S = G.attributes.aSurf, U = G.attributes.uv, ix = G.index, count = ix ? ix.count : P.count;
      for (let k = 0; k < count; k++) { const i = ix ? ix.getX(k) : k; v.fromBufferAttribute(P, i).applyMatrix4(M); n.fromBufferAttribute(Q, i).applyMatrix3(N3).normalize(); t.position.push(v.x, v.y, v.z); t.normal.push(n.x, n.y, n.z);
        if (b === 'paint') { t.color.push(C.getX(i) * farCol.r, C.getY(i) * farCol.g, C.getZ(i) * farCol.b); t.aSurf.push(.2, .15); } else if (b === 'print') { const l = U.getX(i) <= .5 && U.getY(i) <= .25 ? .6 : .02; t.color.push(l, l, l); t.aSurf.push(.5, 0); } else { t.color.push(C.getX(i), C.getY(i), C.getZ(i)); if (b === 'glass') t.aSurf.push(.06, 0); else t.aSurf.push(S.getX(i), S.getY(i)); }
        if (b === 'sign') t.uv.push(U.getX(i), U.getY(i)); } }
  }
  out = {}; for (const k in T) { const g = out[k] = new THREE.BufferGeometry(); for (const a in T[k]) if (T[k][a].length) g.setAttribute(a, new THREE.Float32BufferAttribute(T[k][a], a === 'uv' || a === 'aSurf' ? 2 : 3)); } farMade.set(key, out); return out;
}

/* parts that simply go with the body */
const HUNG = new Set(['swing', 'stand', 'screen', 'broken']);
const DRAW = ['paint', 'trim', 'print', 'sign', 'lamp', 'glass'];
export class Vehicle {
  constructor(model, hex) { const m = materials(); this.hex = hex; this.model = model; this.mats = { trim: m.trim, glass: m.glass, print: m.print, paint: m.paint(hex), lamp: m.lamp(), get sign() { return m.sign(); } }; this.object = new THREE.Group(); this.object.name = 'vehicle ' + model; this.object.matrixAutoUpdate = false; this.levels = []; this.q = -1; }
  setColour(hex) { this.mats.paint.color.set(hex); this.hex = hex; const l = this.levels[2]; if (l) { l.root.removeFromParent(); this.levels[2] = undefined; if (this.q === 2) this.q = -1; } }
  level(q, p) {
    if (this.q === q) return; for (const l of this.levels) if (l) l.root.visible = false; let l = this.levels[q];
    if (!l && q === 2 && p) { const root = new THREE.Group(), o = M4(), G = farShape(this.model, this.hex, p); root.matrixAutoUpdate = false; for (const k in G) { const mesh = new THREE.Mesh(G[k], this.mats[k === 'solid' ? 'trim' : k]); mesh.castShadow = k === 'solid'; mesh.receiveShadow = true; o.add(mesh); } root.add(o); this.object.add(root); l = this.levels[2] = { root, g: { body: o } }; }
    if (!l) { const s = shapes(this.model, q), root = new THREE.Group(), g = {}; root.matrixAutoUpdate = false; for (const n of ['body', 'front', 'steer', 'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR', 'wheelF', 'wheelR', 'swing', 'stand', 'screen', 'broken']) { const from = s[n] || (/^wheel[FR][LR]$/.test(n) && s.wheel); if (!from) continue; const o = g[n] = M4(); for (const b of DRAW) if (from.geo[b]) { const mesh = new THREE.Mesh(from.geo[b], this.mats[b]); mesh.castShadow = b !== 'glass' && b !== 'print' && b !== 'sign' && !(q === 0 && n === 'steer'); mesh.receiveShadow = b !== 'glass'; if (b === 'glass') mesh.renderOrder = 3; o.add(mesh); } root.add(o); } this.object.add(root); l = this.levels[q] = { root, g }; }
    l.root.visible = true; this.q = q; this.now = l.g;
  }
  /* pose from Drive.pose(v); lights: { head, tail, brake, blink, glow, day } */
  show(p, lights) { const g = this.now; for (const n in g) { const m = p[n] || (HUNG.has(n) ? p.body : null); if (m) { g[n].matrix.fromArray(m); g[n].matrixWorldNeedsUpdate = true; } } const w = this.mats.lamp.power; w[0] = lights.head; w[1] = lights.tail; w[2] = lights.brake; w[3] = lights.blink; w[4] = lights.glow; w[5] = lights.day; }
  /* the side stand folds up while riding; the windscreen may be gone */
  state(riding, broken) { const g = this.now; if (g.stand) g.stand.visible = !riding; if (g.screen) g.screen.visible = !broken; if (g.broken) g.broken.visible = !!broken; }
  dispose() { this.object.removeFromParent(); this.mats.paint.dispose(); this.mats.lamp.dispose(); }
}

/* keeps one Vehicle for everything in Drive.vehicles. Call update once a frame after Drive.update */
export function createFleet(Drive, scene, { far = 260 } = {}) {
  const map = new Map(), group = new THREE.Group(); group.name = 'vehicles'; scene.add(group); const fleet = { group, map, near: 14, mid: 26, of: v => map.get(v) };
  fleet.update = (eye, night = false, active = Drive.active) => {
    let best = null, bd = fleet.near; const D = []; for (const v of Drive.vehicles) { const d = Math.hypot(v.x - eye.x, v.y - eye.y, v.z - eye.z); D.push(d); if (!active && d < bd) { bd = d; best = v; } } if (active) best = active; let made = false;
    Drive.vehicles.forEach((v, i) => {
      let o = map.get(v); if (!o) { o = new Vehicle(v.model, v.col); group.add(o.object); map.set(v, o); }
      /* the basement has a roof: from above ground nothing in it can be seen */ o.object.visible = v === active || (D[i] < far && !(v.y < -2 && eye.y > -1 && D[i] > 24)); if (!o.object.visible) return; if (o.col !== v.col) o.setColour(o.col = v.col);
      /* one new shape a frame at most, so walking up to a vehicle never stops the picture */
      let q = v === best ? 0 : D[i] < fleet.mid ? 1 : 2; if (o.q === 1 && q === 2 && D[i] < fleet.mid + 6) q = 1; if (!built.has(v.model + q) && o.q >= 0) { if (made && v !== active) q = o.q; made = true; } const p = Drive.pose(v); o.level(q, p);
      const on = v === active || v.ai; o.pose = p; o.state(on || v.lie > .2, v.broken); o.show(p, { head: on || night ? 5 : .25, tail: on || night ? 1.6 : .15, brake: on && v.brakeNow ? 5 : .12, blink: .15, glow: on || night ? 2.6 : .8, day: on || night ? 3.2 : .7 });
    });
    for (const [v, o] of map) if (!Drive.vehicles.includes(v)) { o.dispose(); map.delete(v); }
  };
  /* build the shapes ahead of time, a few at a time; progress 0..1 */
  fleet.prepare = async (progress = () => { }) => { const need = [...new Set(Drive.vehicles.map(v => v.model))].flatMap(m => [1, 2, 0].map(q => [m, q])); for (let i = 0; i < need.length; i++) { shapes(...need[i]); progress((i + 1) / need.length); await new Promise(r => setTimeout(r)); } };
  return fleet;
}
