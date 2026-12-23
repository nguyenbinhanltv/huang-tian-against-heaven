"""Breakthrough ground: a mound of eroded strata between two petrified stumps, over a hazy violet valley. Reference shots: meditation, inheritance.
The hero sits at the origin. Blender +Y is the far side from the game camera, +X is screen right.
Ribbons (plants, crest) carry data instead of colour: R = along the ribbon, G = across it, B = a random number per ribbon."""
import sys, os, bisect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(186)
# every roughness differs on purpose: the optimiser merges materials that only differ by name
ground = material('altar', .95); wood = material('wood', .94); crag = material('crag', .93); iron = material('iron', .6); line = material('ribbon', .9, double=True); crest_m = material('crest', .8, double=True)
tri = {}
RUST, UMBER, CLAY, SLAB, SOIL, PALE = hexc('#66534a'), hexc('#483a36'), hexc('#83766d'), hexc('#6b5f5b'), hexc('#241f1f'), hexc('#a5978c')

# ---- the mound: one smooth height field, cut into beds of uneven thickness ----------------------
# Each vertex also carries its place in the stack of beds. The shader draws lips and undercuts from that number, so the bands stay sharp and follow every bend of the slope.
RIM = [(0, 13), (20, 9.4), (40, 7.7), (62, 6.7), (90, 5.9), (120, 6.4), (148, 7.6), (164, 8.4), (176, 9.2), (190, 7.0), (210, 4.6), (232, 3.9), (252, 3.0), (270, 2.7), (290, 2.9), (308, 3.7), (328, 5.6), (345, 9.0), (360, 13)]
TOP, BEDS = 3.4, [0.0]
bedr = random.Random(41)
while BEDS[-1] < 18: thick = bedr.random() < .42; BEDS += [BEDS[-1] + (bedr.uniform(.20, .46) if thick else bedr.uniform(.055, .12))]
N = lambda q, k, ox=0, oy=0: noise.noise(Vector((q.x * k + ox, q.y * k + oy, 0)))


def rim(deg):
    for (a, p), (b, q) in zip(RIM, RIM[1:]):
        if a <= deg <= b: return lerp(p, q, smooth(a, b, deg))


def shape(x, y):
    """The mound before erosion: soft shoulders, a hollow for the hero, long folded slopes."""
    q = Vector((x, y)); wx = x + 1.9 * N(q, .30, 3) + .75 * N(q, .72); wy = y + 1.9 * N(q, .30, 0, 9) + .75 * N(q, .72, 5, 5)
    r, deg = math.hypot(wx, wy - 1), math.degrees(math.atan2(wy - 1, wx)) % 360; d = r - rim(deg); front = smooth(222, 248, deg) * (1 - smooth(292, 318, deg)); left = smooth(8, 24, deg) * (1 - smooth(186, 204, deg))
    bx, by = x + .3 * N(q, .8, 1), y + .35 * N(q, .6, 7)
    back = math.exp(-((by - 5.9) / 1.25) ** 2) * (.62 + 1.12 * math.exp(-((bx - 2.15) / 1.8) ** 2) + .15 * math.exp(-((bx + 4.5) / 2) ** 2)) * smooth(-9, -6, x)
    side = (.70 * smooth(4.4, 8.2, wx) + .50 * smooth(-4.4, -6.4, wx)) * (1 - .85 * smooth(3.5, 7, y)); h = back + side * (1 - .4 * front) + .20 * N(q, .45) + .07 * N(q, 1.1)
    e = max(0, d - 1.5 * front); return h * (1 - smooth(0, 4, e)) - .34 * front * smooth(0, 1.6, d) - lerp(.62, 1.0, left) * e - lerp(.085, .14, left) * e * e


# plates of the broken pavement in front of the hollow: x, y, lift
PLATES = [(-2.2, -1.45, .05), (.25, -1.55, .12), (2.45, -1.15, .06), (-1.15, -3.05, -.14), (.95, -3.0, -.10), (-3.1, -3.2, -.04), (2.3, -3.1, -.16), (-.2, -3.95, -.06), (1.7, -4.0, -.10), (4.0, -4.9, .10), (2.4, -5.7, -.04)]
PLATES = [(x, y, shape(x, y) + k) for x, y, k in PLATES]


