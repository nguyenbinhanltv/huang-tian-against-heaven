"""The hero's own moves: the 26 clips he plays, with the names, lengths and strike frames of rig.py.

A pose says where things are, not how joints bend: the hips, the balls of the feet on the ground, the sword hand, the way the blade points and which way its edge looks, where the second hand holds the
shaft. Arms and legs are solved from that, so a planted foot stays planted and both hands stay on the grip. Poses are joined by monotone curves, sampled twice per frame and stored as turns of the bones.

Character axes: he faces -Y, his left is +X, up is +Z. Yaw is counted from straight ahead towards his left, pitch upwards, both in degrees. Times are frames of 1/30 s, as in rig.py."""
import math
import bpy
from mathutils import Vector, Matrix, Euler, Quaternion
import rig as R

TAU = math.tau
HEAD = {n: Vector(h) for n, p, h, t in R.bone_table()}
PARENT = {n: p for n, p, h, t in R.bone_table()}
rad = math.radians
deg = math.degrees
clamp = lambda x, a, b: max(a, min(b, x))
UP = Vector((0, 0, 1))
GRIP = {s: Vector((.345 * k, -.035, .87)) for s, k in (('L', 1), ('R', -1))}     # middle of the hilt in each hand, at rest
AXIS, EDGE = Vector((0, -1, 0)), Vector((0, 0, -1))                               # the way the blade and its edge look, at rest
UPPER = (HEAD['forearm_L'] - HEAD['upperarm_L']).length; FORE = (HEAD['hand_L'] - HEAD['forearm_L']).length; ARM = UPPER + FORE + .06
THIGH = (HEAD['shin_L'] - HEAD['thigh_L']).length; SHIN = (HEAD['foot_L'] - HEAD['shin_L']).length
BALL, HEEL = Vector((.11, -.13, 0)), Vector((.11, .085, 0))


def eul(e): return Euler([rad(a) for a in e], 'XYZ').to_matrix()
def ry(a): return Matrix.Rotation(rad(a), 3, 'Y')
def rz(a): return Matrix.Rotation(rad(a), 3, 'Z')
def way(yaw, pitch): y, p = rad(yaw), rad(pitch); return Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
def edge(yaw, pitch, roll):
    """Where the edge looks: 0 is down, 90 to his left, -90 to his right."""
    y, p, r = rad(yaw), rad(pitch), rad(roll); down = Vector((math.sin(y) * math.sin(p), -math.cos(y) * math.sin(p), -math.cos(p))); return down * math.cos(r) + Vector((math.cos(y), math.sin(y), 0)) * math.sin(r)
def frame(a, b):
    a = a.normalized(); b = (b - a * b.dot(a)).normalized(); return Matrix((a, b, a.cross(b))).transposed()
def turned(a0, b0, a, b): return frame(a, b) @ frame(a0, b0).transposed()
def mixed(a, b, k): return a.to_quaternion().slerp(b.to_quaternion(), k).to_matrix()


def limb(s, t, l1, l2, pole):
    """Middle joint and end of a two-bone limb that reaches from s for t, bent towards the pole."""
    d = t - s; n = max(1e-6, d.length); a = d / n; far = (l1 + l2) * .992; over = max(0, n - far); n = clamp(n, abs(l1 - l2) + .03, far); p = (pole - a * pole.dot(a)).normalized()
    x = (n * n + l1 * l1 - l2 * l2) / (2 * n); y = math.sqrt(max(0, l1 * l1 - x * x)); return s + a * x + p * y, s + a * n, p.cross(a).normalized(), over


# ---------------------------------------------------------------- the solver
FREE = dict(turn=(0,), loc=(0, 0, 0), hips=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), look=(0, 0), foot_L=(.12, -.30, 0, 8, 0), foot_R=(-.15, .12, 0, -32, 6), knee_L=(6,), knee_R=(-10,),
            hand=(-40, -62, .95), blade=(-8, -30, 0), elbow_R=(24,), on=(0,), at=(-.1,), off=(20, -50, .8), palm=(0, 0, 0), elbow_L=(24,), air=(0,))


