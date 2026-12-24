# Builds the cabin and its plaza, bakes its light and writes assets/world/.   python3 cabin.py [preview|final] [nobake]
import sys, os, math, random, json, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import bpy, bmesh
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; BAKE = 'nobake' not in sys.argv; STYLE = os.environ.get('STYLE', '1'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/world/' if STYLE == '1' else '../../assets/world2/'); TMP = '/tmp/owbake/' if STYLE == '1' else '/tmp/owbake2/'; os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
random.seed(4); PI = math.pi; R = random.uniform
# patterns: 0 plain, 1 wood, 2 cloth, 3 floor tiles (inside), 4 paving, 5 plaster, 6 rug, 7 upright boards, 8 soil, 9 brushed metal
mat('floor', '#a19a9c', .30, 0, 3); mat('wall', '#d2c6c4', .85, 0, 5); mat('plum', '#5a35a0', .8, 0, 5); mat('dark', '#3a3548', .75, 0, 5); mat('ceil', '#3d3947', .85, 0, 5); mat('beam', '#484354', .6); mat('duct', '#7d7a8c', .38, .3, 9)
mat('wood', '#d39a5f', .5, 0, 1); mat('woodDark', '#8a5735', .5, 0, 1); mat('white', '#ece8ea', .45); mat('top', '#e9e4e2', .38); mat('grey', '#8b8794', .55); mat('frame', '#1b1a21', .42, .4); mat('black', '#15141a', .5); mat('steel', '#c6c8d2', .28, .85, 9)
mat('chair', '#2c2d3b', .85, 0, 2); mat('chairB', '#3d3f52', .8, 0, 2); mat('yellow', '#ffb70f', .8, 0, 2); mat('greyC', '#8d8a9c', .88, 0, 2); mat('sofa', '#7a5bd0', .85, 0, 2); mat('sofaB', '#8d70e0', .85, 0, 2); mat('coral', '#ff5f4b', .8, 0, 2); mat('teal', '#12b7a6', .6); mat('felt', '#6a49c4', .92, 0, 2)
mat('red', '#e8222e', .35); mat('blue', '#1f57e0', .35); mat('pink', '#ff5fa8', .6); mat('yel', '#ffc21a', .5); mat('green', '#2fae58', .6); mat('paper', '#f7f3ea', .8); mat('note1', '#ffe14d', .8); mat('note2', '#ff8ac2', .8); mat('note3', '#7fe0ff', .8); mat('soil', '#3a2a22', .95, 0, 8); mat('rug', '#4a3b86', .95, 0, 6); mat('terra', '#d1704a', .7)
mat('lamp', '#ffc27c', .5, 0, 0, 7.0); mat('lampOut', '#ffc988', .5, 0, 0, 6.0); mat('neonP', '#ff4fd0', .5, 0, 0, 6.5); mat('neonV', '#9a5bff', .5, 0, 0, 6.5); mat('neonY', '#ffb81f', .5, 0, 0, 5.0); mat('glowY', '#ffc02e', .5, 0, 0, 2.6); mat('ledB', '#5ab4ff', .5, 0, 0, 3.0); mat('bulb', '#ffcf7a', .5, 0, 0, 8.0); mat('fridge', '#dff1ff', .5, 0, 0, 1.4); mat('letW', '#ffffff', .5, 0, 0, 1.5); mat('letY', '#ffc21a', .5, 0, 0, 1.9)
mat('leafA', '#3f9a3a', .5); mat('leafB', '#5dbb3f', .5); mat('leafC', '#2c7d44', .5); mat('leafD', '#8fd04a', .5); mat('bloomP', '#ff4f9a', .6); mat('bloomY', '#ffc83a', .6)
mat('pave', '#878188', .7, 0, 4); mat('shell', '#35313f', .55, 0, 7); mat('shellW', '#c98f57', .6, 0, 7); mat('kerb', '#cfc9cf', .8, 0, 5); mat('roof', '#5b5763', .9, 0, 5)
if STYLE == '2':     # playground 2: walnut, leather, concrete, deep green and brass in place of the candy colours
    for k, c in dict(floor='#8d8984', wall='#cbc2b6', plum='#24423f', dark='#2f3233', ceil='#343536', beam='#3f4040', duct='#85837f', wood='#9c6b40', woodDark='#5a3a25', white='#dedad3', top='#cfc8bd', grey='#7f7e7b', chair='#26282b', chairB='#34383c', yellow='#b98330', greyC='#77756f', sofa='#7f4a2b', sofaB='#8f5533',
            coral='#a8503c', teal='#2f6f68', felt='#38484c', red='#b3282b', blue='#2a4d84', pink='#b56a68', yel='#cf9a35', green='#3f7d4d', note1='#ecd36a', note2='#d99a8c', note3='#9cc3cc', rug='#5a3528', neonP='#ff6a3d', neonV='#ffb978', letY='#ffb52e', leafA='#386f33', leafB='#4d8a3a', leafC='#275a36', leafD='#7ba046',
            bloomP='#b5533c', bloomY='#d9a441', pave='#7f7b76', shell='#2b2c2e', shellW='#875a37', kerb='#b9b4ad', roof='#4f4f4f').items(): MATS[k]['col'] = c
    MATS['sofa'].update(rough=.42, pat=0); MATS['sofaB'].update(rough=.45, pat=0); MATS['plum'].update(rough=.7)
IN, EX, LV, EV = Group(), Group(), Group(), Group()          # inside, outside, leaves inside, leaves outside
X0, X1, Z0, Z1, H = -9, 7, 46, 57, 3.3; lights = []; screens = []; prints = []; solids = []; seats = {}
def solid(x0, z0, x1, z1, y1, y0=0): solids.append([round(v, 3) for v in (x0, y0, z0, x1, y1, z1)])

# ---------- shell ----------
def skin(g, x0, y0, z0, x1, y1, z1, m, keep): bx(g, x0, y0, z0, x1, y1, z1, m, .0, ''.join(c for c in 'XxYyZz' if c not in keep))
skin(IN, X0, -.1, Z0, X1, 0, Z1, 'floor', 'Y'); skin(IN, X0, H, Z0, X1, H + .1, Z1, 'ceil', 'y')
WX = [2.9, 6.7, .95, 2.75]; WE = [46.35, 49.95, .55, 2.75]          # back window x0 x1 y0 y1, east window z0 z1 y0 y1
def wall_z(z0, z1, m, g, keep, xs, win=None):
    a, b = xs
    if not win: skin(g, a, 0, z0, b, H, z1, m, keep); return
    w0, w1, y0, y1 = win; skin(g, a, 0, z0, w0, H, z1, m, keep); skin(g, w1, 0, z0, b, H, z1, m, keep); skin(g, w0, 0, z0, w1, y0, z1, m, keep); skin(g, w0, y1, z0, w1, H, z1, m, keep)
def wall_x(x0, x1, m, g, keep, zs, win=None):
    a, b = zs
    if not win: skin(g, x0, 0, a, x1, H, b, m, keep); return
    w0, w1, y0, y1 = win; skin(g, x0, 0, a, x1, H, w0, m, keep); skin(g, x0, 0, w1, x1, H, b, m, keep); skin(g, x0, 0, w0, x1, y0, w1, m, keep); skin(g, x0, y1, w0, x1, H, w1, m, keep)
wall_z(Z1, Z1 + .1, 'wall', IN, 'z', (2.3, X1), WX); wall_z(Z1, Z1 + .1, 'plum', IN, 'z', (-5.2, 2.3)); wall_z(Z1, Z1 + .1, 'dark', IN, 'z', (X0, -5.2))
wall_x(X0 - .1, X0, 'dark', IN, 'X', (50.5, Z1)); wall_x(X0 - .1, X0, 'wall', IN, 'X', (Z0, 50.5)); wall_x(X1, X1 + .1, 'wall', IN, 'x', (Z0, Z1), WE)
wall_z(Z1 + .1, Z1 + .3, 'shell', EX, 'Z', (X0 - .3, X1 + .3), WX); wall_x(X0 - .3, X0 - .1, 'shell', EX, 'x', (Z0, Z1 + .3)); wall_x(X1 + .1, X1 + .3, 'shellW', EX, 'X', (Z0, Z1 + .3), WE)
bx(EX, X0 - .45, H + .1, Z0 - .15, X1 + .45, H + .95, Z1 + .45, 'shell', .03, 'yY'); skin(EX, X0 - .4, H + .75, Z0 - .1, X1 + .4, H + .8, Z1 + .4, 'roof', 'Y'); 
for a in ((X0 - .45, Z0 - .15, X1 + .45, Z0 - .05), (X0 - .45, Z1 + .35, X1 + .45, Z1 + .45), (X0 - .45, Z0 - .05, X0 - .35, Z1 + .35), (X1 + .35, Z0 - .05, X1 + .45, Z1 + .35)): bx(EX, a[0], H + .9, a[1], a[2], H + 1.02, a[3], 'frame', .015)
def winframe(kind, a, b, y0, y1, at, bars):
    for g, d0, d1 in ((IN, -.03, .11), (EX, .11, .33)):
        for p in [(a - .05, y0 - .05, b + .05, y0 + .02), (a - .05, y1 - .02, b + .05, y1 + .05), (a - .05, y0, a + .02, y1), (b - .02, y0, b + .05, y1)] + [(x - .025, y0, x + .025, y1) for x in bars]:
            if kind == 'z': bx(g, p[0], p[1], at + d0, p[2], p[3], at + d1, 'frame', .008)
            else: bx(g, at + d0, p[1], p[0], at + d1, p[3], p[2], 'frame', .008)
winframe('z', WX[0], WX[1], WX[2], WX[3], Z1, [4.15, 5.45]); winframe('x', WE[0], WE[1], WE[2], WE[3], X1, [47.55, 48.75])
bx(IN, WX[0] - .1, WX[2] - .09, Z1 - .2, WX[1] + .1, WX[2] - .04, Z1 + .02, 'top', .01); bx(IN, X1 - .2, WE[2] - .09, WE[0] - .1, X1 + .02, WE[2] - .04, WE[1] + .1, 'top', .01)
# glass front: thin black frames, door 1.9 m wide, a clear way through
D0, D1 = -1.95, -.05
for x in [X0 + .04, -7.25, -5.5, -3.72, D0 - .03, D1 + .03, 1.72, 3.5, 5.25, X1 - .04]: bx(IN, x - .035, 0, Z0 - .04, x + .035, H, Z0 + .07, 'frame', .008); solid(x - .04, Z0 - .05, x + .04, Z0 + .08, H)
for a, b in ((X0, D0), (D1, X1)): bx(IN, a, 0, Z0 - .035, b, .12, Z0 + .065, 'frame', .008); solid(a, Z0 - .04, b, Z0 + .07, H)
bx(IN, X0, 2.45, Z0 - .035, X1, 2.53, Z0 + .065, 'frame', .008); bx(IN, X0, H - .12, Z0 - .035, X1, H, Z0 + .065, 'frame', .008); bx(IN, D0, 0, Z0 - .02, D1, .012, Z0 + .08, 'steel', .004)
for z in (Z0 + .02,): bx(IN, D0 - 1.62, .1, z + .10, D0 - .1, 2.43, z + .12, 'frame', .004, 'XxYyZz')     # parked sliding leaf is glass, made in js
# ceiling: beams, ducts, tray, pipes
for z in (48.7, 51.5, 54.3): bx(IN, X0, 3.02, z - .09, X1, H, z + .09, 'beam', .015, 'YXx')
for x in (-4.6, 2.0): bx(IN, x - .1, 2.9, Z0 + .1, x + .1, H, Z1, 'beam', .015, 'YZz')
lathe(IN, [(.15, X0), (.15, X1)], 'duct', 14, T(0, 3.12, 52.6) @ RZ(-PI / 2)); 
for x in range(-8, 7, 2): lathe(IN, [(.15, -.03), (.165, -.03), (.165, .03), (.15, .03)], 'duct', 14, T(x, 3.12, 52.6) @ RZ(-PI / 2))
lathe(IN, [(.11, Z0), (.11, Z1)], 'duct', 12, T(-3.4, 3.13, 0) @ RX(PI / 2))
for x in (-.2, -.12, 5.9): lathe(IN, [(.022, Z0), (.022, Z1)], 'red' if x == 5.9 else 'grey', 6, T(x, 3.24, 0) @ RX(PI / 2))
for x, z in ((-6.8, 54.4), (4.6, 47.2)):  # air vents
    bx(IN, x - .38, 3.0, z - .38, x + .38, 3.1, z + .38, 'grey', .02); 
    for i in range(5): bx(IN, x - .32, 2.985, z - .3 + i * .14, x + .32, 3.0, z - .24 + i * .14, 'black', .003)
def strip(x, z, L=2.7, along='x', y=2.86):
    X = T(x, y, z) if along == 'x' else T(x, y, z) @ RY(PI / 2); bx(IN, -L / 2, 0, -.055, L / 2, .07, .055, 'black', .008, 'y', X); bx(IN, -L / 2 + .01, -.012, -.045, L / 2 - .01, .004, .045, 'lamp', .004, 'Y', X)
    for e in (-1, 1): bx(IN, e * L * .38 - .006, .07, -.006, e * L * .38 + .006, H - y, .006, 'black', 0, 'Yy', X)
    lights.append(('area', (x, y - .02, z), (L, .1) if along == 'x' else (.1, L), (1, .78, .52), 34 * L / 2.7))
for z in (47.35, 50.1, 52.95, 55.6): strip(4.55, z); strip(.55, z, 1.9)
for z in (47.35, 50.1, 52.95, 55.6): strip(-2.95, z, 2.2)
def ring(x, y, z, r, k=40):
    tube(IN, [(x + math.sin(a) * r, y, z + math.cos(a) * r) for a in np.linspace(0, math.tau, k, False)], .035, 'lamp', 6, None, True); tube(IN, [(x + math.sin(a) * r, y + .045, z + math.cos(a) * r) for a in np.linspace(0, math.tau, k, False)], .04, 'black', 6, None, True)
    for i in range(3): a = i * math.tau / 3; tube(IN, [(x + math.sin(a) * r, y + .05, z + math.cos(a) * r), (x, H, z)], .005, 'black', 4)
    for i in range(6): a = i * math.tau / 6; lights.append(('area', (x + math.sin(a) * r, y - .05, z + math.cos(a) * r), (.35, .35), (1, .78, .55), 11))
ring(-6.9, 2.45, 48.15, .85)
def pendant(x, z, y=1.95):
    lathe(IN, [(.20, y), (.17, y + .1), (.05, y + .2), (.02, y + .24)], 'yel', 16, T(x, 0, z)); lathe(IN, [(.02, y + .22), (.05, y + .18), (.16, y + .09), (.185, y + .003)][::-1], 'white', 16, T(x, 0, z)); soft(IN, (x, y + .07, z), (.1, .1, .1), 'bulb', .05, 1); tube(IN, [(x, y + .22, z), (x, H, z)], .006, 'black', 4); lights.append(('point', (x, y + .02, z), .06, (1, .72, .42), 26))
pendant(-6.55, 53.95, 1.98); pendant(-7.9, 56.0, 2.05); pendant(-6.2, 56.0, 2.05)

# ---------- furniture ----------
def chair(g, x, z, yaw, h=.42, back=.06, m='chair', arms=True):
    X = T(x, 0, z) @ RY(yaw)
    for i in range(5):
        Y = X @ RY(i * math.tau / 5 + .3); box(g, (0, .075, .15), (.045, .04, .27), 'black', .012, Y); lathe(g, [(.0, -.02), (.028, -.02), (.028, .02), (0, .02)], 'black', 8, Y @ T(0, .03, .275) @ RZ(PI / 2))
    cyl(g, 0, .08, 0, .032, h - .06, 'steel', seg=10, xf=X); box(g, (0, h - .065, 0), (.24, .03, .22), 'black', .01, X); soft(g, (0, h - .02, .01), (.47, .09, .45), m, .042, 2, X)
    B = X @ T(0, h + .08, -.19) @ RX(-back); v, n, f = [], [], []; nx, ny = 6, 6
    for side in (1, -1):
        o = len(v)
        for j in range(ny + 1):
            for i in range(nx + 1):
                u, w = i / nx * 2 - 1, j / ny; wd = .215 * (1 - .22 * w ** 3) * (1 - .10 * (1 - w) ** 2); zz = .055 * u * u - .03 * math.sin(w * PI) - .02; v.append((u * wd, w * .52, zz + side * .02 * (1 - abs(u) ** 6) * (1 if 0 < j < ny else .2))); q = np.array([-u * .45 * side, -.05 * side * (w - .5) * 4, 1. * side]); n.append(q / np.linalg.norm(q))
        for j in range(ny):
            for i in range(nx): a = o + j * (nx + 1) + i; b, c, d = a + 1, a + nx + 2, a + nx + 1; f += [[a, b, c], [a, c, d]] if side > 0 else [[a, c, b], [a, d, c]]
    rim = [j * (nx + 1) for j in range(ny + 1)] + [ny * (nx + 1) + i for i in range(1, nx + 1)] + [j * (nx + 1) + nx for j in range(ny - 1, -1, -1)] + [i for i in range(nx - 1, 0, -1)]; k = (nx + 1) * (ny + 1)
    for a, b in zip(rim, rim[1:] + rim[:1]): f += [[a, b, b + k], [a, b + k, a + k]]
    g.add(v, n, f, 'chairB' if m == 'chair' else m, B); box(g, (0, .02, -.06), (.07, .34, .025), 'black', .01, B); box(g, (0, h - .07, -.14), (.07, .03, .20), 'black', .01, X)
    if arms:
        for e in (-1, 1): box(g, (e * .255, h + .06, -.02), (.03, .17, .05), 'black', .01, X); soft(g, (e * .255, h + .16, .02), (.055, .035, .24), 'black', .016, 1, X)
def cup(g, x, y, z, m='white', s=1): lathe(g, [(0, y), (.032 * s, y), (.038 * s, y + .085 * s), (.033 * s, y + .085 * s), (.030 * s, y + .06 * s), (0, y + .058 * s)], m, 12, T(x, 0, z)); tube(g, [(x + math.cos(a) * .024 * s + .038 * s, y + .045 * s + math.sin(a) * .026 * s, z) for a in np.linspace(-1.5, 1.5, 6)], .006 * s, m, 5)
def keyboard(g, x, y, z, yaw=0, m='black', keys='grey'):
    X = T(x, y, z) @ RY(yaw); box(g, (0, .01, 0), (.38, .018, .13), m, .006, X)
    for i in range(4): box(g, (0, .022, -.045 + i * .03), (.355, .008, .022), keys, .003, X)
def monitor(x, y, z, yaw, tile, w=.62, h=.365, m='black'):
    X = T(x, y, z) @ RY(yaw); box(IN, (0, .008, 0), (.24, .016, .17), 'frame', .006, X); box(IN, (0, .12, -.035), (.05, .22, .02), 'frame', .006, X); box(IN, (0, .16 + h / 2, 0), (w + .024, h + .024, .028), m, .009, X); c = X @ np.array([0, .16 + h / 2, .0155, 1]); screens.append([*[round(float(v), 4) for v in c[:3]], round(yaw, 4), w, h, tile])
    p = X @ np.array([0, .16 + h / 2, .05, 1]); lights.append(('screen', tuple(p[:3]), (w, h), (.35, .6, 1), 5, yaw))
def paperstack(x, y, z, k=3, yaw=0):
    for i in range(k): box(IN, (0, .004 + i * .008, 0), (.21, .007, .29), 'paper', .001, T(x + R(-.01, .01), y, z + R(-.01, .01)) @ RY(yaw + R(-.15, .15)))
def notes(x, y, z, yaw, k=3):
    for i in range(k): box(IN, (i * .055 - .05, R(-.01, .01), 0), (.045, .045, .002), ('note1', 'note2', 'note3')[i % 3], 0, T(x, y, z) @ RY(yaw) @ RZ(R(-.2, .2)))
# four desks, back to back
DY = .67
for cx in (2.9, 4.62):
    for sg in (-1, 1):
        z = 53 + sg * .40; box(IN, (cx, DY - .016, z), (1.68, .034, .74), 'top', .012); solid(cx - .84, 52.24, cx + .84, 53.76, .7)
        for e in (-1, 1): box(IN, (cx + e * .80, (DY - .03) / 2, z), (.045, DY - .03, .66), 'white', .012)
    box(IN, (cx, .92, 53), (1.6, .46, .035), 'felt', .015); box(IN, (cx, .45, 53), (1.55, .38, .02), 'grey', .005)
    for sg in (-1, 1): box(IN, (cx + sg * .55, .30, 53 + sg * .36), (.36, .54, .5), 'white', .014); [box(IN, (cx + sg * .55, .16 + k * .17, 53 + sg * .615), (.12, .015, .012), 'frame', .004) for k in range(3)]
monitor(4.62, DY, 52.8, PI, 0); monitor(2.62, DY, 52.8, PI + .16, 1, .52, .32); monitor(3.22, DY, 52.8, PI - .16, 2, .52, .32); monitor(2.9, DY, 53.2, 0, 3); monitor(4.62, DY, 53.2, 0, 4)
keyboard(IN, 4.62, DY, 52.42, 0, 'black', 'pink'); keyboard(IN, 2.9, DY, 52.42, 0, 'white', 'grey'); keyboard(IN, 2.9, DY, 53.58, PI, 'white', 'grey'); keyboard(IN, 4.66, DY, 53.55, PI, 'black', 'grey')
for x, z in ((4.32, 52.42), (2.6, 52.42), (3.2, 53.58), (4.95, 53.55)): soft(IN, (x, DY + .016, z), (.055, .03, .095), 'black', .014, 1)
cup(IN, 5.3, DY, 52.5, 'yel'); cup(IN, 5.2, DY, 52.72, 'white'); cup(IN, 5.36, DY, 52.86, 'coral'); cup(IN, 2.25, DY, 52.55, 'teal'); cup(IN, 3.62, DY, 53.5, 'white'); paperstack(3.52, DY, 52.55, 7, .2); paperstack(3.5, DY, 52.55 + .02, 2, 1.2); paperstack(2.3, DY, 53.5, 5, .1); paperstack(5.25, DY, 53.45, 3, -.2)
notes(4.4, DY + .115, 52.775, PI, 3); notes(2.7, 1.04, 53.022, 0, 4); notes(4.8, 1.05, 53.022, 0, 3); notes(3.0, 1.05, 52.978, PI, 4)
tube(IN, [(5.33 + math.sin(a) * .09, DY + .02 + (1 - math.cos(a)) * .085, 53.62) for a in np.linspace(-2.4, 2.4, 12)], .012, 'red', 6); [soft(IN, (5.33 + e * .065, DY + .045, 53.62), (.035, .08, .08), 'black', .016, 1) for e in (-1, 1)]
chair(IN, 4.62, 51.72, 0); chair(IN, 2.9, 51.72, .12); chair(IN, 2.9, 54.3, PI); chair(IN, 4.72, 54.42, PI - .5, .42, .42)
for x, z in ((4.62, 51.72), (2.9, 51.72), (2.9, 54.3), (4.72, 54.42)): solid(x - .24, z - .24, x + .24, z + .24, .5)
# meeting corner behind glass: table, four chairs, wall screen
v = [(math.sin(a) * 1.12 * (1 if abs(math.sin(a)) < .999 else 1), math.cos(a) * .5) for a in np.linspace(0, math.tau, 36, False)]
def slab(g, pts, y0, y1, m, b=.012):
    k = len(pts); P = np.array(pts); V, N, F = [], [], []; c = P.mean(0)
    for ring_, (y, ins, ny) in enumerate(((y1, b, 1), (y1 - b, 0, 0), (y0 + b, 0, 0), (y0, b, -1))):
        for p in P: d = (p - c) / np.linalg.norm(p - c); q = p - d * ins; V.append((q[0], y, q[1])); N.append((d[0], 0, d[1]) if ny == 0 else (0, ny, 0))
    for r in range(3):
        for i in range(k): a, b2 = r * k + i, r * k + (i + 1) % k; F += [[a, a + k, b2], [b2, a + k, b2 + k]]
    F += [[0, i, i + 1] for i in range(1, k - 1)] + [[3 * k, 3 * k + i + 1, 3 * k + i] for i in range(1, k - 1)]; g.add(V, N, F, m)
tb = [(-6.9 + (abs(math.sin(a)) ** .55) * math.copysign(1.1, math.sin(a)), 48.15 + (abs(math.cos(a)) ** .7) * math.copysign(.5, math.cos(a))) for a in np.linspace(0, math.tau, 40, False)]
slab(IN, tb, .635, .672, 'wood', .012); [cyl(IN, x, .02, 48.15, .05, .64, 'frame') for x in (-7.5, -6.3)]; [cyl(IN, x, 0, 48.15, .26, .03, 'frame', seg=20) for x in (-7.5, -6.3)]; solid(-8.0, 47.65, -5.8, 48.65, .7)
for x, z, y in ((-7.45, 47.12, 0), (-6.35, 47.12, 0), (-7.45, 49.18, PI), (-6.35, 49.18, PI)): chair(IN, x, z, y, m='chair'); solid(x - .23, z - .23, x + .23, z + .23, .5)
paperstack(-6.3, .672, 47.95, 3, .1); cup(IN, -6.0, .672, 48.2, 'coral'); cup(IN, -7.2, .672, 48.35, 'white'); box(IN, (-7.45, .682, 48.4), (.30, .015, .21), 'grey', .005); box(IN, (-7.45, .78, 48.29), (.30, .20, .012), 'grey', .005, None); box(IN, (-6.9, .69, 48.15), (.14, .035, .14), 'black', .012)
bx(IN, X0, 1.02, 47.25, X0 + .05, 1.98, 49.05, 'black', .012); screens.append([X0 + .053, 1.5, 48.15, round(PI / 2, 4), 1.72, .9, 5]); lights.append(('screen', (X0 + .09, 1.5, 48.15), (1.7, .9), (.45, .45, 1), 26, PI / 2))
for a, b in (((-4.63, Z0 + .1), (-4.57, 48.7)), ((-4.63, 50.36), (-4.57, 50.48))): solid(a[0], a[1], b[0], b[1], H)
solid(X0, 50.42, -4.57, 50.48, H)
for z in (Z0 + .1, 47.4, 48.7, 50.45): bx(IN, -4.63, 0, z - .025, -4.57, 2.6, z + .025, 'frame', .006)
for x in (X0 + .03, -7.5, -6.05): bx(IN, x - .025, 0, 50.42, x + .025, 2.6, 50.48, 'frame', .006)
bx(IN, -4.63, 2.56, Z0 + .07, -4.57, 2.64, 50.48, 'frame', .006); bx(IN, X0, 2.56, 50.42, -4.57, 2.64, 50.48, 'frame', .006); bx(IN, X0, 0, 50.425, -4.57, .06, 50.475, 'frame', .006); bx(IN, -4.625, 0, Z0 + .1, -4.575, .06, 48.7, 'frame', .006)
# pillar with the yellow strip
bx(IN, -4.86, 0, 50.52, -4.42, H, 50.96, 'plum', .02); solid(-4.86, 50.52, -4.42, 50.96, H); [bx(IN, x, .1, 50.505, x + .022, H - .1, 50.52, 'neonY', .002) for x in (-4.80, -4.50)]
# lounge
def sofa(x, z, yaw, L=2.3, m='sofa', m2='sofaB'):
    X = T(x, 0, z) @ RY(yaw); soft(IN, (0, .17, 0), (L, .2, .84), m, .05, 2, X); k = 3 if L > 2 else 1; w = (L - .36) / k
    for i in range(k): soft(IN, (-L / 2 + .18 + w * (i + .5), .31, .06), (w - .015, .17, .66), m2, .06, 2, X); soft(IN, (0, 0, 0), (w - .02, .40, .18), m2, .075, 2, X @ T(-L / 2 + .18 + w * (i + .5), .55, -.27) @ RX(-.16))
    for e in (-1, 1): soft(IN, (e * (L / 2 - .09), .30, .0), (.19, .46, .84), m, .07, 2, X)
    soft(IN, (0, .42, -.36), (L, .60, .16), m, .07, 2, X); [cyl(IN, a * (L / 2 - .12), 0, b * .32, .025, .08, 'wood', xf=X, seg=8) for a in (-1, 1) for b in (-1, 1)]
sofa(6.42, 48.2, -PI / 2); solid(6.0, 47.05, 6.9, 49.35, .75)
soft(IN, (0, 0, 0), (.38, .36, .13), 'yellow', .06, 2, T(6.35, .56, 47.42) @ RY(-PI / 2 + .3) @ RX(-.3)); soft(IN, (0, 0, 0), (.34, .32, .12), 'coral', .055, 2, T(6.4, .55, 48.98) @ RY(-PI / 2 - .25) @ RX(-.3))
box(IN, (4.7, .008, 48.2), (2.9, .016, 2.5), 'rug', .006)
slab(IN, [(4.85 + math.sin(a) * .42, 48.2 + math.cos(a) * .55) for a in np.linspace(0, math.tau, 28, False)], .325, .36, 'wood'); [tube(IN, [(4.85 + a * .16, .33, 48.2 + b * .24), (4.85 + a * .27, .015, 48.2 + b * .38)], .016, 'frame', 6) for a in (-1, 1) for b in (-1, 1)]; solid(4.5, 47.75, 5.2, 48.65, .4)
cup(IN, 4.75, .36, 48.42, 'white'); [box(IN, (4.9, .37 + i * .022, 48.02), (.2, .02, .27), m, .003, T(4.9, 0, 48.02) @ RY(.2 * i) @ T(-4.9, 0, -48.02)) for i, m in enumerate(('teal', 'coral', 'yel'))]
def pouf(x, z, m, h=.38, r=.29): lathe(IN, [(0, .01), (r - .05, .01), (r - .008, .05), (r, h * .5), (r - .01, h - .06), (r - .05, h - .012), (r * .45, h + .008), (0, h + .008)], m, 22, T(x, 0, z), .3); solid(x - r * .8, z - r * .8, x + r * .8, z + r * .8, h)
pouf(3.55, 47.45, 'yellow'); pouf(3.5, 48.95, 'greyC')
# floor lamp by the sofa
cyl(IN, 6.55, 0, 46.62, .15, .025, 'frame', seg=16); tube(IN, [(6.55, .02, 46.62), (6.55, 1.45, 46.62)], .012, 'frame', 6); lathe(IN, [(.20, 1.36), (.14, 1.68)], 'lampOut', 18, T(6.55, 0, 46.62)); lights.append(('point', (6.55, 1.5, 46.62), .1, (1, .7, .4), 22)); solid(6.45, 46.52, 6.65, 46.72, 1.6)
# pantry
bx(IN, -8.95, .08, 56.42, -5.45, .84, Z1, 'plum', .012, 'Z'); bx(IN, -8.95, 0, 56.5, -5.45, .09, Z1, 'black', .0, 'Z'); bx(IN, -8.99, .84, 56.36, -5.41, .885, Z1, 'top', .012, 'Z'); solid(-9, 56.36, -5.41, 57, .9)
for i in range(4): bx(IN, -8.93 + i * .87, .12, 56.405, -8.93 + i * .87 + .84, .82, 56.425, 'plum', .012); bx(IN, -8.6 + i * .87, .74, 56.385, -8.35 + i * .87, .755, 56.405, 'yel', .004)
bx(IN, -8.98, 1.30, 56.985, -5.42, 1.33, 57, 'neonY', .003)
bx(IN, -6.62, .885, 56.5, -5.98, 1.30, 56.92, 'black', .02); bx(IN, -6.62, 1.22, 56.44, -5.98, 1.38, 56.92, 'steel', .02); bx(IN, -6.60, .885, 56.42, -6.0, .92, 56.6, 'steel', .008); [cyl(IN, x, 1.10, 56.52, .035, 1.22, 'steel', seg=10) for x in (-6.45, -6.15)]; [box(IN, (x, 1.31, 56.435), (.05, .035, .01), m, .004) for x, m in ((-6.5, 'ledB'), (-6.41, 'glowY'), (-6.1, 'neonP'))]; cup(IN, -6.45, .92, 56.52, 'white', .9); [cup(IN, -6.5 + i * .11, 1.38, 56.7, m, .9) for i, m in enumerate(('yel', 'white', 'coral', 'white'))]
for i, (m, h) in enumerate((('coral', .17), ('teal', .21), ('yel', .15), ('white', .2))): lathe(IN, [(0, .885), (.048, .885), (.052, .9), (.052, .885 + h), (.046, .885 + h + .01), (.05, .885 + h + .012), (.05, .885 + h + .035), (0, .885 + h + .04)], m, 14, T(-8.75 + i * .13, 0, 56.82))
bx(IN, -8.1, .845, 56.52, -7.45, .892, 56.88, 'steel', .008); bx(IN, -8.05, .888, 56.56, -7.5, .894, 56.84, 'grey', .002); tube(IN, [(-7.78, .885, 56.9), (-7.78, 1.14, 56.9), (-7.78, 1.19, 56.85), (-7.78, 1.18, 56.76), (-7.78, 1.13, 56.74)], .014, 'steel', 7)
for y in (1.62,): bx(IN, -6.95, y, 56.72, -5.5, y + .03, Z1, 'wood', .006); [cup(IN, -6.85 + i * .13, y + .03, 56.86, m, 1) for i, m in enumerate(('white', 'yel', 'white', 'pink', 'white'))]; [box(IN, (-6.05 + i * .11, y + .11, 56.86), (.08, .16, .16), m, .008) for i, m in enumerate(('teal', 'coral', 'yel', 'white'))]
def vending(z, body, m2):
    x0 = X0 + .02; x1 = x0 + .78; bx(IN, x0, .05, z - .47, x1, 1.86, z + .47, body, .03); bx(IN, x0, 0, z - .44, x1 - .04, .06, z + .44, 'black', .0); bx(IN, x1 - .004, .52, z - .40, x1 + .012, 1.62, z + .17, 'black', .008); bx(IN, x1, 1.67, z - .42, x1 + .012, 1.81, z + .42, 'letW', .004)
    bx(IN, x1 + .004, .56, z - .36, x1 + .0135, 1.58, z + .13, 'fridge', 0); bx(IN, x1, .16, z - .36, x1 + .012, .38, z + .13, 'black', .006); bx(IN, x1, .95, z + .23, x1 + .012, 1.45, z + .39, 'black', .006); bx(IN, x1 + .01, 1.33, z + .26, x1 + .016, 1.41, z + .36, 'ledB', .002); [bx(IN, x1 + .01, 1.02 + j * .07, z + .255 + i * .04, x1 + .017, 1.06 + j * .07, z + .28 + i * .04, 'grey', .002) for i in range(3) for j in range(4)]
    cols = ['red', 'yel', 'green', 'coral', 'teal', 'blue', 'pink', 'white', 'paper']
    for r in range(5):
        bx(IN, x1 + .010, .60 + r * .195, z - .355, x1 + .03, .608 + r * .195, z + .125, 'steel', 0)
        for c in range(5): bx(IN, x1 + .012, .61 + r * .195, z - .335 + c * .093, x1 + .032, .61 + r * .195 + (.13 if (r + c) % 3 else .105), z - .275 + c * .093, cols[(r * 2 + c * (3 if body == 'red' else 4)) % 9], .006)
    lights.append(('screen', (x1 + .06, 1.07, z - .11), (.5, 1.0), (.8, .92, 1), 9, PI / 2)); solid(x0, z - .47, x1 + .02, z + .47, 1.9)
vending(52.0, 'red', 'yel'); vending(53.05, 'blue', 'white')
bx(IN, -8.9, .0, 53.75, -8.45, .62, 54.2, 'steel', .03); [cyl(IN, -8.68, .0, 53.97, .1, .05, 'black')]; solid(-8.9, 53.72, -8.4, 54.22, .7)
cyl(IN, -6.55, .635, 53.95, .56, .672, 'wood', seg=36, b=.01); cyl(IN, -6.55, .02, 53.95, .045, .64, 'frame'); lathe(IN, [(0, 0), (.27, 0), (.27, .012), (.05, .04)], 'frame', 24, T(-6.55, 0, 53.95)); solid(-6.95, 53.55, -6.15, 54.35, .7)
for a, m in ((.75, 'yellow'), (2.35, 'greyC'), (3.9, 'yellow'), (5.5, 'greyC')): pouf(-6.55 + math.sin(a) * .95, 53.95 + math.cos(a) * .95, m)
for i in range(3): lathe(IN, [(0, .672 + i * .06), (.07, .672 + i * .06), (.075, .68 + i * .06), (.075, .725 + i * .06), (.072, .732 + i * .06)] + ([(0, .74 + i * .06)] if i == 2 else []), 'steel', 16, T(-6.75, 0, 54.1))
tube(IN, [(-6.835, .70, 54.1), (-6.84, .87, 54.1), (-6.80, .90, 54.1), (-6.70, .90, 54.1), (-6.66, .87, 54.1), (-6.665, .70, 54.1)], .007, 'steel', 6); cup(IN, -6.38, .672, 53.78, 'coral'); cup(IN, -6.3, .672, 54.1, 'yel'); lathe(IN, [(0, .672), (.07, .672), (.10, .70), (.095, .70), (.06, .68), (0, .68)], 'teal', 16, T(-6.5, 0, 54.25)); [soft(IN, (-6.5 + R(-.04, .04), .70, 54.25 + R(-.04, .04)), (.045, .03, .045), 'woodDark', .014, 1) for i in range(5)]
# neon cup with steam on the dark wall
def neon(P, m, r=.017): tube(IN, [(x, y, 56.93) for x, y in P], r, m, 6)
nx, ny = -7.55, 1.86; neon([(nx - .30, ny + .34), (nx - .27, ny + .10), (nx - .17, ny), (nx + .17, ny), (nx + .27, ny + .10), (nx + .30, ny + .34), (nx - .30, ny + .34)], 'neonP'); neon([(nx - .29 - math.sin(a) * .16, ny + .20 + math.cos(a) * .10) for a in np.linspace(.1, 3.0, 9)], 'neonP'); neon([(nx - .4, ny - .07), (nx + .4, ny - .07)], 'neonV')
for k, x in enumerate((-.14, .0, .14)): neon([(nx + x + math.sin(t * 5 + k) * .035, ny + .42 + t * .30) for t in np.linspace(0, 1 - .15 * (k != 1), 9)], 'neonV')
lights += [('point', (nx, 2.1, 56.75), .15, (1, .22, .75), 26), ('point', (nx, 2.5, 56.75), .1, (.5, .25, 1), 12)]
# feature wall: letters, yellow light frame, planter box
def text(g, s, x, y, z, size, m, side, font='BlackItalic', depth=.05, yaw=PI, roll=0, space=1.0):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.font = bpy.data.fonts.load(f'/usr/share/fonts/opentype/inter/InterDisplay-{font}.otf', check_existing=True); c.size = size; c.extrude = depth / 2; c.bevel_depth = .006 if size > .2 else 0; c.bevel_resolution = 0; c.resolution_u = 2; c.align_x = 'CENTER'; c.space_character = space
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.calc_loop_triangles(); V = np.array([v.co[:] for v in me.vertices]); X = T(x, y, z) @ RY(yaw) @ RZ(roll); vs, ns, fs, fm = [], [], [], []
    for t in me.loop_triangles: k = len(vs); vs += [V[i] for i in t.vertices]; ns += [t.normal[:]] * 3; fs.append([k, k + 1, k + 2]); fm.append(abs(t.normal[2]) > .9)
    fm = np.array(fm); fs = np.array(fs); vs = np.array(vs); ns = np.array(ns, float)
    for sel, mm in ((fm, m), (~fm, side)):
        if sel.any(): q = fs[sel]; g.add(vs[q].reshape(-1, 3), ns[q].reshape(-1, 3), np.arange(len(q) * 3).reshape(-1, 3), mm, X)
    bpy.data.objects.remove(o)
text(IN, 'OFFICE', -1.0, 2.02, 56.95, .78, 'letW', 'black', roll=.05); text(IN, 'WARS', -1.12, 1.36, 56.93, .86, 'letY', 'black', roll=.05)
tube(IN, [(.10 + i * .13 - .28, 2.72 + (.13 if i % 2 else 0) + i * .008, 56.95) for i in range(5)] + [(.27, 2.62, 56.95), (-.18, 2.59, 56.95), (-.18, 2.72, 56.95)], .018, 'neonY', 6)
bx(IN, -3.35, .52, 56.90, 1.35, .56, Z1, 'glowY', .004); lights.append(('area', (-1, .60, 56.8), (4.4, .1), (1, .66, .2), 10)); lights += [('area', (-1.0, 2.95, 56.4), (3.4, .1), (.95, .8, 1), 22)]
bx(IN, -3.2, 0, 56.42, 1.2, .42, 56.9, 'white', .02, 'Y'); bx(IN, -3.16, .30, 56.46, 1.16, .39, 56.86, 'soil', 0, 'yXxZz'); solid(-3.2, 56.42, 1.2, 57, .9)
prints += [[1.78, 1.72, 56.985, round(PI, 4), .46, .60, 0], [-4.25, 1.72, 56.985, round(PI, 4), .56, .74, 1], [X1 - .012, 1.62, 51.0, round(-PI / 2, 4), .62, .86, 2], [X1 - .012, 1.62, 51.85, round(-PI / 2, 4), .62, .86, 3], [X0 + .012, 1.75, 54.9, round(PI / 2, 4), .62, .86, 4], [X0 + .012, 1.75, 55.75, round(PI / 2, 4), .62, .86, 5]]
for p in prints:
    X = T(*p[:3]) @ RY(p[3]); w, h = p[4] / 2, p[5] / 2
    for a in ((-w - .022, -h - .022, w + .022, -h), (-w - .022, h, w + .022, h + .022), (-w - .022, -h, -w, h), (w, -h, w + .022, h)): bx(IN, a[0], a[1], -.012, a[2], a[3], .014, 'yel' if p[6] == 0 else 'frame', .004, 'z', X)
# whiteboard
bx(IN, X1 - .035, .95, 52.75, X1 - .005, 2.05, 54.75, 'steel', .008); prints.append([X1 - .038, 1.5, 53.75, round(-PI / 2, 4), 1.92, 1.02, 6]); bx(IN, X1 - .10, .93, 53.2, X1 - .03, .955, 54.3, 'steel', .005); [box(IN, (X1 - .07, .965, 53.4 + i * .16), (.02, .018, .12), m, .006) for i, m in enumerate(('red', 'blue', 'green'))]
# low shelf under the back window
bx(IN, 2.75, 0, 56.5, 6.85, .62, Z1, 'wood', .012, 'Z'); solid(2.75, 56.5, 6.85, 57, .9); [bx(IN, 2.85 + i * .8, .08, 56.49, 3.57 + i * .8, .55, 56.52, 'black', .004) for i in range(5)]
for i in range(5):
    x = 2.9 + i * .8
    for k in range(int(R(4, 8))): w = R(.035, .07); h = R(.25, .4); bx(IN, x, .085, 56.47, x + w, .085 + h, 56.6, random.choice(('teal', 'coral', 'yel', 'white', 'blue', 'pink', 'paper', 'grey')), .004); x += w + .004
lathe(IN, [(0, .62), (.05, .62), (.055, .64), (.012, .68), (.012, .72), (.07, .78), (.085, .90), (.08, .90), (.06, .79), (0, .76)], 'yel', 16, T(3.2, 0, 56.75)); soft(IN, (5.9, .76, 56.75), (.22, .22, .22), 'coral', .1099, 3)
# waste basket with paper that missed
lathe(IN, [(0, .01), (.12, .01), (.15, .32), (.145, .32), (.11, .03)], 'frame', 14, T(6.1, 0, 52.3)); solid(5.98, 52.18, 6.22, 52.42, .35)
for p in ((6.1, .30, 52.3), (6.14, .32, 52.24), (6.45, .035, 52.0), (5.95, .035, 51.85), (6.35, .035, 52.7), (6.05, .3, 52.36)): soft(IN, p, (.075, .07, .075), 'paper', .03, 1, T(*p) @ RY(R(0, 3)) @ RX(R(0, 3)) @ T(-p[0], -p[1], -p[2]))
# backpack leaning on the shelf, a cricket bat
soft(IN, (0, .2, 0), (.30, .40, .17), 'coral', .07, 2, T(2.35, 0, 56.35) @ RX(-.12)); soft(IN, (0, .15, .10), (.22, .2, .07), 'yellow', .03, 1, T(2.35, 0, 56.35) @ RX(-.12)); box(IN, (0, .28, 0), (.10, .52, .035), 'wood', .012, T(6.85, 0, 55.5) @ RZ(.12)); cyl(IN, 0, .53, 0, .016, .80, 'blue', seg=8, xf=T(6.85, 0, 55.5) @ RZ(.12))
bx(IN, D0 + .15, 0, Z0 + .35, D1 - .15, .014, Z0 + 1.35, 'black', .005)

# ---------- plants ----------
def pot(g, x, z, r=.2, h=.36, m='white', y=0): lathe(g, [(0, y), (r * .78, y), (r * .82, y + .012), (r, y + h - .01), (r - .01, y + h), (r - .03, y + h), (r - .035, y + h - .05)], m, 20, T(x, 0, z)); lathe(g, [(r - .03, y + h - .045), (0, y + h - .03)], 'soil', 14, T(x, 0, z))
def rosette(g, x, y, z, k=20, L=.6, W=.055, cols=('leafA', 'leafB', 'leafC'), up=1.25, seg=4):
    for i in range(k):
        t = i / k; a = i * 2.39996 + R(-.2, .2); tilt = up - t * .95 + R(-.12, .12); l = L * (1.05 - .35 * t) * R(.85, 1.12); g_ = RY(a) @ RX(-tilt); leaf(g, l, W * R(.85, 1.15), .5 + 1.15 * t + R(0, .3), cols[i % len(cols)] if t < .85 else cols[min(1, len(cols) - 1)], T(x, y + R(0, .06), z) @ g_, seg)
def bush(g, x, y, z, r=.3, h=.4, k=40, cols=('leafA', 'leafB', 'leafC'), L=.16, W=.045):
    for i in range(k): a = R(0, math.tau); e = math.asin(R(0, 1)); p = (x + math.cos(e) * math.sin(a) * r * .75, y + math.sin(e) * h * .8, z + math.cos(e) * math.cos(a) * r * .75); leaf(g, L * R(.8, 1.3), W * R(.8, 1.2), R(.5, 1.3), random.choice(cols), T(*p) @ RY(a + R(-.5, .5)) @ RX(-e * .9 + R(-.3, .2)), 3, .3)
def vine(g, x, y, z, L, k):
    for i in range(k): t = i / k; a = R(0, math.tau); leaf(g, R(.09, .14), R(.03, .045), .8, random.choice(('leafA', 'leafB', 'leafD')), T(x + math.sin(a) * .03, y - t * L, z + math.cos(a) * .03) @ RY(a) @ RX(.5), 3, .3)
for x, z, r, h, k, L in ((-8.55, 46.55, .22, .42, 20, .72), (-3.9, 46.6, .24, .44, 22, .78), (.75, 46.62, .24, .44, 22, .78), (2.55, 46.6, .19, .34, 16, .6), (6.55, 50.4, .22, .40, 20, .72), (-4.95, 51.35, .20, .36, 18, .62), (-5.05, 56.65, .22, .42, 20, .7), (1.75, 56.55, .22, .42, 20, .75), (6.6, 56.1, .0, .0, 0, 0)):
    if k: pot(IN, x, z, r, h); rosette(LV, x, h - .06, z, k, L, .062); solid(x - r * .8, z - r * .8, x + r * .8, z + r * .8, 1.1)
for i in range(9): rosette(LV, -2.95 + i * .49, .36, 56.66 + R(-.05, .05), 11, R(.42, .56), .05) if i % 2 == 0 else bush(LV, -2.95 + i * .49, .38, 56.66, .24, .26, 26)
for x in (2.35, 5.15): pot(IN, x + .02, 53.05 if x > 5 else 52.95, .055, .09, 'terra' if x > 5 else 'teal', DY); rosette(LV, x + .02, DY + .07, 53.05 if x > 5 else 52.95, 9, .15, .017, seg=2)
pot(IN, 4.55, 48.0, .06, .1, 'white', .36); rosette(LV, 4.55, .44, 48.0, 9, .16, .02, seg=2); pot(IN, 4.4, 56.78, .09, .15, 'terra', .62); rosette(LV, 4.4, .75, 56.78, 12, .3, .03, seg=3); pot(IN, 6.5, 56.76, .09, .15, 'white', .62); bush(LV, 6.5, .76, 56.76, .14, .2, 26, L=.1, W=.03)
# greenery hanging under the pantry ceiling
for z in (52.0, 53.3, 54.6, 55.9): bx(IN, -8.8, 2.72, z - .015, -4.95, 2.75, z + .015, 'black', .004)
for x in (-8.3, -7.1, -5.9, -5.0): bx(IN, x - .015, 2.75, 51.6, x + .015, 2.78, 56.6, 'black', .004)
for i in range(230): x, z = R(-8.9, -4.9), R(51.5, 56.7); a = R(0, math.tau); leaf(LV, R(.12, .2), R(.035, .055), 1.0, random.choice(('leafA', 'leafB', 'leafB', 'leafD', 'leafC')), T(x, 2.74 + R(-.05, .1), z) @ RY(a) @ RX(R(-.1, .7)), 3, .3)
for i in range(18): vine(LV, R(-8.8, -5.0), 2.72, R(51.7, 56.4), R(.18, .5), 8)

# ---------- outside: canopy, plaza ----------
PX0, PX1, PZ0 = -20, 18, 34
for a in ((PX0, PZ0, PX1, Z0 - .0), (PX0, Z0, X0 - .3, 58.6), (X1 + .3, Z0, PX1, 58.6), (X0 - .3, Z1 + .3, X1 + .3, 58.6)): skin(EX, a[0], -.05, a[1], a[2], 0, a[3], 'pave', 'Y')
for a in ((PX0 - .15, PZ0, PX0, 58.75), (PX1, PZ0, PX1 + .15, 58.75), (PX0, 58.6, PX1, 58.75)): bx(EX, a[0], -.1, a[1], a[2], .03, a[3], 'kerb', .012, 'y')
bx(EX, -5.6, 2.98, 43.9, 3.6, 3.16, Z0 - .04, 'shell', .02, 'Z'); skin(EX, -5.5, 2.965, 44.0, 3.5, 2.985, Z0 - .04, 'shellW', 'y'); [bx(EX, x - .045, 0, 44.05, x + .045, 2.98, 44.14, 'frame', .01) for x in (-5.35, 3.35)]; [solid(x - .06, 44.03, x + .06, 44.16, 3) for x in (-5.35, 3.35)]
for x in (-4.2, -2.4, .4, 2.2): bx(EX, x - .5, 2.95, 44.85, x + .5, 2.967, 44.93, 'lampOut', .003); lights.append(('area', (x, 2.93, 44.89), (1, .1), (1, .72, .42), 16))
bx(EX, -5.62, 3.0, 43.885, 3.62, 3.03, 43.905, 'neonY', .003)
text(EX, 'THE PLAYGROUND', -1.0, 3.52, Z0 - .2, .60, 'letW', 'black', 'Black', .05, space=1.06); lights.append(('area2', (-1, 3.62, Z0 - .5), (4.4, .3), (1, .95, 1), 14))
# side strip lights washing the shell
for x in (X0 - .3, X1 + .3): bx(EX, x - .02, .2, Z0 - .06, x + .02, 3.0, Z0 - .04, 'neonV', .003); lights.append(('point', (x, 1.6, Z0 - .5), .4, (.5, .25, 1) if STYLE == '1' else (1, .68, .4), 16))
def planter(x0, z0, x1, z1, h=.42, m='white', fl=True):
    bx(EX, x0, 0, z0, x1, h, z1, m, .025, 'y'); bx(EX, x0 + .06, h - .02, z0 + .06, x1 - .06, h + .012, z1 - .06, 'soil', 0, 'yXxZz'); solid(x0, z0, x1, z1, h + .4); A = (x1 - x0) * (z1 - z0); L = max(x1 - x0, z1 - z0)
    for i in range(max(2, int(L / .55))): t = (i + .5) / max(2, int(L / .55)); px, pz = (x0 + (x1 - x0) * t, (z0 + z1) / 2) if x1 - x0 > z1 - z0 else ((x0 + x1) / 2, z0 + (z1 - z0) * t); rosette(EV, px, h - .03, pz, 13, R(.42, .6), .055, seg=3) if i % 2 == 0 else bush(EV, px, h, pz, .3, .34, 30, ('leafA', 'leafB', 'leafC', 'bloomP', 'bloomP') if fl else ('leafA', 'leafB', 'leafC'))
planter(-3.55, 42.2, -3.05, 45.2); planter(1.05, 42.2, 1.55, 45.2); planter(-9.2, 44.9, -5.9, 45.45); planter(3.95, 44.9, 7.2, 45.45); planter(-15.5, 45.2, -11.5, 45.8); planter(9.5, 45.2, 13.5, 45.8)
def bench(x, z, yaw):
    X = T(x, 0, z) @ RY(yaw); [box(EX, (0, .40, -.17 + i * .115), (1.7, .035, .095), 'wood', .01, X) for i in range(4)]; [box(EX, (e * .62, .19, 0), (.05, .38, .40), 'frame', .01, X) for e in (-1, 1)]; [box(EX, (0, .56 + i * .13, -.235 - i * .02), (1.7, .095, .03), 'wood', .01, X) for i in range(2)]; [box(EX, (e * .62, .52, -.25), (.045, .42, .03), 'frame', .008, X) for e in (-1, 1)]
    c = [X @ np.array([a, 0, b, 1]) for a in (-.87, .87) for b in (-.3, .22)]; solid(min(p[0] for p in c), min(p[2] for p in c), max(p[0] for p in c), max(p[2] for p in c), .8)
bench(-7.5, 44.2, PI); bench(5.6, 44.2, PI)
def bollard(x, z): cyl(EX, x, 0, z, .055, .62, 'frame', seg=12); cyl(EX, x, .62, z, .052, .74, 'lampOut', seg=12); cyl(EX, x, .74, z, .06, .77, 'frame', seg=12); lights.append(('point', (x, .68, z), .06, (1, .72, .4), 7)); solid(x - .06, z - .06, x + .06, z + .06, .8)
for x, z in ((-4.4, 36.4), (2.4, 36.4), (-4.4, 40.4), (2.4, 40.4), (-15.8, 36.4), (13.9, 36.4)): bollard(x, z)
# festoon lights over the plaza
POL = [(-10.9, 43.6), (-10.9, 35.0), (9.6, 35.0), (9.6, 43.6)]
for x, z in POL: cyl(EX, x, 0, z, .06, 4.3, 'frame', .04, 10); cyl(EX, x, 0, z, .16, .3, 'white', seg=14); solid(x - .12, z - .12, x + .12, z + .12, 4)
def wire(a, b, k, sag):
    P = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t) for t in np.linspace(0, 1, 13)]; tube(EX, P, .009, 'black', 3)
    for i in range(k): t = (i + .5) / k; p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t); cyl(EX, p[0], p[1] - .06, p[2], .014, p[1], 'black', seg=5, b=.001); soft(EX, (p[0], p[1] - .10, p[2]), (.085, .095, .085), 'bulb', .0424, 1); 
    m = [(a[i] + b[i]) / 2 for i in range(3)]; lights.append(('area2d', (m[0], m[1] - sag - .1, m[2]), (abs(b[0] - a[0]) * .8 + .2, abs(b[2] - a[2]) * .8 + .2), (1, .72, .38), 3.2 * k))
