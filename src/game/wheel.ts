import * as THREE from 'three';
import type { Game } from './Game';
import { PAL } from './fx';
import { WHEEL as K } from './tuning';
import { hyp, rng, smooth, TAU } from './util';

const P = new THREE.Vector3(), Q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** [ref X-ExsgwHKQ8 141 s] A wheel of white mist turns on the ground, lightning webs all round it.
 *  [ours] It is what three thunders in a row amount to, and the river's counterpart: that one washes soldiers off, this one draws them in, round and round to its middle, strikes among them all the while, and ends in one great bolt on whoever is there. */
export class Wheel {
  on = false; /** Seconds since it was called. */ t = 0; /** Bolts that have come down in it. */ beat = 0; readonly at = new THREE.Vector3(); private k = 1; private flash = 0; private done = false;
  constructor(private g: Game) {}
  /** Seconds until the last bolt. */
  get last() { return K.open + K.beats * K.every; }
  call(at: THREE.Vector3, power: number) {
    const g = this.g; this.end(); this.on = true; this.t = this.beat = 0; this.k = power; this.at.copy(at).setY(0); g.confine(this.at, 1.5);
    g.fx.streaks.star(g.player.h.socket('talisman_L', P), 2, PAL.bolt, 0.24); g.fx.light(Q.copy(this.at).setY(1.6), PAL.bolt, 200, this.last + 0.3); g.sound.play('wave'); g.sound.play('steal'); g.rig.kick(0.06); g.shock(this.at, 0.6);
  }
  private inside(r: number) { return this.g.targets().filter((t) => hyp(t.pos.x - this.at.x, t.pos.z - this.at.z) < r + t.radius); }
  /** Round and in: a soldier goes where the mist goes, a captain leans against it, and whoever is stronger stands. */
  private draw(dt: number) {
    const g = this.g; for (const t of this.inside(K.radius * K.grip)) {
      if (t.thing || t === g.boss) continue; const x = t.pos.x - this.at.x, z = t.pos.z - this.at.z, d = hyp(x, z) || 0.01, k = (t.elite ? K.lord : 1) * Math.min(1, this.t / K.open) * dt, to = Math.max(Math.min(d, K.heart), d - K.pull * k), turn = (K.spin * k) / Math.max(1.2, d), c = Math.cos(turn), s = Math.sin(turn);
      t.pos.x = this.at.x + ((x * c - z * s) / d) * to; t.pos.z = this.at.z + ((x * s + z * c) / d) * to; if (!t.elite) t.bind?.(0.12);
    }
  }
  private strike() {
    const g = this.g, hit = this.inside(K.radius * 0.92), i = this.beat++, a = rng.range(0, TAU), who = hit.length ? hit[i % hit.length]! : null, x = who ? who.pos.x : this.at.x + Math.cos(a) * K.radius * 0.45, z = who ? who.pos.z : this.at.z + Math.sin(a) * K.radius * 0.45; this.flash = 1;
    g.fx.bolts.strike(P.set(x + rng.range(-1.4, 1.4), 9, z + rng.range(-1.4, 1.4)).clone(), Q.set(x, 0.1, z).clone(), PAL.bolt, { width: 0.22, life: 0.26, branch: 3 }); g.fx.bolts.strike(this.spot(a, K.radius * 0.8), this.spot(a + rng.range(0.9, 2), K.radius * 0.95), PAL.violet, { width: 0.1, life: 0.2, amp: 0.6, branch: 2 }); for (let j = 0; j < 4; j++) { const b = a + j * 1.57 + rng.range(-0.5, 0.5); g.fx.bolts.strike(this.spot(b, K.radius * 0.95).setY(0.16), this.spot(b + rng.range(-0.45, 0.45), K.radius * rng.range(1.45, 1.8)).setY(0.12), PAL.bolt, { width: 0.055, life: rng.range(0.22, 0.4), amp: 0.5, branch: 3 }); } // over the ground, outwards
    g.fx.parts.emit({ n: 10, at: Q, dir: UP, cone: 1.2, speed: [3, 10], size: [0.05, 0.11], life: [0.2, 0.5], color: PAL.white, color2: PAL.bolt, shape: 'spark', stretch: 3, drag: 2, grav: 8 }); g.sound.play('bolt'); g.rig.shake(0.12);
    for (const t of hit) t.takeHit({ dmg: K.dmg * this.k, dir: P.copy(this.at).sub(t.pos).setY(0).normalize().clone(), kind: 'spell', el: 'thunder', quiet: true, ang: 1.35 });
  }
  private spot(a: number, r: number) { return new THREE.Vector3(this.at.x + Math.cos(a) * r, rng.range(0.2, 0.7), this.at.z + Math.sin(a) * r); }
  update(dt: number) {
    if (!this.on || dt <= 0) return; const g = this.g; this.t += dt; this.flash *= Math.exp(-dt * 9); const over = this.t - this.last;
    if (over < 0) { this.draw(dt); while (this.beat < K.beats && this.t >= K.open + this.beat * K.every) this.strike(); if (g.time % 0.06 < dt) { const a = rng.range(0, TAU); g.fx.parts.emit({ n: 1, at: this.spot(a, K.radius * rng.range(0.62, 0.95)), dir: P.set(-Math.sin(a), 0.25, Math.cos(a)), cone: 0.3, speed: [2, 5], size: [0.05, 0.12], life: [0.3, 0.7], color: PAL.white, color2: PAL.bolt, shape: 'spark', stretch: 2.5, drag: 1 }); } }
    else if (!this.done) { this.done = true; this.flash = 1.6; g.spells.bolt(this.at.clone(), K.end * this.k, K.radius * 0.55); g.fx.decals.add('shock', this.at.x, this.at.z, K.radius * 1.1, PAL.violetSoft, 0.45); g.rig.shake(0.3); g.post.kick(0.3, 0.3); g.shock(this.at, 1); }
    g.fx.whirl.show(this.at, K.radius, smooth(0, 1, this.t / K.open), Math.min(1, Math.max(0, over / K.fade)), this.flash, dt); if (over >= K.fade) this.end();
  }
  private end() { this.on = this.done = false; this.flash = 0; this.g.fx?.whirl.clear(); }
  clear() { this.end(); }
}
