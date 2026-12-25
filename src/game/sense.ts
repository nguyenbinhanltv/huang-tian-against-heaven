import * as THREE from 'three';
import { PAL } from './fx';
import type { Game, Mob } from './Game';
import { SENSE, type Stage } from './tuning';
import { clamp, col, damp, hyp, lerp, smooth } from './util';
import type { Decal } from './vfx/decals';
import { Wisp } from './vfx/wisp';
import { HERBS, type Herb, type HerbId } from './world/herbs';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), ax = { x: 0, y: 0 }, WHITE = col('#e4ecff', 1.9), HAZE = col('#7f9dff', 1.2), RAYS = col('#a9c4ff', 0.85), FIND = col('#7d7bff', 2), STEAL = col('#ff2a22', 1.8), REST = 0.76;
const PLACES: readonly Stage[] = ['field', 'dell', 'wall', 'marsh', 'ledge', 'court'];
/** The moves only a body can make. Asking for one calls the spirit home, and it is made on landing. */
const BODY = ['attack', 'parry', 'release'] as const;
/** What each herb gives, in the unit its text names. */
export const GIFT: Record<HerbId, number> = { starwort: 1, childfern: 8, soulgrass: 0.08, swordcap: 0.03, skyleaf: 0.2, lotus: 0.04, vein: SENSE.flow };

/** [ref 51.2 to 58.4 and 199.6 to 205 s] The spirit sense. The hero's spirit leaves as a wisp of light, the body hangs where it was, and the world goes dark and blue around what is alive in it: herbs to gather by flying through them, and foes whose realm can be read and whose breath can be stolen. */
export class Sense {
  st: 'off' | 'leave' | 'out' | 'back' = 'off'; /** 0 in the body, 1 all the way out. */ k = 0; pos = new THREE.Vector3(); vel = new THREE.Vector3(); read: Herb | null = null; near: Mob | null = null; used = 0; fight = false;
  private wisp: Wisp; private t = 0; private cool = 0; private left = 0; private rush = 0; private wait = 0; private keep = 0; private glow = 0; private dim = 1; private dir = new THREE.Vector3(); private from = new THREE.Vector3(); private eye = new THREE.Vector3(); private fan: Decal | null = null; private then: (typeof BODY)[number] | null = null; private quiet = 0;
  constructor(private g: Game) { this.wisp = new Wisp(g.res, g.shared.tNoise.value as THREE.Texture); g.scene.add(this.wisp.group); }
  /** [ref 56.2 s] The foe it touches is drawn round in red. */
  private mark(f: Mob | null) { if (f === this.marked) return; this.marked?.h.uniforms.uRim.value.copy(this.rim); this.marked = f; if (f) { const r = f.h.uniforms.uRim.value; this.rim.copy(r); r.set(1, 0.07, 0.06, 2.6); } } private marked: Mob | null = null; private rim = new THREE.Vector4();
  get on() { return this.st !== 'off'; }
  /** Whether the spirit could leave right now. */
  get ready() { const g = this.g; return this.st === 'off' && this.cool <= 0 && g.player.state === 'free' && PLACES.includes(g.stage) && !g.director.inTrial; }
  /** What the camera follows while the spirit is out, on the ground below it. */
  get focus() { return this.on ? this.eye.set(this.pos.x, 0, this.pos.z) : null; }
  get follow() { return this.st === 'back' ? 14 : 9; }
  /** How fast the world runs. A fight does not wait for the spirit, but it nearly does. */
  get pace() { return this.on && this.fight ? lerp(1, SENSE.pace, this.k) : 1; }
  /** How bright the light of the spirit is, for the picture round it. */
  get shine() { return this.glow * (0.45 + 0.55 * this.dim); }
  /** Size of the ring round the hero's feet, or 0 while it is gone. */
  get ring() { return this.st === 'leave' ? lerp(REST, SENSE.ring, smooth(0.04, SENSE.leave, this.t)) : this.st === 'back' ? lerp(SENSE.ring, REST, smooth(0, SENSE.back, this.t)) : this.st === 'out' ? 0 : REST; }

