"""The top of a ruined city wall, with skulls in its battlements, and what hangs in the air on either side of it.
Reference: combat PV 5 to 49 s. Built along +Y, the far side; the game turns it to lean across the frame. The inner side (-X) has fallen in, the outer one (+X) still has its merlons.
The bricks of the walk are painted by the game; red in the vertex colour is sand, green is shade, blue is where the bricks are gone."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import numpy as np
reset(41); LONG, HALF, Y0, Y1 = 13.0, 4.9, -26.0, 44.0
nz = lambda x, y=0.0, z=0.0: noise.noise(Vector((x, y, z)))


def left(y):
    """Where the walk ends on the broken side: frayed everywhere, and bitten out in two places."""
    bite = 2.1 * math.exp(-((y - 6.4) / 1.9) ** 2) + 1.3 * math.exp(-((y + 8.6) / 1.5) ** 2) + 2.6 * math.exp(-((y - 24) / 3.0) ** 2)
    return HALF + .75 - bite + .28 * nz(y * .9, 3.3) + .16 * nz(y * 2.7, 8.1)


stone = material('masonry', .95); block = material('merlon', .93); root = material('jade', .6); bolt = material('bolt', .5); colliders, tri = [], {}


def solid(x, y, r): colliders.append([round(x, 2), round(-y, 2), round(r, 2)])  # three.js x,z before the turn


# ---- the walk and both faces of the wall ------------------------------------------------------
b = Builder(); m = b.mat(stone); ys = [Y0 + i * .5 for i in range(int((Y1 - Y0) / .5) + 1)]; rows = []


def top(x, y):
    """The walk is level where people fight; its last hand's breadth has settled."""
    e = left(y) + x; return .025 * nz(x * .5, y * .5) - .34 * smooth(.55, 0, e) - .20 * smooth(.9, .1, HALF + 1.15 - x) * (.5 + nz(1, y * .7))


for y in ys:
    a, z = -left(y), HALF + 1.1 + .12 * nz(5, y * 1.3); row = []
    for i in range(27):
        t = i / 26; x = a + (z - a) * t; edge = min(x - a, z - x); sand = .30 + .55 * smooth(1.5, .1, z - x) + .35 * nz(x * .3, y * .3, 4) + .25 * smooth(.9, .1, x - a); gone = smooth(.75, 0, x - a) * .9 + smooth(.42, .62, nz(x * .42 + 7, y * .42)) * .9
        row.append(b.vert((x, y, top(x, y)), (max(0, min(1, sand)), .62 + .38 * smooth(0, 1.3, edge) + .08 * nz(x, y), max(0, min(1, gone)))))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(26): b.face((p[i], p[i + 1], q[i + 1], q[i]), m)
for side in (0, 1):  # the faces: courses stand out and fall back, and the foot spreads
    last = [r[0 if side == 0 else -1] for r in rows]; s = -1 if side == 0 else 1
    for k in range(1, 19):
        dep = 15 * (k / 18) ** 1.35; row = []
        for j, y in enumerate(ys):
            o = b.v[rows[j][0 if side == 0 else -1]]; rough = nz(9 + side, y * .5, dep * .9) * .42 + nz(2 + side, y * .13, dep * .2) * .9; x = o.x + s * (.13 * dep + rough * min(1, k / 3) + (.5 * smooth(.8, 2.5, dep) if side == 0 else 0)); row.append(b.vert((x, y, o.z - dep), (.18 + .3 * smooth(9, 15, dep), (.80 if side == 0 else .52) * (1 - .5 * k / 18) + .18 * rough, .5)))
        for j in range(len(ys) - 1): b.face((last[j], last[j + 1], row[j + 1], row[j]) if side == 0 else (last[j + 1], last[j], row[j], row[j + 1]), m)
        last = row
b.build('wall_walk', 50); tri['walk'] = b.tris

# ---- merlons, some with a skull in them ---------------------------------------------------------
b = Builder(); C0, C1, C2, DK = hexc('#5a3a26'), hexc('#8a5f42'), hexc('#b08763'), hexc('#120b08'); rnd = random.Random(5)
turn = lambda k=.05: Euler((rnd.uniform(-k, k), rnd.uniform(-k, k), rnd.uniform(-k * 1.5, k * 1.5))).to_matrix()


