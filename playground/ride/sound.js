/* What vehicles sound like: engine, tyres, wind, horn, crash, somebody landing. Everything is made here from numbers, so nothing has to be loaded;
   where the page has a recording (window.Sfx(name, options), see ../audio), that is played instead.
   Drive.sound = makeSound(Drive); vendor/drive.js calls start, tick, horn, crash and thrown, game.js calls hit and glass. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2;

/* fires: when in two turns of the crank each cylinder fires (0 to 1). idle, red: rpm. body: the notes the exhaust rings at (Hz at `at` rpm). rasp: hiss of each stroke. long: how slowly a stroke dies away. tick: clatter of a diesel. whine: supercharger or motor.
   rec: name of a recording and the rpm it was made at */
export const voices = {
  petrol: { fires: [0, .26, .5, .75], idle: 850, red: 6000, at: 2600, body: [92, 178, 310], rasp: .28, long: .55, vol: .50, rec: ['engine-run-petrol', 3600] },
  triple: { fires: [0, .34, .66], idle: 900, red: 6000, at: 2600, body: [86, 164, 330], rasp: .34, long: .6, vol: .52, rec: ['engine-run-petrol', 3600] },
  diesel: { fires: [0, .25, .51, .75], idle: 780, red: 4200, at: 1900, body: [66, 128, 240], rasp: .5, long: .6, tick: .5, vol: .62 },
  pulsar: { fires: [0], idle: 1400, red: 9500, at: 3600, body: [118, 236, 520], rasp: .45, long: .30, vol: .62, rec: ['engine-run-pulsar', 5400] },
  r3: { fires: [0, .27], idle: 1400, red: 12500, at: 5200, body: [150, 305, 690], rasp: .4, long: .42, vol: .60 },
  h2r: { fires: [0, .25, .5, .75], idle: 1300, red: 14000, at: 5200, body: [165, 340, 820], rasp: .55, long: .5, whine: .12, vol: .72, rec: ['engine-run-h2r', 12500] },
  scooter: { fires: [0], idle: 1700, red: 7800, at: 3800, body: [140, 270, 460], rasp: .32, long: .26, vol: .46, rec: ['engine-run-scooter', 6450] },
  electric: { motor: true, idle: 0, red: 6000, vol: .30 },
};
/* what the recordings shout-m and shout-f say, in their order */
const WORDS = ['Oh shit!', 'Oh no!', 'What the?!', 'Aaah!'];
const VOICE = { wagon: 'triple', swift: 'triple', brezza: 'petrol', fortuner: 'diesel' };

