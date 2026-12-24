"""Shared wardrobe and body: every function returns a list of Mesh"""
from lib import *
SKINM = (.56, 0, 1, 0); CLOTH = (.88, 0, 0, 0); KNIT = (.95, 0, 0, 0); LEATHER = (.42, 0, 0, 0); PLASTIC = (.32, 0, 0, 0); RUBBER = (.6, 0, 0, 0); HAIRM = (.5, 0, 0, 1); GOLD = (.24, 1, 0, 0); STEEL = (.3, .9, 0, 0); GLASS = (.08, 0, 0, 0)
HC = A(0, 1.27, 0)
# ---------------- head ----------------
class Head:
    """egg-shaped head; w, jaw, d change its proportions"""
    def __init__(s, w=1., jaw=1., d=1., ears=1., muzzle=.012): s.w, s.jaw, s.dp, s.ears, s.mz = w, jaw, d, ears, muzzle
    def skull(s, P, off=0.):
        q = P - HC; t = np.clip(q[:, 1] / .26, -1.2, 1.2); wide = (1 + .055 * s.jaw * step(.35, -.55, t) - .05 * step(0, 1.1, t)); a = (.236 * s.w * wide + off); c = (.232 * s.dp * (1 + .03 * s.jaw * step(.4, -.5, t)) + off + s.mz * step(-.02, .15, q[:, 2]) * step(.5, -.4, t)); b = .262 + off
        x, y, z = np.abs(q[:, 0]) / a, np.abs(q[:, 1]) / b, np.abs(q[:, 2]) / c; e = np.where(q[:, 1] < 0, 2.95, 2.15); r = (x ** 2.12 + z ** 2.12) ** (1 / 2.12); k = (r ** e + y ** e) ** (1 / e); return (k - 1) * .235
    def ear(s, P):
        q = absx(P) - A(.236 * s.w * (1 + .04 * s.jaw), 1.188, -.022); c, n = np.cos(.42), np.sin(.42); q = np.stack([q[:, 0] * c + q[:, 2] * n, q[:, 1], -q[:, 0] * n + q[:, 2] * c], 1); k = s.ears
        o = ell(q, (.018 * k, 0, 0), (.030 * k, .062 * k, .052 * k)); return smax(o, -ell(q, (.061 * k, .002, .006), (.026 * k, .042 * k, .034 * k)), .012)
    def f(s, P): return smin(s.skull(P), s.ear(P), .014)
    def at(s, az, el, off=0.):
        """point above the skull: az 0 = front, + = its left; degrees"""
        a, e = np.radians(az), np.radians(el); D = np.stack([np.sin(a) * np.cos(e), np.sin(e) + 0 * a, np.cos(a) * np.cos(e)], -1).reshape(-1, 3); lo, hi = np.zeros(len(D)), np.full(len(D), .5)
        for _ in range(24): m = (lo + hi) / 2; i = s.skull(HC + D * m[:, None]) < 0; lo = np.where(i, m, lo); hi = np.where(i, hi, m)
        return HC + D * (lo + np.broadcast_to(off, len(D)))[:, None]
    def front(s, x, y, off=0.):
        """point on the face at x, y"""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); x, y = x.ravel(), y.ravel(); lo, hi = np.zeros(len(x)), np.full(len(x), .32)
        for _ in range(24): m = (lo + hi) / 2; i = s.skull(np.stack([x, y, m], 1)) < 0; lo = np.where(i, m, lo); hi = np.where(i, hi, m)
        P = np.stack([x, y, lo], 1); return P + nrm(grad(s.skull, P)) * np.asarray(off).reshape(-1, 1) if np.any(off) else P
    def mesh(s, skin, tris=1500, blush=.3, nose=0, extra=None, under=0, uv=None):
        f = s.f
        if nose: g = f; f = lambda P: smin(g(P), ell(P, (0, 1.214, .272), (.036 * nose, .032 * nose, .040 * nose)), .02)
        if extra: g2 = f; f = lambda P: extra(P, g2(P))
        base = hexc(skin); red = base * A(1.0, .66, .60); dark = base * A(.80, .66, .62)
        def col(V, N):
            q = absx(V); c = np.broadcast_to(base, V.shape).copy(); b = blush * np.exp(-(((q - A(.135, 1.155, .19)) / A(.055, .038, .09)) ** 2).sum(1)); e = .5 * step(.225, .25, q[:, 0]) * step(.09, .0, np.abs(V[:, 1] - 1.188)) * (V[:, 2] < .06); e = e * (.6 + .5 * step(.035, .0, np.linalg.norm((V - A(0, 1.188, -.012))[:, 1:], axis=1)))
            n = .35 * nose * np.exp(-((V - A(0, 1.205, .29)) ** 2).sum(1) / .03 ** 2) if nose else 0; k = np.clip(b + e + n, 0, .8)[:, None]; c = c * (1 - k) + red * k
            if under: u = under * np.exp(-(((q - A(.082, 1.185, .22)) / A(.045, .014, .08)) ** 2).sum(1))[:, None]; c = c * (1 - u) + dark * u
            return c
        return [sdf(f, (-.37, .98, -.28), (.37, 1.56, .33), tris, h=.0065, col=col, mat=SKINM, w='head', uv=uv, name='head')]
def neck(skin, r=.062): return [lathe([(r * 1.25, 0), (r, .035), (r * .97, .07), (r, .11)], 14, c=(0, .90, -.004), col=skin, mat=SKINM, w=lambda P: blend(P[:, 1], [(.945, .025), (.99, .02)], ['chest', 'neck', 'head']), name='neck')]

# ---------------- hands and bare arms ----------------
HD = nrm(A(.6, -.8, .0)); HN = nrm(A(-.8, -.6, 0)); HZ = A(0, 0, 1)
def tohand(P, k=1.): q = (P - POS['handL']) / k; return np.stack([q @ HD, q @ HZ, q @ HN], 1)
def fromhand(p): p = np.asarray(p, float); return POS['handL'] + p[..., :1] * HD + p[..., 1:2] * HZ + p[..., 2:] * HN
def handf(P, k=1.12):
    q = tohand(P, k); d = smin(ell(q, (.045, 0, .002), (.05, .043, .025)), box(q, (.05, 0, .0), (.034, .040, .021), .018), .01)
    for i, v in enumerate((.031, .0105, -.0105, -.030)): L = (.0, .006, .003, -.006)[i]; d = smin(d, chain(q, [A(.07, v, .0), A(.098 + L, v * 1.04, .007), A(.106 + L, v * 1.0, .030)], [.0135, .0128, .0115]), .0035)
    return smin(d, chain(q, [A(.02, .030, .006), A(.05, .052, .018), A(.078, .046, .030)], [.017, .0145, .0125]), .008) * k
