"""Humanoids on the shared rig: soldier / captain (heavenly host), boss (Cheng Ying), elder (the old man in white). The hero has a script of his own, hero.py."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import rig as R
import costume

KIND = sys.argv[sys.argv.index('--') + 2]
reset({'soldier': 11, 'captain': 17, 'boss': 23, 'elder': 29}[KIND])
arm = R.make_rig('rig')
b = Builder()

PAL = {
    'soldier': dict(skin='#8d6c55', hair='#0f0d0f', robe='#56655f', robe2='#2a1e17', mantle='#1f2c2b', mantle2='#141b1b', trim='#a3967c', trouser='#25302f', boot='#2c211a', belt='#2a201b'),
    'captain': dict(skin='#0d0a0a', hair='#3b0d0b', robe='#4a3420', robe2='#1d2014', mantle='#444a26', mantle2='#262a16', trim='#b39a4a', trouser='#30351f', boot='#1b1512', belt='#3a2412'),
    'boss': dict(skin='#a99585', hair='#141315', robe='#6f6b65', robe2='#151312', mantle='#332f2b', mantle2='#1c1917', trim='#4a443c', trouser='#1d1b19', boot='#141312', belt='#1e1b19'),
    'elder': dict(skin='#a88f7f', hair='#cfcfd6', robe='#a3a4a8', robe2='#c4c3c4', mantle='#d2d1d3', mantle2='#8d8c90', trim='#6d6e76', trouser='#8f8e92', boot='#2b2a2c', belt='#4a4b52'),
}[KIND]
C = {k: hexc(v) for k, v in PAL.items()}
cloth = material('cloth', .92, 0, double=True)
skin = material('skin', .6)
metal = material('metal', .46, .45)
glow_col = {'soldier': '#7df5d8', 'captain': '#ffc65a', 'boss': '#ff2a1a', 'elder': '#dfe6ff'}[KIND]
glow = material('glow', .5, 0, emissive=hexc(glow_col), strength=5)
VISOR = KIND == 'captain'
costume.dress(b, C, (cloth, skin, metal, glow), glow_col, dict(boss=.82, captain=.62, soldier=.62, elder=.74)[KIND])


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
    # Belt, buckle and hanging sash.
    b.loft([dict(c=(0, 0, z), rx=.155 + e, ry=.114 + e, w={'hips': .5, 'spine': .5}, col=C['belt']) for z, e in ((1.045, 0), (1.05, .012), (1.12, .010), (1.125, 0))], cloth, 22, (False, False))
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
        b.loft([dict(c=(.11 * k, .016 - i * .002, z + dz), rx=.052 + i * .0035 + e, ry=.055 + i * .0035 + e, w={sh: 1}, col=(C['trim'] * .9 if KIND == 'soldier' and i % 2 else C['boot'] * (1.6 if i % 2 else 1.1))) for dz, e in ((0, 0), (.008, .006), (.04, .006), (.048, 0))], cloth, 12, (False, False))
    b.tube([(.11 * k, .05, .05), (.11 * k, .02, .055), (.11 * k, -.06, .045), (.11 * k, -.13, .035), (.11 * k, -.165, .045)], [.036, .052, .046, .036, .014], C['boot'], {ft: 1}, cloth, 10, flat=1.0)
    b.tube([(.11 * k, .02, .16), (.11 * k, .02, .04)], [.054, .05], C['boot'], [{sh: .6, ft: .4}, {ft: 1}], cloth, 12)


def arm_(s, k):
    ua, fa, hd, sl = 'upperarm_' + s, 'forearm_' + s, 'hand_' + s, 'sleeve_' + s
    pts = [(.15 * k, 0, 1.475), (.195 * k, 0, 1.445), (.225 * k, 0, 1.34), (.262 * k, 0, 1.20), (.285 * k, -.006, 1.12), (.328 * k, -.018, .95)]
    ws = [{'chest': 1}, {'shoulder_' + s: .4, ua: .6}, {ua: 1}, {ua: .5, fa: .5}, {fa: 1}, {fa: 1}]
    b.tube(pts, [r * (1 if KIND == 'captain' else .74) for r in (.060, .070, .058, .050, .046, .036)], C['robe'], ws, cloth, 12)  # sleeves in costume.py cover it
    hc = C['skin']
    b.blob((.340 * k, -.026, .895), (.026, .034, .050), hc, {hd: 1}, skin, 10, 7)
    for i in range(4):  # fingers curled round a grip
        y = -.052 + i * .017
        b.tube([(.352 * k, y, .868), (.360 * k, y, .845), (.346 * k, y, .828), (.330 * k, y, .838)], [.010, .010, .009, .007], hc, {hd: 1}, skin, 6)
    b.tube([(.330 * k, -.052, .895), (.322 * k, -.068, .868), (.334 * k, -.072, .848)], [.011, .010, .007], hc, {hd: 1}, skin, 6)


def head():
    H = {'head': 1}
    face = [(1.600, .030, .034, -.052), (1.612, .044, .050, -.040), (1.635, .056, .066, -.026), (1.665, .066, .082, -.013), (1.70, .072, .090, -.006), (1.74, .075, .094, 0), (1.78, .074, .092, .003), (1.82, .060, .076, .006), (1.85, .030, .040, .008)]
    b.loft([dict(c=(0, y, z), rx=rx, ry=ry, w=H, col=C['skin']) for z, rx, ry, y in face], skin, 18)
    if not VISOR:
        b.tube([(0, -.090, 1.735), (0, -.104, 1.705), (0, -.116, 1.682), (0, -.098, 1.672)], [.007, .010, .013, .008], C['skin'] * .95, H, skin, 6)
        for k in (-1, 1):
            b.blob((.030 * k, -.0885, 1.722), (.016, .007, .0065), hexc('#0b0708'), H, skin, 8, 5)
            b.tube([(.012 * k, -.095, 1.735), (.032 * k, -.092, 1.744), (.054 * k, -.074, 1.740)], [.004, .006, .003], C['hair'], H, cloth, 5)
            b.blob((.075 * k, .005, 1.705), (.010, .020, .030), C['skin'] * .9, H, skin, 8, 6)
        b.tube([(-.018, -.094, 1.648), (0, -.099, 1.650), (.018, -.094, 1.648)], [.003, .006, .003], C['skin'] * .55, H, skin, 5)
    else:
        for k in (-1, 1):  # burning eyes in a dark visor
            b.tube([(.014 * k, -.096, 1.714), (.050 * k, -.082, 1.722)], [.005, .0035], hexc(glow_col), H, glow, 5)


def skirt():
    """Split robe skirt: four overlapping panels, each weighted to its own cloth chain."""
    ang = {'f': -90, 'l': 0, 'k': 90, 'r': 180}
    ragged = KIND not in ('soldier', 'elder')
    seams, rows = (20, 12) if KIND == 'boss' else (16, 10)
    for layer in (0, 1):
        for n, a0 in ang.items():
            half = 52 if n in 'fk' else 46
            base = {0: C['robe2'], 1: C['mantle']}[layer]
            edge = {0: C['trouser'], 1: C['mantle2']}[layer]
            ln = (.92 if layer == 0 else .74 if KIND != 'soldier' else .58) if KIND != 'elder' else (1.01, .90)[layer]

            def fn(u, v, n=n, a0=a0, half=half, base=base, edge=edge, ln=ln, layer=layer):
                a = math.radians(a0 + (u - .5) * 2 * half)
                z = 1.075 - ln * v * (1 - .14 * v ** 4 * costume.tear(u, a0 + layer * 5) * ragged)
                f = costume.drape(u, v, a0 * .1 + layer * 5, 3)
                fold = .085 * v * (f - .45) + .02 * v * noise.noise(Vector((u * 5, v * 4, a0)))
                rx = .160 + .014 * layer + (.21 + .03 * layer) * (1.18 if KIND == 'captain' else .92 if KIND == 'boss' else .52 if KIND == 'elder' else 1) * v ** .85 + fold
                ry = rx * (.80 + .18 * v)
                if ragged and v > .86 and noise.noise(Vector((u * 21, a0, layer + v * 9))) > .32:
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
                col = base.lerp(edge, min(1, border * .8)) * (1.15 - .45 * v) * (.60 + .75 * f) * (1 + .3 * noise.noise(Vector((u * 26, v * 20, a0))))
                return (math.cos(a) * rx, math.sin(a) * ry, z), col, w
            b.sheet(fn, seams, rows, cloth)


torso(); head(); skirt()
for s, k in (('L', 1), ('R', -1)):
    leg(s, k); arm_(s, k)
getattr(costume, KIND)()
b.ao(samples=18, dist=.22, strength=.85)
ob = b.build(KIND, 42, arm=arm)
export(KIND, dict(kind='character', tris=b.tris, sockets=[x[0] for x in R.bone_table() if x[0].startswith('socket_')], clothChains=['cape_a', 'cape_b', 'cape_c', 'skirt_f', 'skirt_k', 'skirt_l', 'skirt_r', 'hair', 'sleeve']), anims=True)
