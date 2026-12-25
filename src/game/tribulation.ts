import * as THREE from 'three';
import type { Game } from './Game';
import { PAL } from './fx';
import type { Target } from './combat';
import { Rod } from './rod';
import { POOL, STORM, TRIBULATION as T } from './tuning';
import { damp, hyp, rng } from './util';

interface Bolt { x: number; z: number; r: number; t: number; at: number; dmg: number; kind: 'bolt' | 'heavy' | 'sword'; counted: boolean; /** Drawn by the sword in the ground. */ drawn: boolean }
/** [ref] Heavenly tribulation: a counted barrage. Bolts are telegraphed, hurt everyone, and can be parried to steal their power. */
export class Tribulation {
  active = false; left = 0; struck = 9; /** Distance from the player to the last strike. */ struckAt = 0; private far = 0; pending: Bolt[] = []; next = 0; private n = 0; private done: (() => void) | null = null; absorbed = 0;
  /** How far the storm has worked itself up: 0 without one, 1 at the last strike. */ fury = 0; /** Seconds of drift the clouds are ahead of the clock. */ race = 0; /** A flash inside the sea of clouds: where, how strong. */ sheet = new THREE.Vector3(); /** Seconds a borrowed strike stays in the weapon yet. */ held = 0; private total = 1; private reds = 0; private flash = 0; private spark = 0; private told = false;
  readonly rod: Rod; constructor(private g: Game) { this.rod = new Rod(g); }
  start(count: number, done: () => void) { this.active = true; this.left = count; this.n = 0; this.next = 1.6; this.done = done; this.absorbed = 0; this.total = Math.max(1, count); this.reds = 0; this.told = false; this.g.pools.gather(); this.g.hud.trib(true, count); }
  /** Red strikes are among the blue ones by now. */
  get red() { return this.active && this.left <= this.total * STORM.red; }
  call(x: number, z: number, r: number, delay: number, dmg: number, kind: Bolt['kind'], counted = false, drawn = false) { this.pending.push({ x, z, r, t: 0, at: delay, dmg, kind, counted, drawn }); this.g.fx.decals.add('warn', x, z, r, kind === 'bolt' ? PAL.violetSoft : PAL.redSoft, delay, { alpha: kind === 'heavy' ? 0.95 : 0.75 }); if (kind === 'sword') this.g.shots.fire({ kind: 'blade', from: new THREE.Vector3(x, 9, z), dir: new THREE.Vector3(0, -1, 0), speed: 45, dmg: 0, delay: Math.max(0, delay - 0.2), life: 0.21, hostile: true }); }
  /** Time until the nearest telegraphed strike that would hit p, and the middle of what to run from: the strike, or the water it goes through. Used by the self-play bot. */
  threat(p: THREE.Vector3) { let best = 99, b: { x: number; z: number } | null = null; const P = this.g.pools, own = P.under(p); for (const q of this.pending) if (q.at - q.t < best) { const water = own && q.kind !== 'sword' && P.met(q.x, q.z, q.r) === own; if (water || hyp(q.x - p.x, q.z - p.z) < q.r + 0.4) { best = q.at - q.t; b = water ? own : q; } } return { time: best, bolt: b }; }
  /** [ours] What came down at `from` runs on: to the nearest foe, from him to the nearest who has not had it, and so on, weaker each time. Never to the hero. `first` is the one it starts with, whoever stands nearer. */
  leap(from: THREE.Vector3, o: { reach: number; most: number; keep: number; bind?: number }, dmg: number, red = false, first?: Target) {
    const g = this.g, had = new Set<Target>(); let last: Target | null = null, x = from.x, z = from.z;
    for (let i = 0; i < o.most; i++) {
      let to: Target | null = first && !i ? first : null, best = o.reach; if (!to) for (const t of g.targets()) { const d = hyp(t.pos.x - x, t.pos.z - z) - t.radius; if (!had.has(t) && !t.thing && t.alive && d < best) { best = d; to = t; } } if (!to) break;
      const t = to, by = last, k = dmg * Math.pow(o.keep, i), dir = new THREE.Vector3(t.pos.x - x, 0, t.pos.z - z).normalize(); had.add(t); last = t; x = t.pos.x; z = t.pos.z;
      g.spells.after(STORM.gap * (i + 1), () => { g.fx.leap(by ? by.pos.clone().setY(by.pos.y + by.height * 0.6) : from, t.pos.clone().setY(t.pos.y + t.height * 0.6), red); if (!t.alive) return; t.takeHit({ dmg: k, dir, kind: 'bolt', el: 'thunder', knock: 1.5, ang: 1.3 }); if (o.bind) t.bind?.(o.bind); });
    }
    return had.size;
  }
  /** A blow has landed on `t`: if a borrowed strike sits in the weapon, it goes. */
  loose(t: Target) { if (this.held <= 0) return; const g = this.g, H = STORM.held; this.held = 0; g.deeds.did('held'); this.leap(g.player.h.tip.clone(), H, H.dmg * g.mods.spell, false, t); g.sound.play('bolt'); g.rig.shake(0.2); g.fx.onLight(0.4); }
  private weather(dt: number) {
    const w = this.active ? 0.2 + 0.8 * (1 - this.left / this.total) : 0, [a, b] = STORM.race as [number, number]; this.fury = this.active || this.fury > 0.004 ? damp(this.fury, w, this.active ? 1.4 : 2.2, dt) : 0; if (this.fury > 0) this.race += dt * Math.min(1, this.fury * 5) * (a + (b - a) * this.fury);
    this.sheet.z = this.sheet.z > 0.004 ? this.sheet.z * Math.exp(-7 * dt) : 0; if (this.active && (this.flash -= dt) <= 0) { this.flash = rng.range(0.25, 1.5) * (1.25 - 0.8 * this.fury); if (this.sheet.z < 0.15 || rng.next() < 0.5) { const a = rng.range(-0.62, 0.62), q = rng.range(55, 110), at = this.g.player.pos; this.sheet.set(at.x + Math.sin(a) * q, at.z - Math.cos(a) * q, 0); /* on the sea of clouds beyond the rim: the camera looks down there, and never up at the sky */ } this.sheet.z = rng.range(0.45, 0.8) + 0.45 * this.fury; this.g.sound.thunder(0.3 + 0.7 * this.sheet.z); }
    if (this.held > 0) { this.held = Math.max(0, this.held - dt); const g = this.g, h = g.player.h; if ((this.spark -= dt) <= 0 && this.held > 0) { this.spark = this.held < 1.2 ? 0.16 : 0.07; g.fx.crackle(h.base, h.tip); } }
  }
  update(dt: number) {
    const g = this.g, p = g.player; this.struck += dt; this.weather(dt);
    if (this.active && (this.far -= dt) <= 0) { // [ref] four or five bolts share the frame, so harmless ones land outside the ring
      this.far = rng.range(0.1, 0.34); const a = rng.range(-2.45, -0.7), q = rng.range(10, 21), b = new THREE.Vector3(p.pos.x + Math.cos(a) * q, -0.2, p.pos.z + Math.sin(a) * q), off = g.stage === 'peak' && hyp(b.x, b.z) > 15; if (off) b.y = -7.5; const t = b.clone().add(new THREE.Vector3(rng.range(-2, 2), 26, -2));
      g.fx.bolts.strike(t, b, PAL.bolt, { width: 0.15, life: rng.range(0.3, 0.6), amp: 0.17, branch: 1, bead: 1 }); g.fx.streaks.glow(b.setY(b.y + 0.6), off ? 3.4 : 1.5, PAL.blueSoft, 0.3);
    }
    if (this.active && this.left - this.pending.filter((b) => b.counted).length > 0 && (this.next -= dt) <= 0) {
      this.next = (1 / T.rate) * rng.range(0.6, 1.4); this.n++; const heavy = this.left - this.pending.filter((b) => b.counted).length <= this.total * STORM.red && this.reds++ % STORM.every === 0, hunt = heavy || this.n % 2 === 0; let x: number, z: number; const drawn = hunt && this.rod.draws();
      if (drawn) { x = this.rod.pos.x; z = this.rod.pos.z; } else if (hunt) { x = p.pos.x + p.vel.x * 0.45 + rng.range(-0.6, 0.6); z = p.pos.z + p.vel.z * 0.45 + rng.range(-0.6, 0.6); } else { const a = rng.range(0, 6.283), q = rng.range(2.5, 9); x = p.pos.x + Math.cos(a) * q; z = p.pos.z + Math.sin(a) * q; } this.call(x, z, heavy ? T.heavyRadius : T.radius, heavy ? T.heavyTelegraph : T.telegraph, heavy ? T.heavyDmg : T.dmg, heavy ? 'heavy' : 'bolt', true, drawn);
    } this.rod.update(dt);
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const b = this.pending[i]!; b.t += dt; if (b.t < b.at) continue; this.pending.splice(i, 1); const at = new THREE.Vector3(b.x, 0, b.z);
      if (b.kind === 'sword') { g.fx.streaks.glow(at.clone().setY(0.4), 1.6, PAL.red, 0.25); g.fx.decals.add('shock', b.x, b.z, b.r * 1.3, PAL.redSoft, 0.4); g.fx.dust(at, 7, 1.7); g.sound.play('blade', 1, at); } else { g.fx.strike(at, b.r, b.kind === 'heavy', b.counted ? (this.left % 4 === 1 ? 2 : 1) : 0); this.struck = 0; g.sound.play('bolt', 1, at); g.shock(at, 0.7); }
      const d = (this.struckAt = hyp(p.pos.x - b.x, p.pos.z - b.z)); g.rig.shake(b.kind === 'heavy' ? 0.45 : d < 6 ? 0.22 : 0.1);
      const pool = b.kind === 'sword' ? null : g.pools.met(b.x, b.z, b.r), near = d < b.r + 0.25; if (near || (pool && g.pools.under(p.pos) === pool)) { const o = p.hurt(b.dmg * (b.kind === 'sword' ? 1 : 1 - g.mods.resist) * (near ? 1 : POOL.hero), near ? at : new THREE.Vector3(pool!.x, 0, pool!.z), true); if (o === 'parry' && b.kind !== 'sword') { this.absorbed++; p.heal(24); p.addCharge(1); this.held = STORM.held.secs; g.hud.toast((W) => W.hud.borrowed, '#b9a8ff'); if (!this.told) { this.told = true; g.hud.line((W) => W.lines.held, 2.8); } if (g.mods.echo) for (const t of g.targets().slice(0, 4)) g.spells.after(0.15 + rng.next() * 0.2, () => t.alive && g.spells.bolt(t.pos.clone(), 90 * g.mods.spell, 1.8)); } }
      const had = new Set<Target>(); if (b.kind !== 'sword') for (const t of g.targets()) if (hyp(t.pos.x - b.x, t.pos.z - b.z) < b.r + t.radius && had.add(t)) t.takeHit({ dmg: b.dmg * 1.3, dir: t.pos.clone().sub(at).setY(0).normalize(), kind: 'bolt', el: 'thunder', heavy: true, knock: 4, ang: 1.3 });
      if (pool) g.pools.shock(pool, b.dmg, b.kind === 'heavy', had);
      if (b.drawn) this.rod.struck(b.dmg, b.kind === 'heavy'); else if (b.counted) this.leap(at.clone().setY(0.3), STORM.leap, b.dmg * STORM.leap.dmg, b.kind === 'heavy');
      if (b.counted) { this.left--; g.hud.trib(true, this.left, this.red); if (this.left <= 0) { this.active = false; g.hud.trib(false); const f = this.done; this.done = null; f?.(); } }
    }
  }
  clear() { this.rod.clear(); this.active = false; this.pending = []; this.done = null; this.fury = this.held = this.sheet.z = 0; this.g.hud.trib(false); }
}