def hands(skin, bare=None, fat=1., tris=480, k=1.3, uvR=None):
    """bare = distance down the arm (metres from the shoulder) where skin starts to show"""
    a, e = POS['armL'], POS['foreL']; w = POS['handL']; base = hexc(skin)
    s0 = .30 if bare is None else bare; pts = [a + ARM * s0, a + ARM * .30, w + ARM * .02] if s0 < .295 else [a + ARM * s0, w + ARM * .02]
    def f(P):
        r = [(.058 if bare is not None else .036) * fat, .047 * fat, .036 * (fat * .5 + .5)] if len(pts) == 3 else [.034, .034]; t = (P - a) @ ARM; ax = np.linalg.norm(P - a - t[:, None] * ARM - np.clip((t - .2) / .2, 0, 1)[:, None] * A(0, 0, .012), axis=1); rr = prof([(0, .060 * fat), (.17, .060 * fat), (.27, .055 * fat), (.36, .038 * (fat * .6 + .4)), (.42, .034)], t)[:, 0] if bare is not None else np.full(len(P), .040)
        arm = smax(smax((ax - rr), s0 - t, .006), t - .42, .006); return smin(arm, handf(P, k), .014)
    def col(V, N): q = tohand(V, k); t = .38 * step(.075, .11, q[:, 0]) + .25 * np.exp(-((q - A(.075, 0, -.02)) ** 2 / A(.012, .04, .02) ** 2).sum(1)); t = t[:, None]; return base * (1 - t) + base * A(1, .72, .66) * t
    lo = np.minimum(a + ARM * s0, fromhand(A(.16, 0, .0))) - .095; hi = np.maximum(a + ARM * s0, fromhand(A(.16, 0, 0))) + .095
    m = sdf(f, lo, hi, tris + (240 if bare is not None else 0), h=.0036, eps=.0018, col=col, mat=SKINM, w=lambda P: warm(P, 'L'), name='hand'); r = m.flip()
    if uvR: r.U = uvR(r.V, r.N)
    return [m, r]

# ---------------- shoes ----------------
FS = 1.17; FO = A(.106, 0, -.012)
def big(f, k=FS): return lambda P: f((P - FO) / k + FO) * k
def foot2(P, l0, l1, r0, r1, bx=.006): return cap(P * A(1, 0, 1), A(.106, 0, l0), A(.106 + bx, 0, l1), r0, r1)
def sneakers(upper='#f1eef0', sole='#fbf9fb', accent='#c9c3cc', lace='#ffffff', toe=None, inner='#d8d2da', tris=1.):
    cx = .108
    def solef(P): d = foot2(P, -.04, .135, .058, .073); d = d + .010 * step(.0, .05, P[:, 1]) ; y = np.maximum(P[:, 1] - .046 - .012 * step(.10, .2, P[:, 2]), .001 - P[:, 1]); return smax(d, y, .010)
    def upf(P):
        t = ell(P, (cx + .004, .046, .120), (.068, .054, .088)); h = ell(P, (cx - .002, .06, -.03), (.055, .062, .062)); m = chain(P, [A(cx, .110, -.020), A(cx, .090, .035), A(cx + .002, .062, .09)], [.044, .047, .050]); d = smin(smin(t, h, .03), m, .03)
        d = smax(d, .02 - P[:, 1], .005); return smax(d, P[:, 1] - .122 + .25 * np.maximum(P[:, 2] - .03, 0), .012)
    def uf(P): return smax(upf(P), -ell(P, (cx, .130, -.024), (.034, .024, .038)), .008)
    def capf(P): return smax(upf(P) - .005, (.118 - P[:, 2]) + .25 * (P[:, 1] - .05), .008)
    W = lambda P: wfoot(P, 'L'); lo, hi = (0, -.01, -.16), (.24, .20, .28); T = lambda n: int(n * tris); SO, UF, CF, UP_ = big(solef), big(uf), big(capf), big(upf)
    out = [sdf(SO, lo, hi, T(200), h=.005, col=sole, mat=RUBBER, w=W, name='sole'), sdf(UF, lo, hi, T(400), h=.005, col=lambda V, N: np.where((np.linalg.norm(((V - FO) / FS + FO - A(cx, .128, -.024)) * A(1, .6, 1), axis=1) < .037)[:, None], hexc(inner), hexc(upper)), mat=(.7, 0, 0, 0), w=W, name='shoe')]
    if toe: out.append(sdf(CF, lo, hi, T(130), h=.005, col=toe, mat=(.62, 0, 0, 0), w=W, name='toecap'))
    # a side flash, heel tab, tongue and laces, all laid on the upper
    def lay(pts, w, t, c, n=9, off=.001): p = project(UP_, (curve(pts, n) - FO) * FS + FO, off * FS); w, t = w * FS, t * FS; u = grad(UP_, p); ww = w * np.sqrt(np.clip(1 - np.abs(np.linspace(-1, 1, n)) ** 6, .03, 1)); return sweep(p, ww, t, u, RSEC(.35), col=c, mat=(.75, 0, 0, 0), w=W, name='lay')
    for s in (1, -1): out.append(lay([(cx + s * .06, .055, -.005), (cx + s * .062, .072, .035), (cx + s * .058, .095, .05)], .012, .004, accent, 5))
    out.append(lay([(cx, .155, .02), (cx, .115, .055), (cx, .085, .09)], .026, .006, upper, 5))
    for i in range(4): z = .034 + i * .019; y = .135 - i * .016; out.append(lay([(cx - .034, y - .012, z - .002), (cx - .015, y + .02, z + .004), (cx + .015, y + .02, z + .004), (cx + .034, y - .012, z - .002)], .0066, .0050, lace, 6, .006))
    return out + [m.flip() for m in out]
def shoes(col='#2a1c1c', sole='#171013', tall=1., slim=1., tris=1., strap=None):
    """plain leather shoes: loafers and lace-ups; tall < 1 gives flats"""
    cx = .107; W = lambda P: wfoot(P, 'L'); lo, hi = (0, -.01, -.16), (.24, .20, .28); T = lambda n: int(n * tris)
    def solef(P): d = foot2(P, -.04, .13, .050 * slim, .064 * slim); return smax(d, np.maximum(P[:, 1] - .026, .001 - P[:, 1]), .006)
    def upf(P):
        d = smin(ell(P, (cx + .005, .036, .115), (.062 * slim, .050 * (.6 + .4 * tall), .090)), ell(P, (cx - .002, .05, -.03), (.049 * slim, .058 * tall, .060)), .035)
        if tall > .7: d = smin(d, chain(P, [A(cx, .105, -.018), A(cx, .085, .03), A(cx + .003, .055, .09)], [.040, .043, .046]), .03)
        d = smax(d, .018 - P[:, 1], .004); return smax(d, P[:, 1] - (.120 if tall > .7 else .072) + .3 * np.maximum(P[:, 2], 0), .010)
    def uf(P): d = upf(P); return d if tall > .7 else smax(d, -ell(P, (cx, .085, -.005), (.038, .045, .060)), .008)
    SO, UF, UP_ = big(solef), big(uf), big(upf)
    out = [sdf(SO, lo, hi, T(170), h=.005, col=sole, mat=RUBBER, w=W, name='sole'), sdf(UF, lo, hi, T(420), h=.005, col=col, mat=(.34, 0, 0, 0), w=W, name='shoe')]
    p = project(UP_, (curve([(cx - .045, .062, .062), (cx - .02, .1, .058), (cx + .025, .1, .058), (cx + .052, .062, .062)], 9) - FO) * FS + FO, .001); out.append(sweep(p, .016 if strap else .008,   .004, grad(UP_, p), RSEC(.35), col=strap or shade(col, 1.5), mat=(.36, 0, 0, 0), w=W, name='strap'))
    return out + [m.flip() for m in out]

