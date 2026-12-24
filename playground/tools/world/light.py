# Cleans the baked light (a filter that looks at position and direction, so nothing leaks between surfaces) and writes small WebP pictures.
import numpy as np, os
from PIL import Image
S = os.environ.get('STYLE', '1'); T = '/tmp/owbake/' if S == '1' else '/tmp/owbake2/'; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/world/' if S == '1' else '../../assets/world2/')
for k in ('in', 'out'):
    P = np.load(T + k + '_POSITION.npy'); N = np.load(T + k + '_NORMAL.npy') * 2 - 1; N /= np.maximum(1e-4, np.linalg.norm(N, axis=2, keepdims=True))
    for w in ('lamp', 'sky'):
        a = np.minimum(np.load(T + f'{k}_{w}.npy'), 8)
        if w == 'sky': a = a.mean(2, keepdims=True)
        for _ in range(2):                                   # a texel may not outshine its neighbours
            q = np.sort(np.stack([np.roll(a, (y, x), (0, 1)) for y in (-1, 0, 1) for x in (-1, 0, 1) if x or y]), 0); a = np.minimum(a, q[5] * 1.05 + .002)
        a = np.sqrt(a)                                       # fireflies count less
        for step, sig in ((1, .10), (2, .13), (4, .16)):
            s = np.zeros_like(a); t = np.zeros(a.shape[:2] + (1,), np.float32); lum = a.mean(2, keepdims=True)
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    sh = (dy * step, dx * step); q = np.roll(a, sh, (0, 1)); p = np.roll(P, sh, (0, 1)); n = np.roll(N, sh, (0, 1)); d = ((p - P) ** 2).sum(2, keepdims=True); g = np.exp(-d / (2 * sig * sig) - (dx * dx + dy * dy) / 5) * np.clip((n * N).sum(2, keepdims=True) * 4 - 3, 0, 1) * np.exp(-((np.roll(lum, sh, (0, 1)) - lum) / (.34 / step ** .7)) ** 2) + (1e-5 if dx == dy == 0 else 0); s += q * g; t += g
            a = s / t
        v = a * a; print(k, w, 'mean', round(float(v.mean()), 3), 'p99', round(float(np.percentile(v, 99)), 3))
        img = np.sqrt(np.clip(v * (1 if w == 'sky' else 1.6) / (1 if w == 'sky' else 8), 0, 1)); img = (img[::-1] * 255 + .5).astype(np.uint8); img = np.repeat(img, 3, 2) if w == 'sky' else img; f = O + f'{k}_{w}.webp'; Image.fromarray(img).save(f, quality=88 if w == 'lamp' else 82, method=6); print(f, os.path.getsize(f) // 1024, 'KB')
