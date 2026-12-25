"""Shared humanoid skeleton and pose library. Character faces -Y in Blender (+Z in glTF); its left is +X."""
import bpy, math
from mathutils import Vector, Matrix, Euler

FPS = 30


def bone_table():
    B = [  # name, parent, head, tail
        ('root', None, (0, 0, 0), (0, 0, .2)), ('hips', 'root', (0, 0, .98), (0, 0, 1.10)),
        ('spine', 'hips', (0, 0, 1.10), (0, 0, 1.28)), ('chest', 'spine', (0, 0, 1.28), (0, 0, 1.50)),
        ('neck', 'chest', (0, 0, 1.50), (0, 0, 1.60)), ('head', 'neck', (0, 0, 1.60), (0, 0, 1.86)),
    ]
    for s, k in (('L', 1), ('R', -1)):
        B += [
            ('shoulder_' + s, 'chest', (.03 * k, 0, 1.47), (.17 * k, 0, 1.47)),
            ('upperarm_' + s, 'shoulder_' + s, (.19 * k, 0, 1.46), (.27 * k, 0, 1.19)),
            ('forearm_' + s, 'upperarm_' + s, (.27 * k, 0, 1.19), (.33 * k, -.02, .94)),
            ('hand_' + s, 'forearm_' + s, (.33 * k, -.02, .94), (.35 * k, -.03, .84)),
            ('sleeve_' + s, 'forearm_' + s, (.32 * k, .03, .99), (.33 * k, .06, .70)),
            ('thigh_' + s, 'hips', (.10 * k, 0, .96), (.11 * k, -.01, .52)),
            ('shin_' + s, 'thigh_' + s, (.11 * k, -.01, .52), (.11 * k, .02, .09)),
            ('foot_' + s, 'shin_' + s, (.11 * k, .02, .09), (.11 * k, -.13, .03)),
        ]
    for n, x in (('a', .17), ('b', 0), ('c', -.17)):
        p = 'chest'
        zs = [1.46, 1.18, .88, .58, .28]
        for i in range(4):
            nm = f'cape_{n}_{i + 1}'
            B.append((nm, p, (x, .13 + i * .03, zs[i]), (x, .13 + (i + 1) * .03, zs[i + 1])))
            p = nm
    for n, dx, dy in (('f', 0, -1), ('k', 0, 1), ('l', 1, 0), ('r', -1, 0)):
        p = 'hips'
        zs = [1.02, .74, .45, .15]; rs = [.13, .20, .26, .32]
        for i in range(3):
            nm = f'skirt_{n}_{i + 1}'
            B.append((nm, p, (dx * rs[i], dy * rs[i], zs[i]), (dx * rs[i + 1], dy * rs[i + 1], zs[i + 1])))
            p = nm
    p = 'head'
    for i, (a, b) in enumerate((((0, .10, 1.76), (0, .15, 1.52)), ((0, .15, 1.52), (0, .17, 1.27)), ((0, .17, 1.27), (0, .18, 1.02)))):
        nm = f'hair_{i + 1}'; B.append((nm, p, a, b)); p = nm
    # Sockets: exported as plain nodes for weapons, spells and aura emitters.
    B += [
        ('socket_weapon_R', 'hand_R', (-.345, -.035, .87), (-.345, -.155, .87)),
        ('socket_weapon_L', 'hand_L', (.345, -.035, .87), (.345, -.155, .87)),
        ('socket_talisman_L', 'hand_L', (.35, -.06, .82), (.35, -.06, .92)),
        ('socket_aura_core', 'chest', (0, -.13, 1.36), (0, -.13, 1.46)),
        ('socket_aura_crown', 'head', (0, .02, 2.02), (0, .02, 2.12)),
        ('socket_back', 'chest', (0, .19, 1.40), (0, .19, 1.50)),
        ('socket_cape_L', 'chest', (.17, .12, 1.47), (.17, .12, 1.52)),
        ('socket_cape_R', 'chest', (-.17, .12, 1.47), (-.17, .12, 1.52)),
    ]
    return B


def make_rig(name='rig'):
    ad = bpy.data.armatures.new(name)
    ob = bpy.data.objects.new(name, ad)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for n, p, h, t in bone_table():
        b = ad.edit_bones.new(n); b.head = h; b.tail = t; b.roll = 0
        if p:
            b.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in ad.bones:
        if b.name.startswith('socket_') or b.name == 'root':
            b.use_deform = b.name == 'root'
    return ob


def M(*dicts, **over):
    r = {}
    for d in dicts + (over,):
        r.update(d)
    return r


def mirror(p):
    out = {}
    for k, v in p.items():
        n = k[:-2] + ('_R' if k.endswith('_L') else '_L') if k[-2:] in ('_L', '_R') else k
        out[n] = (-v[0], v[1], v[2]) if k == 'loc' else (v[0], -v[1], -v[2])
    return out


def level(ua, fa, extra=0):
    """Hand pitch that keeps the weapon level for the given arm pitch."""
    return (-(ua + fa) + extra, 0, 0)


STANCE = dict(loc=(0, 0, -.06), hips=(4, 0, -18), spine=(4, 0, 6), chest=(4, 0, 6), neck=(-4, 0, 3), head=(-4, 0, 4),
              thigh_L=(-26, -6, 0), shin_L=(30, 0, 0), foot_L=(-4, 0, 0), thigh_R=(16, 8, 0), shin_R=(20, 0, 0), foot_R=(-32, 0, 0),
              upperarm_R=(14, 20, 0), forearm_R=(-28, 0, 0), hand_R=(38, 0, 0),
              upperarm_L=(-22, -14, 0), forearm_L=(-62, 0, 0), hand_L=(-10, 0, 0))
LUNGE = dict(loc=(0, -.16, -.17), thigh_L=(-58, -5, 0), shin_L=(56, 0, 0), foot_L=(2, 0, 0), thigh_R=(38, 8, 0), shin_R=(16, 0, 0), foot_R=(-40, 0, 0))
GUARD = M(STANCE, upperarm_R=(8, 12, 0), forearm_R=(-62, 0, 0), hand_R=(44, 0, 0), upperarm_L=(-34, -4, 0), forearm_L=(-48, 0, 20), hand_L=(0, 0, 0))