# ---------------- trousers ----------------
class Trousers:
    def __init__(s, waist=(.138, .112), hip=(.158, .125), leg=((.44, .088), (.275, .082), (.12, .080)), top=.575, hem=.105, out=.006, z=0., p=2.3, spread=.0): s.waist, s.hip, s.leg, s.top, s.hem, s.o, s.z, s.p, s.spread = waist, hip, leg, top, hem, out, z, p, spread; s.extra = []; s.R = []
    def cx(s, y): return .100 + s.o + s.spread * step(.45, .12, y)
    def legf(s, P, off=0.):
        q = absx(P); y = q[:, 1]; r = prof(sorted(s.leg), y)[:, 0] + off; cz = np.interp(y, [.075, .275, .475], [-.008, .008, 0]); x = q[:, 0] - s.cx(y); z = q[:, 2] - cz; return ((np.abs(x) ** 2.2 + np.abs(z) ** 2.2) ** (1 / 2.2) - r)
    def body(s, P, off=0.):
        h = loftY(P, [(.30, .12, .09, 0), (.40, s.hip[0] * .97, s.hip[1] * .95, s.z), (.47, *s.hip, s.z), (.56, *s.waist, s.z), (.62, s.waist[0] * .98, s.waist[1] * .98, s.z)], s.p) - off; h = smax(h, .405 - P[:, 1], .05)
        l = smax(s.legf(P, off), P[:, 1] - .47, .04); return smin(l, h, .035)
    def f(s, P): d = s.body(P); q = absx(P); d = folds(q, d, s.extra); d = smax(d, s.hem - P[:, 1], .008); d = smax(d, P[:, 1] - s.top, .008); [d := g(P, q, d) for g in s.R]; return d
    def pressed(s): s.R.append(lambda P, q, d: d - .006 * np.exp(-((q[:, 0] - s.cx(P[:, 1])) / .009) ** 2) * step(.0, .05, np.abs(q[:, 2])) * step(.50, .42, P[:, 1])); return s
    def soft(s, k=1.):
        """a few big folds: hip creases, knees, stacking above the hem"""
        c = s.cx(.3); s.extra += [([(.085, .455, .13), (.13, .47, .12), (.18, .50, .08)], -.005 * k, .014), ([(c - .06, .31, .09), (c, .295, .1), (c + .07, .315, .06)], .006 * k, .016), ([(c - .07, .19, .08), (c, .175, .095), (c + .08, .195, .05)], .006 * k, .016), ([(c - .06, .27, -.08), (c, .285, -.09), (c + .07, .265, -.05)], -.007 * k, .014), ([(c + .085, .40, .0), (c + .08, .36, .05), (c + .02, .33, .1)], .005 * k, .015)]; return s
    def cuff(s, h=.045, t=.010):
        def g(P, q, d): y = P[:, 1]; b = s.legf(P, t); return smin(d, smax(smax(b, y - s.hem - h, .008), s.hem - .004 - y, .008), .003)
        s.R.append(g); return s
    def cargo(s, y=.29, h=.062, w=.052, z=.0):
        def g(P, q, d):
            b = s.legf(P); x = q[:, 0] - s.cx(.3); side = np.maximum(np.abs(q[:, 2] - z) - w, .02 - x); p = smax(smax(b - .017, side, .010), np.abs(q[:, 1] - y) - h, .010); fl = smax(smax(b - .025, side - .005, .008), np.abs(q[:, 1] - y - h + .014) - .021, .007); return smin(smin(d, p, .004), fl, .003)
        s.R.append(g); return s
    def mesh(s, col, tris=1600, fly=True, seams=None, mat=CLOTH, uv=None):
        r = max(x[1] for x in s.leg); X = max(s.hip[0] + .03, s.cx(.12) + r + .045); Z = max(s.hip[1], r) + .045
        out = [sdf(s.f, (-X, s.hem - .02, -Z + min(s.z, 0)), (X, s.top + .02, Z + max(s.z, 0)), tris, h=.0055, eps=.0025, col=col, mat=mat, w=wleg, name='trousers', uv=uv)]
        c = seams or shade(col, .62)
        if fly:
            p = project(s.f, curve([(.012, .568, .12), (.012, .53, .13), (.012, .50, .13)], 5), .0004); out.append(sweep(p, .0022, .0016, grad(s.f, p), n=4, col=c, mat=mat, w=wleg, name='seam'))
            for a in (1, -1): q = project(s.f, curve([(a * .085, .568, .10), (a * .10, .515, .11), (a * .155, .485, .05)], 7), .0008); out.append(sweep(q, .003, .0022, grad(s.f, q), n=4, col=c, mat=mat, w=wleg, name='seam'))
        return out
def belt(T, y=.565, h=.017, col='#241a1a', buckle='#c8a860', off=.006, bw=.028):
    a = np.linspace(0, 2 * np.pi, 33)[:-1]; f = lambda P: T.body(P); p = project(f, np.stack([np.sin(a) * .15, np.full(32, y), np.cos(a) * .12], 1), off); p[:, 1] = y; W = lambda P: blend(P[:, 1], [(.60, .06)], ['hips', 'spine'])
    out = [sweep(p, h, .006, grad(f, p) * A(1, 0, 1), RSEC(.3), closed=True, col=col, mat=LEATHER, w=W, name='belt')]
    if buckle:
        z = project(f, A(0, y, .14)[None], off)[0, 2]; e = .8; t = np.linspace(0, 2 * np.pi, 21)[:-1]; c, s = np.cos(t), np.sin(t); P = np.stack([np.sign(c) * np.abs(c) ** .35 * bw, y + np.sign(s) * np.abs(s) ** .35 * h * 1.15, np.full(20, z + .008)], 1); out.append(sweep(P, .0052, .0042, A(0, 0, 1), n=6, closed=True, col=buckle, mat=GOLD, w=W, name='buckle')); out.append(tube([(-.004, y, z + .009), (bw, y, z + .010)], .003, 5, col=buckle, mat=GOLD, w=W, name='pin'))
        for x in (-.075, .075, -.115, .115): q = project(f, A(x, y, .1)[None], off + .007); g = nrm(grad(f, q)); out.append(sweep(np.vstack([q + A(0, .024, 0), q, q - A(0, .024, 0)]), .0085, .003, np.repeat(g, 3, 0), RSEC(.3), col=shade(col, 1.5), mat=CLOTH, w=W, name='loop'))
    return out

