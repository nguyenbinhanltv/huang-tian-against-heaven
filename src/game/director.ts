import * as THREE from 'three';
import { SHARDS } from './arts';
import type { Foe } from './enemies';
import type { Game } from './Game';
import { ui } from './store';
import { ALOFT, REALMS, stageRadius, type EnemyKind, type Stage } from './tuning';
import { PARLEY_AT } from './world/court';
import { draft } from './upgrades';
import { hyp, rng } from './util';

const A = new THREE.Vector3(), B = new THREE.Vector3();

/** `at` is where a fight is held, so whatever comes before it knows where to set the hero down. */
interface Step { at?: Stage; enter(): void; update(dt: number): boolean }
export type WaveId = 'vanguard' | 'skirmish' | 'captain' | 'banners';
export type PlaceId = 'grotto' | 'ledge' | 'court';
/** `ring` grades what the last of a wave leaves on the ground. */
const WAVES: { id: WaveId; at: 'field' | 'dell'; ring: 0 | 1 | 2; /** The grade of the formation the host lays there. */ ward?: 1 | 2; /** Which group arrives drawn up for the drill. */ line: 0 | 1; groups: EnemyKind[][] }[] = [
  { id: 'vanguard', at: 'field', ring: 0, line: 1, groups: [['spear', 'spear', 'spear'], ['spear', 'spear', 'caster']] },
  { id: 'skirmish', at: 'dell', ring: 1, line: 1, groups: [['spear', 'spear', 'caster'], ['spear', 'spear', 'spear', 'caster', 'caster']] },
  { id: 'captain', at: 'dell', ring: 1, ward: 1, line: 0, groups: [['captain', 'spear', 'spear'], ['spear', 'spear', 'caster', 'caster']] },
  { id: 'banners', at: 'field', ring: 2, ward: 2, line: 1, groups: [['captain', 'caster', 'caster'], ['captain', 'spear', 'spear', 'caster']] },
];

