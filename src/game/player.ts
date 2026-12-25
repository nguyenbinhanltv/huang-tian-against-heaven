import * as THREE from 'three';
import type { Hit, Outcome, Target } from './combat';
import type { Foe } from './enemies';
import type { Game } from './Game';
import { PAL } from './fx';
import { Ghosts, Humanoid } from './humanoid';
import { ui } from './store';
import { SWEEP } from './upgrades';
import { ARMS, BEARER, BLOW, CLASH, CRAFT, DRILL, ECHO, FLOW, GUARD_SHARE, LESSON, PLAYER, REALMS, SEGMENT_HP, SENSE, SWAP, WEAPONS, WOUND, type Attack, type Element, type WeaponId } from './tuning';
import { Rng, clamp, col, damp, dampAngle, hyp, wrapAngle } from './util';

/** How much faster than by himself he goes at somebody who stands farther off. */
const LUNGE = 3.2;
/** What he can cut out of. */
const READY: readonly State[] = ['free', 'attack', 'dash', 'parry', 'cast'];
type State = 'free' | 'attack' | 'art' | 'finish' | 'dash' | 'parry' | 'cast' | 'hurt' | 'dead' | 'rite' | 'take' | 'sense' | 'rest';
const ax = { x: 0, y: 0 }, V = new THREE.Vector3(), P = new THREE.Vector3(), TINT = Object.fromEntries(ARMS.map((w) => [w, w === 'jian' ? PAL.violet : col(WEAPONS[w].tint, w === 'cleaver' ? 0.6 : 1)])) as Record<WeaponId, THREE.Color>, TRAIL = Object.fromEntries(ARMS.map((w) => [w, col(WEAPONS[w].trail, w === 'cleaver' ? 0.8 : 1.5)])) as Record<WeaponId, THREE.Color>;
const BOLT_TRAIL = col('#a65cff', 1.8), SEAR_TRAIL = col('#ff7a2c', 1.5), SHADE = { cost: 0.25, wait: 0.4, k: 1.5 }, /** What the body and the blade show after a blow. */ FLESH = new THREE.Color(0.115, 0.008, 0.022), EDGE = new THREE.Color(0.95, 0.055, 0.12), GHOST_C = col('#b9bcff', 1.5);
const ECHOES = Object.fromEntries(ARMS.map((w) => [w, TINT[w].clone().multiplyScalar(ECHO.k)])) as Record<WeaponId, THREE.Color>;
const GHOST_A = col('#6f7dff', 1.1), GHOST_B = col('#ff5a66', 0.8), NODES: [`n${1 | 2 | 3 | 4}`, Element][] = [['n1', 'talisman'], ['n2', 'blade'], ['n3', 'thunder'], ['n4', 'flame']];

