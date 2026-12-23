"""Pictures of the parts the hero's weapons are forged from. Reference: the forge at 162 to 167 s.
parts.webp   every part, tip to the left, all at the same scale; where each one lies on the sheet goes into the manifest
hot.webp     the same sheet with the metal still glowing
slots.webp   one emblem for each place on a weapon: blade, guard, grip, pommel, core, intent"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import armoury
reset(61); DRAFT = 'draft' in sys.argv  # a quick look at half size
sc = bpy.context.scene; r = sc.render
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 10 if DRAFT else 40; sc.cycles.use_denoising = True; sc.cycles.seed = 1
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
    sc.camera = o; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 50 if DRAFT else 100; r.filepath = os.path.join(out_dir(), name + '.webp'); bpy.ops.render.render(write_still=True)


# ---- the sheet ------------------------------------------------------------------------------------
M = armoury.materials()
for k, rough, metal in (('steel', .42, .55), ('bronze', .5, .55), ('vine', .55, .1), ('gilt', .44, .55), ('silver', .38, .6), ('rusted', .8, .2)): bs = M[k].node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
aged(M['steel'], 55, .20, .84, .35, .003); aged(M['bronze'], 60, .25, 1.2, .7, .004, 'engraved'); aged(M['wrap'], 90, .5, 1.5, .5, .003); aged(M['vine'], 40, .35, 1.25, .6, .005); aged(M['petal'], 40, .6, 1.4, .2, .003); aged(M['rune'], 40, .8, 1, 0)
aged(M['gilt'], 62, .34, 1.3, .45, .003); aged(M['silver'], 70, .5, 1.15, .4, .003); aged(M['rusted'], 34, .35, 1.6, 1.0, .006); aged(M['coal'], 40, .7, 1, 0)
PX, W, PAD, GAP = 900, 2000, .012, .020  # pixels per metre, sheet width, room round each part, room between them
todo = []
for name, slot, b, _ in armoury.pieces(M): b.ao(14, .10, .6); xs, zs = [v.x for v in b.v], [v.z for v in b.v]; todo.append((name, b, min(xs) - PAD, max(xs) + PAD, min(zs) - PAD, max(zs) + PAD))
todo.sort(key=lambda t: t[2] - t[3]); rects, x, y, row = {}, 0, 0, 0  # shelves, tallest first
shelves = []
for name, b, x0, x1, z0, z1 in todo:
    w, h = math.ceil((z1 - z0) * PX), math.ceil((x1 - x0) * PX); s = next((s for s in shelves if s['x'] + w <= W and s['h'] >= h), None)
    if not s: s = dict(x=0, y=sum(q['h'] + GAP * PX for q in shelves), h=h); shelves.append(s)
    X0, Y0 = s['x'], round(s['y']); s['x'] += w + round(GAP * PX); o = b.build(name, 30); o.location = (-Y0 / PX - x1, 0, -X0 / PX - z1)
    rects[name] = [X0, Y0, w, h, round(z1 * PX), round(x1 * PX)]  # place, size, and the point where it joins the others
H = math.ceil(shelves[-1]['y'] + shelves[-1]['h'])
print('sheet', W, H)
sky((.60, .66, .80), .75); light((62, -38, 0), 4.2, .12); light((70, 60, 0), 1.6, .3, (.7, .8, 1))
AT = (-H / PX / 2, -4, -W / PX / 2); shoot('parts', W, H, AT, (0, 0, -1), (1, 0, 0), max(W, H) / PX)
if DRAFT: sys.exit()
hot = bpy.data.materials.new('hot'); hot.use_nodes = True; T = hot.node_tree; N, L = T.nodes, T.links; N.clear()
out, em, co = N.new('ShaderNodeOutputMaterial'), N.new('ShaderNodeEmission'), N.new('ShaderNodeNewGeometry'); n1, n2 = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeTexNoise')
for q, sca, det in ((n1, 9, 5), (n2, 70, 4)): q.inputs['Scale'].default_value = sca; q.inputs['Detail'].default_value = det; q.inputs['Roughness'].default_value = .65; L.new(co.outputs['Position'], q.inputs['Vector'])
ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .03
mth = lambda op, a, c: (lambda q: ([L.new(v, q.inputs[i]) if hasattr(v, 'links') else setattr(q.inputs[i], 'default_value', v) for i, v in enumerate((a, c))], q.outputs[0])[1])((lambda q: (setattr(q, 'operation', op), q)[1])(N.new('ShaderNodeMath')))
heat = mth('ADD', mth('MULTIPLY', n1.outputs[0], 1.15), mth('MULTIPLY', mth('SUBTRACT', n2.outputs[0], .5), .55)); heat = mth('MULTIPLY', heat, mth('ADD', mth('MULTIPLY', ao.outputs[1], .5), .5))
ramp = N.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements; e[0].position, e[0].color = .26, (.05, .004, .002, 1); e[1].position, e[1].color = .80, (1, .80, .30, 1)
for p, c in ((.40, (.42, .016, .004, 1)), (.54, (1, .10, .008, 1)), (.66, (1, .36, .035, 1))): q = e.new(p); q.color = c
L.new(heat, ramp.inputs[0]); L.new(ramp.outputs[0], em.inputs[0]); em.inputs[1].default_value = 1.15; L.new(em.outputs[0], out.inputs[0])
bpy.context.view_layer.material_override = hot; sc.cycles.samples = 24; r.image_settings.quality = 74; shoot('hot', W, H, AT, (0, 0, -1), (1, 0, 0), max(W, H) / PX); bpy.context.view_layer.material_override = None

# ---- the emblems -------------------------------------------------------------------------------------
clear(); C = .30; e = material('emblem', .34, .75); aged(e, 34, .30, 1.1, .7, .004, 'engraved'); g, d = hexc('#b9bcc4'), hexc('#54565e'); E = dict.fromkeys(M, e); at = lambda i: ((i + .5) * C, 0, 0)
def set_(i, b, dz=0, k=1.0): b.ao(14, .08, .7); o = b.build(f'emblem{i}', 34); o.location = (at(i)[0], 0, dz); o.scale = (k, k, k)
b = Builder(); armoury.slab(b, [(z, -w, w, .010, g, d) for z, w in ((-.115, .021), (-.05, .023), (.04, .022), (.085, .015), (.118, .001))], e)
for z in (-.09, -.045, 0, .045): armoury.relief(b, armoury.curl(0, z, .012, z * 40, 1.2), .009, .0022, g, e)
set_(0, b)
b = Builder(); armoury.slab(b, [(-.050, -.030, .030, .010, g, d), (-.034, -.075, .075, .014, g, d), (.000, -.108, .108, .014, g, d), (.022, -.080, .080, .014, g, d), (.034, -.034, .034, .012, g, d), (.058, -.003, .003, .006, g, d)], e)
for s in (1, -1):
    for cx, cz, q, a0, tr in ((.070, -.004, .026, 1, 1.4), (.096, .014, .016, 3, 1.2), (.034, -.016, .018, 2, 1.3), (.030, .020, .012, 0, 1.2)): armoury.relief(b, [(s * x, z) for x, z in armoury.curl(cx, cz, q, a0, tr)], .013, .0040, g, e)
set_(1, b, 0, 1.0)
b = Builder(); armoury.shade_grip(b, E, -.115, .115, .021); b.c = [Vector((lum := .3 * c.x + .6 * c.y + .1 * c.z, lum, lum * 1.05)) * 1.6 + d * .3 for c in b.c]; set_(2, b)
b = Builder(); armoury.slab(b, [(-.062, -.012, .012, .010, g, d), (-.045, -.036, .036, .018, g, d), (.010, -.060, .060, .020, g, d), (.040, -.066, .066, .020, g, d), (.050, -.050, .050, .016, g, d)], e)
for s in (1, -1): armoury.relief(b, [(s * x, z) for x, z in armoury.curl(.030, .008, .022, 0, 1.5)], .019, .0042, g, e)
armoury.relief(b, [(-.058, .034), (0, .026), (.058, .034)], .019, .004, g, e); armoury.relief(b, [(0, .02), (0, -.05)], .019, .0036, g, e); set_(3, b)
b = Builder(); b.blob((0, 0, 0), (.052, .030, .064), g, {}, e, 7, 5)
for q in range(4): a = q * TAU / 4 + .4; b.tube([(.075 * math.cos(a + t), -.012, .088 * math.sin(a + t)) for t in (i * .11 for i in range(10))], [.010 * math.sin(math.pi * (.08 + i / 11)) for i in range(10)], g, {}, e, 6)
set_(4, b)
b = Builder()
for q in range(3): a = q * TAU / 3 + .5; armoury.lick(b, [((.018 + .088 * t) * math.cos(a + 2.3 * t), (.018 + .088 * t) * math.sin(a + 2.3 * t)) for t in (i / 12 for i in range(13))], [.026 * (1 - (i / 12) ** 1.6) + .001 for i in range(13)], [.016 * (1 - .8 * i / 12) for i in range(13)], e, g, d)
b.blob((0, -.01, 0), (.018, .018, .018), g, {}, e, 12, 8); set_(5, b)
sky((.60, .64, .75), .7); light((62, -38, 0), 4.4, .12); light((70, 60, 0), 1.6, .3, (.7, .8, 1)); r.image_settings.quality = 86; sc.cycles.samples = 40
shoot('slots', 1080, 180, (3 * C, -4, 0), (1, 0, 0), (0, 0, 1), 6 * C)
json.dump({'kind': 'image', 'sheet': [W, H, PX], 'parts': rects}, open(os.path.join(out_dir(), 'arms.meta.json'), 'w'))
