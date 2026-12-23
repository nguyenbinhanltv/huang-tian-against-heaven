"""Shared modelling helpers for the Against Heaven asset pipeline (Blender 5.x, headless)."""
import bpy, bmesh, math, random, json, os, sys
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

TAU = math.tau


def out_dir():
    return sys.argv[sys.argv.index('--') + 1]


def reset(seed=7):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed)
    noise.seed_set(seed)


def hexc(h):
    """sRGB hex -> linear RGB."""
    h = h.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return Vector(out)


def material(name, rough=0.85, metal=0.0, emissive=None, strength=1.0, double=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Base Color'].default_value = (1, 1, 1, 1)
    if emissive is not None:
        b.inputs['Emission Color'].default_value = (*emissive, 1)
        b.inputs['Emission Strength'].default_value = strength
    m.use_backface_culling = not double
    return m


def fbm(p, octaves=4, lac=2.0, gain=0.5):
    a, s, f = 1.0, 0.0, Vector(p)
    for _ in range(octaves):
        s += a * noise.noise(f)
        f = f * lac
        a *= gain
    return s


def ridged(p, octaves=4):
    a, s, f = 1.0, 0.0, Vector(p)
    for _ in range(octaves):
        s += a * (1 - abs(noise.noise(f)) * 2)
        f = f * 2.05
        a *= 0.5
    return s * 0.5


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


class Builder:
    """Collects geometry with per-vertex colour and bone weights, then emits one mesh object."""

    uv = None  # optional: one (u, v) in 0..1 per vertex

    def __init__(self):
        self.v, self.c, self.w, self.f, self.fm, self.mats = [], [], [], [], [], []

    def mat(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def vert(self, p, c, w=None):
        self.v.append(Vector(p)); self.c.append(Vector(c)); self.w.append(w or {})
        return len(self.v) - 1

    def face(self, idx, m):
        self.f.append(tuple(idx)); self.fm.append(m)

    def loft(self, rings, mat, sides=16, caps=(True, True), arc=None, jitter=0.06):
        """rings: dicts {c, rx, ry, col, w, R?, rad?(theta)->scale, off?(theta)->Vector}. w may be callable(theta)."""
        m = self.mat(mat)
        closed = arc is None
        a0, a1 = arc or (0, TAU)
        n = sides if closed else sides + 1
        rows = []
        for r in rings:
            row = []
            R = r.get('R')
            for i in range(n):
                th = a0 + (a1 - a0) * i / sides
                k = r['rad'](th) if 'rad' in r else 1.0
                p = Vector((math.cos(th) * r['rx'] * k, math.sin(th) * r['ry'] * k, 0))
                if 'off' in r:
                    p += r['off'](th)
                if R is not None:
                    p = R @ p
                p = p + Vector(r['c'])
                col = r['col'](th) if callable(r['col']) else r['col']
                col = Vector(col) * (1 + jitter * noise.noise(p * 14))
                w = r['w'](th) if callable(r['w']) else r['w']
                row.append(self.vert(p, col, w))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(sides if closed else sides):
                j = (i + 1) % n if closed else i + 1
                self.face((a[i], a[j], b[j], b[i]), m)
        if closed and caps[0]:
            self._cap(rows[0], rings[0], m, True)
        if closed and caps[1]:
            self._cap(rows[-1], rings[-1], m, False)
        return rows

    def _cap(self, row, r, m, flip):
        c = sum((self.v[i] for i in row), Vector()) / len(row)
        k = self.vert(c, self.c[row[0]], self.w[row[0]])
        for i in range(len(row)):
            j = (i + 1) % len(row)
            self.face((k, row[j], row[i]) if flip else (k, row[i], row[j]), m)

    def tube(self, pts, radii, cols, ws, mat, sides=8, caps=(True, True), flat=1.0, jitter=0.06, up=None):
        """Loft along a polyline with parallel-transported frames. flat squashes the second axis."""
        pts = [Vector(p) for p in pts]
        n = len(pts)
        T = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
        ref = Vector(up) if up else (Vector((1, 0, 0)) if abs(T[0].x) < 0.9 else Vector((0, 1, 0)))
        X = (ref - T[0] * ref.dot(T[0])).normalized()
        rings = []
        for i in range(n):
            if i:
                X = (X - T[i] * X.dot(T[i])).normalized()
            Y = T[i].cross(X)
            R = Matrix((X, Y, T[i])).transposed()
            g = lambda a: a[i] if isinstance(a, (list, tuple)) and not isinstance(a, Vector) else a
            rings.append(dict(c=pts[i], rx=g(radii), ry=g(radii) * flat, col=g(cols), w=g(ws), R=R))
        return self.loft(rings, mat, sides, caps, jitter=jitter)

    def box(self, c, size, col, w, mat, R=None, taper=1.0, bevel=0.12, jitter=0.1):
        """Chamfered box: stacked eight-sided loft."""
        sx, sy, sz = (s / 2 for s in size)
        R = R or Matrix.Identity(3)
        b = min(sx, sy, sz) * bevel * 2
        m = self.mat(mat)

        def ring(z, ins, t):
            x, y = sx * t - ins, sy * t - ins
            pts = [(x, y - b), (x - b, y), (-x + b, y), (-x, y - b), (-x, -y + b), (-x + b, -y), (x - b, -y), (x, -y + b)]
            out = []
            for px, py in pts:
                p = R @ Vector((px, py, z)) + Vector(c)
                out.append(self.vert(p, Vector(col) * (1 + jitter * noise.noise(p * 9)), w))
            return out
        rows = [ring(-sz, b, 1), ring(-sz + b, 0, 1), ring(sz - b, 0, taper), ring(sz, b, taper)]
        for a, d in zip(rows, rows[1:]):
            for i in range(8):
                j = (i + 1) % 8
                self.face((a[i], a[j], d[j], d[i]), m)
        self.face(tuple(reversed(rows[0])), m)
        self.face(tuple(rows[-1]), m)

    def sheet(self, fn, nu, nv, mat):
        """Open grid. fn(u,v) -> (point, colour, weights) or None for a hole."""
        m = self.mat(mat)
        grid = []
        for j in range(nv + 1):
            row = []
            for i in range(nu + 1):
                r = fn(i / nu, j / nv)
                row.append(None if r is None else self.vert(*r))
            grid.append(row)
        for j in range(nv):
            for i in range(nu):
                q = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
                if None not in q:
                    self.face(q, m)
        return grid

    def blob(self, c, r, col, w, mat, seg=12, rings=8, disp=None, jitter=0.06):
        """Ellipsoid; r is a 3-vector. disp(unit)->radial scale."""
        rr = []
        m = self.mat(mat)
        rows = []
        for j in range(1, rings):
            ph = math.pi * j / rings
            row = []
            for i in range(seg):
                th = TAU * i / seg
                d = Vector((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), -math.cos(ph)))
                k = disp(d) if disp else 1
                p = Vector((d.x * r[0], d.y * r[1], d.z * r[2])) * k + Vector(c)
                cc = col(d, k) if callable(col) else col
                row.append(self.vert(p, Vector(cc) * (1 + jitter * noise.noise(p * 14)), w))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                self.face((a[i], a[j], b[j], b[i]), m)
        for row, z, flip in ((rows[0], -1, True), (rows[-1], 1, False)):
            d = Vector((0, 0, z)); k = disp(d) if disp else 1
            cc = col(d, k) if callable(col) else col
            t = self.vert(Vector((0, 0, z * r[2] * k)) + Vector(c), cc, w)
            for i in range(seg):
                j = (i + 1) % seg
                self.face((t, row[j], row[i]) if flip else (t, row[i], row[j]), m)

    def ao(self, samples=20, dist=0.5, strength=0.8, floor=None):
        """Bake ambient occlusion into vertex colour with BVH raycasts."""
        polys = list(self.f)
        if floor is not None:
            b = len(self.v)
            ext = 200
            fv = self.v + [Vector((-ext, -ext, floor)), Vector((ext, -ext, floor)), Vector((ext, ext, floor)), Vector((-ext, ext, floor))]
            tree = BVHTree.FromPolygons(fv, polys + [(b, b + 1, b + 2, b + 3)])
        else:
            tree = BVHTree.FromPolygons(self.v, polys)
        nrm = [Vector() for _ in self.v]
        for f in self.f:
            a, b, c = self.v[f[0]], self.v[f[1]], self.v[f[2]]
            n = (b - a).cross(c - a)
            for i in f:
                nrm[i] += n
        dirs = []
        for i in range(samples):  # Fibonacci sphere
            z = 1 - 2 * (i + 0.5) / samples
            r = math.sqrt(1 - z * z); t = i * 2.399963
            dirs.append(Vector((r * math.cos(t), r * math.sin(t), z)))
        for i, p in enumerate(self.v):
            n = nrm[i]
            if n.length < 1e-12:
                continue
            n = n.normalized()
            hit = 0.0; tot = 0.0
            for d in dirs:
                k = d.dot(n)
                if k < 0:
                    d = -d; k = -k
                tot += k
                loc, _, _, dd = tree.ray_cast(p + n * 0.004 + d * 0.002, d, dist)
                if loc is not None:
                    hit += k * (1 - dd / dist)
            self.c[i] = self.c[i] * (1 - strength * hit / max(tot, 1e-6))

    def build(self, name, sharp=38, parent=None, arm=None, loc=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', self.fm)
        attr = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        attr.data.foreach_set('color', [x for c in self.c for x in (max(0, min(1, c[0])), max(0, min(1, c[1])), max(0, min(1, c[2])), 1.0)])
        me.color_attributes.active_color = attr
        if self.uv:  # two numbers per vertex for the game's shaders; glTF flips v, so flip it here to cancel out
            ix = [0] * len(me.loops); me.loops.foreach_get('vertex_index', ix)
            me.uv_layers.new(name='data').data.foreach_set('uv', [x for i in ix for x in (self.uv[i][0], 1 - self.uv[i][1])])
        bm = bmesh.new(); bm.from_mesh(me)
        lim = math.radians(sharp)
        for e in bm.edges:
            e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
        for f in bm.faces:
            f.smooth = True
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if loc:
            ob.location = loc
        if parent:
            ob.parent = parent
        if arm:
            groups = {}
            for i, w in enumerate(self.w):
                t = sum(w.values()) or 1
                for b, k in w.items():
                    if k <= 0.001:
                        continue
                    g = groups.get(b) or groups.setdefault(b, ob.vertex_groups.new(name=b))
                    g.add([i], k / t, 'REPLACE')
            ob.parent = arm
            md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm
        return ob

    @property
    def tris(self):
        return sum(len(f) - 2 for f in self.f)


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc; e.rotation_euler = rot
    bpy.context.scene.collection.objects.link(e)
    if parent:
        e.parent = parent
    return e


def export(name, meta=None, anims=False, uv=False):
    d = out_dir(); os.makedirs(d, exist_ok=True)
    path = os.path.join(d, name + '.glb')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_apply=not anims,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=uv, export_animations=anims,
        export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_skins=anims, export_morph=False,
        export_def_bones=False, export_leaf_bone=False, export_cameras=False, export_lights=False, export_image_format='NONE')
    with open(os.path.join(d, name + '.meta.json'), 'w') as fh:
        json.dump(meta or {}, fh)
    print('EXPORTED', path)
