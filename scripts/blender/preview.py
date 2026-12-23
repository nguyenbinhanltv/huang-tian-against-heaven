"""Render a GLB for review: blender -b -P preview.py -- in.glb out.png [clip:frame ...]  or  [view:azimuth,elev,dist,zlook]"""
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, out, shots = a[0], a[1], a[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 16
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.20, .21, .25, 1); bg.inputs[1].default_value = 1.0
for rot, e, c in (((50, 0, 30), 4, (1, .93, .84)), ((60, 0, 200), 3, (.6, .65, 1))):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c
    o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(x) for x in rot]; sc.collection.objects.link(o)
for m in bpy.data.materials:  # show vertex colour
    nt = m.node_tree
    if not nt: continue
    p = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if p and not p.inputs['Base Color'].is_linked:
        v = nt.nodes.new('ShaderNodeVertexColor'); nt.links.new(v.outputs[0], p.inputs['Base Color'])
cam = bpy.data.cameras.new('c'); cam.lens = 60; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
sc.render.resolution_x = int(os.environ.get('W', 420)); sc.render.resolution_y = int(os.environ.get('H', 560))
arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
view = (30, 12, 5.2, 1.0); n = 0
for s in shots:
    k, v = s.split(':', 1)
    if k == 'view':
        view = tuple(float(x) for x in v.split(',')); continue
    if k == 'only':
        for o in bpy.data.objects:
            if o.type == 'MESH': o.hide_render = o.name != v; o.location = (0, 0, 0) if o.name == v else o.location
        continue
    if k != 'shot' and arm:
        act = next((x for x in bpy.data.actions if x.name.split('_rig')[0] == k or x.name == k), None)
        if act is None: print('NO CLIP', k, [x.name for x in bpy.data.actions]); continue
        ad = arm.animation_data or arm.animation_data_create()
        for t in ad.nla_tracks: t.mute = True
        ad.action = act
        if hasattr(ad, 'action_slot') and ad.action_slot is None and act.slots: ad.action_slot = act.slots[0]
        sc.frame_set(int(v))
    az, el, d, zl = view
    az, el = math.radians(az), math.radians(el)
    t = Vector((0, 0, zl)); p = t + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * d
    co.location = p; co.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}_{n:02d}.png'; n += 1
    bpy.ops.render.render(write_still=True)
