"""The moves of everyone but the hero: the shared skeleton with no body on it. Soldiers, the captain, the old man and Cheng Ying are bound to the same bones, so one file serves them all."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import rig as R

reset(3)
arm = R.make_rig('rig')
clips = R.bake_actions(arm, R.FOES)
export('moves', dict(kind='moves', tris=0, clips=clips), anims=True)
