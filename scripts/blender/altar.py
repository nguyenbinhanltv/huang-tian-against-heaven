"""Breakthrough ground: a mound of eroded strata between two petrified stumps, over a hazy violet valley. Reference shots: meditation, inheritance.
The hero sits at the origin. Blender +Y is the far side from the game camera, +X is screen right.
Ribbons (plants, crest) carry data instead of colour: R = along the ribbon, G = across it, B = a random number per ribbon."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(186)
# every roughness differs on purpose: the optimiser merges materials that only differ by name
ground = material('altar', .95); wood = material('wood', .94); crag = material('crag', .93); iron = material('iron', .6); line = material('ribbon', .9, double=True); crest_m = material('crest', .8, double=True)
tri = {}
RUST, UMBER, CLAY, SLAB, SOIL, PALE = hexc('#6c4a3e'), hexc('#412f2a'), hexc('#836858'), hexc('#7d706b'), hexc('#2f2a2a'), hexc('#a5978c')

# ---- the mound: a height field cut into wandering strata ----------------------
RIM = [(0, 14.5), (30, 12.5), (60, 9.6), (90, 8.4), (120, 8.8), (150, 9.2), (180, 8.8), (205, 8.0), (232, 5.8), (252, 3.0), (270, 2.6), (290, 2.9), (308, 4.4), (328, 8.5), (345, 12.5), (360, 14.5)]


def rim(deg):
    for (a, p), (b, q) in zip(RIM, RIM[1:]):
        if a <= deg <= b: return lerp(p, q, smooth(a, b, deg))


def terrace(h, step, sharp=.72):
    k = math.floor(h / step); return (k + smooth(sharp, 1, h / step - k)) * step


def height(x, y):
    q = Vector((x, y, 0)); wx = x + .75 * noise.noise(q * .42 + Vector((3, 0, 0))) + .26 * noise.noise(q * 1.25); wy = y + .75 * noise.noise(q * .42 + Vector((0, 9, 0))) + .26 * noise.noise(q * 1.25 + Vector((5, 5, 0)))
    r, deg = math.hypot(wx, wy - 1), math.degrees(math.atan2(wy - 1, wx)) % 360; d = r - rim(deg); front = smooth(236, 256, deg) * (1 - smooth(286, 306, deg))
    soil = 1 - smooth(.84, 1.02, math.sqrt((wx / 3.7) ** 2 + ((wy - 1.35) / 2.75) ** 2) + .16 * noise.noise(q * 1.9))
    back = math.exp(-((wy - 6.9) / 1.25) ** 2) * (.55 + 1.15 * math.exp(-((x - 2.6) / 2.6) ** 2) + .35 * math.exp(-((x + 5) / 2) ** 2)) * smooth(-9, -6, x)
    side = .75 * smooth(4.6, 7.6, wx) + .55 * smooth(-4.4, -6.2, wx)
    top = back + side * (1 - .4 * front) + .16 * fbm(q * .55, 3)
    top = lerp(terrace(top + .1 * noise.noise(q * 2.1), .27), top, .35) * (1 - soil) - .13 * soil + .05 * noise.noise(q * 3.2) * soil
    slab = (1 - soil) * (1 - smooth(1.2, 1.5, abs(top))) * smooth(.45, .75, ridged(q * .42 + Vector((8, 1, 0)), 3))  # broken plates lying on the clay
    top += .10 * slab
    if d <= 0: return top, soil, slab, 0.0
    e = max(0, d - 1.75 * front); fall = .58 * front * smooth(0, .12, d) + 1.0 * e + .13 * e * e
    fall = lerp(fall, terrace(fall + .75 * noise.noise(q * .33 + Vector((0, 0, 6))) + .10 * noise.noise(q * 1.1), .34, .35), .9)
    return top * (1 - smooth(0, 3, e)) - fall, 0.0, slab * (1 - smooth(1.7, 2, d)) + front * (1 - smooth(1.5, 1.8, d)), d


def ledge(x, y):
    """Push the face of every bed in or out, so the harder ones overhang and throw a shadow line."""
    z, soil, slab, d = height(x, y); e = .09; gx, gy = height(x + e, y)[0] - z, height(x, y + e)[0] - z; s = math.hypot(gx, gy); k = smooth(.25, 1.1, s / e) * (1 - soil)
    if k <= 0: return Vector((x, y, z)), soil, slab, 0
    q = Vector((x, y, z)); t = z / .22 + 1.6 * noise.noise(q * .35); f = t - math.floor(t); out = (.24 * math.sin(math.pi * f ** .6) - .07) * k * (.7 + .8 * noise.noise(q * 1.7 + Vector((0, 0, 4))))
    return q + Vector((-gx / s, -gy / s, 0)) * out, soil, slab, k * (1 - math.sin(math.pi * f ** .6))


b = Builder(); m = b.mat(ground); X0, X1, Y0, Y1, ST = -13.5, 17.5, -11.5, 13.5, .125; grid = []


def spread(a, b, c, lo, hi):
    """Grid lines from a to b, lo apart around c and hi apart at the ends."""
    out = [a]
    while out[-1] < b: out.append(out[-1] + lerp(lo, hi, smooth(4, 11, abs(out[-1] - c))))
    return out


XS, YS = spread(X0, X1, -1, .095, .22), spread(Y0, Y1, -3.2, .080, .24); nx, ny = len(XS) - 1, len(YS) - 1
for j in range(ny + 1):
    row = []
    for i in range(nx + 1):
        x, y = XS[i], YS[j]; q, soil, slab, dark = ledge(x, y); z = q.z
        band = .5 + .5 * math.sin(z * 23 + 4 * noise.noise(q * .6)); c = UMBER.lerp(RUST, .45 + .55 * band).lerp(CLAY, .42 * smooth(.05, .5, noise.noise(q * .5 + Vector((2, 7, 0)))))
        c = c.lerp(SLAB, .75 * min(1, slab)).lerp(PALE, .3 * min(1, slab) * smooth(0, .5, noise.noise(q * 1.1))).lerp(SOIL, soil)
        row.append(b.vert(q, c * (1 - .62 * dark) * lerp(.62, 1, smooth(-8.5, -2.4, y))))
    grid.append(row)
for a, c in zip(grid, grid[1:]):
    for i in range(nx):
        if min(b.v[k].z for k in (a[i], a[i + 1], c[i + 1], c[i])) > -13: b.face((a[i], a[i + 1], c[i + 1], c[i]), m)
b.ao(12, 1.5, .85)


def g(x, y): return height(x, y)[0]


# seal script cut into the front plate, as shallow dark strokes
for cx, cy, s, strokes in ((.0, -2.55, .22, [[(-1, 1), (1, 1), (1, -1), (-1, -1), (-1, .2), (.3, .2)], [(0, 1.5), (0, -1.5)], [(-1.4, 0), (1.4, 0)]]), (.55, -1.05, .17, [[(-1, -1), (-1, 1), (.6, 1), (.6, 0), (-.4, 0)], [(1, 1.3), (1, -1.2), (.1, -1.2)]]), (1.35, -1.75, .13, [[(-1, 0), (1, .4)], [(0, 1.2), (-.3, -1.2)], [(-1, -1), (1, -.8)]]), (-1.5, -1.3, .15, [[(-1, 1), (1, 1), (.2, 0), (1, -1), (-1, -1)], [(-1.2, 0), (.2, 0)]])):
    for st in strokes:
        p = [Vector((cx + s * u, cy + s * v, 0)) for u, v in st]; pts = [p[k].lerp(p[k + 1], t / 4) for k in range(len(p) - 1) for t in range(4)] + [p[-1]]
        b.tube([Vector((u.x, u.y, g(u.x, u.y) + .006)) for u in pts], [.020] * len(pts), UMBER * .35, {}, ground, 5, flat=.5)
b.build('altar_ground', 180); tri['ground'] = b.tris

# ---- petrified stumps -------------------------------------------------------
b = Builder(); BK, RED, ASH = hexc('#5a4440'), hexc('#8f5a4b'), hexc('#c0ada0')


def horn(path, radii, seed, twist, ribs=9, jag=1.0, sides=54):
    """A trunk torn off at the top: deep ribs that run its whole length and a splintered crown."""
    n = 46; pts = [Vector(p) for p in path]
    def at(t):
        u = t * (len(pts) - 1); k = min(len(pts) - 2, int(u)); f = u - k; p0, p1, p2, p3 = pts[max(0, k - 1)], pts[k], pts[k + 1], pts[min(len(pts) - 1, k + 2)]
        return .5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
    def rr(t): u = t * (len(radii) - 1); k = min(len(radii) - 2, int(u)); return lerp(radii[k], radii[k + 1], smooth(0, 1, u - k))
    rings = []
    for k in range(n + 1):
        t = k / n; c = at(t); T = (at(min(1, t + .02)) - at(max(0, t - .02))).normalized(); X = (Vector((1, 0, 0)) - T * T.x).normalized(); R3 = Matrix((X, T.cross(X), T)).transposed()
        rib = lambda th, t=t: .5 + .5 * math.cos(ribs * (th + twist * t) + 2.4 * noise.noise(Vector((math.cos(th) * 1.3, math.sin(th) * 1.3, t * 2 + seed))))
        rings.append(dict(c=c, rx=rr(t), ry=rr(t) * .84, R=R3, w={}, rad=lambda th, t=t, rib=rib: .80 + .26 * rib(th) ** .7 + .20 * (ridged(Vector((math.cos(th) * 1.7, math.sin(th) * 1.7, t * 2.2 + seed)), 3) - .5),
                          col=lambda th, t=t, rib=rib: BK.lerp(RED, .15 + .75 * rib(th) * smooth(-.3, .5, noise.noise(Vector((math.cos(th), math.sin(th), t * 1.5 + seed))) + .15)).lerp(ASH, .30 * rib(th) ** 3 * smooth(.2, .9, t)) * lerp(.35, 1.1, rib(th)),
                          off=lambda th, k=k: Vector((0, 0, jag * (.75 * ridged(Vector((math.cos(th) * 1.6, math.sin(th) * 1.6, seed * 3)), 3) - .45 + .35 * noise.noise(Vector((math.cos(th) * 5, math.sin(th) * 5, seed)))) * smooth(n * .80, n, k)))))
    b.loft(rings, wood, sides, (False, True), jitter=.22)


horn([(-3.1, .9, -.7), (-3.75, 1.05, .5), (-4.55, 1.25, 2.0), (-4.95, 1.35, 3.7), (-4.8, 1.4, 5.4), (-4.65, 1.4, 6.4)], [1.75, 1.28, 1.02, .88, .78, .66], 3, .7, 9, .5)
horn([(-5.0, 1.2, 2.6), (-5.5, 1.1, 3.1), (-5.85, 1.05, 3.5)], [.5, .34, .2], 13, .3, 5, .3, 24)  # broken limb
horn([(3.7, 1.5, -.7), (3.95, 1.65, .5), (4.15, 1.8, 1.6), (4.1, 1.85, 2.6), (4.0, 1.85, 3.2)], [1.45, 1.0, .72, .52, .34], 5, -.5, 8, .75)
horn([(4.7, 1.5, -.7), (5.35, 1.75, .5), (5.95, 1.95, 1.7), (6.2, 2.05, 2.8), (6.2, 2.05, 3.5)], [1.6, 1.15, .86, .68, .55], 8, .6, 9, .6)
horn([(4.2, 1.4, -.7), (4.75, 1.65, .3), (5.0, 1.8, 1.0)], [1.9, 1.35, .75], 21, .2, 11, .5)
for x, y, h, r, s in ((8.7, 3.4, 1.15, .22, 4), (12.5, 4.6, 1.3, .34, 6), (-8.6, 6.6, 1.0, .25, 9)): z = g(x, y); horn([(x, y, z - .3), (x + .05, y, z + h * .5), (x, y, z + h)], [r * 1.2, r, r * .8], s, .3, 5, .25, 18)
b.ao(14, 1.2, .9); b.build('altar_stumps', 70); tri['stumps'] = b.tris

# ---- dark blades left standing in the rock; the game hangs strands of light on them ----
b = Builder(); posts = []
for x, y, h, lean, big in ((-6.7, .35, 1.75, -.12, 1.5), (-2.62, -.05, .95, .02, 1), (3.05, .75, 1.05, .03, 1), (1.75, 4.4, .95, 0, 1), (-2.6, 4.0, .9, .04, 1), (6.6, -3.1, 1.0, .10, 1), (3.9, -4.4, .9, -.03, 1)):
    z = g(x, y); R3 = Euler((rnd := random.Random(int(x * 91))) and (0.0, lean, rnd.uniform(-.5, .5))).to_matrix(); posts.append([x, round(z, 2), -y, h])
    prof = [(-.25, .05), (0, .055), (.35, .065), (.6, .06), (.78, .045), (.80, .10), (.83, .10), (.85, .03), (1.0, .028)] if big == 1 else [(-.25, .09), (0, .11), (.22, .15), (.42, .17), (.6, .13), (.8, .07), (1.0, .006)]
    b.loft([dict(c=Vector((x, y, z)) + R3 @ Vector((0, 0, t * h)), rx=w * big, ry=w * .34 * big, col=hexc('#15131a').lerp(hexc('#3a3648'), t), w={}, R=R3) for t, w in prof], iron, 8, jitter=.4)
b.build('altar_blades', 30); tri['blades'] = b.tris

# ---- valley: hills, a cliff for the falls and a right-hand wall, all sunk in haze ----
b = Builder(); m = b.mat(crag); nx, ny = 150, 92; grid = []; LOW, HIGH, MIST = hexc('#2f2836'), hexc('#5d4c50'), hexc('#77709a')


def valley(x, y):
    q = Vector((x * .045, y * .045, 0)); h = -21 + 8.5 * ridged(q * 1.2 + Vector((2, 5, 0)), 4) + 3 * fbm(q * 3.1, 3)
    def massif(cx, cy, rx, ry, top, p=6): k = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; return -40 + (40 + top + 1.8 * fbm(q * 5, 3)) * math.exp(-k ** (p / 2))
    return max(h, massif(-18, 24, 6, 5, -5.2), massif(-5, 30, 7, 4, -6.6), massif(6, 58, 17, 9, 2.5), massif(25, 22, 7.5, 9, -4.2), massif(36, 40, 12, 14, 2), massif(-40, 50, 11, 10, 0))


for j in range(ny + 1):
    row = []
    for i in range(nx + 1):
        y = 10.5 + 80 * (j / ny) ** 1.15; x = (i / nx - .5) * lerp(62, 150, j / ny); z = valley(x, y); q = Vector((x, y, z)); s = noise.noise(q * .35)
        row.append(b.vert((x + .8 * noise.noise(q * .4), y + 1.1 * noise.noise(q * .45 + Vector((4, 0, 0))), z + .5 * s), LOW.lerp(HIGH, smooth(-.2, .5, s)).lerp(MIST, .35 * smooth(.1, .6, noise.noise(q * .8)))))
    grid.append(row)
for a, c in zip(grid, grid[1:]):
    for i in range(nx): b.face((a[i], a[i + 1], c[i + 1], c[i]), m)
b.ao(8, 5, .7); b.build('altar_vista', 50); tri['vista'] = b.tris


# ---- ribbons ------------------------------------------------------------------
def ribbon(bld, mat, start, heading, length, turn, width, seed, place, n=34, nv=3, side=1, bias=1.0):
    """Follow a heading that winds up like a fern. turn(u) is radians turned by u; width(u) is measured to the outer side."""
    p, ps = Vector((start[0], start[1])), []
    for k in range(n + 1): a = heading + turn(k / n); ps.append((p.copy(), a)); p = p + Vector((math.cos(a), math.sin(a))) * length / n
    def fn(v, u):
        k = min(n, round(u * n)); q, a = ps[k]; o = Vector((math.sin(a), -math.cos(a))) * side * width(u) * (v - (1 - bias)); w = q + o; return place(w), Vector((u, v, seed)), {}
    bld.sheet(fn, nv, n, mat); return ps


b = Builder(); rnd = random.Random(12)
PLANTS = [(-3.0, .55, 1.35, 7), (-2.0, .35, .75, 5), (2.95, 1.2, 1.25, 6), (2.35, 1.0, .85, 4), (1.15, 3.7, 1.0, 5), (-1.5, 3.3, .95, 4), (.35, 3.9, .6, 3), (-.9, 1.9, .55, 3), (2.25, -.35, .55, 4), (-2.1, -.65, .6, 4), (3.3, 2.7, .9, 4), (-3.3, 2.6, .9, 4), (-8.0, 1.3, 1.3, 4), (6.9, 4.2, .8, 3)]
for x, y, s, n in PLANTS:
    for i in range(n * 2):
        d = 1 if (i % 2) ^ (rnd.random() < .2) else -1; L = s * (rnd.uniform(1.35, 2.0) if i < n else rnd.uniform(.4, .95)); yaw = rnd.uniform(-.55, .55); org = Vector((x + rnd.gauss(0, .10) * s, y + rnd.gauss(0, .12) * s, g(x, y) - .05)); c, sn = math.cos(yaw), math.sin(yaw); w0 = L * rnd.uniform(.085, .12); tw = rnd.uniform(5.0, 6.6); lean = rnd.uniform(.0, .6)
        ribbon(b, line, (0, 0), math.pi / 2 + d * lean * -.6, L, lambda u, d=d, tw=tw, lean=lean: -d * (lean * u + tw * max(0, (u - .54) / .46) ** 1.3), lambda u, w0=w0: w0 * (.30 + .40 * u + 1.25 * smooth(.40, .66, u)) * (1 - .88 * smooth(.70, 1, u)) * (1 + .07 * math.cos(u * 61) * smooth(.4, .6, u)), rnd.random(), lambda w: org + Vector((w.x * c, w.x * sn - w.y * .10, w.y)), side=-d, bias=1.0, n=52, nv=3)
b.build('altar_plants', 180); tri['plants'] = b.tris

# ---- the crest over the hero's head: two facing scrolls ------------------------
b = Builder()
for h in range(2):
    k = 1 if h == 0 else -1; put = lambda w: Vector((w.x * k, 0, w.y * k))
    # main sweep, traced from the trailer: thin tip, over the top, down the left side, closing curl
    path = [Vector(q) for q in ((.50, .60), (.30, .78), (0, .905), (-.33, .89), (-.62, .70), (-.79, .42), (-.83, .08), (-.70, -.20), (-.42, -.34), (-.08, -.375), (.12, -.31), (.17, -.19), (.09, -.14))]; N_ = 84; ps = []
    for i in range(N_ + 1):
        t = i / N_ * (len(path) - 1); q = min(len(path) - 2, int(t)); f = t - q; p0, p1, p2, p3 = path[max(0, q - 1)], path[q], path[q + 1], path[min(len(path) - 1, q + 2)]
        ps.append(.5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    head = [math.atan2(*reversed(tuple(ps[min(N_, i + 1)] - ps[max(0, i - 1)]))) for i in range(N_ + 1)]
    def main(v, u):
        i = round(u * N_); a = head[i]; w = .012 + .090 * math.sin(math.pi * u ** .8) ** 1.2 + .055 * smooth(.88, .97, u); return put(ps[i] + Vector((-math.sin(a), math.cos(a))) * w * (v - .5)), Vector((u, v, .1 + .5 * h)), {}
    b.sheet(main, 3, N_, crest_m)
    # leaves peeling off the sweep: where, length, side (+1 turns inward), how far it winds, breadth
    for t, ln, dr, tw, wd in ((.14, .24, 1, 4.6, .05), (.30, .22, -1, 5.0, .045), (.39, .56, 1, 5.6, .10), (.47, .20, 1, 5.5, .05), (.55, .26, -1, 5.4, .06), (.74, .17, 1, 5, .045), (.80, .15, 1, 5, .04), (.92, .20, -1, 5.2, .05)):
        i = int(t * N_); ribbon(b, crest_m, tuple(ps[i]), head[i] + dr * .32, ln, lambda u, dr=dr, tw=tw: dr * tw * u ** 2.4, lambda u, wd=wd: wd * (.2 + 2.4 * u * (1 - u) + .7 * smooth(.6, 1, u)), .2 + .5 * h, put, 26, 3, -dr, .8)
b.build('altar_crest', 180); tri['crest'] = b.tris
export('altar', dict(kind='diorama', tris=sum(tri.values()), parts=tri, posts=posts, radius=2.6))
