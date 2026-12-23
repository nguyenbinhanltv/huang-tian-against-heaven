"""Costumes, drawn after the trailer: Lu Chen's ochre coat, the rival cultivators, the hooded captain, Cheng Ying."""
import math, random
from htlib import *

b = C = cloth = skin = metal = glow = None
H = {'head': 1}
Q = 1.0  # mesh density: every character is drawn about five times a frame (view, shadows, reflections)


def dens(n, least=4):
    return max(least, round(n * Q))


def dress(builder, pal, mats, glow_hex, density):
    global b, C, cloth, skin, metal, glow, GLOW, Q
    Q = density
    b, C, GLOW = builder, pal, hexc(glow_hex)
    cloth, skin, metal, glow = mats


def n3(x, y, z):
    return noise.noise(Vector((x, y, z)))


def drape(u, v, seed, count):
    """Cloth fold height 0..1: broad ridges, tight valleys, wandering as they fall."""
    x = u * count + 1.5 * n3(u * 2.1, v * .9, seed) + .8 * v * n3(u * 4.3, v * 2.1, seed + 4)
    f = (.5 + .5 * math.sin(x * TAU)) ** 1.4
    return lerp(.45, f, smooth(-.35, .25, n3(u * 3.1, v * 1.7, seed + 9))) + .22 * n3(u * 13, v * 5, seed + 2)


def crease(p, seed=0):
    """Ridged wrinkles 0..1 for cloth pulled over the body."""
    k = abs(p[0])  # long folds that sag from the shoulders and wrap the limbs
    q = Vector((p[0] * 4.5 + seed, p[1] * 4.5 - p[2] * 1.5, p[2] * 17 + k * 15 + 1.2 * noise.noise(Vector((p[0] * 5, p[1] * 5, p[2] * 4 + seed)))))
    return max(0, 1 - abs(noise.noise(q)) * 2.6) * .75 + .25 * max(0, 1 - abs(noise.noise(q * 2.3)) * 2.6)


def blend(a, b, t):
    w = {k: v * (1 - t) for k, v in a.items()}
    for k, v in b.items():
        w[k] = w.get(k, 0) + v * t
    return w


def limb(knots, ws, lo, hi, amp=.12, steps=26, sides=22, seed=0, tint=None):
    """Creased sleeve through knots (x, y, z, r)."""
    K = [Vector(k) for k in knots]; n = len(K) - 1; rings = []; steps, sides = dens(steps), dens(sides, 10)
    def at(t):
        s = max(0, min(n - 1e-6, t * n)); i = int(s); f = s - i
        p0, p1, p2, p3 = K[max(i - 1, 0)], K[i], K[i + 1], K[min(i + 2, n)]
        return .5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3), i, f
    for j in range(steps + 1):
        t = j / steps; k, i, f = at(t); c = k.to_3d(); r = k.w
        T = (at(min(1, t + .03))[0].to_3d() - at(max(0, t - .03))[0].to_3d()).normalized()
        Y = Vector((0, 1, 0)); Y = (Y - T * Y.dot(T)).normalized(); R = Matrix((Y, T.cross(Y), T)).transposed()
        h = lambda th, c=c, r=r, R=R: crease(c + R @ Vector((math.cos(th) * r, math.sin(th) * r, 0)), seed)
        rings.append(dict(c=c, rx=r, ry=r, R=R, w=blend(ws[i], ws[i + 1], f), rad=lambda th, h=h: 1 + amp * (h(th) - .35),
                          col=lambda th, h=h, t=t: (tint(t, h(th)) if tint else lo.lerp(hi, .25 + .75 * h(th)))))
    b.loft(rings, cloth, sides, (False, False), jitter=.2)


def sleeves(lo, hi, r=1.0, amp=.12, end=.955, seed=0, tint=None):
    for s, k in (('L', 1), ('R', -1)):
        ua, fa = 'upperarm_' + s, 'forearm_' + s
        limb([(.100 * k, .004, 1.492, .050 * r), (.165 * k, .002, 1.470, .070 * r), (.205 * k, 0, 1.410, .072 * r), (.235 * k, 0, 1.310, .062 * r), (.264 * k, .002, 1.200, .060 * r), (.292 * k, -.006, 1.090, .052 * r), (.326 * k, -.018, end, .040 * r)],
             [{'chest': 1}, {'chest': .6, 'shoulder_' + s: .4}, {'shoulder_' + s: .35, ua: .65}, {ua: 1}, {ua: .5, fa: .5}, {fa: 1}, {fa: 1}], lo, hi, amp, 30, 22, seed + k, tint)


def bodice(prof, lo, hi, amp=.05, seed=0, tint=None):
    """Creased upper garment: (z, rx, ry) from belt to neck."""
    rings = []
    for i, (z, rx, ry) in enumerate(prof):
        h = lambda th, z=z, rx=rx, ry=ry: crease((math.cos(th) * rx, math.sin(th) * ry, z), seed)
        rings.append(dict(c=(0, .004, z), rx=rx, ry=ry, w={'hips': max(0, 1 - (z - 1.0) * 8), 'spine': max(0, 1 - abs(z - 1.17) * 5), 'chest': smooth(1.18, 1.36, z)},
                          col=lambda th, h=h, z=z: (tint(th, z, h(th)) if tint else lo.lerp(hi, .25 + .75 * h(th))), rad=lambda th, h=h: 1 + amp * (h(th) - .35)))
    b.loft(rings, cloth, dens(48), (False, False), jitter=.2)


def fine(prof, n):
    out = []; n = dens(n)
    for i in range(n + 1):
        s = i / n * (len(prof) - 1); q = min(int(s), len(prof) - 2); f = s - q
        out.append(tuple(lerp(prof[q][j], prof[q + 1][j], f) for j in range(3)))
    return out


