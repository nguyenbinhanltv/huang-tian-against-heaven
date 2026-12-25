import * as THREE from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { RIVER as K } from './tuning';
import { hyp, rng, wrapAngle } from './util';
import { course } from './vfx/torrent';

const P = new THREE.Vector3(), Q = new THREE.Vector2(), D = new THREE.Vector3();

/** [ref X-ExsgwHKQ8 144 s] A river of blue light comes down out of the sky to where the hero stands, with half a dozen soldiers in its way.
 *  [ours] It is what three swords in a row amount to: the third calls no swords of its own but the river they flow in. He leads it round once, from one side to the other, and whoever it meets is washed along; what flies through it is gone. */
export class River {
  on = false; /** Seconds since it was called. */ t = 0; /** How many it has struck. */ met = 0;
  private from = 0; private way = 1; private k = 1; private yaw = 0; private lag = 0; private seen = new Set<Target>(); private foot = new THREE.Vector3(); private spill = 0;
  constructor(private g: Game) {}
  /** What he does with his hands if he stands still. */
  get cue(): '' | 'up' | 'push' { return !this.on ? '' : this.t < K.gather ? 'up' : this.t < K.gather + K.sweep ? 'push' : ''; }
  /** `at`: the middle of what it is meant for. It goes round the way that carries them off the middle of the ground, to where there are walls and edges. */
  call(at: THREE.Vector3, power: number, way?: 1 | -1) {
    const g = this.g, p = g.player; this.end(); this.on = true; this.t = this.met = 0; this.k = power; D.copy(at).sub(p.pos).setY(0); if (D.lengthSq() < 0.04) p.forward(D); D.normalize(); const mid = Math.atan2(D.x, D.z); this.way = way ?? (D.z * at.x - D.x * at.z >= 0 ? 1 : -1); this.from = mid - (this.way * K.arc) / 2; this.yaw = this.from; this.lag = 0;
    this.stand(); g.fx.streaks.star(p.h.socket('talisman_L', P), 2.2, PAL.river, 0.26); g.fx.light(this.foot, PAL.river, 130, K.gather + K.sweep + 0.3); g.fx.decals.add('pool', p.pos.x, p.pos.z, 3.2, PAL.river, K.gather + K.sweep + 0.6); g.sound.play('swords'); g.rig.kick(0.08); g.rig.pull(K.back, K.gather + K.sweep);
  }
  private stand() { this.foot.copy(this.g.player.pos); }
  /** Which way it lies `d` metres from him. */
  private bears(d: number) { const s = Math.max(0, (d - 0.9) / 15); return this.yaw - this.lag * s * (1 + s); }
  /** Does it lie over `p` at this moment? */
  private over(p: THREE.Vector3) { const x = p.x - this.foot.x, z = p.z - this.foot.z, d = hyp(x, z); return d < K.reach && p.y < 3 && Math.abs(wrapAngle(Math.atan2(x, z) - this.bears(d))) * d < 0.9; }
  private strike(t: Target, x: number, z: number, d: number) {
    const g = this.g; this.seen.add(t); this.met++; const w = this.way; D.set((z / d) * w + (x / d) * 0.2, 0, (-x / d) * w + (z / d) * 0.2).normalize(); P.copy(t.pos).setY(1.1);
    g.fx.streaks.star(P, 0.9, PAL.river, 0.16); g.fx.parts.emit({ n: 16, at: P, dir: D, cone: 0.7, speed: [5, 14], size: [0.06, 0.13], life: [0.2, 0.55], color: PAL.white, color2: PAL.river, shape: 'shard', stretch: 3, drag: 2, grav: 6 }); g.rig.shake(0.16); g.sound.play(this.met === 1 ? 'heavy' : 'blade');
    t.takeHit({ dmg: K.dmg * this.k, dir: D.clone(), kind: 'spell', el: 'blade', heavy: true, knock: K.knock, ang: rng.range(-0.5, 0.5), tint: PAL.river, quiet: true }); // it does not stop for anybody, so neither does the clock
  }
  update(dt: number) {
    if (!this.on || dt <= 0) return; const g = this.g, was = this.yaw; this.t += dt; this.stand(); const T = this.t - K.gather, q = Math.min(1, Math.max(0, T / K.sweep)), e = q * q * (3 - 2 * q); this.yaw = this.from + this.way * K.arc * e; const speed = Math.abs(this.yaw - was) / dt; this.lag += (this.way * Math.min(K.trail, speed * 0.085) - this.lag) * Math.min(1, dt * 14);
    if (T >= 0 && T - dt < 0) { g.sound.play('wave'); g.sound.play('loose'); g.post.kick(0.3, 0.3); }
    if (T >= 0 && q < 1) { for (const t of g.targets()) { if (this.seen.has(t) || !t.alive) continue; const x = t.pos.x - this.foot.x, z = t.pos.z - this.foot.z, d = hyp(x, z) || 0.01, off = wrapAngle(Math.atan2(x, z) - this.from) * this.way; if (d < K.reach + t.radius && off > -0.35 && off < K.arc + 0.2 && off <= Math.max(0, (this.bears(d) - this.from) * this.way) + (t.radius + 0.35) / Math.max(1, d)) this.strike(t, x, z, d); }
      for (const s of g.shots.list) if (s.hostile && s.dmg > 0 && !s.gone && s.delay <= 0 && this.over(s.p)) { s.gone = true; g.fx.streaks.star(s.p, 0.9, PAL.river, 0.16); } }
    const over = T - K.sweep; g.fx.torrent.show(this.foot, this.yaw, this.lag, Math.max(-0.2, 1 - 1.2 * Math.min(1, this.t / K.gather) ** 1.6), Math.max(0, over / K.fade), dt); this.spray(dt, over > 0 ? 2 : 1); if (over >= K.fade) this.end();
  }
  /** Splinters off its edges: they fly the way the water goes, and off to the side it leaves behind. */
  private spray(dt: number, k: number) {
    const g = this.g; for (this.spill += dt * 150 * k; this.spill >= 1; this.spill--) { const s = rng.next() * 0.72; if (this.t < K.gather && s < 1 - this.t / K.gather) continue; course(s, Q); const a = this.bears(Q.x) - this.way * rng.range(0, 0.9 / (1.5 + Q.x)); P.set(this.foot.x + Math.sin(a) * Q.x, Q.y + rng.range(-0.3, 0.6), this.foot.z + Math.cos(a) * Q.x); D.set(-Math.sin(a) - Math.cos(a) * this.way * 0.7, rng.range(-0.1, 0.5), -Math.cos(a) + Math.sin(a) * this.way * 0.7).normalize(); g.fx.parts.emit({ n: 1, at: P, dir: D, cone: 0.35, speed: [4, 15], size: [0.05, 0.16], life: [0.25, 0.7], color: rng.next() < 0.3 ? PAL.white : PAL.river, color2: PAL.riverDeep, shape: rng.next() < 0.5 ? 'shard' : 'spark', stretch: 3.4, drag: 1.6, grav: 5 }); }
  }
  private end() { this.on = false; this.seen.clear(); this.spill = 0; this.g.fx?.torrent.clear(); }
  clear() { this.end(); }
}
