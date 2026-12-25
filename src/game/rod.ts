import * as THREE from 'three';
import type { Game } from './Game';
import { PAL } from './fx';
import { ui } from './store';
import type { Decal } from './vfx/decals';
import { ROD, TRIBULATION } from './tuning';
import { clamp, hyp } from './util';

const TOP = new THREE.Vector3(), FOOT = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COLD = new THREE.Color('#8b84ff').multiplyScalar(0.8), HOT = new THREE.Color('#dfe6ff').multiplyScalar(2.1);

/** [ours] In a tribulation the hero can drive a sword of light into the ground. Heaven aims at it instead of him for a while, the current runs on from it to whoever stands about, and when it has had enough it bursts and throws them back. He may stand beside it: he knows now where the next strike lands. */
export class Rod {
  readonly pos = new THREE.Vector3(); on = false; /** Strikes meant for him that it will still draw, and those already on their way to it. */ left = 0; due = 0; /** How full it is, 0 to 1. */ heat = 0; planted = 0;
  private sword: THREE.Mesh; private mat: THREE.ShaderMaterial; private k = 1; private deep = 0; private t = 0; private rest = 0; private spark = 0; private fuse = 0; private shown = 0; private asked = false; private wait = 0; private ring: Decal | null = null;
  constructor(private g: Game) {
    const geo = g.shots.bladeGeometry; geo.computeBoundingBox(); const { min, max } = geo.boundingBox!; this.k = ROD.size / (max.y - min.y); this.deep = max.y * this.k - ROD.sunk;
    this.mat = g.res.add(g.shots.bladeMaterial.clone()); this.sword = new THREE.Mesh(geo, this.mat); this.sword.name = 'rod'; this.sword.rotation.set(Math.PI, 0.6, 0.11); this.sword.renderOrder = 18; this.sword.visible = false; g.scene.add(this.sword);
  }
  get ready() { const g = this.g, T = g.tribulation; return T.active && !this.on && this.rest <= 0 && T.left > 1 && g.player.charge >= ROD.cost; }
  /** `f`: the way he faces. */
  plant(f: THREE.Vector3) {
    if (!this.ready) return false; const g = this.g, p = g.player; p.charge -= ROD.cost; this.pos.copy(p.pos).addScaledVector(f, ROD.far).setY(0); g.confine(this.pos, 0.5); this.on = true; this.planted++; this.left = ROD.takes; this.due = this.heat = this.fuse = this.spark = 0; this.t = -ROD.fall; this.place(); this.sword.visible = true;
    this.ring = g.fx.decals.add('ring', this.pos.x, this.pos.z, TRIBULATION.radius, PAL.violetSoft, 1, { hold: true, alpha: 0, spin: 0.5 }); /* as wide as a strike: outside it he is safe */ if (this.asked) g.hud.hush(); this.asked = true; g.sound.play('gleam'); g.hud.toast((W) => W.hud.rod, '#b9a8ff'); return true;
  }
  /** A strike meant for the hero is about to be called: does it go here? */
  draws() { if (!this.on || this.left <= 0) return false; this.left--; this.due++; return true; }
  /** One of those has come down on it. */
  struck(dmg: number, red: boolean) {
    if (!this.on) return; const g = this.g; this.due--; this.heat = Math.min(1, this.heat + 1 / ROD.takes); this.top(TOP); g.fx.streaks.star(TOP, 1.6 + this.heat, red ? PAL.red : PAL.white, 0.24); g.tribulation.leap(TOP.clone(), ROD.leap, dmg * ROD.dmg * g.mods.spell, red); if (!this.left && !this.due) this.fuse = ROD.burst.wait;
  }
  update(dt: number) {
    const g = this.g, T = g.tribulation; this.rest = Math.max(0, this.rest - dt); if (!T.active) { this.asked = false; this.wait = 0; } else if (!this.planted && !this.asked && this.shown < 2 && (this.wait += dt) > 0.7 && this.ready && !g.player.woven.length) { this.asked = true; this.shown++; g.hud.line((W) => (ui.get().touch ? W.lines.rodTouch : W.lines.rod), 5); }
    if (!this.on) return; const was = this.t; this.t += dt; this.place(); this.mat.uniforms.uC!.value.lerpColors(COLD, HOT, this.heat * this.heat).multiplyScalar(1 + 0.12 * Math.sin(this.t * (7 + 26 * this.heat))); if (this.ring) { this.ring.alpha = clamp(this.t * 4) * (0.45 + 0.5 * this.heat); this.ring.spin = 0.5 + 3 * this.heat; }
    if (was < 0 && this.t >= 0) { FOOT.copy(this.pos).setY(0.1); this.top(TOP); g.fx.draw(FOOT, TOP, PAL.violetSoft); g.fx.crack(this.pos, 0.9); g.fx.dust(this.pos, 10, 2); g.fx.decals.add('shock', this.pos.x, this.pos.z, 2.2, PAL.violetSoft, 0.45); g.shock(this.pos, 0.5); g.rig.shake(0.2); g.sound.play('blade', 1, this.pos); }
    if (this.t > 0 && (this.spark -= dt) <= 0) { this.spark = 0.2 - 0.14 * this.heat; FOOT.copy(this.pos).setY(0.1); g.fx.crackle(FOOT, this.top(TOP)); }
    if (this.fuse > 0) { if ((this.fuse -= dt) <= 0) this.burst(); } else if (!T.active && !this.due) this.fuse = ROD.burst.wait; // the storm is over: it lets go of what it has
  }
  private burst() {
    const g = this.g, B = ROD.burst, at = this.pos, full = 0.4 + 0.6 * this.heat; this.end(); g.chips.quarry(at, B.r); this.rest = ROD.rest; TOP.copy(at).setY(1);
    for (const t of g.targets()) { const x = t.pos.x - at.x, z = t.pos.z - at.z, d = hyp(x, z); if (t.alive && d < B.r + t.radius) t.takeHit({ dmg: B.dmg * full * g.mods.spell, dir: new THREE.Vector3(x, 0, z).divideScalar(d || 1), kind: 'spell', el: 'thunder', heavy: true, knock: B.knock * full, posture: 0.5, ang: 1.3 }); }
    g.fx.streaks.dome(at.clone().setY(0.25), B.r * 0.8, PAL.dome, 0.5); g.fx.streaks.star(TOP, 3.2, PAL.white, 0.3); g.fx.decals.add('shock', at.x, at.z, B.r * 1.4, PAL.bolt, 0.5); g.fx.parts.emit({ n: 46, at: TOP, spread: 0.7, dir: UP, cone: 1.5, speed: [3, 15], size: [0.05, 0.15], life: [0.3, 0.9], color: PAL.white, color2: PAL.violetSoft, shape: 'spark', stretch: 3, drag: 2.4, grav: 9 });
    g.fx.light(TOP, PAL.bolt, 150, 0.35); g.fx.onLight(0.8); g.shock(at, 1.4); g.rig.shake(0.5); g.stopTime(0.04); g.sound.play('snap', 1, at); g.sound.play('heavy', 1, at);
  }
  /** Where the hilt is. */
  private top(v: THREE.Vector3) { return v.copy(this.pos).setY(ROD.size - ROD.sunk); }
  private place() { const f = clamp(-this.t / ROD.fall); this.sword.position.set(this.pos.x, this.deep + 12 * f, this.pos.z); this.sword.scale.setScalar(this.k); }
  private end() { this.on = false; this.left = this.due = 0; this.sword.visible = false; if (this.ring) { this.ring.hold = this.ring.alive = false; this.ring = null; } }
  clear() { this.end(); this.rest = this.heat = this.fuse = 0; this.asked = false; }
}
