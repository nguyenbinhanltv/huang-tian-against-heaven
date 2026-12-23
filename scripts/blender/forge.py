"""The forge slab the hero's weapons are put together on. Reference shot: weapon-table (162.3 to 168 s).
table.webp   a broken slab carved with flame clouds, held up by roots over a dark hollow; 1.2 times the frame each way, so odd window shapes still find picture there"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import numpy as np
reset(9); DRAFT = 'draft' in sys.argv; rn = random.Random(9)
sc = bpy.context.scene; r = sc.render
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 12 if DRAFT else 48; sc.cycles.use_denoising = True; sc.cycles.seed = 1; sc.cycles.max_bounces = 4
r.image_settings.file_format = 'WEBP'; r.image_settings.quality = 80; sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.30, .30, .48, 1); bg.inputs[1].default_value = .13

# ---- the camera, and a way to lay things out from the trailer's own pixels -------------------------------
EL, DIST, SPAN = math.radians(62), 24.0, 9.0  # SPAN units fill the frame's 1920 pixels at the slab
FWD, UP, RIGHT = Vector((0, math.cos(EL), -math.sin(EL))), Vector((0, math.sin(EL), math.cos(EL))), Vector((1, 0, 0)); EYE = -FWD * DIST


def on(px, py, z=0.0):
    """Where the sight line through a pixel of the 1920 x 1080 frame meets height z."""
    d = FWD * DIST + RIGHT * ((px - 960) / 1920 * SPAN) + UP * ((540 - py) / 1920 * SPAN); return EYE + d * ((z - EYE.z) / d.z)


RIM = [(100, 505), (118, 452), (165, 408), (250, 356), (350, 312), (452, 272), (560, 238), (640, 224), (760, 227), (900, 221), (1075, 214), (1200, 222), (1330, 238), (1500, 262), (1640, 298), (1762, 332), (1862, 380), (1916, 418), (1880, 470), (1835, 500), (1760, 550), (1672, 602), (1592, 634), (1528, 688), (1400, 712), (1190, 734), (1010, 727), (860, 733), (700, 722), (560, 704), (478, 688), (398, 646), (300, 616), (236, 598), (196, 556), (142, 536)]
P = [on(x, y).to_2d() for x, y in RIM]; C = Vector((0.0, .28))
XY0, SIZE = (-4.8, -1.9), (9.6, 4.6)

# ---- the carving, drawn as a height picture ----------------------------------------------------------------
IW, IH = (1300, 623) if DRAFT else (2600, 1246); gx, gy = np.meshgrid(np.linspace(0, 1, IW) * SIZE[0] + XY0[0], np.linspace(0, 1, IH) * SIZE[1] + XY0[1]); relief = np.zeros((IH, IW), np.float32)


def stroke(pts, w0, w1):
    """Raise a line that thins from w0 to w1 along its length."""
    p = np.array(pts, np.float32); seg = np.concatenate([p[:-1] + (p[1:] - p[:-1]) * t for t in (0, .5)]); along = np.concatenate([(np.arange(len(p) - 1) + t) / (len(p) - 1) for t in (0, .5)]); lo, hi = p.min(0) - w0 * 2, p.max(0) + w0 * 2
    i0, i1 = [int(np.clip((v - XY0[0]) / SIZE[0] * IW, 0, IW)) for v in (lo[0], hi[0])]; j0, j1 = [int(np.clip((v - XY0[1]) / SIZE[1] * IH, 0, IH)) for v in (lo[1], hi[1])]
    if i1 <= i0 or j1 <= j0: return
    X, Y = gx[j0:j1, i0:i1], gy[j0:j1, i0:i1]; best = np.zeros_like(X, np.float32)
    for (x, y), k in zip(seg, along): w = w0 + (w1 - w0) * k; best = np.maximum(best, np.clip(1.25 - np.hypot(X - x, Y - y) / w, 0, 1))
    relief[j0:j1, i0:i1] = np.maximum(relief[j0:j1, i0:i1], best * best * (3 - 2 * best))


def flame(px, py, s, f, tilt, turns=1.05):
    """A flame cloud: an eye under a hood, and long tongues that swing out of it and thin away, all flowing the same way."""
    o = on(px, py); c, sn = math.cos(tilt), math.sin(tilt); put = lambda u, v: (o.x + f * s * (u * c - v * sn), o.y + s * (u * sn + v * c)); n = 26; W = .125 * s + .012
    stroke([put(-.23 * q * math.cos(a), .21 * q * math.sin(a)) for q, a in ((.10 + .90 * i / n, math.pi * 2 * turns * (1 - i / n) - .5 * math.pi) for i in range(n + 1))], W * .50, W * .85)
    for t, (l, lift, amp) in enumerate(((1.9, .24, .36), (1.5, .00, -.28), (1.2, -.24, .24))):
        l *= rn.uniform(.8, 1.2); ph = rn.uniform(-.5, .5); stroke([put(l * k - .06, lift * (1 - .8 * k) + amp * math.sin(k * 4.6 + ph + t * .4) * k ** .8 - .10 * k) for k in (i / 44 for i in range(45))], W * (1.05 - .14 * t), W * .12)
    stroke([put(-.36 - .16 * math.sin(k * 2.6), -.12 + .74 * k) for k in (i / 14 for i in range(15))], W * .8, W * .15)


for px, py, s, f, tilt in ((345, 556, .52, 1, .05), (560, 580, .34, 1, .3), (590, 392, .32, -1, -.1), (470, 430, .36, 1, .35), (300, 462, .30, 1, .2), (640, 268, .30, -1, .05), (780, 256, .24, 1, 0), (560, 655, .38, 1, .05), (700, 684, .30, 1, .0), (500, 500, .30, 1, -.1), (1250, 672, .40, 1, .1), (1400, 640, .30, -1, -.2), (1452, 432, .36, -1, .0), (1330, 470, .28, -1, .2), (1420, 330, .36, 1, -.1), (1560, 372, .34, 1, -.15), (1650, 432, .42, 1, .05), (1700, 356, .24, 1, -.1), (1570, 520, .34, -1, .1), (1180, 252, .30, 1, -.05), (1060, 690, .22, -1, 0), (880, 696, .20, 1, .1), (1270, 330, .26, 1, .1), (420, 360, .28, 1, .3), (680, 630, .22, -1, .1), (1500, 590, .26, 1, .2), (1760, 410, .22, -1, .1)): flame(px, py, s * 1.32, f, tilt)
for _ in range(30):  # lesser ones between them, away from the worn middle
    px, py = rn.uniform(200, 1840), rn.uniform(250, 700)
    if abs(px - 975) > 380 or py > 650: flame(px, py, rn.uniform(.14, .24), rn.choice((1, -1)), rn.uniform(-.3, .3))
img = bpy.data.images.new('carving', IW, IH, float_buffer=True, is_data=True); a = np.ones((IH, IW, 4), np.float32); a[..., :3] = relief[..., None]; img.pixels.foreach_set(a.ravel())

# ---- materials ---------------------------------------------------------------------------------------------------


def coloured(name, rough, scale, bump, dist, lo=.6, hi=1.3):
    """Vertex colour, mottled, with a rough surface."""
    m = material(name, rough); t = m.node_tree; N, L = t.nodes, t.links; bs = N['Principled BSDF']; vc = N.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; co = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .66; L.new(co.outputs['Object'], n.inputs['Vector'])
    c = N.new('ShaderNodeValToRGB'); e = c.color_ramp.elements; e[0].position, e[1].position = .36, .64; e[0].color, e[1].color = (lo, lo, lo, 1), (hi, hi, hi, 1); L.new(n.outputs[0], c.inputs[0]); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(vc.outputs[0], x.inputs[6]); L.new(c.outputs[0], x.inputs[7]); L.new(x.outputs[2], bs.inputs['Base Color'])
    b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = dist; L.new(n.outputs[0], b.inputs['Height']); L.new(b.outputs[0], bs.inputs['Normal']); return m, N, L, bs, x, b, co


top, N, L, bs, tint, bump, co = coloured('slab', .84, 7.5, .8, .045, .50, 1.22)
mp = N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-XY0[0] / SIZE[0], -XY0[1] / SIZE[1], 0); mp.inputs['Scale'].default_value = (1 / SIZE[0], 1 / SIZE[1], 1); L.new(co.outputs['Object'], mp.inputs[0]); tx = N.new('ShaderNodeTexImage'); tx.image = img; tx.extension = 'CLIP'; tx.interpolation = 'Cubic'; L.new(mp.outputs[0], tx.inputs[0])
cb = N.new('ShaderNodeBump'); cb.inputs['Strength'].default_value = 1; cb.inputs['Distance'].default_value = .070; L.new(tx.outputs[0], cb.inputs['Height']); L.new(bump.outputs[0], cb.inputs['Normal'])
w1 = N.new('ShaderNodeTexNoise'); w1.inputs['Scale'].default_value = 1.7; w1.inputs['Detail'].default_value = 5; L.new(co.outputs['Object'], w1.inputs['Vector']); av = N.new('ShaderNodeMix'); av.data_type = 'VECTOR'; av.inputs[0].default_value = .42; L.new(co.outputs['Object'], av.inputs[4]); L.new(w1.outputs[1], av.inputs[5])
vo = N.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 1.15; L.new(av.outputs[1], vo.inputs['Vector']); cr = N.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position, e[1].position = .0, .016; e[0].color = (.55, .53, .53, 1); e[1].color = (1, 1, 1, 1); L.new(vo.outputs[0], cr.inputs[0])
crb = N.new('ShaderNodeBump'); crb.inputs['Strength'].default_value = .5; crb.inputs['Distance'].default_value = .03; L.new(cr.outputs[0], crb.inputs['Height']); L.new(cb.outputs[0], crb.inputs['Normal']); L.new(crb.outputs[0], bs.inputs['Normal'])
m1 = N.new('ShaderNodeMix'); m1.data_type = 'RGBA'; m1.blend_type = 'MULTIPLY'; m1.inputs[0].default_value = .6; L.new(tint.outputs[2], m1.inputs[6]); L.new(cr.outputs[0], m1.inputs[7])
m2 = N.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'ADD'; m2.inputs[7].default_value = (.085, .080, .082, 1); L.new(tx.outputs[0], m2.inputs[0]); L.new(m1.outputs[2], m2.inputs[6]); L.new(m2.outputs[2], bs.inputs['Base Color'])

# ---- the slab ------------------------------------------------------------------------------------------------------
pale, stone, dusk, deep = hexc('#c9c4be'), hexc('#7b767a'), hexc('#4a464c'), hexc('#1d191c'); b = Builder(); m = b.mat(top); NA, NR = 720, 110; loop = []
for i in range(NA): s = i / NA * len(P); a, c = P[int(s) % len(P)], P[(int(s) + 1) % len(P)]; q = a.lerp(c, s % 1); d = q - C; j = noise.noise(Vector((q.x * 3.1, q.y * 3.1, 0))) * .085 + noise.noise(Vector((q.x * 9, q.y * 9, 3))) * .055; loop.append(C + d * (1 + j / d.length))
rows = []
for j in range(NR + 1):
    k = (j / NR) ** .8; row = []
    for p in loop:
        x, y = C.lerp(p, k); edge = (p - C).length * (1 - k); lip = smooth(0, .16, edge); worn = smooth(-.08, .13, noise.noise(Vector((x * .9, y * 1.2, 5))) * .8 + .62 * math.exp(-((x + .05) / 1.75) ** 2 - ((y - .25) / 1.15) ** 2) - .22)
        z = -.11 * (1 - lip) ** 2 + .034 * fbm((x * 1.9, y * 1.9, 1), 4) + .010 * noise.noise(Vector((x * 14, y * 14, 3))); c = lerp(lerp(dusk, stone, smooth(3.8, 1.2, abs(x)) * .8 + .2), pale, worn) * (.55 + .45 * lip) * (1 + .30 * noise.noise(Vector((x * 4, y * 4, 8)))); row.append(b.vert((x, y, z), c))
    rows.append(row)
for q in range(1, 13):  # the broken side, stepping in as it goes down
    k = q / 12; row = []
    for i, p in enumerate(loop): d = (p - C).normalized(); ins = .30 * k ** 1.4 + .16 * ridged((p.x * 2.2, k * 1.6, p.y * 2.2), 3) * min(1, k * 4) - .07 * min(1, k * 5); row.append(b.vert((p.x - d.x * ins, p.y - d.y * ins, -.11 - .85 * k + .07 * noise.noise(Vector((p.x * 3, k * 3, p.y * 3)))), lerp(stone * .72, deep, smooth(0, .75, k)) * (1 + .8 * noise.noise(Vector((p.x * 7, k * 8, p.y * 7))))))
    rows.append(row)
for a, c in zip(rows, rows[1:]):
    for i in range(NA): j = (i + 1) % NA; b.face((a[i], a[j], c[j], c[i]), m)
b.build('slab', 55)

# ---- roots over it, a hollow under it ---------------------------------------------------------------------------------
rock, *_ = coloured('rock', .9, 3.2, .9, .10, .5, 1.5); wood, *_ = coloured('wood', .82, 13, .8, .03, .55, 1.5); b = Builder(); bark, twig = hexc('#4a3a3a'), hexc('#1d1719')


def bough(b, pts, r0, r1, col, wig=.05, fine=9):
    ps, out = [Vector(p) for p in pts], []
    for i in range(len(ps) - 1):
        p0, p1, p2, p3 = ps[max(0, i - 1)], ps[i], ps[i + 1], ps[min(len(ps) - 1, i + 2)]
        for q in range(fine): t = q / fine; p = .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3); out.append(p + Vector((noise.noise(p * 2.3), noise.noise(p * 3.1), .5 * noise.noise(p * 2.7 + Vector((5, 0, 0))))) * wig)
    out.append(ps[-1]); n = len(out) - 1; b.tube(out, [lerp(r0, r1, i / n) * (1 + .40 * noise.noise(p * 8)) for i, p in enumerate(out)], [col * (1 + .7 * noise.noise(p * 11)) for p in out], {}, wood, 8)


lay = lambda *q: [on(x, y, z) for x, y, z in q]
for pts, r0, r1 in ((lay((690, 760, -.25), (705, 712, .05), (760, 676, .10), (850, 648, .11), (930, 660, .10)), .075, .045), (lay((1200, 765, -.3), (1188, 712, .06), (1150, 684, .10), (1080, 662, .13), (1030, 640, .12), (960, 662, .10), (900, 655, .09)), .085, .035), (lay((1030, 640, .12), (980, 632, .08), (930, 640, .06), (918, 630, .06)), .024, .006), (lay((1000, 712, .04), (1050, 690, .08), (1110, 680, .09), (1190, 690, .08)), .050, .020), (lay((640, 762, -.3), (760, 745, -.02), (900, 742, -.03), (1080, 756, -.10), (1240, 752, -.15)), .045, .025),
                    (lay((330, 640, -.2), (352, 610, .05), (410, 640, .06), (436, 690, .0), (470, 742, -.25)), .060, .030), (lay((190, 590, -.2), (215, 560, .05), (240, 590, .04), (300, 630, -.1)), .040, .016), (lay((1228, 206, -.1), (1300, 236, .07), (1400, 238, .08), (1470, 256, .07), (1506, 276, .05)), .060, .012), (lay((1250, 250, .06), (1300, 290, .06), (1318, 340, .05)), .028, .006), (lay((1640, 280, .0), (1700, 340, .06), (1790, 390, .06), (1880, 440, .0)), .040, .018), (lay((1530, 700, -.2), (1560, 650, .04), (1640, 610, .05), (1700, 600, -.1)), .040, .018)): bough(b, pts, r0, r1, bark)
def spray(px, py, z, a, l, r0, depth=0):
    """A dead branch that keeps forking."""
    p = on(px, py, z); q = [p]
    for k in range(1, 5): p = p + Vector((math.cos(a) * l / 4, math.sin(a) * l / 4, rn.uniform(-.08, .10))); a += rn.uniform(-.45, .45); q.append(p)
    bough(b, q, r0, r0 * .4, twig, .06, 5)
    if depth < 2:
        for _ in range(3): s = rn.choice(q[1:]); x = (s - EYE); t = DIST / x.dot(FWD); g = x * t - FWD * DIST; spray(960 + g.dot(RIGHT) / SPAN * 1920, 540 - g.dot(UP) / SPAN * 1920, s.z, a + rn.uniform(-1.2, 1.2), l * .62, r0 * .5, depth + 1)
for q in ((60, 60, -.9, .4, 2.2, .06), (420, 330, -.35, 2.4, 1.0, .04), (1600, 60, -1.0, 2.8, 2.4, .07), (1880, 640, -1.2, 3.6, 1.8, .06), (40, 760, -1.4, .2, 1.7, .05), (520, 40, -.8, -.3, 1.6, .045), (1250, 30, -.9, .5, 1.6, .05), (300, 960, -1.7, .3, 2.2, .06), (1100, 1000, -1.8, .5, 2.4, .06), (1820, 900, -1.7, 2.9, 2.2, .07)): spray(*q)
for px, py, z, a in ((1572, 640, -.05, -1.45), (1716, 616, -.08, -1.2), (1236, 772, -.2, -1.6), (72, 566, -.05, .1)):  # bamboo tags on threads
    p = on(px, py, z); d = Vector((math.cos(a), math.sin(a), -.35)).normalized(); b.tube([p + d * t for t in (-.02, .0, .16, .18, .32, .34)], [.030, .038, .033, .040, .034, .028], hexc('#9b8a68'), {}, wood, 8)
b.build('roots', 50)
b = Builder(); grey, soot = hexc('#5c565c'), hexc('#19161a')
for px, py, z, s in ((40, 180, -1.2, .8), (260, 110, -1.5, .7), (150, 330, -1.3, .55), (520, 90, -1.7, .7), (860, 60, -2.0, .8), (1130, 40, -2.0, .9), (1480, 110, -1.6, .6), (1700, 110, -1.2, .8), (1880, 230, -1.1, .7), (1830, 300, -1.0, .45), (1960, 520, -1.5, .8), (1840, 700, -1.9, .7), (60, 990, -1.6, .75), (250, 1080, -2.0, .7), (1660, 1010, -2.2, .8), (1900, 1000, -1.9, .8), (-60, 620, -1.6, .7), (640, 990, -2.3, .6), (1330, 960, -2.4, .6), (300, 800, -2.1, .5)):
    o = Vector((px, py, z)); k0 = rn.uniform(0, 50); b.blob(on(px, py, z), (s * rn.uniform(.8, 1.3), s * rn.uniform(.7, 1.1), s * rn.uniform(.6, .9)), lambda d, k: lerp(soot, grey, smooth(.75, 1.30, k)) * (.6 + .5 * max(0, d.z)), {}, rock, 40, 24, disp=lambda d: .62 + .62 * ridged((d.x * 1.3 + k0, d.y * 1.3, d.z * 1.3), 4))
stub = on(484, 900, -1.75); b.box(stub + Vector((0, -.05, -.45)), (.44, .36, .95), hexc('#6d655f'), {}, rock, bevel=.10, taper=.92); b.build('rocks', 60)
floor = material('floor', .75); T = floor.node_tree; N, L = T.nodes, T.links; co = N.new('ShaderNodeTexCoord'); wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.inputs['Scale'].default_value = .55; wv.inputs['Distortion'].default_value = 7; wv.inputs['Detail'].default_value = 2; wv.inputs['Detail Scale'].default_value = .7; L.new(co.outputs['Object'], wv.inputs['Vector']); q = N.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position, q.color_ramp.elements[1].position = .30, .55; q.color_ramp.elements[0].color, q.color_ramp.elements[1].color = (.010, .008, .010, 1), (.055, .042, .042, 1); L.new(wv.outputs[1], q.inputs[0]); L.new(q.outputs[0], N['Principled BSDF'].inputs['Base Color']); u = N.new('ShaderNodeBump'); u.inputs['Distance'].default_value = .12; L.new(wv.outputs[1], u.inputs['Height']); L.new(u.outputs[0], N['Principled BSDF'].inputs['Normal'])
b = Builder(); q = b.mat(floor); b.face([b.vert((x, y, -2.7), (1, 1, 1)) for x, y in ((-14, -14), (14, -14), (14, 14), (-14, 14))], q); b.build('floor')
# A candle on its stub, and the violet breath that hangs about the place.
wax = material('wax', .6); b = Builder(); tip = stub + Vector((0, 0, .05)); b.tube([tip, tip + Vector((0, 0, .20)), tip + Vector((.01, .01, .25))], [.085, .078, .050], hexc('#d9b98c'), {}, wax, 14); b.build('candle')
glow = lambda n, c, s: material(n, .5, emissive=hexc(c), strength=s); fire, breath = glow('fire', '#ffb35a', 26), glow('breath', '#5f59d8', .5); b = Builder(); b.blob(tip + Vector((.01, .01, .36)), (.030, .030, .085), hexc('#ffb35a'), {}, fire, 10, 8)
for px, py, z, l in ((690, 30, -1.1, 1.5), (900, 70, -1.3, 1.1), (1420, 70, -.9, 1.6), (1570, 150, -.9, 1.3), (1660, 50, -1.0, 1.2), (110, 130, -1.0, 1.2), (20, 250, -1.0, 1.0), (560, 30, -1.2, 1.1), (330, 60, -1.2, 1.0)):
    a0 = rn.uniform(0, 6)
    for h in range(5):  # hair-thin strands that part and meet again
        p, a, pts = on(px, py, z), a0 + rn.uniform(-.9, .9), []
        for i in range(34): pts.append(p.copy()); a += .34 * math.sin(i * .33 + px + h * .22) + .05; p += Vector((math.cos(a), math.sin(a), .1 * math.sin(i + h))) * l / 34
        b.tube(pts, [.0018 * math.sin(math.pi * (i + .5) / 34) + .0004 for i in range(34)], hexc('#000000'), {}, breath, 5)
for px, py in ((188, 740), (236, 712), (184, 766), (1494, 882), (1524, 880), (1180, 906), (1762, 470), (90, 870)): b.blob(on(px, py, -1.2), (.030, .030, .045), hexc('#6a63ff'), {}, glow('spark', '#5b54ff', 2.2), 8, 6)
b.build('lights')


def lamp(kind, at, energy, col, **k):
    d = bpy.data.lights.new(kind, kind); d.energy = energy; d.color = col
    for n, v in k.items(): setattr(d, n, v)
    o = bpy.data.objects.new(kind, d); o.location = at; sc.collection.objects.link(o); return o


o = lamp('SPOT', (-.35, 2.6, 7.5), 3100, (1, .97, .94), spot_size=math.radians(47), spot_blend=1, shadow_soft_size=.35); o.rotation_euler = (Vector((-.05, .15, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
o = lamp('SUN', (0, 0, 5), .60, (.72, .72, 1), angle=.25); o.rotation_euler = (math.radians(-58), math.radians(-24), 0); o = lamp('SUN', (0, 0, 5), .32, (1, .82, .72), angle=.4); o.rotation_euler = (math.radians(30), math.radians(52), 0)
lamp('POINT', tip + Vector((.02, -.05, .52)), 42, (1, .55, .22), shadow_soft_size=.06); lamp('POINT', on(1500, 120, 1.0), 60, (.42, .38, 1), shadow_soft_size=.8); lamp('POINT', on(420, 90, 1.2), 40, (.42, .38, 1), shadow_soft_size=.8)
cam = bpy.data.cameras.new('c'); cam.sensor_width = 36; cam.lens = 36 * DIST / (SPAN * 1.2); cam.dof.use_dof = True; cam.dof.focus_distance = DIST; cam.dof.aperture_fstop = .16; o = bpy.data.objects.new('c', cam); o.matrix_world = Matrix.Translation(EYE) @ Matrix((RIGHT, UP, -FWD)).transposed().to_4x4(); sc.collection.objects.link(o); sc.camera = o
r.resolution_x, r.resolution_y, r.resolution_percentage = 2304, 1296, 40 if DRAFT else 100; r.filepath = os.path.join(out_dir(), 'table.webp'); bpy.ops.render.render(write_still=True)
xs, ys = [p[0] for p in RIM], [p[1] for p in RIM]; json.dump({'kind': 'image', 'slab': [round(v, 4) for v in (min(xs) / 1920, min(ys) / 1080, max(xs) / 1920, max(ys) / 1080)]}, open(os.path.join(out_dir(), 'forge.meta.json'), 'w'))
