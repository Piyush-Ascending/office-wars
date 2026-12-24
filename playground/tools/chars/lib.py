"""Modelling kit for the characters: distance fields -> clean low meshes, swept locks, lathes, weights, baked AO.
Metres, y up, character faces +z, its own left is +x. Colours are sRGB hex."""
import numpy as np, bpy
from skimage.measure import marching_cubes
from mathutils.bvhtree import BVHTree
A = lambda *v: np.array(v, dtype=float)
UP = A(0, 1, 0)
BONES = [('root', None, 0, 0, 0), ('hips', 'root', 0, .50, 0), ('spine', 'hips', 0, .62, 0), ('chest', 'spine', 0, .77, 0), ('neck', 'chest', 0, .95, 0), ('head', 'neck', 0, 1.0, 0),
  ('armL', 'chest', .175, .915, 0), ('foreL', 'armL', .295, .755, 0), ('handL', 'foreL', .405, .605, .012), ('armR', 'chest', -.175, .915, 0), ('foreR', 'armR', -.295, .755, 0), ('handR', 'foreR', -.405, .605, .012),
  ('thighL', 'hips', .095, .475, 0), ('shinL', 'thighL', .100, .275, .008), ('footL', 'shinL', .102, .075, -.012), ('toeL', 'footL', .104, .030, .085),
  ('thighR', 'hips', -.095, .475, 0), ('shinR', 'thighR', -.100, .275, .008), ('footR', 'shinR', -.102, .075, -.012), ('toeR', 'footR', -.104, .030, .085)]
POS = {b[0]: A(*b[2:]) for b in BONES}