def height(x, y):
    """height, soil, plate, crack, place in the stack of beds"""
    q = Vector((x, y)); s = shape(x, y); ex = .24 * N(q, 1.5, 2) + .10 * N(q, 4.2, 8)
    soil = 1 - smooth(.93, 1.0, math.sqrt((x / 3.55) ** 2 + ((y - 1.3) / 2.45) ** 2) + ex)
    plate = max(1 - smooth(.97, 1.02, math.sqrt((x / 3.55) ** 2 + ((y + 2.2) / 1.95) ** 2) + ex), 1 - smooth(.97, 1.03, math.sqrt(((x - 3.7) / 2.3) ** 2 + ((y + 4.7) / 1.35) ** 2) + ex)) * (1 - soil)
    f = max(0, TOP - s); k = min(len(BEDS) - 2, bisect.bisect_right(BEDS, f) - 1); T = BEDS[k + 1] - BEDS[k]; t = (f - BEDS[k]) / T
    z = lerp(s, TOP - (BEDS[k] + T * smooth(0, .5, t)), .8 * smooth(.08, .2, T)); crack = 0
    if plate > 0:
        u, v = x + .34 * N(q, 1.3, 4) + .13 * N(q, 3.6), y + .34 * N(q, 1.3, 0, 4) + .13 * N(q, 3.6, 3); near = sorted((math.hypot((u - a) * .8, (v - c) * 1.2), a, c, l) for a, c, l in PLATES)[:2]; (d1, a, c, l), d2 = near[0], near[1][0]
        crack = 1 - smooth(.02, .10 + .10 * N(q, .9, 6), d2 - d1); z = lerp(z, l + .10 * (y - c) + .035 * N(q, 1.6) + .012 * N(q, 5) - .34 * crack, plate)
    z = lerp(z, -.15 + .06 * N(q, 1.2) + .035 * N(q, 3.2), soil); return z, soil, plate, crack * plate, k + t


b = Builder(); b.uv = []; m = b.mat(ground); grid = []


def spread(a, b, c, lo, hi):
    """Grid lines from a to b, lo apart around c and hi apart at the ends."""
    out = [a]
    while out[-1] < b: out.append(out[-1] + lerp(lo, hi, smooth(4, 11, abs(out[-1] - c))))
    return out


XS, YS = spread(-13.5, 17.5, -1, .092, .20), spread(-11.5, 13.5, -3.0, .076, .22); nx, ny = len(XS) - 1, len(YS) - 1
for y in YS:
    row = []
    for x in XS:
        z, soil, plate, crack, bed = height(x, y); q = Vector((x, y)); c = RUST.lerp(CLAY, smooth(-.25, .45, N(q, .4, 2, 7))).lerp(UMBER, .55 * smooth(.05, .5, N(q, .55, 9)))
        c = c.lerp(SLAB.lerp(PALE, .5 + .5 * N(q, .9, 3)), plate).lerp(SOIL, soil) * (1 - .8 * crack) * lerp(.92, 1, smooth(-9, -3, y))
        row.append(b.vert((x, y, z), c)); b.uv.append((bed / 128, (1 - soil) * (1 - plate) * (1 - .85 * smooth(2.6, 4.6, y))))
    grid.append(row)
for a, c in zip(grid, grid[1:]):
    for i in range(nx):
        if min(b.v[k].z for k in (a[i], a[i + 1], c[i + 1], c[i])) > -13: b.face((a[i], a[i + 1], c[i + 1], c[i]), m)
b.ao(12, .9, .8)


def g(x, y): return height(x, y)[0]


def carve(pts, w=.017): b.tube([Vector((u, v, g(u, v) + .004)) for u, v in pts], [w] * len(pts), UMBER * .32, {}, ground, 5, flat=.4)


