/* The portraits of the interface, photographed in the game itself: node tools/portraits.mjs [page.html] [out.webp]
   Builds playground 2 when no page is given. 4 x 3 squares of 172 px in the order of FACE in src2/ui/data.js. Rerun after any change to faces or clothes, then build again. */
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; const { chromium } = createRequire(import.meta.url)('playwright');
const dir = new URL('..', import.meta.url).pathname, out = path.resolve(process.argv[3] || dir + 'assets/ui/faces2.webp'); let html = process.argv[2];
if (!html) { html = '/tmp/portraits.html'; execFileSync('node', [dir + 'build.mjs', html], { cwd: dir, env: { ...process.env, V: '2' }, stdio: 'inherit' }); }
const S = 344, IDS = /FACE = (\[.*?\])/.exec(fs.readFileSync(dir + 'src2/ui/data.js', 'utf8'))[1].replace(/'/g, '"');
/* what each one looks like in the picture: mood, turn of the body */
const POSE = { fresher: ['smile', .30], gamer: ['smug', -.32], achiever: ['smile', .26], fashionista: ['smug', -.34], corporate: ['smile', .30], traditional: ['smile', -.24], uncle: ['smug', .28], lazy: ['sleepy', -.24], hr: ['smile', .30], survivor: ['worried', -.28], intern: ['excited', .26], bro: ['smug', -.30] };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: S, height: S }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('ERR', e.message)); await p.goto('file://' + path.resolve(html) + '?still'); await p.waitForFunction(() => window.PG?.ready, null, { timeout: 120000 });
const url = await p.evaluate(async ({ S, ids, POSE }) => {
  const P = window.PG, V = P.view, T = P.THREE; V.setQuality('high'); P.on.setTime('dusk'); P.on.start(); P.S.mode = 'walk'; for (const [k, v] of [['vignette', 0], ['grain', 0], ['bloom', .15], ['exposure', 1.34], ['warmth', .02]]) V.look.set(k, v);
  /* a small studio on the plaza: a seamless backdrop, a soft key, the game's own fill and edge light */
  const x = 0, z = 40, sc = V.scene, keep = new Set(), W = document.createElement('canvas'); W.width = W.height = 256; const g = W.getContext('2d'), R = g.createRadialGradient(150, 96, 10, 128, 128, 190); R.addColorStop(0, '#5f7a72'); R.addColorStop(.45, '#2f4a45'); R.addColorStop(1, '#101b1a'); g.fillStyle = R; g.fillRect(0, 0, 256, 256);
  const tx = new T.CanvasTexture(W); tx.colorSpace = T.SRGBColorSpace; const wall = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), new T.MeshBasicMaterial({ map: tx, fog: false })); wall.position.set(x, 1.4, z - 1.5); sc.add(wall);
  const sheet = document.createElement('canvas'); sheet.width = S * 2; sheet.height = S * 1.5; const G = sheet.getContext('2d'); G.imageSmoothingQuality = 'high';
  for (const [i, id] of ids.entries()) {
    P.on.become(id); P.player.teleport({ x, y: 0, z, yaw: 0, seat: null }); const m = P.player.motion, [mood, turn] = POSE[id]; m.yaw = turn; const c = V.camera, h = P.me.char.info.h;
    for (const o of sc.children) if (o.isGroup && o !== P.me.char.object) o.visible = false; for (const n of P.npcs) n.char.object.visible = false;
    for (let k = 0; k < 45; k++) { m.look = { x: x + .10, y: 1.5 * h, z: z + 2.4 }; P.me.anim.update(1 / 30, m); P.me.char.face.mood = mood; P.me.char.face.blink = 0; }
    /* no blink in the picture */ for (let k = 0; k < 12; k++) { P.me.char.face.mood = mood; P.me.char.updateFace(1 / 30); }
    const H = P.me.char.bones.head.getWorldPosition(new T.Vector3()); c.clearViewOffset(); c.position.set(x + .06, H.y + .11, z + 2.15); c.up.set(0, 1, 0); c.lookAt(H.x * .8 + x * .2, H.y + .062, H.z); c.fov = 19.5; c.updateProjectionMatrix(); c.updateMatrixWorld(); V.focus.set(x, 0, z); V.portrait = false;
    for (let k = 0; k < 3; k++) { P.me.char.object.visible = true; V.render(1 / 30); } const n = S / 2, q = document.getElementById('c'); G.drawImage(q, (i % 4) * n, (i / 4 | 0) * n, n, n);
  }
  return sheet.toDataURL('image/webp', .9);
}, { S, ids: JSON.parse(IDS), POSE }); await b.close();
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log(out, (fs.statSync(out).size / 1000).toFixed(0) + ' kB');
