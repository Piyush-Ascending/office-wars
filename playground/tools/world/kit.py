# Small modelling kit: every shape is written straight into arrays, in game axes (x, y up, z), with its own smooth normals.
import math, random, numpy as np
MATS = {}                                   # name -> dict(i, col, rough, metal, pat, emit)
def mat(name, col, rough=.6, metal=0, pat=0, emit=0): MATS[name] = dict(i=len(MATS), col=col, rough=rough, metal=metal, pat=pat, emit=emit); return name
def I4(): return np.eye(4)
def T(x, y, z): m = np.eye(4); m[:3, 3] = x, y, z; return m
def RY(a): c, s = math.cos(a), math.sin(a); m = np.eye(4); m[0, 0] = c; m[0, 2] = s; m[2, 0] = -s; m[2, 2] = c; return m
def RX(a): c, s = math.cos(a), math.sin(a); m = np.eye(4); m[1, 1] = c; m[1, 2] = -s; m[2, 1] = s; m[2, 2] = c; return m
def RZ(a): c, s = math.cos(a), math.sin(a); m = np.eye(4); m[0, 0] = c; m[0, 1] = -s; m[1, 0] = s; m[1, 1] = c; return m
def S(x, y=None, z=None): y = x if y is None else y; z = x if z is None else z; return np.diag([x, y, z, 1.])
class Group:
    def __init__(s): s.v, s.n, s.f, s.m, s.base = [], [], [], [], 0
    def add(s, v, n, f, m, xf=None):
        if len(f) == 0: return
        v = np.asarray(v, float); n = np.asarray(n, float); f = np.asarray(f, int)
        if xf is not None:
            v = v @ xf[:3, :3].T + xf[:3, 3]; n = n @ np.linalg.inv(xf[:3, :3]); n = n / np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
        s.v.append(v); s.n.append(n); s.f.append(f + s.base); s.m.append(np.full(len(f), MATS[m]['i'])); s.base += len(v)
    def done(s): return np.concatenate(s.v), np.concatenate(s.n), np.concatenate(s.f), np.concatenate(s.m)
AX = [np.array(a, float) for a in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
def box(g, c, size, m, r=.012, xf=None, skip=''):
    """box with cut edges that shade as round; c is the middle, skip lists faces to leave out: +x -x +y -y +z -z as X x Y y Z z"""
    h = np.array(size, float) / 2; r = min(r, h.min() * .98); c = np.array(c, float); v, n, f = [], [], []; idx = {}
    for a in range(3):
        for sg in (1, -1):
            b, d = (a + 1) % 3, (a + 2) % 3; nm = AX[a] * sg; q = []
            for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = nm * h[a] + AX[b] * su * (h[b] - r) + AX[d] * sv * (h[d] - r); s3 = [0, 0, 0]; s3[a] = sg; s3[b] = su; s3[d] = sv; idx[(a, tuple(s3))] = len(v); q.append(len(v)); v.append(p + c); n.append(nm)
            if sg < 0: q = q[::-1]
            if ('XYZ' if sg > 0 else 'xyz')[a] not in skip: f += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    if r > .0005:
        V = np.array(v); 
        def tri(i, j, k):
            nn = np.cross(V[j] - V[i], V[k] - V[i]); f.append([i, j, k] if nn @ (V[i] + V[j] + V[k] - 3 * c) > 0 else [i, k, j])
        def dead(a, s): return ('XYZ' if s > 0 else 'xyz')[a] in skip
        for a in range(3):
            b, d = (a + 1) % 3, (a + 2) % 3
            for sb in (1, -1):
                for sd in (1, -1):
                    if dead(b, sb) or dead(d, sd): continue
                    def k(ax, sa): s3 = [0, 0, 0]; s3[a] = sa; s3[b] = sb; s3[d] = sd; return idx[(ax, tuple(s3))]
                    p, q, u, w = k(b, -1), k(b, 1), k(d, 1), k(d, -1); tri(p, q, u); tri(p, u, w)
        for sx in (1, -1):
            for sy in (1, -1):
                for sz in (1, -1):
                    if not (dead(0, sx) or dead(1, sy) or dead(2, sz)): tri(*(idx[(a, (sx, sy, sz))] for a in range(3)))
    g.add(v, n, f, m, xf)
def bx(g, x0, y0, z0, x1, y1, z1, m, r=.012, skip='', xf=None): box(g, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), m, r, xf, skip)
def soft(g, c, size, m, r=.08, s=2, xf=None, puff=0):
    """round box for cushions; puff swells the big faces"""
    h = np.array(size, float) / 2; r = min(r, h.min() * .999); inn = h - r; v, n, f = [], [], []; t = [math.tan(math.radians(-45 + 45 * i / s)) for i in range(s + 1)]; row = [(-1, q) for q in t] + [(1, -q) for q in t[::-1]]
    for a in range(3):
        for sg in (1, -1):
            b, d = (a + 1) % 3, (a + 2) % 3; o = len(v); k = len(row)
            for (su, qu) in row:
                for (sv, qv) in row:
                    dr = AX[a] * sg + AX[b] * qu + AX[d] * qv; dr /= np.linalg.norm(dr); p = dr * r + AX[a] * sg * inn[a] + AX[b] * su * inn[b] + AX[d] * sv * inn[d]
                    v.append(p); n.append(dr)
            for i in range(k - 1):
                for j in range(k - 1):
                    q = [o + i * k + j, o + (i + 1) * k + j, o + (i + 1) * k + j + 1, o + i * k + j + 1]; q = q if sg > 0 else q[::-1]; f += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    v = np.array(v) + np.array(c, float); g.add(v, n, f, m, xf)
