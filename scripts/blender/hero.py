"""Lu Chen. The inner layer (body, face, close hair, robe, trousers, boots) is a painted mesh kept in hero/inner.npz, see intake.py; everything that swings or sticks out is built here on the bones of rig.py:
the long open coat, the rust skirt, wide sleeves, silver fur, the guard with its horn and needle, the braid, the long hair, the rings on the sword arm.
All of it wears one picture, hero/atlas.webp. Vertex colours only hold the shadow of near things. The mesh is written in the arms-out space of the painted body: bind.py says why."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from htlib import *
import rig as R
import hero_moves as moves
from bind import D, ATLAS, J, REST

reset(3)
arm = R.make_rig('rig')
DM = D(); ID = Matrix(); IN = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hero', 'inner.npz'))
MATS = dict(cloth=material('cloth', .92, 0, double=True), skin=material('skin', .6), metal=material('metal', .46, .45), glow=material('glow', .5, 0, emissive=hexc('#7a4dff'), strength=5))
P, UV, W, F, FM, BIND, SHEET, DIM, HULL = [], [], [], [], [], [], [], {}, {}       # position, picture, bones; faces and their material; None, or the position in arms-out space where that is what is known; which piece; extra shadow and borrowed normals, vertex by vertex


def uv(cell, u, v):
    """Place in the picture; v runs down."""
    x, y, w, h = ATLAS[cell]; return x + w * (.004 + .992 * min(1, max(0, u))), y + h * (.996 - .992 * min(1, max(0, v)))


def lean(w, n=4):
    top = sorted(((k, b) for b, k in w.items() if k > .004), reverse=True)[:n]; t = sum(k for k, _ in top) or 1; return {b: k / t for k, b in top}


piece = 0
def grid(fn, nu, nv, mat, ring=False, out=None):
    """fn(u, v) -> point, place in the picture, bones. `ring` closes it round u without welding, so the picture may start again there. The side that faces away from the middle of the ring, or from `out`(point), is the outside."""
    global piece
    piece += 1; base = len(P)
    for j in range(nv + 1):
        for i in range(nu + 1):
            p, t, w = fn(i / nu, j / nv); P.append(Vector(p)); UV.append(t); W.append(lean(w)); BIND.append(None); SHEET.append(piece)
    at = lambda i, j: base + j * (nu + 1) + i; first = len(F); score = 0
    for j in range(nv):
        for i in range(nu): F.append((at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1))); FM.append(mat)
        hub = sum((P[at(i, j)] + P[at(i, j + 1)] for i in range(nu)), Vector()) / (2 * nu) if ring else None
        for f in F[-nu:]: m = sum((P[i] for i in f), Vector()) / 4; score += (P[f[2]] - P[f[0]]).cross(P[f[3]] - P[f[1]]).dot(m - hub if ring else out(m) if out else Vector((m.x, m.y, 0)))
    if score < 0: F[first:] = [f[::-1] for f in F[first:]]
    return base


def curve(pts):
    pts = [Vector(p) for p in pts]; n = len(pts) - 1
    def at(t):
        s = max(0, min(n - 1e-6, t * n)); i = int(s); f = s - i; p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n)]
        return .5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
    return at


def rope(pts, r, cell, ws, mat, sides=6, steps=10, flat=1., up=(0, 0, 1), tile=(1, 1), at_v=(0, 1)):
    """Tube along a curve. r(t) or a number; `up` is the side that `flat` thins."""
    c = curve(pts); rad = r if callable(r) else (lambda t: r); up = Vector(up)
    def fn(u, v):
        T = (c(min(1, v + .02)) - c(max(0, v - .02))).normalized(); X = T.cross(up).normalized(); Y = X.cross(T); a = u * TAU
        return c(v) + (X * math.cos(a) + Y * math.sin(a) * flat) * rad(v), uv(cell, (u * tile[0]) % 1.0001, lerp(*at_v, v)), ws(v) if callable(ws) else ws
    return grid(fn, sides, steps, mat, True)


n1 = lambda x, s=0.: noise.noise(Vector((x, s, s * .37 + 1.7)))
# ---------------------------------------------------------------- inner layer
bones, parts = [str(x) for x in IN['bones']], [str(x) for x in IN['parts']]
for p, t, w in zip(IN['p'], IN['uv'], IN['w']):
    q = Vector([float(x) for x in p]); w = lean({bones[i]: float(w[i]) for i in np.nonzero(w)[0]}); BIND.append(q); P.append(sum(((DM.get(b, ID) @ q) * k for b, k in w.items()), Vector())); UV.append((float(t[0]), float(t[1]))); W.append(w); SHEET.append(0)
for f, m in zip(IN['f'], IN['m']): F.append(tuple(int(i) for i in f)); FM.append(str(IN['mats'][m]))
INNER = len(P)
env = IN['env']; env = np.maximum.reduce([np.roll(env, k, 1) for k in (-1, 0, 1)]); env = np.maximum.reduce([np.roll(env, k, 0) for k in (-1, 0, 1)])
def trunk(a, z):
    """How far the robe reaches at bearing a and height z."""
    s = max(0, min(env.shape[0] - 1.001, (z - .90) / .02)); q = (a / TAU * env.shape[1] - .5) % env.shape[1]; i, j = int(s), int(q); f, g = s - i, q - j; k = (j + 1) % env.shape[1]
    return lerp(lerp(env[i, j], env[i, k], g), lerp(env[i + 1, j], env[i + 1, k], g), f)


# ---------------------------------------------------------------- coat and skirt
def table(rows):
    """Smooth lookup by height: rows of (z, a, b) from the top down."""
    def at(z):
        for (z0, *a), (z1, *b) in zip(rows, rows[1:]):
            if z >= z1: t = max(0, min(1, (z0 - z) / (z0 - z1))); return [lerp(p, q, t) for p, q in zip(a, b)]
        return rows[-1][1:]
    return at


def hem(n, lo, hi, seed, gap=(3, 7)):
    """Torn edge for n columns: long points between ragged bites. Heights of the edge, column by column."""
    r = random.Random(seed); keys, i = [], 0
    while i <= n: keys.append((i, r.uniform(*(lo if len(keys) % 2 else hi)))); i += r.randint(*gap) if len(keys) % 2 else r.randint(2, max(2, gap[0]))
    keys.append((n + 9, r.uniform(*hi))); out = []
    for c in range(n + 1):
        k = next(k for k in range(len(keys) - 1) if keys[k][0] <= c <= keys[k + 1][0]); (a, p), (b, q) = keys[k], keys[k + 1]; out.append(lerp(p, q, (c - a) / (b - a)))
    return out


def along(name, mids, z):
    """Bones of a chain by height, each strongest at the middle of its length."""
    if z >= mids[0]: return {f'{name}_1': 1}
    for i, (a, b) in enumerate(zip(mids, mids[1:])):
        if z >= b: t = (a - z) / (a - b); return {f'{name}_{i + 1}': 1 - t, f'{name}_{i + 2}': t}
    return {f'{name}_{len(mids)}': 1}


def mix(*pairs):
    w = {}
    for k, d in pairs:
        if k > 0:
            for b, x in d.items(): w[b] = w.get(b, 0) + k * x
    return w


CAPE, SKIRT = (1.32, 1.03, .73, .43), (.88, .595, .30)
away = lambda a, b: abs((a - b + math.pi) % TAU - math.pi)
def trunk_w(z): return {'hips': 1 - smooth(1.02, 1.14, z), 'spine': smooth(1.02, 1.14, z) * (1 - smooth(1.20, 1.34, z)), 'chest': smooth(1.20, 1.34, z)}
def skirt_w(a, z):
    """The panel in front answers for both thighs, so it reaches well round to the sides."""
    k = {n: 1 - smooth(math.radians(lo), math.radians(hi), away(a, math.radians(d))) for n, d, lo, hi in (('f', -90, 42, 84), ('k', 90, 34, 74), ('l', 0, 6, 48), ('r', 180, 6, 48))}; t = sum(k.values()); hold = smooth(.86, 1.02, z)
    return mix((hold, {'hips': 1}), *(((1 - hold) * k[n] / t, along('skirt_' + n, SKIRT, z)) for n in k))
def coat_w(a, z):
    s = away(a, math.pi / 2); k = 1 - smooth(math.radians(62), math.radians(118), s); x = (math.pi / 2 - a + math.pi) % TAU - math.pi; x = max(-1, min(1, x / math.radians(75))); hold = smooth(1.24, 1.42, z)
    return mix((hold, {'chest': 1}), ((1 - hold) * k, mix((max(0, x), along('cape_a', CAPE, z)), (1 - abs(x), along('cape_b', CAPE, z)), (max(0, -x), along('cape_c', CAPE, z)))), ((1 - hold) * (1 - k), trunk_w(z) if z > 1.02 else skirt_w(a, z)))


COAT = table([(1.545, .082, .078), (1.515, .150, .108), (1.475, .200, .140), (1.40, .218, .158), (1.28, .212, .166), (1.12, .206, .168), (1.0, .226, .190), (.80, .280, .245), (.50, .365, .325), (.20, .435, .390)])
FOLDS = 9
def coat_at(a, z):
    """The outside of the coat at a bearing and height."""
    rx, ry = COAT(z); x = (math.pi / 2 - a + math.pi) % TAU - math.pi; f = math.cos(x * FOLDS + 1.1 * n1(x * 1.3, 4) * smooth(.15, .5, abs(x))) + .35 * n1(x * 6, z * 1.4)
    r = 1 / math.hypot(math.cos(a) / rx, math.sin(a) / ry); r = max(r, trunk(a, z) + .016 if z > .92 else 0); return r + .046 * smooth(1.30, .55, z) * f * (.6 + .4 * abs(math.sin(x * 2.2 + 1))), f
NU, NV = 108, 24; edge = hem(NU, (.17, .29), (.38, .70), 5, (3, 8)); HALF = table([(1.545, 116), (1.46, 126), (1.36, 138), (1.20, 143), (1.05, 138), (.50, 132), (.20, 126)])
def coat(u, v):
    zf = .66; e = edge[round(u * NU)]; k = v / .62; z = lerp(1.545, zf, k ** .92) if k <= 1 else lerp(zf, e, (v - .62) / .38); a = math.pi / 2 - math.radians((u * 2 - 1) * HALF(z)[0]); r, f = coat_at(a, z); DIM[len(P)] = lerp(1, .58 + .42 * smooth(-1, .5, f), smooth(1.35, .95, z)) * (1 - .45 * smooth(.90, 1, v))
    return (r * math.cos(a), .010 + r * math.sin(a), z), uv('coat', u, (1.545 - z) / 1.36), coat_w(a, z)
grid(coat, NU, NV, 'cloth')

SK = table([(1.075, .150, .122), (.98, .180, .150), (.80, .222, .200), (.52, .285, .270), (.15, .345, .335)])
NS = 72; torn = hem(NS, (.15, .27), (.34, .50), 12, (3, 6)); torn[-1] = torn[0]
def skirt(u, v):
    e = torn[round(u * NS)]; z = lerp(1.075, .55, v / .55) if v < .55 else lerp(.55, e, (v - .55) / .45); a = u * TAU - math.pi / 2 + math.pi; rx, ry = SK(z); r = 1 / math.hypot(math.cos(a) / rx, math.sin(a) / ry); r = max(r, trunk(a, z) + .008 if z > .94 else 0)
    f = math.cos(a * 14) + .6 * n1(a * 3, z); r += .024 * smooth(1.05, .5, z) * f; DIM[len(P)] = lerp(1, .62 + .38 * smooth(-1, .5, f), smooth(1.05, .8, z)) * (1 - .4 * smooth(.90, 1, v)); q = (u * 2) % 1; q = q if u < .5 else 1 - q if u < 1 else 0
    return (r * math.cos(a), .004 + r * math.sin(a), z), uv('skirt', q, (1.075 - z) / .93), skirt_w(a, z)
grid(skirt, NS, 14, 'cloth', True)
over = hem(18, (.50, .58), (.62, .80), 31, (3, 5))                              # a shorter torn flap over the front
def flap(u, v):
    z = lerp(1.07, over[round(u * 18)], v); a = -math.pi / 2 + math.radians(lerp(-34, 46, u)); rx, ry = SK(z); r = max(1 / math.hypot(math.cos(a) / rx, math.sin(a) / ry), trunk(a, z) + .008 if z > .94 else 0) + .020 + .030 * v + .012 * v * math.cos(a * 11)
    return (r * math.cos(a), .004 + r * math.sin(a), z), uv('skirt', .1 + .55 * u, .05 + .8 * v), skirt_w(a, z)
grid(flap, 18, 7, 'cloth')

# ---------------------------------------------------------------- sleeves
for s, k in (('L', 1), ('R', -1)):
    ua, fa, sl, sh = 'upperarm_' + s, 'forearm_' + s, 'sleeve_' + s, 'shoulder_' + s
    line = curve([(.120 * k, .004, 1.478), (.180 * k, .002, 1.452), (.214 * k, .002, 1.375), (.238 * k, .002, 1.285), (.264 * k, .002, 1.200), (.288 * k, -.004, 1.115 if k > 0 else 1.140), (.306 * k, -.010, 1.045) if k > 0 else (.294 * k, -.006, 1.100)])
    fat = curve([(.066, 0, 0), (.080, 0, 0), (.079, 0, 0), (.080, 0, 0), (.090, 0, 0), (.098, 0, 0), (.104, 0, 0)])
    def tube(u, t, out=0., k=k):
        a = u * TAU - math.pi / 2; c = line(min(1, t)); T = (line(min(1, t + .03)) - line(max(0, t - .03))).normalized(); Y = Vector((0, 1, 0)); Y = (Y - T * Y.dot(T)).normalized(); X = Y.cross(T); d = max(0, (t - .52) / .48); back = max(0, math.sin(a)) ** 1.4
        r = fat(min(1, t)).x * (1 + .07 * (t + .15) * math.cos(a * 6 + 3 * t + k)) + out; p = c + X * r * math.cos(a) * (1 - .18 * back * d) + Y * r * math.sin(a); return p + Vector((.02 * k * back * d, .085 * back * d ** 1.3, -.285 * back * d ** 1.6 - .02 * d)), back * d
    def bones_at(t, hang):
        e = smooth(.52, .74, t); w = mix((1 - smooth(.0, .22, t), {'chest': .7, sh: .3}), (smooth(.0, .22, t) * (1 - e), mix((1 - smooth(.18, .40, t), {sh: .45, ua: .55}), (smooth(.18, .40, t), {ua: 1}))), (e, {fa: 1 - .85 * hang, sl: .85 * hang})); return w
    def outer(u, v): p, h = tube(u, v * .955); return p, uv('coat', .08 + .84 * abs(u * 2 - 1), .02 + .52 * v), bones_at(v * .955, h)
    grid(outer, 24, 16, 'cloth', True)
    def band(u, v): t = (.925, .94, 1.0, 1.0)[round(v * 3)]; p, h = tube(u, t, (.002, .007, .008, -.006)[round(v * 3)]); return p, uv('indigo', abs(u * 2 - 1), .3 * v), bones_at(t, h)
    grid(band, 24, 3, 'cloth', True)
    for i in range(4):                                                          # threads under the cuff
        p, h = tube(.34 + .10 * i, 1.0); q = p + Vector((.012 * k, .012, -.06)); L = .07 + .035 * ((i * 7) % 3)
        rope([p + Vector((0, 0, .01)), q, q + Vector((.010 * (i - 1.5), .006, -L * .6)), q + Vector((.004, .012, -L))], lambda t: .0042 * (1 + .7 * (t > .8)), 'indigo', {sl: 1}, 'cloth', 3, 4)


# ---------------------------------------------------------------- silver fur: from the chest over the shoulders to a deep V on the back
def fur_w(p):
    x = abs(p.x); s = 'L' if p.x > 0 else 'R'; k = .35 * smooth(.13, .24, x) * smooth(1.36, 1.46, p.z); low = smooth(1.30, 1.14, p.z) * smooth(0, .08, p.y)
    return mix((k, {'shoulder_' + s: 1}), ((1 - k) * (1 - .75 * low), {'chest': 1}), ((1 - k) * .75 * low, {'cape_b_1': 1}))
for k in (-1, 1):
    path = curve([(.088 * k, -.178, 1.160), (.112 * k, -.180, 1.265), (.134 * k, -.164, 1.38), (.146 * k, -.105, 1.482), (.146 * k, -.010, 1.538), (.118 * k, .080, 1.520), (.084 * k, .148, 1.435), (.052 * k, .188, 1.290), (.012 * k, .207, 1.125)])
    wide = lambda t: .050 + .052 * math.sin(math.pi * min(1, .10 + .86 * t)) ** .8
    def frame(t, k=k):
        c = path(t); T = (path(min(1, t + .03)) - path(max(0, t - .03))).normalized(); N = Vector((c.x * .55, c.y * 1.1, .10 + .95 * smooth(1.40, 1.54, c.z))).normalized(); O = T.cross(N).normalized() * (1 if k > 0 else -1); O = O if O.x * k + .3 * O.z > 0 else -O; return c, T, (N - T * N.dot(T)).normalized(), O
    def pelt(u, v):
        c, T, N, O = frame(u); w = wide(u); q = v * 2 - 1; p = c + O * (q * w) + N * (.038 * (1 - q * q) ** .6 - .010 + .006 * n1(u * 40, v * 9)); return p, uv('fur', (u * 2.2) % 1 if u < 1 else .2, .05 + .55 * v), fur_w(p)
    grid(pelt, 34, 6, 'cloth', out=lambda p: p - Vector((0, 0, 1.36)))
    rnd = random.Random(40 + k)
    for row, (off, size, lift) in enumerate(((.98, .092, .004), (.62, .080, .022), (.20, .070, .034), (-.35, .056, .036), (-.85, .046, .018))):
        n = (24, 22, 20, 18, 16)[row]
        for i in range(n):
            t = min(1, max(0, (i + .5 + rnd.uniform(-.3, .3)) / n)); c, T, N, O = frame(t); down = Vector((0, 0, -1)); down = down - N * down.dot(N); side = 1 if row < 3 else .55
            way = (O * (.85 * side) + down * (1.0 if c.z < 1.50 else .35) + T * rnd.uniform(-.25, .25)).normalized(); L = size * rnd.uniform(.75, 1.25); wd = L * rnd.uniform(.40, .54); X = way.cross(N).normalized(); at = c + O * (off * wide(t)) + N * lift; cu, cv = rnd.choice(((.100, .56), (.30, .56), (.50, .56), (.70, .56), (.90, .56)))
            def tuft(u, v, at=at, way=way, X=X, N=N, L=L, wd=wd, cu=cu, cv=cv):
                v = (0, .34, .74, 1)[round(v * 3)]; q = u * 2 - 1; w = wd * (.50 + 2.2 * v * (1 - .55 * v) if v < .5 else 1.9 * (1 - v) ** .72 if v < 1 else 0); p = at + way * (L * v) + X * (q * w * .5) + N * (.012 * math.sin(v * 2.4) + (.016 * (1 - v)) * (1 - abs(q)) + .010 * v * v); return p, uv('fur', cu + q * .085 * min(1, w / wd), cv + .19 * v), fur_w(p)
            grid(tuft, 2, 3, 'cloth', out=lambda p, N=N: N)

# ---------------------------------------------------------------- the guard on the sword shoulder
axis = (Vector(REST['forearm']) - Vector(REST['upperarm'])); axis.x *= -1; axis.normalize(); fore = Vector((0, -1, 0)); outw = axis.cross(fore).normalized(); outw = outw if outw.x < 0 else -outw; top = Vector((-REST['upperarm'][0], 0, REST['upperarm'][2]))
for q in range(3):
    w = {'shoulder_R': .62 - .07 * q, 'upperarm_R': .38 + .07 * q}; r0, r1 = (.088, .100, .098)[q], (.122, .120, .114)[q]; d0, d1 = (-.045, .040, .100)[q], (.062, .118, .172)[q]
    def plate(u, v, r0=r0, r1=r1, d0=d0, d1=d1, q=q, w=w):
        a = math.radians(lerp(-98, 98, u)); j = min(v / .9, 1); lip = v > .95; mid = math.cos(a); r = lerp(r0, r1, j ** .7) - (.008 if lip else 0); drop = lerp(d0, d1, j) + .022 * j * mid - (.004 if lip else 0); dome = (1 - j) ** 2 * (.030 if q == 0 else 0)
        return top + axis * drop + (outw * math.cos(a) * (r - dome) + fore * math.sin(-a) * (r * 1.04 - dome)), uv('silver', (u + .27 * q) % 1.0001, j), w
    grid(plate, 16, 5, 'metal', out=lambda p: (p - top) - axis * (p - top).dot(axis))
gw = {'shoulder_R': .7, 'chest': .3}
rope([(-.120, .012, 1.500), (-.190, .030, 1.572), (-.285, .040, 1.606), (-.375, .040, 1.572), (-.436, .032, 1.488), (-.458, .018, 1.375)], lambda t: .043 * (1 - t ** 2.2) ** .8 + .001, 'bone', gw, 'skin', 8, 12, .62, (0, 1, 0))
rope([(-.118, .030, 1.505), (-.200, .052, 1.622), (-.282, .074, 1.735)], lambda t: .0175 * (1 - t) + .001, 'bone', gw, 'skin', 6, 4)
rope([(.105, .150, 1.500), (.140, .178, 1.455), (.142, .200, 1.380), (.122, .206, 1.315)], lambda t: .0075, 'red', {'chest': 1}, 'cloth', 5, 7)     # red cord in the fur

# ---------------------------------------------------------------- braid down the spine, gold band, tassel
spine = lambda z, up=.016: Vector((0, .010 + coat_at(math.pi / 2, z)[0] + up, z))
def braid(z0, z1, v0, v1):
    def fn(u, v):
        z = lerp(z0, z1, v); a = u * TAU; g = 1 + .16 * abs(math.sin(lerp(v0, v1, v) * math.pi * 7.5)); return spine(z) + Vector((math.sin(a) * .032 * g, math.cos(a) * .017 * g, 0)), uv('braid', .5 + .49 * math.sin(a), lerp(v0, v1, v)), along('cape_b', CAPE, z)
    grid(fn, 10, 12, 'cloth', True)
braid(1.135, .835, 0, .96); braid(.838, .540, .02, .97)
for z, h, r in ((.532, .026, 1.1),):
    def ring(u, v): a = u * TAU; g = (.9, 1.12, 1.12, .9)[round(v * 3)] * r; return spine(z + h * (.5 - v)) + Vector((math.sin(a) * .032 * g, math.cos(a) * .021 * g, 0)), uv('gold', u, v), along('cape_b', CAPE, z)
    grid(ring, 10, 3, 'metal', True)
for i in range(7):
    a = i / 7 * TAU; o = Vector((math.sin(a) * .018, math.cos(a) * .010, 0)); L = .24 + .035 * math.sin(i * 2.3)
    start = len(P); rope([spine(.525) + o * .5, spine(.46, .020) + o * 1.5, spine(.38, .022) + o * 1.9, spine(.525 - L, .018) + o * 1.4], lambda t: .013 * math.sin(math.pi * min(1, .28 + .72 * t)) ** .7 + .0005, 'red', lambda t, L=L: along('cape_b', CAPE, .525 - L * t), 'cloth', 4, 5, .7, (0, 1, 0), at_v=(.05, .95)); HULL.update((q, Vector((P[q].x * 9, 1, .15))) for q in range(start, len(P)))

# ---------------------------------------------------------------- long hair, from under the knot to the V of the fur
HAIR = (1.64, 1.395, 1.145); rnd = random.Random(8)
def hair_w(z): k = smooth(1.66, 1.76, z); return mix((k, {'head': 1}), (1 - k, along('hair', HAIR, z)))
def seated(*p): p = Vector(p); return p.lerp(p * float(IN['seat'][0]) + Vector([float(x) for x in IN['seat'][1:]]), smooth(1.47, 1.70, p.z))     # its root goes with the head, the length down the back stays on the fur
for i, (x, y, L, r) in enumerate(((0, .012, .66, .036), (-.030, .006, .60, .034), (.030, .006, .61, .034), (-.056, -.004, .50, .030), (.056, -.004, .52, .030), (-.016, .026, .52, .027), (.018, .026, .56, .027), (-.044, .018, .44, .024), (.044, .018, .42, .024))):
    z0 = 1.775 - .9 * abs(x) * .5; s = rnd.uniform(-1, 1); tip = 1.775 - L
    start = len(P); rope([seated(x * .75, .072 + y * .6, z0), seated(x * 1.18, .112 + y, 1.700), seated(x * 1.38, .160 + y, 1.585), (x * 1.36 + .006 * s, .212 + y, 1.470), (x * 1.12 - .008 * s, .232 + y, lerp(1.47, tip, .36)), (x * .72 + .008 * s, .240 + y, lerp(1.47, tip, .70)), (x * .30, .244 + y * .6, tip)],
         lambda t, r=r: r * (min(1, .55 + 2.6 * t) * (1 - max(0, (t - .55) / .45) ** 1.5) + .02), 'tail', lambda t, z0=z0, tip=tip: hair_w(lerp(z0, tip, t)), 'cloth', 6, 11, .46, (0, 1, 0), at_v=(.02, .97)); HULL.update((q, Vector((P[q].x * 9, 1, .25))) for q in range(start, len(P)))       # one mass of hair in the light, not nine sticks

# ---------------------------------------------------------------- three rings of the demon's light on the bracer, laid straight on the painted arm
e, h = (Vector((-J[n][0], J[n][1], J[n][2])) for n in ('forearm', 'hand')); ax = (h - e).normalized(); X = Vector((0, 1, 0)); X = (X - ax * X.dot(ax)).normalized(); Y = ax.cross(X); ring_p = [(q - e) for q, t in zip(BIND[:INNER], range(INNER)) if q.x < -.44 and q.x > -.70]
for t in (.30, .52, .74):
    d = (h - e).length * t; near = [p for p in ring_p if abs(p.dot(ax) - d) < .014]; cx, cy = ((max(p.dot(A) for p in near) + min(p.dot(A) for p in near)) / 2 for A in (X, Y)); rx, ry = ((max(p.dot(A) for p in near) - min(p.dot(A) for p in near)) / 2 + .009 for A in (X, Y)); start = len(P)
    def hoop(u, v): a, b = u * TAU, v * TAU; g = .0062; return e + ax * (d + g * math.sin(b)) + X * (cx + (rx + g * math.cos(b)) * math.cos(a)) + Y * (cy + (ry + g * math.cos(b)) * math.sin(a)), uv('bone', u, v), {'forearm_R': 1}
    grid(hoop, 22, 5, 'glow', True)
    for i in range(start, len(P)): BIND[i] = P[i]; P[i] = DM['forearm_R'] @ P[i]

# ---------------------------------------------------------------- one mesh: shadow of near things in the hanging pose, normals across the seams of the picture, then into arms-out space
b = Builder(); b.v, b.f, b.c = P, F, [Vector((1, 1, 1)) for _ in P]; b.ao(samples=18, dist=.20, strength=.80)
for i, k in DIM.items(): b.c[i] = b.c[i] * k
fn = []
for f in F: n = Vector(); q = [P[i] for i in f]; [n.__iadd__((q[i] - q[0]).cross(q[i + 1] - q[0])) for i in range(1, len(q) - 1)]; fn.append(n)
spot = lambda i: (SHEET[i], round(P[i].x, 4), round(P[i].y, 4), round(P[i].z, 4)); meet = {}
for k, f in enumerate(F):
    for i in f: meet.setdefault(spot(i), set()).add(k)
own = [Vector() for _ in P]
for k, f in enumerate(F):
    for i in f: own[i] += fn[k]
N, OUT = [], []
for i, p in enumerate(P):
    o = own[i].normalized(); n = Vector()
    for k in meet.get(spot(i), ()):
        if fn[k].length > 1e-14 and fn[k].normalized().dot(o) > .30: n += fn[k]
    n = (n if n.length > 1e-14 else Vector((0, 0, 1))).normalized(); M = Matrix(((0,) * 4,) * 4)
    for x, k in W[i].items(): M += DM.get(x, ID) * k
    if i in HULL: n = n * .35 + HULL[i].normalized() * (1 if n.dot(HULL[i]) > -.3 else -.4)
    N.append((M.to_3x3().inverted() @ n).normalized()); OUT.append(BIND[i] or M.inverted() @ p)
me = bpy.data.meshes.new('hero'); me.from_pydata(OUT, [], F); names = list(MATS)
for m in names: me.materials.append(MATS[m])
me.polygons.foreach_set('material_index', [names.index(m) for m in FM]); me.polygons.foreach_set('use_smooth', [True] * len(F)); ix = [0] * len(me.loops); me.loops.foreach_get('vertex_index', ix)
me.uv_layers.new(name='uv').data.foreach_set('uv', [x for i in ix for x in UV[i]]); shade = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); shade.data.foreach_set('color', [x for c in b.c for x in (c[0], c[1], c[2], 1)]); me.color_attributes.active_color = shade
me.normals_split_custom_set_from_vertices(N); ob = bpy.data.objects.new('hero', me); bpy.context.scene.collection.objects.link(ob); groups = {}
for i, w in enumerate(W):
    for x, k in w.items(): (groups.get(x) or groups.setdefault(x, ob.vertex_groups.new(name=x))).add([i], k, 'REPLACE')
ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
tris = {m: sum(len(f) - 2 for f, x in zip(F, FM) if x == m) for m in names}; print('TRIS', sum(tris.values()), tris, 'vertices', len(P), 'low', round(min(p.z for p in P), 3))
clips, _ = moves.bake(arm)
# ---------------------------------------------------------------- export
flip = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))        # Blender axes to those of the game
export('hero', dict(kind='character', tris=sum(tris.values()), sockets=[x[0] for x in R.bone_table() if x[0].startswith('socket_')], clothChains=['cape_a', 'cape_b', 'cape_c', 'skirt_f', 'skirt_k', 'skirt_l', 'skirt_r', 'hair', 'sleeve'], clips=clips,
                    bind={k: [round(x, 6) for c in (flip @ m @ flip.inverted()).col for x in c] for k, m in DM.items()}), anims=True, uv=True)