  private leave() {
    const g = this.g, p = g.player; this.st = 'leave'; this.t = 0; this.left = SENSE.hold; this.read = this.near = null; this.then = null; this.keep = 0; this.used++; this.fight = g.foes.some((f) => f.alive); p.trance(); this.pos.set(p.pos.x, SENSE.high, p.pos.z); this.vel.set(0, 0, 0); this.wisp.gather(this.pos);
    // [ref 51.17 s] a blue-white star behind the shoulder, then the ring tears open at his feet
    A.set(p.pos.x - 0.42, 1.75, p.pos.z - 0.25); g.fx.streaks.star(A, 1.35, WHITE, 0.42); g.fx.streaks.glow(A, 0.8, HAZE, 0.36); g.focusSmear(A.set(p.pos.x, 0.7, p.pos.z)); g.post.kick(0.36, 0.34); g.fx.light(A, WHITE, 50, 0.4); this.fan = g.fx.decals.add('burst', p.pos.x, p.pos.z, SENSE.fan, RAYS, 1, { hold: true, alpha: 0, rot: 0, sz: SENSE.fan * 1.15 }); g.sound.play('leave'); g.sound.muffle(true);
  }
  /** Home again. A blow to the body, a move of the body or the end of its time calls the spirit back. */
  recall() { if (this.st !== 'leave' && this.st !== 'out') return; this.st = 'back'; this.t = 0; this.from.copy(this.pos); this.read = this.near = null; this.g.post.kick(0.66, SENSE.back + 0.08); this.g.sound.play('home'); this.g.sound.muffle(false); }
  /** Off at once, under a black frame or between lives. */
  cut() { this.cool = 0; if (this.st === 'off' && !this.fan) return; this.st = 'off'; this.k = this.glow = 0; this.read = this.near = null; this.mark(null); this.then = null; this.fight = false; this.end(); this.wisp.update(this.pos, this.vel, 0, 0); this.g.player.wake(); this.g.player.dusk(0); this.g.sound.muffle(false); }
  private end() { if (this.fan) { this.fan.alive = this.fan.hold = false; this.fan = null; } }