# ---------------- tops ----------------
class Top:
    """torso and sleeves in one soft piece"""
    def __init__(s, body, sleeve, hem=.485, neckY=.955, k=.055, p=2.35, bend=0.): s.keys, s.sl, s.hem, s.ny, s.k, s.p = body, sleeve, hem, neckY, k, p; s.extra = []; s.R = []; s.tuck = None; s.off = 0.; s.end = sleeve[-1][0]; s.open = None
    def torso(s, P): d = loftY(P, s.keys, s.p); return smax(d, P[:, 1] - s.ny, .01)
    def arm(s, P):
        q = absx(P); t = (q - POS['armL']) @ ARM; v = q - POS['armL'] - t[:, None] * ARM - np.clip((t - .2) / .2, 0, 1)[:, None] * A(0, 0, .012); r = prof(s.sl, t)[:, 0]; v = v + nrm(A(.8, .6, 0)) * (.024 * np.exp(-((t - .02) / .085) ** 2))[:, None]; a = np.linalg.norm(v, axis=1) - r; return np.where(t < 0, np.linalg.norm(q - POS['armL'] + nrm(A(.8, .6, 0)) * .024, axis=1) - r, a)
    def body(s, P): return smin(s.torso(P), s.arm(P), s.k)
    def f(s, P):
        q = absx(P); t = (q - POS['armL']) @ ARM; d = folds(q, smin(s.torso(P), smax(s.arm(P), t - s.end, .008), s.k), s.extra); d = smax(d, np.where(s.torso(P) < .02, s.hem - P[:, 1], -1.), .010)
        if s.tuck: w_, d_, z_ = s.tuck; d = smax(d, loftY(P, [(.3, w_, d_, z_), (.7, w_, d_, z_)], 2.3) - .5 * step(.582, .66, P[:, 1]), .008)
        for g in s.R: d = g(P, q, t, d)
        return d
    def t(s, P): return (absx(P) - POS['armL']) @ ARM
    def band(s, h=.038, off=.004, y=None):
        """a ribbed hem: slightly fuller cloth gathered into a snug band"""
        def g(P, q, t, d): y = P[:, 1]; b = smax(smax(s.torso(P) - off, y - s.hem - h, .007), s.hem - .003 - y, .007); return smin(d, b, .0035)
        s.R.append(g); return s
    def cuffs(s, h=.035, off=.004, r=None):
        def g(P, q, t, d): a = s.arm(P) - off if r is None else s.arm(P) + (prof(s.sl, t)[:, 0] - r); b = smax(smax(a, s.end - h - t, .007), t - s.end - .004, .007); return smin(d, b, .0035)
        s.R.append(g); return s
    def pouch(s, y0=.52, y1=.645, w=.105, t=.011):
        def g(P, q, tt, d): y = P[:, 1]; ww = w - .055 * step(y0 + .03, y1, y); b = smax(smax(smax(s.torso(P) - t, q[:, 0] - ww, .009), np.maximum(y - y1, y0 - y), .009), -P[:, 2], .01); return smin(d, b, .003)
        s.R.append(g); return s
    def soft(s, k=1.):
        a = lambda t, x, z: POS['armL'] + ARM * t + nrm(A(.8, .6, 0)) * x + A(0, 0, z)
        s.extra += [([a(.13, -.07, .02), a(.17, -.03, .07), a(.15, .05, .06)], .008 * k, .015), ([a(.22, -.07, .03), a(.215, -.02, .075), a(.23, .06, .05)], -.008 * k, .014), ([a(.29, -.06, .03), a(.27, .0, .075), a(.29, .065, .03)], .009 * k, .015), ([(.15, .80, .08), (.11, .76, .12), (.05, .745, .13)], .006 * k, .018), ([(.16, .62, .06), (.12, .585, .1), (.05, .575, .13)], .007 * k, .018), ([(.16, .60, -.06), (.08, .57, -.11), (.0, .565, -.12)], .006 * k, .018), ([a(.2, -.05, -.05), a(.21, 0, -.075), a(.19, .05, -.05)], .008 * k, .015), ([(.15, .87, .07), (.12, .82, .11), (.125, .77, .12)], -.006 * k, .014)]; return s
    def w(s, P):
        q = absx(P); t = (q - POS['armL']) @ ARM; share = step(-.030, .035, s.torso(P) - s.arm(P)) * step(-.07, .05, t); r = P[:, 0] > 0; b = wbody(P)
        lw, rw = warm(P, 'L'), warm(P, 'R'); 
        # loose hems give a little to the thighs so sitting does not tear through them
        out = wmix(b, {k: v for k, v in lw.items()}, share * r); out = wmix(out, rw, share * ~r); return out
    def mesh(s, col, tris=2300, mat=CLOTH, uv=None, name='top', cut=None):
        X = .50 if s.end > .3 else .42; Z = max(max(k[2] + abs(k[3]) for k in s.keys), .1) + .05; f = s.f if cut is None else (lambda P: cut(P, s.f(P)))
        return [sdf(f, (-X, s.hem - .02, -Z), (X, s.ny + .05, Z), tris, h=.0055, eps=.0025, col=col, mat=mat, w=s.w, name=name, uv=uv)]
    def on(s, pts, n, off=.002, f=None): f = f or s.body; return project(f, curve(pts, n), off)
    def strap(s, pts, hw, ht, n=14, off=.004, f=None, w8=None, **kw): f = f or s.body; p = s.on(pts, n, off, f); return sweep(p, hw, ht, grad(f, p, .006), RSEC(.3), w=w8 or s.w, **kw)

def hood(col, inner=None, k=1., tris=640, y=0.):
    """hood lying on the shoulders, open to the front"""
    pts = curve([(.022, .925 + y, .125), (.075, .945 + y, .105), (.128, .968 + y, .045), (.132, .985 + y, -.045), (.075, .992 + y, -.125), (0, .99 + y, -.150)], 14); r = np.interp(np.linspace(0, 1, 14), [0, .25, .55, 1], [.020, .030, .042 * k, .050 * k])
    def f(P): q = absx(P); d = chain(q, pts, r); d2 = ell(P, (0, .93 + y, -.115), (.10, .085, .06)); d = smin(d, d2, .03); return smax(d, -smax(ell(P, (0, 1.01 + y, -.005), (.098, .075, .108)), P[:, 1] * 0 - 1, .01), .012)
    return [sdf(f, (-.2, .82 + y, -.22), (.2, 1.06 + y, .17), tris, h=.005, col=(lambda V, N: np.where((((N * nrm((V - A(0, .97, -.005)) * A(1, .4, 1))).sum(1)) < -.1)[:, None], hexc(inner), hexc(col))) if inner else col, mat=KNIT, w=lambda P: blend(P[:, 1], [(1.02, .06)], ['chest', 'neck']), name='hood')]
def strings(col, y=0., l=.09, tip='#c9c4cc', T=None):
    out = []
    for s in (1, -1): p = curve([(s * .032, .935 + y, .135), (s * .040, .90 + y, .142), (s * .042, .935 + y - l, .135)], 8); p = project(T.body, p, .006) if T else p; out.append(tube(p, .0048, 5, col=col, mat=CLOTH, w=T.w if T else 'chest', name='string')); d = nrm(p[-1] - p[-2]); out.append(tube([p[-1], p[-1] + d * .016], .0062, 5, col=tip, mat=STEEL, w=T.w if T else 'chest', name='tip'))
    return out
def collar(col, r=.074, y=.948, gap=16, drop=.040, point=.040, h=.036, flare=.028, mat=CLOTH, z=-.004, n=25, spread=.0, w='chest'):
    """shirt collar: a stand that folds over, with two points in front"""
    a = np.radians(np.linspace(gap, 360 - gap, n)); fr = np.exp(-(np.minimum(np.degrees(a), 360 - np.degrees(a)) - gap) / 22) ; sn, cs = np.sin(a), np.cos(a); k = 1 + .0 * fr
    def ring(rr, yy, dz=0): return np.stack([sn * rr, yy * np.ones(n), cs * rr * 1.02 + z + dz], 1)
    top = y + h - .016 * fr; out = r + flare + (point * .8) * fr
    rows = [ring(r - .004, y - .02), ring(r - .003, top - .006), ring(r + .002, top), ring(r + .010, top - .003), ring((r + out) / 2 + .010, (top + y - drop * .35) / 2 + .004), ring(out + .003, y + .004 - (drop * .30 + point * fr)), ring(out - .004, y - .002 - (drop * .30 + point * fr)), ring(r + .008, y + .004)]
    P = np.stack(rows, 1); side = A(1, 0, 0) * spread; m = grid(P, True, (True, True), col=col, mat=mat, w=w, name='collar'); return [m]
