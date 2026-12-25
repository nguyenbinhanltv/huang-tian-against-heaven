import * as THREE from 'three';
import type { Game } from './Game';
import { ui } from './store';
import { COIL } from './tuning';
import { TAU, clamp, col, damp, hyp, rng } from './util';
import { coilAlong, coilMid } from './world/dragon';

const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), SILVER = col('#cfe0ff', 1.3), MOON = col('#7fa4ff', 1.4);

/** The dragon of pale stone in the meadow's ground. It sleeps until light has been struck along the whole of it; whose light that was, it does not ask. */
export class Coil {
  st: 'asleep' | 'runs' | 'rests' = 'asleep'; /** Seconds of light left in each length, tail first. */ readonly left = Array.from({ length: COIL.lengths }, () => 0); /** How often it has woken in this run. */ woke = 0;
  private t = 0; private told = false; private met = new Set<object>(); private dust = 0;
  constructor(private g: Game) {}
  /** How many of its lengths shine. */
  get lit() { return this.left.filter((v) => v > 0).length; }
  /** Middle of the body, `u` of the way from tail to head. */
  at(u: number, o: THREE.Vector3) { const a = (u - 0.5) * TAU, r = coilMid(a); return o.set(Math.cos(a) * r, 0.12, Math.sin(a) * r); }
  clear() { this.st = 'asleep'; this.left.fill(0); this.woke = this.t = 0; this.told = false; this.met.clear(); const s = this.g.shared; s.uCoil.value.fill(0); s.uCoilRun.value.set(0, 0, 0); }

  /** A flash as strong as `k` at `p`. */
  flash(p: THREE.Vector3, k: number) {
    const g = this.g, C = COIL; if (this.st !== 'asleep' || k < C.flash || g.stage !== 'field' || ui.get().phase !== 'run' || Math.abs(hyp(p.x, p.z) - coilMid(Math.atan2(p.z, p.x))) > C.near) return;
    const i = Math.min(C.lengths - 1, Math.floor(coilAlong(p.x, p.z) * C.lengths)), fresh = this.left[i]! <= 0; this.left[i] = C.stay; if (!fresh) return;
    for (let j = 0; j < 9; j++) g.fx.parts.emit({ n: 2, at: this.at((i + (j + 0.5) / 9) / C.lengths, A), spread: 0.35, dir: UP, cone: 0.4, speed: [0.8, 3.2], size: [0.04, 0.1], life: [0.5, 1.2], color: SILVER, color2: MOON, shape: j % 3 ? 'spark' : 'dot', stretch: 2, drag: 2 }); g.sound.play('find');
    if (this.lit === C.lengths) this.wake(); else if (!this.told && !g.hud.saying) { this.told = true; g.hud.line((W) => W.lines.coil, 5); }
  }
  private wake() {
    const g = this.g; this.st = 'runs'; this.t = 0; this.woke++; g.deeds.did('dragon'); this.met.clear(); g.sound.play('roar'); g.hud.toast((L) => L.coil.wakes, '#cfe0ff'); g.slow(0.5, 0.4); g.rig.shake(0.6); g.post.kick(0.35, 0.5);
    const p = g.player; for (let i = 0; i < p.slots; i++) p.addCharge(1); p.heal(p.maxHp * COIL.heal); A.copy(p.pos).setY(1.1); g.fx.streaks.glow(A, 1.7, MOON, 0.7); g.fx.streaks.star(A, 1.3, SILVER, 0.4);
  }
  /** The light has reached the direction this one stands in. */
  private pass(u: number) {
    const g = this.g, C = COIL; for (const f of g.foes) {
      if (!f.alive || f.st === 'enter' || this.met.has(f) || coilAlong(f.pos.x, f.pos.z) > u) continue; this.met.add(f); A.copy(f.pos).setY(1); g.fx.streaks.column(A, 4.5, 0.5, MOON, 0.45); g.fx.streaks.star(A, 1.1, SILVER, 0.25); f.openT = Math.max(f.openT, C.open);
      f.takeHit({ dmg: C.dmg * g.mods.counter, dir: B.copy(f.pos).setY(0).normalize().clone(), kind: 'counter', heavy: true, fells: true, knock: C.knock, posture: 1, ang: rng.range(-0.8, 0.8), tint: MOON, quiet: true }); if (f.alive) f.stunT = Math.max(f.stunT, f.elite ? C.stun * 0.7 : C.stun);
    }
  }
  update(dt: number) {
    const g = this.g, C = COIL, s = g.shared, run = s.uCoilRun.value, out = s.uCoil.value; if (dt <= 0 || (this.st === 'asleep' && run.x <= 0 && !this.lit)) return; this.t += dt;
    if (this.st === 'runs') {
      const u = clamp(this.t / C.run); run.y = u; run.z = Math.min(1, this.t * 6) * clamp((1.06 - u) * 12); this.pass(u); this.at(u, A); if ((this.dust -= dt) <= 0) { this.dust = 0.02; g.fx.parts.emit({ n: 5, at: A, spread: 0.5, dir: UP, cone: 0.35, speed: [3, 10], size: [0.05, 0.13], life: [0.4, 1.1], color: SILVER, color2: MOON, shape: 'spark', stretch: 3, drag: 2.2 }); }
      if (u >= 1) { this.st = 'rests'; this.t = 0; this.left.fill(0); run.z = 0; g.fx.streaks.star(A.setY(0.8), 3, SILVER, 0.6); g.fx.decals.add('shock', A.x, A.z, 5, MOON, 0.8); g.shock(A, 1.4); }
    } else if (this.st === 'rests') { if (this.t >= C.rest) this.st = 'asleep'; } else for (let i = 0; i < C.lengths; i++) this.left[i] = Math.max(0, this.left[i]! - dt);
    let most = run.z; for (let i = 0; i < C.lengths; i++) { const v = this.left[i]!, to = this.st === 'runs' ? 1.25 : v <= 0 ? 0 : v < 6 ? 0.35 + 0.35 * Math.sin(v * 5) ** 2 : 0.8; /* it flickers before it goes out */ out[i] = to === 0 && out[i]! < 0.004 ? 0 : damp(out[i]!, to, this.st === 'rests' ? 1.1 : 5, dt); most = Math.max(most, out[i]!); } run.x = most;
  }
}
