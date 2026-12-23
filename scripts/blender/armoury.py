"""The hero's weapons in the parts they are forged from, shared by weapons.py (game models) and arms.py (pictures).
A weapon points +Z with the hand at the origin and its broad face along Y. Blades and guards start at the collar, where the grip ends; pommels hang from the butt.
Reference: the forge at 162 to 167 s for names, shapes and lengths, great-blade (124.6 to 126.8 s) for the size in the hand."""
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

# Where a weapon's parts meet, how big a guard and a pommel sit on it, and how thick its grip is.
MOUNT = dict(jian=dict(collar=.112, butt=-.135, k=1.0, r=.014), cleaver=dict(collar=.13, butt=-.36, k=2.2, r=.0175), thorn=dict(collar=.93, butt=-.885, k=1.15, r=.0165))


def move(b, dz, k=1.0):
    """Shift along the weapon, then scale about the new origin."""
    for v in b.v: v.z += dz; v *= k


def lick(b, pts, wide, t, mat, edge, face):
    """A flat piece that follows a line in the plane of the blade: `wide` is its half width at each point, `t` its half thickness."""
    m = b.mat(mat); n = len(pts) - 1; rows = []; g = lambda a, i: a[i] if isinstance(a, (list, tuple)) else a
    for i, (x, z) in enumerate(pts):
        a, d = pts[max(0, i - 1)], pts[min(n, i + 1)]; tx, tz = d[0] - a[0], d[1] - a[1]; l = math.hypot(tx, tz) or 1; w = g(wide, i); nx, nz = tz / l * w, -tx / l * w; h = g(t, i); wob = 1 + .5 * noise.noise(Vector((x * 23, z * 23, 1)))
        rows.append([b.vert((x + nx, 0, z + nz), Vector(edge) * wob), b.vert((x, h, z), Vector(face) * wob), b.vert((x - nx, 0, z - nz), Vector(edge) * wob), b.vert((x, -h, z), Vector(face) * wob)])
    for a, d in zip(rows, rows[1:]):
        for i in range(4): j = (i + 1) % 4; b.face((a[i], a[j], d[j], d[i]), m)
    b.face(tuple(reversed(rows[0])), m); b.face(tuple(rows[-1]), m)


def arc(cx, cz, r, a0, a1, n=18, sx=1.0):
    return [(cx + sx * r * math.cos(lerp(a0, a1, i / n)), cz + r * math.sin(lerp(a0, a1, i / n))) for i in range(n + 1)]


# ---- blades: each belongs to one weapon ---------------------------------------------------------
def iron_blade(b, M):
    blade(b, .13, 1.12, .024, .0065, M['steel'], S)
    for s in (1, -1): b.tube([(0, s * .0072, .20), (0, s * .0062, .55), (0, s * .0055, .92)], [.0016, .0024, .0005], hexc('#9a7bff'), {}, M['rune'], 4)
    move(b, -.112); return 1.0


def moat_blade(b, M):
    """[ref 162.6 s] A long sabre in tarnished gold: the edge underneath, a notched false edge near the point."""
    gold, pale, dark = hexc('#7d6a42'), hexc('#dccb9c'), hexc('#4a3f28'); rows, n = [], 72
    for i in range(n + 1):
        k = i / n; z = 1.39 * k; bow = -.030 * math.sin(math.pi * k) + .012 * k; w = .036 - .004 * k; back = .026 * (1 - .15 * k); wob = noise.noise(Vector((z * 21, 1, 0)))
        if k > .80: q = (k - .80) / .20; back = lerp(.034 + .008 * abs(math.sin(q * 15)) * (1 - q), -.026, q ** 1.5) + .003 * wob; w *= 1 - .20 * q ** 3
        rows.append((z, bow - w * (1 + .03 * wob), bow + max(back, -w + .002), .0085 * (1 - .75 * k) + .0008, lerp(pale, gold, .2 + .5 * abs(wob)), lerp(gold, dark, .5 + wob)))
    slab(b, rows, M['gilt'])
    for q in range(16):  # raised cloudwork down the first half
        z = .07 + q * .045; relief(b, [(x, zz) for x, zz in curl(.004 - .030 * math.sin(math.pi * z / 1.39), z, .013, q * 1.9, 1.2)], .0066 - .0016 * z, .0018, pale, M['gilt'], 4)
    b.tube([(0, 0, -.004), (0, 0, .03)], [.022, .026], dark, {}, M['bronze'], 8, flat=.6); return 1.39