def solve(p, note):
    """Pose -> how far each bone is turned from rest, about character axes. `note` collects what did not fit."""
    p = {**FREE, **p}; T = rz(p['turn'][0]); G, P = {}, {}
    G['hips'] = T @ eul(p['hips']); P['hips'] = T @ (HEAD['hips'] + Vector(p['loc']))
    at = lambda b, par: P[par] + G[par] @ (HEAD[b] - HEAD[par])
    # Hips sink until both planted feet can be reached.
    feet = {}
    for s, k in (('L', 1), ('R', -1)):
        x, y, lift, yaw, pitch = p['foot_' + s]; piv = Vector(BALL if pitch >= 0 else HEEL); piv.x *= k; F = T @ rz(yaw) @ eul((pitch, 0, 0)); toe = T @ rz(yaw); ball = Vector(BALL); ball.x *= k; g = T @ Vector((x, y, lift))
        if pitch < 0: g = g + toe @ (piv - ball)
        feet[s] = F, g + F @ (HEAD['foot_' + s] - piv)
    if p['air'][0] < .5:
        for s in 'LR':
            h = at('thigh_' + s, 'hips'); a = feet[s][1]; flat = math.hypot(h.x - a.x, h.y - a.y); top = a.z + math.sqrt(max(0, ((THIGH + SHIN) * .985) ** 2 - flat * flat)); drop = h.z - top
            if drop > 0: P['hips'].z -= drop; note('sink', drop)
    for b, par in (('spine', 'hips'), ('chest', 'spine')): P[b] = at(b, par); G[b] = G[par] @ eul(p[b])
    # The eyes stay on what he looks at; neck and head share the way there.
    aim = T @ rz(p['look'][0]) @ eul((-p['look'][1], 0, 0)); q = (G['chest'].transposed() @ aim).to_quaternion(); ang = q.angle if q.angle < math.pi else math.tau - q.angle; note('neck', deg(ang)); q = Quaternion(q.axis, clamp(q.angle if q.angle < math.pi else q.angle - TAU, -1.36, 1.36)) if ang > 1.36 else q; P['neck'] = at('neck', 'chest'); G['neck'] = G['chest'] @ Quaternion().slerp(q, .4).to_matrix(); P['head'] = at('head', 'neck'); G['head'] = G['chest'] @ q.to_matrix()
    # Legs.
    for s, k in (('L', 1), ('R', -1)):
        F, ank = feet[s]; h = P['thigh_' + s] = at('thigh_' + s, 'hips'); fwd = T @ rz(p['foot_' + s][3] * .55 + p['hips'][2] * .3 + p['knee_' + s][0]) @ Vector((0, -1, .12)); knee, end, hinge, over = limb(h, ank, THIGH, SHIN, fwd); note('leg', over)
        G['thigh_' + s] = turned(HEAD['shin_' + s] - HEAD['thigh_' + s], Vector((1, 0, 0)), knee - h, hinge); G['shin_' + s] = turned(HEAD['foot_' + s] - HEAD['shin_' + s], Vector((1, 0, 0)), end - knee, hinge); G['foot_' + s] = F; P['shin_' + s], P['foot_' + s] = knee, end
    # The weapon, then the arms that hold it.
    yaw, pitch, roll = p['blade']; w = T @ way(yaw, pitch); e = T @ edge(yaw, pitch, roll); D = {'R': turned(AXIS, EDGE, w, e)}; C = G['chest']; root = {s: P['chest'] + C @ (HEAD['upperarm_' + s] - HEAD['chest']) for s in 'LR'}
    hand = p['hand']; g = root['R'] + T @ way(hand[0], hand[1]) * (hand[2] * ARM); on = p['on'][0]; off = p['off']; reach = (UPPER + FORE) * .985
    lay = lambda s, D_, g_: g_ - D_ @ (GRIP[s] - HEAD['hand_' + s])
    def elbow(s, k, S, t):
        """The elbow looks back under a hanging arm, down under one held out in front, up under one thrown back: it turns with the arm. `elbow_*` swings it outwards."""
        a = (t - S).normalized(); h = C @ Vector((-1, 0, 0)); h = (h - a * h.dot(a)).normalized(); el = rad(p['elbow_' + s][0]); return a.cross(h) * math.cos(el) - h * (k * math.sin(el))
    KNUCKLE = Vector((-.10, -.05, -1)).normalized()
    def ease():
        """No wrist folds back past a right angle: the blade gives way instead, and follows the arm."""
        nonlocal w, e
        w, e = T @ way(yaw, pitch), T @ edge(yaw, pitch, roll); D['R'] = turned(AXIS, EDGE, w, e)
        S = at('shoulder_R', 'chest') + G['shoulder_R'] @ (HEAD['upperarm_R'] - HEAD['shoulder_R']); t = lay('R', D['R'], g); mid, end, _, _ = limb(S, t, UPPER, FORE, elbow('R', -1, S, t)); f, h = (end - mid).normalized(), D['R'] @ KNUCKLE; a = deg(h.angle(f))
        if a <= 88: return
        over = a - (88 + 24 * (1 - math.exp((88 - a) / 24))); ax = h.cross(f).normalized(); M_ = Matrix.Rotation(rad(over), 3, ax); D['R'] = M_ @ D['R']; w, e = M_ @ w, M_ @ e
    def shoulder(s, k, t):
        """The shoulder rises with a raised arm and comes forward with a long reach."""
        d = C.transposed() @ (t - root[s]); n = d.length; el = math.asin(clamp(d.z / max(n, 1e-6), -1, 1)); up = 20 * clamp((deg(el) + 25) / 105, 0, 1); fw = 16 * clamp((n / (UPPER + FORE) - .7) / .3, 0, 1) * clamp(-d.y / max(n, 1e-6), 0, 1); return C @ eul((0, -up * k, -fw * k))
    def second():
        """Left hand on the shaft: its fingers wrap the way that bends the wrist least."""
        gl = g + w * p['at'][0]; near = gl - root['L'] - Vector((.12, .02, -.10)); c = near - w * near.dot(w); c = c.normalized() * .8 + e * .5; c = c - w * c.dot(w); return turned(AXIS, EDGE, w, c), gl
    for _ in range(8 if on > .02 else 1):
        need = Vector()
        if on > .02:
            DL, gl = second(); G['shoulder_L'] = shoulder('L', 1, gl); s0 = at('shoulder_L', 'chest') + G['shoulder_L'] @ (HEAD['upperarm_L'] - HEAD['shoulder_L']); d = lay('L', DL, gl) - s0; x = max(0, d.length - reach); need -= d.normalized() * (x * .75 * on)
        G['shoulder_R'] = shoulder('R', -1, g); s0 = at('shoulder_R', 'chest') + G['shoulder_R'] @ (HEAD['upperarm_R'] - HEAD['shoulder_R']); d = lay('R', D['R'], g + need) - s0; x = max(0, d.length - reach); g = g + need - d.normalized() * x; ease()
    note('bent', deg(w.angle(T @ way(yaw, pitch))))
    P['grip'], P['way'], P['edge'] = g, w, e
    free = root['L'] + T @ way(off[0], off[1]) * (off[2] * ARM); G['shoulder_L'] = shoulder('L', 1, free.lerp(g + w * p['at'][0], on))
    for s, k in (('R', -1), ('L', 1)):
        P['shoulder_' + s] = at('shoulder_' + s, 'chest'); S = P['upperarm_' + s] = at('upperarm_' + s, 'shoulder_' + s); target = lay('R', D['R'], g) if s == 'R' else free - Vector() if on < .02 else (free.lerp(lay('L', *second()), on))
        mid, end, hinge, over = limb(S, target, UPPER, FORE, elbow(s, k, S, target)); note('arm_' + s, over)
        u0, f0 = HEAD['forearm_' + s] - HEAD['upperarm_' + s], HEAD['hand_' + s] - HEAD['forearm_' + s]; h0 = Vector((-1, 0, 0)); full = turned(u0, h0, mid - S, hinge); C2 = G['shoulder_' + s]; least = (C2 @ u0).rotation_difference(mid - S).to_matrix() @ C2
        bend = (C2 @ u0).normalized().dot((mid - S).normalized()); G['upperarm_' + s] = mixed(least, full, .5 + .5 * clamp((-bend - .2) / .6, 0, 1)); base = turned(f0, h0, end - mid, hinge); P['forearm_' + s], P['hand_' + s] = mid, end
        if s == 'R': H = D['R']
        else: H = base @ eul(p['palm']); H = mixed(H, second()[0], on) if on > .02 else H
        # Half of the twist of the wrist is the forearm's, as in a real arm.
        q = (base.transposed() @ H).to_quaternion(); f = f0.normalized(); tw = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(f), q.w); tw = (tw + math.pi) % TAU - math.pi
        half = tw * .5 if abs(tw) < 1.95 else math.copysign((math.pi - abs(tw)) * .82, tw); G['forearm_' + s] = base @ Matrix.Rotation(half, 3, f); G['hand_' + s] = H; note('twist_' + s, abs(deg(tw))); axis = Vector((.10 * k, -.05, -1)).normalized(); note('wrist_' + s, deg((H @ axis).angle(end - mid)))
    return G, P


# ---------------------------------------------------------------- curves between poses
def curve(ts, vs):
    """Monotone cubic through the keys (Fritsch and Carlson): no overshoot, no stop on the way."""
    n = len(ts)
    if n == 1: return lambda t: vs[0]
    h = [ts[i + 1] - ts[i] for i in range(n - 1)]; d = [(vs[i + 1] - vs[i]) / h[i] for i in range(n - 1)]; m = [0.0] * n
    for i in range(1, n - 1):
        if d[i - 1] * d[i] > 0: a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    def f(t):
        if t <= ts[0]: return vs[0]
        if t >= ts[-1]: return vs[-1]
        i = max(j for j in range(n - 1) if ts[j] <= t); k = (t - ts[i]) / h[i]; k2, k3 = k * k, k ** 3
        return (2 * k3 - 3 * k2 + 1) * vs[i] + (k3 - 2 * k2 + k) * h[i] * m[i] + (3 * k2 - 2 * k3) * vs[i + 1] + (k3 - k2) * h[i] * m[i + 1]
    return f


# A blow starts in the hips; arm, blade and head follow. Frames each part runs ahead (+) or behind (-).
LEAD = dict(loc=.35, hips=.5, spine=.25, chest=0, look=0)


def play(keys, lead=1.0):
    """[(frame, pose)] -> f(t). A pose may leave channels out: they pass through to their next key."""
    F = {}
    for c in FREE:
        pts = [(t, p[c]) for t, p in keys if c in p] or [(0, FREE[c])]; F[c] = [curve([t for t, _ in pts], [v[i] for _, v in pts]) for i in range(len(FREE[c]))]
    end = keys[-1][0]
    def f(t):
        out = {}
        for c, fs in F.items(): s = t + LEAD.get(c, 0) * lead * min(1, t / 1.5, (end - t) / 3); out[c] = tuple(g(s) for g in fs)
        return out
    return f


def P(*base, **over): return R.M(*base, **over)


wave = lambda t, n, by=0., beats=1: math.sin(TAU * (beats * t / n - by))


# ---------------------------------------------------------------- standing
def low(t=0, n=60, k=1.0):
    """At ease with the sword low: the breath starts in the belly, then chest, shoulders and arms take it up in turn."""
    b = lambda by: wave(t, n, by) * k
    return dict(turn=(0,), loc=(.006 + .003 * b(.1), .012, -.066 + .006 * b(0)), hips=(3, 0, -20 + .5 * b(.05)), spine=(2 - .7 * b(.06), 0, 6), chest=(5 - 1.5 * b(.12), 0, 7 + .4 * b(.1)), look=(-1 + .8 * b(.3), -5 + .8 * b(.22)),
                foot_L=(.125, -.30, 0, 6, 0), foot_R=(-.155, .135, 0, -36, 5), knee_L=(8,), knee_R=(-14,), hand=(-47 + .6 * b(.2), -61 + 1.2 * b(.18), .955), blade=(-20 + 1.4 * b(.32), -33 + 1.8 * b(.28), 14), elbow_R=(34,),
                on=(0,), at=(-.095,), off=(4 + .8 * b(.22), -52 + 1.6 * b(.2), .70), palm=(-6, 8, 0), elbow_L=(38 + 1.5 * b(.2),), air=(0,))


