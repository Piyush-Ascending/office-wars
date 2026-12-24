/* node tools/audio/pack.mjs <clips folder> <name>  ->  assets/audio/<name>.bin and <name>.json
   Clips folder (not in this public repository: the ElevenLabs terms do not allow effects to be handed out as separate files):
     sfx/<name>.<take>.mp3|wav          effects, <name> may contain folders. A .keep.mp3 file is packed as it is.
     say/<speaker>/<talk>.<part>.<line>.mp3|wav   spoken lines
   Every clip becomes mono, without silence at its ends; the list carries a gain that brings effects to the same peak. Spoken lines also get a mouth track: 25 times a second loudness, open, wide, round. */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const [root, name] = process.argv.slice(2), out = path.join(path.dirname(new URL(import.meta.url).pathname), '../../assets/audio/'), RATE = 16000, FPS = 25, N = 512;
if (!root || !name) { console.error('usage: pack.mjs <clips folder> <name>'); process.exit(1); }
const ff = (args, input) => execFileSync('ffmpeg', ['-v', 'fatal', '-nostdin', ...args], { input, maxBuffer: 1 << 28 }), walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const pcm = f => { const b = ff(['-i', f, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };
/* energy of one window between two frequencies, from a plain Fourier sum over the bins that matter */
const COS = Float32Array.from({ length: N }, (_, i) => Math.cos(2 * Math.PI * i / N)), HANN = COS.map(c => .5 - .5 * c), bin = f => Math.round(f * N / RATE);
const spectrum = (x, at) => { const s = new Float32Array(N / 2); for (let k = 2; k < 224; k++) { let a = 0, b = 0; for (let i = 0; i < N; i += 1) { const v = (x[at + i] || 0) * HANN[i], j = k * i % N; a += v * COS[j]; b += v * COS[(j + N * 3 / 4) % N]; } s[k] = a * a + b * b; } return s; };
const band = (s, lo, hi) => { let e = 1e-9; for (let k = bin(lo); k < bin(hi); k++) e += s[k]; return e; }, unit = v => Math.max(0, Math.min(1, v));
export function mouthTrack(x) {
  const n = Math.ceil(x.length / RATE * FPS), rows = []; for (let f = 0; f < n; f++) { const s = spectrum(x, Math.round(f * RATE / FPS)), all = band(s, 100, 6500); rows.push({ db: 10 * Math.log10(all), a: Math.log(band(s, 550, 1100) / band(s, 150, 450)), e: Math.log(band(s, 1700, 3000) / band(s, 600, 1300)), hiss: band(s, 3800, 6500) / all }); }
  const loud = rows.map(r => r.db).sort((a, b) => a - b)[Math.floor(n * .95)] ?? 0, voiced = rows.filter(r => r.db > loud - 22 && r.hiss < .4), pct = k => { const v = voiced.map(r => r[k]).sort((a, b) => a - b), q = p => v[Math.floor((v.length - 1) * p)] ?? 0; return [q(.1), Math.max(.5, q(.9) - q(.1))]; }, A = pct('a'), E = pct('e'), t = new Uint8Array(n * 4);
  rows.forEach((r, i) => { const level = unit(1 + (r.db - loud) / 26), s = r.hiss > .4, a = unit((r.a - A[0]) / A[1]), e = unit((r.e - E[0]) / E[1]), v = s ? [level * .6, level * .15, level * .7, 0] : [level, level * (.3 + .7 * a), level * e * .9, level * unit(1 - e * 1.6) * (1 - a * .6)]; v.forEach((q, k) => t[i * 4 + k] = Math.round(unit(q) * 255)); });
  return Buffer.from(t).toString('base64');
}
const parts = [], list = {}; let at = 0, talk = 0;
for (const f of walk(root).sort()) {
  const id = path.relative(root, f).replace(/(\.keep)?\.(mp3|wav|ogg|m4a)$/, ''); if (id === path.relative(root, f)) continue; const voice = id.startsWith('say/'), keep = f.includes('.keep.');
  const trim = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02', data = keep ? fs.readFileSync(f) : ff(['-i', f, '-af', `${trim},areverse,${trim},areverse,` + (voice ? 'highpass=f=70,loudnorm=I=-17:TP=-2:LRA=9' : 'alimiter=limit=0.8'), '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', voice ? '32k' : '48k', '-write_xing', '1', '-f', 'mp3', '-']);
  const tmp = path.join(fs.mkdtempSync('/tmp/pack-'), 'c.mp3'); fs.writeFileSync(tmp, data); let x; try { x = pcm(tmp); } catch { console.warn('left out, cannot be played:', id); continue; } finally { fs.rmSync(path.dirname(tmp), { recursive: true }); }
  list[id] = [at, data.length, +(x.length / RATE).toFixed(2)]; if (voice) { list[id].push(mouthTrack(x)); talk++; } else { let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v)); list[id].push(+Math.min(6, .7 / (peak || 1)).toFixed(2)); } parts.push(data); at += data.length;
}
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + name + '.bin', Buffer.concat(parts)); fs.writeFileSync(out + name + '.json', JSON.stringify(list));
console.log(`${name}: ${Object.keys(list).length} clips, ${talk} spoken, ${(at / 1e6).toFixed(2)} MB`);
