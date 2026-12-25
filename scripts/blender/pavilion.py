"""The pavilion where the climb ends: leaning stone columns, a carved eave and a railing of frets, all of it dark before a huge planet. Reference: 219 to 224 s.
The hero sits at the origin. Blender +Y is the far side from the game camera, +X is screen right. The camera stands at about (-1.5, -5.8, .6) and looks up by 16 degrees; every mass below was placed from its measured edge in that frame.
What hangs carries its freedom in the uv: u = how far it may swing, v = a random number."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(219)
# every roughness differs on purpose: the optimiser merges materials that only differ by name
stone = material('stone', .93); wood = material('wood', .86); leaf = material('leaf', .9, double=True)
tri = {}
GREY, PALE, DARK = hexc('#7a7880'), hexc('#a3a1a9'), hexc('#4b4a51')
OAK, WORN, SOOT = hexc('#5b5457'), hexc('#857b79'), hexc('#413d42')
N = lambda x, y, z=0.0: noise.noise(Vector((x, y, z)))
rnd = random.Random(7)

# ---- columns: foot (x, y), head (x, y), radius. They lean in toward the middle of the roof. ----
TOP = 5.35
COLUMNS = [((-5.75, 1.0), (-5.05, .9), .42), ((-2.55, 3.4), (-2.5, 3.2), .30), ((2.0, 3.7), (1.62, 3.4), .31), ((1.52, -.60), (1.04, -.65), .36)]
b = Builder(); b.uv = []


def column(foot, head, r, seed):
    """A drum base, a shaft with flakes gone and a scar or two, and a cushion under the brackets."""
    prof = [(-.06, 1.52), (.0, 1.55), (.10, 1.62), (.22, 1.60), (.32, 1.42), (.38, 1.20), (.41, 1.26), (.47, 1.24), (.50, 1.03)] + [(.5 + (TOP - 1.0) * k / 26, 1.0 - .10 * k / 26) for k in range(1, 27)] + [(TOP - .44, .92), (TOP - .40, 1.10), (TOP - .33, 1.14), (TOP - .28, .98), (TOP, .96)]
    rings = []
    for z, k in prof:
        t = z / TOP; c = Vector((lerp(foot[0], head[0], t), lerp(foot[1], head[1], t), z)); shaft = smooth(.5, .7, z) * (1 - smooth(TOP - .6, TOP - .45, z))
        def rad(th, z=z, shaft=shaft):
            p = Vector((math.cos(th) * 1.1, math.sin(th) * 1.1, z * .55 + seed * 5)); flake = smooth(.18, .42, noise.noise(p * 1.7)); return 1 + .035 * fbm(p * 3, 3) - .075 * flake * shaft + .012 * math.cos(16 * th) * shaft
        def col(th, z=z):
            p = Vector((math.cos(th), math.sin(th), z * .5 + seed * 3)); return DARK.lerp(GREY, .55 + .5 * noise.noise(p * 1.3)).lerp(PALE, .5 * smooth(.1, .5, noise.noise(p * 3.1)))
        rings.append(dict(c=c, rx=r * k, ry=r * k, w={}, rad=rad, col=col))
    b.loft(rings, stone, 28, (False, True), jitter=.16)


for i, (f, h, r) in enumerate(COLUMNS): column(f, h, r, i + 1)

# ---- the floor: worn flags inside the ring of columns, broken off where the pavilion ends ----
m = b.mat(stone); nx, ny = 64, 56; grid = []
for j in range(ny + 1):
    row = []
    for i in range(nx + 1):
        x, y = lerp(-9, 6.5, i / nx), lerp(-7.5, 4.6, j / ny); cell = (math.floor(x / 1.15 + .5 * (math.floor(y / .8) % 2)), math.floor(y / .8)); fx = (x / 1.15 + .5 * (cell[1] % 2)) % 1; fy = (y / .8) % 1; seam = 1 - min(smooth(0, .07, min(fx, 1 - fx)), smooth(0, .09, min(fy, 1 - fy)))
        lift = .022 * N(cell[0] * 3.7, cell[1] * 5.1) + .012 * N(x * 2.3, y * 2.3); edge = smooth(4.05, 4.5, y + .16 * N(x * 1.7, 3)); z = lift - .030 * seam - 1.4 * edge
        row.append(b.vert((x, y, z), DARK.lerp(GREY, .5 + .45 * N(cell[0] * 1.9, cell[1] * 2.3, 4) + .25 * N(x, y, 9)) * (1 - .55 * seam), {}))
    grid.append(row)
for j in range(ny):
    for i in range(nx): b.face((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]), m)
b.uv += [(0, 0)] * (len(b.v) - len(b.uv)); b.ao(12, 1.0, .75); b.build('pavilion_stone', 44); tri['stone'] = b.tris

# ---- woodwork ---------------------------------------------------------------------------------
b = Builder(); b.uv = []


def bar(p, q, w, h, col=OAK, sag=0.0):
    """A squared timber from p to q."""
    p, q = Vector(p), Vector(q); d = q - p; n = max(1, int(d.length / .9)); up = Vector((0, 0, 1)) if abs(d.normalized().z) < .9 else Vector((0, 1, 0)); s = d.cross(up).normalized() * w / 2; u = s.cross(d).normalized() * h / 2; m = b.mat(wood); rows = []
    for k in range(n + 1):
        t = k / n; c = p + d * t - Vector((0, 0, sag * 4 * t * (1 - t))); worn = .5 + .5 * noise.noise(c * 2.3); rows.append([b.vert(c + a, col.lerp(WORN, .55 * worn * (1 if a.z > 0 else .4)), {}) for a in (s + u, u - s, -s - u, s - u)])
    for a, e in zip(rows, rows[1:]):
        for i in range(4): j = (i + 1) % 4; b.face((a[i], e[i], e[j], a[j]), m)
    b.face(tuple(rows[0]), m); b.face(tuple(reversed(rows[-1])), m)


def between(i, j, z, inset=.0):
    """Points on the two columns at a height, moved toward each other by the shaft."""
    out = []
    for f, h, r in (COLUMNS[i], COLUMNS[j]): t = z / TOP; out.append(Vector((lerp(f[0], h[0], t), lerp(f[1], h[1], t), z)))
    d = (out[1] - out[0]).normalized(); return out[0] + d * inset, out[1] - d * inset


# One link of the fret, in a cell one unit wide and one high: a hooked key, turned over in every other cell.
KEY = [((0, 0), (0, .62)), ((0, .62), (.34, .62)), ((.34, .62), (.34, .30)), ((.34, .30), (.18, .30)), ((.66, .38), (.66, .70)), ((.66, .70), (.82, .70)), ((1, 1), (1, .38)), ((1, .38), (.66, .38)), ((.34, 1), (.34, .82)), ((.34, .82), (1, .82)), ((0, .16), (.66, .16)), ((.66, .16), (.66, 0))]


def railing(p, q):
    """Hand rail, a band with small posts, and two courses of frets below it."""
    d = q - p; L = d.length; at = lambda s, z: p + d * (s / L) + Vector((0, 0, z - p.z)); n = max(1, round(L / 1.52)); W = L / n
    bar(at(0, .99), at(L, .99), .15, .085, WORN); bar(at(0, .82), at(L, .82), .09, .055); bar(at(0, .17), at(L, .17), .10, .07); bar(at(0, .05), at(L, .05), .07, .04, SOOT)
    for k in range(n + 1):
        s = min(L - .05, max(.05, k * W)); bar(at(s, 0), at(s, 1.10), .11, .11); b.blob(at(s, 1.15), (.075, .075, .085), WORN, {}, wood, 8, 6)
        if k < n:
            for f in (.25, .5, .75): bar(at(s + W * f, .82), at(s + W * f, .99), .05, .05); b.blob(at(s + W * f, .905), (.055, .04, .055), OAK, {}, wood, 7, 5)
            cols = 4; cw, ch = (W - .10) / cols, .305
            for r in range(2):
                for c in range(cols):
                    x0, z0, turn = s + .05 + c * cw, .19 + r * ch, (c + r) % 2
                    for (x, z), (x2, z2) in KEY:
                        if turn: x, x2 = 1 - x, 1 - x2
                        bar(at(x0 + x * cw, z0 + z * ch), at(x0 + x2 * cw, z0 + z2 * ch), .032, .028)


def eave(i, j, drop, seed):
    """Two beams with a frieze between them, and a carved apron below that comes down along the columns in steps, like the edge of a torn leaf."""
    a, c = between(i, j, 4.95, .22); d = c - a; L = d.length; hi = lambda s, z: a + d * (s / L) + Vector((0, 0, z - 4.95))
    bar(hi(-.3, 5.42), hi(L + .3, 5.42), .30, .30, SOOT); bar(hi(-.1, 4.98), hi(L + .1, 4.98), .16, .16)
    bar(hi(-.1, 5.16), hi(L + .1, 5.16), .03, .30, SOOT); n = round(L / .55)
    for k in range(n + 1): s = L * k / n; bar(hi(s, 5.02), hi(s, 5.30), .07, .10); b.blob(hi(s, 5.15), (.12, .05, .10), OAK, {}, wood, 8, 5)
    m = b.mat(wood); nu = round(L / .055); prev = None; back = d.cross(Vector((0, 0, 1))).normalized() * .03
    for k in range(nu + 1):
        t = k / nu; side = abs(2 * t - 1); lobes = .5 + .5 * math.cos(t * L * 8.2 + seed); fall = .13 + drop * side ** 4.2 + .11 * lobes + .16 * side ** 2 * max(0, N(t * L * 3.4, seed)) + .05 * N(t * L * 9, seed, 3)
        if .30 < side < .36 and N(t * 9, seed) > 0: fall *= .5
        s = t * L; row = [b.vert(hi(s, 4.94 - q * fall) + e, OAK.lerp(SOOT, .5 + .5 * N(s * 5, q * 4, seed)), {}) for q in (0, .5, 1) for e in (back, -back)]
        if prev:
            for q in (0, 2): b.face((prev[q], prev[q + 2], row[q + 2], row[q]), m); b.face((prev[q + 1], row[q + 1], row[q + 3], prev[q + 3]), m)
            b.face((prev[4], prev[5], row[5], row[4]), m)
        prev = row
    for end, dirn in ((0, 1), (L, -1)):  # brackets under the beam, three arms one over the other
        for q in range(3): bar(hi(end, 4.52 + .16 * q), hi(end + dirn * (.26 + .20 * q), 4.62 + .16 * q), .12, .10); b.blob(hi(end + dirn * (.28 + .20 * q), 4.64 + .16 * q), (.09, .09, .06), WORN, {}, wood, 7, 5)


for i, j in ((0, 1), (1, 2)): p, q = between(i, j, .5, COLUMNS[i][2] * .9); p.z = q.z = 0; railing(p, q)
eave(0, 1, 1.05, 1.3); eave(1, 2, .85, 4.1); eave(2, 3, .7, 7.7)
# rafters run together above the hero; the ceiling between them is a dark cone
APEX = Vector((-1.4, -1.2, 7.4)); m = b.mat(wood); ring = [Vector((-5.4, .9, 5.55)), Vector((-2.5, 3.45, 5.55)), Vector((1.75, 3.65, 5.55)), Vector((2.3, -.6, 5.55)), Vector((1.6, -6.4, 5.55)), Vector((-4.9, -6.4, 5.55))]
for p, q in zip(ring, ring[1:] + ring[:1]):
    ks = [b.vert(v, SOOT * .8, {}) for v in (p, q, APEX)]; b.face((ks[0], ks[2], ks[1]) if (q - p).cross(APEX - p).z > 0 else tuple(ks), m)
    for k in range(6): v = p.lerp(q, k / 6); bar(v - Vector((0, 0, .05)), v.lerp(APEX, .86) - Vector((0, 0, .05)), .09, .12, SOOT if k else OAK)
# a second roof over the first: what light leaks under an edge stays between the two
OVER = APEX + Vector((0, 0, .8)); eaves = [v + (v - Vector((-1.4, -1.2, v.z))).normalized() * .9 + Vector((0, 0, .15)) for v in ring]
for p, q in zip(eaves, eaves[1:] + eaves[:1]):
    for up in (1, -1): ks = [b.vert(v, SOOT * .8, {}) for v in (p, q, OVER)]; b.face(tuple(ks) if ((q - p).cross(OVER - p).z > 0) == (up > 0) else (ks[0], ks[2], ks[1]), m)
# a boarded wall closes the pavilion on the right: the frame ends in it
for k in range(9): x = 1.62 + .42 * k; bar((x, -.62 - .10 * k, -.1), (x - .30, -.66 - .10 * k, 6.2), .43, .07, SOOT * (.7 + .5 * rnd.random()))
for up in (1, -1): ks = [b.vert(v, SOOT * .5, {}) for v in ((1.3, -.58, -.2), (5.6, -1.6, -.2), (5.4, -1.6, 6.4), (1.0, -.58, 6.4))]; b.face(tuple(ks[::up]), m)
for z in (.9, 2.6, 4.3): bar((1.4, -.74, z), (5.4, -1.7, z), .10, .14, SOOT)
# where he sits: a plank on two carved ends, and a low table with a cup beside him
bar((-.72, .02, .43), (.84, .06, .43), .46, .075, WORN); bar((-.70, -.2, .37), (.82, -.16, .37), .04, .06); bar((-.52, .02, 0), (-.52, .02, .40), .34, .10); bar((.66, .06, 0), (.66, .06, .40), .34, .10)
b.uv += [(0, 0)] * (len(b.v) - len(b.uv))

# ---- what hangs: chains with a bell at the end, and three lamps that went out long ago ----
def hang(top, length, bell, seed):
    pts = [top + Vector((.02 * math.sin(k * 1.7 + seed), 0, -length * k / 7)) for k in range(8)]; first = len(b.v); b.tube(pts, .011, SOOT, {}, wood, 4)
    for k in range(1, 7, 2): b.blob(pts[k], (.026, .026, .04), OAK, {}, wood, 6, 4)
    if bell: c = pts[-1]; b.loft([dict(c=c + Vector((0, 0, z)), rx=r, ry=r, col=WORN, w={}) for z, r in ((.02, .012), (0, .045), (-.05, .062), (-.12, .075), (-.15, .10))], wood, 9, (True, True))
    v = rnd.random()
    for k in range(first, len(b.v)): b.uv.append((min(1, max(0, (top.z - b.v[k].z) / 1.6)), v))


for i, j, t, l, bell in ((1, 2, .10, .95, 1), (1, 2, .22, .55, 0), (1, 2, .27, .72, 1), (1, 2, .80, .60, 0), (0, 1, .86, .80, 1), (0, 1, .70, .40, 0), (2, 3, .35, .9, 1)): p, q = between(i, j, 4.75, .2); hang(p.lerp(q, t), l, bell, i + t * 9)
b.build('pavilion_wood', 40); tri['wood'] = b.tris

# ---- creepers on the far right column, and the thicket that blackens the right edge of the frame ----
b = Builder(); b.uv = []


def leafy(p, size, v, free):
    """One leaf: two triangles folded along the middle."""
    d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1.2, .3))).normalized(); s = d.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), .3))).normalized(); m = b.mat(leaf); c = hexc('#2c2c3a').lerp(hexc('#5d5870'), rnd.random()); w = size * .34; fold = d.cross(s) * w * .5
    k = [b.vert(q, c * f, {}) for q, f in ((p, .7), (p + d * size * .45 + s * w + fold, 1), (p + d * size, .9), (p + d * size * .45 - s * w + fold, 1))]; b.face((k[0], k[1], k[2]), m); b.face((k[0], k[2], k[3]), m); b.uv += [(free * .5, v), (free * .8, v), (free, v), (free * .8, v)]


def creeper(pts, r, leaves, size):
    first = len(b.v); b.tube(pts, [r * (1 - .7 * k / (len(pts) - 1)) for k in range(len(pts))], hexc('#2a2630'), {}, leaf, 5); b.uv += [(0, 0)] * (len(b.v) - first)
    for _ in range(leaves): t = rnd.random() * (len(pts) - 1.001); k = int(t); leafy(pts[k].lerp(pts[k + 1], t - k), size * rnd.uniform(.6, 1.3), rnd.random(), .5)


f, h, r = COLUMNS[2]
for s in range(4):
    a0 = s * 1.7 + 3.6; pts = []
    for k in range(15): t = .30 + .72 * k / 14; a = a0 + 1.5 * t + .5 * N(t * 3, s); q = r * 1.08; pts.append(Vector((lerp(f[0], h[0], t) + q * math.cos(a), lerp(f[1], h[1], t) + q * math.sin(a), t * TOP)))
    creeper(pts, .026, 46, .13)
for s in range(6): x = lerp(.5, 1.75, s / 5); creeper([Vector((x + .05 * math.sin(k + s), 3.35 - .05 * s, 4.9 - k * (.13 + .05 * (s % 3)))) for k in range(6)], .012, 16, .11)
# close by, on the right: broken rock and dry branches, seen only as an edge against the sky
for x, y, z, sx, sz, s in ((1.75, -2.3, .10, .62, .66, 3), (1.35, -1.55, .06, .40, .50, 5), (2.3, -1.8, .5, .8, 1.15, 8), (1.10, -.95, .02, .26, .46, 11)): first = len(b.v); b.blob((x, y, z), (sx, .6, sz), hexc('#17151c'), {}, leaf, 14, 10, lambda d, s=s: .72 + .55 * ridged(d * 1.3 + Vector((s, 0, 0)), 3)); b.uv += [(0, 0)] * (len(b.v) - first)
for s in range(11):
    p = Vector((lerp(1.0, 2.3, s / 10), -1.75 + .5 * N(s * 1.3, 2), .30 + .3 * N(s, 7))); d = Vector((rnd.uniform(-.75, .15), rnd.uniform(-.2, .2), 1)).normalized(); pts = [p]
    for k in range(7): d = (d + Vector((rnd.uniform(-.35, .3), rnd.uniform(-.15, .15), rnd.uniform(-.2, .1)))).normalized(); pts.append(pts[-1] + d * .17)
    creeper(pts, .022, 13, .17)
b.build('pavilion_growth', 60); tri['growth'] = b.tris
export('pavilion', dict(kind='diorama', tris=sum(tri.values()), parts=tri, seat=[0, .47, 0], radius=.6), uv=True)
