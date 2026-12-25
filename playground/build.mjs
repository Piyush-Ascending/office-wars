/* node build.mjs  ->  dist/playground.html, one file with everything inside
   There is one version only: what this makes is what everybody gets, so everything in assets/ must be free to hand out.
   V=2 node build.mjs  ->  dist/playground2.html from src2/, the grown-up version. src/ stays as the testers have it. */
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const dir = new URL('.', import.meta.url).pathname, src = process.env.V === '2' ? 'src2/' : 'src/', out = path.resolve(dir, process.argv[2] || (src === 'src2/' ? 'dist/playground2.html' : 'dist/playground.html')), read = f => fs.readFileSync(dir + f, 'utf8');
const r = await build({ entryPoints: [dir + src + 'main.js'], bundle: true, write: false, format: 'iife', minify: !process.env.DEV, target: 'es2022', loader: { '.glb': 'binary', '.bin': 'binary', '.webp': 'dataurl', '.jpg': 'dataurl', '.png': 'dataurl', '.svg': 'text', '.css': 'text', '.woff2': 'dataurl', '.glsl': 'text' }, legalComments: 'none' });
const safe = s => s.replace(/<\/script/gi, '<\\/script'), classic = [src + 'legacy/math.js', src + 'legacy/shim.js', 'vendor/drive.js'].map(read).join('\n');
fs.mkdirSync(dir + 'dist', { recursive: true });
fs.writeFileSync(out, read(src + 'index.html').replace('<!--SCRIPTS-->', () => `<script>\n${safe(classic)}\nwindow.R=R;window.Drive=Drive;\n</script>\n<script>${safe(r.outputFiles[0].text)}</script>`));
console.log(out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB');
