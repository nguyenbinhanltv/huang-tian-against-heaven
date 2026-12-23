"""The hero's three weapons, shared by weapons.py (game models) and arms.py (pictures). Blades point +Z, the grip is at the origin, the broad face looks along Y.
Reference shots: weapon-table (162 to 166 s) for shapes and lengths, great-blade (124.6 to 126.8 s) for the size in the hand."""
from htlib import *

S, G, L = hexc('#b9bec6'), hexc('#a67c3c'), hexc('#2a1712')


def blade(b, z0, z1, w, t, mat, col, tip=.10, taper=.8, wave=0.0, edge=1.25):
    """Diamond-section straight blade with bright edges."""
    n = 14; m = b.mat(mat); rows = []
    for i in range(n + 1):
        k = i / n; z = lerp(z0, z1 - tip, k); ww = w * lerp(1, taper, k); x = wave * math.sin(k * 9)
        rows.append([b.vert((x + ww, 0, z), Vector(col) * edge), b.vert((x, t, z), Vector(col) * .72), b.vert((x - ww, 0, z), Vector(col) * edge), b.vert((x, -t, z), Vector(col) * .72)])
    for a, c in zip(rows, rows[1:]):
        for i in range(4):
            j = (i + 1) % 4; b.face((a[i], a[j], c[j], c[i]), m)
    e = b.vert((0, 0, z1), Vector(col) * edge)
    for i in range(4):
        b.face((rows[-1][i], rows[-1][(i + 1) % 4], e), m)
    b.face(tuple(reversed(rows[0])), m)


def grip(b, z0, z1, r, col, wrap):
    n = 12
    b.tube([(0, 0, lerp(z0, z1, i / n)) for i in range(n + 1)], [r * (1.12 if i % 2 else .95) for i in range(n + 1)], [Vector(col) * (1.5 if i % 2 else .8) for i in range(n + 1)], {}, wrap, 8, flat=.8)


def curl(cx, cz, r, a0, turns, n=16):
    """A cloud scroll: a spiral that winds in to its centre."""
    return [(cx + r * (1 - .86 * k) * math.cos(a0 + turns * TAU * k), cz + r * (1 - .86 * k) * math.sin(a0 + turns * TAU * k)) for k in (i / n for i in range(n + 1))]


def relief(b, pts, y, rad, col, mat, sides=5):
    """The same line raised on both faces."""
    n = len(pts) - 1
    for s in (1, -1): b.tube([(x, s * y, z) for x, z in pts], [rad * (.55 + .45 * math.sin(math.pi * min(1, .15 + i / n))) for i in range(n + 1)], col, {}, mat, sides, flat=.8)


def slab(b, rows, mat, m2=None):
    """Loft of flat six-sided sections: (z, left x, right x, half thickness, edge colour, face colour)."""
    m = b.mat(mat); out = []
    for z, l, r, t, ce, cf in rows:
        c, h = (l + r) / 2, (r - l) / 2; q = [(r, 0, ce), (c + h * .62, t, cf), (c - h * .62, t, cf), (l, 0, ce), (c - h * .62, -t, cf), (c + h * .62, -t, cf)]
        out.append([b.vert((x, y, z), Vector(k)) for x, y, k in q])
    for a, d in zip(out, out[1:]):
        for i in range(6): j = (i + 1) % 6; b.face((a[i], a[j], d[j], d[i]), m)
    b.face(tuple(reversed(out[0])), m); b.face(tuple(out[-1]), m)


def jian(b, M):
    blade(b, .13, 1.12, .024, .0065, M['steel'], S)
    grip(b, -.13, .10, .014, L, M['wrap'])
    b.tube([(-.085, 0, .155), (-.06, 0, .118), (0, 0, .112), (.06, 0, .118), (.085, 0, .155)], [.006, .015, .020, .015, .006], G, {}, M['bronze'], 8, flat=.7)
    b.blob((0, 0, .118), (.030, .018, .026), G * 1.2, {}, M['bronze'], 12, 8)
    b.tube([(.026 * math.cos(a * TAU / 14), 0, -.160 + .026 * math.sin(a * TAU / 14)) for a in range(15)], .0075, G, {}, M['bronze'], 6)
    for s in (1, -1): b.tube([(0, s * .0072, .20), (0, s * .0062, .55), (0, s * .0055, .92)], [.0016, .0024, .0005], hexc('#9a7bff'), {}, M['rune'], 4)
    return dict(tip=1.12, base=.16, kind='sword')