def lapel(k, ry, width, colour, lift=.012):
    """Crossed collar edge: from behind the neck down to the far hip."""
    pts = [(0, .088, 1.545), (.066 * k, .055, 1.548), (.094 * k, -.022, 1.528), (.078 * k, -.108 * ry, 1.452), (.022 * k, -.146 * ry, 1.340), (-.045 * k, -.138 * ry, 1.215), (-.095 * k, -.104 * ry, 1.105)]
    pts = [Vector(p) + Vector((p[0], p[1], 0)).normalized() * lift for p in pts]
    ribbon(pts, width, colour, lambda u: {'chest': 1 - smooth(.6, .85, u), 'spine': smooth(.6, .85, u)}, .003, 30, 4, cloth, lambda p: (p.x, p.y, .3 if p.z > 1.5 else 0))


def tear(u, seed):
    """How far the hem is torn away at u, about 0..2: long bites with sharp nicks."""
    return max(0, .9 + 1.1 * n3(u * 8, seed, 1.7) + 1.3 * n3(u * 31, seed, 3))


def chain(prefix, t, first=None, n=4):
    """Weights for a point t (0..1) down a bone chain."""
    s = t * n
    w = {f'{prefix}_{i}': max(0, 1 - abs(s - (i - .4))) for i in range(1, n + 1)}
    if first:
        w[first] = max(0, 1 - s * 1.6)
    return w


def cape_w(x, v, hold=7):
    """x -1..1 across the back, v down it."""
    w = {}
    for n, k in (('a', max(0, x)), ('b', 1 - abs(x)), ('c', max(0, -x))):
        for i in range(1, 5):
            w[f'cape_{n}_{i}'] = k * max(0, 1 - abs(v * 4 - (i - .4)))
    w['chest'] = max(0, 1 - v * hold)
    return w


def wrap(top, hem, open_top, open_hem, rx, ry, folds, depth, tint, seed, nu=60, nv=54, ragged=.12, hold=7):
    """Cloth hung round the shoulders. rx/ry are (neck, shoulder, hem) radii; open_* are half angles from the spine."""
    def fn(u, v):
        x = (u - .5) * 2
        half = lerp(open_top, open_hem, smooth(.10, .34, v))
        a = math.radians(90 - x * half)
        sh = smooth(0, .13, v)
        r1 = lerp(lerp(rx[0], rx[1], sh), rx[2], max(0, v - .13) / .87 * (1 if v > .13 else 0))
        r2 = lerp(lerp(ry[0], ry[1], sh), ry[2], max(0, v - .13) / .87 * (1 if v > .13 else 0))
        f = drape(u, v, seed, folds)
        g = depth * smooth(.04, .7, v) * (f - .45) + .012 * v * n3(u * 9, v * 7, seed)
        drop = .055 * sh ** 2 * abs(x) ** 1.5 * (1 - smooth(.13, .4, v))
        z = lerp(top, hem, v * (1 - ragged * v ** 4 * tear(u, seed))) - drop
        if v > .88 and n3(u * 27, v * 9, seed + 6) > .30:
            return None
        return (math.cos(a) * (r1 + g), .012 + math.sin(a) * (r2 + g), z), tint(u, v, x, f), cape_w(x, v, hold)
    b.sheet(fn, dens(nu), dens(nv), cloth)


def strips(n, at, width, length, cols, ws, sway=.05, back=.10, nv=10, mat=None, flare=0.):
    """Loose cloth tails. ws(t) gives the weights down the strip; flare rides them over the skirt."""
    for i in range(n):
        p = Vector(at(i)); L = length * random.uniform(.72, 1.1); ph = random.uniform(0, 6); wd = width * random.uniform(.6, 1.1); cc = Vector(cols[i % len(cols)])

        def fn(u, v, p=p, L=L, ph=ph, wd=wd, cc=cc):
            taper = 1 - .65 * v ** 2
            o = Vector((p.x, p.y * 1.25, 0)).normalized(); g = flare * v ** .85 + (.012 * math.sin(ph + v * 8) + .014 * math.cos((u - .5) * 5) if flare else 0); e = (u - .5) * wd * taper + sway * v * math.sin(ph + v * 4)
            if flare:
                return (p.x + o.x * g - o.y * e, p.y + o.y * g + o.x * e + back * v, p.z - L * v), cc * (1.15 - .5 * v + .3 * n3(u * 4, v * 9, ph)), ws(v)
            return (p.x + e, p.y + back * v + .012 * math.sin(ph + v * 8), p.z - L * v), cc * (1.15 - .5 * v + .2 * n3(u * 4, v * 9, ph)), ws(v)
        b.sheet(fn, 4 if flare else 2, nv, mat or cloth)


def ribbon(path, width, colour, ws, relief=0., nu=36, nv=6, mat=None, out=None):
    """A band laid along a path, facing `out`(point). Rugged when relief is set."""
    pts = [Vector(p) for p in path]

    def at(t):
        s = t * (len(pts) - 1); i = min(int(s), len(pts) - 2); f = s - i
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        return .5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)

    def fn(u, v):
        p = at(u); T = (at(min(1, u + .02)) - at(max(0, u - .02))).normalized()
        N = (Vector(out(p)) if out else Vector((p.x, p.y, .25))).normalized()
        S = N.cross(T).normalized(); N = T.cross(S)
        wd = width(u) if callable(width) else width
        k = v - .5
        q = p + S * wd * k
        r = abs(n3(q.x * 34, q.y * 34, q.z * 26)) * 1.6
        q = q + N * (.010 * (1 - (2 * k) ** 2) + relief * (r - .3)) + S * relief * .8 * n3(q.z * 40, q.x * 40, 5) * abs(k) * 2
        return q, colour(u, v, r), ws(u)
    b.sheet(fn, nu, nv, mat or cloth)


def silver(u, v, r):
    return hexc('#33343c').lerp(hexc('#f0f0f6'), smooth(.12, .62, r)) * (1 - .25 * abs(v - .5))


