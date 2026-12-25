/* What everybody feels, and why. A mood comes from what somebody is doing, from what you do near them, and from what is said; faces, skin and the signs above heads follow it. */
import { createMarks } from './fx/marks.js';
/* the sign that belongs to a mood; "steam" comes with furious */
const SIGN = { excited: 'spark', angry: 'anger', furious: 'anger', annoyed: 'anger', shock: 'bang', thinking: 'ask', sad: 'drop', sleepy: 'zz', blush: 'heart', laugh: 'laugh', cool: 'star', hurt: 'spark', dazed: 'star' };
/* small thoughts while they mind their own business: [mood, seconds, sign] */
const IDLE = {
  gamer: [['excited', 2.2, 'spark'], ['angry', 2, 'anger'], ['laugh', 1.8, 'laugh'], ['thinking', 2.2, null]], achiever: [['thinking', 2.4, 'ask'], ['excited', 2, 'bulb'], ['smug', 2.5, 'star']], hr: [['annoyed', 2.4, null], ['thinking', 2.6, 'ask'], ['smug', 2.5, null]],
  fashionista: [['cool', 3, 'star'], ['smug', 2.5, null], ['blush', 2.4, 'heart']], corporate: [['thinking', 2.4, 'ask'], ['sad', 2.4, 'drop'], ['smile', 2.4, null]], traditional: [['smile', 3, 'note'], ['blush', 2.2, null], ['thinking', 2.4, 'bulb']],
  uncle: [['laugh', 2.2, 'laugh'], ['smile', 3.2, 'note'], ['cool', 2.6, 'star']], survivor: [['sleepy', 3.6, 'zz'], ['sad', 2.6, 'drop'], ['sleepy', 3, 'zz']], intern: [['blush', 2.4, 'heart'], ['shock', 1.6, 'bang'], ['excited', 2.2, 'spark']],
  bro: [['cool', 3, 'star'], ['smile', 2.8, 'note'], ['laugh', 2, 'laugh']], fresher: [['thinking', 2.4, 'ask'], ['excited', 2.2, 'spark'], ['shock', 1.4, 'bang']], lazy: [],
};
const BASE = { sleep: 'sleepy', drink: 'smile' }, REST = { fresher: 'smile', traditional: 'smile', bro: 'smug', survivor: 'sleepy' };
/* nobody takes the first shove the same way */
const FIRST = { fresher: ['sad', 'drop'], intern: ['sad', 'drop'], uncle: ['laugh', 'laugh'], bro: ['smug', null], traditional: ['shock', 'bang'] };
/* what the others make of your gestures and faces: [mood, sign, what they do] */
const ANSWER = {
  wave: ['smile', null, 'wave'], laugh: ['laugh', 'laugh'], nod: ['smile', null, 'nod'], shrug: ['thinking', 'ask'], facepalm: ['laugh', 'laugh'], cheer: ['excited', 'spark', 'cheer'], namaste: ['smile', 'heart', 'namaste'], point: ['shock', 'bang'], think: ['thinking', 'ask'], dance: ['excited', 'note'], clap: ['blush', 'heart'],
  smile: ['smile', null, 'nod'], excited: ['excited', 'spark'], angry: ['shock', 'bang'], furious: ['shock', 'drop'], blush: ['blush', 'heart'], shock: ['shock', 'ask'], sad: ['sad', 'drop'], sleepy: ['sleepy', 'zz'], cool: ['smug', 'star'], thinking: ['thinking', 'bulb'], smug: ['annoyed', null],
};
const MINE = { wave: 'smile', laugh: 'laugh', nod: 'smile', shrug: 'thinking', facepalm: 'annoyed', cheer: 'excited', namaste: 'smile', point: 'smug', think: 'thinking', dance: ['excited', 'note'], clap: ['smile', 'spark'] };
export const EXPRESSIONS = ['smile', 'laugh', 'excited', 'blush', 'cool', 'smug', 'thinking', 'shock', 'sad', 'sleepy', 'angry', 'furious'];
const rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createMoods(scene) {
  const marks = createMarks(scene), all = new Map(); let t = 0, idleAt = 2.5, rush = 0, still = 0, passed = 0;
  /* one record for each person. now: what just happened; line: what is being said; heat: how often you shoved them */
  const of = (char, npc = null) => { let o = all.get(char); if (!o) { const s = npc?.spot; all.set(char, o = { char, npc, base: BASE[s?.action] || REST[s?.id] || 'flat', now: null, line: null, queue: [], heat: 0, bump: 0, hush: 0, stare: 0, m: marks.add(char), shake: 0 }); } return o; };
  const drop = char => { const o = all.get(char); if (o) { marks.remove(o.m); all.delete(char); } };
  function feel(o, mood, secs = 2, sign) { o.now = { mood, until: t + secs }; o.m.steam = mood === 'furious' ? secs : Math.min(o.m.steam, 0); marks.show(o.m, sign === undefined ? SIGN[mood] : sign, secs); }
  const later = (o, wait, f) => { o.queue.push({ at: t + wait, f }); }, busy = o => o.line || o.now && t < o.now.until;
  /* ---- things that happen ---- */
  function wakeUp(o) { o.queue.length = 0; o.npc.wake(6.5); o.npc.attend(5.5); feel(o, 'shock', 1.1); later(o, 1.1, () => feel(o, o.heat > 1 ? 'furious' : 'angry', 2.6)); later(o, 3.8, () => feel(o, 'annoyed', 1.6, null)); }
  function shove(o, dx, dz, hard) {
    const n = o.npc; if (o.line || t < o.bump) return; o.bump = t + 1.05; o.heat += hard ? 1.5 : 1; o.hush = t + 6; o.stare = 0; n.nudge(dx * (hard ? .20 : .10), dz * (hard ? .20 : .10)); if (n.asleep) return wakeUp(o);
    n.attend(3.4, true); o.queue.length = 0; const h = o.heat;
    if (h < 2) { const [m, s] = hard ? ['shock', 'bang'] : FIRST[n.spot.id] || ['shock', 'bang']; feel(o, m, 1.5, s); if (m === 'shock') later(o, 1.4, () => feel(o, 'annoyed', 1.4, null)); }
    else if (h < 3) feel(o, 'annoyed', 2.6); else if (h < 4.5) { feel(o, 'angry', 3.2); n.play('point'); } else { feel(o, 'furious', 5); n.attend(5, true); if (h < 6) n.play('facepalm'); }
  }
  const near = (p, npcs, r, f) => { for (const n of npcs) { if (!n.char.object.visible || Math.abs(n.motion.y - p.y) > 1.6) continue; const dx = n.motion.x - p.x, dz = n.motion.z - p.z, d = Math.hypot(dx, dz); if (d < r) f(of(n.char, n), n, d, dx, dz); } };
  return {
    marks, of, drop, feel: (char, ...a) => feel(of(char), ...a),
    /* a line of talk: the speaker's face and sign; null ends it */
    line(char, mood, act) { const o = of(char); if (mood === null) { if (o.line) { o.now = { mood: o.line, until: t + 1.3 }; o.line = null; } return; } o.line = mood; o.queue.length = 0; o.m.steam = mood === 'furious' ? 4 : 0; const s = act === 'think' ? 'ask' : SIGN[mood]; marks.show(o.m, s, s ? 2.6 : 0); },
    /* you make a gesture or a face: yours at once, the others answer one after the other */
    mine(char, name, p, npcs, isFace) {
      const o = of(char), m = isFace ? name : MINE[name]; if (m) { const [k, s] = Array.isArray(m) ? m : [m]; feel(o, k, isFace ? 4 : name === 'dance' ? 7 : 2.4, s); }
      const a = ANSWER[name]; if (!a) return; near(p, npcs, 4.6, (q, n, d, dx, dz) => { if (busy(q) && q.heat > 2) return; const loud = !isFace && /cheer|dance|clap|laugh|wave/.test(name) && d < 2.6; if (n.asleep) { if (loud) later(q, .25, () => wakeUp(q)); return; } if (Math.abs(wrap(Math.atan2(-dx, -dz) - n.motion.yaw)) > 2 && d > 2 && !loud) return;
        later(q, .25 + d * .12 + rnd(0, .35), () => { n.attend(2.8, n.spot.action !== 'type'); feel(q, a[0], rnd(1.9, 2.8), a[1] ?? null); q.hush = t + 4; if (a[2] && n.spot.action !== 'type' && Math.random() < .75) n.play(a[2]); }); });
    },
    honk(v, npcs) { near(v, npcs, 13, (o, n, d) => { if (o.line) return; if (n.asleep) return later(o, .1, () => wakeUp(o)); if (d > 9 && Math.random() < .4) return; o.heat += 1; later(o, rnd(.02, .2), () => { n.attend(3.2, true); feel(o, 'shock', 1); }); later(o, 1.15, () => feel(o, o.heat > 3.5 ? 'furious' : 'angry', 2.4)); }); },
    /* p: you. want: how hard the stick is pushed. ride: the vehicle you sit in */
    update(dt, p, npcs, { want = 0, ride = null, menu = false } = {}) {
      t += dt; rush = Math.max(p.speed || 0, rush - dt * 9); still = (p.speed || 0) < .15 && want < .2 ? still + dt : 0; const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), speed = ride ? Math.hypot(ride.vx || 0, ride.vz || 0) : 0;
      if (!menu) near(p, npcs, ride ? 6 : 2.4, (o, n, d, dx, dz) => {
        if (o.line) return;
        if (ride) { if (speed > 4 && d < 2.6 + speed * .16 && t > o.hush) { o.hush = t + 5; if (n.asleep) return; n.attend(2.6, true); if (d < 2.6) o.heat += 1; feel(o, 'shock', 1.3); if (d < 2.6 && !n.motion.seat) n.nudge(dx / d * .25, dz / d * .25); later(o, 1.3, () => feel(o, o.heat > 3 ? 'furious' : d < 2.6 ? 'angry' : 'annoyed', 2.2)); } return; }
        const ahead = (dx * fx + dz * fz) / (d || 1); if (d < (n.motion.seat ? .62 : .52) && want > .3 && ahead > .45 && !p.air) return shove(o, dx / (d || 1), dz / (d || 1), rush > 3.4);
        if (n.asleep) { if (rush > 3.6 && d < 1.3 && t > o.hush) { o.hush = t + 6; wakeUp(o); } return; }
        if (rush > 3.6 && d < 1.35 && t > o.hush) { o.hush = t + 7; n.attend(1.8); return feel(o, 'shock', 1.4, Math.random() < .5 ? 'bang' : 'drop'); }
        /* standing and staring */
        if (still > .5 && d < 1.9 && ahead > .6) { o.stare += dt; if (o.stare > 4 && !o.asked) { o.asked = true; n.attend(4.5, n.spot.action !== 'type'); feel(o, 'thinking', 3); } else if (o.stare > 9) { o.stare = -6; o.asked = false; n.attend(3, n.spot.action !== 'type'); if (o.heat > 1 || /hr|gamer|corporate/.test(n.spot.id)) { o.heat += .5; feel(o, 'annoyed', 2.8); } else feel(o, 'blush', 3.2); } } else if (o.stare > 0) { o.stare = 0; o.asked = false; }
      });
      /* now and then somebody close by has a thought of their own */
      if (t > idleAt && !menu) { idleAt = t + rnd(1.4, 3.2); let up = 0; const can = []; for (const n of npcs) { const o = of(n.char, n); if (busy(o)) up++; else if (n.char.object.visible && IDLE[n.spot.id]?.length && t > o.hush + 3 && !n.talking && Math.hypot(n.motion.x - p.x, n.motion.z - p.z) < 14) can.push(o); } if (up < 3 && can.length) { const o = can[Math.random() * can.length | 0], [m, s, k] = IDLE[o.npc.spot.id][Math.random() * IDLE[o.npc.spot.id].length | 0]; feel(o, m, s, k); o.hush = t + rnd(4, 9); } }
      for (const o of all.values()) {
        for (let i = 0; i < o.queue.length; i++) if (o.queue[i].at <= t) { const f = o.queue[i].f; o.queue.splice(i--, 1); if (!o.line) f(); }
        o.heat = Math.max(0, o.heat - dt / (o.heat > 3 ? 9 : 14)); const nap = o.npc?.asleep; if (o.now && t >= o.now.until) o.now = null; if (nap && !o.now && !o.line) marks.show(o.m, 'zz', .5);
        const mood = o.line || (o.now ? o.now.mood : o.npc ? o.base === 'sleepy' && o.npc.spot.action === 'sleep' && !nap ? 'annoyed' : o.base : menu ? 'smile' : 'flat'); o.char.face.mood = mood;
        /* the kettle: a fast small shake of the head while the steam blows */
        o.shake += ((o.m.steam > 0 ? 1 : 0) - o.shake) * (1 - Math.exp(-dt * 9)); if (o.shake > .03 && o.m.seen && !ride) { const h = o.char.bones.head, k = o.shake, a = Math.sin(t * 47) * .055 * k, b = Math.sin(t * 61 + 1) * .035 * k; h.rotateY(a); h.rotateZ(b); }
      }
      marks.tick(dt);
    },
  };
}
