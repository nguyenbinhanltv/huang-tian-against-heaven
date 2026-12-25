import * as THREE from 'three';
import type { Hit, Target } from './combat';
import type { Foe } from './enemies';
import type { Game } from './Game';
import { PAL } from './fx';
import { AWE, RALLY } from './tuning';
import { damp, hyp, smooth } from './util';
import { Banner } from './vfx/banner';
import type { Decal } from './vfx/decals';

const A = new THREE.Vector3();

/** [ours] The soldiers' answer to a finishing cut. They have seen somebody great cut down and give ground (AWE). Whoever fells one of them then, or strikes an envoy, has broken them; but if the hero lets the moment go by, the nearest talisman envoy calls a banner of light down between them, and until it is cut down whoever fights for heaven round it takes less and strikes sooner. */
export class Rally implements Target {
  readonly thing = true; pos = new THREE.Vector3(); radius: number = RALLY.wide; height = RALLY.tall; hp = 0; readonly max = RALLY.blows; readonly elite = false; markT = 0; burnT = 0; flareT = 0; stunT = 0; openT = 0; /** How many have been raised since the page was opened, and how many cut down. */ raised = 0; felled = 0;
  private cloth: Banner; private left = 0; private seen = new Map<Foe, number>(); private on = false; private t = 0; private since = 9; private ring: Decal | null = null; private glint = 0; private told = false; private torn = 0;
  constructor(private g: Game) { this.cloth = new Banner(g.res, g.shared.tNoise.value as THREE.Texture, RALLY.tall); g.scene.add(this.cloth.mesh); }
  /** It stands, and can be struck. */
  get alive() { return this.on && this.t > RALLY.fall; }
  /** Somebody great has just been finished before these eyes. */
  watch() { if (this.on || this.g.lesson.on) return; this.seen.clear(); for (const f of this.g.foes) if (f.alive && f.st === 'awe') this.seen.set(f as Foe, f.hp); this.left = this.seen.size ? AWE.time : 0; }
  /** The envoy's call is done: it comes down between him and the hero. */
  plant(f: Foe) {
    const g = this.g, p = g.player.pos; if (this.on) return; this.pos.copy(f.pos).lerp(p, RALLY.way).setY(0); g.confine(this.pos, this.radius); this.on = true; this.hp = this.max; this.t = this.torn = 0; this.since = 9; this.raised++; this.ring = g.fx.decals.add('ring', this.pos.x, this.pos.z, RALLY.r, PAL.paleGold, 1, { hold: true, alpha: 0, spin: 0.25 });
    g.fx.streaks.column(A.copy(this.pos), 9, 0.7, PAL.paleGold, 0.6); g.sound.play('gleam', 1, this.pos); g.hud.toast((W) => W.hud.rally, '#ffe2a8');
  }
  private near(p: THREE.Vector3) { return this.alive && hyp(p.x - this.pos.x, p.z - this.pos.z) < RALLY.r; }
  /** What of a blow gets through to somebody who stands at `p`. */
  cover(p: THREE.Vector3) { if (!this.near(p)) return 1; if (this.glint <= 0) { this.glint = 0.12; this.g.fx.streaks.petals(A.set(p.x, 1.05, p.z), 1.1, PAL.paleGold, 0.32); } return 1 - RALLY.shelter; }
  /** How fast he gathers himself for the next blow there. */
  haste(p: THREE.Vector3) { return this.near(p) ? RALLY.haste : 1; }
  takeHit(h: Hit) {
    if (!this.alive || this.since < RALLY.again) return; const g = this.g; this.since = 0; this.hp--; this.flareT = 0.3; this.cloth.u.uHurt.value = 1; A.copy(this.pos).setY(1.5); g.fx.streaks.cut(A, h.ang ?? 0.3, h.heavy ? 2.4 : 1.8, PAL.paleGold, 0.18);
    g.fx.parts.emit({ n: 16, at: A, spread: 0.4, dir: h.dir, cone: 0.9, speed: [2, 8], size: [0.04, 0.1], life: [0.3, 0.8], color: PAL.goldSoft, color2: PAL.emberDeep, shape: 'spark', stretch: 2.5, drag: 3, grav: 4 }); g.sound.play('ward', 1, this.pos); g.shock(this.pos, 0.4); if (this.hp > 0) return;
    this.felled++; g.fx.streaks.star(A, 1.8, PAL.paleGold, 0.32); g.fx.decals.add('shock', this.pos.x, this.pos.z, RALLY.r * 1.05, PAL.goldSoft, 0.6); g.fx.parts.emit({ n: 40, at: A, spread: 0.7, speed: [0.6, 3], up: 1, size: [0.07, 0.16], life: [0.7, 1.6], color: PAL.goldSoft, color2: PAL.emberDeep, shape: 'petal', drag: 1.6, grav: 0.9 }); g.rig.shake(0.22); g.sound.play('unweave', 1, this.pos); g.player.addCharge(RALLY.charge); this.end();
    for (const f of g.foes) if (f.alive && f.kind !== 'beast' && hyp(f.pos.x - this.pos.x, f.pos.z - this.pos.z) < RALLY.r) f.daunt(g.player.pos); // and their hearts go with it
  }
  update(dt: number) {
    if (dt <= 0) return; const g = this.g; this.since += dt; this.glint -= dt; this.flareT -= dt;
    if (this.left > 0) { // does one of them fall, or has an envoy been struck? A scratch on a spearman, or a fire he still stands in, is not enough
      for (const [f, hp] of this.seen) if (!f.alive || (f.kind === 'caster' && f.hp < hp)) { this.left = 0; this.seen.clear(); break; }
      if (this.left > 0 && (this.left -= dt) <= 0) { this.seen.clear(); let by: Foe | null = null, d = 99; for (const f of g.foes) if (f.kind === 'caster' && f.alive) { const q = f.pos.distanceTo(g.player.pos); if (q < d && (f as Foe).free) { d = q; by = f as Foe; } } if (by) { by.raise(); if (!this.told) { this.told = true; g.hud.line((W) => W.lines.rally, 5); } } }
    }
    const u = this.cloth.u; u.uA.value = damp(u.uA.value, this.on ? 1 : 0, this.on ? 12 : 7, dt); this.cloth.mesh.visible = u.uA.value > 0.01; if (!this.cloth.mesh.visible) return;
    const was = this.t; this.t += dt; const drop = Math.max(0, 1 - this.t / RALLY.fall); u.uT.value = (u.uT.value + dt) % 200; u.uAt.value.copy(this.pos).setY(this.on ? 11 * drop * drop : 0); u.uUp.value = smooth(RALLY.fall, RALLY.fall + 0.35, this.t); this.torn = damp(this.torn, this.on ? 1 - this.hp / this.max : 1, 6, dt); u.uTorn.value = this.torn; u.uHurt.value = damp(u.uHurt.value, 0, 8, dt);
    if (!this.on) return; if (was < RALLY.fall && this.t >= RALLY.fall) { g.fx.crack(this.pos, 0.7); g.fx.dust(this.pos, 9, 1.8); g.fx.decals.add('shock', this.pos.x, this.pos.z, RALLY.r, PAL.paleGold, 0.6); g.shock(this.pos, 0.7); g.rig.shake(0.2); g.sound.play('ranks', 1, this.pos); }
    if (this.ring) this.ring.alpha = damp(this.ring.alpha, this.t > RALLY.fall ? 0.62 + 0.14 * Math.sin(this.t * 2.6) : 0, 6, dt); if (!g.foes.some((f) => f.alive) || g.player.state === 'dead') this.end(); // nobody is left to stand by it
  }
  private end() { this.on = false; if (this.ring) { this.ring.hold = this.ring.alive = false; this.ring = null; } }
  clear() { this.end(); this.left = this.hp = this.torn = 0; this.seen.clear(); this.told = false; const u = this.cloth.u; u.uA.value = u.uHurt.value = 0; this.cloth.mesh.visible = false; }
}