REST = low()
LUNGE = dict(foot_L=(.13, -.56, 0, 4, 0), foot_R=(-.14, .36, 0, -34, 30), loc=(.01, -.13, -.20), knee_L=(4,), knee_R=(-6,))


# ---------------------------------------------------------------- the run
SPEED = 6.6 / 1.12 / R.FPS          # metres the ground passes under him per frame of the clip (player.ts: speed and playing rate)
STEP = 18                           # frames for a left and a right step
LAND, HOLD = -.41, .185             # where the ball of the foot comes down, and the share of the cycle it stays


def sprint(u):
    """One foot over a cycle that starts as it lands: y of the ball, lift, pitch. On the ground it goes back exactly as fast as the ground does."""
    u %= 1.0; go = SPEED * STEP
    if u <= HOLD: k = u / HOLD; return LAND + go * u, 0, -4 * (1 - min(1, k * 4)) if k < .25 else 52 * max(0, (k - .42) / .58) ** 1.5
    end = LAND + go * HOLD; e = .012; ts = [HOLD - e, HOLD, HOLD + .035, .31, .42, .54, .68, .80, .90, .965, 1.0, 1.0 + e]
    ys = [end - go * e, end, end + go * .030, end + .185, end + .02, -.10, -.42, -.60, -.60, -.505, LAND, LAND + go * e]; zs = [0, 0, .045, .195, .310, .300, .205, .125, .060, .018, 0, 0]; ps = [51, 52, 66, 84, 80, 56, 20, -4, -11, -8, -4, -4]
    return curve(ts, ys)(u), max(0, curve(ts, zs)(u)), curve(ts, ps)(u)


def run(t, heavy=0.):
    """Long flat strides: the trunk leans and keeps still, hips and shoulders wind against each other."""
    u = t / STEP; L, r = sprint(u), sprint(u + .5); s = math.cos(TAU * (u - .055)); two = math.cos(2 * TAU * (u - .075)); late = lambda by: math.cos(TAU * (u - .055 - by)); bob = .030 * (1 - .15 * heavy)
    return dict(turn=(0,), loc=(.012 * math.sin(TAU * u), -.03, -.098 - .02 * heavy - bob * two), hips=(15 + 2 * two, -3 * math.sin(TAU * (u - .09)), -11 * s), spine=(9, 1.5 * math.sin(TAU * (u - .09)), 7 * s), chest=(8 + 1.5 * math.cos(2 * TAU * (u - .16)), 0, 13 * late(.03)), look=(0, -7),
                foot_L=(.075, L[0], L[1], 3, L[2]), foot_R=(-.075, r[0], r[1], -3, r[2]), knee_L=(3,), knee_R=(-3,), air=(1,), on=(0,), at=(-.095,), palm=(-8, 0, 0))


def with_sword(t):
    u = t / STEP; s = lambda by: math.cos(TAU * (u - .055 - by)); b = lambda by: math.cos(2 * TAU * (u - by))
    return P(run(t), hand=(-148 + 5 * s(.06), -46 + 3 * b(.12), .95), blade=(-164 + 5 * s(.14), -8 + 4 * b(.2), 112), elbow_R=(38,), off=(-26 - 42 * s(.02) if s(.02) > 0 else -26 - 62 * s(.02), -58 + 7 * s(.02), .80), elbow_L=(24,))


def with_blade(t):
    u = t / STEP; s = lambda by: math.cos(TAU * (u - .055 - by)); b = lambda by: math.cos(2 * TAU * (u - by)); p = run(t, 1)
    return P(p, chest=(12, 0, -20 + 7 * s(.03)), spine=(9, 0, -8 + 5 * s(0)), hand=(-62 + 3 * s(.08), -57 + 2.5 * b(.12), .90), blade=(-163 + 2.5 * s(.16), -14.5 + 1.8 * b(.2), -30), elbow_R=(40,), on=(1,), at=(-.25,), elbow_L=(30,))


def with_spear(t):
    u = t / STEP; s = lambda by: math.cos(TAU * (u - .055 - by)); b = lambda by: math.cos(2 * TAU * (u - by)); p = run(t)
    return P(p, chest=(9, 0, -18 + 8 * s(.03)), spine=(9, 0, -6 + 5 * s(0)), hand=(-72 + 5 * s(.08), -53 + 3 * b(.12), .86), blade=(17 + 3 * s(.14), -9 + 2.5 * b(.2), 0), elbow_R=(46,), on=(1,), at=(.36,), elbow_L=(16,))


# ---------------------------------------------------------------- dash and parry
GLIDE = P(LUNGE, loc=(0, -.10, -.25), hips=(36, 0, -6), spine=(14, 0, -4), chest=(12, 0, -6), look=(0, -4), foot_L=(.09, -.50, .03, 0, -4), foot_R=(-.09, .52, .10, -6, 62), air=(1,), hand=(-158, -26, .96), blade=(-172, -4, 125), elbow_R=(30,), on=(0,), at=(-.095,), off=(158, -30, .95), palm=(0, 0, 0), elbow_L=(30,))


def dash():
    return play([(0, P(REST, loc=(0, 0, -.12), hips=(14, 0, -14), foot_R=(-.13, .20, 0, -26, 30))), (2, GLIDE), (6.5, P(GLIDE, loc=(0, -.08, -.22), hips=(31, 0, -4), foot_L=(.09, -.56, .05, 0, -10), foot_R=(-.09, .46, .13, -6, 58), hand=(-154, -30, .96), off=(152, -34, .95))),
                 (9, P(REST, LUNGE, loc=(0, -.04, -.17), hips=(16, 0, -14), foot_L=(.12, -.44, 0, 6, 0), hand=(-88, -52, .95), blade=(-80, -22, 90), off=(46, -52, .85), air=(1,))), (11, REST)], .4)


def parry():
    """Two hands on the hilt, the blade across the line of the blow. It gives a little, then holds."""
    up = P(REST, loc=(0, .05, -.13), hips=(4, 0, 4), spine=(0, 0, 8), chest=(-3, 0, 14), look=(-2, -2), foot_L=(.13, -.32, 0, 10, 0), foot_R=(-.16, .24, 0, -40, 8), hand=(34, -4, .80), blade=(72, 58, -58), elbow_R=(58,), on=(1,), elbow_L=(30,))
    give = P(up, loc=(0, .085, -.155), spine=(-3, 0, 6), chest=(-6, 0, 11), hand=(30, 0, .70), blade=(78, 64, -58))
    return play([(0, P(REST, on=(.0,))), (.9, P(REST, up, on=(1,), loc=(0, .02, -.10), hand=(8, -22, .74), blade=(34, 24, -40))), (2, up), (3.6, give), (8, P(give, loc=(0, .07, -.145), hand=(31, -2, .73))), (10.5, P(REST, on=(.3,), loc=(0, .03, -.10), hand=(-14, -38, .84), blade=(20, 8, -20), chest=(3, 0, 9))), (14, REST)], .3)


