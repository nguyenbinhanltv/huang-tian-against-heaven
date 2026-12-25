import * as THREE from 'three';
import { heft, type Hit, type Target } from './combat';
import type { Game } from './Game';
import type { Decal } from './vfx/decals';
import { PAL } from './fx';
import { Humanoid } from './humanoid';
import { ABYSS, BEAST, FINISH, HIT, REEL, SENSE, TELL } from './tuning';
import { clamp, damp, dampAngle, hyp, rng, wrapAngle } from './util';

const V = new THREE.Vector3(), W = new THREE.Vector3(), F = new THREE.Vector3();
type St = 'enter' | 'stalk' | 'wind' | 'roll' | 'open' | 'stun' | 'cling' | 'heave' | 'spring' | 'dead' | 'gone';
type Move = 'q_sweep' | 'q_slam' | 'q_curl';

/** [ref 130.5 to 136.5 s] The scaled beast of the broken ledge. It fights with its tails: a coil, one whip right round, and a crimson crescent that hangs in the air.
 *  The trailer shows only the sweep. The slam in front and the rolling charge are ours, so that neither its nose nor the far side of the ledge is a safe place to stand. */
export class Beast implements Target {
  readonly kind = 'beast'; h: Humanoid; pos = new THREE.Vector3(); radius: number = BEAST.radius; height: number = BEAST.height; alive = true; hp = 1; max = 1; elite = true; markT = 0; burnT = 0; flareT = 0; stunT = 0; openT = 0; robbed = false; st: St = 'gone'; vel = new THREE.Vector3(); yaw = 0; token = false; move: Move = 'q_sweep'; strikeAt = 0; t = 0;
  /** 0 to 1: how close it is to losing its footing. */ posture = 0;
  private struck = false; private cd = 1; private dmg = 1; private lock = 0; private again = 0; private last: Move | '' = ''; private burnTick = 0; private flinch = 0; private dustT = 0; private spd = 1; private told = false; private mark: Decal | null = null; /** Which way it goes over the brink, and whether it is on its way there. */ private way = new THREE.Vector3(); private sail = false; private fell = false; /** Springs still to come, by how much life was left when it was last counted. */ private leaps = 0; /** Metres above the ground, how fast it rises, and how far beyond the last step it may still be. */ private y = 0; private vy = 0; private loose = 0; /** What it does now it does out of a spring. */ private sprung = false; private hinted = false; /** How often it was caught in the air. */ caught = 0;
  constructor(private g: Game) { this.h = new Humanoid(g.kit, 'beast', null, g.shared, g.res, { scale: BEAST.scale, rim: '#8f9db0', rimK: 0.22, tint: '#8d868b', trail: '#ff4a2a', outline: true }); this.h.root.visible = false; g.scene.add(this.h.root, this.h.trail.mesh); }
  spawn(x: number, z: number, scale: number) {
    this.pos.set(x, 0, z); this.alive = true; this.max = this.hp = BEAST.hp * scale; this.dmg = BEAST.dmg * (0.85 + 0.15 * scale); this.robbed = false; this.markT = this.burnT = this.flareT = this.stunT = this.openT = this.posture = this.flinch = this.again = 0; this.last = ''; this.sail = this.fell = false; this.leaps = 0; this.y = this.vy = this.loose = 0; this.vel.set(0, 0, 0); this.cd = 0.7; this.told = false; this.yaw = Math.atan2(this.g.player.pos.x - x, this.g.player.pos.z - z); this.h.root.rotation.y = this.yaw; this.h.root.position.copy(this.pos); this.h.reset(); this.h.uniforms.uDissolve.value = 1; this.h.root.visible = true; this.go('enter'); this.h.play('q_roar', { fade: 0 });
  }
  spent = false; readonly toll = FINISH.beast; get down() { return this.alive && this.st === 'stun' && !this.spent && this.stunT > 0.3; }
  get committed() { return this.st === 'roll' || (this.st === 'wind' && !this.struck); }
  /** Seconds until its blow lands on somebody at `p`, or 99. A rolling beast lands whenever it arrives. */
  threat(p: THREE.Vector3) {
    if (!this.committed) return 99; const x = p.x - this.pos.x, z = p.z - this.pos.z, d = hyp(x, z), left = this.strikeAt - this.t, B = BEAST, along = x * Math.sin(this.yaw) + z * Math.cos(this.yaw), wide = Math.abs(x * Math.cos(this.yaw) - z * Math.sin(this.yaw)), eta = (d - B.roll.width - 0.45) / B.roll.speed;
    if (this.st === 'roll') return !this.struck && along > 0 && wide < 2.2 ? Math.max(0, eta) : 99; return this.move === 'q_curl' ? (d < 12 ? left + Math.max(0, eta) : 99) : d < (this.move === 'q_sweep' ? B.sweep.reach : B.slam.reach) + 0.5 ? left : 99;
  }
  private go(s: St) { this.sprung = false; this.st = s; this.t = 0; this.struck = false; }
  takeHit(h: Hit) {
    if (!this.alive || this.st === 'enter' || this.st === 'gone') return; const g = this.g, marked = this.markT > 0 && h.kind === 'spell' && h.el !== 'talisman', rolled = this.st === 'roll' && h.kind !== 'counter'; // a rolled-up beast is all scales
    this.hp -= h.dmg * (marked ? 1.3 : 1) * (this.st === 'stun' || this.st === 'cling' ? BEAST.open : 1) * (rolled ? 0.3 : 1) * (this.openT > 0 ? SENSE.openK : 1); this.flareT = HIT.flare; if (this.st !== 'roll') this.h.jolt(h.dir, heft(h) * REEL.lord); this.h.flash(PAL.crimson, h.quiet ? 0.35 : 0.92, h.quiet ? 6 : 3.4); W.copy(this.pos).setY(0.95); W.addScaledVector(h.dir, -0.5);
    if (!h.quiet && this.hp > 0) { g.fx.hit(W, h.dir, h.ang ?? 0.3, !!h.heavy, h.el === 'flame' ? PAL.ember : h.el === 'talisman' ? PAL.gold : (h.tint ?? PAL.violet), h.kind === 'counter'); if (h.heavy) g.fx.streaks.cut(W, 1.5, 3.4, PAL.ember, 0.22); } // [ref 133.4 s] an upright orange line through the body
    if (this.sail) this.stay(); if (this.st === 'cling' && h.heavy && this.hp < this.max * ABYSS.weak) this.hp = 0; if (this.hp <= 0) return this.die(h); if (this.st === 'stun' || this.st === 'cling' || this.st === 'heave') return; this.posture += (h.posture ?? 0) / BEAST.posture + h.dmg / (BEAST.hp * 1.5); this.flinch += h.dmg;
    if (h.heavy && !h.quiet && this.aloft) { this.caught++; return this.topple(h, true); } if (this.posture >= 1 || (this.st === 'roll' && h.kind === 'counter')) return this.topple(h);
    if (this.st === 'stalk' && this.flinch > BEAST.flinch) { this.flinch = 0; this.h.play('q_hit', { fade: 0.04 }); this.cd = Math.max(this.cd, 0.3); }
  }
  /** [ours] In the air, or not yet on its feet after it: whoever has gone after it can bring it down with one heavy blow. */
  private get aloft() { return (this.st === 'spring' && this.t > 0.13) || (this.st === 'wind' && this.sprung && this.t < BEAST.spring.grace); }
  /** Down on its side it goes. */
  private topple(h: Hit, caught = false) {
    const g = this.g; g.spells.scar(this.pos); this.sprung = false; this.posture = 0; this.flinch = 0; this.again = 0; this.go('stun'); this.spent = false; this.stunT = BEAST.stagger; this.vel.copy(h.dir).multiplyScalar(4); this.h.play('q_down', { fade: 0.06 }); g.slow(0.3, 0.45); g.hud.toast((W) => (caught ? W.hud.chased : W.hud.broken), '#ffd58a'); g.fx.decals.add('shock', this.pos.x, this.pos.z, 5.5, PAL.gold, 0.7); g.fx.dust(this.pos, 16, 2.2); g.sound.play('heavy', 1, this.pos); g.rig.shake(caught ? 0.6 : 0.4); if (caught) { g.fx.streaks.star(W.copy(this.pos).setY(this.y + 0.9), 1.3, PAL.gold, 0.16); g.shock(this.pos, 1.2); g.stopTime(0.05); }
  }
  /** [ref 136.1 to 136.5 s] Red lightning comes down on it and a fan of burning thorns goes up. */
  private die(h: Hit) {
    const g = this.g, off = this.st === 'cling'; this.hp = 0; this.alive = false; this.go('dead'); g.deeds.slain(); this.vel.copy(h.dir).multiplyScalar(3); this.h.play('q_death', { fade: 0.08 }); g.stats.kills++; g.forge.felled(); g.stopTime(0.05); g.slow(0.55, 0.7); g.post.kick(0.45, 0.35); g.post.flash = 0.16; g.rig.shake(0.8); g.sound.play('roar', 1, this.pos); g.sound.play('bolt', 1, this.pos); g.fx.doom(this.pos, BEAST.burst); g.shock(this.pos, 2); if (g.mods.hunt) g.spells.hunt(this.pos, g.mods.hunt); if (off) { this.fell = true; this.vel.copy(this.way).multiplyScalar(ABYSS.on * 0.5); this.vy = 0.8; this.h.play('q_brink', { loop: true, fade: 0.1, speed: 1.9 }); g.fx.verge(this.pos, this.way); g.sound.play('plunge', 1, this.pos); }
  }
  /** It rolled over the brink, and got its claws into it. */
  private hold() {
    const g = this.g; this.go('cling'); this.sail = false; this.vel.set(0, 0, 0); this.stunT = ABYSS.cling; this.posture = this.flinch = this.again = 0; this.yaw = Math.atan2(-this.way.x, -this.way.z); this.h.root.rotation.y = this.yaw; this.pos.addScaledVector(this.way, -0.15); this.h.play('q_brink', { loop: true, fade: 0.08 });
    g.fx.verge(this.pos, this.way); g.fx.dust(this.pos, 14, 2.2); g.shock(this.pos, 1); g.slow(0.3, 0.45); g.rig.shake(0.45); g.sound.play('heavy', 1, this.pos); g.sound.play('growl', 1, this.pos); g.hud.toast((W) => W.hud.verge, '#ffd58a');
  }
  begin(m: Move, spd = 1) {
    const g = this.g; this.go('wind'); this.mark = null; this.move = this.last = m; this.spd = spd; this.strikeAt = m === 'q_curl' ? BEAST.roll.wind / spd : this.h.hitTime(m, spd); this.h.play(m, { speed: spd, fade: 0.12 }); g.sound.play(m === 'q_sweep' ? 'heave' : 'growl', 1, this.pos);
    if (m === 'q_slam') { V.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.mark = g.fx.decals.add('warn', this.pos.x + V.x * 1.8, this.pos.z + V.z * 1.8, BEAST.slam.reach - 0.8, PAL.redSoft, this.strikeAt, { alpha: 0.6 }); }
  }
  /** Rests between moves: shorter once it is hurt. */
  private rest(k = 1) { this.go('stalk'); this.cd = rng.range(0.7, 1.3) * k * (this.hp < this.max / 2 ? 0.7 : 1); }
  private choose(d: number, off: number) {
    const hurt = this.hp < this.max / 2; if (d > 6.4) { if (d > 7.2 || rng.next() < 0.5) this.begin('q_curl', hurt ? 1.15 : 1); else this.cd = 0.3; return; }
    if (d > BEAST.sweep.reach - 0.7) { this.cd = 0.12; return; } const front = off < 0.7 && d < BEAST.slam.reach + 0.3; if (front && this.last !== 'q_slam' && rng.next() < 0.45) this.begin('q_slam', hurt ? 1.12 : 1); else { this.again = hurt ? 1 : 0; this.begin('q_sweep'); }
  }
  /** The crescent: it opens with the tails, and everyone between the body and their tips is caught, but for the gap behind the shoulder they started from. */
  private sweep(d: number, face: number) {
    const g = this.g, S = BEAST.sweep; g.sound.play('swing', 1, this.pos); g.rig.shake(0.22); g.fx.dust(this.pos, 10, 2.4); if (d < S.reach + 0.35 && Math.abs(wrapAngle(face - this.lock)) < S.arc / 2 + 0.1) g.player.hurt(this.dmg, this.pos, true, this);
  }
  update(dt: number) {
    if (this.st === 'gone') return; const g = this.g, p = g.player, B = BEAST; this.t += dt; this.markT -= dt; this.openT -= dt; this.flareT -= dt; this.flinch = Math.max(0, this.flinch - dt * 40); if (this.st !== 'stun') this.posture = Math.max(0, this.posture - dt * 0.012);
    if (this.burnT > 0 && this.alive) { this.burnT -= dt; g.fx.parts.emit({ n: 1, at: W.copy(this.pos).setY(1.4), spread: 0.8, speed: [0.2, 0.8], up: 1.6, size: [0.14, 0.34], life: [0.25, 0.5], color: PAL.ember, color2: PAL.emberDeep, shape: 'petal', stretch: 1 }); if ((this.burnTick -= dt) <= 0) { this.burnTick = 0.4; this.hp = Math.max(1, this.hp - 7 * g.mods.spell); this.flareT = 0.1; } }
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = hyp(dx, dz), face = Math.atan2(dx, dz), off = Math.abs(wrapAngle(face - this.yaw)), u = this.h.uniforms.uDissolve;
    switch (this.st) {
      case 'enter': u.value = Math.max(0, 1 - this.t / 0.7); this.yaw = dampAngle(this.yaw, face, 2, dt); if (!this.told && this.t > 0.7) { this.told = true; g.sound.play('roar', 1, this.pos); g.rig.shake(0.5); g.post.kick(0.35, 0.5); g.shock(this.pos, 1.4); g.fx.dust(this.pos, 18, 2.4); } if (this.t > this.h.duration('q_roar')) { u.value = 0; this.rest(0.5); } break;
      case 'stalk': {
        if (this.hp < this.max * (B.spring.at[this.leaps] ?? 0) && p.state !== 'dead' && p.state !== 'rite') { this.spring(); break; } this.cd -= dt; this.yaw = dampAngle(this.yaw, face, 2.6, dt); const go = d > 3.1 ? 1 : d < 1.7 ? -0.5 : 0, sp = B.speed * (d > 7 ? 1.5 : 1), k = go * sp * Math.max(0.2, Math.cos(off)); this.vel.x = damp(this.vel.x, Math.sin(this.yaw) * k, 5, dt); this.vel.z = damp(this.vel.z, Math.cos(this.yaw) * k, 5, dt);
        if (this.h.clip !== 'q_hit' || this.t > 0.42) { const v = hyp(this.vel.x, this.vel.z); if (v > 0.4 || off > 0.5) this.h.play('q_walk', { loop: true, fade: 0.2, speed: clamp(v / 2.1, 0.75, 2) }); else this.h.play('q_idle', { loop: true, fade: 0.25 }); }
        if (this.cd <= 0 && p.state !== 'dead' && p.state !== 'rite') this.choose(d, off); break; }
      case 'wind': {
        const left = this.strikeAt - this.t; this.vel.multiplyScalar(Math.exp(-8 * dt)); if (left > (this.move === 'q_curl' ? 0.12 : 0.2)) { this.yaw = dampAngle(this.yaw, face, this.move === 'q_sweep' ? 5 : 3.4, dt); this.lock = this.yaw; if (this.mark) { this.mark.x = this.pos.x + Math.sin(this.yaw) * 1.8; this.mark.z = this.pos.z + Math.cos(this.yaw) * 1.8; } }
        if (left < TELL.lead && left + dt >= TELL.lead) { g.fx.tell(this.h.socket(this.move === 'q_sweep' ? 'tail' : this.move === 'q_slam' ? 'mouth' : 'core', W), 1.6); g.sound.play('ui', 1, this.pos); if (this.move === 'q_curl') g.fx.decals.add('lane', this.pos.x + Math.sin(this.yaw) * 6.5, this.pos.z + Math.cos(this.yaw) * 6.5, 1.2, PAL.redSoft, left, { sz: 6.5, rot: this.yaw, alpha: 0.7 }); }
        if (this.move === 'q_sweep' && left < 0.09 && left + dt >= 0.09) g.fx.slashes.sweep(this.pos, this.lock, B.sweep.reach, B.sweep.arc, PAL.crimson);
        if (this.move === 'q_curl') { if (left <= 0) { this.go('roll'); this.h.play('q_ball', { loop: true, fade: 0.05, speed: 1.2 }); g.sound.play('heave', 1, this.pos); } break; }
        if (!this.struck && left <= 0) { this.struck = true; if (this.move === 'q_sweep') this.sweep(d, face); else { V.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); W.copy(this.pos).addScaledVector(V, 1.4); g.fx.decals.add('shock', W.x, W.z, 3.6, PAL.dust, 0.5); g.fx.crack(W, 1.75); g.fx.dust(W, 22, 2.6); g.shock(W, 1.2); g.rig.shake(0.5); g.sound.play('heavy', 1, this.pos); if (d < B.slam.reach + 0.3 && Math.abs(wrapAngle(face - this.yaw)) < B.slam.arc / 2) p.hurt(this.dmg * 1.1, this.pos, true, this); } }
        if (this.st === 'wind' && this.t > this.h.duration(this.move, this.spd) * (this.again > 0 && this.move === 'q_sweep' ? 0.72 : 0.96)) { if (this.again > 0 && this.move === 'q_sweep' && d < B.sweep.reach + 1.5) { this.again--; this.begin('q_sweep', 1.15); } else this.rest(); } break; }
      case 'roll': {
        const R = B.roll; V.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); if (!this.sail) this.yaw += clamp(wrapAngle(face - this.yaw), -1, 1) * (V.x * dx + V.z * dz > 0 ? R.steer : 0) * dt; const k = Math.min(1, this.t / 0.18); this.vel.copy(V).multiplyScalar(R.speed * k);
        if ((this.dustT -= dt) <= 0) { this.dustT = 0.05; g.fx.dust(this.pos, 4, 1.8); g.fx.scrape(W.copy(this.pos).setY(0.1), F.copy(V).negate()); } if (!this.struck && d < B.roll.width + 0.45) { this.struck = true; if (p.hurt(this.dmg * 1.15, this.pos, true, this) === 'hit') g.rig.shake(0.3); if ((this.st as St) !== 'roll') break; }
        if (this.sail) { if (g.over(this.pos.x, this.pos.z)) this.hold(); else if (this.t > R.time + 0.8) this.stay(); /* a rock was in the way */ else break; } const l = hyp(this.pos.x, this.pos.z), wall = l > g.edge - this.radius - 0.3 && this.pos.x * V.x + this.pos.z * V.z > 0; if (wall && this.ends()) { this.sail = true; this.loose = 99; this.way.copy(V); break; } if (this.t > R.time || wall) { this.go('open'); this.h.play('q_open', { fade: 0.05 }); if (wall) { g.rig.shake(0.35); g.fx.dust(this.pos, 16, 2.2); g.sound.play('heavy', 1, this.pos); } } break; }
      case 'spring': { const T = B.spring, k = clamp((this.t - 0.13) / (T.time - 0.25)); this.yaw = dampAngle(this.yaw, face, 9, dt); this.vel.copy(this.way).multiplyScalar(k > 0 && k < 1 ? this.bound / (T.time - 0.25) : 0); this.y = T.high * 4 * k * (1 - k); if (k >= 1 && !this.struck) { this.struck = true; g.fx.dust(this.pos, 16, 2.4); g.rig.shake(0.3); g.sound.play('heavy', 1, this.pos); } if (this.t > T.time) { this.y = 0; this.vel.set(0, 0, 0); this.begin('q_curl', this.hp < this.max / 2 ? 1.15 : 1); this.sprung = true; if (!this.hinted && !g.hud.saying && g.inFight) { this.hinted = true; g.hud.line((W) => W.lines.chase, 4.5); } } break; }
      case 'open': this.vel.multiplyScalar(Math.exp(-6 * dt)); if (this.t > this.h.duration('q_open') + 0.25) this.rest(1.1); break;
      case 'stun': this.vel.multiplyScalar(Math.exp(-6 * dt)); if (this.stunT <= 0) this.rest(0.6); break;
      case 'cling': this.y = damp(this.y, -ABYSS.sag, 14, dt); if (this.stunT <= 0) { this.go('heave'); this.h.play('q_heave', { fade: 0.08 }); g.sound.play('heave', 1, this.pos); } break;
      case 'heave': { const k = clamp(this.t / 0.55); this.y = -ABYSS.sag * (1 - k * k * (3 - 2 * k)); this.vel.copy(this.way).multiplyScalar(this.t < 0.62 ? -2.4 : 0); if (this.t > this.h.duration('q_heave')) { this.y = 0; this.vel.set(0, 0, 0); this.loose = g.beyond(this.pos, this.radius); this.rest(0.8); } break; }
      case 'dead': if (this.fell) { const was = this.y; this.vy -= ABYSS.drop * 0.8 * dt; this.y += this.vy * dt; this.vel.multiplyScalar(Math.exp(-0.8 * dt)); if (was > g.haze && this.y <= g.haze) g.fx.swallow(this.pos, g.haze); u.value = clamp((this.t - 0.75) / 0.5); if (this.t >= 0.5 && this.t - dt < 0.5) g.fx.soulsFrom(W.copy(this.pos).addScaledVector(this.way, -2.5), 22, BEAST.qi); if (this.t > 2.7) { this.st = 'gone'; this.h.root.visible = false; } break; }
        this.vel.multiplyScalar(Math.exp(-5 * dt)); u.value = Math.max(0, (this.t - 1.3) / 1.3); if (this.t >= 0.5 && this.t - dt < 0.5) g.fx.soulsFrom(this.pos, 22, BEAST.qi); if (this.t > 1.2 && this.t < 2.4) g.fx.parts.emit({ n: 4, at: W.copy(this.pos).setY(0.6), spread: 1.4, speed: [0.1, 0.6], up: 1.6, size: [0.05, 0.13], life: [0.5, 1.2], color: PAL.emberDeep, color2: PAL.gold, shape: 'dot' }); if (this.t > 2.7) { this.st = 'gone'; this.h.root.visible = false; } break;
    }
    if (this.y > 0 && this.st !== 'spring' && !this.fell) this.y = Math.max(0, this.y - 7 * dt); /* struck down in the middle of a spring */ this.stunT -= dt; this.pos.addScaledVector(this.vel, dt); if (this.loose && this.st === 'stalk') this.loose = Math.max(0, this.loose - 5 * dt); if (this.alive) { g.confine(this.pos, this.radius, this.loose); this.shove(); } const r = this.h.root; r.position.copy(this.pos); r.position.y += this.y; r.rotation.y = this.yaw; this.h.vel.copy(this.vel); this.h.update(dt);
  }
  /** Metres the spring in hand will carry it. */ private bound = 0;
  /** Away from the hero to where there is room to come rolling from: best with him between itself and the brink. */
  private spring() {
    const g = this.g, p = g.player.pos, R = g.edge - this.radius - 0.4, away = Math.atan2(this.pos.x - p.x, this.pos.z - p.z); let best = -1; this.leaps = BEAST.spring.at.filter((k) => this.hp < this.max * k).length; /* a blow that takes it past both marks costs it one */ this.go('spring');
    for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const x = Math.sin(away + a), z = Math.cos(away + a); let q = 0; while (q < BEAST.spring.far && hyp(this.pos.x + x * (q + 0.4), this.pos.z + z * (q + 0.4)) < R && !g.solids.some((c) => hyp(this.pos.x + x * (q + 0.4) - c[0]!, this.pos.z + z * (q + 0.4) - c[1]!) < c[2]! + this.radius)) q += 0.4;
      const tx = p.x - this.pos.x - x * q, tz = p.z - this.pos.z - z * q, l = hyp(tx, tz) || 1; let brink = 0; for (let s = 1; s < 9 && !brink; s++) if (g.over(p.x + (tx / l) * s, p.z + (tz / l) * s)) brink = 1; const k = Math.min(l, 9) + brink * 2.5 - Math.abs(a) * 0.4; if (k > best) { best = k; this.way.set(x, 0, z); this.bound = q; }
    }
    this.posture *= 0.5; this.flinch = 0; this.h.play('q_spring', { fade: 0.06 }); g.sound.play('growl', 1, this.pos); g.fx.dust(this.pos, 10, 2);
  }
  /** Not over the brink after all. */
  private stay() { this.sail = false; this.loose = this.g.beyond(this.pos, this.radius); }
  /** Whether the ground gives out before it could stop. */
  private ends() { for (let q = 0.4; q <= ABYSS.run; q += 0.4) if (this.g.over(this.pos.x + V.x * q, this.pos.z + V.z * q)) return true; return false; }
  /** The hindquarters take up room too: one more circle behind the one every blow is measured against. */
  private shove() { const p = this.g.player; if (this.st === 'cling' || this.st === 'heave' || p.state === 'dash' || p.state === 'dead' || this.st === 'roll' || this.st === 'spring' /* it flies over him; he can go after it */) return; const x = this.pos.x - Math.sin(this.yaw) * 1.05, z = this.pos.z - Math.cos(this.yaw) * 1.05, dx = p.pos.x - x, dz = p.pos.z - z, d = hyp(dx, dz), m = 1.05; if (d < m && d > 1e-4) { p.pos.x += (dx / d) * (m - d); p.pos.z += (dz / d) * (m - d); this.g.confine(p.pos, 0.42); } }
  /** Return to the pool. */
  park() { this.alive = false; this.token = false; this.st = 'gone'; this.h.root.visible = false; this.h.trail.clear(); }
}