export class Player {
  h: Humanoid; ghosts: Ghosts; pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = Math.PI; state: State = 'free'; realm = 0; hp = 300; lag = 300; gauge = 0; charge = 0; woven: Element[] = []; god = false; aim = new THREE.Vector3(0, 0, -3); parryT = 0; iframes = 0; arm: WeaponId = 'jian';
  /** The light his skin and cloth take when nothing dims him. */ private tint = new THREE.Color();
  private drawT = 9; private swapCd = 0; private fresh = 0; private luck = new Rng(77); private scrapeT = 0; private shadeT = 0;
  private t = 0; private combo = 0; private comboT = 0; private struck = false; private atk: Attack = WEAPONS.jian.attacks[0]!; private atkDur = 0; private hitT = 0; private lungeV = 0; private dashDir = new THREE.Vector3(); private dashCd = 0; private dashN = 1; private ghostT = 0; private ghostI = 0; private rack: THREE.Object3D; private rackBlades: THREE.InstancedMesh; private rackK = 0; private stepT = 0;
  constructor(private g: Game) {
    this.h = new Humanoid(g.kit, 'hero', null, g.shared, g.res, { scale: 1, rim: '#a9a0ff', rimK: 0.35, trail: '#8d84ff', tint: '#fff5e8' }); this.tint.copy(this.h.uniforms.uTint.value.multiplyScalar(1.7)); for (const w of ARMS) this.refit(w); this.h.wield('jian'); g.scene.add(this.h.root, this.h.trail.mesh); this.ghosts = new Ghosts(this.h, g.kit, g.res); g.scene.add(this.ghosts.group);
    this.rack = g.kit.gltf.weapons!.scene.getObjectByName('blade_rack')!.clone(true); const one = g.res.add(g.shots.bladeMaterial.clone()); one.uniforms = g.shots.bladeMaterial.uniforms; /* one for the lone blade: shared with the many it would be set up anew for each of the two, in every frame */ this.rack.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = one; m.castShadow = false; } }); this.rack.position.set(0, 0, 0); this.rackBlades = g.res.add(new THREE.InstancedMesh(g.shots.bladeGeometry, g.shots.bladeMaterial, 8)); this.rackBlades.frustumCulled = false;
    this.rack.updateMatrixWorld(true); const inv = this.rack.matrixWorld.clone().invert(), M = new THREE.Matrix4(); for (let i = 0; i < 8; i++) { const n = this.rack.getObjectByName('rack_pivot_' + i)!; M.multiplyMatrices(inv, n.matrixWorld); const p = new THREE.Vector3().setFromMatrixPosition(M), a = Math.atan2(p.x, p.y); this.rackBlades.setMatrixAt(i, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a), new THREE.Vector3(0.62, 0.62, 0.62))); } this.rack.add(this.rackBlades); g.scene.add(this.rack); this.rack.visible = false;
  }
  get maxHp() { return (REALMS[this.realm]!.segments + this.g.mods.hp) * SEGMENT_HP; }
  get segments() { return REALMS[this.realm]!.segments + this.g.mods.hp; }
  get slots() { return REALMS[this.realm]!.pips; }
  get gaugeMax() { return REALMS[this.realm]!.gauge; }
  get ascendant() { return this.gauge >= this.gaugeMax; }
  forward(o: THREE.Vector3) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  reset() { this.taken = null; this.g.brink.spun = 0; this.realm = 0; this.hp = this.lag = this.maxHp; this.gauge = 0; this.charge = 1; this.woven = []; this.state = 'free'; this.t = this.combo = this.dashCd = this.parryT = this.iframes = 0; this.vel.set(0, 0, 0); this.h.reset(); this.luck.seed(77); this.wield('jian'); this.swapCd = this.fresh = this.shadeT = this.bouts = 0; this.rival = this.debt = null; this.debtT = 0; this.loose.length = 0; this.shove.set(0, 0, 0); this.h.play('idle', { loop: true, fade: 0 }); }
  place(x: number, z: number, yaw = Math.PI) { this.g.craft.home(true); this.pos.set(x, 0, z); this.yaw = yaw; this.vel.set(0, 0, 0); this.h.root.position.copy(this.pos); this.h.root.rotation.y = yaw; this.h.reset(); this.h.weapon!.visible = true; this.h.play(this.w.idle, { loop: true, fade: 0 }); if (this.state !== 'dead') this.state = 'free'; }
  /** The weapon in hand as it was forged: its moves, and the numbers of the parts in it. */
  get w() { return this.g.forge.arms[this.arm]; } /** The light of a blow with what he holds. */ get hue() { return TINT[this.arm]; }
  refit(id: WeaponId) { this.g.craft?.home(true); this.h.assemble(id, this.g.forge.mounts(id), this.g.shared); if (id === this.arm && this.g.player) this.dye(); }
  /** A core burns in the wake of the blade. */
  private dye() { const k = this.w.knacks; this.h.trail.color(k.has('bolt') ? BOLT_TRAIL : k.has('sear') ? SEAR_TRAIL : TRAIL[this.arm]); }
  private wield(id: WeaponId) { this.arm = id; this.h.wield(id); this.dye(); if (ui.get().phase === 'arms') ui.set({ weapon: id }); /* the HUD reads the player, so a trade in a fight costs React nothing */ }
  /** Trade weapons at any moment of a fight. It cuts the recovery of a blow short and carries the combo on, so chains can run across weapons. */
  swap(id: WeaponId = ARMS[(ARMS.indexOf(this.arm) + 1) % ARMS.length]!) {
    if (id === this.arm || this.state === 'dead' || this.state === 'rite') return false; const g = this.g; g.craft.home(true); this.wield(id); this.drawT = 0; this.swapCd = SWAP.cooldown; this.fresh = SWAP.window; if (this.state === 'attack') { this.state = 'free'; this.comboT = 0.6; } this.h.trail.active = false;
    this.h.root.updateMatrixWorld(true); g.fx.draw(this.h.weapon!.getWorldPosition(V), this.h.weapon!.localToWorld(P.set(0, 1.2, 0)), TINT[id]); g.sound.play('draw'); return true;
  }
  addCharge(k: number) { this.charge = Math.min(this.slots - this.woven.length, this.charge + k); }
  heal(k: number) { this.hp = Math.min(this.maxHp, this.hp + k * this.g.mods.mend); }
  gain(v: number) { this.gauge = Math.min(this.gaugeMax, this.gauge + v * this.g.mods.qi); this.g.sound.play('soul'); }
  /** His own chain, if he carries one and has the charges for it. Under a gathering storm the release does something else. */
  get ready() { const m = this.g.arts.mine; return m && !this.woven.length && !this.g.tribulation.rod.ready && this.slots >= m.length && this.charge >= m.length ? m : null; }
  private draw() { const m = this.ready; if (!m) return false; this.charge -= m.length; this.woven = [...m]; return true; }
  weave(el: Element) { if (this.charge < 1 || this.woven.length >= this.slots) return false; this.charge -= 1; this.woven.push(el); this.g.sound.play('ui'); this.g.fx.streaks.glow(this.h.socket('aura_crown', P), 0.9, el === 'flame' ? PAL.ember : el === 'talisman' ? PAL.gold : PAL.violet, 0.3); return true; }

  /** Resolve an incoming blow. Parry beats i-frames beats damage. */
  hurt(dmg: number, from: THREE.Vector3, parryable: boolean, src?: Target): Outcome {
    const g = this.g; if (this.state === 'dead' || this.state === 'rite') return 'none'; V.copy(from).sub(this.pos).setY(0); const d = V.length() || 1; V.divideScalar(d);
    if (parryable && this.parryT > 0) { this.onParry(V, src); return 'parry'; } if (this.iframes > 0) { this.addCharge(0.34); if (this.state === 'dash' && !this.slipped) { this.slipped = true; g.brink.spin(0.5); if (g.mods.evade) this.addCharge(g.mods.evade); if (g.mods.linger) g.slow(0.32, 0.85); } if (this.state === 'dash' && this.w.knacks.has('dodge')) this.shade(src ?? null, SHADE.cost); return 'evade'; } if (this.state === 'hurt' && this.t < 0.12) return 'none'; if (parryable && src && this.meets(src)) { this.clash(src); return 'clash'; }
    dmg *= (1 - this.w.stat.guard / GUARD_SHARE) * (this.w.knacks.has('bare') ? 1 : 1 - this.g.mods.guard); if (g.lesson.on) dmg = clamp(this.hp - this.maxHp * LESSON.floor, 0, dmg * g.lesson.hurt); /* nobody dies of practice */ if (!this.god) this.hp -= dmg; g.deeds.hits++; g.post.wound(); g.rig.shake(0.42); this.h.jolt(P.copy(V).negate(), 0.8); g.sound.play('hurt'); this.h.flash(FLESH, 0.8, 1.5); this.h.heat(EDGE, WOUND.blade); if (this.hp > 0) g.fx.struck(this.pos, g.rig.yaw); const at = P.copy(this.pos).setY(1.1); g.fx.parts.emit({ n: 14, at, dir: V.clone().negate(), cone: 0.6, speed: [3, 10], size: [0.08, 0.2], life: [0.2, 0.45], color: PAL.blood, color2: PAL.bloodHot, shape: 'spark', stretch: 3, drag: 4, grav: 6 });
    if (this.hp <= 0) { if (!g.brink.hold()) { g.brink.snap(); this.fall(); } return 'hit'; } if (this.w.armor && (this.state === 'attack' || this.state === 'art') && this.t < this.hitT + 0.12) return 'hit'; this.vel.copy(V).multiplyScalar(-7); if (this.state !== 'dash') { this.state = 'hurt'; this.t = 0; this.reel = 0.3; this.h.trail.active = false; this.h.play('hit', { fade: 0.03, speed: 1.2 }); } return 'hit';
  }
  /** How long a blow keeps him from answering. */ private reel = 0.3;
  /** Whose blade he met last, how often in a row and when; and what throws him back from it. */ private rival: Target | null = null; private bouts = 0; private metAt = -99; private shove = new THREE.Vector3(); /** What waits for time to move again. */ private loose: (() => void)[] = [];
  /** Whether the blow he is striking meets the blade that lands on him now. */
  private meets(t: Target) { return this.state === 'attack' && !!t.steel && !!t.rebound && (this.struck ? this.t - this.hitT <= CLASH.late : this.hitT - this.t <= CLASH.early) && Math.abs(wrapAngle(Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z) - this.yaw)) <= this.atk.arc / 2 + 0.25; }
  /** [ref UeINBNgiOGY 32.07 to 32.7 s] Blade on blade. Nobody is hurt by it, and what the hero had begun goes on once time lets go. */
  private clash(t: Target) {
    const g = this.g, C = CLASH, k = clamp(Math.sqrt(this.w.stat.weight / 96), 1, 1.5), dir = new THREE.Vector3(t.pos.x - this.pos.x, 0, t.pos.z - this.pos.z), gap = dir.length() || 1; dir.divideScalar(gap); this.bouts = t === this.rival && g.time - this.metAt < C.chain ? this.bouts + 1 : 1; this.rival = t; this.metAt = g.time; g.stats.clashes++;
    g.stopTime(C.hold); g.fx.clash(this.pos.clone().addScaledVector(dir, Math.min(1.5, gap * 0.5)).setY(1.35), g.rig.cam.matrixWorld); g.sound.play('clash'); g.joy.rumble(0.5, 1, 0.12); this.iframes = Math.max(this.iframes, C.guard); this.addCharge(C.charge); t.rebound!((t.elite ? C.sway : C.reel) * k, dir, C.push * k); if (t.elite) this.shove.copy(dir).multiplyScalar(-C.slide / k); if (this.struck) this.t = Math.max(this.t, this.hitT + 0.09); // he may strike again at once
    const over = t.elite && this.bouts >= C.breaks; if (over) this.bouts = 0; this.loose.push(() => { g.rig.shake(over ? 0.5 : 0.2); g.rig.kick(over ? 0.08 : 0.03); if (!over || !t.alive) return; if (t !== g.boss) { t.stunT = Math.max(t.stunT, C.broken); g.hud.toast((W) => W.hud.broken, '#ffd58a'); } t.takeHit({ dmg: C.dmg * g.mods.counter, dir, kind: 'counter', heavy: true, fells: true, knock: 6, posture: 1, ang: 0.35 }); g.shock(t.pos, 1.2); g.slow(0.3, 0.2); g.sound.play('heavy'); });
  }
  /** Down on one knee for `secs`, and out of reach until `safe`. */
  kneel(secs: number, safe: number) { this.state = 'hurt'; this.t = 0; this.reel = secs; this.vel.set(0, 0, 0); this.iframes = Math.max(this.iframes, safe); this.h.trail.active = false; this.h.play('take', { fade: 0.05, speed: 1.1 }); }
  /** Nothing bears him any longer: one of the three lives, or the end. */
  fall() { const g = this.g; this.hp = 0; if (g.mods.revive > 0) { this.again(); return; } this.state = 'dead'; this.t = 0; this.woven = []; this.h.play('death', { fade: 0.06 }); g.stopTime(0.12); g.slow(0.25, 1.1); g.onPlayerDeath(); }
  /** One of the three lives is spent: the hero stands up again inside a burst that throws everyone back. */
  private again() {
    const g = this.g; g.mods.revive--; this.hp = this.maxHp / 3; this.iframes = Math.max(this.iframes, 1.8); this.state = 'free'; this.t = 0; this.h.trail.active = false; g.stopTime(0.1); g.slow(0.3, 0.9); g.post.kick(0.7, 0.5); g.post.flash = 0.12; g.rig.shake(0.6); g.shock(this.pos, 1.6); g.fx.release(this.pos); g.sound.play('break'); this.h.flash(PAL.white, 0.5, 4); g.hud.line((W) => W.lines.life, 3);
    for (const t of g.targets()) if (t.pos.distanceTo(this.pos) < 6 + t.radius) { t.stunT = Math.max(t.stunT, 1); t.takeHit({ dmg: 30, dir: V.copy(t.pos).sub(this.pos).setY(0).normalize().clone(), kind: 'counter', knock: 9, posture: 0.3, ang: 0 }); }
  }
  /** Whom this dash has already cut, and whether it has already slipped a blow. */
  private swept = new Set<Target>(); private slipped = false;
  /** Whose blow he turned last, and how long the answer to it stays open. */ private debt: Target | null = null; private debtT = 0;
  private owed() { const t = this.debt; return this.debtT > 0 && t?.alive && !t.unseen && hyp(t.pos.x - this.pos.x, t.pos.z - this.pos.z) - t.radius < FLOW.far ? t : null; }
  /** Who stands in the way of the dash he is in. */
  private ahead() { let best: Target | null = null, bs = 1e9; const a = Math.atan2(this.dashDir.x, this.dashDir.z); for (const t of this.g.targets()) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = hyp(dx, dz) - t.radius, off = Math.abs(wrapAngle(Math.atan2(dx, dz) - a)); if (d > FLOW.far || t.unseen || (off > FLOW.turn && d > 0.3)) continue; const s = d + off * 2.2 + (t.thing ? 1.4 : 0); if (s < bs) { bs = s; best = t; } } return best; }
  /** Dashing cuts whoever stands in the way. */
  private sweep() { const g = this.g; for (const t of g.targets()) { if (this.swept.has(t) || hyp(t.pos.x - this.pos.x, t.pos.z - this.pos.z) > 1.15 + t.radius) continue; this.swept.add(t); t.takeHit({ dmg: SWEEP * g.mods.sweep * g.mods.melee, dir: this.dashDir.clone(), kind: 'melee', heavy: g.mods.sweep > 1.75, knock: g.mods.sweep > 1.75 ? 6 : 1.5, posture: 0.06, ang: 0.1, tint: TINT[this.arm] }); g.sound.play('blade'); } }
  /** [ref] Timed parry: hit-stop, white flash, radial smear, then a counter burst around the player. */
  onParry(dir: THREE.Vector3, src?: Target) {
    const g = this.g, C = PLAYER.parry, at = P.copy(this.pos).addScaledVector(dir, 0.7).setY(1.25).clone(); this.yaw = Math.atan2(dir.x, dir.z); g.stats.parries++; g.stopTime(C.hitstop); g.slow(0.28, g.drill.on ? DRILL.still : C.slowmo); /* a line keeps its beat */ g.post.kick(0.8, C.smear); g.post.flash = 0.05; g.focusSmear(at); g.rig.shake(0.55); g.rig.kick(0.09); g.sound.play('parry'); g.joy.rumble(0.9, 0.7, 0.16); g.fx.parry(at, this.pos); g.shock(this.pos, 1.5);
    this.addCharge(this.w.knacks.has('still') ? 2 : 1); this.heal(g.mods.parryHeal); g.brink.spin(1); this.iframes = Math.max(this.iframes, 0.35); this.parryT = Math.max(this.parryT, 0.1); this.h.flash(PAL.violetSoft, 0.12, 7); if ((src as Foe | undefined)?.kind === 'bearer') g.deeds.did('shield'); if (src?.alive) { src.stunT = Math.max(src.stunT, src.elite ? 1.0 : 1.7); src.takeHit({ dmg: 64 * g.mods.counter, dir: dir.clone(), kind: 'counter', heavy: true, knock: 7, posture: 1, ang: 0.35 }); this.debt = src; this.debtT = FLOW.window; }
    for (const t of g.targets()) if (t !== src && t.pos.distanceTo(this.pos) < 3.8 + t.radius) t.takeHit({ dmg: 34 * g.mods.counter, dir: V.copy(t.pos).sub(this.pos).setY(0).normalize().clone(), kind: 'counter', knock: 6, posture: 0.4, ang: -0.4 });
  }
  /** How fast this hand swings this weapon. */
  private pace(a: Attack) { return a.speed * this.w.swing * this.g.mods.haste * (1 + (1 - this.g.mods.load) * this.w.stat.weight / 420); }
  /** Whom the next cut would find, if it began now: as far as the lunge carries him before the blow falls, and then the length of the blade. */
  next(): Target | null {
    if (!READY.includes(this.state)) return null; const owed = this.owed(), rush = !owed && this.state === 'dash', t = owed ?? (rush ? this.ahead() : this.soft()); if (!t) return null; const w = this.w, a = owed ? w.riposte : rush ? w.rush : w.attacks[this.combo % w.attacks.length]!, reach = a.reach + w.far, run = a.lunge * LUNGE * Math.max(0, this.h.hitTime(a.clip, this.pace(a)) - 0.025); // the first moment goes into getting up to speed
    return hyp(t.pos.x - this.pos.x, t.pos.z - this.pos.z) - t.radius <= run + Math.max(reach, a.blast ? reach * 0.62 + a.blast : 0) ? t : null;
  }
  soft(): Target | null { let best: Target | null = null, bs = 1e9; const a = Math.atan2(this.aim.x - this.pos.x, this.aim.z - this.pos.z); for (const t of this.g.targets()) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = hyp(dx, dz) - t.radius, off = Math.abs(wrapAngle(Math.atan2(dx, dz) - a)); if (d > 7.5 || t.unseen) continue; const s = d + off * 2.2 + (t.thing ? 1.4 : 0); if (s < bs) { bs = s; best = t; } } return best; }
  /** [ref 165.9 to 166.7 s] The Shadow-Bearer parts: an image of the hero steps in beside a foe and cuts, while the hero is elsewhere. */
  shade(at: Target | null, cost: number) {
    const g = this.g, t = at?.alive ? at : this.soft() ?? g.nearest(this.pos, 9); if (!t || this.shadeT > 0 || this.charge < cost) return; this.charge -= cost; this.shadeT = SHADE.wait; const w = this.w.stat, dmg = BLOW * w.dmg * SHADE.k * g.mods.melee, tint = TINT[this.arm], side = this.luck.next() * Math.PI * 2;
    g.spells.after(0.1, () => { if (!t.alive) return; const r = t.radius + 1.15, x = t.pos.x + Math.sin(side) * r, z = t.pos.z + Math.cos(side) * r, dir = new THREE.Vector3(t.pos.x - x, 0, t.pos.z - z).normalize(); this.ghosts.spawn(this.h, GHOST_C, 0.42, { x, z, yaw: Math.atan2(dir.x, dir.z) }); g.fx.streaks.star(P.set(x, 1.2, z), 1.1, PAL.violetSoft, 0.2); t.takeHit({ dmg, dir, kind: 'melee', heavy: true, knock: 3, posture: 0.12, ang: this.luck.next() - 0.5, tint }); g.sound.play('blade'); });
  }
  private startAttack() {
    const g = this.g, w = this.w, owed = this.owed(), rush = !owed && this.state === 'dash', a = owed ? w.riposte : rush ? w.rush : w.attacks[this.combo % w.attacks.length]!, sp = this.pace(a), t = owed ?? (rush ? this.ahead() : this.soft()); this.debt = null; this.ghostI = 0; this.atk = a; this.combo = owed || rush ? 1 : this.combo + 1; this.state = 'attack'; if (rush) { this.yaw = Math.atan2(this.dashDir.x, this.dashDir.z); this.ghosts.spawn(this.h, GHOST_A); } if (owed) { g.fx.streaks.star(P.copy(this.pos).setY(1.5), 1.2, PAL.gold, 0.16); g.sound.play('lance'); } this.t = 0; this.struck = false; this.hitT = this.h.hitTime(a.clip, sp); this.atkDur = this.h.duration(a.clip, sp); this.h.play(a.clip, { speed: sp, fade: 0.05 }); this.h.trail.active = true; g.sound.play(w.armor ? 'heave' : 'swing');
    if (t) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = hyp(dx, dz) - t.radius - w.stand; this.yaw = Math.atan2(dx, dz); this.lungeV = clamp(d / this.hitT, 0, a.lunge * LUNGE); } else { if (g.input.aimWithMouse && !rush) this.yaw = Math.atan2(this.aim.x - this.pos.x, this.aim.z - this.pos.z); this.lungeV = a.lunge; }
  }
  /** What only this weapon can do. The charge goes when the blow does, so whoever is interrupted keeps it. */
  private startArt() {
    const g = this.g, C = CRAFT[this.arm], sp = C.pace * this.w.swing * g.mods.haste, t = this.soft(); this.state = 'art'; this.t = 0; this.ghostI = 0; this.struck = false; this.debt = null; this.combo = 0; this.hitT = this.h.hitTime(C.clip, sp); this.atkDur = this.h.duration(C.clip, sp); this.h.play(C.clip, { speed: sp, fade: 0.05 }); this.h.trail.active = true; if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); else if (g.input.aimWithMouse) this.yaw = Math.atan2(this.aim.x - this.pos.x, this.aim.z - this.pos.z);
    g.sound.play(this.w.armor ? 'heave' : 'swing'); this.h.heat(TINT[this.arm], this.hitT + 0.1); g.fx.streaks.glow(P.copy(this.pos).setY(1.2), 1.3, TINT[this.arm], 0.3);
  }
  /** One palm out, and the spear comes. */
  private call() { const g = this.g, at = g.craft.at!; this.state = 'art'; this.t = 0; this.struck = true; this.combo = 0; this.hitT = 0; this.atkDur = 0.5; this.h.trail.active = false; this.yaw = Math.atan2(at.x - this.pos.x, at.z - this.pos.z); this.h.play('cast', { fade: 0.05, speed: 1.4 }); g.craft.recall(); }
  /** It is back in his hand. */
  caught() { const g = this.g; this.drawT = 0; this.h.root.updateMatrixWorld(true); g.fx.draw(this.h.weapon!.getWorldPosition(V), this.h.weapon!.localToWorld(P.set(0, 1.2, 0)), TINT[this.arm]); g.sound.play('draw'); g.joy.rumble(0.3, 0.5, 0.08); }
  /** The body leaves images behind on its way into a blow, more of them the longer the chain. */
  private echo(n: number) { const T = ECHO.at, i = T.length - Math.min(n, T.length) + this.ghostI; if (this.struck || i >= T.length || this.t < this.hitT * T[i]!) return; this.ghostI++; this.ghosts.spawn(this.h, ECHOES[this.arm], ECHO.life, undefined, ECHO.life, ECHO.most); }
  private strike() {
    const g = this.g, a = this.atk, w = this.w.stat, has = this.w.knacks, reach = a.reach + this.w.far, m = Math.sqrt(w.weight / 96), f = this.forward(V).clone(), at = this.pos.clone().addScaledVector(f, reach * 0.62), grit = 1 + ((has.has('defy') ? 0.5 : 0) + g.mods.wrath) * (1 - this.hp / this.maxHp); let mark: Target | null = null, lord = false; this.struck = true; if (a.crest && this.charge >= this.slots) g.crest.lay(f, this.h.swing(this.pos, this.yaw)); const first = this.fresh > 0 ? SWAP.bonus : 1; this.fresh = 0; let n = 0, crits = 0; for (const t of g.targets()) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = hyp(dx, dz) - t.radius; const blast = a.blast && hyp(t.pos.x - at.x, t.pos.z - at.z) - t.radius < a.blast; if (!blast && (d > reach || (d > 0.4 && Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)) > a.arc / 2 + 0.25))) continue; n++; const crit = this.luck.next() < w.crit; if (crit) crits++; mark ??= t; lord ||= t.elite; const depth = has.has('far') ? 1 + 1.2 * clamp((d - 0.8) / (reach - 1.2), 0, 1) : has.has('rim') && d > reach * 0.5 ? 1.45 : 1; if (a.heavy && has.has('sear')) t.burnT = Math.max(t.burnT, 2.5 * g.mods.burn);
      const met = !!t.rebound && !!t.steel && t.due!(this.pos) <= CLASH.early, hit: Hit = { dmg: BLOW * w.dmg * a.k * g.mods.melee * first * grit * depth * (crit ? w.critDmg : 1), dir: new THREE.Vector3(dx, 0, dz).normalize(), kind: 'melee', heavy: !!a.big || crit, knock: (a.heavy ? 6 : 2.4) * m, ang: a.roll + (dx < 0 ? 0 : 0.2), posture: (a.heavy ? 0.18 : 0.08) * m * (a.blast ? 1.6 : 1) + (a.posture ?? 0), ram: BEARER.ram[this.arm][a.heavy ? 1 : 0], tint: TINT[this.arm] }; if (met) { this.clash(t); hit.blaze = 0.14; this.loose.push(() => g.spells.after(CLASH.then, () => { if (t.alive) t.takeHit(hit); })); } else t.takeHit(hit); if (crit) g.fx.streaks.star(P.copy(t.pos).setY(1.3), 1.5, PAL.white, 0.2); }
    if (a === this.w.attacks[this.w.attacks.length - 1]) g.remnant.fling(mark);
    if (this.arm === 'cleaver' && (a.heavy || a.blast)) g.chips.quarry(this.pos, reach, this.yaw, a.arc);
    if (mark) { g.tribulation.loose(mark); if (a.heavy && has.has('bolt')) { const q = mark.pos.clone(); g.spells.after(0.12, () => g.spells.bolt(q, 34 * g.mods.spell, 1.6)); } if (a.heavy && has.has('echo')) this.shade(mark, SHADE.cost); if (lord && has.has('tithe') && this.charge >= 0.15) { this.charge -= 0.15; this.gain(5); } }
    if (n && a === this.w.riposte) { g.did.riposte++; g.stopTime(FLOW.stop); g.fx.streaks.star(P.copy(mark!.pos).setY(1.3), 2.1, PAL.gold, 0.2); g.post.kick(0.35, 0.2); g.joy.rumble(0.8, 0.4, 0.13); g.sound.play('blade', 1, mark!.pos); }
    if (n) { if (a === this.w.attacks[this.w.attacks.length - 1]) g.did.flow++; if (first > 1) g.did.trade++; if (a === this.w.rush) g.did.rush++; this.addCharge(g.mods.charge * w.flow * (a.heavy ? 1.5 : 1)); this.heal(g.mods.leech * n); g.stopTime((a.heavy ? 0.075 : 0.035) * Math.min(1.5, m) + (crits ? 0.02 : 0)); g.rig.shake((a.heavy ? 0.32 : 0.13) * m); g.rig.kick(a.heavy ? 0.05 : 0.02); g.sound.play(a.heavy ? 'heavy' : 'hit'); } if (a.blast) { g.fx.slam(this.pos, at, g.screenAngle(this.pos, at)); g.shock(at, 1.3); g.rig.shake(0.38); g.sound.play('heavy'); } else if (a.heavy) { g.fx.dust(P.copy(this.pos).addScaledVector(f, 1.2), 7, 1.4); g.shock(this.pos, 0.6); }
  }
  private startDash(dx: number, dz: number) {
    const D = PLAYER.dash, g = this.g; g.decoy.leave(); this.state = 'dash'; this.t = 0; this.dashN--; this.dashCd = D.cooldown; this.iframes = D.iframes; this.parryT = 0; this.slipped = false; this.swept.clear(); this.h.trail.active = false; if (dx || dz) this.dashDir.set(dx, 0, dz).normalize(); else this.forward(this.dashDir); this.yaw = Math.atan2(this.dashDir.x, this.dashDir.z); this.h.root.rotation.y = this.yaw; this.h.play('dash', { fade: 0.02, speed: 1.35 }); this.ghostT = 0; this.ghostI = 0; g.sound.play('dash'); g.fx.dust(this.pos, 7, 1.5); g.focusSmear(P.copy(this.pos).setY(1)); g.post.kick(0.26, 0.24); if (g.mods.dashBolt) { const p = this.pos.clone(); g.spells.after(0.22, () => g.spells.bolt(p, 46 * g.mods.spell, 2)); }
  }
  /** [ref 219 to 224 s] The climb is over: he sits down, the weapon out of his hand. */
  rest() { this.state = 'rest'; this.t = 0; this.vel.set(0, 0, 0); this.h.trail.active = false; this.h.weapon!.visible = false; this.h.play('rest', { loop: true, fade: 0 }); }
  /** Breakthrough rite: hover, gather qi, then a white star flash. */
  rite(done: () => void) { this.state = 'rite'; this.t = 0; this.vel.set(0, 0, 0); this.h.play('meditate', { loop: true, fade: 0.25 }); this.riteDone = done; } private riteDone: (() => void) | null = null;

  /** Down on one knee beside `at`; `done` runs as the hand closes. */
  reach(at: THREE.Vector3, done: () => void) { this.state = 'take'; this.t = 0; this.vel.set(0, 0, 0); this.iframes = Math.max(this.iframes, 1); this.yaw = Math.atan2(at.x - this.pos.x, at.z - this.pos.z); this.h.trail.active = false; this.h.play('take', { fade: 0.08 }); this.taken = done; } private taken: (() => void) | null = null;

  /** [ref 51.5 s] The spirit has left: the body hangs in the air where it stood, arms low, and nobody is in it to answer. */
  trance() { this.state = 'sense'; this.t = 0; this.vel.multiplyScalar(0.2); this.h.trail.active = false; this.h.play('sense', { loop: true, fade: 0.16 }); }
  wake() { if (this.state === 'sense') { this.state = 'free'; this.t = 0; } }
  /** From 0 to 1: how far he sinks into his own shadow meanwhile. */
  dusk(k: number) { this.h.uniforms.uTint.value.copy(this.tint).multiplyScalar(1 - 0.78 * k); }

  /** [ref X-ExsgwHKQ8 72.3 to 74.3 s] He leads the sword formation with his hands, for as long as he stands still: both arms up while it rises, one palm out as it goes. */
  private lead() {
    const c = this.g.formation.cue || this.g.river.cue; if (!c) return false; const clip = c === 'up' ? 'chain_cast' : 'cast'; if (this.h.clip !== clip) this.h.play(clip, c === 'up' ? { at: this.h.hitTime(clip) + 0.05, speed: 0.1, fade: 0.14 } : { at: 0.1, fade: 0.07 }); return true;
  }

  update(dt: number) {
    const g = this.g, inp = g.input; if (this.loose.length && !g.still) for (const f of this.loose.splice(0)) f(); this.t += dt; this.comboT -= dt; this.iframes -= dt; this.parryT -= dt; this.dashCd -= dt; this.swapCd -= dt; this.fresh -= dt; this.shadeT -= dt; this.debtT -= dt; if (this.dashCd <= 0) this.dashN = g.mods.dash; if (this.comboT <= 0 && this.state !== 'attack') this.combo = 0; this.lag = damp(this.lag, this.hp, this.lag > this.hp ? 2.6 : 20, dt); inp.axis(ax);
    const c = Math.cos(g.rig.yaw), s = Math.sin(g.rig.yaw), mx = ax.x * c - ax.y * s, mz = -ax.y * c - ax.x * s, mv = hyp(mx, mz) > 0.05, free = this.state === 'free'; if (!inp.aimWithMouse) { if (mv) this.aim.set(this.pos.x + mx * 4, 0, this.pos.z + mz * 4); else this.aim.copy(this.pos).addScaledVector(this.forward(V), 4); } let want = 0; const alive = this.state !== 'dead' && this.state !== 'rite';
    if (alive) this.addCharge((g.mods.well + (this.w.knacks.has('tide') && g.nearest(this.pos, 7) ? 0.16 : 0)) * dt);
    if (alive && this.state !== 'take' && this.state !== 'sense' && this.state !== 'finish' && this.state !== 'rest') {
      if (this.state !== 'art' || this.struck) for (const [k, el] of NODES) if (inp.take(k)) this.weave(el);
      if (inp.peek('swap') && this.swapCd <= 0 && this.state !== 'hurt' && this.state !== 'cast' && !((this.state === 'attack' || this.state === 'art') && !this.struck)) { inp.take('swap'); this.swap(); }
      if (inp.peek('dash') && this.dashN > 0 && this.state !== 'dash') { inp.take('dash'); this.startDash(mx, mz); }
      else if (inp.peek('parry') && this.state !== 'dash' && this.state !== 'hurt' && !(this.state === 'parry' && this.t < PLAYER.parry.recover * 0.8)) { inp.take('parry'); this.state = 'parry'; this.t = 0; this.parryT = PLAYER.parry.window + g.mods.parryWindow; this.h.trail.active = false; this.h.play('parry', { fade: 0.02, speed: 1.1 }); const t = this.soft(); if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); g.sound.play('swing'); g.fx.streaks.glow(P.copy(this.pos).setY(1.3), 1.1, PAL.violetSoft, 0.18); }
      else if (inp.peek('release') && (free || this.state === 'attack' || this.state === 'parry') && (this.woven.length || this.draw())) { inp.take('release'); this.state = 'cast'; this.t = 0; this.h.trail.active = false; const t = this.soft(); if (t) { this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); this.aim.copy(t.pos); } this.h.play(this.woven.length > 1 ? 'chain_cast' : 'cast', { fade: 0.05, speed: 1.25 }); g.spells.release(this.woven, this.aim); this.woven = []; g.ward.repay(); if (this.w.knacks.has('cast')) this.shade(t, 0); }
      else if (inp.peek('release') && !this.woven.length && g.tribulation.rod.ready && (free || this.state === 'attack' || this.state === 'parry')) { inp.take('release'); this.state = 'cast'; this.t = 0; this.h.trail.active = false; const t = this.soft(); if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); this.h.play('cast', { fade: 0.05, speed: 1.4 }); g.tribulation.rod.plant(this.forward(V)); }
      else if (g.craft.stands && (inp.peek('art') || inp.peek('attack')) && READY.includes(this.state)) { inp.take('art'); inp.take('attack'); this.call(); }
      else if (inp.peek('art') && !g.craft.away && this.charge >= CRAFT.cost && (free || (this.state === 'attack' && this.t > this.hitT + 0.09) || this.state === 'parry' || (this.state === 'dash' && this.t >= FLOW.from))) { inp.take('art'); this.startArt(); }
      else if (!g.craft.away && (inp.peek('attack') || (inp.attackHeld && (free || this.t > this.hitT + 0.12))) && (this.state === 'free' || ((this.state === 'attack' || (this.state === 'art' && this.struck)) && this.t > this.hitT + 0.09) || (this.state === 'parry' && (this.parryT < 0.12 || this.debtT > 0)) || (this.state === 'dash' && this.t >= FLOW.from && inp.peek('attack')))) { inp.take('attack'); const t = g.finish.mark(); if (t) g.finish.start(t); else this.startAttack(); }
    }
    switch (this.state) {
      case 'free': { const w = this.w, pace = 1 - (1 - w.pace) * (w.pace < 1 ? g.mods.load : 1), sp = PLAYER.speed * g.mods.move * pace; if (mv) { want = Math.atan2(mx, mz); this.yaw = dampAngle(this.yaw, want, 15, dt); this.vel.x = damp(this.vel.x, mx * sp, PLAYER.accel, dt); this.vel.z = damp(this.vel.z, mz * sp, PLAYER.accel, dt); this.h.play(w.run, { loop: true, fade: 0.1, speed: 1.12 * g.mods.move * pace * Math.max(0.5, Math.min(1, hyp(mx, mz))) }); /* a stick half pushed walks */ this.stepT -= dt; if (this.stepT <= 0) { this.stepT = 0.27; g.fx.dust(this.pos, 2, 0.7); } } else { this.vel.multiplyScalar(Math.exp(-13 * dt)); if (!this.lead()) this.h.play(w.idle, { loop: true, fade: 0.16 }); } break; }
      case 'attack': { this.echo(this.atk === this.w.riposte || this.atk === this.w.rush ? 2 : this.combo - 1); const f = this.forward(V), k = this.t < this.hitT ? this.lungeV : 0; this.vel.x = damp(this.vel.x, f.x * k, 40, dt); this.vel.z = damp(this.vel.z, f.z * k, 40, dt); const left = this.hitT - this.t, a = this.atk; if (a.mark && left < 0.06 && left + dt >= 0.06) g.fx.stroke(this.pos, this.yaw, (a.reach + this.w.far) * 0.88, Math.min(a.arc, 5.8) * this.h.swing(this.pos, this.yaw), a.mark); if (!this.struck && this.t >= this.hitT) this.strike(); if (this.t > this.hitT + 0.16) this.h.trail.active = false; if (this.t >= this.atkDur * 0.72 || (mv && this.t > this.hitT + 0.2)) { this.state = 'free'; this.comboT = 0.5; if (this.combo >= this.w.attacks.length) this.combo = 0; } break; }
      case 'art': {
        this.echo(3); const f = this.forward(V), left = this.hitT - this.t, k = left > 0 && this.arm !== 'cleaver' ? 3.2 : 0; this.vel.x = damp(this.vel.x, f.x * k, 22, dt); this.vel.z = damp(this.vel.z, f.z * k, 22, dt); if (!this.struck && this.arm === 'cleaver') g.craft.drag(dt, 1 - left / Math.max(0.01, this.hitT));
        if (!this.struck && left <= 0) { this.struck = true; this.charge = Math.max(0, this.charge - CRAFT.cost); g.craft.loose(this.arm); } if (this.t > this.hitT + 0.16) this.h.trail.active = false; if (this.t >= Math.max(this.hitT + 0.2, this.atkDur * 0.72) || (mv && this.struck && this.t > this.hitT + 0.2)) { this.state = 'free'; this.comboT = 0.5; } break; }
      case 'dash': { if (g.mods.sweep) this.sweep(); const D = PLAYER.dash, k = 1 - Math.pow(this.t / D.time, 3) * 0.75; this.vel.copy(this.dashDir).multiplyScalar(D.speed * k); this.ghostT -= dt; if (this.ghostT <= 0 && this.ghostI < D.ghosts) { this.ghostT = D.time / D.ghosts; this.ghosts.spawn(this.h, this.ghostI++ % 3 === 1 ? GHOST_B : GHOST_A); } if (this.t >= D.time) { this.state = 'free'; this.vel.multiplyScalar(0.3); } break; }
      case 'parry': this.vel.multiplyScalar(Math.exp(-16 * dt)); if (this.t > PLAYER.parry.recover) this.state = 'free'; break;
      case 'cast': this.vel.multiplyScalar(Math.exp(-12 * dt)); if (g.formation.due > 0 && this.t > 0.34) this.h.pace(0.1); /* his arms stay up for the swords */ if (this.t > 0.34 && !(g.spells.busy && this.t < 0.7)) this.state = 'free'; break;
      case 'finish': this.vel.set(0, 0, 0); break; // finish.ts leads him
      case 'hurt': this.vel.multiplyScalar(Math.exp(-9 * dt)); if (this.t > this.reel) this.state = 'free'; break;
      case 'take': this.vel.multiplyScalar(Math.exp(-16 * dt)); if (this.t > 0.4 && this.taken) { const f = this.taken; this.taken = null; f(); } if (this.t > 0.92) this.state = 'free'; break;
      case 'sense': this.vel.multiplyScalar(Math.exp(-14 * dt)); this.pos.y = damp(this.pos.y, SENSE.hover + Math.sin(g.time * 1.7) * 0.05, 9, dt); break;
      case 'dead': this.vel.multiplyScalar(Math.exp(-6 * dt)); break;
      case 'rite': { const p = this.h.socket('aura_core', P); if (this.t > 0.45 && this.t < 2.9) this.pos.y = damp(this.pos.y, 0.85, 2.4, dt); if (this.t < 2.2 && g.time % 0.05 < dt) { const a = this.t * 7.3; g.fx.parts.emit({ n: 1, at: V.set(this.pos.x + Math.cos(a) * 1.3, 0.1, this.pos.z + Math.sin(a) * 1.1), dir: P.set(0, 1, 0), speed: [0.5, 1.3], size: [0.02, 0.05], life: [0.7, 1.4], color: PAL.wisp, color2: PAL.violet, shape: 'dot' }); } if (this.t > 2.05 && this.riteDone) { const f = this.riteDone; this.riteDone = null; g.altar.burst(); g.altar.heart(p); g.fx.light(p, PAL.white, 420, 1.1); g.fx.parts.emit({ n: 90, at: p, spread: 0.25, speed: [3, 11], size: [0.03, 0.09], life: [0.35, 0.95], color: PAL.white, color2: PAL.wisp, shape: 'spark', stretch: 2.6, drag: 2.4 }); g.post.flash = 0.1; g.rig.shake(0.3); g.sound.play('break'); f(); } if (this.t > 3.1) { this.state = 'free'; } break; }
    }
    if (this.state !== 'rite' && this.state !== 'sense') this.pos.y = damp(this.pos.y, 0, 9, dt); this.pos.addScaledVector(V.copy(this.vel).setY(0), dt).addScaledVector(this.shove, dt); this.shove.multiplyScalar(Math.exp(-9 * dt)); g.confine(this.pos, PLAYER.radius); if (this.state !== 'dash' && this.state !== 'finish') for (const t of g.targets()) { const dx = this.pos.x - t.pos.x, dz = this.pos.z - t.pos.z, d = hyp(dx, dz), m = t.radius + PLAYER.radius; if (d < m && d > 0.001) { this.pos.x += (dx / d) * (m - d); this.pos.z += (dz / d) * (m - d); } }
    const r = this.h.root; r.position.copy(this.pos); r.rotation.y = this.state === 'dash' ? this.yaw : dampAngle(r.rotation.y, this.yaw, 24, dt); this.h.vel.copy(this.vel); this.h.wind = g.shared.uWind.value; if (this.drawT < SWAP.draw) { this.drawT += dt; const k = Math.min(1, this.drawT / SWAP.draw); this.h.weapon!.scale.setScalar(0.35 + 0.65 * k * (2 - k)); } this.h.update(dt);
    if (this.w.armor && (this.scrapeT -= dt) <= 0 && this.h.tip.y < 0.42 && (this.vel.length() > 2.5 || this.state === 'attack')) { this.scrapeT = 0.022; if (!g.fx.wet) g.fx.scrape(P.copy(this.h.tip).setY(Math.max(0.08, this.h.tip.y)), V.copy(this.vel).normalize().negate()); else g.fx.onRipple(this.h.tip.x, this.h.tip.z, 0.5); }
    // Rack: spirit swords hover behind the player while the chain holds charges.
    const show = Math.min(8, Math.round((this.charge + this.woven.length) * 2)); this.rackK = damp(this.rackK, alive && show > 1 && g.inFight && this.state !== 'sense' ? 1 : 0, this.state === 'sense' ? 14 : 6, dt); if (this.state === 'rest') this.rackK = 0; this.rack.visible = this.rackK > 0.02; if (this.rack.visible) { const f = this.forward(V); this.rack.position.set(this.pos.x - f.x * 0.45, this.pos.y + 1.28 + Math.sin(g.time * 2) * 0.04, this.pos.z - f.z * 0.45); this.rack.rotation.y = dampAngle(this.rack.rotation.y, this.yaw, 7, dt); this.rack.scale.setScalar(this.rackK * 0.92); this.rackBlades.count = show; }
  }
}