# ---------------------------------------------------------------- hair
def scalp(tone=1.0, full=1.0):
    def cap(d):
        front = smooth(-.15, -.55, d.y) * smooth(.62, .30, d.z)
        low = smooth(-.35, -.8, d.z)
        th = math.atan2(d.y, d.x)
        return full * (1 - .32 * front - .25 * low + .034 * math.sin(th * 26 + d.z * 5 + 3 * n3(d.x * 3, d.y * 3, d.z * 2)) * (1 - d.z * d.z) + .03 * n3(d.x * 5, d.y * 5, d.z * 5))
    b.blob((0, .014, 1.756), (.090, .110, .114), lambda d, k: C['hair'] * tone * (1 + 7 * max(0, k - .97)), H, cloth, 44, 16, cap)


def bun(z=1.895, r=.036, tufts=0):
    b.blob((0, .035, z), (r, r * 1.05, r * 1.15), C['hair'] * 1.4, H, cloth, 16, 10, lambda d: 1 + .09 * math.sin(math.atan2(d.y, d.x) * 6 + d.z * 6))
    for i in range(tufts):
        a = i * 2.4; o = Vector((math.cos(a), math.sin(a), .10 + .45 * math.sin(i * 1.7))).normalized()
        p = Vector((0, .035, z)) + o * r * .6; L = r * (.40 + .40 * abs(math.sin(i * 2.3)))
        b.tube([p, p + o * L, p + o * L * 1.6 + Vector((0, .014, -.012))], [.012, .008, .001], C['hair'] * 1.6, H, cloth, 4, flat=.5)


def locks(n, x0, x1, y0, y1, z0, length, thick=.017, seed=0, tone=(1, 2.1), curl=.02):
    """Tapered strands that hang on the hair chain. x and y widen from the tie to the tips."""
    names = ['head', 'hair_1', 'hair_2', 'hair_3']
    for i in range(n):
        u = (i / max(1, n - 1) - .5) * 2 + random.uniform(-.06, .06); L = length * random.uniform(.70, 1.08); ph = random.uniform(0, 6.28); ly = random.uniform(-.012, .016)
        pts, ws = [], []
        for j in range(9):
            t = j / 8
            z = z0 - L * t
            pts.append((u * lerp(x0, x1, t ** .8) + curl * t * math.sin(ph + t * 5), lerp(y0, y1, smooth(0, .75, t)) + ly - .03 * abs(u) * (1 - .4 * t) + .010 * math.sin(ph * 2 + t * 7), z))
            s = max(0, min(2.999, (1.78 - z) / .25)); q = int(s); f = s - q
            ws.append({names[q]: 1 - f, names[q + 1]: f})
        b.tube(pts, [thick * k for k in (.45, 1.1, 1.1, 1.0, .9, .75, .55, .33, .06)], C['hair'] * random.uniform(*tone), ws, cloth, 5, flat=.45)


def fringe(n=11, drop=.19):
    for i in range(n):
        u = (i / (n - 1) - .5) * 2; k = random.uniform(.6, 1.1); s = random.uniform(-.02, .02); side = abs(u)
        L = drop * k * (.55 + .75 * side)
        p = Vector((u * .062, -.072 + .035 * side, 1.838 - .02 * side))
        b.tube([(p.x * .72, p.y * .72, p.z - .006), p + Vector((u * .022, -.034 + .012 * side, .004)), p + Vector((u * .034 + s, -.042 + .018 * side, -.40 * L)), p + Vector((u * .030 + s * 1.7, -.036 + .018 * side, -.75 * L)), p + Vector((u * .014 + s * 2.4, -.044 + .02 * side, -L))],
               [.005, .013, .011, .007, .001], C['hair'] * random.uniform(1, 1.9), H, cloth, 5, flat=.4)