# seal script, a whorl and a pair of fossil fans cut into the plates
for cx, cy, s, strokes in ((.62, -1.40, .17, [[(-1, 1), (1, 1), (1, -.2), (-1, -.2), (-1, 1)], [(0, .4), (0, -1.3), (.9, -1.3)]]), (.18, -1.12, .10, [[(-1, -1), (-1, 1), (1, 1), (1, -1)], [(-1, 0), (1, 0)]]), (1.02, -1.10, .10, [[(-1, 0), (1, .3)], [(0, 1.2), (-.2, -1.2)], [(-1, -1), (1, -.9)]]), (.25, -1.72, .09, [[(-1, 1), (1, 1), (.2, 0), (1, -1), (-1, -1)]]), (1.5, -2.45, .11, [[(-1, 1), (1, 1)], [(0, 1), (0, -1)], [(-1, -1), (1, -1)]])):
    for st in strokes: carve([(cx + s * lerp(p[0], q[0], t / 3), cy + s * lerp(p[1], q[1], t / 3)) for p, q in zip(st, st[1:]) for t in range(4)], s * .10)
for k in range(5): carve([(.55 + math.cos(k * 1.257 + t * .33) * (.03 + .03 * t), -2.95 + math.sin(k * 1.257 + t * .33) * (.025 + .024 * t)) for t in range(7)], .013)
for sd in (-1, 1):
    for k in range(9): carve([(-1.55 + sd * (.08 + (.10 + .055 * k) * math.cos(-.9 + t * .3)), -2.05 + (.10 + .045 * k) * math.sin(-.9 + t * .3)) for t in range(7)], .009)
b.uv += [(0, 0)] * (len(b.v) - len(b.uv))
b.build('altar_ground', 180); tri['ground'] = b.tris

# ---- petrified stumps -------------------------------------------------------
b = Builder(); BK, RED, ASH = hexc('#705650'), hexc('#a3675a'), hexc('#d2c2b6')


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
                          off=lambda th, k=k: Vector((0, 0, jag * (.75 * ridged(Vector((math.cos(th) * 1.6, math.sin(th) * 1.6, seed * 3)), 3) - .45 + .35 * noise.noise(Vector((math.cos(th) * 3, math.sin(th) * 3, seed)))) * smooth(n * .80, n, k)))))
    b.loft(rings, wood, sides, (False, True), jitter=.22)


horn([(-3.75, 1.25, -.7), (-4.05, 1.3, .4), (-4.65, 1.4, 1.7), (-4.9, 1.45, 3.2), (-4.65, 1.5, 4.6), (-4.4, 1.5, 5.5)], [1.40, 1.16, .98, .86, .76, .66], 3, .7, 9, .42)
horn([(-5.0, 1.2, 2.6), (-5.5, 1.1, 3.1), (-5.85, 1.05, 3.5)], [.5, .34, .2], 13, .3, 5, .2, 24)  # broken limb
horn([(3.7, 1.5, -.7), (3.95, 1.65, .5), (4.15, 1.8, 1.6), (4.1, 1.85, 2.6), (4.0, 1.85, 3.2)], [1.45, 1.0, .72, .52, .34], 5, -.5, 8, .45)
horn([(4.7, 1.5, -.7), (5.35, 1.75, .5), (5.8, 1.95, 1.6), (5.95, 2.05, 2.5), (5.9, 2.05, 3.0)], [1.6, 1.15, .86, .68, .55], 8, .6, 9, .4)
horn([(4.2, 1.4, -.7), (4.75, 1.65, .3), (5.0, 1.8, 1.0)], [1.9, 1.35, .75], 21, .2, 11, .5)
for x, y, h, r, s in ((8.3, 3.2, 1.15, .20, 4), (10.4, 2.4, 1.2, .32, 6)): z = g(x, y); horn([(x, y, z - .3), (x + .05, y, z + h * .5), (x, y, z + h)], [r * 1.2, r, r * .8], s, .3, 5, .25, 18)
b.ao(14, 1.2, .9); b.build('altar_stumps', 70); tri['stumps'] = b.tris