def bone_blade(b, M):
    """Great blade: a silver carved root, then a long dark-red body with flame-shaped barbs, 2.4 m from end to end once fitted."""
    rn = random.Random(17); red, hot, dark = hexc('#331413'), hexc('#4f201b'), hexc('#1c0f10')
    silver, pale, iron = hexc('#5a5550'), hexc('#a39a8c'), hexc('#262321')
    mid = lambda z: -.150 * max(0, (z - 1.05) / .9) ** 2.1  # the last third bends back like a flame
    env = lambda z: (.112 + .022 * math.sin((z - .66) * 4.2)) * (1 - max(0, (z - 1.30) / .67) ** 1.5) + .004
    def teeth():
        """Torn edge: every tooth swells toward the point, then breaks off short."""
        out, z = [], .60
        while z < 1.86: l = rn.uniform(.075, .19); out.append((z, z + l, rn.uniform(.62, .98))); z += l * rn.uniform(.82, 1)
        return out
    m = b.mat(M['vine']); n, k_ = 150, 6
    for s in (1, -1):
        cut = teeth(); grid = {}
        for i in range(n + 1):
            z = lerp(.66, 1.93, i / n); q, amp = max(((z - a) / (d - a), h) for a, d, h in cut if a <= z < d) if any(a <= z < d for a, d, _ in cut) else (0, .6); reach = env(z) * (.60 + amp * q ** 1.7) + .003 * noise.noise(Vector((z * 60, s, 0)))
            for j in range(k_ + 1):
                u = j / k_; x = reach * u; zz = z + .075 * q * u ** 2.2 * env(z) / .13; r = ridged((x * 9 + 3 * s, zz * 7 - x * 9, 4), 4); h = (.040 * (1 - u ** 1.7) + .002) * (.42 + .85 * r) * (1 - .72 * smooth(1.2, 1.95, z)) * min(1, (1.98 - z) * 5); v = r + .25 * noise.noise(Vector((x * 40, zz * 40, 2)))
                c = lerp(dark, red, smooth(.25, .60, v)); c = lerp(c, hot, smooth(.55, .85, v)); c = lerp(c, hexc('#7a5650'), smooth(.80, 1.15, v + .35 * u ** 4))
                for f in (1, -1): grid[i, j, f] = b.vert((mid(zz) + s * x, f * h if j < k_ else 0, zz), c)
        for i in range(n):
            for j in range(k_):
                for f in (1, -1): q4 = (grid[i, j, f], grid[i, j + 1, f], grid[i + 1, j + 1, f], grid[i + 1, j, f]); b.face(q4 if f * s > 0 else tuple(reversed(q4)), m)
    # The carved root.
    slab(b, [(.27, -.098, .098, .020, silver, iron), (.29, -.118, .118, .026, pale, iron), (.44, -.122, .122, .026, silver, iron), (.60, -.126, .126, .026, silver, iron), (.70, -.120, .120, .024, pale, iron), (.725, -.085, .085, .018, silver, iron)], M['steel'])
    for x in (-.016, 0, .016): relief(b, [(x, .30), (x, .50), (x, .71)], .027, .0048, pale, M['steel'])
    for s in (1, -1):
        relief(b, [(s * .030, .315), (s * .058, .40), (s * .100, .50)], .027, .0085, pale, M['steel']); relief(b, [(s * .100, .33), (s * .070, .42), (s * .036, .53)], .029, .0085, pale, M['steel'])
        for cx, cz, r, a0, tr in ((.064, .335, .026, 0, 1.4), (.100, .372, .017, 2, 1.2), (.050, .445, .021, 4, 1.3), (.104, .450, .017, 5, 1.2), (.080, .560, .033, 1.2, 1.6), (.044, .600, .021, 3, 1.3), (.098, .640, .024, 5, 1.4), (.052, .670, .022, .6, 1.3), (.104, .520, .013, 2, 1.1), (.044, .545, .013, 0, 1.1)): relief(b, [(s * x, z) for x, z in curl(cx, cz, r, a0, tr)], .027, .0046, pale, M['bronze'])
    b.tube([(0, 0, .13), (0, 0, .28)], [.030, .036], iron, {}, M['steel'], 10, flat=.7)
    move(b, -.13); return 1.80