def runpose(phase):
    s = math.sin(phase); c = math.cos(phase)
    leg = lambda s_, c_: ((-46 * s_ - 8, 0, 0), (34 + 44 * max(0, c_) + 8 * (1 - s_), 0, 0), (-6 + 18 * -s_, 0, 0))
    l, r = leg(s, c), leg(-s, -c)
    return dict(loc=(0, 0, -.06 + .035 * abs(c)), hips=(12, 0, 8 * s), spine=(10, 0, -6 * s), chest=(10, 0, -8 * s), neck=(-10, 0, 3 * s), head=(-14, 0, 3 * s),
                thigh_L=l[0], shin_L=l[1], foot_L=l[2], thigh_R=r[0], shin_R=r[1], foot_R=r[2],
                upperarm_R=(52, 22, 0), forearm_R=(-16 - 6 * s, 0, 0), hand_R=(24, 0, 0), upperarm_L=(34 + 18 * s, -20, 0), forearm_L=(-34, 0, 0))


def clips():
    C = {}
    br = lambda k: M(STANCE, loc=(0, 0, -.06 - .012 * k), chest=(4 + 2.5 * k, 0, 6), upperarm_L=(-22 - 2 * k, -14 - 2 * k, 0), upperarm_R=(14 + 2 * k, 20 + 2 * k, 0))
    C['idle'] = ([(0, br(0)), (30, br(1)), (60, br(0))], None)
    C['run'] = ([(int(i * 2), runpose(math.tau * i / 9)) for i in range(10)], None)
    C['walk'] = ([(0, STANCE), (9, M(STANCE, loc=(0, 0, -.03), thigh_L=(2, 0, 0), shin_L=(22, 0, 0), thigh_R=(-8, 0, 0), shin_R=(30, 0, 0))),
                  (18, M(STANCE, hips=(4, 0, 12), thigh_L=(20, 0, 0), shin_L=(22, 0, 0), foot_L=(-20, 0, 0), thigh_R=(-28, 0, 0), shin_R=(22, 0, 0), foot_R=(0, 0, 0))),
                  (27, M(STANCE, loc=(0, 0, -.03), thigh_L=(-10, 0, 0), shin_L=(34, 0, 0), thigh_R=(0, 0, 0), shin_R=(18, 0, 0))), (36, STANCE)], None)
    dash = dict(loc=(0, -.05, -.24), hips=(34, 0, 0), spine=(16, 0, 0), chest=(12, 0, 0), neck=(-26, 0, 0), head=(-24, 0, 0),
                thigh_L=(-74, 0, 0), shin_L=(66, 0, 0), foot_L=(10, 0, 0), thigh_R=(34, 0, 0), shin_R=(34, 0, 0), foot_R=(30, 0, 0),
                upperarm_R=(74, 26, 0), forearm_R=(-10, 0, 0), hand_R=(40, 0, 0), upperarm_L=(66, -28, 0), forearm_L=(-12, 0, 0))
    C['dash'] = ([(0, STANCE), (2, dash), (7, M(dash, loc=(0, 0, -.2))), (11, STANCE)], None)
    # Light chain: right-to-left cut, rising backhand, overhead, piercing thrust.
    w1 = M(STANCE, spine=(2, 0, -22), chest=(4, 0, -34), upperarm_R=(24, 74, 0), forearm_R=(-52, 0, 0), hand_R=(20, 0, 0), upperarm_L=(-50, -10, 0))
    s1 = M(STANCE, LUNGE, spine=(8, 0, 16), chest=(8, 0, 26), head=(-6, 0, -20), upperarm_R=(-78, 24, 0), forearm_R=(-6, 0, 0), hand_R=(66, 0, 0), upperarm_L=(30, -34, 0), forearm_L=(-30, 0, 0))
    f1 = M(s1, spine=(8, 0, 24), chest=(8, 0, 40), upperarm_R=(-66, -34, 0), forearm_R=(-26, 0, 0), hand_R=(60, 0, 0))
    C['atk1'] = ([(0, STANCE), (2, w1), (5, s1), (7, f1), (14, STANCE)], 4)
    w2 = M(f1, loc=(0, -.10, -.12), chest=(10, 0, 46), upperarm_R=(-50, -44, 0), forearm_R=(-58, 0, 0), hand_R=(40, 0, 0))
    s2 = M(STANCE, LUNGE, spine=(-2, 0, -12), chest=(-8, 0, -26), head=(0, 0, 18), upperarm_R=(-92, 62, 0), forearm_R=(-6, 0, 0), hand_R=(62, 0, 0), upperarm_L=(20, -46, 0))
    f2 = M(s2, chest=(-10, 0, -44), upperarm_R=(-112, 96, 0))
    C['atk2'] = ([(0, f1), (2, w2), (5, s2), (7, f2), (15, STANCE)], 4)
    w3 = M(STANCE, loc=(0, 0, .10), spine=(-12, 0, 0), chest=(-16, 0, -6), head=(8, 0, 0), upperarm_R=(-172, 12, 0), forearm_R=(-48, 0, 0), hand_R=(6, 0, 0), upperarm_L=(-150, -14, 0), forearm_L=(-40, 0, 0), thigh_L=(-52, 0, 0), shin_L=(70, 0, 0))
    s3 = M(STANCE, LUNGE, loc=(0, -.18, -.26), spine=(22, 0, 4), chest=(22, 0, 8), head=(-22, 0, 0), upperarm_R=(-64, 6, 0), forearm_R=(-4, 0, 0), hand_R=(58, 0, 0), upperarm_L=(-40, -8, 0), forearm_L=(-30, 0, 0))
    C['atk3'] = ([(0, f2), (4, w3), (8, s3), (11, M(s3, loc=(0, -.18, -.29))), (20, STANCE)], 7)
    w4 = M(STANCE, spine=(2, 0, -26), chest=(2, 0, -34), upperarm_R=(52, 26, 0), forearm_R=(-92, 0, 0), hand_R=level(52, -92), upperarm_L=(-84, -6, 0), forearm_L=(-6, 0, 0))
    s4 = M(STANCE, LUNGE, loc=(0, -.26, -.24), spine=(12, 0, 22), chest=(10, 0, 30), head=(-14, 0, -30), upperarm_R=(-84, 10, 0), forearm_R=(-2, 0, 0), hand_R=level(-84, -2, 6), upperarm_L=(48, -40, 0), forearm_L=(-10, 0, 0))
    C['atk4'] = ([(0, STANCE), (4, w4), (7, s4), (13, s4), (22, STANCE)], 6)
    # [ref great-blade, 124.6 to 126.8 s] The great blade rides on the shoulder, drags behind on the run, and swings with the whole body: sweep, full turn, slam.
    turn = lambda p, d: M(p, hips=(p['hips'][0], p['hips'][1], p['hips'][2] + d))
    hi = lambda k: M(STANCE, loc=(0, 0, -.08 - .012 * k), spine=(2, 0, 4), chest=(2 + 2 * k, 0, 2), upperarm_R=(-30, 14, 0), forearm_R=(-104, 0, 0), hand_R=(-20 - 2 * k, 0, 0), upperarm_L=(-38, -10, 0), forearm_L=(-74, 0, 26), hand_L=(0, 0, 0))
    C['h_idle'] = ([(0, hi(0)), (32, hi(1)), (64, hi(0))], None)
    drag = lambda i: M(runpose(math.tau * i / 9), upperarm_R=(58, 20, 0), forearm_R=(-10, 0, 0), hand_R=(66, 0, 0), chest=(14, 0, -8 * math.sin(math.tau * i / 9) - 10), upperarm_L=(-20 + 16 * math.sin(math.tau * i / 9), -14, 0), forearm_L=(-58, 0, 0))
    C['h_run'] = ([(int(i * 2), drag(i)) for i in range(10)], None)
    hw = M(STANCE, loc=(0, .06, -.16), hips=(6, 0, -44), spine=(6, 0, -22), chest=(6, 0, -34), head=(-8, 0, 60), upperarm_R=(26, 80, 0), forearm_R=(-24, 0, 0), hand_R=(64, 0, 0), upperarm_L=(-66, 34, 0), forearm_L=(-40, 0, 0))
    hs = M(STANCE, LUNGE, hips=(6, 0, 0), spine=(8, 0, 20), chest=(8, 0, 30), head=(-8, 0, -30), upperarm_R=(-74, 14, 0), forearm_R=(-6, 0, 0), hand_R=(66, 0, 0), upperarm_L=(-70, 6, 0), forearm_L=(-30, 0, 0))
    hf = M(hs, hips=(6, 0, 16), chest=(8, 0, 46), upperarm_R=(-66, -34, 0), forearm_R=(-20, 0, 0))
    C['h_atk1'] = ([(0, hi(0)), (7, hw), (11, hs), (14, hf), (26, hi(0))], 10)
    sp = M(STANCE, loc=(0, -.05, -.20), hips=(4, 0, 20), spine=(4, 0, 8), chest=(6, 0, 12), head=(-6, 0, 10), thigh_L=(-44, -16, 0), shin_L=(58, 0, 0), thigh_R=(6, 22, 0), shin_R=(34, 0, 0), foot_R=(-30, 0, 0), upperarm_R=(-26, 74, 0), forearm_R=(-6, 0, 0), hand_R=(74, 0, 0), upperarm_L=(-60, -50, 0), forearm_L=(-30, 0, 0))
    C['h_atk2'] = ([(0, hf), (4, turn(sp, 50)), (7, turn(sp, 160)), (10, turn(sp, 270)), (13, turn(sp, 360)), (16, turn(M(hs, loc=(0, -.05, -.16)), 384)), (28, turn(hi(0), 360))], 9)
    hu = M(STANCE, loc=(0, 0, .34), spine=(-14, 0, 0), chest=(-18, 0, -4), head=(12, 0, 0), upperarm_R=(-168, 14, 0), forearm_R=(-40, 0, 0), hand_R=(-6, 0, 0), upperarm_L=(-164, -14, 0), forearm_L=(-40, 0, 0), thigh_L=(-60, 0, 0), shin_L=(86, 0, 0), thigh_R=(-6, 0, 0), shin_R=(70, 0, 0), foot_R=(20, 0, 0))
    hd = M(STANCE, LUNGE, loc=(0, -.20, -.32), hips=(8, 0, -6), spine=(22, 0, 2), chest=(20, 0, 6), head=(-26, 0, 0), upperarm_R=(-58, 8, 0), forearm_R=(-6, 0, 0), hand_R=(32, 0, 0), upperarm_L=(-58, -4, 0), forearm_L=(-14, 0, 0))
    C['h_atk3'] = ([(0, hi(0)), (5, M(STANCE, loc=(0, 0, -.30), chest=(18, 0, -10), thigh_L=(-58, 0, 0), shin_L=(82, 0, 0), thigh_R=(-24, 0, 0), shin_R=(84, 0, 0), upperarm_R=(-40, 20, 0), forearm_R=(-100, 0, 0))), (11, hu), (14, hu), (17, hd), (25, M(hd, loc=(0, -.20, -.35))), (40, hi(0))], 17)
    # [ref 169 s] Down on one knee beside a storage ring, left hand over it, then up again.
    kn = M(STANCE, loc=(0, -.10, -.46), hips=(8, 0, 10), spine=(26, 0, 4), chest=(24, 0, 10), head=(6, 0, -4), thigh_L=(-92, -8, 0), shin_L=(96, 0, 0), foot_L=(-6, 0, 0), thigh_R=(10, 8, 0), shin_R=(92, 0, 0), foot_R=(30, 0, 0), upperarm_L=(-58, -6, 0), forearm_L=(-18, 0, 0), hand_L=(20, 0, 0), upperarm_R=(22, 26, 0), forearm_R=(-34, 0, 0), hand_R=(48, 0, 0))
    C['take'] = ([(0, STANCE), (8, kn), (13, M(kn, chest=(28, 0, 14), upperarm_L=(-66, -2, 0))), (18, kn), (28, STANCE)], 12)
    # Spear: two thrusts, a wide sweep, then a leap behind the point.
    C['p_idle'] = ([(0, M(GUARD, hand_R=(52, 0, 0))), (28, M(GUARD, loc=(0, 0, -.072), chest=(8, 0, 6), hand_R=(50, 0, 0))), (56, M(GUARD, hand_R=(52, 0, 0)))], None)
    trail = lambda i: M(runpose(math.tau * i / 9), upperarm_R=(44, 18, 0), forearm_R=(-14, 0, 0), hand_R=(98, 0, 0))
    C['p_run'] = ([(int(i * 2), trail(i)) for i in range(10)], None)
    pw = M(GUARD, loc=(0, .10, -.12), spine=(2, 0, -22), chest=(2, 0, -32), head=(-6, 0, 30), upperarm_R=(56, 16, 0), forearm_R=(-96, 0, 0), hand_R=level(56, -96, -6), upperarm_L=(-76, 8, 0), forearm_L=(-16, 0, 0))
    ps = M(GUARD, LUNGE, spine=(8, 0, 20), chest=(6, 0, 28), head=(-12, 0, -28), upperarm_R=(-82, 8, 0), forearm_R=(-4, 0, 0), hand_R=level(-82, -4, -14), upperarm_L=(20, -40, 0), forearm_L=(-30, 0, 0))
    ph = M(ps, loc=(0, -.12, -.06), chest=(-2, 0, 34), upperarm_R=(-96, 14, 0), hand_R=level(-96, -4, -6), thigh_L=(-44, -5, 0), shin_L=(40, 0, 0))
    C['p_atk1'] = ([(0, GUARD), (3, pw), (6, ps), (9, ps), (17, GUARD)], 5)
    C['p_atk2'] = ([(0, ps), (3, M(pw, chest=(-2, 0, -22), upperarm_R=(40, 24, 0), forearm_R=(-98, 0, 0), hand_R=level(40, -98, -4))), (6, ph), (9, ph), (17, GUARD)], 5)
    qw = M(GUARD, loc=(0, .04, -.14), hips=(4, 0, -34), spine=(6, 0, -24), chest=(6, 0, -34), head=(-6, 0, 50), upperarm_R=(24, 82, 0), forearm_R=(-26, 0, 0), hand_R=(60, 0, 0), upperarm_L=(-60, 20, 0))
    qs = M(GUARD, LUNGE, spine=(8, 0, 24), chest=(8, 0, 40), head=(-6, 0, -40), upperarm_R=(-72, -4, 0), forearm_R=(-8, 0, 0), hand_R=(62, 0, 0), upperarm_L=(30, -50, 0))
    C['p_atk3'] = ([(0, ph), (5, qw), (9, qs), (12, M(qs, chest=(8, 0, 54), upperarm_R=(-64, -34, 0))), (22, GUARD)], 8)
    C['p_atk4'] = ([(0, GUARD), (5, M(pw, loc=(0, .16, -.34), thigh_L=(-70, 0, 0), shin_L=(92, 0, 0), thigh_R=(-20, 0, 0), shin_R=(84, 0, 0))), (9, M(ps, loc=(0, -.30, .16), thigh_R=(56, 6, 0), shin_R=(30, 0, 0))), (11, M(ps, loc=(0, -.34, -.18))), (17, M(ps, loc=(0, -.34, -.22))), (28, GUARD)], 9)
    p = M(STANCE, loc=(0, .05, -.10), spine=(0, 0, 10), chest=(-2, 0, 14), upperarm_R=(-66, -20, 0), forearm_R=(-72, 0, 20), hand_R=(30, 0, -60), upperarm_L=(-58, 14, 0), forearm_L=(-84, 0, 0))
    C['parry'] = ([(0, STANCE), (2, p), (8, p), (14, STANCE)], 2)
    cst = M(STANCE, loc=(0, -.05, -.08), hips=(4, 0, 14), spine=(4, 0, 14), chest=(4, 0, 20), head=(-6, 0, -26), upperarm_L=(-88, -4, 0), forearm_L=(-6, 0, 0), hand_L=(-54, 0, 0), upperarm_R=(40, 26, 0), forearm_R=(-24, 0, 0))
    C['cast'] = ([(0, STANCE), (3, M(STANCE, chest=(0, 0, -16), upperarm_L=(-40, 10, 0), forearm_L=(-110, 0, 0))), (6, cst), (11, cst), (17, STANCE)], 6)
    ch = M(STANCE, loc=(0, 0, .16), spine=(-8, 0, 0), chest=(-12, 0, 0), head=(-6, 0, 0), upperarm_L=(-126, -44, 0), forearm_L=(-22, 0, 0), upperarm_R=(-126, 44, 0), forearm_R=(-22, 0, 0), hand_R=(10, 0, 0), thigh_L=(-22, 0, 0), shin_L=(42, 0, 0), foot_L=(30, 0, 0), thigh_R=(4, 0, 0), shin_R=(24, 0, 0), foot_R=(36, 0, 0))
    C['chain_cast'] = ([(0, STANCE), (4, M(STANCE, loc=(0, 0, -.2), chest=(22, 0, 0), upperarm_L=(-30, 16, 0), forearm_L=(-90, 0, 0), upperarm_R=(-30, -16, 0), forearm_R=(-90, 0, 0))), (8, ch), (18, ch), (26, STANCE)], 8)
    h = M(STANCE, loc=(0, .10, -.10), spine=(-10, 0, 14), chest=(-18, 0, 18), head=(14, 0, 10), upperarm_R=(24, 50, 0), upperarm_L=(20, -50, 0), forearm_L=(-30, 0, 0))
    C['hit'] = ([(0, STANCE), (2, h), (10, STANCE)], None)
    d1 = M(h, loc=(0, .16, -.34), thigh_L=(-60, 0, 0), shin_L=(110, 0, 0), thigh_R=(-30, 0, 0), shin_R=(110, 0, 0), foot_L=(40, 0, 0), foot_R=(40, 0, 0))
    d2 = dict(loc=(0, .1, -.84), hips=(-82, 0, 14), spine=(-6, 0, 6), chest=(-4, 0, 0), head=(6, 0, 30), thigh_L=(-14, -12, 0), shin_L=(30, 0, 0), thigh_R=(-34, 16, 0), shin_R=(62, 0, 0), foot_L=(30, 0, 0), foot_R=(30, 0, 0), upperarm_R=(-10, 78, 0), forearm_R=(-20, 0, 0), upperarm_L=(-20, -64, 0), forearm_L=(-40, 0, 0))
    C['death'] = ([(0, h), (8, d1), (18, d2), (26, d2)], None)
    # Three more ways for a soldier to die. Thrown back: off his feet at once, down flat, and his legs after him.
    off = M(h, loc=(0, .10, .12), hips=(-32, 0, 6), spine=(-10, 0, 0), chest=(-14, 0, 6), neck=(8, 0, 0), head=(26, 0, 0), upperarm_R=(-64, 34, 0), forearm_R=(-22, 0, 0), hand_R=(20, 0, 0), upperarm_L=(-70, -34, 0), forearm_L=(-24, 0, 0),
            thigh_L=(-60, -6, 0), shin_L=(26, 0, 0), foot_L=(20, 0, 0), thigh_R=(-42, 9, 0), shin_R=(34, 0, 0), foot_R=(24, 0, 0))
    flat = M(off, loc=(0, .16, -.84), hips=(-92, 0, 10), spine=(3, 0, 0), chest=(4, 0, 0), head=(-8, 0, 8), upperarm_R=(-128, 58, 0), forearm_R=(-30, 0, 0), upperarm_L=(-116, -66, 0), forearm_L=(-26, 0, 0), thigh_L=(-52, -9, 0), shin_L=(34, 0, 0), thigh_R=(-34, 12, 0), shin_R=(40, 0, 0))
    still = M(flat, loc=(0, .16, -.85), hips=(-87, 0, 12), head=(4, 0, 26), upperarm_R=(-70, 78, 0), upperarm_L=(-52, -84, 0), thigh_L=(-10, -12, 0), shin_L=(20, 0, 0), thigh_R=(-26, 16, 0), shin_R=(52, 0, 0))
    C['death_back'] = ([(0, h), (3, off), (9, M(off, loc=(0, .15, -.46), hips=(-66, 0, 9))), (13, flat), (17, M(flat, loc=(0, .16, -.80), hips=(-88, 0, 11), thigh_L=(-34, -10, 0), thigh_R=(-30, 14, 0))), (24, still), (30, still)], None)
    # Spun round by a cut from the side, arms flung out, and down on his face with his back to whoever cut him.
    whirl = M(STANCE, loc=(0, .04, -.07), hips=(-2, 0, 72), spine=(-4, 0, 16), chest=(-8, 0, 24), neck=(0, 0, 0), head=(8, 0, -22), upperarm_R=(-26, 84, 0), forearm_R=(-14, 0, 0), hand_R=(40, 0, 0), upperarm_L=(18, -74, 0), forearm_L=(-16, 0, 0),
              thigh_L=(-22, -14, 0), shin_L=(34, 0, 0), foot_L=(-4, 0, 0), thigh_R=(12, 14, 0), shin_R=(30, 0, 0), foot_R=(-20, 0, 0))
    prone = M(whirl, loc=(0, 0, -.85), hips=(86, 0, 196), spine=(-3, 0, 4), chest=(-6, 0, 0), neck=(-6, 0, 10), head=(-8, 0, 44), upperarm_R=(-136, 40, 0), forearm_R=(-34, 0, 0), hand_R=(10, 0, 0), upperarm_L=(2, -68, 0), forearm_L=(-12, 0, 0), thigh_L=(4, -10, 0), shin_L=(16, 0, 0), foot_L=(40, 0, 0), thigh_R=(-14, 16, 0), shin_R=(46, 0, 0), foot_R=(40, 0, 0))
    turned = [(0, h), (5, whirl), (10, M(whirl, loc=(0, .02, -.26), hips=(16, 0, 150), spine=(10, 0, 8), chest=(12, 0, 8), head=(16, 0, 0), thigh_L=(-52, -10, 0), shin_L=(74, 0, 0), thigh_R=(-14, 12, 0), shin_R=(76, 0, 0))),
              (17, M(prone, loc=(0, -.02, -.66), hips=(66, 0, 188), thigh_L=(-22, -10, 0), shin_L=(58, 0, 0), thigh_R=(-24, 14, 0), shin_R=(70, 0, 0))), (21, prone), (27, prone)]
    C['death_turn'] = (turned, None); C['death_turn_m'] = ([(f, mirror(p)) for f, p in turned], None)
    # On both knees, the head sinking, and then forward.
    sunk = M(STANCE, loc=(0, 0, -.47), hips=(4, 0, -4), spine=(-3, 0, 0), chest=(-8, 0, 0), neck=(4, 0, 0), head=(12, 0, 0), upperarm_R=(8, 14, 0), forearm_R=(-12, 0, 0), hand_R=(48, 0, 0), upperarm_L=(8, -14, 0), forearm_L=(-14, 0, 0), hand_L=(0, 0, 0),
             thigh_L=(-6, -10, 0), shin_L=(98, 0, 0), foot_L=(40, 0, 0), thigh_R=(-6, 10, 0), shin_R=(98, 0, 0), foot_R=(40, 0, 0))
    bent = M(sunk, loc=(0, -.02, -.49), spine=(14, 0, 2), chest=(20, 0, 3), neck=(10, 0, 0), head=(30, 0, 6), upperarm_R=(-22, 12, 0), upperarm_L=(-22, -12, 0))
    gone = M(sunk, loc=(0, -.34, -.85), hips=(84, 0, 12), spine=(0, 0, 0), chest=(-4, 0, 4), neck=(-4, 0, 8), head=(-8, 0, 48), upperarm_R=(4, 66, 0), forearm_R=(-10, 0, 0), hand_R=(20, 0, 0), upperarm_L=(-128, -34, 0), forearm_L=(-40, 0, 0), thigh_L=(2, -8, 0), shin_L=(20, 0, 0), thigh_R=(-6, 12, 0), shin_R=(34, 0, 0))
    C['death_knees'] = ([(0, h), (6, sunk), (12, bent), (17, M(bent, loc=(0, -.04, -.50), head=(36, 0, 8))), (24, M(gone, loc=(0, -.26, -.70), hips=(62, 0, 10), thigh_L=(-18, -9, 0), shin_L=(64, 0, 0), thigh_R=(-24, 11, 0), shin_R=(70, 0, 0))), (28, gone), (34, gone)], None)
    med = lambda k: dict(loc=(0, 0, -.42 + .03 * k), hips=(2, 0, 0), spine=(2 - k, 0, 0), chest=(0 + 2 * k, 0, 0), head=(4, 0, 0),
                         thigh_L=(-82, -46, 0), shin_L=(118, 0, -30), foot_L=(30, 0, 0), thigh_R=(-82, 46, 0), shin_R=(118, 0, 30), foot_R=(30, 0, 0),
                         upperarm_L=(-26, -26, 0), forearm_L=(-52, 0, 34), hand_L=(-30, 0, 0), upperarm_R=(-26, 26, 0), forearm_R=(-52, 0, -34), hand_R=(90, 0, 0))
    C['meditate'] = ([(0, med(0)), (30, med(1)), (60, med(0))], None)
    # [ref 51.6 s] The spirit is out: the body hangs in the air where it was left, arms low and a little spread, legs loose.
    fl = lambda k: dict(loc=(0, 0, .03 * k), hips=(6, 0, -12), spine=(-5 - k, 0, 3), chest=(-9 - 2 * k, 0, 5), neck=(6, 0, 0), head=(15 + 2 * k, 0, 6),
                        thigh_L=(-16 - k, -4, 0), shin_L=(30 + 3 * k, 0, 0), foot_L=(36, 0, 0), thigh_R=(3, 4, 0), shin_R=(15 + 2 * k, 0, 0), foot_R=(42, 0, 0),
                        upperarm_R=(12, 32 + 3 * k, 0), forearm_R=(-14, 0, 0), hand_R=(58, 0, 0), upperarm_L=(4, -36 - 3 * k, 0), forearm_L=(-20, 0, 0), hand_L=(-12, 0, 0))
    C['sense'] = ([(0, fl(0)), (36, fl(1)), (72, fl(0))], None)
    C['rest'] = ([(0, med(0)), (48, med(1)), (96, med(0))], None)  # only its length counts: hero_moves.py has the pose
    # Enemies: long readable wind-ups, then a fast strike.
    g = lambda k: M(GUARD, loc=(0, 0, -.06 - .01 * k), chest=(6 + 2 * k, 0, 6))
    C['e_idle'] = ([(0, g(0)), (28, g(1)), (56, g(0))], None)
    ew = M(GUARD, loc=(0, .10, -.12), spine=(4, 0, -24), chest=(4, 0, -34), head=(-6, 0, 30), upperarm_R=(58, 16, 0), forearm_R=(-96, 0, 0), hand_R=level(58, -96), upperarm_L=(-70, 10, 0), forearm_L=(-30, 0, 0))
    es = M(GUARD, LUNGE, spine=(12, 0, 20), chest=(10, 0, 26), head=(-14, 0, -26), upperarm_R=(-76, 8, 0), forearm_R=(-8, 0, 0), hand_R=level(-76, -8, 4), upperarm_L=(-10, -40, 0))
    C['e_thrust'] = ([(0, GUARD), (12, ew), (19, ew), (22, es), (27, es), (40, GUARD)], 21)
    sw = M(GUARD, loc=(0, .04, -.14), spine=(6, 0, -34), chest=(6, 0, -48), head=(-6, 0, 50), upperarm_R=(30, 84, 0), forearm_R=(-30, 0, 0), hand_R=(44, 0, 0), upperarm_L=(-60, 20, 0))
    ss = M(GUARD, LUNGE, spine=(8, 0, 30), chest=(8, 0, 48), head=(-6, 0, -44), upperarm_R=(-72, -14, 0), forearm_R=(-8, 0, 0), hand_R=(66, 0, 0), upperarm_L=(30, -50, 0))
    C['e_sweep'] = ([(0, GUARD), (14, sw), (22, sw), (26, ss), (31, ss), (46, GUARD)], 24)
    # Behind a shield. The left arm holds it before him; in every other move of the shieldbearer the game keeps that arm as it is here, and the shield hangs on it where this pose needs it. Then the blow with it: drawn back beside him, and the whole man behind it.
    sg = M(GUARD, loc=(0, 0, -.13), hips=(4, 0, -8), spine=(5, 0, 0), chest=(7, 0, 0), head=(-10, 0, 4), thigh_L=(-34, -7, 0), shin_L=(46, 0, 0), foot_L=(-12, 0, 0), thigh_R=(18, 9, 0), shin_R=(34, 0, 0), foot_R=(-42, 0, 0), upperarm_L=(-48, 2, 0), forearm_L=(-66, 0, -34), hand_L=(0, 0, 0))
    C['e_guard'] = ([(0, sg), (24, M(sg, loc=(0, 0, -.142), chest=(9, 0, 0))), (48, sg)], None)
    bw = M(sg, loc=(0, .12, -.20), hips=(2, 0, 10), spine=(2, 0, 20), chest=(4, 0, 26), head=(-6, 0, -34), upperarm_L=(-14, -30, 0), forearm_L=(-92, 0, -40), hand_L=(-8, 0, 0), thigh_L=(-44, -7, 0), shin_L=(66, 0, 0), foot_L=(-20, 0, 0))
    bs = M(sg, LUNGE, loc=(0, -.26, -.20), hips=(12, 0, -22), spine=(12, 0, -12), chest=(12, 0, -18), head=(-20, 0, 26), upperarm_L=(-84, 6, 0), forearm_L=(-22, 0, -14), hand_L=(-8, 0, 0), upperarm_R=(44, 24, 0), forearm_R=(-50, 0, 0))
    C['e_bash'] = ([(0, sg), (10, bw), (17, bw), (20, bs), (26, bs), (40, sg)], 19)
    ec = M(GUARD, spine=(-4, 0, 10), chest=(-6, 0, 14), upperarm_L=(-150, -14, 0), forearm_L=(-14, 0, 0), hand_L=(-20, 0, 0))
    C['e_cast'] = ([(0, GUARD), (12, ec), (24, ec), (28, M(cst, loc=(0, -.05, -.1))), (34, cst), (46, GUARD)], 28)
    # What a stopped blow does to them. Reeling: bent over the weapon, head down, the weight going from foot to foot while the feet stay where they are (the hips roll by as much as they slide).
    reel = lambda s, d=0: dict(loc=(.075 * s, -.02, -.13 - .04 * d), hips=(10, 4.9 * s, -8), spine=(14 + 4 * d, 7 * s, 0), chest=(16 + 6 * d, 9 * s, 7 * s), neck=(8, 0, 0), head=(20 + 8 * d, 14 * s, 10 * s),
                               thigh_L=(-36 - 3 * d, -11, 0), shin_L=(50 + 7 * d, 0, 0), foot_L=(-20 - 4 * d, 0, 0), thigh_R=(4 - 3 * d, 13, 0), shin_R=(36 + 7 * d, 0, 0), foot_R=(-46 - 4 * d, 0, 0),
                               upperarm_R=(-30 + 6 * s, 12 + 6 * s, 0), forearm_R=(-14, 0, 0), hand_R=(28 - 6 * d, 0, 0), upperarm_L=(-34 - 8 * s, -12 - 12 * s, 0), forearm_L=(-24, 0, 0), hand_L=(12, 0, 0))
    C['e_stagger'] = ([(0, reel(0)), (10, reel(1, .4)), (21, reel(0, 1)), (32, reel(-1, .4)), (42, reel(0))], None)
    # A broken stance: down on one knee, held up by the weapon, until he can stand again. A shaft is planted upright; a blade (_s) is driven into the ground before him.
    def knee(k, w=''):
        arm = dict(upperarm_R=(-72 - 4 * k, 6, 0), forearm_R=(-14, 0, 0), hand_R=(104, 0, 0)) if w else dict(upperarm_R=(-62 - 4 * k, 12, 0), forearm_R=(-34, 0, 0), hand_R=(-32, 0, 0))
        return dict(loc=(0, -.06, -.47 - .012 * k), hips=(8, 0, 6), spine=(16 + 2 * k, 0, 4), chest=(18 + 4 * k, 0, 8), neck=(6, 0, 0), head=(20 + 5 * k, 0, -6), thigh_L=(-92, -10, 0), shin_L=(96, 0, 0), foot_L=(-10, 0, 0), thigh_R=(10, 9, 0), shin_R=(94, 0, 0), foot_R=(30, 0, 0),
                    upperarm_L=(-52 - 3 * k, -4, 0), forearm_L=(-30, 0, 0), hand_L=(16, 0, 0), **arm)
    for w in ('', '_s'):
        C['e_kneel' + w] = ([(0, h), (4, M(h, loc=(0, .06, -.28), thigh_L=(-62, -8, 0), shin_L=(78, 0, 0), foot_L=(-12, 0, 0), thigh_R=(-4, 9, 0), shin_R=(80, 0, 0), foot_R=(0, 0, 0))), (9, knee(2.2, w)), (15, knee(0, w))], 9)
        # Thrown against stone: spread flat on it, head and arms flung back, then the head whips forward and he slides down on his knee.
        flat = lambda k: dict(loc=(0, .12, -.05 - .05 * k), hips=(-6, 0, 0), spine=(-14 + 6 * k, 0, 0), chest=(-24 + 8 * k, 0, 0), neck=(-8, 0, 0), head=(-26 + 20 * k, 0, 6 * k), upperarm_R=(34, 64 - 14 * k, 0), forearm_R=(-26, 0, 0), hand_R=(20, 0, 0), upperarm_L=(30, -66 + 14 * k, 0), forearm_L=(-24, 0, 0), hand_L=(-10, 0, 0),
                              thigh_L=(-22 - 14 * k, -10, 0), shin_L=(34 + 18 * k, 0, 0), foot_L=(14, 0, 0), thigh_R=(-6 - 10 * k, 12, 0), shin_R=(26 + 22 * k, 0, 0), foot_R=(20, 0, 0))
        C['e_slam' + w] = ([(0, flat(0)), (3, flat(.25)), (7, M(flat(1), loc=(0, .10, -.17), spine=(-2, 0, 0), chest=(2, 0, 0), head=(20, 0, 6))), (13, M(knee(2.2, w), loc=(0, .02, -.40), head=(34, 0, -6))), (18, knee(2.2, w)), (25, knee(0, w))], None)
        C['e_knelt' + w] = ([(0, knee(0, w)), (18, knee(1, w)), (36, knee(0, w))], None)
        C['e_rise' + w] = ([(0, knee(0, w)), (5, M(knee(0, w), loc=(0, -.10, -.36), spine=(22, 0, 4), chest=(22, 0, 8), thigh_L=(-84, -8, 0), shin_L=(82, 0, 0), foot_L=(-4, 0, 0), thigh_R=(-6, 9, 0), shin_R=(86, 0, 0), foot_R=(10, 0, 0))), (11, M(GUARD, loc=(0, -.04, -.16), chest=(12, 0, 6), head=(6, 0, 4))), (17, GUARD)], None)
    # Over the edge: on his back in the air, arms and legs beating at nothing. Or, if he gets a hand on it, held by his elbows on the brink with his feet looking for a hold; then up onto one knee.
    air = lambda s: dict(loc=(0, 0, 0), hips=(-8, 5 * s, 0), spine=(-10, 0, 5 * s), chest=(-16, 0, 6 * s), neck=(8, 0, 0), head=(16, 0, 0), upperarm_R=(-96 + 34 * s, 46, 0), forearm_R=(-34, 0, 0), hand_R=(10, 0, 0), upperarm_L=(-96 - 34 * s, -46, 0), forearm_L=(-34, 0, 0),
                         thigh_L=(-52 + 26 * s, -8, 0), shin_L=(62 - 24 * s, 0, 0), foot_L=(18, 0, 0), thigh_R=(-52 - 26 * s, 8, 0), shin_R=(62 + 24 * s, 0, 0), foot_R=(18, 0, 0))
    C['e_fall'] = ([(0, air(0)), (5, air(1)), (10, air(0)), (15, air(-1)), (20, air(0))], None)
    up = dict(loc=(0, 0, -.12), hips=(20, 0, 0), spine=(22, 0, 0), chest=(20, 0, 0), neck=(-6, 0, 0), head=(-14, 0, 0), upperarm_R=(-34, 24, 0), forearm_R=(-64, 0, 0), hand_R=(30, 0, 0), upperarm_L=(-34, -24, 0), forearm_L=(-64, 0, 0), hand_L=(50, 0, 0), thigh_L=(-30, -8, 0), shin_L=(58, 0, 0), foot_L=(20, 0, 0), thigh_R=(6, 6, 0), shin_R=(30, 0, 0), foot_R=(30, 0, 0))
    C['e_hang'] = ([(k * 6, M(up, loc=(.02 * s, 0, -.12), chest=(20, 0, 5 * s), head=(-22, 0, -8 * s), thigh_L=(-18 - 22 * s, -6, 0), thigh_R=(-18 + 22 * s, 6, 0), shin_L=(44 + 18 * s, 0, 0), shin_R=(44 - 18 * s, 0, 0))) for k, s in enumerate((0, 1, 0, -1, 0))], None)
    C['e_climb'] = ([(0, up), (6, M(up, loc=(0, -.04, -.30), thigh_L=(-96, -10, 0), shin_L=(104, 0, 0), foot_L=(-6, 0, 0))), (13, knee(2.2)), (18, knee(0))], None)
    bl = M(STANCE, loc=(0, 0, .5), spine=(-16, 0, 0), chest=(-20, 0, 0), upperarm_R=(-176, 8, 0), forearm_R=(-40, 0, 0), hand_R=(10, 0, 0), upperarm_L=(-160, -8, 0), forearm_L=(-40, 0, 0), thigh_L=(-60, 0, 0), shin_L=(90, 0, 0), thigh_R=(-10, 0, 0), shin_R=(80, 0, 0))
    C['b_slam'] = ([(0, STANCE), (7, M(STANCE, loc=(0, 0, -.3), thigh_L=(-60, 0, 0), shin_L=(80, 0, 0), thigh_R=(-30, 0, 0), shin_R=(90, 0, 0))), (15, bl), (21, bl), (25, s3), (34, s3), (48, STANCE)], 24)
    C['b_charge'] = ([(0, STANCE), (10, w4), (22, w4), (25, s4), (32, s4), (44, STANCE)], 24)
    C['b_rise'] = ([(0, STANCE), (14, M(ch, loc=(0, 0, .3))), (50, M(ch, loc=(0, 0, .42), chest=(-18, 0, 0))), (56, M(s1, loc=(0, 0, .1))), (72, STANCE)], 54)
    # [ref 205 to 208.6 s] The old man in white: bent a little under his bundle, the branch held level across him. Then a bow, or the branch comes round; and the hero's own fist-in-palm salute.
    ob = lambda k: dict(loc=(0, 0, -.03 - .006 * k), hips=(3, 0, 0), spine=(7, 0, 2), chest=(8 + 1.5 * k, 0, 4), neck=(-6, 0, 0), head=(-4 + k, 0, -4), thigh_L=(-6, -4, 0), shin_L=(8, 0, 0), thigh_R=(2, 4, 0), shin_R=(6, 0, 0), foot_R=(-6, 0, 0),
                        upperarm_R=(-16 - k, -4, 0), forearm_R=(-74 + k, 0, 24), hand_R=(-6, 0, 82), upperarm_L=(-22 - k, 4, 0), forearm_L=(-66, 0, -26), hand_L=(-10, 0, 0))
    C['o_idle'] = ([(0, ob(0)), (36, ob(1)), (72, ob(0))], None)
    C['o_bow'] = ([(0, ob(0)), (14, M(ob(0), spine=(22, 0, 2), chest=(24, 0, 4), head=(14, 0, 0))), (26, M(ob(0), spine=(22, 0, 2), chest=(24, 0, 4), head=(14, 0, 0))), (44, ob(0))], None)
    C['o_draw'] = ([(0, ob(0)), (7, M(ob(0), chest=(2, 0, -20), upperarm_R=(-60, 40, 0), forearm_R=(-60, 0, 0), hand_R=(10, 0, 40))), (13, M(sw, chest=(0, 0, -30))), (18, M(GUARD, chest=(10, 0, 24), upperarm_R=(-70, 10, 0), forearm_R=(-10, 0, 0), hand_R=(60, 0, 0))), (30, GUARD)], None)
    sl = M(STANCE, loc=(0, 0, -.02), hips=(2, 0, 0), spine=(8, 0, 0), chest=(10, 0, 0), head=(6, 0, 0), thigh_L=(-6, -4, 0), shin_L=(8, 0, 0), foot_L=(0, 0, 0), thigh_R=(2, 4, 0), shin_R=(6, 0, 0), foot_R=(-6, 0, 0), upperarm_R=(-46, -10, 0), forearm_R=(-62, 0, 52), hand_R=(-20, 0, 0), upperarm_L=(-46, 10, 0), forearm_L=(-62, 0, -52), hand_L=(-20, 0, 0))
    C['o_salute'] = ([(0, STANCE), (8, sl), (30, M(sl, spine=(14, 0, 0))), (40, STANCE)], None)
    # [ref 92 to 95 s] The reveal, seen from behind: blade carried over the head, then swept down and out to his right.
    up = M(STANCE, loc=(0, 0, -.04), hips=(2, 0, -14), spine=(-4, 0, -4), chest=(-6, 0, -8), head=(-2, 0, -14), upperarm_R=(-34, 146, 0), forearm_R=(-34, 0, 0), hand_R=(30, 0, -62), upperarm_L=(-6, -16, 0), forearm_L=(-18, 0, 0))
    mid = M(STANCE, spine=(2, 0, 0), chest=(2, 0, -4), head=(-2, 0, -20), upperarm_R=(-10, 104, 0), forearm_R=(-22, 0, 0), hand_R=(66, 0, -20), upperarm_L=(-4, -18, 0), forearm_L=(-22, 0, 0))
    out = M(STANCE, hips=(4, 0, -24), spine=(4, 0, -6), chest=(4, 0, -10), head=(2, 0, -26), upperarm_R=(-4, 60, 0), forearm_R=(-12, 0, 0), hand_R=(92, 0, 12), upperarm_L=(4, -14, 0), forearm_L=(-24, 0, 0))
    low = M(out, chest=(6, 0, -8), upperarm_R=(-2, 50, 0), hand_R=(90, 0, 8))
    C['b_reveal'] = ([(0, up), (22, M(up, chest=(-8, 0, -10))), (32, mid), (40, out), (110, low)], 40)
    return C