# ---- dark blades left standing in the rock; the game hangs strands of light on them ----
b = Builder(); posts = []
for x, y, h, lean, big in ((-6.7, .35, 1.75, -.12, 1.5), (-2.62, -.05, .95, .02, 1), (3.05, .75, 1.05, .03, 1), (1.75, 4.4, .95, 0, 1), (-2.6, 4.0, .9, .04, 1), (6.6, -3.1, 1.0, .10, 1), (3.9, -4.4, .9, -.03, 1)):
    z = g(x, y); R3 = Euler((rnd := random.Random(int(x * 91))) and (0.0, lean, rnd.uniform(-.5, .5))).to_matrix(); posts.append([x, round(z, 2), -y, h])
    prof = [(-.25, .05), (0, .055), (.35, .065), (.6, .06), (.78, .045), (.80, .10), (.83, .10), (.85, .03), (1.0, .028)] if big == 1 else [(-.25, .09), (0, .11), (.22, .15), (.42, .17), (.6, .13), (.8, .07), (1.0, .006)]
    b.loft([dict(c=Vector((x, y, z)) + R3 @ Vector((0, 0, t * h)), rx=w * big, ry=w * .34 * big, col=hexc('#15131a').lerp(hexc('#3a3648'), t), w={}, R=R3) for t, w in prof], iron, 8, jitter=.4)
b.build('altar_blades', 30); tri['blades'] = b.tris

# ---- valley: laid out from the trailer frame at 188.3 s, every mass at its measured edge ----
b = Builder(); m = b.mat(crag); nx, ny = 190, 120; grid = []; LOW, HIGH, MIST = hexc('#2b2636'), hexc('#5a4e5a'), hexc('#77709a'); tufts, scars = [], []


def valley(x, y):
    q = Vector((x * .045, y * .045, 0)); h = -23.5 + 5 * ridged(q * 1.2 + Vector((2, 5, 0)), 4) + 2.4 * fbm(q * 3.1, 3) + 5.5 * smooth(2, 26, x) * smooth(24, 46, y) - 16 * smooth(34, 54, y) * (1 - smooth(-7, 1, x))
    ragged = 1.5 * noise.noise(Vector((x * .16, y * .16, 3))) + .9 * noise.noise(Vector((x * .5, y * .5, 8)))
    def massif(cx, cy, rx, ry, top, p=6, rough=1.6):
        k = (abs(x - cx + ragged) / rx) ** p + (abs(y - cy) / ry) ** p; return -40 + (40 + top + rough * (1.1 * fbm(q * 6, 4) + .9 * (ridged(q * 9 + Vector((cx, 0, 0)), 3) - .5))) * math.exp(-k)
    return max(h, massif(-16.2, 27, 4.7, 4, -8.0, 4), massif(-23, 24, 4, 4, -9.5, 4), massif(-1.4, 32, 4.9, 3.2, -10.3, 4, 2.2), massif(5.5, 35, 5, 3, -13.2, 4, 2.2), massif(25, 64, 28.6, 12, -7.6, 12, 2.4), massif(18.6, 19.5, 7.8, 5.4, -1.9, 4, 1.8), massif(34, 32, 10, 9, -4, 5), massif(-46, 50, 9, 9, -11, 5))


for j in range(ny + 1):
    row = []
    for i in range(nx + 1):
        y = 10.5 + 66 * (j / ny) ** 1.1; x = (i / nx - .5) * lerp(66, 128, j / ny); z = valley(x, y); q = Vector((x, y, z)); s = noise.noise(q * .35); flute = ridged(Vector((x * .30, y * .30, z * .05)), 3)
        row.append(b.vert((x + .8 * noise.noise(q * .4), y + 1.1 * noise.noise(q * .45 + Vector((4, 0, 0))) - 1.6 * (flute - .5), z + .5 * s), LOW.lerp(HIGH, smooth(-.2, .5, s)).lerp(MIST, .30 * smooth(.1, .6, noise.noise(q * .8)))))
    grid.append(row)
