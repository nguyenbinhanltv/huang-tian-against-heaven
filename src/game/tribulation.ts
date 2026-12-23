import * as THREE from 'three';
import type { Game } from './Game';
import { PAL } from './fx';
import { TRIBULATION as T } from './tuning';
import { rng } from './util';

interface Bolt { x: number; z: number; r: number; t: number; at: number; dmg: number; kind: 'bolt' | 'heavy' | 'sword'; counted: boolean }
/** [ref] Heavenly tribulation: a counted barrage. Bolts are telegraphed, hurt everyone, and can be parried to steal their power. */
export class Tribulation {
  active = false; left = 0; struck = 9; /** Distance from the player to the last strike. */ struckAt = 0; private far = 0; pending: Bolt[] = []; private next = 0; private n = 0; private done: (() => void) | null = null; absorbed = 0;
  constructor(private g: Game) {}
  start(count: number, done: () => void) { this.active = true; this.left = count; this.n = 0; this.next = 1.6; this.done = done; this.absorbed = 0; this.g.hud.trib(true, count); }
  call(x: number, z: number, r: number, delay: number, dmg: number, kind: Bolt['kind'], counted = false) { this.pending.push({ x, z, r, t: 0, at: delay, dmg, kind, counted }); this.g.fx.decals.add('warn', x, z, r, kind === 'bolt' ? PAL.violetSoft : PAL.redSoft, delay, { alpha: kind === 'heavy' ? 0.95 : 0.75 }); if (kind === 'sword') this.g.shots.fire({ kind: 'blade', from: new THREE.Vector3(x, 9, z), dir: new THREE.Vector3(0, -1, 0), speed: 45, dmg: 0, delay: Math.max(0, delay - 0.2), life: 0.21, hostile: true }); }
  /** Time until the nearest telegraphed strike that would hit p. Used by the self-play bot. */
  threat(p: THREE.Vector3) { let best = 99, b: Bolt | null = null; for (const q of this.pending) if (Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.4 && q.at - q.t < best) { best = q.at - q.t; b = q; } return { time: best, bolt: b }; }
  update(dt: number) {
    const g = this.g, p = g.player; this.struck += dt;
    if (this.active && (this.far -= dt) <= 0) { // [ref] four or five bolts share the frame, so harmless ones land outside the ring
      this.far = rng.range(0.1, 0.34); const a = rng.range(-2.45, -0.7), q = rng.range(10, 21), b = new THREE.Vector3(p.pos.x + Math.cos(a) * q, -0.2, p.pos.z + Math.sin(a) * q), off = g.stage === 'peak' && Math.hypot(b.x, b.z) > 15; if (off) b.y = -7.5; const t = b.clone().add(new THREE.Vector3(rng.range(-2, 2), 26, -2));
      g.fx.bolts.strike(t, b, PAL.bolt, { width: 0.15, life: rng.range(0.3, 0.6), amp: 0.24, branch: 2 }); g.fx.streaks.glow(b.setY(b.y + 0.6), off ? 3.4 : 1.5, PAL.blueSoft, 0.3);
    }
    if (this.active && this.left - this.pending.filter((b) => b.counted).length > 0 && (this.next -= dt) <= 0) {
      this.next = (1 / T.rate) * rng.range(0.6, 1.4); this.n++; const heavy = this.n % 7 === 0, hunt = heavy || this.n % 2 === 0; let x: number, z: number;
      if (hunt) { x = p.pos.x + p.vel.x * 0.45 + rng.range(-0.6, 0.6); z = p.pos.z + p.vel.z * 0.45 + rng.range(-0.6, 0.6); } else { const a = rng.range(0, 6.283), q = rng.range(2.5, 9); x = p.pos.x + Math.cos(a) * q; z = p.pos.z + Math.sin(a) * q; } this.call(x, z, heavy ? T.heavyRadius : T.radius, heavy ? T.heavyTelegraph : T.telegraph, heavy ? T.heavyDmg : T.dmg, heavy ? 'heavy' : 'bolt', true);
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const b = this.pending[i]!; b.t += dt; if (b.t < b.at) continue; this.pending.splice(i, 1); const at = new THREE.Vector3(b.x, 0, b.z);
      if (b.kind === 'sword') { g.fx.streaks.glow(at.clone().setY(0.4), 1.6, PAL.red, 0.25); g.fx.decals.add('shock', b.x, b.z, b.r * 1.3, PAL.redSoft, 0.4); g.fx.dust(at, 7, 1.7); g.sound.play('blade'); } else { g.fx.strike(at, b.r, b.kind === 'heavy'); this.struck = 0; g.sound.play('bolt'); g.shock(at, 0.7); }
      const d = (this.struckAt = Math.hypot(p.pos.x - b.x, p.pos.z - b.z)); g.rig.shake(b.kind === 'heavy' ? 0.45 : d < 6 ? 0.22 : 0.1);
      if (d < b.r + 0.25) { const o = p.hurt(b.dmg * (b.kind === 'sword' ? 1 : 1 - g.mods.resist), at, true); if (o === 'parry' && b.kind !== 'sword') { this.absorbed++; p.heal(24); p.addCharge(1); g.hud.toast('借雷', 'Borrowed Thunder', '#b9a8ff'); if (g.mods.echo) for (const t of g.targets().slice(0, 4)) g.spells.after(0.15 + rng.next() * 0.2, () => t.alive && g.spells.bolt(t.pos.clone(), 90 * g.mods.spell, 1.8)); } }
      if (b.kind !== 'sword') for (const t of g.targets()) if (Math.hypot(t.pos.x - b.x, t.pos.z - b.z) < b.r + t.radius) t.takeHit({ dmg: b.dmg * 1.3, dir: t.pos.clone().sub(at).setY(0).normalize(), kind: 'bolt', el: 'thunder', heavy: true, knock: 4, ang: 1.3 });
      if (b.counted) { this.left--; g.hud.trib(true, this.left); if (this.left <= 0) { this.active = false; g.hud.trib(false); const f = this.done; this.done = null; f?.(); } }
    }
  }
  clear() { this.active = false; this.pending = []; this.done = null; this.g.hud.trib(false); }
}
