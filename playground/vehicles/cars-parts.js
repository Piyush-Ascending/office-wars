/* What all cars share: wheels, seats and dashboard, mirrors, wipers, handles. */
import { TAU, lerp, pod } from './kit.js';

/* one spoke along +y, out along +x: stations [radius, sideways, halfWidth, face, depth]; bright face, dark flanks */
function spoke(p, st, face, side) {
  const strip = (A, B, m) => { const P = [], N = [], I = []; for (let i = 0; i < st.length; i++) P.push(...A[i], ...B[i]); for (let i = 0; i < st.length - 1; i++) { const a = P.slice(i * 6, i * 6 + 3), b = P.slice(i * 6 + 3, i * 6 + 6), c = P.slice(i * 6 + 6, i * 6 + 9), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], l = Math.hypot(...n) || 1; for (const j of i ? [1] : [0, 1]) N.push(...n.map(v => v / l), ...n.map(v => v / l)); const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } p.add(P, N, I, m); };
  const at = (k, out, down) => st.map(([r, t, w, x, d]) => [x - down * d, r, t + k * (w + out)]), b = .0035, L = at(-1, 0, .12), l = at(-1, -b, 0), R = at(1, 0, .12), r = at(1, -b, 0), L2 = at(-1, b, 1), R2 = at(1, b, 1);
  if (p.q > 1) return strip(at(-1, 0, 0), at(1, 0, 0), face); strip(l, r, face); strip(L2, L, side); strip(R, R2, side); if (!p.q) { strip(L, l, face); strip(r, R, face); }
}
/* r tyre radius, w its width, rim radius; look: spokes n, stations for one spoke (mirrored too if twin) */
/* a box with softened edges for 44 triangles */
const box = (p, w, h, d, m, t, r = 0) => {
  if (p.q || !r || Math.min(w, h, d) < .03) return p.box(w, h, d, m, t); const H = [w / 2, h / 2, d / 2], P = [], N = [], I = [], id = (a, s) => a * 8 + s; r = Math.min(r * .8, ...H.map(v => v * .8));
  for (let a = 0; a < 3; a++) for (let s = 0; s < 8; s++) for (let k = 0; k < 3; k++) { const e = s >> k & 1 ? 1 : -1; P.push(e * (H[k] - (k === a ? 0 : r))); N.push(e * (k === a ? .94 : .24)); }
  const tri = (a, b, c) => { const v = i => P.slice(i * 3, i * 3 + 3), A = v(a), u = v(b).map((x, k) => x - A[k]), w = v(c).map((x, k) => x - A[k]), o = A.map((x, k) => x + v(b)[k] + v(c)[k]); (u[1] * w[2] - u[2] * w[1]) * o[0] + (u[2] * w[0] - u[0] * w[2]) * o[1] + (u[0] * w[1] - u[1] * w[0]) * o[2] > 0 ? I.push(a, b, c) : I.push(a, c, b); }, quad = (a, b, c, d) => { tri(a, b, c); tri(b, d, c); };
  for (let a = 0; a < 3; a++) { const u = 1 << (a + 1) % 3, v = 1 << (a + 2) % 3, z = 1 << a; for (const s of [0, z]) quad(id(a, s), id(a, s + u), id(a, s + v), id(a, s + u + v)); const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [0, u, v, u + v]) quad(id(b, s), id(b, s + z), id(c, s), id(c, s + z)); } for (let s = 0; s < 8; s++) tri(id(0, s), id(1, s), id(2, s));
  return p.at(t || [0, 0, 0], () => p.add(P, N, I, m));
};
const low = (p, fn) => { const q = p.q; p.q = Math.max(1, q); fn(p); p.q = q; return p; };
export function wheel(p, { r, w, rim, n, twin, spokes, face = 'alloy', side = 'dark', nuts = 5, hub = .03, groove = 2 }) {
  const h = w / 2, q = p.q, m = lerp(rim, r, .5), far = q > 1, G = [], half = h * .72;
  if (!q) for (let i = 0; i < groove; i++) { const x = lerp(-half, half, (i + .5) / groove), g = .0045; G.push([r - .001, x - g], [r - .001, x - g], [r - .009, x - g * .7], [r - .009, x + g * .7], [r - .001, x + g], [r - .001, x + g]); }
  p.lathe(far ? [[rim, -h + .02], [r - .01, -h], [r, 0], [r - .01, h], [rim, h - .02]] : [[rim, -h + .018], [m, -h], [r - .006, -half - .004], ...G, [r - .003, half], ...(q ? [] : [[r - .022, h - .006]]), [m, h], [rim, h - .012]], 'rubber', [0, 0, 0], { axis: 'x', seg: far ? 27 : q ? 26 : 31 });
  if (far) { p.lathe([[rim, h - .02], [0, h - .05]], 'dark', [0, 0, 0], { axis: 'x', seg: 27 }); }
  else {
    /* rim lip, barrel seen from outside, disc, dark back */
    p.lathe([[rim + .004, h - .014], [rim + .002, h - .004], [rim - .008, h - .004], [rim - .012, h - .012]].slice(q), face, [0, 0, 0], { axis: 'x', seg: q ? 25 : 30 });
    p.lathe([[rim - .012, h - .012], [rim - .02, h - .05], [0, -h + .03]], side, [0, 0, 0], { axis: 'x', seg: 18 });
    if (!q) p.lathe([[rim * .74, h - .085], [rim * .74, h - .078], [rim * .74, h - .078], [rim * .42, h - .078], [rim * .42, h - .078], [rim * .38, h - .062]], 'disc', [0, 0, 0], { axis: 'x', seg: 20 });
    if (!q) p.at([h - .074, 0, 0], () => p.plate([[-.055, rim * .5], [.055, rim * .5], [.07, rim * .8], [-.07, rim * .8]], .03, 'gun', [0, 0, 0, 0, Math.PI / 2, 0], { bevel: 0 }));
  }
  for (let i = 0; i < n; i++) p.at([0, 0, 0, i / n * TAU, 0, 0], () => { const S = spokes.map(([a, t, b, x, d]) => [a * rim, far ? 0 : t * rim, b * rim * (far ? 2.6 : 1), h - x, d]); spoke(p, S, face, side); if (twin && !far) spoke(p, S.map(s => [s[0], -s[1], s[2], s[3], s[4]]), face, side); });
  if (!far) { const x = h - spokes[0][3]; p.lathe([[hub * 1.75, x - .02], [hub * 1.65, x + .001], [hub * (q ? 0 : 1.05), x + .001]], face, [0, 0, 0], { axis: 'x', seg: 16 }); if (!q) p.lathe([[hub, x], [hub, x + .006], [0, x + .01]], 'gun', [0, 0, 0], { axis: 'x', seg: 14 }); for (let i = 0; i < nuts && !q; i++) { const a = (i + .5) / nuts * TAU; p.box(.012, .011, .011, 'steel', [x, Math.cos(a) * hub * 1.38, Math.sin(a) * hub * 1.38, a, 0, 0]); } }
  return p;
}

