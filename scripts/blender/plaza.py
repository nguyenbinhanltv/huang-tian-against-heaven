"""The cloud court where the old man in white waits: worn stone, cloud-shaped plates laid like scales down to a pool of mist, a white bank and a balustrade across it.
Reference: trailer 205 to 208.6 s. Blender +Y is the far side from the game camera, +X is screen right.
  plaza.py <outdir> model    court.glb
  plaza.py <outdir> relief   cloud.webp, a height map of the whole court, SPAN metres across, row 0 on the far side; below .2 it is ink, not stone
Both lay the same plates, so the carving on them runs true to their edges."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import numpy as np
PLAY, SPAN, N = 11.5, 36.0, 2048; reset(37); OX, OY = 3.0, 5.0  # where the hero stands while they talk
EX = np.array([-40, -20, -12, -9, -6, -3.5, -2.2, -1.4, 0, 1.5, 2.8, 4.3, 6, 8, 12, 20, 40.]); EY = np.array([11, 11, 11.5, 10.4, 9.0, 8.3, 6.2, 3.9, 2.5, 2.0, 1.55, .85, 1.15, 1.7, 2.4, 3, 3.])
BX = np.array([-40, -8, -3, 0, 2.5, 4, 6.1, 8, 12, 20, 40.]); BY = np.array([30, 15, 11.8, 9.7, 8.4, 6.8, 4.7, 3.3, 3.6, 5, 9.])
rim = lambda x: np.interp(np.asarray(x, float) - OX, EX, EY) + OY   # where the court ends, by x
bank = lambda x: np.interp(np.asarray(x, float) - OX, BX, BY) + OY  # where the white bank begins beyond the pool
UP = Vector((0, 0, 1))

# ---- the plates: a scalloped bean with a curl at its tail, lapped over the ones before ------------------
rnd = random.Random(5); plates = []


def slope(x): return float(rim(x + .1) - rim(x - .1)) / .2


def off(x, y): return (float(rim(x)) - y) / math.sqrt(1 + slope(x) ** 2)  # metres back from the edge


for k in range(5200):
    x = rnd.uniform(-15.5, 17); y = float(rim(x)) + rnd.uniform(-4.4, .30); d = off(x, y); patch = noise.noise(Vector((x * .33, y * .33, 4)))
    if d < -.35 or rnd.random() > smooth(2.3 + 2.6 * patch, .7, d): continue
    a = math.atan(slope(x)) + rnd.uniform(-.38, .38); s = rnd.uniform(.40, .60)
    if any((x - p[0]) ** 2 + ((y - p[1]) * 1.35) ** 2 < (.60 * (s + p[3])) ** 2 for p in plates): continue
    plates.append((x, y, a, s, rnd.choice((-1, 1)), rnd.random()))
for k in range(1500):  # a few reach right out over the mist, each hooked to the ones behind it
    x = rnd.uniform(-14, 16); y = float(rim(x)) + rnd.uniform(.25, 1.15); a = math.atan(slope(x)) + rnd.uniform(-.7, .5); s = rnd.uniform(.40, .56); near = sorted(math.hypot(x - p[0], y - p[1]) for p in plates)[:2]
    if off(x, y) > -.28 or near[0] < .74 or near[0] > 1.05: continue
    plates.append((x, y, a, s, rnd.choice((-1, 1)), rnd.random()))
plates.sort(key=lambda p: -off(p[0], p[1]))  # nearest the water on top


def lobes(th): return 1 + .10 * math.cos(3 * th + .6) + .05 * math.cos(5 * th)


def hook(p): return p[4] * p[3] * 1.56, p[3] * .34, p[3] * .47  # centre and size of the curl


def outline(p, grow=0.0):
    """Points round the bean and round its curl, in plate space: x along the edge, y toward the water."""
    s = p[3]; f = p[4]; bean = [(math.cos(t) * s * lobes(t) * 1.12 + grow * math.cos(t), math.sin(t) * s * lobes(t) * .74 + grow * math.sin(t)) for t in [TAU * i / 26 for i in range(26)]]
    cx, cy, r = hook(p); curl = [(cx + math.cos(t) * (r + grow), cy + math.sin(t) * (r + grow) * .86) for t in [TAU * i / 16 for i in range(16)]]
    return bean, curl, (f * s * .95, s * .02, cx - f * r * .5, cy - r * .35)


def world(p, u, v): c, s = math.cos(p[2]), math.sin(p[2]); return p[0] + u * c - v * s, p[1] + u * s + v * c


if 'relief' in sys.argv:
    def grain(lo, hi, seed):
        f = np.fft.rfft2(np.random.default_rng(seed).standard_normal((N, N))); ky, kx = np.fft.fftfreq(N) * N, np.fft.rfftfreq(N) * N; q = np.hypot(ky[:, None], kx[None, :]); band = np.exp(-(q / hi) ** 2) * (1 - np.exp(-(q / lo) ** 2)) / np.maximum(q, 1); a = np.fft.irfft2(f * band, s=(N, N)); return a / a.std()

    def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    ax = (np.arange(N) + .5) / N * SPAN - SPAN / 2; X, Y = np.meshgrid(ax, ax); broad, mid, fine, peb, w1, w2 = grain(1.5, 5, 1), grain(8, 30, 2), grain(150, 420, 3), grain(50, 150, 4), grain(3, 9, 5), grain(3, 9, 6); px_ = lambda v: int((v / SPAN + .5) * N)

    def window(x, y, r): i0, i1, j0, j1 = max(0, px_(y - r)), min(N, px_(y + r) + 1), max(0, px_(x - r)), min(N, px_(x + r) + 1); return np.s_[i0:i1, j0:j1]
    h = .56 + .045 * mid + .040 * fine + .045 * peb * step(-.4, .6, broad)
    # Old carving that the weather has not quite taken: whorls of ridges, in patches.
    rr = random.Random(9)
    for k in range(120):
        x, y, R = rr.uniform(-16, 16), rr.uniform(-16, 15), rr.uniform(.7, 1.9); w = window(x, y, R)
        if h[w].size == 0: continue
        dx, dy = X[w] - x + .16 * w1[w], Y[w] - y + .16 * w2[w]; d = np.hypot(dx, dy); a = np.arctan2(dy, dx); t = d / .125 + a / math.tau * rr.choice((-2, -1, 1, 2)); g = np.abs((t % 1) - .5) * 2; keep = step(R, R * .75, d) * step(-.35, .5, mid[w] + .7 * broad[w]); h[w] += keep * (.25 * step(.25, .75, g) - .13)
    # Ink: it wells up between the stones in a band across the front of the court. Past the band the stone comes back, dark and split.
    ly = Y + .12 * X + 1.1 * w1; near = step(9.2, 2.2, ly) * (1 - .46 * step(2.6, -1.5, ly)); rv = np.random.default_rng(17); U, V = X + .30 * w1 + .10 * mid, Y + .30 * w2 + .07 * mid; d1, d2, slab = np.full((N, N), 9.), np.full((N, N), 9.), np.zeros((N, N))
    for k in range(1900):  # the paving has broken into slabs that sank by different amounts
        x, y, c = rv.uniform(-18, 18), rv.uniform(-18, 18), rv.uniform(-1, 1); w = window(x, y, 2.6); q = np.hypot(U[w] - x, (V[w] - y) * 1.25); one = q < d1[w]; d2[w] = np.where(one, d1[w], np.minimum(d2[w], q)); slab[w] = np.where(one, c, slab[w]); d1[w] = np.where(one, q, d1[w])
    level = -1.62 + .42 * broad + 2.02 * near; stand = .72 * slab - .95 * step(.17, .0, d2 - d1) + .20 * mid + .15 * peb; ink = step(-.03, .10, level - stand); veins = np.zeros((N, N))

    def vein(x, y, a, L, r, depth):
        n = int(L / .045); keep = []
        for i in range(n):
            t = i / n; a += rv.normal(0, .13) + .05 * math.sin(i * .11 + r * 90); x += math.cos(a) * .045; y += math.sin(a) * .045; q = r * (1 - .85 * t) * (1 + .35 * math.sin(i * .37 + r * 50)); w = window(x, y, q + .06)
            if veins[w].size: veins[w] = np.maximum(veins[w], step(q + .035, q * .55, np.hypot(X[w] - x, Y[w] - y)))
            if depth and rv.random() < .055: keep.append((x, y, a + rv.choice((-1, 1)) * rv.uniform(.45, 1.1), L * rv.uniform(.25, .5) * (1 - t * .5), q * .72))
        for q in keep: vein(*q, depth - 1)
    for k in range(150): vein(rv.uniform(-16, 16), rv.uniform(-15, 12), rv.uniform(0, math.tau), rv.uniform(2.2, 6), rv.uniform(.035, .095), 3)
    ink = np.maximum(ink, veins * step(-1.5, -.2, broad + .9 * near)); h = h * (1 - ink) + (.07 + .03 * mid + .02 * peb) * ink
    for p in plates:
        R = p[3] * 2.1; w = window(p[0], p[1], R)
        if h[w].size == 0: continue
        c, s_ = math.cos(p[2]), math.sin(p[2]); dx, dy = X[w] - p[0], Y[w] - p[1]; u, v = dx * c + dy * s_, -dx * s_ + dy * c; s, f = p[3], p[4]; th = np.arctan2(v / .74, u / 1.12)
        q = np.hypot(u / 1.12, v / .74) / (s * (1 + .10 * np.cos(3 * th + .6) + .05 * np.cos(5 * th))); cx, cy, r = hook(p); q2 = np.hypot(u - cx, (v - cy) / .86) / r; ne = np.abs(v - s * .10) / (s * .22) + step(.0, .25, np.abs(u - f * s * 1.12) / s - .22) * 9
        def spiral(d, a, pitch, turn): t = d / pitch - turn * a / math.tau; return step(.30, .80, np.abs((t % 1) - .5) * 2)
        lift = .52 + .16 * p[5]; e1, e2 = u + f * s * .42, u - f * s * .34; two = np.where(np.abs(e1) < np.abs(e2), spiral(np.hypot(e1, v * 1.3), np.arctan2(v, e1), .085, 1), spiral(np.hypot(e2, v * 1.2), np.arctan2(v, e2), .105, -1))
        chew = .30 + .70 * step(-.9, .5, mid[w] + .45 * peb[w]); top = np.where(q < 1, lift + .22 * chew * two * step(.90, .78, q) + .16 * step(.80, .92, q) * step(1.0, .95, q), -1); cur = np.where(q2 < 1, lift + .22 * chew * spiral(q2 * r, np.arctan2(v - cy, u - cx), .080, f) * step(.90, .74, q2) + .16 * step(.76, .92, q2), -1); neck = np.where(ne < 1, lift + .10, -1)
        m = np.maximum(np.maximum(top, cur), neck); worn = step(-1.5, .3, mid[w] + .5 * fine[w]); val = m * (.86 + .16 * worn) + .042 * fine[w] + .045 * peb[w]; edge = np.minimum(np.minimum(q, q2), 1.2); shade = step(1.16, 1.0, edge)
        h[w] = np.where(m > 0, val, h[w] * (1 - .55 * shade))  # what lies under a plate's lip is in its shadow
    im = bpy.data.images.new('cloud', N, N, alpha=False); im.colorspace_settings.name = 'Non-Color'; px = np.ones((N, N, 4), np.float32); px[..., :3] = np.clip(h, 0, 1)[..., None]; im.pixels.foreach_set(px.ravel()); im.file_format = 'WEBP'; im.save(filepath=os.path.join(out_dir(), 'cloud.webp'), quality=84); print('EXPORTED cloud.webp', len(plates)); sys.exit(0)

flag, stone, frost, wood, lamp = material('flag', .92), material('carved', .90), material('frost', .85), material('root', .95), material('lamp', .5, 0, emissive=hexc('#e9ecff'), strength=6); colliders, tri = [], {}


def solid(x, y, r): colliders.append([round(x, 2), round(-y, 2), round(r, 2)])  # three.js x,z


# ---- the floor and the plates that stand out over the water ------------------------------------------------
b = Builder(); m = b.mat(flag); xs = [-48, -41, -35, -30.5, -27, -24, -21.8, -20.2] + [-19 + .5 * i for i in range(80)] + [21.6, 23.2, 25.6, 29, 33.5, 39, 46]; rows = []
back = [0, .3, .7, 1.2, 1.8, 2.5, 3.3, 4.2, 5.2, 6.4, 7.8, 9.4, 11.2, 13.2, 15.6, 18.4, 21.6, 25.2, 29.4, 34.4, 40, 46]  # far past where he can walk: the view looks this way
for d in back:
    row = []
    for x in xs:
        y = float(rim(x)) - .22 - d; q = Vector((x, y, 0)); r = math.hypot(x, y); z = .02 * noise.noise(q * .6) * smooth(3, 5, r) + smooth(PLAY + 1, PLAY + 8, r) * (.5 * noise.noise(q * .2) + .10)
        row.append(b.vert((x, y, z), (0, .92 + .16 * noise.noise(q * .4), 0)))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(len(xs) - 1): b.face((q[i], q[i + 1], p[i + 1], p[i]), m)
low = [b.vert(Vector(b.v[i]) + Vector((0, -.25, -.9)), (0, .12, 0)) for i in rows[0]]
for i in range(len(xs) - 1): b.face((rows[0][i], rows[0][i + 1], low[i + 1], low[i]), m)


def slab(pts, z, thick, tone):
    n = len(pts); c = Vector((sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n, z)); top = [b.vert((x, y, z), (1, tone, 0)) for x, y in pts]; o = [b.vert((c.x + (x - c.x) * 1.03, c.y + (y - c.y) * 1.03, z - .025), (1, tone * .8, 0)) for x, y in pts]; bot = [b.vert((c.x + (x - c.x) * .97, c.y + (y - c.y) * .97, z - thick), (1, tone * .22, 0)) for x, y in pts]; hub = b.vert(c, (1, tone, 0))
    for i in range(n): j = (i + 1) % n; b.face((hub, top[i], top[j]), m); b.face((top[i], o[i], o[j], top[j]), m); b.face((o[i], bot[i], bot[j], o[j]), m)


edge = 0
for k, p in enumerate(plates):
    d = off(p[0], p[1])
    if d > 1.5: continue
    edge += 1; z = .030 + .055 * smooth(1.5, -.2, d) + .030 * p[5]; tone = .82 + .3 * p[5]; bean, curl, (nx, ny, mx, my) = outline(p); w = p[3] * .19
    slab([world(p, *q) for q in bean], z, .19, tone); slab([world(p, *q) for q in curl], z - .012, .17, tone * .95); a = Vector((mx - nx, my - ny, 0)).normalized(); s = Vector((-a.y, a.x, 0)) * w; slab([world(p, nx + s.x * i, ny + s.y * i) if j == 0 else world(p, mx + s.x * i, my + s.y * i) for i, j in ((1, 0), (-1, 0), (-1, 1), (1, 1))][::(-1 if p[4] > 0 else 1)], z - .006, .17, tone)
b.build('court_floor', 40); tri['floor'] = b.tris

# ---- seated beasts along the edge -----------------------------------------------------------------------------
b = Builder(); S0, S1, S2 = hexc('#55565e'), hexc('#93949c'), hexc('#bcbdc4')


def beast(x, y, yaw, s, seed):
    solid(x, y, .46 * s); R3 = Matrix.Rotation(yaw, 3, 'Z'); P = lambda u, v, z: R3 @ Vector((u * s, v * s, 0)) + Vector((x, y, z * s)); tone = lambda k: S0.lerp(S1, k).lerp(S2, max(0, k - .7)); base = len(b.v)
    b.box(P(0, 0, .10), (.62 * s, .74 * s, .22 * s), tone(.5), {}, stone, R3, jitter=.25); b.box(P(0, .02, .24), (.50 * s, .60 * s, .10 * s), tone(.7), {}, stone, R3, jitter=.25)
    spine = [(0, .20, .26), (0, .25, .42), (0, .20, .60), (0, .08, .76), (0, .02, .90), (0, -.02, 1.03), (0, -.10, 1.12)]; b.tube([P(*q) for q in spine], [k * s for k in (.17, .185, .165, .135, .105, .092, .075)], [tone(.45), tone(.6), tone(.7), tone(.75), tone(.8), tone(.85), tone(.9)], {}, stone, 14, jitter=.25)
    b.tube([P(0, .02, .46), P(0, -.09, .52), P(0, -.10, .66), P(0, -.04, .80)], [k * s for k in (.10, .13, .12, .06)], tone(.75), {}, stone, 10, jitter=.25)  # chest
    b.tube([P(0, -.05, 1.12), P(0, -.17, 1.13), P(0, -.27, 1.17), P(0, -.33, 1.23)], [k * s for k in (.085, .078, .058, .026)], tone(.85), {}, stone, 9, jitter=.3); b.tube([P(0, -.08, 1.06), P(0, -.17, 1.02), P(0, -.24, 1.01)], [k * s for k in (.055, .045, .018)], tone(.7), {}, stone, 7, jitter=.3)  # jaws, open to the sky
    for k in (-1, 1):
        b.tube([P(.09 * k, -.08, .56), P(.12 * k, -.17, .44), P(.11 * k, -.19, .30), P(.11 * k, -.25, .29)], [k2 * s for k2 in (.060, .052, .044, .040)], tone(.7), {}, stone, 7, jitter=.3); b.blob(P(.15 * k, .14, .36), (.085 * s, .17 * s, .13 * s), tone(.6), {}, stone, 10, 7, jitter=.3); b.tube([P(.045 * k, -.02, 1.17), P(.08 * k, .07, 1.25), P(.07 * k, .15, 1.24)], [k2 * s for k2 in (.022, .018, .004)], tone(.9), {}, stone, 5)
        for i in range(4): b.tube([P(.10 * k, .04 + .03 * i, 1.06 - .13 * i), P(.17 * k, .12 + .03 * i, 1.08 - .13 * i), P(.15 * k, .19 + .03 * i, 1.03 - .13 * i)], [k2 * s for k2 in (.036, .030, .006)], tone(.55 + .1 * i), {}, stone, 5, jitter=.3)  # mane
    for i in range(7): t = i / 6; q = P(0, .39 - .28 * t ** 1.4, .36 + .66 * t); b.tube([q, q + (P(0, .11, .05) - P(0, 0, 0))], [.040 * s, .005 * s], tone(.6), {}, stone, 5, jitter=.3)
    b.tube([P(0, .30, .30), P(.10, .42, .34), P(.06, .46, .52), P(-.05, .42, .56)], [k2 * s for k2 in (.075, .062, .048, .010)], tone(.5), {}, stone, 7, jitter=.3)


for a in ((2.35, 6.75, .5, 1.0, 1), (7.55, 5.05, -.3, 1.0, 2), (-3.4, 12.6, .3, 1.05, 3), (-9.4, 14.9, .1, 1.05, 4), (11.9, 6.2, -.4, 1.0, 5)): beast(a[0], a[1], a[2], a[3] * 1.12, a[4])
b.ao(12, .5, .8, floor=0); b.build('court_beasts', 44); tri['beasts'] = b.tris

# ---- the white bank, its frozen growth, and the balustrade ---------------------------------------------------------
b = Builder(); m = b.mat(frost); xs = [-9 + .42 * i for i in range(72)]; ds = [-.5, 0, .25, .55, .95, 1.5, 2.2, 3.1, 4.3, 6, 8.5, 12]; rows = []; nrm = lambda x: Vector((-float(bank(x + .1) - bank(x - .1)) / .2, 1, 0)).normalized()
for d in ds:
    row = []
    for x in xs:
        p = Vector((x, float(bank(x)), 0)) + nrm(x) * (d + .5 * noise.noise(Vector((x * .9, d * .7, 2)))); q = p * .9; z = -.75 + 1.25 * smooth(-.3, 2.4, d) + .30 * (ridged(q, 3) - .4) * smooth(-.2, .8, d) + .5 * smooth(4, 10, d); row.append(b.vert((p.x, p.y, z), Vector((1, 1, 1)) * (.62 + .5 * ridged(q * 1.7, 3))))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(len(xs) - 1): b.face((p[i], p[i + 1], q[i + 1], q[i]), m)
rnd = random.Random(21)
for k in range(640):  # rime grows in fans, like coral, all combed down toward the water
    x = rnd.uniform(-8, 20); d = rnd.uniform(-.45, 3.6); n = nrm(x); p = Vector((x, float(bank(x)), 0)) + n * d; p.z = -.66 + 1.25 * smooth(-.3, 2.4, d); go = -n * rnd.uniform(.5, 1) + Vector((rnd.uniform(-.7, .7), 0, 0)); size = rnd.uniform(.40, .85) * (1 if d > .4 else .75); tone = rnd.uniform(.7, 1.25); up = rnd.uniform(.25, .75)
    for i in range(7):
        a = (i / 6 - .5) * 2.1 + rnd.uniform(-.12, .12); f = Matrix.Rotation(a, 3, 'Z') @ go.normalized(); L = size * (1 - .35 * abs(a)) * rnd.uniform(.7, 1.1); side = Vector((-f.y, f.x, 0)) * L * .085; c = Vector((1, 1, 1)) * tone; at = lambda t: p + f * L * t + UP * L * (up * t - .55 * t * t); prev = None
        for t, w in ((0, .5), (.35, 1.1), (.7, .85), (1, .08)):
            q = at(t); row = (b.vert(q - side * w, c * (.32 + .75 * t)), b.vert(q + side * w, c * (.25 + .7 * t)))
            if prev: b.face((prev[0], prev[1], row[1], row[0]), m)
            prev = row
b.build('court_bank', 60); tri['bank'] = b.tris

b = Builder(); W0, W1 = hexc('#8f909c'), hexc('#dcdde8'); posts = []; x = -7.0
while x < 19: n = nrm(x); q = Vector((x, float(bank(x)), .62)) + n * 3.7; posts.append((q, n)); x += 1.25 / math.sqrt(1 + (float(bank(x + .1) - bank(x - .1)) / .2) ** 2)
for i, (q, n) in enumerate(posts):
    rot = math.atan2(n.y, n.x) - math.pi / 2; R3 = Matrix.Rotation(rot, 3, 'Z'); b.box(q + UP * .42, (.17, .17, 1.05), W0.lerp(W1, rnd.random()), {}, frost, R3, jitter=.2); b.tube([q + UP * z for z in (.94, .99, 1.05, 1.15, 1.24)], [.085, .10, .06, .085, .01], W1, {}, frost, 10, jitter=.2)
    if i + 1 < len(posts) and rnd.random() > .10:
        w = posts[i + 1][0]; c = (q + w) / 2; d = w - q; R3 = Matrix.Rotation(math.atan2(d.y, d.x), 3, 'Z'); L = d.length - .15
        for z, t in ((.80, .10), (.20, .10)): b.box(c + UP * z, (L, .10, t), W0.lerp(W1, .6), {}, frost, R3, jitter=.2)
        for k in range(4): b.box(c + d.normalized() * L * (k - 1.5) / 4.2 + UP * .5, (.10, .055, .5), W0.lerp(W1, rnd.random()), {}, frost, R3, jitter=.3)
b.ao(8, .8, .5); b.build('court_rail', 40); tri['rail'] = b.tris

# ---- roots on the stone, a dead tree on the bank, a lantern in the haze ---------------------------------------------
b = Builder(); B0, B1 = hexc('#121118'), hexc('#2f2d38'); rnd = random.Random(33)


def root(p, d, L, r, depth, lift=.07):
    pts, rr, n = [], [], (9 if depth > 1 else 7 if depth else 4); p = Vector(p); d = Vector(d).normalized(); z0 = p.z
    for i in range(n + 1):
        t = i / n; pts.append(Vector((p.x, p.y, z0 + r * .4 + lift * L * .3 * math.sin(math.pi * t) * abs(noise.noise(p * .7))))); rr.append(r * min(1, .2 + t * 5) * (1 - .90 * t)); q = noise.noise_vector(p * .6 + Vector((r * 40, 0, 0))); d = (d + Vector((q.x, q.y, 0)) * 1.05).normalized(); p = p + d * L / n
        if depth and i in ((2, 4, 5, 7) if depth > 1 else (2, 4, 6)) and rnd.random() < .9: root(pts[-1], Matrix.Rotation(rnd.choice((-1, 1)) * rnd.uniform(.5, 1.0), 3, 'Z') @ d, L * rnd.uniform(.35, .6), rr[-1] * .74, depth - 1, lift)
    b.tube(pts, rr, [B0.lerp(B1, rnd.random()) for _ in pts], {}, wood, 5 if depth > 1 else 3, (False, False), jitter=.4)


for i, (x, y, a, L, r) in enumerate(((.4, 5.3, -.12, 3.6, .055), (-5.0, 3.0, .5, 4.2, .07), (-9.6, 6.6, -.3, 4.6, .08), (8.6, 2.4, 2.7, 4.4, .075), (11.6, -1.8, 2.3, 4.0, .08), (5.2, -4.6, .4, 4.4, .07), (-3.2, -6.4, 2.2, 4.0, .07), (-10.2, -3.4, -.4, 4.4, .08), (1.0, -10.4, .2, 4.6, .08), (12.6, 4.4, 3.0, 3.8, .07))): root((x, y, 0), (math.cos(a), math.sin(a), 0), L, r * .58, 3)


def limb(p, d, L, r, depth):
    pts, rr, n = [Vector(p)], [r], 7; d = Vector(d).normalized()
    for i in range(1, n + 1): d = (d + noise.noise_vector(pts[-1] * .9 + Vector((r * 30, 0, 0))) * .42).normalized(); pts.append(pts[-1] + d * L / n); rr.append(r * (1 - .8 * i / n))
    b.tube(pts, rr, [B0.lerp(B1, .5)] * len(pts), {}, wood, 6 if depth > 1 else 4, (True, True), jitter=.4)
    if depth:
        for i in (2, 4, 5, 6): limb(pts[i], d + Vector((rnd.uniform(-1.2, 1.2), rnd.uniform(-1, 1), rnd.uniform(-.2, .9))), L * rnd.uniform(.4, .65), rr[i] * .7, depth - 1)


limb((5.4, 15.6, .2), (.1, -.1, 1), 3.4, .17, 3); limb((13.6, 11.2, .3), (-.3, -.2, 1), 3.0, .15, 2)
b.build('court_roots', 70); tri['roots'] = b.tris
b = Builder(); q = Vector((-2.2, 15.0, -.62)); b.box(q + UP * .2, (.7, .7, .5), S0, {}, stone); b.tube([q + UP * z for z in (.4, .7, 1.5, 1.7)], [.22, .13, .12, .24], S1, {}, stone, 10, jitter=.2); b.box(q + UP * 2.42, (.78, .78, .10), S0, {}, stone, taper=.6); b.tube([q + UP * z for z in (2.45, 2.62, 2.85)], [.30, .12, .02], S0, {}, stone, 8); b.blob(q + UP * 2.04, (.24, .24, .27), hexc('#f2f4ff'), {}, lamp, 12, 8)
b.build('court_lamp', 40); tri['lamp'] = b.tris
print('plates', len(plates), 'standing', edge)
export('court', dict(kind='diorama', tris=sum(tri.values()), parts=tri, colliders=colliders, radius=PLAY, span=SPAN, brink=[round(float(rim(x)), 2) for x in np.arange(-20, 20.1, .5)]))
