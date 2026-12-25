import type { Vector4 } from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { REACH } from './tuning';
import { damp, hyp } from './util';

type Lit = Target & { h: { uniforms: { uRim: { value: Vector4 } } } };
/** [ours] Whom the next cut will find, when there is more than one to choose from: the light round his edge is turned up. Everybody has that light, so there is nothing more to draw, and with a single foe about the picture stays as it was. */
export class Reach {
  who: Target | null = null; private rims = new Map<Lit, { own: number; k: number }>();
  constructor(private g: Game) {}
  update(rdt: number, live: boolean) {
    const g = this.g, p = g.player, t = live && !g.sense.on && this.crowd() ? p.next() : null; this.who = t && 'h' in t ? t : null;
    if (this.who && !this.rims.has(this.who as Lit)) this.rims.set(this.who as Lit, { own: (this.who as Lit).h.uniforms.uRim.value.w, k: 0 });
    if (this.rims.size) for (const [q, r] of this.rims) { const on = q === this.who; r.k = damp(r.k, on ? 1 : 0, on ? REACH.on : REACH.off, rdt); if (!on && (r.k < 0.02 || g.sense.on)) { q.h.uniforms.uRim.value.w = r.own; this.rims.delete(q); /* the spirit draws rims of its own */ } else q.h.uniforms.uRim.value.w = r.own * (1 + REACH.gain * r.k); }
  }
  /** Is there anybody to be told apart from? */
  private crowd() { const g = this.g, p = g.player.pos, near = (q: { pos: { x: number; z: number } }) => hyp(q.pos.x - p.x, q.pos.z - p.z) < REACH.crowd; let n = g.boss.alive && g.boss.st !== 'intro' && !g.boss.unseen && near(g.boss) ? 1 : 0; for (const f of g.foes) if (f.alive && f.st !== 'enter' && near(f) && ++n > 1) return true; return n > 1; }
}
