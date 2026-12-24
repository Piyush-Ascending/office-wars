"""python3 atlas.py -> assets/chars/atlas.webp, the few printed things. R[name] = (u0, v0, u1, v1), v down"""
import os, numpy as np
R = {k: tuple(v / 1024 for v in r) for k, r in dict(white=(0, 0, 16, 16), saree=(16, 16, 528, 528), shirt=(544, 16, 1008, 480), border=(16, 544, 528, 624), stubble=(16, 640, 528, 896), card=(544, 496, 672, 656), mug=(688, 496, 1008, 656), tattoo=(544, 672, 800, 864), heart=(816, 672, 1008, 864), screen=(16, 912, 176, 1016), knit=(192, 912, 352, 1016)).items()}
def rect(name, u, v): a, b, c, d = R[name]; u, v = np.clip(u, 0.004, .996), np.clip(v, 0.004, .996); return np.stack([a + (c - a) * u, b + (d - b) * v], 1)
def draw(out):
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
    K = 2; im = Image.new('RGB', (1024 * K, 1024 * K), 'white'); rs = np.random.RandomState(7)
    def tile(name): a, b, c, d = [int(round(v * 1024 * K)) for v in R[name]]; t = Image.new('RGB', (c - a, d - b), 'white'); return t, ImageDraw.Draw(t), lambda: im.paste(t, (a, b)), c - a, d - b
    def flower(d, x, y, r, col, leaf, a0=0, n=5):
        for s in (-1, 1): a = a0 + s * 1.1 + 1.57; ex, ey = x + np.cos(a) * r * 2.1, y + np.sin(a) * r * 2.1; d.line([x, y, ex, ey], fill=leaf, width=int(r * .22)); d.ellipse([ex - r * .45, ey - r * .3, ex + r * .45, ey + r * .3], fill=leaf)
        for i in range(n): a = a0 + i / n * 6.283; q = r * .62; d.ellipse([x + np.cos(a) * q - r * .48, y + np.sin(a) * q - r * .48, x + np.cos(a) * q + r * .48, y + np.sin(a) * q + r * .48], fill=col)
        d.ellipse([x - r * .3, y - r * .3, x + r * .3, y + r * .3], fill='#fff0b8')
    t, d, done, w, h = tile('saree'); d.rectangle([0, 0, w, h], fill='#fdf6e4')
    for i in range(7):
        for j in range(7): x, y = (i + .5 + (j % 2) * .5 + rs.uniform(-.12, .12)) * w / 7, (j + .5 + rs.uniform(-.1, .1)) * h / 7; flower(d, x, y, 17 + rs.randint(8), ['#e0705a', '#d98a3c', '#c95a72'][rs.randint(3)], '#c9a24a', rs.uniform(0, 6))
    done()
    t, d, done, w, h = tile('border'); d.rectangle([0, 0, w, h], fill='#d98a34'); d.rectangle([0, h * .10, w, h * .90], fill='#f6cf7a'); 
    for i in range(16):
        x = (i + .5) * w / 16; c = ['#c4465e', '#7b8f5a', '#e0705a', '#b0566e'][i % 4]; d.polygon([(x, h * .18), (x + w / 38, h * .5), (x, h * .82), (x - w / 38, h * .5)], fill=c); d.ellipse([x - 7, h * .5 - 7, x + 7, h * .5 + 7], fill='#fff2c4'); d.line([x + w / 32, h * .16, x + w / 32, h * .84], fill='#b9702c', width=4)
    done()
    # shirt: big leaves and birds of paradise, own drawing
    t, d, done, w, h = tile('shirt'); d.rectangle([0, 0, w, h], fill='#37305c')
    def leaf(x, y, l, a, c, c2):
        n = 14; p = []; q = []
        for i in range(n + 1): k = i / n; r = np.sin(np.pi * k ** .8) * l * .24; px, py = x + np.cos(a) * l * k, y + np.sin(a) * l * k; p.append((px - np.sin(a) * r, py + np.cos(a) * r)); q.append((px + np.sin(a) * r, py - np.cos(a) * r))
        d.polygon(p + q[::-1], fill=c); d.line([x, y, x + np.cos(a) * l * .95, y + np.sin(a) * l * .95], fill=c2, width=5)
        for i in range(2, 11, 2): d.line([(x + np.cos(a) * l * i / n), (y + np.sin(a) * l * i / n), *p[i + 2]], fill=c2, width=3); d.line([(x + np.cos(a) * l * i / n), (y + np.sin(a) * l * i / n), *q[i + 2]], fill=c2, width=3)
    for i in range(6):
        for j in range(6):
            x, y = (i + .5 + (j % 2) * .5 + rs.uniform(-.15, .15)) * w / 6, (j + .5 + rs.uniform(-.15, .15)) * h / 6; a = rs.uniform(0, 6.28); k = rs.randint(4)
            leaf(x, y, 120, a, ['#b9567c', '#e08a7a', '#5b5a9e', '#8c4c86'][k], ['#7a3a68', '#a85a68', '#433f7c', '#5f3468'][k]); leaf(x, y, 92, a + 1.0, ['#e08a7a', '#5b5a9e', '#b9567c', '#d9a07a'][k], '#4a3a6c')
            if k % 2: flower(d, x, y, 24, '#f0b7a0', '#5f8a7a', a)
    done()
    # stubble: tiny dots that thin out towards the edges
    t, d, done, w, h = tile('stubble')
    for _ in range(800):
        x, y = rs.uniform(-1, 1), rs.uniform(0, 1); p = np.exp(-(abs(x) / .72) ** 4) * (np.clip((y - (.20 + .10 * np.cos(x * 5))) / .3, 0, 1)) * np.clip((1 - y) / .12, 0, 1)
        if rs.rand() < p * .75: r = rs.uniform(1.8, 3.4); X, Y = (x + 1) / 2 * w, y * h; c = tuple(int(v) for v in (178 + rs.randint(45), 140 + rs.randint(40), 122 + rs.randint(40))); d.ellipse([X - r, Y - r, X + r, Y + r], fill=c)
    soft = Image.new('L', (w, h), 0); a = np.array(soft, float); yy, xx = np.mgrid[0:h, 0:w]; xn = xx / w * 2 - 1; yn = yy / h; sh = np.exp(-(np.abs(xn) / .7) ** 4) * np.clip((yn - .25 - .1 * np.cos(xn * 5)) / .4, 0, 1) * np.clip((1 - yn) / .15, 0, 1) * .07; arr = np.array(t.filter(ImageFilter.GaussianBlur(.6)), float) * (1 - sh[..., None] * np.array([.6, 1, 1.1])); t = Image.fromarray(arr.clip(0, 255).astype('uint8')); a, b, _, _ = [int(round(v * 1024 * K)) for v in R['stubble']]; im.paste(t, (a, b))
    F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    t, d, done, w, h = tile('card'); d.rectangle([0, 0, w, h], fill='#fbfaff'); d.rectangle([0, 0, w, h * .16], fill='#6a45bd'); d.ellipse([w * .33, h * .24, w * .67, h * .24 + w * .34], fill='#cfc4ea'); d.pieslice([w * .24, h * .46, w * .76, h * .78], 180, 360, fill='#cfc4ea'); d.rounded_rectangle([w * .2, h * .70, w * .8, h * .76], 8, fill='#8a7fa8'); d.rounded_rectangle([w * .3, h * .82, w * .7, h * .87], 8, fill='#c6c0d6'); done()
    t, d, done, w, h = tile('mug'); f = ImageFont.truetype(F, 122); s = 'LEGEND'; b = d.textbbox((0, 0), s, font=f); d.text(((w - b[2] - b[0]) / 2, h * .40 - (b[3] + b[1]) / 2), s, font=f, fill='#23202c', stroke_width=5, stroke_fill='#23202c'); d.rounded_rectangle([w * .16, h * .70, w * .84, h * .76], 10, fill='#7a55d0'); done()
    t, d, done, w, h = tile('tattoo'); c = '#a08a90'; cx, cy = w / 2, h / 2
    for i in range(8): a = i / 8 * 6.283; d.polygon([(cx + np.cos(a) * 60, cy + np.sin(a) * 60), (cx + np.cos(a + .3) * 105, cy + np.sin(a + .3) * 105), (cx + np.cos(a) * 165, cy + np.sin(a) * 165), (cx + np.cos(a - .3) * 105, cy + np.sin(a - .3) * 105)], fill=c)
    d.ellipse([cx - 48, cy - 48, cx + 48, cy + 48], outline=c, width=14); d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=c)
    for s in (-1, 1):
        for i in range(3): d.arc([cx + s * 150 - 60 - i * 14, cy - 60 - i * 14, cx + s * 150 + 60 + i * 14, cy + 60 + i * 14], 90 if s < 0 else 270, 270 if s < 0 else 450, fill=c, width=8)
    done()
    t, d, done, w, h = tile('heart'); n = 60; p = []
    for i in range(n): a = i / n * 6.283; p.append((w / 2 + 16 * np.sin(a) ** 3 * w / 48, h * .47 - (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)) * w / 48))
    d.polygon(p, fill='#8a5bd6'); done()
    t, d, done, w, h = tile('screen'); d.rectangle([0, 0, w, h], fill='#2b2540')
    for i in range(4): d.rounded_rectangle([w * .08, h * (.1 + i * .22), w * (.5 + .4 * rs.rand()), h * (.24 + i * .22)], 10, fill=['#8b6fe0', '#4a4170', '#5a90d8', '#4a4170'][i])
    done()
    im.resize((1024, 1024), Image.LANCZOS).save(out, quality=86, method=6); print('atlas', os.path.getsize(out))
if __name__ == '__main__': draw(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/chars/atlas.webp'))