# ---------------------------------------------------------------- Lu Chen
def hero():
    lit, deep, rust = hexc('#b98508'), hexc('#4d2f06'), hexc('#33180c')

    def ochre(u, v, x, f):
        c = deep.lerp(lit, .34 + .66 * f) * (1 + .30 * n3(u * 38, v * 30, 2) + .16 * n3(u * 90, v * 60, 7))
        c = c.lerp(rust, .85 * smooth(.62, 1.0, v + .10 * n3(u * 12, v * 3, 9)))
        return c.lerp(hexc('#1c1f74'), .85 * smooth(.90, .97, abs(x)) * smooth(.3, .5, v))
    wrap(1.515, .20, 104, 66, (.105, .262, .40), (.085, .158, .305), 9, .075, ochre, 3, 72, 34, .13)
    edge = lambda u, v, r: hexc('#3d1210').lerp(hexc('#8c4a22'), .8 * (n3(u * 40, v * 5, 3) > .08))
    robe = lambda t, h: rust.lerp(deep, smooth(0, .4, h + .2)).lerp(lit, (.10 + .70 * h) * (1 - .45 * smooth(.45, 1, t)))
    sleeves(deep, lit, 1.10, .30, 1.08, 3, robe)
    bodice(fine([(1.10, .152, .112), (1.19, .162, .120), (1.28, .180, .130), (1.36, .198, .138), (1.43, .198, .132), (1.485, .152, .106), (1.515, .090, .080)], 22), deep, lit, .07, 5, lambda th, z, h: deep.lerp(lit, .12 + .55 * h))
    lapel(1, 1.02, .034, lambda u, v, r: hexc('#b9b2a6') * (1 - .3 * u), .010); lapel(1, 1.04, .050, edge, .028)
    lapel(-1, 1.0, .034, lambda u, v, r: hexc('#b9b2a6') * (1 - .3 * u), .004); lapel(-1, 1.02, .050, edge, .018)
    # Rugged silver collar: over both shoulders, meeting low between the shoulder blades.
    for k in (-1, 1):
        ribbon([(.066 * k, -.165, 1.19), (.112 * k, -.168, 1.35), (.158 * k, -.112, 1.492), (.182 * k, .010, 1.545), (.172 * k, .122, 1.500), (.112 * k, .205, 1.340), (.022 * k, .238, 1.120)],
               lambda u: (.092 + .070 * math.sin(math.pi * min(1, u * 1.1)) ** 2) * (1 + .22 * math.sin(u * 47)), silver, lambda u: {'chest': 1 - .7 * smooth(.7, 1, u), 'cape_b_1': .7 * smooth(.7, 1, u)}, .024, 52, 9, metal, lambda p: (p.x * .8, p.y * 1.4 if p.y > 0 else p.y, .22 + .8 * smooth(1.40, 1.54, p.z)))
    # Red embroidered braid down the spine.
    def braid(u, v, r):
        return hexc('#7e1512').lerp(hexc('#d99a45'), .75 * (math.sin(u * 60 + abs(v - .5) * 9) > .35)) * (1.1 - .5 * u)
    ribbon([(0, .232, 1.165), (0, .262, 1.00), (0, .292, .82), (0, .322, .62), (0, .345, .44)], lambda u: .062 - .026 * u, braid, lambda u: cape_w(0, .27 + .52 * u, 0), .006, 34, 4, cloth, lambda p: (0, 1, 0))
    strips(5, lambda i: (-.024 + .012 * i, .347, .45), .012, .16, [hexc('#8a1814'), hexc('#5d0f0d')], lambda t: cape_w(0, .80 + .16 * t, 0), .015, .02, nv=5)
    # Carved silver guard on the sword shoulder, with its crescent horn and long needle.
    for q in range(3):
        r = .118 + .012 * q; z = 1.505 - .058 * q; x = -.172 - .036 * q
        ribbon([(x + .052, -r * .86, z - .045), (x - .035, -r * .52, z - .008), (x - .058, 0, z + .006), (x - .035, r * .52, z - .008), (x + .052, r * .90, z - .045)], lambda u: .078 * (1 + .30 * math.sin(u * 31 + q * 2)) * (.45 + .55 * math.sin(math.pi * u)), silver,
               lambda u, q=q: {'shoulder_R': .65 - .2 * q, 'upperarm_R': .35 + .2 * q}, .016, 30, 6, metal, lambda p: (p.x + .150, p.y * .8, .55 - .22 * q))
    sw = {'shoulder_R': .7, 'chest': .3}
    b.tube([(-.175, .060, 1.515), (-.270, .085, 1.560), (-.360, .100, 1.545), (-.430, .105, 1.470), (-.462, .100, 1.365)], [.030, .034, .028, .018, .001], [hexc('#8d8c96'), hexc('#c4c3cc'), hexc('#dddde4'), hexc('#efeff4'), hexc('#ffffff')], sw, metal, 7, flat=.34)
    b.tube([(-.13, .10, 1.520), (-.22, .20, 1.590), (-.33, .315, 1.655)], [.008, .007, .001], hexc('#c9c8d2'), sw, metal, 5)
    b.tube([(.10, .150, 1.52), (.13, .178, 1.46), (.135, .200, 1.39), (.115, .215, 1.33)], [.006, .008, .007, .003], hexc('#a3151a'), {'chest': 1}, cloth, 5)  # red cord
    b.blob((0, -.142, 1.30), (.018, .012, .024), GLOW, {'chest': 1}, glow, 8, 6)
    # Indigo threads under each cuff.
    for s, k in (('L', 1), ('R', -1)):
        strips(9, lambda i, k=k: (.322 * k + .085 * math.cos(i * .7), .02 + .085 * math.sin(i * .7), .950 - .05 * max(0, math.sin(i * .7))), .016, .09, [hexc('#20238a'), hexc('#14164f'), hexc('#2c30a8')], lambda t, s=s: {'sleeve_' + s: .5 + .5 * t, 'forearm_' + s: .5 * (1 - t)}, .012, .03, nv=4)
    # Hair: tied high, a heavy mane inside the collar, a torn fringe.
    scalp(1.0, 1.02); bun(1.900, .038)
    b.loft([dict(c=(0, .030, z), rx=r, ry=r, w=H, col=C['trim']) for z, r in ((1.850, .024), (1.854, .036), (1.872, .034), (1.876, .022))], metal, 14, (False, False))
    b.tube([(-.085, .035, 1.885), (.085, .035, 1.900)], [.004, .006], C['trim'], H, metal, 6)
    locks(11, .058, .036, .088, .236, 1.815, .66, .021, tone=(1, 1.9), curl=.022)
    locks(9, .056, .052, .068, .222, 1.800, .50, .015, tone=(1.3, 2.6), curl=.035)
    fringe(11, .20)