def warden_blade(b, M):
    """[ref 162.9 s] An axe head: a banded collar, a pierced crest above it, and a broad crescent below that curls into a horn."""
    ash, pale, dark = hexc('#77736c'), hexc('#cdc8ba'), hexc('#36332f')
    b.tube([(0, 0, z) for z in (0, .02, .025, .10, .105, .13, .135, .22, .23, .27)], [.034, .038, .030, .030, .040, .040, .030, .032, .042, .042], [pale if i % 4 < 2 else ash for i in range(10)], {}, M['steel'], 12, flat=.75)
    slab(b, [(.24, -.055, .050, .024, ash, dark), (.27, -.075, .075, .030, pale, ash), (.40, -.080, .080, .030, pale, dark), (.44, -.050, .055, .022, ash, dark)], M['steel'])
    rn = random.Random(4); lick(b, [(.05, .345), (.10, .335), (.145, .350), (.185, .345), (.212, .362)], [.082, .066, .058, .036, .012], [.026, .022, .019, .014, .004], M['steel'], ash, dark)
    for s_, z, l in ((1, .285, .060), (1, .400, .055), (1, .345, .075)): lick(b, [(.115, z), (.150, z + .012), (.150 + l * .7, z + .030), (.150 + l, z + .064)], [.020, .017, .011, .001], [.018, .015, .010, .002], M['steel'], pale, ash)
    for q in range(30):  # the crest is worked all over
        x, z = rn.uniform(.05, .175), rn.uniform(.275, .415); g = rn.uniform(.010, .021); relief(b, curl(x, z, g, rn.uniform(0, 6), rn.uniform(.9, 1.5) * rn.choice((1, -1)), 10), .021 - .05 * max(0, x - .08), g * .26, lerp(ash, pale, rn.random()), M['steel'], 5)
    n = 34; ps = [(-.10 - abs(x + .10) * .96, z) for x, z in arc(-.10, .325, .235, math.radians(-114), math.radians(-262), n)]  # the crescent, from the grip side round to the horn
    wd = [.006 + .070 * math.sin(math.pi * min(1, .05 + i / n * .80)) ** .8 for i in range(n + 1)]
    lick(b, [(-.055, .338), (-.085, .338), (-.125, .336), (-.165, .334), (-.205, .332), (-.245, .330)], [.070, .056, .044, .046, .070, .118], [.028, .024, .020, .017, .014, .007], M['steel'], ash, dark)
    for q in (-1, 0, 1): relief(b, [(-.07, .338 + q * .026), (-.13, .336 + q * .017), (-.20, .333 + q * .030)], .021, .0042, pale, M['steel'], 5)
    lick(b, ps + [(ps[-1][0] + .035 * k, ps[-1][1] + .030 * math.sin(k * .55)) for k in (1, 2, 3, 4, 4.8)], wd + [wd[-1] * .62, wd[-1] * .46, wd[-1] * .42, wd[-1] * .50, wd[-1] * .85], [.013 * (.4 + math.sin(math.pi * min(.8, i / n))) for i in range(n + 1)] + [.011, .010, .010, .009, .006], M['steel'], pale, ash)
    return .62


