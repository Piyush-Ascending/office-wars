/* node ride/test/drive-fuzz.mjs built.html : every vehicle driven at random for a minute, crashes included. Looks for broken numbers, driving through things and people who never get up */
import { createRequire } from 'node:module'; const { chromium } = createRequire(new URL('../../shot.mjs', import.meta.url))(process.env.PLAYWRIGHT || 'playwright'); import path from 'node:path';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await b.newPage({ viewport: { width: 64, height: 40 } }); page.on('pageerror', e => console.log('ERR', e.stack?.slice(0, 600)));
await page.goto('file://' + path.resolve(process.argv[2]) + '?still'); await page.waitForFunction(() => window.PG?.ready, null, { timeout: 120000 });
const r = await page.evaluate(() => { const P = PG, out = []; P.on.start(); Drive.auto = true;
  const home = Drive.vehicles.map(v => ({ x: v.x, z: v.z, y: v.y, yaw: v.yaw }));
  for (const v of [...Drive.vehicles]) { const o = { model: v.model, far: 0, top: 0, falls: 0, inside: 0, deepest: 0, bad: 0, low: 0, stuck: 0 }; let t = 0, wait = 0, fell = 0; P.S.near = { kind: 'vehicle', v }; P.on.act(); if (P.S.mode !== 'drive') { out.push({ model: v.model, mode: P.S.mode }); continue; }
    for (let i = 0; i < 1800; i++) {
      if ((wait -= 1) < 0) { wait = 8 + Math.random() * 40; Object.assign(Drive.input, { steer: Math.random() < .4 ? 0 : Math.random() * 2 - 1, gas: Math.random() < .8 ? 1 : 0, brake: Math.random() < .15 ? 1 : 0, slide: Math.random() < .2, wheelie: Math.random() < .15 }); }
      const x0 = v.x, z0 = v.z, m = P.S.mode; P.step([1 / 60, 1 / 30, .05][i % 3]); if (![v.x, v.y, v.z, v.vx, v.vz, v.w, v.lean, v.steer].every(Number.isFinite)) { o.bad++; break; }
      const sp = Math.hypot(v.vx, v.vz); o.top = Math.max(o.top, sp * 3.6); const j = Math.hypot(v.x - x0, v.z - z0); if (m === 'drive' && P.S.mode === 'drive' && j > sp * .05 + .8) o.jump = Math.max(o.jump || 0, +j.toFixed(1)); const g = P.world.ground(v.x, v.z, v.y + .5); if (!Number.isFinite(g) || v.y < g - .3) o.low++;
      for (const q of P.world.solids) { if (q.off || q.hx === undefined || q.y1 < v.y + .4 || q.y0 > v.y + .8) continue; const dx = v.x - q.x, dz = v.z - q.z, c = Math.cos(q.yaw || 0), s = Math.sin(q.yaw || 0), d = Math.min(q.hx - Math.abs(dx * c - dz * s), q.hz - Math.abs(dx * s + dz * c)); if (d > .05) { o.inside++; o.deepest = Math.max(o.deepest, d); } }
      if (P.S.mode === 'fall') { if (!fell++) o.falls++; if (fell > 400) { o.stuck++; break; } } else { fell = 0; if (P.S.mode === 'walk') { v.lie = v.lie0 = 0; v.lieTo = undefined; v.loose = false; P.S.near = { kind: 'vehicle', v }; P.on.act(); if (P.S.mode !== 'drive') o.noBoard = (o.noBoard || 0) + 1; } }
      t++;
    } for (let i = 0; i < 400 && P.S.mode === 'fall'; i++) P.step(1 / 30); if (Drive.active) { Object.assign(v, { vx: 0, vz: 0, vy: 0, lift: 0, burning: false }); Drive.rescue(); Object.assign(Drive.input, { gas: 0, brake: 0, slide: false, wheelie: false }); v.vx = v.vz = 0; P.on.act?.(); if (Drive.active) Drive.exit(); } o.top |= 0; o.deepest = +o.deepest.toFixed(2); o.end = P.S.mode; out.push(o); Object.assign(v, home[Drive.vehicles.indexOf(v)]); }
  return out; });
for (const o of r) console.log(JSON.stringify(o)); await b.close();
