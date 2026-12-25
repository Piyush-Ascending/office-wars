/* Recorded sound for the playgrounds: spoken lines, effects, and the sounds that follow from what people do.
   Clips come in packs (tools/audio/pack.mjs): short mp3 files laid end to end, and a list saying where each begins, how long it lasts, and its gain or mouth track.
   It uses the audio context that ui/sound.js wakes on the first touch, and stays silent until then. */
const FPS = 25, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function createAudio({ packs, loudness, spare }) {
  let ctx = null, main, room, talkers = 0, line = null; const kept = new Map(), last = {}, beds = {}, list = {};
  for (const p of packs) for (const id in p.list) list[id] = [...p.list[id].slice(0, 2), p.list[id][2], p.list[id][3], p.bytes];
  const awake = () => {
    const c = window.Snd?.ctx; if (!c || c.state !== 'running') return false;
    if (ctx !== c) { ctx = c; kept.clear(); main = ctx.createGain(); room = ctx.createGain(); room.connect(main); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; main.connect(lim).connect(ctx.destination); early(); }
    main.gain.value = loudness(); return loudness() > .01;
  };
  /* effects are unpacked one after another as soon as sound is on, so that the first step or clap is not late */
  const early = async () => { for (const id in list) if (/^sfx\/(?!loop\/|engine-)/.test(id)) await buffer(id, true).catch(() => { }); };
  /* decoded clips: effects are kept, spoken lines are dropped again because all of them together would fill a phone's memory */
  const buffer = (id, keep) => { let b = kept.get(id); if (!b) { const [from, size, , , bytes] = list[id]; b = ctx.decodeAudioData(bytes.slice(from, from + size).buffer); if (/^sfx\/(loop\/|.*(loop|engine-(idle|run)))/.test(id)) b = b.then(seamless); kept.set(id, b); b.catch(() => { }).then(() => keep || setTimeout(() => kept.delete(id), 2e4)); } return b; };
  /* mp3 leaves a gap at both ends: cut inside it and fade the end into the start */
  function seamless(b) {
    const d = b.getChannelData(0), sr = b.sampleRate, cut = Math.round(.06 * sr), x = Math.round(Math.min(.4, b.duration / 5) * sr), m = d.length - 2 * cut - x, out = ctx.createBuffer(1, m, sr), o = out.getChannelData(0);
    for (let i = 0; i < m; i++) { const q = Math.PI / 2 * i / x; o[i] = i < x ? d[cut + i] * Math.sin(q) + d[cut + m + i] * Math.cos(q) : d[cut + i]; } return out;
  }
  const variants = {}; for (const id in list) { const m = /^sfx\/(.+)\.(\d+)$/.exec(id); if (m) (variants[m[1]] ||= []).push(id); }

  /* ---------- effects ---------- */
  /* where: loudness and side as heard by the camera */
  const ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0 }, place = (at, reach = 2.2) => { const dx = at.x - ear.x, dy = (at.y ?? ear.y) - ear.y, dz = at.z - ear.z, d = Math.hypot(dx, dy, dz); return { d, vol: d > 26 ? 0 : reach / Math.max(reach, d) * clamp((26 - d) / 8, 0, 1), pan: clamp((dx * ear.rx + dz * ear.rz) / Math.max(1.5, d), -1, 1) * .75 }; };
  function sfx(name, { volume: vol = 1, gain = vol, rate = 1, at = null, loop = false, delay = 0 } = {}) {
    const ids = variants[name]; if (!ids) { spare?.(name); return null; } if (!awake()) return null;
    const p = at ? place(at) : { vol: 1, pan: 0 }; if (!p.vol && !loop) return null;
    /* never the same take twice in a row */
    let n = Math.floor(Math.random() * ids.length); if (ids.length > 1 && n === last[name]) n = (n + 1) % ids.length; last[name] = n;
    const g = ctx.createGain(), pan = ctx.createStereoPanner?.(); let src = null, over = false; const own = list[ids[n]][3] || 1; g.gain.value = own * gain * p.vol; if (pan) { pan.pan.value = p.pan; g.connect(pan).connect(room); } else g.connect(room);
    const h = { take: n, /* which of the recordings under this name */
      set({ volume: w, gain: v = w, rate: r, at: a }, t = .1) { if (v !== undefined) gain = v; const q = a ? place(a) : p; g.gain.setTargetAtTime(own * gain * q.vol, ctx.currentTime, t); pan?.pan.setTargetAtTime(q.pan, ctx.currentTime, t); if (r) { rate = r; src?.playbackRate.setTargetAtTime(r, ctx.currentTime, t); } },
      stop(t = .08) { if (over) return; over = true; g.gain.setTargetAtTime(0, ctx.currentTime, t / 3); try { src?.stop(ctx.currentTime + t * 2); } catch { } }, get done() { return over; },
    };
    const asked = performance.now();
    buffer(ids[n], true).then(b => { if (over || (!loop && performance.now() - asked > 250)) return; src = ctx.createBufferSource(); src.buffer = b; src.loop = loop; src.playbackRate.value = rate * (loop ? 1 : .95 + Math.random() * .1); src.connect(g); src.onended = () => { over = true; g.disconnect(); }; src.start(ctx.currentTime + delay); }).catch(() => { over = true; });
    return h;
  }

  /* ---------- spoken lines ---------- */
  const lineId = (who, key) => `say/${who}/${key}`;
  function say(who, key) {
    line?.stop(); const id = lineId(who, key), info = list[id]; if (!info || !awake()) return null;
    const g = ctx.createGain(), track = info[3] ? Uint8Array.from(atob(info[3]), c => c.charCodeAt(0)) : null, shape = { open: 0, wide: 0, round: 0 }; g.connect(main); let src = null, began = 0, over = false;
    const end = () => { if (over) return; over = true; if (--talkers === 0) room.gain.setTargetAtTime(1, ctx.currentTime, .4); setTimeout(() => g.disconnect(), 200); };
    talkers++; room.gain.setTargetAtTime(.45, ctx.currentTime, .12);
    /* what is heard now: speakers are a little behind the clock, much more over Bluetooth */
    const read = k => { if (!src || over || !track) return 0; const t = (ctx.currentTime - began - (ctx.outputLatency || 0)) * FPS, i = Math.floor(t), f = t - i, v = j => j < 0 ? 0 : (track[j * 4 + k] || 0) / 255; return t < 0 ? 0 : v(i) * (1 - f) + v(i + 1) * f; };
    buffer(id, false).then(b => { if (over) return; src = ctx.createBufferSource(); src.buffer = b; src.connect(g); src.onended = end; began = ctx.currentTime + .02; src.start(began); }).catch(end);
    return line = {
      seconds: info[2], get done() { return over; }, level: () => read(0), mouth() { shape.open = read(1); shape.wide = read(2); shape.round = read(3); return shape; },
      stop() { if (over) return; g.gain.setTargetAtTime(0, ctx.currentTime, .02); try { src?.stop(ctx.currentTime + .1); } catch { } end(); },
    };
  }
  /* decode a talk's opening lines early, so the first word is not late */
  const ready = (who, key) => { const id = lineId(who, key); if (list[id] && awake()) buffer(id, false).catch(() => { }); };

  /* ---------- what follows from the picture: steps, chairs, typing, the room ---------- */
  const people = new Map(), SHOT = { clap: 'clap', facepalm: 'slap', laugh: 'laugh' };
  const bed = (name, want) => { const h = beds[name]; if (want > .01) { if (!h || h.done) beds[name] = sfx('loop/' + name, { gain: want, loop: true }); else if (Math.abs(h.want - want) > .01) h.set({ gain: want }, .8); if (beds[name]) beds[name].want = want; } else if (h) { h.stop(1.2); beds[name] = null; } };
  const walk = (who, m, dt, mine) => {
    let p = people.get(who); if (!p) people.set(who, p = { x: m.x, z: m.z, gone: 0, seat: !!m.seat, air: !!m.air, wait: Math.random() * 3 });
    const d = Math.hypot(m.x - p.x, m.z - p.z), at = mine ? null : m, loud = mine ? .5 : .32; p.x = m.x; p.z = m.z; if (d > 1.5) { p.seat = !!m.seat; p.air = !!m.air; return; }
    if (!!m.seat !== p.seat) { p.seat = !!m.seat; sfx(p.seat ? 'sit' : 'stand', { gain: loud, at }); if (p.seat && m.seat.kind === 'chair') sfx('chair', { gain: loud * .5, at, delay: .15 }); }
    if (!!m.air !== p.air) { p.air = !!m.air; sfx(p.air ? 'jump' : 'land', { gain: loud * .8, at }); p.gone = 0; }
    if (!p.seat && !p.air && d > 0) { p.gone += d; const run = (m.speed || 0) > 2.6, stride = run ? 1.15 : .68; if (p.gone > stride) { p.gone %= stride; sfx(p.inside ? 'step/carpet' : 'step/tile', { gain: loud * (run ? 1 : .6), rate: run ? 1.08 : 1, at }); } }
    if (mine) return; p.wait -= dt; if (p.wait > 0) return;
    if (m.action === 'type') { sfx('typing', { gain: .3, at }); p.wait = .5 + Math.random() * 2.2; } else if (m.action === 'sleep') { sfx('snore', { gain: .3, at }); p.wait = 5 + Math.random() * 5; }
    else if (m.action === 'drink') { sfx('sip', { gain: .35, at }); p.wait = 7 + Math.random() * 9; } else p.wait = 4;
  };
  /* once a frame. me, others: { id, motion }; driving: true in a vehicle; inside(x, z): in the room? */
  function scene(dt, { camera, me, others, inside, driving, time }) {
    if (!awake()) return;
    const e = camera.matrixWorld.elements; ear.x = e[12]; ear.y = e[13]; ear.z = e[14]; ear.rx = e[0]; ear.rz = e[2];
    const inn = inside(ear.x, ear.z), night = time === 'night', q = driving ? .4 : 1;
    bed('office', inn ? .28 * q : 0); bed('birds', night ? 0 : (inn ? .03 : .22) * q); bed('traffic', (inn ? .04 : .16) * q);
    if (!driving) { walk('me', me.motion, dt, true); people.get('me').inside = inside(me.motion.x, me.motion.z); } else people.delete('me');
    for (const o of others) { const p = people.get(o.id); if (p) p.inside = inn; walk(o.id, o.motion, dt, false); }
  }
  /* the game is paused: the room falls silent until scene() is called again */
  const quiet = () => { for (const k in beds) bed(k, 0); line?.stop(); };
  /* a one-off gesture by anybody; at: null for the player */
  const gesture = (name, at = null, sex = 'm') => { const s = SHOT[name]; if (s) sfx(variants[s] ? s : `${s}/${sex}`, { gain: .5, at, delay: name === 'facepalm' ? .35 : .15 }); };
  return { say, sfx, scene, quiet, gesture, ready, has: (who, key) => !!list[lineId(who, key)], names: Object.keys(variants) };
}
