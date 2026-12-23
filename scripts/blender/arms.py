"""Pictures of the hero's weapons for the HUD and the weapon table. Reference shot: weapon-table (162 to 166 s).
arms.webp    one weapon per row, tip to the left, all at the same scale so their lengths compare
hilts.webp   one hilt per row, close up, for the seal at the bottom right of the HUD
table.webp   the stone slab they lie on"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import armoury
reset(61)
sc = bpy.context.scene; r = sc.render
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.seed = 1
r.film_transparent = True; r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'; r.image_settings.quality = 86
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; bg = world.node_tree.nodes['Background']


def sky(col, k): bg.inputs[0].default_value = (*col, 1); bg.inputs[1].default_value = k


def light(rot, energy, size=.15, col=(1, .96, .90)):
    d = bpy.data.lights.new('sun', 'SUN'); d.energy = energy; d.angle = size; d.color = col
    o = bpy.data.objects.new('sun', d); o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o)


def clear():
    for o in list(sc.collection.objects): bpy.data.objects.remove(o, do_unlink=True)


def aged(m, scale, lo, hi, bump, dist=.004, kind='noise'):
    """Vertex colour times a mottled stain, with a fine engraved or pitted bump."""
    t = m.node_tree; N, L = t.nodes, t.links; bs = N['Principled BSDF']; vc = N.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    co = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .68; L.new(co.outputs['Object'], n.inputs['Vector'])
    c = N.new('ShaderNodeValToRGB'); e = c.color_ramp.elements; e[0].position, e[1].position = .40, .60; e[0].color, e[1].color = (*[lo] * 3, 1), (*[hi] * 3, 1); L.new(n.outputs[0], c.inputs[0])
    x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(vc.outputs[0], x.inputs[6]); L.new(c.outputs[0], x.inputs[7]); L.new(x.outputs[2], bs.inputs['Base Color'])
    if kind == 'engraved': w = N.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.inputs['Scale'].default_value = scale * .8; w.inputs['Distortion'].default_value = 9; w.inputs['Detail'].default_value = 1; L.new(co.outputs['Object'], w.inputs['Vector']); src = w.outputs[1]
    else: src = n.outputs[0]
    b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = dist; L.new(src, b.inputs['Height']); L.new(b.outputs[0], bs.inputs['Normal'])


def shoot(name, w, h, loc, right, up, ortho):
    cam = bpy.data.cameras.new(name); cam.type = 'ORTHO'; cam.ortho_scale = ortho; o = bpy.data.objects.new(name, cam); X, Y = Vector(right), Vector(up)
    o.matrix_world = Matrix.Translation(loc) @ Matrix((X, Y, X.cross(Y))).transposed().to_4x4(); sc.collection.objects.link(o)
    sc.camera = o; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.filepath = os.path.join(out_dir(), name + '.webp'); bpy.ops.render.render(write_still=True)


# ---- the three weapons ------------------------------------------------------
M = armoury.materials()
for k, rough, metal in (('steel', .42, .55), ('bronze', .5, .55), ('vine', .55, .1)): bs = M[k].node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
aged(M['steel'], 55, .22, 1.15, .35, .003); aged(M['bronze'], 60, .25, 1.2, .7, .004, 'engraved'); aged(M['wrap'], 90, .5, 1.5, .5, .003); aged(M['vine'], 40, .45, 1.6, .5, .005); aged(M['petal'], 40, .6, 1.4, .2, .003); aged(M['rune'], 40, .8, 1, 0)
ROWS = (('jian', armoury.jian, -.02), ('cleaver', armoury.cleaver, .0), ('thorn', armoury.thorn, .0))


def lay(gap, at):
    """Set the weapons side by side along -X (the picture's down), each shifted along its length by `at(low, high)`."""
    for i, (n, make, _) in enumerate(ROWS):
        b = Builder(); make(b, M); b.ao(14, .10, .6); o = b.build(n, 30); lo, hi = min(v.z for v in b.v), max(v.z for v in b.v); o.location = (-i * gap, 0, at(lo, hi, n))


sky((.60, .66, .80), .75); lamps = lambda: (light((66, 0, 200), 3.6, .1), light((60, 40, 20), 1.4, .3, (.75, .82, 1)))
LEN, GAP = 2.7, .50
lay(GAP, lambda lo, hi, n: -(lo + hi) / 2); light((62, -38, 0), 4.2, .12); light((70, 60, 0), 1.6, .3, (.7, .8, 1))
shoot('arms', 1620, 900, (-GAP, -4, 0), (0, 0, -1), (1, 0, 0), LEN)
clear(); GAP2 = .44  # hilts: the guard sits at the same place in every row, and the big ones are shown smaller
lay(GAP2, lambda lo, hi, n: {'jian': -.02, 'cleaver': -.16, 'thorn': -.98}[n])
for o in sc.collection.objects: s = {'jian': 1.45, 'cleaver': .66, 'thorn': 1.0}[o.name]; o.scale = (s, s, s); o.location.z = {'jian': -.17, 'cleaver': -.13, 'thorn': -.93}[o.name]
light((62, -38, 0), 4.4, .12); light((70, 60, 0), 1.8, .3, (.7, .8, 1))
shoot('hilts', 480, 660, (-GAP2, -4, .04), (0, 0, -1), (1, 0, 0), GAP2 * 3)

# ---- the table: an oval slab, broken at the rim, carved with clouds, held by roots ----------------
clear(); rn = random.Random(9)
stone, dark, bone = hexc('#77706d'), hexc('#2a2527'), hexc('#a8977c')
RIM = [(-4.18, .10), (-3.90, .72), (-3.35, 1.10), (-2.70, 1.33), (-1.6, 1.45), (-.2, 1.47), (1.2, 1.46), (2.1, 1.30), (2.9, 1.02), (3.6, .74), (4.15, .40), (4.32, .16), (4.02, -.22), (3.35, -.46), (3.0, -.88), (2.1, -1.10), (1.2, -1.16), (.3, -1.22), (-.7, -1.20), (-1.7, -1.24), (-2.5, -1.10), (-3.1, -.86), (-3.5, -.52), (-3.98, -.22)]
P = [Vector(q) for q in RIM]


def inside(x, y):
    """Signed distance to the rim, positive on the slab."""
    d, c = 1e9, False; p = Vector((x, y))
    for i, a in enumerate(P):
        e = P[(i + 1) % len(P)]; ab = e - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); d = min(d, (p - a - ab * t).length)
        if (a.y > y) != (e.y > y) and x < (e.x - a.x) * (y - a.y) / (e.y - a.y) + a.x: c = not c
    return d if c else -d


