"""Take the painted inner layer of the hero from the character workshop into the game's sources. Run by hand, only when the workshop figure changes:

  blender -b --factory-startup -P scripts/blender/intake.py -- <character folder of the workshop> <folder with the swatches> <scratch folder>

Reads work/assembly.blend (painted parts), work/character.blend (the finished figure: weights, seat of the head, neck, pictures) and project.json (placement, part list). Writes scripts/blender/hero/inner.npz and hero/atlas.webp,
which are all that hero.py needs. What happens on the way, in this order: place the parts, take the weights over to the bones of the game, seat head and neck as on the finished figure,
drop what the outer layer or the body hides, close the hands, thin the mesh, pack the pictures."""
import bpy, bmesh, sys, os, json, math
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from bind import J, D, ATLAS, GRIP
char, swatches, tmp = sys.argv[sys.argv.index('--') + 1:][:3]
OUT = os.path.join(HERE, 'hero')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0., min(1., (x - a) / (b - a))))

# ---------------------------------------------------------------- the parts, placed in metres: soles at 0, he faces -Y, arms out
raw = json.load(open(char + '/project.json')); parts = raw['production']['components']; place = raw.get('placements') or raw['production']['placements']
bpy.ops.wm.open_mainfile(filepath=char + '/work/character.blend')
done = {k: [bpy.data.objects[k.title()].matrix_world @ v.co for v in bpy.data.objects[k.title()].data.vertices] for k in ('body', 'head', 'hair')}
src = bpy.data.objects['Body']; names = {g.index: g.name for g in src.vertex_groups}
VRM = dict(hips='hips', spine='spine', upperChest='chest', neck='neck', head='head', eye='head', shoulder='shoulder_', upper_arm='upperarm_', lower_arm='forearm_', hand='hand_', upper_leg='thigh_', lower_leg='shin_', foot='foot_', toes='foot_')
def to_game(n):
    base, _, side = n.partition('.')
    if base == 'chest': return [('spine', .55), ('chest', .45)]
    if base.split('_')[0] in ('thumb', 'index', 'middle', 'ring', 'little'): return [('hand_' + side, 1)]
    g = VRM[base]; return [(g + side if g.endswith('_') else g, 1)]
weights = []; fingers = []
for v in src.data.vertices:
    w, f = {}, {}
    for g in v.groups:
        n = names[g.group]
        if n.split('.')[0].split('_')[0] in ('thumb', 'index', 'middle', 'ring', 'little'): f[n] = f.get(n, 0) + g.weight
        for b, k in to_game(n): w[b] = w.get(b, 0) + k * g.weight
    t = sum(w.values()) or 1; weights.append({b: k / t for b, k in w.items() if k / t > .004}); fingers.append({b: k / t for b, k in f.items()})
bpy.ops.wm.open_mainfile(filepath=char + '/work/assembly.blend')
G = 1.6316 / .9018573; g = G / (2 * place['body']['position'][2] / .9018573)     # metres per unit of the raw body and of the workshop
def pull(o, M, part_of):
    """Vertices, faces, uv, material and part name of one object."""
    me = o.data; me.calc_loop_triangles(); co = [M @ v.co for v in me.vertices]; uv = me.uv_layers[0].data; root = list(range(len(co)))
    def find(i):
        while root[i] != i: root[i] = root[root[i]]; i = root[i]
        return i
    for e in me.edges: root[find(e.vertices[0])] = find(e.vertices[1])
    group = {}
    for i in range(len(co)): group.setdefault(find(i), []).append(i)
    tag = {}
    for r, q in group.items():
        lo = [min(me.vertices[i].co[a] for i in q) for a in range(3)]; hi = [max(me.vertices[i].co[a] for i in q) for a in range(3)]
        c = min(part_of, key=lambda c: sum(abs(c['min'][a] - lo[a]) + abs(c['max'][a] - hi[a]) for a in range(3))); tag[r] = c['id']
    pic = [m.node_tree.nodes and next(n.image.name for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image).replace('_basecolor', '') for m in me.materials if m]
    return co, [(tuple(t.vertices), [tuple(uv[l].uv) for l in t.loops], pic[t.material_index if len(pic) > 1 else 0], tag[find(t.vertices[0])]) for t in me.loop_triangles]
