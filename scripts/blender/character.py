"""Humanoids on the shared rig: hero (Lu Chen), soldier / captain (heavenly host), boss (Cheng Ying)."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import rig as R

KIND = sys.argv[sys.argv.index('--') + 2]
reset({'hero': 3, 'soldier': 11, 'captain': 17, 'boss': 23}[KIND])
arm = R.make_rig('rig')
b = Builder()

PAL = {
    'hero': dict(skin='#b98a6d', hair='#0d0b0f', robe='#1d2140', robe2='#0f1226', mantle='#b0601f', mantle2='#5a2a12', trim='#d8a24a', trouser='#262c5c', boot='#17120f', belt='#141018'),
    'soldier': dict(skin='#0a0a0c', hair='#14100e', robe='#8d9a98', robe2='#3f4c50', mantle='#5c6a6c', mantle2='#2a3337', trim='#b99b5e', trouser='#39434a', boot='#1b1b1d', belt='#5b2320'),
    'captain': dict(skin='#0a0a0c', hair='#3b0d0b', robe='#a08a5c', robe2='#4a2a20', mantle='#7a1f18', mantle2='#33100c', trim='#e2bd6a', trouser='#3a2a26', boot='#1b1512', belt='#6d1c16'),
    'boss': dict(skin='#a99585', hair='#1a1a1e', robe='#6a6764', robe2='#34322f', mantle='#8b8781', mantle2='#26241f', trim='#7c1712', trouser='#2a2826', boot='#141312', belt='#5e1310'),
}[KIND]
C = {k: hexc(v) for k, v in PAL.items()}
cloth = material('cloth', .92, 0, double=True)
skin = material('skin', .6)
metal = material('metal', .38, .85)
glow_col = {'hero': '#7a4dff', 'soldier': '#8fd8ff', 'captain': '#ffc65a', 'boss': '#ff2a1a'}[KIND]
glow = material('glow', .5, 0, emissive=hexc(glow_col), strength=5)
ARMOR = KIND in ('soldier', 'captain')


def torso():
    pr = [(.96, .165, .120, 'hips'), (1.02, .158, .115, 'hips'), (1.10, .145, .105, ('hips', 'spine')), (1.19, .155, .112, 'spine'), (1.28, .172, .122, ('spine', 'chest')),
          (1.36, .190, .130, 'chest'), (1.43, .192, .125, 'chest'), (1.485, .150, .100, 'chest'), (1.515, .075, .070, ('chest', 'neck'))]
    rings = []
    for z, rx, ry, w in pr:
        ww = {w: 1} if isinstance(w, str) else {w[0]: .5, w[1]: .5}
        rings.append(dict(c=(0, 0, z), rx=rx, ry=ry, w=ww, col=C['robe'],
                          rad=lambda th, z=z: 1 + .022 * math.sin(7 * th + z * 30) * (z < 1.4)))
    b.loft(rings, cloth, 22, (True, False))
    b.tube([(0, .004, 1.49), (0, 0, 1.55), (0, -.012, 1.63)], [.058, .050, .052], C['skin'], [{'chest': .5, 'neck': .5}, {'neck': 1}, {'head': 1}], skin, 12)
    # Crossed collar and lapels.
    for k, y in ((1, -.012), (-1, 0)):
        pts = [(0, .078, 1.535), (.062 * k, .05, 1.54), (.088 * k, -.02, 1.525), (.075 * k, -.098 + y, 1.45), (.02 * k, -.134 + y, 1.34), (-.05 * k, -.122 + y, 1.21), (-.10 * k, -.088 + y, 1.11)]
        b.tube(pts, [.022, .024, .026, .028, .028, .026, .022], C['trim'] if k == 1 else C['robe2'], [{'neck': .5, 'chest': .5}, {'chest': 1}, {'chest': 1}, {'chest': 1}, {'chest': 1}, {'spine': 1}, {'spine': .6, 'hips': .4}], cloth, 6, flat=.38, up=(0, -1, .2))
    # Belt, buckle and hanging sash.
    b.loft([dict(c=(0, 0, z), rx=.155 + e, ry=.114 + e, w={'hips': .5, 'spine': .5}, col=C['belt']) for z, e in ((1.045, 0), (1.05, .012), (1.12, .010), (1.125, 0))], cloth, 22, (False, False))
    b.box((0, -.128, 1.085), (.07, .022, .055), C['trim'], {'hips': .5, 'spine': .5}, metal, bevel=.25)
    for k in (-1, 1):
        b.sheet(lambda u, v, k=k: ((.045 * k + (u - .5) * (.045 + .02 * v) + .01 * math.sin(v * 7 + k), -.140 - .07 * v - .008 * math.sin(v * 9), 1.05 - .5 * v),
                                   C['belt'] * (1.3 - .5 * v), {'skirt_f_1': max(0, 1 - 2 * v), 'skirt_f_2': 1 - abs(2 * v - 1), 'skirt_f_3': max(0, 2 * v - 1)}), 2, 10, cloth)


def leg(s, k):
    th, sh, ft = 'thigh_' + s, 'shin_' + s, 'foot_' + s
    pts = [(.095 * k, 0, .98), (.10 * k, -.004, .82), (.106 * k, -.008, .64), (.11 * k, -.012, .52), (.11 * k, .004, .40), (.11 * k, .012, .26), (.11 * k, .018, .13)]
    ws = [{'hips': .5, th: .5}, {th: 1}, {th: 1}, {th: .5, sh: .5}, {sh: 1}, {sh: 1}, {sh: 1}]
    b.tube(pts, [.098, .098, .084, .074, .064, .052, .046], [C['trouser']] * 4 + [C['trouser'] * .8] * 3, ws, cloth, 12)
    # Shin wraps and boot.
    for i in range(6):
        z = .15 + i * .05
        b.loft([dict(c=(.11 * k, .016 - i * .002, z + dz), rx=.052 + i * .0035 + e, ry=.055 + i * .0035 + e, w={sh: 1}, col=C['boot'] * (1.6 if i % 2 else 1.1)) for dz, e in ((0, 0), (.008, .006), (.04, .006), (.048, 0))], cloth, 12, (False, False))
    b.tube([(.11 * k, .05, .05), (.11 * k, .02, .055), (.11 * k, -.06, .045), (.11 * k, -.13, .035), (.11 * k, -.165, .045)], [.036, .052, .046, .036, .014], C['boot'], {ft: 1}, cloth, 10, flat=1.0)
    b.tube([(.11 * k, .02, .16), (.11 * k, .02, .04)], [.054, .05], C['boot'], [{sh: .6, ft: .4}, {ft: 1}], cloth, 12)


def arm_(s, k):
    ua, fa, hd, sl = 'upperarm_' + s, 'forearm_' + s, 'hand_' + s, 'sleeve_' + s
    pts = [(.15 * k, 0, 1.475), (.195 * k, 0, 1.445), (.225 * k, 0, 1.34), (.262 * k, 0, 1.20), (.285 * k, -.006, 1.12), (.328 * k, -.018, .95)]
    ws = [{'chest': 1}, {'shoulder_' + s: .4, ua: .6}, {ua: 1}, {ua: .5, fa: .5}, {fa: 1}, {fa: 1}]
    b.tube(pts, [.060, .070, .058, .050, .046, .036], C['robe'], ws, cloth, 12)
    demon = KIND == 'hero' and s == 'R'
    hc = hexc('#3a2433') if demon else C['skin']
    b.blob((.340 * k, -.026, .895), (.026, .034, .050), hc, {hd: 1}, skin, 10, 7)
    for i in range(4):  # fingers curled round a grip
        y = -.052 + i * .017
        b.tube([(.352 * k, y, .868), (.360 * k, y, .845), (.346 * k, y, .828), (.330 * k, y, .838)], [.010, .010, .009, .007], hc, {hd: 1}, skin, 6)
    b.tube([(.330 * k, -.052, .895), (.322 * k, -.068, .868), (.334 * k, -.072, .848)], [.011, .010, .007], hc, {hd: 1}, skin, 6)
    if KIND in ('hero', 'boss'):  # wide hanging sleeve with a deep cuff
        rings = []
        for t in [i / 8 for i in range(9)]:
            c = Vector((.262 * k, 0, 1.20)).lerp(Vector((.322 * k, -.004, .97)), t)
            r = .054 + .055 * t * t
            col = C['robe'].lerp(C['trouser'] * 1.5, smooth(.72, .78, t)) if KIND == 'hero' else C['robe'] * (1 - .3 * t)
            rings.append(dict(c=c, rx=r, ry=r * 1.12, col=col, w=lambda th, t=t: {fa: 1 - .75 * t * max(0, math.sin(th)), sl: .75 * t * max(0, math.sin(th))},
                              rad=lambda th, t=t: 1 + .07 * t * math.sin(6 * th), off=lambda th, t=t: Vector((0, .13 * t * t * max(0, math.sin(th)), -.16 * t * t * max(0, math.sin(th)) ** 2))))
        b.loft(rings, cloth, 18, (False, False))
    if ARMOR or demon:  # bracer
        for i in range(4):
            t = i / 4
            c = Vector((.283 * k, -.005, 1.13)).lerp(Vector((.322 * k, -.016, .975)), t)
            b.loft([dict(c=c + Vector((.009 * k * q, -.002, -.034 * q)), rx=.052 - .008 * t + e, ry=.054 - .008 * t + e, w={fa: 1}, col=(C['trim'] if i in (0, 3) else C['mantle2'] * 1.6)) for q, e in ((0, 0), (.1, .007), (.9, .004), (1, 0))], metal, 12, (False, False))
    if demon:
        for j in range(3):
            a = j * 2.1
            b.tube([(.283 * k + .056 * math.cos(a + i * .5), -.005 + .056 * math.sin(a + i * .5), 1.14 - i * .035) for i in range(6)], .0045, hexc(glow_col), {fa: 1}, glow, 4)


def head():
    H = {'head': 1}
    face = [(1.600, .030, .034, -.052), (1.612, .044, .050, -.040), (1.635, .056, .066, -.026), (1.665, .066, .082, -.013), (1.70, .072, .090, -.006), (1.74, .075, .094, 0), (1.78, .074, .092, .003), (1.82, .060, .076, .006), (1.85, .030, .040, .008)]
    b.loft([dict(c=(0, y, z), rx=rx, ry=ry, w=H, col=C['skin']) for z, rx, ry, y in face], skin, 18)
    if not ARMOR:
        b.tube([(0, -.090, 1.735), (0, -.104, 1.705), (0, -.116, 1.682), (0, -.098, 1.672)], [.007, .010, .013, .008], C['skin'] * .95, H, skin, 6)
        for k in (-1, 1):
            b.blob((.030 * k, -.0885, 1.722), (.016, .007, .0065), hexc('#0b0708'), H, skin, 8, 5)
            b.tube([(.012 * k, -.095, 1.735), (.032 * k, -.092, 1.744), (.054 * k, -.074, 1.740)], [.004, .006, .003], C['hair'], H, cloth, 5)
            b.blob((.075 * k, .005, 1.705), (.010, .020, .030), C['skin'] * .9, H, skin, 8, 6)
        b.tube([(-.018, -.094, 1.648), (0, -.099, 1.650), (.018, -.094, 1.648)], [.003, .006, .003], C['skin'] * .55, H, skin, 5)

        def cap(d):
            front = smooth(-.15, -.55, d.y) * smooth(.62, .30, d.z)
            low = smooth(-.35, -.8, d.z)
            return 1 - .32 * front - .25 * low + .02 * math.sin(math.atan2(d.y, d.x) * 17)
        b.blob((0, .014, 1.756), (.088, .108, .112), C['hair'], H, cloth, 34, 14, cap)
        # Topknot, tie and pin.
        b.blob((0, .035, 1.895), (.036, .038, .044), C['hair'] * 1.4, H, cloth, 14, 9, lambda d: 1 + .06 * math.sin(math.atan2(d.y, d.x) * 6 + d.z * 5))
        b.loft([dict(c=(0, .030, z), rx=r, ry=r, w=H, col=C['mantle'] if KIND == 'hero' else C['trim']) for z, r in ((1.850, .024), (1.854, .034), (1.870, .032), (1.874, .022))], cloth, 14, (False, False))
        b.tube([(-.085, .035, 1.885), (.085, .035, 1.900)], [.004, .006], C['trim'], H, metal, 6)
        # Loose locks on the hair chain plus short ones framing the face.
        chain = [(1.76, 'head'), (1.52, 'hair_1'), (1.27, 'hair_2'), (1.02, 'hair_3')]
        n = 15 if KIND == 'boss' else 11
        length = 1.0 if KIND == 'boss' else .82
        for i in range(n):
            u = (i / (n - 1) - .5) * 2
            sp = random.uniform(.85, 1.1) * length
            pts, ws = [], []
            for j in range(9):
                t = j / 8 * sp
                z = 1.80 - .76 * t
                pts.append((u * (.074 + .05 * t) + .010 * math.sin(j * 1.3 + i), .085 + .085 * t + .018 * math.sin(j * .9 + i * 2) - .035 * abs(u), z))
                s = max(0, min(2.999, t * 3))
                q = int(s); f = s - q
                names = ['head', 'hair_1', 'hair_2', 'hair_3']
                ws.append({names[q]: 1 - f, names[q + 1]: f})
            b.tube(pts, [.020, .022, .021, .019, .017, .014, .011, .007, .002], C['hair'] * random.uniform(1, 2.0), ws, cloth, 5, flat=.5)
        for k in (-1, 1):
            for m in range(3):
                x = .055 + .012 * m
                b.tube([(x * k, -.070 + .02 * m, 1.80), ((x + .020) * k, -.082 + .02 * m, 1.72), ((x + .018) * k, -.078 + .02 * m, 1.62 - .02 * m), ((x + .004) * k, -.085 + .02 * m, 1.52 - .03 * m)], [.008, .011, .008, .001], C['hair'], [H, H, {'head': .7, 'neck': .3}, {'head': .5, 'neck': .5}], cloth, 5, flat=.5)
    else:
        for k in (-1, 1):  # burning eyes in a dark visor
            b.tube([(.014 * k, -.096, 1.714), (.050 * k, -.082, 1.722)], [.005, .0035], hexc(glow_col), H, glow, 5)
        b.blob((0, .006, 1.765), (.100, .118, .118), C['mantle'] * 1.2 if KIND == 'soldier' else C['trim'] * .8, H, metal, 22, 12, lambda d: 1 - .22 * smooth(-.2, -.6, d.y) * smooth(.45, .1, d.z) - .3 * smooth(-.3, -.8, d.z) + .012 * math.cos(math.atan2(d.y, d.x) * 8))
        b.loft([dict(c=(0, .004, z), rx=rx, ry=rx * 1.16, w=H, col=C['trim']) for z, rx in ((1.752, .098), (1.756, .118), (1.768, .116), (1.780, .100))], metal, 24, (False, False))
        # Neck guard: layered lames open at the face.
        for i in range(3):
            z = 1.735 - i * .045; r = .104 + i * .018
            b.loft([dict(c=(0, .012, z + dz), rx=r + e, ry=(r + e) * 1.12, w={'head': .8, 'neck': .2}, col=C['mantle'] * (1.25 - .15 * i)) for dz, e in ((.012, -.006), (0, .004), (-.040, .016), (-.044, .008))], metal, 18, arc=(math.radians(-32), math.radians(212)))
        # Crest and plume.
        b.tube([(0, .01, 1.875), (0, .012, 1.93), (0, .014, 1.99), (0, .015, 2.03)], [.020, .012, .016, .002], C['trim'], H, metal, 8)
        for i in range(9 if KIND == 'captain' else 6):
            a = (i - 3) * .16
            L = 1.35 if KIND == 'captain' else .8
            b.tube([(0, .014, 1.99), (.04 * math.sin(a), .05 * L, 2.05), (.10 * math.sin(a), .14 * L, 2.03), (.16 * math.sin(a), .22 * L, 1.92), (.18 * math.sin(a), .26 * L, 1.78)], [.008, .014, .016, .012, .001], C['belt'] * random.uniform(1.2, 2.0), [H, H, H, {'head': .5, 'hair_1': .5}, {'hair_1': 1}], cloth, 5, flat=.6)
        if KIND == 'captain':
            for k in (-1, 1):
                b.tube([(.09 * k, -.05, 1.80), (.17 * k, -.06, 1.86), (.20 * k, -.02, 1.96), (.16 * k, .02, 2.05)], [.014, .013, .009, .001], C['trim'], H, metal, 7)


def skirt():
    """Split robe skirt: four overlapping panels, each weighted to its own cloth chain."""
    ang = {'f': -90, 'l': 0, 'k': 90, 'r': 180}
    ragged = KIND in ('hero', 'boss')
    for layer in ((0, 1) if KIND != 'soldier' else (0,)):
        for n, a0 in ang.items():
            half = 52 if n in 'fk' else 46
            base = {0: C['robe2'], 1: C['mantle2'] if KIND == 'hero' else C['robe']}[layer]
            edge = {0: C['trouser'], 1: C['mantle']}[layer]
            ln = (.94 if layer == 0 else .74) * (1.05 if KIND == 'boss' else 1)

            def fn(u, v, n=n, a0=a0, half=half, base=base, edge=edge, ln=ln, layer=layer):
                a = math.radians(a0 + (u - .5) * 2 * half)
                z = 1.075 - ln * v
                fold = .045 * v * math.sin(u * 15 + layer * 2 + a0) + .02 * v * noise.noise(Vector((u * 5, v * 4, a0)))
                rx = .160 + .012 * layer + (.21 + .03 * layer) * v ** .85 + fold
                ry = rx * (.80 + .18 * v)
                if ragged and v > .80:
                    cut = .86 + .13 * noise.noise(Vector((u * 9 + a0, layer * 5, 1.7))) + .05 * noise.noise(Vector((u * 31, a0, 3)))
                    if v > cut + .06:
                        return None
                s = v * 3
                w = {}
                for i in range(1, 4):
                    w[f'skirt_{n}_{i}'] = max(0, 1 - abs(s - (i - .3)))
                w['hips'] = max(0, 1 - v * 5)
                side = abs(u - .5) * 2  # panel edges borrow from the neighbour so gaps stay closed at rest
                if side > .55:
                    order = ['f', 'l', 'k', 'r']; o = order[(order.index(n) + (1 if u > .5 else -1)) % 4]
                    q = (side - .55) * .7
                    for i in range(1, 4):
                        w[f'skirt_{o}_{i}'] = w.get(f'skirt_{o}_{i}', 0) + w[f'skirt_{n}_{i}'] * q
                border = smooth(.90, .95, side) + smooth(.78, .86, v) * (0 if ragged else 1)
                col = base.lerp(edge, min(1, border * .8)) * (1.15 - .45 * v)
                return (math.cos(a) * rx, math.sin(a) * ry, z), col, w
            b.sheet(fn, 14, 18, cloth)


def cape():
    hero = KIND == 'hero'
    holes = KIND != 'captain'
    ln = {'hero': 1.16, 'boss': 1.28, 'captain': 1.16}[KIND]

    def fn(u, v):
        x = (u - .5) * 2
        wd = lerp(.205, .43, v ** .8)
        z = 1.475 - .03 * x * x - ln * v
        y = .125 + (.13 * smooth(.02, .35, v) if KIND == 'captain' else 0) + .10 * v - .06 * x * x * (1 - v) + .035 * v * math.sin(u * 17 + v * 2) + .02 * noise.noise(Vector((u * 4, v * 5, 2)))
        if holes and v > .62:
            cut = .84 + .22 * noise.noise(Vector((u * 7, 3.1, KIND == 'boss'))) + .08 * noise.noise(Vector((u * 29, 1, 0)))
            if v > cut or noise.noise(Vector((u * 9, v * 11, 8))) > .50:
                return None
        s = v * 4
        w = {}
        wa = {'a': max(0, x), 'b': 1 - abs(x), 'c': max(0, -x)}
        for n, k in wa.items():
            for i in range(1, 5):
                w[f'cape_{n}_{i}'] = k * max(0, 1 - abs(s - (i - .4)))
        w['chest'] = max(0, 1 - v * 7)
        trim = smooth(.90, .95, abs(x))
        col = C['mantle'].lerp(C['mantle2'], smooth(.05, .85, v) if hero else smooth(.2, 1, v)).lerp(C['trim'] * .8, trim * .7)
        if hero:
            band = smooth(.03, .0, abs((v * 5.2) % 1 - .5)) * (v < .5)
            col = col.lerp(C['trim'], .5 * band)
        return (x * wd, y, z), col, w
    b.sheet(fn, 22, 26, cloth)


def mantle():
    """Layered shoulder cloth on hero and boss; the hero's ochre reads from the high camera."""
    for i, (z, r, ry) in enumerate(((1.50, .125, .100), (1.475, .205, .135))):
        rings = []
        for t in [j / 6 for j in range(7)]:
            rings.append(dict(c=(0, .012, z - .13 * t * (1 + .3 * i)), rx=r + .085 * math.sin(t * 1.5), ry=ry + .055 * math.sin(t * 1.5),
                              w=lambda th, t=t: (lambda c: {'chest': 1 - .55 * abs(c) * t, 'upperarm_L': .55 * t * max(0, c), 'upperarm_R': .55 * t * max(0, -c)})(math.cos(th)),
                              col=C['mantle'].lerp(C['trim'], .85 * smooth(.80, .9, t)) * (1.1 - .2 * i), rad=lambda th, t=t, i=i: 1 + .035 * t * math.sin(11 * th + i)))
        b.loft(rings, cloth, 30, (False, False))
    if KIND == 'hero':
        for k in (-1, 1):
            b.blob((.185 * k, -.01, 1.475), (.050, .055, .034), C['trim'], {'shoulder_' + ('L' if k > 0 else 'R'): .6, 'chest': .4}, metal, 12, 8, lambda d: 1 + .10 * math.cos(math.atan2(d.y, d.x) * 5))
        b.blob((0, -.142, 1.36), (.020, .012, .026), hexc(glow_col), {'chest': 1}, glow, 8, 6)
    else:  # old wound glowing through the boss's robe
        b.tube([(-.10, -.118, 1.43), (-.05, -.138, 1.385), (-.01, -.142, 1.33), (.05, -.134, 1.27), (.08, -.112, 1.21)], [.002, .006, .007, .005, .001], hexc(glow_col), [{'chest': 1}] * 3 + [{'chest': .5, 'spine': .5}, {'spine': 1}], glow, 5)