CLOUDS = [(rn.uniform(-3.7, 3.8), rn.uniform(-1.0, 1.3), rn.uniform(.28, .52), rn.choice((1, -1)), rn.uniform(-.3, .3)) for _ in range(34)]


def carved(x, y):
    """Relief of drawn-out flame clouds: an eye, a hood, and a tail that thins away."""
    h = 0
    for cx, cy, s, f, tilt in CLOUDS:
        u, v = (x - cx) * f / s, (y - cy) / s; v -= tilt * u + .16 * math.sin(u * 2.2)
        if -.8 < u < 2.7 and abs(v) < .7: e = abs(math.hypot(min(u, 0) * 1.5, v * 1.25) - .30 * (1 - max(0, u) / 2.7) ** .8); h = max(h, smooth(.085, .02, e) * smooth(2.7, 1.6, u))
    return h


NX, NY = 460, 170; b = Builder(); top = material('slab', .86); m = b.mat(top); grid = {}
for j in range(NY + 1):
    for i in range(NX + 1):
        x, y = lerp(-4.45, 4.45, i / NX), lerp(-1.42, 1.62, j / NY); d = inside(x, y) + .075 * noise.noise(Vector((x * 2.6, y * 2.6, 0))) + .035 * noise.noise(Vector((x * 9, y * 9, 2)))
        if d < -.03: continue
        k = smooth(0, .20, d); worn = smooth(-.12, .22, noise.noise(Vector((x * .8, y * 1.1, 5))) + .25 * math.exp(-((x / 1.7) ** 2 + (y - .2) ** 2)))
        z = -.20 * (1 - k) ** 2 + .030 * fbm((x * 2.1, y * 2.1, 1), 4) + .014 * noise.noise(Vector((x * 15, y * 15, 3))) + .072 * carved(x, y) * (1 - .45 * worn) * k; crack = smooth(.020, .0, abs(noise.noise(Vector((x * .8 + .25 * noise.noise(Vector((x * 6, y * 6, 1))), y * 1.1 + .25 * noise.noise(Vector((x * 6, y * 6, 4))), 9))))) * smooth(-.1, .25, noise.noise(Vector((x * .9, y * .9, 14)))) * .8; z -= .04 * crack
        grid[i, j] = b.vert((x, y, z), lerp(dark, stone, .30 + .70 * k) * (.62 + .42 * worn + 3.2 * z) * (1 - .55 * crack) * (1 + .5 * noise.noise(Vector((x * 5, y * 5, 8)))))
for (i, j), a in list(grid.items()):
    q = (a, grid.get((i + 1, j)), grid.get((i + 1, j + 1)), grid.get((i, j + 1)))
    if None not in q: b.face(q, m)
