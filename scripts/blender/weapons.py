"""Weapons, talismans and the floating spirit-blade rack. Blades point +Z with the grip at the origin."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(5)
from armoury import S, G, L, MOUNT, blade, grip as wrapped, materials, pieces
M = materials(); steel, bronze, wrap, rune = M['steel'], M['bronze'], M['wrap'], M['rune']
paper = material('paper', .85, double=True); spirit = material('spirit', .3, .1, emissive=hexc('#8f86ff'), strength=2.2)
grip = lambda b, z0, z1, r, col: wrapped(b, z0, z1, r, col, wrap)
info = {}


def finish(name, b, tip, base, kind, length):
    b.ao(14, .12, .6)
    ob = b.build(name, 30)
    empty(name + '_socket_grip', parent=ob); empty(name + '_socket_base', (0, 0, base), parent=ob); empty(name + '_socket_tip', (0, 0, tip), parent=ob)
    info[name] = dict(kind=kind, tris=b.tris, length=length, sockets=[name + '_socket_grip', name + '_socket_base', name + '_socket_tip'])
    return ob


# The parts of the hero's own arms. The game puts them together at the heights in MOUNT.
for name, slot, b, length in pieces(M):
    if slot == 'blade': finish(name, b, length, .16 if length < 1.5 else .85, slot, length); continue
    b.ao(14, .12, .6); b.build(name, 30); info[name] = dict(kind=slot, tris=b.tris)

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

# The shieldbearer's shield: lacquered wood as tall as his chest and thighs, bent round him, with a bronze rim, a beast's brow at the top and a boss in the middle. It stands upright and looks along -Y; the origin is the middle of it.
b = Builder(); lac = material('lacquer', .8, double=True); W2, NX, NZ = .30, 12, 16
top = lambda x: .50 + .055 * math.cos(x / W2 * math.pi) + .03 * abs(x / W2) ** 3
low = lambda x: -.52 + .10 * abs(x / W2) ** 2.2
bow = lambda x: .115 * (x / W2) ** 2 - .05
m = b.mat(lac); rows = []; RED, DARK = hexc('#e0503a'), hexc('#7a3026')
for j in range(NZ + 1):
    v = j / NZ; row = []
    for i in range(NX + 1):
        x = W2 * (2 * i / NX - 1); z = low(x) + (top(x) - low(x)) * v; edge = max(abs(x) / W2, abs(2 * v - 1)); ring = abs(math.hypot(x, (z - .02) * .8) - .19) < .028
        row.append(b.vert((x, bow(x), z), (DARK if edge > .8 or ring else RED) * (1 + .25 * fbm((x * 9, z * 3, 2)))))
    rows.append(row)
for r0, r1 in zip(rows, rows[1:]):
    for i in range(NX):
        b.face((r0[i], r0[i + 1], r1[i + 1], r1[i]), m)
rim = [(x, bow(x) - .004, top(x)) for x in [W2 * (2 * i / 14 - 1) for i in range(15)]] + [(x, bow(x) - .004, low(x)) for x in [W2 * (1 - 2 * i / 14) for i in range(15)]]
b.tube(rim + [rim[0]], [.015] * (len(rim) + 1), G, {}, bronze, 6)
b.tube([(0, -.150, .02), (0, -.128, .02), (0, -.098, .02), (0, -.066, .02), (0, -.050, .02)], [.006, .042, .070, .086, .096], G * 1.15, {}, bronze, 14)
for i in range(8):
    a = i * TAU / 8 + TAU / 16; x, z = .235 * math.cos(a), .02 + .30 * math.sin(a)
    b.tube([(x, bow(x) - .026, z), (x, bow(x) - .018, z), (x, bow(x) + .004, z)], [.003, .014, .018], G, {}, bronze, 6)
for s in (1, -1):  # the brow of a beast, and its fangs under the boss
    b.tube([(.012 * s, -.066, .30), (.09 * s, bow(.09) - .030, .355), (.17 * s, bow(.17) - .022, .345), (.225 * s, bow(.225) - .010, .41)], [.012, .023, .017, .003], G, {}, bronze, 6)
    b.tube([(.06 * s, bow(.06) - .018, -.13), (.085 * s, bow(.085) - .040, -.20), (.06 * s, bow(.06) - .018, -.285)], [.018, .013, .001], G * 1.3, {}, bronze, 6)
b.ao(14, .12, .6); b.build('shield', 30); info['shield'] = dict(kind='shield', tris=b.tris)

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

# [ref 205 to 208.6 s] The old man's branch: black wood with teeth down both sides, more saw than sword. A tooth of it is also what he throws.
b = Builder(); K0, K1 = hexc('#191a1c'), hexc('#4b5148')
b.tube([(.004 * math.sin(i * 1.3), .004 * math.cos(i * 1.9), -.34 + .165 * i) for i in range(11)], [.013, .017, .018, .017, .016, .015, .014, .012, .010, .007, .002], [K0.lerp(K1, .3 + .3 * math.sin(i * 2.2)) for i in range(11)], {}, wrap, 7, jitter=.3)


def tooth(b, p, d, L, w, mat, c):
    """A leaf as hard as a blade, folded along its rib."""
    p, d = Vector(p), Vector(d).normalized(); s = d.cross(Vector((0, 1, 0))); s = (s if s.length > .1 else Vector((1, 0, 0))).normalized(); n = s.cross(d); m = b.mat(mat); rib = [p + d * L * t + n * .012 * math.sin(math.pi * t) for t in (0, .35, .7, 1)]; wide = (.10, 1, .62, 0)
    for f in (1, -1):
        mid = [b.vert(q + n * .003 * f, c * .8) for q in rib]
        for k in (1, -1):
            out = [b.vert(q + s * w * u * k - n * .006 * u, c * (1.5 if u == 1 else 1.1)) for q, u in zip(rib, wide)]
            for i in range(3): b.face((mid[i], out[i], out[i + 1], mid[i + 1]) if f * k > 0 else (mid[i], mid[i + 1], out[i + 1], out[i]), m)


for i in range(15):
    z = .17 + i * .072; r = .150 - .0058 * i
    for k in (-1, 1):
        a = random.uniform(-.35, .35); q = (.010 * k, 0, z + .03 * (k > 0)); d = Vector((k * math.cos(a), math.sin(a), random.uniform(.25, .75))); tooth(b, q, d, r * random.uniform(.8, 1.2), r * .27, steel, K0.lerp(K1, random.random()))
        if i % 2 == 0: tooth(b, q, Vector((k * .5, random.choice((-1, 1)), .3)), r * .75, r * .22, steel, K0.lerp(K1, random.random()))
tooth(b, (0, 0, 1.26), (0, 0, 1), .16, .022, steel, K1)
finish('branch', b, 1.38, .20, 'sword', 1.38)
b = Builder(); tooth(b, (0, 0, -.16), (0, 0, 1), .36, .034, steel, hexc('#b9bfcc')); b.tube([(0, 0, -.52), (0, 0, -.14)], [.004, .007], K1, {}, wrap, 5); b.build('dart', 30); info['dart'] = dict(kind='dart', tris=b.tris)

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
# No climb begins with a treasure in hand, and nobody waits for the menu because of one: whatever has to be found first, and the old man's branch, lies in a file of its own. All of it is made both times, so that chance falls the same way.
STOCK = {'jian': 'iron', 'cleaver': 'bone', 'thorn': 'vine'}
found = {n for n, x in info.items() if x['kind'] in ('blade', 'guard', 'pommel') and n.split('_')[0] not in STOCK.values() or x['kind'] == 'grip' and STOCK[n.rsplit('_', 1)[1]] != n.split('_')[0]} | {'branch'}
LATE = 'treasures' in sys.argv
for n in [n for n in info if (n in found) != LATE]:
    ob = bpy.data.objects[n]
    for o in list(ob.children_recursive) + [ob]: bpy.data.objects.remove(o)
    info.pop(n)
if LATE: export('treasures', dict(kind='props', nodes=info, tris=sum(x['tris'] for x in info.values()))); sys.exit()
export('weapons', dict(kind='props', mounts=MOUNT, nodes=info, tris=sum(x['tris'] for x in info.values())))
