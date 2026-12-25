import * as THREE from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import type { Ribbon } from './vfx/threads';
import { BLOW, CRAFT, type WeaponId } from './tuning';
import { col, damp, hyp } from './util';

const V = new THREE.Vector3(), D = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), CLEAR = col('#a9a0ff', 3.4), GOLD = col('#ffb04e', 1.7), THREAD = new THREE.Color(1.1, 0.05, 0.07);
/** A wave of light on its way: where the middle of its edge is, and the point its bow is drawn round. */
interface Wave { p: THREE.Vector3; mid: THREE.Vector3; f: THREE.Vector3; left: number; dmg: number; seen: Set<Target> }
interface Spear { /** On its way out, in the ground, or on its way home. */ st: 'out' | 'stands' | 'back'; mesh: THREE.Object3D; p: THREE.Vector3; f: THREE.Vector3; /** How far it still flies. */ left: number; /** From the grip to the point. */ len: number; t: number; v: number; dmg: number; seen: Set<Target>; thread: Ribbon | null }

/** [ours] What only this weapon can do, for one charge. The sword lets go a wave of light that passes through a whole line; the great blade turns once round and drags in whoever is near; the spear is thrown, stays in the ground, and comes home through everybody between when it is called. */
export class Craft {
  private waves: Wave[] = []; private spear: Spear | null = null;
  constructor(private g: Game) {}
  /** The spear is not in his hand. */ get away() { return !!this.spear; } /** It stands somewhere and can be called. */ get stands() { return this.spear?.st === 'stands'; } /** Where it is. */ get at() { return this.spear?.p ?? null; } get count() { return this.waves.length; }
  private power(k: number) { const g = this.g; return BLOW * g.player.w.stat.dmg * k * g.mods.melee; }