/** Encounter flow: waves, drafts, tribulations, then the duel. Loops with a stronger host each cycle. */
export class Director {
  private steps: Step[] = []; private i = 0; private picked = false; inTrial = false; private scale = 1; private t = 0; private trialDone = false; private then: (() => void) | null = null; private early = false; private cycle = 1;
  constructor(private g: Game) {}
  private dark = 0;
  /** May the hero be set down there? Until that land is built the frame stays dark, nothing can hurt anybody, and after a moment a line says why. */
  private open(s: Stage, dt: number) {
    const g = this.g, t = this.dark; if (g.lands.open.has(s)) { if (t) { this.dark = 0; g.lands.rush = false; g.hud.hush(); } return true; }
    this.dark += dt; g.lands.rush = true; g.player.iframes = Math.max(g.player.iframes, 0.5); if (Math.floor((t + 0.9) / 1.5) < Math.floor((this.dark + 0.9) / 1.5)) g.hud.line((W) => W.lines.road, 2); return false;
  }
  private when(s: Stage, go: () => void) { if (this.open(s, 0.1)) go(); else this.g.spells.after(0.1, () => this.when(s, go)); }
  begin(cycle: number) {
    this.cycle = cycle; this.scale = 1 + (cycle - 1) * 0.6; this.g.maxTokens = Math.min(4, 1 + cycle); this.inTrial = false; this.then = null; this.early = false; this.dark = 0; this.g.lands.rush = false; const w = WAVES.map((x) => this.wave(x)), start = this.g.player.realm; this.steps = cycle === 1 ? [w[0]!, this.draft(), this.descend(), w[1]!, this.trial(1), this.draft(true), w[2]!, this.trial(2), this.draft(true), w[3]!, this.draft(), this.hunt(), this.meet(), this.duel()] : [this.descend(true), w[1]!, this.draft(), w[2]!, this.trial(start + 1), this.draft(true), w[3]!, this.draft(), this.hunt(), this.meet(), this.duel()]; this.i = 0; this.t = 0; this.steps[0]!.enter();
  }
  /** Jump straight to a step kind for scripted scenes. */
  hold() { this.steps = [{ enter() {}, update: () => false }]; this.i = 0; this.inTrial = false; }
  cardPicked() { this.picked = true; const f = this.then; this.then = null; f?.(); }
  /** Open the bamboo slips and carry on once one is taken. */
  offer(then: () => void) { this.g.sense.cut(); const g = this.g, cards = draft(rng, g.cardsTaken); if (!cards.length) { then(); return; } this.then = then; g.input.clear(); g.hud.hush(); ui.set({ phase: 'draft', cards }); }
  /** Turn down the slips on offer for three others. */
  redraw() { ui.set({ cards: draft(rng, this.g.cardsTaken, ui.get().cards) }); }
  /** A breakthrough can be forced in the middle of a wave, but not where the way back is cut off. */
  get mayBreak() { const g = this.g; return g.player.ascendant && !this.inTrial && g.inFight && (g.stage === 'field' || g.stage === 'dell'); }
  update(dt: number) {
    const s = this.steps[this.i]; if (!s) return; this.t += dt; const g = this.g; /* a spirit has no hands: out there the same key steals */ if (!g.sense.on) { if (g.cache.near && g.input.take('break')) g.cache.collect(); else if (g.parley.near && g.input.take('break')) g.parley.open(); else if (g.player.state !== 'take' && g.input.take('break') && this.mayBreak) this.trialBegin(); } if (this.inTrial && !this.trialDone) return; if (this.inTrial && this.trialDone) { this.inTrial = false; }
    if (s.update(dt)) { this.i++; this.t = 0; this.steps[this.i]?.enter(); }
  }
  /** `more` keeps later fights as tight as they were before the hero carried treasures into them. */
  private ring(kinds: EnemyKind[], more = 1) { const p = this.g.player.pos, a0 = rng.range(0, 6.28); kinds.forEach((k, i) => { const a = a0 + (i / kinds.length) * 6.283 + rng.range(-0.3, 0.3), r = k === 'caster' ? 8.5 : 6.5; let x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; const l = hyp(x, z), R = stageRadius(this.g.stage) - 2.5; if (l > R) { x *= R / l; z *= R / l; } this.g.spells.after(i * 0.16, () => { if (ui.get().phase === 'run') this.g.spawn(k, x, z, this.scale * more); }); }); }
  private wave(w: (typeof WAVES)[number]): Step {
    let gi = 0, wait = 0, left = false; const g = this.g; return { at: w.at, enter: () => { gi = 0; wait = 1.1; left = false; g.inFight = true; if (g.mods.prime) g.player.addCharge(99); if (g.stage !== w.at) this.settle(w.at); g.setMood(w.at, 2); g.rig.setShot(w.groups[0]!.includes('captain') ? 'elite' : w.at, 1.4); g.hud.line((W) => W.waves[w.id]); ui.set({ wave: w.id }); if (w.ward) g.ward.lay(w.ward + this.cycle - 1); else g.ward.clear(); g.drill.arm(this.cycle); }, update: (dt) => { wait -= dt; const alive = g.foes.filter((f) => f.alive).length; if (gi < w.groups.length && wait <= 0 && alive <= (gi ? 1 : 0)) { if (gi === w.line) g.drill.soon(); this.ring(w.groups[gi++]!, 1 + 0.1 * WAVES.indexOf(w)); wait = 1.4; } const last = gi >= w.groups.length && wait <= 0; if (last && !alive && !left) { left = true; const won = g.ward.broken; /* whoever laid it carried more */ g.ward.fade(); g.vow.leave(g.foes[g.foes.length - 1]?.pos ?? g.player.pos, won && w.ring < 2 ? 2 : w.ring); }
      const over = last && !g.foes.length && !g.fx.souls.length; if (over) g.inFight = false; return over && !g.cache.waiting && !g.sense.on; } };
  }
  /** Set the hero down where the next fight is, with no fade: whoever calls this has already darkened the frame, or nothing is on screen yet. */
  private settle(s: 'field' | 'dell') { const g = this.g; if (s === 'dell') this.travel(s, 1.1, 5.4); else this.travel(s, 0, 5); g.setMood(s, 0); g.rig.setShot(s, 2, true); }
  /** [ref 174 to 182.4 s] Through the hole in the air, and down on the sealed valley floor. Nothing stirs until the hero steps onto the burning seal; then the light goes up, and the host comes for whoever let it out. */
  private descend(now = false): Step {
    const g = this.g; let st = 0, t = 0, told = false, taught = false, hint = 7; return { at: 'dell', enter: () => { st = 0; t = 0; told = taught = false; hint = 7; g.inFight = false; ui.set({ wave: 'valley' }); if (!now) g.grove.lay(); }, update: (dt) => {
      t += dt; if (st === 0 && (now || g.grove.closed) && this.open('dell', dt)) { this.settle('dell'); g.player.yaw = Math.PI; g.dell.wake(true); st = 1; t = 0; if (!now) g.grove.part(); }
      else if (st === 1) { if (!told && t > 0.35) { told = true; g.hud.place('grotto'); } if (!taught && t > 2.4) { taught = true; if (!g.sense.used) { hint = 9; g.hud.line((W) => (ui.get().touch ? W.lines.senseTouch : W.lines.sense), 5); } } if (t > hint && !g.sense.on) { hint = t + 9; g.hud.line((W) => W.lines.seal, 4); } if (hyp(g.player.pos.x, g.player.pos.z) < 0.95) { this.unseal(); st = 2; t = 0; } }
      return st === 2 && t > 1.9; } };
  }
  /** [ref 130.5 to 136.5 s] The broken ledge, and the beast that dens there. */
  private hunt(): Step {
    const g = this.g; let st = 0, t = 0; return { at: 'ledge', enter: () => { st = 0; t = 0; g.fadeTo = 1; g.inFight = false; ui.set({ wave: 'ledge' }); }, update: (dt) => {
      t += dt; if (st === 0 && t > 0.75 && this.open('ledge', dt)) { this.lair(); st = 1; t = 0; } else if (st === 1 && t > 1.5) { this.rouse(); st = 2; } else if (st === 2 && !g.foes.some((f) => f.alive)) { st = 3; g.vow.leave(g.foes[0]?.pos ?? g.player.pos, 2); }
      const over = st === 3 && !g.foes.length && !g.fx.souls.length; if (over) g.inFight = false; return over && !g.cache.waiting && !g.sense.on; } };
  }
  lair() { const g = this.g; this.travel('ledge', 2.6, 5.2); g.setMood('ledge', 0); g.rig.setShot('ledge', 2, true); g.hud.place('ledge'); }
  rouse() { const g = this.g; g.inFight = true; if (g.mods.prime) g.player.addCharge(99); g.hud.line((W) => W.lines.beast, 3); return g.spawn('beast', 6.4, -3.4, this.scale); }
  /** [ref 205 to 208.6 s] Someone is waiting on the way to the duel. A civil answer earns a ring; the other kind has to be fought for, and pays better. */
  private meet(): Step {
    const g = this.g; let st = 0, t = 0, more = false; return { at: 'court', enter: () => { st = 0; t = 0; more = false; g.fadeTo = 1; g.inFight = false; ui.set({ wave: 'court' }); }, update: (dt) => {
      t += dt; const h = g.parley.host; if (st === 0 && t > 0.75 && this.open('court', dt)) { this.court(); st = 1; } else if (st === 1 && h && g.parley.verdict) { st = g.parley.verdict === 'fight' ? 2 : 3; if (st === 2) this.defy(h); else { h.depart(); g.vow.leave(A.copy(h.pos).add(B.set(-0.5, 0, 0.75)), 1); } }
      else if (st === 2) { if (!more && h && h.hp < h.max * 0.55) { more = true; this.ring(['spear', 'spear']); t = 0; } if (!g.foes.some((f) => f.alive) && (!more || t > 1)) { st = 3; g.vow.leave(h?.pos ?? g.player.pos, 2); } }
      const over = st === 3 && !g.foes.length && !g.fx.souls.length; if (over) g.inFight = false; return over && !g.cache.waiting && !g.sense.on; } };
  }
  court() { const g = this.g, [x, z] = PARLEY_AT.host; this.travel('court', 0.6, 2.6); g.player.yaw = Math.PI; g.setMood('court', 0); g.rig.setShot('court', 2, true); g.hud.place('court'); return (g.parley.host = g.invite('elder', x, z, -0.45, this.scale)); }
  defy(h: Foe) { const g = this.g; g.inFight = true; if (g.mods.prime) g.player.addCharge(99); g.rig.shake(0.35); h.provoke(); }
  /** The seal gives back what it held: some life, and every slot of the chain. */
  unseal() {
    const g = this.g, p = g.player; g.dell.release(); g.fx.release(A.set(0, 0, 0)); g.shock(A, 1.5); g.rig.shake(0.5); g.rig.kick(0.07); g.focusSmear(A.setY(0.8)); g.post.kick(0.5, 0.55); g.post.flash = 0.12; g.slow(0.5, 0.3); g.sound.play('break'); p.iframes = Math.max(p.iframes, 1.2);
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25); p.charge = p.slots; g.hud.hush(); ui.note((W) => W.notes.seal, '#cfe0ff');
  }
  /** `rite`: a breakthrough already offers one on the summit, so do not ask twice. */
  private draft(rite = false): Step { return { enter: () => { if (rite && this.early) { this.early = false; this.picked = true; return; } this.picked = false; this.offer(() => { this.picked = true; }); }, update: () => this.picked }; }
  /** Heavenly tribulation: omen, counted barrage with a few soldiers caught in it, then the breakthrough rite. */
  trialBegin() {
    const g = this.g, p = g.player, R = REALMS[p.realm]!; this.inTrial = true; this.trialDone = false; g.inFight = true; g.backdrop.field.visible = true; /* the host hangs over the valley too */ g.setMood('tribulation', 1.8); g.hud.line((W) => W.lines.storm, 3.2); ui.set({ wave: 'tribulation' });
    const go = () => { this.travel('peak', 5, 3); g.rig.setShot('tribulation', 2, true); g.tribulation.start(R.bolts, () => this.trialEnd()); if (!g.foes.some((f) => f.alive)) this.ring(p.realm >= 1 ? ['captain', 'spear', 'spear'] : ['spear', 'spear']); }; g.rig.setShot('omen', 1.7); g.spells.after(1.8, () => { g.fadeTo = 1; }); g.spells.after(2.35, () => this.when('peak', go));
  }
  /** Swap stages under a black frame. Anyone still fighting comes along, keeping their place around the player. */
  private travel(s: Stage, x: number, z: number) { const g = this.g, p = g.player, from = p.pos.clone(); g.shots.clear(); g.setStage(s); p.place(x, z, p.yaw); p.iframes = Math.max(p.iframes, 0.8); for (const f of g.foes) if (f.alive) { f.pos.sub(from).add(p.pos); g.confine(f.pos, f.radius); } g.rig.snapTo(p.pos); g.fadeTo = 0; }
  trialEnd() {
    const g = this.g, p = g.player; if (p.state === 'dead') return; for (const f of g.foes) if (f.alive) f.takeHit({ dmg: 9999, dir: f.pos.clone().sub(p.pos).setY(0).normalize(), kind: 'bolt', el: 'thunder', heavy: true }); g.spells.after(0.9, () => { g.fadeTo = 1; }); g.spells.after(1.5, () => this.when('altar', () => this.riteBegin())); }
  /** Alone on the mound: the hero gathers the qi of the storm, breaks through, and is offered an inheritance. */
  riteBegin() {
    const g = this.g, p = g.player; g.hud.hush(); this.travel('altar', 0, 0); p.yaw = Math.PI; g.setMood('rite', 0); g.rig.setShot('rite', 2, true); g.rig.setShot('riteWide', 0.55); g.altar.begin();
    p.rite(() => { p.realm = Math.min(REALMS.length - 1, p.realm + 1); p.gauge = 0; p.hp = p.maxHp; p.charge = p.slots; const from = REALMS[p.realm - 1] ?? REALMS[0], R = REALMS[p.realm]!; ui.set({ realm: p.realm }); g.hud.toast((W) => W.hud.attained(W.realms[R.id]), '#e8e6ff'); g.spells.after(1.15, () => { ui.note((W) => W.notes.life(from.segments, R.segments), '#ff9a8c'); ui.note((W) => W.notes.slots(from.pips, R.pips), '#a9a4ff'); g.arts.gain(SHARDS.rite); this.offer(() => { this.early = true; g.spells.after(1.1, () => { g.fadeTo = 1; }); g.spells.after(1.7, () => { const s = this.steps.slice(this.i).find((q) => q.at)?.at; this.settle(s === 'dell' ? 'dell' : 'field'); this.trialDone = true; }); }); }); });
  }
  private trial(realm: number): Step { const g = this.g; let started = false; return { enter: () => { started = false; if (g.player.realm < realm && realm < REALMS.length) { g.player.gauge = g.player.gaugeMax; this.trialBegin(); started = true; } }, update: () => { if (started) g.inFight = false; return true; } }; }
  /** The duel: fade to the flooded plain, ground-level reveal, then the fight. Whoever wins it gets to sit down. */
  private duel(): Step {
    const g = this.g; let st = 0, t = 0, told = false, lamp: Game['vow']['fate'] = ''; const top = () => { ui.set({ phase: 'victory', stats: { ...g.stats, lamp } }); st = 6; }; return { enter: () => { st = 0; t = 0; told = false; g.fadeTo = 1; g.inFight = false; ui.set({ wave: 'duel' }); }, update: (dt) => { t += dt; if (st === 0 && t > 0.8) { this.duelStage(); g.fadeTo = 0; st = 1; t = 0; } else if (st === 1 && t > 4.4) { this.duelFight(); st = 2; t = 0; } else if (st === 2 && g.boss.st === 'gone') { st = 3; t = 0; } else if (st === 3 && t > 1.2) { lamp = g.vow.fate; g.arts.gain(SHARDS.duel + g.vow.top()); if (!g.lands.open.has('pavilion')) { top(); return false; } g.hud.hush(); g.fadeTo = 1; st = 4; t = 0; }
      else if (st === 4 && t > ALOFT.dark) { this.aloft(); st = 5; t = 0; } else if (st === 5) { if (!told && t > ALOFT.line) { told = true; g.hud.line((W) => W.lines.aloft, ALOFT.said); } const key = g.input.any(); if (t > ALOFT.rest || (t > ALOFT.hold && key)) { g.hud.hush(); top(); } } return false; } };
  }
  /** [ref 219 to 224 s] The pavilion: he has his back to us and all of heaven before him. */
  aloft() { const g = this.g; g.fx.clear(); this.travel('pavilion', 0, 0); g.player.yaw = g.player.h.root.rotation.y = Math.PI + 0.42; g.player.rest(); g.setMood('aloft', 0); g.rig.setShot('aloft', 2, true); g.rig.snapTo(g.pavilion.eye); }
  duelStage() { const g = this.g; g.fx.clear(); g.shots.clear(); g.setStage('boss'); g.setMood('boss', 0); g.player.place(0, 13); g.player.hp = g.player.maxHp; g.boss.spawn(0, -3, this.scale * 1.25); g.focusBoss = true; g.rig.setShot('reveal', 2, true); g.rig.snapTo(g.boss.pos); g.letterTo = 0.115; g.hud.line((W) => W.lines.demon, 4); }
  duelFight() { const g = this.g; g.focusBoss = false; g.letterTo = 0; g.rig.setShot('boss', 1.6); g.inFight = true; g.boss.engage(); }
}