def leaf_blade(b, M):
    """[ref 164.8 s] A blood-red blade longer than its bearer, bark-black along the back, with thorns near the guard."""
    red, hot, dark = hexc('#5c1012'), hexc('#c2302a'), hexc('#1c0d0e'); rn = random.Random(31); rows, n = [], 96; mid = lambda z: -.030 * math.sin(math.pi * z / 2.16 * .9) + .085 * max(0, (z - 1.1) / 1.06) ** 2.2
    for i in range(n + 1):
        k = i / n; z = 2.16 * k; w = .031 * (1 - .25 * k) * min(1, (1 - k) * 7 + .02) ** .7; j = noise.noise(Vector((z * 17, 2, 0))); c = mid(z)
        rows.append((z, c - w, c + w * (.82 + .22 * j), .010 * (1 - .8 * k) + .0008, lerp(hot, red, .3 + .5 * abs(j)), lerp(dark, red, .35 + j)))
    slab(b, rows, M['vine']); b.tube([(mid(z) + .022 * (1 - .3 * z / 2.16), 0, z) for z in (q * .06 for q in range(25))], [.0085 * (1 - q / 26) + .001 * (q % 3) for q in range(25)], [dark * (1 + .8 * noise.noise(Vector((q * 1.7, 0, 0)))) for q in range(25)], {}, M['wrap'], 6)
    for q in range(17):
        z = .04 + q * .062 + rn.uniform(-.015, .015); l = rn.uniform(.05, .11) * (1.15 - q / 20); x = mid(z) + .020; lick(b, [(x, z), (x + l * .22, z + l * .35), (x + l * .32, z + l), (x + l * .26, z + l * 1.5)], [.009, .008, .005, .0006], [.007, .006, .004, .0006], M['vine'], lerp(red, hot, rn.uniform(0, .5)), dark)
    return 2.16


def vine_blade(b, M):
    rn = random.Random(23); red, pale = hexc('#5a1814'), hexc('#a08a84')
    rows, k_ = [], 40  # the blade leans to one side, widest a third of the way up
    for i in range(k_ + 1):
        k = i / k_; z = lerp(1.0, 1.60, k); w = .034 * math.sin(math.pi * (.22 + .78 * k)) ** .8 + .0015; c = .030 * k * k; e = pale if k > .12 else red
        rows.append((z, c - w * (1 + .16 * noise.noise(Vector((z * 30, 0, 0)))), c + w * .85, .0095 * (1 - .85 * k) + .001, lerp(red, e, .8), red * (.75 + .5 * noise.noise(Vector((z * 17, 4, 0))))))
    slab(b, rows, M['vine'])
    for i in range(9):  # torn red petals round the foot of the blade
        a = i * 2.4; u = Vector((math.cos(a), math.sin(a) * .5, 0)); l = rn.uniform(.10, .19); z = 1.01 + .012 * i; w = rn.uniform(.012, .020)
        b.sheet(lambda q, v, u=u, l=l, z=z, w=w, a=a: (tuple(u * (.012 + l * .42 * v ** 1.3) + Vector((-u.y, u.x, 0)) * (q - .5) * 2 * w * math.sin(math.pi * min(1, .18 + v * .82)) + Vector((0, 0, z + l * v * (1 - .25 * v)))), lerp(red, hexc('#b8372a'), v * .7), {}), 2, 6, M['petal'])
    move(b, -.93); return .67


def rust_blade(b, M):
    """[ref 163.5 s] A lance head eaten by rust: a long socket, a stub of a crossbar, a leaf-shaped point."""
    rust, dark, pale = hexc('#5b3420'), hexc('#241713'), hexc('#9a7a62')
    b.tube([(0, 0, z) for z in (0, .02, .03, .30, .33, .40)], [.026, .030, .022, .019, .026, .018], [rust, pale, dark, rust, pale, dark], {}, M['bronze'], 10)
    b.tube([(-.105, 0, .355), (-.085, 0, .345), (0, 0, .34), (.085, 0, .345), (.105, 0, .355)], [.006, .015, .017, .015, .006], rust, {}, M['bronze'], 8, flat=.7); rows, n = [], 56
    for i in range(n + 1):
        k = i / n; z = lerp(.36, 1.17, k); w = .043 * math.sin(math.pi * min(1, .20 + .55 * k)) ** .9 * min(1, (1 - k) * 4.2 + .03); chip = max(0, noise.noise(Vector((z * 19, 3, 0)))) * .010
        rows.append((z, -w + chip, w - max(0, noise.noise(Vector((z * 23, 8, 0)))) * .010, .0105 * (1 - .75 * k) + .001, lerp(pale, rust, .3 + .6 * abs(noise.noise(Vector((z * 31, 0, 4))))), lerp(rust, dark, .5 + noise.noise(Vector((z * 14, 6, 0))))))
    slab(b, rows, M['rusted']); return 1.17