def lanyard(T, col='#5b3a9e', y=.70, off=.006, card=True, cuv=None, f=None, w=.0095, card_k=1.35):
    """neck strap in a V, clip and card on its own swinging bone"""
    f = f or T.body; out = []; e = project(f, A(0, y, .16)[None], off + .002)[0]; ys = np.linspace(y, y - .11 * card_k, 6); e[2] = max(e[2], project(T.f, np.stack([ys * 0, ys, ys * 0 + .2], 1), .004)[:, 2].max())
    for s in (1, -1): out.append(T.strap([(s * .062, .962, -.03), (s * .080, .957, .03), (s * .062, .90, .11), (s * .030, .80, .14), (s * .002, y, .15)], w, .0022, 11, off, f, w8=T.w, col=col, mat=(.6, 0, 0, 0), name='lanyard'))
    if card:
        z = e[2]; c = A(0, y - .062 * card_k, z + .006); out.append(tube([e + A(0, .01, .001), e - A(0, .018, -.004)], .0055, 6, col='#c9ccd6', mat=STEEL, w='card', name='clip'))
        def cf(P): return box(P, c, (.030 * card_k, .040 * card_k, .0045), .004)
        out.append(sdf(cf, c - A(.045, .055, .012), c + A(.045, .055, .012), 170, h=.003, eps=.0012, col='#f4f2f8', mat=(.35, 0, 0, 0), w='card', name='card', uv=cuv and (lambda V, N: cuv((V - c) / A(.030 * card_k, .040 * card_k, 1), N)))); T.card = e
    return out
def tie(T, col='#4a3a86', y0=.925, y1=.60, w=.030, off=.006, skew=0., f=None, uv=None):
    f = f or T.body; n = 11; t = np.linspace(0, 1, n); p = project(f, np.stack([skew * t ** 1.5, mix(y0 - .022, y1, t), np.full(n, .15)], 1), off + .003); ww = np.interp(t, [0, .8, .9, 1], [.013, w, w * .95, .0015]); m = sweep(p, ww, .0055, grad(f, p), RSEC(.5), col=col, mat=(.6, 0, 0, 0), w=lambda P: wmix(T.w(P), {'tie': np.ones(len(P))}, step(y0 - .06, y0 - .16, P[:, 1])), name='tie')
    k = p[0] + A(0, .008, .004); kn = sweep([k + A(0, .021, -.004), k + A(0, .015, .002), k + A(0, -.008, .004), k + A(0, -.02, .0)], [.012, .021, .014, .009], [.006, .013, .012, .005], A(0, 0, 1), n=10, col=shade(col, 1.12), mat=(.6, 0, 0, 0), w=T.w, name='knot'); T.tie = p[0]; return [m, kn]
def button(p, n, r=.006, col='#e8e4ee', w='chest', mat=PLASTIC): return lathe([(r, -.002), (r, .002), (r * .75, .0035), (0, .003)], 8, c=p, axis=n, col=col, mat=mat, w=w, name='button')

# ---------------- worn things ----------------
def backpack(T, col='#26242c', strap='#1d1b22', accent='#3a3742', k=1., z=-.205, y=.715, pocket=True, zipc='#8b6fd0', tris=640):
    h = A(.128, .150, .070) * k; c = A(0, y, z)
    def f(P): d = box(P, c, h, .052 * k); q = P - c; d = d - .010 * np.exp(-((np.abs(q[:, 0]) / .09) ** 4 + (q[:, 1] / .1) ** 4)); p = box(P, c + A(0, -.055 * k, -.066 * k), (.094 * k, .070 * k, .030 * k), .024 * k); d = smin(d, p, .005) if pocket else d; return d
    W = 'pack'; out = [sdf(f, c - h - .06, c + h + .04, tris, h=.0055, eps=.0025, col=col, mat=(.7, 0, 0, 0), w=W, name='pack')]
    p = project(f, curve([(-.085 * k, y + .055 * k, z - .09), (-.05 * k, y + .092 * k, z - .09), (.05 * k, y + .092 * k, z - .09), (.085 * k, y + .055 * k, z - .09)], 10), .001); out.append(sweep(p, .005, .003, grad(f, p), n=5, col=zipc, mat=(.4, 0, 0, 0), w=W, name='zip'))
    out.append(tube(curve([(-.03, y + .145 * k, z + .02), (-.026, y + .182 * k, z + .01), (.026, y + .182 * k, z + .01), (.03, y + .145 * k, z + .02)], 9), .009, 6, col=strap, mat=(.8, 0, 0, 0), w=W, name='handle'))
    F = lambda P: T.body(P)
    for s in (1, -1): out.append(T.strap([(s * .085, .93, -.125), (s * .108, .955, -.05), (s * .115, .935, .06), (s * .118, .84, .125), (s * .135, .72, .11), (s * .152, .64, .03), (s * .12, .60, -.17)], [.013] + [.019] * 12 + [.013], .0065, 14, .010, F, col=strap, mat=(.82, 0, 0, 0), name='strap')); g = T.on([(s * .119, .80, .13)] * 2, 2, .02, F)[:1]; out.append(sweep(np.vstack([g + A(0, .013, 0), g - A(0, .013, 0)]), .021, .005, grad(F, np.vstack([g, g])), RSEC(.3), col=accent, mat=PLASTIC, w=T.w, name='slider'))
    return out
def headphones(H=None, col='#23212a', ring='#d63a4a', pad='#16151a', y=1.185, r=1., gap=0., band=True, worn=True, hairoff=.045, logo=None, w='head', bandcol=None, size=.060, pitch=0.):
    """worn on the head: cups over the ears and a band over the hair"""
    out = []; x = .236 * H.w * 1.045 + gap; k = size / .060
    for s in (1, -1):
        ax = nrm(A(s, .06, .10)); c = A(s * (x - .012), y, -.018)
        out.append(lathe([(.034 * k, .0), (.058 * k, .004), (.064 * k, .016), (.058 * k, .032), (.046 * k, .034)], 20, c=c, axis=ax, col=pad, mat=(.72, 0, 0, 0), w=w, name='pad'))
        out.append(lathe([(.050 * k, .030), (.061 * k, .034), (.063 * k, .046), (.056 * k, .062), (.044 * k, .066)], 20, c=c, axis=ax, col=ring, mat=(.3, 0, 0, 0), w=w, name='cup')); out.append(lathe([(.045 * k, .060), (.043 * k, .069), (.034 * k, .073), (0, .073)], 20, c=c, axis=ax, col=col, mat=(.34, 0, 0, 0), w=w, name='cap'))
        if logo: out.append(lathe([(.011 * k, .070), (.010 * k, .076), (0, .076)], 10, c=c, axis=ax, col=logo, mat=PLASTIC, w=w, name='dot'))
    if band:
        a = np.linspace(-90, 90, 23); e = 90 - np.abs(a); az = np.where(a < 0, -90, 90.); top = H.at(az, np.where(e < 8, 8, e), hairoff * (.55 + .45 * np.cos(np.radians(a)) ** .6)); top[:, 2] += -.012; top[0] = A(-(x + .032), y + .04, -.018); top[-1] = A(x + .032, y + .04, -.018); top[1] = mix(top[0], top[2], .5); top[-2] = mix(top[-1], top[-3], .5); u = nrm(top - A(0, 1.27, 0)); bc = bandcol or ring
        out.append(sweep(top, .021 * r, .0085, u, RSEC(.35), col=bc, mat=(.36, 0, 0, 0), w=w, name='band')); m = top[5:-5]; out.append(sweep(m - u[5:-5] * .008, .023 * r, .009, u[5:-5], RSEC(.35), col=pad, mat=(.75, 0, 0, 0), w=w, name='bandpad'))
    return out