  /** The blow itself, at the moment the clip lands it. */
  loose(arm: WeaponId) {
    const g = this.g, p = g.player, f = p.forward(new THREE.Vector3()); g.did.art++;
    if (arm === 'jian') {
      const C = CRAFT.jian, at = p.pos.clone().addScaledVector(f, 1.2), w: Wave = { p: at, mid: at.clone().addScaledVector(f, -C.bow), f, left: C.far, dmg: this.power(C.k), seen: new Set() }; this.waves.push(w); g.fx.slashes.ride(w.mid, p.yaw, C.bow, (2 * C.wide) / C.bow, 0.1, CLEAR, 1.05, C.far / C.speed);
      g.fx.light(V.copy(at).setY(1.3), PAL.violetSoft, 90, 0.35); g.fx.streaks.star(V, 1.5, PAL.white, 0.16); g.shock(p.pos, 0.9); g.rig.shake(0.24); g.rig.kick(0.05); g.sound.play('lance'); g.joy.rumble(0.4, 0.6, 0.12);
    } else if (arm === 'cleaver') {
      const C = CRAFT.cleaver, dmg = this.power(C.k); let n = 0; for (const t of g.targets()) { D.copy(t.pos).sub(p.pos).setY(0); const d = D.length(); if (d - t.radius > C.r) continue; n++; t.takeHit({ dmg, dir: D.divideScalar(d || 1).clone(), kind: 'melee', heavy: true, knock: 1.2, posture: C.posture, ram: 1, ang: 0.1, tint: p.hue, quiet: n > 2 }); } /* five cuts of light at once would be one white picture */
      for (const s of [1, -1]) g.fx.slashes.add(p.pos, p.yaw + (s < 0 ? Math.PI : 0), C.r * 0.95, 3.3, 0.04 * s, GOLD, 0.95); g.fx.stroke(p.pos, p.yaw, C.r * 0.8, 5.8, 2); g.fx.dust(p.pos, 16, 2); g.shock(p.pos, 1.6); g.rig.shake(0.42); g.rig.kick(0.06); g.sound.play('heavy'); g.joy.rumble(0.9, 0.4, 0.2); if (n) g.stopTime(0.07); if (n > 2) g.deeds.did('art');
    } else {
      const C = CRAFT.thorn, h = p.h; if (this.spear || !h.weapon) return; h.root.updateMatrixWorld(true); const len = h.weapon.getWorldPosition(V).distanceTo(h.tip), mesh = h.let(g.scene)!; const s: Spear = { st: 'out', mesh, p: V.clone(), f, left: C.far, len, t: 0, v: C.speed, dmg: this.power(C.k), seen: new Set(), thread: null };
      this.spear = s; s.thread = g.fx.threads.add(C.stay + 4, (r) => { if (this.spear !== s) { r.k = -1; return; } h.socket('weapon_R', r.a); r.b.copy(s.p); r.c.copy(THREAD); r.w = 0.016; r.solid = 0.4; r.soft = 0.04; r.stray = 0.1 + 0.03 * r.a.distanceTo(r.b); r.shiver = 0.8; r.k = 0.85; }); g.sound.play('lance'); g.rig.shake(0.2); g.fx.streaks.star(V, 1.2, PAL.red, 0.16); g.joy.rumble(0.5, 0.5, 0.1);
    }
  }
  /** While the great blade winds up: everybody near is dragged towards him, a captain less, a boss or a beast not at all. `k` runs from 0 to 1. */
  drag(dt: number, k: number) {
    const g = this.g, C = CRAFT.cleaver, p = g.player.pos; for (const t of g.targets()) { if (t.thing || t === g.boss || t.radius > 1) continue; D.copy(p).sub(t.pos).setY(0); const d = D.length(); if (d > C.pull || d < C.near + t.radius) continue; t.pos.addScaledVector(D.divideScalar(d), Math.min(d - C.near - t.radius, C.haul * (0.4 + k) * (t.elite ? 0.4 : 1) * dt)); }
    const a = g.time * 23.7, r = C.pull * (0.55 + 0.45 * Math.abs(Math.sin(a * 1.7))); V.set(p.x + Math.sin(a) * r, 0.2, p.z + Math.cos(a) * r); D.copy(p).sub(V).setY(0.25).normalize(); g.fx.parts.emit({ n: 2, at: V, spread: 0.2, dir: D, cone: 0.12, speed: [r * 1.8, r * 2.8], size: [0.04, 0.1], life: [0.2, 0.4], color: PAL.gold, color2: PAL.goldSoft, shape: 'spark', stretch: 3.5, drag: 1 });
  }
  /** Call the spear. */
  recall() { const s = this.spear; if (s?.st !== 'stands') return; s.st = 'back'; s.t = 0; s.v = 6; s.dmg = this.power(CRAFT.thorn.back); s.seen.clear(); s.p.y = Math.max(s.p.y, 1); this.g.fx.dust(s.p, 6, 1.2); this.g.sound.play('draw', 1, s.p); }
  /** It is in his hand again, however far it was. */
  home(quiet = false) { const s = this.spear; if (!s) return; this.spear = null; const p = this.g.player; p.h.catch(); if (quiet) return; p.caught(); }
  private cut(s: { p: THREE.Vector3; f: THREE.Vector3; dmg: number; seen: Set<Target> }, wide: number, o: { knock: number; ram: number; posture: number }) {
    const g = this.g; let n = 0; for (const t of g.targets()) { if (s.seen.has(t)) continue; const dx = t.pos.x - s.p.x, dz = t.pos.z - s.p.z, on = dx * s.f.x + dz * s.f.z, off = Math.abs(dx * s.f.z - dz * s.f.x); if (Math.abs(on) > t.radius + 0.4 || off > wide + t.radius) continue; s.seen.add(t); n++; t.takeHit({ dmg: s.dmg, dir: s.f.clone(), kind: 'melee', heavy: true, ang: 0.15, tint: g.player.hue, ...o }); if (s.seen.size === 3) g.deeds.did('art'); } if (n) { g.stopTime(0.03); g.sound.play('hit', 1, s.p); } return n;
  }

