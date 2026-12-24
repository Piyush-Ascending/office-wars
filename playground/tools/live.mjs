/* Plays the built page in real time with real touches: node tools/live.mjs out-prefix WxH */
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '/tmp/live', size = '844x390'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), errs = [];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('file://' + (process.env.HTML || new URL('../dist/playground.html', import.meta.url).pathname)); await p.screenshot({ path: out + '-splash.jpg', type: 'jpeg' });
await p.waitForFunction(() => window.PG?.ready, null, { timeout: 90000 }); await p.evaluate(() => PG.view.setQuality('low')); await p.waitForTimeout(3000);
const st = () => p.evaluate(() => { const m = PG.player.motion; return { mode: PG.S.mode, x: +m.x.toFixed(2), z: +m.z.toFixed(2), speed: +m.speed.toFixed(2), near: PG.S.near?.label, kmh: Math.round(Drive.kmh) }; }), say = async t => console.log(t, JSON.stringify(await st()));
const c = await p.context().newCDPSession(p), touch = (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
await p.tap('.big'); await p.waitForTimeout(2500); await say('started');
const sx = w * .15, sy = h * .72; await touch('touchStart', [sx, sy]); await touch('touchMove', [sx, sy - 45]); await p.waitForTimeout(3500); await say('walking'); await touch('touchEnd'); await p.waitForTimeout(1000); await say('stopped');
await p.evaluate(() => PG.player.teleport({ x: -5.1, z: 54.4, yaw: 0 })); await p.waitForTimeout(1200); await say('by the uncle'); await p.tap('.act'); await p.waitForTimeout(1500); await say('talking'); await p.screenshot({ path: out + '-talk.jpg', type: 'jpeg' });
for (let i = 0; i < 12 && (await st()).mode === 'talk'; i++) { const k = await p.$('.picks button'); if (k && await k.isVisible()) await k.tap(); else await p.tap('.say'); await p.waitForTimeout(500); } await say('after the talk');
for (const v of [0, 2]) { await p.evaluate(v => { const q = Drive.vehicles[v]; PG.player.teleport({ x: q.x + Math.cos(q.yaw) * 1.25, z: q.z - Math.sin(q.yaw) * 1.25, yaw: 0 }); }, v); await p.waitForTimeout(1500); await say('by a vehicle'); await p.tap('.act'); await p.waitForTimeout(1000);
  const g = await (await p.$('#dv .gas')).boundingBox(); await touch('touchStart', [g.x + g.width / 2, g.y + g.height / 2]); await p.waitForTimeout(2500); await say('driving'); await p.screenshot({ path: `${out}-drive${v}.jpg`, type: 'jpeg' }); await touch('touchEnd');
  await p.evaluate(() => { const a = Drive.active; a.vx = a.vz = a.vf = 0; }); await p.waitForTimeout(400); await p.tap('#dv .out'); await p.waitForTimeout(1000); await say('out'); }
await p.tap('.hud .menu'); await p.waitForTimeout(1500); await p.screenshot({ path: out + '-menu.jpg', type: 'jpeg' }); console.log('errors', errs.length, errs.slice(0, 3)); await b.close();
