import * as THREE from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { SERPENT as K } from './tuning';
import { hyp, rng, smooth } from './util';

const P = new THREE.Vector3(), W = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** [ref X-ExsgwHKQ8 147 s] Torn strands of pale smoke and gold fly up from where the hero stands, embers beside them, and a red thread runs on ahead.
 *  [ours] It is what three flames in a row amount to. The river washes a crowd off, the wheel gathers it; the serpent goes from one to the next: a thread ties whoever it wants, it follows the thread, bites, sets him alight and ties the next. Nobody is bitten twice while there is somebody new, and it does not tire of one who is alone until the third time. */
export class Serpent {
  on = false; /** Seconds since it was called. */ t = 0; /** How often it has bitten. */ bit = 0; /** Whom it is after. */ goal: Target | null = null; readonly head = new THREE.Vector3();
  private v = new THREE.Vector3(); private trail = Array.from({ length: 96 }, () => new THREE.Vector3()); private n = 0; private far = 0; private k = 1; private leg = 0; private since = 0; private over = -1; private had = new Map<Target, number>(); private last: Target | null = null; private side = 1; private pace = 1; private ember = 0;
  constructor(private g: Game) {}
  call(at: THREE.Vector3, power: number, side = rng.sign()) {
    const g = this.g, p = g.player; this.end(); this.on = true; this.t = this.bit = this.far = this.since = this.ember = 0; this.over = -1; this.pace = 1; this.k = power; this.last = null; this.head.copy(p.h.socket('talisman_L', P)); this.n = 0; this.side = side;
    W.copy(at).sub(p.pos).setY(0); if (W.lengthSq() < 0.04) p.forward(W); W.normalize(); this.v.copy(W).applyAxisAngle(UP, this.side * 0.4).setY(0.5).normalize(); g.fx.streaks.star(this.head, 2, PAL.ember, 0.24); g.fx.streaks.petals(this.head, 1.2, PAL.ember, 0.35); g.fx.light(P.copy(this.head), PAL.ember, 150, 0.7); g.sound.play('fire'); g.sound.play('steal'); g.rig.kick(0.06); this.seek(at, K.first);
  }
  /** Whom next: somebody it has not had, the nearest first. A thread ties him. */
  private seek(from: THREE.Vector3, reach: number) {
    const g = this.g; let best = Infinity, goal: Target | null = null; for (const t of g.targets()) { const n = this.had.get(t) ?? 0, d = hyp(t.pos.x - from.x, t.pos.z - from.z); if (!t.alive || t.unseen || t.thing || n >= K.same || d > reach + t.radius) continue; const w = d + n * 40 + (t === this.last ? 20 : 0); if (w < best) { best = w; goal = t; } }
    this.goal = goal; this.since = 0; const leg = ++this.leg; if (!goal) return; const t = goal as Target, whole = 1.6;
    g.fx.threads.add(whole, (r, s) => { if (this.leg !== leg || !this.on) { r.k = 0; return; } r.a.copy(this.head); r.b.copy(t.pos).setY(t.pos.y + t.height * 0.6); r.w = 0.03; r.c.setRGB(0.62, 0.012, 0.03); r.solid = 1; r.stray = 0.55; r.shiver = 0.5; r.soft = 0.06; r.near = 0.5; r.to = smooth(0, 0.12, s); r.k = 1 - smooth(whole - 0.2, whole, s); });
  }
  private bite(t: Target) {
    const g = this.g, again = this.had.get(t) ?? 0; this.had.set(t, again + 1); this.last = t; this.bit++; W.copy(this.v).setY(0).normalize(); P.copy(t.pos).setY(t.pos.y + t.height * 0.5);
    g.fx.streaks.petals(P, 0.85, PAL.ember, 0.22); g.fx.parts.emit({ n: 16, at: P, dir: W, cone: 0.9, speed: [4, 13], size: [0.06, 0.15], life: [0.25, 0.6], color: PAL.gold, color2: PAL.emberDeep, shape: 'spark', stretch: 2.6, drag: 2, grav: 5 }); g.fx.light(P, PAL.ember, 110, 0.35); g.sound.play(this.bit % 2 ? 'fire' : 'heavy'); g.rig.shake(0.14);
    t.burnT = Math.max(t.burnT, K.burn * g.mods.burn); t.takeHit({ dmg: (again ? K.again : K.dmg) * this.k, dir: W.clone(), kind: 'spell', el: 'flame', heavy: !again, knock: K.knock, ang: rng.range(-0.7, 0.7), quiet: true });
  }
  update(dt: number) {
    if (!this.on || dt <= 0) return; const g = this.g; this.t += dt; this.since += dt; const { v, head } = this;
    if (this.over < 0) {
      if (!this.goal?.alive || this.goal.unseen) this.seek(head, K.reach); const t = this.goal; if (!t || this.t > K.life) { this.over = 0; this.goal = null; this.leg++; }
      else if (t !== this.last || this.since > K.past) { P.copy(t.pos).setY(t.pos.y + t.height * 0.5).sub(head); const d = P.length() || 0.01, turn = K.turn * (1 + 3 * this.since) * dt, open = v.angleTo(P); this.pace += (1 - 0.62 * smooth(0.5, 1.7, open) - this.pace) * Math.min(1, dt * 16); if (open > 1e-4) { S.crossVectors(v, P.divideScalar(d)); if (S.lengthSq() < 1e-4) S.copy(UP).multiplyScalar(this.side); v.applyAxisAngle(S.normalize(), Math.min(turn, open)).normalize(); } } // whom it has just bitten it flies past first; the longer it is after somebody, the sharper it turns, and it slows down for a bend, so it never circles him for good
    } else { this.over += dt; v.y += dt * 2.4; v.normalize(); }
    const step = K.speed * smooth(-0.1, 0.22, this.t) * (this.over < 0 ? this.pace : 0.6) * dt; head.addScaledVector(v, step); head.y = Math.max(0.35, head.y); this.far += step;
    S.crossVectors(v, UP).normalize(); const same = this.n > 1 && this.trail[0]!.distanceToSquared(this.trail[1]!) < 0.0144, q = same ? this.trail[0]! : this.trail.pop()!; q.copy(head).addScaledVector(S, Math.sin(this.far * 1.5) * K.weave * this.side * smooth(0, 2, this.far)); q.y += Math.sin(this.far * 1.1) * 0.16; if (!same) { this.trail.unshift(q); this.n = Math.min(this.trail.length, this.n + 1); } // a point every hand's breadth, however fast the screen
    const t = this.goal; if (t && this.over < 0 && (t !== this.last || this.since > K.past + 0.12) && hyp(t.pos.x - head.x, t.pos.z - head.z) < t.radius + 0.55 && Math.abs(head.y - t.pos.y - t.height * 0.5) < t.height) { this.bite(t); if (this.bit >= K.bites) { this.over = 0; this.goal = null; this.leg++; } else this.seek(head, K.reach); }
    let long = 0; for (let i = 1; i < this.n && long < K.long; i++) long += this.trail[i]!.distanceTo(this.trail[i - 1]!); long = Math.min(K.long, long);
    if ((this.ember -= dt) <= 0) { this.ember = 0.022; P.copy(this.trail[Math.floor(rng.next() * Math.min(this.n, 14))]!); g.fx.parts.emit({ n: 1, at: P, spread: 0.45, dir: UP, cone: 1.4, speed: [0.4, 2.2], up: 0.8, size: [0.05, 0.17], life: [0.35, 0.9], color: PAL.ember, color2: PAL.emberDeep, shape: rng.next() < 0.5 ? 'petal' : 'spark', stretch: 1.6, drag: 2 }); }
    g.fx.blaze.show(this.trail, this.n, Math.max(0.05, long), Math.max(0, this.over / K.fade), dt); if (this.over >= K.fade) this.end();
  }
  private end() { this.on = false; this.goal = null; this.leg++; this.had.clear(); this.g.fx?.blaze.clear(); }
  clear() { this.end(); }
}