def skull(x, y, z, r):
    """Looks over the walk, sunk to the ears in the stone."""
    def disp(d):
        f = -d.x; k = 1 + .10 * max(0, d.z) - .16 * smooth(-.2, -.9, d.z)
        for sy in (-1, 1): k -= .34 * math.exp(-(((d.y - sy * .40) / .20) ** 2 + ((d.z - .04) / .20) ** 2)) * (f > 0)
        k -= .20 * math.exp(-((d.y / .10) ** 2 + ((d.z + .30) / .15) ** 2)) * (f > 0); return k + .03 * nz(d.x * 4 + y, d.y * 4, d.z * 4)
    n, mm = 20, b.mat(block); grid = []
    for i in range(n + 1):
        th = math.pi * i / n; line = []
        for j in range(n * 2):
            ph = TAU * j / (n * 2); d = Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))); k = disp(d); hole = smooth(.95, .72, k); line.append(b.vert((x + d.x * r * k * 1.05, y + d.y * r * k * .86, z + d.z * r * k * 1.12), C2.lerp(DK, hole) * (.85 + .3 * nz(d.x * 3, d.y * 3, d.z * 3 + y))))
        grid.append(line)
    for i in range(n):
        for j in range(n * 2): b.face((grid[i][j], grid[i + 1][j], grid[i + 1][(j + 1) % (n * 2)], grid[i][(j + 1) % (n * 2)]), mm)


X = HALF + .62; y = Y0 + 1.0; i = 0
while y < Y1 - 1:
    L = 1.55 + rnd.uniform(-.12, .2); low = i % 7 == 4; h = (.55 if low else 1.28) + rnd.uniform(-.10, .14); c = C0.lerp(C1, rnd.uniform(.5, 1)); b.box((X, y, .02), (1.25, L + .25, .34), c * .9, {}, block, turn(.03), taper=.97, bevel=.10, jitter=.35)
    b.box((X + .04, y, .16 + h / 2), (1.02, L, h), c, {}, block, turn(.05), taper=.96, bevel=.05, jitter=.5)
    if not low: b.box((X + .02, y + rnd.uniform(-.05, .05), .16 + h + .10), (1.16, L * .92, .24), c.lerp(C2, .4), {}, block, turn(.05), taper=.95, bevel=.10, jitter=.5)
    if not low and i % 3 == 1: skull(X - .62, y, .16 + h * .62, .50)
    if abs(y) < LONG + 3:
        for k in (-.42, .42): solid(X + .08, y + k, .62)
    y += 2.62 + rnd.uniform(-.10, .10); i += 1
# ---- the broken side: beds of rubble, never higher than a knee where somebody could be thrown over ----
for k in range(150):
    y = rnd.uniform(Y0, Y1); e = left(y); w = rnd.uniform(.35, .95); hi = rnd.random() < .5; x = -e + rnd.uniform(-.05, .42 if abs(y) < LONG else .9); h = rnd.uniform(.14, .40) * (1.5 if hi else 1); c = C0.lerp(C1, rnd.random()) * rnd.uniform(.62, .95); b.box((x, y, top(x, y) + h * .35), (w * 1.1, w * rnd.uniform(.8, 1.7), h), c, {}, block, turn(.16), taper=rnd.uniform(.85, .98), bevel=.08, jitter=.6)
STUBS = ((-11.6, 1.05), (-10.3, .8), (-5.6, .95), (-4.3, 1.2), (-3.1, .7), (1.2, .36), (2.4, .48), (10.6, 1.1), (11.9, .85), (15.4, 1.2), (17, .9))
for y, h in STUBS:  # what is left of the parapet
    x = -left(y) + .42; b.box((x, y, h / 2 - .05), (.95, 1.25, h), C0.lerp(C1, .55) * .86, {}, block, turn(.09), taper=.92, bevel=.07, jitter=.6); b.box((x + .1, y + .3, h + .04), (.7, .8, .26), C0.lerp(C1, .7) * .9, {}, block, turn(.18), taper=.9, bevel=.1, jitter=.6)
    if abs(y) < LONG + 2 and h > .6: solid(x, y, .66)  # over the lower ones a man can be thrown
for k in range(70):  # bricks that lie about, thickest along both sides
    y = rnd.uniform(-18, 30); s = rnd.random(); x = (-left(y) + 1.0 + 1.6 * s ** 2) if rnd.random() < .6 else HALF - .1 - 1.3 * s ** 2; z = rnd.uniform(.10, .26); b.box((x, y, top(x, y) + z * .22), (z * 1.9, z * rnd.uniform(1, 1.6), z * .8), C0.lerp(C2, rnd.random()) * .85, {}, block, turn(.3), taper=.9, bevel=.25, jitter=.5)