  update(dt: number) {
    if (dt <= 0) return; const g = this.g, p = g.player;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]!, C = CRAFT.jian, step = Math.min(w.left, C.speed * dt); w.p.addScaledVector(w.f, step); w.mid.addScaledVector(w.f, step); w.left -= step; this.cut(w, C.wide, { knock: 4, ram: 0.5, posture: C.posture });
      for (const s of [-1, 0, 1]) { const o = s * C.wide * 0.8; g.fx.parts.emit({ n: 1, at: V.set(w.p.x + w.f.z * o - w.f.x * o * o * 0.2, 0.9, w.p.z - w.f.x * o - w.f.z * o * o * 0.2), spread: 0.25, dir: w.f, cone: 0.4, speed: [2, 6], size: [0.05, 0.12], life: [0.15, 0.4], color: PAL.violetSoft, color2: PAL.white, shape: 'spark', stretch: 2.5, drag: 3 }); } if (w.left <= 0) this.waves.splice(i, 1);
    }
    const s = this.spear; if (!s) return; if (p.state === 'dead') { this.home(true); return; } const C = CRAFT.thorn; s.t += dt;
    if (s.st === 'out') {
      const step = Math.min(s.left, s.v * dt); s.p.addScaledVector(s.f, step); s.left -= step; V.copy(s.p); g.confine(V, 0.12); const wall = hyp(V.x - s.p.x, V.z - s.p.z) > 0.02; if (wall) s.p.copy(V); this.cut(s, C.wide, { knock: 3, ram: 0.5, posture: C.posture }); s.mesh.position.copy(s.p); s.mesh.quaternion.setFromUnitVectors(Y, D.copy(s.f).setY(-0.1).normalize()).multiply(Q.setFromAxisAngle(Y, s.t * 30));
      g.fx.parts.emit({ n: 1, at: s.p, spread: 0.08, dir: s.f, cone: 0, speed: [2, 5], size: [0.08, 0.16], life: [0.1, 0.24], color: PAL.red, color2: PAL.redSoft, shape: 'spark', stretch: 3.5 });
      if (s.left <= 0 || wall) { s.st = 'stands'; s.t = 0; const lean = wall ? 0.75 : 0.42; D.copy(s.f).multiplyScalar(lean).setY(-Math.sqrt(1 - lean * lean)); s.p.y = -D.y * s.len * 0.9; s.mesh.position.copy(s.p); s.mesh.quaternion.setFromUnitVectors(Y, D); V.copy(s.p).addScaledVector(D, s.len * 0.9).setY(0); g.fx.dust(V, 9, 1.5); g.fx.streaks.glow(V, 1.2, PAL.redSoft, 0.25); g.shock(V, 0.8); g.rig.shake(0.14); g.sound.play('thud', 1, V); }
    } else if (s.st === 'stands') { if (s.t < 0.3) { const k = Math.exp(-s.t * 12) * Math.sin(s.t * 60) * 0.09; s.mesh.rotateX(k); s.mesh.rotateX(-k * 0.6); } if (s.t > C.stay || hyp(s.p.x - p.pos.x, s.p.z - p.pos.z) > C.leash) this.recall(); }
    else {
      p.h.socket('weapon_R', V); s.v = damp(s.v, C.home, 5, dt); D.copy(V).sub(s.p); const d = D.length(), step = s.v * dt; if (d <= step + 0.5) { this.home(); return; } D.divideScalar(d); s.f.copy(D).setY(0).normalize(); s.p.addScaledVector(D, step); this.cut(s, C.sweep, { knock: 2.5, ram: 0.5, posture: C.posture }); const a = s.t * 21; s.mesh.position.copy(s.p); s.mesh.quaternion.setFromUnitVectors(Y, D.set(Math.sin(a), 0.12, Math.cos(a)).normalize());
      s.mesh.position.addScaledVector(D, -s.len * 0.3); /* it whirls about its middle */ g.fx.parts.emit({ n: 1, at: V.copy(s.p).addScaledVector(D, s.len * 0.7), spread: 0.08, speed: [0, 1], size: [0.08, 0.16], life: [0.12, 0.28], color: PAL.red, color2: PAL.redSoft, shape: 'dot' });
    }
  }
  clear() { this.waves.length = 0; this.home(true); }
}
