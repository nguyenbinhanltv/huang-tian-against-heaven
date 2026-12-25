"""Pictures of what a storage ring holds. Reference: the loot screens at 170 to 174 s.
trove.webp   5 x 4 cells: stones, hoard, vase, golden sprig, ginseng / gourd, severing block, lotus dais, jade slip, bell / mirror, struck wood, three storage rings / thunder-scarred scabbard, four empty"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
reset(171)
sc = bpy.context.scene; r = sc.render
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.seed = 1
r.film_transparent = True; r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'; r.image_settings.quality = 88
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
W = world.node_tree; bg = W.nodes['Background']; bg.inputs[1].default_value = .75
gr = W.nodes.new('ShaderNodeValToRGB'); gr.color_ramp.elements[0].color = (.02, .025, .05, 1); gr.color_ramp.elements[1].color = (.62, .68, .85, 1); gr.color_ramp.elements[0].position = .42; gr.color_ramp.elements[1].position = .78
co = W.nodes.new('ShaderNodeTexCoord'); sx = W.nodes.new('ShaderNodeSeparateXYZ'); mr = W.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1
W.links.new(co.outputs['Generated'], sx.inputs[0]); W.links.new(sx.outputs[2], mr.inputs[0]); W.links.new(mr.outputs[0], gr.inputs[0]); W.links.new(gr.outputs[0], bg.inputs[0])


def light(rot, energy, size, col):
    d = bpy.data.lights.new('sun', 'SUN'); d.energy = energy; d.angle = size; d.color = col
    o = bpy.data.objects.new('sun', d); o.rotation_euler = rot; sc.collection.objects.link(o)


light((.9, -.55, 0), 3.4, .12, (1, .95, .86)); light((1.35, 2.2, 0), 1.5, .2, (.55, .62, 1))


def mat(name, dark, pale, rough=.5, metal=0.0, scale=5.0, bump=.25, glow=None, coat=0.0):
    """Two tones broken up by noise, darker in the hollows."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    c = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6; L.new(c.outputs['Object'], n.inputs['Vector'])
    q = N.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = .36; q.color_ramp.elements[1].position = .64; q.color_ramp.elements[0].color = (*hexc(dark)[:3], 1); q.color_ramp.elements[1].color = (*hexc(pale)[:3], 1); L.new(n.outputs[0], q.inputs[0])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .12; mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .85; L.new(q.outputs[0], mx.inputs[6]); L.new(ao.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; L.new(n.outputs[0], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal'])
    if glow: b.inputs['Emission Color'].default_value = (*hexc(glow[0])[:3], 1); b.inputs['Emission Strength'].default_value = glow[1]
    return m


def put(me, m, at, smooth=True):
    me.materials.append(m); me.update()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(me.name, me); o.location = at; sc.collection.objects.link(o); return o


def solid(verts, faces, m, at, smooth=True):
    me = bpy.data.meshes.new('part'); me.from_pydata(verts, [], faces); return put(me, m, at, smooth)


def lathe(prof, m, at, seg=48, tilt=(0, 0, 0), sq=1.0, smooth=True, wob=None):
    """Spin (radius, height) pairs about Z. `wob(angle, height)` scales the radius."""
    v = [(R * math.cos(math.tau * i / seg) * (wob(math.tau * i / seg, z) if wob else 1), R * math.sin(math.tau * i / seg) * sq * (wob(math.tau * i / seg, z) if wob else 1), z) for R, z in prof for i in range(seg)]
    f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(prof) - 1) for i in range(seg)]
    o = solid(v, f, m, at, smooth); o.rotation_euler = tilt; return o


def smoothp(pts, n=8):
    """Catmull-Rom through a rough profile or path."""
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(n): t = k / n; out.append(tuple(.5 * (2 * q + (s - p) * t + (2 * p - 5 * q + 4 * s - w) * t * t + (3 * q - p - 3 * s + w) * t ** 3) for p, q, s, w in zip(a, b, c, d)))
    return out + [tuple(pts[-1])]