# ---------- small maths ----------
def nrm(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def step(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def hexc(h): h = h.lstrip('#'); return A(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def shade(c, k): c = hexc(c) if isinstance(c, str) else np.asarray(c); return np.clip(c * k, 0, 1)
def curve(pts, n, closed=False):
    """Catmull-Rom through the control points, n samples, evenly spaced by control parameter"""
    p = np.asarray(pts, float); m = len(p)
    if m == 2 and not closed: t = np.linspace(0, 1, n)[:, None]; return p[0] * (1 - t) + p[1] * t
    q = np.vstack([p[-1], p, p[0], p[1]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    u = np.linspace(0, m if closed else m - 1, n, endpoint=not closed); i = np.minimum(u.astype(int), (m if closed else m - 1) - 1); t = (u - i)[:, None]
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
def prof(keys, t):
    """smooth interpolation of (t, value...) keys"""
    k = np.asarray(keys, float); t = np.asarray(t, float); from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(k[:, 0], k[:, 1:], axis=0)(np.clip(t, k[0, 0], k[-1, 0]))

# ---------- distance fields ----------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r):
    q = (P - np.asarray(c)) / np.asarray(r); k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / np.asarray(r), axis=-1); return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -min(r))
def box(P, c, h, r, R=None):
    q = P - np.asarray(c)
    if R is not None: q = q @ np.asarray(R).T
    q = np.abs(q) - (np.asarray(h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cap(P, a, b, ra, rb=None):
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); rb = ra if rb is None else rb
    return np.linalg.norm(P - a - t[:, None] * d, axis=-1) - (ra + (rb - ra) * t)
def chain(P, pts, rad, k=None):
    """round tube along a polyline with a radius at each point"""
    best = None
    for i in range(len(pts) - 1): d = cap(P, pts[i], pts[i + 1], rad[i], rad[i + 1]); best = d if best is None else (np.minimum(best, d) if not k else smin(best, d, k))
    return best
def near(P, pts):
    """nearest point on a polyline: distance, parameter 0..1, vector from the line"""
    pts = np.asarray(pts, float); seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); acc = np.concatenate([[0], np.cumsum(seg)]); bd = np.full(len(P), 1e9); bt = np.zeros(len(P)); bv = np.zeros_like(P)
    for i in range(len(seg)):
        d = pts[i + 1] - pts[i]; t = np.clip(((P - pts[i]) @ d) / max(d @ d, 1e-12), 0, 1); v = P - pts[i] - t[:, None] * d; l = np.linalg.norm(v, axis=1); m = l < bd; bd[m] = l[m]; bt[m] = (acc[i] + t[m] * seg[i]) / acc[-1]; bv[m] = v[m]
    return bd, bt, bv
def loftY(P, keys, p=2.4):
    """upright body: keys (y, half width, half depth, centre z); super-ellipse sections; open ended (cut it yourself)"""
    v = prof(keys, P[:, 1]); a, b, cz = v[:, 0], v[:, 1], v[:, 2]; x, z = np.abs(P[:, 0]) / a, np.abs(P[:, 2] - cz) / b
    k = (x ** p + z ** p) ** (1 / p); return (k - 1) * np.minimum(a, b) * .96
def folds(P, d, list_):
    """soft ridges (A > 0) or grooves (A < 0) along polylines"""
    for pts, amp, w in list_:
        q = curve(pts, 9) if len(pts) > 2 else np.asarray(pts, float); l, t, _ = near(P, q); d = d - amp * np.exp(-(l / w) ** 2) * np.sin(np.pi * np.clip(t * .8 + .1, 0, 1))
    return d
def mirror(f): return lambda P: np.minimum(f(P), f(P * A(-1, 1, 1)))
def absx(P): Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); return Q
def grad(f, P, e=.002):
    g = np.empty_like(P)
    for i in range(3): o = np.zeros(3); o[i] = e; g[:, i] = (f(P + o) - f(P - o)) / (2 * e)
    return g
def project(f, P, off=0, it=6):
    P = np.array(P, float)
    for _ in range(it): g = grad(f, P); P -= ((f(P) - off) / np.maximum((g * g).sum(1), .05))[:, None] * g
    return P

# ---------- meshes ----------
class Mesh:
    """V, N, F plus per-vertex colour (sRGB), material (rough, metal, skin, hair), uv, and weights"""
    def __init__(s, V, F, N=None, col='#ffffff', mat=(.8, 0, 0, 0), uv=None, w=None, name=''):
        s.V = np.asarray(V, float); s.F = np.asarray(F, int).reshape(-1, 3); s.name = name; s.N = np.asarray(N, float) if N is not None else normals(s.V, s.F); n = len(s.V)
        c = col(s.V, s.N) if callable(col) else (hexc(col) if isinstance(col, str) else np.asarray(col, float)); s.C = np.broadcast_to(c, (n, 3)).copy()
        s.M = np.broadcast_to(np.asarray(mat(s.V) if callable(mat) else mat, float), (n, 4)).copy(); s.U = np.zeros((n, 2)) + 2 / 512 if uv is None else np.asarray(uv(s.V, s.N) if callable(uv) else uv, float); s.w = None; s.setw(w)
    def setw(s, w):
        if w is None: return s
        if isinstance(w, str): s.w = {w: np.ones(len(s.V))}
        else: s.w = w(s.V) if callable(w) else w
        return s
    def flip(s):
        m = Mesh(s.V * A(-1, 1, 1), s.F[:, ::-1], s.N * A(-1, 1, 1)); m.C, m.M, m.U, m.name = s.C.copy(), s.M.copy(), s.U.copy(), s.name
        sw = lambda b: b[:-1] + {'L': 'R', 'R': 'L'}[b[-1]] if b[-1] in 'LR' else b
        m.w = {sw(b): v.copy() for b, v in s.w.items()} if s.w else None; return m
    def xform(s, R=None, t=(0, 0, 0), k=1.): 
        R = np.eye(3) if R is None else R; s.V = (s.V * k) @ R.T + np.asarray(t); s.N = s.N @ R.T; return s
def twouv(m, uva, uvb, onb):
    """two unwraps on one mesh: each triangle takes one, vertices are doubled along the border"""
    A_, B_ = uva(m.V, m.N), uvb(m.V, m.N); fb = onb(m.V)[m.F].mean(1) > .5; n = len(m.V); used = np.zeros((2, n), bool); used[0][m.F[~fb]] = True; used[1][m.F[fb]] = True; both = used.all(0); new = np.full(n, -1); new[both] = n + np.arange(both.sum()); U = np.where(used[1][:, None], B_, A_); U[both] = A_[both]; m.U = np.vstack([U, B_[both]])
    F = m.F.copy(); t = F[fb]; F[fb] = np.where(new[t] >= 0, new[t], t); m.F = F
    for k in 'VNCM': setattr(m, k, np.vstack([getattr(m, k), getattr(m, k)[both]]))
    m.w = {b: np.concatenate([v, v[both]]) for b, v in m.w.items()}; return m
def normals(V, F):
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], f)
    return nrm(N)