wire((-10.9, 4.2, 43.6), (-10.9, 4.2, 35.0), 9, .5); wire((9.6, 4.2, 43.6), (9.6, 4.2, 35.0), 9, .5); wire((-10.9, 4.2, 35.0), (-1, 3.95, 45.85), 14, .7); wire((9.6, 4.2, 35.0), (-1, 3.95, 45.85), 14, .7); wire((-10.9, 4.2, 43.6), (-8.8, 3.95, 45.85), 3, .15); wire((9.6, 4.2, 43.6), (6.8, 3.95, 45.85), 3, .15)
# a menu board that tells the truth, an air unit, bike rail
for e in (-1, 1): box(EX, (0, .42, 0), (.56, .84, .025), 'woodDark', .01, T(-3.95, 0, 41.55 + e * .14) @ RX(e * .2))
prints.append([-3.95, .445, 41.55 - .165, round(PI, 4), .47, .70, 7]); solid(-4.25, 41.3, -3.65, 41.8, .85)
bx(EX, -6.5, .15, Z1 + .32, -5.5, .95, Z1 + .72, 'white', .03); lathe(EX, [(.30, 0), (.30, .02), (.26, .03), (0, .03)], 'grey', 20, T(-6.15, .55, Z1 + .72) @ RX(PI / 2)); solid(-6.5, 57.3, -5.5, 57.75, 1)
text(EX, 'OFFICE WARS', 1.0 - 5.2, 1.35, Z1 + .33, .95, 'letW', 'black', yaw=0, depth=.04, roll=.04); lights.append(('point', (-4.2, 2.6, 58.6), .3, (1, .8, .6), 30))
tube(EX, [(-10.3, .02, 41.3), (-10.3, .55, 41.3), (-10.3, .6, 41.3), (-6.0, .6, 41.3), (-6.0, .55, 41.3), (-6.0, .02, 41.3)], .028, 'yel', 8); solid(-10.3, 41.26, -6.0, 41.34, .6)