def tube(pts, rad, m, at, taper=None, cyclic=False):
    c = bpy.data.curves.new('cord', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = rad; c.bevel_resolution = 3; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = cyclic
    for i, (p, q) in enumerate(zip(s.points, pts)): p.co = (*q, 1); p.radius = taper(i / max(1, len(pts) - 1)) if taper else 1
    c.materials.append(m); o = bpy.data.objects.new('cord', c); o.location = at; sc.collection.objects.link(o); return o


def crystal(at, size, m, seed, stretch=1.5, tilt=0.0):
    R = random.Random(seed); n = 6; a0 = R.random() * 6; rr = [R.uniform(.75, 1.15) for _ in range(n)]
    ring = lambda z, k: [(size * k * rr[i] * math.cos(a0 + math.tau * i / n), size * k * rr[i] * math.sin(a0 + math.tau * i / n), size * (z + R.uniform(-.14, .14)) * stretch) for i in range(n)]
    v = [(0, 0, -.8 * size * stretch)] + ring(-.42, .72) + ring(.3, 1) + [(size * .15, 0, .85 * size * stretch)]
    f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + i, 1 + (i + 1) % n, 7 + (i + 1) % n, 7 + i) for i in range(n)] + [(7 + i, 7 + (i + 1) % n, 13) for i in range(n)]
    o = solid(v, f, m, at, False); o.rotation_euler = (R.uniform(-.4, .4), tilt, R.uniform(0, 3)); return o


def leaf(at, ang, ln, wd, m, lean=.2, bend=.25):
    n = 9; v = []
    for i in range(n):
        t = i / (n - 1); w = wd * math.sin(math.pi * min(1, t * .93 + .04)) ** .8; x = ln * t; z = -bend * ln * t * t
        for s, dz in ((-1, .0), (0, -.18 * wd), (1, .0)): v.append((x * math.cos(ang) - (z + s * w) * math.sin(ang), dz * 2 - lean * x, x * math.sin(ang) + (z + s * w) * math.cos(ang)))
    f = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(n - 1) for j in (0, 1)]; return solid(v, f, m, at)


