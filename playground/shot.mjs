/* node shot.mjs out.jpg [WxH] ["js run in the page, with P = window.PG"]...   Every js snippet gives one picture: out.jpg, out-1.jpg ...
   The page's own loop is stopped (?still); P.step(dt, n) runs n frames of dt seconds without drawing, then the shot draws once.
   env HTML=other.html, UI=1 to photograph the whole page with the interface, TOUCH=1 for a phone. */
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'); import fs from 'node:fs'; import path from 'node:path';
const [out = 'shot.jpg', size = '640x360', ...js] = process.argv.slice(2), [w, h] = size.split('x').map(Number), html = path.resolve(process.env.HTML || new URL('dist/playground.html', import.meta.url).pathname);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH, deviceScaleFactor: +(process.env.DPR || 1) });
page.on('pageerror', e => console.log('ERR', e.stack?.slice(0, 900))); page.on('console', m => /error|warn/.test(m.type()) && console.log(m.type(), m.text().slice(0, 500)));
await page.goto('file://' + html + '?still'); await page.waitForFunction(() => window.PG?.ready, null, { timeout: 120000 });
for (const [i, s] of (js.length ? js : ['']).entries()) {
  const r = await page.evaluate(async s => { const P = window.PG, v = await new (Object.getPrototypeOf(async function () { }).constructor)('P', s)(P); const t = performance.now(); P.draw(); const c = document.getElementById('c'), d = c.toDataURL('image/jpeg', .9); return { v, d, ms: Math.round(performance.now() - t), info: P.info() }; }, s);
  const f = i ? out.replace(/(\.\w+)$/, `-${i}$1`) : out; if (process.env.UI) await page.screenshot({ path: f, type: 'jpeg', quality: 90 }); else fs.writeFileSync(f, Buffer.from(r.d.split(',')[1], 'base64')); console.log(f, r.ms + 'ms', JSON.stringify(r.info), r.v === undefined ? '' : JSON.stringify(r.v));
}
await b.close();