def neckphones(col='#25232b', ring='#b9b6c2', pad='#15141a', y=.940, z=.125, x=.098, k=1.38):
    """headphones resting around the neck, cups in front"""
    out = []; w = 'chest'
    for s in (1, -1):
        c = A(s * x, y, z); ax = nrm(A(s * .55, .10, .85)); c0 = c - ax * .022 * k
        out += [lathe([(r_ * k, h_ * k) for r_, h_ in [(.026, -.006), (.042, -.004), (.046, .008), (.042, .022), (.034, .024)]], 16, c=c0, axis=ax, col=pad, mat=(.75, 0, 0, 0), w=w, name='pad'), lathe([(r_ * k, h_ * k) for r_, h_ in [(.040, .020), (.046, .024), (.046, .036), (.041, .044), (.036, .046)]], 16, c=c0, axis=ax, col=col, mat=(.36, 0, 0, 0), w=w, name='cup'), lathe([(r_ * k, h_ * k) for r_, h_ in [(.0365, .044), (.036, .049), (.031, .0495), (.030, .047)]], 16, c=c0, axis=ax, col=ring, mat=STEEL, w=w, name='ring'), lathe([(r_ * k, h_ * k) for r_, h_ in [(.031, .044), (.029, .050), (0, .051)]], 16, c=c0, axis=ax, col=shade(col, .9), mat=(.4, 0, 0, 0), w=w, name='cap')]
    p = curve([(-x - .03, y + .045, z - .02), (-.150, y + .055, .03), (-.140, y + .065, -.08), (0, y + .070, -.15), (.140, y + .065, -.08), (.150, y + .055, .03), (x + .03, y + .045, z - .02)], 23); out.append(sweep(p, .014, .0075, nrm(p * A(1, 0, 1)), RSEC(.35), col=col, mat=(.42, 0, 0, 0), w=w, name='band')); return out
def watch(s='L', strap='#1d1c22', case='#22222a', face='#e9e9f2', t=.345, r=.040, uv=None, bezel=None, k=1.):
    """on the bare or cuffed wrist"""
    c = POS['armL'] + ARM * t + A(0, 0, .010); u = nrm(A(.8, .6, 0)); v = A(0, 0, 1); a = np.linspace(0, 2 * np.pi, 19)[:-1]; P = c + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * r; W = lambda P: warm(P, 'L'); out = [sweep(P, .012 * k, .004, nrm(P - c), RSEC(.3), closed=True, col=strap, mat=LEATHER, w=W, name='wstrap')]
    d = nrm(u * .8 + v * .6); q = c + d * r; out.append(lathe([(.021 * k, -.004), (.023 * k, .002), (.023 * k, .010), (.019 * k, .013), (.017 * k, .0125)], 16, c=q, axis=d, col=bezel or case, mat=STEEL if bezel else (.3, .3, 0, 0), w=W, name='wcase')); out.append(lathe([(.018 * k, .012), (0, .0128)], 14, c=q, axis=d, col=face, mat=(.15, 0, 0, 0), w=W, name='wface'))
    return out if s == 'L' else [m.flip() for m in out]
def bangle(s='L', t=.35, r=.041, col='#e3b04a', n=1, th=.0045):
    out = []; u = nrm(A(.8, .6, 0)); v = A(0, 0, 1); a = np.linspace(0, 2 * np.pi, 19)[:-1]
    for i in range(n): c = POS['armL'] + ARM * (t - i * .012) + A(0, 0, .010); out.append(sweep(c + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * r, th, th, nrm(np.cos(a)[:, None] * u + np.sin(a)[:, None] * v), n=6, closed=True, col=col, mat=GOLD, w=lambda P: warm(P, 'L'), name='bangle'))
    return out if s == 'L' else [m.flip() for m in out]
def hoops(H, r=.022, y=1.118, th=.0034, col='#e8b64c'):
    out = []; x = .236 * H.w * 1.04 + .020; a = np.linspace(0, 2 * np.pi, 17)[:-1]
    for s in (1, -1): c = A(s * x, y - r, -.018); P = c + np.stack([np.sin(a) * r * .25 * s, np.cos(a) * r * 1.15, np.sin(a) * r], 1); out.append(sweep(P, th, th, nrm(P - c), n=6, closed=True, col=col, mat=GOLD, w='head', name='hoop'))
    return out
def glasses(H, col='#1b1a20', lens=None, w=.066, h=.046, x=.079, y=1.243, th=.0085, sq=.45, off=.015, tilt=0., taper=0., deep=.0085, temple=True, mat=(.28, 0, 0, 0), n=26, zfix=None, xf=None):
    """frames follow the face; lens = colour makes sunglasses"""
    out = []; t = np.linspace(0, 2 * np.pi, n + 1)[:-1]; c, s = np.cos(t), np.sin(t); sg = lambda v: np.sign(v) * np.abs(v) ** sq; ex = lambda X, Y: A(0, 0, 1)
    def at(X, Y): # one gentle curve in front of both eyes, not the face itself
        z0 = H.front(0, y)[0, 2]; z1 = H.front(x + w, y)[0, 2]; k = (z0 - z1) / (x + w) ** 2 * .55; return z0 + off - k * X ** 2 - .02 * 0
    W = 'head'
    for sd in (1, -1):
        X = sd * (x + sg(c) * w); Y = y + sg(s) * h * (1 + taper * sg(c)) + tilt * sg(c) * w; P = np.stack([X, Y, at(X, Y)], 1); up = np.stack([X * .9, 0 * X, np.ones(n) * .24], 1); cen = A(sd * x, y, at(sd * x, y)); up = nrm(P - cen); out.append(sweep(P, deep, th, up, n=6, closed=True, col=col, mat=mat, w=W, name='frame'))
        if lens: q = np.stack([mix(np.tile(cen, (n, 1)), P, k) + A(0, 0, .0035 * (1 - k * k)) for k in (0, .55, 1.0)], 0); g = grid(q, True, col=lens, mat=GLASS, w=W, name='lens'); g.N = nrm((g.V - cen) * A(7, 7, 0) + A(0, 0, 1)); f = g.F; nn = np.cross(g.V[f[:, 1]] - g.V[f[:, 0]], g.V[f[:, 2]] - g.V[f[:, 0]]); g.F = np.where((nn[:, 2] < 0)[:, None], f[:, ::-1], f); out.append(g)
        if temple: X0 = sd * (x + w); xe = sd * (.236 * H.w * 1.03 + .008); out.append(sweep(curve([(X0, y + h * .45, at(X0, y) - .002), (sd * (abs(X0) + .012), y + h * .45, at(X0, y) - .02), (xe, y + .020, .07), (xe - sd * .012, y + .018, .02)], 9), .0095, .0060, A(sd, 0, .15), RSEC(.35), col=col, mat=mat, w=W, name='temple'))
    bx = x - w; p = np.stack([np.linspace(-bx - .002, bx + .002, 5), y + h * .35 + A(0, .006, .008, .006, 0), at(np.linspace(-bx, bx, 5), y) + .002], 1); out.append(sweep(p, th, deep, A(0, 0, 1), n=6, col=col, mat=mat, w=W, name='bridge')); return out
def chainlink(T, pts, r=.006, n=26, col='#efb93e', off=.010, mat=GOLD, f=None, w='chest'):
    p = project(f or T.body, curve(pts, 80), off); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); u = np.linspace(0, d[-1], n * 4 + 1); q = np.stack([np.interp(u, d, p[:, i]) for i in range(3)], 1); rr = r * (.80 + .35 * np.abs(np.sin(np.arange(len(u)) / 4 * np.pi))); return [sweep(q, rr, rr, grad(f or T.body, q, .006), n=6, col=col, mat=mat, w=w, name='chain')]

