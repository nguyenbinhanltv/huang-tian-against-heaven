import * as THREE from 'three';
import type { Game } from './Game';
import type { Target } from './combat';
import { PAL } from './fx';
import { AWE, BLOW, FINISH as F, PLAYER } from './tuning';
import { clamp, damp, hyp } from './util';
import type { Decal } from './vfx/decals';

const A = new THREE.Vector3(), B = new THREE.Vector3(), SHADE = new THREE.Color('#6f7dff').multiplyScalar(1.1);

/** [ours] A captain, an old man, a beast or the swordsman whose stance is broken stays down in a ring of gold that closes on him. The next blow of a hero within reach is the last word of the exchange: the world darkens and all but stands still, he draws back, is past his foe before anybody has seen him move, and the line he drew hangs in the air for a moment before it opens. */
export class Finish {
  on = false; /** How many he has made. */ cuts = 0; private t = 0; private foe: Target | null = null; private from = new THREE.Vector3(); private to = new THREE.Vector3(); private dir = new THREE.Vector3(); private gone = false; private there = false; private open = false; private k = 0; private told = false; private hit = 0; private left = 0; private rings = new Map<Target, Decal>();
  constructor(private g: Game) {}
  /** How fast everybody else lives meanwhile. */
  get still() { return this.on && !this.open ? F.still : 1; }
  /** What the frame should hold: him, not the hero who runs past. */
  get eye(): THREE.Vector3 | null { return this.on ? this.spot : null; } private spot = new THREE.Vector3();
  /** Whom a blow struck now would finish. */
  mark(): Target | null { const p = this.g.player.pos; let best: Target | null = null, d: number = F.reach; for (const t of this.g.targets()) if (t.down) { const q = hyp(t.pos.x - p.x, t.pos.z - p.z) - t.radius; if (q < d) { d = q; best = t; } } return best; }
  start(t: Target) {
    const g = this.g, p = g.player, a = p.w.attacks[p.w.attacks.length - 1]!; this.on = true; this.foe = t; t.spent = true; this.t = 0; this.gone = this.there = this.open = false; p.state = 'finish'; p.vel.set(0, 0, 0); p.iframes = Math.max(p.iframes, F.draw + F.pass + F.hang + F.rest + 0.3); this.from.copy(p.pos); this.way(t); this.spot.lerpVectors(this.from, this.to, 0.5).lerp(t.pos, 0.6).setY(0);
    this.hit = p.h.hitTime(a.clip); p.yaw = Math.atan2(this.dir.x, this.dir.z); p.h.play(a.clip, { fade: 0.06, speed: (this.hit * 0.45) / F.draw, at: this.hit * 0.4 }); p.h.trail.active = false; g.rig.pull(-F.near, F.draw + F.pass + F.hang); g.fx.tell(p.h.tip, 1.2); g.sound.play('draw'); if (this.told) return; this.told = true; g.hud.hush();
  }
  /** Past him, straight on if there is ground to stand on, else a little to one side; and if there is none at all, he stays where he is. */
  private way(t: Target) {
    const g = this.g, x = t.pos.x - this.from.x, z = t.pos.z - this.from.z, was = Math.atan2(x, z), far = t.radius + F.past; for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { this.dir.set(Math.sin(was + off), 0, Math.cos(was + off)); this.to.copy(t.pos).addScaledVector(this.dir, far).setY(0); A.copy(this.to); g.confine(A, PLAYER.radius); if (A.distanceToSquared(this.to) < 0.04) { this.to.copy(A); this.dir.copy(this.to).sub(this.from).setY(0).normalize(); return; } }
    this.dir.set(x, 0, z).normalize(); this.to.copy(this.from);
  }
  update(dt: number) {
    const g = this.g, p = g.player; this.circles(dt); this.k = damp(this.k, this.on && !this.open ? 1 : 0, this.open ? 7 : 16, dt); if (this.k > 0.01) g.post.dim = Math.max(g.post.dim, this.k * F.dark); if (!this.on) return; if (p.state !== 'finish') { this.end(); return; } const t = this.foe!; this.t += dt; const s = this.t - F.draw;
    if (s < 0) return; const k = clamp(s / F.pass);
    if (!this.gone) { this.gone = true; const a = p.w.attacks[p.w.attacks.length - 1]!; p.h.play(a.clip, { fade: 0.02, speed: 1.2, at: this.hit * 0.86 }); p.h.trail.active = true; this.left = 0; g.sound.play('dash'); g.sound.play('lance'); g.fx.dust(this.from, 8, 1.6); g.focusSmear(A.copy(t.pos).setY(1)); g.post.kick(0.5, 0.22); }
    if (!this.there) { p.pos.lerpVectors(this.from, this.to, k * k * (3 - 2 * k)); while (this.left < F.shades && this.left <= k * F.shades) { A.lerpVectors(this.from, this.to, this.left++ / F.shades); p.ghosts.spawn(p.h, SHADE, 0.4, { x: A.x, z: A.z, yaw: p.yaw }); } if (k < 1) return; this.there = true; this.line(t); }
    p.h.pace(s > F.pass + 0.12 && !this.open ? 0.05 : 1); if (!this.open && s > F.pass + F.hang) { this.open = true; this.land(t); } if (s > F.pass + F.hang + F.rest) this.end();
  }
  /** What he drew: a thread of light from where he stood to where he stands. */
  private line(t: Target) {
    const g = this.g, y = Math.min(1.25, t.height * 0.55); A.copy(this.from).setY(y); B.copy(this.to).setY(y); if (this.from.distanceToSquared(this.to) < 0.5) { A.copy(t.pos).addScaledVector(this.dir, -2).setY(y + 0.9); B.copy(t.pos).addScaledVector(this.dir, 2).setY(y - 0.5); }
    g.fx.bolts.strike(A, B, PAL.white, { width: 0.045, life: F.hang + 0.14, amp: 0, branch: 0 }); g.fx.streaks.glint(p_(t, y), 1.7, g.player.hue, F.hang); g.fx.streaks.star(B, 0.7, PAL.white, 0.2); g.fx.stroke(this.from, Math.atan2(this.dir.x, this.dir.z), 1.4, 0.7, 0.3);
  }
  private land(t: Target) {
    const g = this.g, p = g.player, w = p.w.stat; this.cuts++; if (!t.alive) return; const dmg = Math.max(BLOW * w.dmg * F.k * g.mods.melee, t.max * (t.toll ?? 0)), at = p_(t, Math.min(1.3, t.height * 0.55)).clone(), ang = g.screenAngle(A.copy(this.from).setY(1), B.copy(at).addScaledVector(this.dir, 1.5)), tint = p.hue;
    g.fx.streaks.line(at, 8.5, 0.32, PAL.white, 0.2, ang); g.fx.streaks.line(at, 5.5, 0.6, tint, 0.34, ang + 0.04); g.fx.streaks.glow(at, 1.3, tint, 0.22); g.fx.parts.emit({ n: 44, at, spread: 0.3, dir: this.dir, cone: 0.7, speed: [3, 15], size: [0.04, 0.12], life: [0.3, 0.9], color: PAL.white, color2: PAL.gold, shape: 'spark', stretch: 3, drag: 2.6, grav: 8 }); g.fx.light(at, tint, 90, 0.3); g.shock(t.pos, 1); g.stopTime(F.stop); g.rig.shake(0.45); g.rig.kick(0.06); g.sound.play('heavy'); g.sound.play('blade'); g.hud.toast((W) => W.hud.finish, '#ffe2a8'); p.addCharge(F.charge);
    t.takeHit({ dmg, dir: this.dir.clone(), kind: 'melee', heavy: true, knock: 7, posture: 0, ang: 0.1, blaze: 0.12, tint }); if (t.alive) return;
    for (const f of g.foes) if (f.kind !== 'beast' && f.pos.distanceTo(t.pos) < AWE.reach) f.daunt(p.pos); g.rally.watch(); g.drill.daunt(); // whoever saw that thinks again
  }
  /** A gold ring round everybody who is down. It closes as his time runs out. */
  private circles(dt: number) {
    const g = this.g; for (const [t, d] of this.rings) if (!t.down || !t.alive) { d.hold = d.alive = false; this.rings.delete(t); }
    for (const t of g.targets()) if (t.down) { let d = this.rings.get(t); if (!d) { d = g.fx.decals.add('ring', t.pos.x, t.pos.z, 1, PAL.goldSoft, 1, { hold: true, alpha: 0, spin: 1.4 }); this.rings.set(t, d); if (!this.told && t.pos.distanceTo(g.player.pos) < 9) g.hud.line((W) => W.lines.finish, 2.6); } d.x = t.pos.x; d.z = t.pos.z; d.alpha = damp(d.alpha, 0.95, 12, dt); d.sx = d.sz = t.radius + 0.35 + Math.min(1.5, t.stunT) * 0.75; }
  }
  private end() { const p = this.g.player; this.on = false; this.foe = null; if (p.state === 'finish') { p.state = 'free'; p.h.trail.active = false; } }
  clear() { if (this.on) this.end(); this.k = 0; for (const d of this.rings.values()) d.hold = d.alive = false; this.rings.clear(); }
}
const Q = new THREE.Vector3(), p_ = (t: Target, y: number) => Q.copy(t.pos).setY(t.pos.y + y);
