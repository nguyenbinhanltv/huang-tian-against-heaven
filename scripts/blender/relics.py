"""Pictures for the inheritance screen, rendered instead of modelled for the game. Reference shot: inheritance (188.3 to 190.5 s).
slips.webp   four bamboo slips side by side; the cords run edge to edge so any order of slips joins up
scroll.webp  a half-open roll of slips tied with red thread"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import json
reset(88)
sc = bpy.context.scene; r = sc.render
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.cycles.seed = 1
r.film_transparent = True; r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'; r.image_settings.quality = 88
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.62, .66, .72, 1); world.node_tree.nodes['Background'].inputs[1].default_value = .5


def light(name, rot, energy, size=.1, col=(1, .96, .88)):
    d = bpy.data.lights.new(name, 'SUN'); d.energy = energy; d.angle = size; d.color = col
    o = bpy.data.objects.new(name, d); o.rotation_euler = rot; sc.collection.objects.link(o); return o


def bamboo(name, dark, mid, pale, fibre=26.0, bump=.35):
    """Weathered bamboo: long fibres, stains, dark cracks and scuffed pale edges."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; bs = N['Principled BSDF']; bs.inputs['Roughness'].default_value = .62
    co = N.new('ShaderNodeTexCoord')
    def noise_at(scale, detail, sx=1, sz=1):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (sx, sx, sz); L.new(co.outputs['Object'], mp.inputs[0])
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def ramp(src, stops):
        c = N.new('ShaderNodeValToRGB'); e = c.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, col) in zip(e, stops): q.position = p; q.color = (*col, 1)
        L.new(src, c.inputs[0]); return c.outputs[0]
    def mix(kind, a, b, f=1.0):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = kind; x.inputs[0].default_value = f; L.new(a, x.inputs[6]); L.new(b, x.inputs[7]); return x.outputs[2]
    fib = noise_at(fibre, 5, 1, .035); stain = noise_at(2.3, 6, 1, .5); crack = noise_at(11, 3, 1, .05)
    c = ramp(fib, [(.3, dark), (.5, mid), (.72, pale)])
    c = mix('MULTIPLY', c, ramp(stain, [(.3, (.42, .44, .38)), (.55, (.95, .95, .92)), (.75, (1.12, 1.08, 1.0))]))
    c = mix('MULTIPLY', c, ramp(crack, [(.0, (1, 1, 1)), (.655, (1, 1, 1)), (.68, (.2, .19, .15)), (.70, (1, 1, 1))]))
    L.new(c, bs.inputs['Base Color'])
    b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .02; L.new(fib, b.inputs['Height']); L.new(b.outputs[0], bs.inputs['Normal']); return m


