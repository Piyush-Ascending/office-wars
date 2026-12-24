/* node build.mjs  ->  dist/playground.html, one file with everything inside */
import { build } from 'esbuild'; import fs from 'node:fs';
const dir = '/home/user/office-wars/playground/', out = process.argv[2] || 'dist/playground.html', read = f => fs.readFileSync(dir + f, 'utf8');
const r = await build({ entryPoints: [dir + 'src/main.js'], bundle: true, write: false, format: 'iife', minify: !process.env.DEV, target: 'es2022', loader: { '.glb': 'binary', '.bin': 'binary', '.webp': 'dataurl', '.jpg': 'dataurl', '.png': 'dataurl', '.svg': 'text', '.css': 'text', '.woff2': 'dataurl', '.glsl': 'text' }, legalComments: 'none', plugins: [{ name: 'real', setup(b) { b.onResolve({ filter: /chars\/index\.js$/ }, a => ({ path: dir + 'src/chars/real.js' })); } }] });
const safe = s => s.replace(/<\/script/gi, '<\\/script'), classic = ['src/legacy/math.js', 'src/legacy/shim.js', 'vendor/drive.js'].map(read).join('\n');
fs.mkdirSync(dir + 'dist', { recursive: true });
fs.writeFileSync(dir + out, read('src/index.html').replace('<!--SCRIPTS-->', () => `<script>\n${safe(classic)}\nwindow.R=R;window.Drive=Drive;\n</script>\n<script>${safe(r.outputFiles[0].text)}</script>`));
console.log(out, (fs.statSync(dir + out).size / 1e6).toFixed(2) + ' MB');
