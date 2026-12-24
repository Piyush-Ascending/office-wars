"""The twelve. Each function returns (meshes, extra bones, header info)"""
from parts import *
X = lambda name, parent, pos, kind, stiff, damp, limit: dict(name=name, parent=parent, pos=[float(v) for v in pos], kind=kind, stiff=stiff, damp=damp, limit=limit)
SK = dict(light='#f1a878', warm='#e99f6c', wheat='#dd9663', tan='#cd8a5c', rosy='#f0a67e', deep='#b57348')
ARMS = dict(knit=[(-.05, .030), (0, .044), (.05, .068), (.10, .084), (.2, .094), (.29, .092), (.335, .078), (.372, .063), (.40, .060)], shirt=[(-.05, .030), (0, .043), (.05, .063), (.10, .075), (.2, .083), (.29, .080), (.34, .068), (.376, .056), (.40, .056)], short=[(-.05, .032), (0, .046), (.05, .070), (.10, .084), (.17, .092), (.22, .094), (.25, .094)], blazer=[(-.05, .032), (0, .046), (.05, .066), (.10, .077), (.2, .081), (.29, .078), (.36, .071), (.40, .071)])
def body(w=1., d=1., belly=0., hemw=1., slope=0.):
    """torso sections (y, half width, half depth, centre z)"""
    b = lambda y: belly * np.exp(-((y - .63) / .11) ** 2)
    return [(y, x * w * (hemw if y < .52 else 1) + b(y) * .35, z * d + b(y) * .5, c + b(y) * .5) for y, x, z, c in [(.44, .172, .135, .004), (.50, .188, .148, .008), (.58, .188, .150, .010), (.70, .176, .142, .006), (.82, .158, .126, .0), (.89, .134, .106, -.002)]] + [(.925, .108, .092, -.003), (.955, .082, .076, -.004), (1.0, .07, .07, 0)]
SIZE = lambda T: dict(size=dict(waist=round(float(T.torso_x(.66)), 3), belly=round(float(project(T.torso, A(0, .66, .3)[None])[0, 2]), 3)))
P_ = dict(wp=[(0, .9), (.4, 1), (.7, .78), (.88, .45), (1, .06)], sec=9, amp=.10)