def armor():
    # Lamellar cuirass: stepped rows of scales.
    rows = 8
    for i in range(rows):
        t = i / (rows - 1)
        z = 1.10 + .335 * t
        rx = lerp(.158, .206, smooth(0, .75, t)) - .030 * smooth(.8, 1, t); ry = lerp(.120, .146, smooth(0, .7, t)) - .02 * smooth(.8, 1, t)
        w = {'spine': 1 - smooth(.35, .65, t), 'chest': smooth(.35, .65, t)}
        col = C['mantle'].lerp(C['robe'], .25 + .35 * (i % 2)) if KIND == 'soldier' else C['robe'].lerp(C['trim'], .4 * (i % 2))
        b.loft([dict(c=(0, 0, z + dz), rx=rx + e, ry=ry + e, w=w, col=col, rad=lambda th, i=i: 1 + .016 * abs(math.sin(11 * th + (i % 2) * math.pi / 2))) for dz, e in ((-.022, -.004), (-.020, .012), (.018, .004), (.028, -.004))], metal, 44, (False, False), jitter=.18)
    b.blob((0, -.142, 1.355), (.050, .022, .050), C['trim'], {'chest': 1}, metal, 16, 8, lambda d: 1 + .07 * math.cos(math.atan2(d.z, d.x) * 8))
    # Pauldrons.
    for k, s in ((1, 'L'), (-1, 'R')):
        for i in range(4 if KIND == 'captain' else 3):
            c = Vector((.200 * k + .018 * i * k, 0, 1.475 - .046 * i))
            r = .086 + .008 * i + (.014 if KIND == 'captain' else 0)
            b.loft([dict(c=c + Vector((.012 * k * q, 0, -.05 * q)), rx=r * m, ry=r * m * 1.12, w={'shoulder_' + s: .45, 'upperarm_' + s: .55}, col=(C['trim'] if i == 0 else C['mantle'].lerp(C['robe'], .4))) for q, m in ((-.55, .35), (-.4, .72), (0, .98), (.7, 1.07), (.75, .98))], metal, 18, (True, False), jitter=.15)
        if KIND == 'captain':
            for j in range(3):
                b.tube([(.21 * k, -.05 + .05 * j, 1.50), (.27 * k, -.06 + .06 * j, 1.55), (.30 * k, -.06 + .06 * j, 1.62)], [.016, .011, .001], C['trim'], {'shoulder_' + s: .6, 'upperarm_' + s: .4}, metal, 6)
    # Tassets ride the skirt chains.
    for n, a0 in (('f', -90), ('l', 0), ('k', 90), ('r', 180)):
        for r in range(4):
            for q in (-1, 0, 1):
                a = math.radians(a0 + q * 27)
                rad_ = .185 + .032 * r; z = 1.02 - .085 * r
                M3 = Matrix.Rotation(a + math.pi / 2, 3, 'Z') @ Matrix.Rotation(math.radians(20), 3, 'X')
                b.box((math.cos(a) * rad_, math.sin(a) * rad_ * .84, z), (.088 + .012 * r, .014, .092), (C['mantle'].lerp(C['trim'], .12 + .2 * (r % 2)) if KIND == 'soldier' else C['robe'].lerp(C['belt'], .5 * (r % 2))),
                      {f'skirt_{n}_1': 1 - r * .22, f'skirt_{n}_2': r * .22}, metal, M3, jitter=.2)
    # Shin plates.
    for k, s in ((1, 'L'), (-1, 'R')):
        b.loft([dict(c=(.11 * k, .008, z), rx=r, ry=r * 1.1, w={'shin_' + s: 1}, col=C['mantle']) for z, r in ((.50, .050), (.49, .078), (.36, .074), (.20, .060), (.185, .050))], metal, 14, arc=(math.radians(-170), math.radians(-10)))
    if KIND == 'captain':  # paired war banners
        for k in (-1, 1):
            b.tube([(.06 * k, .16, 1.18), (.17 * k, .20, 1.75), (.27 * k, .24, 2.40)], [.010, .010, .006], C['boot'] * 2, {'chest': 1}, metal, 6)
            b.sheet(lambda u, v, k=k: ((lerp(.15, .265, 1 - v * .78) * k + u * .30 * k * (1 - .25 * v), .235 + .03 * math.sin(u * 5 + v * 3) + .10 * u, 2.36 - .62 * v - .10 * u),
                                       C['mantle'].lerp(C['trim'], .8 * smooth(.80, .92, max(u, abs(2 * v - 1)))), {'chest': 1 - .5 * u, 'cape_%s_1' % ('a' if k > 0 else 'c'): .5 * u}), 8, 12, cloth)


torso(); head(); skirt()
for s, k in (('L', 1), ('R', -1)):
    leg(s, k); arm_(s, k)
if KIND != 'soldier':
    cape()
if ARMOR:
    armor()
else:
    mantle()
b.ao(samples=18, dist=.22, strength=.85)
ob = b.build(KIND, 42, arm=arm)
clips = R.bake_actions(arm) if KIND == 'hero' else {}
export(KIND, dict(kind='character', tris=b.tris, sockets=[x[0] for x in R.bone_table() if x[0].startswith('socket_')], clothChains=['cape_a', 'cape_b', 'cape_c', 'skirt_f', 'skirt_k', 'skirt_l', 'skirt_r', 'hair', 'sleeve'], clips=clips, clipSource='hero'), anims=True)
