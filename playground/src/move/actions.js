/* What the upper body does: standing idles, looping actions and one-shots. Everything writes into one pose array; the animator eases every change. */
import { clamp, smooth, bump, wander, lerp } from './math.js';
import { ARMS, ARM, put } from './arms.js';
import { HIPS, HROT, SPINE, CHEST, HEAD, ARM0 } from './body.js';
const L = ARM0, R = ARM0 + ARM;
const arm = (a, k, i) => (ARMS[k] || ARMS.hang)(a.T, i ? R : L, i ? -1 : 1, a.shape, a.t);
const both = (a, k) => { arm(a, k, 0); arm(a, k, 1); };
const spine = (T, p, y = 0, r = 0) => { T[SPINE] += p * .55; T[SPINE + 1] += y * .5; T[SPINE + 2] += r * .5; T[CHEST] += p * .45; T[CHEST + 1] += y * .5; T[CHEST + 2] += r * .5; };
const head = (T, p, y = 0, r = 0) => { T[HEAD] += p; T[HEAD + 1] += y; T[HEAD + 2] += r; };
export { arm, both, spine, head };
/* moves one arm part of the way to another pose */
const save = new Float64Array(ARM);
const towards = (a, k, i, w) => { const T = a.T, o = i ? R : L; for (let j = 0; j < ARM; j++) save[j] = T[o + j]; arm(a, k, i); for (let j = 0; j < ARM; j++) T[o + j] = lerp(save[j], T[o + j], w); };

/* a: { T pose, t time, seated, shape, per persona, carry side of the prop, beat() } */
export const ACTIONS = {
  type(a) {
    const T = a.T, h = a.desk, t = a.t, burst = smooth(-.35, .1, Math.sin(t * .8) + .5 * Math.sin(t * 2.1));
    spine(T, a.seated ? .16 + a.per.slouch * .5 : .22); head(T, .07 + a.per.chin * .5, Math.sin(t * .37) * .08);
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, tap = Math.sin(t * (13 + i * 1.7) + i * 2) * Math.sin(t * 5.3 + i) * .009 * burst; put(T, i ? R : L, s, .085 + Math.sin(t * 2.3 + i * 2) * .018 * burst, h + .055 + tap, .315 + Math.sin(t * 1.9 + i) * .008, .9, -.25, -.55, -.12, -.12, 1, 0, -1, -.1, .95, 0, .02, 0, 1); }
    /* now and then a hand goes to the mouse */
    const m = bump(t % 11, 8, 8.4, 10.3, 10.8); if (m > 0) { T[R] = lerp(T[R], -.2 + Math.sin(t * 2.7) * .012, m); T[R + 2] = lerp(T[R + 2], .30, m); }
  },
  phone(a) { arm(a, 'phone', 0); arm(a, 'phone', 1); spine(a.T, .07); head(a.T, .30 - a.per.chin * .5, .03, Math.sin(a.t * .31) * .04); a.eyes = -.6; },
  drink(a) {
    const T = a.T, c = a.carry, u = a.at % 6.5, w = bump(u, .7, 1.45, 2.7, 3.5), sip = bump(u, 1.3, 1.6, 2.5, 2.8); arm(a, 'mug', c); towards(a, 'sip', c, w); head(T, -.10 * sip + .05 * bump(u, .6, 1.2, 1.3, 1.6), (c ? -1 : 1) * .06 * w); spine(T, -.05 * sip);
    a.tip = -.55 * sip; if (!a.seated && a.free(1 - c)) arm(a, ['fold', 'phone'].includes(a.per.idles[0][2 - c]) ? 'pocket' : a.per.idles[0][2 - c], 1 - c);
  },
  cross(a) { both(a, 'fold'); spine(a.T, -.03); },
  hips(a) { both(a, 'hip'); spine(a.T, -.05); },
  call(a) { const c = a.carry, T = a.T; arm(a, 'call', c); head(T, .03, wander(a.t * .8, 1) * .18, (c ? 1 : -1) * .09); const g = a.gesture(1 - c, .55); if (!g) arm(a, a.seated ? 'lap' : 'pocket', 1 - c); spine(T, 0, wander(a.t * .5, 2) * .07); },
  lean(a) { both(a, a.per.idles[0][1] === 'fold' ? 'fold' : 'pocket'); const T = a.T; T[HROT] -= .1; T[HIPS + 2] -= .05; T[HIPS + 1] -= .012; spine(T, -.03); head(T, .10); a.cross = 1; },
  sleep(a) {
    const T = a.T, br = Math.sin(a.t * 1.05), nod = Math.pow(Math.max(0, Math.sin(a.t * .29)), 24); a.face = 'sleep';
    if (a.recline) { arm(a, 'belly', 0); arm(a, 'belly', 1); head(T, .02 + br * .015, .16, -.10); return; }
    if (a.seated) { spine(T, .30 + br * .018); head(T, .42 - nod * .3 + br * .02, .07, -.12); return; }
    spine(T, .14 + br * .015, 0, Math.sin(a.t * .5) * .03); head(T, .42 - nod * .34 + br * .02, 0, .08);
  },
  talk(a) { const w = .9; a.gesture(0, w); a.gesture(1, w); spine(a.T, .02 + wander(a.t * 1.3, 4) * .03, wander(a.t * .9, 7) * .09); head(a.T, Math.sin(a.t * 3.1) * .035 + wander(a.t * 2.2, 3) * .04, wander(a.t * 1.1, 5) * .09, wander(a.t * .8, 6) * .05); },
  dance(a) {
    const T = a.T, b = a.t * 1.95 * a.per.tempo, w = b * Math.PI, s = Math.sin(w), d = Math.abs(Math.cos(w)), big = Math.sin(b * Math.PI / 8) > 0;
    T[HIPS] += s * .045; T[HIPS + 1] -= .015 + d * .028; T[HROT + 1] += s * .16; T[HROT + 2] += s * .10; spine(T, .03 + d * .05, -s * .24, -s * .17); head(T, d * .09 - .03, s * .1, s * .08); a.sway = 0; a.step = Math.floor(b / 2) % 2 ? .055 : -.055;
    for (let i = 0; i < 2; i++) { const q = i ? -1 : 1, up = big ? .1 : 0; put(T, i ? R : L, q, .235 + .03 * s * q, .77 + up + .055 * Math.sin(w + (big ? 0 : i * Math.PI)), .185 + .04 * Math.cos(w + i * Math.PI), .9, -.45, -.4, -.3, .75, .5, -.9, 0, -.2, .6, .006 * d); }
  },
  clap(a) { const T = a.T, c = Math.abs(Math.sin(a.t * 6.6)), g = .03 + .075 * c; for (let i = 0; i < 2; i++) put(T, i ? R : L, i ? -1 : 1, g, .87 + (i ? .012 : 0), .245, .95, -.45, -.1, -.2, .7, .65, -.95, 0, -.2, .9); T[HIPS + 1] -= .006 * (1 - c); spine(T, .02); head(T, -.03 + .02 * c); },
};