# ---------------------------------------------------------------- the sword: cut, cut back, overhead, thrust
def sword():
    back = P(REST, loc=(-.02, .06, -.10), hips=(4, 0, -34), spine=(2, 0, -16), chest=(4, -4, -22), look=(4, -3), foot_L=(.11, -.34, .05, 2, -8), foot_R=(-.155, .16, 0, -42, 6), hand=(-86, 14, .86), blade=(-168, 34, 70), elbow_R=(70,), off=(18, -8, .80), elbow_L=(44,))
    cut = P(REST, LUNGE, hips=(7, 0, 4), spine=(6, 0, 10), chest=(7, 4, 14), look=(-2, -4), hand=(-4, -5, 1.0), blade=(-10, 4, 84), elbow_R=(44,), off=(74, -40, .86), elbow_L=(40,))
    past = P(cut, loc=(.01, -.14, -.205), hips=(7, 0, 14), spine=(7, 0, 16), chest=(9, 5, 24), hand=(38, -24, .92), blade=(66, -14, 84), off=(118, -46, .92))
    done = P(past, hips=(7, 0, 17), chest=(10, 5, 29), look=(-2, -5), hand=(54, -36, .80), blade=(118, -18, 78), off=(128, -48, .92))
    atk1 = [(0, P(REST, hips=(3, 0, -24))), (2.1, back), (3.2, P(cut, loc=(0, -.07, -.17), hips=(6, 0, -10), spine=(4, 0, -2), chest=(5, 0, -4), foot_L=(.125, -.50, .035, 4, -8), hand=(-52, 6, .97), blade=(-92, 18, 78))), (4, cut), (5.1, past), (7.4, done), (9.2, P(done, blade=(124, -20, 74), loc=(.01, -.12, -.19))),
            (11.6, P(REST, loc=(0, -.03, -.12), foot_R=(-.15, .22, .03, -36, 24), foot_L=(.13, -.42, 0, 6, 0), hips=(5, 0, -4), hand=(0, -52, .80), blade=(36, -26, 40), chest=(7, 0, 14))), (14, REST)]
    coil = P(done, loc=(.02, -.10, -.18), hips=(6, 0, 22), spine=(6, 0, 18), chest=(8, 4, 30), look=(0, -4), foot_R=(-.12, .18, .06, -20, 26), hand=(64, -34, .72), blade=(150, -14, -70), elbow_R=(62,), off=(96, -50, .82))
    step = dict(foot_L=(.13, -.10, 0, 18, 20), foot_R=(-.13, -.58, 0, -6, 0), knee_L=(8,), knee_R=(-4,))                   # the right foot passes in front
    back2 = P(REST, step, loc=(0, -.16, -.19), hips=(3, 0, -4), spine=(0, 0, -10), chest=(-2, -4, -16), look=(2, 0), hand=(-10, 6, 1.0), blade=(0, 6, -84), elbow_R=(50,), off=(38, -48, .84), elbow_L=(40,))
    rise = P(back2, loc=(0, -.17, -.17), hips=(1, 0, -14), spine=(-3, 0, -16), chest=(-6, -6, -26), look=(3, 1), hand=(-56, 24, 1.0), blade=(-68, 30, -84), off=(66, -52, .90))
    open_ = P(rise, hips=(0, 0, -18), chest=(-8, -6, -30), hand=(-82, 38, .94), blade=(-122, 48, -76), off=(76, -54, .92))
    atk2 = [(0, done), (1.7, coil), (3.1, P(back2, loc=(0, -.12, -.18), hips=(5, 0, 8), spine=(3, 0, 4), chest=(3, 0, 6), foot_R=(-.13, -.44, .06, -10, -4), hand=(34, -14, .94), blade=(66, -6, -80))), (4, back2), (5.1, rise), (7.4, open_), (9.2, P(open_, blade=(-130, 50, -74))),
            (12, P(REST, loc=(0, -.04, -.12), foot_L=(.13, -.24, .05, 8, 4), foot_R=(-.15, -.12, .0, -20, 14), chest=(2, 0, -6), hand=(-66, -30, .92), blade=(-62, 4, -20))), (15, REST)]
    over = P(REST, loc=(0, -.04, .05), hips=(-4, 0, -10), spine=(-8, 0, -4), chest=(-13, 0, -6), look=(0, -8), foot_L=(.12, -.34, .24, 0, 18), foot_R=(-.13, -.02, 0, -26, 38), hand=(-10, 80, .90), blade=(-8, 138, 0), elbow_R=(56,), on=(1,), elbow_L=(56,), air=(1,))
    chop = P(REST, LUNGE, loc=(0, -.17, -.24), hips=(14, 0, -4), spine=(12, 0, 4), chest=(14, 0, 4), look=(0, -12), foot_L=(.13, -.62, 0, 4, 0), foot_R=(-.13, .26, 0, -28, 34), hand=(8, -20, .97), blade=(2, -10, 0), elbow_R=(36,), on=(1,), elbow_L=(36,))
    sunk = P(chop, loc=(0, -.18, -.30), hips=(18, 0, -2), spine=(17, 0, 4), chest=(18, 0, 4), look=(0, -16), hand=(10, -48, .92), blade=(3, -40, 0))
    atk3 = [(0, open_), (2.2, P(over, loc=(0, -.06, -.06), foot_L=(.13, -.20, .10, 6, 24), foot_R=(-.13, -.34, 0, -14, 10), hand=(-40, 62, .92), blade=(-60, 100, -20), on=(.4,))), (4.2, over), (5.0, P(over, loc=(0, -.09, .04), blade=(-6, 142, 0), foot_L=(.12, -.48, .22, 0, 4))), (6.1, P(chop, loc=(0, -.14, -.10), spine=(2, 0, 0), chest=(0, 0, 0), foot_L=(.13, -.60, .08, 2, -8), hand=(2, 34, .97), blade=(-2, 70, 0), look=(0, -9))),
            (7, chop), (8.2, sunk), (11, P(sunk, loc=(0, -.17, -.285), blade=(3, -37, 0))), (15, P(REST, on=(.5,), loc=(0, -.08, -.16), foot_L=(.13, -.46, 0, 6, 0), foot_R=(-.15, .24, .03, -34, 22), hips=(8, 0, -14), hand=(-14, -54, .90), blade=(-6, -34, 0))), (20, REST)]
    draw = P(REST, loc=(-.02, .09, -.18), hips=(4, 0, -40), spine=(2, 0, -14), chest=(2, 0, -16), look=(4, -3), foot_L=(.12, -.34, .03, 2, -6), foot_R=(-.155, .22, 0, -48, 4), hand=(-34, -56, .56), blade=(4, 1, 88), elbow_R=(34,), on=(0,), off=(-8, -4, .98), palm=(-30, 0, 0), elbow_L=(40,))
    pierce = P(REST, loc=(0, -.27, -.25), hips=(10, 0, 8), spine=(8, 0, 14), chest=(6, 0, 20), look=(-2, -4), foot_L=(.13, -.74, 0, 2, 0), foot_R=(-.14, .34, 0, -34, 42), knee_L=(4,), knee_R=(-4,), hand=(6, 0, 1.0), blade=(0, 1, 88), elbow_R=(34,), off=(150, -22, .97), palm=(0, 0, 0), elbow_L=(36,))
    atk4 = [(0, P(sunk, on=(.6,))), (1.6, P(draw, loc=(-.01, .0, -.20), hips=(8, 0, -24), hand=(-14, -54, .70), blade=(6, -16, 60), foot_L=(.12, -.46, .02, 2, 0))), (3.4, draw), (4.6, P(draw, loc=(-.01, .03, -.20), hips=(6, 0, -30), foot_L=(.12, -.48, .07, 2, -8), off=(34, -34, .74))), (6, P(pierce, off=(112, -44, .84))), (7.4, P(pierce, loc=(0, -.285, -.255), hips=(11, 0, 11), hand=(7, 1, 1.0))), (13, P(pierce, loc=(0, -.265, -.245))),
            (17.5, P(REST, loc=(0, -.09, -.16), hips=(6, 0, -8), foot_L=(.13, -.44, .02, 4, 0), foot_R=(-.15, .22, .02, -36, 22), hand=(-28, -44, .92), blade=(-10, -24, 40), off=(60, -50, .88))), (22, REST)]
    return dict(atk1=play(atk1), atk2=play(atk2), atk3=play(atk3, .6), atk4=play(atk4))