def spot(k):
    s = .278288 / .9995388 * place[k]['scale'] / .948298 * g; p = place[k]['position']; return Matrix.Translation((p[0] * g, p[1] * g - .03, p[2] * g)) @ Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation((0, 0, -.9995388 / 2))
ob = {o.name.split('.')[0].lower(): o for o in bpy.data.objects if o.type == 'MESH'}
of = lambda s: [c for c in parts if c['source'] == s]
got = dict(body=pull(ob['body'], Matrix.Translation((0, -.03, 0)) @ Matrix.Diagonal((G, G, G, 1)), of('body')), head=pull(ob['head'], spot('head'), of('head')), hair=pull(ob['hair'], spot('hair'), of('head')))
# Head, hair and neck stand as on the finished figure, where the head was seated anew after the parts were placed. The rest of the body keeps its first shape: the joints in bind.py were measured on it.
to_metres = lambda p: Vector((p.x * g, p.y * g - .03, p.z * g)); SEAT = None
for k in ('head', 'hair'):
    a, b = np.array(got[k][0]), np.array([to_metres(p) for p in done[k]]); A, B = a - a.mean(0), b - b.mean(0); s = (A * B).sum() / (A * A).sum(); q = np.array([s, *(b.mean(0) - a.mean(0) * s)])     # one size and one shift for all of it
    assert np.abs(a * s + q[1:] - b).max() < 5e-4 and (SEAT is None or np.abs(q - SEAT).max() < 5e-4), (k, q); SEAT = q; got[k] = ([Vector(p) for p in b], got[k][1])
stub = {i for t in got['body'][1] if t[3] == 'body_00012' for i in t[0]}; got['body'] = ([to_metres(done['body'][i]) if i in stub else p for i, p in enumerate(got['body'][0])], got['body'][1])
print('SEAT of the head: size', SEAT[0].round(4), 'shift', SEAT[1:].round(4).tolist(), '| neck', len(stub), 'vertices, top', round(max(got['body'][0][i].z for i in stub), 3))
V, W, FG, F = [], [], [], []
for k, (co, tris) in got.items():
    n = len(V); V += co; W += weights if k == 'body' else [{'head': 1}] * len(co); FG += fingers if k == 'body' else [{}] * len(co); F += [(tuple(i + n for i in t), uv, pic, tag) for t, uv, pic, tag in tris]
print('IN', len(V), 'vertices', len(F), 'triangles'); used = sorted({f[3] for f in F}); assert len(used) >= 43, used

# ---------------------------------------------------------------- how far the clothed trunk reaches at each height and bearing, so the coat can be cut to clear it
TRUNK = {'body_00002', 'body_00003', 'body_00009', 'body_00010', 'body_00012', 'body_00013', 'body_00018', 'body_00019'}; ENV_Z, ENV_A = np.arange(.90, 1.601, .02), 36; env = np.zeros((len(ENV_Z), ENV_A), np.float32)
for f in F:
    if f[3] not in TRUNK: continue
    a, b, c = (V[i] for i in f[0])
    for u in range(5):
        for v in range(5 - u):
            p = a + (b - a) * (u / 4) + (c - a) * (v / 4); k = round((p.z - .90) / .02)
            if 0 <= k < len(ENV_Z) and abs(p.x) < .19: q = int(math.atan2(p.y, p.x) / math.tau * ENV_A) % ENV_A; env[k, q] = max(env[k, q], math.hypot(p.x, p.y))

# ---------------------------------------------------------------- what the outer layer hides for good
mid = lambda f: sum((V[i] for i in f[0]), Vector()) / 3
def hidden(f):
    p, tag = mid(f), f[3]; x = abs(p.x)
    if tag == 'body_00017': return True                                         # short robe skirt, under the four panels
    if tag in ('body_00002', 'body_00003', 'body_00009', 'body_00010', 'body_00018'): return x > .150 or (p.y > .0 and p.z < 1.52) or p.z < 1.085 # sleeves and back of the robe, under the coat
    if tag in ('body_00007', 'body_00011') and x < .425: return True              # upper arms, deep inside the wide sleeves
    if tag == 'body_00013' and p.z > .99: return True
    return False
