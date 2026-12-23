"""Where the joints of the painted hero lie, and how his arms-out shape is brought to the skeleton of the game. Shared by intake.py and hero.py.

The clips turn bones away from the rest pose of rig.py, whose arms hang. The painted mesh stands with its arms out. It is not posed anew: the file keeps it as it is and the bind matrices of the skin
carry the turn instead (`D`: arms-out space -> rest pose, one rigid move per bone), so a raised arm is as clean as a hanging one. build-assets.mjs multiplies D into the skin."""
from mathutils import Vector, Matrix

# Measured on the mesh in metres, his left side; the right side is the mirror image.
J = dict(upperarm=(.178, .017, 1.472), forearm=(.4265, .027, 1.4576), hand=(.684, .015, 1.4436), knuckle=(.781, .010, 1.4397), thigh=(.105, -.005, .96), shin=(.150, .005, .52), foot=(.175, .018, .095),
         thumb_proximal=(.707, -.025, 1.424), thumb_intermediate=(.7535, -.051, 1.411), thumb_distal=(.787, -.062, 1.4008),
         index_proximal=(.774, -.019, 1.437), index_intermediate=(.831, -.0215, 1.4267), index_distal=(.865, -.0215, 1.420), middle_proximal=(.781, .0096, 1.4397), middle_intermediate=(.840, .0096, 1.4306), middle_distal=(.8726, .0096, 1.4245),
         ring_proximal=(.774, .033, 1.437), ring_intermediate=(.831, .037, 1.428), ring_distal=(.865, .0395, 1.4225), little_proximal=(.7716, .055, 1.432), little_intermediate=(.8156, .064, 1.424), little_distal=(.839, .067, 1.420))
PALM = (.768, .018, 1.409)                                                       # middle of a hilt held in the hand
GRIP = dict(R=((68, 88, 50), ((.744, -.047, 1.392), (.772, -.043, 1.372), (.792, -.030, 1.366))), L=((34, 46, 26), ((.752, -.052, 1.404), (.783, -.061, 1.388), (.800, -.055, 1.374))))    # degrees for the three joints of a finger; for the thumb, where its joints and tip go
REST = dict(upperarm=(.19, 0, 1.46), forearm=(.27, 0, 1.19), hand=(.33, -.02, .94), palm=(.345, -.035, .87), thigh=(.10, 0, .96), shin=(.11, -.01, .52), foot=(.11, .02, .09))    # rig.py


def D():
    """One matrix per bone that is not the identity, in Blender axes."""
    out = {}
    for s, k in (('L', 1), ('R', -1)):
        j = lambda t: Vector((t[0] * k, t[1], t[2])); m = {n: j(p) for n, p in J.items()}; r = {n: j(p) for n, p in REST.items()}; palm = j(PALM)
        move = lambda a, da, b, db: Matrix.Translation(b) @ da.rotation_difference(db).to_matrix().to_4x4() @ Matrix.Translation(-a)
        out['hand_' + s] = move(palm, m['knuckle'] - m['hand'], r['palm'], Vector((.10 * k, -.05, -1))); wrist = out['hand_' + s] @ m['hand']
        out['upperarm_' + s] = move(m['upperarm'], m['forearm'] - m['upperarm'], r['upperarm'], r['forearm'] - r['upperarm']); out['forearm_' + s] = move(m['forearm'], m['hand'] - m['forearm'], r['forearm'], wrist - r['forearm'])
        out['thigh_' + s] = move(m['thigh'], m['shin'] - m['thigh'], r['thigh'], r['shin'] - r['thigh']); out['shin_' + s] = move(m['shin'], m['foot'] - m['shin'], r['shin'], r['foot'] - r['shin']); out['foot_' + s] = Matrix.Translation(r['foot'] - m['foot'])
    return out


# One picture for everything he wears: x, y, width, height of each piece in 0..1, y upwards as in Blender.
S = 2048
_px = dict(upper_body=(0, 0, 768, 768), lower_body=(768, 0, 768, 768), hair=(1536, 0, 512, 512), silver=(1536, 512, 512, 256), coat=(0, 768, 832, 1280), head=(832, 768, 640, 640), fur=(1472, 768, 576, 576), skirt=(832, 1408, 640, 640), tail=(1472, 1344, 288, 704), braid=(1760, 1344, 160, 704), indigo=(1920, 1344, 128, 384), red=(1920, 1728, 128, 80), gold=(1920, 1808, 128, 80), bone=(1920, 1888, 128, 160))
ATLAS = {k: (x / S, 1 - (y + h) / S, w / S, h / S) for k, (x, y, w, h) in _px.items()}
PIXELS = _px
