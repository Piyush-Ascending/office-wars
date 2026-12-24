/* The one skeleton every character shares. Metres, y up, facing +z, so the character's own left is +x.
   Every bone rests with no rotation: its axes are the world's axes. */
export const BONES = [ /* name, parent, x, y, z in character space at rest */
  ['root', null, 0, 0, 0],
  ['hips', 'root', 0, .50, 0],
  ['spine', 'hips', 0, .62, 0],
  ['chest', 'spine', 0, .77, 0],
  ['neck', 'chest', 0, .95, 0],
  ['head', 'neck', 0, 1.00, 0],
  ['armL', 'chest', .175, .915, 0], ['foreL', 'armL', .295, .755, 0], ['handL', 'foreL', .405, .605, .012],
  ['armR', 'chest', -.175, .915, 0], ['foreR', 'armR', -.295, .755, 0], ['handR', 'foreR', -.405, .605, .012],
  ['thighL', 'hips', .095, .475, 0], ['shinL', 'thighL', .100, .275, .008], ['footL', 'shinL', .102, .075, -.012], ['toeL', 'footL', .104, .030, .085],
  ['thighR', 'hips', -.095, .475, 0], ['shinR', 'thighR', -.100, .275, .008], ['footR', 'shinR', -.102, .075, -.012], ['toeR', 'footR', -.104, .030, .085],
];
export const HEAD = { center: [0, 1.27, 0], radius: [.235, .26, .235], eyeY: 1.245, eyeX: .082, top: 1.58 };
/* Playground 2: the models above are packed as short, big-headed people; FORM turns them into adults while loading. Numbers in BONES and HEAD stay
   in the packed shape. leg, arm: how much longer; head: head size x y z; tall: whole body; slim: trunk width and depth; hand, foot: their size; sleeve: arm thickness */