F = [f for f in F if not hidden(f)]

# ---------------------------------------------------------------- hands: the skeleton of the game has no fingers, so the grip is part of the shape. Right: a fist round the hilt. Left: half open, wide enough for a shaft.
def bend(side, curl, thumb):
    k = 1 if side == 'L' else -1; at = lambda n: Vector((J[n][0] * k, J[n][1], J[n][2])); M = {}
    for f, extra in (('index', 0), ('middle', 0), ('ring', 0), ('little', 0)):
        m = Matrix()
        for bone, a in zip(('proximal', 'intermediate', 'distal'), curl):
            h = at(f'{f}_{bone}'); m = m @ Matrix.Translation(h) @ Matrix.Rotation(math.radians(a) * k, 4, 'Y') @ Matrix.Translation(-h); M[f'{f}_{bone}.{side}'] = m.copy()
    names, to = ('proximal', 'intermediate', 'distal'), [at('thumb_proximal')] + [Vector((x * k, y, z)) for x, y, z in thumb]; old = [at('thumb_' + n) for n in names]; old.append(old[2] + (old[2] - old[1]) * .8)
    for i, bone in enumerate(names): M[f'thumb_{bone}.{side}'] = Matrix.Translation(to[i]) @ (old[i + 1] - old[i]).rotation_difference(to[i + 1] - to[i]).to_matrix().to_4x4() @ Matrix.Translation(-old[i])
    for i, f in enumerate(FG):
        if not f or not any(b.endswith('.' + side) for b in f): continue
        p = V[i]; rest = 1 - sum(f.values()); V[i] = p * rest + sum(((M[b] @ p) * w for b, w in f.items() if b in M), Vector())
bend('R', GRIP['R'][0], GRIP['R'][1]); bend('L', GRIP['L'][0], GRIP['L'][1])

# ---------------------------------------------------------------- faces nobody can see from anywhere
tree = BVHTree.FromPolygons(V, [f[0] for f in F]); rays = []
for i in range(90): z = 1 - 2 * (i + .5) / 90; r = math.sqrt(1 - z * z); rays.append(Vector((r * math.cos(i * 2.399963), r * math.sin(i * 2.399963), z)))
def seen(f):
    a, b, c = (V[i] for i in f[0]); n = (b - a).cross(c - a)
    if n.length < 1e-12: return False
    n.normalize(); p = (a + b + c) / 3 + n * .0006
    return any(d.dot(n) > .06 and tree.ray_cast(p, d)[0] is None for d in rays)
before = len(F); F = [f for f in F if seen(f) or f[3] == 'body_00012']; print('SEEN', before, '->', len(F))

# ---------------------------------------------------------------- thin the mesh, part by part
SKIN = {'head_00002', 'body_00011', 'body_00012', 'body_00016', 'body_00007', *('head_%05d' % i for i in (15, 16, 20, 21, 22, 23, 24, 25, 27, 28, 29, 7))}; METAL = {'head_00012', 'head_00014', 'head_00026', 'body_00008'}
mat_of = lambda tag: 'skin' if tag in SKIN else 'metal' if tag in METAL else 'cloth'
TARGET = {'face': (('head_00002',), 2500), 'eyes': (('head_00015', 'head_00020', 'head_00021', 'head_00029', 'head_00023', 'head_00025'), 360), 'brows': (('head_00010', 'head_00011'), 150), 'scalp': (('head_00001',), 1250), 'fringe': (('head_00008', 'head_00013', 'head_00017', 'head_00018', 'head_00019'), 1500), 'bun': (('head_00009',), 420), 'band': (('head_00012', 'head_00014', 'head_00026'), 190),
          'chest': (('body_00002', 'body_00003', 'body_00009', 'body_00010', 'body_00018'), 900), 'neck': (('body_00012',), 260), 'belt': (('body_00019',), 220), 'buckle': (('body_00008',), 44), 'trousers': (('body_00013',), 1500), 'boots': (('body_00001', 'body_00014', 'body_00005', 'body_00006'), 1500), 'handR': (('body_00016',), 1050), 'bracer': (('body_00004', 'body_00007'), 260), 'handL': (('body_00011',), 1250)}
