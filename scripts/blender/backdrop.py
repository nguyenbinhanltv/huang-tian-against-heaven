"""Distant silhouettes: ruined pagoda, karst towers, the heavenly host (warships, ranks, colossus)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(77)
dark = material('silhouette', 1.0, double=True); lamp = material('lamp', .6, emissive=hexc('#ffb060'), strength=4)
D, D2 = hexc('#3b3a3c'), hexc('#5b585a')
nodes = {}


def done(name, b, ao=True):
    if ao: b.ao(8, 2.5, .6)
    b.build(name, 40); nodes[name] = b.tris


# Pagoda: four leaning tiers with horned, upturned eaves; the third is half collapsed.
b = Builder()


def roof(c, half, rise, over, tilt, broken):
    R3 = Euler((tilt[0], tilt[1], tilt[2])).to_matrix()
    for side in range(4):
        Rs = Matrix.Rotation(side * math.pi / 2, 3, 'Z')

        def fn(u, v):
            x = (u - .5) * 2
            if broken and side in (0, 1) and v > .25 and noise.noise(Vector((u * 3 + side, v * 3, 6))) > -.05:
                return None
            r = lerp(half * .55, half + over, v)
            lift = rise * (1 - v) ** 1.7 + (.42 * over) * (v ** 3) * abs(x) ** 3.2 * 2.4
            p = Vector((x * r * (1 + .10 * v * abs(x) ** 4), -r * (1 + .10 * v * abs(x) ** 4), lift + .035 * math.cos(u * 60) * v))
            return Vector(c) + R3 @ (Rs @ p), D * lerp(1.3, .7, v), {}
        b.sheet(fn, 30, 10, dark)
        r = half + over; k = 1.10
        if not (broken and side in (0, 1)):
            q = [Vector((r * k, -r * k, .42 * over * 2.4)), Vector((r * k + .35 * over, -r * k - .35 * over, .42 * over * 2.4 + .22 * over)), Vector((r * k + .45 * over, -r * k - .45 * over, .42 * over * 2.4 + .85 * over)), Vector((r * k + .22 * over, -r * k - .22 * over, .42 * over * 2.4 + 1.45 * over))]
            b.tube([Vector(c) + R3 @ (Rs @ p) for p in q], [.20, .17, .11, .01], D, {}, dark, 6)
            b.tube([Vector(c) + R3 @ (Rs @ (q[1] + Vector((0, 0, z)))) for z in (0, -.8, -1.1)], [.02, .02, .10], D2, {}, dark, 5)


z = 0
for t, (half, h, over, tilt, br) in enumerate(((4.4, 5.4, 2.0, (0, 0, 0), 0), (3.6, 3.4, 1.8, (.02, -.03, .04), 0), (2.9, 3.0, 1.6, (-.05, .10, -.05), 1), (2.2, 2.7, 1.5, (.04, .16, .08), 0))):
    off = Vector((t * t * .16, 0, z))
    for sx in (-1, -.36, .36, 1):
        for sy in (-1, 1):
            b.tube([off + Vector((sx * half * .86, sy * half * .86, -.2)), off + Vector((sx * half * .84, sy * half * .84, h))], [.24, .21], D, {}, dark, 8)
    for sy in (-1, 1):
        b.box(off + Vector((0, sy * half * .86, h - .35)), (half * 1.9, .25, .5), D, {}, dark); b.box(off + Vector((sy * half * .86, 0, h - .35)), (.25, half * 1.9, .5), D, {}, dark)
        if t: b.box(off + Vector((0, sy * half * .9, .55)), (half * 1.9, .10, .16), D2, {}, dark)
    b.box(off + Vector((0, half * .3, h * .5)), (half * 1.2, half * .7, h), D * .6, {}, dark)
    roof(off + Vector((0, 0, h)), half, 1.5, over, tilt, br); z += h + 1.0
top = Vector((1.6, 0, z + .4))
b.tube([top, top + Vector((.05, 0, .8)), top + Vector((.1, 0, 1.2)), top + Vector((.1, 0, 3.2))], [.3, .5, .2, .01], D, {}, dark, 10)
done('pagoda', b)

# Karst towers.
for i, (r, h) in enumerate(((7, 34), (10, 26), (5, 42))):
    b = Builder(); o = Vector((i * 11.0, 3, 5))

    def col(z, th, i=i, o=o):
        return hexc('#4a4c58').lerp(hexc('#2c3034'), .5 + .5 * noise.noise(Vector((math.cos(th) * 2, math.sin(th) * 2, z * .2)) + o))
    N = 44
    rr = []
    for j in range(N + 1):
        t = j / N; prof = (1.25 - .55 * t + .35 * noise.noise(Vector((t * 4, i, 0)))) * (1 - smooth(.82, 1.0, t) * .85)
        rr.append(dict(c=(1.6 * math.sin(t * 3 + i), 0, h * t), rx=r * prof, ry=r * prof * .85, w={}, col=lambda th, t=t, h=h: col(t * h, th),
                       rad=lambda th, t=t, o=o: .82 + .34 * ridged(Vector((math.cos(th) * 1.9, math.sin(th) * 1.9, t * 1.6)) + o, 4) + .10 * ridged(Vector((math.cos(th) * 6, math.sin(th) * 6, t * 3)) + o, 2) + .05 * math.sin(t * 46 + 3 * math.cos(th * 2))))
    b.loft(rr, dark, 56, (False, True), jitter=.2)
    rnd = random.Random(i)
    for _ in range(240):
        a = rnd.uniform(0, TAU); q = rnd.uniform(0, 1) ** .5; c = Vector((1.6 * math.sin(3 + i) + math.cos(a) * r * .55 * q, math.sin(a) * r * .5 * q, h * rnd.uniform(.86, 1.02)))
        s = rnd.uniform(.5, 1.4); R3 = Euler((rnd.uniform(-1, 1), rnd.uniform(-1, 1), a)).to_matrix(); m = b.mat(dark)
        b.face([b.vert(c + R3 @ Vector(v) * s, hexc('#23282a') * rnd.uniform(.7, 1.3)) for v in ((-.6, 0, 0), (0, -.9, .1), (.6, 0, 0), (0, .9, .5))], m)
    done(f'karst_{i + 1}', b, False)

# Celestial warship.
b = Builder()
hull = []
for j in range(19):
    t = j / 18; y = lerp(-15, 15, t); w = 3.0 * math.sin(math.pi * min(1, .10 + t * .92)) ** .6 + .1; lift = 5.2 * abs(2 * t - 1) ** 3.2
    hull.append([(-w, y, 2.2 + lift), (-w * .86, y, .4 + lift * .9), (0, y, -1.5 + lift * .8), (w * .86, y, .4 + lift * .9), (w, y, 2.2 + lift), (0, y, 1.9 + lift)])
m = b.mat(dark); rows = [[b.vert(p, D * random.uniform(.8, 1.2)) for p in r] for r in hull]
for a, c in zip(rows, rows[1:]):
    for i in range(6): b.face((a[i], c[i], c[(i + 1) % 6], a[(i + 1) % 6]), m)
for y, w, h in ((4, 4.4, 2.6), (4.4, 3.4, 2.2), (4.8, 2.4, 1.8)):
    zz = {4.4: 2.0, 3.4: 5.2, 2.4: 8.0}[w]
    b.box((0, y, zz + h / 2), (w * .8, w * 1.2, h), D * .8, {}, dark); roof((0, y, zz + h), w * .42, .7, .9, (0, 0, 0), 0)
for y, h in ((-7, 14), (-1.5, 17), (10.5, 12)):
    b.tube([(0, y, 1.5), (0, y + .3, h)], [.20, .07], D, {}, dark, 6)
    b.sheet(lambda u, v, y=y, h=h: (((u - .5) * lerp(4.2, 6.2, v), y - .7 - 1.3 * math.sin(math.pi * u) * math.sin(math.pi * v * .8 + .3), h - .8 - v * (h * .55)), D2 * lerp(1.1, .7, abs(math.sin(v * 18))), {}), 10, 14, dark)
for i in range(13):
    y = lerp(-12, 12, i / 12)
    for s in (-1, 1):
        b.tube([(s * 2.7, y, 2.4), (s * 2.9, y, 5.6)], [.05, .04], D, {}, dark, 4)
        b.sheet(lambda u, v, y=y, s=s: ((s * 2.9 + .12 * math.sin(u * 4 + y), y + u * 1.0, 5.5 - v * 2.0 * (1 - .3 * u)), D2, {}), 3, 3, dark)
for y in (-13.2, 13.2): b.blob((0, y, 6.4), (.35, .35, .45), hexc('#ffb060'), {}, lamp, 8, 6)
done('army_ship', b, False)

# A rank of heavenly soldiers on a cloud bank.
b = Builder(); rnd = random.Random(4)
for r in range(3):
    for i in range(16):
        x, y = (i - 7.5) * 1.15 + rnd.uniform(-.15, .15), r * 1.5 + rnd.uniform(-.2, .2); s = rnd.uniform(.94, 1.08); c = Vector((x, y, 0))
        b.loft([dict(c=c + Vector((0, 0, zz * s)), rx=q, ry=q * .75, w={}, col=D * k) for zz, q, k in ((0, .36, .7), (.9, .22, .9), (1.05, .26, 1), (1.45, .30, 1.1), (1.55, .12, 1))], dark, 8, (False, True))
        b.blob(c + Vector((0, 0, 1.72 * s)), (.14, .15, .17), D, {}, dark, 8, 6)
        b.tube([c + Vector((0, 0, 1.85 * s)), c + Vector((0, .05, 2.15 * s))], [.03, .002], D2, {}, dark, 4)
        b.tube([c + Vector((.34, -.1, 0)), c + Vector((.36, -.1, 3.0)), c + Vector((.36, -.1, 3.3))], [.025, .025, .002], D, {}, dark, 4)
        if i % 4 == 1:
            b.tube([c + Vector((-.3, .2, 0)), c + Vector((-.3, .2, 4.8))], [.03, .02], D, {}, dark, 4)
            b.sheet(lambda u, v, c=c: (c + Vector((-.3 + u * .9, .2 + .12 * math.sin(u * 5), 4.7 - v * 2.2 * (1 - .25 * u))), D2, {}), 4, 4, dark)
done('army_rank', b, False)

# Colossus: a god-general from the waist up, eyes lit, blade planted.
b = Builder()
b.loft([dict(c=(0, 0, zz), rx=rx, ry=ry, w={}, col=D * k, rad=lambda th, zz=zz: 1 + .03 * abs(math.sin(9 * th + zz))) for zz, rx, ry, k in ((-6, 9, 6, .5), (0, 6.6, 4.6, .7), (4, 5.2, 3.6, .9), (9, 7.2, 4.2, 1), (13, 8.2, 4.2, 1.1), (15.5, 5.0, 3.2, 1), (16.6, 1.8, 1.8, 1), (18, 1.6, 1.7, 1))], dark, 40, (False, True))
b.blob((0, -.2, 20.2), (2.3, 2.5, 3.0), D, {}, dark, 20, 14)
b.loft([dict(c=(0, 0, zz), rx=r, ry=r * 1.1, w={}, col=D2) for zz, r in ((21.0, 2.5), (21.2, 3.5), (21.6, 3.3), (22.4, 2.4), (23.6, 1.5), (24.6, .5), (27.5, .02))], dark, 24, (False, True))
for s in (-1, 1):
    for i in range(4):
        b.blob((s * (8.0 + i * .9), 0, 14.2 - i * 1.7), (3.4 - i * .15, 3.8, 1.3), D * (1.1 - i * .1), {}, dark, 16, 8)
    b.tube([(s * 9.4, 0, 12), (s * 10.6, -1.6, 6), (s * 6.4, -5.0, 2.6), (s * 1.2, -6.0, 4.4)], [2.0, 1.7, 1.35, 1.1], D, {}, dark, 14)
    b.tube([(s * 2.4, .4, 21.6), (s * 5.0, .6, 23.6), (s * 5.6, .6, 27), (s * 4.0, .6, 30)], [.55, .45, .30, .02], D2, {}, dark, 8)
    b.blob((s * .85, -2.35, 20.5), (.42, .18, .13), hexc('#ffe0a0'), {}, lamp, 8, 6)
b.box((0, -6.2, -1), (1.5, .4, 11), D2, {}, dark, taper=.8); b.box((0, -6.2, 4.6), (4.2, .8, .7), D2, {}, dark); b.tube([(0, -6.2, 5), (0, -6.2, 8.4)], [.35, .45], D, {}, dark, 8)
ringpts = [(9.5 * math.cos(a), 2.6, 19 + 9.5 * math.sin(a)) for a in [TAU * i / 60 for i in range(61)]]
b.tube(ringpts, .22, D2, {}, dark, 6)
for i in range(24):
    a = TAU * i / 24; d = Vector((math.cos(a), 0, math.sin(a)))
    b.tube([Vector((0, 2.6, 19)) + d * 9.7, Vector((0, 2.6, 19)) + d * (12.2 if i % 2 else 11)], [.28, .01], D2, {}, dark, 5)
done('colossus', b)

# Drowned dead tree and broken wall for the flooded plain.
b = Builder(); rnd = random.Random(8)


def br(p, d, L, r, dep):
    pts, rs = [p], [r]
    for i in range(6):
        d = (d + Vector((rnd.uniform(-.4, .4), rnd.uniform(-.3, .3), rnd.uniform(-.2, .28)))).normalized(); pts.append(pts[-1] + d * L / 6); rs.append(r * lerp(1, .4, (i + 1) / 6))
    b.tube(pts, rs, D, {}, dark, 6)
    if dep:
        for _ in range(3):
            k = rnd.randint(2, 6); br(pts[k], (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-.8, .8), rnd.uniform(-.2, .7)))).normalized(), L * .66, rs[k] * .7, dep - 1)


br(Vector((0, 0, -1)), Vector((.3, 0, 1)).normalized(), 7, .55, 3); done('drowned_tree', b, False)
export('backdrop', dict(kind='diorama', tris=sum(nodes.values()), parts=nodes))