  /** In real time: the spirit is not slowed by what it slows. */
  update(dt: number) {
    const g = this.g, p = g.player, inp = g.input; this.cool -= dt;
    if (this.st === 'off') { if (g.player.state === 'rest' || !inp.peek('sense')) return; if (this.cool > 0.5 && inp.take('sense')) g.hud.toast((W) => W.sense.rest, '#9fb6ff'); /* too soon after the last time */ if (!this.ready) return; inp.take('sense'); this.leave(); }
    this.t += dt; this.wait -= dt; this.rush -= dt; this.fight = g.foes.some((f) => f.alive); if (this.st !== 'back' && p.state !== 'sense') this.recall();
    if (this.st === 'leave') { this.k = smooth(0, SENSE.dark, this.t); this.glow = smooth(0.14, SENSE.leave, this.t); if (this.t >= SENSE.leave) { this.st = 'out'; this.t = 0; } }
    else if (this.st === 'out') this.fly(dt);
    if (this.st === 'back') {
      const b = SENSE.back; this.pos.lerpVectors(this.from, A.set(p.pos.x, SENSE.high, p.pos.z), smooth(0, b * 0.9, this.t)); this.vel.copy(A).sub(this.from).multiplyScalar(1 / b); this.k = 1 - smooth(b * 0.55, b * 1.35, this.t); this.glow = 1 - smooth(b * 0.6, b, this.t); g.focusSmear(A.set(p.pos.x, 1, p.pos.z));
      if (this.t >= b && p.state === 'sense') { p.wake(); if (this.then) inp.press(this.then); this.then = null; }
      if (this.t >= b * 1.35) { this.st = 'off'; this.k = this.glow = 0; this.cool = this.fight ? SENSE.cooldown : 0.3; this.vel.set(0, 0, 0); this.end(); }
    }
    p.dusk(this.k); if (this.fan) this.fan.alpha = this.k * 0.9; const slow = !!this.read && this.vel.length() < 3; this.dim = damp(this.dim, slow ? 0.2 : 1, slow ? 5 : 12, dt); this.mark(this.near); this.wisp.update(this.pos, this.vel, this.glow * this.dim, dt);
  }
  private fly(dt: number) {
    const g = this.g, p = g.player, inp = g.input, c = Math.cos(g.rig.yaw), s = Math.sin(g.rig.yaw), S = SENSE; inp.axis(ax); const x = ax.x * c - ax.y * s, z = -ax.y * c - ax.x * s, go = hyp(x, z) > 0.05;
    for (const a of BODY) if (inp.take(a)) { this.then = a; this.recall(); return; } if (inp.take('sense')) { this.recall(); return; } if (this.fight && (this.left -= dt) <= 0) { this.recall(); return; }
    if (inp.peek('dash') && this.wait <= 0) { inp.take('dash'); this.wait = S.burstWait; this.rush = S.burstTime; if (go) this.dir.set(x, 0, z).normalize(); else if (this.vel.lengthSq() > 0.2) this.dir.copy(this.vel).normalize(); else p.forward(this.dir); g.sound.play('dash'); }
    const fast = this.rush > 0, k = fast ? S.burst : S.speed, tx = fast ? this.dir.x * k : x * k, tz = fast ? this.dir.z * k : z * k, rate = fast ? 26 : go ? 6 : 4.5; this.vel.x = damp(this.vel.x, tx, rate, dt); this.vel.z = damp(this.vel.z, tz, rate, dt);
    // The thread to the body gives a little, then holds.
    const ox = this.pos.x - p.pos.x, oz = this.pos.z - p.pos.z, l = hyp(ox, oz) || 1, out = (this.vel.x * ox + this.vel.z * oz) / l; if (out > 0) { const h = out * smooth(S.tether - 2.5, S.tether, l); this.vel.x -= (ox / l) * h; this.vel.z -= (oz / l) * h; }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y = S.high + Math.sin(this.t * 2.3) * 0.06; const R = g.edge, d = hyp(this.pos.x, this.pos.z); if (d > R) { this.pos.x *= R / d; this.pos.z *= R / d; }
    if ((this.keep -= dt) <= 0 || !this.read || hyp(this.read.x - this.pos.x, this.read.z - this.pos.z) > S.read * 1.4) this.read = g.herbs.nearest(this.pos, S.read, true) ?? g.herbs.nearest(this.pos, S.read * 0.7);
    const h = g.herbs.nearest(this.pos, S.take, true); if (h) this.gather(h); g.ward.seek(this.pos, dt);
    let best = 1; this.near = null; for (const f of g.foes) { if (!f.alive || f.robbed || f.st === 'enter') continue; const q = hyp(f.pos.x - this.pos.x, f.pos.z - this.pos.z) / (S.reach + f.radius); if (q < best) { best = q; this.near = f; } } if (this.near && inp.take('break')) this.steal(this.near);
  }
  /** [ref 202.8 s] Flown through, a herb is in the storage ring: its dot flares into a star and the plate says so. */
  private gather(h: Herb) {
    const g = this.g, p = g.player, v = GIFT[h.id]; h.got = true; h.lit = 1.5; this.read = h; this.keep = 1.6; A.set(h.x, HERBS[h.id].h * 0.6, h.z); g.fx.streaks.star(A, 1.5, FIND, 0.45); g.fx.streaks.glow(A, 1.1, HAZE, 0.5); g.fx.parts.emit({ n: 16, at: A, spread: 0.2, speed: [0.6, 3.2], up: 1.2, size: [0.02, 0.05], life: [0.4, 1.1], color: PAL.wisp, color2: PAL.violet, shape: 'spark', stretch: 1.6, drag: 2 }); g.sound.play('find');
    if (h.id === 'starwort') p.addCharge(v); else if (h.id === 'childfern') p.gain(v); else if (h.id === 'soulgrass' || h.id === 'skyleaf') p.heal(p.maxHp * v); else if (h.id === 'swordcap') g.mods.melee += v; else if (h.id === 'lotus') g.mods.spell += v;
  }
  /** [ref 56.2 s] The breath of a foe, drawn out of it. It keeps its feet but not its guard. */
  private steal(f: Mob) {
    const g = this.g; g.did.steal++; f.robbed = true; f.openT = SENSE.open; f.h.flash(PAL.red, 0.8, 3); g.player.addCharge(1); g.fx.soulsFrom(f.pos, 4, 8); A.copy(f.pos).setY(1.2); g.fx.streaks.star(A, 1.8, STEAL, 0.35); g.fx.decals.add('shock', f.pos.x, f.pos.z, 2.4, STEAL, 0.5); g.fx.parts.emit({ n: 18, at: A, spread: 0.3, speed: [1, 5], up: 1, size: [0.05, 0.12], life: [0.3, 0.8], color: PAL.bloodHot, color2: PAL.red, shape: 'spark', stretch: 2.4, drag: 3 }); g.sound.play('steal');
  }
  /** A vein once marked feeds whoever stands beside it, spirit in or out. In the time of the world. */
  feed(dt: number) {
    const g = this.g, p = g.player; if (p.state === 'dead') return; for (const h of g.herbs.list) {
      if (!h.got || h.id !== 'vein' || hyp(h.x - p.pos.x, h.z - p.pos.z) > SENSE.vein) continue; p.addCharge(GIFT.vein * dt); if ((this.quiet -= dt) > 0) continue; this.quiet = 0.09; const u = clamp(Math.sin(g.time * 13) * 0.5 + 0.5); A.set(lerp(h.x, p.pos.x, u * 0.4), 0.3, lerp(h.z, p.pos.z, u * 0.4));
      g.fx.parts.emit({ n: 1, at: A, spread: 0.35, dir: UP.set((p.pos.x - h.x) * 0.5, 0.9, (p.pos.z - h.z) * 0.5), cone: 0.25, speed: [0.9, 1.6], size: [0.025, 0.06], life: [0.5, 1], color: PAL.wisp, color2: PAL.violet, shape: 'dot' });
    }
  }
}