# ---------------------------------------------------------------- rival cultivators
def soldier():
    pale, dark, jade = hexc('#878e8b'), hexc('#343c3c'), hexc('#8ff5dc')

    def shroud(u, v, x, f):
        c = dark.lerp(pale, .30 + .60 * f) * (1 + .25 * n3(u * 30, v * 22, 5))
        return c.lerp(hexc('#5a4a3b'), .7 * smooth(.75, 1, v))
    wrap(1.525, .80, 112, 82, (.100, .250, .285), (.085, .150, .225), 7, .050, shroud, 11, 52, 20, .20, 5)
    lo, hi = hexc('#262f2e'), hexc('#66746e')
    sleeves(lo, hi, 1.0, .15, .955, 13)
    bodice(fine([(1.10, .150, .110), (1.19, .160, .118), (1.28, .178, .128), (1.36, .196, .136), (1.43, .197, .131), (1.485, .152, .105), (1.515, .090, .080)], 18), lo, hi, .07, 15)
    lapel(1, 1.02, .046, lambda u, v, r: hexc('#8d8067') * (.8 + .5 * r), .016); lapel(-1, 1.0, .046, lambda u, v, r: hexc('#2a201b') * (1 + r), .008)
    # Jade scarf that glows against the dark robe.
    ribbon([(-.105, .070, 1.525), (-.125, -.040, 1.515), (-.060, -.130, 1.455), (.040, -.150, 1.425), (.125, -.090, 1.470), (.120, .040, 1.530), (.03, .110, 1.530)], .052, lambda u, v, r: hexc('#2f7f74').lerp(jade, smooth(.2, .7, r + .3 * math.sin(v * 9))), lambda u: {'chest': 1}, .010, 34, 4, cloth, lambda p: (p.x, p.y * 1.5, .35))
    ribbon([(-.125, -.052, 1.512), (-.060, -.142, 1.452), (.040, -.162, 1.422), (.125, -.102, 1.467)], .010, lambda u, v, r: GLOW, lambda u: {'chest': 1}, 0, 16, 2, glow, lambda p: (p.x, p.y * 1.5, .35))
    strips(3, lambda i: (.055 + .035 * i, -.160 + .012 * i, 1.05), .042, .66, [hexc('#2f7f74'), hexc('#1d3f3b'), hexc('#5fc9b4')], lambda t: chain('skirt_f', t, 'hips', 3), .02, 0, flare=.235)
    b.blob((.055, -.150, 1.075), (.036, .012, .036), lambda d, k: hexc('#e8e6dc') if d.x * d.x + d.z * d.z > .30 else hexc('#1a1c1e'), {'hips': .5, 'spine': .5}, metal, 18, 10)
    # Forearm wraps.
    for s, k in (('L', 1), ('R', -1)):
        for i in range(6):
            c = Vector((.274 * k, -.003, 1.165)).lerp(Vector((.325 * k, -.017, .965)), i / 6)
            b.loft([dict(c=c + Vector((.008 * k * q, -.002, -.030 * q)), rx=.054 - .012 * i / 6 + e, ry=.056 - .012 * i / 6 + e, w={'forearm_' + s: 1}, col=(C['belt'] if i % 2 else C['trim'])) for q, e in ((0, 0), (.15, .007), (.85, .006), (1, 0))], cloth, 12, (False, False))
    # Broad blade in a dark scabbard across the back.
    M3 = Matrix.Rotation(math.radians(-17), 3, 'Y') @ Matrix.Rotation(math.radians(-5), 3, 'X')
    for z, sz, wd, c in ((0, .86, .086, '#231c1a'), (.41, .07, .098, '#77663f'), (-.41, .07, .092, '#77663f'), (.56, .22, .032, '#3b2a20')):
        b.box(Vector((.035, .262, 1.33)) + M3 @ Vector((0, 0, z)), (wd, .034, sz), hexc(c), {'chest': 1}, metal, M3, jitter=.35)
    # Black headwrap, topknot and tails over a half-hidden face.
    b.blob((0, .010, 1.770), (.092, .112, .108), lambda d, k: C['hair'] * (1.2 + 3 * max(0, k - 1) * 20 * .1), H, cloth, 30, 14, lambda d: 1 - .28 * smooth(-.15, -.55, d.y) * smooth(.42, .12, d.z) - .22 * smooth(-.35, -.8, d.z) + .028 * math.sin(d.z * 24 + d.x * 5))
    for i, z in enumerate((1.772, 1.795, 1.818)):
        q = math.sqrt(max(.1, 1 - ((z + .012 - 1.770) / .108) ** 2)); tilt = Matrix.Rotation(math.radians((-7, 5, -3)[i]), 3, 'X')
        b.loft([dict(c=(0, .010, z + dz), rx=.094 * q + e, ry=.114 * q + e, R=tilt, w=H, col=C['hair'] * ((1.6, 2.8, 2.0)[i]), rad=lambda th, i=i: 1 + .012 * math.sin(th * 5 + i * 2)) for dz, e in ((-.015, -.006), (-.010, .004), (.008, .003), (.015, -.008))], cloth, 26, (False, False), jitter=.35)
    bun(1.905, .034, 4)
    strips(3, lambda i: (-.02 + .02 * i, .112, 1.80), .022, .52, [C['hair'] * 2.2, C['hair'] * 3], lambda t: chain('hair', t, 'head', 3), .05, .10)
    ribbon([(-.076, .030, 1.676), (-.073, -.050, 1.664), (-.036, -.112, 1.652), (0, -.128, 1.648), (.036, -.112, 1.652), (.073, -.050, 1.664), (.076, .030, 1.676)], lambda u: .030 + .080 * math.sin(math.pi * u) ** .7, lambda u, v, r: hexc('#2b2f30') * (.7 + .8 * r), lambda u: H, .006, 24, 7, cloth, lambda p: (p.x, p.y, -.10))


