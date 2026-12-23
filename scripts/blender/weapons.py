"""Weapons, talismans and the floating spirit-blade rack. Blades point +Z with the grip at the origin."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(5)
steel = material('steel', .22, .95); bronze = material('bronze', .42, .9); wrap = material('wrap', .9)
paper = material('paper', .85, double=True); rune = material('rune', .5, emissive=hexc('#b48cff'), strength=6)
spirit = material('spirit', .3, .1, emissive=hexc('#8f86ff'), strength=2.2)
S, G, L = hexc('#b9bec6'), hexc('#a67c3c'), hexc('#2a1712')
info = {}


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


def grip(b, z0, z1, r, col):
    n = 12
    b.tube([(0, 0, lerp(z0, z1, i / n)) for i in range(n + 1)], [r * (1.12 if i % 2 else .95) for i in range(n + 1)], [Vector(col) * (1.5 if i % 2 else .8) for i in range(n + 1)], {}, wrap, 8, flat=.8)


def finish(name, b, tip, base, kind, length):
    b.ao(14, .12, .6)
    ob = b.build(name, 30)
    empty(name + '_socket_grip', parent=ob); empty(name + '_socket_base', (0, 0, base), parent=ob); empty(name + '_socket_tip', (0, 0, tip), parent=ob)
    info[name] = dict(kind=kind, tris=b.tris, length=length, sockets=[name + '_socket_grip', name + '_socket_base', name + '_socket_tip'])
    return ob


# Hero jian: cloud-shaped bronze guard, ring pommel, faint violet fuller.
b = Builder(); blade(b, .13, 1.12, .024, .0065, steel, S)
grip(b, -.13, .10, .014, L)
b.tube([(-.085, 0, .155), (-.06, 0, .118), (0, 0, .112), (.06, 0, .118), (.085, 0, .155)], [.006, .015, .020, .015, .006], G, {}, bronze, 8, flat=.7)
b.blob((0, 0, .118), (.030, .018, .026), G * 1.2, {}, bronze, 12, 8)
b.tube([(.026 * math.cos(a * TAU / 14), 0, -.160 + .026 * math.sin(a * TAU / 14)) for a in range(15)], .0075, G, {}, bronze, 6)
b.tube([(0, .0072, .20), (0, .0062, .55), (0, .0055, .92)], [.0016, .0024, .0005], hexc('#9a7bff'), {}, rune, 4)
b.tube([(0, -.0072, .20), (0, -.0062, .55), (0, -.0055, .92)], [.0016, .0024, .0005], hexc('#9a7bff'), {}, rune, 4)
finish('jian', b, 1.12, .16, 'sword', 1.12)

# Boss long blade: chipped black iron with an ember seam.
b = Builder(); blade(b, .16, 1.62, .030, .008, steel, hexc('#3c3d42'), tip=.18, wave=.003, edge=2.6)
grip(b, -.24, .13, .015, hexc('#3a0f0d'))
b.box((0, 0, .145), (.13, .032, .026), hexc('#54504a'), {}, bronze, bevel=.3)
ember = material('ember', .5, emissive=hexc('#ff3a1c'), strength=7)
for y in (.0088, -.0088):
    b.tube([(.004 * math.sin(i * 2.1), y * (1 - i * .03), .24 + i * .13) for i in range(9)], [.001, .0026, .002, .003, .002, .003, .002, .002, .0005], hexc('#ff3a1c'), {}, ember, 4)
finish('blade_boss', b, 1.62, .20, 'sword', 1.62)

# Heavenly soldier's spear with a red tassel.
b = Builder()
b.tube([(0, 0, -.95), (0, 0, 0), (0, 0, 1.05)], [.014, .016, .014], hexc('#4a2a1a'), {}, wrap, 8)
b.tube([(0, 0, -1.02), (0, 0, -.98), (0, 0, -.90)], [.002, .018, .017], G, {}, bronze, 8)
b.tube([(0, 0, 1.0), (0, 0, 1.06), (0, 0, 1.12)], [.017, .028, .014], G, {}, bronze, 10)
blade(b, 1.12, 1.46, .036, .010, steel, S, tip=.16, taper=.9)
for i in range(16):
    a = i * TAU / 16
    b.tube([(.016 * math.cos(a), .016 * math.sin(a), 1.04), (.055 * math.cos(a), .055 * math.sin(a), .98), (.050 * math.cos(a + .3), .050 * math.sin(a + .3), .84)], [.005, .008, .001], hexc('#7d1512') * random.uniform(.7, 1.4), {}, wrap, 4)
finish('spear', b, 1.46, 1.05, 'polearm', 2.48)

# Captain's crescent glaive.
b = Builder()
b.tube([(0, 0, -1.0), (0, 0, 0), (0, 0, .98)], [.017, .019, .017], hexc('#3a130f'), {}, wrap, 8)
b.tube([(0, 0, .92), (0, 0, 1.0), (0, 0, 1.07)], [.022, .038, .020], G, {}, bronze, 10)
m = b.mat(steel); rows = []
for i in range(17):
    k = i / 16; z = 1.02 + .66 * k; mid = -.02 + .20 * k ** 2.0; w = .075 * math.sin(math.pi * (.16 + .84 * k)) + .004
    rows.append([b.vert((mid + w, 0, z), S * 1.35), b.vert((mid, .009 * (1 - k), z), S * .7), b.vert((mid - w * .8, 0, z - .015), S * .8), b.vert((mid, -.009 * (1 - k), z), S * .7)])
for a, c in zip(rows, rows[1:]):
    for i in range(4):
        b.face((a[i], a[(i + 1) % 4], c[(i + 1) % 4], c[i]), m)
b.tube([(-.04, 0, 1.12), (-.12, 0, 1.18), (-.16, 0, 1.30)], [.014, .011, .001], G, {}, bronze, 6)
finish('glaive', b, 1.66, 1.05, 'polearm', 2.68)

# Talisman: curled yellow paper, brushed rune strokes in relief.
b = Builder()
pw, ph = .105, .28
curl = lambda x, z: .020 * math.sin((z / ph + .5) * 2.6) + .25 * x * x
b.sheet(lambda u, v: (((u - .5) * pw * (1 - .06 * math.sin(v * 21)), curl((u - .5) * pw, (v - .5) * ph), (v - .5) * ph), hexc('#c9a24e') * (1.1 - .35 * abs(2 * v - 1)), {}), 6, 14, paper)
strokes = [[(-.028, .11), (.028, .11)], [(0, .12), (0, .02)], [(-.032, .075), (.032, .075)], [(-.026, .045), (-.034, .015), (-.02, -.005)], [(.026, .045), (.034, .015), (.02, -.005)], [(-.03, -.02), (.03, -.026)], [(.02, -.035), (-.02, -.06), (.022, -.085), (-.014, -.118)]]
for st in strokes:
    for sgn in (1, -1):
        b.tube([(x, curl(x, z) + .003 * sgn, z) for x, z in st], [.0045] * (len(st) - 1) + [.0015], hexc('#ff5030') if sgn else 0, {}, rune, 4)
finish('talisman', b, .14, -.14, 'talisman', .28)

# Spirit blade: translucent flying sword.
b = Builder(); blade(b, -.10, .72, .030, .011, spirit, hexc('#a9a4ff'), tip=.16, taper=.7, edge=1.5)
b.tube([(-.075, 0, -.085), (0, 0, -.115), (.075, 0, -.085)], [.002, .013, .002], hexc('#d8d4ff'), {}, spirit, 6)
b.tube([(0, 0, -.11), (0, 0, -.26)], [.010, .004], hexc('#d8d4ff'), {}, spirit, 6)
finish('spirit_blade', b, .72, -.08, 'spirit', .98)

# Rack: a slim floating halo; eight pivots fan out behind the caster.
b = Builder()
R0 = .62
b.tube([(R0 * math.cos(a), 0, R0 * math.sin(a)) for a in [math.radians(200 - 220 * i / 28) for i in range(29)]], [.002 + .008 * math.sin(math.pi * i / 28) for i in range(29)], hexc('#8a80ff'), {}, spirit, 6)
rack = b.build('blade_rack', 40)
n = 8
for i in range(n):
    a = math.radians(192 - 204 * i / (n - 1))
    empty(f'rack_pivot_{i}', (R0 * math.cos(a), 0, R0 * math.sin(a)), (0, math.pi / 2 - a, 0), rack)
info['blade_rack'] = dict(kind='rack', tris=b.tris, sockets=[f'rack_pivot_{i}' for i in range(n)])
export('weapons', dict(kind='props', nodes=info, tris=sum(x['tris'] for x in info.values())))