# ---------------------------------------------------------------- the great blade
def ride(t=0, n=64, k=1.0):
    """It lies back over the sword shoulder, close to the neck, both hands low on the grip."""
    b = lambda by: wave(t, n, by) * k
    return dict(turn=(0,), loc=(-.012, .015, -.085 + .008 * b(0)), hips=(3, 0, -24), spine=(1 - .8 * b(.06), 0, 4), chest=(4 - 1.8 * b(.12), 0, 4), look=(2 + .6 * b(.3), -5 + .8 * b(.2)), foot_L=(.14, -.29, 0, 10, 0), foot_R=(-.165, .16, 0, -42, 4), knee_L=(8,), knee_R=(-14,),
                hand=(0 + .6 * b(.2), -34 + 1.4 * b(.18), .60), blade=(-164 + .8 * b(.25), 50 + 1.6 * b(.24), 180), elbow_R=(52,), on=(1,), at=(-.25,), off=(20, -40, .7), palm=(0, 0, 0), elbow_L=(34,), air=(0,))


def cleaver():
    H = ride(); wide = dict(foot_L=(.17, -.40, 0, 14, 0), foot_R=(-.19, .24, 0, -46, 6))
    wind = P(H, wide, loc=(-.05, .11, -.21), hips=(6, 0, -48), spine=(6, 0, -18), chest=(8, -4, -20), look=(6, -4), foot_L=(.15, -.34, .05, 4, -6), hand=(-84, -26, .86), blade=(-176, 6, 90), elbow_R=(56,), at=(-.24,))
    hew = P(H, LUNGE, loc=(.02, -.13, -.25), hips=(9, 0, 6), spine=(8, 0, 10), chest=(9, 5, 14), look=(-2, -5), foot_L=(.17, -.58, 0, 10, 0), foot_R=(-.17, .32, 0, -40, 28), hand=(14, -26, .95), blade=(-14, -2, 90), elbow_R=(48,), at=(-.24,))
    past = P(hew, loc=(.03, -.14, -.25), hips=(9, 0, 22), spine=(8, 0, 16), chest=(10, 6, 24), hand=(44, -24, .90), blade=(76, 3, 90), look=(-2, -5))
    swept = P(past, loc=(.035, -.12, -.235), hips=(8, 0, 28), chest=(10, 5, 29), hand=(56, -24, .80), blade=(122, 9, 90), foot_R=(-.15, .28, 0, -26, 40))
    h1 = [(0, H), (3, P(H, loc=(-.03, .06, -.13), hips=(4, 0, -34), hand=(-34, -30, .72), blade=(-166, 38, 140))), (6.6, wind), (8.3, P(wind, loc=(-.02, .02, -.235), hips=(8, 0, -28), spine=(7, 0, -10), chest=(8, 0, -14), foot_L=(.17, -.50, .06, 8, -8), hand=(-62, -26, .94), blade=(-122, 3, 90))), (10, hew), (11.5, past), (14, swept), (15.5, P(swept, blade=(126, 11, 90))), (18.3, P(swept, loc=(.02, -.07, -.19), hips=(6, 0, 12), chest=(8, 2, 20), hand=(16, -12, .94), blade=(140, 58, 120))),
          (21, P(H, loc=(0, -.02, -.15), foot_R=(-.17, .22, .03, -40, 18), foot_L=(.15, -.40, 0, 10, 0), hips=(5, 0, -4), chest=(6, 0, 12), hand=(-6, -26, .74), blade=(200, 84, 165))), (26, P(H, blade=(196, 50, 180)))]
    # The body goes round first and drags the blade; the edge comes through at frame 9.
    spin = dict(loc=(0, -.05, -.20), hips=(6, 0, 0), spine=(5, 0, 8), chest=(6, 0, 12), look=(30, -5), foot_L=(.16, -.16, 0, 20, 24), foot_R=(-.17, .16, .03, -20, 26), knee_L=(6,), knee_R=(-6,), hand=(-24, -20, .98), elbow_R=(48,), on=(1,), at=(-.24,), elbow_L=(34,), off=(20, -40, .7), palm=(0, 0, 0), air=(1,))
    h2 = [(0, P(swept, turn=(0,), blade=(122, 9, 90))), (2.4, P(spin, turn=(74,), hand=(10, -20, .92), blade=(56, 4, 90), foot_R=(-.17, .10, .08, -10, 20))), (4.6, P(spin, turn=(178,), blade=(-34, 0, 90), foot_L=(.16, -.10, .05, 24, 24))), (7, P(spin, turn=(286,), blade=(-46, -2, 90), look=(34, -5), foot_R=(-.17, .20, 0, -24, 30), foot_L=(.17, -.34, .06, 14, -4))),
          (9, P(hew, turn=(360,), hips=(8, 0, 2), blade=(-6, -2, 90), hand=(10, -24, .96), air=(1,))), (10.6, P(past, turn=(364,), air=(0,))), (13.4, P(swept, turn=(364,))), (15.8, P(swept, turn=(364,), blade=(128, 12, 90))), (19, P(swept, turn=(362,), loc=(.02, -.07, -.19), hips=(6, 0, 12), chest=(8, 2, 20), hand=(16, -12, .94), blade=(140, 58, 120))),
          (22, P(H, turn=(360,), loc=(0, -.02, -.15), foot_R=(-.17, .22, .03, -40, 18), foot_L=(.15, -.40, 0, 10, 0), hips=(5, 0, -4), chest=(6, 0, 12), hand=(-6, -26, .74), blade=(200, 84, 165))), (28, P(H, turn=(360,), blade=(196, 50, 180)))]
    # A leap: he gathers under it, hangs with the blade behind his back, and comes down with it.
    crouch = P(H, loc=(0, .02, -.34), hips=(16, 0, -12), spine=(14, 0, -2), chest=(14, 0, -4), look=(0, 2), foot_L=(.15, -.30, 0, 10, 0), foot_R=(-.17, .14, 0, -34, 26), hand=(28, -12, .88), blade=(138, 60, 150))
    hang = P(H, loc=(0, -.08, .33), hips=(-6, 0, -8), spine=(-10, 0, -2), chest=(-16, 0, -2), look=(0, -16), foot_L=(.14, -.22, .52, 0, 34), foot_R=(-.14, .34, .40, -10, 70), hand=(-2, 74, .92), blade=(176, 34, 180), elbow_R=(58,), elbow_L=(58,), at=(-.24,), air=(1,))
    slam = P(H, loc=(0, -.20, -.33), hips=(20, 0, -4), spine=(16, 0, 2), chest=(18, 0, 2), look=(0, -8), foot_L=(.17, -.58, 0, 10, 0), foot_R=(-.18, .22, 0, -38, 34), hand=(12, -34, .97), blade=(180, 197, 180), elbow_R=(40,), elbow_L=(40,), at=(-.24,))
    h3 = [(0, P(swept, blade=(122, 9, 90))), (4.6, crouch), (8.4, P(hang, loc=(0, -.04, .10), foot_L=(.14, -.30, .12, 4, 48), foot_R=(-.15, .16, .06, -24, 62), hand=(2, 56, .90), blade=(172, 52, 180), hips=(2, 0, -10), chest=(-6, 0, -4))), (11.4, hang), (13.6, P(hang, loc=(0, -.12, .30), blade=(177, 28, 180), foot_L=(.15, -.46, .44, 4, 10))),
          (15.6, P(hang, loc=(0, -.17, -.02), hips=(6, 0, -6), spine=(4, 0, 0), chest=(0, 0, 0), foot_L=(.17, -.58, .12, 10, -6), foot_R=(-.17, .24, .16, -26, 48), hand=(4, 30, .97), blade=(179, 100, 180))), (17, slam), (18.4, P(slam, loc=(0, -.21, -.375), chest=(21, 0, 2), blade=(180, 200, 180))), (25, P(slam, loc=(0, -.20, -.36), blade=(180, 199, 180))),
          (32, P(H, loc=(-.02, -.02, -.19), hips=(8, 0, -14), foot_L=(.15, -.42, 0, 10, 0), foot_R=(-.17, .20, .02, -40, 18), hand=(10, -30, .72), blade=(188, 120, 180))), (40, P(H, blade=(196, 50, 180)))]
    return dict(h_atk1=play(h1), h_atk2=play(h2, .5), h_atk3=play(h3, .6))