# ---------------------------------------------------------------- hooded captain
def captain():
    gold, seam, red = hexc('#9c8a45'), hexc('#2a2411'), hexc('#8c1712')
    # Quilted, banded sleeves: the thick gold arms that read from the high camera.
    for s, k in (('L', 1), ('R', -1)):
        ua, fa = 'upperarm_' + s, 'forearm_' + s
        P = [Vector((.165 * k, 0, 1.488)), Vector((.215 * k, 0, 1.40)), Vector((.270 * k, 0, 1.19)), Vector((.326 * k, -.018, .955))]
        N = 9
        for i in range(N):
            def at(t):
                return P[0].lerp(P[1], t / .22) if t < .22 else P[1].lerp(P[2], (t - .22) / .38) if t < .60 else P[2].lerp(P[3], (t - .60) / .40)
            c0, c1 = at(i / N), at((i + 1.22) / N); d = (c1 - c0).normalized(); r = lerp(.108, .062, (i / (N - 1)) ** .8) * (1.10 if i == 0 else 1)
            X = Vector((0, 1, 0)); X = (X - d * X.dot(d)).normalized(); R = Matrix((X, d.cross(X), d)).transposed()
            t = i / N; w = {'shoulder_' + s: .55, ua: .45} if i == 0 else {ua: 1} if t < .5 else {ua: .5, fa: .5} if t < .60 else {fa: 1}
            # Each lame flares to a crisp lower edge; notched rows of scales ride on it.
            def scale(th, q, i=i):
                e = .5 + .5 * math.cos(th * 11 + (i % 2) * math.pi)
                return seam.lerp(gold, (.25 + .75 * smooth(.10, .6, e)) * (.45 + .55 * smooth(0, .7, q))) * (1 + .35 * n3(math.cos(th) * 5, math.sin(th) * 5, i * 2 + q))
            b.loft([dict(c=c0.lerp(c1, q), rx=r * m, ry=r * m * 1.05, R=R, w=w, col=lambda th, q=q, i=i: scale(th, q) if q < .99 else seam * .6, rad=lambda th, i=i, q=q: 1 + .045 * q * abs(math.cos(th * 5.5 + (i % 2) * math.pi / 2)))
                    for q, m in ((0, .30 if i == 0 else .82), (.22, .78 if i == 0 else .90), (.55, .99), (.88, 1.07), (.97, 1.05), (1, .84))], metal, 22, (False, False), jitter=.2)
        strips(9, lambda i, k=k: (.250 * k + .010 * i * k, .055 + .012 * math.sin(i * 2), 1.16 - .024 * i), .014, .26, [hexc('#6b4320'), hexc('#8a5a28'), hexc('#3a2412')], lambda t, s=s: {'forearm_' + s: 1 - .7 * t, 'sleeve_' + s: .7 * t}, .03, .06, nv=6)
    # Lamellar chest and a domed shell of plates over the back.
    for i in range(8):
        t = i / 7; z = 1.10 + .345 * t
        rx = lerp(.172, .214, smooth(0, .75, t)) - .030 * smooth(.8, 1, t); ry = lerp(.132, .156, smooth(0, .7, t)) - .02 * smooth(.8, 1, t)
        b.loft([dict(c=(0, .006, z + dz), rx=rx + e, ry=ry + e, w={'spine': 1 - smooth(.35, .65, t), 'chest': smooth(.35, .65, t)}, col=lambda th, i=i, e=e: seam.lerp(gold * (1.0 if i % 2 else .72), smooth(-.006, .012, e)) * (1 - .35 * (math.sin(th) < -.2)), rad=lambda th, i=i: 1 + .020 * abs(math.sin(12 * th + (i % 2) * math.pi / 2))) for dz, e in ((-.024, -.006), (-.020, .013), (.018, .004), (.030, -.006))], metal, 36, (False, False), jitter=.3)
    for i in range(5):
        z = 1.47 - .075 * i; r = .150 + .030 * math.sin(i * .8)
        b.loft([dict(c=(0, .055 + .012 * math.sin(i * .9), z + dz), rx=r + e, ry=.120 + e, w={'chest': 1 - .2 * i, 'spine': .2 * i}, col=seam.lerp(gold, m) * (1.05 - .06 * i)) for dz, e, m in ((.020, -.030, .2), (.010, .004, 1), (-.045, .020, .75), (-.075, .010, .1))], metal, 26, (False, False), arc=(math.radians(22), math.radians(158)), jitter=.35)
    # Blood-red hood wound round the head and neck, with a long tail.
    b.blob((0, .012, 1.768), (.112, .134, .128), lambda d, k: red * (.40 + .85 * smooth(.88, 1.10, k)), H, cloth, 34, 18, lambda d: 1 - .26 * smooth(-.25, -.65, d.y) * smooth(.40, .10, d.z) - .20 * smooth(-.4, -.9, d.z) + .07 * n3(d.x * 3, d.y * 3, d.z * 4) + .10 * (crease((d.x * .16, d.y * .16, d.z * .2), 3) - .4))
    for i in range(4):
        z = 1.630 - .032 * i
        b.loft([dict(c=(0, .006, z + dz), rx=.082 + .021 * i + e, ry=.088 + .018 * i + e, w={'neck': 1 - .3 * i, 'chest': .3 * i}, col=red * (1.0 if i % 2 else .68), rad=lambda th, i=i: 1 + .04 * math.sin(th * 3 + i * 2)) for dz, e in ((.022, -.010), (.010, .008), (-.014, .010), (-.024, -.004))], cloth, 24, (False, False), jitter=.35)
    strips(4, lambda i: (.030 * (i - 1.5), .125, 1.77), .075, .70, [red * .95, red * .6, red * 1.15], lambda t: chain('hair', t, 'head', 3), .09, .14, nv=14)
    # Slab blade carried upright behind the left shoulder.
    M3 = Matrix.Rotation(math.radians(13), 3, 'Y') @ Matrix.Rotation(math.radians(-6), 3, 'X')
    for z, sz, wd, tp, c in ((.30, .62, .105, .80, '#1c1a1b'), (-.24, .46, .060, 1, '#2a1d16'), (-.02, .05, .150, 1, '#6d5a2c')):
        b.box(Vector((.115, .225, 1.62)) + M3 @ Vector((0, 0, z)), (wd, .030, sz), hexc(c), {'chest': 1}, metal, M3, tp, jitter=.4)
    # Ash-grey sash knotted at the hip.
    strips(4, lambda i: (-.180 + .010 * i, -.060 + .055 * i, 1.075), .095, .60, [hexc('#84827c'), hexc('#5c5a56')], lambda t: chain('skirt_r', t, 'hips', 3), .02, 0, nv=14, flare=.275)
    b.loft([dict(c=(0, 0, z), rx=.182 + e, ry=.142 + e, w={'hips': .6, 'spine': .4}, col=hexc('#6f6d67') * (1 if e > .01 else .5), rad=lambda th: 1 + .03 * math.sin(th * 4)) for z, e in ((1.030, 0), (1.045, .016), (1.095, .018), (1.115, 0))], cloth, 26, (False, False), jitter=.35)