def cleaver(b, M):
    """Great blade: a silver carved root, then a long dark-red body with flame-shaped barbs, 2.4 m from end to end."""
    rn = random.Random(17); red, hot, dark = hexc('#2e1413'), hexc('#56241d'), hexc('#1a0e0f')
    silver, pale, iron = hexc('#5a5550'), hexc('#a39a8c'), hexc('#262321')
    mid = lambda z: -.150 * max(0, (z - 1.05) / .9) ** 2.1  # the last third bends back like a flame
    env = lambda z: (.112 + .022 * math.sin((z - .66) * 4.2)) * (1 - max(0, (z - 1.30) / .67) ** 1.5) + .004
    rows, n = [], 84
    for i in range(n + 1):
        z = lerp(.66, 1.95, i / n); e, c = env(z), mid(z); wob = lambda q: 1 + .30 * noise.noise(Vector((z * 8.5, q, 0))) + .16 * noise.noise(Vector((z * 27, q, 3)))
        t = (.017 + .011 * ridged((z * 8, 3, 1), 3)) * (1 - .8 * max(0, z - 1.35) / .6); v = .8 + .6 * noise.noise(Vector((z * 13, 2, 5)))
        rows.append((z, c - e * .86 * wob(1), c + e * .86 * wob(7), t, lerp(red, hot, .3 + .5 * v), lerp(dark, red, v)))
    slab(b, rows, M['vine'])
    def tongue(z, s, reach, ln, th, col):
        """A flat lick of flame: it leaves the middle, bows outward and curls toward the tip."""
        ps, k_ = [], 9
        for q in range(k_ + 1): k = q / k_; zz = z + ln * k; ps.append((mid(zz) + s * (env(z) * .18 + reach * math.sin(k * 1.75) ** 1.25), zz))
        m = b.mat(M['vine'])
        for f in (1, -1):
            row = []
            for q, (x, zz) in enumerate(ps):
                k = q / k_; a, d = ps[max(0, q - 1)], ps[min(k_, q + 1)]; tx, tz = d[0] - a[0], d[1] - a[1]; l = math.hypot(tx, tz); w = .030 * (1 - k) ** .7 * (.55 + 1.6 * k * (1 - k) + .3) + .0006; nx, nz = tz / l * w, -tx / l * w; h = f * (th + .010 * (1 - k)); cc = lerp(col, hot * 1.25, k * .8)
                row.append([b.vert((x - nx, f * th * .3, zz - nz), cc * .7), b.vert((x, h, zz), cc), b.vert((x + nx, f * th * .3, zz + nz), cc * .85)])
            for a, d in zip(row, row[1:]):
                for g in range(2): q4 = (a[g], a[g + 1], d[g + 1], d[g]); b.face(q4 if f < 0 else tuple(reversed(q4)), m)
    z = .69
    while z < 1.70:
        for s in (1, -1):
            zz = z + rn.uniform(-.035, .035); tongue(zz, s, env(zz) * rn.uniform(.95, 1.42), rn.uniform(.15, .27) * (1 - .35 * max(0, zz - 1.2)), .021, lerp(red, hot, rn.uniform(0, .6)))
            if rn.random() < .7: tongue(zz + .04, s, env(zz) * rn.uniform(.35, .7), rn.uniform(.12, .20), .027, lerp(dark, red, rn.uniform(.5, 1)))
        z += rn.uniform(.075, .125)
    # The carved root.
    slab(b, [(.27, -.098, .098, .020, silver, iron), (.29, -.118, .118, .026, pale, iron), (.44, -.122, .122, .026, silver, iron), (.60, -.126, .126, .026, silver, iron), (.70, -.120, .120, .024, pale, iron), (.725, -.085, .085, .018, silver, iron)], M['steel'])
    for x in (-.016, 0, .016): relief(b, [(x, .30), (x, .50), (x, .71)], .027, .0048, pale, M['steel'])
    for s in (1, -1):
        relief(b, [(s * .030, .315), (s * .058, .40), (s * .100, .50)], .027, .0085, pale, M['steel']); relief(b, [(s * .100, .33), (s * .070, .42), (s * .036, .53)], .029, .0085, pale, M['steel'])
        for cx, cz, r, a0, tr in ((.064, .335, .026, 0, 1.4), (.100, .372, .017, 2, 1.2), (.050, .445, .021, 4, 1.3), (.104, .450, .017, 5, 1.2), (.080, .560, .033, 1.2, 1.6), (.044, .600, .021, 3, 1.3), (.098, .640, .024, 5, 1.4), (.052, .670, .022, .6, 1.3), (.104, .520, .013, 2, 1.1), (.044, .545, .013, 0, 1.1)): relief(b, [(s * x, z) for x, z in curl(cx, cz, r, a0, tr)], .027, .0046, pale, M['bronze'])
    # Two combs of thorns between the blade and the grip.
    for z, w in ((.245, .135), (.165, .150)):
        b.box((0, 0, z), (w * 1.5, .046, .030), silver, {}, M['bronze'], bevel=.3)
        for s in (1, -1):
            b.tube([(s * w * .70, 0, z), (s * w * .95, 0, z + .012), (s * w * 1.28, 0, z - .006)], [.016, .011, .001], pale, {}, M['bronze'], 6)
            for q in (.35, .62): relief(b, [(s * w * q + x, z + d) for x, d in curl(0, 0, .017, 2 * q, 1.1)], .025, .0040, pale, M['bronze'])
    b.tube([(0, 0, .13), (0, 0, .28)], [.030, .036], iron, {}, M['steel'], 10, flat=.7)
    grip(b, -.36, .13, .0175, hexc('#33241f'), M['wrap'])
    for z in (-.37, -.10, .115): b.tube([(0, 0, z - .016), (0, 0, z), (0, 0, z + .016)], [.021, .026, .021], silver, {}, M['bronze'], 10)
    b.tube([(0, 0, -.455), (0, 0, -.44), (0, 0, -.40), (0, 0, -.37)], [.010, .030, .022, .018], pale, {}, M['bronze'], 10)
    return dict(tip=1.92, base=.95, kind='great')


