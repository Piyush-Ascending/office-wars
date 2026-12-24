/* Small synthesised clicks. Nothing is loaded; silent until the first touch, and at volume 0.
   Phones only let sound start when a finger lifts (touchend, click), not when it lands, so every kind of gesture tries until the context really runs.
   vendor/drive.js picks up window.Snd.ctx: engine and interface share one context that is already awake. */
let ctx = null, due = null; export const snd = { vol: .7 };
const tone = (f, to, dur, vol, type = 'triangle', at = 0) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol * snd.vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + .02); };
const KIT = {
  tap: () => tone(680, 420, .05, .12), move: () => tone(420, 520, .04, .07), back: () => tone(420, 240, .08, .12), ok: () => { tone(520, 520, .06, .12); tone(780, 780, .1, .12, 'triangle', .06); },
  punch: () => { tone(170, 48, .16, .5, 'square'); tone(1400, 300, .04, .16, 'square'); tone(90, 60, .1, .3, 'sine', .09); }, tick: () => tone(1250, 900, .014, .022, 'square'),
  score: () => [523, 659, 784].forEach((f, i) => tone(f, f, .12, .13, 'square', i * .06)), note: () => { tone(880, 880, .07, .08, 'sine'); tone(1175, 1175, .12, .08, 'sine', .07); },
};
const later = () => { const d = due; due = null; if (d && performance.now() - d.at < 500) play(d.name); };
/* the first silent note opens the phone's audio output, which is the slow part */
const warm = () => { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(); };
export function unlock() {
  try {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C({ latencyHint: 'interactive' }); window.Snd = { ctx }; ctx.addEventListener('statechange', () => ctx.state === 'running' && later()); }
    if (ctx.state !== 'running') { warm(); ctx.resume()?.then(later, () => { }); }
  } catch { }
}
for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, unlock, { capture: true, passive: true });
export function play(name) { if (!ctx || snd.vol < .01) return; if (ctx.state !== 'running') { due = { name, at: performance.now() }; return; } try { KIT[name](); } catch { } }
