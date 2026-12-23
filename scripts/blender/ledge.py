"""The broken ledge where the scaled beast lives: bare sandstone worn into thin beds, dark scrub, dead roots, and a drop into fog on the right.
Reference: trailer 130.5 to 136.5 s. Blender +Y is the far side from the game camera, +X is screen right. The rock is flat out to PLAY.
  ledge.py <outdir> model    ledge.glb
  ledge.py <outdir> relief   strata.webp, a height map of the whole place, SPAN metres across, row 0 on the far side
Both are read off the same fields, so the painted beds run on into the carved ones at the brink."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import numpy as np
PLAY, SPAN, N = 12.5, 40.0, 2048; reset(29)


def grain(lo, hi, seed):
    """Noise with features between lo and hi cycles across SPAN, mean 0, spread 1."""
    f = np.fft.rfft2(np.random.default_rng(seed).standard_normal((N, N))); ky, kx = np.fft.fftfreq(N) * N, np.fft.rfftfreq(N) * N; q = np.hypot(ky[:, None], kx[None, :]); band = np.exp(-(q / hi) ** 2) * (1 - np.exp(-(q / lo) ** 2)) / np.maximum(q, 1); a = np.fft.irfft2(f * band, (N, N)); return a / a.std()


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


ax = (np.arange(N) + .5) / N * SPAN - SPAN / 2; X, Y = np.meshgrid(ax, ax)  # row 0 is the near side here
w1, w2, broad, mid = grain(2, 7, 1), grain(2, 7, 2), grain(1.2, 4, 3), grain(9, 34, 4)
EN = np.interp(np.arange(-26, 26.01, .25), np.arange(-26, 27, 2.0), np.random.default_rng(8).uniform(-1, 1, 27)); EN = np.convolve(EN, np.hanning(9) / np.hanning(9).sum(), 'same')


def brink(y):
    """Where the rock ends, by distance up the frame: it bows out round the fight and is bitten into elsewhere."""
    y = np.asarray(y, float); return np.maximum(np.sqrt(np.maximum(0, PLAY ** 2 - y * y)), 8.6) + 2.3 + 1.5 * np.interp(y, np.arange(-26, 26.01, .25), EN) + .35 * np.sin(y * 1.9) + .18 * np.sin(y * 4.3 + 1)


R = np.hypot(X, Y); D = brink(Y + .5 * w1) - X
F = broad + .16 * w1 + .05 * mid; where = step(.15, .75, w2 * .8 + .35 * broad) * step(3.2, 5.0, np.hypot(X - .6, Y + .5) + w1)  # beds show in patches, never right under the first meeting
S = 11 * step(.05, .95, F) + 7 * step(-1.5, -.65, F) + 13 * step(3.4, .1, D + .25 * mid); near = step(3.6, 1.9, D + .3 * w1); beds = np.maximum(where, near)
gy, gx = np.gradient(S, SPAN / N); steep = np.hypot(gx, gy); beds = beds * step(.5, 1.6, steep)
sand = step(-.10, .22, .75 * grain(2.2, 6, 5) + .35 * broad + .22 * mid) * (1 - .55 * beds)

if 'relief' in sys.argv:
    f = S + .05 * mid + .03 * grain(60, 200, 11); f = f - np.floor(f); own = np.sin(np.floor(S) * 12.9898) * 43758.5453; own = own - np.floor(own)
    lip = .10 + (.55 + .35 * own) * f ** .75 * (1 - step(.93, 1.0, f)); fine, peb = grain(150, 420, 6), grain(45, 130, 7); crack = np.exp(-(grain(3, 12, 9) / .035) ** 2) * step(.2, 1.0, grain(3, 9, 10))
    flat = .50 + .060 * mid + .035 * fine + (1 - sand) * .055 * peb - .30 * crack; h = flat * (1 - beds) + (lip + .020 * fine + .025 * peb) * beds
    im = bpy.data.images.new('strata', N, N, alpha=False); im.colorspace_settings.name = 'Non-Color'; px = np.ones((N, N, 4), np.float32); px[..., :3] = np.clip(h, 0, 1)[..., None]; im.pixels.foreach_set(px.ravel()); im.file_format = 'WEBP'; im.save(filepath=os.path.join(out_dir(), 'strata.webp'), quality=70); print('EXPORTED strata.webp'); sys.exit(0)

rockm = material('rockbed', .93); stone = material('stub', .95); wood = material('root', .95); colliders, tri = [], {}
at = lambda A, x, y: float(A[min(N - 1, max(0, int((y / SPAN + .5) * N))), min(N - 1, max(0, int((x / SPAN + .5) * N)))])


def solid(x, y, r): colliders.append([round(x, 2), round(-y, 2), round(r, 2)])  # three.js x,z


def height(x, y):
    """Flat where the fight is. Behind and to the left the beds climb in shelves; in front they sink into scrub; at the brink they step down."""
    r = math.hypot(x, y); q = Vector((x, y, 0)); d = float(brink(y)) - x; out = smooth(PLAY + 1.0, PLAY + 10, r + 1.4 * noise.noise(q * .2)); back = max(0, y * .55 - x * .45) / max(r, .1); k = out * (3.6 * back + .5) * (1 + .4 * noise.noise(q * .13)); n = 3.2; j = math.floor(k * n); shelf = (j + smooth(.72, 1.0, k * n - j)) / n
    return shelf + .02 * noise.noise(q * .6) * smooth(4, 7, r) - 1.6 * out * max(0, -y) / max(r, .1) - (.62 * smooth(1.8, 0, d) + .10 * math.floor(4 * smooth(2.0, 0, d))) * smooth(2.0, 1.4, d)


# ---- the rock: rows across, columns counted back from the brink so the edge is clean ------------
b = Builder(); m = b.mat(rockm); s = [0]
while s[-1] < 42: s.append(s[-1] + min(.62, .16 + .022 * s[-1]))
ys = [-18 + 42 * i / 126 for i in range(127)]; rows = []
for y in ys:
    e = float(brink(y)); row = []
    for k in s:
        x = e - k; z = height(x, y); inside = abs(x) < SPAN / 2 and abs(y) < SPAN / 2; sd, bd = (at(sand, x, y), at(beds, x, y)) if inside else (.35, .3)
        row.append(b.vert((x, y, z), (sd, .92 + .16 * noise.noise(Vector((x, y, 0)) * .5), bd)))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(len(s) - 1): b.face((p[i + 1], p[i], q[i], q[i + 1]), m)
last = [r[0] for r in rows]
for i in range(1, 31):  # the face below: hard beds stand proud, soft ones are undercut
    dep = 13 * (i / 30) ** 1.5; row = []
    for j, y in enumerate(ys):
        o = b.v[rows[j][0]]; bed = noise.noise(Vector((3.1, y * .10, dep * 1.9))) + .5 * noise.noise(Vector((7.7, y * .5, dep * 3.7))); x = o.x + .10 * dep + .42 * bed * min(1, i / 4) + 1.1 * noise.noise(Vector((1.3, y * .22, dep * .16))) * min(1, dep / 3); row.append(b.vert((x, y + .2 * noise.noise(Vector((y, dep, 2))), o.z - dep), (.25, (.62 + .3 * bed) * (1 - .45 * i / 30), 1)))
    for j in range(len(ys) - 1): b.face((last[j], row[j], row[j + 1], last[j + 1]), m)
    last = row
b.build('ledge_rock', 60); tri['rock'] = b.tris

# ---- fluted stumps, the last of beds that have worn away ------------------------------------------
b = Builder(); C0, C1, C2 = hexc('#3a2c28'), hexc('#7d5645'), hexc('#a98672')


def stump(x, y, h, r, seed, lean=(0, 0)):
    solid(x, y, r * 1.12); z0 = height(x, y) - .35; n = 22; rings = []; o = Vector((seed * 3.1, seed * 1.7, 0))
    for k in range(n + 1):
        t = k / n; z = z0 + (h + .35) * t; bed = noise.noise(Vector((seed, 0, z * 3.4))); w = r * (1.28 - .42 * smooth(0, .55, t) + .10 * smooth(.7, .95, t) - .5 * smooth(.95, 1.0, t)) * (1 + .10 * bed)
        fl = lambda th, z=z, t=t: 1 - .20 * abs(math.sin(th * 4.5 + 1.6 * noise.noise(Vector((math.cos(th) * 2, math.sin(th) * 2, z * .4)) + o))) * (1 - .5 * t) + .14 * noise.noise(Vector((math.cos(th) * 1.4, math.sin(th) * 1.4, z * .6)) + o)
        rings.append(dict(c=(x + lean[0] * t * t, y + lean[1] * t * t, z), rx=w, ry=w * .9, w={}, rad=fl, col=lambda th, z=z, bed=bed, fl=fl: C0.lerp(C1, smooth(.72, 1.0, fl(th))).lerp(C2, max(0, .5 * bed + .35 * smooth(.9, 1.1, fl(th))))))
    b.loft(rings, stone, 40, (False, True), jitter=.25)


for a in ((-3.6, -12.9, 1.7, .62, 1), (-2.6, -13.6, 1.1, .50, 2, (.2, 0)), (-12.6, 6.8, 2.2, .80, 3, (-.2, .1)), (-11.7, 8.1, 1.2, .55, 4), (6.4, 12.9, 2.0, .70, 5), (7.6, 12.2, .9, .46, 6), (-14.4, -3.4, 1.8, .74, 7), (-4.4, 14.6, 2.7, .92, 8, (0, .3)), (8.7, -10.9, 1.2, .52, 9)): stump(*a)
rnd = random.Random(13)
for i in range(74):  # loose slabs, thickest along the foot of the shelves and the brink
    a = rnd.uniform(0, TAU); r = rnd.uniform(9.5, 19); x, y = r * math.cos(a), r * math.sin(a)
    if x > float(brink(y)) - .5: x = float(brink(y)) - rnd.uniform(.5, 1.6)
    sz = rnd.uniform(.18, .62) * (1 if r > PLAY else .55); R3 = Euler((rnd.uniform(-.22, .22), rnd.uniform(-.22, .22), rnd.uniform(0, 3))).to_matrix(); b.box((x, y, height(x, y) + sz * .05), (sz * 1.6, sz * rnd.uniform(.8, 1.3), sz * rnd.uniform(.22, .42)), C0.lerp(hexc('#6c6058'), rnd.random()), {}, stone, R3, taper=rnd.uniform(.72, .95), bevel=.2, jitter=.4)
b.ao(12, .9, .8, floor=0); b.build('ledge_stumps', 46); tri['stumps'] = b.tris

# ---- dead roots, lying over the rock like ink lines --------------------------------------------------
b = Builder(); B0, B1 = hexc('#171312'), hexc('#4b3b33')


def root(p, d, L, r, depth, rnd):
    pts, rr, n = [], [], 9; p = Vector(p); d = Vector(d).normalized()
    for i in range(n + 1):
        t = i / n; pts.append(Vector((p.x, p.y, height(p.x, p.y) + r * .5 + .16 * L * .3 * math.sin(math.pi * t) * abs(noise.noise(p * .7))))); rr.append(r * (1 - .86 * t) * (1 + .25 * noise.noise(p * 3))); q = noise.noise_vector(p * .55 + Vector((r * 40, 0, 0))); d = (d + Vector((q.x, q.y, 0)) * .75).normalized(); p = p + d * L / n
        if depth and i in (3, 5, 7) and rnd.random() < .85: a = rnd.choice((-1, 1)) * rnd.uniform(.5, 1.0); root(pts[-1], Matrix.Rotation(a, 3, 'Z') @ d, L * rnd.uniform(.38, .6), rr[-1] * .72, depth - 1, rnd)
    b.tube(pts, rr, [B0.lerp(B1, .3 + .6 * rnd.random()) for _ in pts], {}, wood, 6, (True, True), jitter=.5)


for i, (x, y, a, L, r) in enumerate(((-13.5, 2.5, -.5, 5.6, .13), (-12.8, -5.4, .35, 5.2, .12), (-10.6, 11.2, -.2, 6.4, .14), (-1.0, 14.8, .25, 5.6, .12), (11.6, 8.4, 2.6, 4.4, .10), (-8.2, -11.8, .9, 4.6, .11), (12.4, -4.2, 2.2, 3.4, .08), (3.5, -13.6, 1.9, 3.4, .08))): root((x, y, 0), (math.cos(a), math.sin(a), 0), L, r, 2, random.Random(60 + i))
b.build('ledge_roots', 70); tri['roots'] = b.tris
export('ledge', dict(kind='diorama', tris=sum(tri.values()), parts=tri, colliders=colliders, radius=PLAY, span=SPAN, brink=[round(float(brink(-z)), 2) for z in np.arange(-20, 20.1, 1.0)]))