for a, c in zip(grid, grid[1:]):
    for i in range(nx): b.face((a[i], a[i + 1], c[i + 1], c[i]), m)
vr = random.Random(5)
for x, y, h, r in ((-19.0, 25.5, 3.2, .30), (-15.4, 26, 1.7, .5), (-12.6, 26.6, 1.3, .22), (-1.0, 31, 2.6, .20), (-3.6, 31.4, 1.1, .35), (2.2, 31.6, 1.2, .3), (24.5, 18.5, 1.6, .4), (9.5, 35, 1.8, .3)):  # broken pillars on the crests
    z = valley(x, y) - .5; n = 5; b.loft([dict(c=Vector((x + .10 * h * noise.noise(Vector((x, k, 1))), y, z + (h + .5) * k / n)), rx=r * (1.25 - .35 * k / n) * vr.uniform(.85, 1.15), ry=r, col=LOW.lerp(HIGH, .3), w={}, R=Matrix.Identity(3)) for k in range(n + 1)], crag, 7, jitter=.3)
b.ao(8, 5, .7); b.build('altar_vista', 50); tri['vista'] = b.tris
for x0, x1, y0, y1, n, sz in ((11.5, 24, 15.5, 22, 34, 1.0), (-4.5, 3, 29, 34, 9, 1.0), (4, 26, 36, 50, 46, 1.6), (-20, -12, 24, 30, 9, .9), (-2, 30, 50.5, 60, 34, 2.0), (-4.5, -1.5, 50, 54, 9, 1.8), (-28, -20, 21, 26, 6, 1.0)):
    for _ in range(n): x, y = vr.uniform(x0, x1), vr.uniform(y0, y1); tufts.append([round(x, 1), round(valley(x, y), 1), round(-y, 1), round(sz * vr.uniform(.7, 1.4), 2)])
for cx, cy, R0, n in ((12.5, 47, 6.5, 9), (11.0, 38, 7.0, 8), (22, 44, 5, 6)):  # white scars spreading over the slope
    for k in range(n):
        a = k * 6.283 / n + vr.uniform(-.3, .3); L = R0 * vr.uniform(.5, 1.25); line_, px, py = [], cx, cy
        for t in range(6): line_ += [round(px, 1), round(valley(px, py) + 1.1, 1), round(-py, 1)]; px += math.cos(a) * L / 5; py += math.sin(a) * L / 5; a += vr.uniform(-.3, .3)
        scars.append(line_)


# ---- ribbons ------------------------------------------------------------------
def ribbon(bld, mat, start, heading, length, turn, width, seed, place, n=34, nv=3, side=1, bias=1.0):
    """Follow a heading that winds up like a fern. turn(u) is radians turned by u; width(u) is measured to the outer side."""
    p, ps = Vector((start[0], start[1])), []
    for k in range(n + 1): a = heading + turn(k / n); ps.append((p.copy(), a)); p = p + Vector((math.cos(a), math.sin(a))) * length / n
    def fn(v, u):
        k = min(n, round(u * n)); q, a = ps[k]; o = Vector((math.sin(a), -math.cos(a))) * side * width(u) * (v - (1 - bias)); w = q + o; return place(w), Vector((u, v, seed)), {}
    bld.sheet(fn, nv, n, mat); return ps


b = Builder(); rnd = random.Random(12)