/* one-shots: [seconds, (a, u seconds since the start, s seconds in all)] */
const lift = (T, v) => { T[HIPS + 1] += v; };
export const SHOTS = {
  wave: [1.75, (a, u) => { const i = a.spare(), s = i ? -1 : 1, w = Math.sin(u * 13) * smooth(.15, .45, u) * (1 - smooth(1.35, 1.7, u)); put(a.T, i ? R : L, s, .375 + w * .05, 1.13 - Math.abs(w) * .012, .10, .6, -1, -.15, .10 + w * .55, 1, .06, 0, 0, 1, .95, .025, 0); spine(a.T, -.02, 0, -s * .05); head(a.T, -.02, 0, -s * .09); }],
  laugh: [2.1, (a, u, d) => { const w = bump(u, 0, .35, d - .55, d), h = Math.sin(u * 19) * w; const i = a.spare(); arm(a, 'belly', i); spine(a.T, -.13 * w + h * .022); head(a.T, -.19 * w + h * .025, Math.sin(u * 2.5) * .08 * w); lift(a.T, h * .005 - .008 * w); for (const o of [L, R]) a.T[o + 13] += .016 * w + h * .006; }],
  nod: [.95, (a, u) => { head(a.T, .20 * Math.sin(u * 13.2) * bump(u, 0, .12, .5, .95) + .05 * bump(u, 0, .2, .6, .95)); spine(a.T, .025 * bump(u, 0, .2, .5, .9)); }],
  shrug: [1.35, (a, u, d) => { const w = bump(u, 0, .28, d - .5, d - .1); for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; if (a.free(i)) { put(a.T, i ? R : L, s, .30, .775, .175, .5, -.8, -.4, .75, .12, .7, 0, 1, .12, .95, .03 * w, 0); } else a.T[(i ? R : L) + 13] += .03 * w; } head(a.T, -.03 * w, 0, .15 * w); spine(a.T, -.03 * w); lift(a.T, -.006 * w); }],
  facepalm: [2.1, (a, u, d) => { const i = a.spare(), s = i ? -1 : 1, w = bump(u, .1, .42, d - .55, d), sh = Math.sin(u * 7) * bump(u, .8, 1, 1.2, 1.5); put(a.T, i ? R : L, s, .038, 1.14, .243, .8, -.55, .15, -.4, .9, -.12, 0, -.05, -1, .95, .03, .03); head(a.T, .36 * w, sh * .06 + s * .06 * w); spine(a.T, .13 * w); }],
  cheer: [1.9, (a, u, d) => { const w = bump(u, .12, .4, d - .5, d), p = Math.sin(u * 11) * w; for (let i = 0; i < 2; i++) if (a.free(i)) put(a.T, i ? R : L, i ? -1 : 1, .355, 1.225 + p * .02, .05, 1, -.3, -.1, .1, 1, 0, -.4, 0, 1, .8, .045); spine(a.T, -.09 * w); head(a.T, -.14 * w); lift(a.T, -.045 * bump(u, 0, .12, .16, .3) + p * .012); a.hop = Math.max(0, Math.sin((u - .2) * 7.4)) * (u > .2 && u < 1.47 ? 1 : 0) * .055; }],
  namaste: [1.9, (a, u, d) => { both(a, 'pray'); const w = bump(u, .25, .65, d - .75, d - .15); spine(a.T, .14 * w); head(a.T, .22 * w); }],
  point: [1.6, (a, u) => { const i = a.spare(), s = i ? -1 : 1, k = .02 * Math.sin(u * 9) * bump(u, .25, .35, .6, .9); put(a.T, i ? R : L, s, .155, .955 + k, .372, .6, -.8, -.2, -.05, .05, 1, -.6, -.7, 0, .9, .01, .03); spine(a.T, .04, -s * .12); head(a.T, -.02); }],
  think: [2.8, (a, u, d) => { const i = a.spare(), w = bump(u, 0, .4, d - .5, d); arm(a, 'think', i); if (a.free(1 - i)) { arm(a, 'wrist', 1 - i); const o = 1 - i ? R : L; a.T[o] = -(a.T[o]) * .1; a.T[o + 1] = .755; } head(a.T, -.08 * w, (i ? 1 : -1) * .14 * w, (i ? -1 : 1) * .08 * w); a.eyes = .5 * w; a.eyesX = (i ? 1 : -1) * .5 * w; }],
};
export const isAction = k => !!ACTIONS[k];
