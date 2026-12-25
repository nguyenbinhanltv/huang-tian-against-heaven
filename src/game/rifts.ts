import * as THREE from 'three';
import type { Target } from './combat';
import { PAL } from './fx';
import type { Game } from './Game';
import { GROOVE } from './tuning';
import { Rng, hyp } from './util';
import { PASS, type Scar } from './vfx/scars';

interface Rift { at: THREE.Vector3; yaw: number; r: number; span: number; t: number; /** Bursts so far. */ n: number; told: number; dmg: number; src: Target; /** It has had its one try at the hero. */ spent: boolean; scar: Scar; id: number }
const P = new THREE.Vector3();

/** [ref UeINBNgiOGY 2.9 to 5.9 s] What a captain's sweep leaves behind: a molten groove that blows up along its length once the fight has moved on. No parry stops a burst: step off, or dash through. It goes cold if the captain falls first, or if his blade is turned aside before the cut is done. */
export class Rifts {
  list: Rift[] = []; private ash = 0; private dice = new Rng(37);
  constructor(private g: Game) {}
  /** `span` runs the way the blade went, and so do the bursts. */
  lay(src: Target, yaw: number, r: number, span: number, dmg: number) {
    const g = this.g; if (g.fx.wet) return; const scar = g.fx.scars.arc('groove', src.pos, yaw, r, span); this.list.push({ at: src.pos.clone().setY(0), yaw, r, span, t: 0, n: 0, told: 0, dmg, src, spent: false, scar, id: scar.id }); g.sound.play('sear', 1, src.pos);
  }
  private spot(q: Rift, u: number, out: THREE.Vector3) { const a = q.yaw + (u - 0.5) * q.span; return out.set(q.at.x + Math.sin(a) * q.r, 0, q.at.z + Math.cos(a) * q.r); }
  /** Where burst `n` of a groove comes up. */
  private vent(q: Rift, n: number, out: THREE.Vector3) { return this.spot(q, (n + 0.5) / GROOVE.bursts, out); }
  /** Time until the first burst that would reach `p`, and its middle. */
  threat(p: THREE.Vector3) {
    let time = 99, x = 0, z = 0; for (const q of this.list) if (!q.spent) for (let n = q.n; n < GROOVE.bursts; n++) { const left = GROOVE.wait + n * GROOVE.every - q.t; if (left >= time) break; this.vent(q, n, P); if (hyp(P.x - p.x, P.z - p.z) < GROOVE.radius + 0.6) { time = left; x = P.x; z = P.z; break; } }
    return { time, bolt: time < 99 ? { x, z } : null };
  }
  update(dt: number) {
    if (!this.list.length || dt <= 0) return; const g = this.g, p = g.player, G = GROOVE; this.ash -= dt; const puff = this.ash <= 0; if (puff) this.ash = 0.045;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i]!; if (q.t <= PASS) q.at.copy(q.src.pos).setY(0); q.t += dt; if (!q.src.alive || (q.t < G.cut && q.src.stunT > 0)) { g.fx.scars.quench(q.scar, q.id); this.list.splice(i, 1); continue; }
      if (puff) g.fx.cinder(this.spot(q, this.dice.next() * Math.min(1, q.t / G.cut), P));
      while (q.told < G.bursts && q.t >= G.wait + q.told * G.every - G.spark) g.fx.streaks.star(this.vent(q, q.told++, P).setY(0.2), 0.42, PAL.flare, 0.12);
      while (q.n < G.bursts && q.t >= G.wait + q.n * G.every) {
        this.vent(q, q.n, P); g.fx.erupt(P, q.n % 2 === 0); g.shock(P, 0.5); g.rig.shake(0.05); g.sound.play('erupt', 1, P); q.n++;
        if (!q.spent && hyp(p.pos.x - P.x, p.pos.z - P.z) < G.radius + 0.25) { q.spent = true; p.hurt(q.dmg, P.clone(), false, q.src); }
      }
      if (q.n >= G.bursts) this.list.splice(i, 1);
    }
  }
  clear() { this.list.length = 0; this.dice.seed(37); }
}