# ---- guards: made for a sword's collar and scaled to the others -----------------------------------------
def iron_guard(b, M):
    b.tube([(-.085, 0, .155), (-.06, 0, .118), (0, 0, .112), (.06, 0, .118), (.085, 0, .155)], [.006, .015, .020, .015, .006], G, {}, M['bronze'], 8, flat=.7)
    b.blob((0, 0, .118), (.030, .018, .026), G * 1.2, {}, M['bronze'], 12, 8); move(b, -.112)


def bone_guard(b, M):
    silver, pale = hexc('#5a5550'), hexc('#a39a8c')
    for z, w in ((.245, .135), (.165, .150)):
        b.box((0, 0, z), (w * 1.5, .046, .030), silver, {}, M['bronze'], bevel=.3)
        for s in (1, -1):
            b.tube([(s * w * .70, 0, z), (s * w * .95, 0, z + .012), (s * w * 1.28, 0, z - .006)], [.016, .011, .001], pale, {}, M['bronze'], 6)
            for q in (.35, .62): relief(b, [(s * w * q + x, z + d) for x, d in curl(0, 0, .017, 2 * q, 1.1)], .025, .0040, pale, M['bronze'])
    b.tube([(0, 0, .128), (0, 0, .20), (0, 0, .27)], [.027, .030, .030], silver, {}, M['bronze'], 10, flat=.8); move(b, -.13, 1 / 2.2)


def vine_guard(b, M):
    vine, pale = hexc('#4c1a15'), hexc('#a08a84'); b.tube([(0, 0, .93), (0, 0, .97), (0, 0, 1.02)], [.020, .029, .019], hexc('#6d5a3a'), {}, M['bronze'], 10)
    for s, a, ln in ((1, .5, .30), (-1, .7, .24), (1, 1.1, .17), (-1, 1.3, .20)):  # twigs that sweep back from the socket
        x = lambda k: s * (.016 + ln * .42 * k ** .8); pts = [(x(k), .010 * math.sin(k * 4 + a), .955 + .02 * a - ln * k * (1 - .15 * k)) for k in (i / 7 for i in range(8))]
        b.tube(pts, [.0085 * (1 - .85 * i / 7) for i in range(8)], [lerp(vine, pale, .5 * i / 7) for i in range(8)], {}, M['vine'], 5)
        p = pts[4]; b.tube([p, (p[0] + s * .022, p[1] + .012, p[2] + .022), (p[0] + s * .030, p[1] + .014, p[2] + .050)], [.0048, .0035, .0006], vine, {}, M['vine'], 4)
    move(b, -.93, 1 / 1.15)