cell = lambda i: (i % 5 + .5, 0, 2.5 - i // 5)
at = lambda i, x=0, y=0, z=0: (cell(i)[0] + x, y, cell(i)[2] + z)
stone = mat('stone', '#4d5674', '#aeb9d4', .22, 0, 7, .15, ('#5a78ff', .22), .4); gold = mat('gold', '#6e4a16', '#e2b04c', .3, 1, 9, .35); bronze = mat('bronze', '#3a3322', '#a08a55', .42, 1, 8, .5); silver = mat('silver', '#5b5f68', '#d3d6dc', .3, 1, 9, .3)
jade = mat('jade', '#0d2a1f', '#6d9a72', .16, 0, 5, .08, None, .8); bone = mat('bone', '#857a55', '#d8cda2', .6, 0, 7, .3); rust = mat('rust', '#2b0f0b', '#93492f', .62, .35, 7, .7); rock = mat('rock', '#2e2f33', '#8d8f94', .75, 0, 4, .8); root = mat('root', '#6b4a28', '#c89b62', .7, 0, 9, .7); green = mat('green', '#1f3a16', '#6b8a35', .55, 0, 6, .2); char = mat('char', '#0c0a0d', '#3a2f33', .8, 0, 9, .9); vein = mat('vein', '#8f86ff', '#cfcaff', .5, 0, 3, 0, ('#8a7bff', 4)); cord = mat('cord', '#5d1512', '#a5382c', .7, 0, 20, .3); tassel = mat('tassel', '#7a5a1c', '#d9ad52', .7, 0, 30, .6)

# 0 a few spirit stones, 1 a hoard
for k, (x, z, s, t) in enumerate([(-.10, -.04, .17, -.35), (.13, -.10, .14, .5), (.03, .14, .12, .15)]): crystal(at(0, x, -.1 * k, z), s, stone, 11 + k, 1.35, t)
for k in range(11): a = k * 2.4; q = .27 * math.sqrt(k / 11); crystal(at(1, q * math.cos(a) * 1.15, -.3 + .05 * (k % 3), q * math.sin(a) * .62 - .06 + .05 * (k % 2)), .135 - .004 * k, stone, 40 + k, 1.25, .6 * math.cos(a))
# 2 green-eyed vase
lathe(smoothp([(.0, -.40), (.12, -.40), (.13, -.37), (.20, -.22), (.205, -.10), (.13, .06), (.062, .18), (.058, .28), (.12, .37), (.125, .385), (.09, .37)]), jade, at(2)); lathe([(.122, .372), (.130, .385), (.122, .398)], silver, at(2))
# 3 golden sprig
stem = smoothp([(0, 0, -.40), (.02, 0, -.2), (-.03, 0, 0), (.03, 0, .2), (.0, 0, .36)], 6); tube(stem, .016, gold, at(3), lambda t: 1.2 - .7 * t)
for k in range(9):
    z = -.24 + .066 * k; sd = 1 if k % 2 else -1; ln = .2 - .010 * k; x0 = .02 * math.sin(z * 9); e = (x0 + sd * ln, -.04, z + ln * .75); tube(smoothp([(x0, 0, z), (x0 + sd * ln * .6, -.02, z + ln * .22), e], 5), .008, gold, at(3)); leaf(at(3, *e), math.pi / 2 - sd * .5, .15, .036, gold, .1, .1 * sd); leaf(at(3, x0 + sd * ln * .55, -.03, z + ln * .2), math.pi / 2 - sd * 1.3, .11, .028, gold, .1)
for k in range(5): tube(smoothp([(0, 0, -.39), (-.08 + .04 * k, 0, -.43), (-.2 + .1 * k, -.02, -.41)], 5), .012, gold, at(3), lambda t: 1 - .8 * t)
# 4 ginseng
tube(smoothp([(.0, 0, .12), (-.02, 0, .02), (.03, 0, -.10), (.0, 0, -.22)], 8), .085, root, at(4), lambda t: .62 + .55 * math.sin(math.pi * min(1, t * 1.1)) ** 1.5)
for k, (x, z) in enumerate([(-.20, -.40), (-.07, -.44), (.10, -.44), (.24, -.36), (-.27, -.18), (.27, -.12)]): tube(smoothp([(x * .12, 0, -.16 if k < 4 else -.03), (x * .6, -.03, z * .72), (x, -.02, z)], 7), .034, root, at(4), lambda t: 1.05 - t)
tube([(0, 0, .1), (.01, 0, .28)], .012, green, at(4))
for a in (.2, .85, 1.57, 2.3, 2.95): leaf(at(4, .01, -.01, .26), a, .25, .058, green, .35, .35 * math.cos(a) * (1 if a > 1.57 else -1))
# 5 rust-blood sword gourd
lathe(smoothp([(.0, -.40), (.10, -.395), (.225, -.27), (.225, -.13), (.10, .01), (.085, .05), (.14, .15), (.12, .25), (.04, .32), (.03, .35)]), rust, at(5)); lathe([(.034, .34), (.036, .40), (.0, .405)], gold, at(5)); tube([(.098 * math.cos(t), .098 * math.sin(t), .03 + .01 * math.sin(3 * t)) for t in [math.tau * i / 40 for i in range(40)]], .016, tassel, at(5), None, True)
tube(smoothp([(.07, -.09, .02), (.17, -.14, -.06), (.20, -.22, -.2), (.18, -.24, -.32)], 7), .012, tassel, at(5)); lathe([(.018, .0), (.03, -.02), (.038, -.13), (.0, -.13)], tassel, at(5, .18, -.24, -.30), 16)
# 6 dragon-severing block: a cloven slab with a chipped edge
R = random.Random(6); prof = [(-.40, -.16), (-.30, -.25), (.12, -.27), (.36, -.18), (.42, -.02), (.33, .12), (.10, .17), (-.02, .06), (-.08, .19), (-.30, .13)]
v = [(x + R.uniform(-.02, .02), y, z + R.uniform(-.02, .02)) for y in (-.17, .17) for x, z in prof]; n = len(prof); g = solid(v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], rock, at(6), False); g.rotation_euler = (.35, .1, .5)
bv = g.modifiers.new('b', 'BEVEL'); bv.width = .022; bv.segments = 2
for k in range(3): tube(smoothp([(-.30 + .03 * k, -.21, -.10 + .07 * k), (-.12, -.215, -.02 + .05 * k), (.10, -.215, -.09 + .07 * k), (.28, -.21, .0 + .035 * k)], 7), .008, silver, at(6), lambda t: math.sin(math.pi * t) + .1).rotation_euler = (.35, .1, .5)
# 7 lotus dais: two rows of petals round a lit seed head, on a turned foot
T7 = (.52, 0, 0); lotus = mat('lotus', '#3f6e63', '#cfe0cf', .3, 0, 5, .12, None, .5); lathe(smoothp([(.0, -.40), (.21, -.40), (.215, -.36), (.10, -.30), (.085, -.24), (.20, -.17), (.21, -.12), (.0, -.10)], 5), bronze, at(7, 0, 0, .06), tilt=T7)
for n, r0, reach, h, w, turn in ((11, .13, .25, .16, .165, 0), (9, .10, .14, .23, .15, .3)):
    for k in range(n):
        a = math.tau * k / n + turn; v = []
        for i in range(9):
            t = i / 8; rad = r0 + reach * math.sin(t * 1.35); z = -.13 + h * t ** 1.5; half = w * .5 * math.sin(math.pi * (.16 + .84 * t)) ** .75 if t < 1 else .002
            for q in (-1, -.5, 0, .5, 1): e = rad - .22 * half * q * q; v.append((e * math.cos(a) - half * q * math.sin(a), e * math.sin(a) + half * q * math.cos(a), z + .30 * half * q * q))
        o = solid(v, [(i * 5 + q, i * 5 + q + 1, i * 5 + q + 6, i * 5 + q + 5) for i in range(8) for q in range(4)], lotus, at(7, 0, 0, .06)); o.rotation_euler = T7; so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .012