if STYLE == '2':     # the same lamps, without violet, pink and strong blue: warm white and soft daylight white
    WARM = {(1, .22, .75): (1, .50, .26), (.5, .25, 1): (1, .66, .38), (.35, .6, 1): (.66, .80, .94), (.45, .45, 1): (.95, .89, .78), (.95, .8, 1): (1, .92, .82), (1, .95, 1): (1, .94, .85)}
    lights = [tuple(WARM.get(c, c) if isinstance(c, tuple) else c for c in l) for l in lights]
# ---------- to Blender ----------
def srgb(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
bpy.ops.wm.read_factory_settings(use_empty=True) if False else None
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene; bm_ = []
for name, m in MATS.items():
    b = bpy.data.materials.new(name); b.use_nodes = True; nt = b.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*srgb(m['col']), 1); nt.links.new(d.outputs[0], out.inputs[0])
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.name = 'bake'; m['b'] = b; m['tex'] = tex; nt.nodes.active = tex
    bm_.append(b)
def to_obj(g, name):
    v, n, f, m = g.done(); me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in v], [], f.tolist()); 
    for b in bm_: me.materials.append(b)
    me.polygons.foreach_set('material_index', m); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.normals_split_custom_set_from_vertices([(q[0], -q[2], q[1]) for q in n]); o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); print(name, len(v), 'verts', len(f), 'tris'); return o, v, n, f, m
