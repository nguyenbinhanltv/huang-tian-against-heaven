"""The scaled beast of the broken ledge: a pangolin the size of a cart that fights with a fan of thorned tails.
Reference: trailer 130.5 to 136.5 s. Faces -Y in Blender (+Z in glTF), its left is +X. The origin lies under the shoulders, where the fight measures it.
Clips are sampled from functions of time, one key a frame, because the tails have to lag behind the body."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
FPS = 30; UP = Vector((0, 0, 1)); TAILS, JOINTS = 'abcde', 6
reset(17)
hide = material('hide', .82); scale_m = material('scale', .58); horn = material('horn', .46); glow = material('glow', .5, emissive=hexc('#ffab45'), strength=5)
HD, HL = hexc('#2b2724'), hexc('#5d5148'); S0, S1, S2 = hexc('#30241d'), hexc('#5e4738'), hexc('#a1846a'); T0, T1 = hexc('#131316'), hexc('#4a4849'); CL = hexc('#6f675c')

# ---- skeleton -------------------------------------------------------------------
BONES = [('root', None, (0, 0, 0), (0, 0, .2)), ('hips', 'root', (0, .95, 1.10), (0, .45, 1.18)), ('spine', 'hips', (0, .45, 1.18), (0, -.30, 1.18)), ('chest', 'spine', (0, -.30, 1.18), (0, -1.0, 1.10)),
         ('neck', 'chest', (0, -1.0, 1.10), (0, -1.5, .98)), ('head', 'neck', (0, -1.5, .98), (0, -2.35, .64)), ('jaw', 'head', (0, -1.62, .84), (0, -2.2, .58))]
for s, k in (('L', 1), ('R', -1)):
    BONES += [('upperarm_' + s, 'chest', (.46 * k, -.70, 1.02), (.66 * k, -.78, .54)), ('forearm_' + s, 'upperarm_' + s, (.66 * k, -.78, .54), (.65 * k, -.92, .16)), ('hand_' + s, 'forearm_' + s, (.65 * k, -.92, .16), (.65 * k, -1.16, .05)),
              ('thigh_' + s, 'hips', (.42 * k, 1.20, 1.02), (.66 * k, 1.02, .55)), ('shin_' + s, 'thigh_' + s, (.66 * k, 1.02, .55), (.64 * k, 1.24, .17)), ('foot_' + s, 'shin_' + s, (.64 * k, 1.24, .17), (.64 * k, .98, .05))]
LONG = 3.45


def tail_at(k, t):
    """Point on the rest curve of tail k (-2..2): out in a fan, sagging, then curling up at the tip."""
    f = math.radians(k * 25); r = LONG * (t - .10 * t ** 3) * (1 - .05 * abs(k)); return Vector((.10 * k - math.sin(f) * -r, 1.86 + math.cos(f) * r, 1.0 + .10 * (2 - abs(k)) - .05 * t - .85 * t * t + 2.25 * t ** 3 + .12 * abs(k) * t))


for i, n in enumerate(TAILS):
    p = 'hips'
    for j in range(JOINTS):
        a, c = tail_at(i - 2, j / JOINTS), tail_at(i - 2, (j + 1) / JOINTS); nm = f'tail_{n}_{j + 1}'; BONES.append((nm, p, tuple(a), tuple(c))); p = nm
BONES += [('socket_core', 'spine', (0, 0, 1.2), (0, 0, 1.3)), ('socket_mouth', 'head', (0, -2.3, .66), (0, -2.3, .76)), ('socket_tail', 'tail_c_6', tuple(tail_at(0, .98)), tuple(tail_at(0, .98) + UP * .1))]
ad = bpy.data.armatures.new('rig'); arm = bpy.data.objects.new('rig', ad); bpy.context.scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for n, p, h, t in BONES:
    e = ad.edit_bones.new(n); e.head = h; e.tail = t; e.roll = 0
    if p: e.parent = ad.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
for x in ad.bones: x.use_deform = not x.name.startswith('socket_')

# ---- body -------------------------------------------------------------------------
b = Builder(); rnd = random.Random(5)
PROF = [(-1.62, .27, .25, .95), (-1.30, .38, .36, 1.03), (-.92, .55, .52, 1.10), (-.42, .70, .65, 1.16), (.10, .78, .71, 1.19), (.62, .78, .70, 1.17), (1.12, .69, .63, 1.10), (1.52, .54, .50, 1.03), (1.86, .37, .33, .99), (2.10, .16, .15, 1.0)]


def section(y):
    """Half width, half height and centre height of the trunk, by a smooth curve through PROF."""
    P = PROF; y = min(P[-1][0], max(P[0][0], y)); i = max(0, min(len(P) - 2, sum(q[0] <= y for q in P) - 1)); a, c = P[i], P[i + 1]; pr, nx = P[max(0, i - 1)], P[min(len(P) - 1, i + 2)]; h = c[0] - a[0]; t = (y - a[0]) / h; out = []
    for k in (1, 2, 3):
        m0 = (c[k] - pr[k]) / (c[0] - pr[0]) * h; m1 = (nx[k] - a[k]) / (nx[0] - a[0]) * h; out.append((2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[k] + (t ** 3 - t * t) * m1)
    return out


def bones_at(y):
    left, out = 1.0, {}
    for n, e in (('head', -1.5), ('neck', -1.02), ('chest', -.30), ('spine', .45)): s = smooth(e - .30, e + .30, y); out[n] = left * (1 - s); left *= s
    out['hips'] = left; return {k: v for k, v in out.items() if v > .002}


def skin(y, a):
    w, h, z = section(y); return Vector((w * math.sin(a), y, z + h * math.cos(a) * (1 if math.cos(a) > 0 else .84)))


m = b.mat(hide); SEG, rows = 26, []; ys = [-1.62 + 3.72 * i / 30 for i in range(31)]
for y in ys:
    row = []
    for i in range(SEG): a = TAU * i / SEG; q = skin(y, a); row.append(b.vert(q, HD.lerp(HL, .35 + .5 * smooth(-.2, -.9, math.cos(a)) + .5 * noise.noise(q * 2.4)), bones_at(y)))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(SEG): j = (i + 1) % SEG; b.face((p[i], q[i], q[j], p[j]), m)
b._cap(rows[-1], None, m, False)


def plate(o, n, t, w, L, bw, lift=.07, dark=1.0, mat=scale_m, c=(S0, S1, S2)):
    """One keeled scale rooted at o, lying along t, its free tip standing off the skin along n."""
    m = b.mat(mat); s = t.cross(n).normalized(); P = lambda u, v, h: o + s * u * w + t * v * L + n * h; k = dark * rnd.uniform(.78, 1.2); kn = L * .12
    rim = [(-.44, -.08, .005), (-.54, .34, .030), (-.38, .74, lift * .72), (0, 1.0, lift), (.38, .74, lift * .72), (.54, .34, .030), (.44, -.08, .005)]
    top = [b.vert(P(*r), (c[1].lerp(c[2], smooth(.2, .9, r[1])) if i not in (0, 6) else c[0]) * k, bw) for i, r in enumerate(rim)]; low = [b.vert(P(u * .92, v * .97, h - .035), c[0] * .5 * k, bw) for u, v, h in rim]; keel = [b.vert(P(0, v, h), col * k, bw) for v, h, col in ((-.08, .02, c[0]), (.36, .030 + kn, c[1]), (.74, lift * .74 + kn * .7, c[1].lerp(c[2], .5)))]
    b.face((top[0], keel[0], keel[1], top[1]), m); b.face((top[1], keel[1], keel[2], top[2]), m); b.face((top[2], keel[2], top[3]), m); b.face((keel[0], top[6], top[5], keel[1]), m); b.face((keel[1], top[5], top[4], keel[2]), m); b.face((keel[2], top[4], top[3]), m)
    for i in range(6): b.face((top[i], top[i + 1], low[i + 1], low[i]), m)


def normal(y, a):
    e = .02; d1, d2 = skin(y + e, a) - skin(y - e, a), skin(y, a + e) - skin(y, a - e); n = d2.cross(d1).normalized(); q = skin(y, a) - Vector((0, y, section(y)[2])); return n if n.dot(q) > 0 else -n


y, i = -1.50, 0
while y < 1.98:
    w, h, _ = section(y); size = lerp(.17, .33, smooth(.25, .78, w)); reach = 2.05 if y > -1.0 else 1.75; n = max(5, round(2 * reach * (w + h) / 2 / (size * .80)))
    for j in range(n + i % 2):
        a = -reach + 2 * reach * (j + (.5 if i % 2 == 0 else 0)) / n; o = skin(y, a); nn = normal(y, a); t = (Vector((0, 1, 0)) + Vector((0, 0, -.28 * abs(math.sin(a))))); t = (t - nn * t.dot(nn)).normalized()
        plate(o, nn, t, size * rnd.uniform(.94, 1.08), size * rnd.uniform(1.30, 1.55), bones_at(y + .06), lift=.055 + .05 * size / .33, dark=.72 + .38 * max(0, math.cos(a)))
    y += size * .62; i += 1

# ---- head: a long smooth snout, small plates over the crown, amber eyes ---------------
HP = [(-1.46, .30, .28, .98), (-1.70, .27, .24, .92), (-1.92, .20, .175, .83), (-2.12, .135, .12, .735), (-2.28, .088, .080, .67), (-2.38, .050, .048, .635)]; rows = []
for y, w, h, z in HP:
    row = []
    for i in range(16): a = TAU * i / 16; row.append(b.vert((w * math.sin(a), y, z + h * math.cos(a)), HD.lerp(HL, .55 + .4 * smooth(-1.7, -2.3, y) + .3 * noise.noise(Vector((a, y * 3, 0)))), {'head': 1}))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(16): j = (i + 1) % 16; b.face((p[i], p[j], q[j], q[i]), m)
b._cap(rows[-1], None, m, True)
for r, (y, n, sz) in enumerate(((-1.55, 7, .16), (-1.66, 6, .14), (-1.77, 5, .12), (-1.88, 4, .10), (-1.98, 3, .085))):
    w, h, z = lerp(HP[1][1], HP[2][1], smooth(-1.7, -1.92, y)), lerp(HP[1][2], HP[2][2], smooth(-1.7, -1.92, y)), lerp(HP[1][3], HP[2][3], (y + 1.7) / -.22)
    for j in range(n):
        a = (j - (n - 1) / 2) * 1.9 / n; nn = Vector((math.sin(a), -.25, math.cos(a))).normalized(); t = Vector((0, 1, .30)); t = (t - nn * t.dot(nn)).normalized(); plate(Vector((w * math.sin(a), y, z + h * math.cos(a))), nn, t, sz, sz * 1.5, {'head': 1}, .035)
for k in (1, -1):
    b.blob((.215 * k, -1.80, .945), (.040, .055, .034), hexc('#ffb860'), {'head': 1}, glow, 8, 6); b.tube([(.20 * k, -1.72, 1.0), (.235 * k, -1.80, 1.0), (.20 * k, -1.90, .955)], [.020, .030, .016], HD * .7, {'head': 1}, hide, 6)
    e0 = Vector((.27 * k, -1.52, 1.06)); b.tube([e0, e0 + Vector((.12 * k, .06, .06)), e0 + Vector((.20 * k, .16, .05))], [.045, .075, .012], HD, {'head': 1}, hide, 7, flat=.35)
b.tube([(0, -1.62, .80), (0, -1.90, .69), (0, -2.16, .60), (0, -2.30, .585)], [.15, .12, .062, .02], HL * .8, {'jaw': 1}, hide, 10, flat=.6)

# ---- legs -----------------------------------------------------------------------------
BP = {n: (Vector(h), Vector(t)) for n, _, h, t in BONES}


def leg(names, radii, k):
    pts, rr, ws = [], [], []
    for i, n in enumerate(names):
        a, c = BP[n]
        for t in ((0, .35, .7) if i < 2 else (0, .5, 1)): pts.append(a.lerp(c, t)); rr.append(lerp(radii[i], radii[i + 1], t)); ws.append({n: 1 - .45 * (t == 0 and i > 0), names[i - 1] if i else n: .45 * (t == 0 and i > 0)} if i and t == 0 else {n: 1})
    b.tube(pts, rr, [HD.lerp(HL, .2 + .3 * (i % 2)) for i in range(len(pts))], ws, hide, 12)
    root, foot = BP[names[0]], BP[names[2]]
    for r in range(4):  # plates down the outer side
        t = r / 4; o0 = root[0].lerp(root[1], t * 1.05 + .05); d = (root[1] - root[0]).normalized(); R = lerp(radii[0], radii[1], t)
        for j in range(-2, 3): a = j * .55 + (.27 if r % 2 else 0); n = Vector((k * math.cos(a), math.sin(a), .12)).normalized(); t2 = (d - n * d.dot(n)).normalized(); plate(o0 + n * R * .95, n, t2, .19, .27, {names[0]: 1}, .045, .8)
    for j in (-1, 0, 1):
        o = foot[1] + Vector((.075 * j, .06, .02)); f = Vector((.10 * j, -1, 0)).normalized(); b.tube([o, o + f * .13 + UP * .055, o + f * .26 + UP * .02, o + f * .34 - UP * .045], [.042, .038, .024, .004], [T1, CL, CL, CL * 1.2], {names[2]: 1}, horn, 6)


for s, k in (('L', 1), ('R', -1)): leg(['upperarm_' + s, 'forearm_' + s, 'hand_' + s], [.27, .19, .135, .115], k); leg(['thigh_' + s, 'shin_' + s, 'foot_' + s], [.34, .22, .145, .12], k)

# ---- tails: flat, tapering, keeled, with thorns down both edges -------------------------


def tail(i):
    k = i - 2; N = 26; pts = [tail_at(k, t / N) for t in range(N + 1)]; wide = lambda t: (.115 + .115 * math.sin(math.pi * min(1, t * 1.25)) ** .8) * (1 - smooth(.55, 1.0, t) * .97)

    def w(t):
        x = t * JOINTS - .5; j = int(math.floor(x)); f = smooth(.2, .8, x - j); return {f'tail_{TAILS[i]}_{max(1, min(JOINTS, j + 1))}': 1 - f, f'tail_{TAILS[i]}_{max(1, min(JOINTS, j + 2))}': f} if 0 <= j < JOINTS - 1 else {f'tail_{TAILS[i]}_{max(1, min(JOINTS, j + 1))}': 1}

    m = b.mat(horn); rows = []; frames = []
    for q in range(N + 1):
        t = q / N; T = (pts[min(N, q + 1)] - pts[max(0, q - 1)]).normalized(); s = T.cross(UP).normalized(); n = s.cross(T).normalized(); W = max(.004, wide(t)); H = W * .42; frames.append((pts[q], T, s, n, W)); ribs = .82 + .32 * (q % 2)
        rows.append([b.vert(pts[q] + s * u * W + n * v * H, T0.lerp(T1, c) * ribs, w(t)) for u, v, c in ((-1, 0, .75), (-.55, .62, .3), (0, 1.15, .55), (.55, .62, .3), (1, 0, .75), (.5, -.7, 0), (-.5, -.7, 0))])
    for p, q in zip(rows, rows[1:]):
        for a in range(7): c = (a + 1) % 7; b.face((p[a], p[c], q[c], q[a]), m)
    for q in range(3, N - 1):
        o, T, s, n, W = frames[q]; t = q / N; L = (.15 + .25 * math.sin(math.pi * min(1, t * 1.1)) ** .7) * rnd.uniform(.8, 1.2)
        for side in (-1, 1):
            if (q + (side > 0)) % 2: continue
            d = (s * side * .75 + T * .85 + n * rnd.uniform(.05, .35)).normalized(); e = o + s * side * W * .9; b.tube([e - T * .02, e + d * L * .55, e + d * L + n * L * .22 + T * L * .15], [.034 * (1 - .5 * t), .021 * (1 - .4 * t), .002], [T0, T1 * .8, T1 * 1.25], w(t), horn, 4, (False, False))
        if q % 3 == 0: e = o + n * W * .45; b.tube([e, e + (n * .8 + T).normalized() * L * .8], [.026, .002], [T0, T1], w(t), horn, 4, (False, False))


for i in range(5): tail(i)
b.ao(14, .45, .85, floor=0); body = b.build('beast', 42, arm=arm); tris = b.tris

# ---- clips -------------------------------------------------------------------------------
bpy.context.scene.render.fps = FPS; REST = {x.name: x.matrix_local.to_3x3() for x in ad.bones}; MOVE = [n for n, *_ in BONES if n != 'root' and not n.startswith('socket_')]
osc = lambda t, per, ph=0.0: math.sin(TAU * (t / per + ph))


def fan(yaw=0.0, lift=0.0, spread=0.0, wave=0.0, ph=0.0, lag=None):
    """Tail angles. yaw bends every joint sideways, lift raises, spread opens the fan at the root, lag(j) adds the drag of a turn."""
    out = {}
    for i, n in enumerate(TAILS):
        for j in range(JOINTS):
            d = (j + 1) / JOINTS; out[f'tail_{n}_{j + 1}'] = (lift * (1 if j < 3 else .55) + wave * .7 * math.sin(TAU * (ph + i * .19 - j * .13)), 0, yaw * (.6 + .8 * d) + (spread * (i - 2) if j == 0 else 0) + wave * math.sin(TAU * (ph + i * .13 - j * .16)) + (lag(j, i) if lag else 0))
    return out


def mix(a, c, t):
    out = {}
    for k in set(a) | set(c): p, q = a.get(k, (0, 0, 0)), c.get(k, (0, 0, 0)); out[k] = tuple(lerp(u, v, t) for u, v in zip(p, q))
    return out


def track(*keys):
    """Ease between posed keys: (seconds, pose), ..."""
    def f(t):
        for (a, p), (c, q) in zip(keys, keys[1:]):
            if t <= c: return mix(p, q, smooth(a, c, t))
        return keys[-1][1]
    return f


def stand(t=0.0, per=2.0): return dict(fan(wave=5, ph=t / per), loc=(0, 0, -.02 + .018 * osc(t, per)), spine=(1.2 * osc(t, per), 0, 0), chest=(1.5 * osc(t, per, .1), 0, 0), neck=(2 + 2 * osc(t, per, .2), 0, 3 * osc(t, per * 2)), head=(3 * osc(t, per, .3), 0, 4 * osc(t, per * 2, .1)))


def legs(bend, spread=0.0):
    """Sink the body: every leg folds by `bend` degrees and the feet stay about where they were."""
    out = {}
    for s, k in (('L', 1), ('R', -1)): out.update({'upperarm_' + s: (bend * .7, -spread * k, 0), 'forearm_' + s: (-bend * 1.3, 0, 0), 'hand_' + s: (bend * .6, 0, 0), 'thigh_' + s: (-bend * .8, -spread * k, 0), 'shin_' + s: (bend * 1.5, 0, 0), 'foot_' + s: (-bend * .7, 0, 0)})
    return out


def walk(t):
    per = 1.0; out = dict(stand(t, 1.0), loc=(0, 0, -.03 + .025 * abs(osc(t, per))), hips=(0, 3 * osc(t, per), 5 * osc(t, per)), spine=(0, 0, -5 * osc(t, per)), chest=(0, -3 * osc(t, per), -4 * osc(t, per)), neck=(4, 0, 5 * osc(t, per, .1)), head=(4 + 3 * osc(t, per / 2), 0, 4 * osc(t, per, .2)))
    for n, sh, ft, ph in (('upperarm_L', 'forearm_L', 'hand_L', 0), ('upperarm_R', 'forearm_R', 'hand_R', .5), ('thigh_L', 'shin_L', 'foot_L', .62), ('thigh_R', 'shin_R', 'foot_R', .12)):
        s, c = osc(t, per, ph), max(0, osc(t, per, ph + .25)); fore = n.startswith('u'); out[n] = (-26 * s, 0, 0); out[sh] = ((-34 if fore else 38) * c, 0, 0); out[ft] = ((26 if fore else -20) * c + 14 * s, 0, 0)
    out.update(fan(wave=7, ph=t / per, yaw=2 * osc(t, per))); return out


SPIN0, SPIN1, HIT = .36, .92, .60


def turned(t):
    """Degrees the body has spun at time t: half way round, tails to the front, on the beat of contact."""
    u = max(0, min(1, (t - SPIN0) / (SPIN1 - SPIN0))); return 360 * (u ** 1.35 * (1 - u) + (1 - (1 - u) ** 2.1) * u)


def sweep(t):
    """[ref 134.5 to 135.3 s] Curls up like a C, tails wound to one side, then whips once round."""
    coil = dict(fan(yaw=-15, lift=2, spread=-15), **legs(26), loc=(0, .05, -.22), hips=(0, -4, -16), spine=(3, 0, 20), chest=(4, 0, 26), neck=(4, 0, 26), head=(0, 0, 22)); whip = dict(**legs(20, 10), loc=(0, .05, -.18), hips=(0, 7, 0), spine=(0, 0, -7), chest=(0, 0, -9), neck=(4, 0, -9), head=(4, 0, -8))
    lag = lambda j, i: max(-24, .30 * (turned(t - .035 * j - .03) - turned(t))) * (.4 + .16 * j); whip.update(fan(lift=1.5, spread=-13, lag=lag)); p = mix(stand(0), coil, smooth(0, .34, t)); p = mix(p, whip, smooth(.36, .50, t)); p = mix(p, stand(1.4), smooth(.98, 1.45, t))
    h = p.get('hips', (0, 0, 0)); p['hips'] = (h[0], h[1], h[2] + turned(t)); return p


rear = dict(fan(lift=5, spread=7), loc=(0, .30, .10), hips=(-24, 0, 0), spine=(-16, 0, 0), chest=(-16, 0, 0), neck=(12, 0, 0), head=(16, 0, 0), jaw=(16, 0, 0), thigh_L=(14, 0, 0), thigh_R=(14, 0, 0), shin_L=(18, 0, 0), shin_R=(18, 0, 0), foot_L=(-8, 0, 0), foot_R=(-8, 0, 0), upperarm_L=(-58, -10, 0), upperarm_R=(-58, 10, 0), forearm_L=(-24, 0, 0), forearm_R=(-24, 0, 0), hand_L=(-30, 0, 0), hand_R=(-30, 0, 0))
down = dict(fan(lift=-3, spread=4), **legs(30, 8), loc=(0, -.28, -.26)); down.update(hips=(9, 0, 0), spine=(4, 0, 0), chest=(6, 0, 0), neck=(-10, 0, 0), head=(-8, 0, 0), jaw=(10, 0, 0), upperarm_L=(-34, -8, 0), upperarm_R=(-34, 8, 0), forearm_L=(-4, 0, 0), forearm_R=(-4, 0, 0))
slam = track((0, stand(0)), (.42, rear), (.56, mix(rear, stand(), -.10)), (.72, down), (.98, down), (1.45, stand(1.45)))
ball = dict(loc=(0, 0, 0), hips=(0, 0, 0), spine=(56, 0, 0), chest=(62, 0, 0), neck=(54, 0, 0), head=(44, 0, 0))
for s, k in (('L', 1), ('R', -1)): ball.update({'upperarm_' + s: (-62, -8 * k, 0), 'forearm_' + s: (-60, 0, 0), 'hand_' + s: (-30, 0, 0), 'thigh_' + s: (-86, -4 * k, 0), 'shin_' + s: (96, 0, 0), 'foot_' + s: (40, 0, 0)})
for i, n in enumerate(TAILS):
    for j in range(JOINTS): ball[f'tail_{n}_{j + 1}'] = (-38 if j else -52, 0, -23 * (i - 2) if j == 0 else 0)
roar = track((0, stand(0)), (.35, dict(down, neck=(16, 0, 0), head=(14, 0, 0))), (.75, dict(rear, **legs(6, 4), loc=(0, .08, .02), hips=(-7, 0, 0), spine=(-6, 0, 0), chest=(-8, 0, 0), neck=(-22, 0, 0), head=(-20, 0, 0), jaw=(26, 0, 0), **fan(lift=9, spread=9))), (1.35, dict(rear, **legs(6, 4), loc=(0, .08, .02), hips=(-7, 0, 0), spine=(-6, 0, 0), chest=(-8, 0, 0), neck=(-24, 0, 6), head=(-20, 0, -6), jaw=(30, 0, 0), **fan(lift=8, spread=11, wave=4, ph=.3))), (1.9, stand(1.9)))
flinch = dict(fan(lift=5, spread=-3), loc=(0, .14, -.06), hips=(4, 6, 6), spine=(-6, 0, 8), chest=(-8, 0, 10), neck=(-14, 0, 10), head=(-12, 0, 8), jaw=(16, 0, 0))
prone = dict(fan(lift=-9, spread=8), **legs(58, 26), loc=(0, .05, -.62)); prone.update(hips=(0, 10, 0), spine=(3, 0, 4), chest=(4, -6, 6), neck=(14, 0, 12), head=(8, 10, 10), jaw=(14, 0, 0))
side = dict(fan(lift=-7, yaw=3, spread=3), **legs(44, 6), loc=(-.35, .1, -.58)); side.update(hips=(0, 84, 0), spine=(8, 0, 10), chest=(8, 0, 12), neck=(10, 0, 10), head=(10, 0, 10), jaw=(18, 0, 0))
def cling(t, per=1.0):
    """[ours] Over the brink: held by the foreclaws alone, the hind legs scraping at the rock below, the tails lashing for balance."""
    s = osc(t, per); out = dict(fan(lift=-4 + 5 * osc(t, per, .2), spread=9, wave=11, ph=t / per), loc=(.03 * s, -.10, -.62), hips=(-46, 4 * s, 3 * s), spine=(8, 0, -4 * s), chest=(12, 0, -4 * s), neck=(10, 0, 6 * s), head=(12, 0, 8 * s), jaw=(12 + 8 * s, 0, 0), upperarm_L=(-52, -16, 0), upperarm_R=(-52, 16, 0), forearm_L=(12 + 5 * s, 0, 0), forearm_R=(12 - 5 * s, 0, 0), hand_L=(-24, 0, 0), hand_R=(-24, 0, 0))
    for n, k in (('L', 1), ('R', -1)): q = osc(t, per / 2, .25 * k); out.update({'thigh_' + n: (26 + 26 * q, -8 * k, 0), 'shin_' + n: (34 - 24 * q, 0, 0), 'foot_' + n: (-14, 0, 0)})
    return out


CLIPS = {  # seconds, pose at t, moment of contact, how much of the ball is held round its own centre
    'q_idle': (2.0, stand, None), 'q_walk': (1.0, walk, None), 'q_sweep': (1.45, sweep, HIT), 'q_slam': (1.45, slam, .70), 'q_curl': (.60, track((0, stand(0)), (.14, dict(down, loc=(0, .05, -.1))), (.50, ball), (.60, ball)), None), 'q_ball': (.40, lambda t: dict(ball, hips=(360 * t / .40, 0, 0)), None),
    'q_brink': (1.0, cling, None), 'q_heave': (.9, track((0, cling(0)), (.18, dict(cling(0), loc=(0, -.14, -.74))), (.52, dict(rear, loc=(0, .10, .02), jaw=(24, 0, 0))), (.70, down), (.9, stand(.9))), None),
    'q_spring': (.62, track((0, stand(0)), (.13, dict(down, loc=(0, -.10, -.34))), (.30, dict(rear, loc=(0, .16, .16), hips=(-16, 0, 0), spine=(8, 0, 0), chest=(10, 0, 0), neck=(6, 0, 0), jaw=(20, 0, 0), upperarm_L=(-44, -14, 0), upperarm_R=(-44, 14, 0), thigh_L=(38, 0, 0), thigh_R=(38, 0, 0), shin_L=(10, 0, 0), shin_R=(10, 0, 0))), (.50, dict(down, loc=(0, .12, -.30))), (.62, stand(.62))), None),  # [ours] off all fours and backwards, to have room for the charge
    'q_open': (.55, track((0, ball), (.30, dict(down)), (.55, stand(0))), None), 'q_roar': (1.9, roar, .75), 'q_hit': (.42, track((0, stand(0)), (.08, flinch), (.42, stand(.42))), None), 'q_down': (.60, track((0, flinch), (.35, prone), (.60, mix(prone, stand(), .04))), None), 'q_death': (1.1, track((0, flinch), (.30, dict(rear, hips=(-10, 24, 0))), (.72, side), (.86, dict(side, loc=(-.35, .1, -.54))), (1.1, side)), None),
}
SOFT = {'q_curl': lambda t: smooth(.10, .50, t), 'q_ball': lambda t: 1, 'q_open': lambda t: 1 - smooth(0, .34, t)}; CORE = ['hips', 'spine', 'chest', 'neck', 'head']


def pose(p):
    for n in MOVE:
        pb = arm.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; R = REST[n]; q = (R.inverted() @ Euler([math.radians(a) for a in p.get(n, (0, 0, 0))], 'XYZ').to_matrix() @ R).to_quaternion()
        if n in prev and prev[n].dot(q) < 0: q.negate()
        prev[n] = q.copy(); pb.rotation_quaternion = q
    arm.pose.bones['hips'].location = REST['hips'].inverted() @ Vector(p.get('loc', (0, 0, 0)))


act = arm.animation_data_create(); meta, prev = {}, {}
for name, (secs, fn, hit) in CLIPS.items():
    A = bpy.data.actions.new(name); act.action = A; prev.clear(); n = round(secs * FPS)
    for f in range(n + 1):
        t = f / FPS; p = fn(t); pose(p); hold = SOFT[name](t) if name in SOFT else 0
        if hold:  # a rolled-up body turns about its own middle, not about its hips
            bpy.context.view_layer.update(); c = sum((arm.pose.bones[x].tail + arm.pose.bones[x].head for x in CORE), Vector()) / (2 * len(CORE)); want = Vector((0, 0, .98)); pose(dict(p, loc=tuple(Vector(p.get('loc', (0, 0, 0))) + (want - c) * hold)))
        for x in MOVE: arm.pose.bones[x].keyframe_insert('rotation_quaternion', frame=f)
        arm.pose.bones['hips'].keyframe_insert('location', frame=f)
    slot = getattr(act, 'action_slot', None); act.action = None; tr = act.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, A)
    if slot is not None and hasattr(st, 'action_slot') and st.action_slot is None: st.action_slot = A.slots[0]
    meta[name] = {'duration': n / FPS, 'hit': hit}
for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
if __name__ == '__main__' and 'draft' not in sys.argv: export('beast', dict(kind='character', tris=tris, clips=meta, sockets=['socket_core', 'socket_mouth', 'socket_tail'], length=round(max(v.y for v in b.v) - min(v.y for v in b.v), 2)), anims=True)