# ---------------------------------------------------------------- the spear
def level(t=0, n=56, k=1.0):
    """Side on, the point at the foe's chest: the left hand leads and guides, the right holds the shaft at the hip."""
    b = lambda by: wave(t, n, by) * k
    return dict(turn=(0,), loc=(-.01, .03, -.12 + .008 * b(0)), hips=(4, 0, -36), spine=(3 - .6 * b(.06), 0, -4), chest=(5 - 1.4 * b(.12), 0, 0), look=(4 + .6 * b(.3), -5 + .7 * b(.22)), foot_L=(.12, -.36, 0, 2, 0), foot_R=(-.16, .22, 0, -52, 0), knee_L=(4,), knee_R=(-16,),
                hand=(-112 + .8 * b(.2), -50 + 1.4 * b(.18), .72), blade=(20 + .7 * b(.3), 2 + 1.2 * b(.28), 0), elbow_R=(46,), on=(1,), at=(.40,), off=(20, -30, .8), palm=(0, 0, 0), elbow_L=(18,), air=(0,))


def spear():
    H = level()
    pull = P(H, loc=(-.03, .10, -.18), hips=(4, 0, -48), spine=(2, 0, -10), chest=(3, 0, -10), look=(6, -4), foot_L=(.12, -.34, .03, 0, -4), hand=(-66, -56, .62), blade=(13, 3, 0), at=(.56,), elbow_R=(70,))
    dart = P(H, LUNGE, loc=(0, -.27, -.23), hips=(9, 0, -26), spine=(6, 0, -4), chest=(5, 0, -8), look=(2, -4), foot_L=(.12, -.72, 0, 2, 0), foot_R=(-.15, .30, 0, -44, 36), hand=(-16, -20, .98), blade=(4, 2, 0), at=(.17,), elbow_R=(40,), elbow_L=(24,))
    p1 = [(0, H), (2.6, pull), (4, P(pull, loc=(-.01, -.04, -.21), hips=(6, 0, -26), spine=(4, 0, 0), chest=(4, 0, 2), foot_L=(.12, -.58, .06, 0, -8), hand=(-40, -44, .76), blade=(7, 2, 0), at=(.24,))), (5, dart), (6, P(dart, loc=(0, -.285, -.235), hips=(9, 0, -23))), (8.8, P(dart, loc=(0, -.275, -.23))), (13, P(H, loc=(-.01, -.06, -.16), hips=(6, 0, -26), foot_L=(.12, -.48, .02, 2, 0), hand=(-86, -48, .72), blade=(14, 2, 0), at=(.22,))), (17, H)]
    pass_ = dict(foot_L=(.13, -.16, 0, 22, 26), foot_R=(-.12, -.66, 0, -4, 0), knee_L=(8,), knee_R=(-2,))
    high = P(H, pass_, loc=(0, -.24, -.17), hips=(6, 0, 4), spine=(2, 0, 10), chest=(-2, 0, 14), look=(-2, 0), hand=(-9, 3, 1.0), blade=(3, 2, 0), at=(.10,), on=(0,), off=(128, -34, .92), elbow_R=(36,), elbow_L=(40,))
    p2 = [(0, dart), (2.6, P(pull, loc=(-.02, -.08, -.20), foot_L=(.13, -.46, 0, 10, 6), foot_R=(-.14, .06, .08, -30, 24), hand=(-56, -36, .56), blade=(10, 6, 0), at=(.44,))), (4, P(pull, pass_, loc=(-.01, -.17, -.19), hips=(5, 0, -20), spine=(3, 0, 0), chest=(1, 0, 4), foot_R=(-.12, -.50, .07, -8, -6), foot_L=(.13, -.24, 0, 18, 14), hand=(-46, -30, .72), blade=(6, 5, 0), at=(.16,), on=(.5,), off=(44, -42, .8))), (5, P(high, off=(88, -42, .88))), (6.2, P(high, loc=(0, -.255, -.17), hips=(6, 0, 8))), (8.8, P(high, loc=(0, -.245, -.168))),
          (13, P(H, loc=(-.01, -.05, -.16), hips=(5, 0, -26), foot_L=(.13, -.28, .05, 6, 2), foot_R=(-.15, -.04, 0, -34, 18), hand=(-86, -44, .72), blade=(14, 3, 0), at=(.22,))), (17, H)]
    back = P(H, loc=(-.04, .02, -.22), hips=(6, 0, -52), spine=(5, 0, -18), chest=(6, -3, -20), look=(8, -4), foot_L=(.14, -.32, .04, 4, -4), foot_R=(-.17, .16, 0, -50, 4), hand=(-86, -34, .86), blade=(-128, 4, 90), at=(-.26,), elbow_R=(50,), elbow_L=(36,))
    mow = P(H, LUNGE, loc=(.01, -.14, -.23), hips=(8, 0, 6), spine=(7, 0, 12), chest=(8, 4, 16), look=(-2, -5), foot_L=(.16, -.56, 0, 8, 0), foot_R=(-.16, .34, 0, -40, 28), hand=(6, -22, .97), blade=(-8, 1, 90), at=(-.26,), elbow_R=(46,), elbow_L=(40,))
    mown = P(mow, loc=(.02, -.13, -.215), hips=(8, 0, 24), spine=(7, 0, 18), chest=(9, 5, 28), hand=(50, -24, .86), blade=(92, 6, 90))
    p3 = [(0, high), (3, P(back, loc=(-.02, -.08, -.19), hips=(6, 0, -30), foot_L=(.14, -.24, .07, 12, 10), foot_R=(-.15, -.20, 0, -30, 16), hand=(-32, -12, .99), blade=(-60, 10, 60), at=(-.22,), on=(.1,))), (5, back), (6.7, P(back, mow, loc=(-.01, -.06, -.23), hips=(7, 0, -24), spine=(6, 0, -4), chest=(7, 0, -6), foot_L=(.16, -.48, .05, 8, -8), hand=(-50, -26, .95), blade=(-82, 2, 90))), (8, mow), (9.4, P(mown, hips=(8, 0, 18), hand=(34, -22, .93), blade=(56, 3, 90))), (11.6, mown), (13, P(mown, blade=(97, 7, 90))),
          (17.5, P(H, loc=(-.01, -.03, -.16), hips=(6, 0, -18), foot_L=(.13, -.44, 0, 4, 0), foot_R=(-.16, .24, .03, -46, 16), hand=(-50, -40, .76), blade=(46, 4, 40), at=(.12,))), (22, H)]
    low_ = P(H, loc=(-.02, .06, -.34), hips=(12, 0, -44), spine=(8, 0, -10), chest=(8, 0, -8), look=(6, 0), foot_L=(.13, -.32, 0, 4, 0), foot_R=(-.16, .20, 0, -48, 20), hand=(-64, -50, .62), blade=(12, 5, 0), at=(.54,), elbow_R=(66,))
    stab = P(dart, on=(0,), hips=(11, 0, 4), spine=(7, 0, 10), chest=(5, 0, 14), hand=(-10, -12, 1.0), blade=(3, -4, 0), off=(130, -30, .93), elbow_L=(40,)); leap = P(stab, loc=(0, -.30, .14), hips=(16, 0, 6), spine=(8, 0, 10), chest=(4, 0, 15), look=(-2, -8), foot_L=(.11, -.62, .24, 0, -6), foot_R=(-.12, .52, .34, -16, 74), hand=(-9, -5, 1.0), blade=(2, -8, 0), air=(1,))
    p4 = [(0, mown), (2.6, P(low_, loc=(-.02, .02, -.26), hips=(9, 0, -18), hand=(-96, -34, .66), blade=(40, 6, 40), at=(.20,), foot_L=(.14, -.44, .03, 4, 0))), (5, low_), (7.2, P(leap, loc=(-.01, -.14, .04), hips=(10, 0, -26), spine=(5, 0, 0), chest=(3, 0, 2), foot_L=(.12, -.46, .24, 0, 10), foot_R=(-.14, .34, .10, -30, 66), hand=(-52, -44, .70), blade=(6, -2, 0), at=(.20,), on=(.7,), off=(50, -36, .8))), (9, leap), (11.4, P(stab, loc=(0, -.32, -.27), foot_L=(.12, -.76, 0, 2, 0), foot_R=(-.14, .30, 0, -34, 46))),
          (17, P(stab, loc=(0, -.31, -.285), foot_L=(.12, -.76, 0, 2, 0), foot_R=(-.14, .30, 0, -34, 46), blade=(3, -3, 0))), (22.5, P(H, loc=(-.01, -.08, -.17), hips=(6, 0, -24), foot_L=(.12, -.50, .02, 2, 0), foot_R=(-.15, .24, .02, -48, 20), hand=(-86, -48, .72), blade=(14, 2, 0), at=(.22,))), (28, H)]
    return dict(p_atk1=play(p1), p_atk2=play(p2), p_atk3=play(p3), p_atk4=play(p4, .5))


