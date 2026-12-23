"""Ruined celestial platform, pillars, cliff rim and dead trees. Blender +Y is the far side from the game camera."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(41)
stone = material('stone', .88); rock = material('rock', .95); wood = material('wood', .95); leaf = material('leaf', .95, double=True)
bronze = material('bronze', .45, .85); rune = material('rune', .5, emissive=hexc('#7f6bff'), strength=2.5)
colliders = []
tri = {}
ST, SD, RK, MOSS = hexc('#8d8880'), hexc('#4c4846'), hexc('#4b474c'), hexc('#5a5a7c')


def solid(x, y, r):
    colliders.append([round(x, 2), round(-y, 2), round(r, 2)])  # three.js x,z


# ---- platform -------------------------------------------------------------
b = Builder()
rings = [(0, 1.5, 1), (1.5, 2.9, 9), (2.9, 4.4, 14), (4.4, 6.0, 20), (6.0, 7.5, 26), (7.5, 8.6, 34)]
m = b.mat(stone)
for ri, (r0, r1, n) in enumerate(rings):
    for i in range(n):
        if ri >= 3 and noise.noise(Vector((ri * 3.1, i * .7, 4))) > .36:
            continue
        a0 = TAU * i / n + ri * .21; a1 = a0 + TAU / n
        gap = .022 / max(r1, 1)
        top = .035 + .045 * noise.noise(Vector((ri * 1.7, i * 1.3, 9))) + (.05 if ri == 5 else 0)
        tx, ty = (.012 * noise.noise(Vector((i, ri, q))) * (1 + ri * .4) for q in (1, 2))
        shade = 1 + .28 * noise.noise(Vector((i * 1.9, ri * 2.3, 5)))
        seg = 40 if n == 1 else max(3, 40 // n)
        g = .02
        outer = [(a0 + gap + (a1 - a0 - 2 * gap) * k / seg) for k in range(seg + (0 if n == 1 else 1))]

        def pt(r, a, z):
            x, y = r * math.cos(a), r * math.sin(a)
            wob = 1 + .010 * noise.noise(Vector((x * 1.7, y * 1.7, 3)))
            return Vector((x * wob, y * wob, z + tx * x + ty * y * .5 + (.008 * noise.noise(Vector((x * 2.5, y * 2.5, 1))) if z > 0 else 0)))

        def loop(z, ins, c):
            o = [b.vert(pt(r1 - g - ins, a + (0 if n == 1 else (ins / r1) * (1 if k == 0 else -1 if k == seg else 0)), z), c) for k, a in enumerate(outer)]
            if n == 1:
                return o
            q = [b.vert(pt(r0 + g + ins, a + (ins / max(r0, 1)) * (1 if k == 0 else -1 if k == seg else 0), z), c) for k, a in enumerate(outer)]
            return o + list(reversed(q))
        cs = ST * shade
        lo, md, hi = loop(-.25, 0, cs * .4), loop(top - .025, 0, cs * .8), loop(top, .025, cs * 1.1)
        k = len(lo)
        for a, c in ((lo, md), (md, hi)):
            for q in range(k):
                b.face((a[q], a[(q + 1) % k], c[(q + 1) % k], c[q]), m)
        b.face(tuple(hi), m)
# Carved relief: concentric cloud rings and eight trigram marks, gently glowing.
for r, w in ((2.2, .020), (5.2, .024), (6.75, .018)):
    N = 96
    for part in range(6):
        a0 = part * TAU / 6 + r; ln = TAU / 6 * random.uniform(.55, .9)
        b.tube([(r * math.cos(a0 + ln * k / 16), r * math.sin(a0 + ln * k / 16), .075 + .01 * noise.noise(Vector((k, part, r)))) for k in range(17)], [w * math.sin(math.pi * (k + .3) / 16.6) for k in range(17)], hexc('#8a78ff'), {}, rune, 5, flat=.5)
tg = [(1, 1, 1), (0, 1, 1), (1, 0, 1), (0, 0, 1), (1, 1, 0), (0, 1, 0), (1, 0, 0), (0, 0, 0)]
for i, bits in enumerate(tg):
    a = i * TAU / 8 + math.pi / 8; d = Vector((math.cos(a), math.sin(a), 0)); t = Vector((-d.y, d.x, 0))
    for j, bit in enumerate(bits):
        c = d * (3.35 + j * .24) + Vector((0, 0, .085)); Rm = Matrix((t, d, Vector((0, 0, 1)))).transposed()
        for off, ln in (((0, .62),) if bit else ((-.18, .25), (.18, .25))):
            b.box(c + t * off, (ln, .075, .03), hexc('#6f6594'), {}, rune if (i + j) % 3 == 0 else stone, Rm)
# Steps toward the camera side and the far side.
for sgn in (-1, 1):
    for i in range(3):
        for k in range(4):
            if random.random() < .12: continue
            b.box(((k - 1.5) * 1.15 + random.uniform(-.04, .04), sgn * (8.95 + i * .5), .06 - i * .05), (1.1, .52, .16), ST * random.uniform(.7, 1.05), {}, stone, Matrix.Rotation(random.uniform(-.05, .05), 3, 'Z'))
# Rubble.
for i in range(90):
    a, r = random.uniform(0, TAU), random.uniform(7.6, 13.5); s = random.uniform(.10, .42)
    b.box((r * math.cos(a), r * math.sin(a), s * .18), (s, s * random.uniform(.6, 1.2), s * random.uniform(.4, .8)), ST * random.uniform(.55, 1.0), {}, stone, Euler((random.uniform(-.5, .5), random.uniform(-.5, .5), random.uniform(0, 6))).to_matrix(), jitter=.3)


# ---- pillars --------------------------------------------------------------
def pillar(x, y, h, dragon, fallen=False):
    solid(x, y, .85)
    base = Vector((x, y, 0))
    b.loft([dict(c=base + Vector((0, 0, z)), rx=r, ry=r, col=ST * k, w={}) for z, r, k in ((-.1, .98, .5), (.18, .98, .9), (.22, .92, 1), (.34, .92, .9), (.40, .74, 1.1), (.52, .80, 1), (.62, .66, .8))], stone, 20, (False, True))
    rr, n = [], max(4, int(h / .28))
    for i in range(n + 1):
        t = i / n; z = .5 + (h - .5) * t; last = i == n
        rr.append(dict(c=base + Vector((0, 0, z)), rx=.56 - .05 * t, ry=.56 - .05 * t, col=ST.lerp(SD, .25 + .3 * noise.noise(Vector((x, y, z)))) * lerp(.75, 1.1, t), w={},
                       rad=lambda th, z=z: (1 + .045 * math.cos(th * 14)) * (1 + .03 * noise.noise(Vector((math.cos(th) * 2 + x, math.sin(th) * 2 + y, z * 2)))) - (.16 * max(0, noise.noise(Vector((math.cos(th) * 1.3 + x, math.sin(th) * 1.3, z * .9))) - .25)),
                       off=(lambda th, x=x: Vector((0, 0, .45 * noise.noise(Vector((math.cos(th) * 1.5 + x, math.sin(th) * 1.5, 7)))))) if last else (lambda th: Vector())))
    b.loft(rr, stone, 42, (False, True))
    if dragon:  # coiling dragon relief
        turns = h / 1.9; N = int(turns * 20)
        pts, rad_ = [], []
        for i in range(N + 1):
            t = i / N; a = t * turns * TAU + x; q = .60 + .05 * math.sin(t * 40)
            pts.append(base + Vector((q * math.cos(a), q * math.sin(a), .75 + (h - 1.4) * t))); rad_.append(.13 * math.sin(math.pi * min(1, .12 + t * .95)) + .02)
        b.tube(pts, rad_, [hexc('#7d7560') * (1.2 if i % 2 else .8) for i in range(N + 1)], {}, stone, 8)
        for i in range(4, N - 3, 2):
            o = (pts[i] - base); o.z = 0; o.normalize()
            b.tube([pts[i] + o * rad_[i] * .8, pts[i] + o * (rad_[i] + .09) + Vector((0, 0, .05))], [.035, .002], hexc('#8a8268'), {}, stone, 4)
        hd = pts[-2]; o = (hd - base); o.z = 0; o.normalize(); tn = Vector((-o.y, o.x, .35)).normalized()
        b.tube([hd, hd + tn * .20 + o * .08, hd + tn * .42 + o * .12, hd + tn * .58 + o * .08], [.12, .17, .12, .05], hexc('#8a8268'), {}, stone, 9)
        for q in (-1, 1):
            b.tube([hd + tn * .15 + o * .10, hd - tn * .05 + o * .22 + Vector((0, 0, .18 + .05 * q)), hd - tn * .3 + o * .22 + Vector((0, 0, .32 + .1 * q))], [.04, .028, .003], hexc('#9a9276'), {}, stone, 5)


for i, (deg, r, h, dr) in enumerate(((68, 12.6, 7.2, 1), (112, 12.6, 6.4, 1), (28, 13.2, 4.6, 0), (152, 13.2, 5.6, 1), (-8, 13.4, 2.4, 0), (188, 13.4, 3.1, 0), (-42, 13.0, .95, 0), (222, 13.0, 1.2, 0))):
    pillar(r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), h, dr)
# Fallen drums.
for (x, y, a, n) in ((16.2, 4.2, .5, 3), (-15.8, -4.6, 2.3, 2)):
    d = Vector((math.cos(a), math.sin(a), 0))
    for i in range(n):
        c = Vector((x, y, .42)) + d * (i * 1.35); solid(c.x, c.y, .75)
        b.tube([c - d * .55, c - d * .5, c + d * .5, c + d * .55], [.46, .52, .50, .44], [ST * .7, ST * .95, ST * .9, ST * .6], {}, stone, 20)
b.ao(14, 1.2, .85); b.build('arena_platform', 34); tri['platform'] = b.tris

# ---- rocks ----------------------------------------------------------------
b = Builder()


def boulder(x, y, s, h, seed, seg=36, rg=24, sink=.25, hard=True):
    if hard: solid(x, y, max(s[0], s[1]) * .92)
    o = Vector((seed * 7.3, seed * 3.1, seed))

    def disp(d):
        q = Vector((d.x * 1.3, d.y * 1.3, d.z * 2.6)) + o
        strata = .07 * math.sin((d.z * h + fbm(q * .8, 2) * .8) * 5.2)
        return .92 + .34 * ridged(q * .9, 4) - .10 + strata + .10 * fbm(q * 3.1, 3)

    def col(d, k):
        up = smooth(.25, .85, d.z + .3 * fbm(d * 3 + o, 2))
        base = RK.lerp(hexc('#7b7274'), smooth(.85, 1.25, k)) * lerp(.55, 1.1, smooth(.75, 1.2, k))
        return base.lerp(MOSS, .55 * up)
    b.blob((x, y, h * (.5 - sink) * 1.0), (s[0], s[1], h * .62), col, {}, rock, seg, rg, disp, jitter=.18)


rng = random.Random(9)
for i in range(17):  # rim, left open to the cloud sea on the right
    deg = 38 + i * (205 - 38) / 16 + rng.uniform(-3, 3)
    far = math.sin(math.radians(deg))
    r = rng.uniform(26.5, 31)
    boulder(r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), (rng.uniform(2.6, 4.6), rng.uniform(2.4, 4)), lerp(3.4, 11, max(0, far)) * rng.uniform(.7, 1.25), i + 1)
for deg, r, s, h in ((8, 27, 2.6, 3.4), (-14, 28, 3.0, 2.0), (-36, 27.5, 2.4, 1.6), (232, 27, 2.6, 1.9), (256, 28, 2.2, 1.2), (-62, 28, 2.4, 1.2)):
    boulder(r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), (s, s * .9), h, deg)
for i in range(22):
    a, r = rng.uniform(0, TAU), rng.uniform(15.5, 24.5); s = rng.uniform(.35, 1.05)
    boulder(r * math.cos(a), r * math.sin(a), (s, s * rng.uniform(.7, 1.1)), s * rng.uniform(.9, 1.7), 60 + i, 18, 12)
b.ao(12, 2.0, .8, floor=0); b.build('arena_rocks', 50); tri['rocks'] = b.tris

# ---- trees and scrub ------------------------------------------------------
b = Builder()
BK = hexc('#2f2828')


def branch(p, d, L, r, depth, rnd, leaves):
    n = 6; pts, rad_ = [p], [r]
    for i in range(n):
        d = (d + Vector((rnd.uniform(-.42, .42), rnd.uniform(-.42, .42), rnd.uniform(-.18, .30)))).normalized()
        pts.append(pts[-1] + d * L / n); rad_.append(r * lerp(1, .42, (i + 1) / n) * rnd.uniform(.86, 1.14))
    b.tube(pts, rad_, [BK * rnd.uniform(.8, 1.5) for _ in pts], {}, wood, 10 if depth > 2 else 6 if depth else 4, jitter=.25)
    if depth == 0:
        if leaves:
            for _ in range(leaves):
                c = pts[rnd.randint(2, n)] + Vector((rnd.gauss(0, .30), rnd.gauss(0, .30), rnd.gauss(.05, .2)))
                leafq(c, rnd.uniform(.10, .24), rnd, leafcol(rnd))
        return
    for i in range(rnd.randint(2, 3)):
        k = rnd.randint(3, n)
        nd = (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.15, .7)))).normalized()
        branch(pts[k], nd, L * rnd.uniform(.55, .78), rad_[k] * .72, depth - 1, rnd, leaves)


def leafcol(rnd):
    return rnd.choice((hexc('#23262a'), hexc('#2c3133'), hexc('#38323f'), hexc('#4a2a22')))


def leafq(c, s, rnd, col):
    m = b.mat(leaf)
    R3 = Euler((rnd.uniform(-1.2, 1.2), rnd.uniform(-1.2, 1.2), rnd.uniform(0, 6))).to_matrix()
    q = [b.vert(c + R3 @ Vector(v), Vector(col) * rnd.uniform(.6, 1.6)) for v in ((-s * .35, 0, 0), (0, -s, 0), (s * .35, 0, 0), (0, s, s * .3))]
    b.face(q, m)


for i, (x, y, L, lv) in enumerate(((-17.5, 14.5, 4.2, 0), (-21.5, 4, 3.8, 16), (13.5, 19.5, 4.6, 14), (20.5, 11.5, 3.6, 0), (3, 22.5, 4.0, 16), (-10, 21.5, 3.6, 12), (22, -8.5, 2.6, 0), (-22.5, -9, 3.0, 12))):
    rr = random.Random(100 + i); solid(x, y, .55)
    branch(Vector((x, y, -.2)), Vector((rr.uniform(-.25, .25), rr.uniform(-.25, .25), 1)).normalized(), L, .36, 3, rr, lv)
    for k in range(5):
        a = k * TAU / 5 + rr.uniform(-.3, .3); d = Vector((math.cos(a), math.sin(a), 0))
        b.tube([Vector((x, y, .55)) + d * .18, Vector((x, y, .12)) + d * .6, Vector((x, y, -.08)) + d * rr.uniform(1.1, 1.7)], [.18, .11, .02], BK, {}, wood, 6)
for i in range(26):  # rust and slate scrub along the rim
    rr = random.Random(300 + i); a = rr.uniform(0, TAU); r = rr.uniform(20, 26); c = Vector((r * math.cos(a), r * math.sin(a), .1))
    tint = rr.choice((hexc('#6b2f22'), hexc('#2f3436'), hexc('#4b4a68')))
    for _ in range(70):
        d = Vector((rr.gauss(0, .55), rr.gauss(0, .55), abs(rr.gauss(.25, .32))))
        leafq(c + d, rr.uniform(.08, .20), rr, tint * lerp(.5, 1.5, min(1, d.z)))
b.ao(8, .8, .7); b.build('arena_flora', 60); tri['flora'] = b.tris

# ---- bronze censer: landmark on the far edge -------------------------------
b = Builder(); c = Vector((-7.6, 17.6, 0)); solid(c.x, c.y, 1.15)
B = hexc('#5a5a42')
b.loft([dict(c=c + Vector((0, 0, z)), rx=r, ry=r, col=B * k, w={}, rad=lambda th: 1 + .012 * math.cos(24 * th)) for z, r, k in ((.75, .35, .6), (.82, .72, .8), (1.05, .95, 1), (1.45, 1.0, 1.1), (1.62, .92, .9), (1.68, 1.08, 1.3), (1.80, 1.08, 1.2), (1.80, .92, .5), (1.35, .85, .15))], bronze, 40, (True, True))
for k in range(3):
    a = k * TAU / 3 + .5; d = Vector((math.cos(a), math.sin(a), 0))
    b.tube([c + d * .6 + Vector((0, 0, .95)), c + d * .86 + Vector((0, 0, .5)), c + d * .74 + Vector((0, 0, 0))], [.17, .11, .14], B, {}, bronze, 10)
for q in (-1, 1):
    b.tube([c + Vector((q * .85, 0, 1.75)), c + Vector((q * 1.05, 0, 2.1)), c + Vector((q * .95, 0, 2.45)), c + Vector((q * .62, 0, 2.45)), c + Vector((q * .72, 0, 1.78))], .075, B * 1.2, {}, bronze, 8)
b.blob(c + Vector((0, 0, 1.42)), (.80, .80, .12), hexc('#ff7a3a'), {}, material('coal', .8, emissive=hexc('#ff4a18'), strength=3), 20, 6, lambda d: 1 + .15 * noise.noise(d * 9))
b.ao(14, .8, .7); b.build('arena_censer', 40); tri['censer'] = b.tris
export('arena', dict(kind='diorama', tris=sum(tri.values()), parts=tri, colliders=colliders, radius=24, platformRadius=8.6))