def wave(org, yaw, base, head, R, side, lean=0.0, w0=.05, sweep=3.7, seed=None):
    """One frond, drawn like a breaking wave: a stem that fans open, rolls over the top and ends in a torn lip.
    base and head are in the plant's own plane; side is the way it breaks."""
    seed = rnd.random() if seed is None else seed; c, sn = math.cos(yaw), math.sin(yaw); C, a0 = Vector(head), math.pi if side > 0 else 0; r0 = .20 * R
    put = lambda w: org + Vector((w.x * c, w.x * sn - w.y * lean, w.y)); O1, I1 = C + Vector((-side * R, 0)), C + Vector((-side * r0, 0)); B0 = Vector(base); H = (O1 - B0).length
    bez = lambda p0, p1, p2, p3, t: p0 * (1 - t) ** 3 + p1 * 3 * t * (1 - t) ** 2 + p2 * 3 * t * t * (1 - t) + p3 * t ** 3; ns, nh = 18, 30
    def fn(v, u):
        if u <= .45:
            t = u / .45; o = bez(B0 + Vector((-side * w0 * .5, 0)), B0 + Vector((-side * w0, .30 * H)), O1 - Vector((side * .10 * H, .42 * H)), O1, t); i = bez(B0 + Vector((side * w0 * .5, 0)), B0 + Vector((side * w0, .30 * H)), I1 - Vector((side * .06 * H, .30 * H)), I1, t); p = i.lerp(o, v)
        else:
            t = (u - .45) / .55; lip = .16 * abs(math.sin(v * 9.4 + seed * 9)) + .30 * (v - .45); th = a0 - side * (sweep + lip) * t; swell = 1 + .16 * math.sin(math.pi * min(1, t * 1.25)) + .045 * abs(math.sin(t * 13 + seed * 7)) * smooth(.35, .6, t); p = C + Vector((math.cos(th), math.sin(th))) * lerp(r0 * (1 - .4 * t), R * swell * (1 - .22 * smooth(.6, 1, t)), v)
        return put(p), Vector((u, v, seed)), {}
    b.sheet(fn, 5, ns + nh, line)


# x, y, then fronds: foot offset, head position, radius, breaking side
BIG_L = [((.05, 0), (-.50, 1.55), .34, 1), ((.10, 0), (.02, 1.42), .16, 1), ((.12, 0), (.36, 1.02), .31, 1), ((.06, 0), (-.06, .72), .27, 1), ((.02, 0), (-1.02, 1.12), .10, -1), ((.0, 0), (-.46, .86), .13, 1), ((.12, 0), (.34, 1.30), .11, -1), ((.2, 0), (.92, .62), .14, 1), ((.0, 0), (-.34, .50), .10, 1)]
BIG_R = [((0, 0), (.40, 1.42), .30, -1), ((0, 0), (-.18, .98), .24, -1), ((.05, 0), (.52, .80), .15, 1), ((0, 0), (-.52, .52), .16, -1), ((.05, 0), (.12, 1.55), .10, -1), ((0, 0), (.16, .55), .13, 1)]
PLANTS = [(-8.0, 1.3, 1.1, BIG_R), (-2.75, .05, 1.38, BIG_L), (2.80, .40, 1.28, BIG_R), (6.9, 4.2, .6, BIG_L)]
for x, y, k in ((-1.75, 3.35, .62), (1.25, 3.75, .70), (.45, 3.95, .45), (2.3, 2.9, .5), (-2.7, 2.9, .5), (-.95, 2.2, .34), (1.7, -.35, .42), (-1.75, -.45, .50), (-2.35, -.3, .36), (2.55, -.1, .38), (-3.6, 2.3, .55)):
    PLANTS.append((x, y, k, [((rnd.uniform(-.1, .1), 0), (rnd.uniform(-.5, .5) + (h - 1) * .42, rnd.uniform(.32, 1.0)), rnd.uniform(.26, .42), rnd.choice((-1, 1))) for h in range(rnd.choice((2, 3, 3)))]))
for x, y, k, fronds in sorted(PLANTS, key=lambda p: -p[1]):
    org = Vector((x, y, g(x, y) - .04))
    for n, (bs, hd, R, side) in enumerate(sorted(fronds, key=lambda f: f[2] > .2)):
        wave(org + Vector((0, -.03 * n, 0)), rnd.uniform(-.18, .18), Vector(bs) * k, Vector(hd) * k, R * k, side, .12, .10 * k * (R / .3) ** .5)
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
export('altar', dict(kind='diorama', tris=sum(tri.values()), parts=tri, posts=posts, tufts=tufts, scars=scars, radius=2.6), uv=True)