def lands_guard(b, M):
    """[ref 164.75 s] A fanged mask with two long hooks: one sweeps up over the blade, a crescent hangs below."""
    red, hot, pale = hexc('#3c1a17'), hexc('#6d2d24'), hexc('#a98d78')
    b.blob((0, 0, .018), (.044, .024, .034), lambda d, k: lerp(red, hot, .5 + .5 * d.z) * k, {}, M['vine'], 16, 10, disp=lambda d: 1 + .22 * ridged((d.x * 2.4, d.y * 2.4, d.z * 2.4), 3))
    for s, cx, cz, r, tr in ((1, .030, .036, .014, 1.2), (-1, .030, .036, .014, 1.2), (1, .034, .000, .012, 1.1), (-1, .034, .000, .012, 1.1), (1, .012, .052, .010, 1.0), (-1, .012, .052, .010, 1.0)): relief(b, [(s * x, z) for x, z in curl(cx, cz, r, 1, tr)], .021, .0036, pale, M['vine'])
    hook = lambda pts, w: lick(b, pts, [w * (1 - .92 * (i / (len(pts) - 1)) ** 1.6) for i in range(len(pts))], [.011 * (1 - .8 * i / (len(pts) - 1)) for i in range(len(pts))], M['vine'], pale, hot)
    hook([(.030 + .062 * math.sin(k * 1.9), .016 + .165 * k) for k in (i / 14 for i in range(15))], .013); hook([(.036 + .040 * k, .020 - .100 * k + .050 * k * k) for k in (i / 10 for i in range(11))], .010)
    hook([(-.034 - .050 * math.sin(k * 1.6), .020 + .130 * k) for k in (i / 14 for i in range(15))], .012); hook([(-.034 - .058 * math.sin(k * 1.8), .020 - .135 * k) for k in (i / 14 for i in range(15))], .013)
    for q in range(6): x = -.034 + q * .0136; b.tube([(x, 0, .040), (x * 1.15, 0, .066), (x * 1.3, 0, .080 + .006 * (q % 2))], [.0052, .0036, .0006], pale, {}, M['vine'], 5)


def king_guard(b, M):
    """[ref 165.0 s] A sovereign's crown: a round plate toward the hand and a ring of flames toward the blade."""
    pale = hexc('#e0bd72')
    b.tube([(0, 0, z) for z in (-.004, .000, .006, .010, .016, .046, .050, .058)], [.040, .054, .054, .036, .026, .030, .038, .030], [G, pale, G, G * .6, G * .7, G, pale, G], {}, M['gilt'], 24)
    for ring, n, z0, h, r0 in ((0, 10, .010, .070, .036), (1, 9, .034, .085, .028)):
        for q in range(n): a = (q + .5 * ring) * TAU / n; c, s = math.cos(a), math.sin(a); f = 1 + .30 * math.sin(q * 2.4); b.tube([(r0 * c, r0 * s, z0), (r0 * 1.24 * c, r0 * 1.24 * s, z0 + h * .32 * f), (r0 * 1.02 * c, r0 * 1.02 * s, z0 + h * .68 * f), (r0 * 1.14 * c, r0 * 1.14 * s, z0 + h * f)], [.0085, .0100, .0058, .0006], [G * .7, G, pale, pale], {}, M['gilt'], 5)
    for a in range(12): t = a * TAU / 12; b.blob((.047 * math.cos(t), .047 * math.sin(t), .007), (.0045,) * 3, pale, {}, M['gilt'], 6, 5)


def shade_guard(b, M):
    """[ref 166.1 s] Two wings of silver cloud, curling in on themselves."""
    pale, ash = hexc('#d6d6dc'), hexc('#8b8c98')
    b.blob((0, 0, .010), (.026, .017, .022), ash, {}, M['silver'], 12, 8)
    for s in (1, -1):
        for cx, cz, r, a0, tr, w in ((.036, .034, .022, -1.9, 1.25, .0055), (.066, .018, .026, -2.6, 1.3, .0062), (.048, -.016, .020, 1.9, -1.2, .0052), (.084, -.004, .014, 2.4, -1.1, .0044), (.022, .052, .012, -1.5, 1.1, .0040)):
            b.tube([(s * x, 0, z) for x, z in curl(cx, cz, r, a0, tr, 20)], [w * (1 - .45 * i / 20) for i in range(21)], [lerp(ash, pale, i / 20) for i in range(21)], {}, M['silver'], 6, flat=1.5)
        b.tube([(s * x, 0, z) for x, z in ((.012, .012), (.040, .010), (.070, -.012), (.094, .006), (.100, .034))], [.008, .0085, .007, .005, .0008], pale, {}, M['silver'], 6)


# ---- grips: one shape for each weapon, from the butt to the collar -----------------------------------------
def ribs(b, z0, z1, r, lo, hi, mat, pitch=.0185):
    n = max(12, round((z1 - z0) / pitch)); b.tube([(0, 0, lerp(z0, z1, i / n)) for i in range(n + 1)], [r * (1.12 if i % 2 else .95) for i in range(n + 1)], [hi if i % 2 else lo for i in range(n + 1)], {}, mat, 8, flat=.8)