belongs = {t: k for k, (ts, _) in TARGET.items() for t in ts}; bones = sorted({b for w in W for b in w}); out = dict(p=[], uv=[], w=[], f=[], m=[], part=[]); MATS = ['cloth', 'skin', 'metal']
bpy.ops.wm.read_factory_settings(use_empty=True)
for key in TARGET:
    q = [f for f in F if belongs.get(f[3]) == key]
    if not q: print('PART', key, 'empty'); continue
    ids = sorted({i for f in q for i in f[0]}); at = {i: k for k, i in enumerate(ids)}; me = bpy.data.meshes.new(key); me.from_pydata([V[i] for i in ids], [], [tuple(at[i] for i in f[0]) for f in q]); layer = me.uv_layers.new(name='uv')
    for poly, f in zip(me.polygons, q):
        x, y, w, h = ATLAS[f[2]]
        for l, (u, v) in zip(poly.loop_indices, f[1]): layer.data[l].uv = (x + min(1, max(0, u)) * w, y + min(1, max(0, v)) * h)
        poly.material_index = MATS.index(mat_of(f[3]))
    for m in MATS: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    o = bpy.data.objects.new(key, me); bpy.context.scene.collection.objects.link(o)
    for b in bones:
        vg = None
        for i in ids:
            if W[i].get(b, 0) > 0: vg = vg or o.vertex_groups.new(name=b); vg.add([at[i]], W[i][b], 'REPLACE')
    d = o.modifiers.new('thin', 'DECIMATE'); d.ratio = min(1, TARGET[key][1] / len(q)); d.use_collapse_triangulate = True
    m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.calc_loop_triangles(); uv = m.uv_layers[0].data; gn = {x.index: x.name for x in o.vertex_groups}; vid = {}
    for t in m.loop_triangles:
        row = []
        for vi, li in zip(t.vertices, t.loops):
            c = (vi, round(uv[li].uv[0], 5), round(uv[li].uv[1], 5))
            if c not in vid:
                vid[c] = len(out['p']); out['p'].append(m.vertices[vi].co[:]); out['uv'].append(uv[li].uv[:]); w = sorted(((e.weight, gn[e.group]) for e in m.vertices[vi].groups if e.weight > .004), reverse=True)[:4]; s = sum(a for a, _ in w) or 1; r = [0.] * len(bones)
                for a, b in w: r[bones.index(b)] = a / s
                out['w'].append(r)
            row.append(vid[c])
        out['f'].append(row); out['m'].append(t.material_index); out['part'].append(list(TARGET).index(key))
    print('PART', key.ljust(9), len(q), '->', len(m.loop_triangles))
np.savez_compressed(os.path.join(OUT, 'inner.npz'), p=np.array(out['p'], np.float32), uv=np.array(out['uv'], np.float32), w=(np.array(out['w']) * 255).round().astype(np.uint8), f=np.array(out['f'], np.uint16), m=np.array(out['m'], np.uint8), part=np.array(out['part'], np.uint8), bones=np.array(bones), mats=np.array(MATS), parts=np.array(list(TARGET)), env=env, seat=np.array(SEAT, np.float32))
print('OUT', len(out['p']), 'vertices', len(out['f']), 'triangles', os.path.getsize(os.path.join(OUT, 'inner.npz')) // 1024, 'KB')

# ---------------------------------------------------------------- one picture for everything
from bind import PIXELS, S
def load(path, flip=False):
    i = bpy.data.images.load(path); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1, :, :3]     # row 0 on top
