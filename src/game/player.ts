import * as THREE from 'three';
import type { Outcome, Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { Ghosts, Humanoid } from './humanoid';
import { PLAYER, REALMS, SEGMENT_HP, type Element } from './tuning';
import { clamp, col, damp, dampAngle, wrapAngle } from './util';

type State = 'free' | 'attack' | 'dash' | 'parry' | 'cast' | 'hurt' | 'dead' | 'rite';
const ax = { x: 0, y: 0 }, V = new THREE.Vector3(), P = new THREE.Vector3();
const GHOST_A = col('#6f7dff', 1.1), GHOST_B = col('#ff5a66', 0.8), NODES: [`n${1 | 2 | 3 | 4}`, Element][] = [['n1', 'talisman'], ['n2', 'blade'], ['n3', 'thunder'], ['n4', 'flame']];

export class Player {
  h: Humanoid; ghosts: Ghosts; pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = Math.PI; state: State = 'free'; realm = 0; hp = 300; lag = 300; gauge = 0; charge = 0; woven: Element[] = []; god = false; aim = new THREE.Vector3(0, 0, -3); parryT = 0; iframes = 0;
  private t = 0; private combo = 0; private comboT = 0; private struck = false; private atk: (typeof PLAYER.attacks)[number] = PLAYER.attacks[0]; private atkDur = 0; private hitT = 0; private lungeV = 0; private dashDir = new THREE.Vector3(); private dashCd = 0; private dashN = 1; private ghostT = 0; private ghostI = 0; private rack: THREE.Object3D; private rackBlades: THREE.InstancedMesh; private rackK = 0; private stepT = 0;
  constructor(private g: Game) {
    this.h = new Humanoid(g.kit, 'hero', 'jian', g.shared, g.res, { scale: 1, rim: '#a9a0ff', rimK: 0.75, trail: '#8d84ff', tint: '#ffe2c8' }); this.h.uniforms.uTint.value.multiplyScalar(1.7); g.scene.add(this.h.root, this.h.trail.mesh); this.ghosts = new Ghosts(this.h, g.kit, g.res); g.scene.add(this.ghosts.group);
    this.rack = g.kit.gltf.weapons!.scene.getObjectByName('blade_rack')!.clone(true); this.rack.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = g.shots.bladeMaterial; m.castShadow = false; } }); this.rack.position.set(0, 0, 0); this.rackBlades = g.res.add(new THREE.InstancedMesh(g.shots.bladeGeometry, g.shots.bladeMaterial, 8)); this.rackBlades.frustumCulled = false;
    this.rack.updateMatrixWorld(true); const inv = this.rack.matrixWorld.clone().invert(), M = new THREE.Matrix4(); for (let i = 0; i < 8; i++) { const n = this.rack.getObjectByName('rack_pivot_' + i)!; M.multiplyMatrices(inv, n.matrixWorld); const p = new THREE.Vector3().setFromMatrixPosition(M), a = Math.atan2(p.x, p.y); this.rackBlades.setMatrixAt(i, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a), new THREE.Vector3(0.62, 0.62, 0.62))); } this.rack.add(this.rackBlades); g.scene.add(this.rack); this.rack.visible = false;
  }
  get maxHp() { return (REALMS[this.realm]!.segments + this.g.mods.hp) * SEGMENT_HP; }
  get segments() { return REALMS[this.realm]!.segments + this.g.mods.hp; }
  get slots() { return REALMS[this.realm]!.pips; }
  get gaugeMax() { return REALMS[this.realm]!.gauge; }
  get ascendant() { return this.gauge >= this.gaugeMax; }
  forward(o: THREE.Vector3) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  reset() { this.realm = 0; this.hp = this.lag = this.maxHp; this.gauge = 0; this.charge = 1; this.woven = []; this.state = 'free'; this.t = this.combo = this.dashCd = this.parryT = this.iframes = 0; this.vel.set(0, 0, 0); this.h.reset(); this.h.play('idle', { loop: true, fade: 0 }); }
  place(x: number, z: number, yaw = Math.PI) { this.pos.set(x, 0, z); this.yaw = yaw; this.vel.set(0, 0, 0); this.h.root.position.copy(this.pos); this.h.root.rotation.y = yaw; this.h.reset(); this.h.play('idle', { loop: true, fade: 0 }); if (this.state !== 'dead') this.state = 'free'; }
  addCharge(k: number) { this.charge = Math.min(this.slots - this.woven.length, this.charge + k); }
  heal(k: number) { this.hp = Math.min(this.maxHp, this.hp + k); }
  gain(v: number) { this.gauge = Math.min(this.gaugeMax, this.gauge + v * this.g.mods.qi); this.g.sound.play('soul'); }
  weave(el: Element) { if (this.charge < 1 || this.woven.length >= this.slots) return false; this.charge -= 1; this.woven.push(el); this.g.sound.play('ui'); this.g.fx.streaks.glow(this.h.socket('aura_crown', P), 0.9, el === 'flame' ? PAL.ember : el === 'talisman' ? PAL.gold : PAL.violet, 0.3); return true; }

  /** Resolve an incoming blow. Parry beats i-frames beats damage. */
  hurt(dmg: number, from: THREE.Vector3, parryable: boolean, src?: Target): Outcome {
    const g = this.g; if (this.state === 'dead' || this.state === 'rite') return 'none'; V.copy(from).sub(this.pos).setY(0); const d = V.length() || 1; V.divideScalar(d);
    if (parryable && this.parryT > 0) { this.onParry(V, src); return 'parry'; } if (this.iframes > 0) { this.addCharge(0.34); return 'evade'; } if (this.state === 'hurt' && this.t < 0.12) return 'none';
    if (!this.god) this.hp -= dmg; g.post.hurt = 0.85; g.rig.shake(0.42); g.sound.play('hurt'); this.h.flash(PAL.red, 0.7, 6); const at = P.copy(this.pos).setY(1.1); g.fx.parts.emit({ n: 14, at, dir: V.clone().negate(), cone: 0.6, speed: [3, 10], size: [0.08, 0.2], life: [0.2, 0.45], color: PAL.blood, color2: PAL.bloodHot, shape: 'spark', stretch: 3, drag: 4, grav: 6 });
    if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.t = 0; this.woven = []; this.h.play('death', { fade: 0.06 }); g.stopTime(0.12); g.slow(0.25, 1.1); g.onPlayerDeath(); return 'hit'; } this.vel.copy(V).multiplyScalar(-7); if (this.state !== 'dash') { this.state = 'hurt'; this.t = 0; this.h.trail.active = false; this.h.play('hit', { fade: 0.03, speed: 1.2 }); } return 'hit';
  }
  /** [ref] Timed parry: hit-stop, white flash, radial smear, then a counter burst around the player. */
  onParry(dir: THREE.Vector3, src?: Target) {
    const g = this.g, C = PLAYER.parry, at = P.copy(this.pos).addScaledVector(dir, 0.7).setY(1.25).clone(); this.yaw = Math.atan2(dir.x, dir.z); g.stats.parries++; g.stopTime(C.hitstop); g.slow(0.28, C.slowmo); g.post.kick(0.8, C.smear); g.post.flash = 0.05; g.focusSmear(at); g.rig.shake(0.55); g.rig.kick(0.09); g.sound.play('parry'); g.fx.parry(at, this.pos); g.shock(this.pos, 1.5);
    this.addCharge(1); this.heal(g.mods.parryHeal); this.iframes = Math.max(this.iframes, 0.35); this.parryT = Math.max(this.parryT, 0.1); this.h.flash(PAL.violetSoft, 0.12, 7); if (src?.alive) { src.stunT = Math.max(src.stunT, src.elite ? 1.0 : 1.7); src.takeHit({ dmg: 64 * g.mods.counter, dir: dir.clone(), kind: 'counter', heavy: true, knock: 7, posture: 1, ang: 0.35 }); }
    for (const t of g.targets()) if (t !== src && t.pos.distanceTo(this.pos) < 3.8 + t.radius) t.takeHit({ dmg: 34 * g.mods.counter, dir: V.copy(t.pos).sub(this.pos).setY(0).normalize().clone(), kind: 'counter', knock: 6, posture: 0.4, ang: -0.4 });
  }
  private soft(): Target | null { let best: Target | null = null, bs = 1e9; const a = Math.atan2(this.aim.x - this.pos.x, this.aim.z - this.pos.z); for (const t of this.g.targets()) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz) - t.radius, off = Math.abs(wrapAngle(Math.atan2(dx, dz) - a)); if (d > 7.5) continue; const s = d + off * 2.2; if (s < bs) { bs = s; best = t; } } return best; }
  private startAttack() {
    const a = PLAYER.attacks[this.combo % 4]!, sp = a.speed * this.g.mods.haste, t = this.soft(); this.atk = a; this.combo++; this.state = 'attack'; this.t = 0; this.struck = false; this.hitT = this.h.hitTime(a.clip, sp); this.atkDur = this.h.duration(a.clip, sp); this.h.play(a.clip, { speed: sp, fade: 0.05 }); this.h.trail.active = true; this.g.sound.play('swing');
    if (t) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz) - t.radius - 1.0; this.yaw = Math.atan2(dx, dz); this.lungeV = clamp(d / this.hitT, 0, a.lunge * 3.2); } else { if (this.g.input.aimWithMouse) this.yaw = Math.atan2(this.aim.x - this.pos.x, this.aim.z - this.pos.z); this.lungeV = a.lunge; }
  }
  private strike() {
    const g = this.g, a = this.atk, f = this.forward(V); this.struck = true; let n = 0; for (const t of g.targets()) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz) - t.radius; if (d > a.reach || (d > 0.4 && Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)) > a.arc / 2 + 0.25)) continue; n++; t.takeHit({ dmg: a.dmg * g.mods.melee, dir: new THREE.Vector3(dx, 0, dz).normalize(), kind: 'melee', heavy: a.heavy || a.clip === 'atk3', knock: a.heavy ? 6 : 2.4, ang: a.roll + (dx < 0 ? 0 : 0.2), posture: a.heavy ? 0.18 : 0.08 }); }
    if (n) { this.addCharge(g.mods.charge * (a.heavy ? 1.5 : 1)); this.heal(g.mods.leech * n); g.stopTime(a.heavy ? 0.075 : 0.035); g.rig.shake(a.heavy ? 0.32 : 0.13); g.rig.kick(a.heavy ? 0.05 : 0.02); g.sound.play(a.heavy ? 'heavy' : 'hit'); } if (a.heavy) { g.fx.dust(P.copy(this.pos).addScaledVector(f, 1.2), 7, 1.4); g.shock(this.pos, 0.6); }
  }
  private startDash(dx: number, dz: number) {
    const D = PLAYER.dash, g = this.g; this.state = 'dash'; this.t = 0; this.dashN--; this.dashCd = D.cooldown; this.iframes = D.iframes; this.parryT = 0; this.h.trail.active = false; if (dx || dz) this.dashDir.set(dx, 0, dz).normalize(); else this.forward(this.dashDir); this.yaw = Math.atan2(this.dashDir.x, this.dashDir.z); this.h.root.rotation.y = this.yaw; this.h.play('dash', { fade: 0.02, speed: 1.35 }); this.ghostT = 0; this.ghostI = 0; g.sound.play('dash'); g.fx.dust(this.pos, 7, 1.5); g.focusSmear(P.copy(this.pos).setY(1)); g.post.kick(0.26, 0.24); if (g.mods.dashBolt) { const p = this.pos.clone(); g.spells.after(0.22, () => g.spells.bolt(p, 46 * g.mods.spell, 2)); }
  }
  /** Breakthrough rite: hover, gather qi, then a white star flash. */
  rite(done: () => void) { this.state = 'rite'; this.t = 0; this.vel.set(0, 0, 0); this.h.play('meditate', { loop: true, fade: 0.25 }); this.riteDone = done; } private riteDone: (() => void) | null = null;

  update(dt: number) {
    const g = this.g, inp = g.input; this.t += dt; this.comboT -= dt; this.iframes -= dt; this.parryT -= dt; this.dashCd -= dt; if (this.dashCd <= 0) this.dashN = g.mods.dash; if (this.comboT <= 0 && this.state !== 'attack') this.combo = 0; this.lag = damp(this.lag, this.hp, this.lag > this.hp ? 2.6 : 20, dt); inp.axis(ax);
    const c = Math.cos(g.rig.yaw), s = Math.sin(g.rig.yaw), mx = ax.x * c - ax.y * s, mz = -ax.y * c - ax.x * s, mv = Math.hypot(mx, mz) > 0.05, free = this.state === 'free'; if (!inp.aimWithMouse) { if (mv) this.aim.set(this.pos.x + mx * 4, 0, this.pos.z + mz * 4); else this.aim.copy(this.pos).addScaledVector(this.forward(V), 4); } let want = 0; const alive = this.state !== 'dead' && this.state !== 'rite';
    if (alive) {
      for (const [k, el] of NODES) if (inp.take(k)) this.weave(el);
      if (inp.peek('dash') && this.dashN > 0 && this.state !== 'dash') { inp.take('dash'); this.startDash(mx, mz); }
      else if (inp.peek('parry') && this.state !== 'dash' && this.state !== 'hurt' && !(this.state === 'parry' && this.t < PLAYER.parry.recover * 0.8)) { inp.take('parry'); this.state = 'parry'; this.t = 0; this.parryT = PLAYER.parry.window + g.mods.parryWindow; this.h.trail.active = false; this.h.play('parry', { fade: 0.02, speed: 1.1 }); const t = this.soft(); if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); g.sound.play('swing'); g.fx.streaks.glow(P.copy(this.pos).setY(1.3), 1.1, PAL.violetSoft, 0.18); }
      else if (inp.peek('release') && this.woven.length && (free || this.state === 'attack' || this.state === 'parry')) { inp.take('release'); this.state = 'cast'; this.t = 0; this.h.trail.active = false; const t = this.soft(); if (t) { this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); this.aim.copy(t.pos); } this.h.play(this.woven.length > 1 ? 'chain_cast' : 'cast', { fade: 0.05, speed: 1.25 }); g.spells.release(this.woven, this.aim); this.woven = []; }
      else if ((inp.peek('attack') || (inp.attackHeld && (free || this.t > this.hitT + 0.12))) && (free || (this.state === 'attack' && this.t > this.hitT + 0.09) || (this.state === 'parry' && this.parryT < 0.12))) { inp.take('attack'); this.startAttack(); }
    }
    switch (this.state) {
      case 'free': { const sp = PLAYER.speed * g.mods.move; if (mv) { want = Math.atan2(mx, mz); this.yaw = dampAngle(this.yaw, want, 15, dt); this.vel.x = damp(this.vel.x, mx * sp, PLAYER.accel, dt); this.vel.z = damp(this.vel.z, mz * sp, PLAYER.accel, dt); this.h.play('run', { loop: true, fade: 0.1, speed: 1.12 * g.mods.move }); this.stepT -= dt; if (this.stepT <= 0) { this.stepT = 0.27; g.fx.dust(this.pos, 2, 0.7); } } else { this.vel.multiplyScalar(Math.exp(-13 * dt)); this.h.play('idle', { loop: true, fade: 0.16 }); } break; }
      case 'attack': { const f = this.forward(V), k = this.t < this.hitT ? this.lungeV : 0; this.vel.x = damp(this.vel.x, f.x * k, 40, dt); this.vel.z = damp(this.vel.z, f.z * k, 40, dt); if (!this.struck && this.t >= this.hitT) this.strike(); if (this.t > this.hitT + 0.16) this.h.trail.active = false; if (this.t >= this.atkDur * 0.72 || (mv && this.t > this.hitT + 0.2)) { this.state = 'free'; this.comboT = 0.5; if (this.combo >= 4) this.combo = 0; } break; }
      case 'dash': { const D = PLAYER.dash, k = 1 - Math.pow(this.t / D.time, 3) * 0.75; this.vel.copy(this.dashDir).multiplyScalar(D.speed * k); this.ghostT -= dt; if (this.ghostT <= 0 && this.ghostI < D.ghosts) { this.ghostT = D.time / D.ghosts; this.ghosts.spawn(this.h, this.ghostI++ % 3 === 1 ? GHOST_B : GHOST_A); } if (this.t >= D.time) { this.state = 'free'; this.vel.multiplyScalar(0.3); } break; }
      case 'parry': this.vel.multiplyScalar(Math.exp(-16 * dt)); if (this.t > PLAYER.parry.recover) this.state = 'free'; break;
      case 'cast': this.vel.multiplyScalar(Math.exp(-12 * dt)); if (this.t > 0.34 && !(g.spells.busy && this.t < 0.7)) this.state = 'free'; break;
      case 'hurt': this.vel.multiplyScalar(Math.exp(-9 * dt)); if (this.t > 0.3) this.state = 'free'; break;
      case 'dead': this.vel.multiplyScalar(Math.exp(-6 * dt)); break;
      case 'rite': { const p = this.h.socket('aura_core', P); this.pos.y = damp(this.pos.y, 0.75, 2, dt); if (g.stage === 'peak') { this.pos.x = damp(this.pos.x, 0, 1.6, dt); this.pos.z = damp(this.pos.z, -5.6, 1.6, dt); } if (this.t < 1.9) { const a = this.t * 9; for (let i = 0; i < 2; i++) g.fx.parts.emit({ n: 1, at: V.set(p.x + Math.cos(a + i * 3.14) * (1.5 - this.t * 0.55), p.y + 0.7 + Math.sin(a * 0.7) * 0.5, p.z + Math.sin(a + i * 3.14) * (1.5 - this.t * 0.55)), speed: [0, 0.2], size: [0.08, 0.17], life: [0.3, 0.6], color: PAL.wisp, color2: PAL.violet, shape: 'dot' }); } if (this.t > 2.0 && this.riteDone) { const f = this.riteDone; this.riteDone = null; g.fx.streaks.star(p, 6.5, PAL.white, 0.9); g.fx.streaks.glow(p, 6, PAL.violet, 0.8); g.fx.decals.add('shock', this.pos.x, this.pos.z, 9, PAL.violet, 0.9); g.fx.light(p, PAL.white, 320, 0.9); g.post.flash = 0.45; g.post.kick(0.6, 0.6); g.rig.shake(0.6); g.shock(this.pos, 2.2); g.sound.play('break'); f(); } if (this.t > 3.0) { this.state = 'free'; } break; }
    }
    if (this.state !== 'rite') this.pos.y = damp(this.pos.y, 0, 9, dt); this.pos.addScaledVector(V.copy(this.vel).setY(0), dt); g.confine(this.pos, PLAYER.radius); if (this.state !== 'dash') for (const t of g.targets()) { const dx = this.pos.x - t.pos.x, dz = this.pos.z - t.pos.z, d = Math.hypot(dx, dz), m = t.radius + PLAYER.radius; if (d < m && d > 0.001) { this.pos.x += (dx / d) * (m - d); this.pos.z += (dz / d) * (m - d); } }
    const r = this.h.root; r.position.copy(this.pos); r.rotation.y = this.state === 'dash' ? this.yaw : dampAngle(r.rotation.y, this.yaw, 24, dt); this.h.vel.copy(this.vel); this.h.wind = g.shared.uWind.value; this.h.update(dt);
    // Rack: spirit swords hover behind the player while the chain holds charges.
    const show = Math.min(8, Math.round((this.charge + this.woven.length) * 2)); this.rackK = damp(this.rackK, alive && show > 1 && g.inFight ? 1 : 0, 6, dt); this.rack.visible = this.rackK > 0.02; if (this.rack.visible) { const f = this.forward(V); this.rack.position.set(this.pos.x - f.x * 0.45, this.pos.y + 1.28 + Math.sin(g.time * 2) * 0.04, this.pos.z - f.z * 0.45); this.rack.rotation.y = dampAngle(this.rack.rotation.y, this.yaw, 7, dt); this.rack.scale.setScalar(this.rackK * 0.92); this.rackBlades.count = show; }
  }
}