lathe([(0, -.10), (.10, -.10), (.125, .02), (.11, .035), (0, .04)], mat('seed', '#9a6a22', '#ffdb8a', .5, 0, 9, .2, ('#ffb14d', .9)), at(7, 0, 0, .06), tilt=T7)
# 8 jade slip with a tassel
sl = solid([(x, y, z) for z in (-.38, .40) for x, y in ((-.075, -.02), (.075, -.02), (.075, .02), (-.075, .02))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], bone, at(8), False); sl.rotation_euler = (0, -.24, 0); bm_ = sl.modifiers.new('b', 'BEVEL'); bm_.width = .014; bm_.segments = 3
for k in range(6): tube([(-.030 + .012 * (k % 3), -.026, .22 - .075 * k), (.032, -.026, .205 - .075 * k)], .0045, char, at(8)).rotation_euler = (0, -.24, 0)
tube(smoothp([(-.09, -.03, .32), (-.20, -.05, .22), (-.22, -.05, .06), (-.11, -.05, .0), (-.13, -.05, -.12)], 7), .009, tassel, at(8)); lathe([(.02, .02), (.034, .0), (.045, -.17), (.0, -.17)], tassel, at(8, -.13, -.05, -.13), 16)
# 9 soul-calming bell
lathe(smoothp([(.27, -.36), (.255, -.33), (.22, -.20), (.19, .0), (.165, .10), (.10, .17), (.0, .185)]), bronze, at(9), 64, (.1, .12, 0)); [lathe([(q, z), (q + .014, z + .012), (q, z + .024)], gold, at(9), 48, (.1, .12, 0)) for q, z in ((.232, -.26), (.196, -.03))]; tube([(.05 * math.cos(t), 0, .235 + .06 * math.sin(t)) for t in [math.tau * i / 24 for i in range(24)]], .017, bronze, at(9, .02), None, True); lathe([(0, -.44), (.035, -.42), (.035, -.38), (0, -.36)], gold, at(9, -.04), 16)
for k in range(9): a = math.pi + math.pi * k / 8; crystal(at(9, .205 * math.cos(a), .205 * math.sin(a), -.13), .017, gold, k, 1)
# 10 heart-guarding mirror
face = mat('face', '#77839a', '#eef2fb', .1, 1, 1.5, .02); T = (math.pi / 2 - .12, .0, .3); lathe([(0, .0), (.25, .012), (.262, .03)], face, at(10), 72, T); lathe([(.262, .03), (.275, .055), (.30, .03), (.325, .055), (.36, .035), (.37, .0), (.0, -.03)], bronze, at(10), 72, T, wob=lambda a, z: 1 + .022 * math.cos(8 * a))
tube(smoothp([(-.11, -.06, .20), (-.02, -.07, .08), (-.06, -.07, -.02), (.07, -.07, -.16)], 5), .0045, char, at(10)); tube(smoothp([(-.02, -.07, .08), (.09, -.08, .05), (.16, -.08, .10)], 5), .0035, char, at(10))
# 11 thunder-struck wood
tube(smoothp([(-.20, 0, -.38), (-.07, 0, -.14), (.02, 0, .06), (.18, 0, .36)], 10), .082, char, at(11), lambda t: 1.1 - .55 * t + .12 * math.sin(t * 21)); tube(smoothp([(.0, 0, .02), (-.13, -.02, .14), (-.17, -.02, .27)], 8), .036, char, at(11), lambda t: 1 - .85 * t)
tube(smoothp([(-.17, -.085, -.33), (-.12, -.085, -.17), (-.03, -.09, -.12), (-.01, -.085, .03), (.09, -.075, .11), (.10, -.065, .24), (.16, -.055, .32)], 3), .007, vein, at(11)); tube(smoothp([(-.03, -.09, -.12), (.035, -.08, -.10)], 3), .005, vein, at(11)); tube(smoothp([(.0, -.085, .03), (-.10, -.055, .12), (-.15, -.045, .22)], 3), .005, vein, at(11))
# 12 to 14 storage rings: plaited bamboo, silver, gold with a pearl
for i, m, rad in ((12, mat('reed', '#4b5a34', '#b7bd83', .5, 0, 9, .5), .045), (13, silver, .04), (14, gold, .05)):
    for w in range(3): tube([((.25 + .02 * math.cos(9 * t + w * math.tau / 3)) * math.cos(t), (.25 + .02 * math.cos(9 * t + w * math.tau / 3)) * math.sin(t), .045 * math.sin(9 * t + w * math.tau / 3)) for t in [math.tau * k / 180 for k in range(180)]], rad * .8, m, at(i, 0, 0, -.04), None, True).rotation_euler = (.62, .95, .2)