def iron_grip(b, M, z0, z1, r): ribs(b, z0, z1, r, L * .8, L * 1.5, M['wrap'])


def bone_grip(b, M, z0, z1, r):
    silver, c = hexc('#5a5550'), hexc('#33241f'); ribs(b, z0, z1, r, c * .8, c * 1.5, M['wrap'], .04)
    for i in range(max(3, round((z1 - z0) / .24) + 1)): z = lerp(z0 + .012, z1 - .015, i / max(2, round((z1 - z0) / .24))); b.tube([(0, 0, z - .016), (0, 0, z), (0, 0, z + .016)], [r * 1.2, r * 1.48, r * 1.2], silver, {}, M['bronze'], 10)


def vine_grip(b, M, z0, z1, r):
    bark, vine = hexc('#2c1a15'), hexc('#4c1a15'); L_ = z1 - z0; n = max(12, round(L_ / .047)); m = max(20, round(L_ / .0206)); f = min(1, L_ / 1.8); sway = lambda z: (.010 * f * math.sin(z * 5.1), .008 * f * math.cos(z * 4.3))
    b.tube([(*sway(z), z) for z in (lerp(z0, z1, i / n) for i in range(n + 1))], [r * (1 + .22 * noise.noise(Vector((lerp(z0, z1, i / n) * 16, 0, 0)))) for i in range(n + 1)], [bark * (1 + .6 * noise.noise(Vector((lerp(z0, z1, i / n) * 23, 3, 0)))) for i in range(n + 1)], {}, M['wrap'], 8)
    lo = lerp(z0, z1, .32); turn = lerp(46, 15, f); b.tube([(sway(z)[0] + r * 1.30 * math.cos(z * turn), sway(z)[1] + r * 1.30 * math.sin(z * turn), z) for z in (lerp(lo, z1, i / m) for i in range(m + 1))], [.0062 * min(1, 3.2 * i / m + .1) for i in range(m + 1)], vine, {}, M['vine'], 5)


def shade_grip(b, M, z0, z1, r):
    """[ref 166.3 s] Dark cord over silver, tied off with a ribbon that trails."""
    cord, pale = hexc('#4a2a2a'), hexc('#c9c9d2'); ribs(b, z0, z1, r * .95, cord * .7, cord * 1.7, M['wrap'], .014); L_ = z1 - z0
    for z in (z0 + .010, z1 - .012): b.tube([(0, 0, z - .012), (0, 0, z), (0, 0, z + .012)], [r * 1.15, r * 1.40, r * 1.15], pale, {}, M['silver'], 10)
    for h in (0, math.pi):  # the ribbon crosses itself down the cord
        n = 34; b.tube([(r * 1.10 * math.cos(h + k * TAU * 2.2), r * .92 * math.sin(h + k * TAU * 2.2), z1 - .03 - k * min(L_ - .06, .34)) for k in (i / n for i in range(n + 1))], .0034, hexc('#6d63c9'), {}, M['petal'], 4, flat=.6)
    top = z1 - .032; b.sheet(lambda u, v: ((-r * 1.1 - .115 * v, .012 * math.sin(v * 6) + .002, top - .030 * v + .012 * math.sin(v * 7.5) + (u - .5) * .013 * (1 - .4 * v)), lerp(hexc('#6d63c9'), hexc('#2e2a5c'), v), {}), 2, 14, M['petal'])


# ---- pommels: hang from the butt, made for a sword ---------------------------------------------------------
def iron_pommel(b, M):
    b.tube([(.026 * math.cos(a * TAU / 14), 0, -.160 + .026 * math.sin(a * TAU / 14)) for a in range(15)], .0075, G, {}, M['bronze'], 6); b.tube([(0, 0, -.142), (0, 0, -.133)], [.011, .015], G, {}, M['bronze'], 8); move(b, .135)


def bone_pommel(b, M):
    pale = hexc('#a39a8c'); b.tube([(0, 0, -.455), (0, 0, -.44), (0, 0, -.40), (0, 0, -.36)], [.010, .030, .022, .018], pale, {}, M['bronze'], 10); move(b, .36, 1 / 2.2)


