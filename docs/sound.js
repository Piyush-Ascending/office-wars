'use strict';
/* ================================================================
   Office Wars sound. Voices and most effects are real or open recordings kept in sfx.js (see
   CREDITS-SOUND.md); music, menu tones and a stand-in for every sound are synthesised here.

   How it works:
   1. Short sounds, footsteps and voices are painted once into buffers (class Paint),
      ahead of time in a helper thread (or here, between frames, if that is not allowed).
   2. Playing one is cheap: buffer > low-pass > gain > 3D panner, plus a room reverb send.
   3. Beds (air, murmur, traffic) and the three songs are seamless loops.
   4. The engine (makeEngine) works against an explicit "now", so the same code plays live and
      rebuilds a recorded log offline (Snd.renderLog) for the trailer.
   5. Recordings are decoded in the background, most used first; until one is ready the painted sound plays.

   Extra calls: Snd.play(name, pos, opt) also takes Snd.play(name, { pos, gain, rate, delay }).
   Loops (Snd.loops: metro, traffic, birds, fountain, liftmotor, office) keep going until stopped:
     const l = Snd.play('metro', { gain: .8 }); l.set({ gain: .3 }, 1.5); l.stop(.5);   or Snd.stop('metro', .5)
   Give opt.id to run the same loop twice, opt.pos to place it in the room, loop: true to repeat any sound.
   ================================================================ */