def plain(name, col, rough=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m


def mesh(name, verts, faces, mat, smooth_=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.materials.append(mat); me.update()
    for p in me.polygons: p.use_smooth = smooth_
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o


def tube(name, pts, rad, mat, cyclic=False):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = rad; c.bevel_resolution = 2; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = cyclic
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    c.materials.append(mat); o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); return o


def shoot(name, w, h, loc, rot, ortho):
    cam = bpy.data.cameras.new(name); cam.type = 'ORTHO'; cam.ortho_scale = ortho; o = bpy.data.objects.new(name, cam); o.location = loc; o.rotation_euler = rot; sc.collection.objects.link(o)
    sc.camera = o; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.filepath = os.path.join(out_dir(), name + '.webp'); bpy.ops.render.render(write_still=True)


def clear():
    for o in list(sc.collection.objects): bpy.data.objects.remove(o, do_unlink=True)


# ---- four slips, one unit apart, 10.4 tall ----------------------------------
H, W, N_ = 10.4, .9, 4
strip = bamboo('strip', hexc('#5a5b42')[:3], hexc('#807f5f')[:3], hexc('#a5a17c')[:3], 26, .2)
cord = plain('cord', hexc('#6f6c52')[:3])
for k in range(N_):
    nx, nz = 14, 220; v, f = [], []; nodes = [H * (.31 + .07 * noise.noise(Vector((k * 3.1, 0, 0)))), H * (.70 + .07 * noise.noise(Vector((k * 5.3, 4, 0))))]
    for j in range(nz + 1):
        z = H * j / nz
        for i in range(nx + 1):
            u = i / nx * 2 - 1; ed = .5 * W * (1 - .035 * max(0, noise.noise(Vector((k * 9 + u, z * 1.4, 1))) + .6 * noise.noise(Vector((k * 5 + u, z * 6, 3)))))
            top = .05 * noise.noise(Vector((k * 4 + u * 2.3, 1, 7))) + .035 * noise.noise(Vector((k * 4 + u * 7, 5, 7))); zz = z + (top if j in (0, nz) else 0)
            ridge = sum(.02 * math.exp(-((z - n) / .045) ** 2) - .012 * math.exp(-((z - n - .11) / .05) ** 2) for n in nodes)
            v.append((k + u * ed, -.11 * (1 - u * u) - ridge + .10 * max(0, abs(u) - .9) * 10, zz))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; f.append((a, a + 1, a + nx + 2, a + nx + 1))
    o = mesh(f'slip{k}', v, f, strip); o.location = (0, 0, 0)
for zc in (H * .145, H * .855):
    for s in (0, 1, 2, 3):
        off = (.075 if s > 1 else -.075); ph = math.pi * (s % 2)
        tube('cord', [(-1.5 + 7 * i / 420, -.185 - .035 * math.cos(TAU * 5 * (-1.5 + 7 * i / 420) + ph), zc + off + .035 * math.sin(TAU * 5 * (-1.5 + 7 * i / 420) + ph)) for i in range(421)], .042, cord)
light('key', (math.radians(52), math.radians(-26), 0), 3.4); light('rim', (math.radians(80), math.radians(62), 0), .9, .2, (.75, .82, 1))
shoot('slips', 400, 1042, (1.5, -8, H / 2), (math.pi / 2, 0, 0), H + .02)

# ---- the roll ---------------------------------------------------------------
clear()
pale = bamboo('pale', hexc('#8d8268')[:3], hexc('#cfc6ab')[:3], hexc('#f4eeda')[:3], 9, .5); red = plain('thread', hexc('#a3161c')[:3], .5); twine = plain('twine', hexc('#8c8064')[:3])
path, a = [], 0.0
while a < TAU * 2.17: rad = .26 + .1 * a; path.append((rad * math.cos(-a), rad * math.sin(-a))); a += .215 / rad
end, d = Vector(path[-1]), (Vector(path[-1]) - Vector(path[-2])).normalized()
for i in range(1, 8): turn = .075 * i; d2 = Vector((d.x * math.cos(turn) - d.y * math.sin(turn), d.x * math.sin(turn) + d.y * math.cos(turn))); end = end + d2 * .215; path.append((end.x, end.y))
for i, (x, y) in enumerate(path):
    p, q = Vector(path[max(0, i - 1)]), Vector(path[min(len(path) - 1, i + 1)]); an = math.atan2(q.y - p.y, q.x - p.x); w, t, h = .098, .028, 2.9 + .05 * noise.noise(Vector((i * 1.7, 0, 0))); dz = .035 * noise.noise(Vector((i * .9, 3, 0)))
    v = [(sx * w, sy * t, dz + sz * h) for sz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]
    o = mesh('s', v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], pale, False); o.location = (x, y, 0); o.rotation_euler = (0, 0, an)
for z in (.5, 2.4):
    for s in (-1, 1): tube('t', [(x, y, z + s * .035) for x, y in path], .048, twine)
ex, ey = path[-1]
for k in range(3): tube('r', [(ex - .05 - .22 * k * u + .1 * math.sin(u * 6 + k * 2), ey - .12 - .1 * u, 2.4 - u * (1.7 + .4 * k)) for u in (i / 40 for i in range(41))], .035, red)
fr = path[-26:-7]  # the thread crosses the front of the roll
tube('r2', [(x * 1.05, y * 1.05 - .04, 1.62 - .55 * math.sin(math.pi * i / 18) * (i / 18)) for i, (x, y) in enumerate(fr)], .035, red)
cx, cy = (min(p[0] for p in path) + max(p[0] for p in path)) / 2, (min(p[1] for p in path) + max(p[1] for p in path)) / 2
light('key', (math.radians(48), math.radians(-30), 0), 3.6); light('rim', (math.radians(70), math.radians(70), 0), 1.4, .2, (.7, .8, 1))
el = math.radians(34); R = Vector((0, -math.cos(el), math.sin(el))) * 9
shoot('scroll', 288, 288, (cx + .05 + R.x, cy + R.y, 1.36 + R.z), (math.pi / 2 - el, 0, 0), 5.0)
json.dump({'kind': 'image', 'files': ['slips.webp', 'scroll.webp']}, open(os.path.join(out_dir(), 'relics.meta.json'), 'w'))
