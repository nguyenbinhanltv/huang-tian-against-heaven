"""The great well whose dark channel the hero's meridians grow round. Reference: 210.5 to 219 s, seen straight down.
well.webp    the wall, lit, from above: 80 x 50 units, up is away from the viewer
depth.webp   its height from -2 to 1, small; the game bends a mesh with it so the rings slide over one another as the view moves
slip.webp    a blank bamboo slip, 1.2 x 9.4 units with a clear edge; the game writes a technique's name on it"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import numpy as np
reset(12); DRAFT = 'draft' in sys.argv; rn = random.Random(12); rg = np.random.default_rng(12)
W, H, SX, SY = (1600, 1000, 80.0, 50.0) if DRAFT else (4096, 2560, 80.0, 50.0); PX = W / SX  # pixels per unit
X, Y = np.meshgrid((np.arange(W, dtype=np.float32) + .5) / PX - SX / 2, (np.arange(H, dtype=np.float32) + .5) / PX - SY / 2); R, A = np.hypot(X, Y), np.arctan2(Y, X)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---- noise: white noise shaped in frequency, so any feature size costs the same ----------------------------------
FY, FX = np.fft.fftfreq(H)[:, None].astype(np.float32) * PX, np.fft.rfftfreq(W)[None].astype(np.float32) * PX; F = np.hypot(FX, FY)


def field(size, fall=1.6):
    """Unit-variance noise whose largest features are about `size` units across."""
    s = np.fft.rfft2(rg.standard_normal((H, W), dtype=np.float32)); f0 = 1 / size; s *= 1 / (1 + (F / f0) ** 2) ** (fall / 2 + .25) * (F > f0 * .15); n = np.fft.irfft2(s, s=(H, W)).astype(np.float32); return n / n.std()


def soft(a, r):
    """Gaussian blur, r in units."""
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (math.pi * F * r) ** 2), s=(H, W)).astype(np.float32)


def wrap(n, turns, rows):
    """Lay a noise picture round the well: `turns` widths of it to a full circle, `rows` pixels to a unit of radius."""
    u, v = (A / TAU * turns * W) % W, (R * rows) % H; i, j = u.astype(np.int32), v.astype(np.int32); fu, fv = u - i, v - j; i1, j1, i, j = (i + 1) % W, (j + 1) % H, i % W, j % H; return (n[j, i] * (1 - fu) + n[j, i1] * fu) * (1 - fv) + (n[j1, i] * (1 - fu) + n[j1, i1] * fu) * fv


n1, n2, n3, grain = field(3.2), field(.9), field(6.5), field(.16, 1.2)
Z, tone, warm, mark = np.zeros((H, W), np.float32), np.full((H, W), .5, np.float32), np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
rag = R + .13 * n1 + .07 * n2  # every ring's edge is broken by the same wear


def slabs(r0, r1, cuts, z, gap=.05, lost=.10, tilt=.05, t=.5):
    """One course of curved slabs with worn joints; some are cracked away."""
    b = np.sort((np.arange(cuts) + rg.uniform(-.28, .28, cuts)) / cuts * TAU - math.pi); k = np.searchsorted(b, A) % cuts; near = np.minimum(np.abs((A - b[k] + math.pi) % TAU - math.pi), np.abs((A - b[k - 1] + math.pi) % TAU - math.pi)) * R + .025 * n2 + .02 * n1
    on = (rag > r0) & (rag <= r1); lean, high, dirt, gone = rg.uniform(-tilt, tilt, cuts), rg.normal(0, .05, cuts), rg.uniform(.82, 1.16, cuts), rg.random(cuts) < lost
    edge = np.minimum(near, np.minimum(rag - r0, r1 - rag)); body = z + high[k] + lean[k] * (R - (r0 + r1) / 2) + .022 * n2 + .008 * grain; hole = gone[k] & (n1 + .22 * n2 > -.1); body = np.where(hole, body - .30 - .16 * n1 - .05 * n2, body); cut = sm(gap * .3, gap + .05, edge)
    Z[on] = (body - .30 * (1 - cut))[on]; tone[on] = (t * dirt[k] * (.45 + .55 * cut) * np.where(hole, .45, 1))[on]


# ---- from the outside in ---------------------------------------------------------------------------------------------
strata = 1 - np.abs(wrap(n3, 2, PX * 1.9)); rip = 1 - np.abs(wrap(n1, 1, PX * 1.5)); fold = sm(-1.2, 1.4, field(7.0, 2.2)); Z[:] = -1.25 + 1.5 * fold + .34 * np.clip(strata, -1, 1) + .20 * np.clip(rip, -1, 1) + .06 * n2 + .02 * grain; tone[:] = .16 + .26 * fold + .10 * np.clip(rip, 0, 1)  # beyond the masonry it is torn rock
slabs(29.6, 34.6, 19, .22, .08, .34, .08, .30); slabs(27.4, 29.6, 30, .12, .06, .10, .05, .40); slabs(25.7, 27.4, 40, -.22, .05, .10, .05, .42); slabs(23.9, 25.7, 44, -.50, .05, .14, .05, .40)
ch = (rag > 19.4) & (rag <= 23.9); flow = 1 - np.abs(wrap(n3, 1, PX * 2.6)) * .8; fine = 1 - np.abs(wrap(n1, 1, PX * 3.2)) * .8; Z[ch] = (-1.75 + .42 * flow + .20 * fine + .03 * grain)[ch]; tone[ch] = (.085 + .10 * np.clip(fine, 0, 1) ** 3)[ch]  # the dark channel, combed along its run
slabs(16.5, 19.4, 38, .0, .05, .08, .03, .74); mid = np.abs(rag - 17.95 - .05 * np.sin(A * 9)); on = (rag > 16.5) & (rag < 19.4); Z[on] -= (.16 * (1 - sm(.02, .07, mid)))[on]
floor = (rag > 10.9) & (rag <= 16.5); Z[floor] = (-.42 + .09 * n1 + .05 * n2 + .010 * grain)[floor]; tone[floor] = (.25 + .06 * n1 + .04 * n2)[floor]
for r0, w, z in ((16.05, .26, .22), (15.62, .13, .02), (11.25, .24, .16), (10.72, .26, .05), (24.0, .16, -.36)):
    k = np.clip(1 - np.abs(R + .03 * n2 + .02 * n1 - r0) / w, 0, 1); chip = sm(-1.5, -.9, n1 + .5 * n2); up = z - .25 + .25 * np.sqrt(np.clip(1 - (1 - k) ** 2, 0, 1)); hit = (k > 0) & (chip > .5); Z[hit] = np.maximum(Z, up)[hit]; tone[hit] = (.50 + .12 * n2 + .08 * n1)[hit]

# ---- things raised from the wall: strokes with a round back ----------------------------------------------------------


def stroke(pts, w0, w1, z, rise, col=None, scale=0.0, heat=0.0, belly=1.0):
    """A tapering rope over the wall. `scale` lays overlapping scales of that size along it."""
    p = np.array(pts, np.float32); m = max(w0, w1) * 1.1 + .02; lo, hi = p.min(0) - m, p.max(0) + m; i0, i1 = [int(np.clip((v + SX / 2) * PX, 0, W)) for v in (lo[0], hi[0])]; j0, j1 = [int(np.clip((v + SY / 2) * PX, 0, H)) for v in (lo[1], hi[1])]
    if i1 - i0 < 1 or j1 - j0 < 1: return
    x, y = X[j0:j1, i0:i1], Y[j0:j1, i0:i1]; best, run, side, at = np.full(x.shape, 9, np.float32), np.zeros_like(x), np.zeros_like(x), 0.0; L = np.hypot(*(p[1:] - p[:-1]).T).sum()
    for a, b in zip(p[:-1], p[1:]):
        d = b - a; l = float(np.hypot(*d)) + 1e-6; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (l * l), 0, 1); ex, ey = x - a[0] - t * d[0], y - a[1] - t * d[1]; s = (at + t * l) / L; w = w0 + (w1 - w0) * s; q = np.hypot(ex, ey) / w; c = q < best; best[c] = q[c]; run[c] = (at + t * l)[c]; side[c] = (np.sign(d[0] * ey - d[1] * ex) * q)[c]; at += l
    hit = best < 1; h = z + rise * np.sqrt(np.clip(1 - best ** 2, 0, 1)) ** belly; shade = np.ones_like(x)
    if scale:  # rounded scales in rows, each lying over the row behind it
        row, col3 = run / (scale * .55), side * 3.0; top = np.full_like(x, -1.0)
        for j in (1, 0, -1): k = np.floor(row) + j; o = .5 * (k % 2); c = np.floor(col3 + o) + .5 - o; d = np.hypot((col3 - c) * 1.25, (row - k) * .62); on = (d < 1) & (row >= k - .2); top = np.where(on, 1 - .55 * np.clip(row - k, 0, 2) / 2 - .5 * d ** 4, top)
        lap = np.clip(top, 0, 1); h = h + .10 * lap - .06; shade = .42 + .85 * lap
    zz = Z[j0:j1, i0:i1]; over = hit & (h > zz); zz[over] = h[over]
    if col is not None: tt = tone[j0:j1, i0:i1]; tt[over] = (col * shade)[over]; warm[j0:j1, i0:i1][over] = heat


pol = lambda r, a: (r * math.cos(a), r * math.sin(a))


def curl(r, a, s, f, col=.42):
    """A cloud curl: a spiral with a tail that trails off."""
    c = pol(r, a); n = 26; stroke([(c[0] + f * s * (.12 + .88 * k) * math.cos(k * 7.2 + a), c[1] + s * (.12 + .88 * k) * math.sin(k * 7.2 + a)) for k in (i / n for i in range(n + 1))], .10 * s + .02, .05 * s, -.40, .22, col)


def dragon(a0, span, f, r0=13.0):
    """A long coiled body in scales, with a flame ridge, claws, horns and a mane that streams back; cloud covers parts of it."""
    n = 90; at = lambda k: pol(r0 + f * 1.25 * math.sin(k * 9.6 + .5) * (1 - .35 * k), a0 + span * (k - .034 * math.sin(k * 19.2 + 1.0))); body = [at(i / n) for i in range(n + 1)]; wd = lambda k: .66 * math.sin(math.pi * min(1, .30 + .70 * k)) ** .7 * (1 - .25 * k) + .05
    for i in range(0, n, 9): stroke(body[i:i + 11], wd(i / n), wd(min(1, (i + 10) / n)), -.42 + .06 * math.sin(i * .35), .55, .60, .24, .55)
    for i in range(3, n - 4):
        p, q = body[i], body[i + 1]; dx, dy = q[0] - p[0], q[1] - p[1]; l = math.hypot(dx, dy) + 1e-6; w = wd(i / n); nx, ny = -dy / l * f, dx / l * f; e = (p[0] + nx * w * .8, p[1] + ny * w * .8); s = .5 + w; stroke([e, (e[0] + nx * .22 * s + dx / l * .22, e[1] + ny * .22 * s + dy / l * .22), (e[0] + nx * .42 * s + dx / l * .62, e[1] + ny * .42 * s + dy / l * .62)], .085, .010, -.25, .22, .50, 0, .3)
    h, g = body[0], body[3]; ax = math.atan2(h[1] - g[1], h[0] - g[0]); go = lambda a, l, b=0: (h[0] + math.cos(ax + a) * l - math.sin(ax) * b, h[1] + math.sin(ax + a) * l + math.cos(ax) * b)
    stroke([go(math.pi, .3), go(0, .3), go(0, .55)], .62, .40, -.30, .66, .54, .13, .3); stroke([go(0, .5), go(.10, .95), go(.22, 1.30)], .30, .15, -.12, .46, .60, .10, .3); stroke([go(-.30, .5), go(-.42, .9), go(-.34, 1.15)], .17, .08, -.2, .36, .5, 0, .3); stroke([go(.55, .40), go(.5, .44)], .12, .12, .16, .22, .80, 0, .3); stroke([go(.22, 1.26), go(.3, 1.36)], .13, .09, .1, .3, .7, 0, .3)
    for s in (1, -1):
        stroke([go(math.pi, .1, s * .3), go(math.pi, .8, s * .8), go(math.pi, 1.5, s * .75), go(math.pi, 1.9, s * .95)], .10, .015, .12, .24, .66, 0, .3); stroke([go(math.pi, .75, s * .78), go(math.pi, 1.0, s * 1.15)], .06, .012, .1, .2, .6, 0, .3)
        for k in range(18): t = rn.uniform(0, 1); stroke([go(math.pi, i / 11 * (1.1 + 1.7 * t), s * (.22 + 1.15 * t * (i / 11) ** .8 + .15 * math.sin(i * .75 + k * 1.7))) for i in range(12)], .065, .008, .0, .22, rn.uniform(.36, .66), 0, .6)
        stroke([go(0, 1.1, s * .1), go(0, 1.35, s * .5), go(0, 1.0, s * .95), go(0, .5, s * 1.35), go(0, .1, s * 1.3)], .034, .009, .05, .15, .66, 0, .3)
    for k in (.20, .46, .70):
        i = int(k * n); p, q = body[i], body[i + 1]; dx, dy = q[0] - p[0], q[1] - p[1]; l = math.hypot(dx, dy) + 1e-6; s = rn.choice((1, -1)); nx, ny = -dy / l * s, dx / l * s; el = (p[0] + nx * .75 - dx / l * .45, p[1] + ny * .75 - dy / l * .45); e = (p[0] + nx * 1.15 + dx / l * .1, p[1] + ny * 1.15 + dy / l * .1); stroke([p, el, e], .24, .10, -.34, .42, .48, .14, .25)
        for c in (-.9, -.3, .3, .9): stroke([e, (e[0] + nx * .24 + dx / l * c * .35, e[1] + ny * .24 + dy / l * c * .35), (e[0] + nx * .16 + dx / l * c * .62, e[1] + ny * .16 + dy / l * c * .62)], .060, .010, -.2, .26, .62, 0, .3)
        for c in range(5): stroke([(el[0] - dx / l * j * .16 + nx * math.sin(j + c) * .07 + nx * c * .06, el[1] - dy / l * j * .16 + ny * math.sin(j + c) * .07 + ny * c * .06) for j in range(6)], .05, .008, -.1, .2, .5, 0, .4)
    for k in range(7):
        c = body[rn.randint(8, n)]; j = rn.uniform(.35, .62); d = rn.choice((1, -1)); q = rn.uniform(0, 6.3)
        for m in range(3): stroke([(c[0] + d * j * (.10 + (.9 - .22 * m) * t) * math.cos(t * 6.6 + q), c[1] + j * (.10 + (.9 - .22 * m) * t) * math.sin(t * 6.6 + q)) for t in (i / 22 for i in range(23))], .10 - .02 * m, .03, -.12 + .06 * m, .26, .44, 0, .4)


for k in range(150):  # water running under everything
    a, r = rn.uniform(-math.pi, math.pi), rn.uniform(11.2, 15.4); l = rn.uniform(.10, .30); stroke([pol(r + .16 * math.sin(i * .9 + k), a + l * i / 12) for i in range(13)], .055, .010, -.42, .14, rn.uniform(.30, .44), 0, .4)
for k in range(5): dragon(k * TAU / 5 + .34 + rn.uniform(-.06, .06), 1.12, 1 if k % 2 else -1)
for k in range(70):
    a = rn.uniform(-math.pi, math.pi); r = rn.uniform(11.6, 15.2)
    if Z[int((r * math.sin(a) + SY / 2) * PX), int((r * math.cos(a) + SX / 2) * PX)] < -.2: curl(r, a, rn.uniform(.25, .55), rn.choice((1, -1)), rn.uniform(.32, .46))
for k in range(8):  # bosses: a nail head in a ring
    for r, s in ((16.05, .46), (10.72, .36), (24.6, .34), (29.6, .5)):
        a = k * TAU / 8 + (.0 if r < 20 else .19); c = pol(r, a)
        for q, up in ((s, .10), (s * .72, .26), (s * .36, .40)): stroke([c, (c[0] + .01, c[1])], q, q, -.05, up, .58 if q > s * .5 else .75, 0, .6, .5)

# The gallery on the left: beams that cross the rings, and steps between them.
for a, r0, r1 in ((math.radians(163), 11.0, 15.2), (math.radians(176), 11.0, 15.4), (math.radians(153), 23.2, 34), (math.radians(168), 23.0, 34)):
    n = 14; stroke([pol(r0 + (r1 - r0) * i / n, a) for i in range(n + 1)], .52, .52, .02, .34, .34, 0, .5, .25); stroke([pol(r0 + (r1 - r0) * i / n, a) for i in range(n + 1)], .20, .20, .22, .24, .42, .5, .5, .4)
for r0, r1, n, a0, a1 in ((11.4, 15.0, 8, 164.5, 174.5), (24.4, 30.4, 11, 154.5, 166.5)):
    for i in range(n): r = r0 + (r1 - r0) * i / (n - 1); stroke([pol(r, math.radians(a0 + (a1 - a0) * j / 9)) for j in range(10)], .13, .13, .0, .26, .34, 0, .2, .3)

# Torn strips: bark, cloth, roots, whatever it was. They cling to every broken edge and all hang the same way.
def shreds(n, r0, r1, l0, l1, lean, spread=.35, col=(.30, .52), w=.055):
    for _ in range(n if not DRAFT else n // 3):
        r, a = rn.uniform(r0, r1), rn.uniform(-math.pi, math.pi); clump = noise.noise(Vector((a * 7, r * .8, 3)))
        if clump < .02: continue
        d = a + math.pi / 2 * lean + rn.uniform(-spread, spread); l = rn.uniform(l0, l1) * (.5 + 1.6 * clump); p, pts = pol(r, a), []
        for i in range(5): pts.append(p); d += rn.uniform(-.35, .35); p = (p[0] + math.cos(d) * l / 4, p[1] + math.sin(d) * l / 4)
        z = float(Z[int(np.clip((pts[0][1] + SY / 2) * PX, 0, H - 1)), int(np.clip((pts[0][0] + SX / 2) * PX, 0, W - 1))]); stroke(pts, w * rn.uniform(.6, 1.5), .006, z - .02, .16, rn.uniform(*col), 0, rn.uniform(.1, .5))


shreds(3400, 18.3, 20.0, .7, 2.2, .55, col=(.10, .34), w=.085); shreds(2600, 23.0, 24.6, .6, 2.0, -.6, col=(.20, .44)); shreds(1500, 15.4, 16.6, .3, .9, .4); shreds(1100, 10.4, 11.5, .3, 1.0, .5, col=(.30, .6)); shreds(3600, 26, 42, .6, 2.6, -.75, .6, col=(.20, .42), w=.08)

# Inscriptions: patches of small characters cut into the pale ring and rubbed with cinnabar.
c = max(4, round(.20 * PX)); atlas = np.zeros((40, c, c), np.float32)
for g in atlas:
    for _ in range(rn.randint(4, 6)):
        k = rn.randint(1, max(1, c - 3)); q, e = sorted((rn.randint(0, c - 3), rn.randint(2, c - 2))); g[(k, slice(q, e + 1)) if rn.random() < .58 else (slice(q, e + 1), k)] = 1
u, v = (A + math.pi) * 17.9 * PX, (R - 16.75) * PX; cu, cv = (u // c).astype(int), (v // c).astype(int); block = cu // 9; pick = rg.random(4096); rows = rg.integers(5, 12, 4096); ink = (pick[block % 4096] < .62) & (cu % 9 < 7) & (cv >= 0) & (cv < rows[block % 4096]) & (R < 19.1) & (np.abs(R - 17.95) > .12) & (n2 > -1.1)
ids = rg.integers(0, 40, 9973); mark = np.where(ink, atlas[ids[(cu * 131 + cv * 977) % 9973], (v % c).astype(int) % c, (u % c).astype(int) % c], 0).astype(np.float32); Z -= .05 * mark

# ---- colour: slate, cool; edges worn pale and hollows left dark, the way the original is painted ---------------------
lift = Z - soft(Z, .22); wide = Z - soft(Z, 1.1); k = np.clip(tone * (1 + 2.6 * np.clip(lift, -.22, .20)) * (1 + .30 * np.clip(wide, -1, .7)) * (1 + .10 * n2 + .07 * grain), .012, 1.1)[..., None]
cool, brown = np.array([.205, .235, .285], np.float32), np.array([.255, .215, .190], np.float32); blend = np.clip(warm + .16 + .16 * n3 + .5 * sm(-14, -34, X), 0, 1)[..., None]; rgb = (cool * (1 - blend) + brown * blend) * k; far = sm(27, 40, R)[..., None]; rgb *= 1 - .45 * far; rgb = rgb * (1 - mark[..., None] * .8) + np.array([.62, .27, .13], np.float32) * mark[..., None] * (.75 + .35 * np.clip(n2, -1, 1))[..., None]

# ---- into Blender: a mesh for the large shapes, the full height for the small ones -------------------------------------
sc = bpy.context.scene; r = sc.render


def image(name, a, data):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], float_buffer=True, is_data=data); px = np.ones((*a.shape[:2], 4), np.float32); px[..., :3] = a if a.ndim == 3 else a[..., None]; im.pixels.foreach_set(px.ravel()); return im


GX, GY = (800, 500) if DRAFT else (1700, 1062); low = soft(Z, .05); gx, gy = np.meshgrid(np.linspace(0, W - 1, GX), np.linspace(0, H - 1, GY)); zi = low[gy.round().astype(int), gx.round().astype(int)]; co = np.stack([(gx + .5) / PX - SX / 2, (gy + .5) / PX - SY / 2, zi], -1).reshape(-1, 3).astype(np.float32)
i = np.arange(GX * GY).reshape(GY, GX); quad = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); rr = np.hypot(co[:, 0], co[:, 1])[quad].min(1); quad = quad[rr > 10.35]
me = bpy.data.meshes.new('wall'); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(quad.size); me.loops.foreach_set('vertex_index', quad.ravel().astype(np.int32)); me.polygons.add(len(quad)); me.polygons.foreach_set('loop_start', np.arange(0, quad.size, 4, dtype=np.int32)); me.update(); me.shade_smooth()
m = material('wall', .80); T = m.node_tree; N, L = T.nodes, T.links; bs = N['Principled BSDF']; cn = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (.5, .5, 0); mp.inputs['Scale'].default_value = (1 / SX, 1 / SY, 1); L.new(cn.outputs['Object'], mp.inputs[0])
tex = []
for a in (rgb, Z - low): t = N.new('ShaderNodeTexImage'); t.image = image('map%d' % len(tex), a, True); t.extension = 'EXTEND'; L.new(mp.outputs[0], t.inputs[0]); tex.append(t)
L.new(tex[0].outputs[0], bs.inputs['Base Color']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = 1; L.new(tex[1].outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], bs.inputs['Normal']); me.materials.append(m); o = bpy.data.objects.new('wall', me); sc.collection.objects.link(o)

# ---- the shaft: tiers of rafters closing in on an open sky -------------------------------------------------------------
DEEP, MOUTH = 18.0, 4.56; timber = material('timber', .7); vc = timber.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; timber.node_tree.links.new(vc.outputs[0], timber.node_tree.nodes['Principled BSDF'].inputs['Base Color']); b = Builder(); wood, pale = hexc('#4d423c'), hexc('#8b7b70'); oct_ = lambda r, z, k: Vector((r * math.cos(k * TAU / 8 + .26), r * math.sin(k * TAU / 8 + .26), z)); TIER = [(9.75, -.9), (8.35, -5.0), (6.95, -9.6), (5.55, -14.0), (MOUTH, -DEEP)]
def bar(p, q, w, h, col, up=Vector((0, 0, 1))):
    d = (q - p); l = d.length; d = d / l; s = d.cross(up).normalized() * w / 2; t = s.cross(d).normalized() * h; c = [col * (1 + .5 * noise.noise(p * 3 + Vector((i, 0, 0)))) for i in range(3)]; v = [b.vert(x, c[0]) for x in (p - s, p + s, q + s, q - s, p - s + t, p + s + t, q + s + t, q - s + t)]; m = b.mat(timber)
    for f in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): b.face([v[i] for i in f], m)
for j, ((r0, z0), (r1, z1)) in enumerate(zip(TIER, TIER[1:])):
    for k in range(8):
        a0, a1, c0, c1 = oct_(r0, z0, k), oct_(r0, z0, k + 1), oct_(r1, z1, k), oct_(r1, z1, k + 1); mt = b.mat(timber); q = [b.vert(p, wood * .55) for p in (a0, a1, c1, c0)]; b.face(q, mt); inn = -((a0 + a1) / 2).normalized(); inn.z = 0; inn.normalize(); out = (inn + Vector((0, 0, .35))).normalized()
        for i in range(1, 12): t = i / 12; p, q = a0.lerp(a1, t), c0.lerp(c1, t); bar(p + inn * .02, q + inn * .02, .22, .11, wood * rn.uniform(.75, 1.3), out)
        for t, w, h, cc in ((.0, .34, .30, pale), (.36, .12, .16, wood * 1.4), (.70, .12, .16, wood * 1.4)): bar(a0.lerp(c0, t) + inn * .06, a1.lerp(c1, t) + inn * .06, w * 1.6, h, cc, out)
        bar(a0 + inn * .02, c0 + inn * .02, .30, .24, pale * .8, out); s = oct_(r0 - .16, z0 + .25, k); b.blob(s, (.30, .30, .22), pale * 1.1, {}, timber, 12, 8)
for i in range(96):  # the flat between the round mouth and the first tier
    a, c = (k * TAU / 96 + .26 for k in (i, i + 1)); e = lambda a: 9.75 * math.cos(TAU / 16) / math.cos((a - .26) % (TAU / 8) - TAU / 16); b.face([b.vert((r * math.cos(t) , r * math.sin(t), z), wood * 1.3) for r, t, z in ((10.8, a, -.35), (10.8, c, -.35), (e(c), c, -.85), (e(a), a, -.85))][::-1], b.mat(timber))
b.build('shaft', 40); sky = material('sky', .5, emissive=Vector((1, .985, .96)), strength=3.2); b = Builder(); q = b.mat(sky); b.face([b.vert((30 * math.cos(k * TAU / 24), 30 * math.sin(k * TAU / 24), -DEEP - .1), (1, 1, 1)) for k in range(24)], q); o = b.build('sky'); o.visible_diffuse = o.visible_glossy = False

# ---- light and camera ---------------------------------------------------------------------------------------------------
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.40, .50, .78, 1); bg.inputs[1].default_value = .42


def lamp(kind, at, to, energy, col, **k):
    d = bpy.data.lights.new(kind, kind); d.energy = energy; d.color = col
    for n, v in k.items(): setattr(d, n, v)
    o = bpy.data.objects.new(kind, d); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)


lamp('SUN', (-20, 14, 14), (0, 0, 0), 1.15, (.78, .86, 1), angle=.12)
lamp('SPOT', (-34, 24, 26), (-19, 7.5, 0), 26000, (1, .93, .86), spot_size=math.radians(44), spot_blend=1, shadow_soft_size=.8)  # the haze of daylight on the upper left
lamp('SPOT', (22, -13.0, 24), (-7.9, 4.2, -2.6), 420000, (1, .97, .92), spot_size=math.radians(12), spot_blend=.30, shadow_soft_size=.08)  # the one shaft of sun, on the far side of the opening
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = SX; o = bpy.data.objects.new('c', cam); o.location = (0, 0, 40); sc.collection.objects.link(o); sc.camera = o
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 10 if DRAFT else 20; sc.cycles.use_denoising = True; sc.cycles.seed = 1; sc.cycles.max_bounces = 3; sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'WEBP'; r.image_settings.quality = 74
r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.filepath = os.path.join(out_dir(), 'well.webp'); bpy.ops.render.render(write_still=True)
s = 1024; d = soft(Z, .12); jj, ii = np.meshgrid(np.arange(640), np.arange(s), indexing='ij'); d = np.clip((d[((jj + .5) / 640 * H).astype(int), ((ii + .5) / s * W).astype(int)] + 2) / 3, 0, 1)
def save(name, a, data, alpha=False):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=alpha); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; px = np.ones((*a.shape[:2], 4), np.float32); px[..., :a.shape[2]] = np.clip(a, 0, 1); im.pixels.foreach_set(px.ravel()); im.file_format = 'WEBP'; im.save(filepath=os.path.join(out_dir(), name), quality=88)
save('depth.webp', np.repeat(d[..., None], 3, 2), True)

# ---- the slip: split bamboo gone green with age, tied twice --------------------------------------------------------------
w, h, q = 96, 752, 80.0; x, y = np.meshgrid((np.arange(w) + .5) / q - .6, (np.arange(h) + .5) / q); g = lambda s, a, b: np.array([[noise.noise(Vector((i * a, j * b, s))) for i in range(w)] for j in range(h)], np.float32)
fibre, blot, crack = g(1, .55, .012), g(2, .05, .016), g(3, .16, .02); edge = np.minimum(.50 - np.abs(x + .012 * blot), np.minimum(y - .20, 9.20 - y) + .03 * fibre); a = sm(0, .03, edge); lit = (.62 + .30 * np.sqrt(np.clip(1 - (x / .56) ** 2, 0, 1)) - .10 * x) * (1 + .16 * fibre + .10 * blot) * (.60 + .40 * sm(0, .10, edge)) * (1 - .5 * sm(.52, .60, crack))
c = np.array([.41, .44, .37]) * (1 - .5 * sm(-.1, .5, blot)[..., None]) + np.array([.29, .33, .25]) * .5 * sm(-.1, .5, blot)[..., None]; c = c * lit[..., None]; c = c * (.72 + .28 * sm(0, 1.6, y))[..., None]; c += (sm(6.95, 9.2, y) * .06)[..., None]
for at in (1.95, 7.05):  # cord: two turns of twisted twine, and the shade it throws
    for k in range(2): v = (y - at - k * .085 - .012 * np.sin(x * 9 + k)) / .042; on = (np.abs(v) < 1) & (np.abs(x) < .53); tw = .55 + .45 * np.sin((x * 46 + v * 1.5)); c = np.where(on[..., None], np.array([.23, .19, .13]) * (tw * np.sqrt(np.clip(1 - v ** 2, 0, 1)) + .12)[..., None] * 1.5, c * (1 - .45 * np.exp(-((y - at + .06 - k * .085) / .05) ** 2) * (np.abs(v) >= 1))[..., None]); a = np.maximum(a, on * 1.0)
save('slip.webp', np.dstack([c, a]), False, True)
json.dump({'span': [SX, SY], 'relief': [-2, 1], 'slip': [1.2, 9.4]}, open(os.path.join(out_dir(), 'well.meta.json'), 'w'))