objs = {k: to_obj(g, k) for k, g in (('in', IN), ('out', EX), ('leaf', LV), ('leafOut', EV))}
def unwrap(o, margin):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers.new(name='lm'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
RES = 1024
for k in ('in', 'out'): unwrap(objs[k][0], .0016)
def light(l):
    k, p, s, c, w = l[:5]
    if k == 'point': L = bpy.data.lights.new('l', 'POINT'); L.shadow_soft_size = s
    else: L = bpy.data.lights.new('l', 'AREA'); L.shape = 'RECTANGLE'; L.size, L.size_y = s
    L.color = c; L.energy = w; o = bpy.data.objects.new('l', L); scene.collection.objects.link(o); o.location = (p[0], -p[2], p[1])
    if k == 'screen': o.rotation_euler = (-PI / 2, 0, l[5])
    return o
if BAKE:
    scene.render.engine = 'CYCLES'; cy = scene.cycles; cy.device = 'CPU'; cy.samples = {'preview': 12, 'final': 90}[MODE]; cy.max_bounces = 5; cy.diffuse_bounces = 4; cy.sample_clamp_indirect = 6; cy.use_light_tree = True; scene.render.threads_mode = 'FIXED'; scene.render.threads = 4; w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    lo = [light(l) for l in lights]
    def bake(k, what):
        t0 = time.time(); o = objs[k][0]; img = bpy.data.images.new(k + what, RES, RES, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
        for m in MATS.values(): m['tex'].image = img
        for q in bpy.context.selected_objects: q.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=5, margin_type='EXTEND', use_clear=True)
        a = np.empty(RES * RES * 4, np.float32); img.pixels.foreach_get(a); np.save(TMP + k + '_' + what + '.npy', a.reshape(RES, RES, 4)[:, :, :3]); print('baked', k, what, round(time.time() - t0), 's', flush=True)
    def guide(k):       # where each texel lies and faces, so the filter never mixes different surfaces
        o = objs[k][0]
        for typ in ('POSITION', 'NORMAL'):
            img = bpy.data.images.new(k + typ, RES, RES, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'
            for m in MATS.values(): m['tex'].image = img
            for q in bpy.context.selected_objects: q.select_set(False)
            o.select_set(True); bpy.context.view_layer.objects.active = o; keep = cy.samples; cy.samples = 1; bpy.ops.object.bake(type=typ, margin=5, margin_type='EXTEND', use_clear=True, **({'normal_space': 'OBJECT'} if typ == 'NORMAL' else {})); cy.samples = keep
            a = np.empty(RES * RES * 4, np.float32); img.pixels.foreach_get(a); np.save(TMP + k + '_' + typ + '.npy', a.reshape(RES, RES, 4)[:, :, :3])
    guide('in'); guide('out')
    bg.inputs[1].default_value = 0; bake('in', 'lamp'); bake('out', 'lamp')
    for o in lo: o.hide_render = True
    bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1; cy.samples = cy.samples // 2 + 4; bake('in', 'sky'); bake('out', 'sky')
# ---------- write: one line of text, then packed arrays, squeezed later by pack.mjs ----------
raw = {}
for k, (o, v, n, f, m) in objs.items():
    uv = np.zeros((len(f) * 3, 2), np.float32)
    if 'lm' in o.data.uv_layers: o.data.uv_layers['lm'].uv.foreach_get('vector', uv.reshape(-1))
    idx = f.reshape(-1); mi = np.repeat(m, 3); key = np.concatenate([idx[:, None], mi[:, None], np.round(uv * 65535).astype(int)], 1); u, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1)
    np.savez(TMP + k + '.npz', pos=v[u[:, 0]].astype(np.float32), nor=n[u[:, 0]].astype(np.float32), mat=u[:, 1].astype(np.uint8), uv=u[:, 2:].astype(np.uint16), idx=inv.astype(np.uint32)); print(k, len(u), 'export verts')
json.dump(dict(mats=[[k, m['col'], m['rough'], m['metal'], m['pat'], m['emit']] for k, m in MATS.items()], screens=screens, prints=prints, solids=solids), open(TMP + 'info.json', 'w'))
os.system(f'python3 {os.path.dirname(os.path.abspath(__file__))}/light.py && node {os.path.dirname(os.path.abspath(__file__))}/pack.mjs')
