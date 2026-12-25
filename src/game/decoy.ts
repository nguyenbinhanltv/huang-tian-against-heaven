import * as THREE from 'three';
import type { Foe } from './enemies';
import { PAL } from './fx';
import type { Game } from './Game';
import { Ghosts } from './humanoid';
import { DECOY } from './tuning';
import { col, hyp, wrapAngle } from './util';

const A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), VEIL = col('#8fa4ff', 2.1);

/** [ours] What the duel leaves him: whoever has beaten the sword of which only the shadow is seen can part from his own. On the climbs after it, a dash leaves a false shadow where it began. The host looks to it instead of to him until one of them has struck it, and that one stands open. The master of shadows himself is not taken in, nor is a beast, which goes by scent, nor whoever has his place in a drill. */
export class Decoy {
  /** Won in the duel, and kept until a new climb is begun from the foot of the mountain. */ own = false; at = new THREE.Vector3(); /** How many he has left, and how many were struck. */ left = 0; taken = 0; private t: number = DECOY.secs; private rest = 0; private ghosts: Ghosts;
  constructor(private g: Game) { this.ghosts = new Ghosts(g.player.h, g.kit, g.res, 1); this.ghosts.group.name = 'decoy'; g.scene.add(this.ghosts.group); }
  get alive() { return this.t < DECOY.secs; }
  /** The dash begins: his shadow stays. */
  leave() {
    const g = this.g, p = g.player; if (!this.own || this.rest > 0 || !g.inFight || g.stage === 'boss' || g.lesson.on) return; this.rest = DECOY.rest; this.t = 0; this.left++; this.at.copy(p.pos).setY(0); this.ghosts.spawn(p.h, VEIL, DECOY.secs, undefined, 0.3);
    g.fx.decals.add('rune', this.at.x, this.at.z, 0.95, PAL.violetSoft, DECOY.secs, { alpha: 0.7 }); g.fx.streaks.glow(A.copy(this.at).setY(1.1), 1.1, PAL.violetSoft, 0.25);
  }
  /** Whether this one takes the shadow for the man. */
  fools(f: Foe) { const d = this.g.drill; return this.alive && !f.temper && f.st !== 'rank' && !(d.on && d.has(f)); }
  /** Where he is, as far as this one can tell. */
  seen(f: Foe) { return this.fools(f) ? this.at : this.g.player.pos; }
  /** A blow of his has come down at `yaw`, `reach` metres far and `half` to each side: was it the shadow that it met? */
  met(f: Foe, yaw: number, reach: number, half: number) { if (!this.fools(f)) return; const x = this.at.x - f.pos.x, z = this.at.z - f.pos.z; if (hyp(x, z) < reach && Math.abs(wrapAngle(Math.atan2(x, z) - yaw)) < half) this.struck(f); }
  struck(f: Foe | null) {
    if (!this.alive) return; const g = this.g; this.t = DECOY.secs; this.taken++; this.ghosts.clear(); A.copy(this.at).setY(1.1); g.fx.parts.emit({ n: 34, at: A, spread: 0.45, dir: UP, cone: 1.5, speed: [1, 5], size: [0.05, 0.16], life: [0.35, 0.9], color: PAL.violetSoft, color2: PAL.violet, shape: 'petal', stretch: 1.6, drag: 3 }); g.fx.decals.add('shock', this.at.x, this.at.z, 2, PAL.violetSoft, 0.4); g.fx.streaks.star(A, 1.3, PAL.violetSoft, 0.2); g.sound.play('unweave', 0, this.at);
    if (f?.alive) { f.openT = Math.max(f.openT, DECOY.open); f.stunT = Math.max(f.stunT, f.elite ? DECOY.daze / 2 : DECOY.daze); } if (g.player.state !== 'dead') g.player.addCharge(DECOY.charge);
  }
  update(dt: number) {
    if (dt <= 0) return; this.rest -= dt; this.ghosts.update(dt); if (!this.alive) return; this.t += dt; for (const s of this.g.shots.list) if (s.hostile && s.dmg > 0 && !s.gone && hyp(s.p.x - this.at.x, s.p.z - this.at.z) < DECOY.r && s.p.y < 2.4) { s.gone = true; this.struck((s.owner as Foe | null) ?? null); return; }
  }
  clear() { this.t = DECOY.secs; this.rest = 0; this.ghosts.clear(); }
}
