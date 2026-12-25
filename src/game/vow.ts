import * as THREE from 'three';
import { SHARDS } from './arts';
import { PAL } from './fx';
import type { Game } from './Game';
import { LAST } from './lesson';
import { fill } from './loot';
import { ui } from './store';
import { TENTH as T, VOW as K, type Stage } from './tuning';
import { clamp, Rng } from './util';

/** What has become of the lantern: it was left behind, it still burns, or it went out in this place. */
export type Fate = '' | 'lit' | Stage;
const A = new THREE.Vector3(), B = new THREE.Vector3();

/** [ours] Whoever has the gold seal of the tenth form may take its lantern along on a climb. It hangs at his shoulder all the way and burns as it did on the practice ground, on the upper half of his life. For as long as it does, whoever falls last leaves him a ring of the next better grade, and the best hold one treasure more. Below half it goes out, and stays out until he sets off again. If it still burns when the duel is won, it has earned something for the tree. */
export class Vow {
  fate: Fate = ''; private stage: Stage = 'field'; /** Until the cold lantern has crumbled away. */ private cold = 0; /** His life a moment ago. */ private life = 0; private dice = new Rng(71);
  constructor(private g: Game) {}
  get on() { return this.fate === 'lit'; }
  private get lamps() { return this.g.lesson.lamps; }
  /** He sets off, with it or without. */
  begin() { const g = this.g, l = g.lesson; this.end(); if (!l.gold || !l.along) return; this.fate = 'lit'; this.stage = g.stage; this.life = g.player.hp; this.lamps.alone(g.player.pos); ui.note((W) => [W.forms.last.name, W.vow.go], '#ffc27a'); }
  end() { if (!this.fate) return; this.fate = ''; this.cold = 0; this.lamps.strike(); }
  update(dt: number) {
    const g = this.g, p = g.player; if (!this.fate || dt <= 0) return; const moved = g.stage !== this.stage; this.stage = g.stage; if (this.cold > 0) { this.cold = moved ? 0 : this.cold - dt; if (this.cold <= 0) this.lamps.strike(); else this.lamps.rest(clamp(this.cold / 0.8)); return; } if (!this.on) return; if (moved) this.lamps.join(p.pos);
    const left = (p.hp / p.maxHp - T.half) / (1 - T.half), less = p.hp < this.life - 0.001; this.life = p.hp;
    if (left > 0 || !less) this.lamps.burn(Math.max(left, 0.03)); /* a longer life can put him under the half too, but only a blow puts it out */ else this.out();
  }
  private out() {
    const g = this.g; this.fate = g.stage; this.cold = K.cold; this.lamps.burn(0); this.lamps.rest(1); this.lamps.wick(A); g.fx.parts.emit({ n: 18, at: A, spread: 0.2, up: 0.8, speed: [0.3, 1.2], size: [0.12, 0.3], life: [0.6, 1.5], color: PAL.smoke, shape: 'smoke', grow: 1.6, drag: 1.2 }); g.sound.play('quench'); if (g.player.state !== 'dead') g.hud.line((W) => W.vow.out, 4);
  }
  /** What the last of them to fall leaves behind. */
  leave(at: THREE.Vector3, grade: 0 | 1 | 2, /** Whoever fell last had heaven's edict on him. */ sworn = false, /** So many treasures more, whatever else. */ more = 0) {
    const g = this.g, up = (this.on ? 1 : 0) + (sworn ? 1 : 0), to = Math.min(2, grade + up) as 0 | 1 | 2; g.cache.drop(at, fill(to, g.relics, g.forge.owned, undefined, up - (to - grade) + more), this.on); if (!this.on) return;
    this.lamps.flare(LAST); this.lamps.wick(A); B.copy(g.cache.pos).setY(0.3).sub(A); const far = B.length() || 1, n = 34; g.fx.streaks.star(A, 1.5, PAL.gold, 0.35); g.sound.play('home'); g.hud.toast((W) => W.vow.ring, '#ffc27a');
    for (let i = 0; i < n; i++) { const k = i / n; g.fx.parts.emit({ n: 1, at: V.copy(B).multiplyScalar(k * 0.35).add(A).addScaledVector(UP, Math.sin(k * Math.PI) * 0.3), spread: 0.05, dir: B, cone: 0.05 + 0.1 * this.dice.next(), speed: [far * (0.9 + k), far * (1.1 + k)], size: [0.04, 0.09], life: [0.35, 0.7], color: PAL.flare, color2: PAL.gold, shape: 'spark', stretch: 2.4, drag: 0.8 }); }
  }
  /** The duel is won: what it has earned if it is still alight. */
  top() { if (!this.on) return 0; const g = this.g; g.lesson.carried(); this.lamps.flare(LAST); return SHARDS.lamp; }
}
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