# ---------------------------------------------------------------- spells, taking a ring, and the rest
def arts():
    guard = dict(hand=(-104, -46, .95), blade=(-128, -26, 130), elbow_R=(40,))
    draw = P(REST, loc=(-.02, .05, -.12), hips=(4, 0, -34), spine=(2, 0, -14), chest=(4, 0, -16), look=(6, -3), off=(-40, -16, .52), palm=(-30, 0, 0), elbow_L=(66,), hand=(-80, -50, .95), blade=(-88, -28, 70))
    push = P(REST, guard, loc=(.01, -.10, -.14), hips=(6, 0, 10), spine=(4, 0, 14), chest=(4, 0, 18), look=(-2, -3), foot_L=(.13, -.46, 0, 6, 0), foot_R=(-.15, .26, 0, -36, 24), off=(-2, 0, 1.0), palm=(-62, 0, 0), elbow_L=(40,))
    cast = play([(0, REST), (3, draw), (4.6, P(push, loc=(0, -.03, -.14), hips=(5, 0, -10), spine=(3, 0, 2), chest=(4, 0, 2), foot_L=(.13, -.42, .04, 6, -6), off=(-20, -6, .78), palm=(-48, 0, 0))), (6, push), (7.4, P(push, loc=(.01, -.115, -.145), hips=(6, 0, 13))), (11, P(push, loc=(.01, -.10, -.14))), (14, P(REST, loc=(0, -.03, -.10), off=(2, -30, .84), foot_L=(.13, -.38, .015, 6, 0))), (17, REST)])
    bend = P(REST, loc=(0, .01, -.24), hips=(12, 0, -10), spine=(14, 0, 2), chest=(16, 0, 2), look=(0, -14), foot_R=(-.16, .12, 0, -32, 16), hand=(22, -46, .70), blade=(-24, -52, 0), elbow_R=(50,), off=(-22, -46, .70), elbow_L=(50,))
    lift = P(REST, loc=(0, -.02, .055), hips=(-4, 0, -4), spine=(-7, 0, 0), chest=(-13, 0, 2), look=(0, 14), foot_L=(.13, -.16, 0, 8, 46), foot_R=(-.13, .05, 0, -22, 50), hand=(-66, 42, .97), blade=(-60, 74, 0), elbow_R=(34,), off=(66, 42, .97), palm=(-34, 0, 0), elbow_L=(34,))
    chain = play([(0, REST), (4.4, bend), (8, lift), (9.4, P(lift, loc=(0, -.02, .07), chest=(-15, 0, 2), hand=(-70, 46, .98), off=(70, 46, .98))), (18, P(lift, loc=(0, -.02, .05), hand=(-72, 40, .97), off=(72, 40, .97))), (22, P(REST, loc=(0, 0, -.09), hand=(-62, -24, .95), blade=(-44, -4, 0), off=(40, -26, .86))), (26, REST)], .5)
    # Down on the right knee, the left hand to the ground.
    kneel = P(REST, loc=(.02, -.02, -.47), hips=(12, 0, -8), spine=(16, 0, 4), chest=(16, 0, 10), look=(4, -34), foot_L=(.15, -.36, 0, 8, 0), foot_R=(-.13, .36, .0, -14, 64), knee_L=(10,), knee_R=(-4,), hand=(-76, -44, .90), blade=(-52, -18, 0), off=(-2, -58, .92), palm=(-10, 0, 0), elbow_L=(24,), air=(1,))
    reach = P(kneel, loc=(.03, -.05, -.49), spine=(20, 0, 8), chest=(20, 0, 14), look=(2, -40), off=(-6, -66, .99), palm=(-28, 0, 0))
    take = play([(0, REST), (4, P(kneel, loc=(.01, .0, -.26), hips=(9, 0, -14), spine=(9, 0, 4), chest=(10, 0, 6), look=(2, -22), foot_R=(-.14, .27, .0, -24, 40), off=(2, -52, .84))), (8, kneel), (12, reach), (14, P(reach, look=(0, -36))), (18, P(kneel, look=(0, -20), off=(-16, -36, .62), chest=(12, 0, 6))), (23, P(REST, loc=(.01, 0, -.20), hips=(8, 0, -16), foot_R=(-.15, .20, .0, -28, 28), off=(-6, -40, .64), air=(1,))), (28, REST)], .4)
    def sit(t):
        """Cross-legged in the air, the weapon across his knees."""
        b = lambda by: wave(t, 60, by)
        return dict(turn=(0,), loc=(0, 0, -.45 + .015 * b(.25)), hips=(-4, 0, 0), spine=(3 - .8 * b(.3), 0, 0), chest=(5 - 1.8 * b(.36), 0, 0), look=(0, -13 + b(.45)), foot_L=(-.17, -.205, .295 + .015 * b(.25), -72, 34), foot_R=(.17, -.285, .30 + .015 * b(.25), 72, 34), knee_L=(92,), knee_R=(-92,), air=(1,),
                    hand=(-26, -56 + b(.36), .90), blade=(74, -4 + .8 * b(.4), -70), elbow_R=(56,), on=(0,), at=(0,), off=(26, -56 + b(.36), .90), palm=(-36, 0, 0), elbow_L=(56,))
    def hang(t):
        """[ref 51.6 s] The spirit is out: the body hangs where it was left. Everything sways, nothing holds on."""
        b = lambda by, beats=1: wave(t, 72, by, beats)
        return dict(turn=(2 * b(.1),), loc=(.008 * b(.2), 0, .02 + .018 * b(0)), hips=(8 + b(.05), 2, -14), spine=(-6 - 1.2 * b(.08), 0, 3), chest=(-11 - 2 * b(.14), 1, 6), look=(8 + 2 * b(.3), 14 + 2.5 * b(.24)), foot_L=(.11, -.17 + .012 * b(.2), .15 + .012 * b(.1), 6, 44 + 3 * b(.3)), foot_R=(-.10, .10 + .014 * b(.26), .10 + .012 * b(.16), -20, 54 + 3 * b(.36)), knee_L=(6,), knee_R=(-6,), air=(1,),
                    hand=(-74 + 2 * b(.24), -48 + 3 * b(.2), .97), blade=(-46 + 3 * b(.34), -44 + 3 * b(.3), -70), elbow_R=(36,), on=(0,), at=(-.095,), off=(66 - 2 * b(.24), -46 + 3 * b(.22), .95), palm=(-10 + 4 * b(.34), 0, 0), elbow_L=(36,))
    def bench(t):
        """[ref 219 to 224 s] The climb is over: he sits on a bench, one foot drawn back, his weight on one hand, and looks up. Empty-handed."""
        b = lambda by, beats=1: wave(t, 96, by, beats)
        return dict(turn=(0,), loc=(0, .02, -.405 + .004 * b(.25)), hips=(4, 0, -6), spine=(5 - .8 * b(.3), 0, 3), chest=(7 - 2 * b(.36), 1, 6), look=(16 + 3 * b(.1), 17 + 1.5 * b(.45)), foot_L=(.14, -.60, 0, 14, 0), foot_R=(-.17, -.36, 0, -22, 26), knee_L=(6,), knee_R=(-10,), air=(1,),
                    hand=(-14, -55 + .8 * b(.36), .92), blade=(20, -34, -60), elbow_R=(48,), on=(0,), at=(0,), off=(72, -66 + .6 * b(.36), .93), palm=(-46, 0, 0), elbow_L=(30,))
    struck = P(REST, loc=(.01, .10, -.13), hips=(-4, 0, -4), spine=(-10, 0, 12), chest=(-16, 4, 16), look=(16, 14), foot_R=(-.17, .30, 0, -38, 4), foot_L=(.13, -.26, 0, 8, -10), hand=(-82, -22, .93), blade=(-62, -8, 0), off=(64, -14, .88), palm=(-20, 0, 0), elbow_L=(44,), elbow_R=(44,))
    hit = play([(0, REST), (1.8, struck), (3.6, P(struck, loc=(.01, .115, -.16), spine=(2, 0, 8), chest=(8, 2, 10), look=(6, -16), hand=(-74, -40, .92), blade=(-54, -28, 0), off=(40, -40, .80))), (6.5, P(REST, loc=(.005, .06, -.12), foot_R=(-.16, .22, .02, -36, 10), chest=(8, 0, 8), look=(2, -9))), (10, REST)], .3)
    # His knees give, he hangs on for a moment, then goes down on his face, the sword arm out in front.
    knees = dict(foot_L=(.13, .34, 0, 6, 74), foot_R=(-.14, .40, 0, -10, 76), knee_L=(6,), knee_R=(-6,), air=(1,))
    prone = P(knees, loc=(.02, -.34, -.850), hips=(83, 6, 10), spine=(2, 0, 4), chest=(-1, 0, 4), look=(52, -72), foot_L=(.21, .62, .015, 30, 84), foot_R=(-.13, .70, .015, -14, 84), knee_L=(38,), knee_R=(-22,), hand=(-24, -8, .97), blade=(-10, 0, -40), elbow_R=(88,), off=(58, -6, .90), palm=(0, 0, 0), elbow_L=(88,), on=(0,), turn=(0,), at=(-.095,))
    death = play([(0, P(struck, turn=(0,))), (4, P(struck, loc=(.01, .06, -.26), hips=(4, 0, -2), spine=(4, 0, 6), chest=(12, 0, 8), look=(4, -24), foot_L=(.13, -.10, 0, 6, 30), foot_R=(-.15, .28, 0, -24, 40), hand=(-70, -46, .92), blade=(-60, -40, 0), off=(40, -48, .80), air=(1,))),
                  (9, P(knees, loc=(.0, .02, -.50), hips=(6, 0, 0), spine=(10, 0, 4), chest=(18, 0, 6), look=(2, -38), hand=(-58, -58, .94), blade=(-46, -18, 0), off=(40, -60, .92), elbow_R=(34,), elbow_L=(34,))), (12.5, P(knees, loc=(.0, .0, -.51), hips=(12, 0, 0), spine=(14, 0, 4), chest=(20, 0, 6), look=(4, -44), hand=(-54, -58, .94), blade=(-42, -16, 0), off=(40, -60, .92))),
                  (18, P(prone, loc=(.01, -.24, -.72), hips=(58, 3, 6), foot_L=(.16, .50, 0, 16, 82), foot_R=(-.14, .56, 0, -12, 82), look=(28, -62), hand=(-30, -30, .97), blade=(-20, -8, -30))), (21, prone), (22.4, P(prone, loc=(.02, -.345, -.838), hips=(81, 6, 10))), (24, prone), (26, prone)], .3)
    return dict(cast=cast, chain_cast=chain, take=take, meditate=sit, sense=hang, rest=bench, hit=hit, death=death)


