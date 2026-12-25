import * as THREE from 'three';
import type { Game } from './Game';
import { PAL } from './fx';
import { CREST as K } from './tuning';
import { hyp, wrapAngle } from './util';

const A = new THREE.Vector3();

/** [ref X-ExsgwHKQ8 70 s] A sweeping cut leaves a rim of pale light round the hero, thin as the skin of water and torn at its edge, that hangs in the air after the blade has gone.
 *  [ours] It takes more breath than he can hold: only with every charge full does the sweep of a combo leave one. While it hangs, whatever flies through it falls out of the air. */
export class Crest {
  /** The middle of it, a little before him. */ readonly pos = new THREE.Vector3(); /** Seconds left of what it can do. */ left = 0; /** How many it has cut down since the run began. */ cut = 0;
  private yaw = 0; private open = 0; private way = new THREE.Vector3();
  constructor(private g: Game) {}
  /** The blade goes round now: `f` is the way he looks, `hand` the side it goes to. */
  lay(f: THREE.Vector3, hand: number) {
    const g = this.g; this.way.copy(f); this.yaw = Math.atan2(f.x, f.z); this.open = K.open; this.left = K.open + K.hang; this.put(); g.fx.slashes.crest(this.pos, this.yaw, K.radius, K.span * hand, K.high, PAL.crest); g.sound.play('wave');
  }
  /** He is still on his way forward while it opens. */
  private put() { this.pos.copy(this.g.player.pos).addScaledVector(this.way, K.ahead); }
  /** Does something at `p` hang in it? Then it is done for. */
  meets(p: THREE.Vector3) {
    if (this.left <= 0 || p.y > K.tall) return false; const x = p.x - this.pos.x, z = p.z - this.pos.z, d = hyp(x, z); if (d > K.radius + K.deep || d < K.radius - K.deep * 2 || Math.abs(wrapAngle(Math.atan2(x, z) - this.yaw)) > K.span / 2) return false;
    const g = this.g; if (!this.cut++) g.hud.toast((W) => W.hud.crest, '#bff3ec'); g.fx.streaks.star(A.copy(p), 0.9, PAL.crest, 0.16); g.fx.parts.emit({ n: 9, at: p, spread: 0.08, speed: [1.5, 5], size: [0.05, 0.1], life: [0.2, 0.5], color: PAL.crest, color2: PAL.white, shape: 'spark', stretch: 2, grav: 5, drag: 1.5 }); g.sound.play('blade'); return true;
  }
  update(dt: number) { if (this.left <= 0) return; this.left -= dt; if (this.open > 0) { this.open -= dt; this.put(); } }
  clear() { this.left = this.open = this.cut = 0; }
}