export function makeSound(Drive) {
  let ctx = null, out = null, own = null, fx = null, n = null, now = null, rpm = 0, rev = 0; const kept = {}, S = {};
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; }, set = (p, v, t = .05) => p.setTargetAtTime(v, ctx.currentTime, t);
  const buffer = (name, seconds, fill, loop = true) => { if (kept[name]) return kept[name]; const sr = ctx.sampleRate, len = Math.round(seconds * sr), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0); fill(d, sr, len); let m = 1e-6; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < len; i++) d[i] *= .9 / m; if (!loop) for (let i = 0, e = Math.min(400, len); i < e; i++) d[len - 1 - i] *= i / e; return kept[name] = b; };
  const source = (b, to, loop = true, rate = 1, delay = 0) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate; s.connect(to); s.start(ctx.currentTime + delay); return s; };
  /* noise whose end runs into its beginning */
  const white = () => buffer('white', 2.2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });

  /* an engine at its middle speed: every firing is a push of air that rings in the exhaust, none quite like the last. The loop is played faster and slower */
  const engine = k => { const e = voices[k], cycle = 120 / e.at, turns = Math.max(8, Math.round(1.1 / cycle)); return buffer('engine-' + k, cycle * turns, (d, sr, len) => {
    for (let c = 0; c < turns; c++) for (let j = 0; j < e.fires.length; j++) {
      const at = Math.round((c + e.fires[j] + (Math.random() - .5) * .006) * cycle * sr), force = (1 + (Math.random() - .5) * .22) * (j % 2 ? .92 : 1), gap = cycle / e.fires.length, die = Math.max(.004, gap * e.long), L = Math.min(len, Math.round(die * 7 * sr)); let low = 0;
      for (let i = 0; i < L; i++) { const t = i / sr, a = 1 - Math.exp(-t * 2600), env = a * Math.exp(-t / die), w = Math.random() * 2 - 1; low += (w - low) * .35; let y = Math.sin(TAU * e.body[0] * t) + .62 * Math.sin(TAU * e.body[1] * t + .7) + .34 * Math.sin(TAU * e.body[2] * t + 1.9) * Math.exp(-t / die * 1.5); y += low * e.rasp * 2.2 * Math.exp(-t / die * 2.2); if (e.tick) y += w * e.tick * 1.6 * Math.exp(-t * 900) + Math.sin(TAU * 2300 * t) * e.tick * .5 * Math.exp(-t * 420); d[((at + i) % len + len) % len] += y * env * force; }
    }
    for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * .75);
  }); };
  /* tyres: a rubbery howl of a few close notes that wander, over a hiss */
  const squeal = () => buffer('squeal', 2.4, (d, sr, len) => { const T = len / sr, notes = [[612, 1], [655, .8], [918, .55], [1240, .32], [1310, .22]]; for (const [f, a] of notes) { const k = Math.round(f * T), w1 = 2 + Math.floor(Math.random() * 3), w2 = 9 + Math.floor(Math.random() * 6), p = Math.random() * TAU; for (let i = 0; i < len; i++) { const u = i / len * TAU, x = u * k + 5.5 * Math.sin(u * w1 + p) + 1.6 * Math.sin(u * w2 + p * 2), s = Math.sin(x); d[i] += a * (s + .45 * Math.sin(2 * x) + .22 * Math.sin(3 * x)) * (.72 + .28 * Math.sin(u * w2 * 2 + p)); } } let l = 0, h = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; l += (w - l) * .30; h += (l - h) * .06; d[i] += (l - h) * 1.5; } });
  /* metal and plastic along the road */
  const scrape = () => buffer('scrape', 2.4, (d, sr, len) => { let l = 0, g = 0; for (let i = 0; i < len; i++) { if (Math.random() < 90 / sr) g = .4 + Math.random(); g *= .9992; const w = Math.random() * 2 - 1; l += (w - l) * .4; d[i] = (l * .8 + .25 * Math.sin(i / sr * TAU * 1730) * w + .2 * Math.sin(i / sr * TAU * 2610) * w) * (.35 + g); } });
  /* one hit: a deep thump, crumpling sheet metal, pieces that fall afterwards */
  const bang = big => buffer(big ? 'bang' : 'knock', big ? 1.7 : .5, (d, sr, len) => {
    const parts = big ? 26 : 5; for (let i = 0; i < len; i++) { const t = i / sr; d[i] = 1.5 * Math.sin(TAU * (46 * t + (big ? 3.2 : 1.6) * (1 - Math.exp(-t * 22)))) * Math.exp(-t * (big ? 7 : 16)); } let l = 0; for (let i = 0; i < len; i++) { const t = i / sr, w = Math.random() * 2 - 1; l += (w - l) * (big ? .5 * Math.exp(-t * 5) + .06 : .25); d[i] += l * 1.5 * Math.exp(-t * (big ? 9 : 24)); }
    for (let j = 0; j < parts; j++) { const at = Math.floor(len * .8 * Math.random() ** 2.6), f = 190 + Math.random() ** 2 * 2300, a = (.2 + Math.random() * .6) * (at ? 1 - at / len : 1), die = 14 + Math.random() * 40, L = Math.min(len - at, sr * .3); for (let i = 0; i < L; i++) { const t = i / sr; d[at + i] += a * Math.exp(-t * die) * (Math.sin(TAU * f * t) + .6 * Math.sin(TAU * f * 1.47 * t) + .5 * Math.sin(TAU * f * 2.09 * t) + (Math.random() - .5) * 1.1 * Math.exp(-t * 60)); } } for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * 1.2) * Math.min(1, (len - i) / (sr * .1));
  }, false);
  const shatter = () => buffer('shatter', 1.6, (d, sr, len) => { let h = 0; for (let i = 0; i < len; i++) { const t = i / sr, w = Math.random() * 2 - 1; h += (w - h) * .35; d[i] = (w - h) * .9 * Math.exp(-t * 20); } for (let j = 0; j < 95; j++) { const at = Math.floor(len * .85 * Math.random() ** 2.1), f = 2300 + Math.random() * 6200, a = (.12 + Math.random() * .4) * (1 - at / len), die = 22 + Math.random() * 60, L = Math.min(len - at, sr * .2); for (let i = 0; i < L; i++) { const t = i / sr; d[at + i] += a * Math.exp(-t * die) * (Math.sin(TAU * f * t) + .4 * Math.sin(TAU * f * 1.61 * t)); } } }, false);
  const thud = () => buffer('thud', .35, (d, sr, len) => { let l = 0; for (let i = 0; i < len; i++) { const t = i / sr, w = Math.random() * 2 - 1; l += (w - l) * .10; d[i] = 1.1 * Math.sin(TAU * (72 * t + 1.1 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 19) + l * 2.4 * Math.exp(-t * 26); } }, false);
  /* air rushing past somebody who flies: swells, rises a little, fades */
  const rush = () => buffer('rush', 1.1, (d, sr, len) => { let l = 0, b = 0; for (let i = 0; i < len; i++) { const u = i / len, k = .05 + .16 * Math.sin(Math.PI * u) ** 1.5, w = Math.random() * 2 - 1; l += (w - l) * k; b += (l - b) * k * .35; d[i] = (l - b) * Math.sin(Math.PI * u ** .8) ** 2 * (1 + .25 * Math.sin(u * 34)); } }, false);
  /* clothes along tarmac, slowing down */
  const rub = () => buffer('rub', .85, (d, sr, len) => { let l = 0, h = 0, g = 1; for (let i = 0; i < len; i++) { const u = i / len; if (Math.random() < 130 * (1 - u) / sr) g = .5 + Math.random() * .8; g += (.7 - g) * .0006; const w = Math.random() * 2 - 1; l += (w - l) * (.32 - .2 * u); h += (l - h) * .05; d[i] = (l - h) * g * (1 - u) ** 1.4 * Math.min(1, u * 40); } }, false);
  /* the punch of a comic book */
  const punch = () => buffer('punch', .32, (d, sr, len) => { let l = 0; for (let i = 0; i < len; i++) { const t = i / sr, w = Math.random() * 2 - 1; l += (w - l) * .5; d[i] = Math.tanh(1.8 * Math.sin(TAU * (95 * t + 7.5 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 13) + l * 1.6 * Math.exp(-t * 60)); } }, false);
  const once = (b, vol, rate = 1, delay = 0) => { if (!ctx || Drive.vol < .01) return; const g = gain(vol, fx), s = source(b, g, false, rate, delay); s.onended = () => g.disconnect(); };

  /* recordings: a loop is asked for again now and then until it is there */
  const tape = {}; let wait = 0;
  const loop = (name, vol, rate = 1) => { let h = tape[name]; if (vol < .012) { if (h) { h.stop(.12); tape[name] = null; } return !!h; } if (!h || h.done) { if (wait > 0 && tape[name] === undefined) return false; h = tape[name] = window.Sfx?.(name, { loop: true, volume: vol, rate }) || undefined; if (!h) { wait = 1.5; return false; } } h.set({ volume: vol, rate }, .06); return true; };
  const shot = (name, vol, rate = 1) => !!window.Sfx?.(name, { volume: vol, rate });
  const hush = () => { for (const k in tape) if (tape[k]) { tape[k].stop(.15); tape[k] = null; } };

  function wake() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; ctx = window.Snd?.ctx || new C(); out = ctx.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 7; out.connect(ctx.destination); own = gain(0, out); fx = gain(1, out);
      n = {}; const w = source(white(), n.air = gain(1, own)); n.air.disconnect(); n.wind = gain(0, own); n.windF = filt('bandpass', 480, .5, n.wind); w.connect(n.windF); n.road = gain(0, own); w.connect(filt('lowpass', 210, .4, n.road)); n.dust = gain(0, own); w.connect(filt('bandpass', 900, .5, n.dust));
      n.skid = gain(0, own); n.skidS = source(squeal(), filt('lowpass', 3200, .4, n.skid)); n.scrape = gain(0, fx); n.scrapeS = source(scrape(), filt('bandpass', 1500, .5, n.scrape));
      n.motor = gain(0, own); n.hum = [['triangle', 1, .6], ['sine', 2, .5], ['sine', 5.03, .22]].map(([type, k, a]) => { const o = ctx.createOscillator(); o.type = type; o.connect(gain(a, n.motor)); o.start(); return [o, k]; }); }
    if (ctx.state === 'suspended') ctx.resume(); return true;
  }
  /* swaps the engine for the one of this vehicle */
  function fit(v) {
    if (now === v) return; if (n.eng) { const e = n.eng; set(e.g.gain, 0, .05); setTimeout(() => { e.s.stop(); e.g.disconnect(); }, 400); n.eng = null; } hush(); now = v; if (!v) return;
    const k = v.spec.engine || VOICE[v.model] || (voices[v.model] ? v.model : v.kind === 'car' ? 'petrol' : 'pulsar'), e = n.voice = voices[k]; rpm = 0; rev = .55; /* a short burst when it starts */
    if (!e.motor) { const g = gain(0, own), sh = filt('peaking', 1300, .6, g), lp = filt('lowpass', 900, .5, sh), hp = filt('highpass', 38, .5, lp); sh.gain.value = 11; /* small phone speakers have no bass: the note has to be heard higher up as well */ n.eng = { g, lp, s: source(engine(k), hp) }; }
    if (!e.motor && e.rec) shot(v.kind === 'car' ? 'engine-start-petrol' : 'engine-start-pulsar', .5);
  }
  S.start = () => { try { wake(); } catch { ctx = null; } };
  S.tick = (v, dt = .016) => {
    if (!ctx || ctx.state !== 'running') return; wait -= dt; const live = v && !Drive.paused; set(own.gain, live ? Drive.vol * .8 : 0, .08); set(fx.gain, Drive.paused ? 0 : Drive.vol, .05);
    /* a fallen bike sliding along */
    let slide = 0; if (!Drive.paused) for (const q of Drive.vehicles) if (q.loose && q.kind === 'bike' && q.lie > .5) slide = Math.max(slide, clamp(Math.hypot(q.vx, q.vz) / 9, 0, 1)); const s0 = loop('slide-loop', slide * .8, .85 + slide * .3); set(n.scrape.gain, s0 ? 0 : slide * .5, .04); if (slide) n.scrapeS.playbackRate.value = .7 + slide * .5;
    if (!live) { if (now && !v) fit(null); else if (!v || Drive.paused) for (const k in tape) if (k !== 'slide-loop' && tape[k]) { tape[k].stop(.12); tape[k] = null; } return; }
    fit(v); const e = n.voice, gas = v.burning ? 1 : v.gasNow || 0, sp = Math.hypot(v.vx, v.vz), hard = v.surface === 'road' || v.surface === 'tile';
    /* engine speed: between idle and red, higher when the wheels spin; a little life in it */
    rev *= Math.exp(-dt * 2.2); const want = clamp((v.rpm || 0) * .95 + (v.burning ? .5 : 0) + rev * .5, 0, 1.03); rpm += (want - rpm) * (1 - Math.exp(-dt * (want > rpm ? 9 : 6))); const turn = e.idle + (e.red - e.idle) * rpm + Math.sin(Drive.time * 31) * 14, load = clamp(gas * .75 + rpm * .35, 0, 1);
    if (e.motor) { const f = 90 + sp * 38 + gas * 25; for (const [o, k] of n.hum) set(o.frequency, f * k, .05); set(n.motor.gain, e.vol * (clamp(sp / 5, 0, 1) * .35 + gas * .45), .06); }
    else {
      const rec = e.rec && loop(e.rec[0], e.vol * (.34 + load * .55), clamp(turn / e.rec[1], .3, 2.2)), q = n.eng; q.s.playbackRate.setTargetAtTime(clamp(turn / e.at, .2, 4), ctx.currentTime, .03); set(q.lp.frequency, 700 + load * load * 5200 + rpm * 1300, .05); set(q.g.gain, rec ? 0 : e.vol * (.42 + load * .5), .05);
      if (e.whine) { for (const [o, k] of n.hum) set(o.frequency, turn * .155 * k, .04); set(n.motor.gain, e.whine * rpm * rpm * (.3 + gas * .7), .05); } else set(n.motor.gain, 0);
    }
    const slip = clamp((v.slip - 1.3) / 5, 0, 1), burn = v.burning || v.burn > .3; const k1 = hard && burn ? loop('burnout-loop', .75, 1) : loop('burnout-loop', 0), k2 = loop('skid-loop', hard && !burn ? slip * .7 : 0, .9 + slip * .15), howl = hard ? (burn ? .55 : slip * .62) : 0;
    set(n.skid.gain, k1 || k2 ? 0 : howl * (v.kind === 'bike' ? .75 : 1), .05); n.skidS.playbackRate.setTargetAtTime((burn ? 1.08 : .82 + slip * .26) * (v.kind === 'bike' ? 1.12 : 1), ctx.currentTime, .08);
    set(n.road.gain, v.air ? 0 : clamp(sp / 30, 0, 1) * (v.kind === 'car' ? .55 : .3)); set(n.dust.gain, v.air || hard ? 0 : clamp(sp * .03 + slip * .2, 0, .5));
    const w = clamp((sp - 6) / 42, 0, 1) ** 1.5 * (v.kind === 'bike' ? 1 : .45), g = 1 + .22 * Math.sin(Drive.time * 1.9) + .14 * Math.sin(Drive.time * 5.3), k3 = loop('wind-loop', w * .8 * g, .85 + w * .35); set(n.wind.gain, k3 ? 0 : w * .85 * g, .1); set(n.windF.frequency, 380 + w * 900 * g, .1);
  };
  S.horn = () => {
    S.start(); if (!ctx) return; const v = Drive.active, bike = v?.kind === 'bike', scooter = v?.model === 'scooter'; if (shot(bike ? scooter ? 'horn-scooter' : 'horn-bike' : 'horn-car', .7, scooter ? 1.15 : 1)) return;
    /* two reeds a third apart; the scooter has one thin one */
    const big = v?.model === 'fortuner', t = ctx.currentTime, long = .42, g = ctx.createGain(), f = filt('peaking', 2100, 1.2, g); f.gain.value = 9; g.connect(fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(bike ? .09 : .12, t + .012); g.gain.setValueAtTime(bike ? .09 : .12, t + long - .04); g.gain.linearRampToValueAtTime(0, t + long);
    for (const h of scooter ? [540] : bike ? [430, 436] : big ? [335, 420] : [410, 510]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(t); o.stop(t + long); }
  };
  S.crash = (hard, v) => {
    if (!ctx) return; const p = clamp(hard / 15, .1, 1), big = hard > (v?.kind === 'bike' ? 6 : 9);
    if (!shot(big ? 'crash-hard' : 'crash-light', .35 + p * .65)) once(bang(big), (big ? .45 : .35) + p * .5, big ? 1.12 - p * .2 : .9 + Math.random() * .3);
  };
  /* somebody is thrown off: the engine dies, glass if it was a car */
  S.thrown = v => { if (!ctx) return; if (now) fit(null); set(own.gain, 0, .12); if (v?.kind === 'car') S.glass(); };
  S.glass = () => { if (ctx && !(shot('windscreen', 1) || shot('glass-break', .9))) once(shatter(), .5); };
  /* a body on the ground ('body') or a foot put down ('step') */
  S.hit = (kind, power) => { if (!ctx) return; if (kind === 'step') { shot('step/tile', .25 * power + .1) || once(thud(), .10, 1.7); return; } if (power < 1) once(thud(), .22 + power * .6, .85 + Math.random() * .3); };
  /* the parts of a crash that somebody makes: thrown off, in the air, down, along the road. Voices only exist as recordings */
  S.pow = () => { if (ctx) shot('comic-pow', .8) || once(punch(), .5); };
  S.fly = () => { if (ctx) window.Sfx?.('fly-wind', { volume: .8, delay: .1 }) || once(rush(), .5, 1, .08); };
  S.land = () => { if (ctx) shot('body-land', 1) || once(thud(), .85, .8); };
  S.skid = () => { if (ctx) window.Sfx?.('body-skid', { volume: .8, delay: .05 }) || once(rub(), .5, 1, .04); };
  /* returns the words, for the speech bubble; without a recording the bubble alone has to do */
  S.shout = who => { const h = ctx && window.Sfx?.('shout-' + who, { volume: 1, delay: .05 }); return WORDS[h ? h.take : Math.floor(Math.random() * 3)] || WORDS[1]; };
  S.ouch = who => { if (ctx) window.Sfx?.('ouch-' + who, { volume: .9, delay: .04 }); };
  S.grumble = who => { if (ctx) shot('grumble-' + who, .9); };
  /* for tests: the page's own numbers */
  S.debug = () => ({ rpm, voice: n?.voice, tape: Object.keys(tape).filter(k => tape[k]), state: ctx?.state, buffers: Object.keys(kept) });
  return S;
}
