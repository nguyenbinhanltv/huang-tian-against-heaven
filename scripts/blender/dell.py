"""The sealed valley floor: a worn stone court with the travelling seal at its heart, shut in by banks, old trees and bamboo.
Reference: trailer 176 to 184 s. Blender +Y is the far side from the game camera, +X is screen right. The court is flat out to PLAY.
Plants stand on the origin and are instanced by src/game/world/dell.ts."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(91)
court = material('court', .94); seal = material('seal', .86); rock = material('dale', .95); bark = material('bark', .97); tile = material('tile', .80); wood = material('wood', .93); leaf = material('leaf', .90, double=True)
PLAY, SEAL_R = 14.5, 3.5; UP = Vector((0, 0, 1)); colliders, tri = [], {}
DK, MD, LT, EARTH = hexc('#2b2d27'), hexc('#4d5047'), hexc('#8d9080'), hexc('#4a3b27')


def solid(x, y, r): colliders.append([round(x, 2), round(-y, 2), round(r, 2)])  # three.js x,z


def unit(rnd): a = rnd.uniform(0, TAU); return Vector((math.cos(a), math.sin(a), 0))


def height(x, y):
    """Flat court, then banks: high at the back, lower at the sides, open toward the camera."""
    r = math.hypot(x, y); s = y / max(r, .01); up = 5.6 * smooth(-.15, .75, s) + 2.6 * smooth(.55, 1, abs(x) / max(r, .01)) * smooth(-.75, .1, s); q = Vector((x, y, 0))
    k = smooth(17.2, 27, r + 1.6 * noise.noise(q * .16)); return k * up * (1 + .35 * noise.noise(q * .21)) + k * 1.1 * fbm(q * .5, 3) - .9 * smooth(16, 25, r) * smooth(0, -.6, s) + .03 * noise.noise(q * .5) * smooth(4, 6, r)


# ---- court and banks ----------------------------------------------------------
b = Builder(); m = b.mat(court); SEG = 144; radii = [3.2 + 13 * (i / 26) for i in range(27)] + [16.2 + 15 * ((i + 1) / 20) ** 1.15 for i in range(20)]; rows = []
for r in radii:
    row = []
    for i in range(SEG):
        a = TAU * i / SEG; x, y = r * math.cos(a), r * math.sin(a); z = height(x, y); q = Vector((x, y, 0)); bank = smooth(.1, 1.2, z)
        row.append(b.vert((x, y, z), Vector((.62, .62, .62)).lerp(Vector((.42, .36, .26)), bank) * (1 + .3 * noise.noise(q * .3))))
    rows.append(row)
hub = b.vert((0, 0, 0), (.6, .6, .6))
for i in range(SEG): b.face((hub, rows[0][i], rows[0][(i + 1) % SEG]), m)
for p, q in zip(rows, rows[1:]):
    for i in range(SEG): j = (i + 1) % SEG; b.face((p[i], q[i], q[j], p[j]), m)
b.build('dell_court', 60); tri['court'] = b.tris

# ---- the seal -----------------------------------------------------------------
b = Builder(); m = b.mat(seal); SEG = 132; prof = [(3.57, -.03), (3.555, .030), (3.52, .052), (3.47, .054), (3.43, .046), (3.0, .050), (2.45, .050), (2.0, .050), (1.94, .046), (1.88, .018), (1.2, .014), (.6, .014)]; rows = []
for k, (r, z) in enumerate(prof):
    row = []
    for i in range(SEG):
        a = TAU * i / SEG; q = Vector((math.cos(a) * 3, math.sin(a) * 3, 0)); chip = max(0, noise.noise(q * 2.6) - .28) * (.22 if k < 4 else 0); w = .035 * noise.noise(q * 2.1 + Vector((3, 0, 0))) if 6 < k < 10 else 0
        row.append(b.vert(((r - chip + w) * math.cos(a), (r - chip + w) * math.sin(a), z - chip * .15), (.6, .6, .6)))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(SEG): j = (i + 1) % SEG; b.face((p[i], p[j], q[j], q[i]), m)
hub = b.vert((0, 0, .014), (.6, .6, .6))
for i in range(SEG): b.face((hub, rows[-1][i], rows[-1][(i + 1) % SEG]), m)
b.build('dell_seal', 50); tri['seal'] = b.tris
b = Builder(); rnd = random.Random(12)
for r, n in ((.52, 13), (.70, 18), (.89, 23), (1.08, 27)):  # pale petals of stone round the heart
    for i in range(n):
        if rnd.random() < .16: continue
        a = TAU * (i + rnd.uniform(-.22, .22)) / n; q = r + rnd.uniform(-.05, .05); R3 = Matrix.Rotation(a + rnd.uniform(-.35, .35), 3, 'Z'); s = rnd.uniform(.75, 1.15); k = rnd.uniform(.55, 1.0); o = Vector((math.cos(a) * q, math.sin(a) * q, .022)); base = len(b.v)
        b.blob((0, 0, 0), (.070 * s, .042 * s, .022), Vector((1, k, 0)), {}, seal, 8, 4)  # full red tells the shader this is a petal
        for j in range(base, len(b.v)): v = b.v[j]; b.v[j] = R3 @ Vector((v.x, v.y * (1 - 3.2 * v.x), v.z)) + o
b.build('dell_petals', 60); tri['petals'] = b.tris

# ---- old trees: only their feet and trunks are ever in frame --------------------
b = Builder(); BK, BL = hexc('#2a241b'), hexc('#5b523f')


def trunk(x, y, h, r, lean, seed):
    solid(x, y, r * 1.25); rnd = random.Random(seed); n = 26; rings = []
    for k in range(n + 1):
        t = k / n; z = -.4 + (h + .4) * t ** 1.25; c = Vector((x + lean[0] * t * t, y + lean[1] * t * t, z)); w = r * (1 + 1.1 * math.exp(-max(0, z) * 1.5)) * (1 - .3 * t)
        fl = lambda th, z=z: 1 + .20 * math.exp(-max(0, z) * .9) * math.cos(5 * th + seed) + .16 * (ridged(Vector((math.cos(th) * 1.7, math.sin(th) * 1.7, z * .22 + seed)), 3) - .5)
        rings.append(dict(c=c, rx=w, ry=w * .92, w={}, rad=fl, col=lambda th, z=z: BK.lerp(BL, .5 + .9 * noise.noise(Vector((math.cos(th) * 3, math.sin(th) * 3, z * .5 + seed)))).lerp(hexc('#5a6a2c'), .75 * math.exp(-max(0, z) * .8) * smooth(-.1, .35, noise.noise(Vector((math.cos(th) * 1.5, math.sin(th) * 1.5, z + seed)))))))
    b.loft(rings, bark, 26, (False, True), jitter=.2)
    for k in range(6):
        d = unit(rnd); L = rnd.uniform(1.6, 3.2) * r; side = Vector((-d.y, d.x, 0)) * rnd.uniform(-.5, .5) * L; o = Vector((x, y, 0))
        b.tube([o + d * r * .7 + UP * .55, o + d * (r + L * .3) + UP * .22, o + d * (r + L * .7) + side * .5 + UP * .10, o + d * (r + L) + side - UP * .08], [.30 * r, .20 * r, .12 * r, .02], [BK, BL * .8, BL * .7, BK], {}, bark, 7, jitter=.2)


for a in ((-12.2, 12.8, 25, .95, (-1, .5), 3), (10.8, 14.6, 25, .80, (.8, .4), 5), (-17.4, 3.4, 25, 1.1, (-1.4, 0), 8), (17.6, 5.2, 25, .9, (1.2, .2), 11), (1.6, 17.6, 25, 1.15, (.3, .8), 14), (-16.6, -7.6, 16, .8, (-2, -.5), 17)): trunk(*a)
b.ao(10, 1.4, .8, floor=0); b.build('dell_trees', 70); tri['trees'] = b.tris

# ---- mossy boulders and tumbled paving --------------------------------------------
b = Builder(); rnd = random.Random(23)


def boulder(x, y, s, seed, hit=True):
    o = Vector((seed * 2.3, seed * 1.1, seed * .7)); sx, sy, sz = s * rnd.uniform(.9, 1.25), s * rnd.uniform(.75, 1.05), s * rnd.uniform(.55, .85); z = max(0, height(x, y))
    b.blob((x, y, z + sz * .30), (sx, sy, sz), lambda d, k: DK.lerp(MD, smooth(.7, 1.1, k)).lerp(LT, .5 * smooth(1.0, 1.25, k)).lerp(EARTH, .5 * smooth(.2, -.6, d.z)), {}, rock, 18, 11, lambda d: .74 + .5 * ridged(d * .9 + o, 3) - .10 * math.floor(3 * ridged(d * .6 + o, 2)) / 3, jitter=.2)
    if hit and math.hypot(x, y) < PLAY + 2: solid(x, y, s * .92)


for i, (x, y, s) in enumerate(((-9.9, 13.6, 1.0), (-13.9, 10.8, 1.3), (12.8, 13.0, 1.1), (9.2, 15.6, .8), (-15.6, 6.0, .9), (15.9, 8.0, 1.2), (16.4, 2.6, .8), (-.8, 15.8, .7), (4.0, 15.9, .95), (-15.4, -4.6, 1.0), (15.2, -5.8, 1.1), (13.0, -9.6, .7), (-11.5, -11.8, .9), (-5.6, 16.4, 1.2), (-7.4, 15.4, .6), (18.6, -1.0, 1.5), (-18.8, -1.4, 1.4), (6.8, 17.8, 1.5))): boulder(x, y, s, i + 1)
for i in range(46):
    a = rnd.uniform(0, TAU); r = rnd.uniform(15, 22); boulder(r * math.cos(a), r * math.sin(a), rnd.uniform(.16, .5), 40 + i, False)
for i in range(34):  # slabs shaken loose along the edge of the court
    a = rnd.uniform(0, TAU); r = rnd.uniform(12.6, 16.2); x, y = r * math.cos(a), r * math.sin(a); s = rnd.uniform(.35, .8); R3 = Euler((rnd.uniform(-.16, .16), rnd.uniform(-.16, .16), rnd.uniform(0, 3))).to_matrix()
    b.box((x, y, .02), (s, s * rnd.uniform(.5, .9), .15), MD.lerp(LT, rnd.random() * .7), {}, rock, R3, jitter=.3)
b.ao(10, 1.0, .75, floor=0); b.build('dell_rocks', 48); tri['rocks'] = b.tris

# ---- a length of fallen wall under grey tiles ---------------------------------------
b = Builder(); rnd = random.Random(31); W0, W1 = hexc('#6d6a5a'), hexc('#3b3a33')


def wall(x, y, yaw, L, h):
    R3 = Matrix.Rotation(yaw, 3, 'Z'); P = lambda u, v, z: R3 @ Vector((u, v, z)) + Vector((x, y, 0)); n = int(L / .62)
    for i in range(int(L / 1.1) + 1): q = P(-L / 2 + i * 1.1, 0, 0); solid(q.x, q.y, .62)
    for k in range(int(h / .3)):  # courses, crumbling toward one end
        for i in range(n):
            u = -L / 2 + (i + .5 + .5 * (k % 2)) * .62
            if u > L / 2 or k * .3 > h * smooth(L / 2, L * .10, u + .6 * noise.noise(Vector((i, k, x)))) + .1: continue
            b.box(P(u, rnd.uniform(-.03, .03), k * .3 + .14), (.60, .46, .285), W1.lerp(W0, rnd.random()), {}, rock, R3, jitter=.25)
    top = lambda u: h * smooth(L / 2, L * .10, u); m2 = 0
    for i in range(int(L * .52 / .19)):
        u = -L / 2 + i * .19; z = top(u) + .12
        for s in (-1, 1):
            if rnd.random() < .08: continue
            a, c = P(u, s * .06, z + .30), P(u + rnd.uniform(-.02, .02), s * .62, z - .02); b.tube([a, a.lerp(c, .5) - UP * .015, c], [.062, .066, .070], [W1 * .8, W1, W0 * .7], {}, tile, 6)
            e, f = P(u + .095, s * .06, z + .25), P(u + .095, s * .60, z - .06); b.tube([e, f], [.05, .055], W1 * .5, {}, tile, 4)
    b.tube([P(-L / 2 - .1, 0, h + .46), P(0, 0, h + .46 - .02)], [.11, .11], W1 * .9, {}, tile, 8)


wall(7.4, 13.6, -.42, 5.6, 1.7); wall(-14.6, 8.2, 1.15, 3.6, 1.2)
b.ao(10, .8, .75, floor=0); b.build('dell_wall', 50); tri['wall'] = b.tris


# ---- plants --------------------------------------------------------------------------
def blade(b, o, d, out, L, W, droop, c0, c1, rnd, steps=3, fold=.30, rib=.72):
    """A lance leaf, creased along its rib, that leaves along d and hangs over toward `out`."""
    m = b.mat(leaf); d = d.normalized(); side = d.cross(out + UP * .01).normalized(); p = Vector(o); last = None; k = rnd.uniform(.78, 1.22)
    for i in range(steps + 1):
        t = i / steps; g = (d * (1 - droop * t) + (out * .4 - UP) * droop * t).normalized(); nrm = side.cross(g).normalized(); w = W * (math.sin(math.pi * (.14 + .86 * t) ** .8)) if i < steps else 0; c = c0.lerp(c1, t) * k
        cur = (b.vert(p - side * w + nrm * w * fold, c), b.vert(p, c * rib), b.vert(p + side * w + nrm * w * fold, c * 1.12)) if w else (b.vert(p, c1 * k),) * 3
        if last:
            if w: b.face((last[0], last[1], cur[1], cur[0]), m); b.face((last[1], last[2], cur[2], cur[1]), m)
            else: b.face((last[0], last[1], cur[0]), m); b.face((last[1], last[2], cur[0]), m)
        last = cur; p = p + g * L / steps


G0, G1, G2 = hexc('#1c2f16'), hexc('#5d8a3f'), hexc('#a9b85a')


def bamboo(name, stalks, h0, h1, spread, r0, leaves, low, seed, big):
    b = Builder(); rnd = random.Random(seed)
    for s in range(stalks):
        o = unit(rnd) * spread * math.sqrt(rnd.random()); lean = (unit(rnd) + o).normalized() * rnd.uniform(.05, .17); h = rnd.uniform(h0, h1); r = r0 * rnd.uniform(.75, 1.15); tone = hexc('#46602c').lerp(hexc('#8b8f45'), rnd.random() * .8); N = 11
        P = lambda t: o + lean * h * t * t * (1 + 1.2 * t ** 3) + UP * h * (t - .10 * t ** 5); pts, rr, cc = [], [], []
        for i in range(N):  # each joint is a pale ring over a pinch
            for q, k, c in ((0, .92, .5), (.06, 1.14, 1.25), (.12, 1, 1)): t = min(1, (i + q) / N); pts.append(P(t)); rr.append(max(.006, r * k * (1 - .78 * t))); cc.append(tone * c)
        b.tube(pts, rr, cc, {}, wood, 5, (False, True), jitter=.15)
        for i in range(leaves):
            t = lerp(low, 1.0, (i + rnd.random()) / leaves); d = unit(rnd); q = P(t); reach = big * rnd.uniform(.5, 1.5) * (1.15 - .5 * t); tip = q + d * reach + UP * reach * rnd.uniform(.05, .5)
            b.tube([q, q.lerp(tip, .55) + UP * .05, tip], [.008, .006, .003], tone * .7, {}, wood, 3, (False, False))
            for k in range(5):
                a = (k - 2) * .48 + rnd.uniform(-.2, .2); e = Matrix.Rotation(a, 3, 'Z') @ d; young = rnd.random()
                blade(b, q.lerp(tip, rnd.uniform(.6, 1)), e + UP * rnd.uniform(-.1, .35), e, big * rnd.uniform(.52, .92), big * rnd.uniform(.060, .088), rnd.uniform(.45, 1.0), G0.lerp(G1, .25 + .3 * young), G1.lerp(G2, young * .8), rnd, 2)
    b.build(name, 60); tri[name] = b.tris


bamboo('bamboo_1', 5, 5.6, 8.2, .75, .050, 16, .24, 7, .72); bamboo('bamboo_2', 4, 1.9, 3.1, .35, .024, 13, .14, 19, .56)
b = Builder(); rnd = random.Random(43)  # rosette: strap leaves lying out flat, the brightest thing on the floor
for i in range(13):
    a = TAU * i / 13 + rnd.uniform(-.2, .2); o = Vector((math.cos(a), math.sin(a), 0)); blade(b, o * .02 + UP * .03, o * .8 + UP * rnd.uniform(.5, 1.1), o, rnd.uniform(.32, .50), rnd.uniform(.034, .048), rnd.uniform(.45, .7), hexc('#3d5518'), hexc('#c3c847'), rnd, 4, .4, 1.35)
b.build('rosette', 70); tri['rosette'] = b.tris
b = Builder(); rnd = random.Random(47); AFAR = []  # weeds: thin stems with paired leaves
for i in range(9):
    o = unit(rnd); h = rnd.uniform(.22, .52); l = rnd.uniform(.05, .22); P = lambda t: o * l * t * t + UP * h * t; b.tube([P(0), P(.5), P(1)], [.007, .005, .003], hexc('#4b5a2a'), {}, wood, 3, (False, False)); pairs = []; AFAR.append(((P(0), P(.5), P(1)), pairs))
    for k in range(6):
        t = .25 + .75 * k / 5; d = unit(rnd)
        for s in (-1, 1): f = (P(t), d * s + UP * .5, d * s, rnd.uniform(.07, .12), rnd.uniform(.018, .028)); pairs.append(f); blade(b, *f, .5, hexc('#4d6a26'), hexc('#a7b45e'), rnd, 2)
b.build('weed', 70); tri['weed'] = b.tris
b = Builder(); m = b.mat(leaf); rnd = random.Random(53)  # maple leaves, fallen flat
for i in range(7):
    o = unit(rnd) * .75 * math.sqrt(rnd.random()) + UP * rnd.uniform(.03, .05); s = rnd.uniform(.11, .19); R3 = Euler((rnd.gauss(0, .16), rnd.gauss(0, .16), rnd.uniform(0, TAU))).to_matrix(); col = rnd.choice((hexc('#e2c04a'), hexc('#d8ab38'), hexc('#cdc65a'), hexc('#a8772c'))) * rnd.uniform(.8, 1.1); c = b.vert(o, col * .8); ring = []
    for k in range(11): a = -2.6 + 5.2 * k / 10; q = (1.0 - .22 * abs(a)) if k % 2 == 0 else .42; ring.append(b.vert(o + R3 @ Vector((math.sin(a) * q * s, math.cos(a) * q * s, .012 * (k % 2))), col * (1.1 if k % 2 == 0 else .85)))
    for p, q in zip(ring, ring[1:]): b.face((c, q, p), m)
    e = o + R3 @ Vector((0, -s * .9, 0)); b.face((c, b.vert(e + R3 @ Vector((.004, 0, 0)), col * .5), b.vert(e - R3 @ Vector((.004, 0, 0)), col * .5)), m)
b.build('litter', 80); tri['litter'] = b.tris
b = Builder(); rnd = random.Random(48); m = b.mat(leaf); C0, C1 = hexc('#4d6a26'), hexc('#a7b45e')  # weeds from afar: a stem of one face and a tip, and a leaf is a single triangle that covers as much
for pts, pairs in AFAR:
    s = (pts[2] - pts[0]).normalized().cross(Vector((.3, .9, .2))).normalized() * .006; stem = hexc('#4b5a2a'); v = [b.vert(p, stem) for p in (pts[0] - s, pts[0] + s, pts[1] + s * .7, pts[1] - s * .7, pts[2])]; b.face(v[:4], m); b.face((v[3], v[2], v[4]), m)
    for o, d, out, L, W in pairs: d = (d.normalized() + (out * .4 - UP) * .2).normalized(); s = d.cross(out + UP * .01).normalized() * W * 1.25; k = rnd.uniform(.78, 1.22); q = o + d * L * .28; b.face((b.vert(q - s, C0.lerp(C1, .3) * k), b.vert(q + s, C0.lerp(C1, .3) * k), b.vert(o + d * L * .95, C1 * k)), m)
b.build('weed_far', 70); tri['weed_far'] = b.tris
export('dell', dict(kind='diorama', tris=sum(tri.values()), parts=tri, colliders=colliders, radius=PLAY))