# The broken side under the front rim.
N_ = 300; loop = []
for i in range(N_ + 1):
    s = i / N_ * len(P); a, c = P[int(s) % len(P)], P[(int(s) + 1) % len(P)]; loop.append(a.lerp(c, s % 1))
rows = []
for q in range(9):
    k = q / 8; row = []
    for i, p in enumerate(loop): f = 1 - .16 * k ** 1.6 + .055 * noise.noise(Vector((p.x * 2.4, k * 2, p.y * 2.4))); row.append(b.vert((p.x * f, p.y * f + .02, -.13 - .62 * k + .10 * noise.noise(Vector((p.x * 3, k * 3, 4)))), lerp(stone * .62, dark, smooth(0, .8, k)) * (1 + .7 * noise.noise(Vector((p.x * 7, k * 9, p.y * 7))))))
    rows.append(row)
for a, c in zip(rows, rows[1:]):
    for i in range(N_): b.face((a[i + 1], a[i], c[i], c[i + 1]), m)
root = material('root', .8)
def bough(pts, r0, r1, col, wig=.05):
    ps = [Vector(p) for p in pts]; out = []
    for a, c in zip(ps, ps[1:]):
        for q in range(9): p = a.lerp(c, q / 9); out.append(p + Vector((0, noise.noise(p * 3.1), .5 * noise.noise(p * 2.7 + Vector((5, 0, 0))))) * wig)
    out.append(ps[-1]); n = len(out) - 1; b.tube(out, [lerp(r0, r1, i / n) * (1 + .35 * noise.noise(p * 8)) for i, p in enumerate(out)], [col * (1 + .6 * noise.noise(p * 11)) for p in out], {}, root, 8)
bark = hexc('#2b2324')
for pts, r0, r1 in (([(-3.0, -.95, -.35), (-2.75, -.55, .06), (-2.3, -.72, .10), (-1.9, -1.12, .02), (-1.3, -1.28, -.12)], .085, .03), ([(-1.25, -1.35, -.2), (-1.0, -.95, .10), (-.45, -.72, .12), (.1, -.68, .11), (.6, -.86, .10), (.95, -1.22, .0), (1.05, -1.45, -.3)], .090, .06), ([(-.5, -.74, .12), (-.2, -.50, .08), (.05, -.42, .06)], .035, .008), ([(-1.25, -1.38, -.2), (-.4, -1.30, .0), (.4, -1.34, -.1), (1.6, -1.30, -.12), (2.6, -1.06, -.1)], .055, .02), ([(1.0, 1.42, -.1), (1.5, 1.30, .08), (2.2, 1.10, .07), (2.9, .80, .06), (3.6, .42, .05), (4.15, .05, .0)], .075, .03), ([(2.2, 1.10, .07), (2.35, .80, .05), (2.75, .55, .04), (2.8, .20, .03)], .03, .008), ([(-3.9, .2, -.05), (-3.6, -.15, .06), (-3.3, -.5, .04), (-2.9, -.9, -.1)], .05, .02)): bough(pts, r0, r1, bark)
for x, y, a in ((-4.0, -.42, .3), (3.05, -.80, -1.4), (3.42, -.52, -1.0)):
    c, s_ = math.cos(a), math.sin(a); b.tube([(x + c * d, y + s_ * d, -.12) for d in (-.02, .06, .20, .30)], [.045, .036, .034, .055], bone, {}, root, 8)
b.build('table', 40)
aged(top, 7, .55, 1.25, .5, .03); aged(root, 14, .6, 1.4, .8, .02); r.image_settings.quality = 82; sc.cycles.samples = 40
sky((.42, .42, .62), .30); light((64, -40, 0), 2.0, .1, (1, .95, .92)); light((66, 0, 190), 1.0, .3, (.62, .66, 1))
d = bpy.data.lights.new('spot', 'SPOT'); d.energy = 3600; d.spot_size = math.radians(46); d.spot_blend = 1; d.color = (1, .97, .92); o = bpy.data.objects.new('spot', d); o.location = (-.1, .6, 6.5); o.rotation_euler = (math.radians(4), 0, 0); sc.collection.objects.link(o)
el = math.radians(60); F = Vector((0, math.cos(el), -math.sin(el))); shoot('table', 1840, 800, Vector((.05, .02, -.12)) - F * 12, (1, 0, 0), (0, math.sin(el), math.cos(el)), 9.0)
json.dump({'kind': 'image', 'files': ['arms.webp', 'hilts.webp', 'table.webp']}, open(os.path.join(out_dir(), 'arms.meta.json'), 'w'))
