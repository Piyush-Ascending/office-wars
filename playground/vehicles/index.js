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

/* parts that simply go with the body */
const HUNG = new Set(['swing', 'stand', 'screen', 'broken']);
const DRAW = ['paint', 'trim', 'print', 'sign', 'lamp', 'glass'];
export class Vehicle {
  constructor(model, hex) { const m = materials(); this.model = model; this.mats = { trim: m.trim, glass: m.glass, print: m.print, paint: m.paint(hex), lamp: m.lamp(), get sign() { return m.sign(); } }; this.object = new THREE.Group(); this.object.name = 'vehicle ' + model; this.object.matrixAutoUpdate = false; this.levels = []; this.q = -1; }
  setColour(hex) { this.mats.paint.color.set(hex); }
  level(q) {
    if (this.q === q) return; for (const l of this.levels) if (l) l.root.visible = false; let l = this.levels[q];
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
      o.object.visible = v === active || D[i] < far; if (!o.object.visible) return; if (o.col !== v.col) o.setColour(o.col = v.col);
      /* one new shape a frame at most, so walking up to a vehicle never stops the picture */
      let q = v === best ? 0 : D[i] < fleet.mid ? 1 : 2; if (o.q === 1 && q === 2 && D[i] < fleet.mid + 6) q = 1; if (!built.has(v.model + q) && o.q >= 0) { if (made && v !== active) q = o.q; made = true; } o.level(q);
      const on = v === active || v.ai, p = Drive.pose(v); o.pose = p; o.state(on || v.lie > .2, v.broken); o.show(p, { head: on || night ? 5 : .25, tail: on || night ? 1.6 : .15, brake: on && v.brakeNow ? 5 : .12, blink: .15, glow: on || night ? 2.6 : .8, day: on || night ? 3.2 : .7 });
    });
    for (const [v, o] of map) if (!Drive.vehicles.includes(v)) { o.dispose(); map.delete(v); }
  };
  /* build the shapes ahead of time, a few at a time; progress 0..1 */
  fleet.prepare = async (progress = () => { }) => { const need = [...new Set(Drive.vehicles.map(v => v.model))].flatMap(m => [1, 2, 0].map(q => [m, q])); for (let i = 0; i < need.length; i++) { shapes(...need[i]); progress((i + 1) / need.length); await new Promise(r => setTimeout(r)); } };
  return fleet;
}