def table():
    out = dict(idle=lambda t: low(t), h_idle=lambda t: ride(t), p_idle=lambda t: level(t), run=with_sword, h_run=with_blade, p_run=with_spear, dash=dash(), parry=parry()); out.update(sword()); out.update(cleaver()); out.update(spear()); out.update(arts()); return out


# ---------------------------------------------------------------- wide sleeves: they hang from the forearm and lag behind it
def hang_sleeves(frames, loop, dt):
    """Turns of sleeve_L and sleeve_R for solved frames: a damped pendulum per arm, limited so that the cloth stays on its own side of the arm."""
    out = [{} for _ in frames]
    for s, k in (('L', 1), ('R', -1)):
        rest = (Vector((.33 * k, .06, .70)) - HEAD['sleeve_' + s]).normalized(); tip = vel = None; n = len(frames); passes = 3 if loop else 1; order = [i for _ in range(passes) for i in range(n - (1 if loop else 0))] + ([0] if loop else []); prev = None
        for step, i in enumerate(order):
            G, Q = frames[i]; F = G['forearm_' + s]; root = Q['forearm_' + s] + F @ (HEAD['sleeve_' + s] - HEAD['forearm_' + s]); held = (F @ rest).normalized(); want = (Vector((0, 0, -1)) * .80 + held * .45).normalized()
            if tip is None: tip = root + want * .29; vel = Vector(); prev = root
            for _ in range(4):
                h = dt / 4; vel += ((root + want * .29 - tip) * 260 - vel * 17) * h; tip = tip + vel * h
            d = (tip - root).normalized(); a = held.angle(d); d = held.slerp(d, min(1, rad(62) / a)) if a > 1e-4 else d
            tip = root + d * .29
            if step >= len(order) - n: out[i if step < len(order) - 1 or not loop else n - 1]['sleeve_' + s] = held.rotation_difference(d).to_matrix() @ F
    return out


# ---------------------------------------------------------------- into the file
RATE = 2                                                                         # samples per frame: a cut turns 60 degrees in a thirtieth of a second
LOOPS = ('idle', 'run', 'h_idle', 'h_run', 'p_idle', 'p_run', 'meditate', 'sense', 'rest')
BONES = R.ORDER + ['sleeve_L', 'sleeve_R']


def solved(name, f, end, rate=RATE):
    notes, frames = {}, []
    for i in range(end * rate + 1):
        t = i / rate
        def note(k, v): notes[k] = max(notes.get(k, (0, 0)), (round(v, 3), t))
        frames.append(solve(f(t), note))
    for (G, _), more in zip(frames, hang_sleeves(frames, name in LOOPS, 1 / (R.FPS * rate))): G.update(more)
    return frames, notes


def bake(arm):
    """Key the hero's clips on the rig. Lengths and strike frames are those of rig.py: damage hangs on them."""
    scene = bpy.context.scene; scene.render.fps = R.FPS * RATE; rest = {b.name: b.matrix_local.to_3x3() for b in arm.data.bones}; ad = arm.animation_data_create(); meta, old, new, report = {}, R.clips(), table(), {}
    assert sorted(new) == sorted(R.HERO), set(new) ^ set(R.HERO)
    for name in R.HERO:
        keys, hit = old[name]; end = keys[-1][0]; frames, report[name] = solved(name, new[name], end); act = bpy.data.actions.new(name); ad.action = act; prev = {}
        for bn in BONES: arm.pose.bones[bn].rotation_mode = 'QUATERNION'
        for i, (G, Q) in enumerate(frames):
            for bn in BONES:
                pb = arm.pose.bones[bn]; r = rest[bn]; par = G.get(PARENT[bn]); D = G[bn] if par is None else par.transposed() @ G[bn]; q = (r.transposed() @ D @ r).to_quaternion()
                if bn in prev and prev[bn].dot(q) < 0: q.negate()
                prev[bn] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=i)
            pb = arm.pose.bones['hips']; pb.location = rest['hips'].transposed() @ (Q['hips'] - HEAD['hips']); pb.keyframe_insert('location', frame=i)
        for fc in curves(act):
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
        slot = getattr(ad, 'action_slot', None); ad.action = None; tr = ad.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act)
        if slot is not None and hasattr(st, 'action_slot') and st.action_slot is None: st.action_slot = act.slots[0]
        meta[name] = {'duration': end / R.FPS, 'hit': None if hit is None else hit / R.FPS}
    for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    return meta, report


def curves(act):
    if hasattr(act, 'fcurves') and act.fcurves: return act.fcurves
    return [fc for layer in act.layers for strip in layer.strips for bag in strip.channelbags for fc in bag.fcurves]
