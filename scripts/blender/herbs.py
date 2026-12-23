"""Spirit herbs, sown by src/game/world/herbs.ts and read with the spirit sense. Reference shots: sense-herb, sense-vein.
Every plant stands on the origin. Vertex colour runs dark at the root; u of the one texture channel says how much a point shines by itself."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(91)
leaf = material('leaf', .9, double=True)
UP = Vector((0, 0, 1)); tri = {}


def unit(rnd):
    a = rnd.uniform(0, TAU); return Vector((math.cos(a), math.sin(a), 0))


def lit(b, k):
    """Everything added since the last call shines this much."""
    if b.uv is None: b.uv = []
    b.uv += [(k, 0)] * (len(b.v) - len(b.uv))


def arc(o, d, out, L, curl, n):
    """Points of a stem that leaves along d and curls over toward out."""
    p = Vector(o); pts = [p.copy()]
    for i in range(n):
        a = curl * ((i + 1) / n) ** 1.5; p = p + (d * math.cos(a) + out * math.sin(a)).normalized() * L / n; pts.append(p.copy())
    return pts


def stem(b, pts, r0, r1, c0, c1, k=0):
    n = len(pts) - 1; b.tube(pts, [lerp(r0, r1, i / n) for i in range(n + 1)], [c0.lerp(c1, i / n) for i in range(n + 1)], {}, leaf, 4, (False, True)); lit(b, k)


def blade(b, pts, W, c0, c1, k=0, fold=.3, vein=None, ragged=0, rnd=None, tip=1.0):
    """A leaf along pts, creased down the middle. `vein` lights the crease."""
    m = b.mat(leaf); n = len(pts) - 1; prev = None
    for i, p in enumerate(pts):
        t = i / n; g = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]).normalized(); s = g.cross(UP); s = s.normalized() if s.length > .05 else Vector((1, 0, 0)); u = s.cross(g).normalized()
        w = W * math.sin(math.pi * min(1, .10 + .90 * t)) ** .8 * tip if i < n else 0; c = c0.lerp(c1, t); wl = w * (1 + (rnd.uniform(-ragged, ragged) if ragged else 0)); wr = w * (1 + (rnd.uniform(-ragged, ragged) if ragged else 0))
        cur = (b.vert(p - s * wl + u * w * fold, c * 1.1), b.vert(p, vein or c * .6), b.vert(p + s * wr + u * w * fold, c * 1.1)); b.uv = (b.uv or []) + [(k, 0), (.9 if vein else k, 0), (k, 0)]
        if prev: b.face((prev[0], prev[1], cur[1], cur[0]), m); b.face((prev[1], prev[2], cur[2], cur[1]), m)
        prev = cur


def star(b, c, s, rnd, col, k=1.0, n=5):
    """A floret: pointed petals round a bright eye."""
    m = b.mat(leaf); R = Euler((rnd.uniform(-.6, .6), rnd.uniform(-.6, .6), rnd.uniform(0, TAU))).to_matrix(); eye = b.vert(c + R @ Vector((0, 0, s * .12)), hexc('#ffffff'))
    for i in range(n):
        a = TAU * i / n; q = lambda r, da, z: b.vert(c + R @ Vector((math.cos(a + da) * r * s, math.sin(a + da) * r * s, z * s)), col)
        b.face((eye, q(.42, -.5, .05), q(1, 0, .22), q(.42, .5, .05)), m)
    lit(b, k)


# ---- starwort: bent hair-thin stems, each carrying a spark ---------------------
b = Builder(); rnd = random.Random(3)
for i in range(9):
    o = unit(rnd); pts = arc(o * .03, (UP * 1.3 + o * .5).normalized(), o, rnd.uniform(.36, .66), rnd.uniform(.5, 1.3), 4); stem(b, pts, .007, .003, hexc('#1d2a26'), hexc('#7fa08c'))
    star(b, pts[-1], rnd.uniform(.035, .055), rnd, hexc('#cfe4ff'))
    if i % 2: star(b, pts[-2] + unit(rnd) * .03, .026, rnd, hexc('#b7c8ff'))
for i in range(8):
    o = unit(rnd); blade(b, arc(o * .02, (UP + o * .7).normalized(), o, rnd.uniform(.18, .34), 1.2, 3), .012, hexc('#22332b'), hexc('#6f8f78'))
b.build('starwort', 80); tri['starwort'] = b.tris

# ---- soul grass: long leaves that hang over, and buds like lanterns ------------
b = Builder(); rnd = random.Random(8)
for i in range(9):
    o = unit(rnd); blade(b, arc(o * .03, (UP * 1.2 + o * .45).normalized(), o, rnd.uniform(.5, .82), rnd.uniform(1.7, 2.5), 6), rnd.uniform(.022, .034), hexc('#1c2d33'), hexc('#8fb4b4'), rnd=rnd, ragged=.15)
for i in range(3):
    o = unit(rnd); pts = arc(o * .02, (UP * 1.6 + o * .3).normalized(), o, rnd.uniform(.62, .82), 2.3, 7); stem(b, pts, .008, .004, hexc('#24363a'), hexc('#9db8b2')); p = pts[-1] - UP * .045
    b.blob(p, (.030, .030, .048), lambda d, k: hexc('#5f86ff').lerp(hexc('#f2f6ff'), .5 - .5 * d.z), {}, leaf, 6, 5); lit(b, 1)
b.build('soulgrass', 70); tri['soulgrass'] = b.tris

# ---- sky leaf: a cup of broad leaves with light in their veins -----------------
b = Builder(); rnd = random.Random(14)
for i in range(8):
    a = TAU * i / 8 * 1.9 + rnd.uniform(-.2, .2); o = Vector((math.cos(a), math.sin(a), 0)); inner = i > 4
    blade(b, arc(o * .02, (UP * (1.5 if inner else .8) + o * (.5 if inner else 1)).normalized(), o, .46 if inner else rnd.uniform(.40, .52), .9 if inner else 1.3, 6), .085 if inner else .105, hexc('#16302a'), hexc('#5fa58a') if inner else hexc('#3f7a68'), .04, .42, vein=hexc('#a8ffdc'), rnd=rnd, ragged=.06)
b.build('skyleaf', 60); tri['skyleaf'] = b.tris

# ---- sword bracket: a fungus that grows in upright blades ----------------------
b = Builder(); rnd = random.Random(27); m = b.mat(leaf)
for i in range(6):
    o = unit(rnd); h = rnd.uniform(.34, .66) if i else .74; w = h * rnd.uniform(.13, .17); s = Vector((-o.y, o.x, 0)); lean = o * rnd.uniform(.05, .22) * h; base = o * (.02 + .035 * i); rows = []
    for j in range(7):
        t = j / 6; k = (.30 + 1.5 * t if t < .5 else 1.05 * (1 - (t - .5) / .5) ** .7) * w; c = base + lean * t * t + UP * h * t; col = hexc('#2a1518').lerp(hexc('#a8553c'), t)
        rows.append([b.vert(c - s * k, hexc('#ffd9a6')), b.vert(c - s * k * .72 + o * .012, col), b.vert(c + o * w * .30 * (1 - t), col * .75), b.vert(c + s * k * .72 + o * .012, col), b.vert(c + s * k, hexc('#ffd9a6'))]); b.uv = (b.uv or []) + [(.35 + .65 * t, 0), (0, 0), (0, 0), (0, 0), (.35 + .65 * t, 0)]
    for q, r in zip(rows, rows[1:]):
        for x in range(4): b.face((q[x], q[x + 1], r[x + 1], r[x]), m)
b.blob((0, 0, .02), (.13, .13, .05), hexc('#2c1f1c'), {}, leaf, 8, 4, disp=lambda d: 1 + .3 * noise.noise(d * 3)); lit(b, 0)
b.build('swordcap', 50); tri['swordcap'] = b.tris

# ---- infant fern: amber fiddleheads still rolled up among open fronds ----------
b = Builder(); rnd = random.Random(33)
for i in range(7):
    a = TAU * i / 7 + rnd.uniform(-.2, .2); o = Vector((math.cos(a), math.sin(a), 0)); pts = arc(o * .03, (UP * 1.1 + o * .6).normalized(), o, rnd.uniform(.42, .62), 1.5, 8); stem(b, pts, .007, .003, hexc('#1f2a18'), hexc('#7c8f4a'))
    for j in range(2, 9):
        g = (pts[j] - pts[j - 1]).normalized(); s = g.cross(UP).normalized(); L = .15 * math.sin(math.pi * (j - .6) / 8.6)
        for e in (-1, 1): blade(b, [pts[j] + (s * e + g * .45) * L * t - UP * .05 * t * t for t in (0, .5, 1)], .016, hexc('#33461f'), hexc('#8fa552'), fold=.1)
for i in range(4):
    o = unit(rnd); h = rnd.uniform(.34, .60); pts = [o * .02 + (o * .10 * t + UP * h * t) for t in (0, .35, .7, 1)]; R = .052; c = pts[-1] + o * R
    for j in range(1, 13):
        t = j / 12; a = math.pi - t * TAU * 1.35; r = R * (1 - .72 * t); pts.append(c + o * math.cos(a) * r + UP * math.sin(a) * r)
    n = len(pts) - 1; b.tube(pts, [.012 if k < 4 else lerp(.012, .006, (k - 3) / (n - 3)) for k in range(n + 1)], [hexc('#4d3a1a').lerp(hexc('#ffb85a'), min(1, k / 7)) for k in range(n + 1)], {}, leaf, 5, (False, True)); b.uv += [(max(0, min(1, (k // 5 - 3) / 6)), 0) for k in range(len(b.v) - len(b.uv))]
b.build('childfern', 60); tri['childfern'] = b.tris

# ---- faded lotus [ref 202.8 s]: a seed head on a tall bent stalk over one torn, bleached leaf ----
b = Builder(); rnd = random.Random(40); m = b.mat(leaf)
pts = [Vector((.02 * math.sin(t * 5), .05 * t * t, .92 * t)) for t in (i / 7 for i in range(8))]; stem(b, pts, .012, .007, hexc('#3a2a24'), hexc('#a58a7c')); top = pts[-1]; tilt = Euler((-.55, .25, 0)).to_matrix(); rows = []
for r, z, c in ((.012, -.075, '#6c5648'), (.040, -.035, '#b59c88'), (.062, 0, '#e6d3c0'), (.052, .010, '#cbb49e')): rows.append([b.vert(top + tilt @ Vector((math.cos(TAU * i / 10) * r, math.sin(TAU * i / 10) * r, z)), hexc(c)) for i in range(10)])
for q, r in zip(rows, rows[1:]):
    for i in range(10): b.face((q[i], q[(i + 1) % 10], r[(i + 1) % 10], r[i]), m)
b.face(tuple(rows[-1]), m); lit(b, .05)
for i in range(6):
    a = TAU * i / 6; q = top + tilt @ Vector((math.cos(a) * .032, math.sin(a) * .032, .012)); b.blob(q, (.009, .009, .008), hexc('#ffc07a'), {}, leaf, 4, 3); lit(b, 1)
stalk = [Vector((.03 + .10 * t, -.02 - .10 * t, .44 * t - .10 * t * t)) for t in (0, .35, .7, 1)]; stem(b, stalk, .011, .007, hexc('#3a2a24'), hexc('#8d7466')); c = stalk[-1]; N = 33; rows = []
for j in range(7):
    row = []
    for i in range(N):
        a = TAU * i / N; fold = math.sin(a * 3 + .7) * .5 + math.sin(a * 11) * .30 * j / 6; t = j / 6; r = .34 * t * (1 + .16 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, 3)))); drop = -.30 * t ** 1.5 * (1 + .55 * fold) + .05 * t * fold
        row.append(b.vert(c + Vector((math.cos(a) * r * (1 - .18 * fold * t), math.sin(a) * r * .86, drop)), hexc('#8a6f6a').lerp(hexc('#f0d9d2'), t * (.6 + .4 * abs(fold))) * (1 - .45 * max(0, -fold)) * (.55 if i % 3 == 0 else 1)))  # every third row is a rib
    rows.append(row)
for q, r in zip(rows, rows[1:]):
    for i in range(N):
        if (r is rows[-1] and i in (4, 5, 6, 13, 18, 19, 27, 28)) or (r is rows[-2] and i in (5, 19, 27)): continue  # torn away
        b.face((q[i], q[(i + 1) % N], r[(i + 1) % N], r[i]), m)
lit(b, .10); b.build('lotus', 75); tri['lotus'] = b.tris

# ---- spirit vein [ref 54.7 s]: a seam of qi breaking the ground, crystal and coral -------------
b = Builder(); rnd = random.Random(52)
for i in range(9):
    o = unit(rnd); d = (UP * rnd.uniform(.9, 1.6) + o * rnd.uniform(.2, .9)).normalized(); L = rnd.uniform(.22, .50) if i else .72; r = L * rnd.uniform(.075, .11); p = o * rnd.uniform(.02, .16) - UP * .04
    b.tube([p, p + d * L * .72, p + d * L], [r * .8, r, .002], [hexc('#2b2a55'), hexc('#7f86ff'), hexc('#f0f2ff')], {}, leaf, 6, (False, True), jitter=.1); b.uv = (b.uv or []) + [(.15, 0)] * 6 + [(.75, 0)] * 6; lit(b, 1)


def twig(p, d, L, r, depth):
    n = 3; pts = [p]
    for i in range(n): d = (d + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(-.25, .35)))).normalized(); pts.append(pts[-1] + d * L / n)
    b.tube(pts, [r * lerp(1, .45, i / n) for i in range(n + 1)], [hexc('#3a3560').lerp(hexc('#b9b4ff'), min(1, (2 - depth) / 2.2 + .3 * i / n)) for i in range(n + 1)], {}, leaf, 3, (False, False)); lit(b, .55 + .2 * (2 - depth))
    if depth:
        for _ in range(3): j = rnd.randint(1, n); twig(pts[j], (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.1, .8)))).normalized(), L * .62, r * .62, depth - 1)


for i in range(4): o = unit(rnd); twig(o * .10, (o + UP * .7).normalized(), .34, .013, 2)
b.blob((0, 0, 0), (.24, .20, .07), hexc('#1d1c26'), {}, leaf, 9, 4, disp=lambda d: 1 + .5 * noise.noise(d * 2.4)); lit(b, 0)
b.build('vein', 40); tri['vein'] = b.tris
export('herbs', dict(kind='foliage', tris=sum(tri.values()), parts=tri), uv=True)
