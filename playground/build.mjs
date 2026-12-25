/* node build.mjs  ->  dist/playground.html, one file with everything inside
   PACKS=<folder> node build.mjs dist/private.html  ->  the same with trial recordings (voices1, trial-vehicles, crash) from that folder instead of the empty packs in assets/audio.
   Trial recordings may not be handed out: that file is for Piyush's own link only, never for this repository or the testers' page.
   V=2 node build.mjs  ->  dist/playground2.html from src2/, the grown-up version. src/ stays as the testers have it. */
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const dir = new URL('.', import.meta.url).pathname, src = process.env.V === '2' ? 'src2/' : 'src/', out = path.resolve(dir, process.argv[2] || (src === 'src2/' ? 'dist/playground2.html' : 'dist/playground.html')), read = f => fs.readFileSync(dir + f, 'utf8');
const packs = process.env.PACKS && { name: 'packs', setup(b) { b.onLoad({ filter: /assets\/audio\/(voices1|trial-vehicles|crash)\.(bin|json)$/ }, a => { const f = path.join(process.env.PACKS, path.basename(a.path)); return { contents: fs.readFileSync(f), loader: f.endsWith('.bin') ? 'binary' : 'json' }; }); } };
if (packs && !process.argv[2]) throw new Error('name the private file, for example dist/private.html');
const r = await build({ plugins: packs ? [packs] : [], entryPoints: [dir + src + 'main.js'], bundle: true, write: false, format: 'iife', minify: !process.env.DEV, target: 'es2022', loader: { '.glb': 'binary', '.bin': 'binary', '.webp': 'dataurl', '.jpg': 'dataurl', '.png': 'dataurl', '.svg': 'text', '.css': 'text', '.woff2': 'dataurl', '.glsl': 'text' }, legalComments: 'none' });
const safe = s => s.replace(/<\/script/gi, '<\\/script'), classic = [src + 'legacy/math.js', src + 'legacy/shim.js', 'vendor/drive.js'].map(read).join('\n');
fs.mkdirSync(dir + 'dist', { recursive: true });
fs.writeFileSync(out, read(src + 'index.html').replace('<!--SCRIPTS-->', () => `<script>\n${safe(classic)}\nwindow.R=R;window.Drive=Drive;\n</script>\n<script>${safe(r.outputFiles[0].text)}</script>`));
console.log(out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB');