def capdome(H, col, tilt, y0, off=.030, brim=1, brimcol=None, blen=.135, hole=False, button=True, bw=62, droop=.05, tris=1100, under=None, up=0.):
    """baseball cap: dome above a tilted rim plane, brim towards +z (brim=1) or -z (-1)"""
    n = A(0, np.cos(tilt), np.sin(tilt)); o = A(0, y0, 0); out = []
    def f(P):
        d = H.skull(P, off); pl = (P - o) @ n; q = absx(P); d = d + .004 * np.exp(-(q[:, 0] / .004) ** 2) * (P[:, 1] > y0)
        az = np.abs(np.degrees(np.arctan2(q[:, 0], P[:, 2] * brim))); d = d + .0035 * np.exp(-((az - 58) / 1.6) ** 2) + .0035 * np.exp(-((az - 118) / 1.6) ** 2); d = smax(d, -pl, .009); d = smin(d, smax(smax(H.skull(P, off + .004), pl - .032, .006), -pl, .006), .004)
        if hole: e = np.sqrt((P[:, 0] / .080) ** 2 + (np.maximum(pl - .040, 0) / .070) ** 2) - 1; e = np.maximum(np.maximum(e, (.040 - pl) / .05), np.where(P[:, 2] > 0, -1, 1)); d = smax(d, -e * .05, .006)
        return smax(d, -H.skull(P, off - .018), .003) if hole else d
    out.append(sdf(f, (-.31, min(y0 - .12, 1.2), -.31), (.31, 1.64, .31), tris, h=.0058, eps=.002, col=col, mat=(.72, 0, 0, 0), w='head', name='cap'))
    if button: out.append(lathe([(.016, 0), (.014, .006), (.006, .010), (0, .010)], 8, c=H.at(0, 90, off)[0], axis=(0, 1, 0), col=shade(col, .95), mat=(.7, 0, 0, 0), w='head', name='btn'))
    m = 19; a = np.linspace(-bw, bw, m); s = np.sin(np.radians(a)); R = []; rim = []
    for az in a:
        lo, hi = -40., 85.
        for _ in range(22): e = (lo + hi) / 2; p = H.at(az if brim > 0 else 180 - az, e, off - .002)[0]; lo, hi = (e, hi) if (p - o) @ n < .004 else (lo, e)
        rim.append(p)
    rim = np.array(rim); f1 = np.clip(1 - np.abs(a / bw) ** 2.4, 0, 1) ** .62; dirn = np.stack([s * .42, np.zeros(m) + up, np.zeros(m) + brim], 1); dirn = nrm(dirn - ((dirn @ n)[:, None] * n if not up else 0))
    for k in (0, .35, .72, 1): R.append(rim + dirn * (blen * f1 * k)[:, None] - n * (droop * (np.abs(a / bw) ** 2) * k * .6 + droop * k * k * .7)[:, None])
    top = np.stack(R); th = n * .0050; rows = np.concatenate([top + th, (top[-1:] + dirn[None] * .004), top[::-1] - th]); M = grid(rows, False, col=brimcol or col, mat=(.72, 0, 0, 0), w='head', name='brim')
    if (M.N[m * 1 + m // 2] @ n) < 0: M.F = M.F[:, ::-1]; M.N = -M.N
    if under: M.C[m * 5:] = hexc(under)
    out.append(M); return out
def fall(hr, H, s, az, el, h, *pts, w=.05, t=.018, bone=None, y=(1.20, 1.04), n=11, **k):
    """long lock: leaves the skull at (az, el, h) on side s and hangs through the given points"""
    q = [H.at(s * a_, e_, h_)[0] for a_, e_, h_ in zip(az, el, h)] + [A(s * p[0], p[1], p[2]) for p in pts]; o = dict(wp=[(0, .7), (.25, 1), (.7, .95), (.9, .6), (1, .1)], sec=9, amp=.10); o.update(k); hr.lock(q, w, t, n=n, xyz=True, up=k.pop('up', None) if 'up' in k else None, **{a: b for a, b in o.items() if a != 'up'}); m = hr.out[-1]
    if bone: b = bone + ('L' if s > 0 else 'R') if bone in ('hair',) else bone; v = step(y[0], y[1], m.V[:, 1]); m.w = {'head': 1 - v, b: v}
    return m
def curl(hr, H, az, el, h, r=.03, w=.026, a0=0., n=8, sweep_=4.2, t=None):
    """a short lock wound into a C on the skull"""
    c = H.at(az, el, h)[0]; g = nrm(c - HC); x = nrm(np.cross(UP + A(.01, 0, .02), g)); y = np.cross(g, x); a = a0 + np.linspace(0, sweep_, n); rr = r * np.linspace(1.15, .55, n); p = c + np.cos(a)[:, None] * x * rr[:, None] + np.sin(a)[:, None] * y * rr[:, None] + g * np.linspace(-.012, .010, n)[:, None]; hr.lock(p, w, t or w * .85, n=n, xyz=True, up=np.tile(g, (n, 1)), wp=[(0, .5), (.3, 1), (.75, .95), (1, .35)], sec=7, amp=.09)
def nape(hr, w=.066, t=.013, lo=-42, azs=(100, 122, 146, 170), h=.014, n=7):
    for s in (1, -1):
        for az in azs: hr.lock([(s * az, 20, .008), (s * az, -4, h), (s * (az - 3), -26, h - .002), (s * (az - 9), lo, .002)], w, t, n=n, **P_)
def messy(hr, front, crown=.05, seed=0, lift=0., side=-14, tipout=.0, w=.058):
    """layers of heavy pointed locks falling from the crown. front: list of (az root, az tip, el tip)"""
    nape(hr, .062, .019, -40, (118, 138, 158, 176), .022, 7)
    for s in (1, -1):
        hr.lock([(s * 100, 62, .03), (s * 96, 34, .045 + lift), (s * 86, 10, .028), (s * 76, side, .003)], .050, .021, n=8, **P_); hr.lock([(s * 72, 62, .03), (s * 74, 38, .045 + lift), (s * 68, 18, .028), (s * 58, side + 16, .003)], .048, .021, n=8, **P_)
        hr.lock([(s * 100, 66, .03), (s * 104, 36, .046), (s * 104, 12, .036), (s * 104, -2, .016)], .050, .020, n=7, **P_)
        for az in (124, 148, 172): hr.lock([(s * az * .9, 72, .035), (s * az, 44, .050), (s * (az + 4), 14, .040), (s * (az - 6), -12, .022 + tipout)], .070, .022, n=8, **P_)
    for a0, a1, e in front: hr.lock([(a0 * 1.0, 80, crown), (a0 * .8 + a1 * .2, 60, crown + .012 + lift), (a1 * .75 + a0 * .25, (60 + e) / 2 + 3, .030 + lift * .5), (a1, e, .004)], w, .021, n=9, **P_)

# ------------------------------------------------------------------------------------------------ 1
def fresher():
    H = Head(jaw=1.5); skin = SK['light']; M = H.mesh(skin, 1350) + neck(skin); T = Top(body(1.02), ARMS['knit'], hem=.478); T.end = .372; T.soft(1.4).band(.040, .004).cuffs(.036, .004).pouch(.520, .625, .108)
    M += T.mesh('#eadabc', 2300, KNIT); M += hood('#26242d', '#17151c', 1.0); M += hands(skin); L = Trousers(waist=(.15, .12), hip=(.180, .140), leg=((.44, .098), (.275, .092), (.12, .090)), out=.012, spread=.012, hem=.108).soft(1.4); L.cuff(.042, .009); M += L.mesh('#1c1b22', 1400, mat=(.8, 0, 0, 0)); M += sneakers(upper='#ddd6da', sole='#ffffff', accent='#b9804e', toe='#fbf8f8', lace='#ffffff')
    M += lanyard(T, '#5a37a6', y=.812, off=.007, cuv=CARD); M += backpack(T, k=1.25, z=-.235, y=.70); M += neckphones()
    M += capdome(H, '#f2a10a', -.30, 1.375, off=.046, brim=-1, hole=True, brimcol='#e08c06', blen=.185, droop=.06)
    hr = Hair(H, '#231d26'); hr.cap(.010, .010, 58, 14, -34, 300); L_ = dict(wp=[(0, .8), (.35, 1), (.7, .85), (.9, .5), (1, .12)], n=7)
    hr.lock([(34, 52, .010), (28, 38, .016), (15, 31, .015), (4, 30, .006)], .040, .014, **L_); hr.lock([(44, 48, .010), (42, 33, .017), (33, 23, .014), (25, 19, .005)], .036, .014, **L_); hr.lock([(-32, 52, .010), (-30, 40, .016), (-20, 33, .015), (-10, 33, .006)], .038, .014, **L_); hr.lock([(-44, 47, .010), (-43, 33, .017), (-36, 23, .014), (-29, 20, .005)], .034, .014, **L_)
    nape(hr)
    for s in (1, -1): hr.lock([(s * 100, 36, .010), (s * 100, 18, .016), (s * 104, 10, .014), (s * 110, 2, .004)], .050, .015, n=6, **P_); hr.lock([(s * 82, 36, .010), (s * 82, 16, .018), (s * 77, 0, .013), (s * 72, -13, .001)], .046, .015, n=7, **P_); hr.lock([(s * 62, 38, .010), (s * 66, 22, .018), (s * 62, 11, .013), (s * 55, 4, .002)], .042, .015, n=7, **P_)
    M += hr.out; return M, [X('pack', 'chest', (0, .86, -.13), 'bag', 220, 16, .10), X('card', 'chest', T.card, 'cloth', 60, 6, .5)], dict(H=H, brow='#231d26', **SIZE(T))
CARD = lambda q, N: np.where((N[:, 2] > .5)[:, None], rect('card', .5 + q[:, 0] / 2, .5 - q[:, 1] / 2), 2 / 512)
MONSTER = ['#...........#', '.#...###...#.', '..#########..', '.###########.', '.##...#...##.', '.##.#.#.#.##.', '.###########.', '..#.#.#.#.#..', '..#########..', '.##..###..##.', '.#....#....#.']
# ------------------------------------------------------------------------------------------------ 2
def gamer():
    H = Head(jaw=1.4); skin = SK['warm']; M = H.mesh(skin, 1250, under=.18) + neck(skin); T = Top(body(1.06, 1.02), ARMS['knit'], hem=.47); T.end = .365; T.soft(1.5).band(.044, .004).cuffs(.038, .005).pouch(.515, .640, .115)
    bk = '#1d1b23'; M += T.mesh(bk, 2300, KNIT); M += hood(bk, '#121016', 1.08); M += strings('#2f2c38', T=T, l=.085, tip='#5c5668'); M += hands(skin); M += pixels(T.body, MONSTER, 0, .755, .0165, w=T.w, col='#e08be8', mat=(.6, 0, 0, 0))
    L = Trousers(waist=(.155, .125), hip=(.186, .145), leg=((.44, .104), (.275, .104), (.14, .106)), out=.016, spread=.012, hem=.135).soft(1.5); L.cuff(.050, .010).cargo(.285, .055, .055); M += L.mesh('#6d5f43', 1700)
    M += sneakers(upper='#2c2434', sole='#f4f0f4', accent='#c0468c', toe='#f0ecf0', lace='#f6f3f6'); hr = Hair(H, '#1b1720'); hr.cap(.014, .010, 56, 12, -36, 260)
    messy(hr, [(-70, -58, 12), (-48, -42, 20), (-26, -22, 25), (-6, -4, 27), (16, 16, 26), (38, 36, 20), (60, 55, 12)], .055, side=-18)
    for a0, a1, e in [(-60, -34, 30), (-30, -8, 36), (8, 28, 35), (50, 46, 32)]: hr.lock([(a0 - 40, 84, .055), (a0, 66, .078), (a1, 48, .060), (a1 + 6, e, .030)], .050, .020, n=8, **P_)
    M += headphones(H, col='#211f28', ring='#c9283c', pad='#15131a', hairoff=.085, logo='#e8c8d0', size=.086, gap=.012); M += hr.out; return M, [], dict(H=H, brow='#1b1720', **SIZE(T))
# ------------------------------------------------------------------------------------------------ 3
def rolled(T, col, h=.045, off=.007): T.R.append(lambda P, q, t, d: smin(d, smax(smax(T.arm(P) - off, T.end - h - t, .008), t - T.end - .004, .008), .003)); return T
def shirtfront(T, col, y0=.93, y1=.585, buttons=3, dark=.88, x=0.):
    out = [panel(T.body, [(x - .016, y0, .14), (x - .016, (y0 + y1) / 2, .15), (x - .016, y1, .15)], [(x + .016, y0, .14), (x + .016, (y0 + y1) / 2, .15), (x + .016, y1, .15)], 8, 3, .0005, .0025, w=T.w, col=col, mat=CLOTH, name='placket')]
    for y in np.linspace(y0 - .055, y1 + .03, buttons): p = project(T.body, A(x, y, .15)[None], .003); out.append(button(p[0], nrm(grad(T.body, p))[0], .0055, shade(col, dark), T.w))
    return out
def achiever():
    H = Head(jaw=1.4); skin = SK['wheat']; M = H.mesh(skin, 1350) + neck(skin); T = Top(body(.97), [(-.05, .032), (0, .045), (.05, .066), (.10, .080), (.16, .086), (.215, .086), (.25, .086)], hem=.553); T.end = .215; T.soft(1.2); rolled(T, 0); W = '#ddd8e4'
    T.tuck = (.152, .122, 0); M += T.mesh(W, 1900); M += collar(W, r=.076, y=.945, gap=13, point=.046, flare=.034, h=.040); M += shirtfront(T, W, buttons=0); M += hands(skin, bare=.18, fat=1.02); M += tie(T, '#54389c', y0=.940, y1=.615, w=.034)
    for s in (1, -1): M.append(T.strap([(s * .072, .945, -.08), (s * .088, .955, 0), (s * .096, .90, .09), (s * .100, .75, .14), (s * .098, .585, .15)], .0125, .003, 12, .003, col='#2b2934', mat=CLOTH, name='braces')); M.append(T.strap([(s * .080, .945, -.075), (s * .075, .80, -.13), (s * .06, .60, -.14)], .0125, .003, 7, .003, col='#2b2934', mat=CLOTH, name='braces'))
    L = Trousers(waist=(.158, .128), hip=(.178, .138), leg=((.44, .094), (.275, .090), (.12, .094)), out=.012, spread=.014, hem=.082).pressed().soft(.8); L.cuff(.038, .008); M += L.mesh('#2a2932', 1450, mat=(.75, 0, 0, 0)); M += belt(L, col='#241a1c', buckle='#c9a45c'); M += shoes('#2c1f20', '#151015')
    M += watch('L', '#1b1a20', '#2a2a33', '#dcdce8', t=.335, r=.050, bezel='#8f8f9c'); M += glasses(H, '#17161c', w=.072, h=.055, x=.085, sq=.40, th=.0100)
    hr = Hair(H, '#241c22'); hr.cap(.012, .010, 52, 12, -36, 260); nape(hr, .060, .017, -38, (118, 138, 158, 176), .018)
    for s in (1, -1): hr.lock([(s * 84, 40, .012), (s * 84, 18, .022), (s * 77, 2, .014), (s * 71, -10, .001)], .044, .016, n=7, **P_); hr.lock([(s * 62, 46, .012), (s * 64, 28, .024), (s * 60, 16, .016), (s * 54, 9, .002)], .040, .016, n=7, **P_)
    # the quiff: thick locks rising from the left parting and sweeping back over his right side
    for i, (a, e, hh) in enumerate([(50, 46, .042), (34, 45, .058), (17, 44, .070), (0, 44, .074), (-17, 43, .070), (-34, 41, .058), (-50, 37, .044)]):
        hr.lock([(a, e - 6, .000), (a + 3 - i, e + 6, hh * .85), (a - 12, e + 24, hh + .010), (a - 48, 80, hh + .008), (-128 - i * 5, 62 - i * 4, .040), (-140 - i * 6, 34 - i * 5, .018)], .056, .024, n=11, wp=[(0, .55), (.15, .95), (.5, 1.05), (.8, .8), (1, .08)], sec=9, amp=.12)
    for a, b in ((60, 96), (75, 122), (100, 150)): hr.lock([(a, 60, .030), ((a + b) / 2, 58, .045), (b, 40, .034), (b + 8, 14, .012)], .062, .020, n=8, **P_)
    for a in (-172, -150, -126, 126, 150, 172): hr.lock([(a * .8, 78, .050), (a * .95, 54, .060), (a, 24, .046), (a * 1.02, -4, .024)], .064, .024, n=8, **P_)
    for s in (1, -1): hr.lock([(s * 96, 60, .03), (s * 104, 34, .044), (s * 104, 12, .034), (s * 104, -2, .014)], .054, .020, n=7, **P_)
    hr.lock([(-30, 74, .070), (-50, 58, .072), (-64, 42, .052), (-72, 24, .026)], .054, .022, n=8, **P_); hr.lock([(-60, 78, .060), (-88, 56, .060), (-100, 34, .040), (-104, 12, .018)], .060, .022, n=8, **P_)
    M += hr.out; return M, [X('tie', 'chest', T.tie - A(0, .06, 0), 'cloth', 110, 10, .25)], dict(H=H, brow='#241c22', **SIZE(T))
# ------------------------------------------------------------------------------------------------ 4
def openfront(T, x0, x1, inner=.014, y0=.93, y1=.48):
    """cut the front open: half opening x0 at the top, x1 at the hem, and hollow it"""
    def cut(P, d): w = mix(x1, x0, np.clip((P[:, 1] - y1) / (y0 - y1), 0, 1)); d = smax(d, -(T.torso(P) + inner), .004); return smax(d, -np.maximum(np.abs(P[:, 0]) - w, -P[:, 2] + .02), .008)
    return cut
def fashionista():
    H = Head(jaw=1.3); skin = SK['rosy']; M = H.mesh(skin, 1350, blush=.42) + neck(skin, .058); I = Top(body(.86, .88), [(-.05, .03), (.02, .03), (.05, .03)], hem=.55, neckY=.925); I.end = .0; I.tuck = (.144, .116, 0); M += I.mesh('#26232c', 700, (.8, 0, 0, 0), name='tee')
    T = Top(body(1.06, 1.06), [(-.05, .034), (0, .050), (.05, .078), (.10, .098), (.2, .114), (.28, .112), (.33, .086), (.366, .064), (.40, .060)], hem=.50, neckY=.945); T.end = .366; T.soft(2.0).band(.040, .002).cuffs(.040, .004); T.extra += [([(.17, .74, .06), (.15, .70, .1), (.10, .69, .13)], .010, .018)]; pk = '#d6589a'
    M += T.mesh(pk, 2500, (.55, 0, 0, 0), cut=openfront(T, .070, .105)); M += collar(pk, r=.092, y=.925, gap=38, drop=.030, point=.036, h=.050, flare=.036, mat=(.6, 0, 0, 0), n=21)
    for s in (1, -1): M.append(tube(T.on([(s * .078, .915, .11), (s * .088, .75, .15), (s * .108, .51, .13)], 9, .0015), .0045, 5, col='#f0c9a0', mat=GOLD, w=T.w, name='zip')); p = T.on([(s * .16, .84, .10)] * 2, 2, .002)[:1]
    M += hands(skin); M += chainlink(I, [(-.062, .945, .03), (-.045, .915, .085), (0, .890, .1), (.045, .915, .085), (.062, .945, .03)], .0036, 20, '#e9c068', .004); M.append(lathe([(0, -.004), (.008, 0), (0, .004)], 6, c=project(I.body, A(0, .884, .12)[None], .008)[0], axis=(0, 0, 1), col='#e9c068', mat=GOLD, w='chest', name='pend'))
    L = Trousers(waist=(.150, .122), hip=(.178, .138), leg=((.44, .100), (.275, .110), (.19, .116), (.12, .104)), out=.018, spread=.020, hem=.098).soft(1.8); L.cuff(.042, .006).cargo(.300, .058, .056); M += L.mesh('#33323b', 1800, seams='#6b6672'); M += belt(L, col='#17151a', buckle='#e6c06c'); M += sneakers(upper='#e88bb8', sole='#fdf6fa', accent='#fbe3ee', toe='#f3a9ca', lace='#ffffff')
    c0, tp = '#3a1a28', '#93305c'; hr = Hair(H, c0, tp); hr.cap(.014, .010, 60, 14, -30, 260)
    # sleek front swept from a left parting, bob behind, high bun
    parted(hr, H, 18, -20, .036)
    for s in (1, -1):
        fall(hr, H, s, (58, 60), (24, 2), (.022, .022), (.212, 1.13, .10), (.190, 1.055, .105), w=.034, t=.014, n=8, col='#a8386c' if s < 0 else None)
        for a, z, x in ((114, -.060, .226), (130, -.120, .196), (150, -.185, .120), (174, -.205, .035)): fall(hr, H, s, (a * .9, a, a, a), (78, 46, 14, -10), (.022, .036, .042, .038), (x * 1.04, 1.10, z), (x * .86, 1.015, z * .92 + .012), w=.056, t=.024, n=10, bone='bob', y=(1.16, 1.02))
    bun(hr, H.at(-158, 60, .105)[0], .118, 9, .62, (-.25, .75, -.62), band='#d8405e'); M += hr.out; M += hoops(H, .030, 1.128, .0040)
    g = glasses(H, '#f6f0f4', lens='#5d4f8f', w=.080, h=.054, x=.094, y=1.243, sq=.62, th=.0110, taper=.10, off=.0, temple=False)
    c, s_ = np.cos(-.98), np.sin(-.98); Rx = np.array([[1, 0, 0], [0, c, -s_], [0, s_, c]]); piv = H.front(0, 1.243)[0]; tgt = H.at(0, 52, .058)[0]
    for m in g: m.V = (m.V - piv) @ Rx.T + tgt; m.N = m.N @ Rx.T
    M += g
    for s in (1, -1): M.append(sweep(curve([tgt + A(s * .172, .010, -.035), H.at(s * 80, 40, .060)[0], H.at(s * 92, 12, .052)[0]], 7), .008, .005, A(s, .3, 0), RSEC(.35), col='#f6f0f4', mat=(.28, 0, 0, 0), w='head', name='temple'))
    return M, [X('bob', 'head', (0, 1.16, -.10), 'hair', 260, 20, .16)], dict(H=H, brow='#3e1c2c', **SIZE(T))
# ------------------------------------------------------------------------------------------------ 5
def skirt(keys, top, hem, col, tris, mat=CLOTH, p=2.2, extra=(), uv=None, w=None, split=.09, bottom=.008):
    def f(P): d = loftY(P, keys, p); d = folds(P, d, extra); return smax(smax(d, hem - P[:, 1], bottom), P[:, 1] - top, .008)
    X_ = max(k[1] for k in keys) + .04; Z = max(k[2] + abs(k[3]) for k in keys) + .04
    return f, [sdf(f, (-X_, hem - .02, -Z), (X_, top + .02, Z), tris, h=.006, eps=.0025, col=col, mat=mat, w=w or (lambda P: wleg(P, split, (.475, .075), .08)), uv=uv, name='skirt')]
def legs(skin, r=((.44, .066), (.30, .066), (.20, .066), (.10, .052)), tris=560): L = Trousers(waist=(.12, .10), hip=(.14, .11), leg=r, out=-.002, hem=.045, top=.42); return L.mesh(skin, tris, False, mat=SKINM)
def parted(hr, H, part=16, low=-6, h=.036, w=.046, t=.021, n=4, far=1.):
    """front hair falling from a parting: low sweep on her right, shorter on her left"""
    for i, k in enumerate(np.linspace(0, 1, n)): z = .007 * (i % 2); hr.lock([H.at(part - 2, 60 + 22 * k, h * .5)[0], H.at(part - 30 - 14 * k, 50 + 19 * k, h + z)[0], H.at(-42 - 20 * k, 33 + 19 * k, h * 1.02 + z)[0], H.at(-60 - 21 * k, 12 + 14 * k, h * .8 + z)[0], H.at(-66, low, h * .35)[0] if i == 0 else H.at(-92 - 34 * k, 10 + 14 * k, h * .6)[0]], w, t, n=9, xyz=True, **P_)
    for i, k in enumerate(np.linspace(0, 1, n - 1)): z = .007 * (i % 2); hr.lock([H.at(part + 2, 60 + 22 * k, h * .5)[0], H.at(part + 20 + 16 * k, 50 + 17 * k, h + z)[0], H.at(54 + 22 * k, 29 + 17 * k, h + z)[0], H.at(66 + 21 * k, 6 + 14 * k, h * .8 + z)[0], H.at(70, low, h * .35)[0] if i == 0 else H.at(94 + 32 * k, 10 + 14 * k, h * .6)[0]], w, t, n=9, xyz=True, **P_)
def backcomb(hr, H, ends, h=.034, w=.058, t=.022, azs=(104, 128, 152, 176)):
    """crown to nape"""
    for s in (1, -1):
        for i, a in enumerate(azs): hr.lock([(s * a * .85, 80, h * .7), (s * a, 52, h + .006), (s * a, 20, h + .006 * (i % 2)), (s * (a + (178 - a) * ends[2]), ends[0], h * .8), (s * (a + (178 - a) * ends[3]), ends[1], .012)], w, t, n=9, **P_)
def corporate():
    H = Head(jaw=1.25); skin = SK['light']; M = H.mesh(skin, 1350, blush=.4) + neck(skin, .058); T = Top(body(.90, .92), ARMS['shirt'], hem=.55); T.end = .372; T.soft(1.4).cuffs(.034, .005); W = '#ddd5dc'
    T.tuck = (.143, .117, 0); M += T.mesh(W, 2100); M += collar(W, r=.074, y=.945, gap=24, point=.044, flare=.032, h=.036); M += shirtfront(T, W, y0=.90, buttons=3); M += hands(skin)
    f, m = skirt([(.24, .166, .130, .004), (.34, .170, .136, .004), (.46, .168, .134, .002), (.55, .148, .122, 0), (.60, .144, .118, 0)], .585, .262, '#211f27', 900, (.7, 0, 0, 0), extra=[([(-.03, .26, .13), (-.02, .36, .14), (-.05, .45, .13)], .004, .02), ([(.12, .40, .09), (.05, .43, .13), (-.05, .43, .13)], .005, .014)]); M += m
    a = np.linspace(0, 2 * np.pi, 25)[:-1]; p = project(f, np.stack([np.sin(a) * .15, np.full(24, .570), np.cos(a) * .12], 1), .003); p[:, 1] = .570; M.append(sweep(p, .013, .004, nrm(p * A(1, 0, 1)), RSEC(.3), closed=True, col='#17151b', mat=LEATHER, w=lambda P: blend(P[:, 1], [(.60, .06)], ['hips', 'spine']), name='belt'))
    M += legs(skin); M += shoes('#1c1a20', '#0f0e12', tall=.5, slim=.9); M += lanyard(T, '#5a37a6', y=.735, off=.006, cuv=CARD); M += bangle('R', .352, .052, '#5a3a2a', 1, .004); b, piv = shoulderbag(T, -1, '#4a2c28', '#3c2321', y=.500, k=1.22, z=.055); M += b
    c0 = '#2b2026'; hr = Hair(H, c0); hr.cap(.014, .010, 58, 14, -36, 300); parted(hr, H, 16, -2); backcomb(hr, H, (6, 14, .5, .9), azs=(108, 132, 158))
    for s in (1, -1):
        fall(hr, H, s, (50, 62, 66), (38, 16, -2), (.026, .022, .016), (.208, 1.115, .095), (.196, 1.065, .10), w=.020, t=.010, n=9, sec=7)
        for i, (a, e) in enumerate(((116, -30), (138, -38), (162, -42))): hr.lock([(s * a, e, -.012), (s * (a + 6), e + 18, .022 + .006 * (i % 2)), (s * (a * .5 + 90), 8, .036), (s * 178, 34, .040)], .046, .020, n=8, **{**P_, 'wp': [(0, .25), (.3, .95), (.7, .9), (1, .4)]})
    bun(hr, H.at(180, 34, .110)[0], .112, 9, .62, (0, .45, -.9), band='#3a2a30'); M += hr.out; M += hoops(H, .019, 1.125, .0036)
    return M, [X('bag', 'chest', piv, 'bag', 120, 10, .40), X('card', 'chest', T.card, 'cloth', 60, 6, .5)], dict(H=H, brow=c0, signature='mug', props=dict(mug='cup'), **SIZE(T))
# ------------------------------------------------------------------------------------------------ 6
def traditional():
    H = Head(jaw=1.25); skin = SK['wheat']; M = H.mesh(skin, 1350, blush=.36) + neck(skin, .058); T = Top(body(.90, .90), ARMS['short'], hem=.545, neckY=.945); T.end = .150; T.soft(.8); Y = '#e2b55e'
    T.tuck = (.143, .118, 0); M += T.mesh('#cf9330', 1400); M += hands(skin, bare=.10, fat=.92)
    u = nrm(A(.8, .6, 0)); v = A(0, 0, 1); a = np.linspace(0, 2 * np.pi, 21)[:-1]; ring = POS['armL'] + ARM * .142 + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * .1; b = sweep(project(T.arm, ring, .002), .013, .003, nrm(ring - POS['armL'] - ARM * .142), RSEC(.3), closed=True, col='#c9803a', mat=(.45, .3, 0, 0), w=T.w, name='trim'); M += [b, b.flip()]
    pl = [([(x, .54, .14), (x * 1.3, .3, .16), (x * 1.7, .03, .18)], amp, .014) for x, amp in ((-.052, .008), (-.030, -.007), (-.010, .009), (.012, -.007), (.034, .008))] + [([(.17, .45, .05), (.12, .30, .14), (-.02, .12, .18)], .008, .022), ([(-.17, .40, .04), (-.12, .2, .14), (-.06, .05, .17)], .007, .022), ([(-.16, .5, -.05), (0, .42, -.15), (.15, .33, -.09)], .007, .022), ([(-.16, .36, -.05), (0, .25, -.16), (.17, .16, -.09)], .007, .022)]
    K = [(.02, .178, .162, .004), (.12, .170, .152, .004), (.28, .166, .144, .004), (.44, .166, .138, .002), (.54, .150, .124, 0), (.60, .146, .118, 0)]; g, m = skirt(K, .585, .022, Y, 1500, (.62, 0, 0, 0), extra=pl, uv=cylmap('saree', .02, .60), split=.11); M += m
    bd = lambda n: (lambda U, V: rect('border', np.abs((V * n) % 2 - 1), U))
    a = np.linspace(0, 2 * np.pi, 41)[:-1]; hemf = lambda P: g(P * A(1, 0, 1) + A(0, .1, 0)); 
    for s in (1, -1): M.append(panel(g, [(0, .075, .17), (s * .12, .075, .13), (s * .185, .075, 0), (s * .12, .075, -.13), (0, .075, -.17)], [(0, .034, .17), (s * .12, .034, .13), (s * .185, .034, 0), (s * .12, .034, -.13), (0, .034, -.17)], 17, 2, .001, .002, w=lambda P: wleg(P, .11, (.475, .075), .08), uv=bd(5), col='#ffffff', mat=(.5, .15, 0, 0), name='border'))
    # the drape: round the waist, up across the chest and over her left shoulder, then hanging behind
    U = lambda P: np.minimum(T.torso(P), g(P)); W = lambda P: wmix(T.w(P), wleg(P, .11, (.475, .075), .08), step(.60, .52, P[:, 1])); lo = [(-.10, .43, -.13), (-.175, .41, 0), (-.09, .43, .14), (.03, .53, .15), (.115, .71, .13), (.160, .87, .06), (.150, .925, -.03)]; hi = [(-.10, .60, -.12), (-.165, .62, 0), (-.125, .70, .10), (-.06, .80, .12), (.01, .895, .11), (.072, .955, .045), (.075, .957, -.045)]
    M.append(panel(U, lo, hi, 25, 8, .006, .007, w=W, col=Y, mat=(.62, 0, 0, 0), uv=lambda a_, b_: rect('saree', a_ * .5, b_), name='drape'))
    for e, o in ((lo, hi), (hi, lo)): e, o = curve(e, 21), curve(o, 21); M.append(panel(U, e, e + (o - e) * (.20 if e[0, 1] < .5 else .13), 21, 3, .0125, .002, w=W, uv=bd(5), col='#ffffff', mat=(.5, .15, 0, 0), name='border'))
    M.append(panel(g, [(.168, .47, .02), (.11, .385, .13), (-.01, .265, .16), (-.12, .155, .14), (-.180, .09, .02)], [(.168, .43, .02), (.11, .345, .13), (-.01, .225, .16), (-.12, .115, .14), (-.180, .05, .02)], 17, 3, .001, .004, w=lambda P: wleg(P, .11, (.475, .075), .08), uv=bd(4), col='#ffffff', mat=(.5, .15, 0, 0), name='border'))
    # tail over the shoulder, falling beside the arm
    n = 15; L0 = curve([(.150, .925, -.03), (.165, .90, -.105), (.215, .74, -.155), (.235, .52, -.165), (.245, .26, -.150)], n); L1 = curve([(.074, .955, -.045), (.070, .915, -.115), (.050, .74, -.165), (.045, .52, -.175), (.050, .28, -.165)], n); cols = []
    m_ = 9
    for j, k in enumerate(np.linspace(0, 1, m_)): p = L0 * (1 - k) + L1 * k; p = p + A(0, 0, -1) * (.012 * np.sin(k * 15) * np.linspace(.3, 1.2, n))[:, None] - A(0, 0, .010); cols.append(p)
    G = np.stack(cols, 1); back = G + A(0, 0, .007); full = np.concatenate([G, back[:, ::-1]], 1); D = grid(full, True, (True, True), col=Y, mat=(.62, 0, 0, 0), name='pallu'); ku = np.concatenate([np.linspace(0, 1, m_), np.linspace(1, 0, m_)]); U_, V_ = np.meshgrid(ku, np.linspace(0, 1, n)); D.U = np.vstack([rect('saree', U_.ravel() * .4 + .5, V_.ravel()), [[2 / 512] * 2] * 2]); D.w = wmix({'chest': np.ones(len(D.V))}, {'drape': np.ones(len(D.V))}, step(.93, .80, D.V[:, 1])); M.append(D)
    for q in ((-3, None), (0, 2), (m_ - 3, m_ - 1)):
        if q[0] == -3: P = G[-3:].transpose(1, 0, 2)
        else: P = G[:, [q[0], q[0] + 1]] if q[0] == 0 else G[:, [-2, -1]]
        o = grid(P - A(0, 0, .0025), False, col='#ffffff', mat=(.5, .15, 0, 0), name='border'); r_, c_ = P.shape[:2]; A_, B_ = np.meshgrid(np.linspace(0, 1, c_), np.linspace(0, 1, r_)); o.U = rect('border', np.abs((B_.ravel() * (3 if q[0] == -3 else 7)) % 2 - 1), A_.ravel()); 
        if o.N[:, 2].mean() > 0: o.F = o.F[:, ::-1]; o.N = -o.N
        o.w = wmix({'chest': np.ones(len(o.V))}, {'drape': np.ones(len(o.V))}, step(.93, .80, o.V[:, 1])); M.append(o)
    M += shoes('#8a5a34', '#4a3020', tall=.5, slim=.86, tris=.8); M += bangle('R', .352, .046, '#e3b04a', 2, .0048); M += bangle('L', .352, .046, '#e3b04a', 2, .0048); M += chainlink(T, [(-.060, .950, .03), (-.05, .925, .08), (0, .895, .1), (.05, .925, .08), (.060, .950, .03)], .0032, 16, '#e9c068', .003)
    c0 = '#2a1c22'; hr = Hair(H, c0); hr.cap(.014, .010, 60, 14, -36, 300); parted(hr, H, 4, -14, .038, n=4); backcomb(hr, H, (-14, -36, .5, 1.))
    # braid down her back, a little to her right
    B = curve([(-.03, 1.13, -.225), (-.075, 1.02, -.255), (-.115, .86, -.275), (-.120, .66, -.275), (-.112, .47, -.262)], 8); ys = (1.0, .82, .64)
    def bw(P): a = step(1.10, 1.0, P[:, 1]); b = step(.86, .76, P[:, 1]); c = step(.68, .58, P[:, 1]); return {'head': 1 - a, 'braid1': a * (1 - b), 'braid2': b * (1 - c), 'braid3': c}
    for i in range(7):
        p, q = B[i], B[i + 1]; d = nrm(q - p); r = [.056, .064, .066, .063, .058, .052, .046][i]
        for s in (1, -1): hr.lock([p + A(s * r * .75, .012, .0), p * .6 + q * .4 + A(s * r * .80, .0, -r * .45), p * .15 + q * .85 + A(s * r * .15, -.008, -r * .50)], r * .78, r * .62, n=6, xyz=True, up=A(s * .55, 0, -1), wp=[(0, .35), (.4, 1), (.75, .85), (1, .3)], sec=9, amp=.12); hr.out[-1].w = bw(hr.out[-1].V)
        hr.out.append(lathe([(1e-6, -r * .8), (r * .8, -r * .3), (r * .8, r * .3), (1e-6, r * .8)], 8, c=(p + q) / 2, axis=d, col=shade(c0, .8), mat=HAIRM, w=bw, name='lock'))
    e = B[-1]; hr.out.append(lathe([(.030, -.016), (.036, -.010), (.036, .010), (.030, .016)], 10, c=e + A(0, .012, 0), axis=nrm(B[-2] - e), col='#c98a35', mat=(.4, .5, 0, 0), w=bw, name='hband'))
    for s in (-1, 0, 1): hr.lock([e + A(s * .010, 0, 0), e + A(s * .034, -.045, -.008), e + A(s * .022, -.10, 0), e + A(s * .004, -.145, .004)], .034, .026, n=6, xyz=True, up=A(s * .7, 0, -1), sec=9); hr.out[-1].w = bw(hr.out[-1].V)
    M += hr.out; M.append(blob(H.skull, H.front(0, 1.325)[0], .0105, .0015, 10, col='#c81e2c', mat=(.5, 0, 0, 0), w='head', name='bindi'))
    x = .236 * 1.05 + .016
    for s in (1, -1): c = A(s * x, 1.122, -.012); M += [lathe([(.0, .013), (.011, .010), (.012, .0), (.009, -.004)], 9, c=c, axis=(0, 1, 0), col='#e8b64c', mat=GOLD, w='head', name='jhumka'), lathe([(.004, .004), (.013, -.008), (.019, -.024), (.020, -.030), (.012, -.030), (.0, -.034)], 10, c=c + A(0, -.008, 0), axis=(0, 1, 0), col='#e0a63c', mat=GOLD, w='head', name='jhumka')]
    return M, [X('braid1', 'head', (-.04, 1.09, -.23), 'hair', 200, 16, .30), X('braid2', 'braid1', B[2] * .4 + B[3] * .6 * 1 + A(0, .06, 0), 'hair', 150, 12, .35), X('braid3', 'braid2', B[4], 'hair', 120, 10, .40), X('drape', 'chest', (.13, .90, -.10), 'cloth', 120, 11, .30)], dict(H=H, brow=c0, signature='tablet', props=dict(tablet='folder'), **SIZE(T))
# ------------------------------------------------------------------------------------------------ 7
def polo(T, col, r=.082):
    out = collar(col, r=r, y=.944, gap=20, point=.050, flare=.034, h=.036, mat=KNIT); out.append(panel(T.body, [(-.020, .925, .14), (-.020, .87, .15), (-.018, .80, .16)], [(.020, .925, .14), (.020, .87, .15), (.018, .80, .16)], 6, 3, .0005, .003, w=T.w, col=shade(col, .9), mat=KNIT, name='placket'))
    for y in (.895, .845): p = project(T.body, A(0, y, .16)[None], .0035); out.append(button(p[0], nrm(grad(T.body, p))[0], .0065, '#c9b48a', T.w))
    return out
def uncle():
    H = Head(w=1.05, jaw=2.2, d=1.03, ears=1.12); skin = SK['tan']; M = H.mesh(skin, 1400, nose=1.) + neck(skin, .078); T = Top(body(1.12, 1.10, .055), [(-.05, .038), (0, .054), (.05, .078), (.10, .092), (.15, .100), (.21, .102), (.25, .102)], hem=.556); T.end = .185; T.soft(1.2); rolled(T, 0, .022, .004); nv = '#363b52'
    c = A(0, .64, .10); body_ = T.mesh(nv, 1700, KNIT); T.tuck = (.190, .166, .012); M += [bellywt(m, c, (.15, .12, .14)) for m in body_]; M += polo(T, nv, .088); M += hands(skin, bare=.15, fat=1.18); L = Trousers(waist=(.196, .172), hip=(.204, .168), leg=((.44, .106), (.275, .102), (.12, .100)), out=.022, spread=.012, hem=.090, top=.578, z=.012).soft(1.3); L.pressed().cuff(.044, .009); M += L.mesh('#4d3f3d', 1450); M += belt(L, .556, .020, '#241819', '#d2cfc8', bw=.032); M += shoes('#33201c', '#171012')
    M += watch('R', '#1b1a1f', '#2b2a31', '#15161c', t=.345, r=.050, bezel='#c9a45c', k=1.15); M += glasses(H, '#121116', lens='#1a1a22', w=.074, h=.044, x=.086, y=1.258, sq=.30, th=.0105, off=.030, taper=.05)
    gy = '#8d8a92'; mo = Hair(H, '#6f6c75', '#8f8c95'); 
    for s in (1, -1): p = H.front(np.array([s * .004, s * .040, s * .078, s * .100]), np.array([1.186, 1.176, 1.152, 1.142]), np.array([.028, .034, .024, .012])); mo.lock(p, .030, .022, n=9, xyz=True, up=A(s * .2, .2, 1), wp=[(0, .8), (.35, 1.05), (.7, .72), (1, .12)], sec=11, amp=.12)
    M += mo.out; hr = Hair(H, gy, '#a9a6ae'); hr.cap(.012, .010, 54, 24, -36, 260, col='#77747d'); nape(hr, .060, .016, -36, (118, 138, 158, 176), .018)
    for i, x in enumerate(np.linspace(-62, 62, 8)): k = 1 - (abs(x) / 62) ** 2; hr.lock([(x, 45 - 6 * abs(x) / 62, .002), (x * 1.04, 58, .030 + .026 * k), (x * 1.25, 76, .036 + .022 * k), (180 - x * .9 if x > 0 else -180 - x * .9, 66, .034), (180 - x * .7 if x > 0 else -180 - x * .7, 36, .024), (180 - x * .7 if x > 0 else -180 - x * .7, 10, .010)], .056, .019, n=10, wp=[(0, .7), (.2, 1), (.7, 1), (.9, .6), (1, .1)], sec=9, amp=.12) if abs(x) < 45 else hr.lock([(x, 42, .004), (x * 1.3, 48, .026), (x * 1.75, 40, .030), (x * 2.3, 20, .018)], .056, .017, n=8, **P_)
    for s in (1, -1): hr.lock([(s * 70, 36, .010), (s * 86, 32, .026), (s * 110, 22, .026), (s * 134, 8, .012)], .050, .018, n=7, **P_); hr.lock([(s * 72, 28, .008), (s * 92, 17, .022), (s * 112, 8, .022), (s * 130, -6, .010)], .036, .016, n=7, **P_); hr.lock([(s * 74, 28, .010), (s * 74, 13, .018), (s * 72, 1, .014), (s * 69, -9, .001)], .030, .013, n=6, **P_)
    for a in (-160, -132, -106, 106, 132, 160): hr.lock([(a * .7, 72, .034), (a * .9, 56, .040), (a, 34, .032), (a * 1.02, 12, .016)], .056, .019, n=8, **P_)
    M += hr.out; return M, [X('belly', 'spine', (0, .64, .08), 'belly', 320, 16, .05)], dict(H=H, eyes=False, brow='#77747d', mouth=dict(my=-.012), signature='mug', **SIZE(T))
# ------------------------------------------------------------------------------------------------ 8
def lazy():
    H = Head(w=1.03, jaw=2.0); skin = SK['light']; M = H.mesh(skin, 1250, under=.22, blush=.4) + neck(skin, .070); T = Top(body(1.14, 1.12, .060, hemw=.98), ARMS['knit'], hem=.482); T.end = .358; T.soft(1.6).band(.040, .004).cuffs(.036, .005); g = '#746d72'; c = A(0, .62, .10)
    M += [bellywt(m, c, (.16, .13, .15)) for m in T.mesh(g, 2400, KNIT)]; M += hood(g, '#4e494f', 1.05, 520); M += strings('#2b2830', T=T, l=.10, tip='#3a3640'); M += hands(skin); M += pixels(T.body, ['#######', '#.....#', '#.#.#.#', '#######'], .0, .800, .010, w=T.w, col='#3a3640', mat=(.6, 0, 0, 0))
    L = Trousers(waist=(.185, .160), hip=(.200, .160), leg=((.44, .106), (.275, .098), (.15, .084), (.11, .080)), out=.020, spread=.006, hem=.108, z=.010).soft(1.6); L.cuff(.032, .004); M += L.mesh('#211f27', 1400, mat=(.8, 0, 0, 0), fly=False); M += sneakers(upper='#d9d2d6', sole='#ffffff', accent='#5a4a9a', toe='#f3eff2', lace='#ffffff')
    hr = Hair(H, '#1f1a20', '#2a2229'); hr.cap(.016, .010, 54, 12, -38, 260); rs = np.random.RandomState(5)
    messy(hr, [(-66, -58, 20), (-40, -36, 33), (-14, -10, 38), (14, 16, 37), (40, 38, 31), (64, 56, 20)], .050, side=-6, tipout=.010, w=.062)
    # big soft rolls over the top, each curling a different way
    for i, (a, e) in enumerate([(-52, 40), (-30, 50), (-8, 47), (15, 50), (38, 44), (58, 36), (-62, 62), (-20, 70), (30, 70), (75, 58), (-100, 46), (100, 46), (-130, 62), (130, 62), (180, 72), (-150, 36), (150, 36), (180, 44), (-118, 20), (118, 20), (-165, 12), (165, 12)]):
        curl(hr, H, a + rs.uniform(-4, 4), e, .050 + .010 * (e > 45) + rs.uniform(-.004, .006), .046, .040, rs.uniform(0, 6.28), 8, 3.6, .030)
    M += hr.out; M += headphones(H, col='#1d1b22', ring='#26242c', pad='#121116', hairoff=.076, size=.086, gap=.012); return M, [X('belly', 'spine', (0, .62, .08), 'belly', 260, 13, .06)], dict(H=H, brow='#1f1a20', mouth=dict(mw=.013, mc=-.001), **SIZE(T))
# ------------------------------------------------------------------------------------------------ 9
def lapel(T, col, y0=.935, y1=.70, w0=.032, w1=.062, off=.004):
    out = []
    for s in (1, -1):
        x0 = np.array([.062, .056, .040, .022, .006]); y = np.array([y0, .89, .83, .765, y1]); wd = np.array([w0 * .6, w0 * 1.2, w1, w1 * .72, .006]); lf = [(s * a, b, .15) for a, b in zip(x0, y)]; rt = [(s * (a + w), b + .012 * (w > w1 * .9), .13) for a, b, w in zip(x0, y, wd)]; out.append(panel(T.body, lf, rt, 9, 3, off, .006, w=T.w, col=shade(col, 1.10), mat=CLOTH, name='lapel'))
    return out
def hr_():
    H = Head(jaw=1.3); skin = SK['wheat']; M = H.mesh(skin, 1350, blush=.36) + neck(skin, .058); I = Top(body(.84, .86), [(-.05, .03), (.02, .03), (.05, .03)], hem=.52, neckY=.94); I.end = .0; M += I.mesh('#f0ebf2', 560, name='tee'); M += collar('#f4f0f6', r=.070, y=.945, gap=28, point=.050, flare=.036, h=.032)
    T = Top(body(.97, .98, hemw=1.10), ARMS['blazer'], hem=.465, neckY=.95); T.end = .366; T.soft(1.1); pu = '#55306f'; T.extra += [([(.17, .62, .05), (.13, .60, .11), (.06, .605, .14)], -.006, .016)]
    def cut(P, d): y = P[:, 1]; w = np.interp(y, [.46, .55, .66, .70, .80, .95], [.055, .020, .003, .010, .040, .066]); d = smax(d, -(T.torso(P) + .014), .004); return smax(d, -np.maximum(np.abs(P[:, 0]) - w, -P[:, 2] + .02), .010)
    M += T.mesh(pu, 2300, cut=cut); M += lapel(T, pu); M += hands(skin); p = project(T.body, A(.014, .665, .15)[None], .003); M.append(button(p[0], nrm(grad(T.body, p))[0], .009, '#2c1546', T.w))
    for s in (1, -1): M.append(panel(T.body, [(s * .070, .560, .14), (s * .160, .552, .08)], [(s * .070, .536, .14), (s * .160, .528, .08)], 5, 2, .001, .004, w=T.w, col=shade(pu, .9), mat=CLOTH, name='flap'))
    M.append(T.strap([(-.075, .945, -.045), (-.070, .955, 0), (-.055, .93, .06)], .016, .006, 6, .004, col=shade(pu, 1.1), mat=CLOTH, name='lapel')); M.append(T.strap([(.075, .945, -.045), (.070, .955, 0), (.055, .93, .06)], .016, .006, 6, .004, col=shade(pu, 1.1), mat=CLOTH, name='lapel')); M.append(T.strap([(-.076, .945, -.04), (-.05, .955, -.075), (0, .958, -.085), (.05, .955, -.075), (.076, .945, -.04)], .018, .007, 9, .004, col=shade(pu, 1.1), mat=CLOTH, name='lapel'))
    L = Trousers(waist=(.144, .118), hip=(.168, .130), leg=((.44, .088), (.275, .084), (.10, .092)), out=.004, spread=.014, hem=.062).pressed().soft(.9); M += L.mesh('#4e2b68', 1300, fly=False); M += shoes('#1f1a20', '#0f0d10', slim=.9); M += glasses(H, '#19171d', w=.066, h=.064, x=.082, y=1.240, sq=.92, th=.0068, off=.015)
    c0, tp = '#2e1c22', '#4b2c32'; hr = Hair(H, c0, tp); hr.cap(.016, .010, 58, 14, -34, 260)
    parted(hr, H, 30, 0, .054, .052, .028, 5); 
    hw = dict(bone='hair', y=(1.22, 1.02))
    for s in (1, -1):
        fall(hr, H, s, (72, 80), (22, 0), (.030, .036), (.292, 1.13, .040), (.258, 1.035, .075), (.285, .945, .050), (.245, .905, .070), w=.046, t=.026, n=12, **hw); fall(hr, H, s, (88, 98, 100), (70, 36, 6), (.030, .046, .050), (.318, 1.12, -.035), (.296, 1.02, -.010), (.318, .925, -.030), (.275, .880, -.010), w=.058, t=.030, n=12, **hw); fall(hr, H, s, (100, 118, 122), (76, 38, 6), (.030, .046, .050), (.268, 1.10, -.150), (.285, .99, -.125), (.260, .89, -.160), (.245, .83, -.125), w=.074, t=.032, n=12, **hw)
        fall(hr, H, s, (124, 142, 146), (78, 40, 6), (.030, .048, .052), (.165, 1.09, -.240), (.185, .97, -.215), (.160, .87, -.240), (.150, .80, -.200), w=.078, t=.034, n=13, bone='hairB', y=(1.22, 1.02)); fall(hr, H, s, (160, 168, 170), (80, 42, 6), (.030, .048, .052), (.055, 1.08, -.272), (.075, .96, -.244), (.050, .86, -.264), (.060, .78, -.225), w=.078, t=.034, n=13, bone='hairB', y=(1.22, 1.02))
    M += hr.out; M += hoops(H, .022, 1.128, .0036); return M, [X('hairL', 'head', (.24, 1.19, -.04), 'hair', 210, 16, .22), X('hairR', 'head', (-.24, 1.19, -.04), 'hair', 210, 16, .22), X('hairB', 'head', (0, 1.19, -.20), 'hair', 210, 16, .22)], dict(H=H, brow=c0, mouth=dict(brow=1, by=.010, ba=-.06, bc=.4), signature='tablet', **SIZE(T))
# ------------------------------------------------------------------------------------------------ 10
def survivor():
    H = Head(jaw=1.7); skin = SK['wheat']; M = H.mesh(skin, 1350, under=.34, uv=STUB) + neck(skin, .066); T = Top(body(.98), [(-.05, .032), (0, .046), (.05, .068), (.10, .084), (.17, .093), (.225, .094), (.26, .094)], hem=.545); T.end = .228; T.soft(1.9); rolled(T, 0, .050, .009); W = '#d9d1d5'
    T.tuck = (.152, .124, 0); M += T.mesh(W, 2100); M += collar(W, r=.080, y=.940, gap=26, point=.052, flare=.040, h=.034); M += shirtfront(T, W, buttons=2, x=.052, y0=.90); M += hands(skin, bare=.19, fat=1.0); M += tie(T, '#46327e', y0=.905, y1=.615, w=.038, skew=.012); st = lambda x, y, r, q=1.: blob(T.body, project(T.body, A(x, y, .15)[None])[0], r, .0022, 8, q, col='#c69a66', mat=CLOTH, w=T.w, name='stain'); M += [st(-.085, .77, .014, 1.3), st(-.102, .745, .008), st(-.082, .70, .010, .7), st(-.094, .665, .013, 1.2)]
    # one shirt tail hanging out over the belt
    L = Trousers(waist=(.158, .130), hip=(.180, .140), leg=((.44, .096), (.275, .092), (.12, .094)), out=.014, spread=.012, hem=.090).pressed().soft(1.6); L.cuff(.042, .009); M += L.mesh('#3a3432', 1450); M += belt(L, col='#231a18', buckle='#cbb184'); M += shoes('#33211d', '#171011'); B = lambda P: smin(T.body(P), L.body(P), .02); M.append(panel(B, [(.050, .62, .15), (.045, .55, .15), (.050, .47, .14)], [(.125, .62, .10), (.125, .55, .11), (.100, .495, .13)], 7, 5, .014, .006, w=lambda P: wbody(P), col=W, mat=CLOTH, name='tail'))
    b, piv = shoulderbag(T, 1, '#5a3426', '#4a2a20', y=.500, k=1.12); M += b; hr = Hair(H, '#231c24'); hr.cap(.014, .010, 54, 12, -36, 260)
    messy(hr, [(-66, -62, 18), (-46, -46, 30), (62, 56, 16), (44, 42, 27)], .056, lift=.006, side=-14, tipout=.010, w=.056)
    for a0, a1, e in [(-30, -34, 36), (-6, -18, 39), (14, 26, 38), (34, 36, 33)]: hr.lock([(a0 * 1.2, 84, .060), (a0, 66, .082), (a1, 50, .064), (a1 * 1.15, e, .014)], .054, .021, n=9, **P_)
    for a, e in ((-120, 50), (-150, 66), (130, 55), (170, 60), (-90, 60)): hr.lock([(a * .85, 80, .055), (a, e + 6, .070), (a * 1.05, e - 12, .066), (a * 1.08, e - 30, .072)], .046, .020, n=7, **P_)
    M += hr.out; M.append(blob(H.skull, H.front(-.150, 1.262)[0], .0085, .003, 8, .55, col='#d6ecff', mat=(.05, 0, 0, 0), w='head', name='sweat')); return M, [X('bag', 'chest', piv, 'bag', 120, 10, .40), X('tie', 'chest', T.tie - A(0, .06, 0), 'cloth', 90, 9, .30)], dict(H=H, brow='#231c24', mouth=dict(mw=.020, mc=-.002, top=.10), **SIZE(T))
# ------------------------------------------------------------------------------------------------ 11
def intern():
    H = Head(jaw=1.2); skin = SK['rosy']; M = H.mesh(skin, 1350, blush=.45) + neck(skin, .058); T = Top(body(.94, .95), ARMS['knit'], hem=.50); T.end = .362; T.soft(1.5).band(.040, .004).cuffs(.038, .005); pk = '#e08fb4'
    vneck = lambda P, d: smax(d, -smax(np.abs(P[:, 0]) * .9 + (.872 - P[:, 1]) * .62, -P[:, 2] + .02, .004), .006); I = Top(body(.90, .91), [(-.05, .03), (.02, .03), (.05, .03)], hem=.80); I.end = .0; M += I.mesh('#efeaf4', 330, name='tee'); M += T.mesh(pk, 2200, KNIT, cut=vneck); M += collar('#f3eff7', r=.074, y=.945, gap=18, point=.046, flare=.038, h=.036); M += hands(skin)
    L = Trousers(waist=(.144, .118), hip=(.170, .132), leg=((.44, .090), (.275, .086), (.10, .090)), out=.006, spread=.014, hem=.078).pressed().soft(.9); M += L.mesh('#3a3946', 1350, mat=(.75, 0, 0, 0)); M += shoes('#2a1d20', '#141014', slim=.92, strap='#5a3a32'); M += lanyard(T, '#6a45bd', y=.745, off=.007, cuv=CARD, card_k=1.2)
    M += backpack(T, '#c98aa4', '#8a7078', '#6e5660', k=.98, z=-.205, y=.705, zipc='#f4dbe6'); ch = A(-.150, .640, -.245); M.append(tube([ch + A(0, .070, .01), ch + A(0, .035, 0)], .003, 5, col='#d8b25c', mat=GOLD, w='charm', name='ring')); r = rabbit(A(0, 0, 0), 1.25)
    a = -2.2; Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    for m in r: m.xform(Ry, ch + A(-.02, -.01, 0))
    M += r; c0, tp = '#2c1a2c', '#4a2c50'; hr = Hair(H, c0, tp); hr.cap(.014, .010, 58, 14, -34, 260)
    parted(hr, H, 18, -6, .040)
    for s in (1, -1):
        fall(hr, H, s, (66, 72), (12, -8), (.024, .022), (.222, 1.09, .085), (.196, .99, .125), (.178, .89, .150), (.160, .81, .146), w=.036, t=.018, n=11, bone='hair', y=(1.16, .98))
        for a, x, z in ((104, .285, -.075), (128, .245, -.175), (152, .150, -.245), (174, .048, -.275)): fall(hr, H, s, (a * .9, a, a, a), (78, 50, 24, 0), (.024, .038, .042, .044), (x, 1.08, z), (x * .97, .97, z * 1.03), (x * 1.10, .86, z * 1.05), (x * .92, .77, z * .97), w=.070, t=.030, n=13, bone='hair' if a < 130 else 'hairB', y=(1.18, .98))
    M += hr.out; M += headphones(H, col='#dfd8e2', ring='#e8e2ea', pad='#b9b0be', hairoff=.062, size=.084, gap=.018, bandcol='#e6e0e8', logo='#c9bcd8'); return M, [X('hairL', 'head', (.22, 1.15, -.04), 'hair', 200, 15, .24), X('hairR', 'head', (-.22, 1.15, -.04), 'hair', 200, 15, .24), X('hairB', 'head', (0, 1.15, -.20), 'hair', 200, 15, .20), X('pack', 'chest', (0, .86, -.13), 'bag', 220, 16, .10), X('charm', 'pack', ch + A(0, .070, .01), 'bag', 60, 4, .8), X('card', 'chest', T.card, 'cloth', 60, 6, .5)], dict(H=H, brow=c0, signature='phone', **SIZE(T))
# ------------------------------------------------------------------------------------------------ 12
def bro():
    H = Head(w=1.05, jaw=2.0, d=1.03, ears=1.10); skin = SK['tan']; M = H.mesh(skin, 1350, nose=.6, uv=STUB) + neck(skin, .080); I = Top(body(1.10, 1.10, .035), [(-.05, .03), (.02, .03), (.05, .03)], hem=.50, neckY=.935); I.end = .0; I.soft(.8); c = A(0, .64, .10); M += [bellywt(m, c, (.15, .13, .14)) for m in I.mesh('#dfdae2', 900, KNIT, name='tee')]
    T = Top(body(1.22, 1.20, .035, hemw=1.04), [(-.05, .042), (0, .058), (.05, .084), (.10, .100), (.15, .110), (.21, .114), (.26, .114)], hem=.455, neckY=.945); T.end = .195; T.soft(1.4); rolled(T, 0, .030, .003)
    def sleeve(V, N): q = absx(V); t = (q - POS['armL']) @ ARM; r = q - POS['armL'] - t[:, None] * ARM; return rect('shirt', np.abs(np.arctan2(r[:, 2], r @ nrm(A(.8, .6, 0)))) / np.pi * .55 + .1, t / .5 + .15)
    front = lambda V, N: rect('shirt', np.abs(np.arctan2(V[:, 0], V[:, 2])) / np.pi, (.96 - V[:, 1]) / .52)
    M += [twouv(m, front, sleeve, lambda V: T.torso(V) > T.arm(V) + .01) for m in T.mesh('#ffffff', 2400, cut=openfront(T, .075, .085, .013, y1=.455))]; M += collar('#4a4378', r=.094, y=.930, gap=40, drop=.030, point=.050, h=.040, flare=.044, n=21); M += hands(skin, bare=.14, fat=1.30, tris=620, uvR=None)
    def tat(V, N): q = V * A(-1, 1, 1); t = (q - POS['armL']) @ ARM; r = q - POS['armL'] - t[:, None] * ARM - A(0, 0, .006); a = np.arctan2(r[:, 2], r @ nrm(A(.8, .6, 0))); return rect('tattoo', .5 + (t - .272) / .13, .5 - (a - .75) / 2.0)
    for m in M:
        if m.name == 'hand' and m.V[:, 0].mean() < 0: m.U = tat(m.V, m.N)
    L = Trousers(waist=(.176, .150), hip=(.192, .152), leg=((.44, .108), (.275, .114), (.17, .116)), out=.026, spread=.012, hem=.150, top=.57, z=.010).soft(1.5); L.cuff(.052, .010).cargo(.300, .055, .058); M += L.mesh('#5a5a40', 1600); M += sneakers(upper='#4a4556', sole='#f6f2f4', accent='#b9a0c0', toe='#ece7ea', lace='#ffffff')
    M += [m for r in [((.44, .07), (.30, .068), (.20, .064), (.10, .052))] for m in legs(skin, r, 300)]; M += watch('L', '#17161b', '#1d1c23', '#0f1016', t=.342, r=.053, k=1.1)
    M += chainlink(I, [(-.085, .950, .02), (-.075, .915, .09), (-.03, .868, .13), (.03, .868, .13), (.075, .915, .09), (.085, .950, .02)], .0085, 20, '#f0b433', .009)
    M += capdome(H, '#33324a', -.17, 1.335, off=.040, brim=1, brimcol='#2b2a3e', blen=.165, droop=.040, bw=60, up=.34); M += glasses(H, '#121116', lens='#17171f', w=.074, h=.044, x=.086, y=1.250, sq=.30, th=.0105, off=.026, taper=.05)
    hr = Hair(H, '#2b2429'); hr.cap(.010, .006, 60, 20, -30, 340)
    for s in (1, -1): hr.lock([(s * 82, 30, .006), (s * 82, 12, .008), (s * 80, -2, .004)], .044, .008, n=5, **P_)
    M += hr.out; return M, [X('belly', 'spine', (0, .64, .08), 'belly', 320, 16, .05)], dict(H=H, eyes=False, brow='#2b2429', mouth=dict(mw=.022, mc=-.003), **SIZE(T))
# ------------------------------------------------------------------------------------------------ things in the hand
def props():
    """built around the origin in hand space: x along the fingers, y towards the thumb, z out of the palm (left hand)"""
    out = []; Rm = np.stack([HD, HZ, HN], 1)
    def mug():
        a = np.linspace(0, 2 * np.pi, 25)[:-1]; r = .062; P = [(r * .86, -.066), (r, -.058), (r * 1.02, 0), (r * 1.02, .067), (r * .98, .072), (r * .90, .067), (r * .88, .042), (0, .041)]; m = lathe(P, 24, col='#f7f3f8', mat=(.22, 0, 0, 0)); 
        an = np.arctan2(-m.V[:, 0], -m.V[:, 2]); m.U = np.where((np.hypot(m.V[:, 0], m.V[:, 2]) > r * .95)[:, None], rect('mug', .5 + an / 1.95, .5 - m.V[:, 1] / .098), 2 / 512); inn = (np.hypot(m.V[:, 0], m.V[:, 2]) < r * .885) & (m.V[:, 1] > .040); m.C[inn] = hexc('#4a2c1c')
        h = tube(curve([(-r * .9, .040, 0), (-r - .036, .042, 0), (-r - .050, .004, 0), (-r - .036, -.036, 0), (-r * .9, -.040, 0)], 11), .0105, 7, col='#f7f3f8', mat=(.22, 0, 0, 0)); return [m, h]
    def cup():
        m = lathe([(.036, -.070), (.038, -.069), (.047, .048), (.048, .050)], 20, col='#efe2d2', mat=(.8, 0, 0, 0)); an = np.arctan2(m.V[:, 0], m.V[:, 2]); m2 = lathe([(.0375 + .0105 * k, -.069 + .117 * k) for k in np.linspace(.05, .98, 5)], 24, col='#efe2d2', mat=(.8, 0, 0, 0)); an = np.arctan2(m2.V[:, 0], m2.V[:, 2]); m2.V *= A(1.01, 1, 1.01); m2.U = rect('heart', .5 + an / 1.25, .5 - (m2.V[:, 1] + .006) / .052)
        return [m, m2, lathe([(.048, .046), (.052, .048), (.052, .060), (.047, .063), (.046, .074), (.041, .077), (.040, .073), (0, .072)], 20, col='#fbf8fa', mat=(.35, 0, 0, 0))]
    def slab(h, r, col, scr=None, back=None, cam=False, mat=(.3, 0, 0, 0), tris=220):
        f = lambda P: box(P, (0, 0, 0), h, r); M = [sdf(f, -A(*h) - .01, A(*h) + .01, tris, h=.0032, eps=.0012, col=col, mat=mat)]
        if scr: x, y = h[0] - .004, h[1] - .004; g = grid(np.array([[(-x, y, h[2] + .0006), (x, y, h[2] + .0006)], [(-x, -y, h[2] + .0006), (x, -y, h[2] + .0006)]]), False, col='#ffffff', mat=(.12, 0, 0, 0)); g.U = rect('screen', np.array([0, 1, 0, 1]), np.array([0, 0, 1, 1])); 
        if scr and g.N[0, 2] < 0: g.F = g.F[:, ::-1]; g.N = -g.N
        if scr: M.append(g)
        if cam: M += [lathe([(.007, 0), (.007, .003), (.005, .0035), (0, .003)], 10, c=(h[0] * .5 * sx, h[1] * .72 + dy, -h[2]), axis=(0, 0, -1), col='#15141a', mat=(.2, 0, 0, 0)) for sx, dy in ((1, 0), (1, -.018))]
        return M
    q = lambda *c: dict(bone='handL', pos=[float(v) for v in fromhand(A(*c)) - POS['handL']])
    from mathutils import Matrix
    def quat(xv, yv): xv, yv = nrm(xv), nrm(yv); zv = np.cross(xv, yv); m = Matrix(np.stack([xv, yv, zv], 1).tolist()); k = m.to_quaternion(); return [k.x, k.y, k.z, k.w]
    # things stand on the thumb axis (mug, cup, tablet, folder) or lie along the fingers (phone); picture sides look out of the palm, or away from the body for the mug
    out.append(('mug', mug(), dict(q(.078, .004, .124), quat=quat(HN, HZ)))); out.append(('cup', cup(), dict(q(.066, .012, .092), quat=quat(-HN, HZ)))); out.append(('phone', slab(A(.043, .086, .0056), .005, '#8d93a8', True, cam=True), dict(q(.112, .004, .062), quat=quat(np.cross(HD, HN), HD))))
    out.append(('tablet', slab(A(.078, .108, .0060), .005, '#23222b', True, cam=True), dict(q(.095, .035, .046), quat=quat(np.cross(HZ, HN), HZ)))); out.append(('folder', slab(A(.066, .115, .0095), .007, '#23284a', None, mat=(.55, 0, 0, 0)) + [tube([(.066 * .8, -.10, .0105), (.066 * .8, .10, .0105)], .002, 4, col='#c9a45c', mat=GOLD)], dict(q(.085, .030, .048), quat=quat(np.cross(HZ, HN), HZ)))); return [], [], dict(props=out)
CASTF = dict(fresher=fresher, gamer=gamer, achiever=achiever, fashionista=fashionista, corporate=corporate, traditional=traditional, uncle=uncle, lazy=lazy, hr=hr_, survivor=survivor, intern=intern, bro=bro, props=props)
