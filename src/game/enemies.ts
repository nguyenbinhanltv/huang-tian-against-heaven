import * as THREE from 'three';
import type { Hit, Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { Humanoid } from './humanoid';
import { ENEMY, HIT, type EnemyKind } from './tuning';
import { damp, dampAngle, rng, wrapAngle } from './util';

const V = new THREE.Vector3(), W = new THREE.Vector3();
type St = 'enter' | 'stalk' | 'wind' | 'recover' | 'stun' | 'dead' | 'gone';
export class Foe implements Target {
  h: Humanoid; pos = new THREE.Vector3(); radius: number; height: number; alive = true; hp = 1; max = 1; elite: boolean; markT = 0; burnT = 0; flareT = 0; stunT = 0; st: St = 'enter'; vel = new THREE.Vector3(); yaw = 0; token = false; move = 'e_thrust'; strikeAt = 0; t = 0;
  private struck = false; private cd = 1; private spd = 1; private orbit = 1; private dmg = 1; private burnTick = 0; private lockYaw = 0; private poise = 0; private strafeT = 0;
  constructor(private g: Game, public kind: EnemyKind) { const e = ENEMY[kind]; this.elite = kind === 'captain'; this.radius = 0.45 * e.scale; this.height = 1.95 * e.scale; this.h = new Humanoid(g.kit, e.model, e.weapon, g.shared, g.res, { scale: e.scale, rim: kind === 'captain' ? '#ffb56a' : '#a8c4ff', rimK: 0.55, trail: kind === 'captain' ? '#ff4a2a' : '#c8d2ff', trailK: 1.2, tint: kind === 'caster' ? '#c9a5a0' : '#ffffff' }); g.scene.add(this.h.root, this.h.trail.mesh); }
  spawn(x: number, z: number, scale: number) { const e = ENEMY[this.kind]; this.pos.set(x, 0, z); this.alive = true; this.max = this.hp = e.hp * scale; this.dmg = e.dmg * (0.85 + 0.15 * scale); this.markT = this.burnT = this.flareT = this.stunT = 0; this.st = 'enter'; this.t = 0; this.cd = rng.range(0.6, 2); this.orbit = rng.sign(); this.token = false; this.vel.set(0, 0, 0); this.poise = 0; this.yaw = Math.atan2(this.g.player.pos.x - x, this.g.player.pos.z - z); this.h.root.rotation.y = this.yaw; this.h.reset(); this.h.uniforms.uDissolve.value = 1; this.h.root.visible = true; this.h.play('e_idle', { loop: true, fade: 0, at: rng.next() }); this.g.fx.streaks.column(W.set(x, 0, z), 11, 0.8, PAL.goldSoft, 0.9); this.g.fx.decals.add('rune', x, z, 1.5, PAL.goldSoft, 1); }
  get committed() { return this.st === 'wind' && !this.struck; }
  private drop() { if (this.token) { this.token = false; this.g.tokens--; } }
  takeHit(h: Hit) {
    if (!this.alive || this.st === 'enter') return; const g = this.g, marked = this.markT > 0 && h.kind === 'spell' && h.el !== 'talisman'; const dmg = h.dmg * (marked ? 1.4 : 1) * (this.stunT > 0 ? 1.15 : 1); this.hp -= dmg; this.flareT = HIT.flare; this.h.flash(h.el === 'flame' ? PAL.ember : PAL.white, h.quiet ? 0.35 : 0.75, 8); W.copy(this.pos).setY(1.15 * this.height * 0.55);
    if (!h.quiet) g.fx.hit(W, h.dir, h.ang ?? 0.3, !!h.heavy || this.hp <= 0, h.el === 'flame' ? PAL.ember : h.el === 'talisman' ? PAL.gold : PAL.violet); this.vel.addScaledVector(h.dir, (h.knock ?? 0) * (this.elite ? 0.35 : 1)); this.poise += h.dmg; if (this.hp <= 0) return this.die(h);
    const brk = this.elite ? this.poise > 150 || (h.posture ?? 0) >= 1 : !this.committed || h.heavy || h.kind !== 'melee'; if (brk) { this.poise = 0; this.drop(); this.h.trail.active = false; this.st = 'stun'; this.t = 0; this.stunT = Math.max(this.stunT, h.heavy ? 0.6 : 0.36); this.h.play('hit', { fade: 0.03, speed: h.heavy ? 0.8 : 1.2 }); }
  }
  private die(h: Hit) { const g = this.g; this.alive = false; this.st = 'dead'; this.t = 0; this.drop(); this.h.trail.active = false; this.vel.addScaledVector(h.dir, 4); this.h.play('death', { fade: 0.05, speed: 1.3 }); g.stats.kills++; g.fx.soulsFrom(this.pos, this.elite ? 12 : 5, ENEMY[this.kind].qi); g.sound.play('heavy'); if (this.elite) { g.slow(0.25, 0.5); g.post.kick(0.5, 0.4); } else if (h.heavy) g.stopTime(0.05); }
  private begin(move: string, spd: number) { this.st = 'wind'; this.t = 0; this.struck = false; this.move = move; this.spd = spd; this.strikeAt = this.h.hitTime(move, spd); this.h.play(move, { speed: spd, fade: 0.1 }); }
  update(dt: number) {
    const g = this.g, p = g.player; this.t += dt; this.markT -= dt; this.flareT -= dt; if (this.burnT > 0 && this.alive) { this.burnT -= dt; this.burnTick -= dt; g.fx.parts.emit({ n: 1, at: W.copy(this.pos).setY(1), spread: 0.35, speed: [0.2, 0.8], up: 1.6, size: [0.12, 0.3], life: [0.25, 0.5], color: PAL.ember, color2: PAL.emberDeep, shape: 'petal', stretch: 1 }); if (this.burnTick <= 0) { this.burnTick = 0.4; this.hp -= 6 * g.mods.spell; this.flareT = 0.1; if (this.hp <= 0) this.die({ dmg: 0, dir: new THREE.Vector3(), kind: 'spell' }); } }
    const e = ENEMY[this.kind], dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz), face = Math.atan2(dx, dz); let mx = 0, mz = 0; const u = this.h.uniforms.uDissolve;
    switch (this.st) {
      case 'enter': u.value = Math.max(0, 1 - this.t / 0.8); if (this.t > 0.9) { u.value = 0; this.st = 'stalk'; this.t = 0; } break;
      case 'stalk': {
        this.yaw = dampAngle(this.yaw, face, 7, dt); this.cd -= dt; const ranged = this.kind === 'caster', want = ranged ? 8 : this.token ? e.reach * 0.75 : 4.6 + (this.orbit > 0 ? 0.8 : 0), nx = dx / (d || 1), nz = dz / (d || 1); if ((this.strafeT -= dt) < 0) { this.strafeT = rng.range(1.2, 3); this.orbit = rng.sign(); }
        const go = d > want + 0.3 ? 1 : d < want - 0.9 ? -0.7 : 0; mx = nx * go + nz * this.orbit * (go === 0 ? 0.55 : 0.25); mz = nz * go - nx * this.orbit * (go === 0 ? 0.55 : 0.25); for (const o of g.foes) if (o !== this && o.alive) { const ox = this.pos.x - o.pos.x, oz = this.pos.z - o.pos.z, q = Math.hypot(ox, oz); if (q < 1.9 && q > 0.01) { mx += (ox / q) * (1.9 - q); mz += (oz / q) * (1.9 - q); } }
        if (this.cd <= 0 && p.state !== 'dead') { if (ranged) { if (d < 13) { this.begin('e_cast', 1); this.cd = rng.range(2.2, 3.6); } } else if (!this.token && g.tokens < g.maxTokens) { this.token = true; g.tokens++; } else if (this.token && d < e.reach + 0.35) { this.begin(this.elite && rng.next() < 0.6 ? 'e_sweep' : 'e_thrust', this.elite ? 0.95 : rng.range(0.95, 1.12)); if (this.elite) g.fx.decals.add('warn', this.pos.x, this.pos.z, e.reach + 0.5, PAL.red, this.strikeAt, { alpha: 0.5 }); } }
        const sp = e.speed * (this.token ? 1.35 : 0.8), l = Math.max(1, Math.hypot(mx, mz)); this.vel.x = damp(this.vel.x, (mx / l) * sp, 7, dt); this.vel.z = damp(this.vel.z, (mz / l) * sp, 7, dt); if (Math.hypot(this.vel.x, this.vel.z) > 0.5) this.h.play(this.token && d > 4 ? 'run' : 'walk', { loop: true, fade: 0.18, speed: this.token && d > 4 ? 0.95 : 1.25 }); else this.h.play('e_idle', { loop: true, fade: 0.2 }); break; }
      case 'wind': {
        const left = this.strikeAt - this.t; if (left > 0.16) { this.yaw = dampAngle(this.yaw, face, 8, dt); this.lockYaw = this.yaw; } this.vel.multiplyScalar(Math.exp(-9 * dt)); if (left < 0.34 && left + dt >= 0.34 && this.move !== 'e_cast') { g.fx.streaks.star(this.h.tip, this.elite ? 1.5 : 1.0, PAL.red, 0.3); g.sound.play('ui'); } if (left < 0.12 && left > 0) { this.h.trail.active = true; if (d > e.reach * 0.55 && this.move !== 'e_cast') { this.vel.x = Math.sin(this.lockYaw) * 9; this.vel.z = Math.cos(this.lockYaw) * 9; } }
        if (!this.struck && left <= 0) { this.struck = true; if (this.move === 'e_cast') { const f = this.h.socket('talisman_L', new THREE.Vector3()); V.copy(p.pos).addScaledVector(p.vel, 0.18).setY(1.1).sub(f).normalize(); g.shots.fire({ kind: 'orb', from: f, dir: V, speed: 11.5, dmg: this.dmg, hostile: true, life: 2.6 }); g.fx.streaks.glow(f, 1.3, PAL.red, 0.25); g.sound.play('cast'); } else { const wide = this.move === 'e_sweep' ? 2.6 : 0.95; if (d < e.reach + 0.55 && Math.abs(wrapAngle(face - this.lockYaw)) < wide / 2 + 0.25) p.hurt(this.dmg, this.pos, true, this); g.sound.play('swing'); if (this.elite) g.fx.dust(W.copy(this.pos).addScaledVector(V.set(Math.sin(this.lockYaw), 0, Math.cos(this.lockYaw)), 1.6), 6, 1.4); } }
        if (this.t > this.strikeAt + 0.14) this.h.trail.active = false; if (this.t > this.h.duration(this.move, this.spd) * 0.95 && this.st === 'wind') { this.drop(); this.st = 'stalk'; this.cd = this.elite ? rng.range(0.7, 1.4) : rng.range(1.1, 2.4); } break; }
      case 'stun': this.vel.multiplyScalar(Math.exp(-7 * dt)); if (this.stunT <= 0) { this.st = 'stalk'; this.cd = Math.min(this.cd, 0.7); } break;
      case 'dead': this.vel.multiplyScalar(Math.exp(-5 * dt)); u.value = Math.max(0, (this.t - 0.55) / 1.1); if (this.t > 0.6 && this.t < 1.5) g.fx.parts.emit({ n: 2, at: W.copy(this.pos).setY(0.4), spread: 0.6, speed: [0.1, 0.5], up: 1.5, size: [0.05, 0.12], life: [0.5, 1.1], color: PAL.emberDeep, color2: PAL.gold, shape: 'dot' }); if (this.t > 1.75) { this.st = 'gone'; this.h.root.visible = false; } break;
    }
    this.stunT -= dt; this.pos.addScaledVector(this.vel, dt); if (this.alive) g.confine(this.pos, this.radius); const r = this.h.root; r.position.copy(this.pos); r.rotation.y = dampAngle(r.rotation.y, this.yaw, 14, dt); this.h.vel.copy(this.vel); this.h.wind = g.shared.uWind.value; this.h.update(dt);
  }
  /** Return to the pool. */
  park() { this.drop(); this.alive = false; this.st = 'gone'; this.h.root.visible = false; this.h.trail.clear(); }
}