def outward(V, F): a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; return F if (np.cross(a, b) * c).sum() > 0 else F[:, ::-1]
def decimate(V, F, tris):
    if len(F) <= tris: return V, F
    me = bpy.data.meshes.new('d'); me.from_pydata(V.tolist(), [], F.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); v = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', v); f = np.empty(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', f)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return v.reshape(-1, 3), f.reshape(-1, 3)
def sdf(f, lo, hi, tris, h=.006, eps=.003, **kw):
    """surface of a distance field: fine marching cubes -> collapse -> back onto the field, normals from the field"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.maximum(np.ceil((hi - lo) / h).astype(int) + 1, 4); ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); D = np.concatenate([f(G[i:i + 300000]) for i in range(0, len(G), 300000)]).reshape(n)
    V, F, _, _ = marching_cubes(D, 0, spacing=(h, h, h)); V = V + lo; F = outward(V, F); vol = lambda v, f: (np.cross(v[f[:, 0]], v[f[:, 1]]) * v[f[:, 2]]).sum() / 6; c0 = (lo + hi) / 2; full = vol(V - c0, F); best = None
    for k in range(6):  # perfectly flat faces can fold up when collapsed: jitter a little and check the volume
        v2, f2 = decimate(V + np.random.RandomState(k).uniform(-1, 1, V.shape) * h * .02 * k, F, int(tris * (1 + .06 * k))); e = abs(vol(v2 - c0, f2) / full - 1); n2 = np.cross(v2[f2[:, 1]] - v2[f2[:, 0]], v2[f2[:, 2]] - v2[f2[:, 0]]); e += ((n2 * grad(f, v2[f2].mean(1), eps)).sum(1) < 0).mean()
        if best is None or e < best[0]: best = (e, v2, f2)
        if e < .02: break
    if best[0] > .06: print('  poor collapse', round(best[0], 3), kw.get('name'))
    V, F = best[1:]; V0 = V.copy(); V = project(f, V, 0, 3); bad = np.linalg.norm(V - V0, axis=1) > h * 2; V[bad] = V0[bad]
    N = nrm(grad(f, V, eps)); g = normals(V, F); bad = (N * g).sum(1) < .2; N[bad] = g[bad]
    return Mesh(V, F, N, **kw)
def grid(P, closed=False, caps=(False, False), **kw):
    """P[rows, cols, 3] -> mesh; closed wraps the columns; caps close the ends with a fan"""
    r, c = P.shape[:2]; V = P.reshape(-1, 3); F = []; cc = c if closed else c - 1
    i, j = np.meshgrid(np.arange(r - 1), np.arange(cc), indexing='ij'); i, j = i.ravel(), j.ravel(); j2 = (j + 1) % c; a, b, d, e = i * c + j, i * c + j2, (i + 1) * c + j, (i + 1) * c + j2; F = np.concatenate([np.stack([a, b, e], 1), np.stack([a, e, d], 1)])
    extra = []
    for k, on in enumerate(caps):
        if on: row = 0 if k == 0 else r - 1; idx = len(V) + len(extra); extra.append(P[row].mean(0)); q = np.arange(cc); q2 = (q + 1) % c; f = np.stack([np.full(cc, idx), row * c + q2, row * c + q], 1); F = np.vstack([F, f if k == 0 else f[:, ::-1]])
    if extra: V = np.vstack([V, extra])
    ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); F = F[ar > 1e-10]
    if closed: F = outward(V - V.mean(0), F)
    return Mesh(V, F, **kw)
def lathe(profile, n=20, c=(0, 0, 0), axis=(0, 1, 0), **kw):
    """profile [(radius, height)...] turned around an axis"""
    y = nrm(axis); t = A(1, 0, 0) if abs(y[0]) < .8 else A(0, 0, 1); x = nrm(np.cross(t, y)); z = np.cross(x, y); a = np.arange(n) / n * 2 * np.pi; q = np.asarray(profile, float)
    ring = np.cos(a)[:, None] * x + np.sin(a)[:, None] * z; P = np.asarray(c) + q[:, 0, None, None] * ring[None] + q[:, 1, None, None] * y; return grid(P, True, (q[0, 0] > 1e-6, q[-1, 0] > 1e-6), **kw)
def sweep(path, hw, ht, up, sec=None, n=None, cap=True, closed=False, **kw):
    """section swept along a path. w, t: half width and half thickness (scalar or per sample); up: thickness direction per sample"""
    p = np.asarray(path, float); m = len(p); T = np.gradient(p, axis=0) if not closed else np.roll(p, -1, 0) - np.roll(p, 1, 0); T = nrm(T); up = np.broadcast_to(np.asarray(up, float), (m, 3)); u = nrm(up - (up * T).sum(1, keepdims=True) * T); s = np.cross(u, T)
    if sec is None: a = np.arange(n or 8) / (n or 8) * 2 * np.pi; sec = np.stack([np.cos(a), np.sin(a)], 1)
    hw = np.broadcast_to(hw, m)[:, None, None]; ht = np.broadcast_to(ht, m)[:, None, None]; P = p[:, None] + s[:, None] * sec[None, :, :1] * hw + u[:, None] * sec[None, :, 1:] * ht
    if closed: P = np.vstack([P, P[:1]]); 
    M = grid(P, True, (cap and not closed, cap and not closed), **kw)
    if closed:  # weld the seam so shading is smooth
        k = len(sec); a = np.arange(k); M.N[a] = M.N[-k:] = nrm(M.N[a] + M.N[-k:])
    return M
def tube(path, r, n=6, **kw): p = np.asarray(path, float); T = nrm(np.gradient(p, axis=0)); u = np.where(np.abs(T[:, 1:2]) < .9, UP, A(0, 0, 1)); return sweep(p, r, r, u, n=n, **kw)
RIDGE = lambda k=9, amp=.13, b=2: np.array([[np.cos(a), np.sin(a) * (1 + amp * np.cos(i * np.pi))] for i, a in enumerate(np.linspace(0, np.pi, k))] + [[-np.cos(a), -.45 * np.sin(a)] for a in np.linspace(0, np.pi, b + 2)[1:-1]])
RSEC = lambda e=.3: np.array([[1, 0], [1 - e * .4, 1], [-1 + e * .4, 1], [-1, 0], [-1 + e * .4, -1], [1 - e * .4, -1]])  # soft strap section

# ---------- weights ----------
def blend(P, joints, names, axis=None):
    """names[i] -> names[i+1] at joints[i] = (value, half width) along a scalar"""
    w = {}; left = np.ones(len(P)); 
    for (v, h), nm in zip(joints, names): t = step(v - h, v + h, P); w[nm] = w.get(nm, 0) + left * (1 - t); left = left * t
    w[names[-1]] = w.get(names[-1], 0) + left; return w
def wbody(P, neck=True): return blend(P[:, 1], [(.60, .06), (.765, .07)] + ([(.965, .03)] if neck else []), ['hips', 'spine', 'chest'] + (['neck'] if neck else []))
ARM = nrm(POS['foreL'] - POS['armL'])
def warm(P, s='L'):
    q = P * A(1 if s == 'L' else -1, 1, 1); t = (q - POS['armL']) @ ARM; return blend(t, [(.2, .055), (.386, .02)], ['arm' + s, 'fore' + s, 'hand' + s])
def wmix(a, b, t):
    out = {k: v * (1 - t) for k, v in a.items()}
    for k, v in b.items(): out[k] = out.get(k, 0) + v * t
    return out
def wleg(P, split=.02, hip=(.475, .06), knee=.055, foot=False):
    y = -P[:, 1]; r = step(-split, split, P[:, 0]); th = step(-hip[0] - hip[1], -hip[0] + hip[1], y); kn = step(-.275 - knee, -.275 + knee, y); w = {'hips': 1 - th}
    for s, k in (('L', r), ('R', 1 - r)): w['thigh' + s] = th * k * (1 - kn); w['shin' + s] = th * k * kn
    return w
def wfoot(P, s='L'):
    f = step(.055, .115, P[:, 2]); a = step(.10, .15, P[:, 1]) * (1 - f); return {'shin' + s: a, 'foot' + s: (1 - f) * (1 - a), 'toe' + s: f}

# ---------- baking ----------
def occlusion(M, rays=48, reach=.32, floor=True):
    """hemisphere ray casts against the finished model"""
    V = np.vstack([m.V for m in M]); F = []; o = 0
    for m in M: F.append(m.F + o); o += len(m.V)
    F = np.vstack(F); N = np.vstack([m.N for m in M]); B = BVHTree.FromPolygons(V.tolist(), F.tolist()); rs = np.random.RandomState(4); i = np.arange(rays) + .5; ph = i * 2.399963; r = np.sqrt(i / rays); L = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)], 1)
    t = nrm(np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, UP, A(1, 0, 0)))); b = np.cross(N, t); ao = np.ones(len(V)); inside = np.zeros(len(V)); cast = B.ray_cast; k = np.ones(rays)
    for q in range(len(V)):
        a = rs.rand() * 6.283; ca, sa = np.cos(a), np.sin(a); d = (L[:, :1] * ca - L[:, 1:2] * sa) * t[q] + (L[:, :1] * sa + L[:, 1:2] * ca) * b[q] + L[:, 2:] * N[q]; p = V[q] + N[q] * .0025; s = 0.; bk = 0
        for e in d.tolist():
            h = cast(p, e, reach)
            if h[0] is not None: s += 1 - (h[3] / reach) ** .7; bk += (h[1][0] * e[0] + h[1][1] * e[1] + h[1][2] * e[2]) > 0
        ao[q] = 1 - s / rays; inside[q] = bk / rays
    ao = np.clip(ao, 0, 1); O = 0
    # one round of smoothing along edges removes ray noise
    acc = ao.copy() * 2; cnt = np.full(len(V), 2.)
    for a, b2 in ((0, 1), (1, 2), (2, 0)): np.add.at(acc, F[:, a], ao[F[:, b2]]); np.add.at(cnt, F[:, a], 1)
    ao = acc / cnt
    for m in M:
        k = len(m.V); m.ao = ao[O:O + k]; hid = inside[O:O + k] > .92; O += k
        if m.name not in ('lens', 'shell'): m.F = m.F[~hid[m.F].all(1)]  # nobody can ever see these
        u = np.unique(m.F); r = np.full(k, -1); r[u] = np.arange(len(u)); m.F = r[m.F]
        for a in 'VNCMU': setattr(m, a, getattr(m, a)[u])
        m.ao = m.ao[u]; m.w = {b: v[u] for b, v in m.w.items()}
def pack(M, bones):
    """merge parts into flat arrays"""
    ix = {b: i for i, b in enumerate(bones)}; n = sum(len(m.V) for m in M); W = np.zeros((n, len(bones))); o = 0; F = []
    for m in M:
        assert m.w, 'no weights on ' + m.name
        for b, v in m.w.items(): W[o:o + len(m.V), ix[b]] += v
        F.append(m.F + o); o += len(m.V)
    ji = np.argsort(-W, axis=1)[:, :4]; jw = np.take_along_axis(W, ji, 1); jw[jw < .012] = 0; jw /= jw.sum(1, keepdims=True); jq = np.round(jw * 255).astype(int); jq[:, 0] += 255 - jq.sum(1); ji[jq == 0] = 0
    cat = lambda k: np.vstack([getattr(m, k) for m in M]); ao = np.concatenate([m.ao for m in M]); u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    lk = np.concatenate([np.full(len(m.V), 255 if m.name in ('bindi', 'pixel', 'sweat', 'reye', 'rnose', 'lens', 'card', 'temple', 'button', 'stain', 'buckle') else 0) for m in M]).astype(np.uint8)
    return dict(lock=lk, pos=cat('V').astype(np.float32), nor=cat('N').astype(np.float32), col=np.hstack([u8(cat('C')), u8(ao)[:, None]]), mat=u8(cat('M')), uv=cat('U').astype(np.float32), ji=ji.astype(np.uint8), jw=jq.astype(np.uint8), idx=np.vstack(F).astype(np.uint32))