def vine_pommel(b, M): b.tube([(0, 0, -.98), (0, 0, -.94), (0, 0, -.88)], [.003, .024, .018], hexc('#6d5a3a'), {}, M['bronze'], 8); move(b, .885, 1 / 1.15)


def shade_pommel(b, M):
    """[ref 166.6 s] A bright ring held in two claws."""
    pale, ash = hexc('#d6d6dc'), hexc('#8b8c98'); b.tube([(0, 0, -.018), (0, 0, -.010), (0, 0, .003)], [.012, .018, .015], ash, {}, M['silver'], 10)
    b.tube([(.023 * math.cos(a * TAU / 18), 0, -.041 + .023 * math.sin(a * TAU / 18)) for a in range(19)], .0058, pale, {}, M['silver'], 6)
    for s in (1, -1): b.tube([(s * .010, 0, -.010), (s * .030, 0, -.022), (s * .036, 0, -.046), (s * .024, 0, -.070)], [.007, .0062, .0045, .0006], ash, {}, M['silver'], 6)


def kalpa_pommel(b, M):
    """[ref 165.6 s] A flared wheel with a coal at its heart."""
    c, pale = hexc('#4a3430'), hexc('#a07a5a'); b.tube([(0, 0, z) for z in (.003, -.010, -.022, -.032, -.038, -.044)], [.014, .013, .020, .038, .040, .030], [pale, c, c, pale, pale, c], {}, M['bronze'], 18); b.blob((0, 0, -.044), (.020, .020, .009), hexc('#ff5a24'), {}, M['coal'], 12, 6)
    for q in range(8): a = q * TAU / 8; b.tube([(.037 * math.cos(a), .037 * math.sin(a), -.030), (.045 * math.cos(a), .045 * math.sin(a), -.040), (.043 * math.cos(a), .043 * math.sin(a), -.054)], [.006, .005, .0006], pale, {}, M['bronze'], 5)


BLADES = dict(iron=('jian', iron_blade), moat=('jian', moat_blade), bone=('cleaver', bone_blade), warden=('cleaver', warden_blade), leaf=('cleaver', leaf_blade), vine=('thorn', vine_blade), rust=('thorn', rust_blade))
GUARDS = dict(iron=iron_guard, bone=bone_guard, vine=vine_guard, lands=lands_guard, king=king_guard, shade=shade_guard)
GRIPS = dict(iron=iron_grip, bone=bone_grip, vine=vine_grip, shade=shade_grip)
POMMELS = dict(iron=iron_pommel, bone=bone_pommel, vine=vine_pommel, shade=shade_pommel, kalpa=kalpa_pommel)


def pieces(M):
    """Every part as (name, slot, mesh, length): blades and guards from the collar, pommels from the butt, a grip for each weapon in that weapon's own space."""
    for n, (_, f) in BLADES.items(): b = Builder(); l = f(b, M); yield n + '_blade', 'blade', b, l
    for n, f in GUARDS.items(): b = Builder(); f(b, M); yield n + '_guard', 'guard', b, 0
    for n, f in GRIPS.items():
        for w, m in MOUNT.items(): b = Builder(); f(b, M, m['butt'], m['collar'], m['r']); yield f'{n}_grip_{w}', 'grip', b, 0
    for n, f in POMMELS.items(): b = Builder(); f(b, M); yield n + '_pommel', 'pommel', b, 0


def materials():
    """Every roughness differs on purpose: the optimiser merges materials that only differ by name."""
    return dict(steel=material('steel', .22, .95), bronze=material('bronze', .42, .9), wrap=material('wrap', .9), rune=material('rune', .5, emissive=hexc('#b48cff'), strength=6), vine=material('vine', .48, .25), petal=material('petal', .66, double=True), gilt=material('gilt', .36, .8), silver=material('silver', .30, .88), rusted=material('rusted', .74, .55), coal=material('coal', .52, emissive=hexc('#ff5a24'), strength=5))