def lathe(g, prof, m, seg=16, xf=None, sharp=.5, arc=math.tau):
    """turns a list of (radius, height) round the y axis, bottom to top on the outside; corners sharper than `sharp` stay crisp"""
    P = [np.array(p, float) for p in prof]; dirs = [(b - a) / max(1e-9, np.linalg.norm(b - a)) for a, b in zip(P, P[1:])]; rows = []
    for i, p in enumerate(P):
        nn = [np.array([d[1], -d[0]]) for d in (dirs[max(0, i - 1)], dirs[min(len(dirs) - 1, i)])]
        if nn[0] @ nn[1] > sharp: q = nn[0] + nn[1]; q /= np.linalg.norm(q); rows.append((p, q, i)); 
        else: rows += [(p, nn[0], i), (p, nn[1], i)]
    v, n, f = [], [], []; k = seg + 1
    for p, q, _ in rows:
        for j in range(k): a = arc * j / seg; v.append((math.sin(a) * p[0], p[1], math.cos(a) * p[0])); n.append((math.sin(a) * q[0], q[1], math.cos(a) * q[0]))
    for i in range(len(rows) - 1):
        if rows[i][2] == rows[i + 1][2]: continue
        for j in range(seg):
            a, b, c, d = i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j
            if rows[i][0][0] > 1e-6: f.append([a, b, c])
            if rows[i + 1][0][0] > 1e-6: f.append([a, c, d])
    g.add(v, n, f, m, xf)
def cyl(g, x, y0, z, r, y1, m, r1=None, seg=14, b=.006, xf=None): r1 = r if r1 is None else r1; b = min(b, (y1 - y0) / 3, r / 3); X = T(x, 0, z); lathe(g, [(0, y0), (r - b, y0), (r, y0 + b), (r1, y1 - b), (r1 - b, y1), (0, y1)], m, seg, X if xf is None else xf @ X)
def tube(g, pts, r, m, seg=8, xf=None, close=False):
    P = np.array(pts, float); k = len(P); v, n, f = [], [], []; up = None
    for i in range(k):
        t = (P[(i + 1) % k] - P[i - 1]) if close else (P[min(k - 1, i + 1)] - P[max(0, i - 1)]); t /= max(1e-9, np.linalg.norm(t))
        if up is None: up = np.array([0, 1, 0.]) if abs(t[1]) < .9 else np.array([1., 0, 0])
        a = np.cross(t, up); a /= np.linalg.norm(a); up = np.cross(a, t)
        for j in range(seg): q = math.tau * j / seg; d = a * math.cos(q) + up * math.sin(q); v.append(P[i] + d * r); n.append(d)
    for i in range(k if close else k - 1):
        for j in range(seg): a, b, c, d = i * seg + j, i * seg + (j + 1) % seg, ((i + 1) % k) * seg + (j + 1) % seg, ((i + 1) % k) * seg + j; f += [[a, c, b], [a, d, c]]
    g.add(v, n, f, m, xf)
def leaf(g, L, W, bend, m, xf, seg=4, fold=.25, tip=.1):
    """a blade that rises along +z and falls over; two halves with a fold in the middle"""
    v, n, f = [], [], []; y = z = 0; a = 0
    for i in range(seg + 1):
        t = i / seg; w = W * (math.sin(math.pi * min(1, .12 + t * .88)) ** .75 * (1 - tip * t)) if i < seg else W * .04; nn = np.array([0, math.cos(a), math.sin(a)])
        for sx in (-1, 0, 1): v.append((sx * w, y + abs(sx) * w * fold, z)); q = nn + np.array([-sx * fold * 1.4, 0, 0]); n.append(q / np.linalg.norm(q))
        st = L / seg; y += -math.sin(a) * st; z += math.cos(a) * st; a += bend / seg
    for i in range(seg):
        for j in range(2): a0 = i * 3 + j; f += [[a0, a0 + 3, a0 + 4], [a0, a0 + 4, a0 + 1]]
    g.add(v, n, f, m, xf)