# ---------------- hair ----------------
class Hair:
    def __init__(s, H, col, tip=None, seed=1, streak=.10): s.H, s.col, s.tip, s.rs, s.out, s.sk = H, hexc(col), hexc(tip) if tip else None, np.random.RandomState(seed), [], streak
    def cap(s, off=.012, lift=.010, front=62, side=20, back=-38, tris=420, col=None):
        """the under layer: a snug shell so no scalp shows. Angles: hairline elevation in front, at the sides, behind"""
        n = 26; az = np.linspace(0, 360, n + 1)[:-1]; a = np.abs((az + 180) % 360 - 180); e0 = prof([(0, front), (45, front - 6), (78, side + 6), (100, side - 10), (116, side - 22), (138, back), (180, back)], a)[:, 0]; rows = [s.H.at(az, e0, .0)] + [s.H.at(az, e0 + (89.5 - e0) * k, (off + lift) * (1 if k > .1 else .6)) for k in (.04, .25, .5, .75, 1)]; s.out.append(grid(np.stack(rows), True, col=shade(s.col if col is None else col, .86), mat=HAIRM, w='head', name='shell')); return s
    def lock(s, pts, w=.045, t=.024, n=9, wp=None, bone=None, k=None, up=None, xyz=False, sec=9, amp=.13, col=None, lift=None, wk=None):
        """one thick lock. pts: (azimuth, elevation, height above the skull) or metres when xyz"""
        q = np.asarray(pts, float)
        if xyz: p = curve(q, n)
        else:
            c = curve(np.column_stack([s.H.at(q[:, 0], q[:, 1], q[:, 2])]), n * 3); p = c[np.linspace(0, len(c) - 1, n).round().astype(int)]
        u = np.linspace(0, 1, n); W = prof(wp or [(0, .55), (.12, .85), (.45, 1), (.75, .82), (.92, .45), (1, .10)], u)[:, 0]; th = prof([(0, .5), (.2, .9), (.6, 1), (.85, .75), (1, .15)], u)[:, 0]; U = nrm(p - A(0, 1.24, -.01)) if up is None else np.broadcast_to(np.asarray(up, float), (n, 3))
        S = RIDGE(sec, amp); m = sweep(p, W * w, th * t, U, S, mat=HAIRM, w='head', name='lock'); K = len(S); r = np.arange(len(m.V)) // K; r = np.minimum(r, n - 1); j = np.arange(len(m.V)) % K
        base = s.col if col is None else hexc(col); c = base * (1 + s.rs.uniform(-.10, .10)); kk = (r / (n - 1))[:, None]; e = s.tip if s.tip is not None else c * 1.12; c = c * (1 - kk * .55) + e * kk * .55; ridge = np.where((j < sec) & (j % 2 == 0), 1.06, .92)[:, None]; m.C = np.clip(c * ridge, 0, 1); m.U = np.stack([(m.V * 0)[:, 0] + np.interp(j, [0, sec - 1, K], [0, 1, 0]), kk[:, 0]], 1)
        if bone: a, b = (wk or (.25, .6)); 
        if bone: v = step(a, b, kk[:, 0]); m.w = {'head': 1 - v, bone: v} if isinstance(bone, str) else {'head': 1 - v, bone[0]: v * (1 - step(b, 1.0, kk[:, 0])), bone[1]: v * step(b, 1.0, kk[:, 0])}
        s.out.append(m); return s
    def row(s, A0, A1, n, w=.045, t=.024, jit=2.5, sym=False, **kw):
        """n locks between two guide locks"""
        a, b = np.asarray(A0, float), np.asarray(A1, float)
        for i in range(n):
            k = i / max(n - 1, 1); p = a + (b - a) * k; p = p + s.rs.uniform(-1, 1, p.shape) * (A(jit, jit, .004) if not kw.get('xyz') else jit); g = lambda v: v[0] + (v[1] - v[0]) * k if isinstance(v, (tuple, list)) else v; s.lock(p, g(w), g(t), **{q: (g(v) if q in ('n_',) else v) for q, v in kw.items()})
        return s
    def both(s, *a, **k): s.lock(*a, **k); m = s.out[-1].flip(); s.out.append(m); return s
def bun(hr, c, r, n=9, w=.6, tilt=(0, 0, 0), seed=3, band=None, col=None):
    """locks wound around a ball"""
    c = np.asarray(c, float); R = np.random.RandomState(seed); ax = nrm(A(*tilt)) if np.any(tilt) else nrm(A(0, .3, -1)); x = nrm(np.cross(ax, A(1, .1, 0))); y = np.cross(ax, x); hr.out.append(Mesh(*(lambda m: (m.V, m.F, m.N))(lathe([(1e-7, -r * .9), (r * .62, -r * .62), (r * .88, 0), (r * .62, r * .62), (1e-7, r * .9)], 12, c=c, axis=ax)), col=shade(hr.col, .8), mat=HAIRM, w='head'))
    for i in range(n):
        a = i / n * 2 * np.pi; th = np.linspace(-1.25, 1.35, 9); tw = a + np.linspace(0, .95, 9); d = np.sin(th)[:, None] * ax + np.cos(th)[:, None] * (np.cos(tw)[:, None] * x + np.sin(tw)[:, None] * y); p = c + d * r * .90; hr.lock(p, r * .46, r * .24, xyz=True, up=d, wp=[(0, .35), (.3, .9), (.5, 1), (.75, .85), (1, .3)], col=col)
    if band: q = c - ax * r * .86; a = np.linspace(0, 2 * np.pi, 15)[:-1]; P = q + (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y) * r * .52; hr.out.append(sweep(P, r * .16, r * .14, nrm(P - q), n=6, closed=True, col=band, mat=(.7, 0, 0, 0), w='head', name='hband'))

# ---------------- pieces laid on a surface ----------------
from atlas import rect, R as RECT
def panel(f, left, right, n=10, m=5, off=.004, t=.006, w=None, uv=None, smooth=.006, **kw):
    """cloth between two edge curves, laid on the surface f, with real thickness at its rim"""
    a, b = curve(left, n), curve(right, n); k = np.linspace(0, 1, m); G = a[:, None] * (1 - k)[None, :, None] + b[:, None] * k[None, :, None]; P = project(f, G.reshape(-1, 3), off).reshape(n, m, 3); u = nrm(grad(f, P.reshape(-1, 3), smooth)).reshape(n, m, 3); top = P + u * t
    cols = np.concatenate([P[:, :1] - u[:, :1] * .003, top, P[:, -1:] - u[:, -1:] * .003], 1); rows = np.concatenate([cols[:1] * 0 + np.concatenate([P[:1, :1], P[:1], P[:1, -1:]], 1), cols, np.concatenate([P[-1:, :1], P[-1:], P[-1:, -1:]], 1)], 0); M = grid(rows, False, w=w, **kw)
    ref = np.concatenate([np.concatenate([u[:1, :1], u[:1], u[:1, -1:]], 1), np.concatenate([u[:, :1], u, u[:, -1:]], 1), np.concatenate([u[-1:, :1], u[-1:], u[-1:, -1:]], 1)], 0).reshape(-1, 3)
    if (M.N * ref).sum() < 0: M.F = M.F[:, ::-1]; M.N = -M.N
    if uv: q = np.linspace(0, 1, n); vv = np.concatenate([[0], q, [1]]); uu = np.concatenate([[0], k, [1]]); U, W_ = np.meshgrid(uu, vv); M.U = uv(U.ravel(), W_.ravel())
    return M
def blob(f, c, r, off=.0012, n=9, squash=1., rot=0., **kw):
    """flat spot on a surface (stain, bindi, drop)"""
    c = np.asarray(c, float); a = np.linspace(0, 2 * np.pi, n + 1)[:-1]; g = nrm(grad(f, c[None]))[0]; x = nrm(np.cross(UP, g)); y = np.cross(g, x); rr = r * (1 + .0 * a); d = (np.cos(a)[:, None] * x * squash + np.sin(a)[:, None] * y); d = d @ np.eye(3); P = project(f, np.vstack([c, c + d * rr[:, None]]), off); F = np.array([[0, i + 1, (i + 1) % n + 1] for i in range(n)]); m = Mesh(P, F, **kw)
    if (m.N[0] @ g) < 0: m.F = m.F[:, ::-1]; m.N = -m.N
    return m