export function steering(p, { r }, c = {}) {
  if (p.q > 1) return p; const n = p.q ? 10 : 24, R = [], k = c.flat ? .82 : 1; for (let i = 0; i < n; i++) { const a = i / n * TAU, y = Math.sin(a) * r; R.push([Math.cos(a) * r, y < -r * k ? -r * k : y, 0]); }
  p.tube(R, .0145, 'leather', { sides: 6, closed: true, sharp: true }); box(p, .13, .1, .045, 'dash', [0, -.004, .012], .018);
  for (const s of [1, -1]) { box(p, r - .06, .034, .018, 'satin', [s * (r + .055) / 2, 0, .006], .007); box(p, .045, .02, .006, 'silver', [s * .092, .002, -.006]); } box(p, .05, r - .055, .016, 'silver', [0, -(r * k + .04) / 2, .008]); p.cyl(.03, .12, 'plastic', [0, 0, .08], { axis: 'z', seg: 10 }); return p;
}

/* seats, dashboard and floor. c.in: { floor, front (z of the firewall), dash: height of its top, w: half width there, rear: z of the back seat, end, trim, seat } */
export function cabin(p, s, c, S) {
  const q = p.q, I = c.in, d = s.driver, [hx, hy, hz] = d.hip, ww = d.wheel, cloth = I.seat || 'seat', x0 = Math.abs(hx);
  p.at([0, I.floor, (I.front + I.end) / 2, -Math.PI / 2, 0, 0], () => box(p, I.w * 2, I.front - I.end, .01, 'fabric')); if (q > 1) return;
  const seat = (x, y, z, w, back) => p.at([x, y, z], () => {
    box(p, w, .15, .50, cloth, [0, -.165, .14, -.1, 0, 0], .05); if (!q) for (const e of [1, -1]) box(p, .07, .13, .44, 'leather', [e * (w / 2 - .025), -.13, .13, -.1, 0, 0], .032); box(p, w * .8, y - .23 - I.floor, .36, 'under', [0, (I.floor - y - .23) / 2, .1]);
    p.at([0, -.1, -.16, -.3, 0, 0], () => { box(p, w, back, .13, cloth, [0, back / 2, 0], .05); if (!q) for (const e of [1, -1]) box(p, .075, back * .72, .13, 'leather', [e * (w / 2 - .03), back * .42, .03], .032); for (const e of [1, -1]) if (!q) p.rod([e * .05, back - .02, 0], [e * .05, back + .1, 0], .006, 'chrome', 6); box(p, w * .52, .17, .1, cloth, [0, back + .13, .01], .04); });
  });
  const back = Math.min(.58, I.roof - hy - .24); seat(hx, hy, hz, .47, back); seat(-hx, hy, hz, .47, back);
  if (I.third && !q) p.at([0, hy + .06, I.third], () => { box(p, 1.0, .4, .12, cloth, [0, .16, -.05, -.3, 0, 0], .045); for (const e of [1, -1]) box(p, .24, .12, .08, cloth, [e * .28, .4, -.13, -.3, 0, 0], .03); });
  p.at([0, hy + .02, I.rear], () => { box(p, 1.16, .15, .46, cloth, [0, -.15, .14, -.08, 0, 0], .05); p.at([0, -.1, -.14, -.36, 0, 0], () => { const b = Math.min(.54, back); for (const e of [1, -1]) { box(p, .575, b, .13, cloth, [e * .291, b / 2, 0], .045); box(p, .24, .13, .09, cloth, [e * .3, b + .07, .005], .035); } }); });
  /* dashboard: one shaped beam, a hood over the dials, screen, vents, console */
  const zf = ww.at[2] + .17, top = I.dash, zg = I.glass, w = I.w - .03, tone = I.trim || 'dash';
  p.side([[zg, top - .02], [zf + .13, top], [zf + .03, top - .005], [zf - .01, top - .035], [zf, top - .13], [zf + .05, top - .17], [zf + .02, top - .24], [zf + .1, top - .42], [zg, top - .42]], 0, w * 2, 'dash', { bevel: .008 });
  box(p, w * 2 - .06, .035, .012, I.accent || 'silver', [0, top - .148, zf + .022, .5, 0, 0]);
  p.at([hx, top + .012, zf + .02], () => { p.at([0, -.005, 0, .34, 0, 0], () => { box(p, .30, .13, .05, 'gloss', [0, -.028, .032], .02); p.print('dial', .25, .105, [0, -.026, .0045, 0, Math.PI, 0]); }); p.tube([[-.155, -.06, -.02], [-.15, .03, -.025], [-.09, .052, -.03], [.09, .052, -.03], [.15, .03, -.025], [.155, -.06, -.02]], .014, 'plastic', { sides: 6, flat: 2.4 }); });
  p.at([0, top - .03, zf - .02, .12, 0, 0], () => { box(p, .24, .15, .03, 'gloss', [0, 0, .012], .01); p.print('screen', .2, .11, [0, 0, -.0045, 0, Math.PI, 0]); });
  if (!q) for (const x of [w - .09, .185, -.185, -w + .09]) p.at([x, top - .075, zf - .012], () => { box(p, .095, .062, .02, 'satin', [0, 0, 0]); for (let i = -1; i < 2; i++) box(p, .08, .004, .004, 'silver', [0, i * .016, -.0115]); });
  if (!q) low(p, () => { for (const x of [-.06, 0, .06]) p.lathe([[0, -.014], [.018, -.014], [.02, .014]], 'silver', [x, top - .215, zf + .03], { axis: 'z', seg: 18 }); });
  box(p, .2, .3, .3, tone, [0, top - .4, zf + .1], .02); const cy = hy - .16; box(p, .17, .2, .95, tone, [0, cy - .08, hz + .16], .03); box(p, .13, .06, .3, 'leather', [0, cy + .06, hz - .1], .025);
  p.tube([[0, cy, hz + .38], [0, cy + .1, hz + .36]], .012, 'silver', { sides: 6 }); p.lathe([[.035, 0], [.012, .05]], 'leather', [0, cy + .015, hz + .38], { seg: 10 }); p.ball(.024, 'satin', [0, cy + .115, hz + .357], 10);
  const py = I.floor + .13, pz = zf + .1; for (const [x, wd] of [[.1, .045], [0, .065], [-.11, .06]]) { box(p, wd, .065, .014, 'rubber', [hx + x, py, pz, -.6, 0, 0]); if (!q) p.rod([hx + x, py + .02, pz + .01], [hx + x, py + .22, pz + .1], .006, 'dark', 5); }
  /* door inner sides: armrest, pull, speaker */
  if (!q) p.both(() => { for (const [z, l] of [[hz + .22, .62], [I.rear + .28, .5]]) { const x = S.on('s', z, hy + .06)[0] - .055; box(p, .05, .05, l, 'plastic', [x, hy + .06, z], .02); box(p, .012, .02, .11, 'chrome', [x + .005, hy + .17, z + l * .36]); low(p, () => p.lathe([[0, -.006], [.066, -.006], [.07, .006]], 'black', [x + .008, hy - .2, z + l * .3], { axis: 'x', seg: 20 })); } });
  /* inner mirror and sun visors hang from the header rail */
  const m = I.mirror; box(p, .22, .06, .02, 'black', [0, m[0], m[1], .15, .22, 0], .012); box(p, .2, .046, .003, 'mirror', [0, m[0], m[1] - .0125, .15, .22, 0]); if (!q) p.rod([0, m[0] + .02, m[1] + .01], [0, m[0] + .085, m[1] + .03], .007, 'black', 6);
}

