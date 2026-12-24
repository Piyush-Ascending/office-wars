"""python3 build.py [id ...]  models -> /tmp/ch/raw/<id>.(json|bin); then node pack.mjs"""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cast import *
OUT = '/tmp/ch/raw/'; os.makedirs(OUT, exist_ok=True)
def write(id, d, head):
    off = 0; blob = b''; head['arrays'] = {}
    for k, v in d.items(): b = np.ascontiguousarray(v).tobytes(); b += b'\0' * (-len(b) % 4); head['arrays'][k] = [off, v.size, str(v.dtype)]; blob += b; off += len(b)
    open(OUT + id + '.bin', 'wb').write(blob); json.dump(head, open(OUT + id + '.json', 'w'))
for id in sys.argv[1:] or list(CASTF):
    t = time.time(); M, ex, info = CASTF[id](); t1 = time.time()
    if id == 'props':
        for name, ms, at in info['props']:
            for m in ms: m.w = m.w or {'root': np.ones(len(m.V))}
            occlusion(ms, 32, .1); write('prop_' + name, pack(ms, ['root']), dict(at=at)); print('prop', name, sum(len(m.F) for m in ms))
        continue
    occlusion(M); bones = [b[0] for b in BONES] + [e['name'] for e in ex]; H = info.pop('H'); d = pack(M, bones); xs, ys = np.linspace(-.19, .19, 20), np.linspace(1.06, 1.44, 20); X_, Y_ = np.meshgrid(xs, ys); z = H.front(X_, Y_)[:, 2]
    write(id, d, dict(extras=ex, faceZ=[int(round(v * 1e4)) for v in z], **info)); by = {}
    for m in M: by[m.name] = by.get(m.name, 0) + len(m.F)
    print(id, 'tris', len(d['idx']), 'verts', len(d['pos']), by, 'model %.1fs ao %.1fs' % (t1 - t, time.time() - t1))