def pixels(f, art, cx, cy, s, z=.16, off=.0015, t=.004, w=None, **kw):
    """raised pixel picture from text rows"""
    out = []
    for r, row in enumerate(art):
        c = 0
        while c < len(row):
            if row[c] != '#': c += 1; continue
            e = c
            while e < len(row) and row[e] == '#' and e - c < 4: e += 1
            x0, x1 = cx + (c - len(row) / 2) * s, cx + (e - len(row) / 2) * s; y1, y0 = cy + (len(art) / 2 - r) * s, cy + (len(art) / 2 - r - 1) * s; m = e - c + 1; X = np.linspace(x0, x1, m); a = project(f, np.stack([X, np.full(m, y1), np.full(m, z)], 1), off + t); b = project(f, np.stack([X, np.full(m, y0), np.full(m, z)], 1), off + t); g = nrm(grad(f, a)); a0, b0 = a - g * t, b - g * t; V = np.vstack([a, b]); F = []
            for i in range(m - 1): F += [[i, m + i, m + i + 1], [i, m + i + 1, i + 1]]
            M = Mesh(V, F, np.vstack([g, g]), w=w, name='pixel', **kw); 
            if (np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]]) @ g[0]) < 0: M.F = M.F[:, ::-1]
            out.append(M); c = e
    return out
def shoulderbag(T, side, col, strap, y=.52, z=.05, k=1., buckle='#d8b25c', cross=False, x=None):
    """bag hanging at one hip from a strap over the same shoulder; swings on bone 'bag'"""
    s = side; x = x or (max(T.torso_x(y + .06), .17) + .055 * k); c = A(s * x, y, z); h = A(.040, .082, .105) * k; W = 'bag'
    def f(P): d = box(P, c, h, .030 * k); q = P - c; return smin(d, smax(box(P, c + A(0, .012 * k, 0), h + .006, .032 * k), smax(-(q[:, 1] - .0 * k + .02 * np.cos(q[:, 2] / (.105 * k) * 1.5) * k), -q[:, 0] * s - .02 * k, .006), .006), .003)
    out = [sdf(f, c - h - .03, c + h + .03, 560, h=.005, eps=.002, col=col, mat=LEATHER, w=W, name='bag')]; g = A(s, 0, 0)
    out.append(sweep([c + g * (h[0] + .004) + A(0, -.028 * k, 0), c + g * (h[0] + .010) + A(0, -.01 * k, 0), c + g * (h[0] + .010) + A(0, .012 * k, 0)], .011 * k, .004, g, RSEC(.3), col=buckle, mat=GOLD, w=W, name='clasp'))
    sh = [(s * .102, .955, -.02), (s * .118, .91, .085), (s * .135, .80, .14), (s * .165, .70, .12)]; bk = [(s * .118, .92, -.085), (s * .14, .80, -.125), (s * .17, .70, -.11)]
    p1, p2 = curve(sh, 9), curve([sh[0]] + bk, 8); F = T.body; A1, A2 = project(F, p1, .006), project(F, p2, .006); e1, e2 = c + A(0, h[1] - .004, .080 * k), c + A(0, h[1] - .004, -.080 * k); L = np.vstack([e1[None], curve([A1[-1], (A1[-1] + e1) / 2 + g * .012, e1], 5)[::-1][1:-1], A1[::-1], A2[1:], curve([A2[-1], (A2[-1] + e2) / 2 + g * .012, e2], 5)[1:]]); u = nrm(grad(F, L, .006)); u[:4] = nrm(u[:4] * .3 + g); u[-4:] = nrm(u[-4:] * .3 + g)
    piv = A(s * .15, .84, 0); out.append(sweep(L, .0135 * k, .0045, u, RSEC(.3), col=strap, mat=LEATHER, w=lambda P: wmix(T.w(P) if True else 0, {'bag': np.ones(len(P))}, step(.80, .66, P[:, 1])), name='strap')); return out, piv
def rabbit(c, k=1., w='charm'):
    c = np.asarray(c, float); W = '#fbf6fa'; f = lambda P: smin(smin(smin(ell(P, c + A(0, 0, 0) * k, A(.034, .031, .031) * k), ell(P, c + A(0, -.048, 0) * k, A(.028, .030, .026) * k), .010 * k), np.minimum(cap(P, c + A(.014, .02, 0) * k, c + A(.020, .070, 0) * k, .010 * k, .009 * k), cap(P, c + A(-.014, .02, 0) * k, c + A(-.020, .070, 0) * k, .010 * k, .009 * k)), .006 * k), np.minimum(np.minimum(ell(P, c + A(.024, -.066, .012) * k, A(.014, .014, .018) * k), ell(P, c + A(-.024, -.066, .012) * k, A(.014, .014, .018) * k)), np.minimum(ell(P, c + A(.028, -.040, .010) * k, A(.010, .016, .010) * k), ell(P, c + A(-.028, -.040, .010) * k, A(.010, .016, .010) * k))), .005 * k)
    out = [sdf(f, c - A(.06, .1, .05) * k, c + A(.06, .1, .05) * k, 520, h=.0032 * k, eps=.0015, col=lambda V, N: np.where(((np.abs(np.abs(V[:, 0] - c[0]) - .018 * k) < .006 * k) & (V[:, 1] > c[1] + .034 * k) & (N[:, 2] > .3))[:, None], hexc('#f2a0bf'), hexc(W)), mat=KNIT, w=w, name='rabbit')]
    for s in (1, -1): out.append(blob(f, c + A(s * .012, .004, .03) * k, .0048 * k, .001, 7, col='#1c1820', mat=PLASTIC, w=w, name='reye'))
    out.append(blob(f, c + A(0, -.006, .032) * k, .0042 * k, .001, 6, 1.4, col='#ef7fa8', mat=PLASTIC, w=w, name='rnose')); return out
def lightring(c, r, th=.003, col='#d8b25c', w='chest', ax=(0, 0, 1), sq=1.): a = np.linspace(0, 2 * np.pi, 13)[:-1]; ax = nrm(ax); x = nrm(np.cross(UP, ax)) if abs(ax[1]) < .9 else A(1, 0, 0); y = np.cross(ax, x); P = np.asarray(c) + np.cos(a)[:, None] * x * r * sq + np.sin(a)[:, None] * y * r; return sweep(P, th, th, nrm(P - c), n=5, closed=True, col=col, mat=GOLD, w=w, name='ring')
def bellywt(m, c, r, amt=.85):
    """hand part of the front of the torso to the belly bone"""
    k = amt * np.exp(-(((m.V - np.asarray(c)) / np.asarray(r)) ** 2).sum(1)); m.w = wmix(m.w, {'belly': np.ones(len(m.V))}, k); return m
Top.torso_x = lambda s, y: project(s.torso, A(.3, y, 0)[None])[0, 0]
def cylmap(name, y0, y1, c=(0, 0, 0), turn=1.): return lambda V, N: rect(name, np.abs(np.arctan2(V[:, 0] - c[0], V[:, 2] - c[2])) / np.pi * turn, (y1 - V[:, 1]) / (y1 - y0))
STUB = lambda V, N: rect('stubble', .5 + np.where(V[:, 0] < 0, -1, 1) * (np.abs(V[:, 0]) / .47 + np.maximum(.06 - V[:, 2], 0) * 3), (1.235 - V[:, 1]) / .20)