const Snd = (function forge() {
  const RATE = 32000, SONG_RATE = 24000, TAU = Math.PI * 2, MAX_VOICES = 28;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  const num = (v, d) => Number.isFinite(v) ? v : d;

  /* ---------- small maths: random numbers, noise, filter ---------- */
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  let noiseTable = null;
  const noise = () => { if (!noiseTable) { const r = rng(7); noiseTable = new Float32Array(65536); for (let i = 0; i < 65536; i++) noiseTable[i] = r() * 2 - 1; } return noiseTable; };

  /* one cycle of a wave made from harmonic levels, kept for reuse */
  const cycles = new Map(), cycle = (parts = [1]) => { const id = parts.join(); let w = cycles.get(id); if (!w) { cycles.set(id, w = new Float32Array(2050)); for (let i = 0; i < 2050; i++) parts.forEach((g, k) => { w[i] += g * Math.sin(TAU * i * (k + 1) / 2048); }); } return w; };

  /* state variable filter: run() returns the band, .lo and .hi hold the other outputs */
  class Svf {
    constructor(f, q, rate = RATE) { this.rate = rate; this.x = this.y = this.lo = this.hi = 0; if (f) this.set(f, q); }
    set(f, q = .7) { const g = Math.tan(Math.PI * clamp(f, 20, this.rate * .46) / this.rate); this.k = 1 / q; this.a = 1 / (1 + g * (g + this.k)); this.b = g * this.a; this.c = g * this.b; }
    run(v) {
      const h = v - this.y, band = this.a * this.x + this.b * h, low = this.y + this.b * this.x + this.c * h;
      this.x = 2 * band - this.x; this.y = 2 * low - this.y; this.lo = low; this.hi = v - this.k * band - low; return band * this.k;
    }
  }

  /* ---------- Paint: one sound being drawn into a buffer ---------- */
  class Paint {
    constructor(dur, seed) { this.d = new Float32Array(Math.ceil(dur * RATE)); this.rand = rng(seed); }
    rnd(a, b) { return a + (b - a) * this.rand(); }
    pick(list) { return list[Math.floor(this.rand() * list.length)]; }
    /* fn(sample, seconds, progress) is added under an envelope: soft attack, exponential fall, rounded end */
    shape(at, dur, { a = .002, dec = 5 }, fn) {
      const from = Math.max(0, Math.round(at * RATE)), n = Math.min(Math.round(dur * RATE), this.d.length - from);
      for (let i = 0; i < n; i++) {
        const s = i / RATE, x = s / dur; let e = s < a ? .5 - .5 * Math.cos(Math.PI * s / a) : Math.exp(-dec * (s - a) / dur);
        if (x > .85) e *= .5 + .5 * Math.cos(Math.PI * (x - .85) / .15);
        this.d[from + i] += e * fn(i, s, x);
      }
    }
    /* filtered noise whose centre glides from f to o.to */
    hiss(at, dur, f, q, g, o = {}) {
      const N = noise(), off = Math.floor(this.rand() * 65536), flt = new Svf(f, q), soft = new Svf(f * 2.4, .7), to = o.to || f, kind = o.kind || 'bp';
      const width = kind === 'bp' ? f / q * 1.57 : kind === 'lp' ? f : RATE / 2 - f, gain = g * Math.min(7, Math.sqrt(RATE / 2 / width));
      this.shape(at, dur, o, (i, s, x) => { if (to !== f && !(i & 15)) { const c = f * Math.pow(to / f, x); flt.set(c, q); soft.set(c * 2.4, .7); } const b = flt.run(N[i + off & 65535]); return gain * (kind === 'bp' ? (soft.run(b), soft.lo) : kind === 'lp' ? flt.lo : flt.hi); });
    }
    /* pitched tone: parts are harmonic levels, fast makes a drum-like drop, wob = [Hz, depth] */
    tone(at, dur, f, g, o = {}) {
      const to = o.to || f, wave = cycle(o.parts), wob = o.wob; let ph = 0, step = 0;
      this.shape(at, dur, { a: o.a ?? .003, dec: o.dec }, (i, s, x) => {
        const w = ph | 0, v = wave[w] + (wave[w + 1] - wave[w]) * (ph - w); if (!(i & 7)) step = 2048 / RATE * (to === f ? f : f * Math.pow(to / f, o.fast ? 1 - Math.exp(-7 * x) : x)) * (wob ? 1 + wob[1] * Math.sin(TAU * wob[0] * s) : 1);
        ph += step; if (ph >= 2048) ph -= 2048; return v * g;
      });
    }
    /* drum-like body: the pitch falls quickly from f to `to` */
    drop(at, dur, f, to, g, o) { this.tone(at, dur, f, g, { ...o, to, fast: 1 }); }
    /* dull rumble below f */
    low(at, dur, f, g, o) { this.hiss(at, dur, f, .7, g, { ...o, kind: 'lp' }); }
    /* struck object: list of [Hz, level, seconds to fade 60 dB] */
    ring(at, g, modes) {
      for (const [f, amp, t60] of modes) {
        const from = Math.round(at * RATE), n = Math.min(Math.round(t60 * 1.15 * RATE), this.d.length - from), w = TAU * f / RATE, r = Math.exp(-6.9 / (t60 * RATE)), c = 2 * r * Math.cos(w);
        let y1 = 0, y2 = -Math.sin(w) / r * amp * g; for (let i = 0; i < n; i++) { const y = c * y1 - r * r * y2; this.d[from + i] += y1; y2 = y1; y1 = y; }
      }
    }
    bell(at, f, g, t) { this.ring(at, g, [[f, .7, t], [f * 2.003, .22, t * .6], [f * 3.01, .1, t * .35], [f * 4.17, .05, t * .2]]); }
    peak() { let m = 1e-6; for (const v of this.d) m = Math.max(m, Math.abs(v)); return m; }
    drive(k) { const m = k / this.peak(); for (let i = 0; i < this.d.length; i++) this.d[i] = Math.tanh(this.d[i] * m); }
    /* same perceived loudness for everything, then the wanted level; no DC, no hard ends */
    finish(level) {
      const d = this.d, n = d.length, w = Math.round(.05 * RATE), sq = new Float32Array(n), dc = 1 - TAU * 28 / RATE, hp = 1 - TAU * 160 / RATE; let x1 = 0, y1 = 0, z = 0, sum = 0, best = 1e-9;
      for (let i = 0; i < n; i++) {
        const v = d[i], y = v - x1 + dc * y1; x1 = v; z = y - y1 + hp * z; y1 = y; d[i] = y; sq[i] = z * z; sum += sq[i]; if (i >= w) sum -= sq[i - w]; if (sum > best) best = sum;
      }
      const g = level * Math.min(.2 / Math.sqrt(best / w), .95 / this.peak()), end = Math.min(260, n >> 2); for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, i / 24, (n - 1 - i) / end); return d;
    }
  }

  /* ---------- voices: a glottal buzz and breath through moving formants ---------- */
  const VOWEL = { a: [760, 1180, 2500], e: [500, 1800, 2500], i: [310, 2200, 2950], o: [550, 880, 2400], u: [340, 900, 2250], x: [520, 1400, 2450], n: [280, 1050, 2200] };
  const LOCUS = { b: [260, 800, 2200], m: [270, 950, 2150], d: [280, 1750, 2650], g: [280, 2150, 2550] }, SPIT = { t: [4300, 22], k: [2100, 26], s: [5600, 70], h: [1300, 0] };
  /* syllable: t seconds, f > to pitch, arc pitch bump, v one or two vowels, on = onset consonant, g loudness, air breath */
  function speak(p, at, syl, { size = 1, g = 1, harsh = 0 } = {}) {
    const ms = Math.ceil(syl.reduce((t, s) => t + s.t, 0) * 1000) + 60, track = () => new Float32Array(ms + 2), F0 = track(), V = track(), B = track(), F = [track(), track(), track()], S = track(), SF = track(); let k = 0;
    for (const s of syl) {
      const n = Math.round(s.t * 1000), quiet = s.v === '_', v0 = VOWEL[quiet ? 'x' : s.v[0]], v1 = VOWEL[quiet ? 'x' : s.v[1] || s.v[0]], lo = LOCUS[s.on], sp = SPIT[s.on];
      for (let j = 0; j < n && k < ms; j++, k++) {
        const x = j / n, e = quiet ? 0 : Math.min(1, j / (s.in || 16), (n - j) / (s.out || 45)), on = lo ? Math.min(1, j / 45) : 1, m = x * x * (3 - 2 * x);
        F0[k] = s.f * Math.pow((s.to || s.f) / s.f, x) * (1 + (s.arc || 0) * Math.sin(Math.PI * x)); V[k] = e * (s.g ?? 1) * (lo ? .25 + .75 * on : s.on === 'h' ? Math.min(1, j / 70) : sp ? Math.min(1, Math.max(0, j - sp[1]) / 14) : 1);
        B[k] = e * (s.air ?? .05) + (s.on === 'h' && j < 75 ? .45 * Math.min(1, j / 12) * (s.g ?? 1) : 0); if (sp && j < sp[1]) { S[k] = s.on === 's' ? .16 : .3; SF[k] = sp[0]; } else SF[k] = 3000;
        for (let q = 0; q < 3; q++) { const f = mix(v0[q], v1[q], m); F[q][k] = lo ? mix(lo[q], f, on) : f; }
      }
    }
    for (; k < ms + 2; k++) { F0[k] = F0[k - 1]; SF[k] = 3000; for (const f of F) f[k] = f[k - 1]; }
    for (const t of [F0, V, B, ...F]) for (let i = 1; i < t.length; i++) t[i] = t[i - 1] + (t[i] - t[i - 1]) * .13;
    const N = noise(), off = Math.floor(p.rand() * 65536), f1 = new Svf(), f2 = new Svf(), f3 = new Svf(), f4 = new Svf(3650 * size, 9), spit = new Svf(), from = Math.round(at * RATE), n = Math.min(p.d.length - from, ms * 32); let ph = 0, was = 0, wander = 0;
    for (let i = 0; i < n; i++) {
      const j = i >> 5, t = (i & 31) / 32; if (!(i & 31)) { wander = wander * .97 + p.rnd(-.004, .004); f1.set(F[0][j] * size, 7); f2.set(F[1][j] * size, 10); f3.set(F[2][j] * size, 13); spit.set(SF[j], 1.6); }
      const f = mix(F0[j], F0[j + 1], t) * (1 + wander + .012 * Math.sin(TAU * 5.2 * i / RATE)); ph += f / RATE; if (ph >= 1) ph -= 1;
      const flow = ph < .42 ? .5 - .5 * Math.cos(Math.PI * ph / .42) : ph < .6 ? Math.cos(Math.PI / 2 * (ph - .42) / .18) : 0, buzz = (flow - was) * RATE / f * .13; was = flow;
      const air = N[i + off & 65535], src = buzz * mix(V[j], V[j + 1], t) + air * mix(B[j], B[j + 1], t) * (.55 + .45 * flow);
      let y = f1.run(src) - f2.run(src) * .75 + f3.run(src) * .45 - f4.run(src) * .22 + (flow - .4) * V[j] * .12 + spit.run(air) * S[j]; if (harsh) y = Math.tanh(y * harsh) / harsh; p.d[from + i] += y * g;
    }
  }
  const gap = (t, f = 150) => ({ t, f, v: '_' });
  /* each entry: [seconds, variants, level, (paint, base pitch, variant) > syllables, harshness] */
  const VOICES = {
    talk: [1.35, 5, .75, (p, b, v) => {
      const n = 4 + v % 3, up = v % 3 === 1; return Array.from({ length: n }, (_, i) => {
        const last = i === n - 1, c = b * mix(1.16, up ? 1.04 : .9, i / n) * p.rnd(.94, 1.1);
        return { t: p.rnd(.1, .17) + (last ? .07 : 0), f: c, to: c * (last ? up ? 1.35 : .8 : p.rnd(.93, 1.08)), v: p.pick(['a', 'ax', 'e', 'i', 'o', 'u', 'ai', 'x', 'xa']), on: p.pick(['b', 'd', 'g', 'm', 't', 'k', 's', 'd', 'b', '']), g: p.rnd(.75, 1), out: 32 };
      });
    }],
    laugh: [1.6, 4, 1.3, (p, b, v) => {
      const n = [6, 7, 5, 8][v], vow = ['a', 'xa', 'o', 'e'][v], step = [.17, .145, .2, .13][v], out = []; for (let i = 0; i < n; i++) { const x = i / n, f = b * mix(1.75, 1.05, x) * (i ? 1 : .9) * p.rnd(.95, 1.06); out.push({ t: step * mix(.95, 1.2, x), f: f * 1.08, to: f * .86, v: vow, on: 'h', g: mix(1, .5, x), air: .1, out: 60 }); }
      out.push({ t: .2, f: b * 1.2, v: 'x', g: 0, air: .16, in: 110 }); return out;
    }],
    giggle: [1.1, 3, .95, (p, b, v) => Array.from({ length: 7 + v }, (_, i) => { const f = b * mix(1.9, 2.25, Math.sin(i * 1.1 + v) * .5 + .5) * mix(1, .85, i / 8); return { t: .1 + .004 * i, f: f * 1.06, to: f * .92, v: v === 1 ? 'e' : 'i', on: 'h', g: mix(.9, .45, i / 8), air: .14, out: 45 }; })],
    angry: [1.05, 4, 1.1, (p, b) => { const out = []; for (let i = 0; i < 4; i++) { const f = b * p.rnd(1.45, 1.85) * (i === 3 ? 1.1 : 1); out.push({ t: p.rnd(.11, .16) + (i === 3 ? .12 : 0), f: f * 1.08, to: f * .72, v: p.pick(['a', 'ao', 'e', 'o', 'ax']), on: p.pick(['b', 'd', 'g', 'k', 't']), g: 1, air: .09, out: 28 }, gap(p.rnd(.02, .06), b)); } return out; }, 2.6],
    gasp: [.6, 2, .6, (p, b) => [{ t: .3, f: b * 1.5, v: 'xa', g: .02, air: .5, in: 170, out: 40 }, { t: .16, f: b * 1.9, to: b * 1.5, v: 'a', on: 'h', g: .4, air: .3, out: 90 }]],
    cheer: [1.25, 3, .85, (p, b, v) => [[{ t: .12, f: b * 1.5, to: b * 1.9, v: 'ie', g: .8 }, { t: .85, f: b * 1.95, to: b * 1.75, arc: .14, v: 'ea', air: .1, out: 260 }], [{ t: 1, f: b * 1.4, to: b * 2, arc: .22, v: 'uo', on: 'h', air: .1, out: 240 }], [{ t: .3, f: b * 1.7, to: b * 2, v: 'o', on: 'h' }, { t: .7, f: b * 2.1, to: b * 1.6, v: 'oe', on: 'h', air: .1, out: 260 }]][v], 1.6],
    ow: [.75, 3, .8, (p, b, v) => [{ t: [.5, .34, .62][v], f: b * 1.7, to: b * 1.15, arc: .28, v: ['au', 'a', 'ai'][v], g: 1, air: .08, out: 170, in: 9 }], 1.8],
    sigh: [1.2, 2, .4, (p, b) => [{ t: .22, f: b, v: 'x', g: 0, air: .16, in: 120, out: 90 }, { t: .85, f: b * 1.35, to: b * .78, v: 'ax', on: 'h', g: .42, air: .3, out: 420 }]],
    yawn: [2, 2, .5, (p, b) => [{ t: .5, f: b * 1.1, to: b * 1.35, v: 'xa', g: .2, air: .26, in: 330, out: 60 }, { t: .95, f: b * 1.55, to: b * .85, arc: .18, v: 'ao', g: .8, air: .16, in: 60, out: 260 }, { t: .3, f: b * .85, to: b * .75, v: 'xn', g: .35, air: .1, out: 200 }]],
    scream: [1.25, 2, 1.2, (p, b, v) => [{ t: 1.05, f: b * 2, to: b * [2.5, 1.9][v], arc: .32, v: ['a', 'ae'][v], air: .16, in: 30, out: 230 }], 2],
    huh: [.5, 3, .6, (p, b, v) => [{ t: .32, f: b * .98, to: b * [1.6, 1.45, 1.75][v], v: ['x', 'xa', 'e'][v], on: 'h', g: .9, air: .08, out: 80 }]],
  };
  const paintVoice = (kind, female, v) => { const [dur, , level, make, harsh] = VOICES[kind], p = new Paint(dur, hash(kind + female + v)); speak(p, .005, make(p, female ? 212 : 122, v), { size: female ? 1.16 : 1, harsh }); return p.finish(level * .5); };

  /* ---------- one-shot sounds: [seconds, variants, level, painter, options] ----------
     options: ref = metres before it starts to fade, dry = no reverb (screen sounds), gap = seconds before the same sound may repeat */
  const LONGTONE = [1, .55, .42, .3, .22, .16, .11, .08], key = (p, at, g, f = 1) => { p.hiss(at, .011, 3600 * f, 1.3, .5 * g, { a: .0008 }); p.ring(at, g, [[210 * f, .5, .035], [870 * f, .22, .02], [2350 * f, .14, .012]]); p.hiss(at + p.rnd(.05, .075), .008, 4600 * f, 1.5, .16 * g, { a: .0008 }); };
  const crumple = (p, at, dur, n, g) => { for (let i = 0; i < n; i++) p.hiss(at + dur * Math.pow(p.rand(), 1.2), p.rnd(.008, .035), p.rnd(1800, 7000), p.rnd(1, 3), g * p.rnd(.15, 1), { a: .001 }); p.hiss(at, dur, 3200, .7, g * .16, { a: dur * .2, dec: 2.5 }); };
  const mob = (p, kind, n, spread, g = 1) => { for (let i = 0; i < n; i++) { const fem = p.rand() > .5, [, vars, , make, harsh] = VOICES[kind]; speak(p, p.rnd(.005, spread), make(p, (fem ? 205 : 122) * p.rnd(.88, 1.15), Math.floor(p.rand() * vars)), { size: fem ? 1.16 : 1, g: g * p.rnd(.5, 1), harsh }); } };
  const SOUNDS = {
    key: [.11, 5, .3, p => key(p, .001, 1, p.rnd(.9, 1.15))],
    typing: [1.1, 6, .3, p => { let t = .002; for (let n = Math.floor(p.rnd(4, 10)); n > 0 && t < 1; n--) { key(p, t, p.rnd(.55, 1), p.rnd(.85, 1.2) * (n === 1 ? .75 : 1)); t += p.rnd(.075, .15) * (p.rand() < .15 ? 1.8 : 1); } }],
    mouse: [.13, 3, .22, p => { p.hiss(.001, .008, 3000, 2, .5, { a: .0008 }); p.ring(.001, .5, [[1450, .5, .014], [640, .4, .018]]); p.hiss(.075, .006, 3900, 2, .3, { a: .0008 }); }],
    chair: [.75, 4, .4, p => { let ph = 0, s = p.rnd(.7, 1.2); const a = new Svf(620 * s, 7), b = new Svf(1500 * s, 9); p.shape(.01, .3, { a: .05, dec: 1.5 }, (i, t, x) => { ph += (95 + 130 * Math.sin(2.6 * x)) * s / RATE; if (ph > 1) ph -= 1 + p.rnd(-.12, .12); const e = Math.exp(-Math.max(0, ph) * 14); return (a.run(e) + b.run(e) * .7) * .9; }); p.hiss(.18, .5, 240, .8, .3, { a: .14, dec: 2, kind: 'lp' }); for (let i = 0; i < 9; i++) p.ring(.2 + i * .045 + p.rnd(0, .02), .12, [[p.rnd(280, 460), .7, .04], [1300, .2, .015]]); }],
    sit: [.6, 3, .36, p => { p.hiss(0, .2, 1300, .7, .16, { a: .05, dec: 3 }); p.drop(.08, .2, 120, 62, .7, { a: .008 }); p.hiss(.08, .34, 520, .7, .3, { to: 260, a: .03, dec: 3.5 }); p.hiss(.14, .4, 2600, .8, .07, { a: .05, dec: 3 }); p.ring(.13, .1, [[390, .6, .1], [820, .3, .06]]); }],
    stand: [.55, 3, .3, p => { p.hiss(0, .36, 700, .7, .22, { to: 1900, a: .09, dec: 3 }); p.ring(.05, .12, [[340, .6, .09], [710, .4, .06]]); p.hiss(.24, .28, 260, .8, .25, { a: .06, kind: 'lp' }); p.ring(.3, .14, [[300, .5, .05], [450, .4, .04]]); }],
    jump: [.42, 4, .3, (p, v) => { p.hiss(0, .2, 700, .7, .3, { to: 2300, a: .045, dec: 3 }); p.tone(0, .09, 130, .4, { to: 70, a: .005 }); speak(p, .015, [{ t: .17, f: 165 + v * 8, to: 128, v: 'xu', on: 'h', g: .5, air: .22, out: 80 }], { g: .8 }); }],
    land: [.4, 4, .42, p => { p.drop(0, .16, 150, 46, 1, { a: .003 }); p.low(0, .07, 700, .5); p.drop(.035, .12, 120, 52, .5); p.hiss(.03, .22, 1700, .7, .13, { a: .02, dec: 4 }); p.ring(.004, .16, [[240, .5, .08], [410, .3, .05]]); p.drive(1.6); }, { ref: 2 }],
    whoosh: [.42, 4, .38, p => { p.hiss(0, .34, 420, 1.1, .5, { to: 2000 * p.rnd(.8, 1.2), a: .13, dec: 3 }); p.hiss(.05, .32, 1700, .8, .2, { to: 600, a: .1, dec: 3.5 }); }],
    swing: [.3, 4, .5, p => { p.hiss(0, .2, 1500 * p.rnd(.85, 1.15), 1.4, .5, { to: 420, a: .07, dec: 3 }); p.hiss(.02, .16, 260, .8, .5, { a: .06, dec: 3 }); p.hiss(.04, .1, 3600, 1, .1, { a: .04 }); }],
    paper: [.6, 4, .45, p => crumple(p, .002, .5, 34, .5)],
    paperhit: [.25, 4, .5, p => { p.tone(0, .06, 320, .35, { to: 150 }); p.hiss(0, .05, 1100, .8, .5); crumple(p, .004, .14, 11, .4); }],
    punch: [.75, 5, 1.6, p => {
      const s = p.rnd(.9, 1.12); p.hiss(0, .012, 3800, .8, .6, { a: .0006, kind: 'hp' }); p.hiss(.001, .075, 1500 * s, .9, .85, { to: 700, a: .001 }); p.drop(0, .26, 210 * s, 44, 1.35, { a: .002, parts: [1, .3, .12] }); p.low(.002, .15, 420, .8);
      p.hiss(.03, .55, 2100 * s, 1.1, .3, { to: 240, a: .05, dec: 4 }); p.tone(.02, .45, 330 * s, .2, { to: 62, a: .02, dec: 3.5, parts: [1, .5, .33, .22] }); p.drive(2.6);
    }, { ref: 2.2 }],
    slap: [.35, 4, 1.3, p => { p.hiss(0, .01, 5200, .8, .6, { a: .0005 }); p.hiss(0, .06, 1900 * p.rnd(.9, 1.1), 1, 1, { to: 1100, a: .0008 }); p.hiss(.007, .04, 2900, 1.2, .5, { a: .001 }); p.drop(0, .08, 260, 120, .45); p.hiss(.02, .28, 1200, .8, .1, { dec: 4 }); p.drive(1.8); }, { ref: 2 }],
    thud: [.65, 3, 1.3, p => { p.drop(0, .3, 130, 36, 1.2, { a: .004, parts: [1, .25] }); p.low(0, .12, 380, .9, { a: .003 }); p.drop(.1, .2, 105, 40, .55); p.low(.09, .1, 500, .4); p.hiss(.02, .5, 1700, .6, .13, { a: .06, dec: 4 }); p.ring(.01, .16, [[190, .5, .16], [330, .3, .1]]); p.drive(2); }, { ref: 2.2 }],
    shove: [.4, 3, 1.1, p => { p.hiss(0, .16, 900, .7, .5, { to: 400, a: .012 }); p.drop(.01, .2, 150, 55, 1, { a: .006 }); p.hiss(.03, .3, 2300, .8, .18, { a: .04, dec: 4 }); p.drive(1.7); }, { ref: 2 }],
    grab: [.2, 4, .4, p => { p.hiss(0, .05, 1500, .8, .45, { a: .004 }); p.tone(0, .06, 240, .4, { to: 150 }); p.hiss(.03, .12, 3000, .8, .12, { a: .02 }); }],
    putdown: [.25, 4, .5, p => { p.tone(0, .07, 210, .6, { to: 110, a: .002 }); p.ring(.001, .5, [[330 * p.rnd(.9, 1.1), .6, .08], [590, .3, .05], [1180, .12, .025]]); p.hiss(0, .025, 1700, .9, .3); }],
    mug: [.7, 4, .45, p => { const f = p.rnd(1750, 2050); p.ring(.001, .5, [[f, .6, .28], [f * 1.52, .35, .2], [f * 2.37, .22, .13], [f * 3.1, .1, .08], [420, .4, .05]]); p.hiss(0, .012, 5000, .9, .3, { a: .0006 }); p.ring(p.rnd(.07, .1), .16, [[f, .6, .2], [f * 1.52, .35, .15]]); }],
    door: [1, 3, .6, p => { p.ring(0, .3, [[950, .5, .04], [1900, .3, .025], [430, .5, .06]]); p.hiss(0, .02, 2600, 1, .3); p.hiss(.05, .55, 300, .8, .12, { to: 700, a: .25, dec: 1.5 }); p.drop(.62, .22, 115, 52, 1, { a: .004 }); p.low(.62, .09, 600, .55); p.ring(.64, .3, [[260, .5, .13], [720, .3, .05], [1500, .2, .03]]); }, { ref: 2.5 }],
    cardbeep: [.26, 1, .35, p => { p.tone(0, .09, 1318, .5, { a: .006, dec: 1.2, parts: [1, .16, .08] }); p.tone(.09, .14, 1760, .5, { a: .006, dec: 2.2, parts: [1, .16, .08] }); }],
    carddeny: [.55, 1, .45, p => { for (const t of [0, .17, .34]) p.tone(t, .14, 294, .5, { a: .008, dec: .8, to: 285, parts: [1, .5, .36, .24, .15, .08] }); }],
    ding: [2, 1, .5, p => { p.bell(0, 1046, .6, 1.3); p.bell(.42, 784, .6, 1.5); p.hiss(0, .008, 4000, 1, .1); }, { ref: 4 }],
    liftdoor: [1.7, 1, .5, p => { p.hiss(0, 1.35, 420, .8, .3, { to: 800, a: .2, dec: .8 }); p.tone(0, 1.35, 88, .2, { to: 120, a: .2, dec: .6, parts: [1, .5, .3, .2] }); for (let i = 0; i < 12; i++) p.ring(.1 + i * .1, .05, [[p.rnd(500, 900), .6, .05]]); p.drop(1.33, .2, 110, 55, .8); p.hiss(1.33, .08, 700, .8, .4); }, { ref: 3 }],
    printer: [2, 2, .4, p => { for (let i = 0; i < 6; i++) { const t = .05 + i * .29; p.hiss(t, .2, i % 2 ? 1500 : 1150, 2.5, .26, { to: i % 2 ? 1150 : 1500, a: .03, dec: 1 }); p.tone(t, .2, i % 2 ? 240 : 205, .16, { a: .03, dec: .8, parts: [1, .5, .4, .2] }); p.ring(t + .22, .18, [[620, .4, .03], [1700, .2, .02]]); } p.hiss(0, 1.9, 700, .6, .07, { a: .1, dec: .4 }); p.hiss(1.6, .3, 3600, .7, .1, { a: .1 }); }, { ref: 1.8 }],
    phone: [2.3, 1, .42, p => { for (const t of [0, 1.15]) p.tone(t, .85, 930, .5, { a: .02, dec: .5, parts: [1, .2, .1, .04], wob: [13, .13] }), p.tone(t, .85, 465, .16, { a: .02, dec: .5, wob: [13, .13] }); }, { ref: 2.2 }],
    notify: [.6, 1, .35, p => { p.bell(0, 659, .5, .3); p.bell(.1, 988, .5, .45); }, { dry: 1 }],
    click: [.07, 2, .22, p => { p.tone(0, .035, 620, .5, { to: 420, a: .002 }); p.hiss(0, .008, 2600, 1, .14); }, { dry: 1 }],
    good: [.9, 1, .42, p => [523, 659, 784].forEach((f, i) => { p.bell(i * .075, f, .5, .6); p.tone(i * .075, .4, f / 2, .16, { a: .01 }); }), { dry: 1 }],
    bad: [.75, 1, .5, p => { p.tone(0, .22, 233, .5, { to: 220, a: .02, dec: 2, parts: [1, .6, .4, .2, .1] }); p.tone(.21, .5, 175, .5, { to: 150, a: .02, dec: 2.5, parts: [1, .6, .4, .2, .1], wob: [6, .02] }); }, { dry: 1 }],
    secret: [2.2, 1, .5, p => { [587, 740, 880, 1109, 1319, 1480].forEach((f, i) => p.bell(i * .085, f, .42, 1.1)); for (let i = 0; i < 16; i++) p.bell(.5 + i * .06, p.pick([1760, 2217, 2637, 2960]), .07, .5); for (const f of [294, 440, 554]) p.tone(.45, 1.6, f, .12, { a: .25, dec: 2, parts: [1, .3], wob: [5, .004] }); }, { dry: 1 }],
    combo: [.5, 1, .42, p => { p.bell(0, 660, .6, .35); p.bell(.045, 990, .45, .4); p.hiss(0, .03, 3000, 1, .15); }, { dry: 1, gap: .05 }],
    stamp: [.5, 2, .95, p => { p.drop(0, .16, 170, 52, 1, { a: .002 }); p.hiss(0, .04, 1000, .7, .8, { a: .001 }); p.ring(.001, .5, [[230, .6, .12], [480, .4, .07], [910, .2, .04]]); p.hiss(.1, .05, 1900, 1.2, .15, { a: .02 }); p.ring(.2, .1, [[700, .5, .03], [1500, .3, .02]]); p.drive(1.9); }, { ref: 2 }],
    letter: [2.4, 1, 1, p => { for (const [t, f, d] of [[0, 147, .42], [.44, 98, 1.9]]) { for (const k of [.996, 1, 1.005, .5]) p.tone(t, d, f * k, .3, { a: .035, dec: 2.2, parts: LONGTONE }); p.drop(t, .5, 90, 38, .8, { a: .004 }); p.low(t, .3, 300, .3); } p.drive(1.5); }, { ref: 6 }],
    boom: [2.6, 1, 1, p => { p.drop(0, 2, 95, 27, 1.3, { a: .004, dec: 4, parts: [1, .4, .15] }); p.hiss(0, .07, 1600, .6, .7, { to: 500, a: .001 }); p.low(0, 1.1, 500, .7, { to: 90, dec: 5 }); p.hiss(.05, 2.4, 240, .6, .2, { a: .1, dec: 3.5 }); p.drive(2.6); }, { ref: 6 }],
    riser: [.95, 1, .7, p => { p.hiss(0, .93, 280, 1.4, .2, { to: 5200, a: .05, dec: -2.6 }); p.tone(0, .93, 98, .1, { to: 392, a: .05, dec: -2, parts: LONGTONE, wob: [11, .012] }); p.tone(0, .93, 99.5, .1, { to: 415, a: .05, dec: -2, parts: LONGTONE }); }, { ref: 6 }],
    ticktock: [.2, 2, .5, (p, v) => { const f = v ? .8 : 1; p.ring(0, .6, [[1900 * f, .5, .05], [2950 * f, .3, .03], [760 * f, .5, .07], [310 * f, .4, .05]]); p.hiss(0, .008, 4200, 1, .4, { a: .0006 }); }, { dry: 1 }],
    fart: [1.05, 5, 1.4, p => {
      const N = noise(), base = p.rnd(78, 118), a = new Svf(270 * p.rnd(.85, 1.2), 3), b = new Svf(720 * p.rnd(.85, 1.2), 3), c = new Svf(1650, 2); let ph = 0, drift = 0, f = base, hit = 1, k = p.rnd(0, 6);
      p.shape(0, .92, { a: .02, dec: .7 }, (i, s, x) => {
        if (!(i & 63)) { drift += p.rnd(-.075, .075) - drift * .05; f = base * Math.exp(drift) * (1 + .4 * Math.sin(x * 4 + k)) * (x > .62 ? 1 - (x - .62) * 1.5 : 1); }
        ph += f / RATE; if (ph >= 1) { ph -= 1; hit = p.rnd(.55, 1) * (x > .66 && p.rand() < .4 ? .1 : 1); }
        const e = hit * Math.exp(-ph * 8), src = e + e * e * N[i * 3 & 65535] * (.35 + x * .8); return (a.run(src) * 1.2 + b.run(src) + c.run(src) * .55) * (.78 + .22 * Math.sin(TAU * 21 * s + k));
      });
      for (let t = .66, i = 0; t < .95; t += p.rnd(.05, .1), i++) { p.tone(t, .05, p.rnd(150, 240), .35, { to: p.rnd(380, 620), a: .006, dec: 3, parts: [1, .4, .2] }); p.hiss(t, .04, 1500, 1.4, .2, { a: .004 }); } p.drive(1.5);
    }, { ref: 2.4 }],
    chairbreak: [1.7, 2, 1.6, p => {
      for (const t of [0, .035, .05]) { p.hiss(t, .03, p.rnd(1500, 3200), .8, .8, { a: .0006 }); p.ring(t, .5, [[p.rnd(500, 900), .5, .05], [p.rnd(1200, 1900), .3, .03]]); } p.drop(.22, .3, 140, 40, 1.4); p.low(.22, .12, 500, .9);
      for (let i = 0; i < 13; i++) { const f = p.rnd(480, 2100), t = .25 + Math.pow(p.rand(), 1.5) * .95; p.ring(t, .36 * (1.4 - t), [[f, .4, .22], [f * 1.61, .3, .15], [f * 2.73, .16, .09]]); p.hiss(t, .012, 3000, 1, .15); } p.drop(.6, .16, 170, 70, .5); p.drive(2);
    }, { ref: 2.6 }],
    splat: [.6, 4, 1.35, p => { p.drop(0, .1, 190, 70, .8); p.hiss(0, .13, 750, .8, .9, { to: 300, a: .002 }); for (let i = 0; i < 9; i++) { const t = .03 + p.rand() * .3; p.tone(t, .035, p.rnd(280, 500), .25, { to: p.rnd(550, 1000), a: .005 }); p.hiss(t, .03, p.rnd(900, 2300), 2, .25); } p.drive(1.6); }, { ref: 2 }],
    siren: [1.05, 1, .55, p => { for (let i = 0; i < 4; i++) p.tone(i * .25, .262, i % 2 ? 650 : 860, .4, { a: .012, dec: .2, parts: [1, .5, .4, .2, .12, .06] }); p.drive(1.2); }, { ref: 7, gap: .5 }],
    powerdown: [1.6, 1, .8, p => { p.ring(0, .7, [[180, .6, .1], [420, .4, .06], [1500, .2, .02]]); p.hiss(0, .03, 1500, .8, .5); p.tone(.02, 1.45, 240, .5, { to: 28, a: .02, dec: 2.2, parts: LONGTONE }); p.hiss(.02, 1.2, 1900, .8, .2, { to: 120, a: .02, dec: 3 }); }, { ref: 6 }],
    powerup: [1.5, 1, .7, p => { p.ring(0, .6, [[210, .6, .08], [520, .4, .05]]); p.tone(.05, 1.35, 45, .4, { to: 200, a: .15, dec: .6, parts: LONGTONE }); p.hiss(.05, 1.3, 300, 1, .14, { to: 2200, a: .4, dec: 1 }); for (const t of [.55, .68, .76]) { p.ring(t, .22, [[2300, .4, .05], [3700, .25, .03]]); p.hiss(t, .05, 5000, 1, .1); } }, { ref: 6 }],
    flush: [2.8, 1, .55, p => { p.ring(0, .3, [[700, .5, .05], [330, .4, .08]]); p.hiss(.04, 2.6, 1300, .6, .5, { to: 420, a: .2, dec: 3 }); p.low(.04, 2.6, 380, .5, { to: 200, a: .3, dec: 3 }); for (let i = 0; i < 42; i++) { const f = p.rnd(230, 640); p.tone(.35 + p.rand() * 2, p.rnd(.04, .09), f, .14, { to: f * p.rnd(1.2, 1.8), a: .01 }); } }],
    vending: [1.6, 2, .85, p => { p.drop(0, .2, 140, 60, 1); p.hiss(0, .06, 900, .7, .7); p.ring(0, .5, [[165, .6, .4], [287, .5, .3], [512, .35, .2], [1130, .15, .12]]); for (let i = 0; i < 10; i++) p.ring(.06 + i * .032 + p.rnd(0, .012), .26 * (1 - i / 11), [[p.rnd(1300, 3200), .4, .06], [p.rnd(500, 800), .4, .05]]); p.drop(.72, .12, 180, 80, .8); p.ring(.72, .5, [[620, .5, .12], [1480, .35, .1], [2260, .2, .07]]); p.ring(.86, .22, [[660, .5, .1], [1520, .35, .08]]); p.drive(1.6); }, { ref: 2 }],
    coffee: [2.4, 1, .42, p => { p.tone(0, 1.9, 100, .3, { a: .1, dec: .4, parts: [1, .7, .5, .3, .25, .15, .1], wob: [7, .01] }); p.hiss(.15, 1.75, 2600, .6, .2, { to: 3400, a: .3, dec: .8 }); for (let i = 0; i < 60; i++) { const f = p.rnd(600, 1700); p.tone(.45 + p.rand() * 1.75, .035, f, .08, { to: f * 1.35, a: .008 }); } p.hiss(1.85, .4, 4500, .7, .3, { to: 2500, a: .02 }); }],
    sip: [.75, 3, .27, p => { p.hiss(0, .36, 900, 2, .4, { to: 2700, a: .12, dec: .6 }); for (let i = 0; i < 6; i++) p.tone(.05 + i * .05, .03, p.rnd(420, 700), .1, { to: 900, a: .008 }); p.tone(.45, .08, 310, .4, { to: 150, a: .012 }); p.hiss(.55, .18, 1100, .8, .1, { a: .06 }); }],
    crunch: [.6, 5, .45, p => { for (const [t, g] of [[0, 1], [.24, .7], [.42, .45]]) for (let i = 0; i < 9; i++) p.hiss(t + Math.pow(p.rand(), 1.6) * .1, p.rnd(.006, .02), p.rnd(900, 4200), 1.4, g * p.rnd(.3, 1), { a: .001 }); p.hiss(0, .5, 500, .8, .12, { dec: 3 }); }],
    rat: [.5, 4, .35, p => { let t = 0; for (let i = 0; i < 3 + (p.rand() > .5); i++) { const f = p.rnd(2100, 2900); p.tone(t, .075, f, .5, { to: f * p.rnd(1.25, 1.5), a: .012, dec: 1.5, parts: [1, .35, .12], wob: [48, .05] }); p.hiss(t, .06, 4200, 2, .06, { a: .01 }); t += p.rnd(.085, .13); } }],
    camera: [.32, 1, .45, p => { for (const [t, f] of [[0, 1], [.095, .8]]) { p.hiss(t, .022, 3300 * f, .9, .7, { a: .0008 }); p.ring(t, .4, [[1250 * f, .5, .025], [540 * f, .4, .035]]); } p.hiss(.015, .08, 5200, 1, .13, { a: .02, dec: 2 }); }],
    beepcensor: [.32, 1, .4, p => p.tone(0, .31, 1000, .5, { a: .006, dec: .05, parts: [1, .05, .06] }), { ref: 2 }],
    ghost: [2.2, 2, .5, (p, v) => { speak(p, 0, [{ t: 1.9, f: 300 + 40 * v, to: 250, arc: .55, v: 'uo', g: .5, air: .25, in: 500, out: 700 }], { size: 1.1 }); p.tone(0, 2, 600 + 80 * v, .1, { to: 500, a: .6, dec: 1.4, wob: [4.5, .03] }); p.hiss(0, 2.1, 700, 2.5, .13, { to: 1100, a: .7, dec: 1.2 }); }, { ref: 3 }],
    whistle: [.75, 2, .4, p => { p.tone(0, .16, 1500, .4, { to: 2250, a: .03, dec: .3, parts: [1, .05] }); p.tone(.15, .55, 2250, .45, { to: 2050, a: .02, dec: 1.4, parts: [1, .05], wob: [6, .012] }); p.hiss(0, .7, 2200, 4, .1, { a: .03, dec: 1.5 }); }, { ref: 3 }],
    dhol: [.6, 3, .9, p => { dholLow(p); dholHigh(p, .6); }, { ref: 3 }],
    recordscratch: [.75, 2, .7, p => { for (const [t, d, f, to] of [[0, .13, 700, 2900], [.13, .15, 2600, 500], [.29, .09, 600, 2400], [.38, .24, 3000, 280]]) { p.hiss(t, d, f, 2.2, .6, { to, a: .012, dec: 1 }); p.tone(t, d, f / 4, .3, { to: to / 4, a: .012, dec: 1, parts: LONGTONE }); } }, { dry: 1 }],
    crowdgasp: [1.1, 2, .75, p => { mob(p, 'gasp', 4, .12); for (let i = 0; i < 3; i++) speak(p, .2 + p.rand() * .12, [{ t: .55, f: p.rnd(150, 300), to: p.rnd(130, 220), v: 'o', on: 'h', g: .35, air: .12, out: 280, in: 60 }], { size: p.rnd(1, 1.16), g: .6 }); }, { ref: 4 }],
    clap: [1.5, 2, .6, p => { for (let who = 0; who < 7; who++) { const f = p.rnd(850, 1700), rate = p.rnd(.19, .25); for (let t = p.rnd(0, .2); t < 1.35; t += rate * p.rnd(.94, 1.06)) p.hiss(t, .035, f, 1.6, p.rnd(.4, .8) * (1.15 - t * .6), { a: .001 }); } }, { ref: 3 }],
    cough: [.7, 4, .5, (p, v) => { for (const t of [.005, .29]) { p.hiss(t, .06, 1200, .8, .3, { a: .002 }); speak(p, t, [{ t: .17, f: (v % 2 ? 190 : 125) * 1.3, to: v % 2 ? 150 : 95, v: 'xa', on: 'k', g: .6, air: .5, out: 90, in: 5 }], { size: v % 2 ? 1.16 : 1 }); } }],
    drip: [.3, 4, .3, p => { const f = p.rnd(700, 1200); p.tone(.002, .07, f, .5, { to: f * 1.7, a: .004 }); p.tone(.09, .05, f * 1.3, .15, { to: f * 2, a: .004 }); }],
    beep: [.2, 1, .3, p => p.tone(0, .16, 1300, .5, { a: .01, dec: 1, parts: [1, .1] })],
    chime: [1.9, 1, .5, p => { p.bell(0, 880, .5, .9); p.bell(.42, 734, .5, .9); p.bell(.84, 587, .5, 1); }, { ref: 5 }],
    liftding: [1.2, 1, .45, p => p.bell(0, 988, .6, 1), { ref: 4 }],
    splash: [.9, 2, 1.2, p => { p.drop(0, .15, 160, 60, .6); p.hiss(0, .5, 1400, .6, .6, { to: 700, a: .01, dec: 4 }); }, { ref: 3 }],
    camwhoosh: [1.3, 1, .4, p => p.hiss(0, 1.2, 250, .8, .5, { to: 700, a: .5, dec: 2 }), { dry: 1 }],
    knock: [.9, 2, .6, p => { for (const t of [0, .25, .5]) p.ring(t, .8, [[190, .7, .08], [420, .4, .05]]); }, { ref: 2 }],
    sneeze: [.6, 2, .5, p => p.hiss(.05, .3, 1500, .8, .5, { a: .05 })],
    snore: [1.2, 1, .4, p => p.hiss(0, 1.1, 220, 2, .5, { a: .4, dec: 1 })],
    crowdlaugh: [2, 2, .7, p => mob(p, 'laugh', 5, .4), { ref: 4 }],
    crowdcheer: [2, 1, .7, p => mob(p, 'cheer', 6, .5), { ref: 4 }],
    horn: [1, 3, .4, (p, v) => { for (const t of v ? [0, .3] : [0]) p.tone(t, v ? .22 : .6, 390 + 45 * v, .4, { a: .02, dec: .5, parts: [1, .6, .5, .3, .15] }), p.tone(t, v ? .22 : .6, 490 + 45 * v, .3, { a: .02, dec: .5, parts: [1, .6, .5, .3, .15] }); }, { ref: 4 }],
  };

  /* loops that can be started and stopped: [level, metres before it starts to fade] */
  const LOOPS = { metro: [.07, 6], traffic: [.055, 8], birds: [.022, 6], fountain: [.06, 2.5], liftmotor: [.045, 3], office: [.035, 5] };

  /* footsteps: heel, then toe a moment later; running lands both almost together */
  const FEET = {
    carpet: (p, run) => { const h = run ? .03 : .085; p.drop(0, .1, p.rnd(105, 130), 52, 1, { a: run ? .003 : .008 }); p.low(0, .06, run ? 620 : 360, run ? .7 : .45, { a: run ? .002 : .006 }); p.tone(h, .07, p.rnd(120, 150), run ? .5 : .35, { to: 70, a: .006 }); p.low(h, .06, 700, .25, { a: .006 }); p.hiss(h * .4, run ? .11 : .17, p.rnd(2000, 2900), .7, run ? .22 : .13, { a: run ? .02 : .05, dec: 3 }); },
    tile: (p, run) => { const f = p.rnd(.9, 1.12), h = run ? .035 : .09; for (const [t, g, k] of [[0, 1, 1], [h, run ? .6 : .38, 1.25]]) { p.ring(t, .5 * g, [[410 * f * k, .6, .05], [1080 * f * k, .5, .035], [2250 * f * k, .28, .02], [3700 * f * k, .12, .012]]); p.hiss(t, .014, 2900 * k, 1, .5 * g, { a: .0008 }); } p.drop(0, .09, 145, 62, run ? .9 : .5, { a: .003 }); p.hiss(.01, .16, 1500, .8, .06, { a: .01, dec: 4 }); p.hiss(h, .05, 4800, .9, .07, { a: .015 }); },
    desk: (p, run) => { const f = p.rnd(.92, 1.1), h = run ? .035 : .085; for (const [t, g, k] of [[0, 1, 1], [h, run ? .6 : .42, 1.12]]) { p.ring(t, .8 * g, [[172 * f * k, .9, .13], [298 * f * k, .55, .09], [545 * f * k, .35, .06], [930 * f * k, .16, .03]]); p.hiss(t, .025, 1300, .9, .3 * g, { a: .001 }); } p.tone(0, .1, 120, run ? .8 : .4, { to: 66, a: .003 }); if (run) p.ring(.05, .06, [[2100, .4, .04], [3300, .3, .03]]); },
  };

  /* ---------- instruments for the songs: [base notes or null, seconds, painter(paint, Hz)] ---------- */
  function dholLow(p) { p.drop(0, .5, 128, 66, 1.1, { a: .003, dec: 4.5, parts: [1, .35, .12] }); p.hiss(0, .03, 700, .8, .5, { a: .001 }); p.tone(.01, .35, 92, .3, { to: 78, a: .02, dec: 3 }); p.drive(1.6); }
  function dholHigh(p, g = 1) { p.hiss(0, .018, 3300, .9, .8 * g, { a: .0006 }); p.ring(0, .7 * g, [[405, .5, .12], [690, .45, .09], [1010, .3, .06], [1640, .2, .04]]); }
  /* Karplus-Strong string; buzz adds the sitar shimmer */
  function string(p, f, buzz, decay) {
    const len = RATE / f, n = Math.floor(len - .5), frac = len - .5 - n, line = new Float32Array(n + 1), N = noise(); let lp = 0, tone = 0, w = 0, y1 = 0; for (let i = 0; i <= n; i++) { lp += (N[i * 7 + 99] - lp) * .55; line[i] = lp + (i < n * .15 ? .8 : -.12); }
    const keep = Math.pow(.001, 1 / (f * decay)); for (let i = 0; i < p.d.length; i++) { const r = (w + 1) % (n + 1), a = line[r], b = line[(r + 1) % (n + 1)], v = mix(b, a, frac), y = (v + y1) * .5 * keep; y1 = v; line[w = r] = 0; line[w] = y; tone += (Math.tanh(v * buzz * 2.4) / (buzz * 2.4) * (1 + buzz) - tone) * .6; p.d[i] += tone * Math.min(1, i / 40); }
  }
  const INST = {
    ep: [[43, 50, 57, 64, 71, 78], 2.8, (p, f) => { let a = 0; p.shape(0, 2.8, { a: .004, dec: 4 }, (i, s) => { a += TAU * f / RATE; return Math.sin(a + (1.15 * Math.exp(-s * 3.2) + .16) * Math.sin(a)) * .75 + .1 * Math.sin(a * 2.003) + .16 * Math.exp(-s * 16) * Math.sin(a * 7.02); }); p.tone(0, .03, 180, .08); }],
    bass: [[28, 35, 42, 49], 1.6, (p, f) => { p.tone(0, 1.6, f, 1, { a: .009, dec: 3.2, parts: [1, .42, .2, .08] }); p.hiss(0, .02, 700, .8, .06); p.drive(1.2); }],
    sitar: [[60, 67, 74, 81], 2, (p, f) => { string(p, f, 1.1, 2.1); string(p, f * 1.0025, .5, 1.4); p.hiss(0, .02, 3000, 1, .1, { a: .001 }); }],
    tumbi: [[72, 79, 86], .8, (p, f) => { string(p, f, 1.6, .6); p.hiss(0, .015, 2600, 1, .25, { a: .001 }); }],
    flute: [[69, 76, 83], 3, (p, f) => { let a = 0; p.shape(0, 3, { a: .07, dec: .35 }, (i, s) => { const vib = Math.min(1, s * 1.6); a += TAU * f / RATE * (1 + .007 * vib * Math.sin(TAU * 5.1 * s)); return (Math.sin(a) + .28 * Math.sin(2 * a) + .1 * Math.sin(3 * a)) * (1 + .1 * vib * Math.sin(TAU * 5.1 * s)); }); p.hiss(0, 2.9, f * 2, 2.5, .05, { a: .03, dec: .6 }); p.hiss(0, .09, 2600, 1, .1, { a: .02 }); }],
    glock: [[74, 81, 88, 95], 1.6, (p, f) => { p.ring(0, 1, [[f, .7, 1.3], [f * 2.756, .2, .5], [f * 5.4, .08, .18]]); p.hiss(0, .006, 5000, 1, .06); }],
    pad: [[48, 55, 62, 69], 4, (p, f) => { for (const k of [.997, 1, 1.004]) p.tone(0, 4, f * k, .3, { a: .5, dec: .5, parts: [1, .4, .2, .08], wob: [4.6, .002] }); }],
    kick: [null, .35, p => { p.drop(0, .32, 120, 47, 1, { a: .004 }); p.hiss(0, .012, 1400, .8, .12); }],
    snare: [null, .3, p => { p.hiss(0, .22, 2500, .6, .4, { a: .008, dec: 4 }); p.tone(0, .09, 210, .35, { to: 170 }); }],
    brush: [null, .2, p => p.hiss(0, .15, 5200, .7, .4, { a: .025, dec: 4 })],
    hat: [null, .09, p => p.hiss(0, .06, 7600, 1, .4, { a: .001 })],
    na: [null, .4, p => { p.ring(0, 1, [[392, .5, .22], [784, .5, .26], [1176, .25, .16], [1570, .12, .1]]); p.hiss(0, .008, 3500, 1, .4, { a: .0005 }); }],
    ti: [null, .12, p => { p.hiss(0, .03, 1500, 1.2, .7, { a: .001 }); p.ring(0, .4, [[520, .5, .04], [980, .4, .03]]); }],
    ge: [null, .6, p => { p.tone(0, .5, 92, 1, { to: 128, a: .006, dec: 4, parts: [1, .2] }); p.hiss(0, .02, 600, .8, .3); }],
    sleigh: [null, .3, p => { for (let i = 0; i < 9; i++) p.ring(p.rnd(0, .02), .12, [[p.rnd(4200, 5600), .5, .16], [p.rnd(6300, 9000), .4, .11]]); p.hiss(0, .07, 7000, 1, .16, { a: .003 }); }],
    dha: [null, .55, p => dholLow(p)], tak: [null, .2, p => dholHigh(p)],
    claps: [null, .3, p => { for (const t of [0, .011, .021]) p.hiss(t, .025, 1400, 1.1, .7, { a: .001 }); p.hiss(.025, .16, 1500, .9, .3); }],
    hoi: [null, .5, p => { for (let i = 0; i < 6; i++) { const f = p.rnd(170, 270); speak(p, p.rnd(.002, .03), [{ t: .3, f, to: f * .8, arc: .1, v: 'oi', on: 'h', air: .1, out: 110 }], { size: p.rnd(.98, 1.15), harsh: 2 }); } }],
  };

  /* ---------- songs: lists of [second, instrument, midi note, loudness, seconds held, pan, slide] ---------- */
  const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + 12 * (+m[3] + 1); };
  /* "~D5:1.5 -:1" = slide into D5 for one and a half beats, then rest for one */
  const tune = text => { let at = 0; return text.split(/[\s|]+/).filter(Boolean).map(w => { const [n, len] = w.split(':'), out = { at, len: +(len || 1), slide: n[0] === '~', m: n === '-' ? 0 : midi(n.replace('~', '')) }; at += out.len; return out; }); };
  const chords = { Dm9: 'D2 F3 A3 C4 E4', G13: 'G2 F3 A3 B3 E4', CM9: 'C2 E3 G3 B3 D4', Am7: 'A1 G3 C4 E4', FM7: 'F2 E3 A3 C4 G4', Em7: 'E2 D3 G3 B3 D4', G9s: 'G2 F3 A3 C4 D4', G: 'G2 G3 B3 D4', C: 'C2 G3 C4 E4', D: 'D2 F#3 A3 D4', D7: 'D2 F#3 A3 C4', A7: 'A1 G3 C#4 E4', B7: 'B1 F#3 A3 D#4', Em: 'E2 G3 B3 E4', Am: 'A1 A3 C4 E4' };
  for (const k in chords) chords[k] = chords[k].split(' ').map(midi);
  const CAROLS = [
    { name: 'Jingle Bells', bpm: 116, bar: 4, notes: 'B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | B4 A4 A4 B4 | A4:2 D5:2 | B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | D5 D5 C5 A4 | G4:4', harmony: 'G:4 G:4 G:4 G:4 C:4 G:4 A7:4 D7:4 G:4 G:4 G:4 G:4 C:4 G:4 D7:4 G:4' },
    { name: 'Deck the Halls', bpm: 120, bar: 4, notes: 'D5:1.5 C5:.5 B4 A4 | G4 A4 B4 G4 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4 F#4 G4:2 | D5:1.5 C5:.5 B4 A4 | G4 A4 B4 G4 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4 F#4 G4:2 | A4:1.5 B4:.5 C5 A4 | B4:1.5 C5:.5 D5 A4 | B4:.5 C#5:.5 D5 E5:.5 F#5:.5 G5 | F#5 E5 D5:2 | D5:1.5 C5:.5 B4 A4 | G4 A4 B4 G4 | E5:.5 E5:.5 E5:.5 E5:.5 D5:1.5 C5:.5 | B4 A4 G4:2', harmony: 'G:4 G:4 D7:2 G:2 G:1 D7:1 G:2 G:4 G:4 D7:2 G:2 G:1 D7:1 G:2 D7:4 G:2 D:2 G:1 D:1 A7:1 Em:1 D:1 A7:1 D:2 G:4 G:4 C:2 G:2 G:1 D7:1 G:2' },
    { name: 'We Wish You a Merry Christmas', bpm: 138, bar: 3, pickup: 1, notes: 'D4 | G4 G4:.5 A4:.5 G4:.5 F#4:.5 | E4 E4 E4 | A4 A4:.5 B4:.5 A4:.5 G4:.5 | F#4 D4 D4 | B4 B4:.5 C5:.5 B4:.5 A4:.5 | G4 E4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2 D4 | G4 G4 G4 | F#4:2 F#4 | G4 F#4 E4 | D4:2 A4 | B4 A4 G4 | D5 D4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2 D4 | G4 G4:.5 A4:.5 G4:.5 F#4:.5 | E4 E4 E4 | A4 A4:.5 B4:.5 A4:.5 G4:.5 | F#4 D4 D4 | B4 B4:.5 C5:.5 B4:.5 A4:.5 | G4 E4 D4:.5 D4:.5 | E4 A4 F#4 | G4:3', harmony: '-:1 G:3 C:3 A7:3 D:3 B7:3 Em:3 Am:2 D7:1 G:3 G:3 D:3 A7:3 D:3 G:3 G:3 Am:2 D7:1 G:3 G:3 C:3 A7:3 D:3 B7:3 Em:3 Am:2 D7:1 G:3' },
  ];
  const SONGS = {
    track() {
      const beat = 60 / 92, ev = [], swing = b => { const f = b % .5; return b - f + (f >= .24 ? f + .035 : f); }, add = (b, i, m, v, len, pan, slide) => ev.push([swing(b) * beat, i, m, v, len && len * beat, pan, slide]);
      const A = ['Dm9', 'G13', 'CM9', 'Am7'], bars = [...A, ...A, ...A, 'FM7', 'Em7', 'Dm9', 'G9s', 'FM7', 'Em7', 'Am7', 'Am7', ...A, ...A], r = rng(92);
      bars.forEach((c, b) => {
        const t = b * 4, [root, ...up] = chords[c], light = b < 4, part = b < 4 ? 0 : b < 12 ? 1 : b < 20 ? 2 : 3;
        for (const [at, len, v] of [[[0, 1.4, .5], [1.5, .4, .3], [2.75, 1, .38]], [[0, 2.3, .5], [2.5, 1.2, .36]], [[.5, 1, .42], [2, .4, .34], [3.25, .7, .3]]][part === 2 ? 1 : (b + part) % 3]) up.forEach((m, i) => add(t + at + i * .012, 'ep', m, v * .52, len, -.25 + i * .14));
        if (b > 1) for (const [at, m, len, v] of [[0, root, 1.3, .62], [1.5, root + 7, .4, .4], [2.5, root + 12, .4, .42], b % 2 ? [3.5, root + 10, .4, .4] : [3, root, .8, .46]]) add(t + at, 'bass', m < 33 ? m + 12 : m, v, len);
        for (let s = 0; s < 16; s++) if (!light || s % 2 === 0) add(t + s / 4, 'brush', 0, (s % 4 === 2 ? .17 : .08) * (.8 + .4 * r()), 0, .25);
        if (!light || b === 3) for (const s of b % 4 === 3 ? [0, 1.75, 2.5, 3.5] : [0, 2.5]) add(t + s, 'kick', 0, .42); for (const s of [1, 3]) add(t + s, 'snare', 0, light ? .12 : .22, 0, -.05);
        if (part === 1 && b > 7 || part === 3) for (const [s, i, v] of [[0, 'ge', .3], [.5, 'na', .16], [.75, 'ti', .14], [1.25, 'ti', .12], [1.5, 'na', .22], [2, 'ge', .2], [2.25, 'ti', .13], [2.5, 'na', .2], [3, 'na', .14], [3.25, 'ti', .12], [3.5, 'ge', .22], ...(b % 4 === 3 ? [[3.75, 'na', .2], [3.625, 'ti', .14]] : [])]) add(t + s, i, 0, v * 1.1, 0, i === 'ge' ? .3 : .4);
        if (part === 2) up.slice(0, 3).forEach(m => add(t, 'pad', m + 12, .09, 4, .2));
      });
      const lead = (bar, inst, v, pan, text) => { for (const n of tune(text)) if (n.m) add(bar * 4 + n.at, inst, n.m, v, n.len * 1.05, pan, n.slide); };
      const P = ['-:.5 A4:.5 ~D5:1 E5:.5 F5:.5 ~E5:1 | D5:.5 C5:.5 ~A4:2 -:1', '-:.5 C5:.5 D5:.5 E5:.5 ~G5:1 E5:.5 D5:.5 | ~E5:1.5 C5:.5 D5:1 -:1', 'A5:.75 G5:.25 F5:.5 E5:.5 ~F5:1 D5:1 | E5:.5 D5:.5 C5:.5 B4:.5 ~D5:1.5 -:.5', '-:1 G4:.5 A4:.5 C5:.5 ~D5:.5 E5:1 | ~D5:2.5 -:1.5'];
      P.forEach((t, i) => { lead(4 + i * 2, 'sitar', .34, -.2, t); if (i !== 1) lead(20 + i * 2, 'sitar', .32, -.2, t); });
      ['~A5:3 G5:.5 F5:.5 | ~G5:2 E5:1 -:1', 'F5:1.5 E5:.5 ~D5:1 E5:.5 F5:.5 | ~D5:3 -:1', '~C6:2 B5:.5 A5:.5 G5:1 | ~B5:1.5 G5:.5 ~E5:2', 'A5:1 G5:.5 E5:.5 ~D5:1 C5:1 | ~A4:3 -:1'].forEach((t, i) => lead(12 + i * 2, 'flute', .2, .15, t)); lead(22, 'flute', .18, .15, '-:1 ~G5:1.5 E5:.5 D5:1 | ~E5:2 -:2'); lead(2, 'sitar', .24, -.2, '-:4 | -:1 A4:.5 C5:.5 ~D5:1 E5:.5 ~G5:.5');
      return { ev, len: bars.length * 4 * beat, wet: .22 };
    },
    xmas() {
      const ev = []; let t0 = 0; const bell = (t, v) => ev.push([t, 'sleigh', 0, v, 0, .3]);
      for (let i = 0; i < 16; i++) bell(i * 30 / 116, i % 2 ? .1 : .2); ['G', 'D7'].forEach((c, b) => chords[c].forEach((m, i) => ev.push([(b * 4 + (i ? .5 * i : 0)) * 60 / 116, i ? 'ep' : 'bass', i ? m + 12 : m + 12, i ? .24 : .45, 1.2, i * .1]))); t0 = 8 * 60 / 116;
      for (const c of CAROLS) {
        const beat = 60 / c.bpm, mel = tune(c.notes), har = []; let at = 0; for (const w of c.harmony.split(' ')) { const [n, l] = w.split(':'); har.push({ at, len: +l, c: chords[n] }); at += +l; }
        const pick = c.pickup || 0, mid = at / 2, put = (b, i, m, v, len, pan) => ev.push([t0 + b * beat, i, m, v, len && len * beat, pan]);
        for (const n of mel) {
          put(n.at, 'glock', n.m + 12, .3 * (n.len < 1 ? .85 : 1), Math.max(1.5, n.len * 1.4), .1); put(n.at, 'ep', n.m, .26, n.len * 1.05, -.12); const h = har.find(h => n.at >= h.at && n.at < h.at + h.len);
          if (n.at >= mid && n.len >= 1 && h.c) { let u = n.m - 3; while (!h.c.some(m => (m - u) % 12 === 0)) u--; put(n.at, 'ep', u, .17, n.len, .2); }
        }
        for (const h of har) if (h.c) {
          const [root, ...up] = h.c, low = root < 33 ? root + 12 : root; for (const m of up) put(h.at, 'pad', m, .1, h.len, -.3 + (m % 5) * .15);
          for (let b = 0; b < h.len; b++) { const inBar = (h.at + b - pick) % c.bar; if (inBar === 0 || b === 0) put(h.at + b, 'bass', low, .5, 1); else if (c.bar === 4 && inBar === 2) put(h.at + b, 'bass', low - 5 < 31 ? low + 7 : low - 5, .42, 1); if (inBar % 2 || c.bar === 3 && inBar) up.forEach((m, i) => put(h.at + b + i * .01, 'ep', m, .13, .7, -.2 + i * .2)); }
        }
        for (let b = 0; b < at; b++) { const inBar = (b - pick + c.bar) % c.bar; bell(t0 + b * beat, inBar === 0 ? .21 : .13); bell(t0 + (b + .5) * beat, .075); put(b, 'brush', 0, inBar % 2 ? .2 : .1, 0, -.2); if (inBar === 0) put(b, 'kick', 0, .26); if (c.bar === 4 ? inBar % 2 : inBar === 2) put(b, 'snare', 0, .09); }
        t0 += at * beat;
      }
      for (let i = 0; i < 4; i++) bell(t0 + i * .26, .16 - i * .02); return { ev, len: t0 + 1.04, wet: .26 };
    },
    dance() {
      const beat = Math.PI / 7.2, ev = [], swing = b => { const f = b % 1; return b - f + (f < .5 ? f * 1.26 : .63 + (f - .5) * .74); }, add = (b, i, m, v, len, pan) => ev.push([swing(b) * beat, i, m, v, len && len * beat, pan]);
      const riff = ['D5:.5 D5:.5 A5:.25 G5:.25 F#5:.5 D5:.5 E5:.5 F#5:.5 C5:.5', 'D5:.5 D5:.5 A5:.25 G5:.25 F#5:.5 E5:.5 C5:.5 D5', 'A5:.5 A5:.5 C6:.25 B5:.25 A5:.5 G5:.5 F#5:.5 G5:.5 A5:.5', 'B5:.25 A5:.25 G5:.5 F#5:.5 E5:.5 D5:.5 C5:.5 D5'];
      [0, 1, 0, 1, 2, 3, 2, 3].forEach((r, bar) => {
        const t = bar * 4, root = [38, 38, 38, 36, 43, 38, 43, 38][bar]; for (const n of tune(riff[r])) add(t + n.at, 'tumbi', n.m, .4, n.len * 1.3, n.at % 1 ? .25 : -.1);
        for (const [s, v] of [[0, .85], [1.5, .6], [2, .5], [3, .75], ...(bar % 4 === 3 ? [[3.5, .6]] : [])]) add(t + s, 'dha', 0, v, 0, -.1); for (let s = 0; s < 8; s++) add(t + s / 2, 'tak', 0, [.3, .22, .5, .26, .3, .22, .5, .32][s], 0, .15); if (bar % 4 === 3) for (const s of [2.25, 2.75, 3.25, 3.75]) add(t + s, 'tak', 0, .3, 0, .15);
        for (let b = 0; b < 4; b++) { add(t + b, 'kick', 0, .55); add(t + b + .5, 'hat', 0, .16, 0, .3); add(t + b, 'bass', root, .55, .45); add(t + b + .5, 'bass', b === 3 ? root + 10 : root + 12, .36, .3); } for (const s of [1, 3]) add(t + s, 'claps', 0, .36, 0, .05); if (bar % 2) for (const s of bar % 4 === 3 ? [2, 3] : [3]) add(t + s, 'hoi', 0, .34, 0, -.2);
      });
      return { ev, len: 32 * beat, wet: .1 };
    },
  };

  /* ---------- seamless beds, one or two channels of [Float32Array] ---------- */
  const level = (chans, rms) => { let s = 0; for (const c of chans) for (const v of c) s += v * v; const g = rms / Math.sqrt(s / chans.length / chans[0].length + 1e-12); for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= g; return chans; };
  /* loops use whole cycles, and run each filter twice round so the end meets the start */
  async function noiseLoop(sec, seed, layers, breathe) {
    const n = sec * RATE, out = [new Float32Array(n), new Float32Array(n)];
    for (const c of [0, 1]) for (let k = 0; k < layers.length; k++) {
      const [kind, f, q, g, sway] = layers[k], r = rng(seed + c * 31 + k), src = new Float32Array(n).map(() => r() * 2 - 1), flt = new Svf(f, q); await breathe();
      for (let i = -n >> 1; i < n; i++) { const b = flt.run(src[i < 0 ? i + n : i]); if (i >= 0) out[c][i] += g * (kind === 'bp' ? b : flt.lo) * (sway ? sway(i / n, c) : 1); if (!(i & 8191)) await breathe(); }
    }
    return out;
  }
  /* list of [Hz, level, slow cycles per loop]: whole cycles only, so the loop has no seam */
  async function hum(out, list, breathe) { for (let c = 0; c < out.length; c++) { const d = out[c], sec = d.length / RATE; for (const [f, g, slow] of list) { for (let i = 0; i < d.length; i++) d[i] += g * Math.sin(TAU * f * i / RATE) * (slow ? 1 + .6 * Math.sin(TAU * (slow * i / RATE / sec + c * .3)) : 1); await breathe(); } } return out; }
  const wave = (n, c, shift, power) => x => Math.pow(.5 + .5 * Math.sin(TAU * (x * n + shift + c)), power);
  const BEDS = {
    air: async br => level(await hum(await noiseLoop(6, 11, [['lp', 90, .7, 1.6], ['lp', 380, .5, .8, (x, c) => 1 + .12 * Math.sin(TAU * (x + c * .25))], ['bp', 1500, .4, .07]], br), [[50, .012], [100, .03], [200, .008], [300, .006]], br), .05),
    traffic: async br => level(await noiseLoop(16, 23, [['lp', 130, .7, 2], ['lp', 420, .5, .8, (x, c) => .4 + .6 * wave(2, c * .08, 0, 2)(x)], ['bp', 900, .5, .16, (x, c) => wave(3, c * .06, .3, 3)(x)]], br), .05),
    drone: async br => level(await hum([0, 1].map(() => new Float32Array(12 * RATE)), [[73.5, .8, 1], [110.25, .5, 2], [147, .35, 3], [220.5, .16, 4], [277.25, .1, 5], [330, .07, 6]], br), .05),
    tension: async br => { const p = new Paint(4, 5); for (let b = 0; b < 4; b++) { p.drop(b, .2, 72, 40, 1.1, { a: .012 }); p.drop(b + .27, .17, 62, 38, .7, { a: .012 }); } return level(await hum([p.d], [[55, .13, 8], [58.25, .1, 8], [220, .03, 16], [233, .03, 16], [466, .015, 16]], br), .16); },
    /* far crowd: dozens of soft voices scattered round a loop, not plain noise */
    babble: async br => {
      const n = 14 * RATE, r = rng(3), out = [new Float32Array(n), new Float32Array(n)], talks = []; for (let i = 0; i < 10; i++) { talks.push(paintVoice('talk', i > 4, i % 5)); await br(); }
      for (let k = 0; k < 150; k++) { const src = talks[k % 10], rate = .85 + r() * .32, pan = r(), g = .25 + r() * .75, at = Math.floor((k + r()) / 150 * n), len = Math.floor(src.length / rate) - 2; for (let i = 0; i < len; i++) { const x = i * rate, j = x | 0, v = (src[j] + (src[j + 1] - src[j]) * (x - j)) * g, w = (at + i) % n; out[0][w] += v * (1 - pan); out[1][w] += v * pan; } await br(); }
      for (const c of [0, 1]) { const d = out[c], f = new Svf(900, .6), e = new Svf(180, .7), o = out[c] = new Float32Array(n); for (let i = -9000; i < n; i++) { f.run(d[(i + n) % n]); e.run(f.lo); if (i >= 0) o[i] = e.hi; if (!(i & 8191)) await br(); } } return level(out, .05);
    },
  };

  /* what each area sounds like: bed levels, murmur brightness, carpet room and hard room reverb, crowd density */
  const ZONES = {
    B: { air: .45, babble: .5, bright: 1500, room: .5, tile: 0, crowd: 1 }, A: { air: .55, babble: .1, bright: 700, room: .7, tile: .06, crowd: .45 }, caf: { air: .35, babble: .5, bright: 2600, room: .3, tile: .35, crowd: .7, extra: ['mug', 9] }, lobby: { air: .25, babble: .1, bright: 700, traffic: .6, room: .2, tile: .5, crowd: .5, extra: ['horn', 14] },
    wash: { air: .5, babble: .05, bright: 400, room: 0, tile: 1, crowd: .1, extra: ['drip', 3.2] }, small: { air: .32, babble: .16, bright: 480, room: .22, tile: 0, crowd: .3 }, secret: { air: .1, drone: .6, babble: 0, bright: 400, room: .2, tile: .8, crowd: 0 },
  };
  const REAL_BED = { traffic: 'traffic', babble: 'office' }, DUCK_TENSION = .3, DUCK_DANCE = .04;

  /* ---------- buffers shared by every engine ---------- */
  const bank = new Map(), loops = new Map(), Offline = () => window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const toBuffer = (ctx, chans, rate = RATE) => { const b = ctx.createBuffer(chans.length, chans[0].length, rate); chans.forEach((c, i) => b.getChannelData(i).set(c)); return b; };
  const cached = (ctx, id, make, rate) => { let b = bank.get(id); if (!b) { const c = make(); bank.set(id, b = toBuffer(ctx, Array.isArray(c) ? c : [c], rate)); } return b; };
  /* what can be painted, here or in the helper thread; each returns samples, or a list of channels */
  const PAINT = {
    sound(name, v) { const [dur, , lvl, paint] = SOUNDS[name], p = new Paint(dur, hash(name + v)); paint(p, v); return p.finish(lvl); },
    step(floor, run, v) { const p = new Paint(run ? .24 : .34, hash(floor + run + v)); FEET[floor](p, run); return p.finish(.34); },
    voice: paintVoice, loop: (name, breathe = () => null) => BEDS[name] ? BEDS[name](breathe) : mixSong(name, breathe), ping: () => new Float32Array(1),
  };
  /* ---------- recordings: sfx.js holds mp3 text per name and hands it over with Snd.load(); real() gives the decoded takes, or null while they are not ready ---------- */
  const DATA = {}, REAL = new Map(), decoding = new Map(), VOICE_LEVEL = .42, REC_GAIN = { typing: 2.4, mouse: 1.3, coffee: 2.4, crunch: 1.7, phone: .55, siren: .9, giggle: 1.35, laugh: 1.15, sigh: .9, scream: .8, thud: .9 }; let decoder = null;
  const real = name => { const r = REAL.get(name); if (r) return r; if (DATA[name] && !REAL.has(name)) fetchReal(name); return null; };
  const speakers = (kind, g) => { let n = 0; while (DATA[`${kind}/${g}/${n}`]) n++; return n; };
  const recLevel = name => { const [a, b] = name.split('/'), k = REC_GAIN[a] || 1; return a === 'step' ? .34 : a === 'loop' ? LOOPS[b][0] : VOICES[a] ? Math.min(1.1, VOICES[a][2]) * VOICE_LEVEL * k : SOUNDS[a][2] * k; };
  function decode(text) {
    if (!decoder) { const C = Offline(); try { decoder = new C(1, 1, RATE); } catch { decoder = new C(1, 1, 44100); } }
    const bin = atob(text), raw = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
    return new Promise((ok, bad) => { const p = decoder.decodeAudioData(raw.buffer, ok, bad); p?.catch?.(bad); });
  }
  /* mp3 adds a little silence at both ends (how much depends on the browser): one-shots lose it, loops are cut inside it and their end is faded into their start */
  function tidy(b, level, loop) {
    let d = b.getChannelData(0), sr = b.sampleRate, n = d.length;
    if (loop) {
      const cut = Math.round(.06 * sr), x = Math.round(.4 * sr), m = n - 2 * cut - x, o = new Float32Array(m); let s = 0;
      for (let i = 0; i < m; i++) { const q = i < x ? Math.PI / 2 * i / x : 0; o[i] = i < x ? d[cut + i] * Math.sin(q) + d[cut + m + i] * Math.cos(q) : d[cut + i]; s += o[i] * o[i]; }
      const g = level / Math.sqrt(s / m + 1e-12); for (let i = 0; i < m; i++) o[i] = clamp(o[i] * g, -.95, .95); d = o;
    } else {
      let peak = 0, a = 0, e = n - 1; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i])); while (a < e && Math.abs(d[a]) < peak * .012) a++; while (e > a && Math.abs(d[e]) < peak * .004) e--;
      const p = Object.create(Paint.prototype); p.d = d.slice(Math.max(0, a - Math.round(.004 * sr)), Math.min(n, e + Math.round(.01 * sr))); d = p.finish(level);
    }
    const out = decoder.createBuffer(1, d.length, sr); out.getChannelData(0).set(d); return out;
  }
  function fetchReal(name) {
    if (!DATA[name]) return Promise.resolve(null); if (decoding.has(name)) return decoding.get(name);
    const job = (async () => { try { const isLoop = name.startsWith('loop/'), out = (await Promise.all(DATA[name].map(decode))).map(b => tidy(b, recLevel(name), isLoop)); REAL.set(name, out); return out; } catch (e) { REAL.set(name, null); api.error = e; return null; } finally { DATA[name] = 1; } })();
    decoding.set(name, job); return job;
  }
  const loadAll = async pause => { const first = ['step/', 'talk/', 'punch', 'swing', 'whoosh', 'key', 'ding'], rank = n => { const i = first.findIndex(f => n.startsWith(f)); return i < 0 ? 99 : i; }; const queue = Object.keys(DATA).sort((a, b) => rank(a) - rank(b)); await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { await fetchReal(queue.shift()); if (pause) await new Promise(r => setTimeout(r, 2)); } })); };

  const painted = (ctx, kind, ...a) => cached(ctx, kind + a, () => PAINT[kind](...a)), voiceBuffer = (ctx, kind, fem, v) => painted(ctx, 'voice', kind, fem, v);
  const soundBuffer = (ctx, name, v) => { const r = real(name); return r ? r[v % r.length] : painted(ctx, 'sound', name, v); }, stepBuffer = (ctx, floor, run, v) => { const r = real('step/' + floor); return r ? r[v % r.length] : painted(ctx, 'step', floor, run, v); }, takes = name => real(name)?.length || SOUNDS[name][1];
  /* a painted copy is only needed while its recording is missing */
  const spare = ([kind, a, b]) => kind === 'sound' ? !!REAL.get(a) : kind === 'step' ? !!REAL.get('step/' + a) : kind === 'voice' ? !!REAL.get(`${a}/${b ? 'f' : 'm'}/0`) : false;
  /* A helper thread runs a copy of this same code and paints ahead, so the game never waits for a sound. ask() gives null where helpers are not allowed; then it is painted here. */
  let helper, asked = 0; const waiting = new Map();
  function ask(kind, ...a) {
    const quit = () => { helper = null; for (const f of waiting.values()) f(null); waiting.clear(); };
    if (helper === undefined) try {
      const code = 'const Snd=(' + forge + ')();onmessage=async e=>{const [id,kind,a]=e.data;let c=null;try{c=await Snd.paint(kind,a)}catch{}postMessage([id,c],(c||[]).map(x=>x.buffer))}', url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      helper = new Worker(url); helper.onerror = quit; helper.onmessage = e => { const [id, c] = e.data, f = waiting.get(id); waiting.delete(id); f?.(c); }; let up = false; ask('ping').then(() => { up = true; URL.revokeObjectURL(url); }); setTimeout(() => up || quit(), 6000);
    } catch { helper = null; }
    return helper ? new Promise(ok => { waiting.set(++asked, ok); helper.postMessage([asked, kind, a]); }) : Promise.resolve(null);
  }
  const waves = new Map(), instWave = (name, base) => { const id = name + base; if (!waves.has(id)) { const [, dur, paint] = INST[name], p = new Paint(dur, hash(name)); paint(p, base ? 440 * Math.pow(2, (base - 69) / 12) : 0); p.finish(1); const g = .8 / p.peak(); waves.set(id, p.d.map(v => v * g)); } return waves.get(id); };
  /* room response: noise that fades and gets darker */
  const impulse = (ctx, sec, bright, early) => cached(ctx, 'ir' + sec + ctx.sampleRate, () => [0, 1].map(ch => { const n = Math.floor(sec * ctx.sampleRate), d = new Float32Array(n), r = rng(40 + ch); let lp = 0; for (let i = 0; i < n; i++) { const x = i / n; lp += ((r() * 2 - 1) - lp) * bright * (1 - .75 * x); d[i] = lp * Math.exp(-6.5 * x) * Math.min(1, i / 160); } for (let k = 0; k < 7; k++) d[Math.floor((.004 + early * r()) * ctx.sampleRate)] += (r() > .5 ? 1 : -1) * .5 * (1 - k / 9); return d; }), ctx.sampleRate);

  const runOffline = ctx => new Promise((ok, bad) => { ctx.oncomplete = e => ok(e.renderedBuffer); const p = ctx.startRendering(); if (p?.then) p.then(ok, bad); });
  /* Beds and songs are made a few milliseconds at a time so the game never hitches. Resolves to a looping AudioBuffer. */
  function loop(name) {
    if (loops.has(name)) return loops.get(name).job; const entry = { buffer: null }; loops.set(name, entry); let last = performance.now(); const slice = name === 'track' || name === 'xmas' ? 13 : 6;
    const breathe = () => performance.now() - last > slice ? new Promise(r => setTimeout(() => { last = performance.now(); r(); }, 0)) : null;
    entry.job = (async () => { const rec = REAL_BED[name] && (await fetchReal('loop/' + REAL_BED[name]))?.[0]; if (rec) return entry.buffer = rec; const chans = await ask('loop', name) || await PAINT.loop(name, breathe); return entry.buffer = toBuffer(live.ctx || new (Offline())(1, 1, 44100), chans, BEDS[name] ? RATE : SONG_RATE); })();
    entry.job.catch(e => { api.error = e; loops.delete(name); }); return entry.job;
  }
  const ready = name => loops.get(name)?.buffer;
  /* all notes are added into one loop, tails wrapping round to the start */
  async function mixSong(name, breathe) {
    const { ev, len, wet } = SONGS[name](), R = SONG_RATE, n = Math.round(len * R), out = [new Float32Array(n), new Float32Array(n)], echo = new Float32Array(n);
    for (const [t, inst, m, v, hold, pan = 0, slide] of ev) {
      const bases = INST[inst][0], base = bases ? bases.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a) : 0, src = instWave(inst, base), rate = (base ? Math.pow(2, (m - base) / 12) : 1) * RATE / R, from = Math.round(t * R);
      const off = hold ? hold * R : 1e9, stop = off + .4 * R, l = v * Math.cos((pan + 1) * Math.PI / 4), r = v * Math.sin((pan + 1) * Math.PI / 4), end = src.length - 2; let x = 0, bend = slide ? -.109 : 0;
      for (let i = 0, w = from % n; x < end && i < stop; i++) { const j = x | 0; let y = src[j] + (src[j + 1] - src[j]) * (x - j); if (i > off) y *= Math.exp((off - i) / (.07 * R)); out[0][w] += y * l; out[1][w] += y * r; echo[w] += y * v; if (++w === n) w = 0; x += rate * (1 + bend); if (i > .03 * R) bend *= .9988; }
      await breathe();
    }
    /* a small room: four damped echoes a side, smeared by one all-pass */
    for (const c of [0, 1]) {
      const combs = [.0297, .0371, .0411, .0437].map(s => ({ d: new Float32Array(Math.round((s + c * .0011) * R)), i: 0, lp: 0 })), ap = new Float32Array(Math.round((.0053 + c * .0007) * R)); let k = 0;
      for (let i = -R; i < n; i++) { let y = 0; const x = echo[i < 0 ? i + n : i]; for (const q of combs) { const v = q.d[q.i]; q.lp += (v - q.lp) * .55; q.d[q.i] = x + q.lp * .74; if (++q.i === q.d.length) q.i = 0; y += v; } const z = ap[k], u = y * .25 + z * .6; ap[k] = u; if (++k === ap.length) k = 0; if (i >= 0) out[c][i] += (z - u * .6) * wet; if (!(i & 8191)) await breathe(); }
    }
    return level(out, .12);
  }

  /* ================================================================
     The engine. One plays live; renderLog makes another that runs offline.
     ================================================================ */
  function makeEngine(offline) {
    const E = { ctx: null, t: 0, vol: .8, mode: 'office', music: .6, area: 'B', slowRate: 1, dancing: false, tense: false }, now = () => offline ? E.t : E.ctx.currentTime, rand = offline ? rng(99) : Math.random, rnd = (a, b) => a + (b - a) * rand();
    let ear = [0, 1.6, 0], look = [0, 0, -1], N = {}, beds = {}, playing = [], last = new Map(), songNow = null, danceNow = null, tenseNow = null, foot = 0, stepV = 0, lastPick = {}, warm = null, wait = 0, nextExtra = 0, nextPhone = 0, nextCough = 0, painting = false, busy = new Map();
    const go = (param, v, tau = .1, t = now()) => { param.cancelScheduledValues(t); param.setTargetAtTime(v, t, tau); };
    const gainNode = (v, to) => { const g = E.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const variant = (id, n) => { if (n < 2) return 0; let v = Math.floor(rand() * n); if (v === lastPick[id]) v = (v + 1) % n; return lastPick[id] = v; };

    function build() {
      const A = E.ctx, curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const u = (i / 1024 - 1) * 3, a = Math.abs(u); curve[i] = Math.sign(u) * (a < .55 ? a : .55 + .31 * Math.tanh((a - .55) / .31)); }
      N.vol = gainNode(0, A.destination); const ceiling = A.createWaveShaper(), pre = gainNode(.92 / 3, ceiling), comp = N.comp = A.createDynamicsCompressor(); ceiling.curve = curve; ceiling.connect(N.vol); comp.threshold.value = -13; comp.knee.value = 9; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .22; comp.connect(pre);
      N.slow = A.createBiquadFilter(); N.slow.type = 'lowpass'; N.slow.Q.value = .5; N.slow.frequency.value = 20000; N.slow.connect(comp); N.fx = gainNode(1, N.slow); N.ui = gainNode(1, comp);
      N.bg = gainNode(E.music, N.slow); N.hold = gainNode(1, N.bg); N.duck = gainNode(1, N.hold); N.bed = gainNode(0, N.duck); N.crowd = gainNode(0, N.duck); N.song = gainNode(1, N.duck); N.dance = gainNode(1, N.slow); N.tense = gainNode(0, N.slow);
      N.send = gainNode(1); for (const [k, sec, bright, early, wet] of [['room', .42, .3, .018, .9], ['tile', 1.25, .7, .03, 2.2]]) { const c = A.createConvolver(); c.buffer = impulse(A, sec, bright, early); N[k] = gainNode(0, c); N.send.connect(N[k]); c.connect(gainNode(wet, N.fx)); }
      N.murmur = A.createBiquadFilter(); N.murmur.type = 'lowpass'; N.murmur.frequency.value = 1500; N.murmur.connect(N.bed);
      /* the browser loads its head-model data on first use, so wake it now */
      if (!offline) { const p = A.createPanner(); p.panningModel = 'HRTF'; const s = A.createBufferSource(); s.buffer = A.createBuffer(1, 64, RATE); s.connect(p); p.connect(N.fx); s.start(); }
    }
    /* beds start only when an area needs them; live, they are prepared between frames and fade in when ready */
    function bed(name) { if (beds[name]) return beds[name]; const s = E.ctx.createBufferSource(), g = gainNode(0, name === 'babble' ? N.murmur : N.bed); s.buffer = ready(name); s.loop = true; s.connect(g); s.start(now(), rand() * 5); return beds[name] = g; }
    function applyZone(tau = .6) { const z = ZONES[E.area]; if (E.mode !== 'off') for (const k of ['air', 'babble', 'traffic', 'drone']) if (z[k] || beds[k]) { if (ready(k)) go(bed(k).gain, z[k] || 0, tau); else loop(k).then(() => applyZone()); } go(N.murmur.frequency, z.bright, tau); go(N.room.gain, z.room, tau * .6); go(N.tile.gain, z.tile, tau * .6); nextExtra = now() + (z.extra ? rnd(.3, 1) * z.extra[1] : 0); }
    function loopSource(buffer, to, offset = 0) { const s = E.ctx.createBufferSource(), g = gainNode(0, to); s.buffer = buffer; s.loop = true; s.playbackRate.value = pitchOf(); s.connect(g); s.start(now(), offset % buffer.duration); return { s, g }; }
    const fadeOut = (x, tau) => { if (!x) return; go(x.g.gain, 0, tau); x.s.stop(now() + tau * 7); }, pitchOf = () => Math.pow(E.slowRate, .6);
    function applyMode() {
      go(N.bed.gain, E.mode === 'office' ? 1 : E.mode === 'off' ? 0 : .4, .5); go(N.crowd.gain, E.mode === 'office' ? 1 : E.mode === 'off' ? 0 : .4, .5); applyZone();
      const want = E.mode === 'track' || E.mode === 'xmas' ? E.mode : null; if (songNow && songNow.name !== want) { fadeOut(songNow, .4); songNow = null; }
      if (want && !songNow) { const begin = b => { if (E.mode !== want || songNow) return; songNow = { name: want, ...loopSource(b, N.song) }; go(songNow.g.gain, .75, .5); }, b = ready(want); if (b) begin(b); else if (!offline) loop(want).then(begin, () => {}); }
    }
    const holdBack = () => { go(N.hold.gain, E.dancing ? DUCK_DANCE : E.tense ? DUCK_TENSION : 1, E.dancing || E.tense ? .12 : .6); go(N.fx.gain, E.dancing ? .6 : 1, .2); };

    /* plays one buffer. o: gain, rate, delay, ref, dry, pan, bus, loud (for voice stealing), until (cut length), wide (cheap panner) */
    function emit(buffer, pos, o) {
      const A = E.ctx, t = now() + Math.max(0, o.delay || 0), rate = clamp((o.rate || 1) * (o.dry ? 1 : pitchOf()), .1, 4), dur = Math.min(buffer.duration / rate, o.until || 1e9), ref = o.ref || 1.5; let d = 0, near = 1, behind = false;
      if (pos) { const dx = pos[0] - ear[0], dy = num(pos[1], 1) - ear[1], dz = pos[2] - ear[2]; d = Math.hypot(dx, dy, dz); if (!(d < 48)) return null; near = ref / (ref + Math.max(0, d - ref)); behind = d > .4 && (dx * look[0] + dy * look[1] + dz * look[2]) / d < -.25; }
      const loud = (o.loud || .5) * o.gain * near; if (loud < .003) return null; playing = playing.filter(v => v.end > now());
      if (playing.length >= MAX_VOICES) { let weak = playing[0], low = 1e9; for (const v of playing) { const s = v.loud * clamp((v.end - t) / v.dur, .1, 1); if (s < low) { low = s; weak = v; } } if (low > loud) return null; go(weak.g.gain, 0, .012); try { weak.s.stop(now() + .08); } catch { /* already over */ } playing.splice(playing.indexOf(weak), 1); }
      const s = A.createBufferSource(), g = gainNode(0); s.buffer = buffer; s.playbackRate.value = rate; g.gain.setValueAtTime(o.gain, t); let tail = g; s.connect(g);
      if (pos) {
        const f = A.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = clamp(15500 / (1 + Math.pow(d / 5, 1.6)) * (behind ? .2 : 1), 450, 15500); g.connect(f); tail = f;
        const hrtf = !(o.wide || d > 16 || playing.length > 14);
        const pan = (model, from, out, roll) => { const p = A.createPanner(); p.panningModel = model; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = 40; p.rolloffFactor = roll; if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = num(pos[1], 1); p.positionZ.value = pos[2]; } else p.setPosition(pos[0], num(pos[1], 1), pos[2]); from.connect(p); p.connect(out); };
        /* head model for ear timing and front/back, fed by a plain pan so that left and right stay obvious on small speakers. One after the other: side by side they would cancel some notes. */
        if (hrtf) { const both = gainNode(1); const side = gainNode(.8); f.connect(gainNode(.42, both)); f.connect(side); pan('equalpower', side, both, 0); pan('HRTF', both, o.bus || N.fx, 1); } else pan('equalpower', f, o.bus || N.fx, 1);
      } else if (o.pan && A.createStereoPanner) { const p = A.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(o.bus || N.fx); } else g.connect(o.dry ? N.ui : o.bus || N.fx);
      if (!o.dry) { const r = gainNode((pos ? .14 + .5 * Math.min(1, d / 14) : .15) * Math.sqrt(near) * (o.bus ? .5 : 1), N.send); tail.connect(r); }
      if (o.until && o.until < buffer.duration / rate) g.gain.setTargetAtTime(0, t + dur - .07, .02); s.start(t); s.stop(t + dur + .02); const v = { s, g, loud, dur, end: t + dur }; playing.push(v); return v;
    }
    const place = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[2]) ? p : null;
    /* the same pitch always gets the same speaker, so a character keeps one voice; pitch then only bends it gently */
    function sing(kind, pos, { female = false, pitch = 1, len = 1, gain = 1, bus, wide, delay = 0 } = {}) {
      const spec = VOICES[kind]; if (!spec || !E.ctx) return; const g = female ? 'f' : 'm', many = /talk|laugh|giggle|angry|cheer/.test(kind), p = num(pitch, 1), ns = speakers(kind, g), who = ns ? Math.abs(Math.round(p * 1000)) * 7 % 11 % ns : 0, set = ns ? real(`${kind}/${g}/${who}`) : null;
      const rate = set ? clamp(1 + (p - 1) * .55, .86, 1.2) : clamp(p, .6, 1.7), id = kind + g + who; let left = many ? clamp(num(len, 1), .2, 6) : 9, at = delay;
      do { const b = set ? set[variant(id, set.length)] : voiceBuffer(E.ctx, kind, !!female, variant(kind + female, spec[1])), d = b.duration / rate * (set ? .93 : .8); emit(b, pos, { gain, rate: rate * rnd(.98, 1.02), delay: at, ref: 1.8, loud: spec[2], bus, wide, until: set ? (/talk|angry/.test(kind) && left < d * .6 ? left : 0) : many && left < d ? left : 0 }); at += d; left -= d; } while (many && left > .25 && kind !== 'laugh' && kind !== 'giggle');
    }

    /* long sounds that stay until stopped */
    let held = new Map();
    function hold(name, pos, opt) {
      const id = opt.id || name, old = held.get(id), spec = LOOPS[name]; if (old && old.name === name) { E.adjust(id, { gain: num(opt.gain, 1), rate: opt.rate, pos }, num(opt.fade, .4)); return; } if (old) E.stop(id, .3);
      const h = { name, gain: clamp(num(opt.gain, 1), 0, 4), rate: num(opt.rate, 1), pos, on: true, node: null }; held.set(id, h);
      const begin = b => {
        if (!b || !h.on || h.node || !E.ctx) return; const A = E.ctx, s = A.createBufferSource(), g = gainNode(0); s.buffer = b; s.loop = true; s.playbackRate.value = h.rate * pitchOf(); s.connect(g); let out = g; const ref = spec ? spec[1] : SOUNDS[name][4]?.ref || 1.5;
        if (h.pos) { const p = A.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = 80; p.rolloffFactor = 1; g.connect(p); out = p; h.pan = p; putAt(p, h.pos); }
        out.connect(opt.ui ? N.ui : N.fx); s.start(now() + Math.max(0, num(opt.delay, 0)), spec ? rand() * b.duration * .5 : 0); h.node = s; h.g = g; go(g.gain, h.gain, clamp(num(opt.fade, .4), .01, 10) / 3);
      };
      if (spec) { const r = real('loop/' + name); if (r) begin(r[0]); else fetchReal('loop/' + name).then(r => r && begin(r[0])); } else begin(soundBuffer(E.ctx, name, 0));
    }
    const putAt = (p, a, tau) => { const v = [a[0], num(a[1], 1), a[2]]; if (!p.positionX) p.setPosition(...v); else ['positionX', 'positionY', 'positionZ'].forEach((k, i) => tau ? go(p[k], v[i], tau) : p[k].value = v[i]); };

    Object.assign(E, {
      start(ctx) {
        if (E.ctx) { if (!offline && E.ctx.state !== 'running') E.ctx.resume?.(); return; }
        const own = !ctx; E.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); if (own) E.ctx.resume?.(); build(); go(N.vol.gain, Math.pow(E.vol, 1.4), .05); applyMode(); if (offline) applyZone(.01); holdBack(); E.slow(E.slowRate); nextPhone = now() + rnd(8, 25); nextCough = now() + rnd(6, 25);
        if (own) document.addEventListener('visibilitychange', () => document.hidden ? E.ctx.suspend?.() : E.ctx.resume?.());
      },
      set(o) { if (!o) return; E.vol = clamp(num(o.vol, E.vol), 0, 1); E.music = clamp(num(o.music, E.music), 0, 1); const was = E.mode; if (['office', 'track', 'xmas', 'off'].includes(o.mode)) E.mode = o.mode; if (!E.ctx) return; go(N.vol.gain, Math.pow(E.vol, 1.4), .08); go(N.bg.gain, E.music, .2); if (was !== E.mode) applyMode(); },
      listen(pos, dir) {
        if (!place(pos) || !place(dir)) return; const m = Math.hypot(...dir) || 1; ear = pos.slice(0, 3); look = dir.map(v => v / m); if (!E.ctx) return; const L = E.ctx.listener, t = now(), up = Math.abs(look[1]) > .98 ? [0, 0, 1] : [0, 1, 0];
        if (L.positionX && L.forwardX) { const put = { positionX: ear[0], positionY: ear[1], positionZ: ear[2], forwardX: look[0], forwardY: look[1], forwardZ: look[2], upX: up[0], upY: up[1], upZ: up[2] }; for (const k in put) if (offline || Math.abs(L[k].value - put[k]) > 1e-4) L[k].setValueAtTime(put[k], t); } else { L.setPosition(...ear); L.setOrientation(...look, ...up); }
      },
      tick(dt) {
        if (!E.ctx) return; const t = now(), z = ZONES[E.area];
        if (E.mode !== 'off' && z.extra && t > nextExtra) { nextExtra = t + rnd(.4, 1.7) * z.extra[1]; const a = rnd(0, TAU), d = rnd(4, 11), n = z.extra[0]; emit(soundBuffer(E.ctx, n, variant(n, takes(n))), [ear[0] + Math.sin(a) * d, 1, ear[2] + Math.cos(a) * d], { gain: n === 'horn' ? .35 : .5, bus: N.crowd, loud: .1 }); }
        if (offline || painting || --wait > 0) return; warm = warm || warmList(); const job = warm.shift(); if (!job || spare(job)) return; if (job[0] === 'loop') { loop(job[1]); return; } if (bank.has(job[0] + job.slice(1))) return;
        painting = true; ask(...job).then(c => { painting = false; if (c) { cached(E.ctx, job[0] + job.slice(1), () => c); return; } const s = performance.now(); painted(E.ctx, ...job); wait = 4 + (performance.now() - s) * 2; });
      },
      play(name, pos, opt) {
        if (pos && typeof pos === 'object' && !Array.isArray(pos)) { opt = pos; pos = opt.pos; } if (opt?.loop || LOOPS[name] && opt?.loop !== false) { if (E.ctx && (LOOPS[name] || SOUNDS[name])) hold(name, place(pos), opt || {}); return; }
        const { gain = 1, rate = 1, delay = 0 } = opt || {}, s = SOUNDS[name]; if (!s || !E.ctx) return; const o = s[4] || {}, p = place(pos), t = now() + num(delay, 0), id = name + (p ? [p[0], p[2]].map(Math.round) : ''); if (Math.abs(t - (last.get(id) ?? -9)) < (o.gap || .03)) return; if (last.size > 300) last.clear(); last.set(id, t);
        const wobble = o.dry || /siren|phone|ding|card|censor|chime|beep/.test(name) ? 1 : rnd(.96, 1.04); emit(soundBuffer(E.ctx, name, variant(name, takes(name))), p, { gain: clamp(num(gain, 1), 0, 3), rate: num(rate, 1) * wobble, delay: num(delay, 0), ref: o.ref, dry: o.dry && !p, loud: s[2] });
      },
      stop(id, fade = .3) { const h = held.get(id); if (!h) return; held.delete(id); h.on = false; if (!h.node) return; const f = clamp(num(fade, .3), .01, 20); go(h.g.gain, 0, f / 4); h.node.stop(now() + f * 1.3 + .05); },
      adjust(id, o = {}, fade = .3) { const h = held.get(id); if (!h) return; if (Number.isFinite(o.gain)) h.gain = clamp(o.gain, 0, 4); if (Number.isFinite(o.rate)) h.rate = clamp(o.rate, .1, 4); const p = place(o.pos); if (p) h.pos = p; if (!h.node) return; const tau = clamp(num(fade, .3), .01, 20) / 3; go(h.g.gain, h.gain, tau); go(h.node.playbackRate, h.rate * pitchOf(), tau); if (p && h.pan) putAt(h.pan, p, .05); },
      step(surface, speed, pos, gain = 1) {
        if (!E.ctx) return; const floor = FEET[surface] ? surface : 'carpet', run = speed === true || speed > 3, p = place(pos); foot ^= 1; stepV = (stepV + 1 + Math.floor(rand() * 3)) % 5; const pace = run ? clamp(speed === true ? 1 : .75 + speed * .06, .8, 1.15) : clamp(.55 + num(speed, 2) * .2, .5, 1.05);
        emit(stepBuffer(E.ctx, floor, run, stepV), p, { gain: num(gain, 1) * pace * (run ? 1.25 : 1) * rnd(.82, 1.08), rate: (foot ? 1.035 : .97) * rnd(.94, 1.07), pan: foot ? .13 : -.13, loud: run ? .5 : .3 });
      },
      voice(kind, pos, o) { sing(kind, place(pos), { ...o }); },
      zone(name) { if (!ZONES[name] || name === E.area) return; E.area = name; if (E.ctx) applyZone(); },
      crowd(list) {
        if (!E.ctx || E.mode === 'off' || !Array.isArray(list) || E.dancing) return; const t = now(), dens = ZONES[E.area].crowd * (E.mode === 'office' ? 1 : .5); let typing = 0, calls = 0; for (const [k, b] of busy) if (b.until < t) busy.delete(k); else if (b.sound > t) b.act === 'call' ? calls++ : typing++;
        const people = list.map(place).filter(Boolean).map(p => ({ p, d: Math.hypot(p[0] - ear[0], p[2] - ear[2]), key: Math.round(p[0] * 2) + ',' + Math.round(p[2] * 2) })).filter(q => q.d < 20).sort(() => rand() - .5);
        for (const { p, d, key: id } of people) {
          if (busy.has(id)) continue; const act = p[3], h = hash(id), chance = rand() * (1 + d / 12), at = [p[0], num(p[1], 1), p[2]], delay = rnd(0, .5);
          if (act === 'type' && typing < 4 && chance < .16 * dens) { typing++; busy.set(id, { act, sound: t + 1.4, until: t + rnd(1.6, 5) }); emit(soundBuffer(E.ctx, 'typing', variant('typing', takes('typing'))), at, { gain: 2 * rnd(.7, 1), rate: .92 + h % 17 / 100, delay, bus: N.crowd, loud: .2, wide: d > 7 }); }
          else if (act === 'call' && calls < 3 && chance < .2 * dens) { const len = rnd(.9, 2.6); calls++; busy.set(id, { act, sound: t + len, until: t + len + rnd(1, 5) }); sing('talk', at, { female: h & 1, pitch: .85 + h % 30 / 100, len, gain: .65, bus: N.crowd, wide: d > 7, delay }); }
          else if (act === 'type' && chance < .018 * dens) emit(soundBuffer(E.ctx, 'mouse', variant('mouse', takes('mouse'))), at, { gain: 1.8, delay, bus: N.crowd, loud: .1, wide: true });
          else if (d > 4 && t > nextPhone && dens > .2) { nextPhone = t + rnd(35, 90) / dens; emit(soundBuffer(E.ctx, 'phone', 0), at, { gain: 1.5, delay, bus: N.crowd, loud: .3 }); }
          else if (d > 2.5 && t > nextCough && dens > .2) { nextCough = t + rnd(25, 75) / dens; emit(soundBuffer(E.ctx, 'cough', variant('cough', takes('cough'))), at, { gain: .8, delay, bus: N.crowd, loud: .2 }); }
        }
      },
      /* offset (optional, seconds) starts the beat part-way, to match a dance already under way */
      dance(on, offset = 0) { on = !!on; if (on === E.dancing) return; E.dancing = on; if (!E.ctx) return; holdBack(); if (!on) { fadeOut(danceNow, .12); danceNow = null; return; } const t0 = now(), begin = b => { if (!E.dancing || danceNow) return; danceNow = loopSource(b, N.dance, num(offset, 0) + now() - t0); go(danceNow.g.gain, 1.35, .01); }, b = ready('dance'); if (b) begin(b); else if (!offline) loop('dance').then(begin, () => {}); },
      tension(on) { on = !!on; if (on === E.tense) return; E.tense = on; if (!E.ctx) return; holdBack(); if (on) { go(N.tense.gain, .75, .5); const begin = b => { if (E.tense && !tenseNow) { tenseNow = loopSource(b, N.tense); go(tenseNow.g.gain, 1, .1); } }, b = ready('tension'); if (b) begin(b); else if (!offline) loop('tension').then(begin, () => {}); } else { go(N.tense.gain, 0, .12); fadeOut(tenseNow, .15); tenseNow = null; } },
      duck(amount = .7, seconds = 1) { if (!E.ctx) return; const t = now(), end = t + clamp(num(seconds, 1), .05, 30); go(N.duck.gain, 1 - clamp(num(amount, .7), 0, 1), .05); N.duck.gain.setTargetAtTime(1, end, .35); },
      slow(rate) { E.slowRate = clamp(num(rate, 1), .1, 1); if (!E.ctx) return; go(N.slow.frequency, 20000 * Math.pow(E.slowRate, 1.9), .09); for (const x of [songNow, danceNow]) if (x) go(x.s.playbackRate, pitchOf(), .12); for (const h of held.values()) if (h.node) go(h.node.playbackRate, h.rate * pitchOf(), .12); },
      tone(f0, f1, t, vol = .2, type = 'sine', delay = 0) { if (!E.ctx) return; const A = E.ctx, o = A.createOscillator(), g = gainNode(0), f = A.createBiquadFilter(), at = now() + num(delay, 0), len = clamp(num(t, .2), .02, 8), k = pitchOf(); o.type = /sine|square|sawtooth|triangle/.test(type) ? type : 'sine'; f.type = 'lowpass'; f.frequency.value = Math.min(9000, Math.max(f0, f1) * 4 + 400); o.frequency.setValueAtTime(Math.max(20, f0 * k), at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * k), at + len); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(clamp(num(vol, .2), 0, 1), at + Math.min(.008, len / 4)); g.gain.setTargetAtTime(0, at + Math.min(.01, len / 4), len / 4); o.connect(f); f.connect(g); g.connect(N.fx); o.start(at); o.stop(at + len * 1.7); },
      puff(freq, t, vol = .2) { if (!E.ctx) return; const f = clamp(num(freq, 800), 60, 12000), len = clamp(num(t, .1), .03, 3), b = cached(E.ctx, 'puff' + Math.round(f / 60) + '|' + len.toFixed(2), () => { const p = new Paint(len * 1.4, 9); p.hiss(0, len * 1.3, f, .8, .5, { to: f * .7, a: Math.min(.02, len * .2) }); return p.finish(1); }); emit(b, null, { gain: clamp(num(vol, .2), 0, 1) * 1.2, loud: .3 }); },
      /* calls that would recreate the present state, written at the start of a recording */
      state: () => ({ ready: bank.size, helper: !!helper, mode: E.mode, area: E.area, tense: E.tense, dancing: E.dancing, slow: E.slowRate, song: songNow?.name || null, beat: !!danceNow, held: [...held.keys()], voices: E.ctx ? (playing = playing.filter(v => v.end > now())).length : 0 }),
      snapshot: () => [['set', { vol: E.vol, mode: E.mode, music: E.music }], ['zone', E.area], ['listen', ear.slice(), look.slice()], ['slow', E.slowRate], ['tension', E.tense], ['dance', E.dancing], ...[...held].map(([id, h]) => ['play', h.name, h.pos, { id, loop: true, gain: h.gain, rate: h.rate }])],
    });
    /* everything worth preparing before it is needed, most common first */
    function warmList() {
      const jobs = [], each = (n, ...a) => { for (let i = 0; i < n; i++) jobs.push([...a, i]); }; for (const f of ['carpet', 'tile', 'desk']) for (const r of [false, true]) each(5, 'step', f, r); jobs.push(['loop', 'dance'], ['loop', 'tension']); for (const n of ['jump', 'land', 'typing', 'punch', 'swing', 'whoosh', 'thud', 'paperhit', 'chair']) each(SOUNDS[n][1], 'sound', n);
      for (const k of Object.keys(VOICES)) for (const fem of [false, true]) each(VOICES[k][1], 'voice', k, fem); for (const n of Object.keys(SOUNDS)) each(SOUNDS[n][1], 'sound', n); return jobs;
    }
    return E;
  }

  /* ---------- public face: never throws, and can write down what was called ---------- */
  const live = makeEngine(false), METHODS = ['start', 'set', 'listen', 'tick', 'play', 'step', 'voice', 'zone', 'crowd', 'dance', 'tension', 'duck', 'slow', 'tone', 'puff', 'stop', 'adjust'], lastLog = {}; let rec = null, clock = () => live.ctx ? live.ctx.currentTime : performance.now() / 1000;
  const api = {
    get clock() { return clock; }, set clock(f) { clock = f; if (rec && rec.every(e => e[0] === rec[0][0])) { const t = f(); for (const e of rec) e[0] = t; } },
    paint: async (kind, a) => [].concat(await PAINT[kind](...a)),
    get state() { return live.state(); },
    get ctx() { return live.ctx; }, get rec() { return rec; },
    /* Snd.rec = [] starts a recording: the first entries mark time zero and the present state. Setting Snd.clock straight afterwards moves the start along. */
    set rec(list) { rec = Array.isArray(list) ? list : null; for (const k in lastLog) delete lastLog[k]; if (rec && !rec.length) { const t = api.clock(); rec.push([t, 'mark', []]); for (const [m, ...a] of live.snapshot()) rec.push([t, m, a]); } },
    names: Object.keys(SOUNDS), loops: Object.keys(LOOPS), voices: Object.keys(VOICES), /* called by sfx.js; unpacking starts once the page has drawn and nothing waits for it */ load(d) { Object.assign(DATA, d); if (Offline()) setTimeout(() => loadAll(true), 300); }, /* ready() resolves when every recording is decoded */ ready: () => loadAll(false), get decoded() { return [REAL.size, Object.keys(DATA).length]; }, takesOf: name => REAL.get(name) || null, carols: CAROLS, tune, score: name => SONGS[name](), error: null,

    /* rebuilds a recorded log as a stereo AudioBuffer; origin = log time that becomes second 0 */
    async renderLog(log, seconds, sampleRate = 44100, origin) {
      const zero = origin ?? (log[0]?.[1] === 'mark' ? log[0][0] : 0), items = log.filter(e => e[1] !== 'mark' && e[1] !== 'start' && METHODS.includes(e[1])).map(e => [e[0] - zero, e[1], e[2] || []]).filter(e => e[0] < seconds).sort((a, b) => a[0] - b[0]); await loadAll(false);
      for (const name of ['air', 'babble', 'traffic', 'drone', 'tension', 'dance', 'track', 'xmas']) if (BEDS[name] || items.some(([, m, a]) => m === 'set' ? a[0]?.mode === name : m === name && a[0])) await loop(name);
      const ctx = new (Offline())(2, Math.ceil(seconds * sampleRate), sampleRate), e = makeEngine(true), views = items.filter(i => i[1] === 'listen'); let i = 0, v = 0, started = false;
      const run = ([, m, a]) => { try { e[m](...a); } catch (err) { api.error = err; } };
      for (let frame = 0; frame / 40 < seconds; frame++) {
        const t = frame / 40; while (i < items.length && items[i][0] <= (started ? t : .001)) { e.t = started ? Math.max(e.t, items[i][0], 0) : 0; if (!started && !['set', 'zone', 'listen', 'slow'].includes(items[i][1])) { e.start(ctx); started = true; } run(items[i++]); }
        if (!started) { e.start(ctx); started = true; } e.t = t;
        /* glide the ear between logged views, but let camera cuts jump */
        while (v + 1 < views.length && views[v + 1][0] <= t) v++; const a = views[v], b = views[v + 1]; if (a && b && a[0] <= t && b[0] - a[0] < .4 && Math.hypot(...a[2][0].map((x, k) => x - b[2][0][k])) < 3) { const x = (t - a[0]) / (b[0] - a[0] || 1); run([t, 'listen', [0, 1].map(k => a[2][k].map((n, j) => mix(n, b[2][k][j], x)))]); } if (frame % 4 === 0) run([t, 'tick', [.1, t]]);
      }
      return runOffline(ctx);
    },
  };
  for (const m of METHODS) api[m] = (...args) => {
    try { if (rec && m !== 'start') { const t = api.clock(), often = m === 'listen' || m === 'tick'; if (!often || !(t - lastLog[m] < .1 && t >= lastLog[m])) { if (often) lastLog[m] = t; rec.push([t, m, JSON.parse(JSON.stringify(args))]); } } live[m](...args); } catch (err) { api.error = err; }
    if (m === 'play') { const o = args[1] && !Array.isArray(args[1]) ? args[1] : args[2], id = o?.id || args[0]; if (o?.loop || LOOPS[id] || LOOPS[args[0]]) return { id, stop: f => api.stop(id, f), set: (v, f) => api.adjust(id, v, f) }; }
  };
  return api;
})();
