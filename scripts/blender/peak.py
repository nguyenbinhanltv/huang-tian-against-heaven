"""Tribulation summit: a broken rock crown over the cloud sea. Reference shots: tribulation-start, tribulation-red, meditation.
Blender +Y is the far side from the game camera, +X is screen right. The walkable floor is flat out to PLAY."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(63)
summit = material('summit', .96); rock = material('rock', .95); crag_m = material('crag', .95); wood = material('wood', .95); leaf = material('leaf', .95, double=True); stone = material('stone', .85)
PLAY = 13.0
DK, MD, LT, WARM = hexc('#2f2d33'), hexc('#4c484d'), hexc('#8a8078'), hexc('#5c463c')
colliders, walls, tri = [], [], {}


def solid(x, y, r):
    colliders.append([round(x, 2), round(-y, 2), round(r, 2)])  # three.js x,z


def polar(deg, r):
    a = math.radians(deg); return r * math.cos(a), r * math.sin(a)


def edge(th):
    """Rim radius by direction: tight on the right, where the drop is on show."""
    q = Vector((math.cos(th) * 1.7, math.sin(th) * 1.7, 2.3))
    return 15.4 + 1.5 * noise.noise(q) + .8 * noise.noise(q * 3.1) - 1.0 * max(0, math.cos(th)) + 1.2 * max(0, -math.cos(th))


# ---- floor and cliff skirt --------------------------------------------------
b = Builder(); m = b.mat(summit); SEG = 216
prof = [(k / 26, 0) for k in range(1, 27)] + [(1, k / 30) for k in range(1, 31)]
rows = []
for u, s in prof:
    row = []
    for i in range(SEG):
        th = TAU * i / SEG; E = edge(th); c, sn = math.cos(th), math.sin(th)
        if not s:
            r = E * u ** .85; q = Vector((r * c, r * sn, 0)); lip = smooth(PLAY + .2, E, r)
            z = .035 * fbm(q * .55, 3) + lip * (.55 * max(0, ridged(q * .33 + Vector((4, 0, 0)), 3) - .25) + .25 * noise.noise(q * 1.3)) - .30 * smooth(E - .5, E, r)
            col = MD.lerp(LT, .35 + .5 * noise.noise(q * .4)).lerp(WARM, .5 * smooth(.0, .5, noise.noise(q * .21 + Vector((9, 2, 0)))))
        else:  # bedded strata, undercut in places, falling into cloud
            z = -.30 - 19 * s ** 1.25; q = Vector((c * 3.4, sn * 3.4, z * .16))
            ledge = .42 * math.sin(z * 2.7 + 3.5 * noise.noise(q * .7)) + .22 * math.sin(z * 6.1 + 5 * noise.noise(q * 1.1))
            r = E + 1.0 * s + 5.5 * s ** 1.7 + min(1, s * 9) * (ledge + 1.9 * (ridged(q, 4) - .45) + .6 * fbm(q * 3.3, 3))
            col = DK.lerp(MD, .5 + .7 * ledge).lerp(WARM, .35)
        row.append(b.vert((r * c, r * sn, z), col))
    rows.append(row)
hub = b.vert((0, 0, 0), MD)
for i in range(SEG): b.face((hub, rows[0][i], rows[0][(i + 1) % SEG]), m)
for a, c in zip(rows, rows[1:]):
    for i in range(SEG):
        j = (i + 1) % SEG; b.face((a[i], c[i], c[j], a[j]), m)
b.ao(10, 1.6, .8); b.build('peak_ground', 60); tri['ground'] = b.tris

# ---- crags ------------------------------------------------------------------
b = Builder()


def shard(x, y, h, r, lean, seed, sides=36, base=-2.0, flat=.8, yaw=0.0, b=None, step=.46):
    """A fractured column: flat faces that run its full height, bedding steps, and a slanted broken top."""
    rnd = random.Random(seed * 7 + 1); b = b or globals()['b']; o = Vector((seed * 3.7, seed * 1.9, seed * .77)); n = max(9, int((h - base) / step)); Rz = Matrix.Rotation(yaw, 3, 'Z'); rings = []
    nf = rnd.randint(5, 7); faces = [(TAU * (i + rnd.uniform(-.30, .30)) / nf, rnd.uniform(.72, 1.08)) for i in range(nf)]
    steps = sorted((rnd.uniform(.25, .92), rnd.randrange(nf), rnd.uniform(.12, .34)) for _ in range(5)); sl, sa = rnd.uniform(.5, 1.5), rnd.uniform(0, TAU)

    def face(th, t):
        best = 9
        for i, (a, d) in enumerate(faces):
            for q, j, cut in steps:
                if j == i: d -= cut * smooth(q - .015, q + .015, t)
            c = math.cos(th - a)
            if c > .05: best = min(best, max(.3, d) / c)
        return min(best, 1.5)
    for k in range(n + 1):
        t = k / n; zz = lerp(base, h, t); c = Vector((x, y, zz)) + Vector((lean[0], lean[1], 0)) * (max(0, zz) / max(h, .1)) ** 1.4 * h
        body = 1.16 - .30 * t - .34 * smooth(.90, 1.0, t) + .10 * noise.noise(Vector((zz * .3, seed, 0)))

        def rad(th, zz=zz, t=t):
            q = Vector((math.cos(th) * 1.4, math.sin(th) * 1.4, zz * .30 / max(1, r * .6))) + o
            return face(th, t) + .26 * (ridged(q, 2) - .5) + .05 * noise.noise(q * 2.6) + .03 * math.sin(zz * 3.1 / max(1, r * .5) + 3 * noise.noise(q))

        def col(th, zz=zz, t=t):
            q = Vector((math.cos(th) * 1.4, math.sin(th) * 1.4, zz * .22)) + o; e = smooth(.35, .95, ridged(q, 4))
            return DK.lerp(MD, .35 + e).lerp(LT, .45 * e * e).lerp(WARM, .35 * smooth(.05, .5, noise.noise(q * .6))) * lerp(.6, 1.15, t)
        rings.append(dict(c=c, rx=r * body, ry=r * body * flat, R=Rz, w={}, col=col, rad=rad, off=lambda th, k=k: Vector((0, 0, smooth(n * .55, n, k) * r * (sl * math.cos(th - sa) + .55 * noise.noise(Vector((math.cos(th) * 2.4, math.sin(th) * 2.4, seed))))))))
    b.loft(rings, crag_m, sides, (False, True), jitter=.16)


def crag(deg, r, h, w, n, seed, out=.10):
    """A massif: a few columns of very different heights sharing one lean."""
    rnd = random.Random(seed); cx, cy = polar(deg, r); d = Vector((cx, cy, 0)).normalized(); t = Vector((-d.y, d.x, 0)); order = [rnd.uniform(.34, 1.0) for _ in range(n)]; order[rnd.randrange(n)] = 1.05
    for i in range(n):
        q = (i - (n - 1) / 2) / max(1, n - 1) * 2 if n > 1 else 0; p = Vector((cx, cy, 0)) + t * q * w * .62 + d * rnd.uniform(-.6, 1.9); k = order[i]
        wide = rnd.uniform(.9, 1.5) * w / n ** .5 * .92
        if h * k > 1.1: walls.append([round(p.x, 2), round(-p.y, 2), round(wide * .8, 2)])  # too far out to walk into, but one can be thrown against it
        shard(p.x, p.y, h * k, wide, d * out * rnd.uniform(.3, 1.6) + t * rnd.uniform(-.10, .10), seed * 10 + i, 40 if h > 5 else 28, yaw=rnd.uniform(0, 3), flat=rnd.uniform(.62, .95), step=.46 if h < 8 else .6)


# Left wall and back horns stand tall; the right side stays low so the cloud sea shows past it.
for a in ((207, 16.8, 4.6, 3.2, 5, 1, .10), (183, 17.6, 9.0, 4.4, 7, 2, .08), (158, 18.4, 14.5, 5.0, 8, 3, .05), (133, 20.0, 9.5, 3.6, 6, 4, .06), (112, 18.4, 1.9, 2.0, 3, 5, .10), (90, 17.6, 1.0, 1.8, 2, 16, .1), (72, 20.0, 4.0, 2.6, 5, 6, .10),
          (47, 17.0, 5.0, 2.3, 4, 8, .30), (27, 16.0, 2.5, 1.9, 3, 9, .30), (6, 15.8, 1.5, 1.7, 2, 10, .30), (-15, 16.0, 2.2, 1.7, 3, 11, .30), (-36, 16.4, 1.1, 1.6, 2, 12, .2), (224, 17.2, 2.4, 2.2, 3, 13, .14), (250, 17.0, 1.0, 1.8, 2, 14, .1), (-70, 17.0, .8, 1.6, 2, 15, .1)):
    crag(*a)
rnd = random.Random(21)
for i in range(64):  # loose blocks along the lip
    deg = rnd.uniform(0, 360); x, y = polar(deg, rnd.uniform(PLAY + .5, 16.0)); s = rnd.uniform(.22, .8); o = Vector((i * 2.1, i, 3))
    b.blob((x, y, s * .22), (s, s * rnd.uniform(.6, 1), s * rnd.uniform(.5, .95)), lambda d, k: DK.lerp(LT, smooth(.8, 1.25, k) * .55), {}, rock, 12, 8, lambda d, o=o: .82 + .42 * ridged(d * 1.3 + o, 3), jitter=.2)
b.ao(12, 3.0, .85); b.build('peak_crags', 72); tri['crags'] = b.tris

# ---- free-standing sea stacks, drawn hazed by the backdrop --------------------
for i, (r, h) in enumerate(((5.5, 30), (8, 24), (4, 36))):
    sb = Builder(); rnd = random.Random(70 + i); N = 5 + i % 2
    for k in range(N):
        a = TAU * k / N + rnd.uniform(-.3, .3); q = r * rnd.uniform(.35, .75) * (k > 0)
        shard(q * math.cos(a), q * math.sin(a), h * (1 if k == 0 else rnd.uniform(.45, .9)), r * rnd.uniform(.45, .72), (rnd.uniform(-.05, .05), rnd.uniform(-.05, .05)), 700 + i * 20 + k, 30, 0.0, .85, rnd.uniform(0, 3), sb, 1.3)
    sb.build(f'stack_{i + 1}', 72); tri[f'stack_{i + 1}'] = sb.tris

# ---- petrified stumps framing the rite --------------------------------------
b = Builder(); BK, RED = hexc('#34282a'), hexc('#4c302c')


def stump(x, y, h, r, bend, seed, twist):
    solid(x, y, r * 1.12); n = int(h / .16); rings = []
    for k in range(n + 1):
        t = k / n; zz = -.4 + (h + .4) * t; c = Vector((x, y, zz)) + Vector((bend[0], bend[1], 0)) * (t ** 1.9)
        rings.append(dict(c=c, rx=r * (1 + .85 * (1 - t) ** 7) * (1 - .36 * t), ry=r * (1 + .85 * (1 - t) ** 7) * (1 - .36 * t) * .86, w={},
                          col=lambda th, t=t, zz=zz: BK.lerp(RED, .5 + .8 * noise.noise(Vector((math.cos(th + twist * t) * 2, math.sin(th + twist * t) * 2, zz * .3 + seed)))) * lerp(.6, 1.25, .5 + .5 * math.cos(11 * (th + twist * t))),
                          rad=lambda th, t=t, zz=zz: 1 + .10 * math.cos(11 * (th + twist * t) + 2 * noise.noise(Vector((zz * .5, seed, 1)))) + .16 * (ridged(Vector((math.cos(th + twist * t) * 1.4, math.sin(th + twist * t) * 1.4, zz * .22 + seed)), 3) - .5),
                          off=lambda th, k=k: Vector((0, 0, 1.5 * noise.noise(Vector((math.cos(th) * 1.8, math.sin(th) * 1.8, seed))) * smooth(n * .84, n, k)))))
    b.loft(rings, wood, 46, (False, True), jitter=.2)
    for k in range(7):  # buttress roots gripping the slab
        a = k * TAU / 7 + seed; d = Vector((math.cos(a), math.sin(a), 0)); L = rnd.uniform(1.2, 2.3) * r
        b.tube([Vector((x, y, .7)) + d * r * .8, Vector((x, y, .28)) + d * (r + L * .35), Vector((x, y, .08)) + d * (r + L * .7), Vector((x, y, -.12)) + d * (r + L)], [.34 * r, .24 * r, .15 * r, .03], BK, {}, wood, 8, jitter=.2)


stump(-8.7, 10.6, 7.6, 1.3, (-2.2, .8), 3, 1.1); stump(6.6, 12.4, 4.4, 1.1, (.5, .4), 5, -.8); stump(8.7, 11.3, 3.4, .8, (1.4, 0), 8, .9)
b.ao(12, 1.4, .85); b.build('peak_stumps', 80); tri['stumps'] = b.tris

# ---- wind-torn roots and copper scrub on the lip -----------------------------
b = Builder(); rnd = random.Random(31)


def leafq(c, s, col, droop=.0):
    R3 = Euler((rnd.uniform(-1.2, 1.2), rnd.uniform(-1.2, 1.2), rnd.uniform(0, 6))).to_matrix(); m = b.mat(leaf)
    b.face([b.vert(c + R3 @ Vector(v) + Vector((0, 0, -droop * abs(v[1]))), col * rnd.uniform(.55, 1.6)) for v in ((-s * .4, 0, 0), (0, -s, 0), (s * .4, 0, 0), (0, s, s * .35))], m)


TINT = [hexc(h) for h in ('#7a5842', '#5d4030', '#8d6a4c', '#4a3a3c', '#6d3d2c', '#3b3a48')]
for i in range(92):
    deg = rnd.gauss(12, 34) if i < 62 else rnd.uniform(60, 330); th = math.radians(deg); E = edge(th); r = rnd.uniform(max(PLAY + .4, E - 1.9), E + .7); x, y = polar(deg, r); s = rnd.uniform(.45, 1.05); tint = rnd.choice(TINT); z0 = -.9 * smooth(E - .2, E + .7, r)
    for k in range(74):
        d = Vector((rnd.gauss(0, .44), rnd.gauss(0, .44), abs(rnd.gauss(.18, .36)))) * s
        leafq(Vector((x, y, z0)) + d, rnd.uniform(.06, .15), tint * lerp(.45, 1.5, min(1, d.z / s)))
    for k in range(5):
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.uniform(.6, 1.6))).normalized() * s * .8
        b.tube([(x, y, z0 - .1), Vector((x, y, z0)) + d * .5 + Vector((rnd.gauss(0, .08), rnd.gauss(0, .08), 0)), Vector((x, y, z0)) + d], [.022, .014, .003], BK, {}, wood, 4)
for deg, h, L in ((34, 1.6, 4.6), (22, 1.0, 3.6), (12, 1.3, 5.2), (1, .5, 3.4), (-9, .9, 4.4), (-24, .4, 3.2), (52, 2.4, 3.6)):  # trunks blown flat over the drop, shedding ragged strands
    x, y = polar(deg, edge(math.radians(deg)) - .5); d = Vector((1, .12 * rnd.gauss(0, 1), 0)); p = Vector((x, y, h * .3)); pts = [p]
    for k in range(9): d = (d + Vector((.05, rnd.gauss(0, .16), rnd.gauss(.02, .15) - .035 * k))).normalized(); pts.append(pts[-1] + d * L / 9)
    b.tube(pts, [lerp(.24, .03, k / 9) for k in range(10)], [BK * rnd.uniform(.7, 1.3) for _ in pts], {}, wood, 8, jitter=.25)
    for k in range(46):
        q = pts[rnd.randint(1, 9)] + Vector((rnd.gauss(0, .1), rnd.gauss(0, .1), 0)); e = Vector((rnd.uniform(.5, 1.3), rnd.gauss(0, .35), rnd.uniform(-.2, .45))).normalized() * rnd.uniform(.5, 1.5)
        b.tube([q, q + e * .5 + Vector((0, 0, .06)), q + e + Vector((0, 0, -.22 * e.length))], [.032, .02, .002], (BK if k % 3 else TINT[0] * .6) * rnd.uniform(.6, 1.2), {}, wood, 3, (False, False))
b.ao(8, .8, .75); b.build('peak_scrub', 60); tri['scrub'] = b.tris

# ---- worn gold mosaic sunk in the floor (trailer: left of frame) --------------
b = Builder(); rnd = random.Random(5); C = Vector((-5.6, 1.2, 0)); GOLD, PALE = hexc('#a08a48'), hexc('#c3bda4')
for r, w, n, keep, tone in ((.62, .20, 13, .8, PALE), (1.55, .26, 24, .72, GOLD), (2.05, .16, 34, .5, PALE), (3.05, .30, 40, .55, GOLD), (3.55, .14, 58, .36, PALE)):
    for i in range(n):
        if rnd.random() > keep * (1 - .5 * max(0, noise.noise(Vector((r, i * .3, 2))))): continue
        a = TAU * i / n; d = Vector((math.cos(a), math.sin(a), 0)); R3 = Matrix((Vector((-d.y, d.x, 0)), d, Vector((0, 0, 1)))).transposed()
        b.box(C + d * r + Vector((0, 0, .022)), (TAU * r / n * rnd.uniform(.72, .9), w * rnd.uniform(.8, 1.05), .05), tone * rnd.uniform(.45, 1.0), {}, stone, R3)
for q in range(4):  # drifting cloud scrolls between the rings
    a0 = q * TAU / 4 + .4
    b.tube([C + Vector((math.cos(a0 + t * .11) * (2.5 + .30 * math.sin(t * .9)), math.sin(a0 + t * .11) * (2.5 + .30 * math.sin(t * .9)), .03)) for t in range(10)], [.03 + .06 * math.sin(math.pi * t / 9) for t in range(10)], GOLD * .8, {}, stone, 5, flat=.35)
b.build('peak_mosaic', 40); tri['mosaic'] = b.tris
export('peak', dict(kind='diorama', tris=sum(tri.values()), parts=tri, colliders=colliders, walls=walls, radius=PLAY, brink=[round(edge(TAU * i / 48), 2) for i in range(48)]))  # how far the floor goes, by direction, against the clock seen from above