ORDER = [b[0] for b in bone_table() if not b[0].startswith(('cape', 'skirt', 'hair', 'sleeve', 'socket', 'root'))]


# Who plays what. Both share the skeleton; each gets a file of its own, so his moves can change without touching theirs.
HERO = 'idle run dash atk1 atk2 atk3 atk4 h_idle h_run h_atk1 h_atk2 h_atk3 p_idle p_run p_atk1 p_atk2 p_atk3 p_atk4 parry cast chain_cast take meditate sense rest hit death'.split()
FOES = 'walk run hit death death_back death_turn death_turn_m death_knees atk1 atk2 atk3 chain_cast e_idle e_guard e_bash e_thrust e_sweep e_cast e_stagger e_kneel e_knelt e_rise e_kneel_s e_knelt_s e_rise_s e_slam e_slam_s e_fall e_hang e_climb b_slam b_charge b_rise b_reveal o_idle o_bow o_draw o_salute'.split()


def bake_actions(arm, names):
    """Key every clip as its own NLA track. Pose angles are about character axes in the parent's rest frame."""
    bpy.context.scene.render.fps = FPS
    rest = {b.name: b.matrix_local.to_3x3() for b in arm.data.bones}
    ad = arm.animation_data_create()
    meta = {}
    table = clips()
    for name in names:
        keys, hit = table[name]
        act = bpy.data.actions.new(name); ad.action = act
        prev = {}
        for fr, pose in keys:
            for bn in ORDER:
                pb = arm.pose.bones[bn]; pb.rotation_mode = 'QUATERNION'
                R = rest[bn]; e = pose.get(bn, (0, 0, 0))
                q = (R.inverted() @ Euler([math.radians(a) for a in e], 'XYZ').to_matrix() @ R).to_quaternion()
                if bn in prev and prev[bn].dot(q) < 0:
                    q.negate()
                prev[bn] = q.copy(); pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=fr)
            pb = arm.pose.bones['hips']
            pb.location = rest['hips'].inverted() @ Vector(pose.get('loc', (0, 0, 0)))
            pb.keyframe_insert('location', frame=fr)
        end = keys[-1][0]
        slot = getattr(ad, 'action_slot', None)
        ad.action = None
        tr = ad.nla_tracks.new(); tr.name = name
        st = tr.strips.new(name, 0, act)
        if slot is not None and hasattr(st, 'action_slot') and st.action_slot is None:
            st.action_slot = act.slots[0]
        tr.mute = False
        meta[name] = {'duration': end / FPS, 'hit': None if hit is None else hit / FPS}
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    return meta
