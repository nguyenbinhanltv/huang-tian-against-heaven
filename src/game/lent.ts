import * as THREE from 'three';
import type { Target } from './combat';
import { PAL } from './fx';
import type { Game } from './Game';
import { ui } from './store';
import { LENT, PILLAR } from './tuning';
import { Rng, clamp, hyp } from './util';
import type { Decal } from './vfx/decals';

/** One that was called: on its way down until `t` is `tell`, then a ring on the ground. */
interface Fall { at: THREE.Vector3; goal: Target | null; t: number; k: number; rune: Decal; down: boolean; had: Set<Target> }
const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;

/** [ours] Not all of a light that was turned aside runs back: some of it stays with the hero and turns about him as gold dust. The next chain that ends in a talisman calls it down on whoever he aims at, and the ring it leaves roots every soldier who stands in it or walks into it. */
export class Lent {
  /** Seconds he still has it for. */ left = 0; /** How many he has called down since the page was opened. */ used = 0; list: Fall[] = [];
  private dust = 0; private shown = 0; private wait = 0; /** It does not run out yet. */ private held = false; private dice = new Rng(43);
  constructor(private g: Game) {}
  /** How much of it is still to be seen, 0 to 1. */ get glow() { return clamp(this.left / LENT.fade); }
  /** He has turned one aside. */
  keep() { this.left = LENT.keep; this.wait = 0.9; this.held = false; }
  /** He sets out with some in hand, and it does not run out before there is somebody to call it down on. */
  give() { this.keep(); this.wait = 0; this.held = true; }
  /** A chain with a talisman at its end is let go: does the light go with it? */
  spend() { if (this.left <= 0) return false; this.left = this.wait = 0; return true; }
  /** That talisman is in the air. `k`: the force of the chain. */
  call(goal: Target | null, aim: THREE.Vector3, k: number) {
    const g = this.g, at = (goal?.pos ?? aim).clone().setY(0); this.used++; this.list.push({ at, goal, t: 0, k, rune: g.fx.decals.add('rune', at.x, at.z, PILLAR.r / 0.95, PAL.goldSoft, LENT.tell + LENT.hold, { hold: true, spin: 0.7 }), down: false, had: new Set() });
    g.fx.streaks.star(A.copy(g.player.pos).setY(1.5), 1.7, PAL.glint, 0.3); g.sound.play('gild'); g.hud.toast((W) => W.hud.lent, '#ffd58a');
  }
  update(dt: number) {
    const g = this.g, p = g.player, fx = g.fx; if (dt <= 0) return;
    if (this.left > 0) {
      if (this.held && g.foes.some((f) => f.alive)) this.held = false; if (!this.held) this.left -= dt; if (this.wait > 0 && !this.used && this.shown < 2 && !g.hud.saying && (this.wait -= dt) <= 0) { this.shown++; g.hud.line((W) => (ui.get().touch ? W.lines.lentTouch : W.lines.lent), 5); }
      for (this.dust += dt * 62 * this.glow; this.dust >= 1; this.dust--) { const y = this.dice.next(), a = g.time * -5.5 + (this.dice.next() < 0.5 ? 0 : Math.PI) + y * 2.4, r = 0.78 - 0.22 * y; fx.parts.emit({ n: 1, at: A.set(p.pos.x + Math.cos(a) * r, 0.15 + 1.75 * y, p.pos.z + Math.sin(a) * r), spread: 0.04, dir: B.set(Math.sin(a), 0.5, -Math.cos(a)), cone: 0.15, speed: [1.4, 2.8], size: [0.05, 0.095], life: [0.3, 0.7], color: PAL.flare, color2: PAL.gold, shape: 'spark', stretch: 2.6, drag: 1.2 }); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i]; if (!f) continue; /* the last to fall may have ended the run */ f.t += dt; f.rune.t = f.rune.life * Math.min(1, f.t < LENT.tell ? (0.46 * f.t) / LENT.tell : 0.46 + (0.54 * (f.t - LENT.tell)) / LENT.hold); /* drawn to the end when the light falls */
      if (!f.down) { if (f.goal?.alive && f.t < LENT.tell - 0.1) { f.at.copy(f.goal.pos).setY(0); f.rune.x = f.at.x; f.rune.z = f.at.z; } if (f.t >= LENT.tell) { f.down = true; this.land(f); } continue; }
      if (f.t >= LENT.tell + LENT.hold) { this.list.splice(i, 1); this.rub(f.rune); continue; }
      for (const t of g.targets()) if (t.bind && hyp(t.pos.x - f.at.x, t.pos.z - f.at.z) < PILLAR.r) { t.bind(LENT.grip); if (!t.elite && !f.had.has(t)) { f.had.add(t); fx.streaks.glint(A.copy(t.pos).setY(1.1), 1.2, PAL.glint, 0.22); } }
      if (this.dice.next() < dt * 16) { const a = this.dice.range(0, TAU); fx.parts.emit({ n: 1, at: A.set(f.at.x + Math.cos(a) * PILLAR.r, 0.05, f.at.z + Math.sin(a) * PILLAR.r), dir: UP, cone: 0.1, speed: [0.5, 1.4], size: [0.03, 0.06], life: [0.5, 1.1], color: PAL.flare, color2: PAL.gold, shape: 'spark', stretch: 2, drag: 0.6 }); }
    }
  }
  private land(f: Fall) {
    const g = this.g; g.fx.pillar(f.at, PILLAR.disc, PILLAR.wide, PILLAR.high); g.sound.play('pillar'); g.shock(f.at, 1.1); g.rig.shake(0.32); g.stopTime(0.03);
    for (const t of g.targets()) { const x = t.pos.x - f.at.x, z = t.pos.z - f.at.z, d = hyp(x, z); if (d < PILLAR.r + t.radius) t.takeHit({ dmg: LENT.dmg * f.k, dir: new THREE.Vector3(x, 0, z).divideScalar(d || 1), kind: 'spell', el: 'talisman', heavy: true, blaze: 0.3, knock: 0.4, posture: 0.4 }); }
  }
  private rub(d: Decal) { d.alive = d.hold = false; }
  clear() { for (const f of this.list) this.rub(f.rune); this.list.length = 0; this.left = this.wait = 0; }
}
