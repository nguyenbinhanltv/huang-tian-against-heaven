import * as THREE from 'three';
import type { Target } from './combat';
import { PAL } from './fx';
import type { Game } from './Game';
import { ui } from './store';
import { POOL } from './tuning';
import { Rng, TAU, damp, hyp, smooth } from './util';
import { turf } from './world/peak';

export interface Pool { x: number; z: number; /** How far it reaches once it is full. */ r: number; /** How brightly it shines: a little while a strike is on its way to it, fiercely when it has come. Below 0 it shines red. */ lit: number; red: boolean }
const A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** [ours] The rain of a tribulation gathers in the hollows of the summit. A strike into the water goes through all of it at once, and everybody who stands in it is struck: the hero too, so the water lights up before it comes. Whoever drives the sword of light into a pool has all of heaven's aim in it. */
export class Pools {
  list: Pool[] = []; /** How far they have filled, 0 to 1. */ level = 0; private told = false; private dice = new Rng(83); private drip = 0;
  constructor(private g: Game) {}
  seed(n: number) { this.dice.seed((n ^ 0x9001) >>> 0); }
  /** Pick the hollows for the storm that begins now: open stone, apart from each other, one of them close to the hero. */
  gather() {
    const g = this.g, P = POOL, p = g.player.pos; this.clear(); if (g.stage !== 'peak') return;
    for (let i = 0; i < 240 && this.list.length < P.count; i++) {
      const a = this.dice.range(0, TAU), d = Math.sqrt(this.dice.next()) * (g.edge - 2.2), r = this.dice.range(P.r[0]!, P.r[1]!), x = Math.cos(a) * d, z = Math.sin(a) * d; if (d + r > g.edge - 0.4 || turf(x, z) > 0.12 || !g.open(x, z)) continue;
      if (g.solids.some((c) => hyp(c[0]! - x, c[1]! - z) < c[2]! + r) || this.list.some((q) => hyp(q.x - x, q.z - z) < q.r + r + P.apart) || (!this.list.length && i < 160 && Math.abs(hyp(p.x - x, p.z - z) - 4.6) > 1.8)) continue; this.lay(x, z, r);
    }
  }
  lay(x: number, z: number, r: number) { if (this.list.length < POOL.count) this.list.push({ x, z, r, lit: 0, red: false }); }
  /** How far a pool reaches by now. */
  reach(q: Pool) { return q.r * this.level; }
  /** The pool somebody stands in, if any. Its edge is ragged, so a hand's breadth of it does not count. */
  under(p: { x: number; z: number }) { if (this.level < 0.15) return null; for (const q of this.list) if (hyp(q.x - p.x, q.z - p.z) < this.reach(q) - POOL.rim) return q; return null; }
  /** The pool that a strike of radius `r` at this place runs into. */
  met(x: number, z: number, r: number) { if (this.level < 0.15) return null; for (const q of this.list) if (hyp(q.x - x, q.z - z) < this.reach(q) + r * POOL.touch) return q; return null; }
  /** A strike has come down in `q`. `had` is whoever it has struck already. */
  shock(q: Pool, dmg: number, red: boolean, had: ReadonlySet<Target>) {
    const g = this.g, R = this.reach(q); q.lit = 1; q.red = red; g.sound.play('surge', 1, A.set(q.x, 0, q.z)); g.fx.light(A.set(q.x, 0.7, q.z), red ? PAL.red : PAL.blue, 70, 0.4);
    for (let i = 0; i < 3; i++) { const a = this.dice.range(0, TAU), b = a + this.dice.range(1.8, 3.4), k = R * 0.85; g.fx.crackle(new THREE.Vector3(q.x + Math.cos(a) * k, 0.12, q.z + Math.sin(a) * k), new THREE.Vector3(q.x + Math.cos(b) * k, 0.12, q.z + Math.sin(b) * k)); }
    for (let i = 0; i < 12; i++) { const a = this.dice.range(0, TAU), d = Math.sqrt(this.dice.next()) * R; g.fx.parts.emit({ n: 3, at: A.set(q.x + Math.cos(a) * d, 0.08, q.z + Math.sin(a) * d), spread: 0.15, dir: UP, cone: 0.3, speed: [2, 6.5], size: [0.03, 0.08], life: [0.25, 0.6], color: PAL.spray, shape: 'spark', stretch: 1.4, grav: 10 }); }
    let n = 0; for (const t of g.targets()) if (!t.thing && !had.has(t) && this.under(t.pos) === q) { n++; t.takeHit({ dmg: dmg * POOL.dmg, dir: A.set(t.pos.x - q.x, 0, t.pos.z - q.z).normalize().clone(), kind: 'bolt', el: 'thunder', heavy: true, knock: 2, ang: 1.3, quiet: true }); t.bind?.(POOL.bind); g.fx.leap(new THREE.Vector3(q.x, 0.1, q.z), t.pos.clone().setY(t.height * 0.55), red); } if (n > 1) g.deeds.did('pool');
  }
  update(dt: number) {
    const g = this.g, u = g.shared.uPool.value, wet = g.shared.uWet.value; this.level = this.list.length ? smooth(POOL.from, POOL.full, wet.x) : 0;
    for (const q of this.list) { let soon = 0; if (q.lit < 0.55) for (const b of g.tribulation.pending) if (b.kind !== 'sword' && this.met(b.x, b.z, b.r) === q) { soon = Math.max(soon, 0.16 + 0.3 * Math.min(1, b.t / b.at)); q.red = b.kind === 'heavy'; } q.lit = soon > q.lit ? soon : damp(q.lit, soon, 5, dt); if (q.lit < 0.004) q.lit = 0; }
    if (!this.told && this.level > 0.5 && ui.get().phase === 'run' && g.tribulation.active && this.list.some((q) => hyp(q.x - g.player.pos.x, q.z - g.player.pos.z) < q.r + 3)) { this.told = true; g.hud.line((W) => W.lines.pool, 4.5); }
    if (this.level > 0.15 && (this.drip -= dt) <= 0) { this.drip = 0.13; const p = g.player; if (p.vel.length() > 2 && this.under(p.pos)) g.fx.parts.emit({ n: 5, at: A.copy(p.pos).setY(0.08), spread: 0.2, dir: UP, cone: 0.7, speed: [1, 3.4], size: [0.03, 0.07], life: [0.2, 0.45], color: PAL.spray, shape: 'spark', stretch: 1.2, grav: 9 }); }
    for (let i = 0; i < POOL.count; i++) { const q = this.list[i], v = u[i]!; if (q) v.set(q.x, q.z, this.reach(q), q.red ? -q.lit : q.lit); else v.set(0, 0, 0, 0); }
  }
  clear() { this.list.length = 0; this.level = 0; for (const v of this.g.shared?.uPool.value ?? []) v.set(0, 0, 0, 0); }
}
