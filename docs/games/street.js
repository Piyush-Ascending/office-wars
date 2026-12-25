/* The street behind the cards: people walk, cars pass, and it can be heard.
   Pictures were rendered from the playground with the same camera as the background, so every size below is in metres.
   [frame width, height, frames, frames per row, width m, height m, feet from left m, feet from top m, direction, seconds per two steps] */
(() => {
  const ART = {
    c_bro: [416, 251, 3, 1, 3.453, 2.08, 2.16, 2.009, 1],
    c_didi: [467, 282, 3, 1, 3.335, 2.016, 2.141, 1.925, -1],
    c_swiftblu: [674, 207, 3, 1, 5.592, 1.719, 3.373, 1.551, 1],
    c_swiftred: [712, 249, 3, 1, 5.086, 1.775, 2.828, 1.546, -1],
    c_uncle: [412, 250, 3, 1, 3.421, 2.075, 2.128, 2.003, 1],
    c_wagonvio: [702, 269, 3, 1, 5.015, 1.923, 2.863, 1.706, -1],
    c_wagonyel: [693, 225, 3, 1, 5.751, 1.867, 3.634, 1.711, 1],
    p_achiever: [441, 325, 12, 6, 2.405, 1.772, 1.747, 1.649, 1, 0.742],
    p_corporate: [442, 310, 12, 6, 2.41, 1.693, 1.752, 1.57, 1, 0.704],
    p_fashionista: [378, 319, 12, 6, 2.062, 1.742, 1.685, 1.674, -1, 0.737],
    p_fresher: [395, 317, 12, 6, 2.153, 1.73, 1.688, 1.6, 1, 0.721],
    p_gamer: [383, 311, 12, 6, 2.092, 1.698, 1.752, 1.627, -1, 0.637],
    p_hr: [438, 316, 12, 6, 2.392, 1.725, 1.735, 1.602, 1, 0.733],
    p_intern: [369, 290, 12, 6, 2.015, 1.582, 1.675, 1.531, -1, 0.646],
    p_lazy: [382, 312, 12, 6, 2.084, 1.705, 1.752, 1.627, -1, 0.592]
  }, WOMEN = ['p_fashionista', 'p_hr', 'p_intern', 'c_didi'];
  const stage = document.querySelector('.stage'), sky = document.querySelector('.sky'), cv = document.getElementById('street'), g = cv.getContext('2d'), btn = document.getElementById('snd');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, rand = (a, b) => a + Math.random() * (b - a);
  /* background pixels: the horizon sits at 374, and a metre is (y - 374) / 1.652 of them at the depth where the ground is at y */
  const metre = y => (y - 374) / 1.652;
  let wide = true, s = 1, ox = 0, oy = 0, W = 0, H = 0, dpr = 1, x0 = 0, x1 = 2000;
  function fit() {
    const a = stage.getBoundingClientRect(), b = sky.getBoundingClientRect(); wide = !/plaza-tall/.test(sky.currentSrc || sky.src); if (!b.width) return;
    s = b.width / (wide ? 2000 : 1200); ox = b.left - a.left - (wide ? 0 : 400 * s); oy = b.top - a.top + (wide ? 700 : 1100) * s; W = a.width; H = a.height;
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (W * H))); const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } x0 = -ox / s; x1 = (W - ox) / s;
  }

  /* ---------- pictures, one after the other so the page itself comes first ---------- */
  const pics = {}, get = k => new Promise(ok => { const i = new Image(); i.onload = () => { pics[k] = i; ok(); }; i.onerror = ok; i.src = `img/street/${k}.webp`; });
  const mix = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]);

  /* ---------- who is on the street ---------- */
  const LANES = [{ y: 521.5, dir: 1, wait: .6 }, { y: 575, dir: -1, wait: 1.6 }], things = [];
  const busy = k => things.some(t => t.k === k), choose = (pre, dir) => mix(Object.keys(pics).filter(k => k.startsWith(pre) && !busy(k) && (!dir || ART[k][8] === dir)))[0];
  function car(lane, x) {
    const k = choose('c_', lane.dir); if (!k) return false; const a = ART[k], m = metre(lane.y); let v = rand(4.2, 6.2) * m;
    const ahead = things.filter(t => t.lane === lane).pop(); if (ahead) v = Math.min(v, ahead.v * 1.04);
    things.push({ k, a, lane, y: lane.y, m, dir: a[8], v, x: x ?? (a[8] > 0 ? x0 - (a[4] - a[6]) * m : x1 + a[6] * m), f: 0, hop: 0, hv: 0 }); return true;
  }
  let side = 0;
  function person(x) {
    const rows = wide ? [785, 812, 850] : [662, 694, 728], y = rows[side++ % 3], k = choose('p_'); if (!k) return false; const a = ART[k], m = metre(y), r = rand(.92, 1.08);
    things.push({ k, a, y, m, dir: a[8], v: 1.12 * m * r, r, x: x ?? (a[8] > 0 ? x0 - (a[4] - a[6]) * m : x1 + a[6] * m), f: Math.random(), hop: 0, hv: 0 }); return true;
  }
  let nextPerson = 0;
  function step(dt) {
    for (const l of LANES) if ((l.wait -= dt) < 0) l.wait = car(l) ? rand(1.6, wide ? 4.4 : 5) : .5;
    const want = wide ? 5 : 3, n = things.filter(t => !t.lane).length; if ((nextPerson -= dt) < 0) nextPerson = n < want && person() ? rand(1.2, 3.4) : .4;
    for (let i = things.length - 1; i >= 0; i--) {
      const t = things[i], a = t.a; t.x += t.dir * t.v * dt;
      if (t.lane) { t.f += dt * 14; if (t.eng) hum(t); else if (S.on) engine(t); }
      else { const was = t.f; t.f = (t.f + dt * t.r / a[9]) % 1; if (S.on && (t.f < was || (was < .5 && t.f >= .5))) play(`step${Math.floor(Math.random() * 4)}`, .07 * near(t.x) * (wide ? 1 : .8), pan(t.x), rand(.88, 1.1)); }
      if (t.hop > 0 || t.hv) { t.hv -= 9 * dt; t.hop += t.hv * dt; if (t.hop <= 0) t.hop = t.hv = 0; }
      if (t.dir > 0 ? t.x - a[6] * t.m > x1 + 40 : t.x + (a[4] - a[6]) * t.m < x0 - 40) { t.eng?.stop(); things.splice(i, 1); }
    }
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy); g.imageSmoothingQuality = 'high';
    for (const t of [...things].sort((p, q) => p.y - q.y)) { const a = t.a, f = Math.floor(t.lane ? t.f : t.f * a[2]) % a[2], jig = t.lane ? Math.sin(t.f * 1.7) * .006 : 0; g.drawImage(pics[t.k], f % a[3] * a[0], Math.floor(f / a[3]) * a[1], a[0], a[1], t.x - a[6] * t.m, t.y - (a[7] + t.hop + jig) * t.m, a[4] * t.m, a[5] * t.m); }
  }

  /* ---------- sound: browsers only allow it after a first tap, so it starts there unless it was switched off ---------- */
  const S = { ctx: null, out: null, buf: {}, on: false, want: true }; try { S.want = localStorage.getItem('apx.sound') !== 'off'; } catch { }
  const pan = x => Math.max(-.9, Math.min(.9, ((x - x0) / (x1 - x0) * 2 - 1) * .85)), near = x => { const d = Math.abs((x - x0) / (x1 - x0) * 2 - 1); return Math.max(0, 1.25 - d * .75); };
  function play(name, vol, side = 0, rate = 1) { const b = S.buf[name]; if (!S.on || !b) return; const n = S.ctx.createBufferSource(), v = S.ctx.createGain(); n.buffer = b; n.playbackRate.value = rate; v.gain.value = vol; n.connect(v); panned(v, side); n.start(); }
  function panned(node, side) { if (S.ctx.createStereoPanner) { const p = S.ctx.createStereoPanner(); p.pan.value = side; node.connect(p).connect(S.out); return p; } node.connect(S.out); return null; }
  /* a loop whose end melts into its start */
  function loop(name, vol) {
    const b = S.buf[name]; if (!b) return; const r = b.sampleRate, cut = Math.round(.06 * r), x = Math.round(1.2 * r), n = b.length - cut * 2 - x, o = S.ctx.createBuffer(b.numberOfChannels, n, r);
    for (let c = 0; c < b.numberOfChannels; c++) { const i = b.getChannelData(c), d = o.getChannelData(c); for (let k = 0; k < n; k++) { const q = k / x; d[k] = q < 1 ? i[cut + k] * Math.sqrt(q) + i[cut + n + k] * Math.sqrt(1 - q) : i[cut + k]; } }
    const node = S.ctx.createBufferSource(), v = S.ctx.createGain(); node.buffer = o; node.loop = true; v.gain.value = vol; node.connect(v).connect(S.out); node.start();
  }
  /* every vehicle hums as it goes by, louder in the middle and moving from ear to ear */
  function engine(t) {
    const c = S.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), v = c.createGain(), bike = !/swift|wagon/.test(t.k); o.type = 'sawtooth'; o.frequency.value = (bike ? 92 : 58) * rand(.92, 1.1); f.type = 'lowpass'; f.frequency.value = bike ? 420 : 240; v.gain.value = 0;
    o.connect(f).connect(v); const p = panned(v, pan(t.x)); o.start(); t.eng = { base: o.frequency.value, o, v, p, vol: bike ? .085 : .12, stop() { try { o.stop(); } catch { } v.disconnect(); p?.disconnect(); } };
  }
  function hum(t) { const e = t.eng, now = S.ctx.currentTime, d = ((t.x - x0) / (x1 - x0) * 2 - 1) * t.dir; e.v.gain.setTargetAtTime(e.vol * Math.max(0, 1.1 - Math.abs(d)) ** 1.5, now, .06); e.p?.pan.setTargetAtTime(pan(t.x), now, .06); e.o.frequency.setTargetAtTime(e.base * (1 - .07 * Math.max(-1, Math.min(1, d * 3))), now, .08); }
  let horn = 5;
  const show = () => { btn.setAttribute('aria-pressed', S.on); };
  async function start() {
    if (S.on) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; S.on = true; show();
    if (S.ctx) { S.ctx.resume(); S.out.gain.setTargetAtTime(1.5, S.ctx.currentTime, .25); return; }
    const c = S.ctx = new AC(); c.resume(); S.out = c.createGain(); S.out.gain.value = 0; S.out.connect(c.destination); S.out.gain.setTargetAtTime(1.5, c.currentTime, .7);
    const load = async n => { try { const d = await (await fetch(`sound/${n}.mp3`)).arrayBuffer(); S.buf[n] = await new Promise((ok, no) => c.decodeAudioData(d, ok, no)); } catch { } };
    await Promise.all([load('traffic').then(() => loop('traffic', .42)), load('birds').then(() => loop('birds', .1)), ...['horn0', 'horn1', 'horn2', 'step0', 'step1', 'step2', 'step3', 'laughf', 'laughm'].map(load)]);
  }
  function stop() { if (!S.on) return; S.on = false; show(); S.out.gain.setTargetAtTime(0, S.ctx.currentTime, .08); setTimeout(() => { if (!S.on) S.ctx.suspend(); }, 500); }
  btn.addEventListener('click', () => { S.want = !S.on; S.want ? start() : stop(); try { localStorage.setItem('apx.sound', S.want ? 'on' : 'off'); } catch { } });
  const first = e => { if (e.target.closest?.('#snd,.play')) return; for (const n of ['click', 'touchend', 'keydown']) removeEventListener(n, first, true); if (S.want) start(); };
  for (const n of ['click', 'touchend', 'keydown']) addEventListener(n, first, true);
  document.addEventListener('visibilitychange', () => { if (S.ctx) document.hidden || !S.on ? S.ctx.suspend() : S.ctx.resume(); });
  addEventListener('pagehide', () => S.ctx?.suspend()); addEventListener('pageshow', () => { if (S.on) S.ctx?.resume(); });

  /* tap a car and it honks, tap a person and they jump and laugh */
  stage.addEventListener('click', e => {
    if (e.target.closest('.id,#snd')) return; const r = stage.getBoundingClientRect(), x = (e.clientX - r.left - ox) / s, y = (e.clientY - r.top - oy) / s;
    const hit = [...things].sort((p, q) => q.y - p.y).find(t => { const h = t.lane ? 1.9 : 1.65, w = t.lane ? (/swift|wagon/.test(t.k) ? 2 : 1.1) : .42; return Math.abs(x - t.x) < Math.max(w * t.m, 22 / s) && y < t.y + 14 && y > t.y - h * t.m; });
    if (!hit) return; hit.hop = .001; hit.hv = hit.lane ? 1.1 : 2.5; if (!S.want) return;
    /* the very first tap also has to wait for the sounds to arrive */
    const ring = n => { const name = hit.lane ? `horn${Math.floor(Math.random() * 3)}` : WOMEN.includes(hit.k) ? 'laughf' : 'laughm'; if (S.buf[name]) play(name, hit.lane ? .4 : .5, pan(hit.x)); else if (n) setTimeout(ring, 120, n - 1); }; ring(12);
  });

  /* ---------- go ---------- */
  let raf = 0, last = 0;
  const frame = t => { raf = requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); last = t; step(dt); draw(); if (S.on && (horn -= dt) < 0) { horn = rand(9, 20); play(`horn${Math.floor(Math.random() * 3)}`, .07, rand(-.8, .8), rand(.92, 1.05)); } };
  const run = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  async function boot() {
    try { await sky.decode(); } catch { } fit(); new ResizeObserver(() => { fit(); if (calm) draw(); }).observe(stage); sky.addEventListener('load', fit);
    const people = mix(Object.keys(ART).filter(k => k[0] === 'p')), cars = [...mix(Object.keys(ART).filter(k => k[0] === 'c' && ART[k][8] > 0)), ...[]], back = mix(Object.keys(ART).filter(k => k[0] === 'c' && ART[k][8] < 0));
    await Promise.all([people[0], people[1], cars[0], back[0]].map(get)); const span = x1 - x0;
    person(x0 + span * .16); person(x0 + span * .8); car(LANES[0], x0 + span * .3); car(LANES[1], x0 + span * .72);
    if (calm) draw(); else { run(); document.addEventListener('visibilitychange', run); }
    for (const k of [people[2], cars[1], back[1], people[3], cars[2], back[2], people[4], cars[3], ...people.slice(5)]) if (k) await get(k);
  }
  boot();
})();