crystal(at(13, .035, -.12, .235), .07, stone, 5, 1.1); ball = bpy.data.meshes.new('pearl'); b_ = bmesh.new(); bmesh.ops.create_uvsphere(b_, u_segments=24, v_segments=16, radius=.066); b_.to_mesh(ball); b_.free(); put(ball, mat('pearl', '#c9c4d2', '#ffffff', .12, 0, 2, 0, None, 1), at(14, .035, -.12, .245))
# 15 thunder-scarred scabbard (PV 50 s): black lacquer, silver fittings, and the scar a bolt left along it
T15 = (0, .62, 0); lathe(smoothp([(.0, -.485), (.034, -.48), (.046, -.44), (.052, .0), (.056, .40), (.0, .405)], 5), mat('lacquer', '#0a090e', '#2a2632', .22, 0, 4, .12, None, .7), at(15), 48, T15, .55)
for lo, hi, q in ((-.50, -.40, .058), (-.03, .0, .063), (.20, .23, .065), (.35, .42, .069)): lathe([(q - .012, lo), (q, lo + .01), (q, hi - .01), (q - .012, hi)], silver, at(15), 48, T15, .6)
for pts, w in (([(.004, .33), (-.020, .27), (.016, .16), (.004, .09), (-.026, .045), (-.012, -.10), (.020, -.17), (.006, -.25), (-.010, -.36)], .0062), ([(.016, .16), (.040, .115)], .004), ([(-.026, .045), (-.043, -.045)], .004), ([(.020, -.17), (.038, -.235)], .004)):
    tube([(x, -.55 * math.sqrt(max(0, .054 ** 2 - x * x)) - .004, z) for x, z in pts], w, vein, at(15)).rotation_euler = T15
tube(smoothp([(.17, -.05, .20), (.27, -.08, .10), (.25, -.08, -.06), (.29, -.08, -.15)], 7), .011, tassel, at(15)); lathe([(.018, .02), (.032, .0), (.042, -.15), (.0, -.15)], tassel, at(15, .29, -.08, -.16), 16)
for i, k, dz in ((3, .84, -.03), (4, .84, -.03)):  # these two grow past the edge of their cells
    c = Vector(cell(i)); M_ = Matrix.Translation(c + Vector((0, 0, dz))) @ Matrix.Scale(k, 4) @ Matrix.Translation(-c); bpy.context.view_layer.update()
    for ob in sc.collection.objects:
        if ob.type in ('MESH', 'CURVE') and abs(ob.matrix_world.translation.x - c.x) < .5 and abs(ob.matrix_world.translation.z - c.z) < .5: ob.matrix_world = M_ @ ob.matrix_world
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 5; o = bpy.data.objects.new('cam', cam); o.location = (2.5, -6, 1); o.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(o); sc.camera = o
r.resolution_x, r.resolution_y, r.resolution_percentage = 880, 704, 100; r.filepath = os.path.join(out_dir(), 'trove.webp'); bpy.ops.render.render(write_still=True)
