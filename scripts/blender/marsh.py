"""The jade marsh at night: stumps of carved jade pillars, pale standing slabs, drowned trees, and table mountains in the mist.
Reference: trailer 72 to 76 s. Blender +Y is the far side from the game camera, +X is screen right. The ground is flat out to PLAY; red in its vertex colour is where water stands, green is shade."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import numpy as np
reset(53); PLAY = 15.0
nz = lambda x, y=0.0, z=0.0: noise.noise(Vector((x, y, z)))


def low(x, y):
    """How far the ground lies under the water: above .5 it stands open. A dry rise in the middle, meres round it."""
    r = math.hypot(x, y); return max(0, min(1, .5 + 1.15 * (.62 * nz(x * .13 + 3.7, y * .13 + 1.2) + .30 * nz(x * .33, y * .33 + 9)) + .10 * smooth(4, 9, r) - .30 * smooth(4.5, 1.5, r)))


def height(x, y):
    r = math.hypot(x, y); out = smooth(PLAY + .5, PLAY + 9, r); return -.10 * smooth(.45, .62, low(x, y)) + out * (.7 * nz(x * .1, y * .1, 5) + .5 * max(0, y) / max(r, .1) + .15) + .03 * nz(x * .7, y * .7) * smooth(3, 6, r)


ground = material('mire', .95); jade = material('celadon', .55); slab = material('stone', .93); wood = material('bark', .96); far = material('mesa', 1.0); colliders, tri = [], {}
def solid(x, y, r): colliders.append([round(x, 2), round(-y, 2), round(r, 2)])


b = Builder(); m = b.mat(ground); rings = [0, .8]; rows = []
while rings[-1] < 46: rings.append(rings[-1] + max(.42, .040 * rings[-1]))
for k, r in enumerate(rings):
    row = []
    for j in range(112):
        a = TAU * j / 112; x, y = r * math.cos(a), r * math.sin(a); row.append(b.vert((x, y, height(x, y)), (low(x, y), .84 + .22 * nz(x * .4, y * .4, 2), 0)))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for j in range(112): b.face((p[j], q[j], q[(j + 1) % 112], p[(j + 1) % 112]), m)
b.build('marsh_ground', 80); tri['ground'] = b.tris

# ---- jade pillars, broken off, each with worn cloud bands ---------------------------------------
b = Builder(); J0, J1, J2 = hexc('#1d4a49'), hexc('#4d9c94'), hexc('#b4ecdc')


def pillar(x, y, h, r, seed, lean=(0, 0)):
    solid(x, y, r * 1.12); z0 = height(x, y) - .4; n = 30; rings = []
    for k in range(n + 1):
        t = k / n; band = abs(math.sin(t * h * 4.2 + seed)); w = r * (1.10 - .10 * t + .10 * smooth(.75, .95, band)) * (1 - .30 * smooth(.95, 1.0, t))
        carve = lambda th, t=t, band=band: 1 + .085 * math.sin(th * 5 + 5 * t * h + seed) * math.sin(t * h * 7 + 2 * math.sin(th * 2 + seed)) * (1 - smooth(.6, .9, band)) - .16 * smooth(.25, .55, nz(math.cos(th) * 1.3 + seed, math.sin(th) * 1.3, t * h * .8)) - (.62 * smooth(.70, .86, t + .34 * nz(math.cos(th) * 1.2 + seed, math.sin(th) * 1.2, 3)))
        rings.append(dict(c=(x + lean[0] * t, y + lean[1] * t, z0 + (h + .4) * t), rx=w, ry=w, w={}, rad=carve, col=lambda th, carve=carve, t=t: J0.lerp(J1, smooth(.86, 1.03, carve(th))).lerp(J2, .75 * smooth(1.0, 1.06, carve(th)))))
    b.loft(rings, jade, 36, (False, True), jitter=.25)


for a in ((-9.2, 3.4, 1.9, .55, 1, (.2, .1)), (-10.4, 2.3, .8, .48, 2), (8.3, 1.2, 2.3, .60, 3, (-.25, .15)), (10.2, .1, 1.2, .52, 4), (9.4, -2.6, .6, .50, 5), (-5.2, 11.2, 2.8, .62, 6, (0, -.2)), (4.4, 12.4, 1.5, .56, 7), (-12.4, -5.2, 1.3, .55, 8, (.3, 0)), (6.6, -9.6, .9, .50, 9), (13.8, 8.6, 3.0, .66, 10), (-14.2, 9.4, 3.6, .70, 11, (.3, .2)), (1.4, 17.5, 3.2, .7, 12)): pillar(*a)
rnd = random.Random(3)
for k in range(26):  # drums and shards of them, half sunk
    a = rnd.uniform(0, TAU); r = rnd.uniform(6, 16); x, y = r * math.cos(a), r * math.sin(a); s = rnd.uniform(.16, .42); b.box((x, y, height(x, y) + s * .1), (s * 2, s * rnd.uniform(1, 1.6), s), J0.lerp(J1, rnd.random()), {}, jade, Euler((rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.uniform(0, 3))).to_matrix(), taper=.88, bevel=.25, jitter=.5)
b.ao(12, .9, .85, floor=0); b.build('marsh_jade', 60); tri['jade'] = b.tris

# ---- pale slabs, standing and leaning ---------------------------------------------------------------
b = Builder(); S0, S1 = hexc('#8d959b'), hexc('#e2e6e8')
for x, y, h, w, t in ((-7.8, 9.6, 1.7, .9, .12), (3.2, 14.6, 2.1, 1.0, -.1), (11.4, 6.4, 1.8, .9, .2), (12.6, 5.6, .9, .7, -.3), (-13.2, .6, 1.5, .8, -.15), (-16, 14, 3.2, 1.3, .1), (8, 19, 3.4, 1.4, -.08), (18, 14, 3.0, 1.2, .14), (-3.6, 21, 3.6, 1.5, .05)):
    solid(x, y, w * .55); b.box((x, y, height(x, y) + h * .42), (w, w * .34, h), S0.lerp(S1, rnd.uniform(.3, .9)), {}, slab, Euler((t, t * .6, rnd.uniform(-.5, .5))).to_matrix(), taper=.80, bevel=.18, jitter=.5)
b.ao(10, .8, .8, floor=0); b.build('marsh_slabs', 46); tri['slabs'] = b.tris

# ---- drowned trees: a bent trunk and long limbs that hang ------------------------------------------------
b = Builder(); B0, B1 = hexc('#0d0f12'), hexc('#2b2c2e')


def limb(p, d, L, r, depth, rnd, hang):
    pts, rr, p, n = [], [], Vector(p), 10; d = Vector(d).normalized()
    for i in range(n + 1):
        t = i / n; pts.append(p.copy()); rr.append(max(.008, r * (1 - .8 * t))); q = noise.noise_vector(p * .7 + Vector((r * 50, 0, 0))); d = (d + q * .55 + Vector((0, 0, -hang * t))).normalized(); p = p + d * L / n
        if depth and i >= 3 and rnd.random() < .62: a = rnd.uniform(0, TAU); limb(pts[-1], d + Vector((math.cos(a), math.sin(a), .35)) * .9, L * rnd.uniform(.38, .62), rr[-1] * .62, depth - 1, rnd, .42)
    b.tube(pts, rr, [B0.lerp(B1, rnd.random()) for _ in pts], {}, wood, 7 if r > .1 else 4, (True, False), jitter=.5)


for i, (x, y, dx, dy, L, r) in enumerate(((13.2, 2.6, -.35, .2, 5.4, .38), (-12.8, 6.2, .3, .1, 4.8, .34), (-17, -2, .3, .3, 5.6, .4), (18.5, 9, -.2, 0, 6.6, .46), (-6.5, 17.5, .2, -.1, 5.4, .36), (9.5, 15.5, -.3, -.2, 4.6, .3))):
    solid(x, y, r * 1.5); limb((x, y, height(x, y) - .3), (dx, dy, 1), L, r, 2, random.Random(80 + i), .06)
b.build('marsh_trees', 60); tri['trees'] = b.tris

# ---- table mountains and towers of rock in the mist, seen only as shapes ---------------------------------
b = Builder(); rnd = random.Random(12)
for x, y, w, h in ((-62, 88, 11, 27), (-34, 104, 24, 21), (6, 112, 30, 30), (46, 100, 24, 26), (78, 84, 22, 36), (-88, 70, 16, 20), (30, 74, 6, 12), (-16, 78, 5, 11)):
    rings = []; s = rnd.uniform(0, 50)
    for k in range(9):
        t = k / 8; flat = 1 - .30 * t ** .7 + .06 * nz(s, t * 5); rad = lambda th, t=t, s=s: 1 + .24 * nz(math.cos(th) * 1.6 + s, math.sin(th) * 1.6, t * 1.2) + .10 * nz(math.cos(th) * 5 + s, math.sin(th) * 5, t * 3)
        rings.append(dict(c=(x, y, -4 + (h + 4) * t), rx=w * flat, ry=w * .6 * flat, w={}, rad=rad, col=hexc('#3a4654')))
    b.loft(rings, far, 26, (False, True), jitter=.2)
b.build('marsh_far', 70); tri['far'] = b.tris
export('marsh', dict(kind='diorama', tris=sum(tri.values()), parts=tri, colliders=colliders, radius=PLAY))