def thorn(b, M):
    """Blood-vine spear: a twisted dark shaft wrapped in a living vine, twig prongs, and a long narrow red blade. 2.5 m."""
    rn = random.Random(23); bark, vine, red, pale = hexc('#2c1a15'), hexc('#4c1a15'), hexc('#5a1814'), hexc('#a08a84')
    n = 40; zs = [lerp(-.90, .98, i / n) for i in range(n + 1)]; sway = lambda z: (.010 * math.sin(z * 5.1), .008 * math.cos(z * 4.3))
    b.tube([(*sway(z), z) for z in zs], [.0165 * (1 + .22 * noise.noise(Vector((z * 16, 0, 0)))) for z in zs], [bark * (1 + .6 * noise.noise(Vector((z * 23, 3, 0)))) for z in zs], {}, M['wrap'], 8)
    m = 64; vz = [lerp(-.30, 1.02, i / m) for i in range(m + 1)]
    b.tube([(sway(z)[0] + .0215 * math.cos(z * 15), sway(z)[1] + .0215 * math.sin(z * 15), z) for z in vz], [.0062 * min(1, 3.2 * i / m + .1) for i in range(m + 1)], vine, {}, M['vine'], 5)
    b.tube([(0, 0, -.98), (0, 0, -.94), (0, 0, -.88)], [.003, .024, .018], hexc('#6d5a3a'), {}, M['bronze'], 8)
    b.tube([(0, 0, .93), (0, 0, .97), (0, 0, 1.02)], [.020, .029, .019], hexc('#6d5a3a'), {}, M['bronze'], 10)
    rows, k_ = [], 40  # the blade leans to one side, widest a third of the way up
    for i in range(k_ + 1):
        k = i / k_; z = lerp(1.0, 1.60, k); w = .034 * math.sin(math.pi * (.22 + .78 * k)) ** .8 + .0015; c = .030 * k * k; e = pale if k > .12 else red
        rows.append((z, c - w * (1 + .16 * noise.noise(Vector((z * 30, 0, 0)))), c + w * .85, .0095 * (1 - .85 * k) + .001, lerp(red, e, .8), red * (.75 + .5 * noise.noise(Vector((z * 17, 4, 0))))))
    slab(b, rows, M['vine'])
    for s, a, ln in ((1, .5, .30), (-1, .7, .24), (1, 1.1, .17), (-1, 1.3, .20)):  # twigs that sweep back from the socket
        x = lambda k: s * (.016 + ln * .42 * k ** .8); pts = [(x(k), .010 * math.sin(k * 4 + a), .955 + .02 * a - ln * k * (1 - .15 * k)) for k in (i / 7 for i in range(8))]
        b.tube(pts, [.0085 * (1 - .85 * i / 7) for i in range(8)], [lerp(vine, pale, .5 * i / 7) for i in range(8)], {}, M['vine'], 5)
        p = pts[4]; b.tube([p, (p[0] + s * .022, p[1] + .012, p[2] + .022), (p[0] + s * .030, p[1] + .014, p[2] + .050)], [.0048, .0035, .0006], vine, {}, M['vine'], 4)
    for i in range(9):  # torn red petals round the foot of the blade
        a = i * 2.4; u = Vector((math.cos(a), math.sin(a) * .5, 0)); l = rn.uniform(.10, .19); z = 1.01 + .012 * i; w = rn.uniform(.012, .020)
        b.sheet(lambda q, v, u=u, l=l, z=z, w=w, a=a: (tuple(u * (.012 + l * .42 * v ** 1.3) + Vector((-u.y, u.x, 0)) * (q - .5) * 2 * w * math.sin(math.pi * min(1, .18 + v * .82)) + Vector((0, 0, z + l * v * (1 - .25 * v)))), lerp(red, hexc('#b8372a'), v * .7), {}), 2, 6, M['petal'])
    return dict(tip=1.60, base=1.0, kind='polearm')


def materials():
    """Every roughness differs on purpose: the optimiser merges materials that only differ by name."""
    return dict(steel=material('steel', .22, .95), bronze=material('bronze', .42, .9), wrap=material('wrap', .9), rune=material('rune', .5, emissive=hexc('#b48cff'), strength=6), vine=material('vine', .48, .25), petal=material('petal', .66, double=True))