def fit(a, w, h):
    """Exact area average, one axis after the other."""
    for ax, n in ((0, h), (1, w)):
        m = a.shape[ax]; c = np.concatenate([np.zeros_like(np.take(a, [0], ax)), np.cumsum(a, ax, dtype=np.float64)], ax); t = np.linspace(0, m, n + 1); i = np.minimum(t.astype(int), m - 1); k = (t - i).reshape([-1 if d == ax else 1 for d in range(3)]); e = np.take(c, i, ax) * (1 - k) + np.take(c, i + 1, ax) * k; a = np.diff(e, axis=ax) * (n / m)
    return a.astype(np.float32)
crop = lambda a, x0, y0, x1, y1: a[int(a.shape[0] * y0):int(a.shape[0] * y1), int(a.shape[1] * x0):int(a.shape[1] * x1)]
def dye(a, colour, gain=1.0):
    """The weave and folds of one cloth in another colour (sRGB hex)."""
    g = a @ np.array([.3, .6, .1], np.float32); g = g / g.mean(); return np.clip(np.array([int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32) * (g[..., None] ** gain), 0, 1)
for i in list(bpy.data.images): bpy.data.images.remove(i)
bpy.ops.wm.open_mainfile(filepath=char + '/work/character.blend'); os.makedirs(tmp, exist_ok=True); tex = {}
for i in bpy.data.images:
    if i.name.endswith('_basecolor'): a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); tex[i.name[:-10]] = a.reshape(i.size[1], i.size[0], 4)[::-1, :, :3]
sw = {k: load(f'{swatches}/{k}.png') for k in ('coat', 'skirt', 'fur', 'silver', 'hair', 'braid')}
coat = crop(sw['coat'], .06, .01, .94, .99); low = np.clip((np.linspace(0, 1, coat.shape[0], dtype=np.float32) - .55) / .3, 0, 1)[:, None, None]; coat = np.clip(coat ** 1.15 * (np.array([1.10, 1.17, .82], np.float32) * (1 - low) + np.array([.98, .88, .84], np.float32) * low), 0, 1)     # yellower on top and darker at the hem than the swatch: the game's light is violet
cell = dict(tex, coat=coat, skirt=crop(sw['skirt'], .02, .055, .98, .99), fur=np.clip(sw['fur'] * np.array([1.05, 1.09, 1.10], np.float32), 0, 1), silver=sw['silver'], tail=np.clip(sw['hair'] * 1.7, 0, 1), braid=sw['braid'], indigo=dye(crop(sw['skirt'], .1, .3, .45, .9), '#2c2763', .8), red=dye(crop(sw['skirt'], .3, .3, .7, .5), '#8a1c18', .7), gold=dye(crop(sw['silver'], .1, .02, .5, .14), '#c08a30', 1.2), bone=dye(crop(sw['hair'], .1, .1, .5, .5), '#d8cdbf', .28))
sheet = np.zeros((S, S, 4), np.float32); sheet[..., 3] = 1
for k, (x, y, w, h) in PIXELS.items(): sheet[y:y + h, x:x + w, :3] = fit(cell[k], w, h)
x, y, w, h = PIXELS['coat']; b = 26; trim = fit(cell['indigo'], b, h)                 # the coat is bound in indigo down both front edges
for at in (x, x + w - b): sheet[y:y + h, at:at + b, :3] = trim
for at in (x + b, x + w - b - 3): sheet[y:y + h, at:at + 3, :3] *= .45
im = bpy.data.images.new('atlas', S, S, alpha=False); im.pixels.foreach_set(sheet[::-1].ravel()); im.file_format = 'WEBP'; im.filepath_raw = os.path.join(OUT, 'atlas.webp')
bpy.context.scene.render.image_settings.file_format = 'WEBP'; bpy.context.scene.render.image_settings.quality = 90; im.save(filepath=im.filepath_raw, quality=90); im.file_format = 'PNG'; im.save(filepath=os.path.join(tmp, 'atlas.png')); print('ATLAS', os.path.getsize(os.path.join(OUT, 'atlas.webp')) // 1024, 'KB')
