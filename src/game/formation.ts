import * as THREE from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { FORMATION as F, type Element } from './tuning';
import { hyp, rng, TAU } from './util';

const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), PALE = new THREE.Color(1.25, 1.2, 1.75), RAY = new THREE.Color(0.5, 0.44, 0.85), FIRE = new THREE.Color(1.9, 0.5, 0.1), STORM = new THREE.Color(0.85, 0.7, 1.9), SEAL = new THREE.Color(1.25, 0.85, 0.32), MIST = new THREE.Color(0.2, 0.16, 0.42), DUSK = new THREE.Color(0.5, 0.4, 1.25), STEEL = new THREE.Color(0.10, 0.12, 0.17), BLOOD = new THREE.Color(1.5, 0.03, 0.05);
/** The sword formation that a chain of all four elements calls up. The node woven last decides how it closes: `blade` pours every sword into the middle, `thunder` walks lightning from sword to sword, `flame` turns the ring into a burning wheel, `talisman` roots the soldiers inside to the spot and lets the swords fall one great beat at a time. */
export class Formation {
  on = false; /** Seconds since the call. */ t = 0; way: Element = 'blade'; /** Beats struck so far. */ beat = 0; at = new THREE.Vector3(); private sent = 0; private k = 1; private walk = 0; /** Soldiers inside, and how far from the middle each may be; the ring only gets tighter. */ private bound = new Map<Target, number>(); /** Those too strong to be held: the swords go after them. */ private prey = new Set<Target>();
  /** Chains let go that will end in one. */ due = 0;
  constructor(private g: Game) {}
  private get plan() { return F.ways[this.way]; }
  /** What the hero does with his hands if he stands still: `up` until the swords are about to go, then one `push`. */
  get cue(): '' | 'up' | 'push' { const go = F.rise + F.hold; return this.due > 0 || (this.on && this.t < go - 0.08) ? 'up' : this.on && this.t < go + 0.4 ? 'push' : ''; }
  call(way: Element, at: THREE.Vector3, power: number) {
    const g = this.g, p = g.player; this.end(); g.remnant.clear(); this.on = true; this.t = this.beat = this.sent = 0; this.way = way; this.k = power; this.walk = 0.1; this.at.copy(at).setY(0); const d = V.copy(p.pos).sub(at), gate = d.lengthSq() > 0.04 ? Math.atan2(d.z, d.x) : g.rig.yaw + Math.PI / 2;
    g.fx.swords.call(this.at, gate, (q) => g.confine(q, 0.1)); if (way === 'flame') g.fx.swords.glow(0, FIRE); if (way === 'thunder') g.fx.swords.glow(0, STORM); if (way === 'talisman') g.fx.swords.glow(0, SEAL); const hand = p.h.socket('talisman_L', new THREE.Vector3()); g.fx.streaks.star(hand, 2.1, PAL.violet, 0.24); g.fx.streaks.glow(hand, 1.7, PAL.violetSoft, 0.4); g.fx.light(this.at, PAL.violet, 260, F.rise + F.hold + 1.6); g.fx.decals.add('pool', this.at.x, this.at.z, F.outer * 0.85, DUSK, this.first + 1);
    g.hud.toast((W) => W.formations[way], '#dfe2ff'); g.sound.play('swords'); g.rig.kick(0.1); const near = Math.sqrt(d.lengthSq()); g.rig.pull(near < 4 ? -0.23 : Math.min(0.2, (near - 4) * 0.08), F.rise + F.hold); g.shock(this.at, 0.7); for (const t of this.inside(F.outer)) if (t.thing) continue; else if (t.elite) this.prey.add(t); else this.bound.set(t, hyp(t.pos.x - at.x, t.pos.z - at.z));
  }
  /** Everyone the next beat strikes. */
  private struck() { const near = this.inside(F.reach); for (const t of this.prey) if (t.alive && !near.includes(t) && hyp(t.pos.x - this.at.x, t.pos.z - this.at.z) < F.chase) near.push(t); return near; }
  private inside(r: number) { return this.g.targets().filter((t) => hyp(t.pos.x - this.at.x, t.pos.z - this.at.z) < r + t.radius); }
  /** Seconds from the call to the first beat that lands. */
  get first() { return F.rise + F.hold + F.fly; }
  private spot(a: number, r: number, y: number) { return new THREE.Vector3(this.at.x + Math.cos(a) * r, y, this.at.z + Math.sin(a) * r); }
  private strike(i: number) {
    const g = this.g, W = this.plan, last = i === W.beats - 1, hit = this.struck(), dmg = W.dmg * this.k; g.rig.shake(last ? 0.42 : 0.16); g.sound.play(last ? 'heavy' : 'blade', 1, this.at);
    const e = g.rig.cam.matrixWorld, x = new THREE.Vector3().setFromMatrixColumn(e, 0), y = new THREE.Vector3().setFromMatrixColumn(e, 1); hit.sort((p, q) => p.pos.distanceToSquared(this.at) - q.pos.distanceToSquared(this.at));
    for (const [n, t] of hit.entries()) { const c = t.pos.clone().setY(1.15), a = rng.range(-1.4, 1.4), k = last ? 1.35 : i ? 1 : 0.7; g.fx.streaks.star(c, 0.6 * k, RAY, last ? 0.24 : 0.12);
      if (n < 5) for (let j = 0; j < 3; j++) g.fx.streaks.line(c, k * (j ? rng.range(0.8, 1.4) : 1.9), k * (j ? 0.26 : 0.42), RAY, last ? 0.26 : 0.13, a + j * rng.range(0.9, 1.2)); // a star of a few thin rays, never twice the same
      if (n < 2) { g.fx.threads.spray(c, x, y, n ? 5 : last ? 22 : 11, last ? 3 : 2.3); g.fx.parts.emit({ n: 4, at: c, dir: UP, cone: 1.2, speed: [3, 9], size: [0.05, 0.1], life: [0.3, 0.7], color: STEEL, shape: 'shard', drag: 1, grav: 9 }); }
      if (last || !i) { g.fx.streaks.glow(c, last ? 1.6 : 2.3, BLOOD, 0.55); g.fx.threads.slit(c, x, y, a + 0.5, 1.9); } g.fx.parts.emit({ n: last ? 20 : 7, at: c, dir: UP, cone: 1.1, speed: [4, 13], size: [0.04, 0.09], life: [0.16, 0.42], color: PALE, color2: PAL.violetSoft, shape: 'spark', stretch: 4, drag: 3, grav: 7 }); t.takeHit({ dmg, dir: V.copy(this.at).sub(t.pos).setY(0).normalize().clone(), kind: 'spell', el: this.way, ang: a, quiet: !last || n > 0, tint: RAY, heavy: last, knock: last ? 3 : 0 }); if (this.way === 'flame') t.burnT = Math.max(t.burnT, 2.5 * g.mods.burn); if (this.way === 'talisman') t.markT = Math.max(t.markT, 6); }
    if (!hit.length) g.fx.dust(this.at, 4, 1.2); if (this.way === 'thunder') { const n = 3; let q = this.spot(this.walk * TAU + i * 1.7, F.inner + 0.4, 1); for (let j = 0; j < n; j++) { const e = j < n - 1 ? this.spot(this.walk * TAU + i * 1.7 + (j + 1) * 1.1, F.inner + rng.range(0, 1.5), rng.range(0.6, 1.4)) : (hit[i % Math.max(1, hit.length)]?.pos.clone().setY(1.1) ?? this.at.clone().setY(0.2)); g.fx.bolts.strike(q, e, PAL.bolt, { width: 0.13, life: 0.24, amp: 0.4, branch: 1 }); q = e; } }
    if (last) { if (this.way === 'flame') g.spells.flame(this.at, F.end * this.k, F.reach); else if (this.way === 'thunder') g.spells.bolt(this.at, F.end * this.k, 3.2); else { g.fx.decals.add('shock', this.at.x, this.at.z, F.reach, PAL.violetSoft, 0.45); g.shock(this.at, 1); for (const t of hit) if (t.alive) t.takeHit({ dmg: F.end * this.k, dir: UP.clone().setY(0).setX(1), kind: 'spell', el: this.way, heavy: true, quiet: true }); } }
  }
  update(dt: number) {
    if (!this.on || dt <= 0) return; const g = this.g, W = this.plan, S = g.fx.swords, was = this.t; this.t += dt; const up = F.rise, go = F.rise + F.hold, land = this.first;
    S.glow(Math.min(1, Math.max(0, (this.t - up * 0.75) / 0.25))); if (this.way === 'flame') S.turn(dt * F.spin * Math.min(1, this.t / go) ** 2);
    if ((this.walk -= dt) <= 0 && this.t < land + W.beats * W.every - 0.2) { this.walk = rng.range(0.1, 0.2); const a = rng.range(0, TAU), r = F.inner + rng.range(0.1, 1.2), b = a + rng.sign() * rng.range(0.35, 0.8); g.fx.bolts.strike(this.spot(a, r, rng.range(0.3, 1.4)), this.spot(b, r + rng.range(-0.3, 0.9), rng.range(0.4, 2.8)), rng.next() < 0.4 ? PAL.paleGold : PAL.bolt, { width: rng.range(0.09, 0.17), life: rng.range(0.14, 0.26), amp: 0.7, branch: 2 }); }
    if (this.t < go && g.time % 0.05 < dt) g.fx.parts.emit({ n: 1, at: V.copy(this.at).setY(0.5), spread: 2, speed: [0.1, 0.5], up: 0.4, size: [1.1, 2.2], life: [0.7, 1.2], color: MIST, shape: 'smoke', add: 0.5 });
    for (const [t, far] of this.bound) { if (!t.alive || this.t > land + W.beats * W.every) { this.bound.delete(t); continue; } const x = t.pos.x - this.at.x, z = t.pos.z - this.at.z, d = hyp(x, z), m = Math.max(F.inner - 0.2, far - dt * 7); this.bound.set(t, m); if (d > m) { t.pos.x = this.at.x + (x / d) * m; t.pos.z = this.at.z + (z / d) * m; } if (this.way === 'talisman') t.bind?.(0.1); } // the swords let nobody out
    while (this.sent < W.beats && this.t >= go + this.sent * W.every) { const goals = this.struck().map((t) => t.pos.clone().setY(1.1)); if (!goals.length) goals.push(this.at.clone().setY(0.1)); S.send(Math.ceil(F.count / W.beats), goals, W.every * 0.6, this.way === 'talisman' ? 0.85 : 0.55); if (!this.sent) { g.rig.pull(F.back[g.stage], W.beats * W.every + 0.35); g.sound.play('loose'); } this.sent++; }
    while (this.beat < W.beats && this.t >= land + this.beat * W.every) this.strike(this.beat++); if (this.beat >= W.beats && was < this.t && this.t > land + W.beats * W.every + 0.3) { this.on = false; g.remnant.leave(this.at, this.k); }
  }
  private end() { this.on = false; this.bound.clear(); this.prey.clear(); this.g.fx?.swords.clear(); }
  /** Drops it, and any that is still to come. */
  clear() { this.due = 0; this.end(); }
}