# ---------------------------------------------------------------- Cheng Ying
def boss():
    lo, hi, blood = hexc('#46403d'), hexc('#a89e96'), hexc('#8a1712')

    def stain(x, y, z, h):
        k = smooth(-.10, .30, n3(x * 5 + 2, y * 5, z * 3.5) + .35 * smooth(1.15, 1.45, z))
        return lo.lerp(hi, .15 + .85 * h).lerp(blood * (.30 + 1.0 * h), .88 * k)
    # Loose upper robe, bloused over the belt.
    bodice(fine([(1.018, .150, .112), (1.010, .180, .136), (1.045, .190, .148), (1.12, .180, .138), (1.24, .188, .138), (1.36, .204, .144), (1.43, .204, .138), (1.485, .160, .110), (1.525, .092, .084)], 30), lo, hi, .15, 21, lambda th, z, h: stain(math.cos(th) * .2, math.sin(th) * .14, z, h))
    lapel(1, 1.10, .050, lambda u, v, r: hexc('#1b1716') * (1 + r), .016); lapel(-1, 1.08, .050, lambda u, v, r: hexc('#4a433d') * (.7 + r), .008)
    for s, k in (('L', 1), ('R', -1)):  # loose to the elbow, bound below it
        ua, fa = 'upperarm_' + s, 'forearm_' + s
        limb([(.100 * k, .004, 1.494, .052), (.162 * k, .002, 1.470, .071), (.202 * k, .002, 1.400, .074), (.234 * k, .006, 1.310, .068), (.262 * k, .012, 1.215, .078), (.280 * k, .012, 1.145, .076), (.291 * k, -.002, 1.100, .048)],
             [{'chest': 1}, {'chest': .6, 'shoulder_' + s: .4}, {'shoulder_' + s: .35, ua: .65}, {ua: 1}, {ua: .75, fa: .25}, {ua: .3, fa: .7}, {fa: 1}], lo, hi, .30, 34, 26, 31 + k, lambda t, h, k=k: stain(.25 * k, t * .3, 1.45 - .3 * t, h))
        for i in range(8):
            c = Vector((.284 * k, -.004, 1.135)).lerp(Vector((.326 * k, -.018, .955)), i / 8)
            b.loft([dict(c=c + Vector((.006 * k * q, -.002, -.025 * q)), rx=.052 - .012 * i / 8 + e, ry=.054 - .012 * i / 8 + e, w={fa: 1}, col=hexc('#2b2825') * (1.5 if i % 2 else .9)) for q, e in ((0, 0), (.15, .005), (.85, .005), (1, 0))], cloth, 14, (False, False), jitter=.3)
    # Wide belt, knot, and tails that stream off the right hip.
    b.loft([dict(c=(0, .002, z), rx=.176 + e, ry=.134 + e, w={'hips': .7, 'spine': .3}, col=hexc('#1e1b19') * (1.6 if e > .012 else .8)) for z, e in ((.965, 0), (.975, .014), (1.000, .010), (1.025, .015), (1.040, 0))], cloth, 30, (False, False), jitter=.35)
    b.blob((-.165, .070, 1.005), (.036, .032, .034), hexc('#2f2a26'), {'hips': 1}, cloth, 12, 8, lambda d: 1 + .15 * math.sin(d.z * 9))
    strips(7, lambda i: (-.165 + .010 * i, .070 + .014 * i, 1.00), .026, .62, [hexc('#2b2724'), hexc('#6e6962'), hexc('#191715')], lambda t: {**{q: w * .6 for q, w in chain('skirt_r', t, 'hips', 3).items()}, **{q: w * .4 for q, w in chain('skirt_k', t, None, 3).items()}}, .06, .05, nv=14, flare=.26)
    # Pale outer half-skirt torn into tongues, longest at the left.
    strips(9, lambda i: (.182 * math.cos(math.radians(-35 + 24 * i)), .152 * math.sin(math.radians(-35 + 24 * i)), 1.02), .150, .74, [hexc('#5d5953'), hexc('#77726a'), hexc('#35322e')], lambda t: {**{q: w * .55 for q, w in chain('skirt_l', t, 'hips', 3).items()}, **{q: w * .45 for q, w in chain('skirt_k', t, None, 3).items()}}, .04, 0, nv=16, flare=.245)
    b.tube([(-.10, -.146, 1.43), (-.05, -.164, 1.385), (-.01, -.168, 1.33), (.05, -.162, 1.27), (.08, -.150, 1.21)], [.002, .005, .006, .004, .001], GLOW, [{'chest': 1}] * 3 + [{'chest': .5, 'spine': .5}, {'spine': 1}], glow, 5)
    # Short, wind-torn hair with a rough knot.
    scalp(1.2, 1.03); bun(1.905, .044, 11)
    b.loft([dict(c=(0, .030, z), rx=r, ry=r, w=H, col=hexc('#5c574f')) for z, r in ((1.850, .026), (1.854, .038), (1.874, .036), (1.878, .024))], cloth, 14, (False, False))
    locks(15, .054, .078, .082, .128, 1.815, .34, .017, tone=(1.1, 2.4), curl=.03)
    fringe(9, .13)


