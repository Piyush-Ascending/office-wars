/* node vehicles/test/sim.cjs [model ...]   how each vehicle drives, in numbers: no pictures needed */
const fs = require('fs'), vm = require('vm'), root = __dirname + '/../../', c = vm.createContext({ console, Math, innerHeight: 400, innerWidth: 800, addEventListener() { } }); c.globalThis = c;
vm.runInContext(['src/legacy/math.js', 'src/legacy/shim.js', 'vendor/drive.js'].map(f => fs.readFileSync(root + f, 'utf8')).join('\n') + ';this.Drive=Drive', c); const D = c.Drive, H = 1 / 60; D.auto = true; D.setWorld({ ground: () => 0, surface: () => 'road', solids: [] });
const f = (n, k = 1) => n == null ? '   - ' : n.toFixed(k).padStart(5), list = process.argv.slice(2);
for (const k of list.length ? list : Object.keys(D.SPEC)) {
  D.vehicles.length = 0; const v = D.add(k, 0, 0, 0); D.enter(v); const I = o => Object.assign(D.input, { steer: 0, gas: 0, brake: 0, slide: false, wheelie: false }, o), run = (s, g) => { for (let t = 0; t < s; t += H) { D.update(H); if (g && g(t + H)) return t + H; } return null; }, set = o => Object.assign(v, { yaw: 0, vx: 0, vz: 0, w: 0, lean: 0, leanV: 0, steer: 0, drift: 0, side: 0, reverse: false }, o), sp = () => Math.hypot(v.vx, v.vz), be = () => Math.atan2(v.vs, v.vf) * 57.3;
  I({ gas: 1 }); const t60 = run(60, () => v.vf >= 60 / 3.6); let t100 = run(60, () => v.vf >= 100 / 3.6); if (t100) t100 += t60; run(70); const top = v.vf * 3.6;
  set({ vz: Math.min(22.2, top / 3.6) }); let z = v.z; I({ brake: 1 }); run(9, () => v.vf < .4); const stop = v.z - z;
  set({ vz: 13.9 }); I({ steer: 1, gas: .5 }); let q = run(9, () => Math.abs(v.yaw) > Math.PI / 2); run(1); const R = sp() / Math.abs(v.w), g = sp() * Math.abs(v.w) / 9.81;
  set({ vz: 16 }); I({ steer: .8, gas: 1, slide: true }); const b = []; for (let i = 0; i < 6; i++) { run(.5); b.push(be().toFixed(0) + '@' + (sp() * 3.6).toFixed(0)); } I({ steer: -1, gas: 1, slide: true }); run(1.2); b.push('swing ' + be().toFixed(0)); I({ gas: .6 }); run(1.2); b.push('out ' + be().toFixed(1));
  set({}); D.update(H); I({ gas: 1, slide: true, steer: .6 }); run(3); const burn = `burn ${v.burn.toFixed(2)} moved ${sp().toFixed(1)} spin ${v.w.toFixed(1)} yaw ${(v.yaw * 57).toFixed(0)}`;
  console.log(k.padEnd(9), '0-60', f(t60), ' 0-100', f(t100), ' top', f(top, 0), ' stop', f(stop, 0), 'm  corner R', f(R, 0), 'g', f(g, 2), '90deg', f(q), ' drift', b.join(' '), ' |', burn);
}
