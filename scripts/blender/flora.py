"""Meadow plants, instanced by src/game/world/flora.ts. Reference shots: field-idle, field-stance, elite-duel.
Every part stands on the origin. Vertex colour runs dark at the root to pale at the tip."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(77)
wood = material('wood', .95); leaf = material('leaf', .95, double=True)
UP = Vector((0, 0, 1)); tri = {}
INK, PINE, ASH, BONE = hexc('#262b2d'), hexc('#4d5756'), hexc('#a3aca8'), hexc('#d9dcd4')


def unit(rnd):
    a = rnd.uniform(0, TAU); return Vector((math.cos(a), math.sin(a), 0))


def frond(b, o, d, out, L, W, curl, root, tip, rnd, steps=5, comb=2, fold=.35):
    """A folded blade whose edges break into claw-like fingers. It leaves along d and curls over toward out."""
    m = b.mat(leaf); d = d.normalized(); side = d.cross(out).normalized(); p = Vector(o); rows = []
    for i in range(steps + 1):
        t = i / steps; a = curl * t ** 1.6; g = (d * math.cos(a) + out * math.sin(a)).normalized(); nrm = g.cross(side).normalized()
        w = W * (.35 + .65 * math.sin(math.pi * min(1, .12 + .80 * t))) * (1 - .55 * t * t); c = root.lerp(tip, t ** 1.5) * rnd.uniform(.8, 1.2)
        rows.append((b.vert(p - side * w + nrm * w * fold, c * 1.15), b.vert(p, c * .55), b.vert(p + side * w + nrm * w * fold, c * 1.15), p.copy(), g, nrm, w, t))
        p = p + g * (L / steps)
    for q, r in zip(rows, rows[1:]):
        b.face((q[0], q[1], r[1], r[0]), m); b.face((q[1], q[2], r[2], r[1]), m)
        for s, e in ((-1, 0), (1, 2)):
            for k in range(comb):
                u0, u1 = k / comb, (k + .62) / comb; A, B = b.v[q[e]].lerp(b.v[r[e]], u0), b.v[q[e]].lerp(b.v[r[e]], u1); t = lerp(q[7], r[7], u0)
                f = L * .17 * rnd.uniform(.7, 1.3) * (1 - .35 * t); T = B + (side * s * .75 + q[4] * .95 + q[5] * .35).normalized() * f; c = root.lerp(tip, min(1, t + .15))
                b.face((b.vert(A, c * .8), b.vert(B, c * .9), b.vert(T, c.lerp(tip, .7) * rnd.uniform(1, 1.45))), m)
    e = rows[-1]; b.face((e[0], e[1], e[2], b.vert(e[3] + e[4] * L * .14, tip * 1.3)), m)


def cypress(name, H, R, limbs, per, seed, dead, big=1.0):
    """Flame-shaped conifer: rising limbs sheathed in fronds that curl over at the tips."""
    b = Builder(); rnd = random.Random(seed)
    for k in range(5):  # roots
        d = unit(rnd); b.tube([d * R * .10 + UP * .5, d * R * .30 + UP * .16, d * R * rnd.uniform(.7, 1.1) - UP * .05], [H * .045, H * .030, .012], [INK, PINE, INK], {}, wood, 5)
    for i in range(limbs):
        a = TAU * i / limbs + rnd.uniform(-.4, .4); o = Vector((math.cos(a), math.sin(a), 0)); h = H * (1 if i == 0 else rnd.uniform(.42, .86)); sp = 0 if i == 0 else R * rnd.uniform(.45, .85); ph = rnd.uniform(0, TAU)
        pts = [o * sp * smooth(0, .75, t) + Vector((math.cos(ph + t * 4), math.sin(ph + t * 4), 0)) * R * .16 * t + UP * (h * t) for t in (j / 9 for j in range(10))]
        b.tube(pts, [H * .032 * (1 - .8 * j / 9) for j in range(10)], [INK.lerp(PINE, j / 9) for j in range(10)], {}, wood, 5)
        n = int(per * (h / H))
        for j in range(n):
            t = .10 + .90 * ((j + rnd.random()) / n); f = t * 9; q = min(8, int(f)); c = pts[q].lerp(pts[q + 1], f - q)
            out = unit(rnd); out = (out + o * .5).normalized() if i else out
            body = R * .40 * (1 - .72 * t) * (.55 + .45 * math.sin(math.pi * min(1, t * 1.25 + .12))); silver = rnd.random() < dead
            root, tip = (PINE.lerp(ASH, .35), BONE) if silver else (INK, PINE.lerp(ASH, rnd.uniform(.15, .85) * (.45 + .55 * t)))
            L = big * (.16 + .085 * H) * rnd.uniform(.65, 1.25) * (1.15 - .45 * t)
            frond(b, c + out * body * rnd.uniform(.3, 1), UP * rnd.uniform(.9, 1.4) + out * rnd.uniform(.15, .75), out, L, L * rnd.uniform(.17, .25), rnd.uniform(.5, 2.7), root, tip, rnd, 3)
    b.ao(10, .10 + H * .06, .62, floor=0); b.build(name, 70); tri[name] = b.tris


cypress('cypress_1', 4.4, 1.25, 5, 118, 3, .10)
cypress('cypress_2', 2.9, 1.05, 4, 96, 8, .34)
cypress('cypress_3', 1.25, .95, 5, 30, 14, .14)
cypress('cypress_4', 4.8, 1.35, 4, 64, 23, .12, 1.2)  # the rim belt: fewer, larger fronds

# ---- fern -------------------------------------------------------------------
b = Builder(); rnd = random.Random(21); AFAR = {k: [] for k in ('fern', 'ember')}  # what the far selves below are made from
for i in range(10):
    a = TAU * i / 10 + rnd.uniform(-.25, .25); o = Vector((math.cos(a), math.sin(a), 0)); L = rnd.uniform(.42, .72)
    f = (o * -.03, UP * 1.0 + o * rnd.uniform(.5, .9), o, L, L * .10, rnd.uniform(1.0, 1.7), hexc('#1b2026'), hexc('#4d5763') if i % 4 else hexc('#7c8598')); AFAR['fern'].append(f); frond(b, *f, rnd, 5, 2, .2)
b.build('fern', 70); tri['fern'] = b.tris

# ---- spike grass: stiff pale blades on bare dirt ----------------------------
b = Builder(); rnd = random.Random(31); m = b.mat(leaf)
for i in range(17):
    o = unit(rnd); s = Vector((-o.y, o.x, 0)); h = rnd.uniform(.30, .62); w = rnd.uniform(.010, .017); l = rnd.uniform(.05, .22); base = o * rnd.uniform(0, .07); A, B = hexc('#2b3358'), hexc('#b9c2e6')
    v = [b.vert(base - s * w, A), b.vert(base + s * w, A), b.vert(base + o * l * .35 + UP * h * .55 - s * w * .8, A.lerp(B, .45)), b.vert(base + o * l * .35 + UP * h * .55 + s * w * .8, A.lerp(B, .45)), b.vert(base + o * l + UP * h, B)]
    b.face((v[0], v[1], v[3], v[2]), m); b.face((v[2], v[3], v[4]), m)
b.build('spike', 80); tri['spike'] = b.tris


def strip(b, pts, w, c0, c1):
    """A flat twig, two faces wide enough to read from the game camera."""
    m = b.mat(leaf); prev = None; n = len(pts) - 1
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]).normalized(); s = d.cross(Vector((.3, .9, .2))).normalized() * w * (1 - .75 * i / n); c = c0.lerp(c1, i / n)
        cur = (b.vert(p - s, c), b.vert(p + s, c))
        if prev: b.face((prev[0], prev[1], cur[1], cur[0]), m)
        prev = cur


def fleck(b, c, s, rnd, col):
    m = b.mat(leaf); R3 = Euler((rnd.uniform(-1.4, 1.4), rnd.uniform(-1.4, 1.4), rnd.uniform(0, TAU))).to_matrix(); k = rnd.uniform(.7, 1.3)
    b.face([b.vert(c + R3 @ Vector((s * x, s * y, 0)), col * k * g) for x, y, g in ((0, -1.1, .6), (.8, .8, 1), (-.8, .8, 1.1))], m)


def petal(b, c, s, rnd, col, tilt=.8):
    m = b.mat(leaf); R3 = Euler((rnd.uniform(-tilt, tilt), rnd.uniform(-tilt, tilt), rnd.uniform(0, TAU))).to_matrix(); k = rnd.uniform(.75, 1.25)
    b.face([b.vert(c + R3 @ Vector((s * x, s * y, s * z)), col * k * g) for x, y, z, g in ((0, -.9, 0, .7), (.75, -.15, .18, 1), (.45, .75, .10, 1.15), (-.45, .75, .10, 1.15), (-.75, -.15, .18, 1))], m)


# ---- sprig: apricot leaves on thin stems --------------------------------------
b = Builder(); rnd = random.Random(41)
for i in range(6):
    o = unit(rnd); h = rnd.uniform(.38, .70); l = rnd.uniform(.10, .30); pts = [o * l * t * t + UP * h * t + o.cross(UP) * .03 * math.sin(t * 5) for t in (0, .35, .7, 1)]
    strip(b, pts, .006, hexc('#3a2622'), hexc('#a26a45'))
    for k in range(rnd.randint(4, 7)):
        t = rnd.uniform(.45, 1.02); q = o * l * t * t + UP * h * t + Vector((rnd.gauss(0, .055), rnd.gauss(0, .055), rnd.gauss(0, .02)))
        petal(b, q, rnd.uniform(.026, .046), rnd, rnd.choice((hexc('#e0a672'), hexc('#d08a55'), hexc('#efc79a'))))
b.build('sprig', 80); tri['sprig'] = b.tris

# ---- ember scrub: copper twigs that catch light at the tips --------------------
b = Builder(); rnd = random.Random(51)
for i in range(13):
    o = unit(rnd); h = rnd.uniform(.30, .66); l = rnd.uniform(.12, .46)
    P = lambda t: o * l * t + UP * h * (t ** .8) + o.cross(UP) * .06 * math.sin(t * 6 + i)
    strip(b, [P(t) for t in (0, .4, .75, 1)], .009, hexc('#1d0f0d'), hexc('#7a2a14')); twigs, flecks = [], []; AFAR['ember'].append(((P(0), P(.5), P(1)), twigs, flecks))
    for k in range(5):
        t = rnd.uniform(.3, .98); d = (unit(rnd) * .8 + o * .4 + UP * rnd.uniform(.5, 1.1)).normalized(); s = rnd.uniform(.08, .18); a = P(t)
        strip(b, [a, a + d * s], .006, hexc('#5a1d10'), hexc('#c8501c')); twigs.append((a, a + d * s))
        for _ in range(4): f = (a + d * s * rnd.uniform(.5, 1.1) + Vector((rnd.gauss(0, .02), rnd.gauss(0, .02), 0)), rnd.uniform(.012, .024)); col = rnd.choice((hexc('#e8682a'), hexc('#a5341a'), hexc('#f19a4c'), hexc('#6d2216'))); flecks.append((*f, col)); fleck(b, *f, rnd, col)
b.build('ember', 80); tri['ember'] = b.tris

# ---- coral thorn: tangled, bone-violet, leafless --------------------------------
b = Builder(); rnd = random.Random(61); C0, C1 = hexc('#3b2f3f'), hexc('#cdb2c4')


def thorn(p, d, L, r, depth):
    n = 4; pts, rr = [p], [r]
    for i in range(n):
        d = (d + Vector((rnd.uniform(-.55, .55), rnd.uniform(-.55, .55), rnd.uniform(-.35, .30)))).normalized(); q = pts[-1] + d * L / n; q.z = max(q.z, .02); pts.append(q); rr.append(r * lerp(1, .5, (i + 1) / n))
    k = 1 - depth / 4; b.tube(pts, rr, [C0.lerp(C1, min(1, k + .22 * i / n)) for i in range(n + 1)], {}, wood, 3, (False, False), jitter=.2)
    if depth:
        for _ in range(3 if depth > 1 else 2):
            j = rnd.randint(1, n); thorn(pts[j], (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.2, .7)))).normalized(), L * rnd.uniform(.55, .8), rr[j] * .7, depth - 1)


for i in range(4):
    o = unit(rnd); thorn(o * .06, (o * .9 + UP * .8).normalized(), .55, .022, 3)
b.build('coral', 60); tri['coral'] = b.tris

# ---- the same plants from afar ---------------------------------------------------
# Beyond some fifteen metres a fleck of these is two or three points of the picture wide. There a plant is drawn with a third of the triangles: the same stems, and fewer, larger leaves that cover as much.


def shoot(b, pts, w, c0, c1):
    """A stem of one face and a tip."""
    m = b.mat(leaf); s = (pts[2] - pts[0]).normalized().cross(Vector((.3, .9, .2))).normalized() * w; b.face((b.vert(pts[0] - s, c0), b.vert(pts[0] + s, c0), b.vert(pts[1] + s * .7, c0.lerp(c1, .5)), b.vert(pts[1] - s * .7, c0.lerp(c1, .5))), m)
    n = len(b.v); b.face((n - 1, n - 2, b.vert(pts[2], c1)), m)


b = Builder(); rnd = random.Random(22)
for f in AFAR['fern']: frond(b, *f[:4], f[4] * 1.5, *f[5:], rnd, 3, 0, .2)  # as wide as its fingers reached
b.build('fern_far', 70); tri['fern_far'] = b.tris
b = Builder(); rnd = random.Random(52)
for pts, twigs, flecks in AFAR['ember']:
    shoot(b, pts, .009, hexc('#1d0f0d'), hexc('#7a2a14'))
    for a, e in twigs[::2]: s = (e - a).normalized().cross(Vector((.3, .9, .2))).normalized() * .010; b.face((b.vert(a - s, hexc('#5a1d10')), b.vert(a + s, hexc('#5a1d10')), b.vert(e, hexc('#c8501c'))), b.mat(leaf))
    for q, s, col in flecks[::3]: fleck(b, q, s * 1.7, rnd, col)
b.build('ember_far', 80); tri['ember_far'] = b.tris
export('flora', dict(kind='foliage', tris=sum(tri.values()), parts=tri))