export const FORM = { leg: 1.6, arm: 1.2, head: [.57, .61, .59], tall: 1.05, slim: [.95, .95], hand: .9, sleeve: .84, foot: .9 };
const HIP = .475, SOLE = .075;
/* how far everything from the hips up has moved */
export const DY = (HIP - SOLE) * (FORM.leg - 1);
export const mapY = y => y >= HIP ? y + DY : y > SOLE ? HIP + DY - (HIP - y) * FORM.leg : y;
/* metres above the floor for somebody of average height (h = 1): eyes, shoulders, top of the head */
export const EYE = (1 + DY + (HEAD.eyeY - 1) * FORM.head[1]) * FORM.tall, SHOULDER = (.915 + DY) * FORM.tall, TOP = (1 + DY + (HEAD.top - 1) * FORM.head[1]) * FORM.tall;
const B = Object.fromEntries(BONES.map(b => [b[0], b.slice(2)])), LIMB = [1, -1].map((s, i) => { const L = 'LR'[i], S = B['arm' + L], E = B['fore' + L], W = B['hand' + L], ray = (a, b) => { const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d); return { d: d.map(v => v / l), l }; }; return { S, E, W, a: ray(S, E), f: ray(E, W) }; });
const along = (o, p, from, r, far, thin) => {
  const a = p[0] - from[0], b = p[1] - from[1], c = p[2] - from[2], t = a * r.d[0] + b * r.d[1] + c * r.d[2], u = Math.min(far, Math.max(0, t)) * (FORM.arm - 1); o[0] += r.d[0] * u; o[1] += r.d[1] * u; o[2] += r.d[2] * u;
  if (thin) { const k = (FORM.sleeve - 1) * (thin > 1 ? 1 : Math.min(1, Math.max(0, t / far * 2))); o[0] += (a - r.d[0] * t) * k; o[1] += (b - r.d[1] * t) * k; o[2] += (c - r.d[2] * t) * k; }
};
/* where a longer arm puts a point that hangs on arm (0), forearm (1) or hand (2) of a side */
const limb = (o, p, side, part) => { const m = LIMB[side]; o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; if (part === 0) return along(o, p, m.S, m.a, m.a.l, 1); along(o, m.E, m.S, m.a, m.a.l); along(o, part === 2 ? m.W : p, m.E, m.f, m.f.l, part === 1 ? 2 : 0); if (part === 2) for (let k = 0; k < 3; k++) o[k] += (p[k] - m.W[k]) * (FORM.hand - 1); };
const PART = { arm: 0, fore: 1, hand: 2 }, partOf = n => { const m = /^(arm|fore|hand)([LR])$/.exec(n); return m ? [m[2] === 'L' ? 0 : 1, PART[m[1]]] : null; };
/* a bone's rest position in the grown-up shape. rigid: rides on the trunk whatever its height (hair, bags) */
export function restOf(name, x, y, z, rigid) { const l = partOf(name); if (l) { const o = [0, 0, 0]; limb(o, [x, y, z], ...l); o[1] += DY; return o; } if (/^toe/.test(name)) z = B.footL[2] + (z - B.footL[2]) * FORM.foot; return [x, rigid ? y + DY : mapY(y), z]; }
/* positions and normals of a packed model, reshaped in place. names: bones in skin order; loose: names of bones that keep their own shape */
export function reshape(P, N, J, W, names, loose) {
  const n = P.length / 3, parts = names.map(partOf), free = names.map(k => loose.has(k) || k === 'head' || k === 'neck'), feet = names.map(k => /^(foot|toe)/.test(k) ? k.endsWith('L') ? 1 : -1 : 0), p = [0, 0, 0], o = [0, 0, 0], d = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const a = i * 3, b = i * 4; p[0] = P[a]; p[1] = P[a + 1]; p[2] = P[a + 2]; let rigid = 0, arm = 0, side = 0, sum = 0; d[0] = d[1] = d[2] = 0;
    for (let k = 0; k < 4; k++) { const w = W[b + k]; if (!w) continue; sum += w; const j = J[b + k], q = parts[j]; if (q) { limb(o, p, q[0], q[1]); side = q[0]; for (let c = 0; c < 3; c++) d[c] += (o[c] - p[c]) * w; arm += w; } else if (free[j]) rigid += w; else if (feet[j]) { d[0] += (p[0] - B.footL[0] * feet[j]) * (FORM.foot - 1) * w; d[2] += (p[2] - B.footL[2]) * (FORM.foot - 1) * w; } }
    sum = sum || 1; arm /= sum; rigid /= sum; const own = Math.min(1, arm + rigid), body = 1 - own, sx = 1 + (FORM.slim[0] - 1) * body * trunk(p[1]), sz = 1 + (FORM.slim[1] - 1) * body * trunk(p[1]);
    const low = p[1] < HIP && p[1] > SOLE ? 1 + (1 / FORM.leg - 1) * body : 1; P[a] = p[0] * sx + d[0] / sum; P[a + 1] = p[1] + (mapY(p[1]) - p[1]) * body + DY * own + d[1] / sum; P[a + 2] = p[2] * sz + d[2] / sum;
    /* normals lean away from the direction that was stretched */
    let x = N[b], y = N[b + 1] * low, z = N[b + 2]; if (arm > 0) { const r = LIMB[side].a.d, u = (x * r[0] + y * r[1] + z * r[2]) * (1 / FORM.arm - 1) * arm; x += r[0] * u; y += r[1] * u; z += r[2] * u; } const l = 127 / (Math.hypot(x, y, z) || 1); N[b] = Math.round(x * l); N[b + 1] = Math.round(y * l); N[b + 2] = Math.round(z * l);
  }
}
/* the trunk is slimmed between the hips and just under the shoulders, fading out at both ends */
const step = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, trunk = y => step(.30, .5, y) * (1 - step(.80, .92, y));
/* the twelve on the sheet; h scales the whole character */
export const CAST = [
  { id: 'fresher', name: 'The Fresher', tag: 'New joiner', h: 1 }, { id: 'gamer', name: 'The Gamer', tag: 'Sleeps at work', h: 1 },
  { id: 'achiever', name: 'The Overachiever', tag: 'Too smart', h: 1 }, { id: 'fashionista', name: 'The Fashionista', tag: 'Always slaying', h: .97 },
  { id: 'corporate', name: 'The Corporate Girl', tag: 'Career focused', h: .98 }, { id: 'traditional', name: 'The Traditional', tag: 'Classic and classy', h: .97 },
  { id: 'uncle', name: 'The Cool Uncle', tag: 'Office legend', h: 1.03 }, { id: 'lazy', name: 'The Lazy Pro', tag: 'Works (almost)', h: 1 },
  { id: 'hr', name: 'The HR', tag: 'HR police', h: 1 }, { id: 'survivor', name: 'The 9-to-5 Survivor', tag: 'Running on coffee', h: 1.02 },
  { id: 'intern', name: 'The Intern', tag: 'Trying their best', h: .95 }, { id: 'bro', name: 'The Bro', tag: 'Chill dude', h: 1.04 },
];