# ---------------------------------------------------------------- the old man in white
def elder():
    """[ref 205 to 208.6 s] Undyed cloth to the ground, white hair, a bundle on his back with arrows in it."""
    lo, hi, grey = hexc('#6f7078'), hexc('#cfd0d4'), hexc('#565862')

    def plain(u, v, x, f):
        c = lo.lerp(hi, .22 + .78 * f) * (1 + .16 * n3(u * 30, v * 24, 5))
        return c.lerp(grey, .55 * smooth(.80, 1, v + .08 * n3(u * 14, v * 4, 2)))
    wrap(1.530, .86, 118, 74, (.100, .252, .275), (.088, .152, .225), 8, .045, plain, 41, 54, 26, .10, 5)
    bodice(fine([(1.018, .150, .112), (1.045, .172, .132), (1.12, .166, .126), (1.24, .176, .130), (1.36, .196, .138), (1.43, .198, .132), (1.485, .156, .108), (1.525, .092, .084)], 26), lo, hi, .10, 43)
    lapel(1, 1.06, .058, lambda u, v, r: grey * (.9 + .5 * r), .014); lapel(-1, 1.04, .052, lambda u, v, r: hexc('#d6d7da') * (.7 + .4 * r), .007)
    sleeves(lo, hi, 1.06, .20, 1.10, 47)
    for s, k in (('L', 1), ('R', -1)):  # sleeves that hang to the knee
        fa, sl, rings = 'forearm_' + s, 'sleeve_' + s, []
        for i in range(15):
            t = i / 14; c = Vector((.262 * k, 0, 1.20)).lerp(Vector((.325 * k, -.008, .955)), t); r = .062 + .072 * t * t
            fold = lambda th, t=t: drape(th / TAU, t, 51 + k, 7); hang = lambda th: max(0, math.sin(th))
            rings.append(dict(c=c, rx=r, ry=r * 1.15, col=lambda th, t=t, fold=fold: lo.lerp(hi, .2 + .8 * fold(th)).lerp(grey, .7 * smooth(.90, .97, t)), w=lambda th, t=t, hang=hang: {fa: 1 - .8 * t * hang(th), sl: .8 * t * hang(th)},
                              rad=lambda th, t=t, fold=fold: 1 + .20 * t * (fold(th) - .5), off=lambda th, t=t, hang=hang: Vector((0, .17 * t * t * hang(th), -.27 * t * t * hang(th)))))
        b.loft(rings, cloth, 34, (False, False))
    b.loft([dict(c=(0, .002, z), rx=.174 + e, ry=.134 + e, w={'hips': .6, 'spine': .4}, col=C['belt'] * (1.3 if e > .01 else .7)) for z, e in ((1.020, 0), (1.030, .013), (1.085, .013), (1.095, 0))], cloth, 28, (False, False), jitter=.3)
    strips(2, lambda i: (.030 - .05 * i, -.150, 1.05), .050, .74, [C['belt'] * 1.5, C['belt'] * 1.1], lambda t: chain('skirt_f', t, 'hips', 3), .02, 0, nv=14, flare=.14)
    # The bundle: slate cloth drawn tight over something square, roped across the chest.
    B3 = Matrix.Rotation(math.radians(-14), 3, 'Y'); bc = Vector((.02, .262, 1.300)); slate = hexc('#6a6f80')
    b.blob(bc, (.205, .135, .235), lambda d, k: slate * (.55 + .65 * smooth(.92, 1.07, k)), {'chest': 1}, cloth, 32, 20, lambda d: (abs(d.x) ** 3 + abs(d.y) ** 3 + abs(d.z) ** 3) ** (-1 / 3) * (1 + .20 * (crease((d.x * .2, d.y * .2, d.z * .25), 9) - .4)))
    for z in (-.075, .085): b.tube([bc + B3 @ Vector((.212 * math.cos(a) , .146 * math.sin(a), z)) for a in [TAU * i / 18 for i in range(19)]], .0085, hexc('#2f2a2c'), {'chest': 1}, cloth, 5)
    for k in (-1, 1): ribbon([(.16 * k, .16, 1.44), (.165 * k, .05, 1.535), (.150 * k, -.08, 1.500), (.075 * k, -.160, 1.36), (.115 * k, -.135, 1.20), (.17 * k, .06, 1.14)], .030, lambda u, v, r: hexc('#3a3436') * (.8 + r), lambda u: {'chest': 1}, .002, 24, 2, cloth, lambda p: (p.x, p.y * 1.4, .2))
    for i in range(6):  # arrows, fletched white
        q = bc + Vector((-.13 + .035 * i, -.01 + .03 * math.sin(i * 2.1), .10)); d = (Vector((-.34 + .05 * math.sin(i * 1.7), .10 + .05 * math.cos(i * 2.3), 1))).normalized(); e = q + d * (.40 + .05 * math.sin(i * 3))
        b.tube([q, e], .0052, hexc('#2a2322'), {'chest': 1}, cloth, 5)
        for a in range(3):
            n = d.cross(Vector((math.cos(a * 2.1 + i), math.sin(a * 2.1 + i), 0))).normalized(); m = b.mat(cloth)
            b.sheet(lambda u, v, e=e, d=d, n=n: (e - d * (.02 + .12 * v) + n * u * .030 * math.sin(math.pi * min(1, v * .8 + .2)), hexc('#dcdce2') * (.8 + .4 * u), {'chest': 1}), 1, 3, cloth)
    # White hair, loose down the back, and a beard to the belt.
    scalp(.86, 1.02); bun(1.900, .034)
    b.tube([(-.075, .040, 1.895), (.080, .030, 1.905)], [.0045, .007], hexc('#33292a'), H, cloth, 6)
    locks(15, .066, .120, .090, .235, 1.815, .60, .019, tone=(.72, 1.12), curl=.035); locks(8, .080, .110, .030, .130, 1.790, .44, .013, tone=(.8, 1.15), curl=.030)
    fringe(7, .10)
    for i in range(13):
        u = (i / 12 - .5) * 2; L = (.42 - .20 * abs(u)) * random.uniform(.85, 1.1); s = random.uniform(-.012, .012); z0 = 1.632 + .040 * abs(u) ** 1.5
        pts = [(u * .046, -.088 + .030 * abs(u), z0), (u * .050, -.122 + .022 * abs(u), z0 - .05), (u * .050 + s, -.150 + .014 * abs(u), z0 - .05 - .35 * L), (u * .036 + s * 2, -.176, z0 - .05 - .70 * L), (u * .014 + s * 3, -.180, z0 - .05 - L)]
        b.tube(pts, [.010, .015, .013, .009, .001], C['hair'] * random.uniform(.78, 1.12), [{'head': 1}, {'head': .8, 'neck': .2}, {'neck': .5, 'chest': .5}, {'chest': 1}, {'chest': 1}], cloth, 5, flat=.5)
    for k in (-1, 1): b.tube([(.010 * k, -.106, 1.664), (.036 * k, -.108, 1.654), (.060 * k, -.098, 1.612), (.066 * k, -.106, 1.545)], [.006, .009, .007, .001], C['hair'] * 1.05, H, cloth, 5, flat=.5)