/* a door mirror at [x, y, z] on the flank: shell in the car's colour, dark foot, glass facing back */
export function mirror(p, S, [z, y], { w = .19, h = .13, d = .1, out = .135, low = 'gloss', blink = true, foot = 'gloss' } = {}) {
  const a = S.on('s', z, y), q = p.q, cx = a[0] + out, cy = y + .055; if (q > 1) return p.box(w + .06, h, d, 'paint', [cx - .03, cy, z]);
  p.at([cx, cy, z - .005, 0, .12, 0], () => { const s = pod([[-d * .42, w * .5, -h * .5, h * .5, 3.4], [-d * .1, w * .5, -h * .5, h * .5, 3.2], [d * .35, w * .4, -h * .4, h * .36, 2.6], [d * .62, w * .16, -h * .16, h * .1, 2.2]], { along: q ? 3 : 5, around: q > 1 ? 6 : q ? 8 : 14 }); s.push(v => [0, (v[0] / w) * .02, -Math.max(0, v[0]) * .12]); if (q < 2) s.cut(v => v[1] + h * .3 + v[0] * .04, 'low'); p.skin(s, { paint: 'paint', low });
    if (q < 2) { p.box(w * .88, h * .78, .004, 'mirror', [0, .001, -d * .42 - .004], .001); if (blink && !q) p.tube([[-w * .1, 0, d * .60], [w * .2, .004, d * .47], [w * .42, .012, d * .14]], .0045, 'blink', { sides: 5 }); } });
  if (q < 2) p.tube([[a[0] - .015, y - .005, z + .015], [a[0] + .05, y + .005, z + .012], [cx - .02, cy - h * .36, z + .005]], .021, foot, { sides: 6, seg: 5, flat: 1.5 });
}
/* a door handle over a small dark hollow */
export function handle(p, S, z, y, m = 'paint') { if (p.q > 1) return; const a = S.on('s', z, y), n = a.n; p.at([a[0], y, z, 0, 0, Math.atan2(n[1], n[0])], () => { if (!p.q) p.at([.0015, 0, .012, 0, 0, 0, [.12, 1, 1.35]], () => p.ball(.032, 'black', [0, 0, 0], 8)); p.tube([[.0, 0, -.085], [.022, 0, -.07], [.028, .001, 0], [.022, 0, .07], [0, 0, .085]], .0125, m, { sides: 6, seg: 6, flat: .7 }); }); }
/* a wiper lying on the screen: k is the kind of surface, from arm foot a to blade ends b, c */
export function wiper(p, S, k, a, b, c) { if (p.q > 1) return; const on = (v, d) => S.on(k, v[0], v[1], -d), mid = [lerp(b[0], c[0], .45), lerp(b[1], c[1], .45)], L = []; for (let i = 0; i <= 4; i++) L.push(on([lerp(b[0], c[0], i / 4), lerp(b[1], c[1], i / 4)], .012)); p.tube(L, .007, 'black', { sides: 3, sharp: true }); if (!p.q) p.tube([on(a, .012), on([lerp(a[0], mid[0], .5), lerp(a[1], mid[1], .5)], .026), on(mid, .02)], .008, 'black', { sides: 4, seg: 4 }); if (!p.q) p.ball(.016, 'black', on(a, .008), 6); }