b.ao(12, .9, .85, floor=0); b.build('wall_merlons', 42); tri['merlons'] = b.tris

# ---- the root of light over the gulf: strands that wind round each other, with stones caught in them ---------------------------
b = Builder(); J = hexc('#5fd9c4')
way = lambda y: Vector((8.15 + 1.3 * nz(y * .06, 2) + .8 * nz(y * .21, 5) + .012 * y, y, -1.1 + 1.3 * nz(y * .08, 9)))
for s in range(4):
    pts, rr = [], []
    for k in range(121):
        t = k / 120; y = -24 + 66 * t; a = y * .55 + s * TAU / 4 + 1.5 * nz(y * .2, s); r = .13 + .11 * nz(y * .3, s * 3); pts.append(way(y) + Vector((math.cos(a) * r, 0, math.sin(a) * r))); rr.append((.105 if s < 2 else .065) * (1 + .5 * nz(y * .7, s)) * (.25 + .75 * smooth(0, .08, t) * smooth(1, .9, t)))
    b.tube(pts, rr, [J] * len(pts), {}, root, 7, (True, True), jitter=.3)
rnd = random.Random(9)
for k in range(17):  # side roots, thin and crooked
    y = rnd.uniform(-20, 38); p = way(y); d = Vector((rnd.choice((-1, 1)) * rnd.uniform(.5, 1), rnd.uniform(.3, 1.1), rnd.uniform(-.2, .7))).normalized(); pts, rr = [], []; L = rnd.uniform(1.0, 2.6)
    for i in range(9): pts.append(p.copy()); rr.append(.075 * (1 - .85 * i / 8)); q = noise.noise_vector(p * .9 + Vector((k * 5, 0, 0))); d = (d + q * .9).normalized(); p = p + d * L / 8
    b.tube(pts, rr, [J] * 9, {}, root, 5, (True, True), jitter=.3)
b.build('wall_root', 80); tri['root'] = b.tris
b = Builder()
for y in (-9.5, 1.8, 13.2, 25.5): p = way(y); b.box(p, (.62, .60, .5), hexc('#5a4f52'), {}, block, Euler((.4 * y, .3, .2 * y)).to_matrix(), taper=.85, bevel=.2, jitter=.5)
b.build('wall_caught', 46); tri['caught'] = b.tris

# ---- white-gold branches of light, deep in the storm on the other side ------------------------------------------------------
b = Builder(); G = hexc('#ffe9a8')


def branch(p, d, L, r, depth, rnd):
    pts, rr, p = [], [], Vector(p); d = Vector(d).normalized(); n = 11
    for i in range(n + 1):
        t = i / n; pts.append(p.copy()); rr.append(r * (1 - .8 * t)); q = noise.noise_vector(p * .42 + Vector((r * 90, 0, 0))); d = (d + Vector((q.x, q.y, q.z * .4)) * 1.1).normalized(); p = p + d * L / n
        if depth and i in (2, 4, 5, 7, 9) and rnd.random() < .8: branch(pts[-1], Matrix.Rotation(rnd.choice((-1, 1)) * rnd.uniform(.4, 1.0), 3, 'Z') @ d, L * rnd.uniform(.25, .5), rr[-1] * .7, depth - 1, rnd)
    b.tube(pts, rr, [G] * len(pts), {}, bolt, 4, (False, False), jitter=.1)


for i, (x, y, z, a, L) in enumerate(((-14.5, -8, -4.5, .75, 8.5), (-12.0, 6.5, -4, .95, 4.5), (-15.5, 11, -5, .4, 6.5), (-11.5, 17, -4.5, 1.2, 5), (-16.5, 24, -6, .6, 8), (-11.5, -1.5, -4, 1.1, 4.0))): branch((x, y, z), (math.cos(a), math.sin(a), .05), L, .13, 2, random.Random(30 + i))
b.build('wall_bolts', 80); tri['bolts'] = b.tris
export('wall', dict(kind='diorama', tris=sum(tri.values()), parts=tri, colliders=colliders, radius=LONG, brink=[round(left(-z), 2) for z in np.arange(-20, 20.1, .5)]))
